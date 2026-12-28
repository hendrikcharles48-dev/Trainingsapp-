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
    const ctx = await b.newContext(Object.assign({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block', reducedMotion: 'reduce' }, o && Object.assign({}, o, { q: undefined }))); const pg = await ctx.newPage(); pg.errs = []; pg.on('pageerror', e => pg.errs.push(e.message));
    await ctx.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort());
    await ctx.addInitScript(d => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', 1); localStorage.setItem('satzwerk.cloudState', JSON.stringify({ off: true, wOff: true })); if (d) { localStorage.setItem('satzwerk.profile', JSON.stringify(d.profile)); localStorage.setItem('satzwerk.workouts', JSON.stringify(d.workouts)); localStorage.setItem('satzwerk.meta', '{"schema":2}'); } }, data);
    await pg.goto(base + (pg.q || (o && o.q) || '')); await wait(pg, 600);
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
  { // 7) 4.40: Sicherung auf anderem Ort/Design geladen → sofort richtig, nicht erst nach Neustart
    const d = JSON.parse(JSON.stringify(fx)); d.profile.settings = Object.assign({}, d.profile.settings, { homeLoc: 'gym', theme: 'light' }); const h = JSON.parse(JSON.stringify(fx)); h.profile.settings = Object.assign({}, h.profile.settings, { homeLoc: 'home' });
    const pg = await open(h); await pg.evaluate(() => tap('settings', { sec: 'daten' })); await wait(pg, 400);
    await (await pg.$('input[data-in="importFile"]')).setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d)) }); await pg.waitForSelector('[data-a="impReplace"]', { timeout: 4000 }); await pg.click('[data-a="impReplace"]'); await pg.click('[data-a="impReplaceYes"]'); await wait(pg, 700);
    const r = await pg.evaluate(() => [__SATZ.st.homeLoc, (__SATZ.plan() || {}).place, document.documentElement.dataset.theme, /Noch kein Plan/.test(document.querySelector('#app').innerText)]); ok(r[0] === 'gym' && r[1] === 'gym' && r[2] === 'light' && !r[3], 'Sicherung laden: Ort, Plan und Design sofort richtig', r);
    // Kachel verschieben, während neue Werte ankommen (Neuaufbau): Ziehen bricht nicht ab, Reihenfolge wird gespeichert
    const q = await pg.evaluate(async () => { const L = () => [...document.querySelectorAll('#app > .stack > *')].filter(e => e.offsetHeight > 40); const z = ms => new Promise(r => setTimeout(r, ms)); scrollTo(0, 0); const e = L()[1], f = L()[2]; const a = e.getBoundingClientRect(), b = f.getBoundingClientRect(); const names = () => L().map(x => x.className.replace(' tdrag', '')); const v = names();
      const P = (t, y, el) => (el || document).dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: a.left + 60, clientY: y, pointerId: 1, pointerType: 'touch' })); P('pointerdown', a.top + 10, e); await z(1100); const on = e.classList.contains('tdrag'); tap('tab', { k: 'heute' }); await z(50); const still = e.isConnected; P('pointermove', Math.min(b.top + b.height * .7, innerHeight - 140)); await z(150); P('pointerup', 0); await z(100); return { on, still, moved: JSON.stringify(v) !== JSON.stringify(names()), saved: !!((__SATZ.settings().tileOrder || {}).heute) }; });
    ok(q.on && q.still && q.saved, 'Kachel verschieben übersteht neue Werte im Hintergrund', q); ok(!pg.errs.length, 'ohne Programmfehler', pg.errs); await pg.context().close();
  }
  { // 8) 4.40: jeder Knopf (data-a) hat eine Funktion – „Warum geändert?“ war monatelang tot
    const scan = (src, rows) => { const has = new Set([...src.matchAll(/^ {4}(?:async )?([a-zA-Z]\w*)(?:\(|:|,)/gm)].map(m => m[1])); const used = new Set([...src.matchAll(/data-a=\\?"([a-zA-Z]\w*)\\?"/g)].map(m => m[1]).concat(rows ? [...src.matchAll(/\brow\('([a-zA-Z]\w*)'/g)].map(m => m[1]) : [])); return [...used].filter(u => !has.has(u) && !new RegExp('\\b' + u + '\\s*[(:]').test(src) && !new RegExp('A\\.' + u + '\\s*=').test(src)); };
    for (const f of ['app.js', 'formwerk/app.js']) { const dead = scan(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), f === 'app.js'); ok(!dead.length, 'Jeder Knopf in ' + f + ' hat eine Funktion', dead); }
    const fw = fs.readFileSync(path.join(__dirname, '..', 'formwerk/app.js'), 'utf8'); ok(!/api\([^\n]*body: JSON\.stringify/.test(fw), 'Formwerk: Anfragen nicht doppelt verpackt (Supplement-Erinnerung)');
  }
  { // 9) 4.40: „Speichern & Plan übernehmen“ und Wochen-Volumen ändern nur, was sie sollen
    const d = JSON.parse(JSON.stringify(fx)); d.profile.settings = Object.assign({}, d.profile.settings, { homeLoc: 'gym' }); const pg = await open(d);
    const r = await pg.evaluate(async () => { const z = ms => new Promise(q => setTimeout(q, ms)); const $ = q => document.querySelector(q); const pl = () => __SATZ.plan(); const sig = () => JSON.stringify(pl().days.map(x => x.slots.map(s => [s.id, s.sets, s.ex.gym])));
      const start = async () => { __SATZ.st.sheet = null; tap('startWorkout', { d: 0, l: 'gym' }); await z(150); document.querySelectorAll('#layer [data-a="swAns"][data-v="no"]').forEach(() => { const b = [...document.querySelectorAll('#layer [data-a="swAns"][data-v="no"][aria-pressed="false"]')][0]; if (b) b.click(); }); await z(80); tap('tfGo'); await z(200); };
      const out = {}; const v = sig(); await start(); const a = __SATZ.st.active; out.go = !!a; if (!a) return out; const e = a.exercises[0]; e.sets.push({ w: 20, reps: 8, rir: 2, done: true, t: Date.now() });
      tap('finishAsk'); await z(80); out.abort = document.querySelector('#layer').innerText; tap('closeSheet');
      a.exercises.forEach(x => { while (x.sets.length < x.presc.sets) x.sets.push({ w: 20, reps: 8, rir: 2, done: true, t: Date.now() }); }); __SATZ.st.ev = (__SATZ.st.ev || 0) + 1; tap('finishAsk'); await z(80); out.full = $('#layer').innerText; tap('closeSheet'); out.same = v === sig(); return out; });
    ok(r.go && /Anders als im Plan/.test(r.abort) === false, 'Vorzeitig beendet: keine Planänderung angeboten', r); ok(r.go && !/Anders als im Plan/.test(r.full) && r.same, 'Training wie geplant: keine „Neue Reihenfolge“', r); await pg.context().close();
    const d2 = JSON.parse(JSON.stringify(fx)); for (const pl of d2.profile.plans) { const cp = JSON.parse(JSON.stringify(pl.days)); cp[0].slots[0].sets += 1; pl.learn = { auto: false, pending: { rep: null, wk: '2026-01-01', ch: ['+1 Satz'], days: cp, set: [[cp[0].id, cp[0].slots[0].id, 1]], T: {}, why: {}, rir: 0, notes: [], plan: 'x' } }; } if (d2.profile.plan) d2.profile.plan = d2.profile.plans.find(x => x.id === d2.profile.planId);
    const p2 = await open(d2); const q = await p2.evaluate(async () => { const z = ms => new Promise(q => setTimeout(q, ms)); const pl = __SATZ.plan(); const d0 = pl.days[0]; const s0 = d0.slots[0], n0 = s0.sets; d0.name = 'Mein Tag'; const gone = d0.slots.pop().id; d0.slots[1].sets = 5; tap('volAccept', { id: pl.id }); await z(80); const a = __SATZ.plan().days[0]; const r1 = [a.name, a.slots[0].sets - n0, a.slots[1].sets, a.slots.some(x => x.id === gone)]; a.slots[2].sets = 5; tap('volUndo', { id: pl.id }); await z(80); const b = __SATZ.plan().days[0]; return { r1, r2: [b.name, b.slots[0].sets - n0, b.slots[1].sets, b.slots[2].sets, b.slots.some(x => x.id === gone)] }; });
    ok(JSON.stringify(q) === JSON.stringify({ r1: ['Mein Tag', 1, 5, false], r2: ['Mein Tag', 0, 5, 5, false] }), 'Wochen-Volumen übernehmen/rückgängig lässt eigene Plan-Änderungen stehen', q); ok(!pg.errs.length && !p2.errs.length, 'ohne Programmfehler', pg.errs.concat(p2.errs)); await p2.context().close();
  }
  for (const [W, font] of [[375, ''], [430, ''], [375, 'DejaVu Sans, Verdana, Liberation Sans, sans-serif']]) { // 6) Name berührt weder Bild noch Level-Anzeige – auch mit breiterer Ersatzschrift, solange Inter noch lädt
    const pg = await open(fx, { viewport: { width: W, height: 812 } }); if (font) await pg.addStyleTag({ content: 'h2{font-family:' + font + ' !important}' });
    const r = await pg.evaluate(() => { const out = []; for (const ex of EXDB.list) { tap('exInfo', { id: ex.id }); const o = document.querySelector('#layer .stage'); if (!o) { out.push('kein Fenster ' + ex.id); continue; } const g = document.createRange(); g.selectNodeContents(o.querySelector('h2')); const rs = [...g.getClientRects()]; if (Math.max(...rs.map(x => x.right)) > o.querySelector('.fig').getBoundingClientRect().left + 1 || Math.max(...rs.map(x => x.bottom)) > o.querySelector('.setpill').getBoundingClientRect().top + 2) out.push(ex.name); } return out; });
    ok(!r.length && !pg.errs.length, 'Übungsnamen passen neben das Bild (' + W + ' px' + (font ? ', Ersatzschrift' : '') + ')', r.concat(pg.errs)); await pg.context().close();
  }
  { // 4.49) Vier Fragen vor dem Training: Auswahl, Pflicht „wo“, wirkt heute, wird nur einmal gefragt, Überspringen zählt nicht als Antwort
    const f = JSON.parse(JSON.stringify(fx)); const t = new Date(Date.now() - 4 * 864e5).toISOString().slice(0, 10); f.workouts[f.workouts.length - 1].date = t; f.workouts = f.workouts.filter(w => w.date <= t);
    const pg = await open(f, { q: '&pre=1' }); const S = (g, x) => pg.evaluate(g, x); await S(() => tap('homeLoc', { l: 'gym' })); await wait(pg, 200); const type = () => S(() => __SATZ.st.sheet && __SATZ.st.sheet.type); const go = () => S(() => tap('startWorkout', { d: 0, l: 'gym' }));
    await go(); const q = await S(() => document.querySelectorAll('.prechk b').length); ok(await type() === 'pre' && q === 4, 'vor dem Training kommen vier Fragen', q);
    const shot = n => process.env.SHOT ? pg.screenshot({ path: process.env.SHOT + n + '.png' }) : null; await wait(pg, 500); await shot('leer');
    ok(await S(() => !document.querySelector('.prechk [aria-pressed="true"]')), 'nichts ist vorausgewählt');
    await S(() => { tap('preSet', { k: 'feel', v: 2 }); tap('preSet', { k: 'so', v: 'now' }); tap('preSet', { k: 'vol', v: 'ok' }); tap('preSet', { k: 'hurt', v: 1 }); tap('preSave'); }); ok(await type() === 'pre' && await S(() => /wo der Muskelkater/.test(document.querySelector('.prechk').textContent)), 'ohne „wo“ geht es nicht weiter');
    await S(() => { tap('preWhere', { k: 'brust' }); tap('preWhere', { k: 'brust' }); tap('prePain', { k: 'knie', v: 1 }); }); await wait(pg, 300); await shot('voll');
    const over = await S(() => [...document.querySelectorAll('.prechk button')].filter(b => b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > innerWidth).map(b => b.textContent)); ok(!over.length, 'Fragen passen in die Breite', over);
    await S(() => tap('preSave')); const r = await S(() => { const c = Object.values(__SATZ.P().pre)[0], A = __SATZ.dayAdjust(0, 'gym', null); return { c, line: A && A.line, ty: __SATZ.st.sheet.type, noUp: A.adj.noUp }; }); await wait(pg, 300); await shot('start');
    ok(r.ty === 'time' && r.c.wid && r.c.so === 'now' && r.c.where.brust === 3 && r.c.pain.knie === 1 && /schlapp/.test(r.line) && /Brust mittel/.test(r.line) && /Knie/.test(r.line) && r.noUp, 'Antworten wirken auf das Training heute', r);
    await S(() => tap('closeSheet')); await go(); ok(await type() === 'time', 'am selben Tag nicht noch mal gefragt');
    await S(() => tap('preOpen')); ok(await S(() => __SATZ.st.sheet.type === 'pre' && !!document.querySelector('.prechk [data-k="so"][data-v="now"][aria-pressed="true"]')), 'Angaben lassen sich ändern'); await S(() => tap('preSkip')); ok(await S(() => Object.values(__SATZ.P().pre)[0].so === 'now'), 'Nicht ändern behält die Antworten');
    const p2 = await open(f, { q: '&pre=1' }); const z = await p2.evaluate(() => { tap('homeLoc', { l: 'gym' }); tap('startWorkout', { d: 0, l: 'gym' }); tap('preSkip'); return { c: Object.values(__SATZ.P().pre)[0], ty: __SATZ.st.sheet.type, A: __SATZ.dayAdjust(0, 'gym', null) }; }); ok(z.ty === 'time' && z.c.skip && !z.c.so && !z.A, 'Überspringen: Training wie bisher, keine falsche Angabe', z);
    // mit Formwerk: Morgen-Check von heute → nur die zwei Fragen zum letzten Mal; ohne Check → Antwort geht an Formwerk, nie ohne Muskelkater-Angabe
    const fwRun = async (checkin, acts, days) => { const c = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block', reducedMotion: 'reduce' }); const pg = await c.newPage(), posts = []; const d = E0(); let ck = checkin;
      await c.route(u => !u.href.startsWith('http://127.0.0.1'), x => { const u = x.request().url(); const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }; if (x.request().method() === 'OPTIONS') return x.fulfill({ status: 204, headers: h }); if (/\/v1\/checkin/.test(u) && x.request().method() === 'GET') return x.fulfill({ headers: h, json: { checkins: (days || [1, 2].map(n => new Date(Date.parse(t + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10))).map(date => ({ date })) } }); if (/\/v1\/checkin/.test(u)) { posts.push(JSON.parse(x.request().postData())); ck = true; return x.fulfill({ headers: h, json: { ok: true } }); } if (/\/v1\/readiness/.test(u)) return x.fulfill({ headers: h, json: { date: d, recovery: 80, color: 'green', checkin: ck, prev: !ck, sore: {}, pain: [], feel: ck ? 2 : null } }); return x.abort(); });
      await c.addInitScript(q => { localStorage.setItem('satzwerk.cloudState', JSON.stringify({ off: true, wOff: true })); localStorage.setItem('satzwerk.formwerk', JSON.stringify({ url: 'https://fw.test', key: 'x', pw: 'x', token: 'x' })); localStorage.setItem('satzwerk.profile', JSON.stringify(q.profile)); localStorage.setItem('satzwerk.workouts', JSON.stringify(q.workouts)); }, f);
      await pg.goto(base + '&pre=1'); await wait(pg, 1600); await pg.evaluate(() => { window.tap = (a, d) => { const x = document.createElement('button'); x.dataset.a = a; Object.assign(x.dataset, d || {}); document.body.appendChild(x); x.click(); x.remove(); }; tap('homeLoc', { l: 'gym' }); tap('startWorkout', { d: 0, l: 'gym' }); });
      const n = await pg.evaluate(() => document.querySelectorAll('.prechk b').length); await pg.evaluate(a => { for (const [k, v] of a) tap('preSet', { k, v }); tap('preSave'); }, acts); await wait(pg, 700); const pre = await pg.evaluate(() => Object.values(__SATZ.P().pre)[0]); await c.close(); return { n, posts, pre }; };
    const E0 = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const a1 = await fwRun(true, [['vol', 'ok']]); ok(a1.n === 1 && !a1.posts.length && a1.pre.vol === 'ok' && !a1.pre.so, 'Formwerk kennt Gefühl, Muskelkater und Schmerz: nur die Menge wird gefragt', a1);
    const a0 = await fwRun(true, [['so', 'short'], ['vol', 'ok']], []); ok(a0.n === 2 && a0.pre.so === 'short', 'kein Morgen-Check nach dem Training: Muskelkater wird gefragt', a0);
    const a2 = await fwRun(false, [['feel', 3], ['so', 'none'], ['hurt', 0]], []); ok(a2.n === 4 && a2.posts.length === 1 && a2.pre.sent && !a2.pre.wait, 'Antworten gehen an Formwerk', a2);
    const a3 = await fwRun(false, [['feel', 3]]); ok(!a3.posts.length && a3.pre.feel5 === 3 && !a3.pre.so, 'nur Gefühl beantwortet: kein falsches „kein Muskelkater“ in Formwerk', a3);
    ok(!pg.errs.length && !p2.errs.length, 'Fragen ohne Programmfehler', pg.errs.concat(p2.errs));
  }
  { // 4.49.2) Leistungsabfall: Grund und „Trotzdem weiter“ sichtbar, danach genau die geplanten Sätze; „+ Satz“ = genau einer; unbekannte Übung im laufenden Training öffnet
    const pg = await open(fx); const r = await pg.evaluate(async () => { const z = ms => new Promise(q => setTimeout(q, ms)), S = window.__SATZ; tap('homeLoc', { l: 'gym' });
      const pr = { sets: 4, rr: [5, 10], rir: 2, rest: 180, role: 'main' }, mk = k => ({ key: k, exId: 'bench', presc: Object.assign({}, pr), sets: [{ done: true, w: 60, reps: 10, rir: 1, t: 1 }, { done: true, w: 60, reps: 3, rir: 1, t: 2 }], draft: null, extra: 0 });
      S.st.active = { id: 'x', planId: S.P().planId, dayIdx: 0, name: 'T', loc: 'gym', start: Date.now(), bw: 80, cur: 0, pin: true, exercises: [mk('a'), mk('b'), { key: 'c', exId: 'c-weg', presc: Object.assign({}, pr), sets: [{ done: true, w: 20, reps: 8, rir: 2, t: 3 }] }] };
      const set = async i => { tap('doneSet', { i }); await z(20); S.st.sheet.vals.w = 60; S.st.sheet.vals.reps = 3; tap('rirPick', { r: 1 }); await z(420); }; const fin = i => { tap('focusEx', { i }); return !/ von \d/i.test((document.querySelector('.target') || {}).innerText || ''); };
      let boom = ''; try { tap('resume'); } catch (e) { boom = e.message; } return { before: boom, S0: S.st.active.exercises.length, set: await (async () => { S.st.active.exercises.pop(); tap('resume'); await z(60); fin(0); const o = { why: /Für heute reicht/.test(document.body.innerText), btn: !!document.querySelector('[data-a="ignoreStop"]') && !/Nächster Satz/i.test((document.querySelector('.panel .cols') || {}).innerText || '') }; tap('ignoreStop', { i: 0 }); let n = 0; while (n < 7 && !fin(0)) { await set(0); n++; } o.go = n; tap('setPlus', { i: 1 }); n = 0; while (n < 7 && !fin(1)) { await set(1); n++; } o.plus = n; return o; })() }; });
    ok(r.set.why && r.set.btn && r.set.go === 2 && r.set.plus === 1, 'Leistungsabfall: Grund sichtbar, „Trotzdem weiter“ und „+ Satz“ wirken genau', r); await pg.context().close();
    const p2 = await open(fx); await p2.evaluate(() => { const S = window.__SATZ, pr = { sets: 3, rr: [8, 12], rir: 2, rest: 120, role: 'iso' }; localStorage.setItem('satzwerk.active', JSON.stringify({ id: 'x', planId: S.P().planId, dayIdx: 0, name: 'T', loc: 'gym', start: Date.now(), bw: 80, cur: 0, exercises: [{ key: 'c', exId: 'c-weg', presc: pr, sets: [{ done: true, w: 20, reps: 8, rir: 2, t: Date.now() }] }] })); S.st.active = JSON.parse(localStorage.getItem('satzwerk.active')); });
    await p2.reload(); await wait(p2, 700); ok(!p2.errs.length && await p2.evaluate(() => /Gelöschte Übung/.test(document.body.innerText) && window.__SATZ.st.active.exercises[0].sets.length === 1), 'laufendes Training mit gelöschter Übung öffnet, Sätze bleiben', p2.errs); await p2.context().close();
    const names = {}, dup = []; { const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'app.js'), 'utf8').split('\n'), i0 = src.findIndex(l => l.startsWith('  const A = {')); for (let i = i0 + 1; i < src.length && !src[i].startsWith('  };'); i++) { const m = /^    (?:async )?([a-zA-Z0-9_]+)(?:\(|: )/.exec(src[i]); if (m) { if (names[m[1]]) dup.push(m[1]); names[m[1]] = 1; } } } ok(!dup.length, 'kein Knopf-Name doppelt vergeben', dup);
  }
  { // 4.50) Wegen Zeit weggelassene Übung steht am Ende unter „Noch Lust?“ zuerst; antippen hängt sie mit 2 Sätzen an, der Plan bleibt
    const d = JSON.parse(JSON.stringify(fx)); d.active = null; const pg = await open(d); const S = (f, a) => pg.evaluate(f, a);
    const r = await S(async () => { const w = ms => new Promise(r => setTimeout(r, ms)); const Z = __SATZ, p = Z.plan(), di = Z.nextDayIdx(), loc = Object.keys(p.days[di].slots[0].ex).find(l => p.days[di].slots[0].ex[l]); const vor = JSON.stringify(p.days);
      Z.P().settings.tiMax = { 3: 30, 0: 35, 1: 40 }; const X = Z.startCalc({ d: di, l: loc, ti: 1, swAll: true }); tap('startWorkout', { d: di, l: loc }); await w(200); tap('tfPick', { k: 'ti', v: 1 });
      for (let i = 0; i < 20; i++) { const b = [...document.querySelectorAll('#layer [data-a="swAns"][data-v="no"]')].find(x => x.getAttribute('aria-pressed') !== 'true'); if (!b) break; b.click(); } tap('tfGo'); await w(200);
      const a = Z.st.active; if (!a) return { x: 'kein Training' }; for (const e of a.exercises) for (let i = 0; i < 9 && e.sets.length < e.presc.sets; i++) e.sets.push({ done: true, w: 20, reps: 8, rir: 2, t: Date.now() }); for (const e of a.exercises) e.closed = true; Z.st.ev = (Z.st.ev || 0) + 1; const n = a.exercises.length; tap('nextOpen'); await w(200);
      const b = document.querySelector('[data-a="freeAdd"]'); const o = { left: (a.left || []).length, knopf: !!b, sl: b && b.dataset.sl, txt: b && b.innerText, n }; if (b) b.click(); await w(200); const e = a.exercises[a.exercises.length - 1]; o.n2 = a.exercises.length; o.slot = e.slotId; o.sets = e.presc.sets; e.sets.push({ done: true, w: 20, reps: 8, rir: 2, t: Date.now() }); Z.st.ev++; tap('finish'); await w(200); o.diff = /Speichern & Plan/.test(document.querySelector('#layer').innerText); o.gleich = JSON.stringify(Z.plan().days) === vor; return o; });
    ok(r.left > 0 && r.knopf && r.sl && /weggelassen/.test(r.txt) && r.n2 === r.n + 1 && r.slot === r.sl && r.sets === 2 && r.gleich, '„Noch Lust?“ zeigt zuerst, was wegen der Zeit wegfiel', r);
    ok(!pg.errs.length, '„Noch Lust?“: keine Programmfehler', pg.errs); await pg.context().close();
  }
  { // 4.44) Läuft nur ein Training eines Plans, wird es einmalig ein eigener Plan; andere gefüllte Trainings werden eigene Pläne, leere fallen weg, nie ein leeres als Nächstes
    const f = JSON.parse(JSON.stringify(fx)), p = f.profile.plan; const id = p.id, [a, b] = p.days; p.days = [a, b, { id: 'leer', key: 'C', name: 'Tag A', focus: 'full', slots: [], off: false }]; a.off = false; b.off = true; p.next = 2; p.name = 'Ganzkörper';
    delete p.sp; f.profile.plans = [p]; f.profile.planId = id; const t = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10); f.workouts[f.workouts.length - 1] = Object.assign({}, f.workouts[f.workouts.length - 1], { date: t, dayId: a.id, planId: id }); for (const w of f.workouts.slice(0, -1)) if (w.dayId === b.id) w.dayId = a.id;
    const pg = await open(f); const S = (g, x) => pg.evaluate(g, x); await S(() => { tap('homeLoc', { l: 'gym' }); tap('tab', { k: 'plan' }); }); await wait(pg, 200);
    const q = () => S(() => { const pr = __SATZ.P(); return { pl: pr.plans.map(x => [x.name, x.sp, x.days.map(d => [d.id, d.slots.length, d.off])]), act: pr.planId, nx: __SATZ.nextDayIdx(), c: document.querySelectorAll('.dayscard').length, slots: JSON.stringify(pr.plan.days[0].slots.map(s => [s.id, s.ex, s.sets])) }; });
    const r = await q(); ok(r.act === id && r.nx === 0 && r.c === 1 && JSON.stringify(r.pl) === JSON.stringify([[a.name, 1, [[a.id, a.slots.length, false]]], [b.name, 1, [[b.id, b.slots.length, false]]]]) && r.slots === JSON.stringify(a.slots.map(s => [s.id, s.ex, s.sets])), 'Plan A wird ein eigener Plan, Übungen unverändert, B bleibt als eigener Plan', r);
    await S(() => tap('dayAdd')); await wait(pg, 200); await S(() => tap('closeSheet')); const e = await S(() => { __SATZ.P().plan.next = 1; for (const d of __SATZ.P().plan.days) d.off = false; return __SATZ.nextDayIdx(); }); ok(e === 0, 'leeres Training ist nie als Nächstes dran', e);
    await S(() => { tap('spOpen', { id: __SATZ.P().planId }); tap('dayOpen', { d: 0 }); }); await wait(pg, 300); ok(await S(() => !!document.querySelector('[data-a="dayBack"]')), 'Aktiver Plan: Training voll bearbeitbar'); await S(() => tap('dayBack')); await wait(pg, 300); ok(await S(() => !!document.querySelector('.spday')), 'zurück zum Plan');
    { const g = await S(() => { const P = __SATZ.P(); P.settings = Object.assign({}, P.settings, { skipM: [], lowM: [] }); P.addNo = {}; /* Brust/Lat diese Woche schon voll – sonst belegen montags bis mittwochs „+Satz“-Vorschläge das Limit von 5 Zusatzsätzen */ P.mini = Object.assign({}, P.mini, { log: [{ id: 'mt', mini: true, ts: Date.now(), date: ENGINE.todayISO(), exercises: ['bench', 'lat-pulldown'].map(exId => ({ exId, sets: Array.from({ length: 14 }, () => ({ w: 40, reps: 8, rir: 2 })) })) }] }); P.plan.days.forEach(d => { d.slots = d.slots.filter(s => ['chest', 'lats'].includes(window.EXDB.byId[s.ex.gym].prim[0])); }); const q = () => { tap('startWorkout', { d: 0, l: 'gym' }); const r = [...document.querySelectorAll('#layer [data-a="swAns"][data-v="yes"]')].map(b => b.dataset.id).filter(i => /^add:/.test(i)); tap('closeSheet'); return r; }; const a = q(); if (a[0]) P.addNo = { [a[0].slice(4) + '@' + P.plan.id]: '2099-01-01' }; const b = q(); if (a[0]) P.addNo = { [a[0].slice(4) + '@anderer']: '2099-01-01' }; return [a, b, q()]; });
      ok(g[0].length && g[1].length && !g[1].includes(g[0][0]) && g[2][0] === g[0][0], 'neue Übung: Nein versperrt den nächsten Muskel nicht und gilt nur in diesem Plan', g); }
    ok(!pg.errs.length, 'Pläne: keine Programmfehler', pg.errs); await pg.context().close();
  }
  { // 4.43) Split: bauen lassen, einzeln starten ohne Aktivieren, aktivieren, selbst bauen – vorhandene Pläne bleiben unverändert
    const pg = await open(fx); const S = (f, a) => pg.evaluate(f, a); await S(() => { tap('homeLoc', { l: 'gym' }); tap('tab', { k: 'plan' }); }); await wait(pg, 200);
    const vor = await S(() => JSON.stringify(__SATZ.P().plans)), id0 = await S(() => __SATZ.P().planId), n0 = await S(() => __SATZ.P().plans.length);
    await S(() => { tap('planNew'); tap('spN', { n: 3 }); tap('spBuild'); }); await wait(pg, 300);
    let r = await S(() => ({ d: __SATZ.st.draft && __SATZ.st.draft.days.map(d => d.slots.length), n: __SATZ.P().plans.length, c: document.querySelectorAll('.spday').length }));
    ok(r.d && r.d.length === 3 && r.d.every(x => x >= 3) && r.n === n0 && r.c === 3, 'Split: Vorschlag mit 3 Trainings, noch nicht gespeichert', r);
    ok(await S(() => { const x = __SATZ.st.draft; tap('spEx', { d: 1, s: 0 }); const b = document.querySelector('#layer [data-a="spSwap"]'); const id = b.dataset.id; b.click(); return Object.values(x.days[1].slots[0].ex)[0] === id; }), 'Split: Übung im Vorschlag tauschen');
    await S(() => tap('spSave')); await wait(pg, 200);
    ok(await S(() => __SATZ.P().plans.length) === n0 + 1 && await S(() => __SATZ.P().planId) === id0 && await S(n => JSON.stringify(__SATZ.P().plans.slice(0, n)), n0) === vor, 'Split: gespeichert, alte Pläne unverändert und weiter aktiv');
    await S(() => tap('spStart', { d: 1 })); await wait(pg, 300); r = await S(() => ({ s: (__SATZ.st.sheet || {}).type, d: (__SATZ.st.sheet || {}).d, b: __SATZ.P().planBack })); ok(r.s === 'time' && r.d === 1 && r.b === id0, 'Split: Training 2 startet ohne Aktivieren', r);
    await S(() => tap('closeSheet')); await wait(pg, 200); ok(await S(() => __SATZ.P().planId) === id0 && !(await S(() => __SATZ.P().planBack)), 'Split: Start abgebrochen → alter Plan wieder aktiv');
    const run = d => S(async d => { const w = ms => new Promise(r => setTimeout(r, ms)); if (d != null) tap('spStart', { d }); else tap('startWorkout', { d: __SATZ.nextDayIdx(), l: 'gym' }); await w(150);
      for (let i = 0; i < 20; i++) { const b = [...document.querySelectorAll('#layer [data-a="swAns"][data-v="no"]')].find(x => x.getAttribute('aria-pressed') !== 'true'); if (!b) break; b.click(); }
      tap('tfGo'); await w(150); const a = __SATZ.st.active; if (!a) return 'kein Training'; a.exercises[0].sets.push({ done: true, w: 20, reps: 8, rir: 2, t: Date.now() }); tap('finishSave'); await w(300); tap('closeSheet'); await w(200); return a.dayIdx; }, d);
    const sid = await S(() => __SATZ.P().plans.slice(-1)[0].id); await S(i => { tap('tab', { k: 'plan' }); tap('spOpen', { id: i }); }, sid);
    const d1 = await run(1); r = await S(() => ({ id: __SATZ.P().planId, b: __SATZ.P().planBack || null, a: !!__SATZ.st.active, nx: __SATZ.P().plans.slice(-1)[0].next })); ok(d1 === 1 && r.id === id0 && !r.b && !r.a && r.nx === 2, 'Split: nach dem Training wieder der alte Plan, Split merkt sich das nächste', [d1, r]);
    await S(i => { tap('tab', { k: 'plan' }); tap('spOpen', { id: i }); tap('spAct', { id: i }); }, sid); const seq = [await run(null), await run(null), await run(null), await run(null)]; ok(JSON.stringify(seq) === '[2,0,1,2]' && await S(() => __SATZ.P().planId) === sid, 'Split aktiviert: Trainings kommen reihum', seq);
    await S(() => { tap('tab', { k: 'plan' }); tap('planNew'); tap('spN', { n: 2 }); tap('spOwn'); }); await wait(pg, 200);
    r = await S(() => { const x = __SATZ.P().plans.slice(-1)[0]; tap('pickEx', { mode: 'sp', d: 0 }); tap('pickDo', { id: 'bench' }); tap('spAct', { id: x.id }); return { n: x.days.map(d => d.slots.length), act: __SATZ.P().planId === x.id }; }); ok(JSON.stringify(r.n) === '[1,0]' && !r.act, 'Selbst bauen: Übung hinzufügen; leeres Training lässt sich nicht aktivieren', r);
    r = await S(async i => { const w = ms => new Promise(r => setTimeout(r, ms)); const T = id => { const e = window.EXDB.byId[id]; return e.role === 'i' && e.prim[0] === 'triceps'; }; const x = __SATZ.P().plans.find(p => p.id === i); for (const d of x.days) d.slots = d.slots.filter(s => !T(s.ex.gym)); const n = x.days.map(d => d.slots.length);
      tap('tab', { k: 'plan' }); const k = document.querySelectorAll('.gapcard').length; tap('spOpen', { id: i }); tap('spStart', { d: 0 }); await w(200); const f = [...document.querySelectorAll('#layer [data-a="swAns"][data-v="yes"]')].filter(b => /^ex:add:/.test(b.dataset.id)); const vor = x.days[0].slots.length; if (f[0]) f[0].click();
      for (let z = 0; z < 20; z++) { const b = [...document.querySelectorAll('#layer [data-a="swAns"][data-v="no"]')].find(b => !/^ex:add:/.test(b.dataset.id) && b.getAttribute('aria-pressed') !== 'true'); if (!b) break; b.click(); }
      tap('tfGo'); await w(200); const a = __SATZ.st.active; return { k, q: f.length, vor, n, m: x.days.map(d => d.slots.filter(s => T(s.ex.gym)).length), len: x.days[0].slots.length, heute: !!a && a.exercises.some(e => T(e.exId)) }; }, sid);
    ok(r.k === 0 && r.q === 1 && r.vor === r.n[0] && r.len === r.n[0] + 1 && r.m[0] === 1 && r.m[1] === 0, 'Split ohne Trizeps: Frage im Startfenster, nach Ja im Plan, nichts fällt weg; keine Karte „Zu wenig Sätze“', r);
    r = await S(async i => { const w = ms => new Promise(r => setTimeout(r, ms)); const a = __SATZ.st.active; if (a) { __SATZ.st.active = null; } __SATZ.st.ov = null; __SATZ.st.sheet = null; tap('tab', { k: 'plan' }); __SATZ.st.planSee = null; __SATZ.render && __SATZ.render(); tap('planSel', { id: __SATZ.P().plan.days.slice(-1)[0].id }); await w(100); const p = __SATZ.P().plan, d = p.days.slice(-1)[0]; const L = [...document.querySelectorAll('.actlist button')].map(b => b.dataset.id); __SATZ.st.active = a; return { gleich: JSON.stringify(L) === JSON.stringify(d.slots.map(s => s.ex.gym || s.ex.home).filter(Boolean)), n: L.length, doppelt: !!document.querySelector('.planscard [data-id="' + p.id + '"]') }; }, sid);
    ok(r.gleich && r.n > 0 && !r.doppelt, 'Plan-Reiter: aktiver Plan mit allen Übungen, nicht noch einmal unter „Weitere Pläne“', r);
    ok(!pg.errs.length, 'Split: keine Programmfehler', pg.errs); await pg.context().close();
  }
  for (const theme of ['light', 'dark']) { // 4.48) Figuren-Kacheln: hell im hellen, dunkel im dunklen Design (sonst harter Kontrast)
    const d = JSON.parse(JSON.stringify(fx)); d.profile.settings = Object.assign({}, d.profile.settings, { theme }); const pg = await open(d);
    const r = await pg.evaluate(async () => {
      const w = ms => new Promise(r => setTimeout(r, ms)), out = [], sum = [];
      const hell = e => { const s = getComputedStyle(e), m = (s.backgroundImage !== 'none' ? s.backgroundImage : s.backgroundColor).match(/rgba?\([^)]*\)/g) || []; return m.map(c => { const v = c.match(/[\d.]+/g).map(Number); return v[3] === 0 ? null : (v[0] * 3 + v[1] * 6 + v[2]) / 10; }).filter(x => x != null); };
      const look = () => { for (const e of document.querySelectorAll('.figtile,.thumb,.tile,.stage>.fig')) { const h = hell(e); if (h.length) { sum.push(...h); } const i = e.querySelector('img'); if (i) out.push(getComputedStyle(i).filter !== 'none'); } };
      look(); const hero = document.querySelector('.figtile.hero'), hi = hero && hero.querySelector('.fig'); const breit = hi ? hi.getBoundingClientRect().width / hero.getBoundingClientRect().width : 0;
      for (const k of ['plan', 'uebungen']) { tap('tab', { k }); await w(150); look(); } tap('exInfo', { id: 'bench' }); await w(200); look();
      return { n: sum.length, min: Math.round(Math.min(...sum)), max: Math.round(Math.max(...sum)), filter: out.filter(Boolean).length, bilder: out.length, breit };
    });
    ok(r.n > 10 && (theme === 'light' ? r.min > 200 && r.filter === r.bilder : r.max < 90 && !r.filter) && r.breit > 0.9, 'Figuren-Kacheln im Design ' + theme, r);
    ok(!pg.errs.length, 'Figuren-Kacheln: keine Programmfehler', pg.errs); await pg.context().close();
  }
  { // 4.51.1) Kürzen mit „…“ wirkt überall: kein .ell-Element ist inline (sonst laufen lange Übungsnamen aus der Zeile)
    const pg = await open(fx); const r = await pg.evaluate(async () => { const w = () => new Promise(r => setTimeout(r, 150)), bad = []; const look = o => { for (const e of document.querySelectorAll('.ell')) if (e.offsetParent && getComputedStyle(e).display === 'inline') bad.push(o + ': ' + e.textContent.slice(0, 30)); };
      const p = __SATZ.P(); for (const k of ['heute', 'plan', 'uebungen', 'mehr']) { tap('tab', { k }); await w(); look(k); } tap('tab', { k: 'plan' }); tap('planNew'); tap('spN', { n: 2 }); tap('spBuild'); await w(); look('Split'); tap('spEx', { d: 0, s: 0 }); await w(); const n = document.querySelectorAll('#layer [data-a="spSwap"] .ell').length; look('Tauschen'); return { bad: bad.slice(0, 5), n }; });
    ok(r.n > 0 && !r.bad.length, 'Lange Namen werden überall gekürzt', r); ok(!pg.errs.length, 'Lange Namen: keine Programmfehler', pg.errs); await pg.context().close();
  }
  { // 4.51) Haltezeit läuft und das Training ist nicht offen → Leiste verdeckt die Reiter nicht
    const pg = await open(fx); const r = await pg.evaluate(async () => { __SATZ.st.hold = { name: 'Test', start: Date.now(), key: 'x' }; tap('tab', { k: 'mehr' }); await new Promise(r => setTimeout(r, 200)); const p = document.querySelector('#rb .panel, .panel.above').getBoundingClientRect(), t = document.querySelector('.tabs').getBoundingClientRect(); return { p: Math.round(p.bottom), t: Math.round(t.top), h: Math.round(p.height) }; });
    ok(r.h > 40 && r.p <= r.t, 'Haltezeit-Leiste steht über den Reitern', r); ok(!pg.errs.length, 'Haltezeit: keine Programmfehler', pg.errs); await pg.context().close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' Fehler' : 'Ablauf-Test ok'); process.exit(bad ? 1 : 0);
})();
