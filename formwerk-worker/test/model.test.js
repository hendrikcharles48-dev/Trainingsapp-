// Tests: node test/model.test.js  (ohne Abhängigkeiten)
import assert from 'node:assert/strict';
import { applySoreness, recoveryCheck, loadSpike, sleepPerf, weekView, painToday, applyPain, applyFeel, recovery, zToScore, dayLoad, muscleFatigue, recommend, buildSummary, addDays, effort, loadScore, calibrate, baseballDay, withCheckinBaseball, physio, weekday, prefillFor, recoveryCore, sleepView, applyLife, baselines, detectBaseball, volumeSignals, readinessFor, soreCat } from '../src/model.js';
import { mergeDays, activityFrom } from '../src/normalize.js';
import worker, { FormwerkStore } from '../src/index.js';
import { FakeStorage, installFakeGarmin, counter } from './fakes.js';

let fails = 0, n = 0;
async function t(name, fn) { n++; try { await fn(); console.log('ok  ', name); } catch (e) { fails++; console.log('FAIL', name, '\n    ', e && e.stack || e); } }

const today = '2026-11-14';
function synthDays(nDays, f) {
  const days = {};
  for (let k = 0; k < nDays; k++) { const d = addDays(today, -k); days[d] = Object.assign({ date: d, hrv: 55 + (k % 5) - 2, rhr: 52 + (k % 3) - 1, sleep: { total: 7.6 * 3600, deep: 1.3 * 3600, rem: 1.7 * 3600, light: 4.6 * 3600, awake: 0.3 * 3600, score: 78 } }, f ? f(k, d) : {}); }
  return days;
}

await t('z → Punkte: Basis 71, −1 SD 43, −2 SD 18', () => {
  assert.equal(Math.round(zToScore(0)), 71); assert.equal(Math.round(zToScore(-1)), 43); assert.equal(Math.round(zToScore(-2)), 18);
});
await t('Erholung: normaler Tag grün/knapp, Werte transparent', () => {
  const r = recovery(synthDays(40), today);
  assert.ok(r.score >= 55 && r.score <= 85, 'score ' + r.score);
  assert.equal(r.parts.length, 3); assert.equal(r.building, false); assert.ok(r.why.length === 3);
});
await t('Erholung: niedrige HRV + hoher Ruhepuls → rot', () => {
  const days = synthDays(40); days[today].hrv = 38; days[today].rhr = 60; days[today].sleep.total = 5 * 3600;
  const r = recovery(days, today);
  assert.equal(r.color, 'red', 'score ' + r.score);
  assert.match(r.why[0].text, /unter deiner Basis|Schläge über/);
});
await t('Erholung: Basis im Aufbau bei < 5 Nächten', () => {
  const r = recovery(synthDays(3), today); assert.equal(r.building, true); assert.equal(r.score, null);
});
await t('Erholung: Body Battery fließt nicht ein', () => {
  const a = synthDays(40), b = synthDays(40); b[today].bbHigh = 5; a[today].bbHigh = 100;
  assert.equal(recovery(a, today).score, recovery(b, today).score);
});
await t('Belastung: Zonen-TRIMP und Skala', () => {
  const L = dayLoad({ steps: 3000 }, [{ id: 1, dur: 3600, zones: [600, 1200, 1200, 600, 0] }], { rest: 50, max: 190 });
  assert.equal(L.trimp, 10 + 40 + 60 + 40); assert.equal(L.score, loadScore(150));
  assert.ok(L.score > 40 && L.score < 60);
});
await t('Belastung: ohne Zonen Banister-TRIMP', () => {
  const L = dayLoad({}, [{ id: 1, dur: 5400, avgHr: 120 }], { rest: 55, max: 190 });
  assert.ok(L.trimp > 50 && L.trimp < 200, 'trimp ' + L.trimp);
});
await t('Muskeln: 5 harte Beinsätze → Beine vorn müde, nach 3 Tagen erholt', () => {
  const now = Date.parse('2026-11-14T08:00:00Z');
  const s = [{ id: 'a', date: '2026-11-13', end: now - 14 * 3600e3, exercises: [{ muscles: { primary: ['quads', 'glutes'], secondary: ['hams'] }, sets: Array(5).fill({ reps: 8, rir: 1 }) }] }];
  const m = muscleFatigue(s, [], now);
  assert.equal(m.find(x => x.k === 'vorn').status, 'tired');
  assert.equal(m.find(x => x.k === 'brust').status, 'fresh');
  const later = muscleFatigue(s, [], now + 72 * 3600e3);
  assert.equal(later.find(x => x.k === 'vorn').status, 'fresh');
});
await t('Muskeln: Baseball belastet Schultern/Rumpf', () => {
  const now = Date.parse('2026-11-14T08:00:00Z');
  const m = muscleFatigue([], [{ type: 'baseball', dur: 7200, trimp: 250, ts: now - 12 * 3600e3 }], now);
  assert.ok(m.find(x => x.k === 'rumpf').pct > 0 && m.find(x => x.k === 'schultern').pct > 0);
});
await t('Reserve → Anstrengung', () => { assert.equal(effort(0), 1.15); assert.equal(effort(2), 0.85); assert.equal(effort(null), 0.8); });
const fresh = ['brust', 'lat', 'trapez', 'schultern', 'bizeps', 'trizeps', 'griff', 'rumpf', 'vorn', 'hinten', 'waden'].map(k => ({ k, label: k, status: 'fresh' }));
await t('Empfehlung: grün an Samstag → Kraft voll', () => {
  const r = recommend({ date: '2026-11-14', rec: { color: 'green', hasData: true }, muscles: fresh, sessions: [], ratio: null, sleepPart: { ofNeed: 100 }, now: Date.now() });
  assert.equal(r.level, 'full'); assert.equal(r.title, 'Kraft voll');
});
await t('Empfehlung: grün an Baseball-Dienstag → höchstens leicht', () => {
  const r = recommend({ date: '2026-11-10', rec: { color: 'green', hasData: true }, muscles: fresh, sessions: [], ratio: null, sleepPart: { ofNeed: 100 }, settings: { sportDays: [1, 3] }, now: Date.now() });
  assert.equal(r.level, 'light'); assert.ok(r.sportToday); assert.ok(!r.good.includes('vorn'));
});
await t('Empfehlung: rot → Pause; Training heute → erledigt', () => {
  assert.equal(recommend({ date: today, rec: { color: 'red', hasData: true }, muscles: fresh, sessions: [], now: Date.now() }).level, 'rest');
  assert.equal(recommend({ date: today, rec: { color: 'green', hasData: true }, muscles: fresh, sessions: [{ date: today, end: Date.now() }], now: Date.now() }).level, 'done');
});
await t('Zusammenfassung baut 90 Tage Verlauf', () => {
  const s = buildSummary({ days: synthDays(120), actsByDate: {}, sessions: [], settings: {}, today, now: Date.parse(today + 'T07:00:00Z') });
  assert.equal(s.history.length, 90); assert.ok(s.recovery.score != null); assert.ok(s.sleep.has);
});
await t('Normalisieren: bekannte Garmin-Formen', () => {
  const d = mergeDays({
    hrv: [{ hrvSummaries: [{ calendarDate: '2026-11-13', lastNightAvg: 61, weeklyAvg: 58, status: 'BALANCED', baseline: { balancedLow: 50, balancedUpper: 66 } }] }],
    sleep: [{ dailySleepDTO: { calendarDate: '2026-11-13', sleepTimeSeconds: 27000, deepSleepSeconds: 5000, remSleepSeconds: 6000, lightSleepSeconds: 15000, awakeSleepSeconds: 900, sleepScores: { overall: { value: 81 } } }, restingHeartRate: 50 }],
    daily: [{ data: [{ calendarDate: '2026-11-13', restingHeartRate: 49, totalSteps: 9000, averageStressLevel: 28 }] }],
    bb: [[{ date: '2026-11-13', charged: 60, drained: 55, bodyBatteryValuesArray: [[1, 30], [2, 90], [3, 25]] }]]
  });
  const x = d['2026-11-13'];
  assert.equal(x.hrv, 61); assert.equal(x.rhr, 49); assert.equal(x.sleep.total, 27000); assert.equal(x.sleep.score, 81); assert.equal(x.bbHigh, 90); assert.equal(x.steps, 9000);
  const a = activityFrom({ activityId: 5, activityName: 'Baseball', activityType: { typeKey: 'baseball' }, startTimeLocal: '2026-11-12 18:30:00', duration: 7200, averageHR: 118, hrTimeInZone_1: 1000, hrTimeInZone_2: 2000 });
  assert.equal(a.date, '2026-11-12'); assert.equal(a.type, 'baseball'); assert.deepEqual(a.zones, [1000, 2000, 0, 0, 0]);
});

await t('Lernen: wer länger Muskelkater hat, bekommt einen höheren Faktor', () => {
  const today = '2026-11-14'; const sessions = [], checkins = [];
  for (let w = 0; w < 8; w++) {
    const d = addDays(today, -7 * w - 3);
    sessions.push({ id: 's' + w, date: d, end: Date.parse(d + 'T18:00:00Z'), exercises: [{ muscles: { primary: ['quads'], secondary: [] }, sets: Array(3).fill({ rir: 1 }) }] });
    checkins.push({ date: addDays(d, 2), sore: { vorn: 2 } }); // zwei Tage später noch starker Muskelkater
  }
  const c = calibrate({ sessions, allActs: {}, checkins, today, hr: { rest: 50, max: 190 } });
  assert.ok(c.groups.vorn.s > 1.2, 'Faktor ' + JSON.stringify(c.groups.vorn));
  const base = muscleFatigue(sessions.slice(0, 1), [], Date.parse(addDays(today, -1) + 'T08:00:00Z'));
  const cal = muscleFatigue(sessions.slice(0, 1), [], Date.parse(addDays(today, -1) + 'T08:00:00Z'), c.groups);
  assert.ok(cal.find(m => m.k === 'vorn').pct > base.find(m => m.k === 'vorn').pct);
});

