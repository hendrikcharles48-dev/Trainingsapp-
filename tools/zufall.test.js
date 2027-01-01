/* Zufallstester (4.61, Nutzerwunsch 01.01.: „nie wieder solche Fehler“): tippt wild durch die App – alle sichtbaren Knöpfe, Unsinn in Feldern, Neustarts, Zeitsprünge (Minuten bis Wochen) –
   und prüft nach JEDEM Tipp feste Regeln, die immer gelten müssen: kein Programmfehler, kein „NaN/undefined“ im Text, keine leere Seite, Speicher lesbar, kein Training doppelt oder verschwunden,
   nur mögliche Satzwerte, Plan gültig, laufendes Training übersteht jeden Neustart, Übungen im Plan ändern sich nur nach einem Tipp, der dafür da ist.
   Gleiche Startzahl = gleicher Ablauf, jeder Fund lässt sich wiederholen.
   Aufruf: node tools/zufall.test.js [Ordner] [Startzahl] [Durchgänge] [Tipps] [--freunde] [-v]   z. B. node tools/zufall.test.js pwa/dist 17 1 200 -v */
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright'); const L = require('./lib');
const arg = process.argv.slice(2).filter(x => !x.startsWith('-')), SOLO = process.argv.includes('--freunde'), VERB = process.argv.includes('-v');
const root = path.resolve(arg[0] || 'pwa/dist'), S0 = +arg[1] || 1, RUNS = +arg[2] || 8, STEPS = +arg[3] || 200; const PRE = SOLO ? 'satzsolo.' : 'satzwerk.';
// Knöpfe, die Trainings löschen dürfen, und Knöpfe, nach denen sich die Übungen in einem Plan ändern dürfen (alles andere = „Übung ohne Frage geändert“)
const LOSS = new Set(['wDelYes', 'impReplaceYes', 'resetYes', 'bkRestoreYes']);
const PLAN = new Set(['tfGo', 'finishAdopt', 'spSwap', 'spDel', 'spSave', 'addToPlanDo', 'pickDo', 'slotSwap', 'slotDelYes', 'dayAdd', 'dayDup', 'dayDelYes', 'acceptPlan', 'guardUndo', 'cxDelYes', 'cxReadyYes', 'cxSave (einsetzen)', 'impReplaceYes', 'impMerge', 'bkRestoreYes', 'resetYes', 'tagbApply', 'tagbUndo', 'balanceApply', 'rebuildYes', 'gapUndo']);
{ const A = fs.readFileSync(path.join(root, 'app.js'), 'utf8'); for (const k of [...LOSS, ...PLAN].map(x => x.split(' ')[0])) if (!new RegExp('(^|[\\s{,;])(async )?' + k + '\\((t|t, ev|)\\) ?\\{').test(A)) { console.log('FEHLER Liste veraltet: Knopf „' + k + '“ gibt es nicht mehr'); process.exit(1); } }
const FAV = ['doneSet', 'doneCur', 'rirPick', 'rirSet', 'restSkip', 'rirOk', 'tfGo', 'startWorkout', 'finishSave', 'preSave', 'nextOpen'];
const login = SOLO ? ['satzsolo.login', (/check: '([0-9a-f]{64})'/.exec(fs.readFileSync(path.join(root, 'satzwerk', 'solo.js'), 'utf8')) || [])[1]] : null;
(async () => {
  const fx = L.fixture(); if (SOLO) Object.assign(fx.profile.settings, { capMin: 60 }); const s = await L.serve(root), b = await chromium.launch(); const beat = new Map(), bad = {}, acts = {}, planCh = {}; let steps = 0;
  const hit = (k, x) => { (bad[k] = bad[k] || { n: 0, x }).n++; };
  async function run(seed) {
    const rnd = L.rng(seed), pick = a => a[Math.floor(rnd() * a.length)], leer = seed % 5 === 4; // jeder fünfte Durchgang beginnt ganz ohne Daten
    const p = await L.open(b, s.base, leer ? null : { profile: fx.profile, workouts: fx.workouts, meta: { schema: 2 } }, { now: Date.now(), pre: PRE, path: SOLO ? '/satzwerk/' : '/', q: '&pre=1', login, seed });
    if (seed % 2 && !leer) { await p.evaluate(() => { const S = __SATZ; S.startWorkout(S.nextDayIdx(), 'gym', 0); }); await p.clock.runFor(500); }
    const log = []; let prev = null, vor = '';
    for (let i = 0; i < STEPS; i++) {
      beat.set(seed, { t: Date.now(), i, log }); steps++; const r = rnd(); let a = '', an = '';
      try {
        if (r < 0.025) { a = an = 'RELOAD'; await p.reload(); await p.clock.runFor(1500); }
        else if (r < 0.06) { const m = pick([1, 3, 10, 50, 400, 1440, 1440 * 3, 1440 * 12, 1440 * 30]); an = 'ZEIT'; a = 'ZEIT+' + m + 'min'; for (let t = m; t > 0; t -= 14400) await p.clock.fastForward(Math.min(t, 14400) * 60000); await p.clock.runFor(300); }
        else if (r < 0.12) { a = await p.evaluate(([v, q]) => { const l = [...document.querySelectorAll('input[data-in],textarea[data-in]')].filter(e => e.type !== 'file' && e.offsetParent); if (!l.length) return ''; const e = l[Math.floor(q * l.length)]; e.focus(); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return 'FELD ' + e.dataset.in + '=' + v; }, [pick(['', '0', '-5', '12,5', '999999', 'abc', '7', '1e9', '  ', '60', '<b>x']), rnd()]); an = 'FELD'; await p.clock.runFor(400); }
        else {
          a = await p.evaluate(([q, F]) => { // sichtbaren Knopf wählen: erst nach Funktion, dann nach Vorkommen (sonst gewinnen lange Listen)
            const v = e => { const r = e.getBoundingClientRect(); return r.width >= 2 && r.height >= 2 && !e.disabled && (e.offsetParent !== null || getComputedStyle(e).position === 'fixed'); }; const sh = [...document.querySelectorAll('.sheet')].filter(x => !x.closest('[inert]') && v(x)).pop();
            let l = [...(sh || document).querySelectorAll('[data-a]')].filter(e => !e.closest('[inert]') && v(e)); const ov = [...document.querySelectorAll('.overlay')].filter(x => !x.closest('[inert]')).pop(); if (!sh && ov) l = l.filter(e => ov.contains(e) || e.closest('#layer')); if (!l.length) return 'NICHTS';
            const by = {}; l.forEach(e => (by[e.dataset.a] = by[e.dataset.a] || []).push(e)); const k = Object.keys(by), f = k.filter(x => F.includes(x)), kk = k.concat(f, f, f), n = kk[Math.floor(q * kk.length)], e = by[n][Math.floor((q * 9973) % 1 * by[n].length)], d = Object.assign({}, e.dataset); if (n === 'cxSave' && /einsetzen/.test(e.textContent)) d.a = 'cxSave (einsetzen)'; /* nur „Anlegen & einsetzen“ darf den Plan ändern, „Speichern“ nicht */ e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); return JSON.stringify(d); }, [rnd(), FAV]);
          try { an = JSON.parse(a).a; } catch (e) { an = a; } await p.clock.runFor(rnd() < 0.3 ? 30 : 450);
          for (let k = 0; k < 300 && await p.evaluate(() => !!__SATZ.st.lock); k++) { await new Promise(r => setTimeout(r, 10)); if (k === 299) hit('Bedienung bleibt gesperrt nach ' + an, { seed, i, l: log.slice(-6) }); } // Laden/Ersetzen läuft im echten Speicher (nicht mit der gestellten Uhr): zu Ende warten, sonst bekommt der nächste Tipp die Schuld
        }
      } catch (e) { hit('Bedienung bricht ab: ' + e.message.split('\n')[0].slice(0, 100), { seed, i, l: log.slice(-6) }); if (/closed|crash/i.test(e.message)) break; }
      log.push(a); acts[an] = (acts[an] || 0) + 1; if (an === 'guardYes') an = vor; /* „Trotzdem machen“ führt den Knopf aus, der die Warnung ausgelöst hat – der zählt */ else if (!/^(ZEIT|FELD|NICHTS)/.test(an) && an) vor = an; const at = () => ({ seed, i, l: log.slice(-6) }); if (VERB) console.log(seed, i, a);
      for (const e of p.errs.splice(0)) hit('Programmfehler: ' + e.slice(0, 120), at());
      let z; try {
        z = await p.evaluate(pre => {
          const o = { p: [] }, get = k => { const x = localStorage.getItem(pre + k); return x == null ? null : JSON.parse(x); }; let P, W, A; try { P = get('profile'); W = get('workouts') || []; A = get('active'); } catch (e) { o.p.push('Speicher nicht lesbar'); return o; }
          const t = document.body.innerText, m = /(.{0,30})\b(NaN|undefined|Infinity|\[object)(.{0,20})/.exec(t); if (m) o.p.push('Text „' + m[0].replace(/\n/g, ' ') + '“'); o.ids = W.map(w => w.id); if (new Set(o.ids).size !== o.ids.length) o.p.push('Training doppelt');
          const num = (x, lo, hi) => x == null || (typeof x === 'number' && isFinite(x) && x >= lo && x <= hi); const chk = (s, w) => { if (!num(s.w, 0, 800) || !num(s.reps, 0, 300) || !num(s.sec, 0, 7200) || !num(s.rir, 0, 10)) o.p.push('unmöglicher Satzwert (' + w + ') ' + JSON.stringify(s)); if (s.w == null && s.reps == null && s.sec == null && s.done !== false) o.p.push('leerer Satz (' + w + ')'); };
          for (const w of W) { if (!/^\d{4}-\d\d-\d\d$/.test(w.date || '')) o.p.push('Datum ' + w.date); if (!num(w.dur, 0, 1e9)) o.p.push('Dauer ' + w.dur); for (const e of w.exercises) for (const s of e.sets || []) chk(s, 'gespeichert'); } if (A) for (const e of A.exercises) for (const s of e.sets || []) if (s.done) chk(s, 'laufend');
          if (P) { const pls = P.plans || []; if (new Set(pls.map(x => x.id)).size !== pls.length) o.p.push('Plan doppelt'); if (P.plan && pls.length && !pls.some(x => x.id === P.planId)) o.p.push('aktiver Plan fehlt in der Liste');
            for (const pl of pls) for (const d of pl.days) for (const s of d.slots) { if (!num(s.sets, 1, 10) || s.sets == null) o.p.push('Plan: ' + s.sets + ' Sätze'); if (s.rr && !(s.rr[0] <= s.rr[1] && s.rr[0] > 0)) o.p.push('Plan: Wdh. ' + s.rr); if (!num(s.rest, 0, 900)) o.p.push('Plan: Pause ' + s.rest); }
            for (const v of Object.values(P.exRR || {})) if (v !== 'std' && !(v[0] > 0 && v[0] <= v[1])) o.p.push('Wdh.-Bereich ' + v); for (const x of P.bwLog || []) if (!num(x.kg, 20, 400)) o.p.push('Körpergewicht ' + JSON.stringify(x)); for (const l of Object.values(P.exW || {})) if (!Array.isArray(l) || l.some(x => !num(x, 0, 2000))) o.p.push('Gewichtsliste kaputt');
            o.plan = Object.fromEntries(pls.map(pl => [pl.id, pl.days.map(d => d.slots.map(s => (s.ex.gym || '') + '/' + (s.ex.home || '')).sort().join()).sort().join('|')])); }
          o.leer = !(document.getElementById('app') || {}).innerText.trim() && !document.querySelector('.overlay'); o.hilfe = !!document.querySelector('[data-r="again"]'); o.active = !!A; o.sets = A ? A.exercises.reduce((t, e) => t + e.sets.filter(x => x.done).length, 0) : 0; o.err = (get('errlog') || []).map(x => x.m); return o; }, PRE);
      } catch (e) { hit('Auswertung: ' + e.message.split('\n')[0], at()); continue; }
      for (const x of z.p) hit(x.replace(/\d{3,}/g, '#').slice(0, 120), at()); if (z.leer) hit('leere Seite', at()); if (z.hilfe) { hit('Start gescheitert (Rettungsseite)', at()); break; } for (const m of z.err || []) hit('Fehlerprotokoll: ' + m.slice(0, 140), at());
      if (prev) {
        if (!LOSS.has(an) && (prev.ids || []).some(x => !(z.ids || []).includes(x))) hit('Training verschwunden nach ' + an, at()); if (an === 'RELOAD' && (prev.active && !z.active || prev.sets !== z.sets)) hit('laufendes Training nach Neustart unvollständig', at());
        for (const id in prev.plan || {}) if (z.plan && z.plan[id] !== undefined && z.plan[id] !== prev.plan[id]) { (planCh[an] = planCh[an] || { n: 0, x: at(), d: [prev.plan[id].slice(0, 300), z.plan[id].slice(0, 300)] }).n++; }
      } prev = z;
    }
    beat.delete(seed); await p.context().close();
  }
  /* 4.64: Die App kann auch einfrieren (Scheibenrechner mit 8-stelliger Zahl) – dann kam hier nie ein Ergebnis. Ein Tipp dauert sonst weit unter 1 s; nach 90 s ohne Fortschritt ist es ein Fund mit Startzahl. */
  setInterval(() => { for (const [seed, v] of beat) if (Date.now() - v.t > 9e4) { console.log('FEHLER App reagiert nicht mehr (eingefroren)\n       Startzahl ' + seed + ', Tipp ' + v.i + ', davor: ' + JSON.stringify(v.log.slice(-8)).slice(0, 900)); process.exit(1); } }, 5000).unref();
  const q = Array.from({ length: RUNS }, (_, i) => S0 + i); await Promise.all(Array.from({ length: +process.env.PAR || 3 }, async () => { while (q.length) await run(q.shift()); }));
  await b.close(); s.close();
  for (const [k, v] of Object.entries(planCh)) if (!PLAN.has(k)) bad['Übungen im Plan geändert nach „' + k + '“'] = { n: v.n, x: v.x, d: v.d };
  if (VERB || process.env.PLANCH) console.log(JSON.stringify(Object.fromEntries(Object.entries(planCh).map(([k, v]) => [k, v.n]))));
  for (const [k, v] of Object.entries(bad)) console.log('FEHLER ' + v.n + '× ' + k + '\n       Startzahl ' + (v.x || {}).seed + ', Tipp ' + (v.x || {}).i + ': ' + JSON.stringify(v.d || (v.x || {}).l).slice(0, 900));
  console.log((Object.keys(bad).length ? Object.keys(bad).length + ' Funde' : 'keine Funde') + ' · ' + (SOLO ? 'Freunde' : 'Satzwerk') + ' · Startzahlen ' + S0 + '–' + (S0 + RUNS - 1) + ' · ' + steps + ' Tipps · ' + Object.keys(acts).length + ' verschiedene Knöpfe'); process.exit(Object.keys(bad).length ? 1 : 0);
})();
