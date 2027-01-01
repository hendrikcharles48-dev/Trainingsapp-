#!/usr/bin/env node
/* Tests für die Trainingslogik in engine.js (ohne Browser): node tools/engine.test.js
   Nur erfundene Beispieldaten – keine echten Nutzerdaten ins Repository. */
'use strict';
const path = require('path'); const assert = require('assert');
global.window = global;
require(path.join(__dirname, '..', 'exercises.js'));
require(path.join(__dirname, '..', 'engine.js'));
const E = window.ENGINE, D = window.EXDB;

let n = 0, fails = 0;
function t(name, fn) { n++; try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + '\n     ' + (e && e.stack || e).split('\n').slice(0, 3).join('\n     ')); } }

const iso = d => d.toISOString().slice(0, 10);
const profile = () => ({ answers: { location: 'gym', goal: 'muscle', exp: 'some', intensity: 'hard' }, favs: [], custom: [], settings: { effort: 'max' } }); // Aufwand „Maximal“ = alte Grenzen 10–20; 80/20 eigener Test
const slot = (id, exId, r, sets) => ({ id, p: [D.byId[exId].pat], r, sets, rest: 120, rr: [8, 12], ex: { gym: exId }, why: {}, locked: { gym: true } });
const mkPlan = () => ({ id: 'p1', name: 'Test', place: 'gym', locs: ['gym'], goal: 'muscle', meso: { start: iso(new Date()), len: 6 },
  days: [{ id: 'd1', name: 'Tag A', focus: 'full', slots: [slot('s1', 'bench', 'main', 4), slot('s2', 'lat-pulldown', 'sec', 3), slot('s3', 'ohp', 'sec', 3), slot('s4', 'db-lateral', 'iso', 3), slot('s5', 'leg-press', 'main', 4)] }] });
const adj = (rd, o) => { const p = mkPlan(); return E.adjustDay(p.days[0], 'gym', profile(), p, rd, o); };
const by = (out, id) => out.slots.find(s => s.id === id);
E.setWorkouts(() => []);

t('Keine Daten: Plan bleibt', () => {
  const o = adj(null); assert.equal(o.any, false); assert.deepEqual(o.slots.map(s => s.sets), [4, 3, 3, 3, 4]);
  const o2 = adj({ checkin: false, color: 'none', sore: {}, pain: [] }); assert.equal(o2.any, false);
});
t('4.52: Muskelkater leicht ändert nichts', () => {
  const o = adj({ checkin: true, color: 'green', sore: { ruecken: 1, brust: 1, vorn: 1, trizeps: 1 }, pain: [] });
  assert.equal(o.any, false); assert.deepEqual(o.slots.map(s => [s.sets, s._loadF]), [4, 3, 3, 3, 4].map(n => [n, undefined]));
});
t('4.52: Muskelkater mittel: 1 Satz weniger, Gewicht bleibt', () => {
  const o = adj({ checkin: true, color: 'green', sore: { brust: 2, vorn: 2 }, pain: [] });
  assert.equal(by(o, 's1').sets, 3); assert.equal(by(o, 's5').sets, 3); assert.ok(o.slots.every(s => !s._loadF && !s._noUp)); assert.equal(o.noUp, false); assert.match(by(o, 's1')._adj[0], /−1 Satz: Muskelkater mittel/);
  const p = mkPlan(); p.days[0].slots[0].sets = 2; assert.equal(E.adjustDay(p.days[0], 'gym', profile(), p, { checkin: true, color: 'green', sore: { brust: 2 }, pain: [] }).slots[0].sets, 2, 'nie unter 2 Sätze');
});
t('Muskelkater stark: Übung ersetzt (andere Gruppe) oder gestrichen', () => {
  const o = adj({ checkin: true, color: 'green', sore: { ruecken: 3 }, pain: [] });
  const s = by(o, 's2'); if (s) { const ex = D.byId[s.ex.gym]; assert.ok(!ex.prim.some(m => ['lats', 'upperback'].includes(m)), ex.name); assert.equal(s._from, 'lat-pulldown'); }
  else assert.ok(o.removed.some(r => r.ex.id === 'lat-pulldown'));
});
t('4.32: Latissimus und Trapez getrennt', () => {
  const p = mkPlan(); p.days[0].slots.push(slot('s6', 'seated-row', 'sec', 4), slot('s7', 'face-pull', 'iso', 3));
  const run = sore => E.adjustDay(p.days[0], 'gym', profile(), p, { checkin: true, color: 'green', sore, pain: [] });
  const tr = run({ trapez: 2 }); assert.equal(by(tr, 's2').sets, 3, 'Latziehen bleibt'); assert.equal(by(tr, 's6').sets, 3); assert.equal(by(tr, 's7').sets, 2); assert.match(by(tr, 's6')._adj[0], /Trapez/);
  const la = run({ lat: 2 }); assert.equal(by(la, 's2').sets, 2); assert.equal(by(la, 's7').sets, 3, 'Face Pull bleibt'); assert.equal(by(la, 's6').sets, 3);
  const st = run({ trapez: 3 }); assert.equal(by(st, 's2').ex.gym, 'lat-pulldown'); assert.ok(st.slots.every(s => !D.byId[s.ex.gym].prim.includes('upperback')));
  const old = run({ ruecken: 2 }); assert.deepEqual(['s2', 's6', 's7'].map(i => by(old, i).sets), [2, 3, 2], 'altes „ruecken“ zählt für beide');
  assert.deepEqual(E.splitSore({ sore: { ruecken: 1, lat: 3 } }).sore, { lat: 3, trapez: 1 });
});
t('Schmerz Schulter: keine Übung mit Schulterbelastung mehr', () => {
  const o = adj({ checkin: true, color: 'green', sore: {}, pain: [{ k: 'schulter', label: 'Schulter', inj: 'shoulder', lvl: 3 }] });
  for (const s of o.slots) assert.ok(!(D.byId[s.ex.gym].inj || []).includes('shoulder'), D.byId[s.ex.gym].name);
  assert.ok(o.changes.some(c => /Schmerz Schulter/.test(c.text)));
});
t('Schmerz leicht Schulter: Übung bleibt, −1 Satz, Gewicht −10 %, keine Steigerung (3.29)', () => {
  const base = adj({ checkin: true, color: 'green', sore: {}, pain: [] });
  const o = adj({ checkin: true, color: 'green', sore: {}, pain: [{ k: 'schulter', label: 'Schulter', inj: 'shoulder', lvl: 1 }] });
  assert.equal(o.slots.length, base.slots.length, 'keine Übung gestrichen');
  const hit = o.slots.filter(s => (D.byId[s.ex.gym].inj || []).includes('shoulder')); assert.ok(hit.length, 'Schulter-Übung bleibt');
  assert.ok(o.changes.some(c => /Schmerz leicht/.test(c.text) && c.kind === 'sets'), '−1 Satz');
  assert.ok(hit.some(s => s._loadF === 0.9 && s._noUp), 'Gewicht −10 %, keine Steigerung');
});
t('Schmerz ohne Stufe = kein Schmerz, es geht voll (3.29)', () => {
  const o = adj({ checkin: true, color: 'green', sore: {}, pain: [{ k: 'schulter', label: 'Schulter', inj: 'shoulder' }] });
  assert.equal(o.any, false);
});
t('Gestern Baseball ohne Beschwerden: keine Änderung (3.27.6)', () => {
  const o = adj({ checkin: true, color: 'green', sore: {}, pain: [], yesterdayBaseball: true });
  assert.ok(o.slots.some(s => s.ex.gym === 'ohp'), 'Schulterdrücken bleibt'); assert.equal(by(o, 's1').sets, 4, 'Bankdrücken bleibt 4');
  assert.ok(!o.changes.some(c => /Baseball/.test(c.text || '')), 'keine Baseball-Änderung');
});
t('Gestern Baseball + Muskelkater Unterarme: Drücken/Schulter −1, kein schweres Überkopf', () => {
  const o = adj({ checkin: true, color: 'green', sore: { griff: 1 }, pain: [], yesterdayBaseball: true });
  assert.ok(!o.slots.some(s => s.ex.gym === 'ohp'), 'Schulterdrücken weg');
  assert.equal(by(o, 's1').sets, 2, 'Bankdrücken 4 → 2'); assert.equal(by(o, 's5').sets, 4, 'Beine unverändert'); assert.equal(by(o, 's2').sets, 3, 'Ziehen unverändert');
});
t('Erholung rot: −30 % Volumen, keine Steigerung · 4.52: gelb bremst nicht mehr', () => {
  const o = adj({ checkin: false, color: 'red', recovery: 25, sore: {}, pain: [] });
  const tot = o.slots.reduce((a, s) => a + s.sets, 0); assert.equal(tot, Math.round(17 * 0.7)); assert.equal(o.noUp, true);
  const y = adj({ checkin: false, color: 'yellow', recovery: 50, sore: {}, pain: [] });
  assert.equal(y.slots.reduce((a, s) => a + s.sets, 0), 17); assert.equal(y.noUp, false); assert.equal(y.any, false);
});
t('Bestätigen: nur angenommene Änderungen', () => {
  const rd = { checkin: true, color: 'green', sore: { ruecken: 2, brust: 2 }, pain: [] };
  const all = adj(rd); assert.equal(all.changes.length, 2);
  const one = adj(rd, { only: new Set(['sore:s2']) }); assert.equal(by(one, 's1').sets, 4); assert.equal(by(one, 's2').sets, 2);
});

// ---------- Etappe A2: Progression, Volumen, Deload ----------
const daysAgo = k => iso(new Date(Date.now() - k * 864e5));
const H = (exId, w, reps, k, rir = 1) => ({ date: daysAgo(k), bw: 80, entry: { exId, rirT: 2, sets: [1, 2, 3].map(() => ({ w, reps, rir })) } });
t('Doppelprogression: Langhantel Oberkörper +2,5 kg, Wdh. unten', () => {
  const ex = D.byId['bench']; const presc = { sets: 3, rr: [6, 10], rir: 2, role: 'main' };
  const r = E.recommend(ex, presc, [], [H('bench', 60, 10, 10), H('bench', 60, 10, 3)], { profile: profile(), loc: 'gym' });
  assert.equal(r.w, 62.5); assert.equal(r.reps, 8, '4.51: so viele Wdh., wie bei Reserve 2 gehen – nicht stur die Untergrenze'); assert.deepEqual([r.up.from, r.up.to], [60, 62.5]);
});
t('Doppelprogression: Langhantel Unterkörper +5 kg', () => {
  const ex = D.byId['back-squat']; const presc = { sets: 3, rr: [6, 10], rir: 2, role: 'main' };
  const r = E.recommend(ex, presc, [], [H('back-squat', 80, 10, 10), H('back-squat', 80, 10, 3)], { profile: profile(), loc: 'gym' });
  assert.equal(r.w, 85); assert.equal(r.reps, 7);
});
t('Doppelprogression: nicht oben → gleiches Gewicht, +1 Wdh.', () => {
  const ex = D.byId['bench']; const presc = { sets: 3, rr: [6, 10], rir: 2, role: 'main' };
  const r = E.recommend(ex, presc, [], [H('bench', 60, 8, 10, 2), H('bench', 60, 8, 3, 2)], { profile: profile(), loc: 'gym' });
  assert.equal(r.w, 60); assert.equal(r.reps, 9); assert.ok(!r.up);
});
t('Keine Steigerung nennt den richtigen Grund · leichter Schmerz: −10 %', () => {
  const ex = D.byId['bench']; const hist = [H('bench', 60, 10, 10), H('bench', 60, 10, 3)];
  const r = E.recommend(ex, { sets: 3, rr: [6, 10], rir: 2, role: 'main', noUp: 'pain' }, [], hist, { profile: profile(), loc: 'gym' });
  assert.equal(r.w, 60); assert.ok(r.notes.some(n => /leichter Schmerz/.test(n)));
  const r2 = E.recommend(ex, { sets: 3, rr: [6, 10], rir: 2, role: 'main', loadF: 0.9 }, [], [H('bench', 60, 8, 10, 2), H('bench', 60, 8, 3, 2)], { profile: profile(), loc: 'gym' });
  assert.ok(r2.w <= 54 && r2.w >= 50, 'gerundet auf die Stufe darunter: ' + r2.w);
});
t('4.51: bewusst leichter Tag senkt das Gewicht nicht dauerhaft', () => {
  const ex = D.byId['bench']; const presc = { sets: 3, rr: [5, 10], rir: 2, role: 'main' }; const c = { profile: profile(), loc: 'gym' };
  const L = (w, reps, k) => { const h = H('bench', w, reps, k, 2); h.entry.rd = 1; return h; };
  const r = E.recommend(ex, presc, [], [H('bench', 80, 7, 14, 2), H('bench', 80, 7, 10, 2), L(70, 7, 3)], c); assert.equal(r.w, 80); assert.ok(r.reps >= 7);
  const r2 = E.recommend(ex, { ...presc, loadF: 0.9 }, [], [H('bench', 80, 7, 10, 2), L(70, 7, 3)], c); assert.ok(r2.w >= 70 && r2.w <= 72.5, 'zweimal −10 % addiert sich nicht: ' + r2.w);
  const r3 = E.recommend(ex, presc, [], [H('bench', 80, 7, 60, 2), L(70, 7, 3)], c); assert.ok(r3.w < 80, 'letzte normale Einheit zu lange her');
  const r4 = E.recommend(ex, presc, [], [H('bench', 80, 7, 10, 2), L(82.5, 8, 3)], c); assert.equal(r4.w, 82.5, 'leichter Tag war besser → zählt');
});
t('4.51: gelernte Reserve hebt nie über 2; Muskelkater am Helfer, Schmerz über die Bewegung', () => {
  const p = mkPlan(); p.learn = { rir: 1 }; const pr = E.prescription(p.days[0].slots[0], D.byId['bench'], profile(), p); assert.ok(pr.rir <= 2);
  assert.deepEqual([E.soreLvl(D.byId['bench'], { brust: 3 }).lvl, E.soreLvl(D.byId['bench'], { trizeps: 1 }).lvl], [3, 0]); assert.ok(E.soreLvl(D.byId['bench'], { trizeps: 3 }).help);
  assert.ok(E.painOf(D.byId['db-curl']).includes('elbow')); assert.ok(E.painOf(D.byId['db-lateral']).includes('shoulder'));
  assert.equal(E.restCap('iso', profile()), 150);
});
t('4.51: starker Muskelkater – kein „Wenig“-Muskel als Ersatz, gezeigte Entscheidung bleibt', () => {
  const p = mkPlan(); const pr = profile(); pr.settings = Object.assign({}, pr.settings, { lowM: ['quads', 'hams', 'glutes'] }); const day = p.days[0];
  const rd = { checkin: true, color: 'green', recovery: 80, sore: { brust: 3, lat: 3, trapez: 3 }, pain: [] }; const A = E.adjustDay(day, 'gym', pr, p, rd, { plans: [p] });
  for (const c of A.changes) if (c.kind === 'swap') assert.ok(!['quads', 'hams', 'glutes'].includes(D.byId[c.to].prim[0]), c.text);
  const fix = {}; for (const c of A.changes) if (c.kind === 'swap' || c.kind === 'drop') fix[c.id] = c.to || null; const drops = A.changes.filter(c => c.kind === 'drop').map(c => c.id);
  const B = E.adjustDay(day, 'gym', pr, p, rd, { plans: [p], only: new Set(drops), fix }); assert.ok(!B.changes.some(c => c.kind === 'swap'), 'aus „Streichen“ wird nie still ein Tausch');
});
t('Stillstand: 3 Einheiten ohne neuen Bestwert', () => {
  const ex = D.byId['bench'];
  assert.equal(E.stalled(ex, [H('bench', 60, 8, 30), H('bench', 60, 8, 20), H('bench', 60, 7, 10), H('bench', 60, 8, 3)], 80), true);
  assert.equal(E.stalled(ex, [H('bench', 60, 8, 30), H('bench', 60, 8, 20), H('bench', 60, 9, 10), H('bench', 60, 8, 3)], 80), false);
  assert.equal(E.stalled(ex, [H('bench', 60, 8, 20), H('bench', 60, 8, 3)], 80), false, 'zu wenig Verlauf');
});
t('Leichtere Woche: −40 % Sätze, Reserve 3; Start erst ab deloadFrom', () => {
  const p = mkPlan(); p.deloadUntil = daysAgo(-7); const ex = D.byId['bench'];
  const pr = E.prescription(p.days[0].slots[0], ex, profile(), p); assert.equal(pr.sets, Math.round(4 * 0.6)); assert.equal(pr.rir, 3); assert.equal(pr.deload, true);
  p.deloadFrom = daysAgo(-3); assert.equal(E.prescription(p.days[0].slots[0], ex, profile(), p).deload, false);
});
t('Sätze je Muskel: +1 bei 2 guten Wochen und steigender Leistung, −1 bei oft gelb/rot, Grenzen 10–20', () => {
  const p = mkPlan(); p.learn = { T: { chest: 13, lats: 20, upperback: 12 } };
  const ws = [0, 7, 14, 21].map((k, i) => ({ date: daysAgo(k + 1), loc: 'gym', bw: 80, exercises: [{ exId: 'bench', sets: [{ w: 60 + (3 - i) * 2.5, reps: 8, rir: 1 }] }, { exId: 'lat-pulldown', sets: [{ w: 50 + (3 - i) * 2.5, reps: 10, rir: 1 }] }] })).reverse();
  const good = { weeks: [{ good: true, bad: 0 }, { good: true, bad: 1 }] };
  const r = E.learnVolume(p, profile(), { workouts: ws, fw: good });
  assert.equal(r.T.chest, 13, '4.7: Fortschritt → Volumen bleibt'); assert.equal(r.T.lats, 20, 'Deckel 20'); assert.ok(!r.exp.chest, 'kein Experiment bei Fortschritt');
  const few = E.learnVolume(p, profile(), { workouts: ws, fw: { weeks: [{ good: false, bad: 5 }, { good: true, bad: 0 }] } }); assert.equal(few.T.chest, 13, '4.51: weit unter dem Ziel trainiert → nicht weiter senken');
  const wsV = ws.map(w => ({ ...w, exercises: w.exercises.map(e => ({ ...e, sets: Array.from({ length: 18 }, () => e.sets[0]) })) }));
  const bad = E.learnVolume(p, profile(), { workouts: wsV, fw: { weeks: [{ good: false, bad: 5 }, { good: true, bad: 0 }] } });
  assert.equal(bad.T.chest, 12); assert.ok(bad.T.upperback >= 10 && bad.T.upperback < 12, '4.13: schlechte Erholung darf unter 12 sinken, nie unter 10'); assert.ok(bad.low.upperback, 'als Erholungs-Senkung markiert');
  const back = E.learnVolume({ ...p, learn: Object.assign({}, p.learn, { T: Object.assign({}, (p.learn || {}).T, bad.T), low: bad.low }) }, profile(), { workouts: ws, fw: good }); assert.ok(back.T.upperback > bad.T.upperback && back.T.upperback <= 12, '4.13: Erholung gut → zurück Richtung 12');
  const none = E.learnVolume(p, profile(), { workouts: ws, fw: null }); assert.equal(none.T.chest, 13);
});