await t('Baseball: feste Zeiten zählen automatisch, abwählbar, sonst antippen', () => {
  const S = { sportDays: [0], sportTimes: { 0: { from: '19:00', dur: 90, since: '2026-11-01' } } }; // 0 = Montag
  const mo = '2026-11-09', di = '2026-11-10', moAlt = '2026-10-26';
  assert.equal(baseballDay({}, S, mo, {}).on, true);
  assert.equal(baseballDay({}, S, moAlt, {}).on, false, 'vor „since“ nicht rückwirkend');
  assert.equal(baseballDay({ [mo]: { bbToday: false } }, S, mo, {}).on, false, 'heute abgewählt');
  assert.equal(baseballDay({ [di]: { bb: false } }, S, mo, {}).on, false, 'am Morgen danach abgewählt');
  assert.equal(baseballDay({ [di]: { bbToday: true } }, S, di, {}).on, true, 'Dienstag angetippt');
  assert.equal(baseballDay({}, S, di, {}).on, false);
  const acts = withCheckinBaseball({}, {}, null, 0, S, '2026-11-15', 20);
  assert.equal(acts[mo][0].time, '19:00'); assert.equal(acts[mo][0].dur, 5400); assert.ok(!acts[di]);
});

await t('Signale: Stresszeichen und leichtere Woche', () => {
  const days = synthDays(45, (k) => ({ sleep: { total: 7.5 * 3600, resp: 14 + (k % 3) * 0.2, spo2: 95 } }));
  let sig = physio(days, today, [], {});
  assert.equal(sig.stress.flag, false); assert.equal(sig.deload.suggest, false);
  days[today].sleep.resp = 17.5; days[today].rhr = 58;
  sig = physio(days, today, [], {});
  assert.equal(sig.stress.flag, true, JSON.stringify(sig.stress)); assert.ok(sig.stress.reasons.length >= 2);
  const d2 = synthDays(45); for (let k = 0; k < 7; k++) { d2[addDays(today, -k)].hrv = 40; d2[addDays(today, -k)].rhr = 57; }
  sig = physio(d2, today, [], {});
  assert.equal(sig.deload.suggest, true, JSON.stringify(sig.deload));
  const r = buildSummary({ days, actsByDate: {}, sessions: [], settings: {}, today, now: Date.parse(today + 'T07:00:00Z') });
  assert.equal(r.recommendation.title, 'Locker bleiben'); assert.equal(r.prefill.tf.en, 0);
});
await t('Vorschläge: Tagesform und Wochen-Check-in aus Formwerk', () => {
  const days = synthDays(45);
  const ckBy = {}; for (let i = 0; i < 4; i++) ckBy[addDays(today, -i)] = { date: addDays(today, -i), sore: i === 1 ? { vorn: 2 } : {}, pain: {} };
  const s = buildSummary({ days, actsByDate: { [addDays(today, -2)]: [{ id: 1, type: 'baseball', dur: 7200, time: '18:00' }] }, sessions: [], settings: {}, today, now: Date.parse(today + 'T07:00:00Z'), checkins: Object.values(ckBy) });
  assert.ok([1, 2].includes(s.prefill.tf.en)); assert.ok([1, 2].includes(s.prefill.tf.sl));
  const w = s.prefill.week.ans; assert.equal(w.sore, 3); assert.equal(w.pain, 0); assert.equal(w.sport, 1); assert.ok(w.exh >= 1 && w.exh <= 5); assert.ok(w.sleep >= 1);
  assert.ok(Array.isArray(s.body.insights.strengthDays.idx));
});

await t('Skala 1–5: alte Check-ins werden umgerechnet', async () => {
  const { normCheckin } = await import('../src/model.js');
  const c = normCheckin({ date: '2026-11-01', sore: { vorn: 2, brust: 1 }, pain: { knie: 3 } });
  assert.deepEqual(c.sore, { vorn: 4, brust: 2 }); assert.deepEqual(c.pain, { knie: 4 }); assert.equal(c.v, 5);
  assert.deepEqual(normCheckin({ date: 'x', v: 5, sore: { vorn: 2 } }).sore, { vorn: 2 });
});

await t('Nacht ohne Messung: geschätzt statt Tages-Ruhepuls, eigene Schlafangabe zählt', () => {
  const days = synthDays(40);
  delete days[today].hrv; delete days[today].sleep; days[today].rhr = 60; days[today].syncedUntil = today + 'T12:15:00.0'; days[today].noMeasureMin = 420;
  assert.equal(recoveryCore(days, today).score, null, 'Tages-Ruhepuls zählt nicht');
  const prev = recoveryCore(days, addDays(today, -1)).score;
  let s = buildSummary({ days, actsByDate: {}, sessions: [], settings: {}, today, now: Date.parse(today + 'T12:00:00Z') });
  assert.equal(s.recovery.estimated, true); assert.ok(Math.abs(s.recovery.score - prev) <= 12, s.recovery.score + ' vs ' + prev);
  assert.equal(s.vitals.rhrDay, true); assert.ok(s.recommendation.notes.some(n => /geschätzt/.test(n)));
  s = buildSummary({ days, actsByDate: {}, sessions: [], settings: {}, today, now: Date.parse(today + 'T12:00:00Z'), checkins: [{ date: today, v: 5, sore: {}, pain: {}, sleepEst: { h: 5, q: 0 }, partial: true }] });
  assert.ok(s.recovery.score < prev, 'kurze schlechte Nacht senkt die Schätzung'); assert.equal(s.prefill.tf.sl, 0);
  // noch nicht synchronisiert → keine Schätzung, sondern „noch keine Werte“
  delete days[today].syncedUntil;
  s = buildSummary({ days, actsByDate: {}, sessions: [], settings: {}, today, now: Date.parse(today + 'T06:00:00Z') });
  assert.equal(s.recovery.score, null); assert.ok(!s.recovery.estimated);
});

await t('Teilnacht: zu kurzer Schlaf mit Messlücke zählt nicht, eigene Angabe schon', () => {
  const days = synthDays(40); days[today].sleep = Object.assign({}, days[today].sleep, { total: 3.5 * 3600 }); days[today].noMeasureMin = 240; days[today].syncedUntil = today + 'T09:00:00.0';
  assert.equal(sleepView(days, today).reason, 'partial');
  const full = buildSummary({ days, actsByDate: {}, sessions: [], settings: {}, today, now: Date.parse(today + 'T09:00:00Z') });
  assert.ok(full.recovery.partialNight); assert.ok(!full.recovery.parts.some(p => p.k === 'sleep' && !p.est));
  const short = recoveryCore(days, today).score; assert.ok(full.recovery.score > short, 'ohne Strafe für Messlücke höher: ' + full.recovery.score + ' > ' + short);
  const withEst = buildSummary({ days, actsByDate: {}, sessions: [], settings: {}, today, now: Date.parse(today + 'T09:00:00Z'), checkins: [{ date: today, v: 5, sore: {}, pain: {}, sleepEst: { h: 8, q: 2 }, partial: true }] });
  assert.ok(withEst.recovery.parts.some(p => p.est));
});
await t('Krank: Pause, Tag zählt nicht zur Basis', () => {
  const days = synthDays(40); const sickDay = addDays(today, -3); days[sickDay].hrv = 45; days[sickDay].rhr = 55;
  const s = buildSummary({ days, actsByDate: {}, sessions: [], settings: {}, today, now: Date.parse(today + 'T08:00:00Z'), checkins: [{ date: sickDay, v: 5, sore: {}, pain: {}, sick: true }, { date: today, v: 5, sore: {}, pain: {}, sick: true }] });
  assert.equal(s.recommendation.title, 'Krank – Pause'); assert.equal(s.prefill.tf.en, 0);
  const marked = Object.assign({}, days, { [sickDay]: Object.assign({}, days[sickDay], { sick: true }) });
  assert.ok(baselines(marked, today).rhr < baselines(days, today).rhr, 'kranker Tag hebt die Ruhepuls-Basis nicht mehr');
});
await t('Wiedereinstieg nach ≥ 10 Tagen ohne Kraft, Uhr-Krafttraining zählt', () => {
  const old = [{ id: 'a', date: addDays(today, -14), end: Date.parse(addDays(today, -14) + 'T18:00:00Z'), exercises: [] }];
  const r = applyLife({ level: 'full', title: 'Kraft voll', text: '', notes: [], good: [] }, { today, ck: null, allStrength: old, watchStrength: [], rec: {} });
  assert.equal(r.title, 'Wiedereinstieg'); assert.equal(r.level, 'light');
  for (const [d, re, no] of [[12, /wie geplant/, /⅔/], [30, /eine Stufe leichter/, /⅔/], [60, /⅔/, /wie geplant/]]) { const x = applyLife({ level: 'full', title: 'Kraft voll', text: '', notes: [], good: [] }, { today, ck: null, allStrength: [{ date: addDays(today, -d) }], watchStrength: [], rec: {} }); assert.match(x.text, re); assert.doesNotMatch(x.text, no); }
  const days = synthDays(40);
  const s = buildSummary({ days, actsByDate: { [addDays(today, -1)]: [{ id: 7, type: 'strength_training', name: 'Krafttraining', dur: 3600, time: '18:00' }] }, sessions: old, settings: {}, today, now: Date.parse(today + 'T08:00:00Z') });
  assert.notEqual(s.recommendation.title, 'Wiedereinstieg', 'Uhr-Kraft gestern beendet die Pause');
  assert.ok(s.recommendation.notes.some(n => /ohne Satzwerk/.test(n)));
  assert.notEqual(s.muscles.find(m => m.k === 'vorn').status, 'fresh');
  // dieselbe Einheit auch in Satzwerk → nicht doppelt
  const both = buildSummary({ days, actsByDate: { [addDays(today, -1)]: [{ id: 7, type: 'strength_training', dur: 3600, time: '18:00' }] }, sessions: old.concat([{ id: 'b', date: addDays(today, -1), end: Date.parse(addDays(today, -1) + 'T19:00:00Z'), exercises: [] }]), settings: {}, today, now: Date.parse(today + 'T08:00:00Z') });
  assert.ok(!both.recommendation.notes.some(n => /ohne Satzwerk/.test(n)));
});
await t('Baseball: Rückfrage am Morgen nach festem Termin ohne Uhr', () => {
  const S = { sportDays: [weekday(addDays(today, -1))], sportTimes: { [weekday(addDays(today, -1))]: { from: '18:00', dur: 120, since: '2026-01-01' } } };
  const s = buildSummary({ days: synthDays(40), actsByDate: {}, sessions: [], settings: S, today, now: Date.parse(today + 'T08:00:00Z') });
  assert.equal(s.body.askBaseball.from, '18:00');
  const s2 = buildSummary({ days: synthDays(40), actsByDate: {}, sessions: [], settings: S, today, now: Date.parse(today + 'T08:00:00Z'), checkins: [{ date: today, v: 5, sore: {}, pain: {}, bb: false, partial: true }] });
  assert.equal(s2.body.askBaseball, false);
});

