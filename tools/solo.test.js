#!/usr/bin/env node
/* Prüft die Ausgabe für Freunde (4.33, <root>/satzwerk/): Anmeldung, Fragebogen, Wunschdauer, „Wie geht's dir heute?“ ohne Formwerk, getrennter Speicher, offline.
   Aufruf: node tools/solo.test.js [root, Standard pwa/dist] [--shots ordner] · Zugang nur zum Selbsttest über Umgebung: SOLO_LOGIN="name:passwort" · mehr Zufallspläne: SOLO_RUNS=5 */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const args = process.argv.slice(2); const shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : ''; const root = path.resolve(args[0] && !args[0].startsWith('--') ? args[0] : 'pwa/dist');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.startsWith(root) && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
const CHECK = (/check: '([0-9a-f]{64})'/.exec(fs.readFileSync(path.join(root, 'satzwerk', 'solo.js'), 'utf8')) || [])[1];
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? 'ok     ' : 'FEHLER ') + t + (x != null && (!c || typeof x === 'string') ? ' · ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); };
(async () => {
  ok(!!CHECK, 'Zugang ist gesetzt (nur Prüfwert im Code)');
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://localhost:' + srv.address().port + '/satzwerk/';
  const b = await chromium.launch(); const errs = [];
  const open = async (login, clock) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', deviceScaleFactor: 2 }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await c.addInitScript(([k]) => { if (!localStorage.getItem('satzwerk.profile')) { localStorage.setItem('satzwerk.profile', '{"fremd":1}'); localStorage.setItem('satzwerk.workouts', '[]'); } if (k && !localStorage.getItem('satzsolo.login')) localStorage.setItem('satzsolo.login', k); }, [login]);
    await p.goto(base + '?sanity=1', { waitUntil: 'load' }); await p.waitForTimeout(700); return { c, p }; };
  const click = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) throw new Error('fehlt: ' + s); e.click(); }, sel); const wait = (p, ms = 350) => p.waitForTimeout(ms);
  const shot = async (p, n) => { if (shots) { fs.mkdirSync(shots, { recursive: true }); await p.screenshot({ path: path.join(shots, n + '.png') }); } };
  const quiz = async (p, want) => { await click(p, '[data-a="quizStart"]'); await wait(p);
    for (let i = 0; i < 40; i++) { const st = await p.evaluate(() => { const o = window.__SATZ.st.ov; return o ? o.type : null; }); if (st !== 'quiz') break;
      await p.evaluate(want => { const st = window.__SATZ.st, qz = st.ov; const Q = window.ENGINE.Q; Object.assign(qz.answers, want); for (const q of Q) if (qz.answers[q.id] == null && q.type === 'single') qz.answers[q.id] = q.options[Math.min(1, q.options.length - 1)][0]; }, want);
      await p.evaluate(() => { const n = document.querySelector('[data-a="qNext"]') || document.querySelector('[data-a="qOpt"]'); n.disabled = false; n.click(); }); await wait(p, 200); }
    await wait(p); };

  { // 1. Anmeldung
    const { c, p } = await open(null); ok(await p.evaluate(() => !!document.querySelector('.sologate') && getComputedStyle(document.querySelector('#app')).visibility === 'hidden'), 'ohne Anmeldung ist die App verdeckt'); await shot(p, '1-login');
    await p.fill('#sl-n', 'falsch'); await p.fill('#sl-p', 'falsch'); await p.click('.sologate button'); await p.waitForFunction(() => /stimmt nicht/.test(document.querySelector('.solomsg').textContent), null, { timeout: 15000 }); ok(true, 'falsches Passwort wird abgelehnt');
    if (process.env.SOLO_LOGIN) { const [n, w] = process.env.SOLO_LOGIN.split(':'); await p.fill('#sl-n', ' ' + n.toUpperCase()); await p.fill('#sl-p', w.toUpperCase()); await p.click('.sologate button'); await p.waitForFunction(() => !document.querySelector('.sologate'), null, { timeout: 15000 }); await p.reload(); await wait(p, 700); ok(!(await p.$('.sologate')), 'richtige Zugangsdaten öffnen, bleibt nach Neuladen angemeldet'); }
    await c.close(); }

  for (const dur of [30, 60]) { // 2. Fragebogen → Plan → Wunschdauer
    const { c, p } = await open(CHECK); await quiz(p, { name: 'Test', sex: 'm', age: 28, bw: 80, location: 'gym', days: '3', duration: String(dur), goal: 'muscle', exp: 'some' });
    ok(await p.evaluate(() => !!document.querySelector('[data-a="acceptPlan"]')), dur + ' min: Fragebogen endet mit einem Plan'); await shot(p, '2-ergebnis-' + dur); await click(p, '[data-a="acceptPlan"]'); await wait(p, 600); await shot(p, '3-uebersicht-' + dur);
    const r = await p.evaluate(() => { const S = window.__SATZ, pl = S.plan(); const out = { t: [], se: S.settings(), skip: [...window.ENGINE.skipMuscles(S.P())] }; pl.days.forEach((d, i) => [0, 1, 2, 3].forEach(ti => out.t.push([ti, S.startCalc({ swAll: true, d: i, l: 'gym', ti, acc: null, sg: null }).time.total]))); return out; });
    ok(r.t.every(([ti, t]) => t <= dur + (ti === 2 ? 16 : 1)), dur + ' min: jede Einheit hält die Wunschdauer', r.t.map(x => x[1]).join(' ')); ok(!r.skip.length, dur + ' min: Waden sind an');
    if (dur === 60) { // 3. Tageszustand auf dem Handy
      await p.evaluate(() => { const S = window.__SATZ; S.st.sheet = null; }); await click(p, '[data-a="tab"][data-k="mehr"]'); await wait(p); await shot(p, '4-mehr'); ok(await p.evaluate(() => !/Claude|Formwerk|Trainer|Baseball/.test(document.querySelector('#app').innerText)), 'Mehr: keine Texte aus der Ausgabe des Entwicklers');
      await click(p, '[data-a="qckOpen"]'); await wait(p); const tap = async (s, n) => { for (let i = 0; i < n; i++) { await click(p, s); await wait(p, 60); } };
      await tap('[data-a="qckSore"][data-k="brust"]', 3); await tap('[data-a="qckSore"][data-k="lat"]', 1); await tap('[data-a="qckPain"][data-k="knie"][data-v="3"]', 1); await shot(p, '5-heute'); await click(p, '[data-a="qckSave"]'); await wait(p, 500);
      const q = await p.evaluate(() => { const S = window.__SATZ, i = S.nextDayIdx(); const X = S.startCalc({ swAll: true, d: i, l: 'gym', ti: 1, acc: null, sg: null }); const all = S.plan().days.map((d, k) => S.startCalc({ swAll: true, d: k, l: 'gym', ti: 1, acc: null, sg: null })); return { line: X.A && X.A.line, chest: all.some(x => x.items.some(it => it.ex.prim.includes('chest'))), knee: all.some(x => x.items.some(it => (it.ex.inj || []).includes('knee'))), saved: Object.values(S.P().checks || {})[0] }; });
      ok(/Muskelkater Brust stark, Latissimus leicht/.test(q.line) && /Schmerz Knie/.test(q.line), 'Angaben kommen im Training an', q.line); ok(!q.chest && !q.knee, 'starker Muskelkater und Schmerz: betroffene Übungen fallen heute weg', q);
      await click(p, '[data-a="tab"][data-k="heute"]'); await wait(p); await shot(p, '6-uebersicht-angaben');
      // 4. ein Training wirklich machen: starten, ersten Satz speichern, neu laden → läuft weiter
      await p.evaluate(() => { const S = window.__SATZ; const i = S.nextDayIdx(); S.startWorkout(i, 'gym', 0); }).catch(e => ok(false, 'Training startet', e.message)); await wait(p, 500); await shot(p, '7-training');
      ok(await p.evaluate(() => !!JSON.parse(localStorage.getItem('satzsolo.active') || 'null')), 'laufendes Training wird im eigenen Speicher gesichert');
      await p.reload(); await wait(p, 900); ok(await p.evaluate(() => !!window.__SATZ.st.active), 'laufendes Training überlebt Neuladen');
      // 5. Sicherung, Uhr verbinden, Trainer
      for (const [a, n, no] of [['cloudSheet', '8-sichern', /Kochwerk|Formwerk|Claude/], ['trainer', '9-woche', /Claude|Formwerk/], ['formwerkSheet', '10-uhr', /hendrik/i]]) { const t = await p.evaluate(a => { const S = window.__SATZ; S.st.active = null; S.st.ov = null; const b = document.createElement('button'); b.dataset.a = a; document.querySelector('#app').appendChild(b); b.click(); b.remove(); return new Promise(r => setTimeout(() => r(document.querySelector('#layer').innerText + [...document.querySelectorAll('#layer input')].map(i => i.value).join(' ')), 400)); }, a); await shot(p, n); ok(t.length > 60 && !no.test(t), 'Fenster ' + a + ' ohne fremde Angaben', t.length > 60 && !no.test(t) ? null : t.slice(0, 300)); }
    }
    const k = await p.evaluate(async () => ({ prof: localStorage.getItem('satzwerk.profile'), wo: localStorage.getItem('satzwerk.workouts'), keys: Object.keys(localStorage).filter(k => !k.startsWith('satzsolo.')).sort(), db: (await indexedDB.databases()).map(d => d.name) }));
    ok(k.prof === '{"fremd":1}' && k.wo === '[]' && k.keys.join() === 'satzwerk.profile,satzwerk.workouts' && !k.db.includes('satzwerk'), dur + ' min: Speicher der anderen Satzwerk-Ausgabe bleibt unberührt', k); await c.close(); }

  { // 6. viele Kombinationen: Tage, Dauer, Ort, Zeitwahl, Zyklus-Woche, Tageszustand – Wunschdauer und Mindest-Sätze halten immer
    const { c, p } = await open(CHECK); const r = await p.evaluate(runs => { const S = window.__SATZ, E = window.ENGINE, st = S.st, t0 = E.todayISO(), back = n => E.todayISO(new Date(Date.now() - n * 864e5)); const out = []; let n = 0; let seed = 0; Math.random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; // feste Zufallszahlen, damit das Ergebnis wiederholbar ist
      const CK = [null, { feel: 3 }, { feel: 1, alc: true }, { sore: { brust: 3, vorn: 1 }, pain: { schulter: 1 } }, { sore: { lat: 4 }, pain: { ruecken: 3 } }];
      for (seed = 1; runs > 0; runs--, seed = runs * 7919) for (const days of [2, 3, 4, 5]) for (const dur of [30, 45, 60, 75, 90]) for (const location of ['gym', 'home']) for (const exp of ['new', 'vet']) {
        const prof = { answers: { location, homeEq: ['db', 'bench', 'bar'], dbSetup: { count: 2, type: 'adj', list: [] }, skills: [], priority: ['Brust'], injuries: [], sex: 'm', age: 28, bw: 80, exp, goal: 'muscle', days: String(days), duration: String(dur), intensity: 'hard' }, settings: { capMin: dur, skipM: [], lowM: ['calves'], freqPlan: Math.min(4, days) }, favs: [], custom: [] };
        const pl = E.buildPlan(prof); pl.id = 'p1'; prof.plans = [pl]; prof.planId = 'p1'; prof.plan = pl; st.profile = prof; st.workouts = [];
        for (const wk of [0, 3]) { pl.meso.start = back(wk * 7); st.workouts = wk ? [1, 2, 3].flatMap(k => [{ id: 'w' + k, date: back(k * 7 - 3), ts: Date.now() - (k * 7 - 3) * 864e5, loc: location, dayId: pl.days[0].id, dur: dur * 60, exercises: [] }]) : [];
          for (let d = 0; d < pl.days.length; d++) { const ti = n % 4, ck = CK[n % CK.length]; n++; prof.checks = ck ? { [t0]: ck } : {}; const X = S.startCalc({ swAll: true, d, l: location, ti, acc: null, sg: null }); const lim = dur + (ti === 2 ? 15 : 0) + 1; const id = [days + 'T', dur + 'min', location, exp, 'W' + wk, 'Tag ' + d, 'Zeit ' + ti, JSON.stringify(ck)].join(' ');
            if (X.time.total > lim) out.push(id + ' → ' + X.time.total + ' min'); if (X.items.some(it => it.sets < 2 && !it.pair && !(X.day.slots.find(q => q.id === it.slotId) || {}).tech)) out.push(id + ' → Übung mit 1 Satz'); if (X.items.length < 2) out.push(id + ' → nur ' + X.items.length + ' Übung'); if (X.items.some(it => it.rest0 == null && it.rest < E.restMin(it.role) && it.rest > 20 && (ti === 1 || ti === 2))) out.push(id + ' → Pause zu kurz'); } } }
      return { n, out }; }, +process.env.SOLO_RUNS || 1); ok(!r.out.length, r.n + ' Trainingstage durchgespielt: Wunschdauer, Sätze und Pausen passen', r.out.length + ' Fälle, z. B. ' + r.out.slice(0, 6).join(' | ')); await c.close(); }

  { // 7. Trainingsdauer in den Einstellungen ändern: gilt sofort, Plan bleibt, neuer Plan nur auf Tipp
    const { c, p } = await open(CHECK); await quiz(p, { name: 'Test', sex: 'm', age: 28, bw: 80, location: 'gym', days: '3', duration: '90', goal: 'muscle', exp: 'some' }); await click(p, '[data-a="acceptPlan"]'); await wait(p, 500);
    const plans = () => p.evaluate(() => JSON.stringify(window.__SATZ.plan().days)); const days = () => p.evaluate(() => { const S = window.__SATZ; return S.plan().days.flatMap((d, i) => [0, 1, 2, 3].map(ti => { const X = S.startCalc({ swAll: true, d: i, l: 'gym', ti, acc: null, sg: null }); return [ti, X.time.total, X.items.length, Math.min(...X.items.map(it => it.pair || (X.day.slots.find(q => q.id === it.slotId) || {}).tech ? 2 : it.sets))]; })); });
    const sec = async () => { await p.evaluate(() => { window.__SATZ.st.sheet = null; }); await click(p, '[data-a="settings"]'); await wait(p, 250); await click(p, '[data-a="setSec"][data-sec="training"]'); await wait(p, 250); }; const p0 = await plans(); await sec();
    for (const v of [30, 45, 60, 75]) { await click(p, `[data-a="capSet"][data-v="${v}"]`); await wait(p, 250); const r = await days(); ok(r.every(([ti, t, n, m]) => t <= v + (ti === 2 ? 16 : 1) && n >= 3 && m >= 2), 'Dauer von 90 auf ' + v + ' min: gilt sofort, mindestens 3 Übungen', r.map(x => x[1]).join(' ')); if (v === 45) await shot(p, '11-dauer'); }
    ok(await plans() === p0, 'Dauer ändern lässt den Plan unberührt'); await click(p, '[data-a="capSet"][data-v="90"]'); await wait(p, 250); ok(!(await p.$('#layer [data-a="rebuildAsk"]')), 'zurück auf die alte Dauer: kein Hinweis mehr'); await click(p, '[data-a="capSet"][data-v="45"]'); await wait(p, 900); await p.reload(); await wait(p, 700); await sec();
    ok(await p.evaluate(() => document.querySelector('[data-a="capSet"][aria-pressed="true"]').dataset.v === '45' && window.__SATZ.P().answers.duration === '45'), 'neue Dauer bleibt nach dem Neuladen'); await click(p, '#layer [data-a="rebuildAsk"]'); await wait(p, 250); await click(p, '[data-a="rebuildYes"]'); await wait(p, 500);
    const n = await p.evaluate(() => { const S = window.__SATZ, pl = S.plan(); return { n: S.P().plans.length, cap: pl.capMin, t: pl.days.map(d => window.ENGINE.dayTime(d, 'gym', S.P(), pl)) }; }); ok(n.n === 2 && n.cap === 45 && n.t.every(t => t <= 45), 'neuer Plan passt zur Dauer, der alte bleibt erhalten', n); await c.close(); }

  { // 8. offline
    const { c, p } = await open(CHECK); await p.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise(r => setTimeout(r, 1500)))); await p.reload(); await wait(p, 500); await p.evaluate(() => fetch('../ex/bench-s.webp?v=1').then(r => r.blob())); await wait(p, 300);
    await c.setOffline(true); await p.reload({ waitUntil: 'load' }); await wait(p, 800);
    const o = await p.evaluate(async () => ({ txt: document.querySelector('#app').innerText.length, img: await fetch('../ex/bench-s.webp?v=1').then(r => r.ok, () => false), scope: (await navigator.serviceWorker.ready).scope, caches: await caches.keys() })); ok(o.txt > 50 && o.img && /\/satzwerk\/$/.test(o.scope) && o.caches.every(x => !x.startsWith('satzwerk-')), 'offline: App und angesehene Übungsbilder da, eigener Cache', o); await c.close(); }
  ok(!errs.length, 'keine Programmfehler', errs.slice(0, 4)); await b.close(); srv.close(); console.log(bad ? bad + ' Fehler' : 'Ausgabe für Freunde: alles in Ordnung'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FEHLER Abbruch', e.message.slice(0, 500)); process.exit(1); });
