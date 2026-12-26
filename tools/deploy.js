#!/usr/bin/env node
/* Kopiert den Build (pwa/dist) nach docs/. Die Ausgabe für Freunde (docs/satzwerk/) bleibt dabei stehen.
   node tools/deploy.js             nur das Satzwerk des Nutzers
   node tools/deploy.js --freunde   zusätzlich die Ausgabe für Freunde – Regel in CLAUDE.md
   node tools/deploy.js --check     prüft, dass docs/satzwerk/ noch genau der freigegebene Stand ist (docs/satzwerk/stand.json)
   Löscht nichts. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..'), dist = path.join(root, 'pwa', 'dist'), docs = path.join(root, 'docs'), solo = path.join(docs, 'satzwerk'), stand = path.join(solo, 'stand.json');
const files = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(dir, path.join(rel, e.name)) : [path.join(rel, e.name)]);
const sum = () => { const h = crypto.createHash('sha256'); for (const f of files(solo).filter(f => f !== 'stand.json').sort()) h.update(f + '\0').update(fs.readFileSync(path.join(solo, f))); return h.digest('hex'); };
const arg = process.argv[2] || '';
if (arg && arg !== '--freunde' && arg !== '--check') { console.error('Unbekannt: ' + arg); process.exit(2); }
if (arg === '--check') {
  const s = JSON.parse(fs.readFileSync(stand, 'utf8'));
  if (s.sum !== sum()) { console.error('docs/satzwerk (Ausgabe für Freunde) wurde ohne Freigabe geändert. Zurücksetzen: git checkout origin/main -- docs/satzwerk'); process.exit(1); }
  console.log('Ausgabe für Freunde: freigegebener Stand ' + s.version);
} else {
  if (!fs.existsSync(path.join(dist, 'satzwerk', 'app.js'))) { console.error('Erst bauen: node pwa/build.js'); process.exit(1); }
  const all = arg === '--freunde';
  fs.cpSync(dist, docs, { recursive: true, filter: src => all || path.relative(dist, src).split(path.sep)[0] !== 'satzwerk' });
  if (all) {
    const version = (/APP_VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(solo, 'app.js'), 'utf8')) || [])[1];
    fs.writeFileSync(stand, JSON.stringify({ version, sum: sum() }) + '\n');
    console.log('Ausgeliefert: beide Ausgaben, Freunde jetzt ' + version);
  } else console.log('Ausgeliefert: nur das eigene Satzwerk, Freunde bleiben auf ' + JSON.parse(fs.readFileSync(stand, 'utf8')).version);
}