await t('4.62: Uhrzeiten stimmen auch am Tag der Zeitumstellung', async () => {
  const RD = Date, now0 = RD.now; const old = globalThis.fetch;
  try {
    for (const [today, yest, utc] of [['2026-10-25', '2026-10-24', '16:00'], ['2027-03-28', '2027-03-27', '17:00'], ['2026-10-26', '2026-10-25', '17:00'], ['2026-07-02', '2026-07-01', '16:00']]) { // 18 Uhr Ortszeit gestern
      const now = RD.parse(today + 'T09:00:00Z'), start = RD.parse(yest + 'T' + utc + ':00Z'), end = start + 3600e3; Date.now = () => now;
      const o = new FormwerkStore({ storage: new FakeStorage() }, { TZ: 'Europe/Berlin', GARMIN_API_KEY: 'x' });
      const hr = { restingHeartRate: 53, heartRateValues: Array.from({ length: 24 * 30 }, (_, i) => { const ts = RD.parse(yest + 'T00:00:00Z') + i * 120e3; return [ts, ts >= start && ts <= end ? 125 : 62]; }) };
      globalThis.fetch = async () => new Response(JSON.stringify(hr), { status: 200, headers: { 'Content-Type': 'application/json' } });
      const wd = (new RD(yest + 'T12:00:00Z').getUTCDay() + 6) % 7; const S = { sportDays: [0, 1, 2, 3, 4, 5, 6], sportTimes: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, d === wd ? { from: '18:00', dur: 60 } : null])) };
      await o.autoBaseball(today, S, {}, [], now, { rest: 53 }); const c = (await o.st.get('bbauto'))[yest]; assert.ok(c && c.mean >= 120, yest + ': Fenster um 18 Uhr getroffen, Schnitt ' + (c && c.mean));
      // Aktivität gestern 18 Uhr: gleicher Zeitpunkt in der Muskel-Rechnung
      const acts = withCheckinBaseball({}, { [today]: { bb: true } }, null, d => o.tzOff(d), S, today, 1); assert.equal(acts[yest][0].ts, start, yest + ' Baseball-Zeitpunkt');
    }
  } finally { Date.now = now0; globalThis.fetch = old; }
});

await t('Baseball am Puls erkennen', () => {
  const start = Date.parse('2026-11-10T17:00:00Z'), end = start + 2 * 3600e3;
  const mk = f => ({ heartRateValues: Array.from({ length: 24 * 30 }, (_, i) => { const ts = Date.parse('2026-11-10T00:00:00Z') + i * 120e3; return [ts, f(ts)]; }) });
  assert.equal(detectBaseball(mk(ts => (ts >= start && ts <= end ? (ts % 600e3 < 240e3 ? 125 : 98) : 62)), start, end, 53).v, true);
  assert.equal(detectBaseball(mk(() => 64), start, end, 53).v, false);
  // normaler Tag (echte Werte 16.11.: Schnitt +21…+29, ≤ 13 % über +40) darf nie „warst da“ sein
  assert.notEqual(detectBaseball(mk(ts => (ts >= start && ts <= end ? (ts % 600e3 < 80e3 ? 93 : 76) : 62)), start, end, 51).v, true);
  // gelernt: dein Baseball-Puls liegt bei Schnitt 88 → ähnlicher Abend wird erkannt
  assert.equal(detectBaseball(mk(ts => (ts >= start && ts <= end ? 86 : 62)), start, end, 51, { minMean: 88 }).v, true);
  assert.equal(detectBaseball(mk(ts => (ts >= start && ts <= end ? null : 62)), start, end, 53).v, null, 'nicht getragen → unbekannt');
  // Erkennung schlägt den festen Termin, deine Antwort schlägt die Erkennung
  const S = { sportDays: [1], sportTimes: { 1: { from: '18:00', dur: 120, since: '2026-01-01' } }, autoBB: { '2026-11-10': false } };
  assert.equal(baseballDay({}, S, '2026-11-10', {}).on, false);
  assert.equal(baseballDay({ '2026-11-11': { bb: true } }, S, '2026-11-10', {}).on, true);
});

/* ---------- Worker komplett mit nachgebauten Garmin-Antworten ---------- */
installFakeGarmin();
const storage = new FakeStorage();
const doObj = new FormwerkStore({ storage }, { GARMIN_API_KEY: 'k', TZ: 'Europe/Berlin' });
const env = { APP_PASSWORD: 'geheim', ALLOWED_ORIGIN: 'https://hendrikcharles48-dev.github.io', STORE: { idFromName: () => 1, get: () => ({ fetch: r => doObj.fetch(r) }) } };
const call = (path, opt = {}) => worker.fetch(new Request('https://w.example' + path, Object.assign({ headers: { Authorization: 'Bearer geheim', Origin: 'https://hendrikcharles48-dev.github.io' } }, opt)), env);

await t('Worker: ohne Passwort 401, falsches Origin ohne CORS', async () => {
  const r = await worker.fetch(new Request('https://w.example/v1/ping', { headers: { Origin: 'https://evil.example' } }), env);
  assert.equal(r.status, 401); assert.equal(r.headers.get('Access-Control-Allow-Origin'), null);
});
await t('Worker: Testseite ohne Passwort erreichbar', async () => { const r = await worker.fetch(new Request('https://w.example/'), env); assert.equal(r.status, 200); assert.match(await r.text(), /Garmin-Test/); });
await t('Worker: Zusammenfassung lädt Verlauf und rechnet', async () => {
  const r = await call('/v1/summary'); assert.equal(r.status, 200);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://hendrikcharles48-dev.github.io');
  const j = await r.json();
  assert.equal(j.status.error, null, j.status.error); assert.ok(j.status.backfilled);
  assert.ok(j.recovery.score != null, 'Erholung ' + JSON.stringify(j.recovery));
  assert.ok(counter.calls < 50, 'Garmin-Abrufe ' + counter.calls);
  assert.equal(j.history.length, 90); assert.ok(j.load.activities.length === 1);
  assert.ok(j.insights && j.insights.sleepPerf && typeof j.insights.sleepPerf.sessions === 'number', 'Langzeit-Auswertung vorhanden');
  assert.equal(j.insights.recCheck.enough, false); assert.equal(j.insights.recCheck.need, 15);
  await storage.put('ins:sp', { date: j.date, v: { sessions: 99 } }); // Cache ohne Version (alter Worker) wird neu gerechnet
  const j2 = await (await call('/v1/summary')).json(); assert.ok(j2.insights.recCheck && j2.insights.sleepPerf.sessions !== 99); assert.ok(j.insights.loadSpike, 'Belastungsspitze vorhanden');
});
await t('Worker: Tageswerte v2 (verschachtelt) werden gelesen', async () => {
  const j = await (await call('/v1/summary')).json();
  assert.ok(j.vitals.rhr >= 51 && j.vitals.rhr <= 53, 'Ruhepuls ' + j.vitals.rhr);
  assert.equal(j.vitals.steps, 8000); assert.equal(j.vitals.stress, 30); assert.equal(j.bodyBattery.high, 90);
  assert.ok(j.recovery.parts.some(p => p.k === 'rhr'), 'Ruhepuls fließt ein');
  assert.equal(j.sleep.score, 72);
});
await t('Worker: zweiter Abruf nutzt Cache', async () => { const before = counter.calls; await call('/v1/today'); assert.equal(counter.calls, before); });
await t('Worker: Satzwerk-Einheit landet bei den Muskeln', async () => {
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(Date.now());
  const s = { id: 'w1', date: d, start: Date.now() - 3600e3, end: Date.now() - 60e3, name: 'Ganzkörper', sig: 'abc', exercises: [{ id: 'pullup', name: 'Klimmzüge', muscles: { primary: ['lats', 'biceps'], secondary: ['upperback', 'xxx'] }, sets: [{ reps: 8, rir: 1 }, { reps: 7, rir: 1 }, { reps: 6, rir: 0 }, { reps: 6, rir: 0 }] }] };
  const r = await call('/v1/sessions', { method: 'POST', body: JSON.stringify({ sessions: [s] }) });
  const j = await r.json(); assert.equal(j.stored, 1); assert.equal(j.have.w1, 'abc');
  const sum = await (await call('/v1/summary')).json();
  assert.notEqual(sum.muscles.find(m => m.k === 'lat').status, 'fresh');
  assert.equal(sum.recommendation.level, 'done');
  const t2 = await (await call('/v1/today')).json(); assert.equal(t2.recommendation.level, 'done');
  const del = await (await call('/v1/sessions', { method: 'POST', body: JSON.stringify({ deleted: ['w1'] }) })).json(); assert.equal(del.have.w1, undefined);
});
await t('Worker: Gewicht – Garmin, von Hand, Übernahme nur ergänzend', async () => {
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(Date.now());
  let j = await (await call('/v1/summary')).json();
  assert.equal(j.weight.latest.kg, 90.5); assert.equal(j.weight.latest.src, 'garmin');
  await call('/v1/weight', { method: 'POST', body: JSON.stringify({ date: d, kg: 91.2 }) });
  await call('/v1/weight', { method: 'POST', body: JSON.stringify({ entries: [{ date: d, kg: 80, ifMissing: true, src: 'satzwerk' }, { date: '2026-10-01', kg: 93, ifMissing: true, src: 'satzwerk' }] }) });
  j = await (await call('/v1/summary')).json();
  assert.equal(j.weight.latest.kg, 91.2, 'von Hand gewinnt, Übernahme überschreibt nicht');
  assert.ok(j.weight.series.some(x => x.date === '2026-10-01' && x.kg === 93));
  const t2 = await (await call('/v1/today')).json(); assert.equal(t2.weight.kg, 91.2);
  const bad = await (await call('/v1/weight', { method: 'POST', body: JSON.stringify({ date: d, kg: 5 }) })).json(); assert.equal(bad.stored, 0);
});
await t('Worker: Satzwerk-Sicherung speichern und laden (große Datei, vorige bleibt)', async () => {
  const big = JSON.stringify({ app: 'satzwerk', version: 2, workouts: Array.from({ length: 3000 }, (_, i) => ({ id: 'w' + i, name: 'x'.repeat(60) })) });
  assert.ok(big.length > 200000);
  const r = await (await call('/v1/backup/satzwerk', { method: 'PUT', body: big })).json(); assert.ok(r.ok);
  const back = await (await call('/v1/backup/satzwerk')).text(); assert.equal(back, big);
  const small = JSON.stringify({ app: 'satzwerk', version: 2, workouts: [] });
  await call('/v1/backup/satzwerk', { method: 'PUT', body: small });
  assert.equal(await (await call('/v1/backup/satzwerk')).text(), small);
  const wrong = await (await call('/v1/backup/satzwerk', { method: 'PUT', body: '{"app":"kochwerk"}' })).json(); assert.equal(wrong.ok, false);
});
await t('Worker: Wochenbericht ablegen und lesen, vorige Fassung bleibt', async () => {
  assert.equal((await (await call('/v1/coach')).json()).coach, null);
  const put = b => call('/v1/coach', { method: 'PUT', body: JSON.stringify(b) }).then(r => r.json());
  assert.equal((await put({ v: 1, id: '2026-W46', title: 'A', summary: 's', points: [], actions: [] })).ok, true);
  assert.equal((await put({ v: 2, id: 'x', title: 'B' })).ok, false);
  assert.equal((await put({ v: 1, id: '2026-W47', title: 'B', summary: 's', points: [], actions: [] })).ok, true);
  const g = await (await call('/v1/coach')).json(); assert.equal(g.coach.id, '2026-W47'); assert.equal(g.prev.id, '2026-W46');
  assert.equal((await worker.fetch(new Request('https://w.example/v1/coach'), env)).status, 401);
});
await t('Körpergefühl: Muskelkater/Schmerz heute, Pause bei starkem Schmerz, Hinweis bei anhaltendem Schmerz', async () => {
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(Date.now());
  for (let i = 3; i >= 1; i--) await call('/v1/checkin', { method: 'POST', body: JSON.stringify({ date: addDays(d, -i), pain: { schulter: 2 } }) });
  const r = await (await call('/v1/checkin', { method: 'POST', body: JSON.stringify({ date: d, sore: { vorn: 5, xyz: 2 }, pain: { schulter: 3 }, bb: true }) })).json();
  assert.deepEqual(r.checkin.sore, { vorn: 5 });
  let j = await (await call('/v1/summary')).json();
  assert.equal(j.muscles.find(m => m.k === 'vorn').status, 'tired');
  assert.equal(j.muscles.find(m => m.k === 'schultern').pain, 3);
  assert.ok(!j.recommendation.good.includes('Schultern'));
  assert.ok(j.recommendation.notes.some(n => /abklären/.test(n)), 'Hinweis abklären');
  assert.ok(j.body.insights.items.some(x => x.kind === 'pain' && x.k === 'schulter'));
  assert.equal(j.body.insights.strengthDays.days.length, 2);
  const t2 = await (await call('/v1/today')).json(); assert.equal(t2.pain[0].inj, 'shoulder'); assert.equal(t2.checkin, true);
  await call('/v1/checkin', { method: 'POST', body: JSON.stringify({ date: d, pain: { knie: 5 } }) });
  j = await (await call('/v1/summary')).json(); assert.equal(j.recommendation.level, j.recommendation.level === 'done' ? 'done' : 'rest');
  await call('/v1/checkin', { method: 'POST', body: JSON.stringify({ date: d, sore: { schultern: 2 } }) }); // Baseball wirkt nur mit eingetragenem Muskelkater/Schmerz
  const y = addDays(d, 5); // Baseball-Frage allein zählt nicht als Check
  await call('/v1/checkin', { method: 'POST', body: JSON.stringify({ date: d, bbOnly: true, bbToday: true }) });
  let jj = await (await call('/v1/summary')).json(); assert.ok(jj.recommendation.sportToday, 'Heute Baseball wirkt'); assert.ok(jj.recommendation.level !== 'full');
  await call('/v1/checkin', { method: 'POST', body: JSON.stringify({ date: d, bbOnly: true, bbToday: false }) });
  jj = await (await call('/v1/summary')).json(); assert.ok(jj.body.baseball.today.recorded ? jj.recommendation.sportToday : !jj.recommendation.sportToday, 'Uhr-Aktivität zählt immer, sonst abgewählt');
  const o = await (await call('/v1/checkin', { method: 'POST', body: JSON.stringify({ date: addDays(d, -10), bbOnly: true, bb: true }) })).json(); assert.equal(o.checkin.partial, true);
});
await t('Worker: Rohdaten-Test', async () => { const j = await (await call('/v1/raw?days=7')).json(); assert.ok(Object.keys(j.parsed).length >= 7); assert.ok(j.calls['HRV Zeitraum'].ok); });
await t('Worker: Einstellungen', async () => { const j = await (await call('/v1/settings', { method: 'PUT', body: JSON.stringify({ sportDays: [1, 3, 9], strengthPerWeek: 3 }) })).json(); assert.deepEqual(j.sportDays, [1, 3]); assert.equal(j.strengthPerWeek, 3); });

