// Backup-Selbsttest (Phase 2): echte App im Browser, erfundene Daten (tools/make-fixture.js).
// 1) Gerät hat nur einen Teil der Trainings → Sicherung „Zusammenführen“ → alle Trainings da, nichts doppelt.
// 2) „Alles ersetzen“ → Trainings genau wie in der Sicherung. Vorher legt die App eine Sicherung „vor-import“ an.
// 3) Automatische Sicherung läuft nach dem Löschen eines Trainings weiter.
// Nutzung: node tools/backup.test.js [Ordner mit index.html, Standard pwa/dist]
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const root = path.resolve(process.argv[2] || 'pwa/dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const full = JSON.parse(execFileSync('node', [path.join(__dirname, 'make-fixture.js')]).toString());
const tmp = path.join(os.tmpdir(), 'satzwerk-backup-test.json'); fs.writeFileSync(tmp, JSON.stringify(full));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FEHLER', m); } else console.log('ok', m); };
async function run(b, base, part, mode) {
  const ctx = await b.newContext({ serviceWorkers: 'block' }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await ctx.addInitScript(([p, w]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', 1);
    localStorage.setItem('satzwerk.profile', JSON.stringify(p)); localStorage.setItem('satzwerk.workouts', JSON.stringify(w));
    localStorage.setItem('satzwerk.meta', JSON.stringify({ schema: 2 })); localStorage.setItem('satzwerk.cloudState', JSON.stringify({ off: true, wOff: true })); }, [full.profile, part]);
  await pg.goto(base + '/', { waitUntil: 'load' }); await pg.waitForTimeout(600);
  await pg.evaluate(() => { const b = document.querySelector('[data-a="settings"]'); if (b) b.click(); });
  await pg.waitForTimeout(400); await pg.evaluate(() => { const b = document.querySelector('#app [data-a="settings"][data-sec="daten"]'); if (b) b.click(); }); // 4.65: Zahnrad → Reiter „Mehr“, Import liegt dort unter Profil & Daten
  await pg.waitForTimeout(400);
  const inp = await pg.$('input[data-in="importFile"]');
  if (!inp) { await pg.evaluate(() => { const t = [...document.querySelectorAll('[data-a="tab"]')].find(x => /fortschritt|prog/i.test(x.dataset.k || x.textContent)); if (t) t.click(); }); await pg.waitForTimeout(300); await pg.evaluate(() => { const b = document.querySelector('[data-a="settings"]'); if (b) b.click(); }); await pg.waitForTimeout(400); }
  const inp2 = await pg.$('input[data-in="importFile"]'); if (!inp2) { await ctx.close(); return { err: 'Import-Feld nicht gefunden' }; }
  await inp2.setInputFiles(tmp); await pg.waitForSelector('[data-a="impMerge"]', { timeout: 4000 });
  if (mode === 'merge') await pg.click('[data-a="impMerge"]');
  else { await pg.click('[data-a="impReplace"]'); await pg.waitForSelector('[data-a="impReplaceYes"]'); await pg.click('[data-a="impReplaceYes"]'); }
  await pg.waitForTimeout(800);
  const res = await pg.evaluate(async () => {
    const w = JSON.parse(localStorage.getItem('satzwerk.workouts') || '[]'); const keys = Object.keys(localStorage).filter(k => !k.startsWith('satzwerk.'));
    const snaps = await new Promise(r => { try { const q = indexedDB.open('satzwerk'); q.onsuccess = () => { try { const t = q.result.transaction('snap', 'readonly').objectStore('snap').getAll(); t.onsuccess = () => r(t.result.filter(x => x.reason === 'vor-import').map(x => (x.workouts || []).length)); t.onerror = () => r(null); } catch (e) { r(null); } }; q.onerror = () => r(null); } catch (e) { r(null); } });
    return { ids: w.map(x => x.id), foreign: keys, snaps };
  });
  await ctx.close(); return Object.assign(res, { errs });
}
// 3) 4.28: ein gelöschtes Training darf die automatische Sicherung nicht für immer anhalten. Kleiner Ersatz-Worker im Speicher.
async function autoBackupAfterDelete(b) {
  let saved = null;
  const w = http.createServer((q, r) => {
    const url = q.url.split('?')[0];
    const send = (code, body) => { r.writeHead(code, { 'content-type': 'application/json' }); r.end(body); };
    if (url === '/v1/backup/satzwerk') {
      if (q.method === 'PUT') { let t = ''; q.on('data', d => { t += d; }); q.on('end', () => { saved = t; send(200, '{"ok":true}'); }); return; }
      return saved ? send(200, saved) : send(404, '{"message":"Noch keine Sicherung im Worker."}');
    }
    if (url.startsWith('/v1/')) return send(200, '{"ok":true,"have":{}}');
    srv.emit('request', q, r);
  });
  await new Promise(r => w.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + w.address().port;
  const ctx = await b.newContext({ serviceWorkers: 'block' }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await ctx.route(u => !u.href.startsWith(base), r => r.abort());
  await ctx.addInitScript(([p, wo, url]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', 1);
    localStorage.setItem('satzwerk.profile', JSON.stringify(p)); localStorage.setItem('satzwerk.workouts', JSON.stringify(wo));
    localStorage.setItem('satzwerk.meta', JSON.stringify({ schema: 2 })); localStorage.setItem('satzwerk.formwerk', JSON.stringify({ url, pw: 'test' })); }, [full.profile, full.workouts, base]);
  await pg.goto(base + '/', { waitUntil: 'load' });
  const count = () => saved ? JSON.parse(saved).workouts.length : -1;
  const until = async n => { for (let i = 0; i < 40 && count() !== n; i++) await pg.waitForTimeout(500); return count(); };
  ok(await until(full.workouts.length) === full.workouts.length, 'Automatische Sicherung: erster Stand mit ' + full.workouts.length + ' Trainings');
  const tap = async s => { const hit = await pg.evaluate(s => { const x = document.querySelector(s); if (x) x.click(); return !!x; }, s); await pg.waitForTimeout(400); return hit; };
  await tap('[data-a="tab"][data-k="plan"]'); await tap('[data-a="trainSeg"][data-k="fortschritt"]'); await tap('[data-a="progSeg"][data-k="history"]');
  await tap('[data-a="wDetail"]'); await tap('[data-a="wDel"]'); const deleted = await tap('[data-a="wDelYes"]');
  ok(deleted, 'Training im Verlauf gelöscht');
  ok(await until(full.workouts.length - 1) === full.workouts.length - 1, 'Nach dem Löschen wird weiter gesichert (' + count() + ' Trainings)');
  ok(!errs.length, 'Sicherung ohne Programmfehler' + (errs.length ? ': ' + errs[0] : ''));
  await ctx.close(); w.close();
}
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const all = full.workouts.map(w => w.id).sort();
  const m = await run(b, base, full.workouts.slice(0, Math.max(1, full.workouts.length - 4)), 'merge');
  if (m.err) ok(false, m.err); else {
    ok(m.ids.slice().sort().join() === all.join(), 'Zusammenführen: alle ' + all.length + ' Trainings da, keins doppelt');
    ok(!m.errs.length, 'Zusammenführen ohne Programmfehler' + (m.errs.length ? ': ' + m.errs[0] : ''));
    ok(Array.isArray(m.snaps) && m.snaps.includes(full.workouts.length - 4), 'Sicherung „vor-import“ mit dem alten Stand (' + (full.workouts.length - 4) + ' Trainings) angelegt');
  }
  const r = await run(b, base, full.workouts.slice(0, 2), 'replace');
  if (r.err) ok(false, r.err); else {
    ok(r.ids.slice().sort().join() === all.join(), 'Alles ersetzen: Trainings wie in der Sicherung');
    ok(!r.errs.length, 'Ersetzen ohne Programmfehler' + (r.errs.length ? ': ' + r.errs[0] : ''));
  }
  await autoBackupAfterDelete(b);
  await b.close(); srv.close(); fs.unlinkSync(tmp);
  console.log(bad ? bad + ' Fehler' : 'Backup: Alles ok'); process.exit(bad ? 1 : 0);
})();