// ---------- 3.27: Steigerungstempo je Übung ----------
const HS = (exId, list) => list.map(([w, reps, k]) => H(exId, w, reps, k));
t('Tempo schnell: Steigerungen klappen, schnell wieder oben → doppelter Sprung', () => {
  const hist = HS('bench', [[50, 10, 40], [52.5, 8, 33], [52.5, 10, 26], [55, 8, 19], [55, 10, 12], [57.5, 8, 8], [57.5, 10, 3]]);
  const pg = E.progProfile(D.byId['bench'], hist, [6, 10], 80); assert.equal(pg.speed, 'fast', JSON.stringify(pg)); assert.equal(pg.ok, 3);
  const r = E.recommend(D.byId['bench'], { sets: 3, rr: [6, 10], rir: 2, role: 'main' }, [], hist, { profile: profile(), loc: 'gym' });
  assert.equal(r.w, 62.5, '+5 statt +2,5'); assert.equal(r.reps, 6); assert.match(r.notes.join(' '), /schnell/);
});
t('Tempo langsam: Steigerungen scheitern → erst 2× oben, dann mehr', () => {
  const hist = HS('bench', [[60, 10, 40], [62.5, 5, 33], [60, 9, 26], [60, 10, 19], [62.5, 5, 12], [60, 10, 3]]);
  const pg = E.progProfile(D.byId['bench'], hist, [6, 10], 80); assert.equal(pg.speed, 'slow', JSON.stringify(pg)); assert.equal(pg.fail, 2);
  const r = E.recommend(D.byId['bench'], { sets: 3, rr: [6, 10], rir: 2, role: 'main' }, [], hist, { profile: profile(), loc: 'gym' });
  assert.equal(r.w, 60, 'noch nicht steigern'); assert.equal(r.reps, 10); assert.match(r.notes.join(' '), /langsamer/);
  const r2 = E.recommend(D.byId['bench'], { sets: 3, rr: [6, 10], rir: 2, role: 'main' }, [], hist.concat(HS('bench', [[60, 10, 1]])), { profile: profile(), loc: 'gym' });
  assert.equal(r2.w, 62.5, 'zweimal oben → kleinste Stufe');
});
t('Tempo: zu wenig Verlauf = normal', () => {
  assert.equal(E.progProfile(D.byId['bench'], HS('bench', [[60, 8, 10], [60, 9, 3]]), [6, 10], 80).speed, 'normal');
});

t('Dropsatz/Myo-Reps zählt im Wochenvolumen 1,5 Sätze (3.28)', () => {
  const w = [{ date: '2026-11-24', exercises: [{ exId: 'cable-lateral', sets: [{ w: 5, reps: 12 }, { w: 5, reps: 12 }], tech: 'drop' }, { exId: 'cable-lateral', sets: [{ w: 5, reps: 12 }] }] }];
  const v = E.weeklyMuscleSets(w, '2026-11-23'); assert.equal(v.sdelt, 3.5);
});

t('Ziele je Muskel 10–20, abgerutschte Werte erholen sich, Waden weglassbar (3.31)', () => {
  const plan = { learn: { T: { chest: 4, biceps: 2, triceps: 25, calves: 10 } } };
  const T = E.volTargets({ answers: {}, settings: { effort: 'max' } }, plan);
  assert.equal(T.chest, 12, '4.11: Untergrenze 12'); assert.equal(T.biceps, 12); assert.equal(E.volTargets({ answers: {}, settings: { effort: 'max' } }, { learn: { T: { chest: 4 }, low: { chest: 1 } } }).chest, 10, '4.13: wegen Erholung gesenkt → mind. 10'); assert.equal(T.triceps, 20);
  assert.equal(E.volTargets({ answers: {}, settings: { effort: 'max', prioM: ['chest'] } }, plan).chest, 16, '4.11: Priorität je Muskel → 16'); assert.equal(E.volTargets({ answers: {}, settings: { effort: 'max', prioM: ['chest'] } }, {}).chest, 16, 'Priorität ohne Gelerntes 16'); assert.equal(T.calves, 0, 'Waden Standard aus');
  const T2 = E.volTargets({ answers: {}, settings: { skipM: [], effort: 'max' } }, plan); assert.equal(T2.calves, 12, 'Waden wieder an');
  const T3 = E.volTargets({ answers: {}, settings: { skipM: ['abs'] } }, plan); assert.equal(T3.abs, 0);
  const T4 = E.volTargets({ answers: {}, settings: { lowM: ['biceps', 'calves'], effort: 'max' } }, plan); assert.equal(T4.biceps, 6, '4.18: „Wenig“ = 6 Sätze'); assert.equal(T4.calves, 0, '„Nicht“ geht vor „Wenig“'); assert.equal(T4.chest >= 12, true);
});
t('Grundübung zweimal bis zum Versagen → heute 1 Wdh. weniger (3.31)', () => {
  const ex = D.byId['bench']; const presc = { role: 'main', rr: [6, 10], rir: 2, sets: 3, rest: 210 };
  const H = [{ date: '2026-11-20', entry: { sets: [{ w: 80, reps: 8, rir: 0 }, { w: 80, reps: 7, rir: 0 }] } }, { date: '2026-11-24', entry: { sets: [{ w: 80, reps: 8, rir: 0 }, { w: 80, reps: 7, rir: 1 }] } }];
  const prof = { answers: { goal: 'muscle' }, settings: {} };
  const a = E.recommend(ex, presc, [], H, { profile: prof, loc: 'gym' });
  const H2 = H.map(h => ({ date: h.date, entry: { sets: h.entry.sets.map(x => Object.assign({}, x, { rir: 2 })) } }));
  const b = E.recommend(ex, presc, [], H2, { profile: prof, loc: 'gym' });
  assert.ok(a.rirGuard, 'Schutz greift'); assert.ok(!b.rirGuard, 'mit Reserve kein Schutz');
});

t('1× pro Woche: je Muskel höchstens 10 (Maximal) bzw. 8 Sätze (80/20) (3.43/3.46)', () => {
  const T = E.volTargets({ answers: {}, settings: { freq: 1 } }, { learn: { T: { chest: 14 } } }); assert.equal(T.chest, 10);
  assert.equal(E.volTargets({ answers: {}, settings: { freq: 1, effort: 'eff' } }, { learn: { T: { chest: 14 } } }).chest, 8); assert.equal(T.calves, 0);
  assert.equal(E.volTargets({ answers: {}, settings: { freq: 2, effort: 'max' } }, { learn: { T: { chest: 14 } } }).chest, 14);
});
t('Gefühl und Alkohol in der Tagesanpassung (3.35)', () => {
  assert.equal(adj({ checkin: true, color: 'yellow', recovery: 50, sore: {}, pain: [], feel: 1 }).noUp, true, 'schlapp bremst auch bei gelb');
  assert.equal(adj({ checkin: true, color: 'green', recovery: 80, sore: {}, pain: [], feel: 1 }).noUp, true, 'schlapp bremst');
  const a = adj({ checkin: true, color: 'green', recovery: 80, sore: {}, pain: [], alc: true }); assert.equal(a.noUp, false, '4.52: Alkohol sperrt nicht'); assert.ok(a.banner.some(b => /Alkohol/.test(b)));
});

t('Trainingsfreie Woche = Erholung: Zyklus beginnt neu, keine zusätzliche leichtere Woche (3.39)', () => {
  const mon = E.startOfWeek(); const iso = off => E.todayISO(new Date(mon.getTime() + off * 864e5));
  const ws = [-35, -28, -21, -14].map(o => ({ date: iso(o + 1) })); // 4 trainierte Wochen, dann Woche −7 ohne Training
  E.setWorkouts(() => ws); const plan = { meso: { start: iso(-35), len: 5 } };
  assert.equal(E.mesoWeek(plan), 1, 'nach Ausfallwoche wieder Woche 1'); assert.equal(E.restedLately(plan), true);
    E.setWorkouts(() => ws.slice(1).concat([{ date: iso(-6) }])); assert.equal(E.mesoWeek(plan), 5, '4 Wochen am Stück trainiert → Woche 5');
    assert.equal(E.weekInfo(plan, {}).deload, false, '4.7: kein Kalender-Deload');
    assert.equal(E.weekInfo(Object.assign({ forceDeload: true }, plan), {}).deload, true, 'ausgelöster Deload gilt');
});

t('Leistung fällt 3× → heute nicht steigern, Hinweis (3.40)', () => {
  const ex = D.byId['bench']; const presc = { role: 'main', rr: [6, 10], rir: 2, sets: 3, rest: 210 }; const prof = { answers: { goal: 'muscle' }, settings: {} };
  const mkH = (ws, d0) => ws.map((w, i) => ({ date: E.todayISO(new Date(Date.now() - (d0 - i * 3) * 864e5)), bw: 85, entry: { sets: [0, 1, 2].map(() => ({ w, reps: 8, rir: 2 })) } }));
  const r = E.recommend(ex, presc, [], mkH([85, 80, 75], 12), { profile: prof, loc: 'gym' }); assert.equal(r.falling, true); assert.ok(r.w <= 75 + 1e-9, 'nicht schwerer als zuletzt: ' + r.w); assert.ok(r.notes.some(x => /fällt/.test(x)));
  const ok = E.recommend(ex, presc, [], mkH([75, 80, 85], 12), { profile: prof, loc: 'gym' }); assert.ok(!ok.falling);
});

t('Leistung fällt / Stillstand (4.63): nur weniger eingetragene Reserve bei gleichem Gewicht und gleichen Wdh. ist kein Abfall', () => {
  const ex = D.byId['bench']; const presc = { role: 'main', rr: [6, 10], rir: 2, sets: 3, rest: 180 }; const prof = { answers: { goal: 'muscle' }, settings: {} };
  const mk = rows => rows.map(([w, reps, rir], i) => ({ date: E.todayISO(new Date(Date.now() - (rows.length - i) * 4 * 864e5)), bw: 85, entry: { sets: [0, 1, 2].map(() => ({ w, reps, rir })) } }));
  const same = mk([[60, 8, 4], [60, 8, 2], [60, 8, 0]]);
  assert.equal(E.falling(ex, same, 85), false); assert.ok(!E.recommend(ex, presc, [], same, { profile: prof, loc: 'gym' }).falling);
  assert.equal(E.falling(ex, mk([[60, 10, 2], [60, 8, 2], [60, 6, 2]]), 85), true, 'weniger Wdh. zählt weiter');
  assert.equal(E.falling(ex, mk([[60, 8, 1], [60, 9, 0], [60, 10, 0]]), 85), false);
  assert.equal(E.stalled(ex, mk([[60, 8, 2], [60, 9, 0], [60, 9, 0], [60, 9, 0]]), 85), false, 'mehr Wdh. ist ein neuer Bestwert, auch wenn sie am Limit waren');
  const fall = mk([[85, 8, 2], [80, 8, 2], [75, 8, 2]]);
  const a = E.recommend(ex, presc, [], fall, { profile: prof, loc: 'gym' }); assert.ok(!a.notes.some(n => /Pause/.test(n)), 'ohne längere Pause kein Pausen-Satz');
  const b = E.recommend(ex, Object.assign({ restFall: 30 }, presc), [], fall, { profile: prof, loc: 'gym' }); assert.ok(b.notes.some(n => /30 s länger/.test(n)));
});

