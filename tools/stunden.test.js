// Stundenzettel: freie Planung im Browser durchspielen (erfundene Daten). node tools/stunden.test.js [bildordner]
const { chromium } = require('playwright'), path = require('path'), shot = process.argv[2];
// über http statt file://: dort geht localStorage beim Neuladen gelegentlich verloren
const http = require('http').createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(require('fs').readFileSync(path.join(__dirname, '../stunden/index.html'))); });
let url;
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log('FEHLER', t); } };
const E = (datum, von, bis, minuten, spaetMin = 0) => ({ id: 'x' + datum, datum, von, bis, pause: 0, minuten, spaetMin, lohn: 15, proz: 25, erstellt: 1 });
const OLD = { entries: [E('2026-11-03', '14:00', '20:00', 360), E('2026-11-12', '16:00', '20:00', 240), E('2026-11-19', '14:00', '20:00', 360), E('2026-11-28', '10:00', '15:00', 300), E('2026-12-03', '14:00', '20:00', 360)],
  S: { lohn: 15, grenze: 603, proz: 25, ab: '20:00', zaehlt: true, theme: 'dark', wochen: 4.35 }, cal: { '2026-12-10': { src: 'tpl' }, '2026-12-15': { bis: '18:00' }, '2026-12-17': { src: 'tpl' } }, free: {}, skip: {}, tpl: [4], perWeek: 1, calMode: 'gleich', calStart: '14:00', offen: [], mig1: 1, mig2: 1, mig3: 1, mig5: 1, seen: { tour5: 1 } };
