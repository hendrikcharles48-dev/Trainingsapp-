/* Erfundene Personen trainieren ein bis zwei Jahre in der ECHTEN App (4.61, Nutzerwunsch 01.01.): Startfenster → Fragen beantworten → Sätze → Beenden → Wochen-Lernen, Uhr läuft mit.
   Jede Person hat eine verborgene Kraft je Übung (steigt, fällt, Tagesform), folgt dem Vorschlag, soweit sie kann, und meldet ihre Reserve. Geprüft wird, was über Monate stimmen muss:
   Gewicht hält mit der Kraft Schritt (auch rückwärts), Vorschlag und Ergebnis passen zusammen (E.fitCheck), Dauer und Satzzahl im Rahmen, Wochenziele pendeln nicht, Übungen ändern sich nur mit Ja,
   abgelehnte Fragen kommen nicht ständig wieder, Speicher bleibt klein, kein Programmfehler.
   Aufruf: node tools/personen.test.js [Ordner] [--freunde] [-v]   · TEIL=anfaenger,… · WOCHEN=52 */
const path = require('path'), fs = require('fs'); const { chromium } = require('playwright'); const L = require('./lib'); const ok = L.checker();
const root = path.resolve(process.argv.slice(2).find(x => !x.startsWith('-')) || 'pwa/dist'), SOLO = process.argv.includes('--freunde'), VERB = process.argv.includes('-v'); const PRE = SOLO ? 'satzsolo.' : 'satzwerk.', WK = +process.env.WOCHEN || 0;
const login = SOLO ? ['satzsolo.login', (/check: '([0-9a-f]{64})'/.exec(fs.readFileSync(path.join(root, 'satzwerk', 'solo.js'), 'utf8')) || [])[1]] : null;
// gain = Kraft in %/Woche je Woche k, per = Trainings in Woche k, ti = Zeit-Knopf, ans = antwortet auf Fragen mit Ja (Anteil), pre = Antworten vor dem Training
const DAYS = { 1: [2], 2: [1, 4], 3: [0, 2, 4], 4: [0, 1, 3, 5] };
const P = {
  anfaenger: { w: 52, exp: 'new', lvl: 0.6, per: () => 3, gain: k => k < 12 ? 2 : k < 30 ? 0.8 : 0.3, ans: 0 },
  fortgeschritten: { w: 104, exp: 'exp', lvl: 1.2, per: () => 2, gain: () => 0.15, ans: 0.5 },
  unregelmaessig: { w: 78, exp: 'some', lvl: 1, per: k => [3, 1, 0, 2, 2, 0, 0, 1, 3, 2, 1, 2, 0][k % 13], gain: k => [0.6, 0, -0.4, 0.4, 0.4, -0.3, -0.3, 0.1, 0.5, 0.4, 0, 0.3, -0.2][k % 13], ans: 0.3 },
  rueckschritt: { w: 60, exp: 'some', lvl: 1, per: () => 3, gain: k => k < 16 ? 0.7 : k < 30 ? -1.2 : 0.8, ans: 0 },
  schlechteErholung: { w: 52, exp: 'some', lvl: 1, per: () => 3, gain: () => 0.05, ans: 0, pre: (k, r) => ({ feel: r < 0.5 ? 1 : 2, feel5: r < 0.25 ? 1 : 2, so: r < 0.6 ? 'long' : 'short', where: r < 0.6 ? { brust: 3, lat: 3 } : undefined, vol: r < 0.5 ? 'high' : 'ok' }) },
  wenigZeit: { w: 52, exp: 'some', lvl: 1, per: () => 2, gain: () => 0.25, ti: k => k % 3 ? 0 : 3, ans: 0 },
  einmalWoche: { w: 78, exp: 'some', lvl: 1, per: () => 1, gain: () => 0.2, ans: 1 },
  ueberschaetzer: { w: 52, exp: 'some', lvl: 1, per: () => 3, gain: () => 0.3, ans: 0, rirErr: 1 } // meldet immer 1 Wdh. mehr Reserve, als da ist
};
(async () => {
  const s = await L.serve(root), b = await chromium.launch(), fx = L.fixture();
  const run = async (name, c, no) => {
    const w = WK || c.w, per = []; for (let k = 0; k < w; k++) per.push(c.per(k)); const T0 = Date.parse('2026-02-02T16:00:00Z');
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'Europe/Berlin' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); await ctx.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort()); await ctx.route(/\/(ex|body)\/.*\.(webp|png)/, r => r.fulfill({ status: 200, contentType: 'image/webp', body: '' }));
    await ctx.addInitScript(([t, d, PRE, login]) => {
      let z = 7; Math.random = () => { z = (z * 1664525 + 1013904223) % 4294967296; return z / 4294967296; }; const RD = Date; window.__t = +(localStorage.getItem('uhr') || t); window.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(window.__t); } static now() { return window.__t; } }; if (localStorage.getItem('uhr')) return;
      localStorage.setItem('uhr', t); localStorage.setItem(PRE + 'cloudState', '{"off":true,"wOff":true}'); if (login) localStorage.setItem(login[0], login[1]); for (const k in d) localStorage.setItem(PRE + k, JSON.stringify(d[k]));
    }, [T0, { meta: { schema: 2 }, workouts: [], profile: { created: new Date(T0).toISOString(), answers: { name: 'Test', location: 'gym', homeEq: [], skills: [], priority: ['Brust'], injuries: [], sex: 'm', age: 30, bw: 80, exp: c.exp, goal: 'muscle', days: '3', duration: '75', intensity: 'hard' }, settings: Object.assign({ homeLoc: 'gym', adjMode: no % 2 ? 'auto' : 'confirm' }, SOLO ? { capMin: 60 } : {}), favs: [], custom: [], bwLog: [{ d: '2026-02-01', kg: 80 }] } }, PRE, login]);
    await p.goto(s.base + (SOLO ? '/satzwerk/' : '/') + '?sanity=1'); await L.ready(p);
    const plan0 = await p.evaluate(() => { const S = __SATZ, pr = S.P(); const pl = S.E.buildPlan(pr); pl.id = 'p1'; pl.name = 'Plan'; pl.place = 'gym'; pr.plans = [pl]; pr.plan = pl; pr.planId = pl.id; pr.ramp411 = { skip: 'neu' }; pr.seen = { recomp: true, umbau424: true, tour: true }; return pl.days.map(d => d.slots.map(s => s.ex.gym)); });
    await L.tapOn(p); const R = { ses: [], T: [], q: [], plan0 };
    for (let k = 0; k < w; k++) { // je Woche ein Aufruf, alle 8 Wochen ein Neustart der App (lädt alles aus dem Speicher)
      if (k && k % 8 === 0) { await p.evaluate(() => { tap('favHidden'); localStorage.setItem('uhr', __t); }).catch(() => { }); await p.reload(); await L.ready(p); await L.tapOn(p); }
      const gains = Array.from({ length: k + 1 }, (_, i) => c.gain(i)).reduce((a, x) => a * (1 + x / 100), 1); const r = await p.evaluate(([k, days, o]) => {
        const S = __SATZ, E = S.E, st = S.st, D = window.EXDB; const out = { ses: [], q: [], T: null }; let sd = (k + 1) * 7919 + o.no * 104729; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; }, gau = () => (rnd() + rnd() + rnd() + rnd() - 2) * 1.2;
        const M = ex => { let h = 0; for (const ch of ex.id) h = (h * 31 + ch.charCodeAt(0)) % 997; return (ex.kind === 'load' ? 30 + h % 60 : 1) * o.lvl * o.g; };
        const bwReps = ex => { let h = 0; for (const ch of ex.id) h = (h * 31 + ch.charCodeAt(0)) % 997; return Math.max(3, (6 + h % 12) * o.lvl + (o.g - 1) * 40); };
        for (const d of days) {
          __t = o.T0 + (k * 7 + d) * 864e5 + Math.round(rnd() * 36e5); st.ev = (st.ev || 0) + 1; if (o.pre) { const c = Object.assign({ t: __t, d: E.todayISO() }, o.pre[Math.floor(rnd() * o.pre.length)]); const L0 = st.workouts[st.workouts.length - 1]; if (L0) { c.wid = L0.id; c.wd = L0.date; } S.P().pre = Object.assign({}, S.P().pre, { [E.todayISO()]: c }); }
          const di = S.nextDayIdx(), sh = { type: 'time', d: di, l: 'gym', ti: o.ti, acc: (S.P().settings || {}).adjMode === 'auto' ? null : new Set(), sw: {}, sg: {} }; st.sheet = sh; let X = S.startCalc(sh); const form = 1 + gau() * 0.03;
          for (const x of X.swaps) { const yes = rnd() < o.ans; out.q.push([E.todayISO(), x.id, yes ? 1 : 0]); if (/^add:/.test(x.id)) sh.sg[x.id] = yes; else sh.sw[x.id] = yes; } X = S.startCalc(sh); if (X.open) { out.ses.push({ date: E.todayISO(), fehler: 'Frage offen: ' + X.swaps.filter(x => !x.answered).map(x => x.id) }); continue; }
          tap('tfGo'); const a = st.active; if (!a) { out.ses.push({ date: E.todayISO(), fehler: 'kein Training' }); continue; } const t0 = __t; __t += 6 * 6e4;
          a.exercises.forEach((e, i) => { const ex = S.getEx(e.exId), m = M(ex) * form; let n = 0;
            while (n < 12) { let x = S.exState(e); if (x.rec && x.rec.upPending) { tap('upOk', { i }); x = S.exState(e); } if (x.done.length >= x.planned || (x.rec && x.rec.stop)) break; const r = x.rec || {}; let v, rir = 2;
              if (ex.kind === 'hold' || ex.kind === 'int') v = { sec: Math.max(5, Math.round(r.sec || e.presc.rr[0])) };
              else { const rr = e.presc.rr; let w = r.w; if (ex.kind === 'load' && (w == null || !(w > 0) || S.newLoad(e))) { w = Math.max(1, Math.round(m / (1 + (rr[1] + 2) / 30) / 2.5) * 2.5); } // erstes Mal: Person wählt selbst
                const cap = Math.max(0, Math.floor((ex.kind === 'load' ? 30 * (m / w - 1) : bwReps(ex) * form) - n * 0.9 + gau() * 0.5)); const reps = Math.max(1, Math.min(r.reps || rr[0], cap)); rir = Math.max(0, Math.min(4, cap - reps + (o.rirErr || 0))); v = ex.kind === 'load' ? { w, reps } : { reps, w: 0 }; }
              st.lastCommit = 0; S.commitSet(i, v, rir); st.sheet = null; n++; __t += (E.setWorkSec(ex, e.presc.rr) + Math.min(240, (e.presc.rest || 90) * (0.9 + rnd() * 0.25))) * 1000; }
          });
          const plan = X.time.total, al = a.exercises.map(e => e.exId); tap('finishSave'); st.sheet = null; const wo = st.workouts[st.workouts.length - 1]; if (!wo || st.active) { out.ses.push({ date: E.todayISO(), fehler: 'nicht gespeichert' }); continue; }
          const per = E.weeklyMuscleSets([wo], '2000-01-01'); out.ses.push({ date: wo.date, di, plan, real: Math.round((__t - t0) / 6e4), sets: wo.exercises.reduce((t, e) => t + e.sets.length, 0), max: Math.max(0, ...Object.values(per)), easy: !!(wo.flags && (wo.flags.deload || wo.flags.reduced || wo.flags.reentry)), ex: al,
            lw: Object.fromEntries(wo.exercises.filter(e => S.getEx(e.exId).kind === 'load' && e.sets[0]).map(e => { const ex = S.getEx(e.exId); return [e.exId, [e.sets[0].w, Math.round(30 * (M(ex) / Math.max(0.5, e.sets[0].w) - 1)), e.rr, e.rd || 0]]; })), one: wo.exercises.filter(e => e.sets.length === 1 && !e.tech).length });
        }
        __t = o.T0 + (k * 7 + 8) * 864e5; st.ev = (st.ev || 0) + 1; if (!st.active) S.weeklyLearn(); const pl = S.plan(); out.L = JSON.stringify(Object.fromEntries(Object.entries((pl.learn || {}).why || {}).map(([a, b]) => [a, b]))).slice(0, 900); if (pl.learn && pl.learn.pending) { out.pend = 1; tap('volAccept', { id: pl.id }); } out.T = E.volTargets(S.P(), pl, true); out.exp = (pl.learn || {}).exp; out.slots = pl.days.map(d => d.slots.map(s => s.ex.gym)); out.sets = pl.days.map(d => d.slots.reduce((t, s) => t + s.sets, 0)); localStorage.setItem('uhr', __t); return out;
      }, [k, DAYS[per[k]] || [], { no, lvl: c.lvl, g: gains, ti: c.ti ? c.ti(k) : 1, ans: c.ans, rirErr: c.rirErr || 0, T0, pre: c.pre ? [0.1, 0.3, 0.55, 0.9].map(r => c.pre(k, r)) : null }]);
      R.ses.push(...r.ses); R.q.push(...r.q); R.T.push(r.T); (R.exp = R.exp || []).push(r.exp); if (VERB && k % 10 === 5) console.log(name, k, r.pend, r.L); R.slots = r.slots; R.sets = R.sets || []; R.sets.push(r.sets); if (errs.length) break;
    }
    const fin = await p.evaluate(pre => { const S = __SATZ; let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(pre)) n += localStorage.getItem(k).length; } return { kb: Math.round(n / 1024), fit: S.E.fitCheck(S.st.workouts.filter(w => w.date >= S.E.todayISO(new Date(Date.now() - 120 * 864e5))), S.getEx), errlog: JSON.parse(localStorage.getItem(pre + 'errlog') || '[]').map(x => x.m), n: S.st.workouts.length }; }, PRE); await ctx.close();
    // ---------- Auswertung ----------
    const nm = name + ' (' + w + ' Wochen, ' + fin.n + ' Trainings): ', S = R.ses.filter(x => !x.fehler), f = R.ses.filter(x => x.fehler); ok(!errs.length && !fin.errlog.length && !f.length, nm + 'ohne Programmfehler, jedes Training gespeichert', [errs[0], fin.errlog[0], f[0]]);
    const T = R.T, mus = Object.keys(T[0] || {}); let worst = [0], jo = []; for (const m of mus) { let t = 0, ld = 0; for (let i = 1; i < T.length; i++) { const d = Math.sign(T[i][m] - T[i - 1][m]); if (d && ld && d !== ld) t++; if (d) ld = d; } if (t > worst[0]) worst = [t, m, T.map(x => x[m]).join(' ')];
      let dn = -9; for (let i = 1; i < T.length; i++) { const d = T[i][m] - T[i - 1][m]; if (d > 0 && i - dn < 3 && !(R.exp[i] || {})[m] && !(R.exp[i - 1] || {})[m]) jo.push([m, 'Woche ' + i, T.map(x => x[m]).join(' ')]); if (d < 0) dn = i; } }
    ok(!jo.length, nm + 'nach einer Senkung mindestens 3 Wochen Ruhe', jo[0]); ok(worst[0] <= Math.ceil(w / 6), nm + 'Wochenziele pendeln nicht (höchstens ' + worst[0] + ' Wechsel)', worst); ok(T.every(t => mus.every(m => t[m] >= 0 && t[m] <= 20)), nm + 'Wochenziele immer im Rahmen');
    const lim = SOLO ? 66 : c.ti ? null : 95, zu = S.filter(x => x.plan > (lim || 66)); ok(!zu.length, nm + 'geplante Dauer nie über der Grenze (längste ' + Math.max(...S.map(x => x.plan)) + ' min)', zu.slice(0, 3)); ok(!S.some(x => x.max > 13), nm + 'nie zu viele Sätze für einen Muskel (höchstens ' + Math.max(...S.map(x => x.max)) + ')', S.filter(x => x.max > 13).slice(0, 2).map(x => [x.date, x.max]));
    if (!c.ans) ok(JSON.stringify(R.plan0.map(x => x.slice().sort())) === JSON.stringify(R.slots.map(x => x.slice().sort())), nm + 'sagt immer Nein → Übungen im Plan unverändert', [R.plan0, R.slots]);
    { const n = {}; for (const [, id, y] of R.q) if (!y && /^add:/.test(id)) n[id] = (n[id] || 0) + 1; const v = Object.entries(n).filter(x => x[1] > 3 + w / 11); ok(!v.length, nm + 'fragt nach Ablehnung immer seltener nach', v); }
    const last = {}, rep = []; for (const [d, id, y] of R.q) { if (last[id] && !y && (Date.parse(d) - Date.parse(last[id])) / 864e5 < 13) rep.push([id, last[id], d]); if (!y) last[id] = d; } ok(!rep.length, nm + 'abgelehnte Frage kommt nicht gleich wieder (' + R.q.length + ' Fragen in ' + S.length + ' Trainings)', rep.slice(0, 4)); ok(R.q.length <= S.length * 0.6 + 4, nm + 'nicht zu viele Fragen', R.q.length);
    // Gewicht passt zur wirklichen Kraft: mögliche Wdh. im ersten Satz zwischen Untergrenze und Obergrenze + Reserve
    const seen = {}; let g = 0, tot = 0, leicht = [], schwer = []; for (const x of S) for (const [id, [kg, cap, rr, rd]] of Object.entries(x.lw)) { seen[id] = (seen[id] || 0) + 1; if (seen[id] < 7 || rd || x.easy || !rr) continue; tot++; if (cap > rr[1] + 5) leicht.push([x.date, id, kg, 'möglich ' + cap, rr]); else if (cap < rr[0] - 1) schwer.push([x.date, id, kg, 'möglich ' + cap, rr]); else g++; }
    ok(tot > 20 && g / tot >= 0.85, nm + 'Gewicht hält mit der Kraft Schritt (' + Math.round(g / Math.max(1, tot) * 100) + ' % passend)', { tot, leicht: [leicht.length, ...leicht.slice(-4)], schwer: [schwer.length, ...schwer.slice(-4)] });
    const F = fin.fit; ok(F.n > 20 && Math.abs(F.r.d) < (c.rirErr ? 2.2 : 1.6) && F.w.same / Math.max(1, F.w.n) > 0.9, nm + 'Vorschlag und Ergebnis passen (Wdh. ' + F.r.d + ', Dauer ' + F.t.plan + '/' + F.t.real + ' min, Pause ' + F.p.plan + '/' + F.p.real + ' s)', F); ok(Math.abs(F.t.plan - F.t.real) <= 15, nm + 'geplante Dauer stimmt ungefähr', F.t);
    ok(fin.kb < 3500, nm + 'Speicher bleibt klein (' + fin.kb + ' KB von etwa 5000)'); if (VERB) console.log(JSON.stringify({ T0: T[0], T1: T.at(-1), sets: [R.sets[0], R.sets.at(-1)], q: R.q.slice(0, 12), leicht: leicht.slice(0, 5), schwer: schwer.slice(0, 5) }));
  };
  const only = (process.env.TEIL || '').split(',').filter(Boolean), q = Object.entries(P).map((x, i) => [...x, i]).filter(x => !only.length || only.includes(x[0])).sort((a, b) => b[1].w - a[1].w); await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const [n, c, i] = q.shift(); try { await run(n, c, i); } catch (e) { ok(false, n + ' abgebrochen', (e.stack || e.message).slice(0, 900)); } } }));
  await b.close(); s.close(); ok.end('Personen' + (SOLO ? ' (Freunde)' : ''));
})();
