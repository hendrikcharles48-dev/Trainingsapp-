/* Gemeinsames für die Browser-Prüfungen ab 4.61: kleiner Server, App öffnen, Speicher lesen, erfundene Daten. Kein eigener Test. */
const http = require('http'), fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const serve = async root => {
  const srv = http.createServer((q, r) => {
    let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); return { base: 'http://127.0.0.1:' + srv.address().port, close: () => srv.close() };
};
const fixture = () => { const fx = JSON.parse(execFileSync('node', [path.join(__dirname, 'make-fixture.js')], { maxBuffer: 5e7 }).toString()); fx.profile.settings = Object.assign({}, fx.profile.settings, { homeLoc: 'gym' }); return fx; };
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'); // leeres Bild statt der 15 MB Übungsbilder
const J = x => x == null ? x : JSON.parse(JSON.stringify(x));
// fester Zufall: gleiche Zahl = gleicher Ablauf, so lässt sich jeder Fund genau wiederholen
const rng = seed => { let s = (seed * 7919 + 13) % 2147483648; return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; };
/* App öffnen. data = {profile, workouts, active, …} (Text = Rohinhalt) · o.now = feste, steuerbare Uhr · o.pre = Speicher-Vorsilbe (Freunde: satzsolo.) · o.path, o.q, o.login */
async function open(b, base, data, o = {}) {
  const pre = o.pre || 'satzwerk.'; const c = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'Europe/Berlin', acceptDownloads: true });
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.dismiss().catch(() => { }));
  await c.route(u => !u.href.startsWith('http://127.0.0.1'), r => r.abort()); if (o.noImg !== false) await c.route(/\/(ex|body)\/.*\.(webp|png)/, r => r.fulfill({ status: 200, contentType: 'image/png', body: PIXEL }));
  if (o.now) await p.clock.install({ time: new Date(o.now) });
  await c.addInitScript(([d, pre, login, seed]) => {
    if (seed) { let s = seed; Math.random = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
    if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', 1); localStorage.setItem(pre + 'cloudState', '{"off":true,"wOff":true}'); if (login) localStorage.setItem(login[0], login[1]);
    for (const k in d || {}) if (d[k] != null) localStorage.setItem(pre + k, typeof d[k] === 'string' ? d[k] : JSON.stringify(d[k]));
  }, [data, pre, o.login || null, o.seed || 0]);
  await p.goto(base + (o.path || '/') + '?sanity=1' + (o.q || '')); if (o.now) await p.clock.runFor(1500); else await ready(p); await tapOn(p); return p;
}
// warten, bis die App offen ist (oder die Rettungsseite zeigt); hängt sie, geht es nach 6 s weiter und die Prüfung meldet es
const ready = async p => { await p.waitForFunction(() => window.__SATZ || document.querySelector('[data-r="again"]'), null, { timeout: 6000 }).catch(() => { }); await p.waitForTimeout(150); };
const tapOn = p => p.evaluate(() => { window.tap = (a, d) => { const x = document.createElement('button'); x.dataset.a = a; Object.assign(x.dataset, d || {}); document.body.appendChild(x); x.click(); x.remove(); }; });
const store = (p, pre = 'satzwerk.') => p.evaluate(pre => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(pre)) try { o[k.slice(pre.length)] = JSON.parse(localStorage.getItem(k)); } catch (e) { o[k.slice(pre.length)] = localStorage.getItem(k); } } return o; }, pre);
const diff = (a, b, p = '') => { if (JSON.stringify(a) === JSON.stringify(b)) return []; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return [(p + ': ' + JSON.stringify(a) + ' → ' + JSON.stringify(b)).slice(0, 160)]; return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k => diff(a[k], b[k], p + '.' + k)); };
const day = d => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(d);
const checker = () => { let bad = 0, n = 0; const ok = (c, m, x) => { n++; if (!c) bad++; console.log((c ? 'ok     ' : 'FEHLER ') + m + (!c && x !== undefined ? ' · ' + JSON.stringify(x).slice(0, 700) : '')); }; ok.end = name => { console.log(bad ? bad + ' von ' + n + ' Prüfungen mit Fehler: ' + name : name + ': ' + n + ' Prüfungen, alles ok'); process.exit(bad ? 1 : 0); }; return ok; };
module.exports = { serve, fixture, J, rng, open, ready, tapOn, store, diff, day, checker };