t('Fragen vor dem Training (4.49): lernen das Volumen, eine einzelne Antwort senkt nie', () => {
  const p = mkPlan(); p.learn = { T: { chest: 14, lats: 14 } };
  const ws = [15, 8, 1].map((k, i) => ({ id: 'w' + i, date: daysAgo(k), loc: 'gym', bw: 80, pl: [['bench', 4, 4], ['lat-pulldown', 4, 4]], exercises: ['bench', 'lat-pulldown'].map(exId => ({ exId, sets: Array.from({ length: 4 }, () => ({ w: 60, reps: 8, rir: 1 })) })) }));
  const A = (i, o) => ({ [daysAgo([9, 2, 0][i])]: Object.assign({ t: 1, d: daysAgo([9, 2, 0][i]), wid: 'w' + i, wd: ws[i].date }, o) });
  const run = (pre, fw) => E.learnVolume(p, Object.assign(profile(), { pre }), { workouts: ws, fw: fw || null });
  const long = { so: 'long', where: { brust: 3 } };
  assert.equal(run({}).T.chest, 14); assert.equal(run(A(0, long)).T.chest, 14, 'einmal lang → bleibt');
  const r = run(Object.assign(A(0, long), A(1, long))); assert.equal(r.T.chest, 13, 'zweimal lang → −1'); assert.equal(r.T.lats, 14, 'nur der betroffene Muskel');
  const V = (...a) => run(Object.assign({}, ...a.map((v, i) => A(i, { vol: v })))).T.chest;
  assert.equal(V('high2'), 14, 'einmal viel zu viel → bleibt'); assert.equal(V('high', 'high'), 14, 'zweimal etwas viel → bleibt'); assert.equal(V('high', 'high2'), 13, 'etwas + viel zu viel → −1'); assert.equal(V('high2', 'high2'), 13, 'nie mehr als −1'); assert.equal(V('high2', 'low'), 14, 'widersprüchlich → bleibt');
  const low = Object.assign(A(0, { vol: 'low', so: 'none' }), A(1, { vol: 'low2', so: 'none' }));
  assert.equal(run(low).T.chest, 15, 'zu wenig + Stillstand + keine schlechte Erholung → Test +1'); assert.equal(run(low, { rec7: 45, weeks: [] }).T.chest, 14, 'schlechte Erholung → bleibt');
  assert.equal(run({ [daysAgo(9)]: { skip: true, t: 1 }, [daysAgo(2)]: { skip: true, t: 1 } }).T.chest, 14, 'übersprungen zählt nicht');
  const td = E.todayISO(), rd = { color: 'green', recovery: 80, checkin: false, prev: true, sore: { brust: 2 }, pain: [], feel: null };
  const x = E.preReady(rd, { feel: 1, so: 'now', where: { lat: 4 }, pain: { knie: 1 } }, td); assert.deepEqual([x.feel, x.sore, x.pain[0].inj, x.checkin, x.prev, x.recovery], [1, { lat: 3 }, 'knee', true, false, 80]);
  assert.deepEqual(E.preReady(rd, { feel: 3 }, td).sore, { brust: 2 }, 'nicht beantwortet → Angabe von gestern bleibt'); assert.equal(E.preReady(rd, { skip: true }, td), rd);
  { const p1 = mkPlan(), d = p1.days[0], S0 = f5 => E.adjustDay(d, 'gym', profile(), p1, E.preReady(null, { feel: [0, 1, 1, 2, 3, 3][f5], feel5: f5 }, td)); const n = x => x.slots.reduce((a, s) => a + s.sets, 0), full = d.slots.reduce((a, s) => a + s.sets, 0);
    assert.ok(n(S0(1)) < full && S0(1).noUp && S0(1).slots.every(s => s.sets >= 2), 'sehr schlapp: weniger Sätze, nie unter 2'); assert.ok(n(S0(2)) === full && S0(2).noUp, 'schlapp: nur keine Steigerung'); for (const k of [3, 4, 5]) assert.ok(n(S0(k)) === full && !S0(k).noUp); }
  const m = { checkin: true, sore: { brust: 1 }, pain: [], feel: 2 }; assert.equal(E.preReady(m, { feel: 1, so: 'none' }, td), m, 'Morgen-Check von heute geht vor');
  assert.equal(E.preReady(Object.assign({}, m, { feel: 1 }), { feel: 1, feel5: 1, so: 'none', sent: true }, td).feel5, 1, 'feine Stufe bleibt, wenn Formwerk dieselbe Angabe hat');
});

t('Wochenfrage und Sätze-Lernen: alles geschafft → mehr, nicht geschafft/Muskelkater → weniger (3.42)', () => {
  const wk = E.todayISO(E.startOfWeek());
  assert.equal(E.freqOf({ settings: { freq: 2 }, weekN: { wk, n: 1 } }), 1, 'Antwort dieser Woche zuerst');
  assert.equal(E.freqOf({ settings: { freq: 2 }, weekN: { wk: '2000-01-03', n: 1 } }), 2, 'alte Antwort zählt nicht');
  const p = mkPlan(); p.learn = { T: { chest: 14 } };
  const mk = (ds) => [0, 7, 14].map((k, i) => ({ date: daysAgo(k + 1), loc: 'gym', bw: 80, pl: [['bench', 4, ds]], exercises: [{ exId: 'bench', sets: Array.from({ length: ds }, () => ({ w: 60 + (2 - i) * 2.5, reps: 8, rir: 1 })) }] })).reverse();
  const fw = { rec7: 70, weeks: [{ good: false, bad: 1 }, { good: true, bad: 0 }], sore: { brust: 1 }, soreN: { brust: 3 } };
  assert.equal(E.learnVolume(p, profile(), { workouts: mk(4), fw }).T.chest, 14, '4.7: alles geschafft + Fortschritt → bleibt');
  assert.equal(E.learnVolume(p, profile(), { workouts: mk(2), fw }).T.chest, 13, 'nur die Hälfte → −1');
  assert.equal(E.learnVolume(p, profile(), { workouts: mk(4), fw: Object.assign({}, fw, { sore: { brust: 3.2 } }) }).T.chest, 13, 'starker Muskelkater → −1');
  assert.equal(E.learnVolume(p, profile(), { workouts: mk(4), fw: Object.assign({}, fw, { sore: { brust: 2 } }) }).T.chest, 14, 'spürbarer Muskelkater → bleibt');
  { const so = Object.assign({}, fw, { sore: { brust: 3.2 } }); // 4.53: nur für ihn (soreSoft)
    assert.equal(E.learnVolume(p, profile(), { workouts: mk(4), fw: so, soreSoft: true }).T.chest, 14, '4.53: Muskelkater allein senkt nicht');
    assert.equal(E.learnVolume(p, profile(), { workouts: mk(2), fw: so, soreSoft: true }).T.chest, 13, '4.53: Muskelkater und Sätze liegen geblieben → −1'); }
});

t('Lernen nach Einheiten (4.10): 1×/Woche, Stillstand → Test +1 Satz; Ergebnis nach 3 Einheiten statt 3 Wochen', () => {
  const p = mkPlan(); p.learn = { T: { chest: 12 } };
  // 6 Einheiten, je 1 pro 10 Tage (älter als 42 Tage reicht das Fenster zurück), Leistung gleich, alles geschafft
  const ws = [0, 10, 20, 30, 40, 50].map(k => ({ date: daysAgo(k + 1), loc: 'gym', bw: 80, pl: [['bench', 4, 4]], exercises: [{ exId: 'bench', sets: Array.from({ length: 4 }, () => ({ w: 60, reps: 8, rir: 2 })) }] })).reverse();
  const fw = { rec7: 70, weeks: [{ good: true, bad: 0 }, { good: true, bad: 0 }] };
  const r = E.learnVolume(p, profile(), { workouts: ws, fw });
  assert.equal(r.T.chest, 13, 'Stillstand bei guter Erholung → Test +1'); assert.ok(r.exp.chest, 'Test läuft');
  // Test seit 12 Tagen, erst 2 Einheiten danach → läuft weiter
  const p2 = mkPlan(); p2.learn = { T: { chest: 13 }, exp: { chest: { from: 12, to: 13, start: daysAgo(12), base: 0 } } };
  const up = k => ({ date: daysAgo(k), loc: 'gym', bw: 80, pl: [['bench', 4, 4]], exercises: [{ exId: 'bench', sets: Array.from({ length: 4 }, () => ({ w: 60 + (12 - k) * 0.5, reps: 8, rir: 2 })) }] });
  const old = [40, 30, 20].map(k => ({ date: daysAgo(k), loc: 'gym', bw: 80, pl: [['bench', 4, 4]], exercises: [{ exId: 'bench', sets: Array.from({ length: 4 }, () => ({ w: 60, reps: 8, rir: 2 })) }] }));
  const a = E.learnVolume(p2, profile(), { workouts: old.concat([up(11), up(5)]), fw });
  assert.ok(a.exp.chest && /2 von 3/.test(a.why.chest), 'nach 2 Einheiten noch offen: ' + a.why.chest);
  const b = E.learnVolume(p2, profile(), { workouts: old.concat([up(11), up(5), up(1)]), fw });
  assert.ok(!b.exp.chest, 'nach 3 Einheiten ausgewertet: ' + b.why.chest); assert.equal(b.T.chest, 13, 'wirkt → bleibt'); assert.equal(b.ref.chest, 13);
  assert.equal(E.repRange('main', D.byId['bench'])[1], 10);
});

t('Standard Maximal (12–20, Schwerpunkt 16); 80/20 nur bei wenig Zeit oder eingestellt (3.46)', () => {
  const pr = { answers: { priority: ['Brust'] }, settings: {} }; const plan = { learn: { T: { chest: 18, lats: 16, quads: 10 } } };
  assert.equal(E.effortOf({}), 'max', 'Standard Maximal');
  const T0 = E.volTargets(pr, null); assert.equal(T0.chest, 16, 'Schwerpunkt 16'); assert.equal(T0.lats, 12, 'sonst 12');
  const T = E.volTargets(pr, plan); assert.equal(T.chest, 18, 'Gelerntes bleibt'); assert.equal(T.lats, 16);
  const Te = E.volTargets(Object.assign({}, pr, { settings: { effort: 'eff' } }), plan); assert.equal(Te.chest, 12, '80/20 Schwerpunkt 12'); assert.equal(Te.lats, 10); assert.equal(Te.quads, 10);
  const wk = E.todayISO(E.startOfWeek()); assert.equal(E.effortOf({ weekN: { wk, n: 2, lite: true } }), 'eff', 'Woche wenig Zeit');
  assert.equal(E.effortOf({ weekN: { wk: '2000-01-03', n: 2, lite: true } }), 'max', 'alte Woche zählt nicht');
  assert.equal(E.volTargets(pr, plan, false, { _eff: true }).lats, 10, 'Tag Knapp → 80/20');
  assert.equal(E.volTargets(Object.assign({}, pr, { settings: { freq: 1 } }), plan).lats, 10, '1×/Woche Maximal 10');
  assert.equal(E.volTargets(Object.assign({}, pr, { settings: { freq: 1 } }), plan).chest, 11, '1×/Woche Schwerpunkt 11');
});


t('Mini-Einheit: Brust + Bizeps, Rhythmus, Erholung, Wochenziel, Steigerung (3.48)', () => {
  const pr = () => ({ answers: { location: 'gym', goal: 'muscle', exp: 'some', intensity: 'hard', homeEq: ['db'], dbSetup: { count: 2 } }, favs: [], custom: [], settings: { effort: 'max', mini: { on: true } } });
  const today = E.todayISO(); const add = (n) => E.todayISO(new Date(Date.now() + n * 864e5));
  const mini = (date, exId, reps, n, w) => ({ id: 'mini-' + date + exId, date, ts: 1, mini: true, exercises: [{ exId, sets: Array.from({ length: n }, () => Object.assign({ rir: 2, reps }, w ? { w } : {})) }] });
  assert.equal(E.miniPlan({ answers: {}, settings: {} }, {}).on, false, 'aus');
  const a = E.miniPlan(pr(), { today });
  assert.ok(a.due, 'fällig'); assert.deepEqual(a.muscles, ['chest', 'biceps', 'sdelt']); assert.equal(a.items[0].sets, 2, 'erste Einheiten 2 Sätze'); assert.ok(a.items[1].reps > 0 && a.items.every(x => x.rir >= 2), 'Reserve'); assert.ok(['db-lateral', 'lean-lateral'].includes(a.items[2].exId) && a.items[2].sets <= 3, 'Seitheben');
  assert.ok(['pushup', 'decline-pushup'].includes(a.items[0].exId), 'Start-Variante'); assert.ok(a.minutes <= 10);
  assert.ok(a.items[1].exId === 'db-curl' || a.items[1].exId === 'incline-curl', 'erst klassischer Curl');
  const lg = E.miniPlan(pr(), { today, light: true }); const ch = lg.items.find(i => i.m === 'chest'), bl = lg.items.find(i => i.m === 'biceps');
  assert.ok(ch && ch.rir === 3 && ch.sets <= 2 && ch.reps <= a.items.find(i => i.m === 'chest').reps, 'Morgen Studio: Brust Reserve 3, höchstens 2 Sätze'); assert.ok(!bl || bl.rir === 2, 'Bizeps unverändert');
  const b = E.miniPlan(pr(), { today, minis: [mini(today, 'pushup', 15, 2)] }); assert.ok(b.done && !b.due, 'heute schon gemacht');
  const c = E.miniPlan(pr(), { today, minis: [mini(add(-1), 'pushup', 15, 2)] }); assert.ok(c.due && !c.muscles.includes('chest') && c.muscles.includes('biceps'), 'Brust jeden zweiten Tag, Bizeps täglich');
  const c2 = E.miniPlan(pr(), { today, minis: [mini(add(-1), 'pushup', 15, 2), mini(add(-1), 'db-curl', 12, 2), mini(add(-1), 'db-lateral', 15, 2)] }); assert.ok(c2.due && c2.muscles.join() === 'biceps', 'gestern alle: heute nur Bizeps');
  const sw = [{ date: add(-3), exercises: [{ exId: 'hammer-curl', sets: Array.from({ length: 3 }, () => ({ reps: 10, w: 14, rir: 2 })) }, { exId: 'db-lateral', sets: Array.from({ length: 3 }, () => ({ reps: 15, w: 8, rir: 2 })) }] }];
  const cw = E.miniPlan(pr(), { today, workouts: sw }); assert.ok(cw.items.find(i => i.m === 'biceps').w >= 12 && cw.items.find(i => i.m === 'sdelt').w >= 6, 'Gewicht wie im Studio');
  const c3 = E.miniPlan(pr(), { today, minis: [mini(today, 'db-curl', 12, 2)] }); assert.ok(c3.done, 'heute schon gemacht');
  assert.ok(E.miniPlan(pr(), { today, minis: [mini(add(-1), 'pushup', 15, 2)], force: true }).due, 'trotzdem jetzt');
  assert.ok(!E.miniPlan(pr(), { today, workouts: [{ date: today, exercises: [] }] }).due, 'Studio heute');
  { const y = E.miniPlan(pr(), { today, workouts: [{ date: add(-1), exercises: [] }] }); assert.ok(!y.due && /Gestern war Studio/.test(y.why), 'Tag nach dem Studio kein Mini (3.69)'); assert.ok(E.miniPlan(pr(), { today, workouts: [{ date: add(-2), exercises: [] }] }).due, 'zwei Tage nach Studio wieder Mini'); assert.ok(E.miniPlan(pr(), { today, workouts: [{ date: add(-1), exercises: [] }], force: true }).due, 'trotzdem jetzt'); }
  assert.ok(!E.miniPlan(pr(), { today, ready: { color: 'red' } }).due, 'rot'); assert.ok(!E.miniPlan(pr(), { today, ready: { sick: true } }).due, 'krank');
  const d = E.miniPlan(pr(), { today, ready: { sore: { brust: 3 } } }); assert.deepEqual(d.muscles, ['biceps', 'sdelt'], 'Muskelkater Brust → nur Bizeps und Seitheben');
  assert.ok(!E.miniPlan(pr(), { today, ready: { sore: { schultern: 3 } } }).muscles.includes('sdelt'), 'Muskelkater Schulter → kein Seitheben');
  assert.ok(!E.miniPlan(pr(), { today, ready: { yesterdayBaseball: true, sore: { schultern: 1 } } }).muscles.includes('sdelt'), 'Baseball gestern mit Beschwerden → kein Seitheben');
  const e = E.miniPlan(pr(), { today, ready: { pain: [{ inj: 'elbow', lvl: 1 }] } }); assert.ok(!e.items.some(i => i.exId === 'hammer-curl' && D.byId[i.exId].inj && D.byId[i.exId].inj.includes('elbow')));
  const yd = { date: add(-1), exercises: [{ exId: 'bench', sets: Array.from({ length: 8 }, () => ({ reps: 8, w: 60, rir: 2 })) }] };
  assert.ok(!E.miniPlan(pr(), { today, workouts: [yd] }).muscles.includes('chest'), 'gestern 8 Brustsätze → Brust heute nicht');
  const full = { date: today, exercises: [{ exId: 'bench', sets: Array.from({ length: 20 }, () => ({ reps: 8, w: 60, rir: 2 })) }] };
  const f = E.miniPlan(pr(), { today, workouts: [full], force: true }); assert.ok(!f.muscles.includes('chest'), 'Wochenziel Brust erreicht (Studio zählt mit)');
  const g = E.miniPlan(pr(), { today, minis: [mini(add(-2), 'pushup', 20, 3), mini(add(-4), 'db-curl', 12, 3, 10), mini(add(-6), 'pushup', 20, 3)] });
  assert.ok(g.items[0].exId !== 'pushup' && D.byId[g.items[0].exId].rank > 2, 'alle Sätze oben → schwerere Variante'); assert.equal(g.items[0].sets, 3, 'ab der 4. Einheit 3 Sätze');
  const h = E.miniPlan(pr(), { today, minis: [mini(add(-2), 'hammer-curl', 12, 3, 10), mini(add(-4), 'db-curl', 12, 3, 10)] }); const bi = h.items.find(i => i.m === 'biceps');
  assert.equal(bi.exId, 'db-curl', 'Curls wechseln ab: Hammer → klassisch'); 
  const i = E.miniPlan(Object.assign(pr(), { settings: { effort: 'max', mini: { on: true, sets: 4 } } }), { today }); assert.ok(i.items.every(x => x.sets <= 4) && i.items[0].sets === 4, 'eigene Satzzahl');
});

