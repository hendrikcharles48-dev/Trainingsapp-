#!/usr/bin/env node
/* Plausibilitäts-Prüfer für Satzwerk: spielt mit echten Plänen sehr viele Trainingstage durch und prüft feste Trainer-Regeln.
   Aufruf:  node pwa/build.js && node tools/sanity.js <sicherung.json> [--max 400]
   <sicherung.json> = Export/Sicherung ({profile, workouts}), z. B. aus dem Formwerk-Worker (GET /v1/backup/satzwerk) – nur im Scratchpad, nie ins Repo.
   Ergebnis: „0 Verstöße“ oder je Regel die Fälle. Ende mit Code 1 bei Verstößen.
   Neue Wünsche des Nutzers → hier eine Regel ergänzen (RULES unten), dann bleibt die Logik dauerhaft geschützt. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const args = process.argv.slice(2); const file = args.find(a => !a.startsWith('--')); const max = +(args[args.indexOf('--max') + 1] || 0) || 400;
if (!file) { console.log('Aufruf: node tools/sanity.js <sicherung.json>'); process.exit(2); }
const bk = JSON.parse(fs.readFileSync(file, 'utf8'));
const ROOT = path.join(__dirname, '..', 'pwa', 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, path.normalize(p)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });

// ---- läuft im Browser: alle Fälle durchspielen, Regeln prüfen ----
function runAll(max) {
  const S = window.__SATZ; const { E, P, plan, getEx, M2G } = S; const out = []; const today = E.todayISO(); const cov = { sug: 0, add: 0, drop: 0, ss: 0, swap: 0, pain: 0 };
  const bad = (rule, ctx, msg) => out.push({ rule, ctx, msg });
  const PAIN = { schulter: 'shoulder', ellbogen: 'elbow', knie: 'knee', ruecken: 'lowback' }; const LBL = { schulter: 'Schulter', ellbogen: 'Ellenbogen', knie: 'Knie', ruecken: 'Rücken' };
  const colors = [['green', 85], ['yellow', 50], ['red', 25]];
  const painSets = [[], [['schulter', 1]], [['schulter', 3]], [['ruecken', 1]], [['ruecken', 3]], [['knie', 3]], [['ellbogen', 1]]];
  const soreSets = [{}, { brust: 2 }, { ruecken: 3 }, { vorn: 1, hinten: 2 }];
  const extras = [{}, { alc: true }, { feel: 3 }, { feel: 1 }, { yesterdayBaseball: true, sore: { schultern: 2 } }];
  const freqs = [undefined, 1]; const tis = [0, 1, 2];
  const pr = P(); const orig = JSON.parse(JSON.stringify(pr.settings || {}));
  const plans = (pr.plans || []).filter(p => (p.days || []).length);
  // alle Kombinationen sammeln, dann gleichmäßig verteilt höchstens max prüfen (so kommt jeder Plan, Tag und Fall dran)
  const combos = [];
  for (const pl of plans) for (const loc of (pl.place ? [pl.place] : (pl.locs || ['gym']))) for (const freq of freqs) for (let di = 0; di < pl.days.length; di++) for (const [color, recovery] of colors) for (const pain of painSets) for (const sore of soreSets) for (const ex of extras) for (const ti of tis) combos.push({ pl, loc, freq, di, color, recovery, pain, sore, ex, ti });
  const step = Math.max(1, combos.length / max); let n = 0; let lastKey = '';
  for (let ci = 0; ci < combos.length && n < max; ci = Math.floor(++n * step)) {
    const { pl, loc, freq, di, color, recovery, pain, sore, ex, ti } = combos[ci];
    const key = pl.id + loc + freq;
    if (key !== lastKey) { lastKey = key; pr.settings = Object.assign({}, orig, { freq }); pr.planId = pl.id; pr.plan = pl; pr.planBy = Object.assign({}, pr.planBy, { [loc]: pl.id }); S.st.homeLoc = loc;
      // Regel: nächste Einheit hat eine Grund- oder Ergänzungsübung (wenn der Plan so einen Tag hat)
      const strong = d => d.slots.some(sl => (sl.r === 'main' || sl.r === 'sec') && sl.ex && sl.ex[loc]);
      const ni = S.nextDayIdx(); if (pl.days.some(strong) && !strong(pl.days[ni])) bad('Nächste Einheit ohne Grundübung', pl.name + ' · ' + loc, pl.days[ni].name); }
      const rd = Object.assign({ date: today, recovery, color, checkin: true, sick: false, sore: Object.assign({}, sore, ex.sore || {}), pain: pain.map(([k, lvl]) => ({ k, label: LBL[k], inj: PAIN[k], lvl })), yesterdayBaseball: false }, ex, { sore: Object.assign({}, sore, ex.sore || {}) });
      localStorage.setItem('satzwerk.formwerkReady', JSON.stringify({ t: Date.now(), data: rd }));
      const ctx = `${pl.name} · ${pl.days[di].name} · ${loc}${freq ? ' · 1×/Woche' : ''} · ${color}${pain.length ? ' · Schmerz ' + pain.map(p => p[0] + p[1]).join('+') : ''}${Object.keys(sore).length ? ' · Kater ' + Object.keys(sore).join('+') : ''}${Object.keys(ex).length ? ' · ' + Object.keys(ex).join('+') : ''} · Zeit ${['knapp', 'normal', 'viel'][ti]}`;
      let X; try { X = S.startCalc({ d: di, l: loc, ti, acc: null, sg: null }); } catch (e) { bad('Programmfehler', ctx, e.message); continue; }
      // alle Vorschläge annehmen (schlimmster Fall)
      let XA; try { const sg = {}; for (const x of X.sug) sg[x.id] = true; XA = S.startCalc({ d: di, l: loc, ti, acc: null, sg }); } catch (e) { bad('Programmfehler (mit Vorschlägen)', ctx, e.message); continue; }
      if (X.sug.length) cov.sug++; if (X.sug.some(x => x.add)) cov.add++; if (X.sug.some(x => x.tech)) cov.drop++; if (X.sug.some(x => x.ssAuto)) cov.ss++; if (X.A && X.A.all.changes.some(c => c.kind === 'swap')) cov.swap++; if (X.A && X.A.all.painSlots.length) cov.pain++;
      for (const [tag, Y] of [['', X], [' + alle Vorschläge', XA]]) {
        const T = Y.time;
        if (!(T.total > 0) || !isFinite(T.total) || [T.work, T.rest, T.warm].some(v => !isFinite(v))) bad('Dauer ungültig (NaN/0)', ctx + tag, JSON.stringify(T));
        else if (T.total > 130) bad('Einheit über 130 min', ctx + tag, T.total + ' min');
        const ids = new Set();
        for (const it of Y.items) {
          const e = it.ex; if (!e) { bad('Übung fehlt', ctx + tag, it.slotId); continue; }
          if (!(it.sets >= 1) || !isFinite(it.rest) || it.rest < 0 || !isFinite(it.min)) bad('Sätze/Pause ungültig', ctx + tag, e.name + ' ' + it.sets + '×, Pause ' + it.rest);
          if (ids.has(e.id)) bad('Übung doppelt', ctx + tag, e.name); ids.add(e.id);
          // Schmerz stark (Standard: tauschen) → keine Übung mit dieser Belastung mehr
          for (const [k, lvl] of pain) if (lvl >= 2 && (e.inj || []).includes(PAIN[k])) bad('Schmerz stark, Übung belastet die Stelle trotzdem', ctx + tag, e.name);
        }
        // Supersätze nie mit Mehrgelenksübungen
        const grp = {}; for (const sl of Y.day.slots) if (sl.ss && /^ssa/.test(sl.ss)) (grp[sl.ss] = grp[sl.ss] || []).push(getEx(sl.ex[loc]));
        for (const g in grp) for (const e of grp[g]) if (e && e.role === 'c') bad('Mehrgelenksübung im Supersatz', ctx + tag, e.name);
        // Muskel-Sätze je Einheit
        const ms = {}; for (const it of Y.items) if (it.ex) for (const m of it.ex.prim) ms[m] = (ms[m] || 0) + it.sets;
        const cap = freq === 1 ? 10 : 12; for (const m in ms) if (ms[m] > cap) bad('Zu viele Sätze für einen Muskel in einer Einheit', ctx + tag, m + ' ' + ms[m] + ' (max ' + cap + ')');
      }
      // Schmerz leicht → betroffene Übung mit Änderung (−1 Satz/−10 %) oder 1-Satz-Hinweis
      if (X.A) {
        const ch = X.A.all.changes;
        for (const [k, lvl] of pain) if (lvl === 1) for (const ps of X.A.all.painSlots) if (ps.def === 'light' && !ch.some(c => c.slotId === ps.slotId)) bad('Schmerz leicht ohne Anpassung', ctx, ps.name);
        // Tausch wegen Schmerz behält die Muskelgruppe (bei starkem Muskelkater wird bewusst eine andere Gruppe genommen)
        for (const c of ch) if (c.kind === 'swap' && /Schmerz/.test(c.text || '')) { const sl = X.A.all.slots.find(s => s.id === c.slotId); const a = sl && getEx(sl._from), b = sl && getEx(sl.ex[loc]);
          if (a && b) { const ga = new Set(a.prim.map(m => M2G[m])), gb = b.prim.map(m => M2G[m]); if (!gb.some(g => ga.has(g))) bad('Tausch wechselt die Muskelgruppe', ctx, a.name + ' → ' + b.name); } }
        // keine Steigerung bei rot oder nach Alkohol / schlapp
        if ((color === 'red' || ex.alc || (ex.feel === 1)) && !X.A.all.noUp) bad('Steigerung trotz rot/Alkohol/schlapp', ctx, '');
        if (color === 'yellow' && ex.feel === 3 && X.A.all.changes.some(c => c.id === 'yellow')) bad('Fit, aber Gelb-Bremse aktiv', ctx, '');
      }
      // Weggelassene Muskeln (z. B. Waden) nie vorschlagen
      const skip = E.skipMuscles(pr);
      for (const x of X.sug) { const e = x.add ? getEx(x.add.exId) : x.slotId ? getEx((Y => (Y.find(s => s.id === x.slotId) || { ex: {} }).ex[loc])(X.day.slots)) : null; if (e && x.delta !== -1 && e.prim.some(m => skip.has(m))) bad('Vorschlag für weggelassenen Muskel', ctx, x.text); }
  }
  pr.settings = orig;
  return { n, out, cov, total: combos.length };
}

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(); const ctx = await b.newContext({ serviceWorkers: 'block' }); await ctx.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(base + 'index.html?sanity=1');
  await p.evaluate(bk => { for (const k of Object.keys(localStorage)) if (k.startsWith('satzwerk.')) localStorage.removeItem(k); localStorage.setItem('satzwerk.profile', JSON.stringify(bk.profile)); localStorage.setItem('satzwerk.workouts', JSON.stringify(bk.workouts || [])); localStorage.setItem('satzwerk.meta', JSON.stringify({ schema: 2 })); localStorage.setItem('satzwerk.cloudState', JSON.stringify({ off: true, wOff: true })); localStorage.setItem('satzwerk.formwerk', JSON.stringify({ url: 'http://127.0.0.1:1', pw: 'x' })); }, bk);
  await p.reload(); await p.waitForTimeout(800);
  if (!(await p.evaluate(() => !!window.__SATZ))) { console.log('Prüf-Zugang fehlt – erst „node pwa/build.js“ ausführen.'); process.exit(2); }
  const R = await p.evaluate(runAll, max);
  const by = {}; for (const v of R.out) (by[v.rule] = by[v.rule] || []).push(v);
  for (const e of errs) (by['Programmfehler (Seite)'] = by['Programmfehler (Seite)'] || []).push({ ctx: '', msg: e });
  const rules = Object.keys(by);
  console.log(`${R.n} von ${R.total} Fällen durchgespielt. Abdeckung: Vorschläge ${R.cov.sug} · Zusatzübung ${R.cov.add} · Dropsatz ${R.cov.drop} · Supersatz ${R.cov.ss} · Tausch ${R.cov.swap} · Schmerz-Auswahl ${R.cov.pain}`);
  for (const r of rules) { console.log(`\n✗ ${r}: ${by[r].length}×`); for (const v of by[r].slice(0, 4)) console.log(`   ${v.ctx}${v.msg ? ' → ' + v.msg : ''}`); if (by[r].length > 4) console.log(`   … und ${by[r].length - 4} weitere`); }
  console.log(rules.length ? `\n${rules.length} Regel(n) verletzt.` : '0 Verstöße.');
  await b.close(); srv.close(); process.exit(rules.length ? 1 : 0);
})();
