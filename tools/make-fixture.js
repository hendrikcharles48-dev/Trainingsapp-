#!/usr/bin/env node
/* Erzeugt eine erfundene Beispiel-Sicherung (keine echten Daten!) für tools/sanity.js und den GitHub-Check.
   Aufruf: node tools/make-fixture.js > /tmp/fixture.json
   Zwei Pläne (Zuhause/Studio), Favoriten, 6 Wochen Verlauf mit steigenden Gewichten. */
// feste Zufallszahlen: jede Ausführung (lokal, GitHub) erzeugt dieselben Pläne
let seed = 12345; Math.random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
global.window = global; require('../exercises.js'); require('../engine.js');
const E = window.ENGINE, D = window.EXDB;
const answers = { location: 'both', homeEq: ['bar', 'rings', 'db', 'cable', 'band', 'bench'], skills: ['pullup', 'pistol'], priority: ['Brust', 'Rücken', 'Arme'], injuries: [], name: 'Test', sex: 'm', age: 30, bw: 85, exp: 'exp', goal: 'recomp', dbSetup: { count: 1, type: 'adj', list: [12.5], min: 2, max: 20, step: 2 }, cableSetup: { min: 5, max: 50, step: 2 }, addw: 'no', days: '2', duration: '60', split: 'auto', pullups: '5', pushups: '38', dips: '3', legs: '1', core: '0', intensity: 'hard', sleep: '7', stress: 'low', finisher: 'no', _seed: 3 };
const profile = { answers, seen: { umbau424: true }, settings: { adjMode: 'confirm' }, favs: ['bench', 'cable-lateral', 'machine-high-row', 'leg-press-single', 'ring-dips', 'gym-pushdown', 'db-lateral', 'ring-row'].filter(id => D.byId[id]), plans: [], bwLog: [{ d: E.todayISO(new Date(Date.now() - 3 * 864e5)), kg: 85 }], custom: [], checkins: [] };
const mk = (loc, name) => { const pl = E.buildPlan(Object.assign({}, profile, { answers: Object.assign({}, answers, { location: loc }) })); pl.id = 'p' + loc; pl.name = name; pl.place = loc; pl.locs = [loc]; pl.meso = { start: E.todayISO(new Date(Date.now() - 42 * 864e5)), len: 5 }; pl.next = 0; return pl; };
const studio = mk('gym', 'Ganzkörper Studio'), home = mk('home', 'Ganzkörper Zuhause');
// zusätzlich ein kleiner Zusatztag ohne Grundübung (wie in der Praxis)
const extra = { id: 'dx', key: 'C', name: 'Zusatztag', focus: 'full', slots: [{ id: 'sx1', p: ['side'], r: 'iso', sets: 3, rr: [12, 20], ex: { gym: 'cable-lateral', home: 'db-lateral' }, why: {}, locked: {} }] };
studio.days.push(JSON.parse(JSON.stringify(extra)));
profile.plans = [studio, home]; profile.planId = studio.id; profile.plan = studio; profile.planBy = { gym: studio.id, home: home.id };
const workouts = []; let id = 0;
for (let wk = 6; wk >= 1; wk--) for (const di of [0, 1]) {
  const d = studio.days[di % Math.max(1, studio.days.length - 1)]; const date = E.todayISO(new Date(Date.now() - (wk * 7 - di * 3) * 864e5));
  const exs = d.slots.filter(s => s.ex.gym && D.byId[s.ex.gym]).map(s => { const ex = D.byId[s.ex.gym]; const w = ex.kind === 'load' ? Math.round((20 + 2.5 * (7 - wk)) / 2.5) * 2.5 : 0; const reps = ex.rr ? ex.rr[0] + ((wk + di) % 3) : 8;
    return { exId: ex.id, sets: [0, 1, 2].map(() => Object.assign({ reps, rir: 2 }, w ? { w } : {})), rirT: 2, rr: ex.rr || [8, 12] }; });
  workouts.push({ id: 'w' + (++id), planId: studio.id, ts: Date.parse(date + 'T18:00:00'), date, name: d.name, dayId: d.id, loc: 'gym', dur: 3600, bw: 85, exercises: exs, prs: [], vol: 0 });
}
process.stdout.write(JSON.stringify({ app: 'satzwerk', version: 2, appVersion: 'fixture', exported: new Date().toISOString(), profile, workouts, active: null }));
