/* 4.60 (Nutzerwunsch 31.12.: „alle von solchen Logikfehlern prüfen“): Eine erfundene Person mit verborgener Kraft folgt der App über viele Trainings hintereinander.
   Einzelne Vorschläge können richtig aussehen und zusammen trotzdem unsinnig sein (zwei Stufen nach einem Fehlversuch, Pausen und Satzzahlen im Kreis, dieselbe schlechte Einheit zählt drei Wochen lang).
   Aufruf: node tools/verlauf.test.js [Ordner mit engine.js/app.js] – nur erfundene Daten, fester Zufall. */
const fs = require('fs'), path = require('path'); const R = path.resolve(process.argv[2] || path.join(__dirname, '..')) + '/';
global.window = global; for (const f of ['exercises.js', 'engine.js']) require(R + f); const E = window.ENGINE, D = window.EXDB;
const RD = Date; let off = 0; global.Date = class extends RD { constructor(...a) { a.length ? super(...a) : super(RD.now() + off); } static now() { return RD.now() + off; } };
const ago = d => E.todayISO(new Date(Date.now() - d * 864e5)); const bad = {}, ex1 = {}; const hit = (k, s) => { bad[k] = (bad[k] || 0) + 1; ex1[k] = ex1[k] || s; }; let n = 0;
let sd = 7; const rnd = () => { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; }; const gau = () => { let t = 0; for (let i = 0; i < 6; i++) t += rnd(); return (t - 3) / 0.7; };