t('Lücken im Wochenplan: Muskel unter 60 % → passende Übung, nie doppelt, Tag mit den wenigsten Sätzen (3.64)', () => {
  const prof = { answers: { location: 'gym', goal: 'muscle', exp: 'some', intensity: 'hard', days: 3 }, favs: [], custom: [], settings: { effort: 'max' } };
  const pl = E.buildPlan(prof); prof.plans = [pl]; prof.plan = pl; prof.planId = pl.id;
  // Beine komplett aus dem Plan nehmen
  for (const d of pl.days) d.slots = d.slots.filter(sl => { const ex = D.byId[sl.ex.gym]; return !(ex && ['quads', 'hams', 'glutes'].includes(ex.prim[0])); });
  const g = E.planGaps(pl, prof, 'gym', 5); assert.ok(g.length > 0, 'Lücken erkannt');
  const used = new Set(pl.days.flatMap(d => d.slots.map(sl => sl.ex.gym)));
  for (const x of g) { const e = D.byId[x.exId]; assert.ok(e.prim[0] === x.m && !used.has(x.exId) && x.have < x.target * 0.6 && x.sets >= 2 && x.sets <= 4, 'passende neue Übung für ' + x.m); }
  assert.ok(g.some(x => ['quads', 'hams', 'glutes'].includes(x.m)), 'Beine fehlen → Vorschlag');
  prof.gapNo = {}; for (const x of g) prof.gapNo[x.m] = E.todayISO(new Date(Date.now() + 5 * 864e5)); assert.equal(E.planGaps(pl, prof, 'gym', 5).length, 0, 'ausgeblendet für 14 Tage');
});

t('Lücken: keine fast gleiche Übung an denselben Tag (4.12.1)', () => {
  const prof = { answers: { location: 'gym', goal: 'muscle', exp: 'some', intensity: 'hard', days: 2 }, favs: [], custom: [], settings: { effort: 'max' } };
  const pl = E.buildPlan(prof); prof.plans = [pl]; prof.plan = pl; prof.planId = pl.id;
  // Beinbeuger nur als Beincurl (2 Sätze) an jedem Tag → Lücke beim Beinbeuger, Vorschlag soll eine andere Bewegung sein
  const curl = D.list.find(e => e.prim[0] === 'hams' && e.pat !== 'hinge' && (e.eq || []).includes('mach'));
  for (const d of pl.days) { d.slots = d.slots.filter(sl => { const ex = D.byId[sl.ex.gym]; return !(ex && (ex.prim.includes('hams') || (ex.sec || []).includes('hams'))); }); d.slots.push({ id: 'c' + d.id, p: [curl.pat], r: 'iso', sets: 2, ex: { gym: curl.id } }); }
  const g = E.planGaps(pl, prof, 'gym', 30).find(x => x.m === 'hams'); assert.ok(g, 'Lücke Beinbeuger');
  assert.notEqual(D.byId[g.exId].pat, curl.pat, 'andere Bewegung als der vorhandene ' + curl.name + ': ' + g.exId);
});

t('Tag B passend zu Tag A (3.66)', () => {
  const p = mkPlan(); const pr = profile(); pr.favs = ['bench'];
  const r = E.complementDay(p, pr, 'gym', 0); assert.ok(r && r.slots.length >= 3, 'Vorschlag');
  const ids = r.slots.map(s => s.ex.gym); assert.equal(new Set(ids).size, ids.length, 'keine doppelte Übung');
  assert.ok(!ids.includes('bench'), 'Favorit von Tag A nicht noch einmal (Abwechslung)');
  assert.ok(r.total <= 22 && r.total >= 6, 'Sätze im Rahmen');
  assert.ok(r.slots.some(s => ['quads', 'hams', 'glutes'].includes(D.byId[s.ex.gym].prim[0])), 'Beine dabei, wenn Tag A keine hat');
  assert.equal(r.slots[0].r, 'main'); r.covered.forEach(c => assert.ok(c.b <= 11, 'je Muskel ≤ 11'));
});
t('Satz unter dem Wdh.-Bereich: Rest etwas leichter (3.66)', () => {
  const ex = D.byId['bench']; const pr = profile(); const d0 = iso(new Date(Date.now() - 4 * 864e5));
  const hist = [{ date: d0, entry: { exId: 'bench', sets: [{ w: 80, reps: 8, rir: 1 }, { w: 80, reps: 7, rir: 1 }], rirT: 1 } }];
  const presc = { rr: [6, 10], rir: 1, sets: 4, role: 'main' };
  const r = E.recommend(ex, presc, [{ done: true, w: 80, reps: 8, rir: 1 }, { done: true, w: 80, reps: 4, rir: 1 }], hist, { profile: pr, loc: 'gym' });
  assert.ok(r.w < 80 && r.w >= 72, 'höchstens −10 %: ' + r.w); assert.ok(r.reps >= 6);
  const ok = E.recommend(ex, presc, [{ done: true, w: 80, reps: 8, rir: 1 }, { done: true, w: 80, reps: 7, rir: 1 }], hist, { profile: pr, loc: 'gym' });
  assert.equal(ok.w, 80, 'im Bereich: Gewicht bleibt');
});


// ---------- 4.7: Deload nur bei Bedarf, Volumen als Experiment, effektive Sätze, Pausen-Deckel ----------
t('deloadCheck: ohne Belastung nie, mit Belastung + 2 Zeichen ab Woche 5, Sicherheitsnetz Woche 9', () => {
  const base = { w: 6, sessions28: 3, effSets28: 60, stalledN: 3, fallingN: 1, fwCount: 2 };
  const a = E.deloadCheck(base); assert.equal(a.need, false, 'Woche 6 ohne Belastung'); assert.equal(a.low, true);
  const b = E.deloadCheck(Object.assign({}, base, { sessions28: 8, effSets28: 200 })); assert.equal(b.need, true); assert.ok(b.why.length >= 2);
  assert.equal(E.deloadCheck(Object.assign({}, base, { sessions28: 8, effSets28: 200, w: 3 })).need, false, 'vor Woche 4 nie');
  assert.equal(E.deloadCheck({ w: 5, sessions28: 8, effSets28: 200, stalledN: 2, fallingN: 0, fwCount: 0 }).need, false, 'nur 1 Punkt');
  assert.equal(E.deloadCheck({ w: 4, sessions28: 8, effSets28: 200, stalledN: 2, fallingN: 1, fwCount: 0 }).need, false, 'Woche 4 braucht 3 Punkte');
  assert.equal(E.deloadCheck({ w: 4, sessions28: 8, effSets28: 200, stalledN: 2, fallingN: 1, r0Sets: 8, r0Total: 12 }).need, true);
  const n = E.deloadCheck({ w: 10, sessions28: 8, effSets28: 200, stalledN: 0, fallingN: 1 }); assert.equal(n.need, true); assert.match(n.why.join(' '), /9 harte Wochen/);
  assert.equal(E.deloadCheck({ w: 10, sessions28: 8, effSets28: 200 }).need, false, 'Netz nur mit Ermüdungszeichen');
  assert.equal(E.deloadCheck({ w: 9, sessions28: 2, effSets28: 200 }).need, false, 'auch das Netz braucht Belastung');
});
t('Effektive Sätze: Reserve 5 zählt nicht, Reserve 4 halb', () => {
  const mk = rirs => [{ date: daysAgo(1), exercises: [{ exId: 'bench', sets: rirs.map(r => ({ w: 60, reps: 8, rir: r })) }] }];
  const since = daysAgo(7);
  assert.equal(E.weeklyMuscleSets(mk([1, 2, 3]), since).chest, 3);
  assert.equal(E.weeklyMuscleSets(mk([1, 4, 5, 6]), since).chest, 1.5);
  assert.equal(E.weeklyMuscleSets(mk([undefined, 2]), since).chest, 2, 'fehlende Reserve = voll');
});
t('Volumen-Experiment: Stillstand → +1 Satz; ohne Wirkung → zurück; mit Wirkung → bleibt', () => {
  const p = mkPlan(); p.learn = { T: { chest: 14 } };
  const mk = (ds, dw) => ds.map((k, i) => ({ date: daysAgo(k), loc: 'gym', bw: 80, pl: [['bench', 3, 3]], exercises: [{ exId: 'bench', sets: [{ w: 60 + (dw ? dw[i] : 0), reps: 8, rir: 1 }, { w: 60, reps: 8, rir: 2 }, { w: 60, reps: 8, rir: 2 }] }] }));
  const flat = mk([28, 21, 14, 7, 1]); const good = { rec7: 70, weeks: [{ good: true, bad: 0 }, { good: true, bad: 0 }] };
  const r = E.learnVolume(p, profile(), { workouts: flat, fw: good });
  assert.equal(r.T.chest, 15, 'Stillstand + gute Erholung → +1'); assert.ok(r.exp.chest && r.exp.chest.from === 14 && r.exp.chest.to === 15);
  assert.equal(E.learnVolume(p, profile(), { workouts: flat, fw: { rec7: 40, weeks: [{ good: false, bad: 1 }, { good: true, bad: 0 }] } }).T.chest, 14, 'schlechte Erholung → kein Experiment');
  // Nachkontrolle: Experiment vor 25 Tagen gestartet
  const p2 = mkPlan(); p2.learn = { T: { chest: 13 }, exp: { chest: { from: 12, to: 13, start: daysAgo(25), base: 0 } } };
  const none = E.learnVolume(p2, profile(), { workouts: flat, fw: good }); assert.equal(none.T.chest, 12, 'ohne Wirkung zurück'); assert.match(none.why.chest, /zurück auf 12/); assert.ok(!none.exp.chest);
  const up = mk([25, 20, 14, 7, 1], [0, 2.5, 5, 7.5, 10]); const keep = E.learnVolume(p2, profile(), { workouts: up, fw: good });
  assert.equal(keep.T.chest, 13, 'mit Wirkung bleibt'); assert.equal(keep.ref.chest, 13);
  const p3 = mkPlan(); p3.learn = { T: { chest: 13 }, exp: { chest: { from: 12, to: 13, start: daysAgo(5), base: 0 } } };
  assert.equal(E.learnVolume(p3, profile(), { workouts: flat, fw: good }).T.chest, 13, 'zu früh → Test läuft weiter');
});
t('Untergrenze je Training: Brust/Rücken/Beine 3, nie mehr als geplant, starker Muskelkater bleibt geschützt (4.12)', () => {
  const X = id => D.byId[id]; const it = (slotId, id, sets, role) => ({ slotId, ex: X(id), sets, role });
  const planItems = [it('a', 'bench', 4, 'main'), it('b', 'lat-pulldown', 3, 'sec'), it('c', 'leg-press', 3, 'main'), it('d', 'db-curl', 3, 'iso'), it('e', 'cable-fly', 2, 'iso')];
  const planned = { a: 4, b: 3, c: 3, d: 3, e: 2 };
  const items = [it('a', 'bench', 2, 'main'), it('b', 'lat-pulldown', 1, 'sec'), it('c', 'leg-press', 1, 'main'), it('d', 'db-curl', 1, 'iso')];
  const pool = [{ slotId: 'e', ex: X('cable-fly'), item: () => it('e', 'cable-fly', 2, 'iso') }];
  E.sessionFloor(items, { planned, planItems, pool, prio: new Set(['chest']) });
  const g = id => items.find(x => x.ex.id === id).sets;
  assert.ok(g('bench') >= 3, 'Brust ≥ 3'); assert.equal(g('lat-pulldown'), 3, 'Rücken 3 (nie über Plan)'); assert.equal(g('leg-press'), 3, 'Beine 3'); assert.equal(g('db-curl'), 2, 'Bizeps 2');
  const it2 = [it('a', 'bench', 1, 'main'), it('b', 'lat-pulldown', 1, 'sec')];
  E.sessionFloor(it2, { planned, planItems, block: new Set(['chest']) });
  assert.equal(it2[0].sets, 1, 'starker Muskelkater Brust → bleibt'); assert.equal(it2[1].sets, 3);
  const it3 = [it('a', 'bench', 1, 'main')]; E.sessionFloor(it3, { planned, planItems, sick: true }); assert.equal(it3[0].sets, 1, 'krank → nichts erzwingen');
});
t('Pausen-Deckel einstellbar (2:30 bis 5:00, Standard 3:30)', () => {
  assert.equal(E.restMax({}), 210); assert.equal(E.restMax({ settings: { restMax: 240 } }), 240); assert.equal(E.restMax({ settings: { restMax: 999 } }), 210);
  for (const v of [150, 165, 225, 300]) assert.equal(E.restMax({ settings: { restMax: v } }), v); for (const v of [149, 0, -5, 301, NaN, Infinity, '300', null, [300]]) assert.equal(E.restMax({ settings: { restMax: v } }), 210, 'ungültig → Standard: ' + v); // 4.65: nie unter 2:30
  for (const cap of [150, 180, 210, 240, 300]) for (const id of ['bench', 'leg-press', 'machine-high-row', 'db-curl']) { const ex = D.byId[id], pf = g => ({ answers: { goal: g }, settings: { restMax: cap } }); for (const g of ['muscle', 'strength']) { const r = E.prescription({ id: 's', sets: 3, r: ex.role === 'i' ? 'iso' : 'main' }, ex, pf(g)).rest, std = E.prescription({ id: 's', sets: 3, r: ex.role === 'i' ? 'iso' : 'main' }, ex, { answers: { goal: g } }).rest; assert.ok(r <= Math.min(cap, 240), id + ' ' + cap + ' → ' + r); if (g === 'muscle' && cap >= 210) assert.equal(r, std, 'höherer Deckel macht Pausen nicht von selbst länger'); } }
  assert.equal(E.prescription({ id: 's', sets: 3, r: 'main', rest: 270, restOk: true }, D.byId.bench, { answers: {}, settings: { restMax: 150 } }).rest, 270, 'bewusst länger gewählt bleibt');
  assert.equal(E.defaultRest('main', 'strength', 240), 240); assert.equal(E.defaultRest('main', 'strength', 300), 240); assert.equal(E.defaultRest('main', 'strength'), 210);
});
t('KH-Seitheben 10–20 Wdh.', () => { assert.deepEqual(D.byId['db-lateral'].rr, [10, 20]); assert.deepEqual(D.byId['db-lateral-seated'].rr, [10, 20]); });


