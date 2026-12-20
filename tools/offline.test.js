// Offline-Test (Phase 2): Seite laden, Service Worker abwarten, Netz trennen, neu laden – die App muss erscheinen.
// Nutzung: node tools/offline.test.js [docs]   (prüft Satzwerk und Formwerk, lokal, ohne fremde Dienste)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(process.argv[2] || 'docs');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch(); let bad = 0;
  for (const [name, url, sel] of [['Satzwerk', '/', '#app'], ['Formwerk', '/formwerk/', '#app, main, body']]) {
    const ctx = await b.newContext(); const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    try {
      await pg.goto(base + url, { waitUntil: 'load' });
      await pg.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise(r => setTimeout(r, 1500))));
      await pg.reload({ waitUntil: 'load' }); // jetzt kontrolliert der Service Worker die Seite
      await ctx.setOffline(true);
      await pg.reload({ waitUntil: 'load' });
      await pg.waitForTimeout(800);
      const txt = await pg.evaluate(s => { const el = document.querySelector(s); return el ? el.innerText.trim().length : 0; }, sel);
      const ctl = await pg.evaluate(() => !!navigator.serviceWorker.controller);
      if (!txt || !ctl) { bad++; console.log('FEHLER', name, 'offline leer oder ohne Service Worker', { txt, ctl }); }
      else console.log('ok', name, 'offline:', txt, 'Zeichen');
      if (errs.length) { bad++; console.log('FEHLER', name, 'Programmfehler:', errs.slice(0, 3).join(' | ')); }
    } catch (e) { bad++; console.log('FEHLER', name, e.message); }
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(bad ? bad + ' Fehler' : 'Offline: Alles ok'); process.exit(bad ? 1 : 0);
})();
