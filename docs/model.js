/* Satzwerk 3.70: Persönliches Lernmodell (nur Anzeige, ändert keine Empfehlung).
   Reines JS, lokal, ohne Netz. Aus den Trainings: Trend je Übung, Wochensätze je Muskel, Konfidenz.
   Unter den Mindestdaten sagt es nur „noch zu wenig Daten“. Keine medizinischen Aussagen. */
(function (root) {
  'use strict';
  const DAY = 86400000;
  /* 3.75: Gates nach EINHEITEN, nicht nach Kalender (Nutzer trainiert 1–3× pro Woche, oft 1×).
     Trend je Übung ab 3 Einheiten, gesamt „genug“ ab 3 Einheiten, je Muskel ab 2 aktiven Wochen. */
  const MIN = { sessions: 3, activeWeeks: 2, totalSessions: 3, fewSessions: 6, weeks: 12, weeksFew: 24 };
  const t = d => new Date(d + 'T12:00:00').getTime();
  const med = a => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
  function theilSen(pts) { // Steigung je x-Einheit, robust gegen Ausreißer
    const sl = [];
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const dx = pts[j].x - pts[i].x; if (dx > 0) sl.push((pts[j].y - pts[i].y) / dx); }
    return sl.length ? med(sl) : 0;
  }
  const label = c => c < 0.35 ? 'gering' : c < 0.7 ? 'mittel' : 'hoch';
  const wkOf = d => Math.floor((t(d) / DAY + 3) / 7); // Wochennummer (Mo-basiert genügt für „gleiche Woche“)
  /* series: [{date, v}] aufsteigend. x-Achse = Einheitennummer (nicht Kalendertage): Wochen ohne Training
     zählen so nie als Stillstand. Umrechnung auf %/Woche: Steigung je Einheit × Einheiten je AKTIVER Woche. */
  function exerciseTrend(series) {
    const s = series.filter(p => p.v > 0).slice(-10), n = s.length;
    if (n < MIN.sessions) return { status: 'zuwenig', n, conf: 0, confLabel: 'gering' };
    const aw = new Set(s.map(p => wkOf(p.date))).size;
    const span = (t(s[n - 1].date) - t(s[0].date)) / (7 * DAY);
    const base = med(s.map(p => p.v));
    const slope = theilSen(s.map((p, i) => ({ x: i, y: p.v }))); // je Einheit
    const rate = base ? slope * (n / aw) / base * 100 : 0; // % je aktive Woche
    // Güte des Fits: mittlere Abweichung von der Geraden (Median-Achsenabschnitt) relativ zum Niveau
    const ic = med(s.map((p, i) => p.v - slope * i));
    const res = med(s.map((p, i) => Math.abs(p.v - (ic + slope * i)))), good = base ? Math.max(0, 1 - 5 * res / base) : 0;
    const conf = n / (n + 4) * good;
    const out = { n, spanWeeks: Math.round(span * 10) / 10, activeWeeks: aw, ratePct: Math.round(rate * 10) / 10, conf: Math.round(conf * 100) / 100, confLabel: label(conf) };
    const v = s.map(p => p.v), last3 = v.slice(-3), early = v.slice(0, -3);
    if (early.length) {
      const sinking = v[n - 1] < v[n - 2] && v[n - 2] < v[n - 3] && v[n - 3] < v[n - 4] && v[n - 1] <= v[n - 4] * 0.97;
      if (sinking || (rate <= -1 && med(last3) <= med(early) * 0.97)) return Object.assign(out, { status: 'rueckgang' });
    }
    if (rate >= 0.5) return Object.assign(out, { status: 'fortschritt' });
    // Plateau: ≥ 3 Einheiten in Folge ohne neue Bestleistung
    if (early.length && Math.max.apply(null, last3) <= Math.max.apply(null, early)) return Object.assign(out, { status: 'plateau' });
    return Object.assign(out, { status: 'stabil' });
  }
  function weekKey(E, date) { const d = E.startOfWeek(t(date)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  /* opts: {E, getEx, bw, today, weeks} */
  function build(workouts, opts) {
    const E = opts.E, today = opts.today || new Date().toISOString().slice(0, 10);
    const all = (workouts || []).filter(w => w && w.date && w.date <= today);
    // Fenster: letzte 12 Wochen, bei < 6 Einheiten insgesamt bis 24 Wochen zurück
    const nW = opts.weeks || (all.length < MIN.fewSessions ? MIN.weeksFew : MIN.weeks);
    const cut = new Date(t(today) - nW * 7 * DAY).toISOString().slice(0, 10);
    const ws = all.filter(w => w.date >= cut);
    const thisWk = weekKey(E, today);
    const byWk = {};
    for (const w of ws) { const k = weekKey(E, w.date); if (k !== thisWk) (byWk[k] = byWk[k] || []).push(w); }
    const keys = Object.keys(byWk).sort().slice(-nW);
    const active = keys.length;
    const out = { enough: all.length >= MIN.totalSessions, sessions: all.length, activeWeeks: active, windowWeeks: nW, exercises: {}, muscles: {}, notes: [] };
    // Übungen
    const ids = {}; for (const w of ws) for (const e of w.exercises || []) if (e.exId) ids[e.exId] = 1;
    for (const id of Object.keys(ids)) {
      const ex = opts.getEx(id); if (!ex || ex.kind === 'int') continue;
      const series = E.historyFor(id, ws).map(h => ({ date: h.date, v: E.sessionBest(ex, h.entry, h.bw || opts.bw) }));
      out.exercises[id] = exerciseTrend(series);
    }
    // Muskeln: Wochensätze der letzten Wochen mit Training
    const per = keys.map(k => E.weeklyMuscleSets(byWk[k], '0000-00-00'));
    const mus = {}; per.forEach(r => { for (const m in r) (mus[m] = mus[m] || []).push(r[m]); });
    for (const m in mus) {
      const a = mus[m], act = a.filter(v => v > 0).length; if (!act) continue;
      const mean = a.reduce((x, y) => x + y, 0) / a.length;
      const sd = Math.sqrt(a.reduce((x, y) => x + (y - mean) * (y - mean), 0) / a.length);
      const conf = act / (act + 4);
      out.muscles[m] = { mean: Math.round(mean * 10) / 10, sd: Math.round(sd * 10) / 10, activeWeeks: act, conf: Math.round(conf * 100) / 100, confLabel: label(conf), enough: act >= MIN.activeWeeks };
    }
    // Mögliche Ursachen (nur Hinweise aus deinen Daten, keine Diagnose)
    for (const id in out.exercises) {
      const x = out.exercises[id]; if (x.status !== 'plateau' && x.status !== 'rueckgang') continue;
      const ex = opts.getEx(id), c = [];
      const m = ex && ex.prim && ex.prim[0] && out.muscles[ex.prim[0]];
      if (m && m.enough && m.mean < 6) c.push('wenig Sätze für diesen Muskel (Ø ' + m.mean + ' pro Woche)');
      if (m && m.enough && m.sd > m.mean * 0.6 && m.mean > 0) c.push('sehr unregelmäßiges Training');
      if (active < 6 || keys.length && ws.filter(w => w.date >= keys[Math.max(0, keys.length - 4)]).length < 4) c.push('wenige Einheiten in letzter Zeit');
      if (x.status === 'rueckgang') c.push('Erholung, Schlaf und Essen prüfen');
      x.causes = c.slice(0, 3);
    }
    // 3.74: Zeiträume 4/8/12 Wochen (nur abgeschlossene Wochen): Einheiten und harte Sätze je Woche
    const allKeys = Object.keys(byWk).sort(); const lastWk = allKeys.length ? allKeys[allKeys.length - 1] : null;
    const wkBack = n => { if (!lastWk) return []; const d0 = new Date(thisWk + 'T12:00:00'); const res = []; for (let i = 1; i <= n; i++) { const d = new Date(d0); d.setDate(d.getDate() - 7 * i); res.push(weekKey(E, d.toISOString().slice(0, 10))); } return res; };
    const setsOf = w => (w.exercises || []).reduce((t, e) => t + (e.sets || []).filter(z => z.done !== false).length, 0);
    out.periods = [4, 8, 12].map(n => { const ks = wkBack(n); const wsN = ks.flatMap(k => byWk[k] || []); return { weeks: n, sessions: wsN.length, perWeek: Math.round(wsN.length / n * 10) / 10, setsPerWeek: Math.round(wsN.reduce((t, w) => t + setsOf(w), 0) / n * 10) / 10 }; });
    out.counts = { fortschritt: 0, plateau: 0, rueckgang: 0, stabil: 0, zuwenig: 0 };
    for (const id in out.exercises) out.counts[out.exercises[id].status]++;
    return out;
  }
  /* Kurzbericht als Text zum Einfügen in Claude (lokal erzeugt, nichts wird gesendet). names: {exId: Name}, mus: {id: Name} */
  function toText(r, names, mus, today) {
    const L = ['Satzwerk-Auswertung vom ' + today, 'Trainings: ' + r.sessions + ', aktive Wochen (letzte ' + (r.windowWeeks || 12) + '): ' + r.activeWeeks + (r.enough ? '' : ' – noch zu wenig Daten (unter 3 Einheiten)'), ''];
    if (r.periods) { L.push('Zeiträume (abgeschlossene Wochen):'); r.periods.forEach(q => L.push('- letzte ' + q.weeks + ' Wochen: ' + q.sessions + ' Einheiten (Ø ' + q.perWeek + '/Woche), Ø ' + q.setsPerWeek + ' Sätze/Woche')); L.push(''); }
    L.push('Sätze pro Woche je Muskel (Ø, Streuung, Sicherheit):');
    Object.keys(r.muscles).sort((a, b) => r.muscles[b].mean - r.muscles[a].mean).forEach(m => { const x = r.muscles[m]; L.push('- ' + ((mus && mus[m]) || m) + ': ' + x.mean + ' (±' + x.sd + '), ' + x.activeWeeks + ' Wochen, Sicherheit ' + x.confLabel); });
    L.push('', 'Übungen mit Trend (Veränderung der besten Satzleistung je Woche):');
    const ids = Object.keys(r.exercises).filter(i => r.exercises[i].status !== 'zuwenig').sort((a, b) => r.exercises[b].conf - r.exercises[a].conf).slice(0, 25);
    ids.forEach(i => { const x = r.exercises[i]; L.push('- ' + ((names && names[i]) || i) + ': ' + x.status + ', ' + x.ratePct + ' %/Woche, ' + x.n + ' Einheiten, Sicherheit ' + x.confLabel + (x.causes && x.causes.length ? ', mögliche Gründe: ' + x.causes.join('; ') : '')); });
    if (!ids.length) L.push('- noch keine ausreichenden Verläufe');
    if (r.rec && r.rec.all) { const q = r.rec; L.push('', 'Vorschläge im Startfenster: ' + q.acc + ' von ' + q.all + ' angenommen' + (q.enough ? '; beste Satzleistung beim nächsten Mal: angenommen Ø ' + q.yes.mean + ' %, abgelehnt Ø ' + q.no.mean + ' %' : ' (noch zu wenig Verlauf für einen Vergleich)')); }
    if (r.supp) { const q = r.supp; L.push('', 'Supplemente seit ' + q.since + ': an ' + q.yes + ' Trainingstagen alle genommen, an ' + q.no + ' nicht alle' + (q.enough ? '; Leistung an Tagen mit allen Supplementen ' + (q.diffPct >= 0 ? '+' : '') + q.diffPct + ' % gegenüber den anderen (Trend, nicht belastbar – nur Zusammenhang, kein Beweis)' : ' – noch zu wenig Tage für einen Vergleich (erst ab 56 Tagen und je 6 Trainingstagen)')); }
    L.push('', 'Bitte bewerte vorsichtig: Ziel Muskelaufbau, keine medizinischen Aussagen, bei geringer Sicherheit nur Hinweise, keine Pläne ändern ohne Rückfrage.');
    return L.join('\n');
  }
  /* 3.73 (Phase 6): Feedbackschleife – wie ging es nach angenommenen bzw. abgelehnten Vorschlägen weiter? log: profile.recLog */
  /* 4.6.9 (Nutzerwunsch): Supplemente gegen Leistung. supp = Formwerk-Liste {list:[{id}], log:{datum:[ids]}} (nur lesen).
     Je Trainingstag: alle Supplemente genommen? Leistung = Ø (beste Satzleistung ÷ Ø dieser Übung) über Übungen mit ≥ 3 Einheiten. */
  function suppEffect(workouts, supp, E, getEx, bw, today) {
    if (!supp || !supp.list || !supp.list.length || !supp.log) return null;
    const dates = Object.keys(supp.log).sort(); if (!dates.length) return null; const start = dates[0];
    const ws = (workouts || []).filter(w => w && w.date && w.date >= start);
    const all = (workouts || []).filter(w => w && w.date);
    const mean = {}; const ser = {};
    for (const w of all) for (const e of w.exercises || []) { if (!e.exId) continue; const ex = getEx(e.exId); if (!ex || ex.kind === 'int') continue; const v = E.sessionBest(ex, e, w.bw || bw); if (v > 0) (ser[e.exId] = ser[e.exId] || []).push(v); }
    for (const id in ser) if (ser[id].length >= 3) mean[id] = ser[id].reduce((a, b) => a + b, 0) / ser[id].length;
    const yes = [], no = [];
    for (const w of ws) {
      const rel = []; for (const e of w.exercises || []) { if (!mean[e.exId]) continue; const ex = getEx(e.exId); const v = E.sessionBest(ex, e, w.bw || bw); if (v > 0) rel.push(v / mean[e.exId]); }
      if (!rel.length) continue; const r = rel.reduce((a, b) => a + b, 0) / rel.length;
      const taken = new Set(supp.log[w.date] || []); (supp.list.every(x => taken.has(x.id)) ? yes : no).push(r);
    }
    const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    // 4.9: Vergleich erst ab ≥ 56 Tagen seit dem ersten Eintrag UND ≥ 6 Trainingstagen je Seite; immer nur „Trend, nicht belastbar“
    const days = Math.round((new Date((today || new Date().toISOString().slice(0, 10)) + 'T12:00:00') - new Date(start + 'T12:00:00')) / 864e5);
    const out = { since: start, days, yes: yes.length, no: no.length, enough: days >= 56 && yes.length >= 6 && no.length >= 6, note: 'Trend, nicht belastbar' };
    out.diffPct = out.enough ? Math.round((avg(yes) - avg(no)) * 1000) / 10 : null;
    return out;
  }
  function recStats(log) {
    const done = (log || []).filter(x => x && x.after && typeof x.after.perf === 'number');
    const grp = a => { const v = done.filter(x => !!x.acc === a).map(x => x.after.perf); return { n: v.length, mean: v.length ? Math.round(v.reduce((p, q) => p + q, 0) / v.length * 10) / 10 : null }; };
    const all = (log || []).length, acc = (log || []).filter(x => x && x.acc).length;
    const yes = grp(true), no = grp(false);
    return { all, acc, rated: done.length, yes, no, enough: yes.n >= 3 && no.n >= 3 };
  }
  const api = { suppEffect, recStats, toText, build, exerciseTrend, MIN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MODEL = api;
})(typeof window !== 'undefined' ? window : globalThis);
