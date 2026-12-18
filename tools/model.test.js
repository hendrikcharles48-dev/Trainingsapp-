global.window = global; require('../exercises.js'); require('../engine.js'); const E = window.ENGINE; const M = require('../model.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FEHLER', m); } };
const day = i => new Date(Date.UTC(2026, 0, 5) + i * 86400000).toISOString().slice(0, 10);
const mk = (vals, step) => vals.map((v, i) => ({ date: day(i * step), v }));
ok(M.exerciseTrend(mk([50, 52], 7)).status === 'zuwenig', 'wenig');
ok(M.exerciseTrend(mk([50, 52, 54, 56, 58, 60, 62, 64], 7)).status === 'fortschritt', 'fortschritt');
ok(M.exerciseTrend(mk([60, 60, 60, 60, 60, 60, 60, 60], 7)).status === 'plateau', 'plateau');
ok(M.exerciseTrend(mk([70, 70, 69, 66, 64, 62, 60, 58], 7)).status === 'rueckgang', 'rueckgang');
ok(M.exerciseTrend(mk([50, 60, 51, 61, 50, 60], 3)).status === 'zuwenig', 'kurze Spanne');
ok(M.exerciseTrend(mk([50, 52, 54], 7)).conf < 0.35, 'Konfidenz gering');
const ex = E.allExercises ? null : null; const id = Object.keys(window.EXDB.byId || {})[0];
const ws = []; for (let i = 0; i < 6; i++) ws.push({ date: day(i * 7), exercises: [{ exId: 'dead-hang', sets: [{ w: 60 + i, reps: 8 }] }] });
const r = M.build(ws, { E, getEx: x => window.EXDB.byId[x], bw: 80, today: day(50) });
ok(!r.enough, 'zu wenig Daten erkannt'); ok(Object.keys(r.exercises).length === 1, 'Übung ausgewertet'); ok(r.sessions === 6, 'Zähler');
const empty = M.build([], { E, getEx: () => null, bw: 80 }); ok(!empty.enough, 'leer');
const pl = M.exerciseTrend(mk([60,60,60,60,60,60,60,60],7)); ok(pl.status==='plateau','plateau nochmal');
const tx = M.toText(r, {}, {}, '2026-01-01'); ok(/Trainings: 6/.test(tx) && /zu wenig Daten/.test(tx), 'Text');
const rs = M.recStats([{acc:true,after:{perf:2}},{acc:true,after:{perf:4}},{acc:true,after:{perf:0}},{acc:false,after:{perf:-1}},{acc:false,after:{perf:1}},{acc:false,after:{perf:0}},{acc:false}]); ok(rs.enough && rs.yes.mean===2 && rs.no.mean===0 && rs.all===7 && rs.acc===3, 'recStats'); ok(!M.recStats([]).enough, 'recStats leer');
ok(r.periods && r.periods.length === 3 && r.periods[0].weeks === 4, 'Zeiträume'); ok(/letzte 4 Wochen/.test(M.toText(r, {}, {}, '2026-01-01')), 'Zeiträume im Text');
// 4.9: Supplement-Vergleich erst ab 56 Tagen und je 6 Trainingstagen
{ const gx = x => window.EXDB.byId[x]; const list = [{ id: 'a' }];
  const mkw = n => { const w = []; for (let i = 0; i < n; i++) w.push({ date: day(i * 3), exercises: [{ exId: 'bench', sets: [{ w: 60 + (i % 3), reps: 8, rir: 2 }] }] }); return w; };
  const mkl = n => { const l = {}; for (let i = 0; i < n; i++) l[day(i * 3)] = i % 2 ? ['a'] : []; return l; };
  const w = mkw(30);
  const early = M.suppEffect(w, { list, log: mkl(30) }, E, gx, 80, day(40)); ok(early && !early.enough, 'vor 56 Tagen kein Vergleich');
  const late = M.suppEffect(w, { list, log: mkl(30) }, E, gx, 80, day(100)); ok(late && late.enough && late.note === 'Trend, nicht belastbar', 'nach 56 Tagen mit je ≥ 6 Tagen');
  const few = M.suppEffect(mkw(8), { list, log: mkl(8) }, E, gx, 80, day(100)); ok(few && !few.enough, 'unter 6 Tage je Seite kein Vergleich'); }
console.log(bad ? bad + ' Fehler' : 'model: Alles ok');
process.exit(bad ? 1 : 0);