await t('Worker 2.30: altes „ruecken“ aus einer alten App zählt für Latissimus und Trapez', async () => {
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(Date.now());
  const r = await (await call('/v1/checkin', { method: 'POST', body: JSON.stringify({ date: d, sore: { ruecken: 3 } }) })).json(); assert.deepEqual(r.checkin.sore, { lat: 3, trapez: 3 });
  const r2 = await (await call('/v1/checkin', { method: 'POST', body: JSON.stringify({ date: d, sore: { trapez: 4 } }) })).json(); assert.deepEqual(r2.checkin.sore, { trapez: 4 });
  const s = await (await call('/v1/summary')).json(); const g = k => s.muscles.find(m => m.k === k); assert.equal(g('trapez').sore, 4); assert.equal(g('lat').sore, 0); assert.ok(!g('ruecken'));
});
await t('Volumen-Signale: Muskelkater nach Einheiten, Erholung', () => {
  const today = '2026-11-20';
  const sessions = [{ date: '2026-11-17', exercises: [{ muscles: { primary: ['chest'] } }, { muscles: { primary: ['lats'] } }] }, { date: '2026-11-10', exercises: [{ muscles: { primary: ['chest'] } }] }];
  const checkins = [{ date: '2026-11-18', sore: { brust: 2, ruecken: 3 }, pain: {} }, { date: '2026-11-19', sore: { brust: 4 }, pain: { schulter: 2 } }, { date: '2026-11-11', sore: {}, pain: {} }];
  const history = [{ date: '2026-11-19', rec: 40 }, { date: '2026-11-18', rec: 60 }, { date: '2026-10-01', rec: 90 }];
  const v = volumeSignals({ checkins, sessions, history, today });
  assert.equal(v.sore.brust, 2, 'Brust: (4 + 0) / 2'); assert.equal(v.sore.lat, 3, 'altes ruecken zählt für Latissimus'); assert.equal(v.soreN.brust, 2);
  assert.equal(v.rec7, 50); assert.equal(v.pain.schulter, 2);
  assert.equal(v.weeks.length, 2); assert.equal(v.weeks[0].bad, 2); assert.equal(v.weeks[0].good, false);
});

await t('Readiness: Stufen, Schmerz ja/nein, gestern Baseball', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(soreCat), [0, 1, 1, 2, 3, 3]);
  const d = '2026-11-19', y = '2026-11-18';
  const ckBy = { [d]: { date: d, v: 5, sore: { brust: 2, ruecken: 5, bizeps: 3 }, pain: { ellbogen: 3, sonstiges: 3 } } };
  const r = readinessFor({ days: {}, ckBy, acts: { [y]: [{ type: 'baseball', name: 'Baseball', dur: 7200 }] }, date: d, today: d, rec: { score: 30 } });
  assert.deepEqual(r.sore, { brust: 1, bizeps: 2, lat: 3, trapez: 3 });
  assert.deepEqual(r.pain.map(p => p.k + ':' + p.inj), ['ellbogen:elbow', 'sonstiges:null']);
  assert.equal(r.color, 'red'); assert.equal(r.yesterdayBaseball, true); assert.equal(r.baseballSource, 'uhr');
  const r2 = readinessFor({ days: {}, ckBy: {}, acts: {}, date: d, today: d, rec: { score: null } });
  assert.equal(r2.checkin, false); assert.equal(r2.yesterdayBaseball, false); assert.equal(r2.color, 'none');
  const r3 = readinessFor({ days: {}, ckBy: { [d]: { date: d, bb: true, sore: {}, pain: {} } }, acts: {}, date: d, today: d, rec: { score: 70 } });
  assert.equal(r3.yesterdayBaseball, true, 'Schalter am Morgen'); assert.equal(r3.color, 'green');
});
await t('Schmerz in 3 Stufen: leicht (1) bleibt im Training, stark (3) wird geschont', () => {
  const d = '2026-11-19'; const ckBy = { [d]: { date: d, v: 5, sore: {}, pain: { schulter: 1, ellbogen: 3 } } };
  const r = readinessFor({ days: {}, ckBy, acts: {}, date: d, today: d, rec: { score: 70 } });
  assert.deepEqual(r.pain.map(p => p.k + ':' + p.lvl), ['schulter:1', 'ellbogen:3']);
  const pt = painToday(ckBy, d); const muscles = [{ k: 'sdelt', label: 'Schulter seitlich' }, { k: 'triceps', label: 'Trizeps' }];
  const out = applyPain({ level: 'light', title: 'x', text: 'x', notes: [], good: ['Schulter seitlich', 'Trizeps'] }, pt, [{ k: 'sdelt', label: 'Schulter seitlich' }, { k: 'triceps', label: 'Trizeps' }]);
  assert.ok(out.notes.some(n => /Schulter leicht: Training geht/.test(n)), out.notes.join(' | '));
  assert.ok(out.notes.some(n => /Ellbogen schmerzt/.test(n)), out.notes.join(' | '));
});
await t('Gefühl, Alkohol, Stress im Morgen-Check (2.14)', () => {
  const light = { level: 'light', title: 'Kraft leicht / Technik', text: '', notes: [], good: [] }, full = { level: 'full', title: 'Kraft voll', text: '', notes: [], good: [] };
  assert.equal(applyFeel(light, { feel: 3 }, { color: 'yellow' }).level, 'full', 'fit hebt gelb/leicht');
  assert.equal(applyFeel(light, { feel: 3 }, { color: 'red' }).level, 'light', 'rot bleibt');
  assert.equal(applyFeel(full, { feel: 1 }, { color: 'green' }).level, 'light', 'schlapp senkt');
  const a = applyFeel(full, { alc: true }, { color: 'green' }); assert.ok(!a.noUp, '2.31: Alkohol sperrt nicht'); assert.ok(/Alkohol/.test(a.notes[0]));
  const d = '2026-11-30'; const r = readinessFor({ days: {}, ckBy: { [d]: { date: d, v: 5, sore: {}, pain: {}, alc: true, feel: 3, stress: true } }, acts: {}, date: d, today: d, rec: { score: 60 } });
  assert.equal(r.alc, true); assert.equal(r.feel, 3); assert.equal(r.stress, true);
});
await t('Ohne Morgen-Check heute gelten Muskelkater und Schmerz von gestern (2.15)', () => {
  const d = '2026-12-06', y = '2026-12-05';
  const r = readinessFor({ days: {}, ckBy: { [y]: { date: y, v: 5, sore: { ruecken: 2 }, pain: { ruecken: 1 }, alc: true, feel: 1 } }, acts: {}, date: d, today: d, rec: { score: 70 } });
  assert.equal(r.checkin, false); assert.equal(r.prev, true); assert.deepEqual(r.pain.map(p => p.k + ':' + p.lvl), ['ruecken:1']); assert.equal(r.alc, false); assert.equal(r.feel, null);
});
await t('Muskelkater von etwas anderem (2.32): schont heute, lernt nichts fürs Krafttraining', () => {
  const d = '2026-11-20', y = '2026-11-19', R = ckBy => readinessFor({ days: {}, ckBy, acts: {}, date: d, today: d, rec: { score: 70 } });
  const r = R({ [d]: { date: d, v: 5, sore: { brust: 2 }, soreX: { brust: 3, vorn: 5 }, pain: {} } }); assert.deepEqual([r.sore, r.soreOwn, r.soreX, r.xDay, r.checkin], [{ brust: 2, vorn: 3 }, { brust: 1 }, { brust: 3, vorn: 5 }, true, true]);
  const p = R({ [d]: { date: d, partial: true, sore: {}, pain: {}, soreX: { vorn: 3 } } }); assert.deepEqual([p.sore, p.checkin, p.prev], [{ vorn: 2 }, false, false], 'nur das gemeldet = kein voller Check');
  const q = R({ [y]: { date: y, v: 5, sore: { lat: 3 }, soreX: { waden: 5 }, pain: {} }, [d]: { date: d, partial: true, sore: {}, pain: {}, soreX: {} } }); assert.deepEqual([q.sore, q.prev], [{ lat: 2 }, true], 'heute „keiner“ ersetzt gestern');
  assert.equal(R({ [d]: { date: d, v: 5, sore: {}, pain: {} } }).xDay, false);
  const mus = applySoreness([{ k: 'vorn', pct: 0 }], { sore: {}, soreX: { vorn: 5 } })[0]; assert.equal(mus.status, 'tired'); assert.equal(mus.sore, 5);
  const sessions = [{ date: '2026-11-17', exercises: [{ muscles: { primary: ['chest'] } }, { muscles: { primary: ['quads'] } }] }]; const v = volumeSignals({ checkins: [{ date: '2026-11-18', sore: { brust: 2 }, soreX: { vorn: 5, brust: 5 }, pain: {} }], sessions, history: [], today: d });
  assert.equal(v.sore.brust, 2); assert.equal(v.sore.vorn, undefined, 'nur von etwas anderem: keine Aussage');
});
await t('Worker: xOnly ändert den Morgen-Check nicht, fehlendes soreX bleibt erhalten', async () => {
  const api = async (m, p, b) => (await call(p, { method: m, body: JSON.stringify(b) })).json(); const day = new Date().toISOString().slice(0, 10);
  await api('POST', '/v1/checkin', { date: day, sore: { brust: 3 }, pain: { knie: 1 }, feel: 3 }); const a = (await api('POST', '/v1/checkin', { date: day, xOnly: true, soreX: { vorn: 4, quatsch: 9 } })).checkin;
  assert.deepEqual([a.sore, a.pain, a.feel, a.soreX, !!a.partial], [{ brust: 3 }, { knie: 1 }, 3, { vorn: 4 }, false]);
  const b = (await api('POST', '/v1/checkin', { date: day, sore: {}, pain: {} })).checkin; assert.deepEqual([b.sore, b.soreX], [{}, { vorn: 4 }]);
  const c = (await api('POST', '/v1/checkin', { date: day, sore: {}, pain: {}, soreX: {} })).checkin; assert.deepEqual(c.soreX, {});
});
await t('Worker: /v1/readiness', async () => {
  const j = await (await call('/v1/readiness')).json(); assert.ok('recovery' in j && 'sore' in j && 'pain' in j && 'yesterdayBaseball' in j, JSON.stringify(j).slice(0, 200));
});

