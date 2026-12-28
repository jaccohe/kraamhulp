// Voorbeeldgegevens voor de demo (index.html?demo). Dit bestand wordt pas opgehaald als iemand de demo opent
// en wordt niet op het apparaat bewaard (zie sw.js). Alles is verzonnen en wordt hier berekend, teruggerekend
// vanaf nu, zodat de demo nooit veroudert. index.html roept demoOpenen() aan.
// De spreiding volgt ruwweg gepubliceerde cijfers: slaap 0-2 maanden gemiddeld 14,6 uur per etmaal (9,3-20,0;
// Galland e.a. 2012) en 4-13 voedingen per dag van 12-67 minuten (Kent e.a. 2006 en 2013, voldragen baby's).
// Zonder aantal: drie baby's van verschillende leeftijden. Met 1, 2 of 3: Fien alleen, een tweeling of een drieling, 5 weken oud.
function demoGegevens(aantal = 0) {
  const DAG = 864e5, UUR = 36e5, MIN = 6e4, nu = Date.now(), DAGEN = 36;
  // Vaste reeks "toevallige" getallen: de demo ziet er elke keer hetzelfde uit
  let zaad = 20;
  const rnd = () => { zaad = (zaad + 0x6D2B79F5) | 0; let t = Math.imul(zaad ^ (zaad >>> 15), 1 | zaad); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const tussen = (a, z) => a + rnd() * (z - a), rond = (x, stap) => Math.round(x / stap) * stap;
  const middernacht = n => { const d = new Date(nu); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  // n dagen geleden om u:m
  const op = (n, u, m = 0) => middernacht(n).setHours(u, m, 0, 0);

  // Drie baby's van verschillende leeftijden, zodat te zien is hoe de app meegroeit: Fien zit in de eerste 6 weken
  // (vaste knoppen), bij Mees staan ongebruikte knoppen onder Meer, bij Saar worden slaap en luiers niet meer bijgehouden.
  // vanaf: de levensdag vanaf wanneer elke voeding, luier en slaap er staat; stop: tot hoeveel dagen geleden iets is bijgehouden
  const profielen = [
    { b:{ babyId:'demo-a', naam:'Fien', geboortegewicht:2280, lengte:45, geslacht:'v', zwangerschap:35, hoofdomtrek:31.5 },
      oud:DAGEN, om:[9, 12], vanaf:0, laatste:55, kraam:[8, 16], stop:{ spugen:8 },
      nacht:[165, 235], dag:[125, 215], cluster:0.55, borst:[9, 24], kansBorst:d => Math.min(0.75, 0.3 + d * 0.025), ml:d => Math.min(8 + d * 7, 40 + d * 0.9), kunst:0.3, poep:0.38, wakker:[5, 38],
      gewicht:[[2, -95], [3, -140], [5, -105], [8, -20], [11, 45], [15, 180], [20, 330], [27, 565], [DAGEN - 1, 830]],
      lengte:[[12, 46.5], [26, 48.5], [DAGEN - 1, 49.5]], hoofd:[[12, 32.5], [26, 33.8], [DAGEN - 1, 34.5]] },
    { b:{ babyId:'demo-b', naam:'Mees', geboortegewicht:3450, lengte:51, geslacht:'m', zwangerschap:'', hoofdomtrek:35.5 },
      oud:70, om:[23, 41], vanaf:0, laatste:50, kraam:[0, 8], stop:{ fles:12, temp:38, spugen:9 },
      nacht:[215, 330], dag:[130, 215], cluster:0.45, borst:[10, 26], kansBorst:() => 0.86, ml:d => Math.min(15 + d * 12, 85 + d * 0.6), kunst:0.1, poep:0.3, wakker:[25, 70],
      gewicht:[[2, -180], [4, -230], [7, -90], [10, 20], [14, 190], [21, 460], [28, 760], [42, 1290], [56, 1770], [69, 2150]],
      lengte:[[28, 54.5], [42, 56], [69, 58.5]], hoofd:[[28, 37.4], [42, 38.4], [69, 39.7]] },
    { b:{ babyId:'demo-c', naam:'Saar', geboortegewicht:3280, lengte:50, geslacht:'v', zwangerschap:'', hoofdomtrek:34.5 },
      oud:178, om:[14, 5], vanaf:124, laatste:75, doorslaper:true, kraam:[0, 8], stop:{ slaap:20, plas:18, poep:18, spugen:18, borst:10, temp:60 },
      nacht:[150, 240], dag:[185, 265], cluster:0, borst:[7, 15], kansBorst:() => 0.3, ml:() => 185, kunst:0.9, poep:0.2, wakker:[85, 135],
      gewicht:[[3, -210], [7, -60], [10, 30], [14, 170], [28, 700], [42, 1180], [56, 1590], [91, 2420], [126, 3110], [154, 3610], [175, 3940]],
      lengte:[[28, 53.2], [56, 56.5], [91, 60], [126, 63], [154, 65], [175, 66.5]], hoofd:[[28, 36.3], [56, 38], [91, 39.6], [126, 41], [154, 41.9], [175, 42.5]] },
  ];
  // Een meerling: even oud en even snel als Fien, elk met een eigen gewicht en karakter
  if (aantal) profielen.splice(0, 3, ...[{},
    { b:{ babyId:'demo-b', naam:'Mees', geboortegewicht:2410, lengte:46, geslacht:'m', zwangerschap:35, hoofdomtrek:32 }, om:[9, 14], laatste:40, kansBorst:d => Math.min(0.6, 0.2 + d * 0.02), cluster:0.4,
      gewicht:[[2, -110], [3, -150], [5, -120], [8, -45], [11, 30], [15, 175], [20, 350], [27, 610], [DAGEN - 1, 905]], lengte:[[12, 47.5], [26, 49.5], [DAGEN - 1, 50.5]], hoofd:[[12, 33], [26, 34.3], [DAGEN - 1, 35.1]] },
    { b:{ babyId:'demo-c', naam:'Saar', geboortegewicht:2090, lengte:44, geslacht:'v', zwangerschap:35, hoofdomtrek:31 }, om:[9, 17], laatste:70, kansBorst:d => Math.min(0.5, 0.1 + d * 0.02), cluster:0.3,
      gewicht:[[2, -85], [3, -120], [5, -100], [8, -30], [11, 25], [15, 140], [20, 275], [27, 490], [DAGEN - 1, 740]], lengte:[[12, 45.3], [26, 47.2], [DAGEN - 1, 48.3]], hoofd:[[12, 32], [26, 33.2], [DAGEN - 1, 34]] },
  ].slice(0, aantal).map(p => ({ ...profielen[0], ...p })));
  for (const p of profielen) p.start = op(p.oud, ...p.om);
  const babies = profielen.map(p => ({ ...p.b, geboortemoment:new Date(p.start).toISOString() }));

  const log = [];
  const zet = (t, babyId, type, waarde = '', details = {}, extra = {}) => {
    const p = profielen.find(x => x.b.babyId === babyId) || profielen[0];   // de moeder telt vanaf de jongste
    if (t > nu || t < p.start) return;
    const uur = new Date(t).getHours(), dag = (t - p.start) / DAG;
    const door = dag > p.kraam[0] && dag < p.kraam[1] && uur >= 9 && uur < 15 ? 'Marja (kraamzorg)' : rnd() < 0.55 ? 'Lotte' : 'Daan';
    const iso = new Date(t).toISOString();
    log.push({ id:'demo-' + log.length, tijdstip:iso, babyId, type, waarde, eenheid:TYPES[type].eenheid, details, notitie:'', door, aangemaakt:iso, status:'actief', ...extra });
  };

  profielen.forEach((p, nr) => {
    const id = p.b.babyId, start = p.start;
    const stopt = (type, t) => p.stop[type] && t > nu - p.stop[type] * DAG;
    // Voedingen, van de laatste terug in de tijd. Elke baby heeft een eigen tempo, en geen dag is gelijk:
    // clusteren in de avond, regeldagen, onrustige nachten en dagen waarop niet alles is ingevuld.
    const perDag = Array.from({ length:p.oud + 2 }, (_, d) => ({ f:tussen(0.86, 1.14) * (rnd() < 0.1 ? 0.8 : 1), cluster:rnd() < p.cluster, onrustig:rnd() < 0.12, slordig:rnd() < 0.06 && d < p.oud - 3 }));
    let volgende = null, i = 0, zonderPoep = 0;
    for (let t = nu - p.laatste * MIN; t > start + Math.max(UUR, p.vanaf * DAG); i++) {
      const dag = (t - start) / DAG, d = Math.floor(dag), uur = new Date(t).getHours(), nacht = uur >= 23 || uur < 6, avond = uur >= 18 && uur < 23;
      const { f, cluster, onrustig, slordig } = perDag[d], wakkereNacht = nacht && onrustig;
      const log1 = (x, wie, type, ...rest) => { if (!stopt(type, x) && (!slordig || rnd() < 0.55)) zet(x, wie, type, ...rest); };
      // achteraf ingevulde tijden zijn vaak afgerond op vijf minuten
      const tijd = x => rnd() < 0.35 && x < nu - 5 * MIN ? rond(x, 5 * MIN) : x;
      const borst = !stopt('borst', t) && (stopt('fles', t) || rnd() < p.kansBorst(dag));
      const duur = Math.round(borst ? tussen(...p.borst) + (rnd() < 0.2 ? tussen(3, 15) : 0) + Math.max(0, 12 - dag) * 0.5 : tussen(12, 25));
      if (borst) zet(tijd(t), id, 'borst', duur, { kant:rnd() < 0.12 ? 'beide' : i % 2 ? 'links' : 'rechts' });
      else zet(tijd(t), id, 'fles', Math.max(5, rond(p.ml(dag) * tussen(0.75, 1.22) * (avond ? 0.9 : 1), 5)), { soort:rnd() < p.kunst ? 'kunstvoeding' : 'afgekolfd' });
      // Luiers; bij de jongste de laatste dagen altijd genoeg, anders begint de demo met een waarschuwing
      const wissel = Math.min(nu, t + (rnd() < 0.3 ? -tussen(3, 9) : duur + tussen(1, 12)) * MIN), vast = p.oud === DAGEN && dag > p.oud - 3;
      if (vast ? i % 3 === 0 : zonderPoep > 4 || rnd() < p.poep) {
        zonderPoep = 0;
        const details = { nat:vast || rnd() < 0.85 ? 'ja' : 'nee' };
        if (rnd() < 0.7) details.kleur = dag < 2.5 ? 'zwart/groen (meconium)' : dag < 5 ? 'groenbruin (overgang)' : 'geel';
        if (rnd() < 0.5) details.consistentie = dag < 2.5 ? 'kleverig' : rnd() < 0.85 ? 'zacht/brijig' : 'waterig';
        log1(wissel, id, 'poep', '', details);
      } else { zonderPoep++; if (vast || rnd() < 0.92) log1(tijd(wissel), id, 'plas'); }
      if (rnd() < 0.08) log1(t + (duur + tussen(4, 30)) * MIN, id, 'spugen', '', { hoeveel:rnd() < 0.8 ? 'beetje' : 'flink' });
      // Slaap tussen twee voedingen: soms kort, soms in twee stukken, soms helemaal niet
      if (volgende) {
        const lang = volgende - t > 6 * UUR;   // de nacht door
        const a = t + (duur + (wakkereNacht ? tussen(35, 80) : nacht || lang ? tussen(2, 14) : tussen(...p.wakker) * (avond ? 1.3 : 1))) * MIN, z = volgende - tussen(2, 16) * MIN, m = (z - a) / MIN;
        const slaap = (van, min) => log1(tijd(van), id, 'slaap', Math.round(min));
        if (m > 100 && !lang && rnd() < (nacht ? 0.12 : 0.3)) { const deel = tussen(0.3, 0.6), pauze = tussen(12, 35); slaap(a, m * deel); slaap(a + (m * deel + pauze) * MIN, m * (1 - deel) - pauze); }
        else if (m > 18 && rnd() < 0.95) slaap(a, !nacht && !lang && rnd() < 0.18 ? Math.min(m, tussen(18, 45)) : m);
      }
      volgende = t;
      // Saar slaapt de meeste nachten door
      const nachtDoor = p.doorslaper && uur >= 5 && uur < 9 && !onrustig;
      const basis = nachtDoor ? tussen(500, 620) : avond && cluster ? tussen(55, 115) : nacht ? tussen(...p.nacht) : tussen(...p.dag);
      t -= Math.max(50, basis * (nachtDoor ? 1 : f) * (wakkereNacht ? 0.75 : 1)) * MIN;
    }

    // Metingen: [levensdag, gram erbij sinds de geboorte] en [levensdag, cm]
    for (const [d, bij] of p.gewicht) zet(op(p.oud - d, 10, 5 + nr * 4), id, 'gewicht', p.b.geboortegewicht + bij);
    for (const [d, cm] of p.lengte) zet(op(p.oud - d, 10, 6 + nr * 4), id, 'lengte', cm);
    for (const [d, cm] of p.hoofd) zet(op(p.oud - d, 10, 7 + nr * 4), id, 'hoofdomtrek', cm);
    for (let d = 1; d <= p.oud; d++) if (d <= 14 || d % 5 === 0) for (const u of d <= 9 ? [8, 20] : [8]) {
      const t = op(p.oud - d, u, 10 + nr * 3);
      if (!stopt('temp', t)) zet(t, id, 'temp', rond(tussen(36.7, 37.2), 0.1));
    }
    // Vitamine D vanaf dag 8, vitamine K tot 12 weken; vandaag zijn ze alleen nog voor Fien afgevinkt
    for (let d = Math.max(8, p.vanaf); d <= p.oud; d++) if (d < p.oud || !nr) for (const soort of d <= 84 ? ['D', 'K'] : ['D']) zet(op(p.oud - d, 7, 40 + nr), id, 'vitamine', '', { soort });
  });

  // Fleshulp: bij Fien is al ingevuld wat er is afgesproken
  Object.assign(log.filter(e => e.babyId === 'demo-a' && e.type === 'fles').sort(byTimeDesc)[0].details, { mlkg:150, keer:8 });

  // Neusdruppels: vaak gebruikt in de laatste dagen, dus Saar krijgt er een eigen knop voor
  if (!aantal) for (let n = 5; n >= 0; n--) for (const u of [7, 13, 19]) zet(op(n, u, 20), 'demo-c', 'medicijn', '', { naam:'Neusdruppels (zoutoplossing)', dosis:'2 druppels per neusgat' });

  // Notities en mijlpalen: [baby, dagen geleden, uur, ...]
  for (const [b, n, u, tekst] of [
    [0, 32, 14, 'Drinkt steeds beter aan de borst.'], [0, 25, 11, 'Drinkt rustiger met de kleine speen.'], [0, 1, 21, 'Lag een half uur tevreden om zich heen te kijken.'],
    [0, 12, 16, 'Vraag voor het consultatiebureau: hoe lang doorgaan met wakker maken voor de voeding?'],
    [1, 20, 19, 'Huilt vooral ’s avonds. In de draagzak wordt hij rustig.'], [1, 3, 9, 'Volgt met zijn ogen de mobiel boven de box.'],
    [2, 5, 9, 'Snottert, geen koorts. Neusdruppels gestart.'], [2, 14, 12, 'Kijkt mee met ons eten en pakt alles vast.'],
  ].filter(([b]) => !aantal || (b < 2 && babies[b]))) zet(op(n, u, 15), babies[b].babyId, 'notitie', '', {}, { notitie:tekst });
  // [baby, levensdag, uur, mijlpaal, notitie]
  const mijlpalen = [
    [0, 8, 21, 'thuis', 'Eindelijk thuis uit het ziekenhuis!'], [0, 10, 11, 'badje', 'Vond het heerlijk'], [0, 12, 9, 'navel'], [0, 18, 14, 'wandeling', 'Rondje park'],
    [0, 21, 16, 'draagzak', 'Meteen in slaap bij papa'], [0, 26, 10, 'cb'], [0, DAGEN - 5, 13, 'opa-oma', 'Opa wilde haar niet meer loslaten'],
    [1, 1, 21, 'thuis'], [1, 4, 11, 'badje', 'Protesteerde luid'], [1, 8, 9, 'navel'], [1, 8, 14, 'kraamtijd'], [1, 11, 15, 'wandeling'], [1, 28, 10, 'cb'],
    [1, 44, 8, 'lach', 'Naar papa, tijdens het verschonen'], [1, 58, 17, 'brabbel'], [1, 65, 6, 'nacht', 'Van half twaalf tot vijf uur!'],
    [2, 1, 20, 'thuis'], [2, 5, 11, 'badje'], [2, 9, 9, 'navel'], [2, 12, 14, 'wandeling'], [2, 27, 10, 'cb'], [2, 41, 9, 'lach'], [2, 45, 11, 'prikjes', 'Even huilen, daarna lang geslapen'],
    [2, 96, 18, 'schaterlach', 'Om de hond van de buren'], [2, 109, 10, 'grijpen'], [2, 121, 7, 'doorslapen'], [2, 143, 16, 'omrollen', 'Van buik naar rug, schrok er zelf van'],
    [2, 172, 12, 'hapje', 'Wortel, vooral op de slab'],
  ];
  // een meerling gaat samen naar huis en in bad
  for (const [b, d, u, mid, notitie = ''] of aantal ? babies.flatMap((_, b) => mijlpalen.filter(m => !m[0]).map(m => [b, ...m.slice(1, 4), b ? '' : m[4]])) : mijlpalen) {
    const m = MIJLPALEN.find(x => x.id === mid);
    if (m) zet(op(profielen[b].oud - d, u, 30), babies[b].babyId, 'mijlpaal', '', { id:m.id, label:m.label, icon:m.icon }, { notitie });
  }

  // Eerste hapjes van Saar, met pinda en ei. [dagen geleden, uur, wat, allergenen, smaak, notitie]
  if (!aantal) for (const [n, u, wat, allergenen, smaak, notitie = ''] of [
    [6, 12, 'Wortel', '', 'Ging wel', 'Vooral op de slab'], [5, 12, 'Wortel', '', 'Lekker'], [4, 12, 'Bloemkool', '', 'Niet lekker', 'Trok een vies gezicht'],
    [3, 9, 'Banaan, pindakaas', 'pinda', 'Lekker', 'Een klein beetje, zonder stukjes'], [2, 12, 'Broccoli', '', 'Ging wel'], [1, 12, 'Wortel, ei', 'ei', 'Lekker', 'Goed gaar gekookt'],
  ]) zet(op(n, u, 35), 'demo-c', 'hapje', '', { wat, ...(allergenen ? { allergenen } : {}), smaak }, { notitie });

  // Vaccinaties: wat volgens het schema al is geweest, een paar dagen na het begin van de periode en altijd overdag
  babies.forEach((b, nr) => {
    for (const m of vacMomenten(b)) {
      const t = new Date(m.van); t.setDate(t.getDate() + (m.id !== 'rsv' ? 3 : m.wanneer.startsWith('in september') ? 20 : 9)); t.setHours(10, 20, 0, 0);
      zet(t.getTime(), b.babyId, 'vaccinatie', '', { id:m.id, label:m.label, vaccins:m.vaccins }, { notitie:m.id === 'm3' && b.naam === 'Saar' ? 'Daarna wat hangerig, de volgende dag weer vrolijk.' : '' });
    }
  });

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
  // Groeiecho's van Fien (en de andere baby's van een meerling) vanaf 20 weken, vaker toen ze achterbleef, voor de grafiek Met echo's bij Groei. voor: er loopt in de demo ook een zwangerschap
  const fien = profielen[0].start;
  for (const [d, ...gram] of [[107, 318, 330, 309], [79, 645, 668, 612], [65, 840, 885, 790], [51, 1090, 1150, 1015], [37, 1420, 1475, 1320], [23, 1760, 1850, 1630], [16, 1900, 2030, 1790], [9, 2080, 2190, 1910]]) for (const [kind, g] of gram.slice(0, aantal || 1).entries()) { const iso = new Date(fien - d * DAG).toISOString();
    log.push({ id:'demo-' + log.length, tijdstip:iso, babyId:'zwanger', type:'echo', waarde:g, eenheid:TYPES.echo.eenheid, details:{ kind, voor:babies[kind].babyId }, notitie:'', door:'Daan', aangemaakt:iso, status:'actief' }); }
  // De bevalling van Fien, voor de terugblik op Moeder: thuis de weeën bijgehouden, in het ziekenhuis de metingen
  const beval = (min, type, waarde, details = {}, notitie = '') => { const iso = new Date(fien - min * MIN).toISOString();
    log.push({ id:'demo-' + log.length, tijdstip:iso, babyId:'zwanger', type, waarde, eenheid:TYPES[type].eenheid, details:{ ...details, voor:'demo-a' }, notitie, door:'Daan', aangemaakt:iso, status:'actief' }); };
  for (let min = 560, i = 0; min > 330; i++) { beval(min, 'wee', Math.round(34 + i * 1.3 + (i * 7) % 9)); min -= Math.max(4, 14 - i * 0.5 + (i * 5) % 4 - 1.5); }
  beval(300, 'ontsluiting', 4, { per10:2 }, 'CTG goed');
  beval(214, 'vliezen', '', { kleur:'helder' });
  beval(160, 'ontsluiting', 7, { per10:3 });
  beval(48, 'ontsluiting', 10, { per10:4 }, 'Mag gaan persen');
  zet(nu - 2 * UUR, 'moeder', 'medicijn', '', { naam:'Paracetamol', dosis:'500 mg', interval:6 });
  const herinner = (tekst, om, herhaal) => zet(nu - 3 * UUR, 'moeder', 'herinnering', '', { tekst, om:new Date(om).toISOString(), ...(herhaal ? { herhaal } : {}) });
  herinner('Kolven', nu + 80 * MIN, 3);
  herinner('Consultatiebureau bellen', op(-1, 10));

  // Koorts die twee tot drie weken geleden rondging: eerst Saar, toen Mees, toen Fien. Bij Grafieken is te zien dat het na elkaar was.
  // Langer dan een week geleden, zodat Vandaag rustig blijft. [baby, [dagen geleden, uur, °C]...]
  if (!aantal) for (const [b, ...metingen] of [
    [2, [21, 18, 38.2], [20, 7, 38.6], [20, 14, 38.9], [20, 21, 38.4], [19, 9, 37.8], [19, 19, 37.2], [18, 9, 36.9]],
    [1, [17, 20, 38.1], [16, 8, 38.3], [16, 15, 38.5], [16, 21, 37.9], [15, 9, 37.4], [14, 9, 36.9]],
    [0, [14, 13, 38.1], [14, 16, 38.3], [14, 21, 38.2], [13, 8, 37.9], [13, 14, 37.6], [13, 20, 37.3], [12, 9, 36.9]],
  ]) for (const [n, u, temp] of metingen) zet(op(n, u, 25), babies[b].babyId, 'temp', temp);
  if (!aantal) for (const [b, n, u, tekst] of [
    [2, 20, 8, 'Verkouden en koorts. Drinkt wel goed.'], [1, 17, 20, 'Nu ook Mees. Meteen de huisarts gebeld, we mochten langskomen.'],
    [0, 14, 13, 'Koorts, meteen de huisarts gebeld. In het ziekenhuis nagekeken.'], [0, 12, 10, 'Koorts is weg, drinkt weer goed.'],
  ]) zet(op(n, u, 40), babies[b].babyId, 'notitie', '', {}, { notitie:tekst });

  return {
    babies, log:log.sort(byTimeDesc),
    // Staat op Vandaag onder de knoppen, zodat een ontbrekende knop geen fout lijkt
    uitleg:aantal ? Object.fromEntries(babies.map(b => [b.babyId, 'De eerste 6 weken staan de vaste knoppen er altijd.'])) : {
      'demo-a':'De eerste 6 weken staan de vaste knoppen er altijd.',
      'demo-b':'Een week niet gebruikt? Dan staat een knop onder Meer.',
      'demo-c':'Slaap en luiers worden niet meer gelogd en zijn dus weg.',
    },
    // vitamines, slaapvoorspelling en herinneringen staan uit, net als in een nieuw logboek; de gegevens zijn er wel als je ze aanzet.
    // Vaccinaties staan aan: die staan bij Groei en geven op Vandaag hooguit één kleine regel.
    set:{ ...DEFAULT_SET, toonVac:'ja', ...Object.fromEntries(babies.slice(0, aantal || 1).map((b, k) =>
      ['echo_' + b.babyId, `${toLocalInput(new Date(profielen[0].start + 33 * DAG)).slice(0, 10)}|${aantal || 1}|${k}|${aantal > 1 ? 'eigen' : ''}`])) }, naam:'Lotte',
  };
}

// De zwangerschap: een tweeling (ook de knop Zwanger naast de baby's), 37 weken en 2 dagen, met weeën die sneller op elkaar volgen; of één baby
// (29 weken en 5 dagen) of een drieling (31 weken en 4 dagen), nog zonder weeën, zodat de planning en de groei vooropstaan
function demoZwanger(n = 2) {
  const nu = Date.now(), MIN = 6e4, log = [];
  const zet = (t, type, waarde, details = {}) => { const iso = new Date(t).toISOString();
    log.push({ id:'demo-zw-' + log.length, tijdstip:iso, babyId:'zwanger', type, waarde, eenheid:TYPES[type].eenheid, details, notitie:'', door:'Daan', aangemaakt:iso, status:'actief' }); };
  if (n === 1) {
    for (const [d, g] of [[66, 335], [24, 920], [3, 1370]]) zet(nu - d * 864e5, 'echo', g, { kind:0 });
    for (const [d, b, o, pols] of [[128, 114, 70, 78], [94, 110, 66, 82], [59, 109, 65, 84], [31, 113, 68, 85], [6, 116, 71, 88]]) zet(nu - d * 864e5, 'bloeddruk', b, { onder:o, pols });
    for (const [d, soort] of [[2, 'Maagzuur'], [11, 'Slecht slapen']]) zet(nu - d * 864e5, 'klacht', '', { soort });
    return { log, uitleg:{ zwanger:'Is er nog geen baby, dan zie je alleen dit scherm.' },
      set:{ uitgerekend:toLocalInput(new Date(nu + 72 * 864e5)).slice(0, 10), zwAantal:'1', zwPlacenta:'', zwNamen:'', zwGeslacht:'v', belWie:'verloskundige', belNummer:'0000 000 000',
        belAfspraak:'Als de weeën een uur lang om de 5 minuten komen, ook ’s nachts.' } };
  }
  if (n === 3) {
    // rond het gemiddelde van drielingen: A en C blijven op hun eigen plek, B begint gemiddeld en blijft langzaam achter
    for (const [d, ...g] of [[98, 234, 226, 217], [70, 478, 452, 447], [42, 858, 770, 790], [28, 1120, 980, 1020], [14, 1430, 1175, 1290], [3, 1640, 1330, 1475]]) g.forEach((w, kind) => zet(nu - d * 864e5, 'echo', w, { kind }));
    for (const [d, b, o, pols] of [[128, 110, 67, 82], [98, 107, 63, 86], [70, 109, 65, 88], [42, 113, 69, 91], [14, 117, 72, 94], [3, 115, 73, 93]]) zet(nu - d * 864e5, 'bloeddruk', b, { onder:o, pols });
    for (const [d, soort] of [[1, 'Maagzuur'], [6, 'Slecht slapen'], [20, 'Rug- of bekkenpijn']]) zet(nu - d * 864e5, 'klacht', '', { soort });
    return { log, uitleg:{ zwanger:'Bij Groei blijft baby B wat achter, zodat je ziet hoe dat eruitziet.' },
      set:{ uitgerekend:toLocalInput(new Date(nu + 59 * 864e5)).slice(0, 10), zwAantal:'3', zwPlacenta:'eigen', zwNamen:'', zwGeslacht:'v,m,v', belWie:'ziekenhuis', belNummer:'0000 000 000',
        belAfspraak:'Bij elke wee of als je twijfelt, ook ’s nachts.' } };
  }
  // rond het gemiddelde van tweelingen, zodat ook het verschil met één baby te zien is
  for (const [d, ...g] of [[77, 940, 870], [49, 1520, 1430], [21, 2290, 2020], [7, 2600, 2380]]) g.forEach((w, kind) => zet(nu - d * 864e5, 'echo', w, { kind }));
  for (const [m, s] of [[76, 41], [64, 44], [53, 40], [43, 52], [33, 48], [24, 55], [17, 58], [11, 54], [5, 61]]) zet(nu - m * MIN, 'wee', s);
  for (const [d, b, o, pols] of [[150, 112, 68, 81], [122, 108, 64, 84], [94, 110, 66, 86], [66, 114, 70, 87], [38, 118, 73, 92], [24, 116, 72, 90], [10, 121, 76, 93], [3, 119, 75, 89]]) zet(nu - d * 864e5, 'bloeddruk', b, { onder:o, pols });
  zet(nu - 50 * MIN, 'ontsluiting', 2, { per10:1 });
  zet(nu - 14 * MIN, 'ontsluiting', 3, { per10:2 });
  for (const [d, soort] of [[2, 'Slecht slapen'], [9, 'Maagzuur'], [31, 'Rug- of bekkenpijn']]) zet(nu - d * 864e5, 'klacht', '', { soort });
  const d = new Date(nu + 19 * 864e5);
  return { log, uitleg:{ zwanger:'Is er nog geen baby, dan zie je alleen dit scherm.' },
    set:{ uitgerekend:toLocalInput(d).slice(0, 10), zwAantal:'2', zwPlacenta:'eigen', zwNamen:'', zwGeslacht:'v,m', belWie:'ziekenhuis', belNummer:'0000 000 000',
      belAfspraak:'Zodra de weeën regelmatig komen, ook ’s nachts.' } };
}

// De gezinssituatie die je in de demobalk kiest: [naam, aantal geboren baby's (0 = de drie van verschillende leeftijden, null = nog geen), zwanger van]
const SITUATIES = {
  alles:['Drie baby’s en zwanger', 0, 2],
  zwanger1:['Zwanger van één baby', null, 1], zwanger2:['Zwanger van een tweeling', null, 2], zwanger3:['Zwanger van een drieling', null, 3],
  baby1:['Eén baby', 1, 0], baby2:['Tweeling geboren', 2, 0], baby3:['Drieling geboren', 3, 0],
};
// Opent de demo in de situatie uit het adres (?demo=zwanger3), anders de laatst gekozen situatie. De keuze is het enige wat de demo op het apparaat bewaart.
function demoOpenen(gekozen) {
  const KEUZE = 'kh.demo', adres = new URLSearchParams(location.search).get('demo'), los = !gekozen && ['zwanger', 'oefenen'].includes(adres), kan = k => Object.hasOwn(SITUATIES, k ?? '');
  let bewaard = null;
  try { if (gekozen) window.localStorage.setItem(KEUZE, gekozen); else bewaard = window.localStorage.getItem(KEUZE); } catch {}
  if (gekozen) history.replaceState(null, '', '?demo');   // anders wint bij opnieuw laden de situatie uit het adres
  const situatie = gekozen || (los ? 'alles' : kan(adres) ? adres : kan(bewaard) ? bewaard : 'alles');
  const [, geboren, zwangerVan] = SITUATIES[situatie], d = geboren === null ? { babies:[], log:[], uitleg:{}, set:{ ...DEFAULT_SET }, naam:'Lotte' } : demoGegevens(geboren), zw = zwangerVan ? demoZwanger(zwangerVan) : { log:[] };
  localStorage.setItem('kh.naam', d.naam);
  Object.assign(S, { sheetId:'demo', sheetName:'Demo', situatie, log:[...d.log, ...zw.log].sort(byTimeDesc), babies:d.babies, babyRows:d.babies.length,
    babyId:los || !d.babies.length ? 'zwanger' : d.babies[0].babyId, set:{ ...d.set, ...zw.set }, uitleg:{ ...d.uitleg, ...zw.uitleg }, loaded:true,
    view:'vandaag', zwWeek:null, zwMeer:false, echoAlles:false, weeAlles:false, verloopOpen:false });
  delete S.bevalFase;
  $('demosituatie').replaceChildren(h('select', { 'aria-label':'Gezinssituatie in de demo', onchange:ev => demoOpenen(ev.target.value) },
    Object.entries(SITUATIES).map(([k, [naam]]) => h('option', { value:k, selected:k === situatie || null }, naam))));
  render();
  if (gekozen) window.scrollTo(0, 0);
  if (los && adres === 'oefenen') oefenBevalling();
}

// Oefenen met de bevalling (index.html?demo=oefenen, of de knop bij Zwanger): je tikt zelf op de echte knoppen en de tijd springt vooruit.
// De tijd springen gebeurt door alles wat al genoteerd is naar het verleden te schuiven; de klok van de app blijft gewoon lopen.
// Elke stap: tekst, doel (waar je moet zijn), klaar() = wat je zelf hebt gedaan; zonder klaar staat er een knop Verder. hint staat ook in het geopende venster.
function oefenBevalling() {
  const MIN = 6e4, soort = ['wee', 'vliezen', 'ontsluiting'], bezig = e => e.babyId === 'zwanger' && soort.includes(e.type);
  const aantal = (type, status = 'actief') => S.log.filter(e => e.babyId === 'zwanger' && e.type === type && e.status === status).length;
  const later = min => { for (const e of S.log.filter(bezig)) for (const k of ['tijdstip', 'aangemaakt']) e[k] = new Date(new Date(e[k]) - min * MIN).toISOString(); S.log.sort(byTimeDesc); };
  const weeen = lijst => { for (const [min, sec] of lijst) { const iso = new Date(Date.now() - min * MIN).toISOString();
    S.log.push({ id:uid(), tijdstip:iso, babyId:'zwanger', type:'wee', waarde:sec, eenheid:TYPES.wee.eenheid, details:{}, notitie:'', door:'Daan', aangemaakt:iso, status:'actief' }); } S.log.sort(byTimeDesc); };
  let gemeten = 0, n = 1;
  // echo's van de tweeling, ook als in de demo net de drieling was gekozen; die van Fien blijven staan
  const twee = demoZwanger(2), echos = twee.log.filter(e => e.type === 'echo'), echos3 = [[24, 1450, 1330, 1510], [3, 1990, 1810, 2080]].flatMap(([d, ...g]) => g.map((w, kind) => {
    const iso = new Date(Date.now() - d * 864e5).toISOString(); return { ...echos[0], id:uid(), tijdstip:iso, aangemaakt:iso, waarde:w, details:{ kind } }; })), afspraak = twee.set.belAfspraak;
  // Waar is de moeder zwanger van? Standaard één baby (keuze van Jacco). De weken passen erbij: een meerling komt eerder. Bij één baby zonder echo's
  const zwangerVan = aantalBabys => {
    n = aantalBabys;
    const nogDagen = [0, 5, 19, 46][n];   // 39 weken en 2 dagen, 37 weken en 2 dagen, 33 weken en 3 dagen
    S.set = { ...S.set, uitgerekend:toLocalInput(new Date(Date.now() + nogDagen * 864e5)).slice(0, 10), zwAantal:String(n), zwPlacenta:n === 2 ? 'eigen' : '',
      zwNamen:['Noor', 'Sem', 'Liv'].slice(0, n).join(','), zwGeslacht:['v', 'm', 'v'].slice(0, n).join(','), belWie:n > 1 ? 'ziekenhuis' : 'verloskundige',
      belAfspraak:['', 'Als de weeën een uur lang om de 5 minuten komen, ook ’s nachts.', afspraak, 'Bij elke wee of als je twijfelt, ook ’s nachts.'][n] };
    S.log = [...S.log.filter(e => !isZwanger(e) || e.type !== 'echo' || e.details?.voor), ...(n === 2 ? echos : n === 3 ? echos3 : [])].sort(byTimeDesc);
  };
  const stappen = [
    { kop:'Waar is de moeder zwanger van?', tekst:'Daarna loop je in een paar minuten door de bevalling. Je tikt zelf op de knoppen, precies zoals straks. Alles is verzonnen en er wordt niets bewaard.', keuzes:['Eén baby', 'Tweeling', 'Drieling'] },
    { kop:'De eerste wee', tekst:'Tik op ‘Wee begint’ zodra je een wee voelt.', doel:'.weeknop', klaar:() => aantal('wee', 'lopend') > 0 },
    { kop:'De wee zakt weg', tekst:'Tik op ‘Wee is voorbij’. In het echt duurt een wee ongeveer een minuut, hier hoef je maar even te wachten.', doel:'.weeknop', klaar:() => !aantal('wee', 'lopend') && aantal('wee') > 0,
      na:() => { S.log.find(e => e.type === 'wee' && e.babyId === 'zwanger').waarde = 38; } },
    { kop:'2 uur later', tekst:'Je hebt elke wee bijgehouden. Kijk naar de staafjes: ze worden hoger en komen dichter bij elkaar.', doel:'.weeoordeel',
      voor:() => { later(130); weeen([[119, 40], [107, 38], [96, 44], [84, 42], [74, 47], [64, 45], [55, 50], [46, 52], [38, 49], [31, 55], [24, 57], [18, 54], [12, 60], [7, 58], [2, 62]]); } },
    { kop:'Bellen', tekst:() => ['', 'Bel op het moment dat jullie hebben afgesproken, en altijd als je twijfelt.', 'Bij een meerling bel je meteen bij pijnlijke of regelmatige weeën.', 'Vóór 37 weken bel je bij weeën altijd direct, dus in het echt al bij de eerste.'][n] + (n === 3 ? ' De belknop staat daarom nu bovenaan. Vul het nummer in het echt vooraf in.' : ' Het nummer en jullie afspraak staan hier. Vul ze in het echt vooraf in met ‘Wijzigen’.') + ' Tijdens het oefenen belt de knop niet.', doel:() => [...document.querySelectorAll('#view .card')].find(c => c.querySelector('a.knop')) },
    { kop:'In het ziekenhuis', tekst:'De weeën zelf timen hoeft nu niet meer. Je hoort: 4 centimeter, en 3 weeën per 10 minuten. Tik op ‘Meting of notitie ziekenhuis’ en vul het in.', hint:'Oefenen: kies 4 centimeter en 3 weeën, en tik op Opslaan.',
      doel:() => [...document.querySelectorAll('#bevaltijdlijn button.secondary')].find(b => b.textContent.includes('Meting')), voor:() => { later(60); gemeten = aantal('ontsluiting'); }, klaar:() => aantal('ontsluiting') > gemeten },
    { kop:'Anderhalf uur later', tekst:'De vliezen breken en het vruchtwater is helder. Tik op ‘Vliezen zijn gebroken’.', hint:'Oefenen: kies ‘Helder, wit of lichtroze’, en tik op Opslaan.',
      doel:() => [...document.querySelectorAll('#view .card button')].find(b => b.textContent.includes('Vliezen zijn gebroken')), voor:() => later(90), klaar:() => aantal('vliezen') > 0 },
    { kop:'3 uur later', tekst:() => 'Je hoort: 10 centimeter, je mag gaan persen. Vul het weer in en kijk wat het balkje doet.' + (n === 3 ? ' Een drieling komt vaak met een keizersnede. Dan sla je dit over.' : ''), hint:'Oefenen: kies 10 centimeter, en tik op Opslaan.',
      doel:() => [...document.querySelectorAll('#bevaltijdlijn button.secondary')].find(b => b.textContent.includes('Meting')), voor:() => { later(180); gemeten = aantal('ontsluiting'); }, klaar:() => aantal('ontsluiting') > gemeten },
    { kop:() => n > 1 ? 'Ze zijn er!' : 'De baby is er!', tekst:() => n > 1 ? 'Drie kwartier later zijn de baby’s geboren. Tik op ‘De baby’s zijn geboren’.' : 'Drie kwartier later is de baby geboren. Tik op ‘Baby is geboren’.',
      hint:() => n > 1 ? 'Oefenen: aan de letter, het geslacht en de laatste echo zie je wie wie is. Namen vooraf invullen hoeft niet. Tik op Opslaan.' : 'Oefenen: de naam staat er al. Tik op Opslaan.',
      doel:() => [...document.querySelectorAll('#view .card button')].find(b => /(zijn|is) geboren/.test(b.textContent)), voor:() => later(45), klaar:() => !S.set.uitgerekend },
    { kop:'Terugkijken', tekst:'Vanaf nu is het de gewone app, met de naam bovenin. Tik onderin op ‘Moeder’ om terug te zien hoe het ging.', doel:'nav [data-view="moeder"]', klaar:() => S.view === 'moeder', na:() => { S.verloopOpen = true; } },
    { kop:'Zo ging de bevalling', tekst:'Alles wat je hebt ingevuld staat op volgorde, met één grafiek. In het echt blijft dit bewaard in je logboek.', doel:'#bevalverloop', knop:'Klaar' },
  ];
  const stijl = h('style', {}, `#oefen { position:fixed; left:0; right:0; z-index:30; background:var(--card); border-top:2px solid var(--accent); padding:12px 16px calc(12px + env(safe-area-inset-bottom)); box-shadow:0 -4px 16px rgba(0,0,0,.15); }
    #oefen > div { max-width:640px; margin:0 auto; } #oefen p { margin:4px 0 10px; font-size:.95rem; } #oefen small { color:var(--muted); } #oefen .row { margin:0; }
    .oefendoel { outline:3px solid var(--accent); outline-offset:4px; border-radius:14px; } body.oefent main { padding-bottom:260px; }`);
  const paneel = h('div', { id:'oefen', role:'status' });
  let i = 0, doel = null;
  const nietBellen = ev => { if (ev.target.closest?.('a[href^="tel:"]')) { ev.preventDefault(); toast('Oefenen: er wordt niet gebeld'); } };
  const stop = () => { clearInterval(klok); document.removeEventListener('click', nietBellen, true); paneel.remove(); stijl.remove(); document.body.classList.remove('oefent'); doel?.classList.remove('oefendoel'); location.assign('?demo=' + (S.situatie === 'alles' ? 'zwanger' : S.situatie)); };
  const wijs = scroll => {
    const s = stappen[i], el = typeof s.doel === 'function' ? s.doel() : s.doel ? document.querySelector(s.doel) : null;
    if (el !== doel) { doel?.classList.remove('oefendoel'); doel = el || null; }
    doel?.classList.add('oefendoel');
    if (scroll && doel && !doel.closest('nav')) { const r = doel.getBoundingClientRect(), kop = document.querySelector('header').offsetHeight, vrij = innerHeight - paneel.offsetHeight - kop;
      window.scrollTo(0, Math.max(0, scrollY + r.top - kop - Math.max(16, (vrij - r.height) / 2))); }
  };
  const lees = x => typeof x === 'function' ? x() : x;
  const toon = () => {
    const s = stappen[i];
    if (s.voor) { s.voor(); render(); }
    paneel.replaceChildren(h('div', {}, h('small', {}, `Oefenen · ${i + 1} van ${stappen.length}`), h('div', {}, h('strong', {}, lees(s.kop))), h('p', {}, lees(s.tekst)),
      s.keuzes ? h('div', { class:'row', style:'margin-bottom:8px' }, s.keuzes.map((k, j) => h('button', { type:'button', class:j ? 'secondary' : '', onclick:() => { zwangerVan(j + 1); volgende(); } }, k))) : null,
      h('div', { class:'row' }, h('button', { type:'button', class:'secondary', onclick:stop }, 'Stoppen'), s.klaar || s.keuzes ? null : h('button', { type:'button', onclick:i === stappen.length - 1 ? stop : volgende }, s.knop || 'Verder'))));
    wijs(true);
  };
  const volgende = () => { stappen[i].na?.(); i++; render(); toon(); };
  const tik = () => {
    const s = stappen[i], dlg = $('dlg'), nav = $('nav');
    paneel.style.bottom = nav.hidden ? '0' : nav.offsetHeight + 'px';
    if (dlg.open) { if (s.hint && !dlg.querySelector('.oefenhint')) dlg.querySelector('h2')?.after(h('p', { class:'oefenhint', style:'margin:0 0 8px;font-weight:600' }, lees(s.hint))); return; }
    if (s.klaar?.()) volgende(); else wijs();
  };
  // Schoon beginnen: zonder de voorbeeldweeën, en zonder de bevalling van Fien in de terugblik
  S.log = S.log.filter(e => !bezig(e));
  Object.assign(S, { oefenen:true, babyId:'zwanger', zwWeek:BEVALLING, verloopOpen:false, weeAlles:false, zwMeer:false });
  zwangerVan(1);
  delete S.bevalFase;
  document.addEventListener('click', nietBellen, true);
  document.head.append(stijl);
  document.body.append(paneel);
  $('demosituatie').hidden = true;   // tijdens het oefenen niet van situatie wisselen; Stoppen laadt de demo opnieuw
  document.body.classList.add('oefent');
  render();
  const klok = setInterval(tik, 250);
  toon();
}
