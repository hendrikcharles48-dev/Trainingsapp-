// Ablauf-Selbsttest (4.39, große Prüfung 25.12.): echte App im Browser, erfundene Daten (tools/make-fixture.js).
// Hält die Fehler fest, die dabei gefunden wurden: Stoppuhr bei verschobener/entfernter Übung, leeres Satz-Feld, Tippfehler-Hinweis,
// Doppeltipp im Fragebogen, alte Sicherungen ohne Felder, Sicherung → leeres Handy, lange Übungsnamen neben dem Bild.
// Nutzung: node tools/app.test.js [Ordner mit index.html, Standard pwa/dist]
const http = require('http'), fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = path.resolve(process.argv[2] || 'pwa/dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const fx = JSON.parse(execFileSync('node', [path.join(__dirname, 'make-fixture.js')]).toString());
let bad = 0; const ok = (c, m, x) => { if (!c) { bad++; console.log('FEHLER', m, x == null ? '' : JSON.stringify(x).slice(0, 300)); } else console.log('ok', m); };
const wait = (pg, ms) => pg.waitForTimeout(ms);
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/?sanity=1';
  const b = await chromium.launch();
  const open = async (data, o) => {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block', reducedMotion: 'reduce' }, o)); const pg = await ctx.newPage(); pg.errs = []; pg.on('pageerror', e => pg.errs.push(e.message));
    await ctx.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort());
    await ctx.addInitScript(d => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', 1); localStorage.setItem('satzwerk.cloudState', JSON.stringify({ off: true, wOff: true })); if (d) { localStorage.setItem('satzwerk.profile', JSON.stringify(d.profile)); localStorage.setItem('satzwerk.workouts', JSON.stringify(d.workouts)); localStorage.setItem('satzwerk.meta', '{"schema":2}'); } }, data);
    await pg.goto(base); await wait(pg, 600);
    await pg.evaluate(() => { window.tap = (a, d) => { const x = document.createElement('button'); x.dataset.a = a; Object.assign(x.dataset, d || {}); document.body.appendChild(x); x.click(); x.remove(); }; });
    return pg;
  };
  const start = (pg, ids) => pg.evaluate(ids => { const S = __SATZ; const d = S.plan().days[0]; S.startWorkout(0, 'gym', 0, { day: { id: d.id, name: 'T', slots: ids.map((id, i) => ({ id: 'z' + i, p: [EXDB.byId[id].pat], r: 'iso', sets: 3, rr: [8, 12], rest: 90, ex: { gym: id }, why: {}, locked: {} })) } }); }, ids);
  const sets = pg => pg.evaluate(() => (__SATZ.st.active || { exercises: [] }).exercises.map(e => [e.exId, e.sets.filter(s => s.done).map(s => [s.w, s.reps, s.sec])]));

  { // 1) Stoppuhr einer Halteübung
    const pg = await open(fx); await start(pg, ['db-curl', 'plank', 'db-lateral']);
    const i = await pg.evaluate(() => __SATZ.st.active.exercises.findIndex(e => e.exId === 'plank'));
    await pg.evaluate(i => { tap('holdStart', { i }); __SATZ.st.hold.start -= 30000; const o = i ? 0 : 1; tap('exRemoveYes', { i: o }); }, i); await wait(pg, 200);
    await pg.evaluate(() => tap('holdStop')); await wait(pg, 300);
    const sh = await pg.evaluate(() => { const s = __SATZ.st.sheet || {}; const e = __SATZ.st.active.exercises[s.i]; return { type: s.type, ex: e && e.exId, sec: ((s.vals || (e && e.draft)) || {}).sec }; });
    let s = await sets(pg); const others = s.filter(x => x[0] !== 'plank'); const p = s.find(x => x[0] === 'plank');
    ok((p && p[1].length === 1 && p[1][0][2] >= 29 || sh.type === 'rir' && sh.ex === 'plank' && sh.sec >= 29) && others.every(x => !x[1].length), 'Stoppuhr: Zeit landet bei der Halteübung, auch wenn davor eine Übung entfernt wird', [s, sh]);
    await pg.evaluate(() => { __SATZ.st.sheet = null; const a = __SATZ.st.active; const i = a.exercises.findIndex(e => e.exId === 'plank'); tap('holdStart', { i }); tap('exRemoveYes', { i }); tap('holdStop'); }); await wait(pg, 300);
    s = await sets(pg); ok(!pg.errs.length && s.every(x => x[0] !== 'plank' && !x[1].length), 'Stoppuhr: Halteübung selbst entfernt → kein Absturz, kein Satz bei anderer Übung', [s, pg.errs]);
    await pg.context().close();
  }
  { // 2) Satz bearbeiten: leeres Feld ändert nichts
    const pg = await open(fx); await start(pg, ['db-curl']);
    await pg.evaluate(() => { const e = __SATZ.st.active.exercises[0]; e.sets.push({ done: true, w: 12.5, reps: 10, rir: 2, t: Date.now() }); tap('editSet', { i: 0, s: 0 }); }); await wait(pg, 300);
    const inp = await pg.$('#layer [data-in="editSet"][data-k="w"]');
    if (!inp) ok(false, 'Satz bearbeiten: Gewichtsfeld gefunden'); else { await inp.fill(''); await wait(pg, 100); const a = (await sets(pg))[0][1][0][0]; await inp.fill('14'); await wait(pg, 100); const s2 = (await sets(pg))[0][1][0][0]; const saved = await pg.evaluate(() => JSON.parse(localStorage.getItem('satzwerk.active')).exercises[0].sets[0].w); ok(a === 12.5 && s2 === 14 && saved === 14, 'Satz bearbeiten: leeres Feld wird nicht zu 0, Änderung sofort gespeichert', [a, s2, saved]); }
    await pg.context().close();
  }
  { // 3) alte Sicherung ohne why/ex/p
    const old = JSON.parse(JSON.stringify(fx)); for (const p of old.profile.plans.concat(old.profile.plan)) for (const d of p.days) for (const sl of d.slots) { delete sl.why; delete sl.p; }
    const pg = await open(old); const r = await pg.evaluate(() => __SATZ.plan().days.every(d => d.slots.every(s => s.why && s.ex && Array.isArray(s.p)))); ok(r && !pg.errs.length, 'Alte Sicherung ohne Zusatzfelder läuft', pg.errs); await pg.context().close();
  }
  { // 4) Fragebogen: Doppeltipp überspringt keine Frage
    const pg = await open(null); await pg.evaluate(() => { const x = document.querySelector('[data-a="quizStart"],[data-a="startQuiz"],[data-a="quiz"]'); if (x) x.click(); }); await wait(pg, 300);
    let step = null; for (let k = 0; k < 12 && !step; k++) { step = await pg.evaluate(() => { const qz = __SATZ.st.ov; if (!qz || qz.i == null) return 'kein Fragebogen'; const o = document.querySelector('#ov [data-a="qOpt"], #layer [data-a="qOpt"]'); const q = __SATZ.E.Q; if (o && !/multi/.test((q && q[qz.i] || {}).type || '')) { const f = qz.i; o.click(); const o2 = document.querySelector('[data-a="qOpt"]'); if (o2) o2.click(); return { f }; } const i = document.querySelector('#ov input'); if (i) { i.value = 'Test'; i.dispatchEvent(new Event('input', { bubbles: true })); } tap('qNext'); return null; }); await wait(pg, 60); }
    await wait(pg, 700); const now = await pg.evaluate(() => (__SATZ.st.ov || {}).i); ok(step && step.f != null && now <= step.f + 1 && !pg.errs.length, 'Fragebogen: Doppeltipp geht höchstens eine Frage weiter', [step, now, pg.errs]); await pg.context().close();
  }
  { // 5) Sicherung auf leerem Handy: alles kommt an
    const d = JSON.parse(JSON.stringify(fx)); d.profile.checks = { '2026-12-01': { feel: 2 } }; const pg = await open(fx); await pg.evaluate(() => tap('settings', { sec: 'daten' })); await wait(pg, 400);
    const inp = await pg.$('input[data-in="importFile"]'); if (!inp) ok(false, 'Import-Feld gefunden'); else {
      await inp.setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d)) }); await pg.waitForSelector('[data-a="impMerge"]', { timeout: 4000 }); await pg.click('[data-a="impMerge"]'); await wait(pg, 700);
      const r = await pg.evaluate(() => [JSON.parse(localStorage.getItem('satzwerk.profile')).checks, JSON.parse(localStorage.getItem('satzwerk.workouts')).length]); ok(r[0] && r[0]['2026-12-01'] && r[1] === fx.workouts.length, 'Zusammenführen übernimmt Tagesangaben, nichts doppelt', r); }
    await pg.context().close();
  }
  for (const [W, font] of [[375, ''], [430, ''], [375, 'DejaVu Sans, Verdana, Liberation Sans, sans-serif']]) { // 6) Name berührt weder Bild noch Level-Anzeige – auch mit breiterer Ersatzschrift, solange Inter noch lädt
    const pg = await open(fx, { viewport: { width: W, height: 812 } }); if (font) await pg.addStyleTag({ content: 'h2{font-family:' + font + ' !important}' });
    const r = await pg.evaluate(() => { const out = []; for (const ex of EXDB.list) { tap('exInfo', { id: ex.id }); const o = document.querySelector('#layer .stage'); if (!o) { out.push('kein Fenster ' + ex.id); continue; } const g = document.createRange(); g.selectNodeContents(o.querySelector('h2')); const rs = [...g.getClientRects()]; if (Math.max(...rs.map(x => x.right)) > o.querySelector('.fig').getBoundingClientRect().left + 1 || Math.max(...rs.map(x => x.bottom)) > o.querySelector('.setpill').getBoundingClientRect().top + 2) out.push(ex.name); } return out; });
    ok(!r.length && !pg.errs.length, 'Übungsnamen passen neben das Bild (' + W + ' px' + (font ? ', Ersatzschrift' : '') + ')', r.concat(pg.errs)); await pg.context().close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' Fehler' : 'Ablauf-Test ok'); process.exit(bad ? 1 : 0);
})();
