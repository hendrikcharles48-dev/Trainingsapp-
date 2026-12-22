// Sync-Vertrag Satzwerk (formwerk-link.js) ⇄ Worker (index.js): echter Client-Code gegen echten Worker-Code,
// Speicher und Netz nachgebaut, nur erfundene Daten. Start: node formwerk-worker/test/sync.test.js
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import worker, { FormwerkStore, WORKER_VERSION } from '../src/index.js';
import { FakeStorage } from './fakes.js';

let n = 0, fails = 0;
async function t(name, fn) { n++; try { await fn(); console.log('ok  ', name); } catch (e) { fails++; console.log('FAIL', name, '\n    ', e && e.stack || e); } }

const here = path.dirname(fileURLToPath(import.meta.url));
const linkSrc = fs.readFileSync(path.join(here, '..', '..', 'formwerk-link.js'), 'utf8');

/* ---------- Worker (echter Code) ---------- */
function makeWorld() {
  const storage = new FakeStorage();
  const doObj = new FormwerkStore({ storage }, { TZ: 'Europe/Berlin' });
  const env = { APP_PASSWORD: 'testpw', ALLOWED_ORIGIN: 'https://example.github.io', TZ: 'Europe/Berlin', STORE: { idFromName: () => 1, get: () => ({ fetch: r => doObj.fetch(r) }) } };
  const net = { online: true, failAfter: Infinity, calls: [], pwOverride: null };
  const fetchImpl = async (url, opt = {}) => {
    net.calls.push((opt.method || 'GET') + ' ' + new URL(url).pathname);
    if (!net.online) throw new TypeError('Failed to fetch');
    if (net.calls.filter(c => c.startsWith('POST /v1/sessions')).length > net.failAfter && String(url).includes('/v1/sessions') && opt.method === 'POST') throw new TypeError('Failed to fetch');
    const h = Object.assign({}, opt.headers || {}); if (net.pwOverride) h.Authorization = 'Bearer ' + net.pwOverride;
    return worker.fetch(new Request(url, { method: opt.method || 'GET', headers: h, body: opt.body }), env);
  };
  return { storage, env, net, fetchImpl };
}