await t('Empfehlung: Baseball nur mit eingetragenem Schmerz/Muskelkater', () => {
  const muscles = [{ k: 'schultern', label: 'Schultern', status: 'fresh', pct: 5 }, { k: 'trizeps', label: 'Trizeps', status: 'fresh', pct: 5 }];
  const base = { date: '2026-11-19', rec: { color: 'green', hasData: true, parts: [] }, muscles, sessions: [], ratio: null, sleepPart: null, now: Date.parse('2026-11-19T12:00:00Z') };
  const S = { sportDays: [weekday('2026-11-19'), (weekday('2026-11-19') + 1) % 7] };
  const off = recommend(Object.assign({}, base, { settings: Object.assign({ bbRelevant: false }, S) }));
  assert.deepEqual(off.avoid, []); assert.ok(!off.notes.some(x => /Baseball/.test(x))); assert.equal(off.level, 'full');
  const on = recommend(Object.assign({}, base, { settings: Object.assign({ bbRelevant: true }, S) }));
  assert.ok(on.avoid.includes('Schultern')); assert.ok(on.notes.some(x => /Baseball/.test(x)));
});

await t('Mitteilung im Training: Abo, Push mit gültiger VAPID-Signatur, „Pause vorbei“ per Alarm, Text nur mit Token', async () => {
  const sent = []; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { if (String(u).startsWith('https://push.example')) { sent.push({ u: String(u), h: o.headers }); return new Response(null, { status: 201 }); } return realFetch(u, o); };
  try {
    const key = (await (await call('/v1/push/key')).json()).key; assert.ok(key && key.length > 80);
    const r0 = await (await call('/v1/live', { method: 'POST', body: JSON.stringify({ title: 'x' }) })).json(); assert.equal(r0.ok, false, 'ohne Abo kein Push');
    const sub = await (await call('/v1/push/subscribe', { method: 'POST', body: JSON.stringify({ sub: { endpoint: 'https://push.example/abc' } }) })).json(); assert.ok(sub.ok && sub.token);
    const end = Date.now() + 120000;
    const r1 = await (await call('/v1/live', { method: 'POST', body: JSON.stringify({ title: 'Pause bis 12:00', body: 'Bankdrücken · Satz 2/4 · 60 kg × 8 Wdh.', restEnd: end, endTitle: 'Los: Bankdrücken', endBody: 'Satz 2/4' }) })).json();
    assert.equal(r1.ok, true); assert.equal(sent.length, 0, 'Pause: sofort keine Mitteilung (4.13.3)');
    const st1 = await (await call('/v1/live/state?t=' + sub.token)).json(); assert.equal(st1.title, 'Pause bis 12:00');
    await doObj.alarm(); assert.equal(sent.length, 1, 'am Pausenende genau eine');
    // Signatur prüfen: Header „vapid t=<jwt>, k=<öffentlicher Schlüssel>“
    const m = /^vapid t=([^,]+), k=(.+)$/.exec(sent[0].h.Authorization); assert.ok(m, sent[0].h.Authorization);
    const [h, c, sg] = m[1].split('.'); assert.equal(m[2], key);
    const u8 = x => Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));
    const pub = await crypto.subtle.importKey('raw', u8(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, u8(sg), new TextEncoder().encode(h + '.' + c)), 'Signatur gültig');
    assert.equal(JSON.parse(atob(c.replace(/-/g, '+').replace(/_/g, '/'))).aud, 'https://push.example');
    // Text: nur mit Token, ohne Passwort
    const open = t => worker.fetch(new Request('https://w.example/v1/live/state?t=' + t), env);
    assert.equal((await open('falsch')).status, 401);
    const st2 = await (await open(sub.token)).json(); assert.equal(st2.title, 'Los: Bankdrücken');
    // neuer Wochenbericht → Mitteilung (Training ist mit „Los: …“ noch frisch → erst nach Ende)
    const pc = id => call('/v1/coach', { method: 'PUT', body: JSON.stringify({ v: 1, id, title: 'Bericht ' + id, summary: 's', points: [], actions: [] }) }).then(r => r.json());
    let rc = await pc('2099-W01'); assert.equal(rc.pushed, false, 'nicht während Training');
    await call('/v1/live', { method: 'POST', body: JSON.stringify({ title: 'Training gespeichert', body: '' }) }); const nSent = sent.length;
    rc = await pc('2099-W02'); assert.equal(rc.pushed, true); assert.equal(sent.length, nSent + 1); assert.equal((await (await open(sub.token)).json()).title, 'Dein Wochenbericht ist da');
    rc = await pc('2099-W02'); assert.equal(rc.pushed, false, 'gleicher Bericht nicht doppelt');
    // abgemeldetes Abo (410) wird gelöscht
    globalThis.fetch = async (u, o = {}) => (String(u).startsWith('https://push.example') ? new Response(null, { status: 410 }) : realFetch(u, o));
    await call('/v1/live', { method: 'POST', body: JSON.stringify({ title: 'y' }) });
    const r3 = await (await call('/v1/live', { method: 'POST', body: JSON.stringify({ title: 'z' }) })).json(); assert.equal(r3.ok, false);
  } finally { globalThis.fetch = realFetch; }
});

await t('Geldwerk-Erinnerungen: Abo, nur Datum + Titel, Push um 8 Uhr, Text nur mit Token', async () => {
  const sent = []; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { if (String(u).startsWith('https://push.example/gw')) { sent.push(String(u)); return new Response(null, { status: 201 }); } return realFetch(u, o); };
  try {
    const sub = await (await call('/v1/gw/subscribe', { method: 'POST', body: JSON.stringify({ sub: { endpoint: 'https://push.example/gw1' } }) })).json();
    assert.ok(sub.ok && sub.token && sub.key);
    const today = doObj.today();
    const r = await (await call('/v1/gw/reminders', { method: 'PUT', body: JSON.stringify({ items: [{ d: today, t: 'Kündigen: Kfz – noch 3 Tage', amount: 456 }, { d: '2099-01-01', t: 'x'.repeat(300) }, { d: 'kaputt', t: 'y' }] }) })).json();
    assert.equal(r.n, 2);
    const stored = await storage.get('gw:rem'); assert.equal(stored[1].t.length, 90); assert.equal(stored[0].amount, undefined, 'keine Beträge gespeichert');
    const open = t => worker.fetch(new Request('https://w.example/v1/gw/state?t=' + t), env);
    assert.equal((await open('falsch')).status, 401);
    const d1 = await (await doObj.fetch(new Request('https://store/internal/gw', { method: 'POST' }))).json();
    assert.equal(d1.sent, 1); assert.equal(sent.length, 1);
    assert.match((await (await open(sub.token)).json()).body, /Kündigen: Kfz/);
    const d2 = await (await doObj.fetch(new Request('https://store/internal/gw', { method: 'POST' }))).json(); assert.equal(d2.sent, 0, 'nicht doppelt am selben Tag');
    assert.equal((await storage.get('gw:rem')).length, 1, 'Erledigtes entfernt');
    assert.equal((await (await call('/v1/gw/test', { method: 'POST', body: '{}' })).json()).ok, true); assert.equal(sent.length, 2);
    await call('/v1/gw/off', { method: 'POST', body: '{}' }); assert.equal(await storage.get('gw:sub'), undefined);
    assert.equal((await worker.fetch(new Request('https://w.example/v1/gw/reminders'), env)).status, 401, 'ohne Passwort kein Zugriff');
  } finally { globalThis.fetch = realFetch; }
});

