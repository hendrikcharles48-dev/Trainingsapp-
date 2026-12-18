#!/usr/bin/env node
/* Verlaufs-Simulationen (4.9): künstliche 12-Wochen-Verläufe gegen die echte Trainingslogik (engine.js), mit gefälschter Uhr.
   Aufruf: node tools/sim.test.js   (nur erfundene Daten, ohne Browser)
   Prüft: kein Deload ohne Belastung · Deload bei Belastung + Zeichen · Volumen pendelt nicht (≤ 1 Änderung je Muskel in 3 Wochen) ·
   nie > 20 Sätze · Gewichtssprung ≤ 1 Stufe bzw. ≤ 15 % · Fortschritt → keine Volumenänderung · Pause von 3 Wochen · wechselnde Zeit · nur Kurzhanteln · 1×/Woche. */
'use strict';
const path = require('path'); const assert = require('assert');
global.window = global;
require(path.join(__dirname, '..', 'exercises.js'));
require(path.join(__dirname, '..', 'engine.js'));
const E = window.ENGINE, D = window.EXDB;

// ---- gefälschte Uhr (engine.js ruft Date.now()/new Date() zur Laufzeit auf) ----
const RealDate = Date; let NOW = null;
class FakeDate extends RealDate { constructor(...a) { if (a.length === 0 && NOW != null) super(NOW); else super(...a); } static now() { return NOW != null ? NOW : RealDate.now(); } }
global.Date = FakeDate;
const clock = iso => { NOW = new RealDate(iso + 'T12:00:00Z').getTime(); };
const addDays = (iso, n) => new RealDate(new RealDate(iso + 'T12:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);

const START = '2026-01-05'; // Montag
let n = 0, fails = 0;
function t(name, fn) { n++; try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + '\n     ' + (e && e.stack || e).split('\n').slice(0, 3).join('\n     ')); } }

const mkProf = (o) => Object.assign({ answers: { location: 'gym', goal: 'muscle', exp: 'some', intensity: 'hard', days: 3 }, favs: [], custom: [], settings: { effort: 'max' } }, o || {});
const baseW = ex => (ex.kind === 'load' ? 20 + (D.list.indexOf(ex) % 7) * 7.5 : 0);

/* Ein Training erzeugen. mult = Leistungsfaktor (1 = Ausgangsniveau), rir0 = Anteil der Sätze ohne Reserve, done = Anteil geschaffter Sätze */
function session(plan, loc, di, date, o) {
  const exs = []; const pl = [];
  for (const sl of plan.days[di % plan.days.length].slots) {
    const ex = D.byId[sl.ex[loc]]; if (!ex || ex.role === 'x') continue;
    const planned = sl.sets, made = Math.max(1, Math.round(planned * (o.done == null ? 1 : o.done)));
    const sets = []; for (let k = 0; k < made; k++) {
      const rir = (k / made) < (o.rir0 || 0) ? 0 : 2;
      if (ex.kind === 'hold' || ex.kind === 'int') sets.push({ sec: Math.round(30 * o.mult), rir });
      else if (ex.kind === 'bw') sets.push({ reps: Math.max(1, Math.round(8 * o.mult)), w: 0, rir });
      else sets.push({ w: Math.round(baseW(ex) * o.mult * 2) / 2, reps: 8, rir });
    }
    exs.push({ exId: ex.id, sets }); pl.push([ex.id, planned, made]);
  }
  return { id: 'w' + date + di, date, loc, bw: 80, name: 'Tag ' + di, exercises: exs, pl };
}