// ---------- 1. Gewicht und Wdh. ----------
const EX = [['db-curl', 'iso', [6, 12], 2, 10], ['hammer-curl', 'iso', [6, 12], 2, 12], ['bench', 'main', [5, 10], 2.5, 60], ['bench', 'main', [5, 10], 5, 70], ['neutral-pulldown', 'sec', [6, 12], 5, 60], ['cable-lateral', 'iso', [8, 16], 5, 10], ['gym-pushdown', 'iso', [6, 12], 5, 25], ['machine-high-row', 'main', [5, 10], 5, 60], ['leg-press-single', 'main', [5, 10], 10, 60]];
for (const early of [true, false]) { E.setEarly(early); sd = 7; for (let run = 0; run < 25; run++) for (const [id, role, rr, step, w0] of EX) {
  const ex = D.byId[id], [lo, hi] = rr, k = 0.5 + rnd() * 0.9, gain = 0.1 + rnd() * 0.4; const list = Array.from({ length: 40 }, (_, i) => w0 - 2 * step + i * step).filter(x => x > 0), pr = { answers: { exp: 'adv' }, settings: {}, exW: { [id + '@gym']: list } };
  const gaps = Array.from({ length: 30 }, () => rnd() < 0.06 ? 14 + Math.floor(rnd() * 20) : 3 + Math.floor(rnd() * 4)); let day = gaps.reduce((a, b) => a + b, 0); const dates = gaps.map(g => day -= g); let H = [], base = lo + 4;
  dates.forEach(shift => {
    const h = H.map(x => ({ date: ago(x.day - shift), bw: 85, entry: x.e })); base += gain; const form = gau() * 0.035 - (rnd() < 0.1 ? 0.06 + rnd() * 0.1 : 0) /* 4.62: ab und zu ein richtig schlechter Tag */, rirT = 1 + (rnd() < 0.4 ? 1 : 0), p = { sets: 3, rr, rir: rirT, rest: 120, role }; if (rnd() < 0.08) p.noUp = ['red', 'pain', 'feel'][Math.floor(rnd() * 3)];
    const cap = w => { const R0 = base * (1 + form) + form * 20; return R0 - k * (R0 - 30 * (w0 * (1 + R0 / 30) / w - 1)); }; const done = [], L = H[H.length - 1], P = L && L.e.sets[0], clean = L && H.slice(-3).every(x => !x.e.rd) && L.day - shift <= 21 && !(H.length > 1 && H.slice(-3).some((x, i, a) => i && a[i - 1].day - x.day > 21));
    const nm = r => (early ? 'früh ' : '') + id + ' ' + step + ' kg: ' + H.slice(-3).map(x => x.e.sets.map(q => q.w + 'x' + q.reps + '@' + q.rir).join(' ')).join(' | ') + ' || ' + (p.noUp || '') + ' ' + done.map(q => q.w + 'x' + q.reps + '@' + q.rir).join(' ') + ' → ' + r.w + 'x' + r.reps;
    for (let i = 0; i < 4; i++) {
      const r = E.recommend(ex, p, done, h, { profile: pr, loc: 'gym' }); n++; if (i >= r.setsRec) break; const w = r.w || w0;
      if (!i && clean) {
        const st = list.indexOf(w) - list.indexOf(P.w), same = st === 0;
        if (same && P.rir === 0 && r.reps > Math.max(lo, P.reps)) hit('Mehr Wdh. nach einem Satz am Limit', nm(r));
        if (same && r.reps > Math.max(lo, P.reps + 1) && P.rir < 2) hit('2 Wdh. mehr ohne Reserve dafür', nm(r));
        if (st > 1 && P.rir === 0) hit('Zwei Stufen nach einem Satz am Limit', nm(r)); if (st > 2) hit('Mehr als zwei Stufen auf einmal', nm(r));
        if (st > 0 && H.slice(-3, -1).some(x => x.e.sets[0].w === w && x.e.sets[0].reps < lo - 1)) hit('Gerade verfehltes Gewicht sofort wieder', nm(r));
        if (st > 1 && H.slice(-3, -1).some(x => x.e.sets[0].w > P.w && x.e.sets[0].reps < lo - 1)) hit('Zwei Stufen nach einem Fehlversuch', nm(r));
        if (p.noUp && (st > 0 || same && r.reps > Math.max(lo, P.reps))) hit('Steigerung trotz Bremse', nm(r));
      }
      if (i && !r.stop) { const l = done[i - 1], a = list.indexOf(l.w), b = list.indexOf(w); if (l.reps >= lo && l.rir >= 1 && b < a) hit('Mitten in der Übung leichter, obwohl es lief', nm(r)); if (b < a - 1 && w < l.w * 0.9 - 1e-9 && !(P && w >= P.w - 1e-9)) hit('Mitten in der Übung mehr als 10 % und mehr als eine Stufe leichter', nm(r)); if (b > a + 1) hit('Mitten in der Übung zwei Stufen schwerer', nm(r)); if (b > a && (l.reps < lo || l.rir < 2 || r.reps < lo)) hit('Mitten in der Übung schwerer ohne Grund', nm(r)); }
      const c = Math.max(0, Math.floor(cap(w) - i * 0.9 + 0.3 * gau())), reps = Math.max(1, Math.min(r.reps, c)); done.push({ done: true, w, reps, rir: Math.max(0, Math.min(4, c - reps + (rnd() < 0.2 ? 1 : 0))) });
    }
    if (done.length) H.push({ day: shift, e: { exId: id, rirT, rr, sets: done.map(({ w, reps, rir }) => ({ w, reps, rir })), rd: p.noUp === 'red' ? 1 : undefined } });
  });
} } E.setEarly(false);

