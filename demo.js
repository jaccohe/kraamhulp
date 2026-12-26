// Voorbeeldgegevens voor de demo (index.html?demo). Dit bestand wordt pas opgehaald als iemand de demo opent
// en wordt niet op het apparaat bewaard (zie sw.js). Alles is verzonnen en wordt hier berekend, teruggerekend
// vanaf nu, zodat de demo nooit veroudert. index.html roept demoGegevens() aan.
function demoGegevens() {
  const DAG = 864e5, UUR = 36e5, MIN = 6e4, nu = Date.now(), DAGEN = 38;
  // Vaste reeks "toevallige" getallen: de demo ziet er elke keer hetzelfde uit
  let zaad = 20;
  const rnd = () => { zaad = (zaad + 0x6D2B79F5) | 0; let t = Math.imul(zaad ^ (zaad >>> 15), 1 | zaad); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const tussen = (a, z) => a + rnd() * (z - a), rond = (x, stap) => Math.round(x / stap) * stap;
  const middernacht = n => { const d = new Date(nu); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  // n dagen geleden om u:m
  const op = (n, u, m = 0) => middernacht(n).setHours(u, m, 0, 0);

  const geboren = op(DAGEN, 9, 12);
  const babies = [
    { babyId:'demo-a', naam:'Saar', geboortemoment:geboren, geboortegewicht:2280, lengte:45, geslacht:'v', zwangerschap:35, hoofdomtrek:31.5 },
    { babyId:'demo-b', naam:'Mees', geboortemoment:geboren + 2 * MIN, geboortegewicht:2410, lengte:46, geslacht:'m', zwangerschap:35, hoofdomtrek:32 },
    { babyId:'demo-c', naam:'Fien', geboortemoment:geboren + 5 * MIN, geboortegewicht:2130, lengte:44, geslacht:'v', zwangerschap:35, hoofdomtrek:31 },
  ];
  const log = [];
  const zet = (t, babyId, type, waarde = '', details = {}, extra = {}) => {
    if (t > nu || t < geboren) return;
    const uur = new Date(t).getHours(), dag = (t - geboren) / DAG;
    // de kraamverzorgende is er overdag in de eerste week thuis
    const door = dag > 8 && dag < 16 && uur >= 9 && uur < 15 ? 'Marja (kraamzorg)' : rnd() < 0.55 ? 'Lotte' : 'Daan';
    const iso = new Date(t).toISOString();
    log.push({ id:'demo-' + log.length, tijdstip:iso, babyId, type, waarde, eenheid:TYPES[type].eenheid, details, notitie:'', door, aangemaakt:iso, status:'actief', ...extra });
  };

  babies.forEach((b, nr) => {
    const id = b.babyId, start = b.geboortemoment;
    // Voedingen, van de laatste terug naar de geboorte: elke 2,5 tot 3,5 uur
    let volgende = null, i = 0;
    for (let t = nu - [40, 50, 55][nr] * MIN; t > start + UUR; i++) {
      const dag = (t - start) / DAG, uur = new Date(t).getHours(), nacht = uur >= 22 || uur < 6;
      const borst = nr === 0 ? i % 8 !== 5 : nr === 1 ? i % 2 === 0 : false;
      const duur = Math.round(tussen(15, 22) + Math.max(0, 14 - dag) * 0.6);
      if (borst) zet(t, id, 'borst', duur, { kant:Math.floor(i / (nr + 1)) % 2 ? 'links' : 'rechts' });
      else zet(t, id, 'fles', rond(Math.min(10 + dag * 7, 38 + dag * 0.85) + tussen(-5, 5) - (nr === 2 ? 3 : 0), 5),
        { soort:nr === 2 || (nr === 1 && i % 4 === 1) ? 'kunstvoeding' : 'afgekolfd' });
      // Luiers
      const wissel = t + (duur + 3) * MIN;
      if (i % 3 === nr || (dag < 14 && rnd() < 0.25)) {
        const kleur = dag < 2.5 ? 'zwart/groen (meconium)' : dag < 5 ? 'groenbruin (overgang)' : 'geel';
        zet(wissel, id, 'poep', '', { nat:'ja', kleur, consistentie:dag < 2.5 ? 'kleverig' : 'zacht/brijig' });
      } else if (rnd() < 0.93) zet(wissel, id, 'plas');
      if (rnd() < 0.05 + nr * 0.03) zet(t + (duur + 9) * MIN, id, 'spugen', '', { hoeveel:rnd() < 0.8 ? 'beetje' : 'flink' });
      // Slaap tot vlak voor de volgende voeding; overdag is de baby na de voeding even wakker
      const inSlaap = t + (duur + (nacht ? tussen(5, 14) : tussen(18, 32) + dag * 0.4)) * MIN;
      if (volgende) zet(inSlaap, id, 'slaap', Math.max(20, Math.round((volgende - inSlaap) / MIN - tussen(4, 14))));
      volgende = t;
      t -= (tussen(152, 192) + dag * 0.35) * MIN;
    }
    if (nr === 2) zet(nu - 14 * MIN, id, 'slaap', '', {}, { status:'lopend' });

    // Metingen
    const g = b.geboortegewicht, laagste = g * [0.94, 0.95, 0.93][nr], perDag = [29, 32, 27][nr];
    for (const d of [2, 3, 5, 7, 9, 12, 15, 20, 26, 32, DAGEN - 1]) {
      const kg = d <= 3 ? g - (g - laagste) * d / 3 : laagste + (d - 3) * perDag * Math.min(1, 0.6 + d * 0.03) + tussen(-12, 12);
      zet(op(DAGEN - d, 10, 5 + nr * 4), id, 'gewicht', rond(kg, 5));
    }
    for (const d of [12, 26, DAGEN - 1]) {
      zet(op(DAGEN - d, 10, 6 + nr * 4), id, 'lengte', rond(b.lengte + d * 0.135 + nr * 0.1, 0.5));
      zet(op(DAGEN - d, 10, 7 + nr * 4), id, 'hoofdomtrek', rond(b.hoofdomtrek + d * 0.085, 0.1));
    }
    for (let d = 1; d <= DAGEN; d++) if (d <= 16 || d % 5 === 0) {
      zet(op(DAGEN - d, 8, 10 + nr * 3), id, 'temp', rond(tussen(36.7, 37.2), 0.1));
      if (d <= 9) zet(op(DAGEN - d, 20, 5 + nr * 3), id, 'temp', rond(tussen(36.7, 37.2), 0.1));
    }
    // Vitamines vanaf dag 8; vandaag zijn ze alleen nog voor Saar afgevinkt
    for (let d = 8; d <= DAGEN; d++) if (d < DAGEN || !nr) for (const soort of ['D', 'K']) zet(op(DAGEN - d, 7, 40 + nr), id, 'vitamine', '', { soort });
  });

  // Neusdruppels: vaak gebruikt in de laatste dagen, dus Mees krijgt er een eigen knop voor
  for (let n = 5; n >= 0; n--) for (const u of [7, 13, 19]) zet(op(n, u, 20), 'demo-b', 'medicijn', '', { naam:'Neusdruppels (zoutoplossing)', dosis:'2 druppels per neusgat' });

  // Notities en mijlpalen: [baby, dagen na de geboorte, uur, ...]
  for (const [b, d, u, tekst] of [
    [0, 4, 14, 'Drinkt steeds beter aan de borst.'], [2, 10, 11, 'Fien drinkt rustiger met de kleine speen.'], [1, 13, 12, 'Navel ziet er goed uit volgens de kraamzorg.'],
    [0, 24, 16, 'Vraag voor het consultatiebureau: hoe lang doorgaan met wakker maken voor de voeding?'], [1, DAGEN - 5, 9, 'Snottert een beetje, geen koorts. Neusdruppels gestart.'],
    [2, DAGEN - 1, 21, 'Lag een half uur tevreden om zich heen te kijken.'],
  ]) zet(op(DAGEN - d, u, 15), babies[b].babyId, 'notitie', '', {}, { notitie:tekst });
  const mijlpaal = (b, d, u, mid, notitie = '') => {
    const m = MIJLPALEN.find(x => x.id === mid);
    if (m) zet(op(DAGEN - d, u, 30), babies[b].babyId, 'mijlpaal', '', { id:m.id, label:m.label, icon:m.icon }, { notitie });
  };
  for (const b of [0, 1, 2]) {
    mijlpaal(b, 8, 21, 'thuis', b ? '' : 'Eindelijk met z’n vijven thuis!');
    mijlpaal(b, 10 + b, 11, 'badje', ['Vond het heerlijk', 'Protesteerde luid', 'Viel bijna in slaap'][b]);
    mijlpaal(b, 11 + b, 9, 'navel');
    mijlpaal(b, 18, 14, 'wandeling', b ? '' : 'Rondje park, veel bekijks');
    mijlpaal(b, 26, 10, 'cb');
  }
  mijlpaal(1, 21, 16, 'draagzak', 'Meteen in slaap bij papa');
  mijlpaal(0, DAGEN - 1, 13, 'opa-oma', 'Drie baby’s, vier armen');

  // Moeder: kolven, melkvoorraad, herstel en medicijnen
  for (let d = 0; d <= DAGEN; d++) {
    let portie = 0;
    for (const u of [7, 10, 13, 16, 19, 22]) {
      const t = op(DAGEN - d, u, Math.floor(tussen(0, 40))), vol = Math.min(8 + d * 7, 78 + d * 0.9) * tussen(0.85, 1.15);
      const links = rond(vol * 0.46, 5), rechts = rond(vol * 0.54, 5);
      zet(t, 'moeder', 'kolven', links + rechts, { links, rechts, min:Math.round(tussen(14, 22)) });
      const geleden = DAGEN - d;
      const plek = geleden <= 1 && (u === 13 || u === 22) ? 'koelkast' : [4, 6, 9, 13].includes(geleden) && u === 10 ? 'vriezer' : null;
      if (plek) zet(t + MIN, 'moeder', 'voorraad', links + rechts, { plek, nr:++portie, ...(geleden === 13 ? { ontdooid:new Date(nu - 5 * UUR).toISOString() } : {}) });
    }
    if (d && (d <= 10 || d % 4 === 0 || d === DAGEN - 1)) {
      const temp = rond(tussen(36.6, 37.3), 0.1);
      zet(op(DAGEN - d, 9, 30), 'moeder', 'herstel', temp, { temp, pijn:String(Math.max(0, Math.round(6 - d * 0.4))), bloed:d <= 9 ? 'normaal' : 'weinig',
        stemming:d === 3 || d === 4 ? 'wisselend' : d % 3 === 2 ? 'moe' : 'goed' }, { notitie:d === 3 ? 'Kraamtranen, hoort erbij.' : '' });
    }
    if (d && d <= 7) for (const u of [8, 14, 20]) zet(op(DAGEN - d, u), 'moeder', 'medicijn', '', { naam:'Paracetamol', dosis:'1000 mg', interval:6 });
  }
  zet(nu - 2 * UUR, 'moeder', 'medicijn', '', { naam:'Paracetamol', dosis:'500 mg', interval:6 });
  const herinner = (tekst, om, herhaal) => zet(nu - 3 * UUR, 'moeder', 'herinnering', '', { tekst, om:new Date(om).toISOString(), ...(herhaal ? { herhaal } : {}) });
  herinner('Kolven', nu + 80 * MIN, 3);
  herinner('Consultatiebureau bellen', op(-1, 10));

  return {
    babies:babies.map(b => ({ ...b, geboortemoment:new Date(b.geboortemoment).toISOString() })), log:log.sort(byTimeDesc),
    set:{ ...DEFAULT_SET, vitD:'ja', vitK:'ja', toonSlaap:'ja', toonHer:'ja' }, naam:'Lotte',
  };
}