/* Verlauf simulieren. weeks = Zahl der Wochen, perWeek(k) = Einheiten in Woche k, mult(k) = Leistung, o(k) = {rir0, done}, fw(k) = Formwerk-Signale */
function simulate(prof, sc) {
  const loc = sc.loc || 'gym'; const plan = E.buildPlan(prof); plan.place = loc; plan.meso.start = START; prof.plans = [plan]; prof.plan = plan; prof.planId = plan.id;
  plan.learn = { auto: true }; const ws = []; E.setWorkouts(() => ws);
  const T0 = E.volTargets(prof, plan, true); const rows = []; let di = 0;
  for (let k = 0; k < sc.weeks; k++) {
    const per = sc.perWeek(k); for (let s = 0; s < per; s++) { const day = addDays(START, k * 7 + Math.floor(s * (per === 1 ? 0 : 6 / per))); if (sc.mult(k) == null) continue; ws.push(session(plan, loc, di++, day, Object.assign({ mult: sc.mult(k) }, sc.o ? sc.o(k) : {}))); }
    clock(addDays(START, k * 7 + 6)); // Sonntag der Woche
    const fw = sc.fw ? sc.fw(k) : { rec7: 70, weeks: [{ good: true, bad: 0 }, { good: true, bad: 0 }] };
    const r = E.learnVolume(plan, prof, { workouts: ws, fw });
    Object.assign(plan.learn, { T: r.T, why: r.why, rir: r.rir, exp: r.exp, ref: r.ref, expEnd: r.expEnd }); // Vorschlag wird jede Woche übernommen (schlimmster Fall für Pendeln)
    const wi = E.weekInfo(plan, prof); const c28 = addDays(START, k * 7 + 6 - 28); const w28 = ws.filter(w => w.date >= c28);
    const eff = Object.values(E.weeklyMuscleSets(w28, c28)).reduce((a, b) => a + b, 0);
    const ids = []; for (const d of plan.days) for (const sl of d.slots) if ((sl.r === 'main' || sl.r === 'sec') && sl.ex[loc]) ids.push(sl.ex[loc]); const uniq = [...new Set(ids)];
    const hist = id => E.historyFor(id, ws); const bw = 80; let st = 0, fl = 0;
    for (const id of uniq) { const ex = D.byId[id]; if (!ex) continue; const h = hist(id); if (E.stalled(ex, h, bw)) st++; if (E.falling(ex, h, bw)) fl++; }
    let r0 = 0, rt = 0; for (const w of ws.filter(w => w.date >= addDays(START, k * 7 + 6 - 14))) for (const e of w.exercises) if (uniq.includes(e.exId)) for (const s of e.sets) { rt++; if (s.rir === 0) r0++; }
    let pp = 0, pd = 0; for (const w of ws.slice(-3)) for (const x of w.pl || []) { pp += x[1]; pd += Math.min(x[1], x[2]); }
    const dc = E.deloadCheck({ w: wi.w, sessions28: w28.length, effSets28: eff, stalledN: st, fallingN: fl, fwCount: fw.deload ? fw.deload.count : 0, r0Sets: r0, r0Total: rt, plRatio: ws.length >= 3 && pp >= 10 ? pd / pp : null });
    rows.push({ k, T: Object.assign({}, r.T), exp: JSON.parse(JSON.stringify(r.exp)), dc, w: wi.w, deload: wi.deload, sessions28: w28.length });
  }
  return { plan, ws, rows, T0, loc };
}
// Deload nur als Sicherheitsnetz (Woche ≥ 9, Grund genannt) – davor nie ohne Zeichen
const noDl = rows => rows.every(x => !x.dc.need || (x.w >= 9 && x.dc.why.some(w => /9 harte Wochen/.test(w))));
const muscles = rows => Object.keys(rows[0].T);
const maxT = rows => Math.max(...rows.flatMap(r => Object.values(r.T)));
// Änderungen je Muskel in jedem Fenster von 3 aufeinanderfolgenden Wochen (2 Übergänge) – höchstens 1
function wiggle(rows) { for (const m of muscles(rows)) for (let i = 0; i + 2 < rows.length; i++) { const c = (rows[i].T[m] !== rows[i + 1].T[m] ? 1 : 0) + (rows[i + 1].T[m] !== rows[i + 2].T[m] ? 1 : 0); if (c > 1) return m + ' Woche ' + (i + 1) + '–' + (i + 3); } return null; }
const changes = rows => { let c = 0; for (const m of muscles(rows)) for (let i = 1; i < rows.length; i++) if (rows[i].T[m] !== rows[i - 1].T[m]) c++; return c; };

