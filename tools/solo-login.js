#!/usr/bin/env node
/* Zugangsdaten für die Ausgabe für Freunde neu setzen (solo.js): node tools/solo-login.js <name>
   Würfelt ein Passwort, schreibt nur den Prüfwert in solo.js und zeigt Name + Passwort EINMAL an. Beides nie ins Repository, in Commits oder PRs schreiben.
   Danach bauen, node tools/deploy.js --freunde, live stellen; bereits angemeldete Handys müssen sich einmal neu anmelden (Trainingsdaten bleiben). */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const file = path.join(__dirname, '..', 'solo.js'); const name = (process.argv[2] || '').trim().toLowerCase(); if (!name) { console.error('Aufruf: node tools/solo-login.js <name>'); process.exit(2); }
const ABC = 'abcdefghjkmnpqrstuvwxyz23456789'; const raw = Array.from({ length: 12 }, () => ABC[crypto.randomInt(ABC.length)]).join('');
const salt = crypto.randomBytes(16).toString('hex'), rounds = 600000;
const check = crypto.pbkdf2Sync(name + '\n' + raw, salt, rounds, 32, 'sha256').toString('hex');
const src = fs.readFileSync(file, 'utf8'); const re = /\/\*ACCESS\*\/[\s\S]*?\/\*ACCESS-END\*\//;
if (!re.test(src)) { console.error('ACCESS-Marke in solo.js fehlt'); process.exit(1); }
fs.writeFileSync(file, src.replace(re, `/*ACCESS*/{ salt: '${salt}', check: '${check}', rounds: ${rounds} }/*ACCESS-END*/`));
console.log('Name:     ' + name + '\nPasswort: ' + raw.match(/.{4}/g).join('-'));