// ---------- 4.8: Plateau-Leiter ----------
t('Plateau-Leiter: Stufen nur mit neuen Einheiten, Bestwert → 0, skip ändert nichts', () => {
  const T = '2026-12-18'; let c = null;
  c = E.plateauStep(c, { stalled: true, sessions28: 2, today: T }); assert.equal(c, null, 'zu wenig Training');
  c = E.plateauStep(c, { stalled: true, sessions28: 4, today: T }); assert.equal(c.stage, 1);
  assert.equal(E.plateauStep(c, { stalled: true, sessions28: 4, sessionsSince: 2, today: T }).stage, 1, 'erst nach 3 neuen Einheiten');
  c = E.plateauStep(c, { stalled: true, sessions28: 4, sessionsSince: 3, today: T }); assert.equal(c.stage, 2);
  assert.equal(E.plateauStep(c, { stalled: true, sessions28: 4, sessionsSince: 3, skip: true, today: T }).stage, 2, 'skip');
  c = E.plateauStep(c, { stalled: true, sessions28: 4, sessionsSince: 3, today: T }); assert.equal(c.stage, 3);
  assert.equal(E.plateauStep(c, { stalled: true, sessions28: 4, sessionsSince: 9, today: T }).stage, 3, 'nicht über 3');
  assert.equal(E.plateauStep(c, { stalled: false, sessions28: 4, today: T }).stage, 0, 'neuer Bestwert → 0');
});
t('Plateau: Wdh.-Bereich wechselt hin und zurück', () => {
  assert.deepEqual(E.plateauRR('main', [6, 10]), [5, 8]); assert.deepEqual(E.plateauRR('main', [5, 8]), [6, 10]);
  assert.deepEqual(E.plateauRR('sec', [8, 12]), [6, 10]); assert.deepEqual(E.plateauRR('sec', [6, 10]), [8, 12]);
  assert.deepEqual(E.plateauRR('iso', [6, 14]), [6, 10]); assert.deepEqual(E.plateauRR('iso', [6, 10]), [8, 14]);
  assert.deepEqual(E.plateauRR('iso', [8, 16], { prim: ['sdelt'] }), [6, 10]); assert.deepEqual(E.plateauRR('iso', [6, 10], { prim: ['sdelt'] }), [8, 16]);
});
t('Wdh.-Bereiche nach Nutzervorgabe (4.10)', () => {
  const P = { answers: {}, settings: {} }; const mk = (r, ex, extra) => Object.assign({ id: 's', r, sets: 3, ex: { gym: ex.id } }, extra || {});
  const first = f => D.list.find(f);
  const main = first(e => e.kind === 'load' && e.role === 'c'), sec = first(e => e.kind === 'load' && e.role === 'c'), iso = first(e => e.kind === 'load' && e.role === 'i' && (e.prim || [])[0] !== 'sdelt'), side = first(e => e.kind === 'load' && e.role === 'i' && (e.prim || [])[0] === 'sdelt'), bw = first(e => e.kind === 'bw' && (e.role === 'i' || e.role === 'c'));
  assert.deepEqual(E.prescription(mk('main', main), main, P, {}).rr, [5, 10]);
  assert.deepEqual(E.prescription(mk('sec', sec), sec, P, {}).rr, [6, 12]);
  assert.deepEqual(E.prescription(mk('iso', iso), iso, P, {}).rr, [6, 14]);
  assert.deepEqual(E.prescription(mk('iso', side), side, P, {}).rr, [8, 16]);
  assert.deepEqual(E.prescription(mk('main', main, { custRR: [3, 5] }), main, P, {}).rr, [3, 5], 'custRR gewinnt');
  if (bw) assert.deepEqual(E.prescription(mk('iso', bw), bw, P, {}).rr, bw.rr || [8, 12], 'Körpergewicht unverändert');
  const Q = x => Object.assign({}, P, { exRR: { [iso.id]: x } }); const sl = mk('iso', iso, { custRR: [6, 15] }); // 4.54: Bereich je Übung geht vor dem Bereich am Plan-Platz
  assert.deepEqual(E.prescription(sl, iso, Q([6, 12]), {}).rr, [6, 12], 'exRR gewinnt'); assert.deepEqual(E.prescription(null, iso, Q([6, 12]), {}).rr, [6, 12], 'exRR auch ohne Plan-Platz');
  assert.deepEqual(E.prescription(sl, iso, Q('std'), {}).rr, [6, 14], 'std = Standard'); assert.deepEqual(E.prescription(sl, iso, P, {}).rr, [6, 15], 'ohne exRR wie bisher');
});


// ---------- 4.9: Gewicht sinkt schnell + Kraft fällt ----------
t('Gewichtstrend und Defizit-Hinweis', () => {
  const T = E.todayISO(); const log = (k, per) => Array.from({ length: 8 }, (_, i) => ({ d: E.todayISO(new Date(Date.now() - (28 - i * 4) * 864e5)), kg: 90 - i * per * k }));
  const fast = log(1, 0.5); // ≈ −0,5 kg je 4 Tage ≈ −0,97 %/Woche
  assert.ok(E.bwTrendPct(fast, T) < -0.5, 'Trend ' + E.bwTrendPct(fast, T));
  assert.equal(E.cutWarn(fast, 2, T) !== null, true); assert.equal(E.cutWarn(fast, 1, T), null, 'nur 1 Grundübung schwach');
  assert.equal(E.cutWarn(log(1, 0.1), 3, T), null, 'langsam (−0,2 %/Woche) ist gewollt');
  assert.equal(E.bwTrendPct(fast.slice(-3), T), null, 'zu wenig Einträge');
});


t('Pausen je Übung (4.15): Startwerte, alte Standardwerte ersetzt, eigene bleiben', () => {
  const ex = id => E.allExercises({}).find(x => x.id === id) || require('vm') && null;
  const get = id => (global.window.EXDB.byId[id]);
  const bb = get('bench-press') || get('bb-bench'), lat = get('lat-pulldown'), curl = get('db-curl'), lat2 = get('db-lateral');
  assert.ok(lat && curl && lat2, 'Übungen vorhanden');
  assert.equal(E.restFor('sec', lat, 'muscle'), 135, 'Latziehen Maschine 2:15');
  assert.equal(E.restFor('iso', curl, 'muscle'), 90, 'Curl 1:30');
  assert.equal(E.restFor('core', curl, 'muscle'), 60);
  if (bb) assert.equal(E.restFor('main', bb, 'muscle'), 210, 'Langhantel 3:30');
  const pr = { answers: { goal: 'muscle' }, settings: {} };
  const p1 = E.prescription({ id: 'x', r: 'sec', sets: 3, rest: 165, ex: {} }, lat, pr, null);
  assert.equal(p1.rest, 135, 'alter Standard 2:45 → 2:15');
  const p2 = E.prescription({ id: 'x', r: 'sec', sets: 3, rest: 200, ex: {} }, lat, pr, null);
  assert.equal(p2.rest, 200, 'selbst gesetzte Pause bleibt');
  assert.equal(E.restMin('main'), 150, 'Grundübung nie unter 2:30');
});

t('Ausgeschalteter Tag zählt nicht, aktive kommen öfter dran (4.17)', () => {
  const p = mkPlan(); if (p.days.length < 2) return; const pr = profile(); pr.settings.freq = 2;
  const full = E.planVolume(p, pr, 'gym'); p.days.forEach((d, i) => { d.off = i > 0; });
  const one = E.planVolume(p, pr, 'gym');
  for (const m in full.week) assert.equal(one.week[m], full.perDay[0][m] * Math.max(1, E.freqOf(pr)));
  const before = JSON.stringify(p.days.slice(1)); E.balancePlan(p, pr); assert.equal(JSON.stringify(p.days.slice(1)), before, 'ausgeschaltete Tage bleiben unverändert');
});