// ---------- 2. Satzzahl je Woche ----------
function vol(name, o, check) {
  const p = { answers: { exp: 'adv' }, settings: { freq: 2 } }, plan = { id: 'p', place: 'gym', locs: ['gym'], learn: {}, meso: { start: '2020-01-01', len: 6 }, days: [{ id: 'd', key: 'A', slots: [{ id: 's1', r: 'main', p: ['chest'], sets: 4, ex: { gym: 'bench' } }, { id: 's2', r: 'sec', p: ['upperback'], sets: 4, ex: { gym: 'machine-high-row' } }] }] };
  const ws = [], T = []; for (let w = 0; w < 30; w++) { for (const d of [1, 4]) { off = (w * 7 + d) * 864e5; const s = o.s(w, d); ws.push({ id: 'w' + w + d, date: ago(0), loc: 'gym', flags: {}, pl: [['bench', 8, s.n], ['machine-high-row', 8, s.n]], exercises: [['bench', 80], ['machine-high-row', 70]].filter(() => s.n).map(([id, kg]) => ({ exId: id, rirT: 1, rr: [6, 12], sets: Array.from({ length: s.n }, () => ({ w: kg * s.k, reps: 8, rir: 1 })) })) }); }
    off = (w * 7 + 6) * 864e5; const so = o.sore ? o.sore(w) : 0, r = E.learnVolume(plan, p, { workouts: ws, fw: { rec7: 70, rec28: 68, sore: { trapez: so, brust: so }, soreN: { trapez: 4, brust: 4 }, weeks: [{ good: true, bad: 0 }, { good: true, bad: 0 }] } }); for (const k of ['T', 'low', 'rir', 'exp', 'ref', 'expEnd', 'dn', 'expNo', 'bk', 'bx']) if (r[k] !== undefined) plan.learn[k] = r[k]; T.push(r.T.upperback); n++; }
  off = 0; let turn = 0, ld = 0; for (let i = 1; i < T.length; i++) { const d = Math.sign(T[i] - T[i - 1]); if (d && ld && d !== ld) turn++; if (d) ld = d; } const m = check(T, turn); if (m) hit(m, name + ': ' + T.join(' '));
}
const up = w => 1 + w * 0.004;
vol('ein schlechtes Training', { s: (w, d) => ({ k: up(w), n: w === 6 && d === 4 ? 0 : 8 }) }, T => Math.min(...T.slice(6)) < Math.max(...T.slice(0, 6)) - 2 && 'Eine schlechte Einheit senkt die Sätze mehrere Wochen');
vol('Stillstand', { s: () => ({ k: 1, n: 8 }) }, (T, x) => x > 6 && 'Satzzahl pendelt bei Stillstand');
vol('85 % geschafft', { s: w => ({ k: up(w), n: w === 5 ? 4 : 7 }) }, (T, x) => x > 0 && 'Satzzahl steigt, obwohl nicht alle Sätze geschafft werden');
vol('Muskelkater', { s: () => ({ k: 1, n: 8 }), sore: w => w > 4 && w < 8 ? 3.2 : 2.2 }, (T, x) => x > 0 && 'Satzzahl steigt trotz spürbarem Muskelkater');

// ---------- 3. Pausen ----------
if (fs.existsSync(R + 'app.js')) { const src = fs.readFileSync(R + 'app.js', 'utf8'), a = src.indexOf('  function learnRest(a) {'), p0 = src.slice(a, src.indexOf('\n  }\n', a) + 4).trim(); if (a < 0) hit('learnRest nicht gefunden', 'app.js');
  else for (const [name, need, mode] of [['braucht 105 s', 105, 0], ['braucht 80 s', 80, 0], ['nur am Limit', 0, 1], ['jedes 2. Mal leicht', 118, 2], ['jedes 2. Mal am Limit', 0, 3]]) {
    const p = { restAdj: {} }, f = new Function('P', 'getEx', 'E', 'mmss', 'decLog', 'return ' + p0)(() => p, id => D.byId[id], E, x => x, () => { }), L = []; let br = 0;
    for (let i = 0; i < 40; i++) { const rest = 120 + ((p.restAdj['db-curl'] || {}).s || 0), easy = mode === 2 && i % 2, short = !easy && rest < need; if (short) br++; f({ exercises: [{ exId: 'db-curl', presc: { rest, role: 'iso', easy: easy ? 1 : undefined }, sets: (short ? [10, 7, 4] : [10, 10, 9]).map(r => ({ done: true, w: 14, reps: r, rir: mode === 1 || mode === 3 && i % 2 ? 0 : 2 })) }] }); L.push(rest); n++; }
    if (br > 2) hit('Pause wird immer wieder zu kurz', name + ': ' + L.join(' ')); if ((mode === 1 || mode === 3) && L[39] < 120) hit(mode === 3 ? 'Pause gekürzt, obwohl es nie zwei gute Trainings in Folge waren' : 'Pause gekürzt, obwohl am Limit', L.join(' ')); } }

const K = Object.keys(bad); for (const k of K) console.log('FAIL ' + bad[k] + ' × ' + k + '\n     ' + ex1[k]);
console.log(K.length ? '\n' + K.length + ' Regeln verletzt (' + n + ' Entscheidungen)' : n + ' Entscheidungen hintereinander geprüft, 0 Verstöße'); process.exit(K.length ? 1 : 0);