(async () => {
  await new Promise(r => http.listen(0, r)); url = `http://localhost:${http.address().port}/`;
  const b = await chromium.launch();
  const open = async (data, now) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }), p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.clock.setFixedTime(new Date(now)); await p.addInitScript(d => { if (!localStorage.getItem('stundenzettel-v2')) localStorage.setItem('stundenzettel-v2', d); }, JSON.stringify(data)); await p.goto(url); await p.waitForTimeout(100); return p; };
  const st = p => p.evaluate(() => JSON.parse(localStorage.getItem('stundenzettel-v2')));
  const pic = async (p, name) => shot && p.screenshot({ path: `${shot}/${name}.png` });
  const p = await open(OLD, '2026-12-08T10:00:00');
  let s = await st(p);
  ok(s.planMode === 'frei' && s.entries.length === 5, 'Umstellung, Schichten bleiben');
  ok(s.cal['2026-12-15'].bis === '18:00', 'feste Zeit bleibt'); ok(s.cal['2026-12-10'].bis || s.cal['2026-12-17'].bis, 'geplante Schicht bleibt mit Uhrzeit');
  ok(await p.evaluate(() => !!localStorage.getItem('stundenzettel-v2.vor-frei')), 'Sicherung vor der Umstellung');
  // nur mit fester Schicht am 15.
  await p.evaluate(() => { st.cal = { '2026-12-15': { von: '14:00', bis: '18:00' } }; save(); render(); });
  ok(/Noch [\d:]+ Std frei/.test(await p.textContent('.pstat')), 'freie Stunden'); ok(/pro Woche/.test(await p.textContent('.pstat')), 'pro Woche');
  const sg = await p.evaluate(() => freeInfo(calPlan(ym)).sug);
  ok(sg.length > 0 && sg.length <= 3, 'Vorschläge'); ok(sg.every(x => x.d > '2026-12-08' && !/-(24|25|26|31)$/.test(x.d) && x.d !== '2026-12-15'), 'keine Feiertage, belegten oder vergangenen Tage');
  await pic(p, '1-monat');
  await p.click('[data-sug="0"]'); s = await st(p); ok(s.cal[sg[0].d].bis === sg[0].s.bis, 'Vorschlag übernommen');
  // Vielleicht zählt nicht mit
  const used = () => p.evaluate(() => calPlan(calYm).L.used);
  await p.click('[data-tab="planer"]'); let u = await used(); await p.click('[data-d="2026-12-22"]'); await pic(p, '2-tag'); await p.click('#pkM');
  ok(await used() === u, 'vielleicht zählt nicht'); await p.click('[data-d="2026-12-22"]'); await p.click('#pkS'); ok(await used() > u, 'eingeplant zählt');
  // Grenze
  await p.click('[data-d="2026-12-23"]'); await p.fill('#pkV', '08:00'); await p.fill('#pkB', '18:30'); ok(/verdient/.test(await p.textContent('#pkC')), 'eigene Zeit');
  await p.evaluate(() => { closeSheet(); for (const d of ['2026-12-28', '2026-12-29', '2026-12-30']) st.cal[d] = { von: '10:00', bis: '18:00' }; save(); render(); });
  await p.click('[data-d="2026-12-23"]'); ok(/über der Grenze/.test(await p.textContent('#pkN')), 'Warnung über der Grenze'); await pic(p, '3-grenze'); await p.click('#pkX');
  // Rest verteilen und zurück
  await p.evaluate(() => { st.cal = {}; save(); render(); }); await p.click('#fAuto'); u = await used(); ok(u > 0, 'verteilt');
  ok(await p.evaluate(() => { const P = calPlan(calYm); return P.earned.zaehlt + P.L.used <= P.T + .01; }), 'Verteilung nie über dem Ziel'); await pic(p, '4-kalender');
  await p.click('#fAuto'); ok(await used() === 0, 'Rückgängig');
  // Fester Rhythmus und zurück
  await p.click('#cset'); await pic(p, '5-einstellung'); await p.click('[data-pm="auto"]'); await p.click('#psX'); ok(await used() > 0, 'fester Rhythmus plant'); await p.click('#cset'); await p.click('[data-pm="frei"]'); await p.click('#psX'); ok(await used() === 0, 'zurück auf frei');
  await p.reload(); await p.waitForTimeout(100); s = await st(p); ok(s.planMode === 'frei' && s.entries.length === 5, 'nach Neustart gleich');
  // KW-Fenster, nächster Monat
  await p.click('[data-tab="planer"]'); await p.click('.kw[data-w="2026-12-14"]'); await p.click('#wmFree'); ok((await p.evaluate(() => suggest(calYm, calPlan(calYm), 31))).every(x => x.d < '2026-12-14' || x.d > '2026-12-20'), 'freie Woche ohne Vorschlag'); await p.click('#cnext'); ok(await p.isVisible('.pstat'), 'nächster Monat');
  // heutige Schicht
  await p.evaluate(() => { calYm = curYM(); st.cal['2026-12-08'] = { von: '14:00', bis: '18:00' }; save(); go('monat'); }); await p.click('#nDone'); s = await st(p); ok(s.entries.length === 6, 'So gearbeitet');
  ok(!p.errs.length, 'Programmfehler ' + p.errs);
  const q = await open({ entries: [], seen: { tour5: 1, restoreAsk: 1 } }, '2027-03-30T10:00:00'); ok(!q.errs.length && await q.isVisible('.pstat'), 'leere App'); await q.click('[data-tab="planer"]'); ok(!q.errs.length, 'leerer Kalender');
  ok(await q.evaluate(() => holiday('2027-03-26') && holiday('2027-03-29') && holiday('2027-05-06') && holiday('2027-05-17') && !holiday('2027-03-30')), 'Feiertage 2027');
  // Umstellung 5: Geplantes einmalig raus, Gearbeitetes und Extra bleiben
  const own = { ...OLD, mig4: 1, mig5: undefined, planMode: 'frei', seen: {}, cal: { '2026-12-24': { von: '14:00', bis: '22:30' } }, offen: [{ id: 'o', datum: '2026-12-02', minuten: 60, typ: 'plus' }] };
  const t = await open(own, '2026-12-23T14:40:00'); s = await st(t);
  ok(!Object.keys(s.cal).length && s.entries.length === 5 && s.offen.length === 1 && s.S.lohn === 15, 'Plan leer, Eigenes bleibt'); ok(await t.evaluate(() => JSON.parse(localStorage.getItem('stundenzettel-v2.vor-leer')).cal['2026-12-24']), 'Sicherung vor dem Leeren');
  // Einführung zum Mitmachen: jeden Schritt wirklich antippen, echte Daten bleiben unverändert
  const before = JSON.stringify([s.entries, s.offen, s.cal]); await t.waitForSelector('#tourB');
  const steps = await t.evaluate(() => TOUR.length);
  for (let i = 0; i < steps; i++) {
    await t.waitForTimeout(420); const x = await t.evaluate(() => { const s = TOUR[tour.i], e = s.el && document.querySelector(s.el), b = document.querySelector('#tourB').getBoundingClientRect(), r = e && e.getBoundingClientRect(); return { i: tour.i, act: !!s.ok, el: s.el, miss: !!s.el && !e, in: b.top >= 0 && b.bottom <= innerHeight, over: !!(s.ok && r && r.top < b.bottom && r.bottom > b.top) }; });
    ok(x.i === i && !x.miss && x.in && !x.over, 'Einführung Schritt ' + JSON.stringify(x)); await pic(t, 'tour-' + String(i).padStart(2, '0'));
    if (i === 4) { await t.mouse.click(30, 40); ok(await t.evaluate(() => tour.i) === 4, 'daneben tippen tut nichts'); }
    if (x.act) { const c = await t.evaluate(q => { const e = document.querySelector(q), k = e.matches('.chips') ? e.querySelector('button') : e, r = k.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, x.el); await t.mouse.click(...c); } else await t.click('#tourN');
  }
  await t.waitForTimeout(200); s = await st(t); ok(JSON.stringify([s.entries, s.offen, s.cal]) === before && s.seen.tour5, 'echte Daten nach der Einführung unverändert'); ok(await t.isHidden('#tourB') && await t.evaluate(() => st.entries.length) === 5, 'Einführung zu');
  await t.reload(); await t.waitForTimeout(700); ok(await t.isHidden('#tourB'), 'nur einmal'); ok(!t.errs.length, 'Programmfehler ' + t.errs);
  await b.close(); console.log(bad ? `Stundenzettel: ${bad} von ${n} fehlgeschlagen` : `Stundenzettel: ${n}/${n} ok`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