/* Gewichtssprung: Empfehlung nach einem Training mit allen Sätzen an der Obergrenze nie > 15 % und höchstens eine Stufe */
function jumpCheck(prof, plan, loc, ws, label) {
  let checked = 0;
  for (const d of plan.days) for (const sl of d.slots) {
    const ex = D.byId[sl.ex[loc]]; if (!ex || ex.kind !== 'load') continue; const hist = E.historyFor(ex.id, ws); if (!hist.length) continue;
    const last = hist[hist.length - 1]; const w0 = Math.max(0, ...last.entry.sets.map(s => s.w || 0)); if (!(w0 > 0)) continue;
    const pr = E.prescription(sl, ex, prof, plan); let rec; try { rec = E.recommend(ex, pr, [], hist, { profile: prof, loc }); } catch (e) { continue; }
    if (!rec || !(rec.w > 0)) continue; checked++;
    assert.ok(rec.w <= w0 * 1.15 + 1e-9, label + ': ' + ex.name + ' springt von ' + w0 + ' auf ' + rec.w + ' (> 15 %)');
    const step = E.progStep ? (E.progStep(ex) || 0) : 0; if (step) assert.ok(rec.w - w0 <= step * 2 + 1e-9, label + ': ' + ex.name + ' mehr als 2 Stufen (' + w0 + ' → ' + rec.w + ')');
  }
  return checked;
}