/* ---- 4.19 Plateau-Finder (erfundene Daten) ---- */
const isoD = n => { const d = new Date('2026-06-01T12:00:00'); d.setDate(d.getDate() + n); return E.todayISO(d); };
const W = (day, w, reps, o) => { o = o || {}; const sets = (Array.isArray(reps) ? reps : [reps, reps, reps]).map(r => ({ w, reps: r, rir: 1 })); return { id: 'w' + day, date: isoD(day), ts: day, flags: o.flags || {}, exercises: [{ exId: o.ex || 'bench', rr: [5, 10], rirT: o.rirT == null ? 1 : o.rirT, rd: o.rd, sets }] }; };
const bench = D.byId['bench']; const PF = (w, last) => E.plateauFind(bench, w, 80, isoD(last));
t('Plateau: 3 vergleichbare Einheiten ohne Steigerung werden erkannt', () => {
  const p = PF([W(0, 60, 8), W(5, 62.5, 8), W(10, 62.5, 8), W(15, 62.5, 8), W(20, 62.5, 7)], 21);
  assert.ok(p); assert.equal(p.best.w, 62.5); assert.deepEqual(p.dates, [isoD(10), isoD(15), isoD(20)]);
  assert.equal(PF([W(0, 60, 8), W(5, 62.5, 8), W(10, 62.5, 8), W(15, 62.5, 8)], 16), null, 'erst 2 ohne Steigerung');
  assert.equal(PF([W(0, 60, 8), W(5, 62.5, 8), W(10, 62.5, 8), W(15, 62.5, 8), W(20, 62.5, 9)], 21), null, 'mehr Wdh. = Steigerung');
  assert.equal(PF([W(0, 62.5, 8), W(5, 62.5, 8), W(10, 62.5, 8), W(15, 65, 5)], 16), null, 'mehr Gewicht im Bereich = Steigerung');
});
t('Plateau: leichte, reduzierte, abgebrochene Einheiten und die ersten nach einer Pause zählen nicht', () => {
  const base = [W(0, 60, 8), W(5, 62.5, 8), W(10, 62.5, 8), W(15, 62.5, 8)];
  for (const k of ['deload', 'reduced', 'aborted', 'reentry']) assert.equal(PF(base.concat(W(20, 62.5, 6, { flags: { [k]: 1 } })), 21), null, k);
  assert.equal(PF(base.concat(W(20, 55, 8, { rd: 1 })), 21), null, 'Übung reduziert');
  assert.equal(PF(base.concat(W(30, 62.5, 7), W(35, 62.5, 7)), 36), null, 'zwei nach der Pause');
  assert.ok(PF(base.concat(W(30, 62.5, 7), W(35, 62.5, 7), W(40, 62.5, 7)), 41), 'die dritte zählt wieder');
  const old = base.concat(W(20, 62.5, 5)).map((w, i) => { const c = JSON.parse(JSON.stringify(w)); delete c.flags; if (i === 4) c.exercises = [0, 1].map(() => Object.assign({}, c.exercises[0], { rirT: 3 })); return c; });
  assert.equal(PF(old, 21), null, 'alte leichtere Woche ohne Merker wird geschätzt');
});
t('Plateau: Körpergewicht zählt Wdh. und Zusatzgewicht', () => {
  const pu = D.byId['pullup']; const w = (l) => l.map(([d, kg, r]) => W(d, kg, r, { ex: 'pullup' })); const f = l => E.plateauFind(pu, w(l), 80, isoD(l[l.length - 1][0]));
  assert.ok(f([[0, 0, 8], [5, 0, 8], [10, 0, 8], [15, 0, 7]])); assert.equal(f([[0, 0, 8], [5, 0, 8], [10, 0, 8], [15, 0, 9]]), null); assert.equal(f([[0, 0, 8], [5, 0, 8], [10, 0, 8], [15, 5, 8]]), null);
});
t('Plateau: Gründe in fester Reihenfolge mit echten Zahlen', () => {
  const near = PF([W(0, 62.5, 8), W(5, 62.5, 8), W(10, 62.5, 8), W(15, 62.5, 8)], 16);
  const far = PF([W(0, 62.5, 8), W(9, 62.5, 8), W(18, 62.5, 8), W(27, 62.5, 8)], 28); const day = {}; for (let i = -30; i < 30; i++) day[isoD(i)] = { rec: 70, sleep: 7.5 };
  assert.equal(E.plateauReason(near, { day, sets: 12, target: 12 }).cause, 'none'); assert.equal(E.plateauReason(far, { day, sets: 12, target: 12 }).cause, 'none', '9 Tage Abstand ist ok');
  assert.equal(E.plateauReason(near, { day, sets: 6, target: 12 }).cause, 'sets');
  const bad = Object.assign({}, day, { [isoD(5)]: { rec: 70, sleep: 6 }, [isoD(10)]: { rec: 70, sleep: 6 } }); const r = E.plateauReason(near, { day: bad, sets: 6, target: 12 }); assert.equal(r.cause, 'rec'); assert.equal(r.usual, 7.5); assert.equal(r.val, 6.5);
  assert.equal(E.plateauReason(near, { day: { [isoD(5)]: { sleep: 3 }, [isoD(10)]: { sleep: 3 } }, sets: 12, target: 12 }).cause, 'none', 'zu wenig Schlafdaten: nichts behaupten');
  assert.equal(E.plateauReason(Object.assign({}, near, { span: [isoD(0), isoD(15), isoD(20)] }), { day: bad, sets: 6, target: 12 }).cause, 'rare');
});
t('Plateau: Nachprüfung erst nach 3 vergleichbaren Einheiten', () => {
  const b = [W(0, 62.5, 8), W(5, 62.5, 8), W(10, 62.5, 8), W(15, 62.5, 8)]; const base = PF(b, 16).best;
  const a = l => E.plateauAfter(bench, b.concat(l), 80, base, isoD(15));
  assert.equal(a([W(20, 62.5, 9)]).done, false); assert.equal(a([W(20, 62.5, 8), W(25, 62.5, 8), W(30, 62.5, 9)]).up, true); assert.equal(a([W(20, 62.5, 8), W(25, 62.5, 8), W(30, 62.5, 8)]).up, false);
});
t('Hantelstufe: wächst mit dem besten Gewicht und schrumpft nie', () => {
  const g = l => E.gearLevel('bench', l.map(([d, kg, r]) => W(d, kg, r)));
  assert.equal(E.gearLevel('bench', []), 1); assert.equal(g([[0, 50, 8]]), 1); assert.equal(g([[0, 50, 8], [7, 54, 8]]), 1); assert.equal(g([[0, 50, 8], [7, 55, 8]]), 2);
  assert.equal(g([[0, 50, 8], [7, 60, 8]]), 3); assert.equal(g([[0, 50, 8], [7, 67.5, 8]]), 4); assert.equal(g([[0, 50, 8], [7, 75, 8], [14, 40, 8]]), 4, 'leichte Woche');
  assert.equal(g([[7, 75, 8], [0, 50, 8]]), 4, 'Reihenfolge egal'); assert.equal(g([[0, 50, 8], [7, 90, 1]]), 1, 'Einzelversuch zählt nicht');
});
t('Ausgabe für Freunde: Tageszustand nur aus eigenen Angaben', () => {
  const c = { '2026-03-10': { feel: 1, alc: true, sick: true, sore: { brust: 4, lat: 1, vorn: 3 }, pain: { knie: 3 } } };
  const h = E.localReady(c, '2026-03-10'); assert.deepEqual(h.sore, { brust: 3, lat: 1, vorn: 2 }); assert.deepEqual(h.pain, [{ k: 'knie', label: 'Knie', inj: 'knee', lvl: 3 }]); assert.ok(h.checkin && h.alc && h.sick && h.feel === 1);
  const g = E.localReady(c, '2026-03-11'); assert.ok(g.prev && !g.checkin && !g.alc && !g.sick && g.feel === null && g.sore.brust === 3, 'von gestern gelten nur Muskelkater und Schmerz');
  assert.equal(E.localReady(c, '2026-03-12'), null); assert.equal(E.localReady(undefined, '2026-03-12'), null);
  const v = E.localVol(c, [{ date: '2026-03-09', exercises: [{ exId: 'bench' }] }], '2026-03-15', id => D.byId[id]); assert.equal(v.sore.brust, 4); assert.equal(v.soreN.brust, 1); assert.equal(v.sore.lat, undefined, 'nicht trainiert = kein Signal');
});
t('Ausgabe für Freunde: Wunschdauer ist Obergrenze, ohne sie bleibt alles wie bisher', () => {
  const mk = (cap, days) => { const p = { answers: { location: 'gym', homeEq: [], skills: [], priority: [], injuries: [], sex: 'm', age: 28, bw: 80, exp: 'some', goal: 'muscle', days: String(days), duration: '45', intensity: 'hard' }, settings: cap ? { capMin: cap, skipM: [] } : {}, favs: [], custom: [] }; const pl = E.buildPlan(p); return { p, pl, t: pl.days.map(d => E.dayTime(d, 'gym', p, pl)) }; };
  for (const cap of [30, 45, 60, 90]) for (const days of [2, 3, 4]) { const x = mk(cap, days); assert.ok(x.t.every(t => t <= cap), cap + ' min, ' + days + ' Tage: ' + x.t); assert.ok(x.pl.days.every(d => d.slots.length >= 3 && d.slots.every(s => s.sets >= 2))); }
  assert.ok(Math.max(...mk(0, 2).t) > 60); assert.equal(E.timeCap({ settings: {} }), null);
});
t('Zeit-Knöpfe: Startwerte, Verstellen schiebt Nachbarn mit, immer aufsteigend (4.36)', () => {
  const v = c => E.BTN_ORDER.map(k => c[k]); assert.deepEqual(v(E.btnCaps({})), [45, 60, 90]); assert.deepEqual(v(E.btnCaps(null)), [45, 60, 90]); assert.equal(E.btnCaps({ settings: { tiMax: { 2: 60 } } })[2], undefined, 'Viel ohne Limit');
  let p = { settings: {} }; for (let i = 0; i < 4; i++) p.settings.tiMax = E.btnCapStep(p, 3, 1); assert.deepEqual(v(p.settings.tiMax), [65, 70, 90]);
  for (let i = 0; i < 40; i++) p.settings.tiMax = E.btnCapStep(p, 1, -1); assert.deepEqual(v(p.settings.tiMax), [20, 25, 30]);
  for (let i = 0; i < 40; i++) p.settings.tiMax = E.btnCapStep(p, 3, 1); assert.deepEqual(v(p.settings.tiMax), [140, 145, 150]);
});
t('Training auf Zeit bringen: Reihenfolge, Mindestmenge, Zeit gewinnt (4.36)', () => {
  const I = (id, role, sets, rest) => ({ slotId: 's-' + id, ex: D.byId[id], role, sets, rr: [6, 10], rest });
  const mk = () => [I('bench', 'main', 4, 210), I('lat-pulldown', 'main', 4, 180), I('leg-press-single', 'main', 4, 210), I('machine-high-row', 'sec', 3, 135), I('cable-lateral', 'iso', 4, 90), I('gym-pushdown', 'iso', 4, 90)];
  const planItems = mk(); const run = cap => { const items = mk(); const r = E.fitTime(items, cap, cap + 5, { planItems }); return { items, r, t: E.trainTime(items).total }; }; const full = E.trainTime(mk()).total;
  { const x = run(full); assert.deepEqual([x.r.cut, x.r.rest, x.r.removed.length], [0, 0, 0], 'passt schon: nichts ändern'); }
  { const x = run(full - 5); assert.ok(x.t <= full - 5); assert.ok(x.items.filter(i => i.role !== 'iso').every((i, k) => i.sets === mk()[k].sets), 'erst kleine Übungen'); assert.equal(x.r.short.length, 0); }
  for (const cap of [60, 45, 30, 20]) { const x = run(cap); assert.ok(x.t <= cap + 5, cap + ': ' + x.t); assert.ok(x.items.length >= 2 && x.items.every(i => i.sets >= 2 && i.rest >= E.restMin(i.role)), 'nie 1 Satz, nie unter der kürzesten Pause'); assert.ok(x.items.some(i => i.role === 'main')); }
  assert.equal(run(60).r.short.length, 0); assert.ok(run(20).r.short.length > 0, 'zu kurz wird gemeldet');
});
t('4.50: Bizeps und Trizeps werden bei wenig Zeit gleich behandelt, „Wenig“ fällt zuerst weg', () => {
  const I = (id, role, sets, rest) => ({ slotId: 's-' + id, ex: D.byId[id], role, sets, rr: [6, 10], rest });
  const mk = () => [I('bench', 'main', 4, 210), I('machine-high-row', 'main', 4, 180), I('hack-squat', 'sec', 2, 135), I('cable-lateral', 'iso', 3, 105), I('face-pull', 'iso', 3, 105), I('db-curl', 'iso', 3, 90), I('gym-pushdown', 'iso', 3, 90), I('leg-curl', 'iso', 3, 105)];
  const low = new Set(['quads', 'hams']), prio = new Set(['chest', 'lats']); const run = (cap, sat) => { const items = mk(); const r = E.fitTime(items, cap, cap + 5, { planItems: mk(), low, prio, sat }); return { ids: items.map(i => i.ex.id), r }; };
  const a = run(60); assert.ok(a.ids.includes('db-curl') && a.ids.includes('gym-pushdown'), '60 min: beide Arme: ' + a.ids); assert.ok(!a.ids.includes('leg-curl'), '„Wenig“ zuerst weg');
  for (let cap = 60; cap >= 30; cap -= 2) for (const [sat, stay, go] of [[{ biceps: 1.2, triceps: 0.5 }, 'gym-pushdown', 'db-curl'], [{ biceps: 0.5, triceps: 1.2 }, 'db-curl', 'gym-pushdown']]) { const x = run(cap, sat); assert.ok(!(x.ids.includes(go) && !x.ids.includes(stay)), cap + ' min: ' + go + ' bleibt, obwohl ' + stay + ' mehr fehlt'); }
  const day = { slots: mk().map(i => ({ id: i.slotId, p: [i.ex.pat], r: i.role, sets: i.sets, rest: i.rest, ex: { gym: i.ex.id } })) }; const pr = profile(); pr.settings = Object.assign({}, pr.settings, { lowM: ['quads', 'hams'], prioM: ['chest', 'lats'] }); pr.favs = [];
  assert.equal(E.timePlan(day, 'gym', -1, pr, mkPlan()).removed[0].ex.id, 'leg-curl');
  const it = [I('bench', 'main', 3, 210), I('machine-high-row', 'main', 3, 180)]; E.sessionFloor(it, { planned: { 's-db-curl': 3, 's-gym-pushdown': 3 }, planItems: mk(), pool: ['db-curl', 'gym-pushdown'].map(id => ({ slotId: 's-' + id, ex: D.byId[id], item: () => I(id, 'iso', 2, 90) })) });
  assert.ok(it.some(i => i.ex.id === 'db-curl') && it.some(i => i.ex.id === 'gym-pushdown'), 'Mindestmenge holt beide zurück');
});
t('Zusatzübungen bei „Viel“: nie bei Muskelkater, Schmerz oder „Nicht trainieren“ (4.38)', () => {
  const p = mkPlan(), pr = profile(), d = Object.assign({}, p.days[0], { slots: p.days[0].slots.slice(0, 2) });
  const add = rd => E.timePlan(d, 'gym', 3, pr, p, E.avoidOf(rd)).added.map(x => x.ex);
  const free = add(null); assert.ok(free.length > 0, 'ohne Beschwerden gibt es Zusatzübungen');
  const m = free[0].prim[0], G = { sdelt: 'schultern', rdelt: 'schultern', biceps: 'bizeps', triceps: 'trizeps' }[m]; assert.ok(G, m);
  assert.ok(!add({ sore: { [G]: 1 }, pain: [] }).some(e => e.prim.includes(m)), 'Muskelkater');
  assert.ok(!add({ sore: {}, pain: [{ inj: 'shoulder', lvl: 1 }] }).some(e => (e.inj || []).includes('shoulder')), 'Schmerz');
  pr.settings.skipM = [m]; assert.ok(!add(null).some(e => e.prim[0] === m), 'Nicht trainieren');
  assert.deepEqual(E.avoidOf({ sore: { ruecken: 2 } }).m.sort(), ['lats', 'upperback']);
});

t('4.40: Überkopf-Drücken gilt einheitlich als Schulterbelastung (Landmine ausgenommen)', () => {
  const L = window.EXDB.list.filter(e => e.pat === 'vpush' && e.id !== 'landmine-press' && !(e.inj || []).includes('shoulder')).map(e => e.id);
  assert.deepEqual(L, []);
});

t('4.40: von Hand gestartete leichtere Woche endet nach 7 Tagen (ohne Datum wie bisher)', () => {
  const p = mkPlan(), pr = profile(); const iso = d => E.todayISO(new Date(Date.now() + d * 864e5));
  p.forceDeload = true; assert.equal(E.weekInfo(p, pr).deload, true); p.forceUntil = iso(3); assert.equal(E.weekInfo(p, pr).deload, true); p.forceUntil = iso(0); assert.equal(E.weekInfo(p, pr).deload, false);
});

t('4.43: Split bauen – Einheiten ergänzen sich, Grenzen eingehalten, Original unverändert', () => {
  const first = { name: 'Ganzkörper A', slots: mkPlan().days[0].slots };
  const V = [['gym', {}], ['gym', { lowM: ['quads', 'hams', 'abs'], skipM: ['calves', 'glutes'], prioM: ['chest', 'lats'] }], ['gym', { capMin: 45 }], ['gym', { capMin: 60 }], ['home', {}]];
  for (const [loc, se] of V) for (const n of [1, 2, 3]) for (const keep of loc === 'gym' && n > 1 ? [true, false] : [false]) {
    const pr = profile(); Object.assign(pr.settings, se); pr.favs = ['machine-high-row', 'leg-press-single']; if (loc === 'home') Object.assign(pr.answers, { location: 'home', homeEq: ['bar', 'rings', 'db'], dbSetup: { count: 2, type: 'adj', min: 2.5, max: 30, step: 2.5 } });
    const vor = JSON.stringify([pr, first]); const pl = E.buildSplit(pr, loc, n, { goal: 'muscle', first: keep ? first : null }); const c = loc + ' ' + n + '× ' + JSON.stringify(se) + (keep ? ' mit A' : '');
    assert.equal(JSON.stringify([pr, first]), vor, 'Profil oder Original verändert: ' + c); assert.equal(pl.days.length, n, c);
    if (keep) assert.deepEqual(pl.days[0].slots.map(s => [s.ex.gym, s.sets]), first.slots.map(s => [s.ex.gym, s.sets]), c);
    assert.equal(new Set(pl.days.map(d => d.name)).size, n, 'Namen doppelt: ' + c);
    pl.days.slice(keep ? 1 : 0).forEach(d => {
      const ids = d.slots.map(s => s.ex[loc]); assert.ok(ids.length >= 3 && new Set(ids).size === ids.length, c + ' ' + ids); assert.ok(d.slots.every(s => s.sets >= 2 && s.sets <= 4), c);
      assert.ok(E.dayTime(d, loc, pr, pl) <= (se.capMin || E.btnCaps(pr)[1]), 'zu lang: ' + c);
      const v = {}; for (const s of d.slots) { const e = D.byId[s.ex[loc]]; for (const m of e.prim) v[m] = (v[m] || 0) + s.sets; for (const m of e.sec || []) v[m] = (v[m] || 0) + s.sets / 2; assert.ok(!(se.skipM || []).includes(e.prim[0]), 'nicht trainieren: ' + e.id); }
      assert.ok(Math.max(...Object.values(v)) <= 11, c + ' ' + JSON.stringify(v)); assert.ok(v.chest >= 2 && (v.lats || 0) + (v.upperback || 0) >= 2, 'Brust/Rücken fehlt: ' + c);
    });
    pl.days.slice(keep ? 1 : 0).forEach(d => { assert.ok(d.slots.length <= 8, 'mehr als 8 Übungen: ' + c); if (!se.capMin) assert.ok(d.slots.some(s => { const e = D.byId[s.ex[loc]]; return e.role === 'i' && e.prim[0] === 'triceps'; }), '4.45: keine Trizepsübung: ' + c + ' ' + d.slots.map(s => s.ex[loc])); }); // 4.44: lieber wenige, bekannte Übungen – im Split darf sich etwas wiederholen
  }
});