/* ---------- Client (echter Code im Sandkasten) ---------- */
function makeClient(world, workouts) {
  const ls = new Map();
  const sandbox = {
    localStorage: { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k) },
    navigator: { onLine: true }, document: { addEventListener() { }, getElementById() { return null; }, visibilityState: 'visible' },
    addEventListener() { }, fetch: world.fetchImpl, AbortController, setTimeout, clearTimeout, console, Date, JSON, Math, Promise, Object, Array, String, Number, Set, Map, TypeError, Error, Uint8Array, encodeURIComponent
  };
  sandbox.window = sandbox; sandbox.document.addEventListener = () => { };
  vm.createContext(sandbox); vm.runInContext(linkSrc, sandbox);
  const FW = sandbox.window.FormwerkLink;
  FW.init({ workouts: () => workouts, getEx: id => ({ name: 'Übung ' + id, prim: ['chest'], sec: ['triceps'] }), onChange() { }, bwLog: () => [], onWeight() { } });
  ls.set('satzwerk.formwerk', JSON.stringify({ url: 'https://w.example', pw: 'testpw' }));
  return { FW, ls, sandbox, state: () => JSON.parse(ls.get('satzwerk.formwerkSync') || '{}') };
}
const isoDay = off => { const d = new Date(Date.now() - off * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const mk = (i, over = {}) => Object.assign({ id: 'w-test-' + i, date: isoDay(i % 40), ts: Date.now() - (i % 40) * 864e5, dur: 3000, name: 'Testeinheit ' + i, exercises: [{ exId: 'bench' + (i % 3), sets: [{ w: 50 + i, reps: 8, rir: 2 }, { w: 50 + i, reps: 7, rir: 1 }] }] }, over);
const stored = async (w) => (await (await w.fetchImpl('https://w.example/v1/sessions?days=60', { headers: { Authorization: 'Bearer testpw' } })).json()).sessions;

await t('neue Einheiten kommen im Worker an (inkl. Muskeln, Sätze, Reserve)', async () => {
  const w = makeWorld(); const list = [mk(1), mk(2), mk(3)]; const c = makeClient(w, list);
  await c.FW._sync();
  const s = await stored(w); assert.equal(s.length, 3);
  const a = s.find(x => x.id === 'w-test-1'); assert.equal(a.name, 'Testeinheit 1');
  assert.deepEqual(a.exercises[0].muscles.primary, ['chest']); assert.equal(a.exercises[0].sets[0].rir, 2); assert.equal(a.exercises[0].sets[0].kg, 51);
  assert.equal(c.state().err, null); assert.equal(Object.keys(c.state().sent).length, 3);
});

await t('Schema-Vertrag: Client-Nutzlast übersteht die Worker-Bereinigung unverändert', async () => {
  const w = makeWorld(); const wk = mk(5); const c = makeClient(w, [wk]); const p = c.FW._payload(wk);
  await c.FW._sync(); const [s] = await stored(w);
  for (const k of ['id', 'date', 'name', 'sig', 'source', 'start', 'end']) assert.equal(s[k], p[k], k);
  const clean = sets => sets.map(x => Object.fromEntries(Object.entries(x).filter(([, v]) => v != null)));
  assert.deepEqual(s.exercises.map(e => clean(e.sets)), p.exercises.map(e => clean(e.sets)));
});

await t('geänderte Einheit ersetzt die alte (neue Prüfsumme), nichts doppelt', async () => {
  const w = makeWorld(); const list = [mk(1), mk(2)]; const c = makeClient(w, list);
  await c.FW._sync(); const sigBefore = c.state().sent['w-test-1'];
  list[0].exercises[0].sets[0].w = 99; await c.FW._sync();
  const s = await stored(w); assert.equal(s.length, 2); assert.equal(s.find(x => x.id === 'w-test-1').exercises[0].sets[0].kg, 99);
  assert.notEqual(c.state().sent['w-test-1'], sigBefore);
});

await t('gelöschte Einheit wird auch im Worker gelöscht', async () => {
  const w = makeWorld(); const list = [mk(1), mk(2), mk(3)]; const c = makeClient(w, list);
  await c.FW._sync(); list.splice(1, 1); c.FW.forget(['w-test-2']); await c.FW._sync();
  const s = await stored(w); assert.deepEqual(s.map(x => x.id).sort(), ['w-test-1', 'w-test-3']);
  assert.equal(c.ls.get('satzwerk.formwerkDel'), '[]'); assert.equal(c.FW.health().pending, 0);
});

await t('neues oder geleertes Gerät löscht im Worker nichts (auch nicht beim zweiten Abgleich)', async () => {
  const w = makeWorld(); const c = makeClient(w, [mk(1), mk(2), mk(3)]); await c.FW._sync();
  const list = []; const fresh = makeClient(w, list);
  await fresh.FW._sync(); list.push(mk(9)); await fresh.FW._sync(); await fresh.FW._sync();
  assert.deepEqual((await stored(w)).map(x => x.id).sort(), ['w-test-1', 'w-test-2', 'w-test-3', 'w-test-9']);
});

await t('nie Gesendetes von vor über 45 Tagen wird einmal nachgeholt und nicht bei jedem Abgleich neu geschickt', async () => {
  const w = makeWorld(); const list = [mk(1), mk(2, { date: isoDay(90), ts: Date.now() - 90 * 864e5 })]; const c = makeClient(w, list);
  await c.FW._sync();
  const all = await (await w.fetchImpl('https://w.example/v1/sessions?days=200', { headers: { Authorization: 'Bearer testpw' } })).json();
  assert.equal(all.sessions.length, 2); assert.equal(Object.keys(c.state().sent).length, 2);
  w.net.calls.length = 0; await c.FW._sync(); assert.equal(w.net.calls.filter(x => x === 'POST /v1/sessions').length, 0);
});

await t('Löschen ohne Netz: wird beim nächsten Abgleich nachgeholt', async () => {
  const w = makeWorld(); const list = [mk(1), mk(2)]; const c = makeClient(w, list); await c.FW._sync();
  w.net.online = false; list.splice(0, 1); c.FW.forget(['w-test-1']); await c.FW._sync(); assert.equal(c.FW.health().pending, 1);
  w.net.online = true; await c.FW._sync(); assert.deepEqual((await stored(w)).map(x => x.id), ['w-test-2']);
});

await t('mehr als 50 Einheiten: mehrere Pakete, alles kommt an', async () => {
  const w = makeWorld(); const list = Array.from({ length: 70 }, (_, i) => mk(i + 1, { date: isoDay(i % 40) })); const c = makeClient(w, list);
  await c.FW._sync(); assert.equal((await stored(w)).length, 70);
  assert.equal(w.net.calls.filter(x => x === 'POST /v1/sessions').length, 2);
});

await t('offline: Fehler wird gemerkt, nichts geht verloren, später wird nachgeholt', async () => {
  const w = makeWorld(); const list = [mk(1), mk(2)]; const c = makeClient(w, list);
  w.net.online = false; await c.FW._sync();
  assert.match(c.state().err, /offline/); assert.equal(c.state().fails, 1); assert.equal(c.FW.health().pending, 2);
  w.net.online = true; await c.FW._sync();
  assert.equal(c.state().err, null); assert.equal(c.state().fails, 0); assert.equal((await stored(w)).length, 2); assert.equal(c.FW.health().pending, 0);
});

await t('Abbruch mitten im Lauf (zweites Paket): beim nächsten Mal wird alles vollständig, ohne Doppelte', async () => {
  const w = makeWorld(); const list = Array.from({ length: 70 }, (_, i) => mk(i + 1, { date: isoDay(i % 40) })); const c = makeClient(w, list);
  w.net.failAfter = 1; await c.FW._sync();
  assert.ok(c.state().err, 'Fehler gemerkt'); assert.equal((await stored(w)).length, 50);
  w.net.failAfter = Infinity; await c.FW._sync();
  assert.equal((await stored(w)).length, 70); assert.equal(c.state().err, null);
});

await t('falsches Passwort: verständliche Meldung, Einheiten bleiben lokal', async () => {
  const w = makeWorld(); const c = makeClient(w, [mk(1)]); w.net.pwOverride = 'falsch';
  await c.FW._sync(); assert.equal(c.state().err, 'Passwort falsch'); assert.equal(c.FW.health().pending, 1, 'Einheit bleibt als offen vermerkt');
  w.net.pwOverride = null; assert.equal((await stored(w)).length, 0);
});

await t('Hinweiszeile: still bei gesundem Zustand, deutlich bei dauerhaftem Fehler', async () => {
  const w = makeWorld(); const c = makeClient(w, [mk(1)]); await c.FW._sync();
  assert.equal(c.FW.nudge(), '');
  const S = c.state(); S.err = 'Zeitüberschreitung'; S.fails = 3; c.ls.set('satzwerk.formwerkSync', JSON.stringify(S));
  assert.match(c.FW.nudge(), /klappt nicht/);
  S.err = null; S.fails = 0; c.ls.set('satzwerk.formwerkSync', JSON.stringify(S)); assert.equal(c.FW.nudge(), '');
});

await t('Versionsprüfung: aktueller Worker ok, zu alter Worker wird gemeldet', async () => {
  const w = makeWorld(); const c = makeClient(w, [mk(1)]); await c.FW._sync(); await c.FW._checkWorker();
  assert.equal(c.state().wv, WORKER_VERSION); assert.equal(c.FW.health().outdated, false);
  const S = c.state(); S.wv = '2.10.0'; c.ls.set('satzwerk.formwerkSync', JSON.stringify(S));
  assert.equal(c.FW.health().outdated, true); assert.match(c.FW.nudge(), /veraltet/);
});

await t('Worker-Zeitplan: 15-Minuten-Lauf holt Garmin nur morgens', async () => {
  const w = makeWorld(); const seen = []; const spyEnv = Object.assign({}, w.env, { STORE: { idFromName: () => 1, get: () => ({ fetch: r => { seen.push(new URL(typeof r === 'string' ? r : r.url).pathname); return Promise.resolve(new Response('{}')); } }) } });
  const ctx = { waitUntil: p => p };
  const at = (hh) => { const d = new Date('2026-12-17T00:00:00Z'); d.setUTCHours(hh - 1, 0, 0, 0); return d.getTime(); }; // Dezember: Berlin = UTC+1
  const run = async (cron, hour) => { seen.length = 0; await worker.scheduled({ cron, scheduledTime: at(hour) }, spyEnv, ctx); await new Promise(r => setTimeout(r, 5)); return seen.slice(); };
  assert.ok(!(await run('0,15,30,45 * * * *', 3)).includes('/internal/refresh'), 'nachts kein Abruf');
  assert.ok(!(await run('0,15,30,45 * * * *', 20)).includes('/internal/refresh'), 'abends kein Abruf');
  assert.ok((await run('0,15,30,45 * * * *', 7)).includes('/internal/refresh'), 'morgens Abruf');
  assert.ok((await run('0,15,30,45 * * * *', 3)).includes('/internal/mini'), 'Erinnerungsprüfung läuft weiter');
  assert.ok((await run('40 4,5 * * *', 5)).includes('/internal/refresh'), 'Morgen-Vorabruf unverändert');
  assert.ok((await run('0 6,7 * * *', 8)).includes('/internal/refresh'), '8-Uhr-Lauf unverändert');
});

console.log(`\n${n - fails}/${n} Tests bestanden`);
process.exit(fails ? 1 : 0);