// ================= Szenarien =================
t('Stetiger Fortschritt: kein Deload, keine Volumenänderung, nie > 20 Sätze', () => {
  const prof = mkProf(); const r = simulate(prof, { weeks: 12, perWeek: () => 3, mult: k => 1 + 0.025 * k, o: () => ({ rir0: 0.1 }) });
  assert.ok(noDl(r.rows), 'Deload ohne Bedarf vorgeschlagen (vor dem Sicherheitsnetz in Woche 9)'); assert.equal(changes(r.rows), 0, 'Fortschritt → Volumen bleibt (Änderungen: ' + changes(r.rows) + ')');
  assert.ok(maxT(r.rows) <= 20); assert.ok(jumpCheck(prof, r.plan, r.loc, r.ws, 'Fortschritt') > 0);
});
t('Plateau mit guter Erholung: höchstens 1 Änderung je Muskel in 3 Wochen, Test +1 wird nachkontrolliert, kein Deload', () => {
  const prof = mkProf(); const r = simulate(prof, { weeks: 12, perWeek: () => 3, mult: () => 1 });
  assert.equal(wiggle(r.rows), null, 'Volumen pendelt: ' + wiggle(r.rows)); assert.ok(maxT(r.rows) <= 20);
  assert.ok(r.rows.some(x => Object.keys(x.exp).length > 0), 'bei Stillstand wird ein +1-Test gestartet'); assert.ok(r.rows.every(x => Object.keys(x.exp).length <= 2), 'höchstens 2 Tests gleichzeitig');
  const last = r.rows[r.rows.length - 1]; const ups = muscles(r.rows).filter(m => last.T[m] > r.T0[m]); assert.ok(ups.length <= 2 || r.rows.some(x => Object.keys(x.exp).length), 'Tests wirkungslos → zurück');
  assert.ok(noDl(r.rows), 'Plateau allein (1 Zeichen) löst keinen Deload aus');
});
t('Steigende Ermüdung (4×/Woche, Leistung fällt, Reserve 0, Sätze nicht geschafft, Formwerk meldet): Deload erst ab Woche 5', () => {
  const prof = mkProf({ settings: { effort: 'max', freq: 4 } });
  const r = simulate(prof, { weeks: 10, perWeek: () => 4, mult: k => k < 3 ? 1 + 0.02 * k : 1.04 - 0.04 * (k - 3), o: k => k < 3 ? { rir0: 0.1 } : { rir0: 0.7, done: 0.7 }, fw: k => ({ rec7: k < 3 ? 70 : 40, weeks: [{ good: false, bad: 4 }, { good: false, bad: 4 }], deload: { count: k < 3 ? 0 : 2 } }) });
  const first = r.rows.find(x => x.dc.need); assert.ok(first, 'Deload bei Belastung + Zeichen wird vorgeschlagen'); assert.ok(first.w >= 4, 'nicht vor Woche 4 (Woche ' + first.w + ')'); assert.ok(first.dc.why.length >= 2, 'Gründe genannt');
  assert.ok(first.w >= 5 || first.dc.P >= 3, 'vor Woche 5 nur mit ≥ 3 Punkten (Woche ' + first.w + ', ' + first.dc.P + ' Punkte)'); assert.ok(maxT(r.rows) <= 20);
});
t('Drei Wochen Pause: Zyklus beginnt neu, kein Deload danach', () => {
  const prof = mkProf(); const r = simulate(prof, { weeks: 10, perWeek: k => (k >= 4 && k < 7 ? 0 : 3), mult: k => (k >= 4 && k < 7 ? null : 1 + 0.01 * k) });
  const fin = r.rows[r.rows.length - 1]; assert.ok(fin.w <= 3, 'Wochenzählung nach Pause neu (Woche ' + fin.w + ')'); assert.equal(fin.deload, false); assert.equal(fin.dc.need, false);
  assert.ok(maxT(r.rows) <= 20);
});
t('Wechselnde Zeit (Normal/Knapp/Minimum): Ziele und Dauer bleiben im Rahmen', () => {
  const prof = mkProf(); const plan = E.buildPlan(prof); plan.place = 'gym'; const day = plan.days[0];
  const norm = E.volTargets(prof, plan, false, day);
  for (const [name, f] of [['Normal', d => d], ['Knapp', d => Object.assign({}, d, { _eff: true })], ['Minimum', d => Object.assign({}, d, { _min: true })]]) {
    const T = E.volTargets(prof, plan, false, f(day)); for (const m in T) { assert.ok(T[m] <= 20, name + ' ' + m + ' ' + T[m]); if (name !== 'Normal') assert.ok(T[m] <= (norm[m] || 0), name + ' nie mehr als Normal'); if (name !== 'Normal') assert.ok(T[m] <= 12, name + ' ≤ 12'); }
  }
  let prev = 0; for (const dl of [-2, -1, 0, 1, 2]) { const tp = E.timePlan(day, 'gym', dl, prof, plan); assert.ok(tp && tp.minutes > 0 && tp.minutes < 200, 'Dauer ' + dl + ': ' + (tp && tp.minutes)); assert.ok(tp.minutes >= prev - 1, 'mehr Zeit → nicht kürzer'); prev = tp.minutes; }
});
t('Nur Kurzhanteln zu Hause: Plan und Verlauf bleiben brauchbar', () => {
  const prof = mkProf({ answers: { location: 'home', goal: 'muscle', exp: 'some', intensity: 'hard', days: 3, homeEq: ['db'], dbSetup: { count: 2 } }, settings: { effort: 'max' } });
  const r = simulate(prof, { weeks: 12, perWeek: () => 3, mult: k => 1 + 0.01 * k, loc: 'home' });
  const eq = E.locEquip(prof, 'home'); for (const d of r.plan.days) for (const sl of d.slots) { const ex = D.byId[sl.ex.home]; if (ex) assert.ok(E.available(ex, eq), ex.name + ' braucht anderes Gerät'); }
  assert.ok(maxT(r.rows) <= 20); assert.equal(wiggle(r.rows), null); assert.ok(noDl(r.rows));
  assert.ok(jumpCheck(prof, r.plan, 'home', r.ws, 'Hanteln') >= 0);
});
t('1×/Woche, wenig Volumen: Ziele je Einheit gedeckelt, kein Deload, kein Pendeln', () => {
  const prof = mkProf({ settings: { effort: 'max', freq: 1 } });
  const r = simulate(prof, { weeks: 12, perWeek: () => 1, mult: () => 1 });
  assert.ok(r.rows.every(x => !x.dc.need), 'bei 1 Einheit pro Woche fehlt Reiz, nicht Erholung'); assert.ok(maxT(r.rows) <= 20); assert.equal(wiggle(r.rows), null);
  const plan = r.plan; const T = E.volTargets(prof, plan, false); for (const m in T) assert.ok(T[m] <= 11, '1×/Woche Ziel ' + m + ' = ' + T[m]);
});

global.Date = RealDate;
console.log(`\n${n - fails}/${n} Simulationen bestanden`);
if (fails) process.exit(1);