await t('Schlaf (2.16): eine kurze Nacht → voll mit Hinweis, mehrere oder sehr kurze → leichter', () => {
  const R = (ofNeed, sleepRun) => recommend({ date: '2026-11-14', rec: { color: 'green', hasData: true }, muscles: fresh, sessions: [], ratio: null, sleepPart: { ofNeed }, sleepRun, now: Date.now() });
  assert.equal(R(70, 0).level, 'full'); assert.ok(R(70, 0).notes.some(x => /kurze Nacht/.test(x)));
  assert.equal(R(70, 1).level, 'light'); assert.equal(R(55, 0).level, 'light'); assert.equal(R(90, 2).level, 'full');
});

await t('Mini-Einheit (2.17): zählt nicht als Krafttag/Wochenziel/Wiedereinstieg, bleibt in der Muskel-Ermüdung', () => {
  const mini = { id: 'mini-1', date: today, end: Date.now(), mini: 1, exercises: [{ id: 'pushup', name: 'Liegestütz', muscles: { primary: ['chest'], secondary: [] }, sets: [{ reps: 15, rir: 2 }, { reps: 15, rir: 2 }] }] };
  const r = recommend({ date: today, rec: { color: 'green', hasData: true }, muscles: fresh, sessions: [mini], now: Date.now() });
  assert.notEqual(r.level, 'done', 'Mini beendet den Tag nicht'); assert.equal(r.week.done, 0, 'Mini zählt nicht zum Wochenziel');
  const gym = recommend({ date: today, rec: { color: 'green', hasData: true }, muscles: fresh, sessions: [Object.assign({}, mini, { mini: undefined })], now: Date.now() });
  assert.equal(gym.level, 'done'); assert.equal(gym.week.done, 1);
  // Wiedereinstieg: 12 Tage kein Studio, aber gestern eine Mini → trotzdem Wiedereinstieg
  const old = [{ date: addDays(today, -12), end: 1 }, Object.assign({}, mini, { date: addDays(today, -1) })];
  const L = applyLife({ level: 'full', title: 'Kraft voll', text: '', notes: [], good: [] }, { today, ck: null, allStrength: old, watchStrength: [], rec: {} });
  assert.equal(L.title, 'Wiedereinstieg');
  // Ermüdung: die Mini-Sätze belasten die Brust
  const m0 = muscleFatigue([], [], Date.now(), null), m1 = muscleFatigue([Object.assign({}, mini, { end: Date.now() - 3600e3 })], [], Date.now(), null);
  assert.ok(m1.find(m => m.k === 'vorn').pct !== m0.find(m => m.k === 'vorn').pct || m1.some((m, i) => m.pct !== m0[i].pct), 'Ermüdung berücksichtigt Mini');
});
await t('Mini-Einheit (2.17): /v1/mini, Mitteilung um 8 Uhr nur wenn fällig, höchstens jeden 2. Tag, nie nach heutiger Einheit', async () => {
  const sent = []; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { if (String(u).startsWith('https://push.example/mini')) { sent.push(String(u)); return new Response(null, { status: 201 }); } return realFetch(u, o); };
  try {
    const td = doObj.today();
    const put = b => call('/v1/mini', { method: 'PUT', body: JSON.stringify(b) }).then(r => r.json());
    const daily = () => doObj.miniDaily(7 * 60 + 15);
    assert.equal((await daily()).sent, 0, 'nichts gemeldet');
    const r = await put({ on: true, remind: true, due: td, title: 'Mini-Einheit heute', body: 'Brust + Bizeps · ca. 6 Min' + '\u0007x'.repeat(200) });
    assert.ok(r.ok && r.mini.due === td && r.mini.body.length <= 120 && !/\u0007/.test(r.mini.title + r.mini.body));
    assert.equal((await daily()).why, 'kein Abo');
    await call('/v1/push/subscribe', { method: 'POST', body: JSON.stringify({ sub: { endpoint: 'https://push.example/mini' } }) });
    assert.equal((await put({ on: true, remind: false, due: td})).mini.remind, false); assert.equal((await daily()).sent, 0, 'Erinnerung aus');
    assert.equal((await put({ on: false, remind: true, due: td })).mini.remind, false, 'aus = keine Erinnerung');
    assert.equal((await put({ on: true, remind: true, due: td, time: '09:30' })).mini.time, '09:30'); assert.equal((await daily()).why, 'noch zu früh', 'vor der gewählten Zeit');
    assert.equal((await put({ on: true, remind: true, due: td, time: 'xx' })).mini.time, '07:00');
    assert.equal((await put({ on: true, remind: true, due: td, time: '02:00' })).mini.time, '02:00'); assert.equal((await daily()).why, 'zu spät');
    await put({ on: true, remind: true, due: addDays(td, 1) }); assert.equal((await daily()).sent, 0, 'erst morgen fällig');
    // heute schon eine Einheit → keine Erinnerung
    await call('/v1/sessions', { method: 'POST', body: JSON.stringify({ sessions: [{ id: 'g1', date: td, end: Date.now(), name: 'Studio', exercises: [{ id: 'x', name: 'x', muscles: { primary: ['chest'], secondary: [] }, sets: [{ reps: 8, kg: 50 }] }] }] }) });
    await put({ on: true, remind: true, due: td, title: 'Mini-Einheit heute', body: 'Brust + Bizeps' }); assert.equal((await daily()).why, 'heute schon Einheit');
    await call('/v1/sessions', { method: 'POST', body: JSON.stringify({ sessions: [], deleted: ['g1'] }) });
    const ok = await daily(); assert.equal(ok.sent, 1); assert.equal(sent.length, 1);
    const live = await doObj.st.get('live'); assert.equal(live.title, 'Mini-Einheit heute');
    assert.equal((await daily()).sent, 0, 'nicht doppelt am selben Tag');
    await doObj.st.put('mini:sent', addDays(td, -1)); assert.equal((await daily()).sent, 0, 'höchstens jeden zweiten Tag');
    await doObj.st.put('mini:sent', addDays(td, -2)); assert.equal((await daily()).sent, 0, 'höchstens eine Mitteilung pro Tag'); await doObj.st.delete('day:sent'); assert.equal((await daily()).sent, 1);
    // Mini-Sitzung bleibt als mini markiert
    await call('/v1/sessions', { method: 'POST', body: JSON.stringify({ sessions: [{ id: 'm9', date: addDays(td, -1), end: Date.now(), name: 'Mini', mini: 1, exercises: [{ id: 'p', name: 'Liegestütz', muscles: { primary: ['chest'], secondary: [] }, sets: [{ reps: 12, rir: 2 }] }] }] }) });
    const ss = (await (await call('/v1/sessions?days=5')).json()).sessions; assert.equal(ss.find(x => x.id === 'm9').mini, 1);
  } finally { globalThis.fetch = realFetch; }
});

