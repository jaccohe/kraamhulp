// Voorbeeldgegevens voor de demo (index.html?demo). Dit bestand wordt pas opgehaald als iemand de demo opent
// en wordt niet op het apparaat bewaard (zie sw.js). Alles is verzonnen en wordt hier berekend, teruggerekend
// vanaf nu, zodat de demo nooit veroudert. index.html roept demoGegevens() aan.
// De spreiding volgt ruwweg gepubliceerde cijfers: slaap 0-2 maanden gemiddeld 14,6 uur per etmaal (9,3-20,0;
// Galland e.a. 2012) en 4-13 voedingen per dag van 12-67 minuten (Kent e.a. 2006 en 2013, voldragen baby's).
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
    // Voedingen, van de laatste terug naar de geboorte. Elke baby heeft een eigen tempo, en geen dag is gelijk:
    // clusteren in de avond, regeldagen, onrustige nachten en dagen waarop niet alles is ingevuld.
    const tempo = [0.98, 1.04, 1.1][nr], regel = [[10, 11, 22, 23], [12, 21, 33], [9, 20, 34]][nr], onrustig = [[6, 19, 31], [15, 16, 28], [8, 25, 35]][nr], half = [[17, 29], [18, 30], [17, 27]][nr];
    const perDag = Array.from({ length:DAGEN + 2 }, () => ({ f:tussen(0.86, 1.14), cluster:rnd() < [0.65, 0.45, 0.2][nr] }));
    let volgende = null, i = 0, zonderPoep = 0;
    for (let t = nu - [40, 50, 55][nr] * MIN; t > start + UUR; i++) {
      const dag = (t - start) / DAG, d = Math.floor(dag), uur = new Date(t).getHours(), nacht = uur >= 23 || uur < 6, avond = uur >= 18 && uur < 23;
      const slordig = half.includes(d), wakkereNacht = nacht && onrustig.includes(d);
      const log1 = (...a) => { if (!slordig || rnd() < 0.55) zet(...a); };
      // achteraf ingevulde tijden zijn vaak afgerond op vijf minuten
      const tijd = x => rnd() < 0.35 && x < nu - 5 * MIN ? rond(x, 5 * MIN) : x;
      const kansBorst = nr === 0 ? Math.min(0.92, 0.45 + dag * 0.04) : nr === 1 ? Math.min(0.6, 0.25 + dag * 0.02) : 0.04;
      const borst = i ? rnd() < kansBorst : nr < 2;
      const duur = Math.round(borst ? tussen(9, 24) + (rnd() < 0.2 ? tussen(5, 18) : 0) + Math.max(0, 12 - dag) * 0.5 : tussen(12, 25));
      if (borst) zet(tijd(t), id, 'borst', duur, { kant:rnd() < 0.12 ? 'beide' : i % 2 ? 'links' : 'rechts' });
      else zet(tijd(t), id, 'fles', Math.max(5, rond(Math.min(8 + dag * 7, 40 + dag * 0.9) * tussen(0.72, 1.25) * (avond ? 0.88 : 1), 5)),
        { soort:rnd() < [0.05, 0.4, 0.8][nr] ? 'kunstvoeding' : 'afgekolfd' });
      // Luiers; de laatste dagen altijd genoeg, anders begint de demo met een waarschuwing
      const wissel = t + (rnd() < 0.3 ? -tussen(3, 9) : duur + tussen(1, 12)) * MIN, vast = dag > DAGEN - 3;
      if (vast ? i % 3 === nr : zonderPoep > 4 || rnd() < (dag < 14 ? 0.4 : 0.32) - nr * 0.03) {
        zonderPoep = 0;
        const details = { nat:vast || rnd() < 0.85 ? 'ja' : 'nee' };
        if (rnd() < 0.7) details.kleur = dag < 2.5 ? 'zwart/groen (meconium)' : dag < 5 ? 'groenbruin (overgang)' : 'geel';
        if (rnd() < 0.5) details.consistentie = dag < 2.5 ? 'kleverig' : rnd() < 0.85 ? 'zacht/brijig' : 'waterig';
        log1(Math.min(wissel, nu), id, 'poep', '', details);
      } else { zonderPoep++; if (vast || rnd() < 0.92) log1(tijd(wissel), id, 'plas'); }
      if (rnd() < 0.05 + nr * 0.03) log1(t + (duur + tussen(4, 30)) * MIN, id, 'spugen', '', { hoeveel:rnd() < 0.8 ? 'beetje' : 'flink' });
      // Slaap tussen twee voedingen: soms kort, soms in twee stukken, soms helemaal niet
      if (volgende) {
        const a = t + (duur + (wakkereNacht ? tussen(35, 80) : nacht ? tussen(2, 14) : avond ? tussen(12, 55) : tussen(5, 38))) * MIN, z = volgende - tussen(2, 16) * MIN, m = (z - a) / MIN;
        const slaap = (van, min) => log1(tijd(van), id, 'slaap', Math.round(min));
        if (m > 100 && rnd() < (nacht ? 0.12 : 0.3)) { const deel = tussen(0.3, 0.6), pauze = tussen(12, 35); slaap(a, m * deel); slaap(a + (m * deel + pauze) * MIN, m * (1 - deel) - pauze); }
        else if (m > 18 && rnd() < 0.95) slaap(a, !nacht && rnd() < 0.18 ? Math.min(m, tussen(18, 45)) : m);
      }
      volgende = t;
      const { f, cluster } = perDag[d], basis = avond && cluster ? tussen(55, 115) : nacht ? tussen(165, 235) + dag * 0.8 : tussen(125, 215);
      t -= Math.max(50, basis * f * tempo * (regel.includes(d) ? 0.8 : 1) * (wakkereNacht ? 0.75 : 1)) * MIN;
    }
    if (nr === 2) zet(nu - 14 * MIN, id, 'slaap', '', {}, { status:'lopend' });

    // Metingen
    // Gewicht in gram: Fien heeft een dip rond dag 16 en haalt die daarna deels in
    const g = b.geboortegewicht, meting = [
      [[2, -95], [3, -140], [5, -105], [8, -20], [11, 45], [15, 180], [20, 330], [27, 565], [DAGEN - 1, 875]],
      [[2, -70], [3, -115], [4, -125], [7, -60], [10, 25], [14, 175], [21, 445], [26, 590], [DAGEN - 1, 1010]],
      [[2, -90], [3, -150], [5, -135], [8, -75], [12, 20], [16, 55], [18, 110], [22, 245], [29, 480], [DAGEN - 1, 745]],
    ][nr];
    for (const [d, bij] of meting) zet(op(DAGEN - d, 10, 5 + nr * 4), id, 'gewicht', g + bij);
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
    const goed = tussen(0.8, 1.15);
    for (const u of [7, 10, 13, 16, 19, 22]) {
      const geleden = DAGEN - d;
      if (u !== 13 && u !== 22 && geleden !== 13 && rnd() < (u === 16 ? 0.35 : 0.12)) continue;   // een keer overgeslagen
      const t = op(geleden, u, Math.floor(tussen(0, 58)));
      const vol = Math.min(6 + d * 7, 74 + d * 0.8) * goed * (u === 7 ? 1.35 : u >= 19 ? 0.8 : 1) * tussen(0.75, 1.2);   // 's ochtends het meest
      const links = Math.max(0, rond(vol * tussen(0.38, 0.5), 5)), rechts = Math.max(5, rond(vol * tussen(0.48, 0.6), 5));
      zet(t, 'moeder', 'kolven', links + rechts, { links, rechts, ...(rnd() < 0.6 ? { min:Math.round(tussen(12, 27)) } : {}) });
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
