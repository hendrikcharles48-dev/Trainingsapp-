/* 4.33: nur in der Ausgabe für Freunde (docs/satzwerk/, gebaut von pwa/build.js) – wird als Erstes geladen.
   Schaltet die App auf „ohne Uhr“ (window.SOLO) und zeigt einmalig die Anmeldung. Danach bleibt das Handy angemeldet, auch offline.
   Im Code steht nur ein Prüfwert (PBKDF2, zufälliges Salz), nie Name oder Passwort. Neue Zugangsdaten: node tools/solo-login.js <name>
   Die Anmeldung hält Fremde aus der App; Trainingsdaten schützt sie nicht zusätzlich, die liegen ohnehin nur auf dem jeweiligen Handy. */
(function () {
  'use strict';
  window.SOLO = true;
  const ACCESS = /*ACCESS*/{ salt: 'dc43dcba8872cc5e5b5a8b8d8172cf96', check: '8508ab10d01b113cf379084a108dd560e07e9d5efa818973032c723bccb9be0f', rounds: 600000 }/*ACCESS-END*/;
  const KEY = 'satzsolo.login';
  const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  const norm = (n, p) => String(n).trim().toLowerCase() + '\n' + String(p).toLowerCase().replace(/[^a-z0-9]/g, ''); // Bindestriche, Leerzeichen und Großschreibung sind egal
  async function derive(n, p) {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm(n, p)), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(ACCESS.salt), iterations: ACCESS.rounds }, k, 256));
  }
  const open = () => { try { return localStorage.getItem(KEY) === ACCESS.check; } catch (e) { return false; } };
  const root = document.documentElement;
  if (!open()) root.classList.add('locked');

  function gate() {
    if (!root.classList.contains('locked')) return;
    const d = document.createElement('div'); d.className = 'sologate';
    d.innerHTML = `<form class="stack" novalidate><h1>Satzwerk</h1><p>Melde dich einmal an, danach bleibt dieses Handy angemeldet.</p>
      <div><label class="lbl" for="sl-n">Name</label><input class="field" id="sl-n" name="username" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false"></div>
      <div><label class="lbl" for="sl-p">Passwort</label><input class="field" id="sl-p" name="password" type="password" autocomplete="current-password"></div>
      <div class="solomsg" role="alert"></div><button class="btn primary big" type="submit">Anmelden</button>
      <p class="solofoot">Deine Trainingsdaten bleiben auf deinem Handy.</p></form>`;
    document.body.appendChild(d); const f = d.firstChild, msg = d.querySelector('.solomsg'), btn = d.querySelector('button');
    f.addEventListener('submit', async e => {
      e.preventDefault(); const n = d.querySelector('#sl-n').value, p = d.querySelector('#sl-p').value;
      if (!n.trim() || !p.trim()) { msg.textContent = 'Bitte Name und Passwort eintragen.'; return; }
      btn.disabled = true; btn.textContent = 'Prüfe …'; msg.textContent = '';
      let ok = false; try { ok = await derive(n, p) === ACCESS.check; } catch (x) { msg.textContent = 'Anmelden geht in diesem Browser nicht. Bitte Safari oder Chrome nehmen.'; }
      btn.disabled = false; btn.textContent = 'Anmelden';
      if (!ok) { if (!msg.textContent) msg.textContent = 'Name oder Passwort stimmt nicht.'; return; }
      try { localStorage.setItem(KEY, ACCESS.check); } catch (x) { } root.classList.remove('locked'); d.remove();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gate); else gate();
  document.addEventListener('click', e => { if (!e.target.closest('[data-solo="logout"]')) return; try { localStorage.removeItem(KEY); } catch (x) { } location.reload(); });
})();