t('4.52: nach einer Pause – bis 21 Tage normal weiter, danach eine Stufe leichter und direkt zurück', () => {
  const ex = D.byId['bench']; const presc = { sets: 3, rr: [5, 10], rir: 2, role: 'main' }; const c = { profile: profile(), loc: 'gym' }; const R = h => E.recommend(ex, presc, [], h, c);
  for (const d of [5, 12, 20]) { const r = R([H('bench', 80, 7, d + 5, 2), H('bench', 80, 7, d, 2)]); assert.deepEqual([r.w, r.reps], [80, 8], d + ' Tage'); }
  for (const d of [23, 30, 44]) { const r = R([H('bench', 80, 7, d + 5, 2), H('bench', 80, 7, d, 2)]); assert.deepEqual([r.w, r.reps, r.comeback], [77.5, 7, 1], d + ' Tage'); }
  { const r = R([H('bench', 80, 10, 30, 2), H('bench', 80, 10, 25, 2)]); assert.equal(r.w, 77.5, 'nach langer Pause nie gleich mehr Gewicht'); }
  { const r = R([H('bench', 80, 7, 30, 2), H('bench', 77.5, 7, 3, 2)]); assert.deepEqual([r.w, r.comeback], [80, 2], 'lief gut → altes Gewicht'); assert.ok(r.reps >= 5 && r.reps <= 7, r.reps + ''); }
  { const r = R([H('bench', 80, 7, 30, 2), H('bench', 77.5, 5, 3, 0)]); assert.ok(r.w <= 77.5, 'lief schwer → nicht zurück: ' + r.w); }
  { const r = R([H('bench', 80, 7, 33, 2), H('bench', 77.5, 5, 7, 0), H('bench', 77.5, 7, 3, 2)]); assert.equal(r.w, 80, 'spätestens beim übernächsten Mal'); }
  { const r = R([H('bench', 80, 7, 40, 2), H('bench', 77.5, 7, 12, 2), H('bench', 80, 7, 8, 2), H('bench', 80, 8, 3, 2)]); assert.ok(!r.comeback, 'danach läuft alles normal'); }
  { const r = R([H('bench', 80, 7, 65, 2), H('bench', 80, 7, 60, 2)]); assert.ok(r.w < 77.5, 'sehr lange Pause bleibt vorsichtig: ' + r.w); }
  { const h = [H('bench', 80, 7, 30, 2), H('bench', 80, 7, 25, 2)]; const r = E.recommend(ex, presc, [{ done: true, w: 77.5, reps: 8, rir: 2 }], h, c); assert.equal(r.w, 77.5, 'nach dem ersten Satz bleibt das Gewicht'); }
});
t('4.53: erstes Training nach ≥ 14 Tagen Pause – gleiches Gewicht, Reserve 3, danach geht es normal weiter', () => {
  const ex = D.byId['bench']; const base = { sets: 3, rr: [5, 10], role: 'main' }; const c = { profile: profile(), loc: 'gym' }; const E3 = Object.assign({ rir: 3, easy: 1 }, base);
  for (const [r0, q, w, r1] of [[7, 2, 80, 6], [10, 2, 80, 9], [8, 1, 80, 6], [8, 4, 80, 8]]) { const r = E.recommend(ex, E3, [], [H('bench', 80, r0, 21, q), H('bench', 80, r0, 16, q)], c); assert.deepEqual([r.w, r.reps, !!r.up], [w, r1, false], r0 + '@' + q); }
  { const r = E.recommend(ex, E3, [], [H('bench', 80, 5, 16, 0)], c); assert.equal(r.w, 77.5, 'Wdh. fielen klar unter den Bereich → eine Stufe leichter'); assert.ok(r.reps >= 4 && r.reps <= 5, r.reps + ''); }
  { const r = E.recommend(ex, Object.assign({}, E3, { easy: 2 }), [], [H('bench', 80, 7, 30, 2)], c); assert.deepEqual([r.w, r.comeback], [77.5, 1]); assert.ok(r.reps >= 5 && r.reps <= 7, r.reps + ''); }
  { const h = [H('bench', 80, 8, 19, 2), H('bench', 80, 6, 3, 3)]; h[1].entry.rd = 1; h[1].entry.rirT = 3; const r = E.recommend(ex, Object.assign({ rir: 2 }, base), [], h, c); assert.deepEqual([r.w, r.reps], [80, 9], 'danach weiter, wo es vor der Pause war'); }
  { const r = E.recommend(ex, E3, [{ done: true, w: 80, reps: 6, rir: 3 }], [H('bench', 80, 7, 16, 2)], c); assert.ok(r.w === 80 && r.reps >= 5 && r.reps <= 6 && r.setsRec === 3 && !r.stop, JSON.stringify([r.w, r.reps, r.setsRec])); }
});
t('4.56: Muskelkater von etwas anderem schont heute, zählt aber nicht gegen die Sätze', () => {
  const d = E.todayISO(), R = E.preReady, rd = { date: d, checkin: true, sore: { brust: 1 }, soreOwn: { brust: 1 }, pain: [], feel: 2 };
  assert.deepEqual(R(rd, { x: { vorn: 5, brust: 3 }, xw: true }, d).sore, { brust: 2, vorn: 3 }, 'stärkerer Wert zählt'); assert.equal(R(rd, { x: { vorn: 5 }, xw: true }, d).feel, 2, 'Rest vom Check bleibt');
  assert.deepEqual(R(rd, { x: { vorn: 5 } }, d).sore, { brust: 1 }, 'schon bei Formwerk: dessen Stand gilt'); assert.deepEqual(R(null, { x: { lat: 1 }, xw: true }, d).sore, { lat: 1 }, 'ohne Formwerk');
  const was = Object.assign({}, rd, { sore: { vorn: 3 }, soreOwn: {}, soreX: { vorn: 5 } }); assert.deepEqual(R(was, { x: {}, xw: true }, d).sore, {}, 'auf „Nein“ geändert'); assert.deepEqual(R(Object.assign({}, was, { checkin: false }), { so: 'now', where: { brust: 3 } }, d).sore, { brust: 2, vorn: 3 }, 'normale Antwort löscht den anderen nicht');
  const l = E.localReady({ [d]: { sore: { brust: 2 }, soreX: { waden: 4 } } }, d); assert.deepEqual([l.sore, l.soreOwn], [{ brust: 1, waden: 3 }, { brust: 1 }]);
  const p = mkPlan(); p.learn = { T: { chest: 14, lats: 14 } }; const ws = [15, 8, 1].map((k, i) => ({ id: 'w' + i, date: daysAgo(k), loc: 'gym', bw: 80, pl: [['bench', 4, 4]], exercises: [{ exId: 'bench', sets: Array.from({ length: 4 }, () => ({ w: 60, reps: 8, rir: 1 })) }] }));
  const A = (o, y) => Object.fromEntries([9, 2].map((k, i) => [daysAgo(k), Object.assign({ t: 1, d: daysAgo(k), wid: 'w' + i, wd: ws[i].date }, o)])); const run = pre => E.learnVolume(p, Object.assign(profile(), { pre }), { workouts: ws, fw: null }).T.chest;
  assert.equal(run(A({ so: 'long', where: { brust: 5 } })), 13, 'vom Training: −1'); assert.equal(run(A({ so: 'none', x: { brust: 5 }, xw: true })), 14, 'von etwas anderem: bleibt');
});
t('4.55: „Diese Woche kommt noch eins“ nur beim letzten Training der Woche', () => {
  const w = (n, x) => Object.assign({ wk: '2026-12-28', n, t: new Date('2026-12-28T10:00:00').getTime() }, x); const M = E.weekMore; // 28.12.2026 = Montag
  assert.equal(M(w(2), 0, '2026-12-29'), null, 'erstes von zwei'); assert.equal(M(w(2), 1, '2026-12-30'), 'off', 'zweites von zwei'); assert.equal(M(w(3), 1, '2026-12-30'), null, 'zweites von drei');
  assert.equal(M(w(2), 2, '2027-01-01'), 'off', 'spontanes drittes'); assert.equal(M(w(3), 3, '2027-01-02'), null, 'höchstens vier'); assert.equal(M(w(2), 1, '2027-01-03'), null, 'Sonntag: kein Tag mehr übrig');
  assert.equal(M(w(2), 1, '2027-01-04'), null, 'neue Woche: Antwort gilt nicht mehr'); assert.equal(M(null, 1, '2026-12-30'), null); assert.equal(M(w(1), 0, '2026-12-28'), null, 'eben erst beantwortet'); assert.equal(M(w(1), 0, '2026-12-30'), 'off', '1× und später in der Woche');
  assert.equal(M(w(3, { moreD: '2026-12-30', moreN: 2 }), 1, '2026-12-30'), 'on'); assert.equal(M(w(3, { moreD: '2026-12-30', moreN: 2 }), 2, '2027-01-01'), 'off', 'beim nächsten Mal wieder aus');
});
t('4.53: kurze Einheit gegen Muskelkater nach 7 Tagen ohne Training', () => {
  const day = n => E.todayISO(new Date(Date.now() - n * 864e5)); const S1 = [{ reps: 8, w: 60, rir: 1 }];
  const W = n => [n + 8, n + 4, n].map(d => ({ date: day(d), exercises: [{ exId: 'bench', sets: S1 }, { exId: 'lat-pulldown', sets: S1 }] })); const pr = (o, a) => Object.assign(profile(), { settings: o || {}, answers: Object.assign({}, profile().answers, { location: 'both', homeEq: ['rings', 'bar'] }, a) });
  const g = (n, x, p) => E.guardMini(p || pr(), Object.assign({ workouts: W(n) }, x));
  assert.ok(!g(6).on, '6 Tage: nichts'); const a = g(7); assert.ok(a.due && a.guard); assert.deepEqual(a.items.map(i => [i.exId, i.sets, i.rir]), [['pushup', 2, 3], ['ring-row-incline', 2, 3]]); assert.ok(a.items.every(i => i.reps >= 5 && i.reps <= i.rr[1]), JSON.stringify(a.items.map(i => i.reps)));
  assert.ok(!g(9, { ready: { color: 'red' } }).on, 'rot'); assert.ok(!g(9, { ready: { sick: true } }).on, 'krank'); assert.deepEqual(g(9, { ready: { sore: { brust: 2 } } }).muscles, ['back']); assert.deepEqual(g(9, { ready: { sore: { ruecken: 3 } } }).muscles, ['chest']);
  assert.deepEqual(g(9, {}, pr({ skipM: ['chest'] })).muscles, ['back'], 'Nicht trainieren'); assert.deepEqual(g(9, {}, pr({}, { homeEq: ['db'] })).muscles, ['chest'], 'ohne Ringe kein Rudern');
  const mini = d => [{ date: day(d), mini: true, guard: 1, exercises: a.items.map(i => ({ exId: i.exId, sets: [{ reps: 8, rir: 3 }, { reps: 8, rir: 3 }] })) }]; assert.ok(g(9, { minis: mini(0) }).done); assert.ok(!g(12, { minis: mini(4) }).on, 'erst nach 7 Tagen wieder'); assert.ok(g(15, { minis: mini(7) }).due);
});
t('4.52: „Knapp“ kürzt erst Pausen kleinerer Übungen, dann Sätze', () => {
  const I = (id, role, sets, rest) => ({ slotId: 's-' + id, ex: D.byId[id], role, sets, rr: [6, 10], rest });
  const mk = () => [I('bench', 'main', 4, 210), I('leg-press-single', 'main', 3, 210), I('lat-pulldown', 'sec', 3, 150), I('machine-high-row', 'sec', 3, 135), I('cable-lateral', 'iso', 3, 120), I('gym-pushdown', 'iso', 3, 120)]; const planItems = mk(), full = E.trainTime(mk()).total;
  const run = cap => { const items = mk(); const r = E.fitTime(items, cap, cap + 5, { planItems, quick: true }); return { items, r, t: E.trainTime(items).total }; }; const T = E.trainTime;
  { const x = run(full - 5); assert.ok(x.t <= full - 5); assert.equal(x.r.cut, 0, 'nur Pausen'); assert.ok(x.items[0].rest === 210 && x.items[1].rest === 210, 'Grundübung behält ihre Pause'); }
  for (const cap of [55, 45, 35, 25]) { const x = run(cap); for (const i of x.items) assert.ok(i.rest >= (i.role === 'main' ? 165 : i.role === 'sec' ? 105 : 90), cap + ' ' + i.ex.name + ' ' + i.rest); assert.ok(x.t <= cap + 5);
    const o = mk(); E.fitTime(o, cap, cap + 5, { planItems }); assert.ok(T(x.items).sets >= T(o).sets - 1, cap + ': ' + T(x.items).sets + ' statt ' + T(o).sets); }
});
t('4.56.1: Tag 21/45 zählt in ganzen Tagen, nach langer Pause nie schwerer', () => {
  const day = d => E.todayISO(new Date(Date.now() - d * 864e5)); const pr = { answers: {}, settings: {} }; const rec = (d, sets, rr, id) => E.recommend(D.byId[id || 'bench'], { sets: 3, rr, rir: 2, rest: 180, role: 'main' }, [], [{ date: day(d), entry: { exId: id || 'bench', rirT: 2, rr, sets } }], { profile: pr, loc: 'gym' });
  const S = [{ w: 80, reps: 8, rir: 2 }]; assert.equal(rec(21, S, [5, 10]).w, 80); assert.equal(rec(22, S, [5, 10]).w, 77.5); assert.equal(rec(45, S, [5, 10]).comeback, 1); assert.ok(!rec(46, S, [5, 10]).comeback);
  assert.equal(E.daysAgo(day(21)), 21); assert.ok(rec(70, [{ w: 70, reps: 13, rir: 4 }], [5, 11], 'cable-fly-high').w <= 70, 'schwerer nach 70 Tagen Pause');
});
t('4.58: Kelso Shrugs sind Isolation für den oberen Rücken und ersetzen kein Rudern', () => {
  const ex = D.byId['kelso-shrug']; assert.deepEqual([ex.role, ex.prim.join(), ex.pat], ['i', 'upperback', 'scap']); assert.ok(D.PATTERNS.scap);
  const pr = { answers: {}, settings: {}, favs: ['kelso-shrug'] }; for (const [p, r] of [['hpull', 'main'], ['hpull', 'sec'], ['rear', 'iso'], ['vpull', 'main']]) assert.ok(!E.alternatives({ id: 'x', p: [p], r, sets: 3 }, 'gym', pr, []).some(o => o.ex.id === 'kelso-shrug'), p + ' ' + r);
  assert.ok(E.alternatives({ id: 'x', p: ['scap'], r: 'iso', sets: 3 }, 'gym', pr, []).some(o => o.ex.id === 'kelso-shrug'), 'am eigenen Platz wählbar');
  assert.deepEqual([ex.eq.join(), D.byId['kelso-shrug-db'].eq.join(), String(E.repRange('iso', ex))], ['mach', 'db2,bench', '8,14']); // er macht sie an der Maschine mit Brustpolster
});
// ---------- 4.60: Mini pendelt nicht zwischen zwei Liegestütz-Varianten ----------
t('4.60: Mini – schwerere Variante war zu schwer → erst 3 Wdh. über die Obergrenze', () => {
  const add = k => E.todayISO(new Date(Date.now() + k * 864e5)), P0 = { answers: {}, settings: { mini: { on: true } } }, M = (d, id, r) => ({ date: d, ts: 1, exercises: [{ exId: id, sets: [{ reps: r, rir: 1 }, { reps: r, rir: 1 }] }] });
  const ch = minis => E.miniPlan(P0, { today: add(0), minis, force: true }).items.find(i => i.m === 'chest'), hi = D.byId.pushup.rr[1]; const up = ch([M(add(-2), 'pushup', hi)]).exId; assert.notEqual(up, 'pushup', 'oben → schwerer');
  const a = ch([M(add(-6), up, 1), M(add(-2), 'pushup', hi)]); assert.deepEqual([a.exId, a.reps], ['pushup', hi + 1]); assert.equal(ch([M(add(-6), up, 1), M(add(-2), 'pushup', hi + 3)]).exId, up, 'dann wieder probieren');
});
// ---------- 4.59: früher steigern (nur Satzwerk des Nutzers, setEarly) ----------
const early = fn => { E.setEarly(true); try { fn(); } finally { E.setEarly(false); } };
const agoD = d => E.todayISO(new Date(Date.now() - d * 864e5));
const HE = (id, L) => L.map(([d, sets, x]) => ({ date: agoD(d), bw: 85, entry: Object.assign({ exId: id, rirT: 2, sets: sets.map(([w, reps, rir]) => ({ w, reps, rir })) }, x || {}) }));
const PE = kg => ({ answers: {}, settings: {}, exW: { 'db-curl@gym': kg || [8, 10, 12, 14, 16, 18, 20], 'cable-lateral@gym': [5, 10, 15, 20, 25] } });
const RE = (id, h, o, pr, done) => E.recommend(D.byId[id], Object.assign({ sets: 3, rr: [6, 12], rir: 2, rest: 120, role: 'iso' }, o || {}), done || [], h, { profile: pr || PE(), loc: 'gym' });
t('4.59: früher steigern – ab der Mitte mehr Gewicht, sonst 1 Wdh. mehr; ausgeschaltet bleibt alles wie vorher', () => {
  const h = HE('db-curl', [[4, [[20, 10, 2], [20, 9, 2]]]]), pr = PE([18, 20, 21, 22, 24]); { const r = RE('db-curl', h, {}, pr); assert.deepEqual([r.w, r.reps], [20, 11], 'aus'); }
  early(() => { const r = RE('db-curl', h, {}, pr); assert.equal(r.w, 21); assert.ok(r.reps >= 6 && r.reps <= 9 && r.up.early && r.up.from === 20, JSON.stringify([r.w, r.reps, r.up]));
    assert.equal(RE('db-curl', HE('db-curl', [[4, [[20, 8, 2], [20, 8, 2]]]]), {}, pr).w, 20, 'unter der Mitte: erst mehr Wdh.');
    assert.equal(RE('db-curl', HE('db-curl', [[4, [[20, 10, 0], [20, 9, 0]]]]), {}, pr).w, 20, 'am Limit: nicht steigern');
    assert.equal(RE('db-curl', HE('db-curl', [[4, [[20, 10, 2], [20, 4, 0]]]]), {}, pr).w, 20, 'zweiter Satz klar zu wenig');
    const c = RE('cable-lateral', HE('cable-lateral', [[4, [[15, 13, 1], [15, 12, 1]]]]), { rr: [8, 16] }); assert.deepEqual([c.w, c.reps], [15, 14], 'Sprung 15 → 20 kg zu groß');
    const k = RE('kelso-shrug', HE('kelso-shrug', [[4, [[50, 12, 2], [50, 12, 2]]]]), { rr: [8, 14] }); assert.deepEqual([k.w, k.reps], [50, 13], 'Kelso Shrugs: erst ganz oben'); });
});
t('4.59: jede Übung lernt, was mehr Gewicht kostet', () => early(() => {
  const h = HE('db-curl', [[12, [[10, 12, 2], [10, 11, 2]]], [8, [[12, 10, 1], [12, 9, 1]]], [4, [[12, 11, 1], [12, 9, 1]]]]); const s = E.stepCost(D.byId['db-curl'], h); assert.equal(s.n, 1); assert.ok(s.k < 0.8 && s.k > 0.5, JSON.stringify(s));
  const ohne = RE('db-curl', h.slice(2)), mit = RE('db-curl', h); assert.equal(ohne.w, 12, 'ohne Erfahrung bleibt es beim Gewicht'); assert.equal(mit.w, 14, 'mit Erfahrung steigert er'); assert.ok(mit.reps >= 6 && mit.reps <= 8, mit.reps + '');
  const L = HE('db-curl', [[12, [[10, 12, 2]]], [8, [[12, 10, 1]], { rd: 1 }]]); assert.equal(E.stepCost(D.byId['db-curl'], L).n, 0, 'bewusst leichter Tag zählt nicht'); assert.equal(E.stepCost(D.byId['db-curl'], HE('db-curl', [[60, [[10, 12, 2]]], [8, [[12, 10, 1]]]])).n, 0, 'lange Pause dazwischen zählt nicht');
}));
t('4.59: verfehlt → zurück zum alten Gewicht, dort erst bis ganz oben', () => early(() => {
  const pr = PE([18, 20, 21, 22, 24]); const h = HE('db-curl', [[12, [[20, 10, 2], [20, 9, 2]]], [8, [[21, 4, 0], [20, 8, 1]]], [4, [[20, 10, 2], [20, 9, 2]]]]); assert.deepEqual([RE('db-curl', h, {}, pr).w, RE('db-curl', h, {}, pr).reps], [20, 11]);
  assert.equal(RE('db-curl', h.slice(0, 2), {}, pr).w, 20, 'gleich danach leichter'); { const g = n => RE('db-curl', h.concat(HE('db-curl', [[1, [[20, n, 2], [20, 10, 2]]]])), {}, pr), a = g(12); assert.deepEqual([a.w, a.reps], [20, 13], 'nach dem Fehlversuch 2 Wdh. mehr als sonst'); assert.equal(g(14).w, 21, 'danach neuer Versuch mit derselben Stufe'); }
  const r = RE('db-curl', HE('db-curl', [[4, [[12, 11, 2], [12, 9, 2]]]]), {}, PE(), [{ done: true, w: 14, reps: 5, rir: 1 }]); assert.equal(r.w, 12, 'im Training: 14 kg zu schwer → nächster Satz wieder 12 kg'); assert.ok(r.reps >= 6);
}));
t('4.59: kein früheres Steigern bei Schmerz, rot, leichterer Woche, nach der Pause', () => early(() => {
  const pr = PE([18, 20, 21, 22, 24]), h = HE('db-curl', [[4, [[20, 10, 2], [20, 9, 2]]]]); for (const o of [{ noUp: 'pain' }, { noUp: 'red' }]) { const r = RE('db-curl', h, o, pr); assert.deepEqual([r.w, r.reps, !!r.up], [20, 10, false], JSON.stringify(o)); assert.ok(!r.notes.some(n => /^Mehr Gewicht statt/.test(n))); }
  assert.ok(RE('db-curl', h, { deload: true, rir: 3 }, pr).w <= 20); assert.ok(RE('db-curl', h, { easy: 1, rir: 3 }, pr).w <= 20); assert.ok(RE('db-curl', HE('db-curl', [[30, [[20, 10, 2]]]]), {}, pr).w <= 20); assert.ok(RE('db-curl', h, { loadF: 0.9 }, pr).w <= 20);
}));
t('4.59: 60 Einheiten am Stück – es geht aufwärts, nie zwei Fehlversuche hintereinander, kein Hin und Her', () => early(() => {
  for (const [id, rr, step, w0, kT] of [['db-curl', [6, 12], 2, 10, 0.5], ['db-curl', [6, 12], 2, 10, 1.2], ['db-curl', [6, 12], 1, 20, 1], ['bench', [5, 10], 5, 60, 0.8], ['bench', [5, 10], 2.5, 60, 1], ['cable-lateral', [8, 16], 5, 15, 0.7], ['cable-lateral', [8, 16], 5, 15, 1.1]]) {
    const list = Array.from({ length: 60 }, (_, i) => w0 + i * step), pr = { answers: {}, settings: {}, exW: { [id + '@gym']: list } }; let H = [], miss = 0, ups = 0, mr = 0, last = w0, flips = 0, dir = 1; const all = [];
    // wahre Kraft: mit dem Startgewicht gehen R0 Wdh. bis zum Ende (je Einheit +0,35), mit w noch R; kT = wie viele Wdh. ihn mehr Gewicht wirklich kostet (1 = wie die Formel)
    for (let s = 0; s < 60; s++) {
      const h = H.map((x, i) => ({ date: agoD((H.length - i) * 4), bw: 85, entry: x })); const p = { sets: 3, rr, rir: 2, rest: 120, role: id === 'bench' ? 'main' : 'iso' }; const r = E.recommend(D.byId[id], p, [], h, { profile: pr, loc: 'gym' }); const w = r.w || w0; all.push(w + 'x' + r.reps);
      const R0 = rr[0] + 4 + s * 0.35, R = Math.max(1, R0 - kT * (R0 - 30 * (w0 * (1 + R0 / 30) / w - 1))); const reps = Math.max(1, Math.min(r.reps || rr[0], Math.floor(R))); const rir = Math.min(3, Math.floor(R) - reps);
      const bad = reps < rr[0] - 1; if (s && w > last) { ups++; if (dir < 0) flips++; dir = 1; } else if (s && w < last) dir = -1; if (bad) { mr++; miss++; } else mr = 0; assert.ok(mr < 2, id + ' zweimal hintereinander verfehlt: ' + all.join(' ')); last = w;
      H.push({ exId: id, rirT: 2, sets: [{ w, reps, rir }, { w, reps: Math.max(1, reps - 1), rir: Math.max(0, rir - 1) }] });
    }
    assert.ok(last > w0 && ups >= 2, id + ' steigert nicht: ' + all.join(' ')); assert.ok(miss <= 4 && flips <= 4, id + ' ' + step + ' ' + kT + ' Fehlversuche ' + miss + ', Hin und Her ' + flips + ': ' + all.join(' '));
  }
}));
t('4.59: Kelso Shrugs am Kabel und als Ersatz – immer kleine Übung, kurze Pause', () => {
  const ex = D.byId['kelso-shrug-cable']; assert.deepEqual([ex.eq.join(), ex.prim.join(), ex.pat, ex.role], ['gcable', 'upperback', 'scap', 'i']); const p = mkPlan();
  for (const r of ['main', 'sec', 'iso']) { const x = E.prescription({ id: 'q', p: ['hpull'], r, sets: 3, rest: r === 'main' ? 210 : r === 'sec' ? 165 : 90, rr: [5, 10], ex: { gym: ex.id } }, ex, profile(), p); assert.deepEqual([x.role, String(x.rr)], ['iso', '8,14']); assert.ok(x.rest <= 120, r + ' Pause ' + x.rest); }
});