await t('Nach Mitternacht (2.20): genug Basis, aber heute noch keine Nacht → nicht „Basis wird aufgebaut“', () => {
  const days = {}; for (let k = 1; k <= 20; k++) { const dt = addDays('2026-12-13', -k); days[dt] = { date: dt, hrv: 60 + (k % 5), rhr: 52 + (k % 3), sleep: { total: 7 * 3600 } }; }
  const r = recoveryCore(days, '2026-12-13');
  assert.equal(r.building, false); assert.equal(r.score, null); assert.ok(r.baseNights >= 5);
  const fresh = recoveryCore({ '2026-12-13': { date: '2026-12-13', hrv: 60 } }, '2026-12-13'); assert.equal(fresh.building, true);
});
await t('Woche (2.19): Rolle zählt Garmin-Rad + von Hand, fällig jeden 2. Tag, Schritte-Schnitt, Studio ohne Mini', () => {
  const td = '2026-12-10'; // Donnerstag
  const acts = { '2026-12-07': [{ type: 'indoor_cycling', dur: 2400 }], '2026-12-08': [{ type: 'virtual_ride', dur: 300 }] };
  const days = {}; for (let k = 1; k <= 7; k++) days[addDays(td, -k)] = { steps: 6000 + k * 100 }; days[td] = { steps: 1200 };
  const ses = [{ date: '2026-12-08', id: 'g' }, { date: '2026-12-09', id: 'm', mini: 1 }, { date: '2026-12-01', id: 'alt' }];
  let w = weekView({ days, actsByDate: acts, rides: {}, sessions: ses, settings: { strengthPerWeek: 2 }, today: td, color: 'green' });
  assert.equal(w.ride.done, 1, 'nur Fahrt ≥ 10 min'); assert.equal(w.ride.days[0].src, 'garmin'); assert.equal(w.ride.goal, 3);
  assert.equal(w.ride.due, true, 'gestern keine Fahrt → heute fällig');
  assert.equal(w.steps.avg, 6400); assert.equal(w.steps.today, 1200); assert.equal(w.steps.goal, 7500);
  assert.equal(w.strength.done, 1); assert.equal(w.mini.done, 1);
  w = weekView({ days, actsByDate: acts, rides: { '2026-12-09': { on: true } }, sessions: ses, settings: {}, today: td, color: 'green' });
  assert.equal(w.ride.done, 2); assert.equal(w.ride.due, false, 'gestern gefahren, noch genug Tage');
  w = weekView({ days, actsByDate: acts, rides: { [td]: { on: true, min: 35 } }, sessions: ses, settings: {}, today: td });
  assert.ok(w.ride.today && w.ride.today.src === 'hand' && !w.ride.due, 'heute schon');
  assert.equal(weekView({ days, actsByDate: acts, rides: {}, sessions: ses, settings: {}, today: td, color: 'red' }).ride.due, false, 'rot → nicht fällig');
  // Sonntag mit 2 offenen Fahrten: auch nach gestriger Fahrt fällig
  w = weekView({ days, actsByDate: {}, rides: { '2026-12-12': { on: true } }, sessions: [], settings: {}, today: '2026-12-13', color: 'green' });
  assert.equal(w.ride.left, 2); assert.equal(w.ride.due, true);
  assert.equal(weekView({ days, actsByDate: {}, rides: {}, sessions: [], settings: { rideGoal: 4, stepGoal: 9000 }, today: td }).ride.goal, 4);
});
await t('Tages-Erinnerung (2.19): Rolle per /v1/ride, eine Mitteilung für Mini + Rolle, Ziele in den Einstellungen', async () => {
  const sent = []; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { if (String(u).startsWith('https://push.example/ride')) { sent.push(String(u)); return new Response(null, { status: 201 }); } return realFetch(u, o); };
  try {
    const td = doObj.today();
    await call('/v1/push/subscribe', { method: 'POST', body: JSON.stringify({ sub: { endpoint: 'https://push.example/ride' } }) });
    for (const k of ['day:sent', 'mini:sent', 'r:' + td, 'r:' + addDays(td, -1)]) await doObj.st.delete(k);
    await call('/v1/sessions', { method: 'POST', body: JSON.stringify({ sessions: [], deleted: ['g1', 'm9'] }) });
    const ss = await (await call('/v1/settings', { method: 'PUT', body: JSON.stringify({ rideGoal: 9, stepGoal: 8234 }) })).json();
    assert.equal(ss.rideGoal, 7); assert.equal(ss.stepGoal, 8000);
    await call('/v1/settings', { method: 'PUT', body: JSON.stringify({ rideGoal: 3 }) });
    const put = b => call('/v1/mini', { method: 'PUT', body: JSON.stringify(Object.assign({ time: '07:00' }, b)) }).then(r => r.json());
    const daily = () => doObj.miniDaily(7 * 60 + 10);
    await put({ on: false, ride: false }); assert.equal((await daily()).why, 'aus');
    await put({ on: true, remind: true, ride: true, due: td, title: 'Mini-Einheit heute', body: 'Brust + Bizeps · ca. 5 Min' });
    const wk = await doObj.weekNow(td);
    const r1 = await daily();
    if (wk.ride.due) { assert.equal(r1.mini && r1.ride, true); assert.equal((await doObj.st.get('live')).title, 'Heute: Mini + Rolle'); }
    else assert.equal(r1.mini, true);
    assert.equal(sent.length, 1); assert.equal((await daily()).sent, 0, 'eine Mitteilung pro Tag');
    // nur Rolle (Mini gestern gemacht), von Hand abgehakt → nicht mehr fällig
    await doObj.st.delete('day:sent');
    const rr = await (await call('/v1/ride', { method: 'POST', body: JSON.stringify({ on: true, min: 40 }) })).json();
    assert.ok(rr.ok && rr.week.ride.today && rr.week.ride.today.src === 'hand');
    const r2 = await daily(); assert.equal(r2.sent, 0); assert.ok(/Rolle nicht fällig|Mini gestern/.test(r2.why), r2.why);
    const rz = await (await call('/v1/ride', { method: 'POST', body: JSON.stringify({ on: false }) })).json(); assert.equal(rz.week.ride.today, null);
    assert.equal((await (await call('/v1/ride', { method: 'POST', body: JSON.stringify({ on: true, date: addDays(td, 2) }) })).json()).ok, false, 'Zukunft nicht');
    const today = await (await call('/v1/today')).json(); assert.ok(today.week && today.week.ride && today.week.steps, 'Woche in /v1/today');
  } finally { globalThis.fetch = realFetch; }
});

await t('Studio-Erinnerung (2.21): Einheiten fehlen + ≥ 4 Tage Pause → eine Mitteilung, nie an Studio-Tagen, höchstens jeden 2. Tag', async () => {
  const sent = []; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { if (String(u).startsWith('https://push.example/gym')) { sent.push(String(u)); return new Response(null, { status: 201 }); } return realFetch(u, o); };
  try {
    const td = doObj.today();
    await call('/v1/push/subscribe', { method: 'POST', body: JSON.stringify({ sub: { endpoint: 'https://push.example/gym' } }) });
    const old = await doObj.st.list({ prefix: 's:' }); for (const k of old.keys()) await doObj.st.delete(k);
    for (const k of ['day:sent', 'gym:sent', 'mini:sent']) await doObj.st.delete(k);
    const put = b => call('/v1/mini', { method: 'PUT', body: JSON.stringify(Object.assign({ time: '07:00' }, b)) }).then(r => r.json());
    const daily = () => doObj.miniDaily(7 * 60 + 10);
    const r0 = await put({ on: false, remind: false, ride: false, gym: false }); assert.equal(r0.mini.gym, false); assert.equal((await daily()).why, 'aus');
    const r1 = await put({ on: false, gym: true, gymGoal: 3, gymName: 'Satzwerk plan' }); assert.ok(r1.mini.gym && r1.mini.gymGoal === 3 && r1.mini.gymName === 'Satzwerk plan');
    assert.equal((await put({ gym: true, gymGoal: 99 })).mini.gymGoal, 7, 'Ziel begrenzt');
    await put({ on: false, gym: true, gymGoal: 3, gymName: 'Satzwerk plan' });
    const d1 = await daily(); assert.ok(d1.gym && d1.sent === 1, 'kein Studio seit Tagen → Erinnerung'); assert.equal(sent.length, 1);
    const live = await doObj.st.get('live'); assert.equal(live.title, 'Training heute?'); assert.ok(/Satzwerk plan/.test(live.body) && /0 von 3/.test(live.body), live.body);
    assert.equal((await daily()).sent, 0, 'eine Mitteilung pro Tag');
    await doObj.st.delete('day:sent'); assert.equal((await daily()).why, 'Studio gestern/heute schon', 'höchstens jeden 2. Tag');
    await doObj.st.delete('gym:sent');
    await call('/v1/sessions', { method: 'POST', body: JSON.stringify({ sessions: [{ id: 'gg1', date: td, end: Date.now(), name: 'Studio', exercises: [{ id: 'x', name: 'x', muscles: { primary: ['chest'], secondary: [] }, sets: [{ reps: 8, kg: 50 }] }] }] }) });
    assert.equal((await daily()).why, 'heute Studio', 'nie an Studio-Tagen');
    await call('/v1/sessions', { method: 'POST', body: JSON.stringify({ sessions: [], deleted: ['gg1'] }) });
  } finally { globalThis.fetch = realFetch; }
});

await t('Supplement-Erinnerung (2.23): zur Zeit eine Mitteilung mit offenen Supplementen, einmal am Tag, nichts wenn alles genommen', async () => {
  const sent = []; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { if (String(u).startsWith('https://push.example/supp')) { sent.push(String(u)); return new Response(null, { status: 201 }); } return realFetch(u, o); };
  try {
    const td = doObj.today();
    await call('/v1/push/subscribe', { method: 'POST', body: JSON.stringify({ sub: { endpoint: 'https://push.example/supp' } }) });
    await doObj.st.delete('supp:sent'); await doObj.st.delete('live');
    const put = b => call('/v1/supp', { method: 'PUT', body: JSON.stringify(b) }).then(r => r.json());
    const items = [{ id: 'a', name: 'Kreatin' }, { id: 'b', name: 'Vitamin D' }];
    assert.equal((await put({ on: false, items, date: td })).supp.on, false);
    assert.equal((await doObj.suppDaily(7 * 60)).why, 'aus');
    const r = await put({ on: true, items, done: ['a'], date: td, time: '06:45' }); assert.equal(r.supp.time, '06:45');
    assert.equal((await doObj.suppDaily(6 * 60 + 30)).why, 'noch zu früh');
    const d = await doObj.suppDaily(6 * 60 + 50); assert.ok(d.sent === 1 && d.open === 1, JSON.stringify(d));
    const live = await doObj.st.get('live'); assert.equal(live.title, 'Supplemente offen'); assert.equal(live.body, 'Vitamin D');
    assert.equal((await doObj.suppDaily(7 * 60)).why, 'heute schon');
    await doObj.st.delete('supp:sent'); await put({ on: true, items, done: ['a', 'b'], date: td });
    assert.equal((await doObj.suppDaily(7 * 60)).why, 'alles genommen');
    await put({ on: true, items, done: ['a', 'b'], date: '2000-01-01' });
    const d2 = await doObj.suppDaily(7 * 60); assert.equal(d2.open, 2, 'Stand von gestern zählt nicht');
    assert.equal(d2.sent, 1);
  } finally { globalThis.fetch = realFetch; }
});

await t('Bettzeit-Erinnerung (2.33): einmal je Nacht vor der Bettzeit, nie zu spät, nicht in einer Pause, prüft Eingaben', async () => {
  const sent = []; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { if (String(u).startsWith('https://push.example/bed')) { sent.push(String(u)); return new Response(null, { status: 201 }); } return realFetch(u, o); };
  try {
    const put = b => call('/v1/bed', { method: 'PUT', body: JSON.stringify(b) }).then(r => r.json()); const get = () => call('/v1/bed').then(r => r.json());
    await doObj.st.delete('push:sub'); await doObj.st.delete('live'); await doObj.st.delete('bed:sent'); const T = Date.now() + 36e5, m = 60e3; const N = [{ d: '2030-01-02', t: T, bed: '22:45', h: '7:30' }, { d: '2030-01-03', t: T + 864e5, bed: '23:00', h: '7:30' }];
    assert.equal((await doObj.bedDaily(T)).why, 'aus');
    const r = await put({ on: true, items: N }); assert.ok(r.ok && r.bed.items.length === 2 && r.push === false, JSON.stringify(r));
    assert.equal((await doObj.bedDaily(T)).why, 'kein Abo');
    await call('/v1/push/subscribe', { method: 'POST', body: JSON.stringify({ sub: { endpoint: 'https://push.example/bed' } }) }); assert.equal((await get()).push, true);
    assert.equal((await doObj.bedDaily(T - m)).why, 'nicht jetzt'); assert.equal((await doObj.bedDaily(T + 45 * m)).why, 'nicht jetzt', 'nie erst zur Bettzeit');
    await doObj.st.put('live', { title: 'x', restEnd: T + 5 * m }); assert.equal((await doObj.bedDaily(T)).why, 'Training läuft');
    const d = await doObj.bedDaily(T + 15 * m); assert.ok(d.sent === 1 && d.bed === '22:45', JSON.stringify(d)); const live = await doObj.st.get('live'); assert.equal(live.title, 'Bald ins Bett'); assert.match(live.body, /22:45.*7:30 h/);
    assert.equal((await doObj.bedDaily(T + 30 * m)).why, 'heute schon'); assert.equal((await doObj.bedDaily(T + 864e5)).sent, 1, 'nächste Nacht wieder'); assert.equal(sent.length, 2);
    const bad = await put({ on: true, items: [{ d: 'x', t: T, bed: '22:45' }, { d: '2030-01-02', t: T, bed: '29:00' }, { d: '2030-01-02', t: T + 99 * 864e5, bed: '22:00' }, null] }); assert.equal(bad.bed.on, false); assert.equal(bad.bed.items.length, 0);
    assert.equal((await put({ on: false, items: N })).bed.on, false); assert.equal((await doObj.bedDaily(T)).why, 'aus'); await doObj.st.delete('live');
  } finally { globalThis.fetch = realFetch; }
});

