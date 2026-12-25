// Inlogserver voor Kraamhulp: één functie die je ingelogd houdt. Gemaakt voor Vercel (Root Directory: inlogserver),
// maar draait ongewijzigd als Cloudflare Worker. Het geheim staat in de omgevingsvariabele GOOGLE_CLIENT_SECRET,
// nooit in dit bestand.
//
// Google geeft een webpagina zonder server alleen een toegangssleutel van een uur. Met het geheim van de app geeft
// Google ook een vernieuwingssleutel. Die wordt hier versleuteld en op het apparaat zelf bewaard; zonder deze server
// is hij niet te gebruiken. De server bewaart dus niets: geen database, geen gebruikers, geen logboek.
//
//   GET  /api?start=<kenmerk>  naar het inlogscherm van Google
//   GET  /api?state=…&code=…   terug van Google en door naar de app
//   POST /api?token            versleutelde sessie inwisselen voor een nieuwe toegangssleutel
//   GET  /api?status           is de server klaar voor gebruik?

const CLIENT_ID = '1068338948743-ug82cv2rj1c2e4iu0k4td11u3qur2eht.apps.googleusercontent.com';
const APP_URL = 'https://kraamhulp.online/';
const APP_ORIGIN = new URL(APP_URL).origin;
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));

// AES-256-GCM met een sleutel die is afgeleid van het geheim. 'doel' voorkomt dat een sessie als state te gebruiken is of andersom.
async function sleutel(geheim, doel) {
  const basis = await crypto.subtle.importKey('raw', enc.encode(geheim), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('kraamhulp'), info: enc.encode(doel) },
    basis, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function versleutel(geheim, doel, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sleutel(geheim, doel), enc.encode(JSON.stringify(data)));
  return b64(new Uint8Array([...iv, ...new Uint8Array(c)]));
}
async function ontsleutel(geheim, doel, tekst) {
  try {
    const b = unb64(tekst);
    return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await sleutel(geheim, doel), b.slice(12))));
  } catch { return null; }
}

// status 0 = Google niet bereikbaar
async function vraagGoogle(geheim, velden) {
  try {
    const res = await fetch(TOKEN_URL, { method: 'POST', signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({ ...velden, client_id: CLIENT_ID, client_secret: geheim }) });
    return { status: res.status, r: await res.json().catch(() => ({})) };
  } catch { return { status: 0, r: {} }; }
}

const BASIS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const naar = url => new Response(null, { status: 302, headers: { ...BASIS, Location: url } });
const naarApp = (uitkomst, extra = '') => naar(`${APP_URL}?login=${uitkomst}${extra}`);

export default {
  async fetch(req, env) {
    const url = new URL(req.url), q = url.searchParams;
    const geheim = (env?.GOOGLE_CLIENT_SECRET || globalThis.process?.env?.GOOGLE_CLIENT_SECRET || '').trim();
    const redirect = `https://${url.host}${url.pathname}`;
    const vanApp = req.headers.get('Origin') === APP_ORIGIN;
    const cors = { ...BASIS, Vary: 'Origin', ...(vanApp ? { 'Access-Control-Allow-Origin': APP_ORIGIN,
      'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400' } : {}) };
    const json = (status, data) => Response.json(data, { status, headers: cors });

    if (req.method === 'OPTIONS') return new Response(null, { status: vanApp ? 204 : 403, headers: cors });
    if (q.has('status')) return json(geheim ? 200 : 503, { klaar: !!geheim });

    if (req.method === 'POST' && q.has('token')) {
      if (!vanApp) return json(403, { fout: 'geen toegang' });
      if (!geheim) return json(503, { fout: 'niet ingesteld' });
      const body = await req.json().catch(() => null);
      const sessie = typeof body?.sessie === 'string' && body.sessie.length < 4096 ? await ontsleutel(geheim, 'sessie', body.sessie) : null;
      if (!sessie) return json(401, { fout: 'niet ingelogd' });
      const { status, r } = await vraagGoogle(geheim, { grant_type: 'refresh_token', refresh_token: sessie.v });
      if (status === 200 && r.access_token) return json(200, { access_token: r.access_token, expires_in: r.expires_in || 3600,
        ...(r.refresh_token ? { sessie: await versleutel(geheim, 'sessie', { v: r.refresh_token }) } : {}) });
      if (r.error === 'invalid_grant') return json(401, { fout: 'niet ingelogd' });   // ingetrokken of verlopen
      console.error('vernieuwen mislukt', status, r.error);
      return json(502, { fout: 'Google niet bereikbaar' });
    }

    if (req.method === 'GET' && geheim && q.has('start')) {
      const kenmerk = q.get('start');
      if (!/^[\w-]{16,64}$/.test(kenmerk)) return naarApp('mislukt');
      const p = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: redirect, response_type: 'code', scope: SCOPE,
        access_type: 'offline', prompt: 'select_account consent',   // consent: anders geen vernieuwingssleutel
        state: await versleutel(geheim, 'state', { k: kenmerk, t: Date.now() }), hl: 'nl' });
      return naar(`${AUTH_URL}?${p}`);
    }

    if (req.method === 'GET' && geheim && q.has('state')) {
      const staat = await ontsleutel(geheim, 'state', q.get('state'));
      if (!staat || Date.now() - staat.t > 15 * 60000) return naarApp('mislukt');
      if (!q.get('code')) return naarApp('geannuleerd');
      const { status, r } = await vraagGoogle(geheim, { grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirect });
      if (status !== 200 || !r.refresh_token) {
        console.error('inloggen mislukt', status, r.error || 'geen vernieuwingssleutel');
        return naarApp('mislukt');
      }
      if (!(r.scope || '').split(' ').includes(SCOPE)) return naarApp('toestemming');
      // Achter het #: dat deel van het adres wordt nooit naar een server gestuurd. De app controleert het kenmerk.
      return naarApp('ok', `#k=${staat.k}&s=${await versleutel(geheim, 'sessie', { v: r.refresh_token })}`);
    }

    return new Response(geheim
      ? `De inlogserver van Kraamhulp is klaar voor gebruik.\n\nZet dit adres bij Google bij "Authorized redirect URIs":\n${redirect}\n`
      : 'De inlogserver draait, maar het geheim GOOGLE_CLIENT_SECRET ontbreekt nog.\nVoeg het toe bij Environment Variables en start een nieuwe deployment.\n',
      { status: geheim ? 200 : 503, headers: { ...BASIS, 'Content-Type': 'text/plain; charset=utf-8' } });
  },
};
