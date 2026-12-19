// Bewegungsregeln für Übungsfiguren (4.9.3, Nutzerwunsch 18.12.: „worauf bei der Bewegung achten, 95 % müssen passen“).
// Aufruf: node tools/figreview.js [übung-id …]   – ohne Angabe alle Übungen; Ausgabe nur Auffälligkeiten.
// Regeln (je Übungsart):
//  • Sprung    – kein Bild darf von einem zum nächsten springen (Schlüsselbilder mit Winkel UND Handziel mischen sich weich, Verkürzung ars/ths in allen Bildern).
//  • Oberarm   – Curls, Trizepsdrücken/-strecken, Kickbacks: der Oberarm bleibt am Platz (≤ 22° Drift gegen den Rumpf), nur der Unterarm bewegt sich.
//  • Seitheben – Arme fast gestreckt (Ellbogenwinkel ≥ 150°), Hand höchstens knapp über Schulterhöhe.
//  • Hantel    – Hammergriff: Hantel dreht sich mit dem Unterarm (Blender-Werkstatt, `ROTN`); Curl: Hantel dreht von Neutral zu Handfläche oben (`SUPI`).
// Zusätzlich `node tools/figcheck.js` (Knie/Ellbogen-Richtung, Boden, Brust).
global.window = global; require('../exercises.js'); require('../figures.js');
const D = window.EXDB, F = window.FIG; const want = process.argv.slice(2);
const deg = r => r * 180 / Math.PI;
const ang = (a, b) => deg(Math.atan2(b[0] - a[0], b[1] - a[1]));
const FIXED = /curl|pushdown|tri-ext|kickback|skull|pressdown|extension|preacher/i;
const NOT_FIXED = /leg-curl|hamstring|nordic|wrist|back-ext|hip-|knee|ring-curl|sliding|towel|seated-leg|ring-tri-ext/i; // Ring-Übungen: Körper bewegt sich mit
const LATERAL = /lateral(?!-lunge)/i;
const KNOWN = { 'incline-db-fly': 'Arm klappt bei einem Bild um (offen, nicht in Plan/Favoriten)' }; // bekannte, noch offene Fälle
const out = [];
for (const ex of D.list) {
  if (want.length && !want.includes(ex.id)) continue;
  let r, f; try { r = F._resolve(ex); f = F._frames(r.k, 11); } catch (e) { out.push([ex.id, 'FEHLER ' + e.message]); continue; }
  const issues = []; const id = ex.id;
  const J = ['el', 'ha', 'kn', 'an']; const steps = [];
  for (let i = 1; i < f.length; i++) { let m = 0; for (const j of J) for (const s of [0, 1]) { const a = f[i - 1][j][s], b = f[i][j][s]; m = Math.max(m, Math.hypot(a[0] - b[0], a[1] - b[1])); } steps.push(m); }
  const mx = Math.max(...steps), srt = [...steps].sort((a, b) => a - b), med = srt[Math.floor(srt.length / 2)] || 0;
  if (mx > 22 && mx > 5 * Math.max(med, 1) && r.k.length === 2) issues.push('SPRUNG max ' + mx.toFixed(0) + ' (Median ' + med.toFixed(1) + ')');
  let range = 0;
  for (const arm of [0, 1]) {
    const u = f.map(q => { const a = ang(q.shs[arm], q.el[arm]); const ta = deg(Math.atan2(q.sh[0] - q.hip[0], -(q.sh[1] - q.hip[1]))); return a - (ta + 180); });
    const b0 = u[0], w = u.map(x => ((x - b0 + 540) % 360) - 180); range = Math.max(range, Math.max(...w) - Math.min(...w));
  }
  if (FIXED.test(id) && !NOT_FIXED.test(id) && range > 22) issues.push('OBERARM wandert ' + range.toFixed(0) + '°');
  if (LATERAL.test(id) && !/cable-lateral-front/.test(id)) {
    let worstBend = 0, worstUp = -99;
    for (const q of f) for (const s of [0, 1]) {
      const sh = q.shs[s], el = q.el[s], ha = q.ha[s];
      let bend = Math.abs(((ang(sh, el) - ang(el, ha) + 540) % 360) - 180); worstBend = Math.max(worstBend, bend);
      worstUp = Math.max(worstUp, sh[1] - ha[1]); // >0 = Hand über der Schulter
    }
    if (worstBend > 35) issues.push('ARM zu stark gebeugt (' + worstBend.toFixed(0) + '°)');
    if (worstUp > 12) issues.push('HAND über Schulterhöhe (+' + worstUp.toFixed(0) + ' px)');
  }
  out.push([id, issues.join('; ') || 'ok', range.toFixed(0)]);
}
const known = out.filter(o => o[1] !== 'ok' && KNOWN[o[0]]); known.forEach(o => console.log('bekannt offen:', o[0], '–', KNOWN[o[0]]));
const bad = out.filter(o => o[1] !== 'ok' && !KNOWN[o[0]]); console.log('geprüft', out.length, 'auffällig', bad.length);
for (const b of bad) console.log(b[0].padEnd(28), b[1]);
if (want.length) for (const o of out) console.log(o.join(' | '));
process.exitCode = bad.length ? 1 : 0;