await t('Schlaf ↔ Leistung: zu wenig Daten, dann klarer Unterschied', () => {
  const days = {}, sessions = [];
  for (let i = 0; i < 30; i++) { const d = addDays(today, -60 + i * 2); const short = i % 2 === 0;
    days[d] = { sleep: { total: (short ? 6 : 8) * 3600 }, hrv: short ? 40 : 60 };
    sessions.push({ date: d, exercises: [{ exId: 'a', sets: [{ w: short ? 95 : 100, reps: 8 }] }, { exId: 'b', sets: [{ w: short ? 47.5 : 50, reps: 10 }] }] }); }
  const few = sleepPerf({ days, sessions: sessions.slice(0, 8), today });
  assert.equal(few.sleep.enough, false);
  const r = sleepPerf({ days, sessions, today });
  assert.equal(r.sleep.enough, true); assert.ok(r.sleep.diffPct > 2, 'kurz schlechter'); assert.equal(r.sleep.clear, true);
  assert.equal(sleepPerf({ days: {}, sessions: [], today }).sleep.enough, false);
});

/* Erholungswert-Check: erfundene Daten. HRV steuert die Erholung (tief → rot, mittel → gelb, hoch → grün), Training jeden 3. Tag. */
const rcStart = addDays(today, -200);
function rcWorld(levels, kgFor, extra = () => ({})) {
  const days = {}, sessions = [];
  for (let k = 40; k >= 0; k--) days[addDays(rcStart, -k)] = { hrv: k % 2 ? 48 : 52, rhr: k % 2 ? 49 : 51, sleep: { total: 8 * 3600, score: 75 } };
  const hrv = { red: 30, yellow: 41, green: 62 };
  for (let k = 0; k < levels.length * 3; k++) { const d = addDays(rcStart, k); days[d] = { hrv: k % 2 ? 48 : 52, rhr: k % 2 ? 49 : 51, sleep: { total: 8 * 3600, score: 75 } }; }
  // erste 2 Einheiten = Vergleichsbasis (nicht auswertbar)
  ['yellow', 'yellow', ...levels].forEach((l, i) => {
    const d = addDays(rcStart, i * 3); days[d] = { hrv: hrv[l], rhr: l === 'red' ? 56 : l === 'green' ? 47 : 51, sleep: { total: (l === 'red' ? 5.5 : l === 'green' ? 8.5 : 7.4) * 3600 + i, score: 75 } };
    const kg = kgFor(l, i);
    sessions.push(Object.assign({ id: 's' + i, date: d, end: 1, exercises: ['a', 'b'].map(id => ({ id, sets: [{ kg: id === 'a' ? kg : kg / 2, reps: 8, rir: 2 }] })) }, extra(l, i)));
  });
  return { days, sessions, today };
}
const mix = n => Array.from({ length: n }, (_, i) => ['red', 'yellow', 'green'][i % 3]);
const good = l => ({ red: 95, yellow: 100, green: 105 })[l];
const wiggle = (l, i) => good(l) + (i % 2) * 0.2;

await t('Erholungswert-Check: zu wenig Daten → kein Ergebnis', () => {
  const r = recoveryCheck(rcWorld(mix(14), wiggle));
  assert.equal(r.enough, false); assert.equal(r.n, 14); assert.equal(r.need, 15);
  assert.equal(r.verdict, undefined); assert.equal(r.levels[0].pct, undefined); assert.equal(r.singles, undefined);
  assert.equal(recoveryCheck({ today }).n, 0);
});
await t('Erholungswert-Check: 15 Einheiten, aber eine Stufe < 4 → kein Ergebnis', () => {
  const r = recoveryCheck(rcWorld([...Array(3).fill('red'), ...Array(6).fill('yellow'), ...Array(6).fill('green')], wiggle));
  assert.equal(r.n, 15); assert.equal(r.enough, false); assert.deepEqual(r.levels.map(l => l.n), [3, 6, 6]);
});
await t('Erholungswert-Check: klarer Zusammenhang → passt gut, Einzelwerte', () => {
  const r = recoveryCheck(rcWorld(mix(21), wiggle));
  assert.equal(r.enough, true); assert.equal(r.verdict, 'good'); assert.deepEqual(r.levels.map(l => l.n), [7, 7, 7]);
  assert.ok(r.levels[2].pct > r.levels[0].pct + 2); assert.ok(r.rho >= 0.5 && r.diffPct >= 2);
  const by = Object.fromEntries(r.singles.map(x => [x.k, x]));
  assert.equal(by.sleep.level, 'good'); assert.equal(by.rhr.level, 'good', 'Ruhepuls: niedriger = besser');
  assert.equal(by.bb.enough, false); assert.equal(by.bb.n, 0); assert.equal(by.feel.enough, false);
  assert.ok(['sleep', 'rhr', 'hrv'].includes(r.best));
});
await t('Erholungswert-Check: kein Zusammenhang → passt bisher nicht', () => {
  // Gewicht hängt nicht an der Erholung: je Stufe dieselbe Folge
  const r = recoveryCheck(rcWorld(mix(24), (l, i) => [100, 100, 100, 104, 104, 104, 97, 97, 97][Math.max(0, i - 2) % 9]));
  assert.equal(r.enough, true); assert.equal(r.verdict, 'none', 'rho ' + r.rho);
});
await t('Erholungswert-Check: reduzierte, leichte, abgebrochene, Wiedereinstieg, Mini und nach Pause zählen nicht (auch nicht als Vergleich)', () => {
  const base = recoveryCheck(rcWorld(mix(21), wiggle));
  for (const flag of ['reduced', 'deload', 'reentry', 'aborted']) {
    const r = recoveryCheck(rcWorld(mix(21), (l, i) => i === 10 ? 40 : wiggle(l, i), (l, i) => i === 10 ? { flags: { [flag]: 1 } } : {}));
    assert.equal(r.n, base.n - 1, flag);
  }
  const mini = recoveryCheck(rcWorld(mix(21), wiggle, (l, i) => i === 10 ? { mini: 1 } : {}));
  assert.equal(mini.n, base.n - 1, 'mini');
  const w = rcWorld(mix(21), wiggle); w.sessions.splice(6, 4); // 15 Tage Pause → die ersten 2 danach zählen nicht
  assert.equal(recoveryCheck(w).n, 21 - 4 - 2);
  // alt, ohne Kennzeichen: nur absichtlich leicht (Reserve ≥ 3) fällt weg, ein schwacher Tag bleibt drin (sonst verschwände genau der Zusammenhang)
  const weak = recoveryCheck(rcWorld(mix(21), (l, i) => i === 11 ? 70 : wiggle(l, i))); assert.equal(weak.skipped, 0); assert.equal(weak.n, base.n);
  const ew = rcWorld(mix(21), wiggle); ew.sessions[11].exercises.forEach(e => { e.sets = [0, 1, 2, 3].map(() => Object.assign({}, e.sets[0], { rir: 3 })); });
  const easy = recoveryCheck(ew); assert.equal(easy.skipped, 1); assert.equal(easy.n, base.n - 1);
  ew.sessions[11].flags = {}; assert.equal(recoveryCheck(ew).n, base.n, 'mit Angabe „normal“ wird nicht geschätzt');
});
await t('Erholungswert-Check: Band, Halten und Wdh. werden nicht gemischt', () => {
  const w = rcWorld(mix(21), wiggle);
  w.sessions.forEach((s, i) => { s.exercises = [{ id: 'p', sets: [i % 2 ? { reps: 12, band: 'rot' } : { reps: 6 }] }, { id: 'h', sets: [{ sec: 30 }] }]; });
  const r = recoveryCheck(w);
  assert.equal(r.enough, true); assert.deepEqual(r.levels.map(l => Math.round(l.pct)), [0, 0, 0], 'gleiche Art verglichen'); assert.equal(r.verdict, 'none');
});
await t('Gespeichertes Format (id/kg) liefert Daten; Kennzeichen werden übernommen, Cache wird neu gerechnet', async () => {
  const st = new FakeStorage(); const o = new FormwerkStore({ storage: st }, { GARMIN_API_KEY: 'k', TZ: 'Europe/Berlin' });
  const d = o.today();
  const mk = i => ({ id: 'x' + i, date: addDays(d, -40 + i * 2), flags: i === 3 ? { deload: 1, reduced: 0, other: 1 } : i === 4 ? { aborted: true } : undefined, exercises: [{ id: 'a', sets: [{ reps: 8, kg: 100 + i, rir: 1 }] }] });
  await o.putSessions({ sessions: Array.from({ length: 16 }, (_, i) => mk(i)) });
  const stored = await o.sessions(365);
  assert.deepEqual(stored.find(s => s.id === 'x3').flags, { deload: 1 }); assert.deepEqual(stored.find(s => s.id === 'x4').flags, {}); assert.equal(stored.find(s => s.id === 'x5').flags, undefined);
  const days = Object.fromEntries(stored.map(s => [s.date, { sleep: { total: 7 * 3600 + Number(s.id.slice(1)) * 60 } }]));
  assert.equal(sleepPerf({ days, sessions: stored, today: d }).sleep.enough, true, 'sleepPerf liest id/kg');
  assert.ok(recoveryCheck({ days, sessions: stored, today: d }).singles === undefined);
});

await t('Belastungsspitze: zu wenig Daten, normal, Spitze', () => {
  const mk = (n, f) => Array.from({ length: n }, (_, i) => ({ load: f(i) }));
  assert.equal(loadSpike(mk(10, () => 30)).enough, false);
  assert.equal(loadSpike(mk(35, () => 30)).level, 'normal');
  assert.equal(loadSpike(mk(35, i => i >= 28 ? 60 : 30)).level, 'spike');
  assert.equal(loadSpike(mk(35, i => i >= 28 ? 10 : 30)).level, 'low');
});

console.log(`\n${n - fails}/${n} Tests bestanden`);
if (fails) process.exit(1);
