// Cijfers aflezen van een thermometer, weegschaal of bloeddrukmeter, helemaal op het apparaat zelf. Er gaat geen beeld naar een server
// en er wordt niets bewaard. Dit bestand en de getrainde netwerken (aflezen.bin en aflezen-druk.bin) worden opgehaald als de app is
// geïnstalleerd of bij het eerste gebruik, en daarna door sw.js bewaard, zodat aflezen ook zonder internet werkt.
//
// Het netwerk is een kleine reeks convoluties die van links naar rechts per kolom een cijfer, een punt of niets kiest.
// Het is getraind op nagemaakte schermpjes. Het leest dus nooit zonder controle: zie interpreteer() en de camera hieronder.
(() => {
  const BR = 120, HO = 48, TEKENS = '0123456789.';
  // [kernhoogte, kernbreedte, stap omlaag, stap opzij, kanalen]
  const LAGEN = [[3,3,1,1,12],[3,3,2,2,24],[3,3,1,1,32],[3,3,2,2,48],[3,3,2,1,64],[3,3,2,1,80],[3,1,3,1,96],[1,5,1,1,96],[1,5,1,1,12]];
  const ZEKER = .8;   // een uitsnede met een minder zeker teken telt niet mee
  let net = null;

  // Eén laag, gecompileerd naar WebAssembly met SIMD: vijf tot tien keer zo snel als gewoon JavaScript. Doet precies
  // hetzelfde als laagJs() hieronder, die het overneemt op toestellen zonder SIMD.
  const LAAG_WASM = 'AGFzbQEAAAABEwFgD39/f39/f39/f39/f39/fwACDwEDZW52Bm1lbW9yeQIAIAMCAQAHEQIEbGFhZwAABm1lbW9yeQIACrkDAbYDAwx/AX0BeyABIApBAXRqIAZrIAhtQQFqIRcgAiALQQF0aiAHayAJbUEBaiEYIAVBAnQhGgNAIBIgF0gEQEEAIREDQCARIBhIBEAgBCANIBr8CgAAQQAhBQNAIAUgBkgEQCAIIBJsIAprIAVqIhZBAEggASAWTHJFBEBBACEQA0AgByAQSgRAIAkgEWwgC2sgEGoiD0EASCACIA9MckUEQCAAIAIgFmwgD2ogA2xBAnRqIRMgDCAFIAdsIBBqIANsIBpsaiEUQQAhFQNAIAMgFUoEQCATKgIAIhtDAAAAAFwEQCAb/RMhHEEAIQ8DQCAPIBpJBEAgBCAPaiIZIBn9AAQAIBwgDyAUav0ABAD95gH95AH9CwQAIA9BEGohDwwBCwsLIBVBAWohFSATQQRqIRMgFCAaaiEUDAELCwsgEEEBaiEQDAELCwsgBUEBaiEFDAELCyAORQRAQQAhBQNAIAUgGkkEQCAEIAVqIg8gD/0ABAD9DAAAAAAAAAAAAAAAAAAAAAD96QH9CwQAIAVBEGohBQwBCwsLIBFBAWohESAEIBpqIQQMAQsLIBJBAWohEgwBCwsL';
  const mijnVersie = new URL(document.currentScript?.src || location.href).search;   // ?v=…: hoort bij dezelfde versie

  // De bloeddrukmeter heeft een eigen netwerk van dezelfde vorm, geoefend op regels van twee of drie cijfers met andere
  // regels, een klok en tekentjes eromheen. Eén netwerk voor alles las de thermometer en weegschaal slechter.
  const laden = {};
  async function laad(soort) {
    const naam = soort === 'bloeddruk' ? 'aflezen-druk.bin' : 'aflezen.bin';
    net = await (laden[naam] ??= haal(naam).catch(e => { delete laden[naam]; throw e; }));
  }
  async function haal(naam) {
    const r = await fetch(naam + mijnVersie);
    if (!r.ok) throw new Error('Het afleesonderdeel is niet opgehaald. Controleer je internetverbinding.');
    const buf = await r.arrayBuffer();
    // Geheugen: twee wisselende tussenlagen van 1 MB en daarna de gewichten
    const geheugen = new WebAssembly.Memory({ initial:48 }), alles = new Float32Array(geheugen.buffer);
    let o = 0, cin = 1, plek = 2 ** 21;
    const lagen = LAGEN.map(([kh, kw, sh, sw, uit]) => {
      const n = kh * kw * cin, schaal = new Float32Array(buf, o, uit);
      const b = plek, w = plek + 4 * uit;
      alles.set(new Float32Array(buf, o + 4 * uit, uit), b / 4);
      const q = new Int8Array(buf, o + 8 * uit, uit * n);
      // per ingangskanaal alle uitgangskanalen naast elkaar, zodat ze vier tegelijk te verwerken zijn
      for (let c = 0; c < uit; c++) for (let i = 0; i < n; i++) alles[w / 4 + i * uit + c] = q[c * n + i] * schaal[c];
      o += 8 * uit + Math.ceil(uit * n / 4) * 4;
      plek = w + 4 * uit * n;
      const l = { kh, kw, sh, sw, uit, cin, w, b, ph:kh === 1 || sh === 3 ? 0 : 1, pw:kw >> 1 };
      cin = uit;
      return l;
    });
    let laag = laagJs(alles), snel = false;
    try {
      const bytes = Uint8Array.from(atob(LAAG_WASM), c => c.charCodeAt(0));
      laag = (await WebAssembly.instantiate(bytes, { env:{ memory:geheugen } })).instance.exports.laag;
      snel = true;
    } catch {}
    return { lagen, alles, laag, snel, js:laagJs(alles) };
  }

  // x is hoogte × breedte × kanalen; alle adressen in bytes. Nullen (na de drempel veel voorkomend) worden overgeslagen.
  const laagJs = m => (x, H, W, cin, y, uit, kh, kw, sh, sw, ph, pw, w, b, laatste) => {
    const H2 = Math.floor((H + 2 * ph - kh) / sh) + 1, W2 = Math.floor((W + 2 * pw - kw) / sw) + 1;
    for (let i = 0, p = y / 4; i < H2; i++) for (let j = 0; j < W2; j++, p += uit) {
      for (let c = 0; c < uit; c++) m[p + c] = m[b / 4 + c];
      for (let a = 0; a < kh; a++) {
        const r = i * sh - ph + a;
        if (r < 0 || r >= H) continue;
        for (let d = 0; d < kw; d++) {
          const k = j * sw - pw + d;
          if (k < 0 || k >= W) continue;
          for (let c = 0, van = x / 4 + (r * W + k) * cin, g = w / 4 + (a * kw + d) * cin * uit; c < cin; c++, g += uit) {
            const v = m[van + c];
            if (v !== 0) for (let q = 0; q < uit; q++) m[p + q] += v * m[g + q];
          }
        }
      }
      if (!laatste) for (let c = 0; c < uit; c++) if (m[p + c] < 0) m[p + c] = 0;
    }
  };

  // grijs: Float32Array van HO × BR. Geeft { tekst, zeker }. Naast elkaar liggende kolommen met hetzelfde teken horen bij
  // elkaar; zeker is de kans van het minst zekere teken.
  function lees(grijs, traag = false) {
    let som = 0, kw = 0;
    for (const v of grijs) som += v;
    const gem = som / grijs.length;
    for (const v of grijs) kw += (v - gem) ** 2;
    const sd = Math.sqrt(kw / grijs.length) + 4;
    const { lagen, alles } = net, laag = traag ? net.js : net.laag;
    let van = 0, naar = 2 ** 20, H = HO, W = BR;
    for (let i = 0; i < grijs.length; i++) alles[i] = (grijs[i] - gem) / sd;
    lagen.forEach((l, i) => {
      laag(van, H, W, l.cin, naar, l.uit, l.kh, l.kw, l.sh, l.sw, l.ph, l.pw, l.w, l.b, i === lagen.length - 1 ? 1 : 0);
      H = Math.floor((H + 2 * l.ph - l.kh) / l.sh) + 1; W = Math.floor((W + 2 * l.pw - l.kw) / l.sw) + 1;
      [van, naar] = [naar, van];
    });
    const x = alles.subarray(van / 4);
    let tekst = '', vorige = -1, zeker = 1, top = 1;
    for (let j = 0; j < W; j++) {
      const k = x.subarray(j * 12, j * 12 + 12);
      let best = 0, tot = 0;
      for (let c = 1; c < 12; c++) if (k[c] > k[best]) best = c;
      for (let c = 0; c < 12; c++) tot += Math.exp(k[c] - k[best]);
      if (best !== vorige) { zeker = Math.min(zeker, top); top = 0; if (best) tekst += TEKENS[best - 1]; }
      top = Math.max(top, 1 / tot);
      vorige = best;
    }
    return { tekst, zeker:Math.min(zeker, top) };
  }

  // Uitsnede [x, y, b, h] van een video, foto of canvas lezen. Gekleurde schermpjes (blauw, groen, oranje) hebben in
  // gewoon grijs te weinig contrast; daarom ook lezen op de felste kleur, en de zekerste van de twee nemen.
  const half = document.createElement('canvas');
  // soort 'grijs' of 'fel' leest er maar één: twee keer zo snel, om alleen te zoeken waar iets staat.
  // Met links en rechts erbij telt alleen wat daartussen staat; de rand loopt dan door, alsof het scherm verder leeg is.
  function leesVlak(bron, [x, y, b, h, links = x, rechts = x + b], soort) {
    // In stappen verkleinen: in één keer van groot naar klein laat dunne streepjes wegvallen
    half.width = BR * 4; half.height = HO * 4;
    const hc = half.getContext('2d', { willReadFrequently:true });
    hc.imageSmoothingQuality = 'high';
    links = Math.max(x, links); rechts = Math.min(x + b, rechts);
    const naar = v => (v - x) / b * BR * 4;
    hc.drawImage(bron, links, y, rechts - links, h, naar(links), 0, naar(rechts) - naar(links), HO * 4);
    if (links > x) hc.drawImage(bron, links, y, 2, h, 0, 0, naar(links) + 1, HO * 4);
    if (rechts < x + b) hc.drawImage(bron, rechts - 2, y, 2, h, naar(rechts) - 1, 0, BR * 4 - naar(rechts) + 1, HO * 4);
    const d = hc.getImageData(0, 0, BR * 4, HO * 4).data;
    const grijs = new Float32Array(BR * HO), fel = new Float32Array(BR * HO);
    for (let i = 0; i < HO * 4; i++) for (let j = 0; j < BR * 4; j++) {
      const p = (i * BR * 4 + j) * 4, q = (i >> 2) * BR + (j >> 2);
      grijs[q] += (d[p] * .299 + d[p + 1] * .587 + d[p + 2] * .114) / 16;
      fel[q] += Math.max(d[p], d[p + 1], d[p + 2]) / 16;
    }
    if (soort) return lees(soort === 'fel' ? fel : grijs);
    const a = lees(grijs), c = lees(fel);
    if (a.tekst && c.tekst && a.tekst !== c.tekst && Math.min(a.zeker, c.zeker) >= ZEKER) return { tekst:'', zeker:0 };   // spreken elkaar tegen
    return (c.tekst && c.zeker > a.zeker) || !a.tekst ? c : a;
  }

  // Van gelezen tekens naar { waarde, uit } voor het invulveld, of null als het geen mogelijke meting is.
  // verwacht = { min, max }: wat gezien de vorige meting of de leeftijd te verwachten is. Dat helpt alleen om te kiezen
  // tussen gram en kg als er geen komma is gelezen, en om te waarschuwen (vreemd). De gelezen cijfers veranderen nooit
  // en een afwijkende waarde wordt altijd getoond: juist koorts of gewichtsverlies wijkt af.
  function interpreteer(soort, t, verwacht) {
    if (soort === 'getal') return /^\d{2,3}$/.test(t) && t >= 30 && t <= 260 ? { waarde:Number(t) } : null;   // één regel van de bloeddrukmeter
    if (soort === 'bloeddruk') {
      const [boven, onder, pols] = t.split('/').map(Number);
      // Dezelfde grenzen als het formulier. verwacht heeft hier per getal een [min, max].
      if (!(boven >= 60 && boven <= 260 && onder >= 30 && onder <= 160 && onder < boven && pols >= 30 && pols <= 220)) return null;
      const w = { boven, onder, pols };
      return { waarde:w, uit:`${boven}/${onder}, hartslag ${pols}`, vreemd:!!verwacht && Object.keys(w).some(k => w[k] < verwacht[k][0] || w[k] > verwacht[k][1]) };
    }
    const m = /^(\d+)(?:\.(\d+))?$/.exec(t);
    if (!m) return null;
    const [, heel, deel] = m, v = Number(t);
    const past = w => !verwacht || (w >= verwacht.min && w <= verwacht.max);
    const uitkomst = (waarde, uit) => ({ waarde, uit, vreemd:!past(waarde) });
    if (soort === 'temp') {
      if (deel == null) return /^\d{3}$/.test(heel) ? interpreteer('temp', `${heel.slice(0, 2)}.${heel[2]}`, verwacht) : null;
      return deel.length <= 2 && v >= 34 && v <= 43 ? uitkomst(v, `${t.replace('.', ',')} °C`) : null;
    }
    // Gewicht in gram: met een komma en een klein getal is het kg, anders gram
    const kg = x => { const g = Math.round(x * 1000); return g >= 500 && g <= 20000 ? uitkomst(g, `${String(x).replace('.', ',')} kg`) : null; };
    if (deel != null && v < 100) { const u = kg(v); return u && { ...u, uit:`${t.replace('.', ',')} kg` }; }
    // Geen komma gelezen en als gram onverwacht, maar met een komma ertussen (551 als 5,51 kg) wel zoals verwacht
    if (deel == null && verwacht && !past(v)) for (const d of [100, 10]) { const u = kg(v / d); if (u && past(u.waarde)) return { ...u, geenKomma:true }; }
    return v >= 500 && v <= 20000 && (deel == null || deel.length === 1) ? uitkomst(Math.round(v), `${t.replace('.', ',')} g`) : null;
  }

  // Meerdere uitsneden rond hetzelfde vlak; een lezing telt alleen als er genoeg hetzelfde zeggen en niets sterk tegenspreekt.
  // Een half getal door een krappe uitsnede (36 van 36,1) is geen tegenspraak, zolang dat stuk zelf geen meting kan zijn.
  // Dezelfde cijfers met en zonder komma (1234 en 123,4) wel, en weegt zwaarder, tenzij er hetzelfde uitkomt.
  function stem(bron, vlakken, soort, verwacht) {
    const telling = new Map();
    for (const v of vlakken) {
      const r = leesVlak(bron, v);
      if (r.zeker < ZEKER || !/\d/.test(r.tekst)) continue;
      const [n, g] = telling.get(r.tekst) || [0, 0];
      telling.set(r.tekst, [n + 1, g + (r.zeker - ZEKER) / (1 - ZEKER)]);
    }
    const waarde = t => interpreteer(soort, t, verwacht)?.waarde, kaal = t => t.replace(/\./g, '');
    // een uitsnede die net zeker genoeg is, weegt bijna niets; een heel zekere weegt 1
    const lijst = [...telling].map(([t, [n, g]]) => [t, n, g]).sort((a, b) => b[2] - a[2]);
    const een = lijst.find(([t]) => waarde(t) != null) || lijst[0];
    if (!een || een[1] < 2) return null;
    for (const [t, , g] of lijst) {
      if (t === een[0] || (waarde(t) != null && waarde(t) === waarde(een[0]))) continue;
      if (waarde(t) == null && kaal(een[0]).includes(kaal(t)) && kaal(t) !== kaal(een[0])) continue;
      if (een[2] < (kaal(t) === kaal(een[0]) ? 5 : 3) * g) return null;
    }
    return een[0];
  }
  const rond = ([x, y, b, h], schalen, dx = 0, dy = 0) => schalen.map(s => [x + b / 2 + dx * b - b * s / 2, y + h / 2 + dy * h - h * s / 2, b * s, h * s]);

  // Bloeddrukmeter: drie getallen onder elkaar (bovendruk, onderdruk, hartslag) in een staand vlak. Eerst van boven naar
  // beneden zoeken waar de regels staan, daarna elke regel apart lezen met stem(). Alleen met precies drie regels is
  // zeker welk getal wat is; anders komt er null terug.
  // Geeft { tekst:'boven/onder/hartslag', rijen }; met de rijen van het vorige beeld hoeft het zoeken niet opnieuw.
  // Een rij is [midden, hoogte, breedte, links, rechts]; wat buiten links en rechts staat, telt niet mee.
  function leesRijen(bron, rijen) {
    const t = rijen.map(([mx, my, b, l, r]) => stem(bron, [.94, 1.1].flatMap(s => [-.03, .03].map(d => {
      const w = b * s;
      return [mx - w / 2, my + d * b - w / 5, w, w / 2.5, l, r];
    })), 'getal'));
    return t.every(x => x && interpreteer('getal', x)) ? { tekst:t.join('/'), rijen } : null;
  }
  // Getallen tussen links en rechts, van hoogte van tot tot; de best gelezen eerst. eenheid is de breedte van het schermpje.
  function zoekRegels(bron, links, rechts, van, tot, eenheid, schalen, kleur) {
    const mx = (links + rechts) / 2, groepen = [];
    for (const s of schalen) for (let my = van; my < tot; my += eenheid * .08) {
      const w = eenheid * s, r = leesVlak(bron, [mx - w / 2, my - w / 5, w, w / 2.5, links, rechts], kleur);
      if (r.zeker >= .9 && interpreteer('getal', r.tekst)) groepen.push([{ t:r.tekst, my, w, g:(r.zeker - ZEKER) / (1 - ZEKER) }]);
    }
    // Hetzelfde getal vlak onder elkaar is één regel
    const regels = [];
    for (const [l] of groepen.sort((p, q) => p[0].my - q[0].my)) {
      const g = regels.find(k => k[0].t === l.t && l.my - k[k.length - 1].my < eenheid * .13);
      g ? g.push(l) : regels.push([l]);
    }
    return regels.map(k => {
      const g = k.reduce((som, l) => som + l.g, 0), gem = v => k.reduce((som, l) => som + l[v] * l.g, 0) / g;
      return { t:k[0].t, g, plek:[mx, gem('my'), gem('w'), links, rechts] };
    }).filter(l => l.g >= 1.2).sort((p, q) => q.g - p.g);
  }
  function drieRijen(bron, [x, y, b, h], kleur = 'grijs') {
    const gekozen = [];
    // Wat dicht bij een beter gelezen regel staat, is een half getal van diezelfde regel
    for (const l of zoekRegels(bron, x, x + b, y + b * .06, y + h, b, [1, 1.25, 1.55], kleur))
      if (gekozen.every(k => Math.abs(k.plek[1] - l.plek[1]) > b * .22)) gekozen.push(l);
    gekozen.sort((p, q) => p.plek[1] - q.plek[1]);
    if (gekozen.length === 2) {
      // Vaak staat links van de hartslag een klok. Dan alleen het rechterdeel lezen, op drie plekken afgesneden: een krappere
      // snede mag een cijfer missen (130 en 30), maar niets anders zeggen.
      const onder = gekozen[1].plek[1], lezingen = [.5, .56, .62].map(d =>
        zoekRegels(bron, x + b * d, x + b, onder + b * .24, Math.min(y + h * 1.05, onder + b * .66), b, [.9, 1.15], kleur)[0]).filter(Boolean);
      if (lezingen.length > 1 && lezingen.every(l => lezingen[0].t.endsWith(l.t))) gekozen.push(lezingen[0]);
    }
    return gekozen.length === 3 ? leesRijen(bron, gekozen.map(k => k.plek)) : null;
  }

  // ---------- Camera en foto ----------
  const el = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v);
    e.append(...kids);
    return e;
  };
  const STIJL = `
    #aflezen { width:min(94vw,460px); }
    #aflezen .beeld { position:relative; overflow:hidden; border-radius:14px; background:#000; aspect-ratio:1; }
    #aflezen .beeld.foto { aspect-ratio:auto; }
    #aflezen video { width:100%; height:100%; object-fit:cover; display:block; }
    #aflezen .beeld canvas { width:100%; display:block; }
    #aflezen .kader { position:absolute; left:14%; width:72%; top:50%; aspect-ratio:2.5; transform:translateY(-50%);
                      border:3px solid #fff; border-radius:12px; box-shadow:0 0 0 999px #0007; }
    #aflezen .kader.staand { left:20%; width:60%; aspect-ratio:.75; }
    #aflezen .klopt { width:100%; margin-top:10px; font-size:1.25rem; }
    #aflezen .klopt[hidden] { display:none; }
    #aflezen .kader.bijna { border-color:#7bd88f; }`;
  const KADER = .72, STAAND = .6;   // deel van de breedte, gelijk aan .kader hierboven
  const TITEL = { temp:'Thermometer', gewicht:'Weegschaal', bloeddruk:'Bloeddrukmeter' };
  const UITLEG = {
    temp:'Houd het schermpje van de thermometer in het kader, zo groot mogelijk en recht.',
    gewicht:'Houd de cijfers van de weegschaal in het kader, zo groot mogelijk en recht.',
    bloeddruk:'Houd de drie getallen onder elkaar in het kader, zo groot mogelijk en recht.',
  };

  const MAG = { temp:'een temperatuur tussen 34 en 43 °C', gewicht:'een gewicht tussen 500 gram en 20 kg', bloeddruk:'een mogelijke bloeddruk met hartslag' };

  function knip(bron, [x, y, b, h]) {
    const hoog = Math.round(300 * h / b), c = el('canvas', { width:300, height:hoog });
    c.getContext('2d').drawImage(bron, x, y, b, h, 0, 0, 300, hoog);
    return c;
  }

  // Opent de camera en leest live mee. Een stabiele lezing binnen de verwachting wordt meteen teruggegeven als
  // { waarde, uit, vreemd, beeld }. Een afwijkende lezing (koorts, een flink ander gewicht, hoge bloeddruk) of een waarvan de komma is
  // geraden, geeft hij pas terug na een tik, zodat een leesfout daar niet ongemerkt in het veld komt.
  // Sluit de gebruiker het scherm, dan komt er null terug.
  // beeld is de uitsnede om mee te vergelijken; die staat alleen in het geheugen.
  function open(soort, verwacht) {
    return new Promise(klaar => {
      const druk = soort === 'bloeddruk';
      let stream = null, dicht = false, uitslag = null, nu = null, begin = 0, reeks = [], stabiel = null, sinds = 0, rijen = null, kleur = 'fel';
      const tekst = el('p', { class:'muted', role:'status' }, 'Camera starten…');
      const video = el('video', { playsinline:'', muted:'', autoplay:'' }), kader = el('div', { class:druk ? 'kader staand' : 'kader' });
      video.muted = true;
      const beeld = el('div', { class:'beeld' }, video, kader);
      const klopt = el('button', { type:'button', class:'klopt', hidden:'', onclick:() => { uitslag = nu; dlg.close(); } });
      const kies = el('input', { type:'file', accept:'image/*', hidden:'', onchange:() => kies.files[0] && foto(kies.files[0]) });
      const dlg = el('dialog', { id:'aflezen' }, el('style', {}, STIJL),
        el('h2', {}, `📷 ${TITEL[soort]} aflezen`), beeld, klopt, tekst, kies,
        el('div', { class:'row' },
          el('button', { type:'button', class:'secondary', onclick:() => dlg.close() }, 'Sluiten'),
          el('button', { type:'button', class:'secondary', onclick:() => { kies.value = ''; kies.click(); } }, 'Foto kiezen')));
      const stopCamera = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; };
      const verborgen = () => { if (document.hidden && stream) dlg.close(); };
      dlg.addEventListener('close', () => {
        dicht = true; stopCamera(); dlg.remove(); document.removeEventListener('visibilitychange', verborgen); klaar(uitslag);
      });
      document.addEventListener('visibilitychange', verborgen);
      const kanNiet = t => `Ik lees ${t.replace('.', ',')}, maar dat is niet ${MAG[soort]}. Kijk of alle cijfers in beeld zijn, of typ ${druk ? 'de getallen' : 'de waarde'} zelf.`;
      const vraag = () => nu.geenKomma ? 'Ik zie geen komma en heb hem zelf geplaatst. Kijk of dat klopt met het schermpje.'
        : `Let op: dit is anders dan verwacht. Kijk goed of ${druk ? 'elk cijfer klopt' : 'elk cijfer en de komma kloppen'} met het schermpje.`;
      const direct = w => w && !w.vreemd && !w.geenKomma;
      const vulIn = (w, bron, vlak) => { uitslag = { ...w, beeld:knip(bron, vlak) }; navigator.vibrate?.(40); dlg.close(); };
      // De laatste afwijkende lezing blijft staan als het beeld even wegvalt, zodat er rustig op te tikken is
      const toon = (t, bron, vlak) => {
        const w = t && interpreteer(soort, t, verwacht);
        nu = w ? { ...w, tekst:t, beeld:knip(bron, vlak) } : null;
        klopt.hidden = !nu;
        klopt.textContent = nu ? `Toch invullen: ${w.uit}` : '';
      };

      // Eén keer per beeld het vierkant dat te zien is (object-fit:cover) overnemen; daaruit komen alle uitsneden
      const beeldje = el('canvas', { width:900, height:900 }), bc = beeldje.getContext('2d', { willReadFrequently:true });
      const vlak = druk ? [450 - 450 * STAAND, 450 - 600 * STAAND, 900 * STAAND, 1200 * STAAND] : [450 - 450 * KADER, 450 - 180 * KADER, 900 * KADER, 360 * KADER];
      const leesBeeld = () => {
        if (!druk) return stem(beeldje, rond(vlak, [1.2, 1, .84, .7]), soort, verwacht);
        let r = rijen && leesRijen(beeldje, rijen);
        if (!r) r = drieRijen(beeldje, vlak, kleur = kleur === 'fel' ? 'grijs' : 'fel');   // om en om, tot het lukt
        rijen = r && r.rijen;
        return r && r.tekst;
      };
      function kijk() {
        if (dicht || !stream) return;
        if (video.videoWidth) {
          const z = Math.min(video.videoWidth, video.videoHeight);
          bc.drawImage(video, (video.videoWidth - z) / 2, (video.videoHeight - z) / 2, z, z, 0, 0, 900, 900);
          const t = leesBeeld();
          // Pas invullen als van de laatste vijf beelden er drie hetzelfde zeggen en geen enkel beeld iets anders
          reeks = [...reeks, t].slice(-5);
          const goed = reeks.filter(Boolean);
          kader.classList.toggle('bijna', goed.length > 0);
          if (goed.length >= 3 && goed.every(x => x === goed[0])) {
            begin = Date.now();
            if (goed[0] !== stabiel) { stabiel = goed[0]; sinds = begin; }
            const w = interpreteer(soort, stabiel, verwacht);
            if (direct(w)) {
              // Een weegschaal schommelt eerst: het getal moet even blijven staan. En stond er net een afwijkende lezing,
              // dan moeten alle vijf de beelden het eens zijn: het verwachte getal mag koorts niet wegdrukken.
              if (begin - sinds >= (soort === 'gewicht' ? 700 : 0) && (!nu || goed.length === 5)) return vulIn(w, beeldje, vlak);
            } else if (stabiel !== nu?.tekst) {
              toon(stabiel, beeldje, vlak);
              tekst.textContent = nu ? vraag() : kanNiet(stabiel);
              if (nu) navigator.vibrate?.(40);
            }
          } else stabiel = null;
          if (!nu && Date.now() - begin > 9000) tekst.textContent = 'Lukt het niet? Kom dichterbij, houd de telefoon recht boven het scherm en voorkom schaduw en spiegeling. Zelf typen kan ook.';
        }
        volgende();
      }
      // Steeds een nieuw camerabeeld, met minstens 80 ms ertussen: drie keer hetzelfde beeld lezen bewijst niets
      let laatst = 0;
      function volgende() {
        const door = () => { if (performance.now() - laatst < 80) return volgende(); laatst = performance.now(); kijk(); };
        if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(door); else setTimeout(door, 40);
      }

      async function foto(bestand) {
        stopCamera();
        let b;
        try { b = await createImageBitmap(bestand); } catch { tekst.textContent = 'Deze foto kan niet worden geopend. Kies een andere.'; return; }
        const k = Math.min(1, 2400 / Math.max(b.width, b.height)), c = el('canvas', { width:Math.round(b.width * k), height:Math.round(b.height * k) });
        c.getContext('2d', { willReadFrequently:true }).drawImage(b, 0, 0, c.width, c.height);
        b.close();
        toon(null);
        beeld.classList.add('foto');
        beeld.replaceChildren(c);
        const waar = druk ? 'het middelste van de drie getallen' : 'het midden van de cijfers';
        tekst.textContent = `Tik op ${waar}.`;
        c.onclick = ev => {
          const r = c.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * c.width, y = (ev.clientY - r.top) / r.height * c.height;
          tekst.textContent = 'Lezen…';
          setTimeout(async () => {
            try { await laad(soort); } catch (e) { tekst.textContent = e.message; return; }
            if (druk) {
              // De maat van het schermpje op de foto is onbekend: meerdere proberen. Klaar als twee maten hetzelfde
              // geven; spreken ze elkaar tegen, dan niets.
              const gelukt = [];
              for (const k of ['grijs', 'fel']) for (const s of [.3, .38, .48, .23, .6, .18, .76]) {
                if (gelukt.length > 1) break;
                const w = s * c.width, v = [x - w / 2, y - w / 1.5, w, w / .75], d = drieRijen(c, v, k);
                if (d && interpreteer(soort, d.tekst)) gelukt.push({ t:d.tekst, v });
              }
              const een = gelukt[0], eens = een && gelukt.every(g => g.t === een.t);
              const w = eens && interpreteer(soort, een.t, verwacht);
              if (direct(w)) return vulIn(w, c, een.v);
              toon(eens ? een.t : null, c, een?.v);
              tekst.textContent = nu ? vraag() : `Niet goed te lezen. Tik precies op ${waar}, kies een foto van dichterbij of typ de getallen zelf.`;
              return;
            }
            const vlakken = [.13, .15, .17, .2, .23, .26, .3, .35, .4, .46, .53, .61, .7, .8, .92].flatMap(s => { const w = s * c.width; return [-.05, .05].map(d => [x - w / 2 + d * w, y - w / 5, w, w / 2.5]); });
            const t = stem(c, vlakken, soort, verwacht);
            const vlak = t && vlakken.find(v => leesVlak(c, v).tekst === t), w = t && interpreteer(soort, t, verwacht);
            if (direct(w)) return vulIn(w, c, vlak);
            toon(t, c, vlak);
            if (t) tekst.textContent = nu ? vraag() : kanNiet(t);
            else tekst.textContent = `Niet goed te lezen. Tik precies op ${waar}, kies een foto van dichterbij of typ de waarde zelf.`;
          }, 30);
        };
      }

      document.body.append(dlg);
      dlg.showModal();
      (async () => {
        try {
          // Tegelijk: de camera starten en de lezer klaarzetten
          const lezer = laad(soort);
          lezer.catch(() => {});
          const s = await navigator.mediaDevices.getUserMedia({ audio:false, video:{ facingMode:'environment', width:{ ideal:1920 }, height:{ ideal:1080 } } });
          if (dicht || beeld.classList.contains('foto')) { s.getTracks().forEach(t => t.stop()); return; }
          stream = s; video.srcObject = s; begin = Date.now();
          // Iets inzoomen: dan hoeft de telefoon niet zo dichtbij dat de camera niet meer scherpstelt
          const spoor = s.getVideoTracks()[0], zoom = spoor.getCapabilities?.().zoom;
          if (zoom?.max >= 2) spoor.applyConstraints({ advanced:[{ zoom:2 }] }).catch(() => {});
          tekst.textContent = UITLEG[soort] + ' De app leest live mee.';
          await lezer;
          begin = Date.now();
          volgende();
        } catch (e) {
          if (dicht) return;
          const gelukt = await laad(soort).then(() => true, stopCamera);
          tekst.textContent = gelukt ? 'De camera is niet beschikbaar of niet toegestaan. Kies een foto, of typ de waarde zelf.'
            : 'Het afleesonderdeel is niet opgehaald. Controleer je internetverbinding, of typ de waarde zelf.';
        }
      })();
    });
  }

  window.KHAflezen = { laad, snel:() => net.snel, lees, leesVlak, interpreteer, stem, rond, drieRijen, leesRijen, open };
})();