/* 4.62 (Funde aus dem Gegenlesen 01.01.) */
t('4.62: „Wenig Zeit diese Woche“ vergisst kein gelerntes Wochenziel und beendet keinen laufenden Test', () => {
  const ids = ['bench', 'lat-pulldown', 'db-lateral', 'rope-pushdown', 'leg-press'], ws = Array.from({ length: 10 }, (_, k) => ({ id: 'w' + k, date: agoD(29 - 3 * k), loc: 'gym', bw: 85, exercises: ids.map(exId => ({ exId, rr: [6, 12], rirT: 1, sets: [0, 1, 2, 3].map(() => ({ w: 45 + k * 0.5, reps: 9, rir: 1 })) })), pl: ids.map(id => [id, 4, 4]) }));
  const p = Object.assign(mkPlan(), { place: 'gym', learn: { T: { chest: 18, lats: 17, sdelt: 14, triceps: 13, quads: 13 }, exp: { quads: { from: 12, to: 13, start: agoD(8), base: 0 } } } }); const wk = E.todayISO(E.startOfWeek());
  const pr = o => Object.assign(profile(), { settings: { prioM: ['chest', 'lats'], freq: 3 } }, o), a = E.learnVolume(p, pr({}), { workouts: ws }), b = E.learnVolume(p, pr({ weekN: { wk, n: 2, lite: true } }), { workouts: ws });
  assert.deepEqual(b.T, a.T, 'gleiche Wochenziele wie in einer normalen Woche'); assert.ok(b.T.chest >= 18 && b.T.lats >= 17 && b.T.sdelt >= 14, JSON.stringify(b.T)); assert.deepEqual(b.exp, a.exp); assert.ok(b.exp.quads);
  const now = E.volTargets(pr({ weekN: { wk, n: 2, lite: true } }), Object.assign({}, p, { learn: b })); assert.ok(now.chest <= 12 && now.sdelt <= 10, 'in dieser Woche selbst gilt weiter weniger');
});
t('4.62: ein Plan, der in einer Woche „Wenig Zeit“ gebaut oder ausgeglichen wird, ist so groß wie sonst', () => {
  const wk = E.todayISO(E.startOfWeek()), mk = lite => Object.assign(profile(), { answers: { location: 'gym', goal: 'muscle', exp: 'some', intensity: 'hard', days: '3', duration: '75', homeEq: [], skills: [], injuries: [], priority: ['Brust'], _seed: 1 }, weekN: { wk, n: 3, lite } });
  const S = pl => pl.days.map(d => d.slots.map(s => (s.ex.gym || '') + s.sets)), fix = f => { const R0 = Math.random; let z = 7; Math.random = () => { z = (z * 1103515245 + 12345) % 2147483648; return z / 2147483648; }; try { return f(); } finally { Math.random = R0; } }; // die Auswahl würfelt mit
  assert.deepEqual(fix(() => S(E.buildPlan(mk(true)))), fix(() => S(E.buildPlan(mk(undefined)))));
  const bal = lite => { const p = JSON.parse(JSON.stringify(mkPlan())); fix(() => E.balancePlan(p, mk(lite))); return S(p); }; assert.deepEqual(bal(true), bal(undefined));
});
t('4.62: bei Mehrgelenksübungen stehen nur mithelfende Arme nie als Hauptmuskel', () => {
  const ok = new Set(['close-bench', 'diamond-pushup', 'machine-dip', 'tuck-bl', 'farmer-carry']); // bewusst Trizeps-Übungen; Tuck Back Lever: gestreckter Arm trägt den Bizeps voll; Farmer’s Walk: der Griff ist die Übung
  const bad = D.list.filter(e => e.role !== 'i' && e.kind !== 'hold' && !ok.has(e.id) && e.prim.some(m => /^(biceps|triceps|forearms)$/.test(m)) && e.prim.some(m => /^(chest|lats|upperback|glutes|hams|quads)$/.test(m))); assert.deepEqual(bad.map(e => e.id), []);
  assert.deepEqual(D.byId['toes-to-bar'].prim, ['abs']); assert.ok(!D.byId['db-snatch'].prim.includes('fdelt'));
});
t('4.64: ein Gewicht, das er wirklich benutzt hat, gilt auch ohne Listeneintrag; eine danach geänderte Liste gewinnt', () => {
  const ex = D.byId['db-lateral'], pr = Object.assign(profile(), { exW: { 'db-lateral@gym': [2, 4, 6, 8, 10, 14, 16, 18] } }), d = n => E.todayISO(new Date(Date.now() - n * 864e5));
  const H = (w, n) => [{ date: d(n), loc: 'gym', entry: { exId: ex.id, rr: [8, 16], sets: [{ w, reps: 12, rir: 2 }, { w, reps: 11, rir: 2 }] } }], P = { sets: 3, rir: 2, rr: [8, 16], rest: 90, role: 'iso' }, rec = (p, h) => E.recommend(ex, P, [], h, { loc: 'gym', profile: p });
  const r = rec(pr, H(12, 5)); assert.equal(r.w, 12); assert.ok(r.reps >= 12 && r.reps <= 13, 'Wdh. ' + r.reps);
  assert.equal(rec(pr, H(10, 5)).w, 10); // steht in der Liste: wie bisher
  pr.exWT = { 'db-lateral@gym': d(1) }; assert.ok(pr.exW['db-lateral@gym'].includes(rec(pr, H(12, 5)).w), 'Liste danach geändert → nur Gewichte daraus');
});
t('4.64: Gewichtssprünge getrennt für Maschinen, Kabelturm, Kurzhantel und Langhantel; ohne Angabe wie vorher', () => {
  const L = (id, set) => E.loadOptions(D.byId[id], 'gym', { answers: {}, settings: set }), st = l => l[1] - l[0], alt = { bbStep: 5, stackStep: 5 };
  assert.deepEqual([st(L('machine-chest', alt)), st(L('seated-row', alt)), st(L('bench', alt))], [5, 5, 5]); assert.deepEqual(L('db-lateral', alt).slice(8, 13), [9, 10, 12, 14, 16]);
  const neu = Object.assign({ cableStep: 2.5, dbStep: 2.5 }, alt); assert.deepEqual([st(L('machine-chest', neu)), st(L('seated-row', neu)), st(L('db-lateral', neu))], [5, 2.5, 2.5]);
});
t('4.64: nur vorhandene Scheiben – Langhantel-Vorschläge lassen sich immer genau laden, auch mit ungewöhnlichem Satz', () => {
  for (const P of [[20, 15, 10, 5, 2.5, 1.25], [20, 10, 5], [25, 10], [15, 10], [20]]) { const o = E.loadOptions(D.byId.bench, 'gym', { answers: {}, settings: { bbStep: 2.5, plates: P } }); assert.ok(o.length > 1 && o[0] === 20);
    for (const v of o) { const R = E.platesFor((v - 20) / 2, P); assert.ok(R.rest < 0.01 && R.use.every(x => P.includes(x)) && R.use.reduce((a, b) => a + b, 0) * 2 + 20 === v, P + ': ' + v); } }
  assert.deepEqual(E.platesFor(30, [20, 15, 10]).use, [20, 10]); assert.deepEqual(E.platesFor(30, [25, 15]).use, [15, 15]); const r = E.platesFor(31, [20, 10, 5]); assert.deepEqual([r.sum, r.rest], [30, 1]); assert.deepEqual(E.platesOf({ settings: { plates: [] } }), E.PLATES);
  const t0 = Date.now(); E.platesFor(1e12); assert.ok(Date.now() - t0 < 300);
});

console.log(`\n${n - fails}/${n} Tests bestanden`);
if (fails) process.exit(1);
