/* Satzwerk – App-Oberfläche */
(function () {
  const E = window.ENGINE, D = window.EXDB;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => o == null ? o : JSON.parse(JSON.stringify(o));
  const SETMAX = { w: 800, reps: 300, sec: 7200, rir: 5 }, setVal = (k, v) => { const x = Math.min(SETMAX[k] || 300, Math.max(0, v)); return k === 'w' ? Math.round(x * 100) / 100 : Math.round(x); }; // 4.61: höchstens sinnvolle Werte je Satz (vorher 1500)
  const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
  const fmt = (n, d) => n == null || !isFinite(n) ? '–' : Number(n).toLocaleString('de-DE', { maximumFractionDigits: d ?? 2 });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const APP_VERSION = '4.65.1'; window.SW_V = APP_VERSION; // 4.9.12: Übungsbilder je Version neu laden (kein alter Browser-Cache)
  /* 4.33: Ausgabe für Freunde (docs/satzwerk/, gebaut in pwa/build.js, `solo.js` setzt window.SOLO): gleicher Code, eigener Speicher `satzsolo.*`, Login,
     Tageszustand direkt auf dem Handy statt aus Formwerk, Wunschdauer als Obergrenze. Ohne SOLO bleibt alles wie bisher. */
  const SOLO = !!window.SOLO, SPORT = SOLO ? 'Sport' : 'Baseball', PHONE = SOLO ? 'Handy' : 'iPhone';
  /* Fehlerprotokoll (3.69): unerwartete Fehler und abgelehnte Promises landen in `satzsolo.errlog` (letzte 30, nur lokal, nie im Export).
     Nichts wird angezeigt oder verändert – du kannst das Protokoll unter Einstellungen → Daten kopieren und mir schicken. */
  const ErrLog = {
    key: 'satzsolo.errlog',
    list() { try { const l = JSON.parse(localStorage.getItem(this.key) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } },
    add(msg, where) {
      try {
        const l = this.list(); const m = String(msg || 'Fehler').slice(0, 300), w = String(where || '').slice(0, 120); const last = l[l.length - 1];
        if (last && last.m === m && last.w === w) { last.n = (last.n || 1) + 1; last.t = Date.now(); } else l.push({ t: Date.now(), m, w, v: APP_VERSION, n: 1 });
        localStorage.setItem(this.key, JSON.stringify(l.slice(-30)));
      } catch (e) { /* Speicher voll o. ä.: Protokoll darf nie selbst stören */ }
    },
    text() { const l = this.list(); return l.length ? 'Satzwerk ' + APP_VERSION + ' – Fehlerprotokoll\n' + l.map(x => new Date(x.t).toLocaleString('de-DE') + ' · ' + x.m + (x.w ? ' · ' + x.w : '') + (x.n > 1 ? ' (×' + x.n + ')' : '')).join('\n') : 'Kein Fehler protokolliert.'; },
    clear() { try { localStorage.removeItem(this.key); } catch (e) { } }
  };
  window.addEventListener('error', e => ErrLog.add(e && e.message, ((e && e.filename) || '').split('/').pop() + ':' + ((e && e.lineno) || 0)));
  window.addEventListener('unhandledrejection', e => { const r = e && e.reason; ErrLog.add(r && r.message ? r.message : String(r), 'promise'); });
  // Kurz verzögert ausführen (z. B. Suchfelder), damit beim Tippen nichts flackert
  const later = (key, ms, fn) => { clearTimeout(later[key]); later[key] = setTimeout(fn, ms); };

  const st = { profile: null, workouts: [], active: null, tab: 'heute', ov: null, sheet: null, rest: null, hold: null, toast: null, progSeg: 'overview', libQ: '', libGroup: '', libAvail: true, libTab: 'all', libF: {}, homeFilter: 'all', chartEx: null, timer: { mode: 'rest' }, planLoc: null, homeLoc: null };

  /* ================= Icons ================= */
  const I = {
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20a2.2 2.2 0 0 0 4 0"/></svg>',
    dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>',
    plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="17" rx="2.5"/><path d="M8 2.5v3M16 2.5v3M8 10h8M8 14h8M8 18h5"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18M5 16l4.5-5 3.5 3 6-7"/></svg>',
    timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    bike: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5 9.5 8h6l3 8.5M9.5 8l3.5 8.5M14 5h2.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    swap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    later: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/></svg>'
  };

  /* ================= Speicher ================= */
  const LS = {
    // Kaputter Inhalt wird nie stillschweigend überschrieben: Rohtext nach satzwerk.corrupt.<k> retten
    get(k) {
      let v = null; try { v = localStorage.getItem('satzsolo.' + k); } catch (e) { return null; }
      if (!v) return null;
      try { return JSON.parse(v); } catch (e) { try { localStorage.setItem('satzsolo.corrupt.' + k, v); } catch (e2) { } st.corrupt = true; return null; }
    },
    set(k, v) {
      try { localStorage.setItem('satzsolo.' + k, JSON.stringify(v)); if (st.saveErr) { st.saveErr = false; renderSaveErr(); } return true; }
      catch (e) { if (!st.saveErr) { st.saveErr = true; renderSaveErr(); } return false; }
    }
  };
  /* ================= Sicherungen (IndexedDB „satzwerk“, Speicher „snap“) ================= */
  const SNAP_LBL = { training: 'Nach Training', 'vor-reparatur': 'Vor automatischer Reparatur', 'vor-ueberschreiben': 'Stand aus der Sicherung (vor „trotzdem sichern“)', 'vor-uebung-loeschen': 'Vor Übung löschen', 'vor-wochenbericht': 'Vor Wochenbericht-Vorschlag', 'vor-pausen': 'Vor längeren Pausen', 'vor-uebung-umstellen': 'Vor Umstellung eigener Übung', 'vor-uebung-aendern': 'Vor Übung ändern', 'vor-import': 'Vor Import', 'vor-reset': 'Vor „Alle Daten löschen“', 'vor-plan': 'Vor Plan-Neuberechnung', 'vor-update': 'Vor automatischem Plan-Update', 'vor-restore': 'Vor Wiederherstellen', 'vor-loeschen': 'Vor Löschen eines Trainings', 'vor-plaene': 'Vor Umstellung auf mehrere Pläne', 'vor-planloeschen': 'Vor Löschen eines Plans', manuell: 'Von Hand' };
  const Backup = {
    p: null,
    open() {
      if (!this.p) {
        this.p = new Promise((res, rej) => {
          if (!window.indexedDB) return rej(new Error('kein IndexedDB'));
          const r = indexedDB.open('satzsolo', 1);
          r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('snap')) r.result.createObjectStore('snap', { keyPath: 'id' }); };
          r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
        });
        this.p.catch(() => { this.p = null; });
      }
      return this.p;
    },
    req(mode, fn) { return this.open().then(db => new Promise((res, rej) => { const t = db.transaction('snap', mode); const r = fn(t.objectStore('snap')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); })); },
    async list() { try { return ((await this.req('readonly', s => s.getAll())) || []).sort((a, b) => b.id - a.id); } catch (e) { return []; } },
    async get(id) { try { return await this.req('readonly', s => s.get(id)); } catch (e) { return null; } },
    // Kopie wird sofort (synchron) gezogen, gespeichert wird danach im Hintergrund
    snapshot(reason, src) {
      const S = src || st; if (!S.profile && !(S.workouts || []).length) return Promise.resolve();
      const rec = { id: Date.now() + Math.random(), ts: Date.now(), reason, version: APP_VERSION, profile: clone(S.profile), workouts: clone(S.workouts || []), active: clone(S.active || null) };
      return this.req('readwrite', s => s.put(rec)).then(() => this.prune()).catch(() => { });
    },
    async prune() {
      const all = await this.list(); const keep = new Set(all.slice(0, 8).map(x => x.id)); const seen = new Set();
      for (const x of all) if (x.reason !== 'training' && !seen.has(x.reason)) { seen.add(x.reason); keep.add(x.id); }
      const del = all.filter(x => !keep.has(x.id)); if (del.length) await this.req('readwrite', s => { for (const x of del) s.delete(x.id); });
    }
  };
  /* ================= Automatische Sicherung in ein privates GitHub-Repository =================
     Zugang (Repository + Schlüssel) nur in localStorage „satzwerk.cloud“ (nie im Export). Stand in „satzwerk.cloudState“.
     Gleicher Zugang wie Kochwerk („kochwerk_sync“, wird nur gelesen), eigene Datei satzwerk-backup.json. Lädt nur hoch,
     wenn sich die Daten geändert haben (Prüfsumme). Ältere Stände bleiben im Verlauf des Repositorys. */
  const Cloud = {
    FILE: SOLO ? 'satzwerk-solo-backup.json' : 'satzwerk-backup.json', timer: null, busy: false,
    // GitHub-Zugang (eigenes privates Repo) – oder automatisch über den Formwerk-Worker, wenn Formwerk verbunden ist
    cfg() { const c = LS.get('cloud'); if (c && c.repo && c.token) return c; return FW.configured() && !this.state().wOff ? { worker: true, repo: 'Formwerk-Worker' } : null; },
    where() { const c = this.cfg(); return c && c.worker ? 'Formwerk' : 'GitHub'; },
    state() { return LS.get('cloudState') || {}; },
    setState(o) { LS.set('cloudState', Object.assign(this.state(), o)); },
    usable() { return Store.mode !== 'db' && !!this.cfg(); },
    clean: r => String(r || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/, '').replace(/\/+$/, ''),
    parse(text) { const m = /(?:kochwerk|satzwerk)-zugang:([^:\s]+\/[^:\s]+):(\S+)/.exec(String(text || '')); return m ? { repo: m[1], token: m[2] } : null; },
    kochwerk() { if (SOLO) return null; try { const k = JSON.parse(localStorage.getItem('kochwerk_sync') || '{}'); return k && k.repo && k.token ? { repo: this.clean(k.repo), token: String(k.token).trim() } : null; } catch (e) { return null; } },
    gh(c, path, opt = {}) {
      return fetch('https://api.github.com/repos/' + this.clean(c.repo) + path, Object.assign({}, opt, { cache: 'no-store',
        headers: Object.assign({ Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, opt.headers || {}) }));
    },
    msg(s) { return s === 401 ? 'Der Schlüssel stimmt nicht oder ist abgelaufen.' : s === 403 ? 'Der Schlüssel darf nicht schreiben („Contents: Read and write“ nötig).' : s === 404 ? 'Repository nicht gefunden.' : 'GitHub meldet Fehler ' + s + '.'; },
    b64(text) { const b = new TextEncoder().encode(text); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); },
    unb64(b64) { const bin = atob(String(b64 || '').replace(/\s/g, '')); const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return new TextDecoder().decode(b); },
    hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return s.length + ':' + (h >>> 0).toString(36); },
    // Zugang prüfen: Repository muss existieren und privat sein (Trainingsdaten nie öffentlich)
    async test(c) {
      try {
        const r = await this.gh(c, ''); if (!r.ok) return { ok: false, msg: this.msg(r.status) };
        const j = await r.json(); if (!j.private) return { ok: false, msg: 'Dieses Repository ist öffentlich. Bitte ein privates Repository nehmen.' };
        return { ok: true };
      } catch (e) { return { ok: false, msg: 'Keine Verbindung zu GitHub.' }; }
    },
    async connect(c) {
      c = { repo: this.clean(c.repo), token: String(c.token).trim() };
      const t = await this.test(c); if (!t.ok) return t;
      LS.set('cloud', c); this.setState({ off: false, err: '', checked: false, conflict: 0 }); await this.push(true); return { ok: true };
    },
    disconnect() { const w = this.cfg() && this.cfg().worker; if (w) { this.setState({ wOff: true, err: '', checked: false, conflict: 0, sum: '' }); return; } try { localStorage.removeItem('satzsolo.cloud'); } catch (e) { } this.setState({ off: true, err: '', checked: false, conflict: 0, sum: '' }); },
    // Beim Start: Kochwerk-Zugang still übernehmen, wenn noch nichts eingerichtet und nicht bewusst getrennt
    async auto() {
      if (Store.mode === 'db' || !st.profile) return;
      if (!this.cfg() && !this.state().off) { const k = this.kochwerk(); if (k) { const t = await this.test(k); if (t.ok) { LS.set('cloud', k); this.setState({ err: '' }); } } }
      this.soon(4000);
    },
    // 4.28: ein früher angesetzter Termin wird nicht mehr nach hinten geschoben (nach dem Training wirklich nach 3 s)
    soon(ms) {
      if (!this.usable() || !st.profile) return; const at = Date.now() + (ms == null ? 15000 : ms); if (this.timer && this.due <= at) return;
      clearTimeout(this.timer); this.due = at; this.timer = setTimeout(() => { this.timer = null; this.push(); }, at - Date.now());
    },
    flush() { if (this.timer) { clearTimeout(this.timer); this.timer = null; this.push(); } },
    payload() { return { app: 'satzwerk', version: 2, appVersion: APP_VERSION, exported: new Date().toISOString(), profile: st.profile, workouts: st.workouts, active: null }; },
    async push(force) {
      const c = this.cfg(); if (!c || Store.mode === 'db' || !st.profile) return false;
      if (this.busy) { this.again = true; return false; } // während des Hochladens geändert → danach noch einmal
      const sum = this.hash(JSON.stringify([st.profile, st.workouts]));
      if (!force && sum === this.state().sum) return true;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
      this.busy = true;
      try {
        // Nie eine Sicherung mit Trainings überschreiben, die hier fehlen (z. B. neues/geleertes Handy).
        // Ab 3.28.1 bei JEDEM Hochladen prüfen, nicht nur beim ersten Mal: ein zweites Gerät kann in der Zwischenzeit Trainings hochgeladen haben.
        {
          const p = await this.pull();
          if (p.d && Array.isArray(p.d.workouts)) { const miss = missingHere(p.d.workouts).length; if (miss) { this.setState({ conflict: miss, err: '' }); if (!st.ov && !st.sheet) render(); return false; } }
          else if (p.error && !/Noch keine/.test(p.error)) { this.setState({ err: p.error, errAt: Date.now() }); return false; }
          this.setState({ checked: true, conflict: 0 });
        }
        const body = JSON.stringify(this.payload(), null, 1);
        if (c.worker) {
          try { await FW.backupPut(body); } catch (e) { this.setState({ err: e.message === 'offline' ? '' : 'Formwerk-Worker: ' + e.message, errAt: Date.now() }); return false; }
          this.setState({ sum, last: Date.now(), n: st.workouts.length, err: '' }); if (st.sheet && st.sheet.type === 'cloud') renderSheet(); return true;
        }
        for (let i = 0; i < 3; i++) {
          const g = await this.gh(c, '/contents/' + this.FILE); let sha = null;
          if (g.ok) sha = (await g.json()).sha; else if (g.status !== 404) { this.setState({ err: this.msg(g.status), errAt: Date.now() }); return false; }
          const r = await this.gh(c, '/contents/' + this.FILE, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.assign({ message: 'Sicherung ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' (' + st.workouts.length + ' Trainings)', content: this.b64(body) }, sha ? { sha } : {})) });
          if (r.status === 409 || r.status === 422) continue;
          if (!r.ok) { this.setState({ err: this.msg(r.status), errAt: Date.now() }); return false; }
          this.setState({ sum, last: Date.now(), n: st.workouts.length, err: '' }); if (st.sheet && st.sheet.type === 'cloud') renderSheet(); return true;
        }
        return false;
      } catch (e) { return false; } // offline: beim nächsten Mal
      finally { this.busy = false; if (this.again) { this.again = false; this.soon(2000); } }
    },
    async pull() {
      const c = this.cfg(); if (!c) return { error: 'Nicht verbunden.' };
      if (c.worker) { try { const d = await FW.backupGet(); return d ? { d } : { error: 'Noch keine Sicherung im Formwerk-Worker.' }; } catch (e) { return { error: 'Formwerk-Worker: ' + e.message }; } }
      try {
        const r = await this.gh(c, '/contents/' + this.FILE, { headers: { Accept: 'application/vnd.github.raw+json' } });
        if (r.status === 404) return { error: 'Noch keine Sicherung auf GitHub.' };
        if (!r.ok) return { error: this.msg(r.status) };
        let d = null; try { d = JSON.parse(await r.text()); } catch (e) { return { error: 'Die Sicherung auf GitHub ist beschädigt.' }; }
        return { d };
      } catch (e) { return { error: 'Keine Verbindung zu GitHub.' }; }
    }
  };
  /* 4.28: bewusst gelöschte Trainings merken (profile.delW, nur IDs) – sonst hält die automatische Sicherung die Löschung für
     Datenverlust und sichert nie wieder. Nur einzeln Gelöschtes (und „trotzdem sichern“); Zurücksetzen/Ersetzen schützt die Sicherung weiter. */
  function noteDeleted(ids) { const p = st.profile; if (!p || !ids.length) return; p.delW = (p.delW || []).filter(x => !ids.includes(x.id)).concat(ids.map(id => ({ id, t: Date.now() }))).slice(-1000); }
  function missingHere(list) { const have = new Set(st.workouts.map(w => w.id)); const dead = new Set(((st.profile && st.profile.delW) || []).map(x => x.id)); return (list || []).filter(w => w && !have.has(w.id) && !dead.has(w.id)); }
  // Formwerk-Anbindung (eigenes Modul formwerk-link.js, Schnittstelle formwerk/SCHNITTSTELLE.md) – fehlt es, passiert nichts
  const FW = window.FormwerkLink || { init() { }, changed() { }, forget() { }, card: () => '', sheet: () => '', configured: () => false, nudge: () => '', statusLine: () => '', painHint: () => '', today: () => null, plan: () => null, tfPrefill: () => ({}), weekPrefill: () => null, signals: () => null, readiness: () => null, volSignals: () => null, readyData: () => null, fetchReadiness() { }, liveEnable: async () => ({ ok: false }), liveDisable() { }, live() { }, miniSync() { }, coach: () => null, refreshCoach() { } };
  // 4.33: ohne Formwerk kommt der Tageszustand aus den eigenen Angaben („Wie geht's dir heute?“ → profile.checks); mit Verbindung gilt wieder Formwerk
  if (SOLO) {
    const rd0 = FW.readyData.bind(FW), vs0 = FW.volSignals.bind(FW), qc0 = FW.quickCheck.bind(FW);
    FW.readyData = () => FW.configured() ? rd0() : P() ? E.localReady(P().checks, E.todayISO()) : null;
    FW.volSignals = () => FW.configured() ? vs0() : P() ? E.localVol(P().checks, st.workouts, E.todayISO(), getEx) : null;
    FW.quickCheck = async b => { if (FW.configured()) return qc0(b); const p = P(), min = E.todayISO(new Date(Date.now() - 400 * 864e5)); const c = Object.assign({}, p.checks, { [E.todayISO()]: Object.assign(p.checks && (p.checks[E.todayISO()] || {}).soreX ? { soreX: p.checks[E.todayISO()].soreX } : {}, b) }); for (const d in c) if (d < min) delete c[d]; p.checks = c; Store.saveProfile(true); };
    const co0 = FW.coach.bind(FW); FW.coach = () => co0() || localCoach(); // 4.35: Wochenbericht rechnet das Handy selbst
    const q = E.CHECKIN.find(x => x.id === 'sport'); if (q) q.q = 'Wie viel anderer Sport?';
  }
  /* 4.49 (Nutzerwunsch 28.12., seit 4.49.1 auch für Freunde): bis zu 4 Fragen vor „Training starten“ (Fenster SHEETS.pre, Antworten profile.pre[datum], Form in engine.js preReady/preSignals).
     Was heute schon im Morgen-Check von Formwerk steht, wird nicht noch mal gefragt; „Überspringen“ gilt für heute. */
  const PRE_ON = !(/[?&]sanity=1/.test(location.search) && !/[?&]pre=1/.test(location.search));
  const preRaw = FW.readyData.bind(FW);
  FW.readyData = () => { const c = P() && (P().pre || {})[E.todayISO()]; return c ? E.preReady(preRaw(), c, E.todayISO()) : preRaw(); };
  const preToday = () => ((P() || {}).pre || {})[E.todayISO()] || null;
  const preAns = () => { const c = PRE_ON && preToday(); return !!(c && !c.skip); };
  // letztes Training (höchstens 14 Tage her, nicht heute), zu dem es noch keine Antwort gibt – Mini zählt nicht
  function preLast() {
    const t = E.todayISO(), min = E.todayISO(new Date(Date.now() - 14 * 864e5)); const w = st.workouts.filter(x => x.date >= min && x.date < t && (x.exercises || []).length).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-1)[0];
    return w && !Object.entries(P().pre || {}).some(([d, c]) => d !== t && c.wid === w.id && !c.skip) ? w : null;
  }
  // 4.56.1: Kennung dessen, was in Formwerk steht. c.fw = Stand nach dem letzten Senden; ist er heute anders, wurde dort danach etwas geändert und Formwerk geht vor
  const fwSig = r => { const o = x => Object.entries(x || {}).sort(); return JSON.stringify([!!(r && r.checkin), r && r.feel || 0, !!(r && r.sick), o(r && r.soreOwn), o(r && r.soreX), ((r && r.pain) || []).map(p => [p.k, +p.lvl || 0]).sort()]); };
  const fwNewer = (c, raw) => !!(c.sent && c.fw && raw && raw.checkin && fwSig(raw) !== c.fw);
  const preVals = s => JSON.stringify([s.feel, s.so, s.where, s.vol, s.hurt, s.pain, s.xs, s.whereX]);
  /* An Formwerk: alles (c.q), wenn Muskelkater UND Schmerz beantwortet sind, sonst nur „von etwas anderem“ (c.xw). again = später nachholen (4.56.1: Antworten ohne Netz kamen vorher nie an);
     steht dort inzwischen ein Morgen-Check, der nicht von hier ist, geht er vor. */
  let preBusy = false;
  async function preSend(again) {
    const c = preToday(); if (!c || c.skip || !(c.q || c.xw) || (again && (preBusy || !FW.configured()))) return; preBusy = true;
    try {
      if (again) { const j = await FW.fetchReadiness(true); if (!j || preToday() !== c) return; if (c.q && j.checkin && (!c.re || (c.fw && fwSig(preRaw()) !== c.fw))) { delete c.q; delete c.wait; Store.saveProfile(); } }
      const raw = preRaw(), done = () => { const x = preToday(), r = preRaw(); return x && x.t === c.t ? [x, r] : null; };
      if (c.q) { await FW.quickCheck(Object.assign({}, ownCheck() ? (P().checks || {})[c.d] : null, { feel: c.feel || null, pain: c.pain, sore: c.so === 'now' ? c.where : {} }, c.x ? { soreX: c.x } : null)); const y = done(); if (y) { const [x, r] = y; delete x.wait; delete x.q; delete x.re; x.sent = true; if (r && r.checkin) x.fw = fwSig(r); else delete x.fw; if (r && r.xDay) delete x.xw; Store.saveProfile(); } }
      // 4.56: nur „von etwas anderem“ melden – ändert den Morgen-Check nicht (xDay kennt erst der neue Worker, der alte würde ihn leeren)
      else if (c.xw && FW.configured() && raw && raw.xDay !== undefined) { await FW.quickCheck({ xOnly: true, soreX: c.x }); const y = done(); if (y && y[1] && y[1].xDay) { delete y[0].xw; if (y[0].fw) y[0].fw = fwSig(y[1]); Store.saveProfile(); } }
    } catch (e) { /* ohne Netz gilt die Antwort hier trotzdem, preSend(true) holt es nach */ } finally { preBusy = false; }
  }
  // 4.56.1: kommt der heutige Stand aus Formwerk erst, wenn das Fenster schon offen ist, verschwinden Fragen, die dort schon beantwortet sind (nur solange noch nichts angetippt ist)
  function preFresh() {
    const s = st.sheet; if (!s || s.type !== 'pre' || preVals(s) !== s.init) return; const n = preSheet(s.back, s.byHand); if (!n) { if (s.back) openSheet(s.back); else closeSheet(); return; }
    if (JSON.stringify(n.ask) !== JSON.stringify(s.ask) || n.init !== s.init) { st.sheet = n; renderSheet(); }
  }
  function preSheet(back, byHand) {
    const after = w => { const D = ownCheck() ? Object.keys(P().checks || {}) : FW.ckDays ? FW.ckDays() : []; return [1, 2].some(n => D.includes(E.todayISO(new Date(new Date(w.date + 'T12:00:00').getTime() + n * 864e5)))); };
    const c = preToday() || {}, raw = preRaw(), nw = fwNewer(c, raw), mc = !!(raw && raw.checkin && !c.wait && (!c.sent || nw)), w = preLast();
    // 4.56 (Nutzerwunsch 30.12.): Muskelkater, der nicht vom Krafttraining kommt – eigene Frage, öffnet das Fenster nie allein; was heute schon in Formwerk steht, ist vorausgefüllt
    const x0 = (c.xw ? c.x : raw && raw.xDay ? raw.soreX : c.x) || null;
    const s = { type: 'pre', back, byHand, xs: x0 ? (Object.keys(x0).length ? 'yes' : c.x ? 'none' : null) : null, whereX: Object.assign({}, x0), pick: null, feel: mc && raw.feel && raw.feel !== c.feel ? null : c.feel5 || (c.feel ? c.feel + 1 : null), so: c.so || null, where: Object.assign({}, c.where), vol: c.vol || null, hurt: c.pain && !mc ? (Object.keys(c.pain).length ? 1 : 0) : null, pain: mc ? {} : Object.assign({}, c.pain), wid: w && w.id, mc,
      // 4.49.1 (Nutzerwunsch: „das ist bei Formwerk schon Frage 2“): Muskelkater nur fragen, wenn Formwerk ihn nicht kennt – nach dem letzten Training kein Morgen-Check (Tag 1–2) oder heute und gestern keiner
      ask: { feel: !(mc && raw.feel), so: (!!w && !after(w)) || !(raw && (raw.checkin || raw.prev)) || !!c.so, vol: !!w, pain: !mc } };
    const any = Object.values(s.ask).some(Boolean); s.ask.x = true; s.init = preVals(s); return any || byHand ? s : null;
  }
  const ownCheck = () => SOLO && !FW.configured(); // „Wie geht's dir heute?“ läuft lokal
  // Profil aus dem Fragebogen: Wunschdauer und Trainingstage gelten wirklich, Waden sind dabei, einmalige Umstellungen für alte Pläne entfallen
  function soloProfile(prof) {
    if (!SOLO) return prof; const se = prof.settings = prof.settings || {}, a = prof.answers || {};
    se.capMin = +a.duration || null; se.freqPlan = Math.min(4, +a.days || 2);
    if (!Array.isArray(se.skipM)) { se.skipM = []; if (!Array.isArray(se.lowM)) se.lowM = ['calves']; }
    if (!st.workouts.length) { prof.ramp411 = prof.ramp411 || { date: E.todayISO(), skip: 'neu' }; prof.seen = Object.assign({}, prof.seen, { recomp: true, umbau424: true }); }
    return prof;
  }
  // 4.34 (Nutzerwunsch 24.12.: Dauer auch in den Einstellungen): Wunschdauer der Ausgabe für Freunde. Gilt sofort für jedes Training, der Plan wird nur auf Tipp neu gebaut (alter bleibt)
  function capCard() {
    const cap = E.timeCap(P()), pl = plan(), was = pl && pl.capMin;
    return `<div class="card flat stack" style="gap:8px"><b>Trainingsdauer</b><div class="seg">${[30, 45, 60, 75, 90].map(v => `<button data-a="capSet" data-v="${v}" aria-pressed="${cap === v}" aria-label="${v} Minuten">${v}</button>`).join('')}</div><div class="tiny muted">Minuten, die eine Einheit höchstens dauert, mit Aufwärmen und Pausen. „Viel“ beim Start gibt 15 Minuten mehr.</div>
      ${was && cap && was !== cap ? `<div class="small">Dein Plan ist noch für ${was} Minuten gebaut. ${cap < was ? 'Jedes Training wird ab jetzt passend gekürzt.' : 'Mehr Sätze und Übungen bekommst du mit einem neuen Plan.'}</div><button class="btn sm" data-a="rebuildAsk">Plan für ${cap} Minuten neu berechnen</button>` : ''}</div>`;
  }
  // 4.36 (Nutzerwunsch 25.12.): Höchstdauer je Zeit-Knopf im Startfenster (nicht in der Ausgabe für Freunde – dort gilt die eine Trainingsdauer)
  const TI_NAME = { 3: 'Minimum', 0: 'Knapp', 1: 'Normal', 2: 'Viel' };
  function tiCapCard() {
    const c = E.btnCaps(P());
    return `<div class="card flat stack ticaps" style="gap:10px"><b>Dauer der Zeit-Knöpfe</b><div class="tiny muted">So lange dauert dein Training höchstens, je nachdem, was du beim Start antippst – mit Aufwärmen und Pausen, auf etwa ${E.BTN_TOL} Minuten genau.</div>
      ${E.BTN_ORDER.map(k => `<div class="row" style="align-items:center;gap:12px"><div class="grow" style="min-width:0"><b>${TI_NAME[k]}</b></div><div class="mini" style="flex:0 0 170px"><button data-a="tiCapSet" data-k="${k}" data-d="-1" aria-label="${TI_NAME[k]} 5 Minuten kürzer">−</button><b class="num">${c[k]} min</b><button data-a="tiCapSet" data-k="${k}" data-d="1" aria-label="${TI_NAME[k]} 5 Minuten länger">+</button></div></div>`).join('')}<div class="row" style="align-items:center;gap:12px"><b class="grow">Viel</b><span class="small muted" style="flex:0 0 170px;text-align:center">ohne Zeitlimit</span></div></div>`;
  }
  // Baseball-Tage: mit Formwerk aus Formwerks festen Zeiten (eine Quelle), sonst Satzwerks eigene Einstellung
  function sportDaysEff() { const fp = FW.plan(); return fp && Array.isArray(fp.sportDays) ? fp.sportDays : (P() && P().sportDays) || []; }
  const Store = {
    mode: 'local', db: null, uid: null, q: {}, timers: {},
    async init() {
      try {
        if (window.claude && typeof window.claude.use === 'function') {
          const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
          if (db && user) { const id = await user.id(); if (id) { this.db = db; this.uid = id; this.mode = 'db'; } }
        }
      } catch (e) { this.mode = 'local'; }
      if (this.mode === 'db') {
        try {
          const [p, a, ws] = await Promise.all([this.pRef().get(), this.aRef().get(), this.wCol().limit(1000).get()]);
          st.profile = p.exists ? clone(p.data()) : null;
          st.active = a.exists && a.data().active ? clone(a.data().active) : null;
          st.workouts = ws.docs.map(d => clone(d.data()));
          if (!st.profile && LS.get('profile')) {
            st.profile = LS.get('profile'); st.workouts = LS.get('workouts') || []; st.active = LS.get('active');
            this.saveProfile(true); for (const w of st.workouts) this.saveWorkout(w); this.saveActive(true);
          }
        } catch (e) { this.mode = 'local'; this.loadLocal(); toast('Online-Speicher nicht erreichbar, nutze Gerätespeicher'); }
      } else this.loadLocal();
      if (Array.isArray(st.workouts)) st.workouts.sort((x, y) => ((x && x.ts) || 0) - ((y && y.ts) || 0)); // Beschädigtes räumt `heal()` danach auf
    },
    loadLocal() { st.profile = LS.get('profile'); st.workouts = LS.get('workouts') || []; st.active = LS.get('active'); },
    pRef() { return this.db.doc('data/users/' + this.uid + '/profile'); },
    aRef() { return this.db.doc('data/users/' + this.uid + '/active'); },
    wCol() { return this.pRef().collection('workouts'); },
    write(key, fn) {
      const run = () => fn().catch(err => { if (err && err.code === 'unavailable') return new Promise(r => setTimeout(r, 800 + Math.random() * 800)).then(fn).catch(() => toast('Speichern fehlgeschlagen, bitte später erneut')); if (err && err.code === 'quota_exceeded') toast('Speicher voll: bitte alte Trainings löschen'); else if (err) toast('Speichern fehlgeschlagen'); });
      this.q[key] = (this.q[key] || Promise.resolve()).then(run); return this.q[key];
    },
    debounce(key, ms, fn) { clearTimeout(this.timers[key]); this.timers[key] = setTimeout(fn, ms); },
    saveProfile(now) {
      LS.set('profile', st.profile); Cloud.soon();
      if (this.mode !== 'db') return;
      const go = () => this.write('p', () => this.pRef().set(clone(st.profile)));
      now ? go() : this.debounce('p', 700, go);
    },
    saveActive(now) {
      LS.set('active', st.active);
      if (this.mode !== 'db') return;
      const go = () => this.write('a', () => this.aRef().set({ active: clone(st.active) || null }));
      now ? go() : this.debounce('a', 1200, go);
    },
    wv: 0,
    saveWorkout(w) {
      this.wv++;
      LS.set('workouts', st.workouts); Cloud.soon(st.active ? null : 3000); FW.changed();
      if (this.mode === 'db') this.write('w' + w.id, () => this.wCol().doc(w.id).set(clone(w)));
    },
    deleteWorkout(id) {
      this.wv++;
      LS.set('workouts', st.workouts); Cloud.soon(); FW.changed();
      if (this.mode === 'db') this.write('w' + id, () => this.wCol().doc(id).delete());
    }
  };

  /* 4.61 (Nutzerwunsch 01.01.: „nie wieder solche Fehler“): Gespeichertes beim Laden prüfen. Ein Training nur einmal je Kennung (wird die App genau beim Speichern beendet,
     stand es doppelt drin), ein beschädigtes laufendes Training lässt die App nicht mehr hängen. Nichts verschwindet still: Der alte Stand bleibt als Sicherung „vor-reparatur“
     und unter satzwerk.corrupt.reparatur erhalten. Reine Funktionen `cleanWs`/`cleanActive`, damit Import, Zusammenführen und Start dieselbe Regel nutzen. */
  const isO = x => !!x && typeof x === 'object' && !Array.isArray(x);
  // 4.64: Zahl im Rahmen, sonst Ersatzwert (ohne Ersatzwert fällt das Feld weg); 1 = repariert
  const cnum = (o, k, lo, hi, d) => { const v = o[k]; if (v == null && d === undefined) return 0; if (typeof v === 'number' && v >= lo && v <= hi) return 0; if (d === undefined) delete o[k]; else o[k] = d; return 1; };
  function cleanWs(list) {
    const bad = [], by = new Map(); let fixed = list == null || Array.isArray(list) ? 0 : 1; const n = w => w.exercises.reduce((t, e) => t + e.sets.length, 0);
    for (const w0 of Array.isArray(list) ? list : []) {
      if (!isO(w0) || !w0.id || !Array.isArray(w0.exercises) || !(w0.ts > 0 || /^\d{4}-\d\d-\d\d/.test(w0.date || ''))) { bad.push(w0); continue; }
      let w = w0; const exs = w.exercises.filter(e => isO(e) && e.exId).map(e => { const S = Array.isArray(e.sets) ? e.sets.filter(isO) : []; return Array.isArray(e.sets) && S.length === e.sets.length ? e : Object.assign({}, e, { sets: S }); });
      if (exs.length !== w.exercises.length || exs.some((e, i) => e !== w.exercises[i])) { w = Object.assign({}, w, { exercises: exs }); fixed++; }
      if (!/^\d{4}-\d\d-\d\d/.test(typeof w.date === 'string' ? w.date : '') && w.ts > 0) { w = Object.assign({}, w, { date: E.todayISO(new Date(w.ts)) }); fixed++; } if (!(w.ts > 0)) { w = Object.assign({}, w, { ts: Date.parse(w.date.slice(0, 10) + 'T12:00:00') }); fixed++; }
      if ((w.prs != null && !Array.isArray(w.prs)) || (w.vol != null && !(typeof w.vol === 'number' && w.vol >= 0 && w.vol < 1e9))) { w = Object.assign({}, w); if (!Array.isArray(w.prs)) w.prs = []; if (!(typeof w.vol === 'number' && w.vol >= 0 && w.vol < 1e9)) w.vol = 0; fixed++; }
      const o = by.get(w.id); if (o) fixed++; if (!o || n(w) > n(o)) by.set(w.id, w);
    }
    return { list: [...by.values()], bad, fixed };
  }
  function cleanActive(a, ws) {
    if (a == null) return { a: null, fixed: 0 };
    if (!isO(a) || !Array.isArray(a.exercises)) return { a: null, fixed: 1 };
    if (a.id && (ws || []).some(w => w.id === a.id)) return { a: null, fixed: 1, saved: 1 }; // schon gespeichert, nur das Aufräumen fehlte noch
    const exs = a.exercises.filter(e => isO(e) && e.exId && isO(e.presc) && Array.isArray(e.sets)); let fixed = a.exercises.length - exs.length;
    if (!exs.length && a.exercises.length) return { a: null, fixed };
    for (const e of exs) { if (e.sets.some(x => !isO(x))) { e.sets = e.sets.filter(isO); fixed++; } if (!e.key) { e.key = uid(); fixed++; } if (!Array.isArray(e.presc.rr)) { const x = getEx(e.exId); e.presc.rr = (x && x.rr) || [8, 12]; fixed++; }
      fixed += cnum(e.presc, 'sets', 1, 20, 3) + cnum(e.presc, 'rest', 0, 900, 120); for (const k of ['extra', 'cut']) fixed += cnum(e, k, -20, 20); } // 4.64: 1e99 Sätze ließen den Start hängen
    if (a.timeNote != null) { const n = a.timeNote; if (!isO(n) || !Array.isArray(n.notes) || !(n.minutes > 0 && n.minutes < 1e4)) { a.timeNote = null; fixed++; } }
    for (const k of ['left', 'adjRemoved']) if (a[k] != null && !Array.isArray(a[k])) { delete a[k]; fixed++; }
    a.exercises = exs; if (!a.id) { a.id = uid(); fixed++; } if (!(a.start > 0)) { a.start = Date.now(); fixed++; } if (!(a.cur >= 0 && a.cur < exs.length)) a.cur = 0;
    return { a, fixed };
  }
  function cleanProfile(p) {
    if (p == null) return { p: null, fixed: 0 }; if (!isO(p)) return { p: null, fixed: 1 }; let fixed = 0;
    for (const k of ['plans', 'custom', 'favs', 'bwLog', 'checkins', 'recLog', 'decLog', 'delW', 'swapAsk', 'exAsk']) if (p[k] != null && !Array.isArray(p[k])) { delete p[k]; fixed++; } else if (Array.isArray(p[k]) && p[k].some(x => x == null)) { p[k] = p[k].filter(x => x != null); fixed++; }
    for (const k of ['settings', 'seen', 'answers', 'exW', 'exNotes', 'exRR', 'restAdj', 'pre', 'checks', 'plat', 'prog', 'uniSide', 'addNo', 'addNoN', 'planBy', 'mini', 'weekN', 'exWT']) if (p[k] != null && !isO(p[k])) { delete p[k]; fixed++; }
    const okP = x => isO(x) && Array.isArray(x.days); const days = x => { if (x.next != null && !(x.next >= 0)) { x.next = 0; fixed++; } const D0 = x.days.filter(isO); if (D0.length !== x.days.length) { x.days = D0; fixed++; } for (const d of x.days) { const S = Array.isArray(d.slots) ? d.slots.filter(isO) : []; if (!Array.isArray(d.slots) || S.length !== d.slots.length) { d.slots = S; fixed++; } for (const sl of d.slots) fixed += cnum(sl, 'sets', 1, 20, 3) + (sl.rest == null ? 0 : cnum(sl, 'rest', 0, 900, 120)); }
      if (x.locs != null && !Array.isArray(x.locs)) { x.locs = [x.place || 'gym']; fixed++; } // 4.64: kaputter Zyklus oder Ort → Rettungsseite statt Start
      if (!isO(x.meso)) { x.meso = { start: E.todayISO(), len: 6 }; fixed++; } else { if (!/^\d{4}-\d\d-\d\d/.test(typeof x.meso.start === 'string' ? x.meso.start : '') || !(Date.parse(x.meso.start.slice(0, 10)) > 0)) { x.meso.start = E.todayISO(); fixed++; } fixed += cnum(x.meso, 'len', 2, 16, 6); }
      return x.days.length > 0; };
    if (p.plans) { const L = p.plans.filter(x => okP(x) && days(x)); if (L.length !== p.plans.length) { p.plans = L; fixed++; } }
    if (p.plan != null && !(okP(p.plan) && days(p.plan))) { delete p.plan; fixed++; }
    if (!p.plan && !(p.plans || []).length && p.plans) delete p.plans;
    if (!p.answers) { p.answers = {}; fixed++; }
    const a = p.answers; if (a.name != null && typeof a.name !== 'string') { a.name = ''; fixed++; } for (const k of ['homeEq', 'priority', 'skills', 'injuries']) if (a[k] != null && !Array.isArray(a[k])) { delete a[k]; fixed++; }
    const se = p.settings; if (se) for (const k of ['plates', 'prioM', 'lowM', 'skipM']) if (se[k] != null && !Array.isArray(se[k])) { delete se[k]; fixed++; }
    for (const k of Object.keys(p.exW || {})) if (!Array.isArray(p.exW[k])) { delete p.exW[k]; fixed++; }
    return { p, fixed };
  }
  function heal() {
    let raw = null; try { raw = JSON.stringify({ t: Date.now(), profile: st.profile, workouts: st.workouts, active: st.active }); } catch (e) { }
    const R = cleanWs(st.workouts), A0 = cleanActive(st.active, R.list), Q = cleanProfile(st.profile); const n = R.fixed + R.bad.length + A0.fixed + Q.fixed; if (!n) return 0;
    const old = raw ? JSON.parse(raw) : {}; if (isO(old.profile) || Array.isArray(old.workouts)) Backup.snapshot('vor-reparatur', old);
    if (!A0.saved || n > 1) try { localStorage.setItem('satzsolo.corrupt.reparatur', raw); } catch (e) { }
    ErrLog.add('Gespeicherte Daten repariert (' + [R.fixed && R.fixed + ' Trainings', R.bad.length && R.bad.length + ' unlesbar', A0.fixed && 'laufendes Training', Q.fixed && Q.fixed + ' im Profil'].filter(Boolean).join(', ') + ')', 'start');
    st.workouts = R.list; st.active = A0.a; st.profile = Q.p; if (Q.fixed) Store.saveProfile(true); if (R.fixed || R.bad.length) { Store.wv++; LS.set('workouts', st.workouts); } if (A0.fixed) Store.saveActive(true);
    return n;
  }
  /* Startet die App trotz allem nicht, kommt diese Seite statt „Lade deine Trainingsdaten …“ für immer. Eigene Klicks, hängt von nichts anderem ab. */
  function rescue(err) {
    ErrLog.add('Start: ' + (err && err.message || err), String(err && err.stack || '').split('\n')[1] || 'boot'); const el = document.getElementById('app'); if (!el) return;
    for (const id of ['tabs', 'layer', 'rb']) { const x = document.getElementById(id); if (x) x.innerHTML = ''; }
    const has = k => { try { const v = localStorage.getItem('satzsolo.' + k); return !!v && v !== 'null'; } catch (e) { return false; } };
    el.innerHTML = `<div class="topbar"><h1>Start hat nicht geklappt</h1></div><div class="stack"><div class="card stack"><b>Deine Daten sind noch auf diesem Gerät.</b><div class="small muted">Meistens hilft schon ein neuer Versuch.</div>
      <button class="btn primary big" data-r="again">Nochmal versuchen</button>${has('active') ? '<button class="btn" data-r="active">Ohne das laufende Training starten</button>' : ''}<button class="btn" data-r="snap">Letzte Sicherung laden</button><button class="btn" data-r="file">Alle Daten als Datei sichern</button><button class="btn ghost" data-r="copy">Fehler kopieren</button></div><div class="small muted" id="rescueMsg"></div></div>`;
    const say = t => { const m = document.getElementById('rescueMsg'); if (m) m.textContent = t; }; const again = () => location.reload();
    const aside = () => { for (const k of ['profile', 'workouts', 'active']) { const v = localStorage.getItem('satzsolo.' + k); if (v) localStorage.setItem('satzsolo.corrupt.' + k, v); } };
    el.onclick = async ev => {
      const b = ev.target.closest && ev.target.closest('[data-r]'); if (!b) return; const k = b.dataset.r;
      try {
        if (k === 'again') again();
        else if (k === 'active') { aside(); localStorage.removeItem('satzsolo.active'); again(); }
        else if (k === 'snap') { const l = (await Backup.list()).filter(x => x && x.reason !== 'vor-reparatur' && isO(x.profile)); if (!l.length) { say('Auf diesem Gerät liegt keine Sicherung.'); return; } const x = l[0];
          if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Ja, Stand vom ' + new Date(x.ts).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + ' laden (' + (x.workouts || []).length + ' Trainings)'; return; }
          aside(); localStorage.setItem('satzsolo.profile', JSON.stringify(x.profile)); localStorage.setItem('satzsolo.workouts', JSON.stringify(x.workouts || [])); localStorage.removeItem('satzsolo.active'); again(); }
        else if (k === 'file') { const g = q => { const v = localStorage.getItem('satzsolo.' + q); try { return JSON.parse(v); } catch (e) { return v; } }; const u = URL.createObjectURL(new Blob([JSON.stringify({ app: 'satzwerk', version: 2, appVersion: APP_VERSION, exported: new Date().toISOString(), profile: g('profile'), workouts: g('workouts') || [], active: g('active') })], { type: 'application/json' })); const a = document.createElement('a'); a.href = u; a.download = 'satzwerk-rettung.json'; document.body.appendChild(a); a.click(); a.remove(); say('Datei gesichert.'); }
        else if (k === 'copy') { await navigator.clipboard.writeText(ErrLog.text()); say('Kopiert.'); }
      } catch (e) { say('Das ging nicht: ' + (e && e.message || e)); }
    };
  }

  /* ================= Mehrere Pläne =================
     profile.plans = alle Pläne, profile.planId = aktiver Plan, profile.plan = derselbe Plan (Spiegel, damit
     alter Code, alte Backups und ältere App-Versionen weiter funktionieren). */
  function normalizePlans() {
    const p = st.profile; if (!p) return;
    let changed = false;
    if (p.plan && !Array.isArray(p.plans)) {
      Backup.snapshot('vor-plaene');
      if (!p.plan.id) p.plan.id = 'p' + uid();
      p.plans = [p.plan]; changed = true;
    }
    if (!Array.isArray(p.plans)) return;
    if (p.plan) { // p.plan ist maßgeblich (nach dem Laden ein eigenes Objekt mit gleichem Inhalt)
      if (!p.plan.id) p.plan.id = 'p' + uid();
      const i = p.plans.findIndex(x => x.id === p.plan.id);
      if (i >= 0) p.plans[i] = p.plan; else { p.plans.push(p.plan); changed = true; }
      if (p.planId !== p.plan.id) { p.planId = p.plan.id; changed = true; }
    } else if (p.plans.length) { p.plan = p.plans.find(x => x.id === p.planId) || p.plans[0]; p.planId = p.plan.id; changed = true; }
    for (const x of p.plans) for (const d of x.days || []) for (const sl of d.slots || []) { sl.why = sl.why || {}; sl.ex = sl.ex || {}; sl.p = sl.p || []; } // 4.39: sehr alte Sicherungen ohne diese Felder ließen das Tauschen abstürzen
    for (const x of p.plans) if (!x.name) { x.name = x.custom ? 'Eigener Plan' : (x.splitName || 'Plan'); changed = true; }
    if (changed) { const m = LS.get('meta') || {}; if ((m.schema || 1) < 2) LS.set('meta', Object.assign(m, { schema: 2 })); Store.saveProfile(true); }
  }
  /* 4.44 (Nutzerwunsch 26.12.: „Trainingsplan A soll ein extra Plan sein, wo immer nur A kommt“): einmalig – läuft in einem Plan ohne Split-Angabe nur EIN Training
     (die anderen sind aus, leer oder seit 8 Wochen nicht gemacht), wird es ein eigener Plan mit seinem Namen; die anderen gefüllten Trainings werden eigene Pläne. Nichts geht verloren. */
  function onePlan444() {
    const pr = P(); if (SOLO || !pr || pr.one444 || !Array.isArray(pr.plans) || st.active || pr.planBack) return;
    const cut = E.todayISO(new Date(Date.now() - 56 * 864e5)); const ran = new Set(st.workouts.filter(w => w.date >= cut).map(w => w.dayId)); const full = d => (d.slots || []).some(sl => Object.values(sl.ex || {}).some(Boolean));
    let snap = false;
    for (const p of pr.plans.slice()) {
      if (p.sp || !p.days || p.days.length < 2) continue; const on = p.days.filter(d => !d.off && full(d) && ran.has(d.id)); if (on.length !== 1) continue;
      if (!snap) { Backup.snapshot('vor-plan-4.44'); snap = true; }
      const a = on[0];
      for (const d of p.days) if (d !== a && full(d)) { const c = clone(Object.assign({}, p, { days: [d] })); for (const k of ['fixedDay', 'forceDeload', 'deloadUntil', 'forceUntil']) delete c[k]; if (c.learn) delete c.learn.pending;
        Object.assign(c, { id: 'p' + uid(), name: d.name, sp: 1, next: 0, edited: true }); c.days[0].off = false; pr.plans.push(c); }
      p.days = [a]; a.off = false; p.name = a.name; p.sp = 1; p.next = 0; p.edited = true; delete p.fixedDay;
    }
    pr.one444 = E.todayISO(); Store.saveProfile(true);
  }
  /* 4.54 (Nutzerwunsch 29.12.): Kurzhantel- und Hammer-Curls einmalig auf 6–12 Wdh. – nur bei ihm, nur wenn dort noch nichts eingestellt ist */
  function curls454() {
    const pr = P(); if (SOLO || !pr || pr.rr454) return; const m = pr.exRR = pr.exRR || {};
    if (['db-curl', 'hammer-curl'].some(id => m[id] === undefined)) { Backup.snapshot('vor-wdh-4.54'); for (const id of ['db-curl', 'hammer-curl']) if (m[id] === undefined) m[id] = [6, 12]; }
    pr.rr454 = E.todayISO(); Store.saveProfile(true);
  }
  /* 4.57.1 (Nutzer-Ja im Chat, 30.12.): Ganzkörper A einmalig umstellen – Rudern am Kabel → Hohes Rudern, breites Latziehen raus (das enge bleibt). Nur bei ihm, mit Sicherung davor; was er in der App selbst mit „Behalten“ beantwortet hat, bleibt. */
  /* 4.58 (Nutzerwunsch 31.12., Lieblingsübung): Kelso Shrugs einmalig als Favorit; in den Plan kommen sie nur auf sein Ja */
  function kelso458() {
    const pr = P(); if (SOLO || !pr || pr.kelso458) return; pr.favs = pr.favs || []; if (!pr.favs.includes('kelso-shrug')) pr.favs.push('kelso-shrug');
    pr.kelso458 = E.todayISO(); Store.saveProfile(true);
  }
  function back4571() {
    const pr = P(); if (SOLO || !pr || pr.back4571 || st.active) return; const loc = 'gym'; let snap = false; const save = () => { if (!snap) { Backup.snapshot('vor-plan-4.57'); snap = true; } };
    for (const p of pr.plans || []) for (const d of p.days || []) {
      if (d.name !== 'Ganzkörper A') continue; const at = id => d.slots.find(sl => sl.ex && sl.ex[loc] === id); const row = at('seated-row'), lat = at('lat-pulldown'); const q = { planId: p.id, dayId: d.id, loc };
      if (row && !at('machine-high-row') && (pr.swapNo || {})[row.id + '@' + loc] !== 'machine-high-row') { save(); row.ex[loc] = 'machine-high-row'; row.why = Object.assign({}, row.why, { [loc]: ['Von dir bestätigt: Tausch'] }); row.locked = Object.assign({}, row.locked, { [loc]: true }); noAgain(q, 'seated-row');
        decLog('tausch', 'Übung ' + getEx('seated-row').name, getEx('seated-row').name, getEx('machine-high-row').name, 'Von dir entschieden', { exs: ['seated-row', 'machine-high-row'] }); }
      if (lat && at('neutral-pulldown') && !(pr.exNo || {})[exKey(Object.assign({ kind: 'drop', exId: 'lat-pulldown' }, q))]) { save(); delete lat.ex[loc]; if (!Object.values(lat.ex).some(Boolean)) d.slots = d.slots.filter(sl => sl !== lat); noAgain(q, 'lat-pulldown');
        decLog('plan-weg', 'Übung ' + getEx('lat-pulldown').name, getEx('lat-pulldown').name, 'gestrichen', 'Von dir entschieden', { exs: ['lat-pulldown'] }); }
      if (row || lat) { p.edited = true; pr.swapAsk = (pr.swapAsk || []).filter(x => !(x.dayId === d.id && x.planId === p.id && x.from === 'seated-row')); pr.exAsk = (pr.exAsk || []).filter(x => !(x.dayId === d.id && x.planId === p.id && x.kind === 'drop' && x.exId === 'lat-pulldown')); }
    }
    // „Hohes Rudern in A, Rudern am Kabel in B“: Ganzkörper B und Training B im Zweier-Split bekommen Rudern am Kabel (3 Sätze) dazu, das Latziehen dort bleibt (höchstens 3 Sätze)
    for (const p of pr.plans || []) for (const d of p.days || []) {
      if (!(d.name === 'Ganzkörper B' || (p.sp === 2 && d.name === 'Training B'))) continue; const exs = d.slots.map(sl => getEx((sl.ex || {})[loc])).filter(Boolean), pull = d.slots.find(sl => sl.ex && ['neutral-pulldown', 'lat-pulldown'].includes(sl.ex[loc]));
      if (!pull || exs.some(e => e.pat === 'hpull' && e.role === 'c')) continue; save(); if (pull.sets > 3) pull.sets = 3; const ex = getEx('seated-row');
      d.slots.splice(d.slots.indexOf(pull) + 1, 0, { id: 's' + uid(), p: [ex.pat], r: 'sec', sets: 3, rest: E.defaultRest('sec', p.goal), rr: (E.goalRanges(p.goal) || {}).sec || null, ex: { [loc]: ex.id }, why: { [loc]: ['Dein Wunsch: im Wechsel mit dem Hohen Rudern in A'] }, locked: { [loc]: true } }); p.edited = true;
      decLog('plan-neu', 'Übung ' + ex.name, '–', ex.name + ' (' + (p.name || d.name) + ')', 'Von dir entschieden', { exs: [ex.id] });
    }
    pr.back4571 = E.todayISO(); Store.saveProfile(true);
  }
  // 4.54: Wdh.-Bereich je Übung – profile.exRR[exId] = [von, bis] oder 'std'. Vorschläge (Plateau, Wochenbericht) müssen ihn ändern, sonst wirken sie nicht.
  const setRR = (exId, sl, rr) => { const m = P().exRR; if (m && m[exId] !== undefined) m[exId] = rr.slice(); else sl.custRR = rr.slice(); };
  const ownRR = ex => { const r = ((P() || {}).exRR || {})[ex.id]; return Array.isArray(r) ? r : null; };
  const rrStep = ex => (ex.kind === 'hold' || ex.kind === 'int' ? 5 : 1);
  const rrLim = ex => (ex.kind === 'hold' || ex.kind === 'int' ? [5, 600] : [ex.kind === 'load' ? 3 : 1, ex.kind === 'load' && ex.role === 'c' ? 20 : 30]);
  // Empfohlene Pläne, an denen der Nutzer etwas geändert hat, werden nie mehr automatisch umgebaut
  function touchPlan() { const p = plan(); if (p && !p.custom) p.edited = true; }
  const autoPlan = p => p && !p.custom && !p.edited;
  function activatePlan(id) {
    const pr = P(); const np = (pr.plans || []).find(x => x.id === id); if (!np) return false;
    pr.plan = np; pr.planId = id; delete pr.planBack; st.homeDay = null; st.planDay = null;
    const l = np.place || curLoc(); pr.planBy = Object.assign({}, pr.planBy, { [l]: id });
    if (np.place && np.place !== curLoc()) { st.homeLoc = np.place; st.planLoc = np.place; const se = pr.settings = pr.settings || {}; se.homeLoc = np.place; }
    Store.saveProfile(true); return true;
  }
  /* 4.43: Training aus einem nicht aktivierten Split starten – der Split ist nur für dieses Training der Plan (`profile.planBack` = eigentlich aktiver Plan),
     danach (oder nach Abbruch im Startfenster) kommt der aktive Plan von selbst zurück. Übersteht auch einen Neustart der App. */
  const actPlanId = () => P().planBack || P().planId;
  function planBackSoon() { if (P() && P().planBack && !st.active) setTimeout(() => { const pr = P(); if (!pr || !pr.planBack || st.active || st.sheet || st.ov) return; const id = pr.planBack; if (!activatePlan(id)) { delete pr.planBack; Store.saveProfile(true); } render(); }, 0); }
  /* Pläne pro Ort (3.18, Nutzerwunsch 18.11.): plan.place = 'home' | 'gym' (ohne = alter Plan für beide Orte).
     profile.planBy = {home, gym} merkt den aktiven Plan je Ort; profile.plan/planId bleibt der Plan des gewählten Orts. */
  const curLoc = () => st.homeLoc || defLoc();
  const placeMismatch = () => { const p = plan(); return !!(p && p.place && p.place !== curLoc()); };
  // 4.40: zuletzt gewählter Ort mit seinem Plan – beim Start und nach dem Laden einer Sicherung (vorher erst nach einem Neustart richtig)
  function applyHomeLoc() { if (!P() || !plan()) return; const hl = (P().settings || {}).homeLoc; if (hl && locs().includes(hl)) st.homeLoc = hl; if (locs().length > 1 && !st.active) switchLoc(curLoc()); st.planLoc = curLoc(); }
  // 4.47.1: Ort nach dem Fragebogen neu bestimmen – sonst blieb „Zuhause“ vom Start stehen und ein reiner Studio-Plan sah bis zum nächsten Öffnen leer aus
  function locSync() { if (st.homeLoc && !locs().includes(st.homeLoc)) st.homeLoc = null; st.planLoc = curLoc(); st.planSee = null; st.planSel = null; }
  function switchLoc(l) {
    setHomeLoc(l); st.planLoc = l; st.homeDay = null; st.planDay = null; st.planSee = null;
    if (st.active) return;
    const pr = P(); const cur = plan(); const all = pr.plans || [];
    let np = all.find(x => x.id === (pr.planBy || {})[l] && (!x.place || x.place === l));
    if (!np && cur && (!cur.place || cur.place === l)) return;
    if (!np) np = all.find(x => x.place === l) || all.find(x => !x.place);
    if (np && np.id !== pr.planId) { pr.plan = np; pr.planId = np.id; Store.saveProfile(true); }
  }
  // Plan auf einen Ort beschränken (Übungen des anderen Orts fallen weg, Plätze ohne Übung auch)
  function onlyLoc(pl, l) {
    pl.locs = [l]; pl.place = l;
    for (const d of pl.days || []) {
      d.slots = (d.slots || []).filter(sl => sl.ex && sl.ex[l]).map(sl => Object.assign(sl, { ex: { [l]: sl.ex[l] }, why: { [l]: (sl.why || {})[l] || [] }, locked: { [l]: true } }));
      for (const sl of d.slots) if (sl.ss && !d.slots.some(o => o !== sl && o.ss === sl.ss)) delete sl.ss;
    }
    return pl;
  }
  async function splitPlan(id) {
    const pr = P(); const src = (pr.plans || []).find(x => x.id === id); if (!src || src.place) return;
    await Backup.snapshot('vor-aufteilen');
    const made = {};
    for (const l of ['home', 'gym']) {
      const np = onlyLoc(clone(src), l); np.id = 'p' + uid(); np.name = (src.name || src.splitName || 'Plan') + ' ' + LOCN[l]; np.created = new Date().toISOString();
      if (!np.custom) np.edited = true; // aufgeteilte Pläne nicht mehr automatisch umbauen
      pr.plans.push(np); made[l] = np.id;
    }
    pr.planBy = Object.assign({}, pr.planBy, made);
    const l = curLoc(); pr.plan = pr.plans.find(x => x.id === made[l]); pr.planId = made[l]; st.homeDay = null;
    pr.seen = Object.assign({}, pr.seen, { splitAsk: true }); Store.saveProfile(true);
  }
  function emptyPlan(name, nDays) {
    const a = P().answers || {};
    return { v: E.PLAN_VERSION, id: 'p' + uid(), name, custom: true, created: new Date().toISOString(), split: 'custom', splitName: 'Eigener Plan', goal: a.goal || 'muscle',
      locs: locs().length > 1 ? [curLoc()] : locs(), place: locs().length > 1 ? curLoc() : undefined, days: Array.from({ length: nDays }, (_, i) => ({ id: 'd' + uid(), key: 'C', name: 'Tag ' + 'ABCDEF'[i], focus: 'full', slots: [] })), meso: { start: E.todayISO(), len: 5 }, next: 0, bal: true };
  }
  function lockAll(pl) { for (const d of pl.days) for (const sl of d.slots) { sl.locked = sl.locked || {}; for (const l of pl.locs || []) sl.locked[l] = true; } return pl; }
  function avgLearn(except) {
    const ls = (P().plans || []).filter(x => x !== except && x.learn && x.learn.T).map(x => x.learn); if (!ls.length) return null;
    const T = {}; for (const m of Object.keys(ls[0].T)) { const v = ls.map(l => l.T[m]).filter(x => x != null); if (v.length) T[m] = Math.round(v.reduce((a, b) => a + b, 0) / v.length); }
    return { T, rir: Math.round(ls.reduce((a, l) => a + (l.rir || 0), 0) / ls.length), auto: true, wk: E.todayISO(E.startOfWeek()), from: 'avg' };
  }
  function addPlan(np, activate) { const pr = P(); pr.plans = pr.plans || []; if (!np.learn) { const a = avgLearn(np); if (a) np.learn = a; } pr.plans.push(np); if (activate) activatePlan(np.id); else Store.saveProfile(true); }
  // Tagesreihenfolge geändert: derselbe Tag bleibt „als Nächstes dran“
  function keepNext(fn) {
    const p = plan(); const nd = p.days[(p.next || 0) % p.days.length]; const nid = nd && nd.id; const old = p.next || 0;
    fn(p);
    const i = p.days.findIndex(d => d.id === nid); p.next = i >= 0 ? i : Math.min(old, p.days.length - 1);
    st.homeDay = null; touchPlan(); Store.saveProfile();
  }

  /* ================= Hilfen ================= */
  const P = () => st.profile;
  const plan = () => st.profile && st.profile.plan;
  const settings = () => Object.assign({ sound: true, vib: true, autoRest: true, bbStep: 2.5, stackStep: 2.5, rpe: false, plates: SOLO ? E.PLATES : E.PLATES.filter(x => x !== 25) /* 4.64 (Nutzerwunsch 01.01.): 25er gibt es in seinem Studio nicht */ }, (st.profile && st.profile.settings) || {});
  function getEx(id) { return D.byId[id] || ((P() && P().custom) || []).find(e => e.id === id) || null; }
  function registerCustom() { for (const c of (P() && P().custom) || []) D.byId[c.id] = c; keepUnknown(); }
  // 4.49.2: steht im laufenden Training eine Übung, die es nicht mehr gibt (gelöscht, andere Sicherung geladen), bekommt sie einen Platzhalter – sonst ließ sich das Training nicht mehr öffnen. Nichts wird gespeichert oder gelöscht.
  function keepUnknown() {
    for (const e of (st.active && st.active.exercises) || []) if (e.exId && !getEx(e.exId)) D.byId[e.exId] = { id: e.exId, name: 'Gelöschte Übung', hidden: true, pat: 'biceps', role: 'i', kind: 'load', eq: ['db'], prim: [], sec: [], lvl: 2, rr: (e.presc && e.presc.rr) || [8, 12], d: 'Diese Übung gibt es nicht mehr. Deine Sätze bleiben gespeichert.', c: [], std: 0.1 };
  }
  /* Eigene Übungen ↔ eingebaute Übungen: gleiche Wörter (ohne Füllwörter, Plural-Endungen) oder Alias = gleiche Übung */
  const STOP = new Set(['an', 'am', 'mit', 'der', 'die', 'das', 'den', 'auf', 'im', 'in', 'zur', 'zum', 'und', 'von', 'kh', 'lh']);
  function nameKey(n) {
    return String(n || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
      .filter(w => w && !STOP.has(w)).map(w => w.length > 4 ? w.replace(/(en|e|n|s)$/, '') : w).sort().join(' ');
  }
  function findBuiltin(name) {
    const k = nameKey(name); if (!k) return null;
    return D.list.find(e => nameKey(e.name) === k || (e.alias || []).some(a => nameKey(a) === k)) || null;
  }
  // Wenn ein Update eine eigene Übung als richtige Übung nachliefert: Verlauf, Plan und Favoriten übernehmen
  // Eigene Übung, die ein Update als feste Übung nachliefert (Name/alias passt): erst anzeigen, Nutzer bestätigt (3.14.4).
  // profile.cxNo[eigeneId] = festeId → „Passt nicht“, wird nicht wieder gefragt.
  function pendingCustom() {
    const pr = P(); if (!pr) return [];
    return (pr.custom || []).filter(c => !c.hidden).map(c => ({ c, b: findBuiltin(c.name) })).filter(x => x.b && (pr.cxNo || {})[x.c.id] !== x.b.id);
  }
  // Verlauf, alle Pläne, Favoriten, Notizen, Gewichtslisten und laufendes Training auf die feste Übung umstellen
  function upgradeOne(c, b) {
    const pr = P(); if (!pr || !c || !b) return false;
    Backup.snapshot('vor-uebung-umstellen');
    const from = JSON.stringify(c.id), to = JSON.stringify(b.id);
    const swap = o => o == null ? o : JSON.parse(JSON.stringify(o).split(from).join(to));
    // alle Pläne umstellen (nicht nur den aktiven) und den Spiegel profile.plan wieder auf das Objekt in plans setzen
    pr.plans = swap(pr.plans); pr.plan = swap(pr.plan); pr.favs = swap(pr.favs);
    const act = (pr.plans || []).find(x => pr.plan && x.id === pr.plan.id); if (act) pr.plan = act;
    if (pr.exNotes && pr.exNotes[c.id] && !pr.exNotes[b.id]) pr.exNotes[b.id] = pr.exNotes[c.id];
    for (const k of Object.keys(pr.exW || {})) if (k.startsWith(c.id + '@')) { const nk = b.id + k.slice(c.id.length); if (!pr.exW[nk]) pr.exW[nk] = pr.exW[k]; }
    if (pr.exRR && pr.exRR[c.id] && !pr.exRR[b.id]) pr.exRR[b.id] = pr.exRR[c.id];
    if (st.active) { st.active = swap(st.active); Store.saveActive(true); }
    // erst die neue Liste setzen, dann speichern (saveWorkout speichert st.workouts)
    const changed = []; st.workouts = st.workouts.map(w => { if (!JSON.stringify(w).includes(from)) return w; const nw = swap(w); changed.push(nw); return nw; });
    for (const w of changed) Store.saveWorkout(w);
    pr.custom = pr.custom.filter(x => x.id !== c.id); delete D.byId[c.id];
    exCache.clear(); Store.saveProfile(true);
    return true;
  }
  function cxReadyCard() {
    const l = pendingCustom(); if (!l.length) return '';
    const x = l[0];
    return `<button class="card row" style="width:100%;text-align:left;gap:12px" data-a="cxReady" data-id="${x.c.id}">${thumb(x.b)}<div class="grow" style="min-width:0"><div class="eyebrow">Neue feste Übung${l.length > 1 ? ' · ' + l.length + ' bereit' : ''}</div><b class="ell">${esc(x.b.name)}</b><div class="small muted ell">aus deiner Übung „${esc(x.c.name)}“ – ansehen & bestätigen</div></div><span class="chev">${I.chev}</span></button>`;
  }
  function customReport(ex) {
    return `Satzwerk – neue eigene Übung, bitte mit allen Daten einbauen:\nName: ${ex.name}\n${ex.info ? 'Gerät & Hinweise: ' + ex.info + '\n' : ''}Bewegung: ${D.PATTERNS[ex.pat] || ex.pat}\nArt: ${ex.kind === 'load' ? 'mit Gewicht' : ex.kind === 'bw' ? 'Körpergewicht' : 'Halten'}\nMuskeln: ${ex.prim.map(m => D.MUSCLES[m]).join(', ') || '–'}\nGeräte: ${ex.eq.map(e => D.EQUIP[e]).join(', ')}\nZiel: ${ex.rr[0]}–${ex.rr[1]}`;
  }
  function defLoc() { const a = (P() && P().answers) || {}; return a.location === 'gym' ? 'gym' : 'home'; }
  function locs() { const a = (P() && P().answers) || {}; return a.location === 'both' ? ['home', 'gym'] : [defLoc()]; }
  const LOCN = { home: 'Zuhause', gym: 'Studio' };
  const ROLE = { main: ['G', 'Grundübung'], sec: ['E', 'Ergänzung'], iso: ['I', 'Isolation'], skill: ['S', 'Skill'], core: ['R', 'Rumpf'], cond: ['K', 'Kondition'] };
  const plateHTML = r => `<span class="plate p-${r}" title="${ROLE[r] ? ROLE[r][1] : ''}">${ROLE[r] ? ROLE[r][0] : ''}</span>`;
  function roleOfEx(ex) { return ex.role === 'c' ? 'sec' : ex.role === 'i' ? 'iso' : ex.role === 's' ? 'skill' : ex.role === 'x' ? 'cond' : 'core'; }
  function unitFor(ex) { return ex.kind === 'hold' || ex.kind === 'int' ? 's' : ''; }
  // 4.40: Wdh.-Ziel wie im Training – aus dem Platz im Plan, sonst der feste Bereich für Gewichtsübungen (vorher zeigte die Info den Katalogwert, z. B. 4–8 statt 5–10)
  function rrOf(ex) { try { const p = plan(), loc = st.active ? st.active.loc : curLoc(); let sl = null; for (const d of (p && p.days) || []) sl = sl || d.slots.find(x => x.ex[loc] === ex.id) || null; return E.prescription(sl, ex, P(), p).rr || ex.rr; } catch (e) { return ex.rr; } }
  function rrText(rr, ex) { if (!rr) return ''; return ex && (ex.kind === 'hold' || ex.kind === 'int') ? `${rr[0]}–${rr[1]} s` : `${rr[0]}–${rr[1]}`; }
  // 3.26: Dauer = Arbeitszeit der Sätze + Pausen + Aufwärmen; seit 4.33 im Kern (engine.js), weil auch der Plan-Bau damit rechnet
  const setWorkSec = E.setWorkSec, trainTime = E.trainTime;
  const TECH_TXT = { drop: 'Letzter Satz als Dropsatz: direkt danach Gewicht −25 % und ohne Pause weiter, bis noch 1–2 Wdh. gingen', myo: 'Letzter Satz mit Myo-Reps: danach 15 s Pause, 3–5 Wdh., das 3× – jeweils 1–2 Wdh. vor Schluss stoppen' };
  function slotItems(day, loc, prof = P(), pl = plan()) {
    const p = pl; const ra = (prof && prof.restAdj) || {};
    return day.slots.filter(s => s.ex[loc]).map(sl => { const ex = getEx(sl.ex[loc]); if (!ex) return null; const pr = E.prescription(sl, ex, prof, p);
      return { slot: sl, slotId: sl.id, ex, sets: pr.sets, rr: pr.rr, rest: capRest(pr.rest + ((ra[ex.id] || {}).s || 0), sl, pr.role), role: pr.role, adj: sl._adj || [] }; }).filter(Boolean);
  }
  function estMinutes(day, loc, prof, pl) { return trainTime(slotItems(day, loc, prof, pl)).total; }
  // 4.40: Dauer eines Plan-Tages so, wie er beim Start mit „Normal“ läuft (eingestellte Höchstdauer) – vorher zeigte der Plan mehr als die Startseite
  const dayMin = (day, loc) => { const m = estMinutes(day, loc); return SOLO ? m : Math.min(m, E.btnCaps(P())[1]); };
  const exN = n => n + (n === 1 ? ' Übung' : ' Übungen');
  function dateDE(iso, opts) { const d = new Date(iso.length <= 10 ? iso + 'T12:00:00' : iso); return d.toLocaleDateString('de-DE', opts || { weekday: 'short', day: 'numeric', month: 'short' }); }
  // 3.33: letzter Satz (Zeitpunkt) eines laufenden Trainings; „vergessen“ = mind. 1 Satz und seit 45 min nichts mehr (keine Pause/Halten läuft)
  function lastSetTs(a) { return Math.max(a.start || 0, ...a.exercises.flatMap(e => e.sets.filter(s => s.done).map(s => s.t || 0))); }
  function idleActive() { const a = st.active; if (!a || st.hold) return false; const n = a.exercises.some(e => e.sets.some(s => s.done)); return n && Date.now() - lastSetTs(a) > 45 * 60e3; }
  const durOk = sec => sec > 0 && sec <= 5 * 3600; // 3.32: länger = Training nicht beendet → Dauer zählt nirgends
  function durTxt(sec) { if (!durOk(sec)) return '–'; const m = Math.round(sec / 60); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; }
  function mmss(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  // 4.39: Übungsname neben dem Bild – so groß, dass das längste Wort hineinpasst und nichts Bild oder Satz-Anzeige berührt
  function nameFs(n) { n = String(n || ''); const w = Math.max(...n.split(/[\s-]+/).map(x => x.length)); return Math.max(14, Math.min(24, n.length > 44 ? 16 : n.length > 34 ? 18 : n.length > 26 ? 20 : 23, Math.floor(260 / w))); }
  function rirLabel(r, ex) {
    if (ex && ex.kind === 'hold') return r * 3 >= 15 ? '15+ s' : (r * 3) + ' s';
    return settings().rpe ? 'RPE ' + fmt(Math.max(5, 10 - r), 1) : (r >= 5 ? '5+' : String(r));
  }
  // 4.36 (Nutzerwunsch 25.12.): im Studio steht statt „Leichter / Schwerer“ kurz, was die Reserve bedeutet (der Knopf bleibt zu Hause)
  function rirNote(r, ex) {
    if (r == null || !ex || ex.kind === 'int') return ''; const n = Math.round(r); const hold = ex.kind === 'hold';
    const t = n <= 0 ? 'so weit, bis nichts mehr sauber geht.' : 'hör auf, wenn noch ' + (hold ? n * 3 + ' Sekunden' : n + ' saubere Wdh.') + ' gegangen ' + (n === 1 && !hold ? 'wäre' : 'wären') + '.' + (n <= 2 ? ' Bringt fast so viel Muskeln wie bis zum Versagen, macht aber weniger müde.' : ' Heute bewusst leichter, damit du dich erholst oder an die Übung gewöhnst.');
    return `<div class="note rirnote"><b>${hold ? 'Reserve' : 'RIR ' + n}:</b> ${t}</div>`;
  }
  const isFav = id => ((P() && P().favs) || []).includes(id);
  const favMark = id => isFav(id) ? '<span style="color:var(--lime)">★</span> ' : '';
  // 4.0.2 (Nutzerwunsch 18.12.): keine animierten Figuren mehr – 3D-Figur mit den trainierten Muskeln (Geräte-Posen folgen, sobald sie gerendert sind)
  const figSVG = (ex, o) => ex ? (window.BodyFig ? BodyFig.exercise(ex, BodyFig.LVL && BodyFig.LVL.has(ex.id) ? Object.assign({ lvl: gearLvl(ex.id) }, o) : o) : window.FIG.svg(ex, o)) : '';
  const thumb = ex => `<div class="thumb">${figSVG(ex)}</div>`;
  // Hinweis, wenn eine Isolationsübung vor einer Grundübung für denselben Muskel steht
  // Diese Woche Mo–So: heute in Navy, Baseball als feste Termine, erledigte Trainings mit Haken
  function dayFocus(day, loc) {
    const cnt = {}; for (const sl of day.slots) { const ex = getEx(sl.ex[loc]); if (!ex) continue; for (const g in D.GROUPS) if (ex.prim.some(m => D.GROUPS[g].includes(m))) cnt[g] = (cnt[g] || 0) + (sl.r === 'main' ? 2 : 1); }
    return Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 3).join(' / ');
  }
  function heroEx(day, loc) { const sl = day.slots.find(x => x.r === 'main' && x.ex[loc]) || day.slots.find(x => x.ex[loc]); return sl ? getEx(sl.ex[loc]) : null; }
  // Verlauf je Übung zwischenspeichern; ungültig, sobald sich die Trainingsliste ändert
  let histCache = { ref: null, wv: -1, n: -1, m: {} };
  function histOf(exId) {
    const c = histCache;
    if (c.ref !== st.workouts || c.wv !== Store.wv || c.n !== st.workouts.length || c.mn !== miniLog().length) histCache = { ref: st.workouts, wv: Store.wv, n: st.workouts.length, mn: miniLog().length, m: {} };
    const m = histCache.m; return m[exId] || (m[exId] = E.historyFor(exId, allW()));
  }
  // Hantelgröße im Übungsbild (4.20): gleiche Gültigkeit wie der Verlauf
  function gearLvl(exId) { histOf(exId); const m = histCache.m, k = 'lvl:' + exId; return m[k] || (m[k] = E.gearLevel(exId, allW())); }

  /* ---- Mini-Einheit (3.48): eigene Liste profile.mini.log (Trainings-förmig, mini:true) – bleibt aus st.workouts heraus, damit Plan-Rhythmus, Serie, Häufigkeit und Wiedereinstieg unberührt bleiben.
     Sie zählt im Wochenvolumen (allW), im Verlauf je Übung (histOf) und geht als Einheit „mini“ an Formwerk (Ermüdung). ---- */
  const miniLog = () => { const p = P(); return (p && p.mini && Array.isArray(p.mini.log)) ? p.mini.log : []; };
  const allW = () => { const m = miniLog(); return m.length ? st.workouts.concat(m) : st.workouts; };
  function miniCalc() {
    const p = plan(); if (!p || !P()) return { on: false };
    // 4.53 (nur für ihn): 7 Tage ohne Studio → kurze Schutz-Einheit, auch wenn die Mini aus ist; ist sie an, kommt nur dazu, was ihr fehlt (Rücken)
    const g = SOLO || miniGym() ? null : E.guardMini(P(), { today: E.todayISO(), workouts: st.workouts, minis: miniLog(), ready: FW.readyData ? FW.readyData() : null, hist: histOf });
    const M = miniPlanNow(p); if (!g || !g.on) return M; if (!M.on) return g; if (g.done || M.done) return M;
    if (!M.due) return g; const add = g.items.filter(i => i.m === 'back'); return add.length ? Object.assign({}, M, { items: M.items.concat(add), muscles: M.muscles.concat('back'), minutes: M.minutes + 5 }) : M;
  }
  function miniPlanNow(p) {
    return E.miniPlan(P(), { today: E.todayISO(), workouts: st.workouts, minis: miniLog(), plan: p, ready: FW.readyData ? FW.readyData() : null, hist: histOf, force: !!st.miniForce, eff: false, light: miniGym() });
  }
  // Studio-Tag heute (schon trainiert oder läuft) → Mini rutscht unter die Einheit; sonst ganz nach oben
  // „Morgen Studio“: von Hand (gym = heute / 'off:heute') oder erkannt – an dem Wochentag von morgen war er in den letzten 8 Wochen mindestens 3× im Studio
  function gymTomorrowAuto() {
    const t = new Date(); const wd = (t.getDay() + 1) % 7, since = E.todayISO(new Date(Date.now() - 56 * 864e5)); const days = new Set();
    for (const w of st.workouts) if (w.date >= since && w.date < E.todayISO() && new Date(w.date + 'T12:00:00').getDay() === wd && w.loc !== 'home') days.add(w.date);
    return days.size >= 3;
  }
  const miniGym = () => { const p = P(); if (!p) return false; const g = p.mini && p.mini.gym, t = E.todayISO(); if (g === t) return true; if (g === 'off:' + t) return false; return gymTomorrowAuto(); };
  const dayName = iso => new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'long' });
  const miniLine = i => i.sets + ' × ' + i.reps + ' Wdh.' + (i.kind === 'load' && i.w > 0 ? ' · ' + fmt(i.w, 1) + ' kg' : '');
  /* Diese Woche (3.49 / Worker 2.19, Nutzerwunsch 12.12.): Studio · Rolle · Schritte auf einen Blick, direkt unter der Wochenleiste.
     Studio zählt Satzwerk selbst (Tage), Rolle und Schritte kommen aus Formwerk (Garmin; Rolle notfalls von Hand). */
  const kSteps = v => v == null ? '–' : v >= 10000 ? Math.round(v / 1000) + 'k' : (v / 1000).toFixed(1).replace('.', ',') + 'k';
  function studioGoal(w) { const wn = P().weekN; return wn && wn.wk === E.todayISO(E.startOfWeek()) && wn.n > 0 ? wn.n : (w && w.strength && w.strength.goal) || 2; }
  function rideRow(R) {
    if (!R) return '';
    if (R.today) return `<div class="row" style="align-items:center;gap:10px"><div class="grow" style="min-width:0"><b>Rolle heute erledigt</b><div class="tiny muted">${R.today.min ? R.today.min + ' min · ' : ''}${R.today.src === 'garmin' ? 'von der Uhr' : 'von Hand abgehakt'}</div></div>${R.today.src === 'hand' ? '<button class="btn ghost sm" data-a="rideOff">Rückgängig</button>' : ''}</div>`;
    if (R.due) return `<div class="row" style="align-items:center;gap:10px"><div class="grow" style="min-width:0"><b>Rolle heute dran</b><div class="tiny muted">30–45 min locker – du kannst dich noch unterhalten</div></div><button class="btn sm" data-a="rideOn">Gefahren</button></div>`;
    return '';
  }
  /* 3.50 (Nutzerwunsch 12.12.): Wochenleiste steckt jetzt in dieser Karte – 7 Tage mit Zeichen für Studio (Haken), Rolle (Rad), Mini (Punkt),
     Baseball (Rand), Kraft-Tag laut Formwerk (Strich). Kacheln/Rolle-Zeile nur mit Formwerk. */
  function weekCard3(weekW, doneDays, todayIdx, sow, sport) {
    const a = P().answers || {}, p = plan();
    const w = FW.configured() && FW.week ? FW.week() : null;
    const rides = new Set(((w && w.ride && w.ride.days) || []).map(x => x.date || x));
    if (w && w.ride && w.ride.today) rides.add(E.todayISO());
    const minis = new Set(miniLog().map(x => x.date));
    const good = (FW.plan() || {}).strengthDays || [];
    const days = DAYS.map((d, i) => { const dt = new Date(sow.getTime() + i * 864e5), iso = E.todayISO(dt);
      const g = good.includes(i) && i >= todayIdx && !doneDays.has(i);
      const cls = ['kd', i === todayIdx ? 'today' : '', i > todayIdx ? 'fut' : '', sport.has(i) ? 'sport' : '', g ? 'good' : ''].join(' ');
      const mk = (doneDays.has(i) ? `<i class="m-gym">${I.check}</i>` : '') + (rides.has(iso) ? `<i class="m-ride">${I.bike}</i>` : '') + (minis.has(iso) ? '<i class="m-mini"><em></em></i>' : '');
      return `<div class="${cls}"><span>${d}</span><b class="num">${dt.getDate()}</b><div class="mk">${mk}</div></div>`; }).join('');
    const gym = new Set(weekW.map(x => x.date)).size, gg = w ? studioGoal(w) : (SOLO && P().weekN && P().weekN.wk === E.todayISO(E.startOfWeek()) && +P().weekN.n || +a.days || (p ? p.days.length : 2));
    const wkMini = DAYS.some((d, i) => minis.has(E.todayISO(new Date(sow.getTime() + i * 864e5)))), wkRide = DAYS.some((d, i) => rides.has(E.todayISO(new Date(sow.getTime() + i * 864e5))));
    const lg = [doneDays.size ? `<span><i class="m-gym">${I.check}</i>Studio</span>` : '', wkRide ? `<span><i class="m-ride">${I.bike}</i>Rolle</span>` : '', wkMini ? '<span><i class="m-mini"><em></em></i>Mini</span>' : '', sport.size ? `<span><i class="lg-sport"></i>${SPORT}</span>` : '', good.some((g, i) => g >= todayIdx && !doneDays.has(g)) ? '<span><i class="lg-good"></i>Kraft-Tag</span>' : ''].filter(Boolean);
    const legend = lg.length > 1 || (lg.length && !doneDays.size) ? `<div class="kleg">${lg.join('')}</div>` : ''; // 4.24: nur Zeichen erklären, die diese Woche vorkommen
    let top = '', ride = '';
    if (w && !st.active) {
      const R = w.ride, S = w.steps;
      const tile = (ok, v, l) => `<div class="${ok ? 'ok' : ''}"><b class="num">${v}</b><span>${l}</span></div>`;
      top = `<button class="wkfit" data-a="wkSheet" aria-label="Diese Woche: Details und Ziele">${tile(gym >= gg, gym + '/' + gg, 'Studio')}${tile(R.done >= R.goal, R.done + '/' + R.goal, 'Rolle')}${tile((S.avg || 0) >= S.goal, kSteps(S.avg), 'Schritte Ø')}</button>`;
      ride = rideRow(R);
    }
    return `<div class="card wkcard stack"><div class="row between" style="align-items:baseline"><b class="ctitle">Diese Woche</b><span class="wkcount"><b class="num">${gym}</b> von ${gg} Trainings</span></div>
      ${top}<div class="kdays" aria-label="Diese Woche">${days}</div>${legend}${ride ? `<div class="wkride">${ride}</div>` : ''}</div>`;
  }
  // 4.24: Mini ist eine Zeile unten in der Karte „Nächste Einheit“ (vorher eigene Kachel)
  function miniRow() {
    if (st.active || !P() || !plan()) return '';
    const m = miniCalc(); if (!m.on) return '';
    if (m.done) return `<div class="minirow row"><div class="grow"><b>${m.guard ? 'Kurze Einheit geschafft' : 'Mini heute geschafft'}</b><div class="small muted">${m.guard ? 'Reicht für 7 Tage, wenn du nicht ins Studio kommst' : 'Nächste: ' + esc(dayName(m.next))}</div></div><button class="btn ghost sm" data-a="miniUndo">Rückgängig</button></div>`;
    if (!m.due) return `<div class="minirow row"><div class="grow" style="min-width:0"><b>Mini-Einheit</b><div class="small muted">${esc(m.why)}${m.next > E.todayISO() && !/morgen/.test(m.why) ? ' · nächste: ' + esc(dayName(m.next)) : ''}</div></div><button class="btn ghost sm nowrap" data-a="miniForce">Trotzdem jetzt</button></div>`;
    const wk = Object.keys(m.wk).filter(k => m.wk[k][1] > 0).map(k => (k === 'chest' ? 'Brust ' : k === 'sdelt' ? 'Seitheben ' : 'Bizeps ') + Math.round(m.wk[k][0]) + '/' + m.wk[k][1]).join(' · ');
    const mg = miniGym(), auto = mg && gymTomorrowAuto() && !(P().mini || {}).gym;
    const names = [...new Set(m.items.map(i => i.m === 'chest' ? 'Brust' : i.m === 'back' ? 'Rücken' : i.m === 'sdelt' ? 'Seitheben' : 'Bizeps'))].join(' · ');
    const ttl = m.guard ? 'Kurze Einheit' : 'Mini heute';
    if (!st.miniOpen) return `<button class="minirow minismall" data-a="miniFold" aria-expanded="false"><div class="grow" style="min-width:0;text-align:left"><b>${ttl} · ca. ${m.minutes} Min</b><div class="small muted ell">${m.guard ? m.days + ' Tage Pause · ' : ''}${esc(names)}</div></div><span class="chev down">${I.chev}</span></button>`;
    return `<div class="minirow stack minicard"><div class="row" style="align-items:center"><button class="minihead grow" data-a="miniFold" aria-expanded="true"><span class="eyebrow">${ttl} · ca. ${m.minutes} Min</span><span class="chev up">${I.chev}</span></button><button class="btn ghost sm" data-a="miniEdit">Anpassen</button></div>
      <div class="mlist">${m.items.map(i => `<div class="mrow"><div class="grow" style="min-width:0"><b class="ell" style="display:block">${esc(i.name)}</b><div class="tiny muted clamp2">${esc(i.why)}</div></div><div class="mval num"><b>${i.sets} × ${i.reps}</b><span>${i.kind === 'load' && i.w > 0 ? fmt(i.w, 1) + ' kg · ' : ''}Reserve ${i.rir || 2}</span></div></div>`).join('')}</div>
      ${m.guard ? '<div class="tiny muted">Seit ' + m.days + ' Tagen kein Training. Ein paar leichte Sätze können den Muskelkater nach der Pause kleiner machen – freiwillig, sicher belegt ist es nicht.</div>' : `<div class="row" style="align-items:center;gap:10px"><button class="chip${mg ? ' on' : ''}" data-a="miniGym" aria-pressed="${mg}">${mg ? I.check + ' ' : ''}Morgen Studio</button><div class="tiny muted grow" style="min-width:0">${mg ? 'Brust geschont' + (auto ? ' · erkannt' : '') : 'Pause 2–5 min, wie es passt · Tipp, wenn du morgen ins Studio gehst'}<br>Woche: ${esc(wk)}</div></div>`}
      <button class="btn primary big" data-a="miniDone">Alles geschafft</button></div>`;
  }
  function miniSave(items, guard) {
    const p = P(); const bw = E.bodyweight(p);
    const exs = items.filter(i => i.sets > 0 && i.reps > 0).map(i => ({ exId: i.exId, sets: Array.from({ length: i.sets }, () => { const o = { rir: i.rir || 2, reps: i.reps }; if (i.w > 0) o.w = i.w; return o; }), rirT: i.rir === 3 ? 3 : 2, rr: i.rr }));
    if (!exs.length) return;
    const vol = exs.reduce((t, e) => { const ex = getEx(e.exId); return t + e.sets.reduce((u, s) => u + (ex && ex.kind === 'load' ? (s.w || 0) * (s.reps || 0) : ex && ex.kind === 'bw' ? (bw * (ex.bwf || 0) + (s.w || 0)) * (s.reps || 0) : 0), 0); }, 0);
    const w = { id: 'mini-' + Date.now(), ts: Date.now(), date: E.todayISO(), name: guard ? 'Kurze Einheit' : 'Mini', mini: true, guard: guard ? 1 : undefined, loc: 'home', dur: 0, bw, exercises: exs, prs: [], vol: Math.round(vol) };
    p.mini = Object.assign({}, p.mini, { log: miniLog().concat([w]) });
    Store.saveProfile(); Store.wv++; FW.changed(); st.miniForce = false; miniSync(true); render();
    toast(guard ? 'Kurze Einheit abgehakt' : 'Mini abgehakt', 6000, { a: 'miniUndo', l: 'Rückgängig' });
  }
  /* Morgen-Mitteilung (Worker 2.17): die App meldet, ab wann die nächste Mini fällig ist; der Worker schickt um 8 Uhr, wenn sie dann noch offen ist */
  // 3.65: Studio-Erinnerung (Worker 2.20) – Standard an, sobald Mitteilungen eingerichtet sind; sonst nur auf Wunsch
  const gymOn = () => { const se = settings(); return se.gymRemind != null ? !!se.gymRemind : !!(se.live || se.miniRemind || se.rideRemind); };
  let miniSig = '';
  function miniSync(force) {
    try {
      if (!FW.configured() || !FW.miniSync || !P() || !plan()) return;
      const se = settings().mini; const on = !!(se && se.on); const remind = on && !!settings().miniRemind;
      const m = on ? E.miniPlan(P(), { today: E.todayISO(), workouts: st.workouts, minis: miniLog(), plan: plan(), ready: FW.readyData ? FW.readyData() : null, hist: histOf }) : null;
      const due = !m ? '' : m.due ? E.todayISO() : m.done ? m.next : (m.next > E.todayISO() ? m.next : E.todayISO(new Date(Date.now() + 864e5)));
      const names = m && m.items.length ? m.items.map(i => i.m === 'chest' ? 'Brust' : i.m === 'sdelt' ? 'Seitheben' : 'Bizeps').join(' + ') : 'Brust + Bizeps + Seitheben';
      let gymName = ''; try { const di = nextDayIdx(); gymName = (plan().days[di] || {}).name || ''; } catch (e) { }
      const body = { on, remind, ride: !!settings().rideRemind, gym: gymOn(), gymGoal: E.freqOf(P()) || 0, gymName, due, time: settings().miniTime || '07:00', title: 'Mini-Einheit heute', body: names + ' · ' + (m && m.minutes ? 'ca. ' + m.minutes : '5–7') + ' Min, zusätzlich zum Studio' };
      const sig = JSON.stringify(body); if (!force && sig === miniSig) return; miniSig = sig; FW.miniSync(body);
    } catch (e) { }
  }
  function prevEntry(exId) { const h = histOf(exId); return h.length ? h[h.length - 1] : null; }
  const bandOf = k => (E.BANDS || []).find(b => b.k === k);
  const bandDot = k => { const b = bandOf(k); return b ? `<span class="bdot" style="background:${b.c}" title="Band ${b.n}"></span>` : ''; };
  const shortSet0 = (ex, s) => !s ? '–' : (ex.kind === 'hold' || ex.kind === 'int') ? fmt(s.sec) + ' s' : ex.kind === 'load' ? fmt(s.w) + '×' + fmt(s.reps) : ((s.w ? '+' + fmt(s.w) + '×' : '') + fmt(s.reps));
  const shortSet = (ex, s) => shortSet0(ex, s) + (s && s.band ? ' ' + bandDot(s.band) : '');
  // Band, das zuletzt bei dieser Übung benutzt wurde (letzter Satz der letzten Einheit)
  function lastBand(exId) { const h = histOf(exId); const l = h.length ? h[h.length - 1] : null; if (!l) return null; const ss = (l.entry.sets || []).filter(x => x.done !== false); return ss.length ? (ss[ss.length - 1].band || '') : null; }
  // act = { a: Aktion, l: Beschriftung } für einen Knopf im Hinweis (z. B. „Rückgängig“)
  function toast(msg, ms, act) { st.toast = msg; st.toastAct = act || null; renderToast(); clearTimeout(toast.t); toast.t = setTimeout(() => { st.toast = null; st.toastAct = null; renderToast(); }, ms || 2600); }

  /* Ton & Vibration */
  let actx = null;
  function beep(freq, dur, when) {
    if (!settings().sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain(); const t = actx.currentTime + (when || 0);
      o.frequency.value = freq || 880; o.type = 'sine'; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.18));
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + (dur || 0.18) + 0.05);
    } catch (e) { }
  }
  function buzz(p) { if (settings().vib && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { } }
  let wakeLock = null;
  async function keepAwake(on) {
    try { if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; } } catch (e) { }
  }

  /* ================= Design 4.0 (Nutzerwunsch 17.12.: Design 1:1 wie die Vorlage, Navigation flüssig wie auf dem iPhone) ================= */
  const tabOf = t => t === 'fortschritt' ? 'plan' : t === 'timer' ? (st.navFrom || 'heute') : t;
  const LOGO = '<svg viewBox="0 0 30 20" aria-hidden="true"><rect x="0.5" y="5" width="4.5" height="10" rx="1.6"/><rect x="6" y="1.5" width="4.5" height="17" rx="1.6"/><rect x="10" y="8.4" width="10" height="3.2" rx="1.6"/><rect x="19.5" y="1.5" width="4.5" height="17" rx="1.6"/><rect x="25" y="5" width="4.5" height="10" rx="1.6"/></svg>';
  function trainSegHtml() { const k = st.tab === 'fortschritt' ? 'fortschritt' : 'plan'; return `<div class="trainseg"><div class="seg">${[['plan', 'Plan'], ['fortschritt', 'Analyse']].map(([x, n]) => `<button data-a="trainSeg" data-k="${x}" aria-pressed="${k === x}">${n}</button>`).join('')}</div></div>`; }
  function brandBar() {
    return `<div class="brand"><span class="logo">${LOGO}</span><b>Satzwerk</b><span class="grow"></span><button class="iconbtn sm${weekAsked() ? '' : ' ping'}" data-a="trainer" aria-label="${SOLO ? 'Deine Woche' : 'Nachricht an deinen Trainer'}">${I.user}</button><button class="iconbtn sm" data-a="settings" aria-label="Einstellungen">${I.gear}</button></div>`;
  }
  let ringN = 0;
  function ring(val, o) {
    o = o || {}; const s = o.size || 120, sw = o.sw || 10, r = (s - sw) / 2, c = 2 * Math.PI * r, h = s / 2; const p = Math.max(0, Math.min(1, (val || 0) / 100)); const id = 'rg' + (++ringN % 997);
    return `<div class="ring4" style="width:${s}px;height:${s}px"><svg viewBox="0 0 ${s} ${s}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--g1,#2A6BFF)"/><stop offset=".6" style="stop-color:var(--g1,#2FA6FF)"/><stop offset="1" style="stop-color:${o.end || 'var(--g2,#34D6F2)'}"/></linearGradient></defs><circle cx="${h}" cy="${h}" r="${r}" fill="none" stroke="var(--ringbg)" stroke-width="${sw}"/><circle class="arc" cx="${h}" cy="${h}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - p)).toFixed(1)}" transform="rotate(-90 ${h} ${h})"/></svg><div class="rin"><b class="num">${o.txt != null ? o.txt : Math.round(val || 0)}</b>${o.label ? `<span>${o.label}</span>` : ''}${o.sub ? `<i>${o.sub}</i>` : ''}</div></div>`;
  }
  // Erholung je Muskel: Formwerk (Restermüdung je Gruppe), sonst Satzwerks eigene Schätzung aus den letzten Trainings
  const REG = { Oberkörper: ['chest', 'lats', 'upperback', 'fdelt', 'sdelt', 'rdelt', 'abs', 'obliques', 'lowback'], Arme: ['biceps', 'triceps', 'forearms'], Beine: ['quads', 'hams', 'glutes', 'calves'] };
  // 4.11: Muskel-Modus je Muskel (Nicht · Normal · Priorität); prioM (Array) hat Vorrang, sonst Gruppen aus dem Fragebogen
  function prioNow() { const pm = (P().settings || {}).prioM; return Array.isArray(pm) ? new Set(pm) : new Set(E.prioMuscles(P())); }
  function musModeHtml() {
    const sk = E.skipMuscles(P()), pr = prioNow(), lw = E.lowMuscles(P());
    const row = m => { const v = sk.has(m) ? 'skip' : lw.has(m) ? 'low' : pr.has(m) ? 'prio' : 'norm';
      const o = [['skip', 'Nicht'], ['low', 'Wenig'], ['norm', 'Normal'], ['prio', 'Priorität']];
      return `<label class="musrow"><span class="grow musn">${esc(D.MUSCLES[m])}</span><span class="muspick ${v}"><select data-in="musMode" data-k="${m}" aria-label="${esc(D.MUSCLES[m])}">${o.map(([k, l]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${l}</option>`).join('')}</select>${I.chev}</span></label>`; };
    const seen = new Set(); let h = '';
    for (const g in REG) { const ms = REG[g].filter(m => D.MUSCLES[m]); ms.forEach(m => seen.add(m)); if (ms.length) h += `<div class="lbl">${g}</div><div class="card flat muscard">${ms.map(row).join('')}</div>`; }
    const rest = Object.keys(D.MUSCLES).filter(m => !seen.has(m)); if (rest.length) h += `<div class="lbl">Weitere</div><div class="card flat muscard">${rest.map(row).join('')}</div>`;
    const nP = Object.keys(D.MUSCLES).filter(m => pr.has(m) && !sk.has(m)).length;
    return `${h}<div class="tiny muted">Priorität: ab 16 Sätze pro Woche, früh in der Einheit. Normal: ab 12. Wenig: etwa 6, ans Ende, bei Zeitmangel zuerst gekürzt. Nicht: keine.</div>${nP > 5 ? '<div class="tiny muted"><b>Viele Prioritäten verwässern den Effekt – 2–4 sind ideal.</b></div>' : ''}`;
  }
  const MUSLV = [['on', 'Gut erholt', 'trainieren'], ['mid', 'Teilweise erholt', 'mit Vorsicht'], ['low', 'Stark ermüdet', 'nicht trainieren']];
  // 4.0.1: Erholung JE MUSKEL aus den Sätzen der letzten 14 Tage (Haupt- voll, Mitbeteiligte halb, Reserve gewichtet, Abklingen je Muskel – `BodyFig.fatigue`);
  // Formwerk liefert Gruppen (Muskelkater, Schmerz, Baseball) und gewinnt, wenn es deutlich mehr Ermüdung meldet (`BodyFig.perMuscle`).
  // Stand wird als satzwerk.musFat {t, f} abgelegt – Formwerk liest ihn nur (gleiche Adresse), damit auch dort jeder Muskel eigene Farbe hat.
  let musFatMemo = { k: '', f: null };
  function musOwn() {
    const now = Date.now(); const k = Store.wv + ':' + st.workouts.length + ':' + miniLog().length + ':' + st.ev + ':' + Math.floor(now / 6e5);
    if (musFatMemo.k === k) return musFatMemo.f;
    const since = now - 14 * 864e5; const ses = [];
    const exOf = (id, sets, ts) => { const x = getEx(id); return x ? { prim: x.prim || [], sec: x.sec || [], rir: sets.map(z => z.rir) } : null; };
    for (const w of allW()) { const ts = w.ts || Date.parse(w.date + 'T18:00:00'); if (!(ts > since)) continue; ses.push({ ts, ex: (w.exercises || []).map(e => exOf(e.exId, e.sets || [])).filter(Boolean) }); }
    const a = st.active; if (a && Array.isArray(a.exercises)) for (const e of a.exercises) for (const z of (e.sets || [])) if (z.done) { const x = exOf(e.exId, [z]); if (x) ses.push({ ts: z.t || now, ex: [x] }); }
    const f = BodyFig.fatigue(ses, now);
    try { const raw = JSON.stringify({ t: now, f }); if (localStorage.getItem('satzsolo.musFat') !== raw) localStorage.setItem('satzsolo.musFat', raw); } catch (e) { /* nur Anzeige-Hilfe */ }
    musFatMemo = { k, f }; return f;
  }
  function musRec() {
    const d = FW.today(); const fw = d && Array.isArray(d.muscles) && d.muscles.length ? d.muscles : null;
    const G = {}; for (const m in M2G) (G[M2G[m]] = G[M2G[m]] || []).push(m); G.ruecken = ['lats', 'upperback']; // 4.32: alter Worker-Stand
    const groups = fw ? fw.map(g => ({ m: G[g.k] || [], pct: g.pct || 0, pain: g.pain || 0, sore: g.sore || 0 })) : [];
    if (ownCheck()) { const rd = FW.readyData(); for (const g in (rd && rd.sore) || {}) groups.push({ m: G[g] || [], pct: [0, 25, 45, 75][rd.sore[g]], pain: 0, sore: rd.sore[g] }); } // 4.33: Muskelkater aus „Wie geht's dir heute?“
    const { rec, lv } = BodyFig.perMuscle(musOwn(), groups, Object.keys(D.MUSCLES));
    const reg = {}; for (const k in REG) reg[k] = Math.round(REG[k].reduce((t, m) => t + rec[m], 0) / REG[k].length);
    const all = Object.values(rec); const avg = Math.round(all.reduce((a, b) => a + b, 0) / all.length);
    const r = d && d.recovery; const has = r && r.score != null && !r.building;
    return { rec, lv, reg, score: has ? r.score : avg, est: !has, fw: !!fw || (ownCheck() && groups.length > 0) };
  }
  const regLv = v => v >= 75 ? 'on' : v >= 45 ? 'mid' : 'low';
  function muscleCard4() {
    const M = musRec();
    return `<button class="card mcard" data-a="muskel" aria-label="Muskelstatus"><div class="row between"><b class="ctitle">Muskelstatus</b><span class="chev">${I.chev}</span></div>
      <div class="mrow"><div class="mfig">${BodyFig.img({ view: 'front', m: M.lv })}</div><div class="mlist">${Object.keys(REG).map(k => `<div><i class="dot ${regLv(M.reg[k])}"></i><span>${k}</span><b class="num">${M.reg[k]} %</b></div>`).join('')}</div></div></button>`;
  }
  /* 4.24: Analyse → Muskeln = einziger Ort für Sätze UND Erholung je Muskel (vorher Muskelstatus-Seite, „Muskelgruppen“, „Sätze pro Muskelgruppe“ und „Erholung“ mit zwei verschiedenen Rechnungen).
     Je Gruppe: Schnitt je Muskel, höchstens bis zum Ziel gezählt (viel Bizeps gleicht fehlenden Trizeps nicht aus); aufgeklappt stehen die echten Zahlen je Muskel. */
  const MGRP = { Brust: ['chest'], Rücken: ['lats', 'upperback', 'lowback'], Schultern: ['fdelt', 'sdelt', 'rdelt'], Arme: ['biceps', 'triceps', 'forearms'], Beine: ['quads', 'hams', 'glutes', 'calves'], Bauch: ['abs', 'obliques'] };
  const pbar = (v, t, c) => `<div class="pbar ${c || ''}"><i style="width:${t > 0 ? Math.max(0, Math.min(100, v / t * 100)) : 0}%"></i></div>`;
  function progMuscles() {
    const M = musRec(), view = st.musView || 'front'; const T = E.volTargets(P(), plan()) || {}; const S = E.weeklyMuscleSets(allW(), E.todayISO(new Date(Date.now() - 6 * 864e5)));
    const r5 = x => fmt(Math.round(x * 2) / 2, 1);
    const rows = Object.keys(MGRP).map(g => {
      const ms = MGRP[g].filter(m => T[m] > 0); if (!ms.length) return ''; const n = ms.length;
      const have = ms.reduce((t, m) => t + Math.min(S[m] || 0, T[m]), 0) / n, goal = ms.reduce((t, m) => t + T[m], 0) / n, rec = Math.round(ms.reduce((t, m) => t + M.rec[m], 0) / n); const open = st.musGrp === g;
      return `<div class="mgr ${open ? 'open' : ''}"><button data-a="musGrp" data-g="${g}" aria-expanded="${open}"><span class="mgl"><span class="row between"><b>${g}</b><em class="num">${r5(have)} von ${r5(goal)}</em></span>${pbar(have, goal)}</span><span class="mgp num"><i class="dot ${regLv(rec)}"></i>${rec} %</span></button>
        ${open ? `<div class="mgs">${ms.map(m => `<div><span class="grow">${D.MUSCLES[m]}</span><em class="num">${r5(S[m] || 0)} von ${T[m]}</em><span class="mgp num"><i class="dot ${M.lv[m]}"></i>${M.rec[m]} %</span></div>`).join('')}<button class="btn sm" data-a="musLib" data-g="${g}">Passende Übungen</button></div>` : ''}</div>`;
    }).join('');
    const offM = Object.keys(D.MUSCLES).filter(m => !(T[m] > 0));
    const now = E.startOfWeek().getTime(); const wk = [3, 2, 1, 0].map(i => { const a = E.todayISO(new Date(now - i * 7 * 864e5)), b = E.todayISO(new Date(now - (i - 1) * 7 * 864e5)); return allW().filter(w => w.date >= a && w.date < b); });
    const gs = Object.keys(REG).map(k => ({ k, v: wk.map(ws => ws.reduce((t, w) => t + w.exercises.reduce((u, e) => { const x = getEx(e.exId); return u + (x && x.prim.some(m => REG[k].includes(m)) ? e.sets.length : 0); }, 0), 0)) })); const mx = Math.max(1, ...gs.flatMap(g => g.v));
    return `<div class="card musfig stack"><button class="mbig" data-a="musFlip" aria-label="Figur drehen">${BodyFig.img({ view, m: M.lv })}<span class="flip">${view === 'back' ? 'Hinten' : 'Vorn'} · antippen zum Drehen</span></button>
        <div class="mleg">${MUSLV.map(([c, n, r]) => `<div><i class="dot ${c}"></i><span>${n}<em>${r}</em></span></div>`).join('')}</div></div>
      <div class="card muslist"><div class="row between"><b class="ctitle">Sätze in 7 Tagen</b><span class="small muted">Erholung</span></div>${rows}<div class="tiny muted" style="margin-top:12px">Antippen zeigt die einzelnen Muskeln. Gruppe = Schnitt je Muskel, mehr als das Ziel zählt nicht mit. Mini zählt mit, Nebenmuskeln halb.${offM.length ? ' Ohne Ziel: ' + offM.map(m => D.MUSCLES[m]).join(', ') + '.' : ''}</div></div>
      <details class="card fold mus4w"><summary>Letzte 4 Wochen</summary><div class="stack" style="gap:16px;margin-top:12px">${gs.map(g => `<div class="vrow"><span>${g.k}</span><div class="vbars">${g.v.map((v, i) => `<i style="height:${Math.max(4, v / mx * 100)}%" class="${i === 3 ? 'now' : ''}"><em class="num">${v}</em></i>`).join('')}</div></div>`).join('')}<div class="vlab"><span></span><div class="vbars lab">${['vor 3 W.', 'vor 2 W.', 'Letzte', 'Diese'].map(x => `<i><em>${x}</em></i>`).join('')}</div></div></div></details>
      <div class="tiny muted" style="text-align:center">${M.fw ? (ownCheck() ? 'Erholung aus deinen Sätzen und Angaben' : 'Erholung aus deinen Sätzen und Formwerk') : 'Erholung geschätzt aus deinen Sätzen'} · ${BodyFig.credit}</div>`;
  }
  // 4.65 (Nutzerwunsch 01.01.): die Bereiche der Einstellungen stehen offen oben im Reiter „Mehr“ (kein Fenster „Einstellungen“ davor)
  function setAreas() {
    const se = settings();
    return {
      training: ['Training', 'Umfang, Muskeln, Zeit, Gewichte'],
      signale: ['Erinnerungen & Signale', se.sound ? 'Töne an' : 'Töne aus'],
      anzeige: ['Anzeige', { dark: 'Dunkel', light: 'Hell', auto: 'Automatisch' }[themeOf()] + ' · Farbe, Kacheln anordnen'],
      daten: ['Profil & Daten', 'Fragebogen, Sicherung, Export']
    };
  }
  function moreView() {
    const row = (a, ic, n, sub, extra) => `<button class="lrow" data-a="${a}" ${extra || ''}><span class="lic">${ic}</span><span class="grow"><b>${n}</b>${sub ? `<em>${sub}</em>` : ''}</span><span class="chev">${I.chev}</span></button>`;
    const SI = { training: I.dumbbell, signale: I.bell, anzeige: I.gear, daten: I.check }, A4 = setAreas(), head = x => `<div class="eyebrow sethead">${x}</div>`;
    return `<div class="topbar"><h1>Mehr</h1></div><div class="stack">
      ${head('Einstellungen')}<div class="card list4 more1">${Object.keys(A4).map(k => row('settings', SI[k], A4[k][0], A4[k][1], `data-sec="${k}"`)).join('')}</div>
      ${head(SOLO ? 'Training & Uhr' : 'Trainer & Werkzeuge')}<div class="card list4 more2">${ownCheck() ? row('qckOpen', I.check, 'Wie geht\'s dir heute?', 'Gefühl, Muskelkater, Schmerz') : ''}${SOLO ? row('trainer', I.user, 'Deine Woche', 'Wie oft du diese Woche trainierst') : row('trainer', I.user, 'Nachricht an den Trainer', 'Wünsche, Fragen, Wochenfrage')}${row('formwerkSheet', I.chart, SOLO ? 'Uhr verbinden' : 'Formwerk', FW.configured() ? 'Verbunden' : SOLO ? 'Garmin – für später, geht auch ohne' : 'Erholung und Schlaf')}${row('tab', I.timer, 'Timer', 'Pause, Intervall, Stoppuhr', 'data-k="timer"')}</div>
      ${head('Hilfe')}<div class="card list4 more3">${row('decOpen', I.note, 'Warum geändert?', 'Protokoll der Anpassungen')}${SOLO ? row('tourOpen', I.info, 'Einführung', 'Alles Schritt für Schritt, auch einzelne Kapitel') : ''}${row('umbau', I.info, 'Was ist wo?', 'Wo du alles findest')}</div>
      <div class="tiny muted" style="text-align:center">Satzwerk ${APP_VERSION} · ersetzt keine ärztliche Beratung<br>${BodyFig.credit}</div></div>`;
  }

  /* iOS-Navigation: Tab-Wechsel weich überblenden, Unterseiten von rechts hereinschieben (vorige Seite gleitet ein Stück mit und dunkelt ab),
     zurück umgekehrt; vom linken Rand wischen zieht die Seite mit dem Finger weg. Fenster gleiten von unten, nach unten ziehen schließt. */
  const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
  // Kopien für Animationen: nicht antippbar, keine doppelten IDs (nur Verläufe behalten ihre ID)
  const inert = c => { c.setAttribute('inert', ''); c.querySelectorAll('[data-a],[data-in],[id]').forEach(x => { x.removeAttribute('data-a'); x.removeAttribute('data-in'); if (x.id && x.tagName.toLowerCase() !== 'lineargradient') x.removeAttribute('id'); }); return c; };
  const motionOk = () => !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) && typeof Element !== 'undefined' && Element.prototype.animate;
  const Nav = {
    key: null, dep: 0, drag: null,
    cur() { if (!P() || !P().plan) return { k: 'welcome', d: 0 }; const t = st.tab; const d = (t === 'plan' && (st.planDay || st.draft || st.planSee)) || t === 'timer' || (t === 'fortschritt' && PSUB[st.progSeg]) ? (t === 'plan' && st.planDay && st.planSee ? 2 : 1) : 0; return { k: t + '|' + (t === 'plan' ? st.planDay || (st.draft ? 'draft' : st.planSee) || '' : t === 'fortschritt' ? st.progSeg || '' : ''), d, t }; },
    before() {
      const c = this.cur(); const prev = this.key; this.key = c.k; const pd = this.dep; this.dep = c.d;
      if (prev == null || prev === c.k || !motionOk()) return null;
      const pt = prev.split('|')[0]; let kind = c.d > pd ? 'push' : c.d < pd ? 'pop' : (pt === c.t ? 'none' : 'fade');
      if (this.drag === 'done') { kind = 'popd'; this.drag = null; }
      if (kind === 'none') return null;
      if (kind === 'fade') return { kind };
      const app = $('#app'); const g = document.createElement('div'); g.className = 'navghost'; g.setAttribute('aria-hidden', 'true');
      const inner = inert(app.cloneNode(true)); inner.removeAttribute('id'); inner.style.transform = `translateY(${-window.scrollY}px)`; g.appendChild(inner);
      return { kind, g };
    },
    after(n) {
      if (!n) return; const app = $('#app'); const g = n.g; const T = { duration: 460, easing: EASE };
      // 4.28: beim Tab-Wechsel nur die neue Seite einblenden – alte und neue Schrift lagen sonst übereinander; der Schalter Plan/Analyse bleibt stehen
      if (n.kind === 'fade') { for (const c of app.children) if (!c.classList.contains('trainseg')) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); return; }
      document.body.appendChild(g);
      const done = a => a.finished.then(() => g.remove(), () => g.remove());
      if (n.kind === 'push') {
        g.style.zIndex = 1; app.classList.add('navtop');
        const a = app.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], T); a.finished.then(() => app.classList.remove('navtop'), () => {});
        done(g.animate([{ transform: 'translateX(0)', filter: 'brightness(1)' }, { transform: 'translateX(-30%)', filter: 'brightness(.6)' }], T)); return;
      }
      // pop (Knopf) oder popd (nach dem Wischen: alte Seite ist schon weg)
      g.style.zIndex = 4; g.classList.add('shadowed');
      app.animate([{ transform: 'translateX(-30%)', filter: 'brightness(.6)' }, { transform: 'translateX(0)', filter: 'brightness(1)' }], n.kind === 'popd' ? { duration: 300, easing: EASE } : T);
      if (n.kind === 'popd') { g.remove(); return; }
      done(g.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }], T));
    },
    canDrag() { return !st.sheet && !st.ov && !lp && this.cur().d === 1; },
    move(dx) { const app = $('#app'); app.classList.add('navtop', 'dragging'); app.style.transform = `translateX(${Math.max(0, dx)}px)`; },
    end(dx, v) {
      const app = $('#app'); const W = innerWidth; const go = dx > W * 0.35 || (v > 0.5 && dx > 30);
      const from = `translateX(${Math.max(0, dx)}px)`;
      if (!go) { const a = app.animate([{ transform: from }, { transform: 'translateX(0)' }], { duration: 300, easing: EASE }); app.style.transform = ''; a.finished.then(() => app.classList.remove('navtop', 'dragging'), () => {}); return; }
      const a = app.animate([{ transform: from }, { transform: 'translateX(100%)' }], { duration: Math.max(120, 300 * (1 - dx / W)), easing: 'ease-out', fill: 'forwards' });
      a.finished.then(() => { app.classList.remove('navtop', 'dragging'); app.style.transform = ''; this.drag = 'done'; goBack(); a.cancel(); }, () => {});
    }
  };
  // Fenster (Sheets): von unten hereinfedern, beim Schließen hinausgleiten, am Griff/oben nach unten ziehen schließt
  function sheetIn(el) { if (!motionOk()) return; const s = el.querySelector('.sheet'), sc = el.querySelector('.scrim'); if (!s || !sc) return; s.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: 480, easing: EASE }); sc.animate([{ backgroundColor: 'rgba(0,0,0,0)' }, { backgroundColor: getComputedStyle(sc).backgroundColor }], { duration: 300, easing: 'ease-out' }); }
  function sheetOut(el, from) {
    const sc = el.querySelector('.scrim'); if (!sc || !motionOk()) return; const s = sc.querySelector('.sheet'); const c = inert(sc.cloneNode(true)); c.classList.add('leaving');
    const cs = c.querySelector('.sheet'); if (cs && s) cs.scrollTop = s.scrollTop; document.body.appendChild(c);
    const k = c.querySelector('.sheet'); const T = { duration: 320, easing: EASE, fill: 'forwards' };
    if (k) k.animate([{ transform: `translateY(${from || 0}px)` }, { transform: 'translateY(105%)' }], T);
    c.animate([{ opacity: 1 }, { opacity: 0 }], T).finished.then(() => c.remove(), () => c.remove());
  }
  // Training (Vollbild): von unten herein, beim Minimieren nach unten hinaus
  function ovIn(el) { if (motionOk()) el.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: 500, easing: EASE }); }
  function ovOut(el) {
    if (!motionOk() || !el.firstChild) return; const c = inert(el.cloneNode(true)); c.removeAttribute('id'); c.classList.add('leaving'); c.style.overflow = 'hidden';
    const inner = c.querySelector('.inner'); if (inner) inner.style.transform = `translateY(${-el.scrollTop}px)`;
    document.body.appendChild(c); c.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], { duration: 420, easing: EASE, fill: 'forwards' }).finished.then(() => c.remove(), () => c.remove());
  }

  /* ================= Rendering ================= */

  /* 4.3 (Nutzerwunsch 18.12.): Kacheln selbst anordnen – eine Kachel lange gedrückt halten, dann verschieben.
     Reihenfolge je Seite in settings.tileOrder[seite] (Liste von Schlüsseln); unbekannte/neue Kacheln bleiben an ihrem Platz. */
  const Tiles = (() => {
    const page = () => st.tab + (st.tab === 'fortschritt' ? ':' + (st.progSeg || '') : '');
    const root = () => { const a = $('#app'); return a && [...a.children].find(c => c.classList.contains('stack') && !c.classList.contains('spl')); }; // .spl = Trainings eines Splits, feste Reihenfolge
    const FIX = /(^|\s)(chips|seg|toptabs|topbar|trainseg|homebar|empty)(\s|$)/; // 4.9.5: alles andere verschiebbar (auch Begrüßung)
    const movable = r => [...r.children].filter(c => !FIX.test(c.className) && c.offsetHeight > 0);
    const keysOf = list => {
      const base = list.map(c => { const cls = c.className.toString().split(/\s+/).filter(x => x && !/^(card|stack|section|flat|row|on|open|set|navy|cmp|tdrag)$/.test(x)).join('.').replace('minismall', 'minicard'); const h = c.querySelector('h1,h2,h3'); return [cls, h ? h.textContent.trim().slice(0, 30) : '']; });
      const cnt = {}; base.forEach(([c]) => { cnt[c] = (cnt[c] || 0) + 1; });
      const seen = {}; return base.map(([c, h]) => { let k = (!c || cnt[c] > 1) ? c + '|' + h : c; seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? k + '#' + seen[k] : k; });
    };
    function apply() {
      const r = root(); if (!r) return; const ord = ((settings().tileOrder || {})[page()]) || []; if (!ord.length) return;
      const items = movable(r); const keys = keysOf(items); const pos = k => { const i = ord.indexOf(k); return i < 0 ? 1e6 : i; };
      const idx = items.map((_, i) => i).filter(i => pos(keys[i]) < 1e6); const sorted = idx.slice().sort((a, b) => pos(keys[a]) - pos(keys[b]));
      if (sorted.every((v, i) => v === idx[i])) return;
      // Plätze der bekannten Kacheln neu belegen, alles andere bleibt stehen
      const ph = idx.map(() => document.createComment('')); idx.forEach((slot, n) => items[slot].replaceWith(ph[n]));
      idx.forEach((slot, n) => ph[n].replaceWith(items[sorted[n]])); // nur bekannte Kacheln umstellen, unbekannte bleiben (vorher verschwanden sie)
    }
    function save(r) { const ks = keysOf(movable(r)); const se = P().settings = settings(); se.tileOrder = Object.assign({}, se.tileOrder, { [page()]: ks }); Store.saveProfile(); }
    let drag = null, timer = 0, sup = 0, late = false;
    const clear = () => { clearTimeout(timer); timer = 0; };
    function down(e) {
      if (st.ov || st.sheet || (e.button != null && e.button > 0)) return; const r = root(); if (!r) return;
      let el = e.target; while (el && el.parentNode !== r) el = el.parentNode; if (!el || el.nodeType !== 1 || !movable(r).includes(el)) return;
      if (e.target.closest('input,textarea,select')) return;
      const x0 = e.clientX, y0 = e.clientY; clear();
      timer = setTimeout(() => { timer = 0; start(el, r, x0, y0, e.pointerId); }, 1000);
      const mv = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 12 && !drag) { clear(); off(); } }; const off = () => { removeEventListener('pointermove', mv, true); removeEventListener('pointerup', off, true); removeEventListener('pointercancel', off, true); };
      addEventListener('pointermove', mv, true); addEventListener('pointerup', off, true); addEventListener('pointercancel', off, true);
    }
    function start(el, r, x0, y0, pid) {
      if (!el.isConnected) return; // Seite wurde beim Gedrückthalten neu gebaut
      drag = { el, r, y0, top0: el.getBoundingClientRect().top, y: y0 }; el.classList.add('tdrag'); document.body.classList.add('tiledrag');
      try { el.setPointerCapture && pid != null && el.setPointerCapture(pid); } catch (e) { }
      drag.raf = requestAnimationFrame(function loop() { if (!drag) return; const h = innerHeight; if (drag.y < 110) scrollBy(0, -12); else if (drag.y > h - 130) scrollBy(0, 12); place(); drag.raf = requestAnimationFrame(loop); });
    }
    function place() {
      if (!drag) return; const { el, r } = drag; const sibs = movable(r).filter(c => c !== el); const cy = drag.y;
      for (const c of sibs) { const b = c.getBoundingClientRect(); const mid = b.top + b.height / 2; const before = !!(el.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING);
        if (before && cy > mid && cy < b.bottom + 4) { c.after(el); break; } if (!before && cy < mid && cy > b.top - 4) { c.before(el); break; } }
      el.style.transform = ''; const nowTop = el.getBoundingClientRect().top; el.style.transform = `translateY(${drag.y - drag.y0 + drag.top0 - nowTop}px) scale(1.02)`;
    }
    function move(e) { if (!drag) return; drag.y = e.clientY; e.preventDefault(); }
    function up() { clear(); if (!drag) return; const { el, r } = drag; cancelAnimationFrame(drag.raf); el.style.transform = ''; el.classList.remove('tdrag'); document.body.classList.remove('tiledrag'); drag = null; sup = Date.now(); save(r); if (late) { late = false; render(); } }
    addEventListener('pointerdown', down, true); addEventListener('pointermove', move, { capture: true, passive: false }); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false, capture: true });
    addEventListener('click', e => { if (Date.now() - sup < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
    addEventListener('contextmenu', e => { if (drag || timer) e.preventDefault(); }, true);
    return { apply, busy() { if (drag) late = true; return !!drag; }, reset() { const se = P().settings = settings(); se.tileOrder = {}; Store.saveProfile(); render(); } };
  })();
  function render() {
    if (Tiles.busy()) return; // 4.40: neue Werte mitten im Verschieben brachen das Ziehen ab – neu gebaut wird beim Loslassen
    document.documentElement.dataset.font = 'inter'; // eine Schrift (Inter); alte Schriftwahl wird ignoriert
    const app = $('#app');
    // Bei offenem Training/Fragebogen die Seite dahinter nicht neu bauen (spart Zeit nach jedem Satz)
    if (st.ov) { st.appDirty = true; renderLayer(); return; }
    st.appDirty = false;
    if (!P() || !P().plan) { app.innerHTML = welcomeView(); renderTabs(false); renderLayer(); return; }
    const v = { heute: homeView, plan: planView, uebungen: libView, fortschritt: progView, timer: timerView, mehr: moreView }[st.tab] || homeView;
    const nav = Nav.before();
    app.innerHTML = v(); Tiles.apply();
    renderTabs(true); renderLayer(); Nav.after(nav); planBackSoon();
  }
  function renderTabs(show) {
    let t = $('#tabs');
    if (!show) { if (t) t.remove(); return; }
    if (!t) { t = document.createElement('div'); t.id = 'tabs'; t.className = 'tabs'; document.body.appendChild(t); }
    // 4.0 (Nutzerwunsch 17.12.): Übersicht · Training (Plan + Analyse) · Übungen · Mehr – wie in der Vorlage
    const tabs = [['heute', 'Übersicht', I.home], ['plan', 'Training', I.dumbbell], ['uebungen', 'Übungen', I.book], ['mehr', 'Mehr', I.more]];
    const cur = tabOf(st.tab);
    t.innerHTML = '<nav>' + tabs.map(([k, n, ic]) => `<button data-a="tab" data-k="${k}" aria-label="${n}" ${cur === k ? 'aria-current="page"' : ''}>${ic}<span>${n}</span></button>`).join('') + '</nav>';
  }
  function layerEl(id) { let el = document.getElementById(id); if (!el) { el = document.createElement('div'); el.id = id; $('#layer').appendChild(el); } return el; }
  function renderLayer() { renderOverlay(); renderSheet(); renderRest(); renderToast(); }
  function renderOverlay() {
    const el = layerEl('ov');
    if (!st.ov) { if (el.className === 'overlay') ovOut(el); el.className = ''; el.innerHTML = ''; document.body.style.overflow = ''; return; }
    const wasOv = el.className === 'overlay';
    const html = { workout: workoutView, quiz: quizView, result: resultView }[st.ov.type]();
    const keep = el.scrollTop;
    // 3.27.2 (Nutzerwunsch 24.11.): im Training springt die Seite nie von selbst – schaust du auf die Übungsliste, bleibt sie an derselben Stelle
    const wl = st.ov.type === 'workout' ? el.querySelector('#wList') : null; const wy = wl ? wl.getBoundingClientRect().top : null;
    const fk = st.ov.type === 'workout' ? 'workout' : st.ov.type + (st.ov.i ?? '');
    el.className = 'overlay'; el.innerHTML = '<div class="inner">' + html + '</div>'; el.scrollTop = fk === st.ovKey ? keep : 0; st.ovKey = fk;
    if (fk === 'workout' && wl && wy < innerHeight / 2) { const n = el.querySelector('#wList'); if (n) el.scrollTop += n.getBoundingClientRect().top - wy; }
    if (st.ov.type === 'workout') renderRest();
    if (!wasOv) ovIn(el);
    document.body.style.overflow = 'hidden';
  }
  // Hintergrund sperren, solange ein Fenster offen ist (sonst scrollt iOS die Seite dahinter mit)
  let bgLock = null;
  function lockBg(on) {
    const b = document.body;
    if (on && !bgLock) {
      bgLock = { y: window.scrollY };
      document.documentElement.classList.add('sheet-open');
      Object.assign(b.style, { position: 'fixed', top: -bgLock.y + 'px', left: '0', right: '0', width: '100%' });
    } else if (!on && bgLock) {
      const y = bgLock.y; bgLock = null;
      document.documentElement.classList.remove('sheet-open');
      Object.assign(b.style, { position: '', top: '', left: '', right: '', width: '' });
      window.scrollTo(0, y);
    }
  }
  function renderSheet() {
    const el = layerEl('sh');
    lockBg(!!st.sheet && !!SHEETS[st.sheet.type]);
    if (!st.sheet) { if (el.querySelector('.sheet')) sheetOut(el, st.sheetFrom); st.sheetFrom = 0; el.innerHTML = ''; return; }
    const fn = SHEETS[st.sheet.type]; if (!fn) { st.sheet = null; el.innerHTML = ''; return; }
    const prev = el.querySelector('.sheet'); const keep = prev ? prev.scrollTop : 0;
    el.innerHTML = `<div class="scrim" data-a="scrim"><div class="sheet" role="dialog" aria-modal="true"><div class="sheettop"><div class="grab"></div><button class="sheetx" data-a="closeSheet" aria-label="Schließen">${I.x}</button></div>${fn(st.sheet)}</div></div>`;
    const s = el.querySelector('.sheet'); if (s && st.sheet.keepScroll) s.scrollTop = keep;
    if (!prev) sheetIn(el);
    st.sheet.keepScroll = true;
  }
  function renderSaveErr() {
    const el = layerEl('se');
    el.innerHTML = st.saveErr ? `<div class="saveerr" role="alert"><span>Speichern fehlgeschlagen – bitte jetzt ein Backup sichern.</span><button class="btn sm" data-a="exportData">Backup</button></div>` : '';
  }
  function renderToast() { const el = layerEl('ts'); el.innerHTML = st.toast ? `<div class="toast ${st.ov ? 'top' : ''}" role="status"><span>${esc(st.toast)}</span>${st.toastAct ? `<button class="tbtn" data-a="${st.toastAct.a}">${esc(st.toastAct.l)}</button>` : ''}</div>` : ''; }
  function openSheet(s) { st.sheet = s; renderSheet(); }
  function closeSheet() { if (st.sheet && st.sheet.type === 'umbau') umbauSeen(); st.sheet = null; renderSheet(); planBackSoon(); }

  /* ================= Willkommen ================= */
  function welcomeView() {
    return `<div class="topbar"><h1>Satzwerk</h1></div>
    <div class="stack">
      <div class="card lime rings-bg stack">
        <div class="eyebrow">Dein Trainingsplan · Zuhause & Studio</div>
        <div class="figdark" style="width:46%;align-self:flex-end;margin:-10px -10px -30px 0">${figSVG(D.byId["pullup"], { anim: 2.6 })}</div>
        <h2>Ein Fragebogen, ein Plan, jeder Satz neu berechnet.</h2>
        <p style="margin:0;opacity:.92">Satzwerk wählt Übungen passend zu deiner Ausrüstung (Klimmzugstange, Ringe, Kurzhantel, Seilzug oder Studio) und deinem Können. Nach jedem Satz rechnet der Algorithmus Gewicht, Wiederholungen und Satzanzahl neu aus.</p>
        <button class="btn dark big" data-a="quizStart">Fragebogen starten</button>
        ${SOLO ? '' : '<button class="btn" data-a="quickStart" style="background:rgba(20,20,22,.1);color:var(--on-light)">Mit Beispielprofil ausprobieren</button>'}
        ${SOLO ? '<button class="btn" data-a="restoreOpen">Ich habe schon Daten</button>' : ''}
        <p class="tiny" style="margin:0;opacity:.85">Der Fragebogen dauert etwa 3 Minuten und hat ${E.Q.length} Fragen.</p>
      </div>
      <div class="list">
        ${[['1', 'Fragebogen', 'Ziele, Ausrüstung, Level-Tests, Beschwerden, Erholung'], ['2', 'Plan mit Begründung', 'Jede Übung zeigt, warum sie für dich gewählt wurde'], ['3', 'Training', 'Empfehlung vor jedem Satz, Reserve eintragen, Pausentimer läuft'], ['4', 'Fortschritt', 'Kraftkurven, Rekorde, Sätze pro Muskel und Woche']].map(x => `<div class="li"><span class="plate p-main">${x[0]}</span><div class="grow"><b>${x[1]}</b><div class="small muted">${x[2]}</div></div></div>`).join('')}
      </div>
    </div>`;
  }

  /* ================= Heute ================= */
  // Formwerk meldet müde Muskeln → Vorschlag ohne sie (engine readyDay), Plan bleibt unverändert
  /* 3.23: Tagesanpassung aus Formwerk (/v1/readiness). acc = Set angenommener Änderungen (nur im Modus „bestätigen“). */
  function adjMode() { return (settings().adjMode) || 'confirm'; } // 3.24: „Anpassungen bestätigen“ (Standard) oder „Vollautomatisch“
  function dayAdjust(di, loc, acc, pm, dayNow) {
    const rd = E.splitSore(FW.readyData()); const p = plan(); const d = dayNow || (p && p.days[di]); if (!rd || !d) return null;
    const all = E.adjustDay(d, loc, P(), p, rd, { plans: P().plans, painMode: pm || undefined }); const fix = {}; for (const c of all.changes) if (c.kind === 'swap' || c.kind === 'drop') fix[c.id] = c.to || null; // 4.51: was angezeigt wurde, gilt auch
    const a = acc ? E.adjustDay(d, loc, P(), p, rd, { plans: P().plans, only: acc, painMode: pm || undefined, fix }) : all;
    const g = { brust: 'Brust', lat: 'Latissimus', trapez: 'Trapez', ruecken: 'Rücken', schultern: 'Schultern', bizeps: 'Bizeps', trizeps: 'Trizeps', griff: 'Unterarme', rumpf: 'Rumpf', vorn: 'Beine vorn', hinten: 'Po & Beinbeuger', waden: 'Waden' };
    const parts = []; if (rd.recovery != null) parts.push('Erholung ' + rd.recovery + ' %');
    const so = Object.entries(rd.sore || {}).map(([k, v]) => (g[k] || k) + ' ' + ['', 'leicht', 'mittel', 'stark'][v]); if (so.length) parts.push('Muskelkater ' + so.join(', '));
    { const ps = (rd.pain || []).filter(x => +x.lvl >= 2), pm = (rd.pain || []).filter(x => +x.lvl === 1); if (ps.length) parts.push('Schmerz ' + ps.map(x => x.label).join(', ')); if (pm.length) parts.push('Schmerz leicht ' + pm.map(x => x.label).join(', ')); }
    if (rd.yesterdayBaseball && E.bbHurt(rd)) parts.push('gestern Baseball');
    if (rd.prev) parts.push(ownCheck() ? 'Angaben von gestern' : 'Morgen-Check von gestern');
    if (rd.feel) parts.push(rd.feel5 === 1 ? 'fühlst dich sehr schlapp' : rd.feel5 === 5 ? 'fühlst dich topfit' : ['', 'fühlst dich schlapp', 'Gefühl normal', 'fühlst dich fit'][rd.feel]); if (rd.alc) parts.push('gestern Alkohol'); if (rd.stress) parts.push('viel Stress');
    return { rd, adj: a, all, line: parts.join(' · '), day: Object.assign({}, d, { slots: a.slots }), counts: true };
  }
  // 3.24.2 (Nutzerwunsch 19.11.): Formwerk steht nur noch in der „Nächste Einheit“-Kachel – eine Zeile: wie fit, was es für heute heißt
  function fwBox(di, loc) {
    const d = FW.today(); if (!d || !d.recovery) return '';
    const r = d.recovery, c = d.recommendation || {}; const A = dayAdjust(di, loc, null); const n = A && A.adj.any ? A.adj.changes.length : 0;
    const val = r.building ? 'Basis im Aufbau' : r.score == null ? 'noch keine Werte' : (r.estimated ? '~' : '') + r.score + ' %';
    const free = A && (A.adj.banner || []).find(b => /geht normal/.test(b));
    const sub = n ? n + (n === 1 ? ' Änderung' : ' Änderungen') + ' beim Start' : free ? free : (c.good || []).length && c.level !== 'rest' && c.level !== 'done' ? 'Gut heute: ' + c.good.slice(0, 3).join(', ') : (c.text || '');
    return `<button class="fwbox" data-a="formwerkSheet"><i class="fwdot ${esc(r.color || 'none')}"></i><span class="grow"><b class="ell">Erholung ${esc(val)} · ${esc(c.title || '')}</b><span class="ell">${esc(sub)}</span></span><span class="chev">${I.chev}</span></button>`;
  }
  const M2G = { chest: 'brust', lats: 'lat', upperback: 'trapez', fdelt: 'schultern', sdelt: 'schultern', rdelt: 'schultern', biceps: 'bizeps', triceps: 'trizeps', forearms: 'griff', abs: 'rumpf', obliques: 'rumpf', lowback: 'rumpf', quads: 'vorn', hams: 'hinten', glutes: 'hinten', calves: 'waden' };
  /* Satz-Vorschläge: Wochenvolumen je Muskel (diese Woche schon + heute + noch offene Einheiten des Plans) gegen das Ziel (`volTargets`).
     Zu wenig (≥ 2 unter Ziel, Muskel nicht wund) → +1 Satz, deutlich zu viel (≥ 3 drüber) → −1 Satz. Höchstens 4, je Übung eine. */
  function ssPairs(slots, loc, min) { // min: „Minimum“ – dort steht oft ein Dropsatz-Platz, der als Supersatz 2 normale Sätze bekommt
   
    const ok = slots.filter(sl => ['sec', 'iso', 'core'].includes(sl.r) && !sl.ss && getEx(sl.ex[loc]) && getEx(sl.ex[loc]).role !== 'c' && !sl.keep1 && (min || !sl.tech)); const used = new Set(); const out = []; // schwere Mehrgelenksübungen nie im Supersatz (Kraft geht vor)
    const grp = sl => new Set(getEx(sl.ex[loc]).prim.map(m => M2G[m]).filter(Boolean));
    for (const a of ok) { if (used.has(a.id) || out.length >= 3) continue; const ga = grp(a);
      const b = ok.find(x => x !== a && !used.has(x.id) && ![...grp(x)].some(g => ga.has(g)) && !(ga.has('vorn') && grp(x).has('hinten')) && !(ga.has('hinten') && grp(x).has('vorn')));
      if (b) { used.add(a.id); used.add(b.id); out.push([a, b]); } }
    return out;
  }
  // Tage der nächsten n Einheiten nach Tag di (Plan-Reihenfolge, Tage ohne Grund-/Ergänzungsübung übersprungen, wiederholt sich bei kurzen Plänen)
  function weekSeq(di, n) {
    const p = plan(); if (!p || !p.days.length || !(n > 0)) return []; const strong = d => d.slots.some(sl => (sl.r === 'main' || sl.r === 'sec') && Object.values(sl.ex || {}).some(Boolean));
    const on = p.days.map((d, i) => i).filter(i => !p.days[i].off); const ok = on.filter(i => usesToggles(p) || strong(p.days[i])); const pool = ok.length ? ok : on.length ? on : p.days.map((d, i) => i); const out = []; let k = pool.findIndex(i => i > di); if (k < 0) k = 0;
    for (let i = 0; i < n; i++) out.push(pool[(k + i) % pool.length]); return out;
  }
  // 3.42 (Nutzerwunsch 10.12.): Wochenfrage des Trainers – Antwort steuert Sätze je Einheit (E.freqOf/volTargets) und welche Tage diese Woche drankommen
  function weekCard() {
    const pr = P(); const p = plan(); if (!pr || !p) return ''; const asked = weekAsked(); const n = asked ? +pr.weekN.n : 0;
    const chips = `<div class="seg">${[1, 2, 3, 4].map(v => `<button data-a="weekN" data-v="${v}" aria-pressed="${n === v}">${v}×</button>`).join('')}</div>`;
    let info = '<div class="tiny muted">Danach richte ich Sätze und Einheiten dieser Woche aus.</div>';
    if (asked) { const sow = E.todayISO(E.startOfWeek()); const done = st.workouts.filter(w => w.date >= sow).length; const left = Math.max(0, n - done);
      const ni = nextDayIdx(); const seq = left ? [ni].concat(weekSeq(ni, left - 1)) : []; const T = E.volTargets(pr, p); const v = Object.values(T).filter(x => x > 0); const avg = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0;
      info = `<div class="tiny muted">${left ? 'Noch ' + left + (left === 1 ? ' Einheit: ' : ' Einheiten: ') + esc(seq.map(i => p.days[i].name).join(' · ')) + '. ' : 'Diese Woche ist geschafft – gut erholen. '}Je Muskel ≈ ${avg} Sätze pro Woche${E.effortOf(pr) === 'eff' ? ' (80/20)' : ''}, ≈ ${Math.max(1, Math.round(avg / n))} pro Einheit.</div>`; }
    const lite = `<button class="chip ${weekLite() ? 'on' : ''}" data-a="weekLite" aria-pressed="${weekLite()}" style="align-self:flex-start">Wenig Zeit diese Woche</button>${weekLite() ? '<div class="tiny muted">Diese Woche gilt 80/20: je Muskel ≈ 10 Sätze, jede Einheit startet als „Knapp“. Für ganz kurze Tage „Minimum“ wählen (≈ 30–40 min, hält Muskeln und Kraft).</div>' : ''}`;
    return `<div class="card flat stack" style="gap:8px;border:1px solid var(--accent)"><b>${asked ? 'Deine Woche' : 'Wie oft kannst du diese Woche trainieren?'}</b>${chips}${info}${lite}</div>`;
  }
  const weekLite = () => { const w = P() && P().weekN; return !!(w && w.lite && w.wk === E.todayISO(E.startOfWeek())); };
  const weekAsked = () => { const w = P() && P().weekN; return !!(w && w.wk === E.todayISO(E.startOfWeek()) && +w.n > 0); };
  // 4.55: ein Tipp im Startfenster statt Menü – gilt nur für diese Woche
  const weekDoneN = () => { const sow = E.todayISO(E.startOfWeek()), t = E.todayISO(); return st.workouts.filter(w => w.date >= sow && w.date < t).length; };
  function weekMoreRow() {
    const m = E.weekMore(P().weekN, weekDoneN(), E.todayISO()); if (!m) return ''; const on = m === 'on';
    return `<button class="li accrow" data-a="weekMore" aria-pressed="${on}"><span class="accbox">${on ? I.check : ''}</span><div class="grow"><div class="small" style="font-weight:700">Diese Woche kommt noch eins</div><div class="tiny muted">${on ? 'Die Sätze sind auf heute und das nächste Mal verteilt.' : 'Antippen, wenn du nach heute nochmal gehst.'}</div></div></button>`;
  }
  // 4.45 (Nutzer 26.12.: „zeitlich bedingt abgelehnt“): ein Nein gilt 14 Tage und nur im selben Plan (Schlüssel muskel@planId); ältere Einträge ohne Plan zählen nicht für Splits
  const addNein = (m, p) => { const n = P().addNo || {}, t = E.todayISO(); return n[m + '@' + p.id] > t || (!(p.sp > 1) && n[m] > t); };
  function setSuggestions(day, di, loc, rd) {
    const pmS = E.prioMuscles(P()), lmS = E.lowMuscles(P());
    const more = E.weekMore(P().weekN, weekDoneN(), E.todayISO()) === 'on'; // 4.55: es kommt noch ein Training – heute keine zusätzliche Frage nach einer neuen Übung
    const p = plan(); if (!p) return []; const T = E.volTargets(P(), p, false, day); const sowIso = E.todayISO(E.startOfWeek());
    const wk = E.weeklyMuscleSets(allW(), sowIso);
    const doneIds = new Set(st.workouts.filter(w => w.date >= sowIso && (!w.planId || w.planId === p.id)).map(w => w.dayId).filter(Boolean));
    const vol = E.planVolume(p, P(), loc); const rest = {}; const f1 = E.freqOf(P()) === 1;
    // 3.42: restliche Einheiten dieser Woche = Häufigkeit (Wochenfrage/Einstellung/erkannt) − schon trainiert − heute; welche Tage, folgt der Plan-Reihenfolge
    if (!f1) for (const j of weekSeq(di, Math.max(0, E.freqOf(P()) - st.workouts.filter(w => w.date >= sowIso && w.date < E.todayISO()).length - 1))) for (const m in vol.perDay[j]) rest[m] = (rest[m] || 0) + vol.perDay[j][m];
    const slots = day.slots.filter(sl => sl.ex[loc] && getEx(sl.ex[loc])); const sess = {};
    for (const sl of slots) { const ex = getEx(sl.ex[loc]); if (ex.role === 's' || ex.role === 'x') continue; for (const m of ex.prim) sess[m] = (sess[m] || 0) + sl.sets; for (const m of ex.sec || []) sess[m] = (sess[m] || 0) + sl.sets * 0.5; }
    const sore = (rd && rd.sore) || {}; const out = []; const usedSlot = new Set(); const painInj = new Set(((rd && rd.pain) || []).filter(x => +x.lvl >= 1).map(x => x.inj).filter(Boolean));
    // 3.43 (Trainingslehre, Remmert/Pelland 2025): je Einheit höchstens ≈ 11 anteilige Sätze je Muskel (Hauptmuskel 1, mitbeteiligt ½) – darüber kaum Nutzen; Vorschläge zusammen höchstens 5 Zusatzsätze
    const addM = {}; let plusN = 0; const room = (ex, d) => plusN + d <= 5 && ex.prim.every(m => (sess[m] || 0) + (addM[m] || 0) + d <= 11) && (ex.sec || []).every(m => (sess[m] || 0) + (addM[m] || 0) + d / 2 <= 11);
    const take = (ex, d) => { plusN += d; for (const m of ex.prim) addM[m] = (addM[m] || 0) + d; for (const m of ex.sec || []) addM[m] = (addM[m] || 0) + d / 2; };
    const cap = sl => (sl.r === 'main' || sl.r === 'sec' ? 5 : 4);
    const order = Object.keys(T).filter(m => T[m] > 0).map(m => ({ m, gap: T[m] - ((wk[m] || 0) + (sess[m] || 0) + (rest[m] || 0)) })).sort((a, b) => (lmS.has(a.m) - lmS.has(b.m)) || ((pmS.has(b.m) && b.gap > 0) - (pmS.has(a.m) && a.gap > 0)) || Math.abs(b.gap) - Math.abs(a.gap)); /* 3.68: priorisierte Muskeln mit Lücke zuerst · 4.51: „Wenig“ zuletzt und nur, wenn sonst keinem Muskel etwas fehlt (sonst gingen Zusatzsätze an den Beinbeuger) */ const lowWait = order.some(o => !lmS.has(o.m) && o.gap >= 2);
    const dlW = E.weekInfo(p, P()).deload; const weak = !!(rd && (rd.color === 'red' || rd.sick || rd.feel === 1)); /* 4.51: schlapp, krank oder Erholung rot → keine zusätzlichen Sätze oder Übungen (vorher: überall −1 Satz und gleichzeitig „+1 Satz“) */ for (const { m, gap } of order) {
      if (dlW || out.length >= 4) break; const g = M2G[m]; /* 4.40: leichtere Woche = Absicht, keine Satz-Vorschläge */
      const c = slots.filter(sl => getEx(sl.ex[loc]).prim.includes(m) && !usedSlot.has(sl.id)); const calm = x => !E.soreLvl(getEx(x.ex[loc]), sore).lvl && !E.painOf(getEx(x.ex[loc])).some(i => painInj.has(i)); // 4.51: kein „+1 Satz“, wenn die Übung heute wegen Muskelkater/Schmerz gekürzt ist
      const proj = Math.round((wk[m] || 0) + (sess[m] || 0) + (rest[m] || 0));
      if (gap >= 2 && !weak && !(lowWait && lmS.has(m)) && !day._re && !day._min && !(sore[g] >= 1)) { const sl = c.filter(x => calm(x) && x.sets < cap(x) && room(getEx(x.ex[loc]), 1)).sort((a, b) => (a.r === 'main') - (b.r === 'main') || a.sets - b.sets)[0]; if (sl) { usedSlot.add(sl.id); const dl = gap >= 4 && sl.sets + 2 <= cap(sl) && room(getEx(sl.ex[loc]), 2) ? 2 : 1; take(getEx(sl.ex[loc]), dl); out.push({ id: 'sg:' + sl.id + ':+' + dl, r: proj / T[m], slotId: sl.id, delta: dl, text: '+' + dl + (dl > 1 ? ' Sätze ' : ' Satz ') + getEx(sl.ex[loc]).name, why: D.MUSCLES[m] + ': Woche erst ≈ ' + proj + ' von ' + T[m] + ' Sätzen' }); } }
      else if (gap <= -3) { const sl = c.filter(x => x.sets > 2 && !platKeep().has(x.id)).sort((a, b) => b.sets - a.sets || (b.r === 'iso') - (a.r === 'iso'))[0]; if (sl) { usedSlot.add(sl.id); out.push({ id: 'sg:' + sl.id + ':-1', slotId: sl.id, delta: -1, text: '−1 Satz ' + getEx(sl.ex[loc]).name, why: D.MUSCLES[m] + ': Woche schon ≈ ' + proj + ' von ' + T[m] + ' Sätzen' }); } }
    }
    // 3.28 (Nutzerwunsch 24.11.): Dropsatz / Myo-Reps nur bei Isolation/Rumpf, wenn ein Muskel klar unter Ziel ist (≥ 3 Sätze),
    // Erholung gut (nicht gelb/rot), kein Muskelkater/Schmerz dort, keine leichtere Woche – höchstens 2, zählt als 1,5 Sätze
    const wi = E.weekInfo(p, P()); const bad = rd && (rd.color === 'red' || rd.color === 'yellow' || rd.sick || rd.feel === 1);
    let nt = 0;
    if (!wi.deload && !bad && !day._re && !day._min) for (const { m } of order) {
      if (nt >= 2) break; const g = M2G[m]; if (sore[g] >= 1 || lmS.has(m)) continue;
      const plus = out.filter(x => x.delta > 0 && getEx(slots.find(q => q.id === x.slotId).ex[loc]).prim.includes(m)).length;
      const gap = T[m] - ((wk[m] || 0) + (sess[m] || 0) + (rest[m] || 0)) - plus; if (gap < 3) continue;
      const sl = slots.find(x => x.r === 'iso' && getEx(x.ex[loc]).role === 'i' && getEx(x.ex[loc]).pat !== 'scap' && getEx(x.ex[loc]).prim.includes(m) && !out.some(o => o.tech && o.slotId === x.id) && !E.painOf(getEx(x.ex[loc])).some(i => painInj.has(i)));
      if (!sl) continue; const ex = getEx(sl.ex[loc]); const tech = ex.kind === 'load' ? 'drop' : 'myo';
      out.push({ id: 'dp:' + sl.id, slotId: sl.id, tech, text: (tech === 'drop' ? 'Dropsatz: ' : 'Myo-Reps: ') + ex.name, why: D.MUSCLES[m] + ': Woche ≈ ' + Math.round(gap) + ' Sätze unter Ziel – letzter Satz zählt dann 1,5' }); nt++;
    }
    // 3.40 (Nutzerwunsch 07.12.): Zug zu Druck ausgeglichen halten (Schultern, Baseball) – deutlich mehr Druck als Zug in dieser Woche → +1 Satz Zug heute
    { const sum = ms => ms.reduce((t, m) => t + (wk[m] || 0) + (sess[m] || 0) + (rest[m] || 0), 0); const push = sum(['chest', 'fdelt', 'triceps']), pull = sum(['lats', 'upperback', 'rdelt', 'biceps']);
      if (push >= 6 && pull < push * 0.8 && !dlW && !day._re && !day._min && !weak) {
        const sl = slots.filter(x => !usedSlot.has(x.id) && x.sets < cap(x) && room(getEx(x.ex[loc]), 1) && getEx(x.ex[loc]).prim.some(m => ['lats', 'upperback', 'rdelt'].includes(m)) && !E.soreLvl(getEx(x.ex[loc]), sore).lvl && !E.painOf(getEx(x.ex[loc])).some(i => painInj.has(i))).sort((a, b) => (a.r === 'main') - (b.r === 'main') || a.sets - b.sets)[0];
        if (sl) { usedSlot.add(sl.id); take(getEx(sl.ex[loc]), 1); out.push({ id: 'sg:' + sl.id + ':+1z', slotId: sl.id, delta: 1, text: '+1 Satz ' + getEx(sl.ex[loc]).name, why: 'Zug zu Druck nur ≈ ' + fmt(pull / Math.max(1, push), 1) + ' : 1 – Schultern ausgleichen' }); }
      } }
    // 3.40: Schulterschutz bei Baseball – mindestens 2 Sätze hintere Schulter/Außenrotation pro Woche (Face Pulls, Reverse Fly …)
    if (!SOLO && !day._easy && !dlW && sportDaysEff().length && !weak && !out.some(o => o.add && o.add.m === 'rdelt')) {
      const rd2 = (wk.rdelt || 0) + (sess.rdelt || 0) + (rest.rdelt || 0);
      if (rd2 < 2 && !more && !(sore.schultern >= 1)) { const eq0 = E.locEquip(P(), loc); const fav0 = new Set(P().favs || []); const inDay0 = new Set(slots.map(sl => sl.ex[loc]));
        let c0 = E.allExercises(P()).filter(x => x.prim.includes('rdelt') && (x.role === 'i' || x.role === 'c') && x.kind !== 'int' && E.available(x, eq0) && !inDay0.has(x.id) && !E.painOf(x).some(i => painInj.has(i) || i === 'shoulder' && sore.schultern)).sort((a, b) => (fav0.has(b.id) - fav0.has(a.id)) || a.lvl - b.lvl)[0];
        if (c0 && room(c0, 3)) take(c0, 3); else c0 = null; // zählt mit gegen den Deckel (sonst wird die Einheit zu lang)
        if (c0) out.push({ id: 'add:rdelt', add: { m: 'rdelt', exId: c0.id }, text: '+ ' + c0.name + ' (3 Sätze)', why: 'Schulterschutz für Baseball: hintere Schulter diese Woche erst ≈ ' + Math.round(rd2) + ' Sätze' }); } }
    // 3.35: 1× pro Woche → Supersätze aus Übungen, die sich nicht stören (keine Grundübung, verschiedene Muskelgruppen) – spart Pausenzeit
    // 4.52 (Nutzerfreigabe 29.12.): auch bei „Knapp“ und „Minimum“ – immer nur als Frage, nie vorgewählt (nur 3 Langzeitstudien, spürbar anstrengender)
    if (f1 || (day._eff || day._min) && !weak) { const pr = ssPairs(slots, loc, day._min); if (pr.length) { const save = Math.round(pr.reduce((t, [a]) => t + a.sets * Math.max(0, (E.prescription(a, getEx(a.ex[loc]), P(), p).rest || 0) - 15), 0) / 60);
      out.push({ id: 'ssauto', ssAuto: true, pairs: pr.map(([a, b]) => getEx(a.ex[loc]).name.split(' ')[0] + ' + ' + getEx(b.ex[loc]).name.split(' ')[0]).join(', '), text: 'Supersätze bilden (' + pr.map(([a, b]) => getEx(a.ex[loc]).name.split(' ')[0] + ' + ' + getEx(b.ex[loc]).name.split(' ')[0]).join(', ') + ')', why: 'Spart ≈ ' + save + ' min Pause' + (day._eff || day._min ? ' – so bleiben mehr Sätze drin. Etwas anstrengender' : ' – passt mehr Sätze in deine eine Einheit') }); } }
    // 3.31: Muskel mit Ziel, aber in den letzten 21 Tagen 0 Sätze und heute keine Übung dafür → eine kurze Übung für heute vorschlagen (höchstens 1;
    // im Plan landet sie nur über „Speichern & Plan übernehmen“). Muskeln mit Ziel 0 (z. B. Waden) nie.
    const d21 = E.todayISO(new Date(Date.now() - 21 * 864e5)); const w21 = E.weeklyMuscleSets(allW(), d21);
    // 3.43 (Trainingslehre: jeder Muskel braucht genug direkte Sätze pro Woche): auch wenn ein Muskel heute keine eigene Übung hat und die Woche unter der Hälfte des Ziels bleibt
    const exAt = id => { const q = slots.find(z => z.id === id); return q ? getEx(q.ex[loc]) : null; };
    const plusOf = m => out.filter(x => x.delta > 0 && exAt(x.slotId) && exAt(x.slotId).prim.includes(m)).reduce((t, x) => t + x.delta, 0);
    const projM = m => (wk[m] || 0) + (sess[m] || 0) + (rest[m] || 0) + plusOf(m); const direct = m => slots.some(sl => getEx(sl.ex[loc]).prim.includes(m));
    // 4.45: abgelehnter Muskel (addNein) versperrt den anderen nicht mehr die Frage
    const miss = Object.keys(T).filter(m => T[m] > 0 && !addNein(m, p) && !(sore[M2G[m]] >= 1) && !direct(m) && (!(w21[m] > 0) && !(sess[m] > 0) || projM(m) < T[m] * 0.5)).sort((a, b) => (projM(a) / T[a] + (a === 'abs' ? 0.5 : 0)) - (projM(b) / T[b] + (b === 'abs' ? 0.5 : 0))); // Bauch bekommt von Grundübungen viel mit → große Muskeln zuerst
    if (miss.length && !more && !dlW && !day._re && !day._min && !weak) {
      const eq = E.locEquip(P(), loc); const favs = new Set(P().favs || []); const known = new Set(st.workouts.flatMap(w => (w.exercises || []).map(e => e.exId)));
      const inDay = new Set(slots.map(sl => sl.ex[loc]));
      for (const m of miss) {
        const c = E.allExercises(P()).filter(x => x.prim.includes(m) && (x.role === 'i' || x.role === 'k') && x.pat !== 'scap' /* 4.58: nur als Zusatz nach dem Rudern (askKelso) */ && x.kind !== 'int' && E.available(x, eq) && !inDay.has(x.id) && !E.painOf(x).some(i => painInj.has(i)))
          .sort((a, b) => (favs.has(b.id) - favs.has(a.id)) || (known.has(b.id) - known.has(a.id)) || (a.lvl - b.lvl))[0];
        if (c && !room(c, 3)) continue;
        if (c) { take(c, 3); out.push({ id: 'add:' + m, r: projM(m) / T[m], add: { m, exId: c.id }, text: '+ ' + c.name + ' (3 Sätze)', why: D.MUSCLES[m] + (w21[m] > 0 ? ': Woche erst ≈ ' + Math.round(projM(m)) + ' von ' + T[m] + ' Sätzen, heute keine eigene Übung' : ': seit 3 Wochen kein Satz') + ' – kurze Übung am Ende' }); break; }
      }
    }
    return out;
  }
  // Alles fürs Startfenster: Tagesanpassung → bestätigte Vorschläge → eigene Satz-Änderungen → Zeit (kürzer/länger)
  /* 4.17 (Nutzerwunsch 21.12.): Übungen werden nie ohne Frage getauscht – auch nicht bei „Vollautomatisch“. Tausche aus dem Lernen liegen in profile.swapAsk und werden beim nächsten Trainingsstart gefragt;
     Tausche wegen Schmerz/Muskelkater/Baseball ebenso (s.sw bzw. s.pm), nichts vorausgewählt. */
  const swapKey = q => q.slotId + '@' + q.loc;
  function queueSwap(planId, dayId, slotId, loc, from, to, why) {
    const pr = P(); if (!pr || !from || !to || from === to || ((pr.swapNo || {})[slotId + '@' + loc]) === to) return false;
    pr.swapAsk = (pr.swapAsk || []).filter(q => !(q.planId === planId && q.slotId === slotId && q.loc === loc)).concat(Object.assign({ planId, dayId, slotId, loc, from, to, d: E.todayISO() }, why ? { why } : {})); return true;
  }
  // 4.18 (Nutzerwunsch 22.12.): auch Dazunehmen und Streichen nur mit Ja – gemerkt in profile.exAsk, gefragt beim nächsten Trainingsstart; abgelehnt in profile.exNo
  const exKey = q => q.kind + ':' + q.dayId + ':' + q.loc + ':' + q.exId;
  function queueEx(q) {
    const pr = P(); if (!pr || !q.exId || (pr.exNo || {})[exKey(q)]) return false;
    pr.exAsk = (pr.exAsk || []).filter(x => !(x.planId === q.planId && x.kind === q.kind && (q.kind === 'add' || x.slotId === q.slotId))).concat(Object.assign({ d: E.todayISO() }, q)); return true;
  }
  // 4.45 (Nutzerwunsch 26.12.: neue Übungen „immer vorm Start ins Training“ fragen): Training eines Splits ohne eigene Trizepsübung → Frage im Startfenster (Ja = steht danach im Plan)
  const isTri = q => { const e = getEx(q.exId); return !!e && e.role === 'i' && e.prim[0] === 'triceps'; };
  // 4.56.1: eine andere vorgemerkte neue Übung verdrängt den Trizeps nicht mehr (je Plan nur eine Frage, queueEx ersetzt sie; das Wochen-Lernen schlägt sie später wieder vor)
  function askTriceps(p, di, loc) {
    const d = p.days[di]; if (!(p.sp > 1) || !d || ((P().exAsk) || []).some(x => x.planId === p.id && x.kind === 'add' && isTri(x))) return;
    const x = E.addTriceps(p, P(), loc).find(t => t.di === di); if (x) queueEx({ kind: 'add', planId: p.id, dayId: d.id, loc, exId: x.ex.id, slotId: x.slot.id, slot: x.slot, why: 'bisher keine eigene Trizepsübung' });
  }
  function exPending(p, day, loc) {
    return ((P() || {}).exAsk || []).filter(q => q.planId === p.id && q.dayId === day.id && q.loc === loc && getEx(q.exId) && !getEx(q.exId).hidden && (q.kind === 'add' ? !day.slots.some(sl => sl.ex[loc] === q.exId) : day.slots.some(sl => sl.id === q.slotId && sl.ex[loc] === q.exId)));
  }
  // 4.57: was er selbst gestrichen oder weggetauscht hat, schlägt das Wochen-Lernen für dieses Training nicht wieder als neu vor
  const noAgain = (q, exId) => { const pr = P(); pr.exNo = Object.assign({}, pr.exNo, { [exKey({ kind: 'add', dayId: q.dayId, loc: q.loc, exId })]: E.todayISO() }); };
  function swapPending(p, day, loc) {
    return ((P() || {}).swapAsk || []).filter(q => q.planId === p.id && q.dayId === day.id && q.loc === loc && getEx(q.to) && !getEx(q.to).hidden && day.slots.some(sl => sl.id === q.slotId && sl.ex[loc] === q.from) && !day.slots.some(sl => sl.ex[loc] === q.to));
  }
  /* Reihenfolge im Training (3.39/3.67): Skill → schwere Übungen (priorisierte Muskeln zuerst, „Wenig“ zuletzt) → Isolation (priorisiert zuerst) → Rumpf; innerhalb der Gruppe gilt die Reihenfolge des Plans.
     4.57 (Nutzerwunsch 30.12.): EINE Rechnung für Training UND alle Listen im Plan – vorher zeigte der Plan die Reihenfolge, in der die Übungen dazukamen. */
  function ordSlots(slots, loc) {
    const ORD = { skill: 0, main: 1, sec: 2, iso: 3, core: 4, cond: 5 }; const pm = E.prioMuscles(P()), lm = E.lowMuscles(P());
    const isP = sl => { const ex = getEx(sl.ex[loc]); return ex && pm.has(ex.prim[0]) ? 0 : ex && lm.has(ex.prim[0]) ? 2 : 1; };
    const role = sl => E.slotRole(sl, getEx(sl.ex[loc])) || sl.r; const grp = r => r === 'skill' ? 0 : (r === 'main' || r === 'sec') ? 1 : r === 'iso' ? 2 : 3;
    return slots.map((sl, i) => ({ sl, i, g: grp(role(sl)), p: isP(sl), k: ORD[role(sl)] ?? 3 })).sort((a, b) => a.g - b.g || a.p - b.p || a.k - b.k || a.i - b.i).map(x => x.sl).reduce((L, sl, i, all) => { // 4.58 (Nutzerwunsch 31.12.): Kelso Shrugs als Zusatz direkt nach dem Rudern an derselben Maschine – kein Gerätewechsel
      if (padRow(sl, all, loc)) return L; L.push(sl); for (const x of all) if (padRow(x, all, loc) === sl) L.push(x); return L; }, []);
  }
  // Rudern mit Brustpolster am selben Gerät, an das eine Schulterblatt-Übung (scap) angehängt wird; null = steht normal bei den kleinen Übungen
  function padRow(sl, all, loc) {
    const ex = getEx(sl.ex[loc]); if (!ex || ex.pat !== 'scap' || sl.ss) return null; const key = ex.eq.filter(q => q !== 'bench');
    return all.find(o => { const e = o !== sl && getEx(o.ex[loc]); return e && !o.ss && e.pat === 'hpull' && e.role === 'c' && key.every(q => e.eq.includes(q)); }) || null;
  }
  // Frage im Startfenster (nie von selbst im Plan): Kelso Shrugs als Lieblingsübung → 2 Sätze direkt nach dem Rudern mit Brustpolster. Nein = für dieses Training nicht wieder
  // 4.59 (Nutzerwunsch 31.12.): im Wechsel – nach Rudern mit Brustpolster an der Maschine, nach dem Kabelrudern am Kabel mit breiter Stange
  function askKelso(p, di, loc) { for (const id of ['kelso-shrug', 'kelso-shrug-cable']) if (askKelso1(p, di, loc, id)) return; }
  function askKelso1(p, di, loc, id) {
    const pr = P(), d = p.days[di], cable = id === 'kelso-shrug-cable'; if (SOLO || !d || !(pr.favs || []).some(f => f === 'kelso-shrug' || f === id) || E.skipMuscles(pr).has('upperback') || E.lowMuscles(pr).has('upperback')) return;
    const q = { kind: 'add', planId: p.id, dayId: d.id, loc, exId: id, why: cable ? 'direkt nach dem Rudern, am selben Kabelzug mit breiter Stange' : 'direkt nach dem Rudern, gleiche Maschine' };
    if ((pr.exNo || {})[exKey(q)] || (pr.exAsk || []).some(x => x.planId === p.id && exKey(x) === exKey(q)) || d.slots.some(sl => (getEx(sl.ex[loc]) || {}).pat === 'scap')) return;
    const slot = { id: 's' + uid(), p: ['scap'], r: 'iso', sets: 2, rest: E.defaultRest('iso', p.goal), rr: null, ex: { [loc]: id }, why: { [loc]: ['deine Lieblingsübung, direkt nach dem Rudern'] }, locked: { [loc]: true } };
    if (!padRow(slot, d.slots, loc)) return; pr.exAsk = (pr.exAsk || []).concat(Object.assign({ d: E.todayISO(), slotId: slot.id, slot }, q)); return true; // andere vorgemerkte Fragen bleiben stehen
  }
  const ordShown = (d, loc) => ordSlots(d.slots.filter(sl => sl.ex[loc]), loc); // Übungen dieses Orts, so sortiert wie im Training
  // Übung in der gezeigten Liste verschieben; Plätze, die nur für den anderen Ort gelten, bleiben stehen. false = die App sortiert es wieder zurück (schwere Übungen zuerst)
  function ordMove(d, loc, from, to) {
    const L = ordShown(d, loc), was = L.map(sl => sl.id).join(); if (from < 0 || to < 0 || from >= L.length || to >= L.length || from === to) return false;
    const [m] = L.splice(from, 1), dir = to > from ? 1 : -1; const same = () => ordSlots(L, loc).map(sl => sl.id).join() === was;
    L.splice(to, 0, m); while (same()) { to += dir; if (to < 0 || to > L.length - 1) return false; L.splice(L.indexOf(m), 1); L.splice(to, 0, m); } // 4.58: über ein angehängtes Paar (Rudern + Kelso Shrugs) hinweg
    L.splice(0, L.length, ...ordSlots(L, loc));
    let k = 0; d.slots = d.slots.map(sl => sl.ex[loc] ? L[k++] : sl); return true;
  }
  const ssNextP = (d, sl, loc) => { const L = ordShown(d, loc), i = L.indexOf(sl); return i < 0 ? null : L[i + 1] || null; };
  const ORD_NO = 'Bleibt so: erst schwere Übungen, dann kleine – priorisierte Muskeln zuerst';
  function tpItems(tp, p) { const ra = P().restAdj || {}; // Übungsliste aus E.timePlan mit echten Sätzen und Pausen
    return tp.items.map(it => { const pr = it.slot ? E.prescription(it.slot, it.ex, P(), p) : null;
      return { slotId: it.slot ? it.slot.id : null, ex: it.ex, sets: it.spec ? it.sets : it.one || (it.slot && it.slot.keep1) ? 1 : pr.sets + (it.boost || 0), rr: pr ? pr.rr : (it.ex.rr || [8, 12]), rest: capRest((it.spec ? it.rest : Math.max(30, Math.round(pr.rest * it.factor / 5) * 5)) + ((ra[it.ex.id] || {}).s || 0), it.slot, it.role), role: it.role, tech: it.slot && it.slot.keep1 ? it.slot.tech : undefined, restCut: !it.spec && it.factor < 1 || undefined, adj: it.slot ? (it.slot._adj || []) : [] }; }); }
  const noSs = sg => sg && Object.fromEntries(Object.entries(sg).filter(([k]) => k !== 'ssauto')); // Vergleich mit dem längeren Knopf ohne Supersätze – die gesparte Zeit gehört den Sätzen
  /* 4.53 (Nutzerfreigabe 29.12., nur für ihn): erstes Training nach ≥ 14 Tagen ohne Training (oder ≥ 28 Tagen an diesem Ort) – Reserve 3 und keine neue Übung, weil der Schutz vor Muskelkater nachlässt. Liefert die Tage, sonst 0. */
  function pauseEasy(loc) {
    if (SOLO || !P() || (P().settings || {}).noReentry || !st.workouts.length) return 0; const ds = f => { const l = st.workouts.reduce((m, w) => f(w) && w.date > m ? w.date : m, ''); return l ? Math.round((Date.now() - new Date(l + 'T12:00:00').getTime()) / 864e5) : 999; };
    const a = ds(() => true), b = ds(w => w.loc === loc); return a >= 14 ? a : b >= 28 ? b : 0;
  }
  function startCalc(s) {
    const p = plan(); const loc = s.l; const easy = pauseEasy(loc); /* neue Übungen bleiben vorgemerkt und werden beim nächsten Mal gefragt */ const ask = easy ? [] : swapPending(p, p.days[s.d], loc); const sw = s.sw || {};
    const yesLearn = q => !!(s.swAll || sw['lrn:' + swapKey(q)] === true);
    const base = Object.assign({}, p.days[s.d], { slots: p.days[s.d].slots.map(sl => { const q = ask.find(x => x.slotId === sl.id); return q && yesLearn(q) ? Object.assign({}, sl, { ex: Object.assign({}, sl.ex, { [loc]: q.to }) }) : sl; }) });
    const askEx = exPending(p, p.days[s.d], loc).filter(q => !(easy && q.kind === 'add')); const yesEx = q => !!(s.swAll || sw['ex:' + exKey(q)] === true);
    for (const q of askEx) if (yesEx(q)) base.slots = q.kind === 'add' ? base.slots.concat([q.slot]) : base.slots.filter(sl => sl.id !== q.slotId);
    let A = dayAdjust(s.d, loc, s.acc || null, s.pm || null, base);
    const swaps = ask.map(q => ({ id: 'lrn:' + swapKey(q), text: getEx(q.from).name + ' → ' + getEx(q.to).name + ': ' + (q.why || 'passt besser, weil es stillsteht'), answered: s.swAll || ('lrn:' + swapKey(q)) in sw, yes: yesLearn(q), learn: q }));
    for (const q of askEx) swaps.push({ id: 'ex:' + exKey(q), text: q.kind === 'add' ? 'Neu dazu: ' + getEx(q.exId).name + ' (' + q.slot.sets + ' Sätze)' + (q.why ? ' – ' + q.why : '') : 'Streichen: ' + getEx(q.exId).name + ' – ' + (q.why || 'der Muskel ist auch anders abgedeckt'), labels: q.kind === 'add' ? ['Nein', 'Hinzufügen'] : ['Behalten', 'Streichen'], answered: s.swAll || ('ex:' + exKey(q)) in sw, yes: yesEx(q), exAsk: q });
    const adjSw = A ? A.all.changes.filter(c => c.kind === 'swap') : [];
    if (adjSw.length) {
      const painIds = new Set(A.all.painSlots.map(x => x.slotId));
      for (const c of adjSw) { const slot = c.id.slice(c.id.indexOf(':') + 1); const pm = painIds.has(slot) ? (s.pm || {})[slot] : null;
        swaps.push({ id: c.id, text: c.text, slotId: slot, pain: painIds.has(slot), answered: !!(s.swAll || pm || c.id in sw), yes: !!(s.swAll || (pm ? pm === 'swap' : sw[c.id])) }); }
      const ids = new Set(adjSw.map(c => c.id)); const acc = new Set((s.acc ? [...s.acc] : A.all.changes.map(c => c.id)).filter(id => !ids.has(id)));
      for (const x of swaps) if (!x.learn && x.yes) acc.add(x.id);
      A = dayAdjust(s.d, loc, acc, s.pm || null, base);
    }
    let day = A ? A.day : base; day = Object.assign({}, day, { slots: day.slots.map(sl => Object.assign({}, sl)) });
    day.slots = ordSlots(day.slots, loc);
    // 4.52 (Nutzerfreigabe 29.12., ersetzt „⅔ der Sätze, keine Steigerung“ ab 10 Tagen aus 3.40): Kraft und Muskeln halten gut 3 Wochen ohne Training. 10–21 Tage: Sätze und Gewicht wie geplant,
    // 22–45 Tage: Sätze wie geplant, Gewicht eine Stufe leichter (je Übung in E.recommend). Nur nach > 45 Tagen oder beim allerersten Training an einem Ort noch ⅔ der Sätze. Zusatzsätze gibt es nach jeder Pause ab 10 Tagen erst wieder beim nächsten Mal.
    const lastDate = st.workouts.reduce((m, w) => w.date > m ? w.date : m, ''); const gapD = lastDate ? Math.round((Date.now() - new Date(lastDate + 'T12:00:00').getTime()) / 864e5) : 0;
    // 3.63: auch je Ort – wer an diesem Ort ≥ 28 Tage nicht (oder nie) trainiert hat, startet dort vorsichtig (Studio wie Zuhause)
    const lastLocD = st.workouts.reduce((m, w) => (w.loc === loc && w.date > m) ? w.date : m, ''); const locGap = lastLocD ? Math.round((Date.now() - new Date(lastLocD + 'T12:00:00').getTime()) / 864e5) : (lastDate ? 999 : 0);
    const reentryLoc = locGap >= 28 && !(P().settings || {}).noReentry;
    const reentry = !(P().settings || {}).noReentry && (gapD >= 10 || reentryLoc) ? Math.max(gapD >= 10 ? gapD : 0, reentryLoc ? Math.min(locGap, 999) : 0) : 0;
    const reSoft = reentry > 45; if (reSoft) for (const sl of day.slots) if (sl.r !== 'skill' && sl.sets > 2) sl.sets = Math.max(2, Math.round(sl.sets * 0.67));
    { // 4.50: wie viel vom Wochenziel jeder Muskel in den letzten 7 Tagen schon hat (eigene Übung voll, mitbeteiligt halb) – bei knapper Zeit fällt zuerst weg, was schon am meisten hatte
      const tg = E.volTargets(P(), p) || {}, v = {}; const since = E.todayISO(new Date(Date.now() - 6 * 864e5)); for (const w of allW()) if (w.date >= since) for (const e of w.exercises) { const ex = getEx(e.exId); if (!ex) continue; ex.prim.concat(ex.sec || []).forEach((m, i) => { v[m] = (v[m] || 0) + e.sets.length * (i ? 0.5 : 1); }); }
      day._sat = {}; for (const m in v) day._sat[m] = Math.min(1.5, v[m] / (tg[m] || 10)); }
    day._eff = tiOf(s) === 0; // 3.46: Tag „Knapp“ → 80/20-Ziele für Vorschläge
    day._easy = easy; day._re = reentry; // Wiedereinstieg: keine Dropsätze/Zusatzsätze-Vorschläge nötig, nur ruhig starten
    // 3.45 (Nutzerwunsch 10.12.: Tage/Wochen mit wenig Zeit): „Minimum“ = Mindestdosis – je Muskel eine Mehrgelenksübung (Skills bleiben) mit 2 Sätzen, höchstens 2 Isolationsübungen
    // für Muskeln ohne Grundübung heute, mit 1 Satz Myo-Reps/Dropsatz; kein Rumpf/Ausdauer. Belege: ≈ 4 Sätze je Muskel/Woche lassen noch wachsen, Kraft schon ab ≈ 3 Sätzen (Pelland et al.).
    if (tiOf(s) === 3) { const rdy = A && A.rd; const sore = (rdy && rdy.sore) || {}; const pInj = new Set(((rdy && rdy.pain) || []).filter(x => +x.lvl >= 1).map(x => x.inj).filter(Boolean));
      const okTech = !reentry && !E.weekInfo(p, P()).deload && !(rdy && (rdy.color === 'red' || rdy.sick)); const covered = new Set(); const keep = new Set(); let nIso = 0; const rl = sl => E.slotRole(sl, getEx(sl.ex[loc])) || sl.r;
      for (const sl of day.slots) { const ex = getEx(sl.ex[loc]); if (!ex || !['main', 'sec', 'skill'].includes(rl(sl)) || rl(sl) !== 'skill' && ex.prim.every(m => covered.has(m))) continue; sl.sets = Math.min(sl.sets, 2); sl._min = true; ex.prim.forEach(m => covered.add(m)); keep.add(sl); }
      for (const sl of day.slots) { const ex = getEx(sl.ex[loc]); if (!ex || rl(sl) !== 'iso' || nIso >= 2 || ex.prim.every(m => covered.has(m))) continue; nIso++; ex.prim.forEach(m => covered.add(m)); sl._min = true; keep.add(sl);
        const t = okTech && ex.role === 'i' && ex.pat !== 'scap' && ( /* 4.58: Kelso Shrugs nie bis zur letzten Wdh. – dann ziehen die Arme mit */ex.kind === 'load' || ex.kind === 'reps') && !E.painOf(ex).some(i => pInj.has(i)) && !ex.prim.some(m => sore[M2G[m]] >= 2) ? (ex.kind === 'load' ? 'drop' : 'myo') : null;
        if (t) { sl.sets = 1; sl.tech = t; } else sl.sets = Math.min(sl.sets, 2); }
      if (E.timeCap(P())) for (const sl of day.slots) { if (keep.size >= 3) break; if (keep.has(sl) || rl(sl) === 'cond' || !getEx(sl.ex[loc])) continue; sl.sets = Math.min(sl.sets, 2); sl._min = true; keep.add(sl); } // 4.33: kurze Pläne (Wunschdauer) behalten auch im Minimum 3 Übungen
      // kürzere Pausen nur im Minimum (Singer 2024: über 90 s kaum Unterschied fürs Wachstum; Grundübung trotzdem 3 min für die Kraft)
      for (const sl of keep) { const ex = getEx(sl.ex[loc]); const pr = E.prescription(sl, ex, P(), p); const r = rl(sl); sl.rest = Math.min(pr.rest, r === 'main' ? 180 : r === 'sec' || r === 'skill' ? 150 : 90); }
      day._minOut = day.slots.filter(sl => !keep.has(sl)); // 4.16.1: für die Untergrenze je Training (zweite Übung desselben Muskels kann zurückkommen)
      day.slots = day.slots.filter(sl => keep.has(sl)); day._min = true; }
    const sug = setSuggestions(day, s.d, loc, A && A.rd);
    const capM = E.timeCap(P()), capL = capM ? capM + (tiOf(s) === 2 ? 15 : 0) : 0; // 4.33: Wunschdauer (nur Ausgabe für Freunde); „Viel“ = 15 min mehr
    // 4.36 (Nutzerwunsch 25.12.): eigene Höchstdauer je Knopf (Einstellungen → Training). Ein kürzerer Knopf ist nie länger als der nächste (Knapp ≤ Normal, Minimum ≤ Knapp).
    const tcB = SOLO ? 0 : E.btnCaps(P())[tiOf(s)] || 0; const noCap = !SOLO && tiOf(s) === 2; /* „Viel“: kein Zeitlimit */ const tcN = tcB && (tiOf(s) === 0 || tiOf(s) === 3) ? startCalc(Object.assign({}, s, { ti: tiOf(s) === 3 ? 0 : 1, _trial: true, sg: noSs(s.sg) })).time.total : Infinity; const tc = tcB && Math.min(tcB, tcN), tcHard = tcB && Math.min(tcB + E.BTN_TOL, tcN);
    if (capL || tc) { const lim = capL || tcB; let t = trainTime(slotItems(day, loc)).total; for (let i = 0; i < sug.length; i++) { const x = sug[i]; const c = x.add ? 9 : x.delta > 0 ? x.delta * 3 : 0; if (x.add && !capL && tiOf(s) === 1) continue; /* 4.45: neue Übung immer fragen, auch wenn das Training schon voll ist – bei Ja kürzt E.fitTime woanders */ if (c && t + c > lim) sug.splice(i--, 1); else t += c; } } // nur vorschlagen, was noch hineinpasst
    // 3.43: Vollautomatik wählt nur vor, was in deine übliche Trainingszeit passt (Mittelwert-Median der letzten 5 echten Trainings + 5 min, sonst 75 min);
    // Supersätze sparen Zeit und kommen zuerst, „1 Satz statt streichen“ bei knapper Zeit ist immer vorgewählt
    const autoOn = new Set(); if (adjMode() === 'auto') {
      const ds = st.workouts.filter(w => durOk(w.dur)).slice(-5).map(w => w.dur / 60).sort((a, b) => a - b); const budget = capL || noCap ? Infinity : Math.min(tcB || Infinity, Math.max(45, Math.round(ds.length >= 2 ? ds[Math.floor(ds.length / 2)] + 5 : 75)));
      let t = trainTime(slotItems(day, loc)).total * 60; const per = sl => { const ex = getEx(sl.ex[loc]); const pr = E.prescription(sl, ex, P(), p); return setWorkSec(ex, pr.rr) + pr.rest; };
      let must = true; // der Muskel, dem am meisten fehlt (unter der Hälfte des Wochenziels), kommt immer dran – auch wenn es etwas länger dauert
      for (const x of sug.slice().sort((a, b) => (a.r ?? 1) - (b.r ?? 1))) { let c = 0; if (x.rr || x.add || x.ssAuto) continue; // 4.52: Supersätze nie vorgewählt · 4.8: Plateau-Vorschlag nie vorgewählt · 4.18: neue Übungen auch nie (Nutzerwunsch: immer fragen)
        if (x.add) { const ex = getEx(x.add.exId); c = ex ? 3 * (setWorkSec(ex, ex.rr || [10, 15]) + E.defaultRest('iso')) : 0; } else if (x.tech) c = 60; else if (x.slotId) { const sl = day.slots.find(q => q.id === x.slotId); c = sl && getEx(sl.ex[loc]) ? x.delta * per(sl) : 0; }
        const top = must && x.r != null && x.r < 0.5 && (x.delta > 0 || !!x.add); if (top) must = false;
        if (top || c <= 0 || t + c <= budget * 60) { autoOn.add(x.id); t += Math.max(0, c); } else x.why += ' · nicht vorgewählt: passt nicht in deine übliche Zeit (≈ ' + budget + ' min)'; } }
    const sgOn = id => (s.sg && id in s.sg ? s.sg[id] : autoOn.has(id) || (adjMode() === 'auto' && /^tq:/.test(id)));
    for (let i = sug.length - 1; i >= 0; i--) if (sug[i].add && addNein(sug[i].add.m, p)) sug.splice(i, 1);
    for (const x of sug) if (x.add) swaps.push({ id: x.id, text: 'Neu dazu (nur heute): ' + x.text.replace(/^\+ /, ''), why: x.why, labels: ['Nein', 'Hinzufügen'], answered: !!(s.swAll || (s.sg && x.id in s.sg)), yes: !!(s.sg && s.sg[x.id]), sug: x });
    const clampS = n => Math.max(2, Math.min(8, n)); /* 4.11.1: mindestens 2 Sätze je Übung */ const find = id => day.slots.find(q => q.id === id);
    for (const x of sug) if (sgOn(x.id)) { if (x.ssAuto) { ssPairs(day.slots, loc, day._min).forEach(([a, b], k) => { a.ss = b.ss = 'ssa' + k; for (const x of [a, b]) if (x.tech) { delete x.tech; x.sets = 2; } }); continue; } if (x.add) { const ex = getEx(x.add.exId); if (ex && !day.slots.some(q => q.id === 'add-' + x.add.m)) day.slots.push({ id: 'add-' + x.add.m, p: ex.pat, r: ex.role === 'k' ? 'core' : 'iso', sets: 3, rr: ex.rr || [10, 15], rest: E.defaultRest(ex.role === 'k' ? 'core' : 'iso'), ex: { [loc]: ex.id }, why: { [loc]: [x.why] }, locked: {} }); continue; } const sl = find(x.slotId); if (!sl) continue; if (x.rr) { sl.custRR = x.rr; continue; } if (x.tech) sl.tech = x.tech; else sl.sets = clampS(sl.sets + x.delta); }
    for (const [id, dl] of Object.entries(s.dm || {})) { const sl = find(id); if (sl) sl.sets = clampS(sl.sets + dl); }
    /* 4.52 (Nutzerfreigabe 29.12.): „Knapp“ streicht nicht mehr sofort eine Übung. Ziel ist dieselbe Dauer wie bisher, erreicht über E.fitTime: erst kürzere Pausen bei kleineren Übungen, dann einzelne Sätze, zuletzt ganze Übungen. */
    const dT = tfDelta({ ti: tiOf(s) }), quick = dT < 0; const delta = quick ? 0 : dT; const oldT = quick ? trainTime(tpItems(E.timePlan(day, loc, dT, P(), p), p)).total : 0;
    const qCap = quick ? Math.min(oldT, tc || Infinity, capL || Infinity) : tc, qHard = quick ? Math.max(qCap, tc ? tcHard : capL || oldT + E.BTN_TOL) : tcHard;
    // 3.42 (Nutzerwunsch 10.12.: Trainingsmethoden nutzen): Zeit knapp streicht sonst ganze Isolationsübungen → Vorschlag: bleibt mit 1 Satz als Dropsatz/Myo-Reps
    // (Studien: gleiches Muskelwachstum in deutlich weniger Zeit). Nie beim Wiedereinstieg, in der leichteren Woche, bei Rot/krank, Schmerz an der Stelle oder Muskelkater dort.
    if (quick && !s._trial && !day._re && !day._min && !E.weekInfo(p, P()).deload) { const rdy = A && A.rd; const sore = (rdy && rdy.sore) || {}; const pInj = new Set(((rdy && rdy.pain) || []).filter(x => +x.lvl >= 1).map(x => x.inj).filter(Boolean));
      if (!(rdy && (rdy.color === 'red' || rdy.sick))) { const trial = startCalc(Object.assign({}, s, { _trial: true, sg: Object.fromEntries(Object.entries(s.sg || {}).filter(([k]) => !/^tq:/.test(k))) })); const rm = trial.fit ? trial.fit.removed.filter(it => it.slotId && it.ex.pat !== 'scap' && day.slots.some(q => q.id === it.slotId)).map(it => ({ slot: day.slots.find(q => q.id === it.slotId), ex: it.ex })).slice(0, 2) : []; /* 4.51: einmal zugesagt bleibt zugesagt, auch wenn andere Vorschläge danach Zeit freimachen */ for (const sl of day.slots) if ((s.sg || {})['tq:' + sl.id] && getEx(sl.ex[loc]) && !rm.some(x => x.slot && x.slot.id === sl.id)) rm.push({ slot: sl, ex: getEx(sl.ex[loc]) }); for (const it of rm) { const sl = it.slot, ex = it.ex;
        if (!sl || sl.r !== 'iso' || ex.role !== 'i' || ex.pat === 'scap' || ex.kind === 'hold' || ex.kind === 'int' || E.painOf(ex).some(t => pInj.has(t)) || ex.prim.some(m => sore[M2G[m]] >= 2)) continue;
        const tech = ex.kind === 'load' ? 'drop' : 'myo'; const x = { id: 'tq:' + sl.id, slotId: sl.id, tech, text: ex.name + ': 1 Satz ' + (tech === 'drop' ? 'als Dropsatz' : 'mit Myo-Reps') + ' statt streichen', why: 'Zeit knapp – so trainierst du den Muskel trotzdem, in ≈ 2 min' }; sug.push(x);
        if (sgOn(x.id)) { sl.keep1 = true; sl.tech = tech; } } } }
    day._avoid = E.avoidOf(A && A.rd); const tp = delta ? E.timePlan(day, loc, delta, P(), p) : null;
    const items = (tp ? tpItems(tp, p) : slotItems(day, loc)).filter(it => !(easy && !it.slotId && !histOf(it.ex.id).length)); if (quick) for (const it of items) if (it.slot && it.slot.keep1) { it.sets = 1; it.tech = it.slot.tech; }
    // 3.37.1: Extra-Übungen aus „Zeit: Viel“ nie an einer Stelle mit starkem Schmerz (gefunden von tools/sanity.js)
    { const rdy = A && A.rd; const sInj = new Set(((rdy && rdy.pain) || []).filter(x => +x.lvl >= 2).map(x => x.inj).filter(Boolean));
      if (sInj.size) for (let i = items.length - 1; i >= 0; i--) if (!items[i].slotId && E.painOf(items[i].ex).some(t => sInj.has(t))) items.splice(i, 1); }
    { const ssOf = id => (day.slots.find(q => q.id === id) || {}).ss; const seen = new Set(); for (const it of items) { const g = it.slotId && ssOf(it.slotId); if (g && /^ssa/.test(g) && !seen.has(g) && items.filter(o => o.slotId && ssOf(o.slotId) === g).length > 1) { seen.add(g); it.rest0 = it.rest; it.rest = 15; } } } // Supersatz: nach dem ersten Partner nur 15 s
    let capMs = () => { };
    // 3.46: mit den höheren Zielen (Maximal) bleibt eine Einheit trotzdem ≤ 140 min – zuerst fallen Extra-Übungen aus „Zeit: Viel“ weg
    { const ti0 = tiOf(s), capT = capL || (tc || noCap ? Infinity : ti0 === 2 ? 130 : 115); /* 4.36: mit eigener Zeit je Knopf kürzt E.fitTime unten. 4.13 (Nutzerwunsch 21.12.): Normal ≈ 90–100 min, höchstens 115 wenn Volumen fehlt; Viel höchstens 130 (nie über 2 h + Aufwärmen) */ const extra = it => !it.slotId || /^add-/.test(it.slotId);
      for (let i = items.length - 1; i >= 0 && trainTime(items).total > capT; i--) if (extra(items[i])) items.splice(i, 1);
      const KR = { iso: 0, core: 0, sec: 1, skill: 2, main: 3 }; const pmT = E.prioMuscles(P()), lmT = E.lowMuscles(P()); const rank = m => pmT.has(m) ? 2 : lmT.has(m) ? 0 : 1; const plS = platKeep(); const keepP = (a, b) => plS.has(a.slotId) - plS.has(b.slotId); // 4.19: übernommener Zusatzsatz (Plateau) wird zuletzt gekürzt
      for (let g = 0; g < 40 && trainTime(items).total > capT; g++) { const c = items.filter(it => it.sets > 2 && !(day._min)).sort((a, b) => keepP(a, b) || (rank(a.ex.prim[0]) - rank(b.ex.prim[0])) || (KR[a.role] ?? 1) - (KR[b.role] ?? 1) || b.sets - a.sets)[0]; /* 3.68: erst nicht priorisierte Muskeln kürzen */ if (!c) break; c.sets--; }
      // höchstens 12 anteilige Sätze je Muskel und Einheit (Remmert/Pelland 2025: mehr bringt in einer Einheit kaum etwas) – zuerst Isolation/Ergänzung kürzen, nie unter 2 Sätze
      const msOf = () => { const v = {}; for (const it of items) { for (const m of it.ex.prim) v[m] = (v[m] || 0) + it.sets; for (const m of it.ex.sec || []) v[m] = (v[m] || 0) + it.sets / 2; } return v; };
      capMs = () => { for (let g = 0; g < 40; g++) { const v = msOf(); const m = Object.keys(v).find(k => v[k] > 12); if (!m) break;
        const c = items.filter(it => it.sets > 2 && it.ex.prim.includes(m)).sort((a, b) => keepP(a, b) || (KR[a.role] ?? 1) - (KR[b.role] ?? 1) || b.sets - a.sets)[0]; if (!c) break; c.sets--; if (c.upN) c.cutT = (c.cutT || 0) + 1; } }; capMs(); }
    // 4.12 (Nutzerwunsch 21.12.): Untergrenze je Training – nach allen Kürzungen mind. 3 Sätze für priorisierte Muskeln, Brust, Rücken, Beine, 2 für Arme/Schultern,
    // Grundübung 3 (wenn so geplant), nie mehr als der Plan vorsieht; starker Muskelkater/Schmerz und krank bleiben geschützt (E.sessionFloor)
    // 4.13 (Nutzerwunsch 21.12.: „bei 80/20 nur eine Übung je Muskel“): Knapp/Minimum/„Immer 80/20“ → je Hauptmuskel nur die wichtigste Übung (Grund vor Ergänzung vor Isolation,
    // dann Reihenfolge im Plan); sie bekommt +1 Satz (höchstens 5). Belege: je Übung bringen > 5 Sätze kaum mehr, eine 2. Übung lohnt nur bei > 5 Sätzen für einen Muskel in der Einheit.
    const drop2 = new Set();
    if ((day._eff || settings().effort === 'eff') && !day._min) { // Minimum regelt das selbst (je Muskel eine Grundübung)
      const RK = { main: 0, sec: 1, skill: 0, iso: 2, core: 3, cond: 4 }; const byM = {};
      const slOf = it => it.slotId && day.slots.find(q => q.id === it.slotId); const fixed = it => { const sl = slOf(it); return !it.ex || !it.slotId || it.ex.role === 's' || !!(sl && (sl.keep1 || sl.tech)); }; // Dropsatz/Myo-Reps, Zusatzübungen und 1-Satz-Plätze bleiben
      items.forEach((it, i) => { if (fixed(it)) return; (byM[it.ex.prim[0]] = byM[it.ex.prim[0]] || []).push({ it, i }); });
      for (const m in byM) { const l = byM[m]; if (l.length < 2) continue; l.sort((a, b) => (RK[a.it.role] ?? 2) - (RK[b.it.role] ?? 2) || a.i - b.i); const keep = l[0].it; let moved = 0;
        for (const x of l.slice(1)) { if (!x.it.ex.prim.every(q => keep.ex.prim.includes(q))) continue; drop2.add(x.it); if (x.it.slotId) drop2.add(x.it.slotId); moved += x.it.sets; }
        const add = Math.max(0, Math.min(moved, 5 - keep.sets)); // Sätze wandern zur verbleibenden Übung (höchstens 5 je Übung) – die Zeit-Kürzung davor hat das Volumen schon angepasst
        if (add > 0) { keep.sets += add; keep.upN = add; keep.up = '+' + add + (add > 1 ? ' Sätze' : ' Satz') + ': 80/20 – eine Übung für ' + (D.MUSCLES[m] || m) + ' reicht heute'; keep.adj = (keep.adj || []).concat(keep.up); } }
      if (drop2.size) for (let i = items.length - 1; i >= 0; i--) if (drop2.has(items[i])) items.splice(i, 1); }
    let floorNotes = [], fit = null;
    { const rdy = A && A.rd; const block = new Set(); const sore = (rdy && rdy.sore) || {};
      for (const m in M2G) if ((sore[M2G[m]] || 0) >= 3) block.add(m);
      for (const x of ((rdy && rdy.pain) || [])) if (+x.lvl >= 2 && x.inj) block.add('inj:' + x.inj);
      const planned = {}; const planItems = []; for (const sl of base.slots) { const ex = sl.ex && getEx(sl.ex[loc]); if (!ex) continue; planned[sl.id] = sl.sets; planItems.push({ slotId: sl.id, ex, sets: sl.sets }); }
      const minOut = (day._minOut || []).map(sl => Object.assign({}, sl, { sets: Math.min(sl.sets, 2), _min: true }));
      const pool = day.slots.concat(minOut).filter(sl => sl.ex && getEx(sl.ex[loc]) && planned[sl.id] && !drop2.has(sl.id)).map(sl => ({ slotId: sl.id, ex: getEx(sl.ex[loc]), tech: sl.tech, item: () => slotItems(Object.assign({}, day, { slots: [sl] }), loc)[0] }));
      const r = E.sessionFloor(items, { min: !!day._min, block, sick: !!(rdy && rdy.sick), skip: new Set([...E.skipMuscles(P()), ...E.lowMuscles(P())]), prio: E.prioMuscles(P()), planned, planItems, pool });
      floorNotes = r.notes; capMs(); // 4.51: der Deckel gilt auch nach dem Umverteilen (80/20) und der Mindestmenge
      const ordIdx = id => { const i = day.slots.findIndex(q => q.id === id); return i < 0 ? 999 : i; }; const oi = it => it.pair ? ordIdx(it.pair) + 0.5 : ordIdx(it.slotId); if (items.some(it => it.back)) items.sort((a, b) => oi(a) - oi(b));
      // Supersatz-Partner weggefallen → wieder normale Pause (4.36: vor dem Kürzen auf die Zeit, sonst wird es danach wieder länger)
      for (const it of items) if (it.rest0 != null) { const g = (day.slots.find(q => q.id === it.slotId) || {}).ss; if (items.filter(o => o.slotId && (day.slots.find(q => q.id === o.slotId) || {}).ss === g).length < 2) { it.rest = it.rest0; it.rest0 = null; } }
      // 4.36: auf die Zeit des Knopfs bringen – Mindestmenge bleibt, solange sie hineinpasst; sonst gewinnt die Zeit (Nutzerentscheid 25.12.), X.fit.short sagt, was zu kurz kommt
      if (qCap) { const okSug = f => new Set(sug.filter(x => x.slotId && sgOn(x.id) && f(x)).map(x => x.slotId));
        fit = E.fitTime(items, qCap, qHard, { quick: quick || !!day._min, min: !!day._min, block, skip: E.skipMuscles(P()), low: E.lowMuscles(P()), prio: E.prioMuscles(P()), sat: day._sat, planItems, ssOf: id => (day.slots.find(q => q.id === id) || {}).ss, keep: new Set([...platKeep(), ...okSug(x => x.delta > 0)]), keep1: new Set([...okSug(x => /^tq:/.test(x.id)), ...sug.filter(x => x.add && sgOn(x.id)).map(x => 'add-' + x.add.m), ...askEx.filter(q => q.kind === 'add' && yesEx(q)).map(q => q.slot.id)]) }); } // zugesagte neue Übungen fallen nicht der Zeit zum Opfer
      for (const it of items) if (it.up && it.cutT) { const n = it.upN - it.cutT; const old = it.up; it.up = (n > 0 ? '+' + n + (n > 1 ? ' Sätze' : ' Satz') + ': ' : '') + old.replace(/^\+\d+ Sätze?: /, '').replace(/^\+\d+ Satz: /, ''); it.adj = (it.adj || []).map(a => a === old ? it.up : a); }
      for (const it of items) if (it.floor) it.adj = (it.adj || []).concat(it.pair ? 'Direkt danach, gleiches Gerät: ' + it.sets + (it.sets > 1 ? ' Sätze' : ' Satz') + ' für die Mindestmenge' : it.back ? 'Wieder drin: Mindestmenge, damit sich das Training lohnt' : '+' + it.floor + (it.floor > 1 ? ' Sätze' : ' Satz') + ': Mindestmenge, damit sich das Training lohnt'); }
    // Minimum bleibt ≤ 65 min: Pausen etwas kürzen, nie unter die Untergrenze je Übungsart
    if (day._min && !tc) for (const flo of [it => it.role === 'main' ? 999 : E.restQuick(it.role, it.ex), it => E.restMin(it.role)]) for (let g = 0; g < 60 && trainTime(items).total > 65; g++) { const c = items.filter(it => it.rest0 == null && it.rest - 15 >= flo(it)).sort((a, b) => b.rest - a.rest)[0]; if (!c) break; c.rest -= 15; c.restCut = true; } /* 4.52: erst die kleineren Übungen */
    // 4.33: Wunschdauer gilt auch nach der Mindestmenge – erst Sätze (nie unter 2), dann Pausen bis zur Untergrenze, zuletzt die unwichtigste Übung am Ende
    const capOut = []; if (capL) for (let g = 0; g < 80 && trainTime(items).total > capL + 1; g++) {
      if (quick || day._min) { const q = items.filter(it => it.rest0 == null && it.role !== 'main' && it.rest - 15 >= E.restQuick(it.role, it.ex)).sort((a, b) => b.rest - a.rest)[0]; if (q) { q.rest -= 15; q.restCut = true; continue; } } // 4.52
      const KR = { iso: 0, core: 0, cond: 0, sec: 1, skill: 2, main: 3 }; const c = items.filter(it => it.sets > 2).sort((a, b) => (KR[a.role] ?? 1) - (KR[b.role] ?? 1) || b.sets - a.sets)[0]; if (c) { c.sets--; continue; }
      const r = items.filter(it => it.rest0 == null && it.rest - 15 >= E.restMin(it.role)).sort((a, b) => b.rest - a.rest)[0]; if (r) { r.rest -= 15; r.restCut = true; continue; }
      const lwS = E.lowMuscles(P()), prS = E.prioMuscles(P()); // 4.50: erst „Wenig“, dann doppelte, dann was diese Woche schon am meisten hatte – nie einfach die letzte Übung (das war fast immer der Trizeps)
      const v = it => { const m = it.ex.prim[0]; return (prS.has(m) ? 4 : lwS.has(m) ? -4 : 0) - (items.some(o => o !== it && o.ex.prim[0] === m) ? 2 : 0) - (day._sat[m] || 0); };
      const k = items.map((it, i) => ({ it, i })).filter(x => x.it.role !== 'main').sort((a, b) => (KR[a.it.role] ?? 1) - (KR[b.it.role] ?? 1) || v(a.it) - v(b.it) || b.i - a.i)[0]; if (!k || items.length <= 3) break; capOut.push(k.it.slotId); items.splice(k.i, 1); }
    for (const it of items) it.min = Math.round(it.sets * (setWorkSec(it.ex, it.rr) + it.rest) / 60);
    const inIt = new Set(items.map(it => it.slotId)); const timeOut = base.slots.filter(sl => sl.ex && sl.ex[loc] && !inIt.has(sl.id)).map(sl => sl.id); // 4.36: heute weggelassen → kein „Raus“ bei „Plan übernehmen“
    const notes = tp ? tp.notes.filter(x => !/^Weggelassen/.test(x) && !(fit && fit.cut && /^\+1 Satz/.test(x)) && !(/^Dazu/.test(x) && !tp.added.every(a => items.some(it => it.ex.id === a.ex.id)))) : []; // nur, was nach dem Kürzen noch stimmt
    if (quick && fit && fit.rest) notes.push('Kürzere Pausen bei kleineren Übungen');
    const cutN = [...new Set((tp ? tp.removed : []).concat(fit ? fit.removed.filter(it => it.slotId) : []).filter(x => !items.some(it => it.ex.id === x.ex.id)).map(x => x.ex.name))]; if (cutN.length) notes.unshift('Weggelassen: ' + cutN.join(', '));
    const left = [...new Set((tp ? tp.removed.map(x => x.slot && x.slot.id) : []).concat(fit ? fit.removed.map(x => x.slotId) : [], capOut))].filter(id => { const b0 = id && !inIt.has(id) && base.slots.find(q => q.id === id), d0 = b0 && day.slots.concat(day._minOut || []).find(q => q.id === id); return !!d0 && d0.ex[loc] === b0.ex[loc]; }); // 4.50: nur wegen Zeit weggelassen (nicht wegen Muskelkater/Schmerz getauscht) → am Ende „Noch Lust?“
    return { fit, left, tc: tcB || 0, timeOut, notes, swaps, open: swaps.filter(x => !x.answered).length, floorNotes, A, day, sug, sgOn, delta, tp, items, time: trainTime(items), quick, easy, reentry, reSoft, reentryLoc: reentryLoc ? locGap : 0, min: !!day._min };
  }
  function readyFor(di, loc) {
    const b = FW.readiness(); const p = plan(); if (!b || !p || !p.days[di]) return null;
    const r = E.readyDay(p.days[di], loc, P(), p, b, P().plans || [p]); if (!r) return null;
    r.labels = b.labels; r.pain = b.pain; r.why = [b.labels.length ? b.labels.join(' & ') + ' noch nicht bereit' : '', b.pain.length ? b.pain.join(' & ') + ' schmerzt' : ''].filter(Boolean).join(' · ');
    r.counts = r.kept >= Math.ceil(r.total / 2); // mehr als die Hälfte bleibt → zählt als dieser Tag
    return r;
  }
  function setHomeLoc(l) { st.homeLoc = l; const se = P().settings = P().settings || {}; if (se.homeLoc !== l) { se.homeLoc = l; Store.saveProfile(); } }
  // 3.36 (Nutzerwunsch 06.12.): feste Einheit (`plan.fixedDay`) ist immer die nächste; sonst Reihenfolge, aber Tage ohne Grund-/Ergänzungsübung
  // kommen nicht von selbst dran; bei „1× pro Woche“ der Tag mit den meisten Grund-/Ergänzungssätzen
  // 4.17 (Nutzerwunsch 21.12.): Trainingstage an-/ausschalten (day.off) – sobald benutzt, kommen die aktiven einfach der Reihe nach
  const usesToggles = p => p.days.some(d => 'off' in d);
  function nextDayIdx() {
    const p = plan(); if (!p || !p.days.length) return 0;
    if (p.fixedDay) { const f = p.days.findIndex(d => d.id === p.fixedDay && !d.off); if (f >= 0) return f; }
    if (usesToggles(p)) { const s0 = (p.next || 0) % p.days.length; const full = d => (d.slots || []).some(sl => Object.values(sl.ex || {}).some(Boolean)); // 4.44: ein leeres Training ist nie als Nächstes dran
      for (let k = 0; k < p.days.length; k++) { const i = (s0 + k) % p.days.length; if (!p.days[i].off && full(p.days[i])) return i; }
      for (let k = 0; k < p.days.length; k++) { const i = (s0 + k) % p.days.length; if (!p.days[i].off) return i; } }
    const strong = d => d.slots.reduce((t, sl) => t + ((sl.r === 'main' || sl.r === 'sec') && Object.values(sl.ex || {}).some(Boolean) ? (sl.sets || 1) : 0), 0);
    if (E.freqOf(P()) === 1) { let bi = 0; p.days.forEach((d, i) => { if (strong(d) > strong(p.days[bi])) bi = i; }); if (strong(p.days[bi]) > 0) return bi; }
    const n0 = (p.next || 0) % p.days.length;
    for (let k = 0; k < p.days.length; k++) { const i = (n0 + k) % p.days.length; if (strong(p.days[i]) > 0) return i; }
    return n0;
  }
  function homeView() {
    const p = plan(), a = P().answers || {};
    const wi = E.weekInfo(p, P());
    const sow = E.startOfWeek(); const sowIso = E.todayISO(sow);
    const weekW = st.workouts.filter(w => w.date >= sowIso);
    const doneDays = new Set(weekW.map(w => (new Date(w.date + 'T12:00:00').getDay() + 6) % 7));
    const todayIdx = (new Date().getDay() + 6) % 7;
    const sport = new Set(sportDaysEff());
    const di = st.homeDay ?? nextDayIdx(); const day = p.days[di] || p.days[0];
    const loc = st.homeLoc || defLoc();
    const slots = day.slots.filter(s => s.ex[loc]);
    const setsPlan = slots.reduce((t, sl) => { const ex = getEx(sl.ex[loc]); return t + (ex ? E.prescription(sl, ex, P(), p).sets : 0); }, 0);
    // 4.12.1: Kachel zeigt dieselben Zahlen wie das Startfenster (Tagesanpassung, leichtere Woche, Untergrenze je Training)
    const hc = st.active ? null : (() => { try { const X = startCalc({ type: 'time', d: di, l: loc, acc: adjMode() === 'confirm' ? new Set() : null }); return { n: X.items.length, sets: X.items.reduce((t, it) => t + it.sets, 0), min: X.time.total }; } catch (e) { return null; } })();
    const hx = heroEx(day, loc);
    const last = st.workouts[st.workouts.length - 1];
    const name = (a.name || '').trim();
    const dateTxt = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    const hero = !st.active && placeMismatch() ? noPlanCard() : st.active ? `<div class="card navy nextcard"><div class="nexttop"><div class="grow stack" style="gap:6px;min-width:0"><div class="eyebrow">Training läuft · ${durTxt((Date.now() - st.active.start) / 1000)}</div><h2 class="xl clamp2">${esc(st.active.name)}</h2><div class="small ink2">${(n => n + (n === 1 ? ' Satz' : ' Sätze'))(st.active.exercises.reduce((t, e) => t + e.sets.filter(s => s.done).length, 0))} erledigt</div></div><div class="figtile hero">${figSVG(getEx((st.active.exercises[st.active.cur || 0] || {}).exId), { anim: 2.8 })}</div></div>
        <button class="btn primary big" data-a="resume">${I.play} Weiter trainieren</button></div>`
      : `<div class="card navy nextcard cmp"><div class="nexttop"><div class="grow stack" style="gap:4px;min-width:0"><div class="eyebrow ell">${st.homeDay != null ? 'Ausgewählt' : 'Nächste Einheit'} · Woche ${wi.w}${wi.deload ? ' · Deload' : ''}</div><h2 class="lg clamp2">${esc(day.name)}</h2><div class="small ink2 ell">${esc(dayFocus(day, loc))}</div><div class="nmeta num ell">${exN(hc ? hc.n : slots.length)} · ${hc ? hc.sets : setsPlan} Sätze · ${hc ? hc.min : estMinutes(day, loc)} min</div></div><div class="figtile hero sm">${figSVG(hx, { anim: 2.8 })}</div></div>
        ${locs().length > 1 ? `<div class="seg onlight sm">${['home', 'gym'].map(l => `<button data-a="homeLoc" data-l="${l}" aria-pressed="${loc === l}">${LOCN[l]}</button>`).join('')}</div>` : ''}
        ${fwBox(di, loc)}
        <button class="btn primary big" data-a="startWorkout" data-d="${di}" data-l="${loc}">Training starten</button>
        <div class="nextalt"><button class="btn ghost sm" data-a="dayPick">Andere Einheit</button><button class="btn ghost sm" data-a="freeWorkout">Frei trainieren</button></div>${miniRow()}</div>`;
    const M4 = musRec(); const hr = new Date().getHours(); const hi = hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Guten Tag' : 'Guten Abend';
    const hiSub = st.active ? 'Dein Training läuft.' : M4.score >= 80 ? 'Bereit für dein nächstes Training?' : M4.score >= 60 ? 'Heute lieber etwas lockerer.' : 'Dein Körper braucht noch Erholung.';
    return `<div class="homebar compact">${brandBar()}</div>
    <div class="stack">
    <div class="hello"><div class="grow" style="min-width:0"><h1>${hi}${name ? ',<br>' + esc(name) + '!' : '!'}</h1><p>${hiSub}</p><div class="tiny muted">${dateTxt}</div></div>${ring(M4.score, { size: 116, sw: 9, label: 'Trainingsbereit', sub: M4.est ? 'geschätzt' : '' })}</div>
      ${!st.active && coachUnseen() ? coachCard() : ''}
      ${hero}
      ${!st.active && placeMismatch() && miniRow() ? `<div class="card minicard">${miniRow()}</div>` : ''}
      ${muscleCard4()}
      ${weekCard3(weekW, doneDays, todayIdx, sow, sport)}
      ${hintLine()}
      ${last ? `<div class="card lastcard row"><button class="lastb grow" data-a="wDetail" data-id="${last.id}"><b class="ell">Zuletzt: ${esc(last.name)}</b><span class="small muted clamp2">${dateDE(last.date)} · ${durTxt(last.dur || 0)}${last.prs && last.prs.length ? ' · ' + last.prs.length + ' Rekord' + (last.prs.length > 1 ? 'e' : '') : ''}</span></button><button class="btn ghost sm" data-a="progGo" data-k="history">Verlauf</button></div>` : ''}
    </div>`;
  }
  /* 4.24: alle Hinweise in EINER Zeile auf der Übersicht, Tipp öffnet sie als Fenster (`SHEETS.hints`). Neue Hinweise immer hier bzw. in homeCards() als [Kurztitel, HTML] ergänzen. */
  function umbauSeen() { const p = P(); if (p && !(p.seen || {}).umbau424) { p.seen = Object.assign({}, p.seen, { umbau424: true }); Store.saveProfile(); } }
  function umbauAsk() { const p = P(); if (!p || !p.plan || (p.seen || {}).umbau424) return; if (!st.workouts.length) { umbauSeen(); return; } if (st.active || st.ov || st.sheet) return; openSheet({ type: 'umbau' }); } // stört nie ein Training; kommt sonst beim nächsten Öffnen
  function hintList() {
    const L = []; const add = (t, h) => { if (h) L.push([t, h]); };
    if (!st.active) { add('Neue feste Übung', cxReadyCard()); const c = FW.coach(); if (c && !coachUnseen() && coachOpenN(c) > 0) add('Wochenbericht', coachCard()); }
    if (checkinDue()) add('Wochen-Check-in', checkinCard());
    homeCards(add); add('Körpergewicht', bwNudge()); add('Formwerk', FW.nudge()); return L;
  }
  function hintLine() {
    const L = hintList(); if (!L.length) return '';
    return `<button class="card row hintcard" data-a="hints"><span class="grow" style="min-width:0"><b>${L.length === 1 ? '1 Hinweis' : L.length + ' Hinweise'}</b><span class="small muted clamp2">${esc(L.map(x => x[0]).join(', '))}</span></span><span class="btn ghost sm">Öffnen</span></button>`;
  }
  // Körpergewicht kommt aus Formwerk (3.11): neue/geänderte Tageswerte nur ergänzen, nie löschen
  function syncWeight(latest, list) {
    if (!P()) return; const log = P().bwLog = P().bwLog || []; let ch = false;
    for (const w of [].concat(list || [], latest ? [latest] : [])) {
      if (!w || !w.date || !(w.kg > 25)) continue;
      const ex = log.find(x => x.d === w.date);
      if (!ex) { log.push({ d: w.date, kg: w.kg }); ch = true; } else if (ex.kg !== w.kg && w.src !== 'satzwerk') { ex.kg = w.kg; ch = true; }
    }
    if (ch) { log.sort((a, b) => (a.d < b.d ? -1 : 1)); Store.saveProfile(); }
  }
  function bwNudge() {
    if (FW.configured()) return ''; // Gewicht wird in Formwerk eingetragen
    const log = P().bwLog || []; const lastD = log.length ? log[log.length - 1].d : null;
    if (lastD && (Date.now() - new Date(lastD).getTime()) < 14 * 864e5) return '';
    return `<div class="card row"><div class="grow"><b>Körpergewicht aktuell?</b><div class="small muted">Klimmzüge, Dips & Co. werden damit berechnet. Aktuell: ${fmt(E.bodyweight(P()), 1)} kg</div></div><button class="btn sm" data-a="bwSheet">Eintragen</button></div>`;
  }
  function checkinDue() {
    if (!plan() || st.ciLater || FW.configured()) return false; // Körperzustand kommt nur noch aus Formwerk (3.23)
    const sow = E.todayISO(E.startOfWeek());
    if ((P().checkins || []).some(c => c.week === sow)) return false;
    return st.workouts.some(w => w.date < sow);
  }
  function checkinCard() {
    return `<div class="card lav stack" style="gap:8px"><div class="row between"><b style="font-size:1.15em">Wochen-Check-in</b><span class="tag">1 Minute</span></div><div class="small" style="opacity:.8">7 kurze Fragen zu Erschöpfung, Muskelkater, Fitness und anderem Sport. Danach passe ich das Volumen dieser Woche an.</div><div class="row"><button class="btn dark grow" data-a="ciOpen">Jetzt ausfüllen</button><button class="btn" data-a="ciLater">Später</button></div></div>`;
  }
  function workoutRow(w) {
    const sets = w.exercises.reduce((t, e) => t + e.sets.length, 0);
    return `<button class="li card" data-a="wDetail" data-id="${w.id}">${thumb(getEx((w.exercises[0] || {}).exId))}<div class="grow"><div style="font-weight:800">${esc(w.name)}</div><div class="small muted">${dateDE(w.date)} · ${LOCN[w.loc] || ''} · ${durTxt(w.dur || 0)} · ${sets} Sätze${w.prs && w.prs.length ? ` · <span class="pr">${w.prs.length} Rekord${w.prs.length > 1 ? 'e' : ''}</span>` : ''}</div></div><span class="chev">${I.chev}</span></button>`;
  }

  /* ================= Plan ================= */
  function volumeCard(p, loc) {
    const v = E.planVolume(p, P(), loc); const T = v.targets; const L = p.learn || {};
    const freq = m => v.perDay.filter(dv => dv[m] >= 2).length;
    const once = Object.keys(T).filter(m => v.week[m] >= 4 && freq(m) === 1);
    const tol = L.T ? 1 : 2.5;
    const rows = Object.keys(T).map(m => { const val = Math.round(v.week[m] * 2) / 2, t = T[m]; const st_ = val < t - tol ? 'low' : val > Math.min(15.5, t + (L.T ? tol : 99)) ? 'high' : 'ok';
      const col = { low: 'var(--highlight)', ok: 'var(--lime)', high: 'var(--highlight)' }[st_];
      return `<div class="volrow"><span class="small">${D.MUSCLES[m]}</span><div class="volbar"><i style="width:${Math.min(100, val / 20 * 100)}%;background:${col}"></i><b style="left:${t / 20 * 100}%"></b><b class="cap" style="left:${15 / 20 * 100}%"></b></div><span class="small num" style="color:${col}">${fmt(val)}<span class="muted">/${t}</span></span></div>${L.why && L.why[m] ? `<div class="tiny muted volwhy">${esc(L.why[m])}</div>` : ''}`; }).join('');
    const lowN = Object.keys(T).filter(m => v.week[m] < T[m] - tol).length, highN = Object.keys(T).filter(m => v.week[m] > Math.min(15.5, T[m] + (L.T ? tol : 99))).length;
    const auto = L.auto !== false;
    return `<div class="card stack" id="volCard" style="gap:12px"><div class="row between"><b style="font-size:18px">Volumen & Erholung</b><span class="tagx">${lowN || highN ? [lowN ? lowN + ' zu wenig' : '', highN ? highN + ' zu viel' : ''].filter(Boolean).join(' · ') : 'passt'}</span></div>
      <div class="small muted">${L.T ? `Persönliche Ziele für diesen Plan, gelernt aus deiner Kraftentwicklung, deinem Muskelkater nach dem Training und deiner Erholung${L.from === 'avg' && !L.why ? ' (Start: Durchschnitt deiner anderen Pläne)' : ''}.` : 'Ziel ~10 harte Sätze pro Muskel und Woche (Schwerpunkte mehr), höchstens 15. Ab nächster Woche lernt Satzwerk dein persönliches Maß.'}</div>
      ${(L.notes || []).length || L.rir ? `<div class="tiny ink2">${esc([].concat(L.notes || [], L.rir && !(L.notes || []).some(n => /Reserve/.test(n)) ? ['Reserve +1 Wdh. in diesem Plan'] : []).join(' · '))}</div>` : ''}
      <div class="tiny muted">Balken = Sätze im Plan · Strich = dein Ziel · ab 15 kaum Zusatznutzen. Mittrainierte Muskeln zählen halb.</div>
      <div class="stack" style="gap:6px">${rows}</div>
      ${once.length && p.days.length >= 3 ? `<div class="tiny" style="color:var(--highlight)">Nur an einem Tag trainiert: ${once.map(m => D.MUSCLES[m]).join(', ')} – besser auf zwei Tage verteilen.</div>` : ''}
      <label class="li" style="cursor:pointer"><div class="grow"><b>Jede Woche automatisch anpassen</b><div class="small muted">Montags: Ziele neu lernen, Plan schrittweise angleichen (höchstens ±2 Sätze je Muskel), vorher Sicherung</div></div><input type="checkbox" data-a="volAuto" ${auto ? 'checked' : ''} style="width:22px;height:22px"></label>
      <div class="row"><button class="btn primary grow" data-a="balanceNow">Plan ausbalancieren</button><button class="btn grow" data-a="volLearnNow">Neu berechnen</button></div></div>`;
  }
  // Anteil der Einheit am Wochenziel: nach ihrem Anteil an den Sätzen des Plans (trainiert kein Tag den Muskel: gleichmäßig)
  function dayTargets(p, di, loc) {
    const v = E.planVolume(p, P(), loc); const T = v.targets; const n = Math.max(1, p.days.length); const out = {};
    for (const m in T) { const tot = v.week[m], dv = v.perDay[di][m]; out[m] = Math.round((tot > 0 ? T[m] * dv / tot : T[m] / n) * 2) / 2; }
    return { T, tU: out, dv: v.perDay[di] };
  }
  function dayVolCard(p, di, loc) {
    const d = p.days[di]; const L = p.learn || {}; const { T, tU, dv } = dayTargets(p, di, loc);
    const one = p.days.length === 1;
    const rows = Object.keys(T).map(m => { const val = Math.round((dv[m] || 0) * 2) / 2, t = tU[m]; const st_ = val < t - 1 ? 'low' : val > t + 1.5 ? 'high' : 'ok';
      const col = { low: 'var(--highlight)', ok: 'var(--lime)', high: 'var(--highlight)' }[st_];
      return `<div class="volrow"><span class="small">${D.MUSCLES[m]}</span><div class="volbar"><i style="width:${Math.min(100, val / 20 * 100)}%;background:${col}"></i><b style="left:${Math.min(100, t / 20 * 100)}%"></b></div><span class="small num" style="color:${col}">${fmt(val)}<span class="muted">/${fmt(t)}</span></span></div>${L.why && L.why[m] ? `<div class="tiny muted volwhy">${esc(L.why[m])}${!one ? ' · Wochenziel ' + T[m] : ''}</div>` : ''}`; }).join('');
    const auto = L.auto !== false && !d.noAuto;
    return `<div class="card stack" id="volCard" style="gap:12px"><b style="font-size:18px">Volumen & Erholung</b>
      <div class="small muted">${one ? 'Diese Einheit trägt das ganze Wochenziel des Plans.' : 'Diese Einheit trägt ihren Anteil am Wochenziel des Plans (nach ihren Sätzen).'} ${L.T ? 'Die Ziele lernt Satzwerk aus deiner Kraftentwicklung, deinem Muskelkater nach dem Training und deiner Erholung.' : 'Ab nächster Woche lernt Satzwerk dein persönliches Maß.'}</div>
      ${(L.notes || []).length || L.rir ? `<div class="tiny ink2">${esc([].concat(L.notes || [], L.rir && !(L.notes || []).some(n => /Reserve/.test(n)) ? ['Reserve +1 Wdh. in diesem Plan'] : []).join(' · '))}</div>` : ''}
      <div class="tiny muted">Balken = Sätze in dieser Einheit · Strich = Ziel für diese Einheit. Mittrainierte Muskeln zählen halb.</div>
      <div class="stack" style="gap:6px">${rows}</div>
      <label class="li" style="cursor:pointer"><div class="grow"><b>Jede Woche automatisch anpassen</b><div class="small muted">Montags schrittweise angleichen (höchstens ±2 Sätze je Muskel), vorher Sicherung</div></div><input type="checkbox" data-a="dayAuto" data-d="${di}" ${auto ? 'checked' : ''} style="width:22px;height:22px"></label>
      <div class="row"><button class="btn primary grow" data-a="balanceDay" data-d="${di}">Einheit ausbalancieren</button><button class="btn grow" data-a="volLearnNow">Neu berechnen</button></div></div>`;
  }
  function dayView(p, di, loc) {
    const d = p.days[di]; const SLp = ssLabels(d.slots); const nd = nextDayIdx();
    const slots = d.slots.filter(s => s.ex[loc]);
    const sets = slots.reduce((t, sl) => { const ex = getEx(sl.ex[loc]); return t + (ex ? E.prescription(sl, ex, P(), p).sets : 0); }, 0);
    const AJ = dayAdjust(di, loc, null); const adjBy = {}, dropBy = {};
    if (AJ && AJ.adj.any) { for (const x of AJ.adj.slots) adjBy[x.id] = x; for (const r of AJ.adj.removed) dropBy[r.slotId] = r; }
    const adjLines = sl => dropBy[sl.id] ? `<div class="adjline">Heute gestrichen: ${esc(dropBy[sl.id].why)}</div>` : adjBy[sl.id] && adjBy[sl.id]._adj.length ? adjBy[sl.id]._adj.map(l => `<div class="adjline">${esc(l)}${adjBy[sl.id]._from && /^Ersetzt/.test(l) ? ' → ' + esc((getEx(adjBy[sl.id].ex[loc]) || {}).name || '') : ''}</div>`).join('') : '';
    const slotRow = (sl, si) => { const ex = getEx(sl.ex[loc]); if (!ex) return `<div class="li"><div class="thumb"></div><div class="grow muted small">Keine passende Übung ${loc === 'home' ? 'zu Hause' : 'im Studio'}</div></div>`; const pr = E.prescription(sl, ex, P(), p); const ro = { main: 'Grundübung', sec: 'Ergänzung', iso: 'Isolation', skill: 'Skill', core: 'Rumpf', cond: 'Kondition' }[sl.r] || '';
      return `<button class="li ${SLp[si] ? 'ss' : ''}" data-a="slotSheet" data-drag="1" data-d="${di}" data-s="${si}">${thumb(ex)}<div class="grow"><div class="ell" style="font-weight:700">${SLp[si] ? `<span class="sstag">${SLp[si]}</span>` : ''}${favMark(ex.id)}${esc(ex.name)}</div><div class="small muted ell">${ro} · ${pr.sets} × ${pr.rr[0]}–${pr.rr[1]}${ex.uni ? ' pro Seite' : ''} · ${pr.rest} s</div></div><span class="chev">${I.chev}</span></button>`; };
    return `<div class="topbar"><button class="iconbtn" data-a="dayBack" aria-label="Zurück">${I.back}</button><div class="grow" style="min-width:0"><div class="eyebrow ell">${esc(p.name || p.splitName)}${di === nd ? ' · als Nächstes' : ''}</div><h1 class="ell" style="font-size:32px">${esc(d.name)}</h1></div><button class="iconbtn" data-a="dayEdit" data-d="${di}" aria-label="Einheit bearbeiten">${I.more}</button></div>
    <div class="stack">
      <div class="card navy stack" style="gap:12px"><div class="minis"><div><b>${slots.length}</b><span>Übungen</span></div><div><b>${sets}</b><span>Sätze</span></div><div><b>${estMinutes(d, loc)}</b><span>Minuten</span></div></div>
        ${st.active ? `<button class="btn primary big" data-a="resume">${I.play} Weiter trainieren</button>` : `<button class="btn primary big" data-a="startWorkout" data-d="${di}" data-l="${loc}">Training starten</button>`}</div>
      <div class="list">${ordShown(d, loc).map(sl => adjLines(sl) + slotRow(sl, d.slots.indexOf(sl))).join('')}<button class="li addrow" data-a="pickEx" data-mode="plan" data-d="${di}"><div class="thumb" style="display:grid;place-items:center">${I.plus.replace('<svg', '<svg width="22" height="22"')}</div> Übung hinzufügen</button></div>
      <div class="tiny muted">Übung gedrückt halten und ziehen, um die Reihenfolge zu ändern. Schwere Übungen kommen immer zuerst.${(() => { const o = d.slots.filter(sl => !sl.ex[loc] && Object.values(sl.ex || {}).some(Boolean)).length; return o ? ' ' + o + (o === 1 ? ' Platz gilt' : ' Plätze gelten') + ' nur für ' + (loc === 'gym' ? 'Zuhause' : 'das Studio') + ' und ' + (o === 1 ? 'ist' : 'sind') + ' hier ausgeblendet.' : ''; })()}</div>
      ${dayVolCard(p, di, loc)}
    </div>`;
  }
  // 3.34: bessere Übungen für den aktiven Plan (je Platz bis zu 3, Favoriten zuerst); „Behalten“ merkt sich das bis zum nächsten Tausch
  // 3.63: Ort ≥ 28 Tage (oder nie) nicht trainiert = ruhend → dort keine Vorschläge, bis er wieder dort trainiert
  const locDormant = loc => { if (!st.workouts.length) return false; const cut = E.todayISO(new Date(Date.now() - 28 * 864e5)); return !st.workouts.some(w => w.loc === loc && w.date >= cut); };
  /* 4.13 (Nutzerwunsch 21.12.: „Übungen wechseln wirklich nur, wenn es muss – über längere Zeit, mehrere Trainings keine Steigerung“):
     Stillstand = Plateau-Leiter Stufe ≥ 2 (mind. 2 × 3 Einheiten ohne Bestwert, ≥ 3 Einheiten in 28 Tagen). Ohne Verlauf (neue Übung) wird nie getauscht. */
  function stuckEx(id) { const x = (P().plat || {})[id]; return !!(x && x.after && x.after.done && !x.after.up); } // 4.19: Plateau, und die übernommene Änderung hat nicht geholfen
  function betterList(p, loc) {
    const no = P().betterNo || {}; const out = []; if (locDormant(loc)) return out;
    p.days.forEach((d, di) => d.slots.forEach((sl, si) => { const id = sl.ex && sl.ex[loc]; if (!id || no[sl.id + '@' + loc] === id || !stuckEx(id)) return; const o = E.betterOptions(d, si, loc, P()); if (o.length) out.push({ d, di, sl, si, cur: getEx(id), o }); }));
    return out;
  }
  // 3.64: Lücken im Wochenplan (Muskeln unter 60 % des Wochenziels) mit Vorschlag – ein Tipp fügt die Übung hinzu, der Plan ändert sich nie von selbst
  // 3.66: Tag B passend zu Tag A – nur wenn an diesem Ort ein Tag in 8 Wochen ≥ 3× lief und ein anderer nie (E.complementDay)
  function tagbInfo() {
    const p = plan(); if (!p || !p.days || p.days.length < 2 || st.active) return null;
    const loc = st.homeLoc || curLoc(); if (locDormant(loc) || !(p.locs || [loc]).includes(loc)) return null;
    const no = P().tagbNo || {}; if (no[p.id + '@' + loc] && no[p.id + '@' + loc] > E.todayISO()) return null;
    const cut = E.todayISO(new Date(Date.now() - 56 * 864e5)); const ws = st.workouts.filter(w => w.loc === loc && w.date >= cut && (!w.planId || w.planId === p.id));
    const cnt = p.days.map(d => ws.filter(w => w.dayId === d.id).length); const aIdx = cnt.indexOf(Math.max(...cnt)); if (cnt[aIdx] < 3) return null;
    const bIdx = p.days.findIndex((d, i) => i !== aIdx && !cnt[i] && !d.off); if (bIdx < 0) return null;
    const key = [p.id, loc, aIdx, bIdx, Store.wv, JSON.stringify(p.days[aIdx].slots).length, (P().favs || []).join()].join('|');
    if (tagbInfo.k !== key) { tagbInfo.k = key; try { tagbInfo.r = E.complementDay(p, P(), loc, aIdx); } catch (e) { tagbInfo.r = null; } }
    return tagbInfo.r ? { p, loc, aIdx, bIdx, r: tagbInfo.r } : null;
  }
  function tagbCard() {
    const t = tagbInfo(); if (!t) return ''; const a = t.p.days[t.aIdx], b = t.p.days[t.bIdx];
    return `<div class="card stack" style="gap:10px"><div><div class="eyebrow">Passend zu ${esc(a.name)} · ${LOCN[t.loc]}</div><b style="font-size:17px">Ein zweiter Tag, der Spaß macht</b></div><div class="small muted">${esc(a.name)} lief zuletzt immer, ${esc(b.name)} nie. Neuer Vorschlag für ${esc(b.name)}: ${esc(t.r.slots.map(sl => getEx(sl.ex[t.loc]).name).join(', '))} – ergänzt genau, was ${esc(a.name)} fehlt.</div><div class="row" style="gap:8px"><button class="btn sm grow" data-a="tagbShow">Ansehen</button><button class="btn ghost sm" data-a="tagbNo">Später</button></div></div>`;
  }
  /* ================= Splits (4.43, Nutzerwunsch 26.12.) =================
     Jeder Split ist ein eigener Plan in `profile.plans` (`sp` = 1–3 Trainings). Liste = einzige Karte „Trainingspläne“ (`plansCard`, 4.44), Tipp → `splitView`: die Trainings groß,
     jedes startbar (auch ohne Aktivieren), Übungen antippen = tauschen/Sätze/entfernen (`SHEETS.spEx`). Vorschlag der App = `st.draft`, gespeichert erst auf Tipp. */
  const spKind = x => x.sp ? ['', 'Ein Training', 'Zweier-Split', 'Dreier-Split'][x.sp] : x.days.length + (x.days.length === 1 ? ' Training' : ' Trainings');
  const spLoc = x => x.place || curLoc();
  const spCur = () => st.draft || ((P().plans || []).find(x => x.id === st.planSee) || null);
  const spSaved = x => { if (st.draft === x) return; if (!x.custom) x.edited = true; Store.saveProfile(); };
  const spMin = (x, d, loc) => { const m = estMinutes(d, loc, P(), x); return SOLO ? m : Math.min(m, E.btnCaps(P())[1]); };
  const spNext = x => x.id === P().planId ? nextDayIdx() : (x.next || 0) % x.days.length;
  // 4.44 (Nutzerwunsch 26.12.: „nur eine von den beiden Kacheln“): einzige Karte für Pläne und Trainings; aktiver Plan zuerst
  function planSub(x, loc, act) {
    const l = x.place || loc, D_ = x.days.filter(d => !d.off && d.slots.some(sl => sl.ex[l])); if (!D_.length) return 'Noch leer';
    if (D_.length === 1) return `${exN(D_[0].slots.filter(sl => sl.ex[l]).length)} · ${spMin(x, D_[0], l)} min`;
    const nx = act && x.days[spNext(x)]; return nx ? 'Als Nächstes: ' + esc(nx.name) : D_.length + ' Trainings im Wechsel';
  }
  function plansCard(loc, seg) {
    const act = actPlanId(); const L = (P().plans || []).filter(x => !x.place || x.place === loc).filter(x => x.id !== act || plan() !== x);
    return `<div class="card planscard dayscard"><div class="row between dch"><b class="ctitle">Weitere Pläne</b>${seg || ''}</div>
      ${L.map(x => `<button class="dayrow row planrow" data-a="spOpen" data-id="${x.id}"><span class="grow dayb"><b class="ell">${esc(x.name || x.splitName)}</b><span class="small muted ell">${planSub(x, loc, x.id === act)}</span></span>${x.id === act ? '<span class="lnk">Aktiv</span>' : ''}<span class="chev">${I.chev}</span></button>`).join('')}
      <button class="btn ghost sm dayadd" data-a="planNew">Neuer Plan</button></div>`;
  }
  /* 4.46 (Nutzerwunsch 26.12.: „Training Reiter ist jetzt so leer“): aktiver Plan offen im Plan-Reiter – Trainings zum Umschalten (nächstes vorgewählt, `st.planSel`), alle Übungen mit
     Bild, Sätzen und Wdh.; Übung antippen = Erklärung, Ändern nur über „Bearbeiten“ (`dayView`). */
  // 4.47.1: Knöpfe je Training nie abgeschnitten: „Ganzkörper A/B/C“ → „Training A/B/C“ (Planname steht schon darüber); zu lange eigene Namen → Leiste zum Wischen
  function dayTabs(D_) { const m = D_.map(d => /^(.{4,}) ([A-Z]|\d)$/.exec(d.name || '')); return m.every(x => x && x[1] === m[0][1]) && new Set(m.map(x => x[2])).size === m.length ? m.map(x => 'Training ' + x[2]) : D_.map(d => d.name || ''); }
  function activeCard(p, loc) {
    const D_ = p.days, many = D_.length > 1, nx = spNext(p); let i = D_.findIndex(d => d.id === st.planSel); if (i < 0) i = Math.max(0, nx); const d = D_[i]; if (!d) return '';
    const sl = ordShown(d, loc).filter(q => getEx(q.ex[loc])); const R = sl.map(q => ({ ex: getEx(q.ex[loc]), pr: E.prescription(q, getEx(q.ex[loc]), P(), p) }));
    const info = sl.length ? `${exN(sl.length)} · ${R.reduce((t, r) => t + r.pr.sets, 0)} Sätze · ${spMin(p, d, loc)} min` : 'Noch leer';
    const tag = d.off ? 'Ausgeschaltet' : many && i === nx ? 'Als Nächstes' : '';
    const tb = dayTabs(D_), fit = D_.length <= 3 && tb.every(n => n.length <= (D_.length === 3 ? 11 : 17));
    return `<div class="card actcard stack">${many ? (fit ? `<div class="seg">${D_.map((x, k) => `<button data-a="planSel" data-id="${x.id}" aria-pressed="${k === i}"><span class="ell">${esc(tb[k])}</span></button>`).join('')}</div>` : `<div class="chips gchips">${D_.map((x, k) => `<button class="gchip ${k === i ? 'on' : ''}" data-a="planSel" data-id="${x.id}" aria-pressed="${k === i}">${esc(tb[k])}</button>`).join('')}</div>`) : ''}
      <div class="row between actinfo"><span class="small ink2 num">${info}</span>${tag ? `<span class="small acttag">${tag}</span>` : ''}</div>
      ${R.length ? `<div class="actlist">${R.map(({ ex, pr }) => `<button class="row" data-a="exInfo" data-id="${ex.id}">${thumb(ex)}<span class="grow"><b class="ell">${esc(ex.name)}</b><span class="small muted num">${pr.sets} × ${rrText(pr.rr, ex)}${ex.uni ? ' pro Seite' : ''}</span></span><span class="chev">${I.chev}</span></button>`).join('')}</div>` : ''}
      <div class="row" style="gap:8px"><button class="btn ${sl.length && !st.active ? '' : 'grow'}" data-a="dayOpen" data-d="${i}">Bearbeiten</button>${sl.length && !st.active ? `<button class="btn primary grow" data-a="startWorkout" data-d="${i}" data-l="${loc}">Starten</button>` : ''}</div></div>`;
  }
  function splitView(x) {
    const loc = spLoc(x), draft = st.draft === x, act = !draft && x.id === actPlanId(), nx = spNext(x), many = x.days.length > 1, word = x.sp > 1 ? 'Split' : 'Plan', live = !draft && x.id === P().planId; // live = aktiver Plan: volle Bearbeitung (Wdh., Pausen, Reihenfolge) und an/aus
    const card = (d, i) => {
      const sl = d.slots.filter(q => q.ex[loc] && getEx(q.ex[loc])); const h = heroEx(d, loc); const open = draft || !many || !sl.length || (st.spOpen || {})[d.id];
      return `<div class="card navy spday stack" style="gap:12px"><div class="row" style="gap:14px"><div class="grow stack" style="gap:4px;min-width:0"><div class="eyebrow">${many ? `Training ${i + 1} von ${x.days.length}` : 'Dein Training'}${d.off ? ' · ausgeschaltet' : !draft && many && i === nx ? ' · als Nächstes' : ''}</div><h2 class="clamp2" style="font-size:26px">${esc(d.name)}</h2><div class="small ink2 num">${sl.length ? `${exN(sl.length)} · ${sl.reduce((t, q) => t + q.sets, 0)} Sätze · ${spMin(x, d, loc)} min` : 'Noch leer'}</div></div>${h ? `<div class="figtile" style="width:80px;height:80px">${figSVG(h)}</div>` : ''}</div>
        ${!draft && sl.length ? (st.active ? '' : `<button class="btn primary big" data-a="spStart" data-d="${i}">Training starten</button>`) : ''}
        ${open ? `<div class="spex">${ordShown(d, loc).map(q => { const k = d.slots.indexOf(q), ex = getEx(q.ex[loc]); return ex ? `<button class="row" data-a="spEx" data-d="${i}" data-s="${k}"><span class="grow ell">${esc(ex.name)}</span><span class="small muted num">${q.sets} Sätze</span><span class="chev">${I.chev}</span></button>` : ''; }).join('')}</div>
          <div class="row" style="gap:8px"><button class="btn sm grow" data-a="pickEx" data-mode="sp" data-d="${i}">Übung hinzufügen</button>${live ? `<button class="btn sm" data-a="dayOpen" data-d="${i}">Bearbeiten</button>` : `<button class="btn sm" data-a="spName" data-d="${i}">Name</button>`}</div>` : ''}
        ${!draft && many && (sl.length || live) ? `<div class="row" style="gap:8px">${sl.length ? `<button class="btn ghost sm grow" data-a="spFold" data-id="${d.id}">${open ? 'Übungen einklappen' : 'Übungen ansehen'}</button>` : ''}${live && many ? `<button class="btn ghost sm grow" data-a="dayOnOff" data-d="${i}">${d.off ? 'Einschalten' : 'Ausschalten'}</button>` : ''}</div>` : ''}</div>`; };
    return `<div class="topbar"><button class="iconbtn" data-a="spBack" aria-label="Zurück">${I.back}</button><div class="grow" style="min-width:0"><div class="eyebrow ell">${draft ? 'Vorschlag · ' : ''}${spKind(x)}${act ? ' · aktiv' : ''}</div><h1 class="clamp2" style="font-size:${(x.name || x.splitName || '').length > 14 ? 22 : 28}px;line-height:1.15">${esc(x.name || x.splitName)}</h1></div>${draft ? '' : `<button class="iconbtn" data-a="planOpen" data-id="${x.id}" aria-label="Plan verwalten">${I.more}</button>`}</div>
    <div class="stack spl">${draft ? '<div class="small muted spnote">Noch nicht gespeichert. Tippe eine Übung an, um sie zu tauschen, zu ändern oder zu entfernen.</div>' : ''}
      ${x.days.map(card).join('')}
      ${draft ? `<div class="stack spfoot" style="gap:10px"><button class="btn primary big" data-a="spSave" data-act="1">Speichern und aktivieren</button><button class="btn" data-a="spSave">Nur speichern</button><button class="btn ghost" data-a="spDrop">Verwerfen</button></div>`
        : act ? (many ? '<div class="small muted spnote">Aktiv: Die Trainings kommen auf der Übersicht immer abwechselnd.</div>' : '') : `<div class="stack spfoot" style="gap:8px"><button class="btn primary big" data-a="spAct" data-id="${x.id}">${word} aktivieren</button><div class="small muted">${many ? 'Dann kommen die Trainings auf der Übersicht immer abwechselnd. ' : ''}Dein bisheriger Plan bleibt gespeichert.</div></div>`}
    </div>`;
  }
  function planView() {
    if ((st.draft || st.planSee) && !(st.planDay && !st.draft && st.planSee === P().planId)) { const x = spCur(); if (x) return splitView(x); st.planSee = null; }
    if (placeMismatch()) return `<div class="topbar"><h1>Plan</h1><button class="btn sm" data-a="plans" style="margin-left:auto">Pläne</button></div><div class="stack">${noPlanCard()}</div>`;
    const p = plan(); const loc = p.place || st.planLoc || defLoc(); const wi = E.weekInfo(p, P());
    if (st.planDay) { const di = p.days.findIndex(d => d.id === st.planDay); if (di >= 0) return dayView(p, di, loc); st.planDay = null; }
    const nm = p.name || p.splitName || 'Plan';
    // 4.24: Titel = Planname; Wochenleiste nur noch auf der Übersicht. 4.46: aktiver Plan offen (`activeCard`), darunter die übrigen („Weitere Pläne“, Tipp → `splitView`)
    return `${trainSegHtml()}<div class="topbar"><h1 class="ell${nm.length > 12 ? ' long' : ''}">${esc(nm)}</h1><button class="iconbtn" data-a="planTools" aria-label="Plan verwalten">${I.more}</button></div>
    <div class="stack">
      ${(() => { const n = betterList(p, loc).length; return n ? `<button class="card row bettercard" style="width:100%;text-align:left;gap:12px" data-a="betterOpen"><div class="grow" style="min-width:0"><b>Bessere Übungen gefunden</b><div class="small muted ell">${n === 1 ? 'Für 1 Übung' : 'Für ' + n + ' Übungen'} gibt es passendere – du entscheidest</div></div><span class="chev">${I.chev}</span></button>` : ''; })()}
      <button class="card cyccard row" data-a="cycleSheet"><b class="ctitle">Woche ${wi.w} · ${wi.label}</b>
        <span class="cycbar grow">${wi.deload ? '<span class="cur"><i></i></span>' : Array.from({ length: wi.cyc }, (_, k) => `<span class="${k + 1 === wi.wave ? 'cur' : k + 1 < wi.wave ? 'past' : ''}"><i></i></span>`).join('')}</span><span class="chev">${I.chev}</span></button>
      ${activeCard(p, loc)}
      ${plansCard(loc, p.place ? locSeg('mini-seg') : locs().length > 1 ? `<div class="seg mini-seg">${['home', 'gym'].map(l => `<button data-a="planLoc" data-l="${l}" aria-pressed="${loc === l}">${LOCN[l]}</button>`).join('')}</div>` : '')}
          </div>`;
  }

  /* ================= Übungen ================= */
  const LVL = [[1, 'Einsteiger'], [2, 'Leicht'], [3, 'Mittel'], [4, 'Fortgeschritten'], [5, 'Profi']];
  function libList() {
    const eqs = new Set([...E.locEquip(P(), 'home'), ...(locs().includes('gym') ? E.locEquip(P(), 'gym') : [])]);
    const q = st.libQ.trim().toLowerCase(); const F = st.libF || {};
    const trained = new Set(st.workouts.flatMap(w => w.exercises.map(e => e.exId)));
    return E.allExercises(P()).filter(ex => (!q || ex.name.toLowerCase().includes(q) || (D.PATTERNS[ex.pat] || '').toLowerCase().includes(q) || (ex.alias || []).some(a => String(a).toLowerCase().includes(q)) || String(ex.info || '').toLowerCase().includes(q) || ex.prim.some(m => D.MUSCLES[m].toLowerCase().includes(q)))
      && (!F.group || D.GROUPS[F.group].some(m => ex.prim.includes(m))) && (!F.lvl || ex.lvl === F.lvl) && (!F.pat || ex.pat === F.pat) && (!F.eq || ex.eq.includes(F.eq))
      && (!st.libAvail || st.libTab === 'fav' || st.libTab === 'own' || E.available(ex, eqs)) && (st.libTab !== 'own' || ex.custom) && (st.libTab !== 'mine' || trained.has(ex.id)) && (st.libTab !== 'fav' || isFav(ex.id)))
      .sort((a, b) => a.pat.localeCompare(b.pat) || (a.rank || a.lvl) - (b.rank || b.lvl));
  }
  function libResults() {
    const list = libList(); const F = st.libF || {};
    const key = JSON.stringify([st.libQ, F, st.libAvail, st.libTab]);
    if (key !== st.libKey) { st.libKey = key; st.libMax = 40; }
    const max = st.libMax || 40;
    return `<div class="row between"><span class="small muted">${list.length} Übungen</span>${(F.lvl || F.group || F.pat || F.eq) ? '<button class="btn ghost sm" data-a="libReset">Filter zurücksetzen</button>' : ''}</div>
      ${list.length ? `${(() => { // nach Kategorie gruppiert, mit Überschrift
        const groups = []; for (const ex of list.slice(0, max)) { const g = groups[groups.length - 1]; if (g && g.pat === ex.pat) g.items.push(ex); else groups.push({ pat: ex.pat, items: [ex] }); }
        const row = ex => `<button class="exrow" data-a="exInfo" data-id="${ex.id}"><div class="figtile">${figSVG(ex)}</div><div class="grow"><b class="ell">${esc(ex.name)}</b><span class="ell">${ex.prim.map(m => D.MUSCLES[m]).join(', ')} · ${ex.eq.map(e => D.EQUIP[e]).join(' + ')}</span></div><div class="exmeta">${isFav(ex.id) ? `<span class="favdot" aria-label="Favorit">${I.check}</span>` : ''}${ex.lvl ? `<small class="lvlbar" aria-label="Schwierigkeit ${ex.lvl} von 5">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= ex.lvl ? 'on' : ''}"></i>`).join('')}</small>` : ''}</div></button>`;
        return groups.map(g => `<div class="grouphead">${esc(D.PATTERNS[g.pat] || g.pat)}<span>${list.filter(x => x.pat === g.pat).length}</span></div><div class="exlist">${g.items.map(row).join('')}</div>`).join(''); })()}${list.length > max ? `<button class="btn" data-a="libMore">Mehr anzeigen (${list.length - max} weitere)</button>` : ''}` : `<div class="empty">${st.libTab === 'own' ? 'Noch keine eigenen Übungen. Über „Neue eigene Übung“ anlegen.' : st.libTab === 'mine' ? 'Noch keine Übung trainiert.' : st.libTab === 'fav' ? 'Noch keine Favoriten. Öffne eine Übung und tippe auf den ★.' : 'Keine Übung gefunden.'}</div>`}`;
  }
  function libView() {
    const F = st.libF || {};
    const chip = (k, label, val) => `<button class="chip ${val ? 'set' : ''}" data-a="libFilter" data-k="${k}">${val ? esc(val) : label} ▾</button>`;
    return `<div class="topbar"><h1>Übungen</h1><button class="iconbtn" data-a="customEx" aria-label="Eigene Übung">${I.plus}</button></div>
    <div class="stack">
      <div class="toptabs"><button data-a="libTab" data-k="all" aria-pressed="${!['mine', 'fav', 'own'].includes(st.libTab)}">Alle</button><button data-a="libTab" data-k="fav" aria-pressed="${st.libTab === 'fav'}">Favoriten</button><button data-a="libTab" data-k="mine" aria-pressed="${st.libTab === 'mine'}">Trainiert</button><button data-a="libTab" data-k="own" aria-pressed="${st.libTab === 'own'}">Eigene</button></div>
      ${st.libTab === 'own' ? `<div class="row" style="gap:10px"><div class="grow small muted">Antippen zum Ansehen, Bearbeiten oder Löschen.</div><button class="btn sm" data-a="customEx">${I.plus} Neue eigene Übung</button></div>` : ''}
      ${st.libTab === 'fav' ? `<div class="card lime" style="padding:14px 16px"><b>Deine Lieblingsübungen</b><div class="small" style="opacity:.75">Mit ★ markierte Übungen gelten als „kann ich und vertrage ich“: Der Plan wählt sie bevorzugt, wenn die Ausrüstung da ist, sie an eine passende Stelle passen und höchstens 2 Stufen über deinem Level liegen. Maximal 2× pro Woche. Aufbau, Sätze und Volumen bestimmt weiter der Algorithmus.</div></div>` : ''}
      <label class="search">${I.search}<input id="libq" data-in="libQ" type="search" placeholder="Übungen suchen …" value="${esc(st.libQ)}" aria-label="Übungen suchen"></label>
      <div class="chips gchips"><button class="gchip ${F.group ? '' : 'on'}" data-a="libGrp" data-g="">Alle</button>${Object.keys(D.GROUPS).map(g => `<button class="gchip ${F.group === g ? 'on' : ''}" data-a="libGrp" data-g="${g}">${g}</button>`).join('')}</div>
      <div class="chips">${chip('lvl', 'Schwierigkeit', F.lvl && LVL[F.lvl - 1][1])}${chip('pat', 'Kategorie', F.pat && D.PATTERNS[F.pat])}${chip('eq', 'Ausrüstung', F.eq && D.EQUIP[F.eq])}<button class="chip ${st.libAvail ? 'on' : ''}" data-a="libAvailT">Meine Geräte</button></div>
      <div class="stack" id="libRes">${libResults()}</div>
    </div>`;
  }

  /* ================= Fortschritt ================= */
  // 4.24: vier kurze Unterseiten; PSUB = Unterseiten mit Zurück → wohin
  const PSUB = { records: 'power', badges: 'history', body: 'history' };
  function progView() {
    const seg = st.progSeg || 'overview', main = PSUB[seg] || seg;
    const tabs = [['overview', 'Kurz'], ['muscles', 'Muskeln'], ['power', 'Kraft'], ['history', 'Verlauf']];
    const body = { overview: progOverview, muscles: progMuscles, power: progPower, history: progHistory, records: progRecords, badges: progBadges, body: progBody }[seg]();
    if (PSUB[seg]) return `<div class="topbar"><button class="iconbtn" data-a="navBack" aria-label="Zurück">${I.back}</button><h1>${{ records: 'Rekorde', badges: 'Erfolge', body: 'Körpergewicht' }[seg]}</h1></div><div class="stack">${body}</div>`;
    // 4.25: beide Knopfreihen zusammen oben fest (vorher schob sich die untere beim Scrollen unter die obere); Titel „Analyse“ entfällt, steht schon auf dem Knopf
    const sub = `<div class="seg progseg">${tabs.map(([k, n]) => `<button data-a="progSeg" data-k="${k}" aria-pressed="${main === k}">${n}</button>`).join('')}</div>`;
    return `${trainSegHtml().replace(/<\/div>$/, sub + '</div>')}<div class="stack anastack">${body}</div>`;
  }
  function badgeList() {
    const W = st.workouts; const n = W.length;
    const sets = W.reduce((t, w) => t + w.exercises.reduce((u, e) => u + e.sets.length, 0), 0);
    const prs = W.reduce((t, w) => t + ((w.prs || []).length), 0);
    const vol = W.reduce((t, w) => t + (w.vol || 0), 0);
    const early = W.some(w => new Date((w.ts || 0) - (durOk(w.dur) ? w.dur : 0) * 1000).getHours() < 8);
    const skill = W.some(w => w.exercises.some(e => { const x = getEx(e.exId); return x && x.role === 's'; }));
    const both = new Set(W.map(w => w.loc)).size > 1;
    const streak = weeksStreak();
    return [
      ['1', 'Erster Schritt', 'Erstes Training gespeichert', n >= 1], ['10', 'Dranbleiber', '10 Trainings', n >= 10], ['25', 'Routine', '25 Trainings', n >= 25], ['50', 'Eisern', '50 Trainings', n >= 50], ['100', 'Legende', '100 Trainings', n >= 100],
      ['4W', 'Serie', '4 Wochen am Stück', streak >= 4], ['12W', 'Unaufhaltsam', '12 Wochen am Stück', streak >= 12],
      ['PR', 'Rekordjäger', 'Erster persönlicher Rekord', prs >= 1], ['10', 'Rekordserie', '10 Rekorde', prs >= 10],
      ['500', 'Satzwerk', '500 Sätze', sets >= 500], ['10t', 'Schwerlast', '10 Tonnen bewegt', vol >= 10000],
      ['6h', 'Frühaufsteher', 'Training vor 8 Uhr', early], ['S', 'Artist', 'Einen Skill trainiert', skill], ['2×', 'Flexibel', 'Zuhause und im Studio', both]
    ];
  }
  function progBadges() {
    const b = badgeList(); const got = b.filter(x => x[3]).length;
    return `<div class="card lav stack" style="gap:6px"><b>${got} von ${b.length} Erfolgen</b><div class="meter" style="background:rgba(20,20,22,.12)"><i style="width:${got / b.length * 100}%;background:#141416"></i></div></div>
      <div class="badges">${b.map(([ic, t, d, ok]) => `<div class="badge ${ok ? 'got' : ''}"><div class="ic">${ic}</div><b>${t}</b><span>${d}</span></div>`).join('')}</div>`;
  }
  function weeksStreak() {
    const target = Math.max(1, Math.min(+((P().answers || {}).days) || 3, 7) - 1);
    let n = 0; let ws = E.startOfWeek();
    const count = s => st.workouts.filter(w => w.date >= E.todayISO(s) && w.date < E.todayISO(new Date(s.getTime() + 7 * 864e5))).length;
    if (count(ws) >= target) n++;
    for (let i = 0; i < 104; i++) { ws = new Date(ws.getTime() - 7 * 864e5); if (count(ws) >= target) n++; else break; }
    return n;
  }
  /* 3.70: Lernmodell nur als Anzeige (ändert keine Empfehlung) */
  /* 3.73 (Phase 6): Feedbackschleife. profile.recLog (nur anhängen, höchstens 400): je gezeigtem Startfenster-Vorschlag
     {id, date, kind, sid, text, exId, acc, src}. Nach ≥ 2 Tagen füllt recLogFill „after.perf“ = beste Satzleistung der nächsten Einheit
     dieser Übung gegen die letzte davor (%), nach 28 Tagen ohne Einheit „after.none“. Nur Statistik – ändert keine Regel. */
  function recLogAdd(X, s) {
    const p = P(); if (!p || !X || !X.sug || !X.sug.length) return; const day = X.day; const loc = s.l;
    const log = p.recLog = Array.isArray(p.recLog) ? p.recLog : []; const d = E.todayISO();
    for (const x of X.sug) { const sl = x.slotId && day && day.slots ? day.slots.find(q => q.id === x.slotId) : null;
      const exId = sl ? sl.ex[loc] : x.add ? x.add.exId : null;
      log.push({ id: uid(), date: d, kind: String(x.id).split(':')[0] + (x.lm ? ':lm' : ''), sid: x.id, text: x.text, exId: exId || null, acc: !!X.sgOn(x.id), src: 'satzwerk' }); }
    if (log.length > 400) log.splice(0, log.length - 400);
    Store.saveProfile();
  }
  function recLogFill() {
    const p = P(); if (!p || !Array.isArray(p.recLog)) return; const today = E.todayISO(); let ch = false;
    const age = d => Math.round((new Date(today + 'T12:00:00') - new Date(d + 'T12:00:00')) / 864e5);
    for (const r of p.recLog) { if (r.after || !r.exId || age(r.date) < 2) continue; const ex = getEx(r.exId); if (!ex) { r.after = { none: true }; ch = true; continue; }
      const h = histOf(r.exId); const bw = E.bodyweight(p);
      const before = h.filter(x => x.date < r.date).pop(), next = h.find(x => x.date > r.date);
      if (before && next) { const b = E.sessionBest(ex, before.entry, before.bw || bw), n = E.sessionBest(ex, next.entry, next.bw || bw); if (b > 0 && n > 0) { r.after = { perf: Math.round((n / b - 1) * 1000) / 10, date: next.date }; ch = true; continue; } }
      if (age(r.date) > 28) { r.after = { none: true }; ch = true; } }
    if (ch) Store.saveProfile();
  }
  /* 4.8 (Auftrag 18.12.): Entscheidungsprotokoll. profile.decLog (nur anhängen, ≤ 300): {t, date, rule, area, old, neu, why, data, expect, result, exs}.
     Jede automatische oder bestätigte Änderung (Deload, Volumen/Experiment, Gewichtssteigerung, gelernte Pause, Plan-Lücke, Tag B, Plateau) steht mit Grund drin.
     decLogFill: nach ≥ 14 Tagen result = Leistungsänderung der betroffenen Übungen (beste Satzleistung danach gegen davor, %), nach 42 Tagen ohne Daten {none}. Nur Anzeige. */
  function decLog(rule, area, old, neu, why, opt) {
    const p = P(); if (!p) return; opt = opt || {};
    const log = p.decLog = Array.isArray(p.decLog) ? p.decLog : [];
    log.push({ t: Date.now(), date: E.todayISO(), rule, area, old: old == null ? '' : String(old), neu: neu == null ? '' : String(neu), why: why || '', data: opt.data || null, expect: opt.expect || '', result: null, exs: opt.exs || [] });
    if (log.length > 300) log.splice(0, log.length - 300);
    Store.saveProfile();
  }
  function decMainIds(muscle) { const p = plan(); const out = new Set(); if (!p) return []; for (const d of p.days) for (const sl of d.slots) { if (sl.r !== 'main' && sl.r !== 'sec') continue; for (const l of p.locs || []) { const ex = sl.ex[l] && getEx(sl.ex[l]); if (ex && (!muscle || ex.prim.includes(muscle))) out.add(ex.id); } } return [...out]; }
  function decLogFill() {
    const p = P(); if (!p || !Array.isArray(p.decLog)) return; const today = E.todayISO(); let ch = false; const bw = E.bodyweight(p);
    const age = d => Math.round((new Date(today + 'T12:00:00') - new Date(d + 'T12:00:00')) / 864e5);
    for (const r of p.decLog) { if (r.result || age(r.date) < 14) continue;
      const ps = []; for (const id of r.exs || []) { const ex = getEx(id); if (!ex) continue; const h = histOf(id); const before = h.filter(x => x.date <= r.date).pop(); const aft = h.filter(x => x.date > r.date && age(x.date) >= 0);
        if (!before || !aft.length) continue; const b = E.sessionBest(ex, before.entry, before.bw || bw), n = Math.max(...aft.map(x => E.sessionBest(ex, x.entry, x.bw || bw))); if (b > 0 && n > 0) ps.push((n / b - 1) * 100); }
      if (ps.length) { r.result = { perf: Math.round(ps.reduce((t, x) => t + x, 0) / ps.length * 10) / 10, n: ps.length }; ch = true; }
      else if (age(r.date) > 42) { r.result = { none: true }; ch = true; } }
    if (ch) Store.saveProfile();
  }
  const in7 = () => E.todayISO(new Date(Date.now() + 7 * 864e5));
  function decChecks() { // Deload-Ende erkennen (läuft über das Datum aus) und protokollieren
    const p = plan(), pr = P(); if (!p || !pr) return; const t = E.todayISO();
    for (const q of pr.plans || [p]) if (q.forceDeload && q.forceUntil && q.forceUntil <= t) { q.forceDeload = false; q.deloadUntil = q.forceUntil; q.forceUntil = null; Store.saveProfile(); } // 4.40: von Hand oder aus dem Wochenbericht gestartete leichtere Woche endet nach 7 Tagen (vorher blieb sie, bis man sie ausschaltete)
    if (p.deloadUntil && p.deloadUntil <= t && pr.decDlEnd !== p.deloadUntil) { pr.decDlEnd = p.deloadUntil; decLog('deload-ende', 'Deload', 'Deload-Woche', 'normal', 'Leichte Woche ist um – die Wochen zählen neu', { exs: decMainIds(), expect: 'Leistung steigt wieder' }); }
  }
  /* 4.19 (Auftrag 22.12.): Plateau-Finder. Erst den Grund suchen, dann genau EINE Änderung vorschlagen; ersetzt die feste Stufenleiter aus 4.8 (profile.plateau bleibt nur noch liegen).
     profile.plat[exId] = {st: 'open'|'yes'|'no'|'done', d, pf (Belege), why (Grund mit Zahlen), kind, base {val, maxW, w, reps, sec}, at, slotId, planId, old, after, tried[]}
     kind: rhythm (regelmäßiger) · hold (Gewicht halten) · set (+1 Satz) · rr (Wdh.-Bereich) · swap (Variante, fragt beim nächsten Trainingsstart) · tip (nur Hinweis) */
  const platKeep = () => new Set(Object.values((P() || {}).plat || {}).filter(x => x.st === 'yes' && x.kind === 'set').map(x => x.slotId)); // Plätze mit übernommenem Zusatzsatz: keine Gegenempfehlung, solange geprüft wird
  const platBw = () => E.bodyweight(P());
  function platSlot(exId) { const p = plan(); if (!p) return null; const L = [defLoc()].concat((p.locs || []).filter(l => l !== defLoc())); for (const loc of L) for (let di = 0; di < p.days.length; di++) { if (p.days[di].off) continue; const sl = p.days[di].slots.find(x => x.ex && x.ex[loc] === exId); if (sl) return { p, di, day: p.days[di], sl, loc }; } return null; }
  function platKind(ex, why, tried) {
    if (why.cause === 'rare') return { kind: 'rhythm' }; if (why.cause === 'rec') return { kind: 'hold' };
    const S = platSlot(ex.id); if (!S) return { kind: 'tip' }; const c = E.prescription(S.sl, ex, P(), S.p); const has = k => tried.includes(k) || k === 'rr' && Array.isArray((P().exRR || {})[ex.id]); /* 4.60: selbst gewählter Wdh.-Bereich wird nicht infrage gestellt */
    if (why.cause === 'sets' && !has('set') && (S.sl.sets || 0) < (S.sl.r === 'main' || S.sl.r === 'sec' ? 5 : 4)) { const m = ex.prim[0]; const day = E.planVolume(S.p, P(), S.loc).perDay[S.di] || {}; if ((day[m] || 0) + 1 <= 11) return { kind: 'set', slotId: S.sl.id, planId: S.p.id, old: S.sl.sets, neu: S.sl.sets + 1 }; }
    if (!has('rr') && ex.kind !== 'hold' && S.sl.r !== 'skill' && S.sl.r !== 'core' && S.sl.r !== 'cond') return { kind: 'rr', slotId: S.sl.id, planId: S.p.id, old: c.rr, oldCust: S.sl.custRR || null, neu: E.plateauRR(S.sl.r, c.rr, ex) };
    if (!has('swap')) { const a = swapAlts(ex, S.sl, S.loc, S.day.slots.map(x => x.ex[S.loc]))[0]; if (a) return { kind: 'swap', slotId: S.sl.id, planId: S.p.id, dayId: S.day.id, loc: S.loc, old: ex.id, neu: a.ex.id }; }
    return { kind: 'tip' };
  }
  function platScan() {
    const pr = P(); const p = plan(); if (!pr || !p || !st.workouts.length) return; const t = E.todayISO(); const PL = pr.plat = pr.plat || {}; let ch = false; const W = allW(), bw = platBw();
    const ids = new Set(Object.keys(PL)); for (const d of p.days) if (!d.off) for (const sl of d.slots) for (const l in sl.ex || {}) if (sl.ex[l]) ids.add(sl.ex[l]);
    const c28 = E.todayISO(new Date(Date.now() - 28 * 864e5)); const first = st.workouts.reduce((m, w) => w.date < m ? w.date : m, t); const wk = Math.max(1, Math.min(4, (Date.now() - new Date(first + 'T12:00:00')) / (7 * 864e5)));
    let vol = null, T = null;
    for (const id of ids) {
      const ex = getEx(id); if (!ex || ex.hidden) continue; const x = PL[id]; const isNew = h => !x || !x.at || h.date > x.at;
      if (x && x.st === 'yes') { if (x.after && x.after.done) continue; const a = E.plateauAfter(ex, W, bw, x.base, x.at); if (!x.after || a.n !== x.after.n) { x.after = a; ch = true; if (a.done) { x.st = 'res'; decLog('plateau', 'Plateau ' + ex.name, 'Änderung übernommen', a.up ? 'hat geholfen' : 'hat nicht geholfen', 'Nachgeprüft nach 3 Einheiten', { exs: [id] }); } } continue; }
      if (x && x.st === 'res') continue;
      const pf = E.plateauFind(ex, W, bw, t);
      if (!pf) { if (x && x.st === 'open') { x.st = 'gone'; ch = true; } continue; }
      if (x && (x.st === 'no' || x.st === 'done') && pf.dates.some(d => d <= x.at)) continue;                  // nach Ignorieren/Ergebnis erst wieder nach 3 neuen Einheiten
      if (x && x.st === 'open' && x.pf.dates.join() === pf.dates.join() && (x.why.cause !== 'none' || !x.why.noRec)) continue;
      vol = vol || E.weeklyMuscleSets(W, c28); T = T || E.volTargets(pr, p) || {}; const m = ex.prim[0];
      const why = E.plateauReason(pf, { day: FW.dayHist ? FW.dayHist() : {}, sets: (vol[m] || 0) / wk, target: T[m] || 0 }); const tried = (x && x.tried) || [];
      PL[id] = Object.assign({ st: 'open', d: t, pf, why, base: pf.best, tried }, platKind(ex, why, tried)); ch = true;
    }
    if (ch) Store.saveProfile();
  }
  const platSet = (ex, s) => ex.kind === 'hold' ? fmt(s.sec) + ' s' : (s.w ? fmt(s.w) + ' kg × ' : '') + fmt(s.reps) + (s.w ? '' : ' Wdh.');
  function platCard(exId) {
    const x = ((P() && P().plat) || {})[exId]; const ex = getEx(exId); if (!x || !ex || !['open', 'yes', 'res'].includes(x.st)) return ''; const f = v => String(v).replace('.', ',');
    const wrap = (h, sub, btn, more) => `<div class="card flat stack platcard" style="gap:8px"><div><b>${h}</b><div class="small muted" style="margin-top:2px">${sub}</div></div>${btn ? `<div class="row" style="gap:8px">${btn}</div>` : ''}${more ? `<details class="fold"><summary class="small">Warum?</summary><div class="small muted stack" style="gap:6px;margin-top:8px">${more}</div></details>` : ''}</div>`;
    const what = { rhythm: 'Mindestens einmal pro Woche trainieren.', hold: 'Gewicht halten und ausgeruht nochmal versuchen.', set: '1 Satz mehr (' + x.old + ' → ' + x.neu + ').', rr: 'Andere Wiederholungen: ' + (x.kind === 'rr' ? x.neu.join('–') + ' statt ' + x.old.join('–') : '') + '.', swap: x.kind === 'swap' ? 'Stattdessen „' + esc((getEx(x.neu) || {}).name || '') + '“ probieren.' : '', tip: 'Nichts umbauen, volle Pausen und 1–2 Wdh. Reserve.' }[x.kind];
    if (x.st === 'yes') return wrap('Plateau: Änderung läuft', what + ' ' + ((x.after && x.after.n) || 0) + ' von 3 Einheiten geprüft.');
    if (x.st === 'res') { const a = x.after; return wrap(a.up ? 'Hat geholfen' : 'Hat bisher nicht geholfen', what + ' Vorher ' + platSet(ex, x.base) + ', danach bester Satz ' + platSet(ex, a.best) + '.', (!a.up && (x.kind === 'set' || x.kind === 'rr') ? `<button class="btn sm grow" data-a="platBack" data-id="${exId}">Rückgängig machen</button>` : '') + `<button class="btn sm grow" data-a="platDone" data-id="${exId}">${a.up ? 'Ok' : 'So lassen'}</button>`); }
    const rd = FW.readyData && FW.readyData(); const hurt = ((rd && rd.pain) || []).find(q => +q.lvl >= 1 && q.inj && E.painOf(ex).includes(q.inj));
    const y = x.why; const cause = { rare: 'Vermutlich zu selten trainiert.', rec: y.what === 'sleep' ? 'Vermutlich zu wenig Schlaf.' : 'Vermutlich zu wenig erholt.', sets: 'Vermutlich zu wenige Sätze.', none: 'Kein klarer Grund in deinen Daten.' }[y.cause];
    const facts = { rare: `Im Schnitt ${y.avg} Tage zwischen den Einheiten, längste Lücke ${y.max} Tage. Gut wären höchstens ${E.PLAT.gapAvg}.`, rec: y.what === 'sleep' ? `An diesen Tagen im Schnitt ${f(y.val)} h Schlaf, sonst ${f(y.usual)} h.` : `An diesen Tagen Erholung im Schnitt ${y.val}, sonst ${y.usual}.`, sets: `${esc(D.MUSCLES[ex.prim[0]])}: im Schnitt ${f(y.sets)} Sätze pro Woche, dein Ziel ist ${y.target}.`, none: 'Abstand, Erholung und Sätze sehen normal aus.' + (y.noRec ? ' Für Schlaf und Erholung fehlen noch Daten.' : '') }[y.cause];
    const more = `<div>${facts}</div><div>Bestwert: ${platSet(ex, x.pf.best)} (${dateDE(x.pf.best.date)}). Danach 3 Einheiten ohne Steigerung (${x.pf.dates.map(d => dateDE(d)).join(', ')}).</div><div>Das ist eine Vermutung aus deinen Daten. Leichte Wochen, gekürzte Trainings und die ersten Einheiten nach einer Pause zählen nicht mit.</div>`;
    if (hurt && x.kind !== 'rhythm' && x.kind !== 'hold') return wrap('Steht seit 3 Einheiten', esc(hurt.label || 'Eine Stelle') + ' tut heute weh. Darum kein Vorschlag, mehr zu machen.', '', more);
    if (x.kind === 'tip') return wrap('Steht seit 3 Einheiten', cause + ' ' + what, `<button class="btn sm grow" data-a="platNo" data-id="${exId}">Ok</button>`, more);
    return wrap('Steht seit 3 Einheiten', cause + ' Vorschlag: ' + what, `<button class="btn primary sm grow" data-a="platYes" data-id="${exId}">Übernehmen</button><button class="btn sm grow" data-a="platNo" data-id="${exId}">Ignorieren</button>`, more);
  }
  const platUI = () => { if (st.sheet) renderSheet(); else if (st.ov) renderOverlay(); else render(); };
  // übernommene Änderung „regelmäßiger“: kleine Zeile auf Heute, wenn die Übung ≥ 7 Tage her ist
  function platDue() { const PL = (P() || {}).plat || {}; if (st.active) return ''; for (const id in PL) { const x = PL[id]; if (x.st !== 'yes' || x.kind !== 'rhythm') continue; const ex = getEx(id), h = histOf(id); if (!ex || !h.length) continue; const n = Math.round((new Date(E.todayISO() + 'T12:00:00') - new Date(h[h.length - 1].date + 'T12:00:00')) / 864e5); if (n >= 7) return `<div class="small muted" style="padding:2px 4px">${esc(ex.name)} ist wieder dran: letztes Mal vor ${n} Tagen.</div>`; } return ''; }
  // 4.8: Arzt-Hinweis nur bei „stark“ an derselben Stelle an ≥ 3 Tagen in Folge (nur Tage + Stellen, lokal im Profil, 14 Tage)
  function physioHint() {
    const pr = P(); const rd = FW.readyData && FW.readyData(); if (!pr || !rd || rd.prev) return ''; const t = E.todayISO();
    const log = pr.painLog = pr.painLog || {}; const now = (rd.pain || []).filter(x => +x.lvl >= 2).map(x => x.label).filter(Boolean);
    if (JSON.stringify(log[t] || []) !== JSON.stringify(now)) { if (now.length) log[t] = now; else delete log[t]; for (const k of Object.keys(log)) if (k < E.todayISO(new Date(Date.now() - 14 * 864e5))) delete log[k]; Store.saveProfile(); }
    for (const lbl of now) { const d = n => E.todayISO(new Date(Date.now() - n * 864e5)); if ([1, 2].every(n => (log[d(n)] || []).includes(lbl))) return `<div class="small muted" style="padding:2px 4px">${esc(lbl)}: seit 3 Tagen starker Schmerz. Wenn es nicht besser wird, lass es ärztlich ansehen.</div>`; }
    return '';
  }
  // 4.9: Gewicht sinkt schnell und Kraft fällt → Defizit evtl. zu groß (nur vorhandene Daten, keine neuen Eingaben)
  function cutHint() {
    const p = plan(), pr = P(); if (!p || !pr || st.active || !(pr.bwLog || []).length) return '';
    const ids = new Set(); for (const d of p.days) for (const sl of d.slots) if (sl.r === 'main' || sl.r === 'sec') for (const l of p.locs || []) if (sl.ex[l]) ids.add(sl.ex[l]);
    const bw = E.bodyweight(pr); const weak = [...ids].map(getEx).filter(ex => ex && (E.falling(ex, histOf(ex.id), bw) || E.stalled(ex, histOf(ex.id), bw))).length;
    const w = E.cutWarn(pr.bwLog, weak, E.todayISO()); if (!w) return '';
    return `<div class="small muted" style="padding:2px 4px">Dein Gewicht sinkt schnell (${fmt(Math.abs(w.pct), 1)} % pro Woche) und die Kraft fällt. Das Defizit ist evtl. zu groß – etwas mehr essen.</div>`;
  }
  let _lm = null;
  function learnModel() {
    if (!window.MODEL || !P()) return null;
    const key = Store.wv + '|' + E.todayISO();
    if (!_lm || _lm.k !== key) { try { recLogFill(); const r = window.MODEL.build(allW(), { E, getEx, bw: E.bodyweight(P()), today: E.todayISO() }); r.rec = window.MODEL.recStats(P().recLog); try { r.supp = window.MODEL.suppEffect(allW(), JSON.parse(localStorage.getItem('formwerk_supp') || 'null'), E, getEx, E.bodyweight(P()), E.todayISO()); } catch (e) { } _lm = { k: key, r }; } catch (e) { _lm = { k: key, r: null }; } }
    return _lm.r;
  }
  function learnCard() {
    const r = learnModel(); if (!r || !st.workouts.length) return '';
    const nm = { fortschritt: 'Steigt', plateau: 'Stillstand', rueckgang: 'Fällt', stabil: 'Stabil' };
    const rows = Object.keys(r.exercises).map(id => ({ id, t: r.exercises[id] })).filter(x => x.t.status !== 'zuwenig' && x.t.status !== 'stabil').sort((a, b) => b.t.conf - a.t.conf).slice(0, 5);
    const head = '<div class="section"><div class="head"><h3>Was Satzwerk über dich lernt</h3></div>';
    if (!r.enough) return head + '<div class="card"><div class="small muted">Noch zu wenig Daten (' + r.sessions + ' Trainings, ' + r.activeWeeks + ' Wochen). Ab 8 Trainings in 4 Wochen erscheinen hier Trends.</div></div></div>';
    return head + '<div class="card">' + (rows.length ? rows.map(x => { const ex = getEx(x.id); return '<div class="row" style="gap:10px;padding:6px 0"><div class="grow ell" style="font-weight:700">' + esc(ex ? ex.name : x.id) + '</div><div class="small muted">' + nm[x.t.status] + ' · Sicherheit ' + x.t.confLabel + '</div></div>' + (x.t.causes && x.t.causes.length ? '<div class="small muted" style="padding:0 0 6px">Mögliche Gründe: ' + x.t.causes.join(', ') + '</div>' : ''); }).join('') : '<div class="small muted">Alles stabil, keine Auffälligkeiten.</div>') + (r.periods ? '<div class="small muted" style="margin-top:8px">Einheiten pro Woche: ' + r.periods.map(q => q.weeks + ' Wo. ' + fmt(q.perWeek, 1)).join(' · ') + '</div>' : '') + (r.rec && r.rec.enough ? '<div class="small" style="margin-top:8px">Nach deinen Vorschlägen (' + r.rec.acc + ' von ' + r.rec.all + ' angenommen): nächste Einheit angenommen Ø ' + fmt(r.rec.yes.mean, 1) + ' %, abgelehnt Ø ' + fmt(r.rec.no.mean, 1) + ' %.</div>' : '') + (r.supp ? '<div class="small" style="margin-top:8px">Supplemente: ' + (r.supp.enough ? 'an Tagen mit allen Supplementen Leistung ' + (r.supp.diffPct >= 0 ? '+' : '') + fmt(r.supp.diffPct, 1) + ' % (' + r.supp.yes + ' vs. ' + r.supp.no + ' Tage) – Trend, nicht belastbar.' : 'seit ' + r.supp.since + ' ' + r.supp.yes + ' Tage vollständig, ' + r.supp.no + ' nicht – Vergleich erst ab 56 Tagen und je 6 Trainingstagen.') + '</div>' : '') + '<div class="small muted" style="margin-top:8px">Bei Stillstand schlägt das Startfenster höchstens +1 Satz vor. Kein medizinischer Befund.</div>' + (SOLO ? '' : '<button class="btn ghost sm" style="margin-top:8px" data-a="lmCopy">Analyse für Claude kopieren</button>') + '</div></div>';
  }
  // 4.0: Analyse oben wie in der Vorlage – Trainingsvolumen je Woche (8 Wochen, kg) und Verteilung Push/Pull/Beine (Sätze, 4 Wochen)
  const kwOf = d => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - n + 3); const f = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); return 1 + Math.round(((t - f) / 864e5 - 3 + ((f.getUTCDay() + 6) % 7)) / 7); };
  // Glatte Linie durch Punkte [[x,y],…] (Catmull-Rom → Bézier) für alle Liniendiagramme
  function smoothD(pts) {
    if (!pts.length) return ''; let d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += 'C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d;
  }
  function anaTop() {
    const sow = E.startOfWeek().getTime(); const wk = [];
    for (let i = 7; i >= 0; i--) { const a = new Date(sow - i * 7 * 864e5), b = new Date(sow - (i - 1) * 7 * 864e5); const ai = E.todayISO(a), bi = E.todayISO(b); wk.push({ kw: kwOf(a), v: st.workouts.filter(w => w.date >= ai && w.date < bi).reduce((t, w) => t + (w.vol || w.exercises.reduce((u, e) => u + e.sets.reduce((q, x) => q + (+x.w || 0) * (+x.reps || 0), 0), 0)), 0) }); }
    const last4 = wk.slice(4).reduce((t, x) => t + x.v, 0), prev4 = wk.slice(0, 4).reduce((t, x) => t + x.v, 0);
    const dl = prev4 > 0 ? Math.round((last4 / prev4 - 1) * 100) : null;
    const W = 320, H = 96, mx = Math.max(1, ...wk.map(x => x.v)); const X = i => 18 + i * (W - 36) / 7, Y = v => H - 8 - v / mx * (H - 20);
    const d = smoothD(wk.map((x, i) => [X(i), Y(x.v)]));
    const vol = `<div class="card anacard"><div class="row between"><b class="ctitle">Trainingsvolumen</b><span class="tiny muted">4 Wochen</span></div>
      <div class="anabig"><b class="num">${fmt(Math.round(last4))}<span> kg</span></b>${dl != null ? `<em class="${dl >= 0 ? 'up' : 'down'}">${dl >= 0 ? '▲ +' : '▼ '}${dl} %</em>` : ''}</div>
      <svg class="achart" viewBox="0 0 ${W} ${H + 16}" aria-hidden="true"><defs><linearGradient id="avg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--g1,#2F7BFF)" stop-opacity=".45"/><stop offset="1" style="stop-color:var(--g1,#2F7BFF)" stop-opacity="0"/></linearGradient></defs>
      <path d="${d} L${X(7)} ${H - 8} L${X(0)} ${H - 8} Z" fill="url(#avg)"/><path d="${d}" fill="none" style="stroke:var(--g1,#3B8BFF)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(7)}" cy="${Y(wk[7].v)}" r="4.5" style="fill:var(--g1,#3B8BFF)" stroke="#06101F" stroke-width="2"/>
      ${wk.map((x, i) => i % 2 ? `<text x="${X(i)}" y="${H + 12}" text-anchor="middle">KW ${x.kw}</text>` : '').join('')}</svg></div>`;
    const PU = ['hpush', 'vpush', 'dip', 'fly', 'side', 'triceps'], PL = ['vpull', 'hpull', 'rear', 'biceps', 'latiso', 'scap'], LG = ['squat', 'lunge', 'hinge', 'glute', 'hamcurl', 'quadiso', 'calf'];
    const cut = E.todayISO(new Date(Date.now() - 28 * 864e5)); const c = [0, 0, 0];
    for (const w of st.workouts) if (w.date >= cut) for (const e of w.exercises) { const x = getEx(e.exId); if (!x) continue; const k = PU.includes(x.pat) ? 0 : PL.includes(x.pat) ? 1 : LG.includes(x.pat) ? 2 : -1; if (k >= 0) c[k] += e.sets.length; }
    const tot = c[0] + c[1] + c[2]; if (!tot) return vol;
    const cols = ['var(--g1,#2F7BFF)', 'var(--g2,#33C8F0)', 'var(--g3,#8B7CFF)'], nm = ['Push', 'Pull', 'Beine']; const R = 34, C = 2 * Math.PI * R; let off = 0;
    const arcs = c.map((v, i) => { const l = v / tot * C; const s = `<circle cx="45" cy="45" r="${R}" fill="none" style="stroke:${cols[i]}" stroke-width="14" stroke-dasharray="${Math.max(0, l - 2).toFixed(1)} ${(C - Math.max(0, l - 2)).toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 45 45)"/>`; off += l; return s; }).join('');
    const dist = `<div class="card anacard"><b class="ctitle">Trainingsverteilung</b><div class="dist"><svg viewBox="0 0 90 90" class="donut" aria-hidden="true"><circle cx="45" cy="45" r="${R}" fill="none" stroke="var(--ringbg)" stroke-width="14"/>${arcs}</svg>
      <div class="mlist">${c.map((v, i) => `<div><i class="dot" style="background:${cols[i]}"></i><span>${nm[i]}</span><b class="num">${Math.round(v / tot * 100)} %</b></div>`).join('')}</div></div><div class="tiny muted">Harte Sätze der letzten 4 Wochen</div></div>`;
    return vol + dist;
  }
  function progOverview() {
    if (!st.workouts.length) return `<div class="empty">Noch keine Trainings gespeichert. Nach deinem ersten Training siehst du hier Kraftkurven, Rekorde und Sätze pro Muskelgruppe.</div>`;
    const w7 = st.workouts.filter(w => w.date >= E.todayISO(new Date(Date.now() - 6 * 864e5))), wk = st.workouts.filter(w => w.date >= E.todayISO(E.startOfWeek()));
    const sets = wk.reduce((t, w) => t + w.exercises.reduce((u, e) => u + e.sets.length, 0), 0), prs = st.workouts.reduce((t, w) => t + (w.prs || []).length, 0), vol = Math.round(w7.reduce((t, w) => t + (w.vol || 0), 0));
    const cw = FW.coach(); const k = (v, l) => `<div class="kpi"><b>${v}</b><span>${l}</span></div>`;
    return `${cw ? `<button class="card row repcard" style="width:100%;text-align:left;gap:12px" data-a="coachOpen"><div class="grow" style="min-width:0"><div class="eyebrow">Wochenbericht · ${esc(cw.id)}</div><b class="ell" style="display:block">${esc(cw.title)}</b></div><span class="chev">${I.chev}</span></button>` : ''}
      <div class="kpis">${k(st.workouts.length, 'Trainings')}${k(weeksStreak(), 'Wochen Serie')}${k(prs, 'Rekorde')}${k(w7.length, 'Letzte 7 Tage')}${k(sets, 'Sätze Woche')}${k(vol >= 1000 ? fmt(vol / 1000, 1) + ' t' : fmt(vol) + ' kg', 'Last 7 Tage')}</div>
      ${anaTop()}`;
  }
  function progPower() {
    if (!st.workouts.length) return `<div class="empty">Noch keine Trainings gespeichert. Nach deinem ersten Training siehst du hier Kraftkurven, Rekorde und Sätze pro Muskelgruppe.</div>`;
    const exWithHist = [...new Set(st.workouts.flatMap(w => w.exercises.map(e => e.exId)))].filter(id => getEx(id));
    if (!st.chartEx || !exWithHist.includes(st.chartEx)) st.chartEx = mostFrequent(exWithHist);
    return `<div class="section"><div class="head"><h3>Progression</h3></div>
        <div class="chips">${exWithHist.slice().sort((x, y) => (x === st.chartEx ? -1 : y === st.chartEx ? 1 : 0)).slice(0, 14).map(id => `<button class="chip ${id === st.chartEx ? 'on' : ''}" data-a="chartPick" data-id="${id}">${esc(getEx(id).name)}</button>`).join('')}</div>
        <div class="card stack" style="gap:6px">${exChart(st.chartEx)}</div></div>
      ${(() => { const r = records().sort((x, y) => (y.date || '').localeCompare(x.date || '')).slice(0, 5); return r.length ? `<div class="section"><div class="head"><h3>Rekorde</h3><button class="btn ghost sm" data-a="progSeg" data-k="records">Alle</button></div><div class="list">${r.map(x => `<div class="li">${thumb(x.ex)}<div class="grow"><div class="ell" style="font-weight:700">${esc(x.ex.name)}</div><div class="small muted ell">${setTxt(x.ex, x.set)} · ${dateDE(x.date)}</div></div></div>`).join('')}</div></div>` : ''; })()}
      ${learnCard()}`;
  }
  function mostFrequent(ids) { const c = {}; for (const w of st.workouts) for (const e of w.exercises) c[e.exId] = (c[e.exId] || 0) + 1; return ids.sort((a, b) => (c[b] || 0) - (c[a] || 0))[0]; }
  function exSeries(exId) {
    const ex = getEx(exId); if (!ex) return [];
    return histOf(exId).map(h => ({ x: h.date, y: E.sessionBest(ex, h.entry, h.bw || E.bodyweight(P())) })).filter(p => p.y > 0);
  }
  function exUnit(ex) { return ex.kind === 'hold' ? 's' : (ex.kind === 'bw' && !(ex.bwf > 0)) ? 'Wdh.' : 'kg'; }
  function exChart(exId) {
    const ex = getEx(exId); if (!ex) return '<div class="muted small">Keine Daten.</div>';
    const pts = exSeries(exId);
    if (pts.length < 2) return `<div class="small muted">${pts.length ? 'Ein Training erfasst (' + fmt(pts[0].y, 1) + ' ' + exUnit(ex) + '). Ab zwei Trainings erscheint hier die Kurve.' : 'Noch keine Daten.'}</div>`;
    const label = ex.kind === 'hold' ? 'Beste Haltezeit inkl. Reserve (s)' : ex.kind === 'bw' && !(ex.bwf > 0) ? 'Wdh. inkl. Reserve' : 'Geschätztes Maximum für 1 Wdh. (kg)' + (ex.kind === 'bw' ? ', inkl. Körpergewichtsanteil' : '');
    return `<div class="small muted" style="margin-bottom:6px">${label}</div>` + lineChart(pts, exUnit(ex));
  }
  function lineChart(pts, unit) {
    const W = 340, H = 170, pl = 38, pr = 12, pt = 12, pb = 26;
    const ys = pts.map(p => p.y); let min = Math.min(...ys), max = Math.max(...ys);
    const pad = Math.max((max - min) * 0.15, max * 0.03, 1); min = Math.max(0, min - pad); max = max + pad;
    const step = niceStep((max - min) / 3); min = Math.floor(min / step) * step; max = Math.ceil(max / step) * step;
    const t0 = new Date(pts[0].x).getTime(), t1 = new Date(pts[pts.length - 1].x).getTime() || t0 + 1;
    const X = x => pl + ((new Date(x).getTime() - t0) / Math.max(1, t1 - t0)) * (W - pl - pr);
    const Y = y => pt + (1 - (y - min) / (max - min || 1)) * (H - pt - pb);
    let grid = ''; for (let v = min; v <= max + 1e-9; v += step) grid += `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end">${fmt(v, step < 1 ? 1 : 0)}</text>`;
    const d = smoothD(pts.map(p => [X(p.x), Y(p.y)]));
    const area = d + ` L${X(pts[pts.length - 1].x).toFixed(1)} ${H - pb} L${X(pts[0].x).toFixed(1)} ${H - pb} Z`;
    const lp = pts[pts.length - 1];
    const xl = `<text x="${pl}" y="${H - 6}">${dateDE(pts[0].x, { day: 'numeric', month: 'short' })}</text><text x="${W - pr}" y="${H - 6}" text-anchor="end">${dateDE(lp.x, { day: 'numeric', month: 'short' })}</text>`;
    const hits = pts.map((p, i) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="14" fill="transparent" data-a="chartTip" data-t="${esc(dateDE(p.x) + ': ' + fmt(p.y, 1) + ' ' + unit)}"/>`).join('');
    const chg = pts.length > 1 ? (lp.y / pts[0].y - 1) : 0;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf"><defs><linearGradient id="lcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--g1,#2F7BFF)" stop-opacity=".4"/><stop offset="1" style="stop-color:var(--g1,#2F7BFF)" stop-opacity="0"/></linearGradient></defs>${grid}<path class="ar" d="${area}"/><path class="ln" d="${d}"/><circle class="pt" cx="${X(lp.x)}" cy="${Y(lp.y)}" r="5"/>${xl}${hits}</svg>
      <div class="row between" style="margin-top:6px"><span class="tip" id="chartTip">Punkt antippen für Details</span><span class="small ${chg >= 0 ? '' : 'muted'}"><b class="num" style="font-size:18px">${fmt(lp.y, 1)} ${unit}</b> · ${chg >= 0 ? '+' : '−'}${fmt(Math.abs(chg * 100), 0)} % seit Start</span></div>`;
  }
  function niceStep(r) { const p = Math.pow(10, Math.floor(Math.log10(r || 1))); const n = r / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
  function progHistory() {
    const ws = [...st.workouts].reverse(), all = st.histAll || ws.length <= 8; let out = '', lastM = '';
    for (const w of all ? ws : ws.slice(0, 6)) { const m = dateDE(w.date, { month: 'long', year: 'numeric' }); if (m !== lastM) { out += `<div class="eyebrow" style="margin-top:8px">${m}</div>`; lastM = m; } out += workoutRow(w); }
    // Heatmap 12 Wochen
    const start = new Date(E.startOfWeek().getTime() - 11 * 7 * 864e5);
    const byDay = {}; for (const w of st.workouts) byDay[w.date] = (byDay[w.date] || 0) + 1;
    const sport = new Set(sportDaysEff()); const todayIso = E.todayISO(); const firstIso = st.workouts.length ? st.workouts[0].date : todayIso;
    let heat = ''; for (let i = 0; i < 84; i++) { const d = new Date(start.getTime() + i * 864e5); const iso = E.todayISO(d); const c = byDay[iso] || 0; const sp = !c && iso <= todayIso && iso >= firstIso && sport.has(i % 7); heat += `<span class="${c ? 'l2' : sp ? 'sp' : ''}${iso === todayIso ? ' td' : ''}" title="${dateDE(iso)}${c ? ': ' + c + ' Training' : sp ? ': ' + SPORT : ''}"></span>`; }
    const got = badgeList(); const li = (k, n, sub) => `<button class="lrow" data-a="progSeg" data-k="${k}"><span class="grow"><b>${n}</b><em>${sub}</em></span><span class="chev">${I.chev}</span></button>`;
    return `<div class="section heatsec"><div class="head"><h3>Trainingstage</h3><span class="small muted">12 Wochen</span></div><div class="card"><div class="heat flat" style="margin-bottom:6px">${DAYS.map(d => `<div class="tiny muted" style="text-align:center">${d}</div>`).join('')}</div><div class="heat flat cells">${heat}</div><div class="legend" style="margin-top:10px"><span><i class="lg-kraft"></i>Kraft</span>${sport.size ? `<span><i class="lg-sport"></i>${SPORT}</span>` : ''}</div></div></div>
      <div class="section histsec"><div class="head"><h3>Trainings</h3><span class="small muted">${ws.length}</span></div>${out || '<div class="empty">Noch keine Trainings.</div>'}${all ? '' : `<button class="btn" data-a="histAll">Alle ${ws.length} anzeigen</button>`}</div>
      <div class="card list4 histmore">${li('body', 'Körpergewicht', 'Verlauf und Trend')}${li('badges', 'Erfolge', got.filter(x => x[3]).length + ' von ' + got.length)}</div>`;
  }
  function records() {
    const rec = {};
    for (const w of st.workouts) for (const e of w.exercises) {
      const ex = getEx(e.exId); if (!ex) continue;
      for (const s of e.sets) {
        const sc = E.setScore(ex, Object.assign({ done: true }, s), w.bw || E.bodyweight(P())); if (!sc) continue;
        const r = rec[e.exId] = rec[e.exId] || { ex, best: 0, set: null, date: null, maxReps: 0 };
        if (sc > r.best) { r.best = sc; r.set = s; r.date = w.date; }
        if ((s.reps || 0) > r.maxReps) r.maxReps = s.reps;
      }
    }
    return Object.values(rec).sort((a, b) => a.ex.name.localeCompare(b.ex.name));
  }
  function setTxt(ex, s) {
    if (!s) return '';
    if (ex.kind === 'hold' || ex.kind === 'int') return fmt(s.sec) + ' s';
    if (ex.kind === 'bw') return (s.w ? '+' + fmt(s.w) + ' kg × ' : '') + fmt(s.reps) + ' Wdh.' + (s.band ? ' (Band ' + (bandOf(s.band) || { n: s.band }).n + ')' : '');
    return fmt(s.w) + ' kg × ' + fmt(s.reps);
  }
  function progRecords() {
    const r = records(); if (!r.length) return '<div class="empty">Noch keine Rekorde.</div>';
    return `<div class="card tbl"><table><thead><tr><th>Übung</th><th>Bester Satz</th><th class="r">Leistung</th></tr></thead><tbody>${r.map(x => `<tr data-a="exInfo" data-id="${x.ex.id}" style="cursor:pointer"><td style="white-space:normal">${esc(x.ex.name)}<div class="tiny muted">${dateDE(x.date)}</div></td><td>${setTxt(x.ex, x.set)}</td><td class="r num" style="font-size:17px">${fmt(x.best, 1)} ${exUnit(x.ex)}</td></tr>`).join('')}</tbody></table></div>
      <p class="tiny muted">Leistung = geschätztes Maximum aus Gewicht, Wiederholungen und angegebener Reserve (Epley-Formel). So sind Sätze mit unterschiedlichen Wiederholungszahlen vergleichbar.</p>`;
  }
  // Gewichtstrend: Mittel der letzten 7 Tage gegen die 7 Tage davor, in % pro Woche
  function bwTrend(log) {
    const day = d => (Date.now() - new Date(d + 'T12:00:00').getTime()) / 864e5;
    const avg = xs => xs.length ? xs.reduce((t, x) => t + x.kg, 0) / xs.length : null;
    const a = avg(log.filter(x => day(x.d) < 7)), b = avg(log.filter(x => day(x.d) >= 7 && day(x.d) < 14));
    if (a == null || b == null) return '';
    const pct = (a - b) / b * 100; const weeks = log.length ? day(log[0].d) / 7 : 0;
    let hint = '', col = 'var(--ink)';
    if (E.isCut(P(), plan()) && weeks >= 3) {
      if (pct < -1) { hint = 'Zu schnell – da gehen leicht Muskeln mit. Etwas mehr essen.'; col = 'var(--highlight)'; }
      else if (pct < -0.5) { hint = 'Etwas zu schnell – über ≈ 500 kcal Defizit am Tag wächst kaum noch Muskel. Ein wenig mehr essen.'; col = 'var(--highlight)'; }
      else if (pct <= -0.25) { hint = 'Genau im Zielkorridor (−0,25 bis −0,5 % pro Woche).'; col = 'var(--lime)'; }
      else if (pct > -0.1) { hint = 'Kaum Bewegung – ein kleines Defizit mehr hilft.'; col = 'var(--highlight)'; }
    }
    return `<div class="card stack" style="gap:4px"><div class="eyebrow">Trend (7-Tage-Schnitt)</div><div class="num" style="font-size:28px;font-weight:700;color:${col}">${pct > 0 ? '+' : '−'}${fmt(Math.abs(pct), 2)} % pro Woche</div><div class="small muted">${fmt(a, 1)} kg gegenüber ${fmt(b, 1)} kg in der Woche davor.${hint ? ' ' + hint : ''}</div></div>`;
  }
  function progBody() {
    const log = P().bwLog || [];
    const pts = log.map(x => ({ x: x.d, y: x.kg }));
    const trend = bwTrend(log.slice().sort((x, y) => x.d < y.d ? -1 : 1));
    return `<div class="card stack"><div class="row between"><div><div class="eyebrow">Körpergewicht</div><div class="num" style="font-size:36px;font-weight:700">${fmt(E.bodyweight(P()), 1)} kg</div></div>${FW.configured() ? '<span class="small muted" style="text-align:right">Eintragen<br>in Formwerk</span>' : '<button class="btn primary" data-a="bwSheet">Eintragen</button>'}</div>
      ${pts.length >= 2 ? lineChart(pts, 'kg') : '<div class="small muted">Trage dein Gewicht regelmäßig ein, dann erscheint hier der Verlauf. Die App nutzt immer den neuesten Wert für Körpergewichtsübungen.</div>'}</div>
      ${trend || (log.length ? '<div class="tiny muted">Den Trend gibt es, sobald du in zwei aufeinanderfolgenden Wochen gewogen hast. Am besten morgens, mehrmals pro Woche.</div>' : '')}
      ${log.length ? `<div class="list">${[...log].reverse().slice(0, 30).map((x, i) => `<div class="li"><div class="grow">${dateDE(x.d)}</div><b class="num" style="font-size:18px">${fmt(x.kg, 1)} kg</b>${FW.configured() ? '' : `<button class="btn ghost sm" data-a="bwDel" data-i="${log.length - 1 - i}" aria-label="Löschen">${I.x.replace('<svg', '<svg width="16" height="16"')}</button>`}</div>`).join('')}</div>` : ''}`;
  }

  /* ================= Timer ================= */
  const T = st.timer;
  function timerView() {
    const m = T.mode;
    return `<div class="topbar"><button class="iconbtn" data-a="navBack" aria-label="Zurück">${I.back}</button><h1>Timer</h1></div><div class="stack">
      <div class="seg">${[['rest', 'Pause'], ['interval', 'Intervall'], ['stopwatch', 'Stoppuhr']].map(([k, n]) => `<button data-a="timerMode" data-k="${k}" aria-pressed="${m === k}">${n}</button>`).join('')}</div>
      <div class="hero stack" id="timerBox">${timerBox()}</div></div>`;
  }
  function timerBox() {
    const m = T.mode, now = Date.now();
    if (m === 'rest') {
      const left = T.restEnd ? Math.max(0, (T.restEnd - now) / 1000) : (T.restDur || 90);
      return `<div class="bigtimer">${mmss(left)}</div>${T.restEnd ? `<div class="restof">von ${mmss(T.restDur || 90)} Pause</div>` : ''}
        <div class="chips" style="justify-content:center;flex-wrap:wrap">${[45, 60, 90, 120, 180, 240].map(s => `<button class="chip ${(T.restDur || 90) === s ? 'on' : ''}" data-a="restPreset" data-s="${s}">${mmss(s)}</button>`).join('')}</div>
        <button class="btn primary big" data-a="restToggle">${T.restEnd ? 'Stopp' : 'Start'}</button>`;
    }
    if (m === 'interval') {
      const cfg = T.iv || (T.iv = { work: 40, rest: 20, rounds: 8 });
      if (T.ivRun) {
        const r = T.ivRun; const el = (now - r.start) / 1000;
        if (el < 0) return `<div class="phase muted">Bereit machen</div><div class="bigtimer">${Math.ceil(-el)}</div><button class="btn big" data-a="ivStop">Abbrechen</button>`;
        const cyc = Math.max(1, +cfg.work + +cfg.rest); const round = Math.floor(el / cyc) + 1; const inC = el % cyc; const work = inC < cfg.work;
        const left = work ? cfg.work - inC : cyc - inC; const done = round > cfg.rounds;
        return `<div class="phase" style="color:${done ? 'var(--good)' : work ? 'var(--accent)' : 'var(--muted)'}">${done ? 'Fertig' : work ? 'Belastung' : 'Pause'}</div>
          <div class="bigtimer">${done ? '0:00' : mmss(left)}</div><div style="text-align:center" class="muted">Runde ${Math.min(round, cfg.rounds)} / ${cfg.rounds}</div>
          <button class="btn big" data-a="ivStop">Beenden</button>`;
      }
      const f = (k, l) => `<div class="grow"><label class="lbl" for="iv-${k}">${l}</label><input class="field num" id="iv-${k}" inputmode="numeric" data-in="iv" data-k="${k}" value="${cfg[k]}"></div>`;
      return `<div class="row">${f('work', 'Belastung (s)')}${f('rest', 'Pause (s)')}${f('rounds', 'Runden')}</div>
        <div class="chips" style="flex-wrap:wrap">${[['Tabata', 20, 10, 8], ['40/20', 40, 20, 10], ['EMOM 10', 60, 0, 10], ['30/30', 30, 30, 12]].map(p => `<button class="chip" data-a="ivPreset" data-v="${p.slice(1).join(',')}">${p[0]}</button>`).join('')}</div>
        <div class="muted small">Gesamt: ${mmss(cfg.rounds * (+cfg.work + +cfg.rest))}</div>
        <button class="btn primary big" data-a="ivStart">Start</button>`;
    }
    const sw = T.sw || (T.sw = { start: null, acc: 0, laps: [] });
    const el = sw.acc + (sw.start ? (now - sw.start) : 0);
    const f = ms => { const s = ms / 1000; return mmss(s) + ',' + Math.floor((ms % 1000) / 100); };
    return `<div class="bigtimer">${f(el)}</div><div class="row"><button class="btn primary big grow" data-a="swToggle">${sw.start ? 'Stopp' : 'Start'}</button><button class="btn big grow" data-a="${sw.start ? 'swLap' : 'swReset'}">${sw.start ? 'Runde' : 'Reset'}</button></div>
      ${sw.laps.length ? `<div class="list">${sw.laps.map((l, i) => `<div class="li"><span class="grow">Runde ${sw.laps.length - i}</span><span class="num">${f(l)}</span></div>`).join('')}</div>` : ''}`;
  }
  let lastBeep = {};
  function timerTick() {
    const now = Date.now();
    if (T.restEnd && now >= T.restEnd) { T.restEnd = null; beep(990, 0.4); buzz([200, 100, 200]); toast('Pause vorbei'); }
    if (T.ivRun && T.iv) {
      const cfg = T.iv, r = T.ivRun; const el = (now - r.start) / 1000; const cyc = Math.max(1, +cfg.work + +cfg.rest);
      if (el < 0) { const k = 'c' + Math.ceil(-el); if (lastBeep.k !== k) { lastBeep.k = k; beep(600, 0.1); } } else {
      const round = Math.floor(el / cyc) + 1; const inC = el % cyc; const work = inC < cfg.work; const left = work ? cfg.work - inC : cyc - inC;
      const key = round + (work ? 'w' : 'r') + Math.ceil(left);
      if (round > cfg.rounds) { if (!r.done) { r.done = true; beep(660, 0.25); beep(880, 0.25, 0.3); beep(1100, 0.5, 0.6); buzz([300, 100, 300]); } }
      else if (Math.ceil(left) <= 3 && lastBeep.k !== key) { lastBeep.k = key; beep(Math.ceil(left) === 1 ? 1200 : 700, 0.12); }
      else if (Math.ceil(left) === Math.ceil(work ? cfg.work : cfg.rest) && lastBeep.p !== round + (work ? 'w' : 'r')) { lastBeep.p = round + (work ? 'w' : 'r'); buzz(work ? 250 : 120); }
      }
    }
    if (st.tab === 'timer' && !st.ov) { const b = $('#timerBox'); if (b) b.innerHTML = timerBox(); }
    tickRest(now); tickHold(now);
  }

  /* ================= Pausentimer im Training ================= */
  /* 3.25: Mitteilung im Training (Sperrbildschirm). Nach jedem Satz „Pause bis hh:mm · als Nächstes …“, am Pausenende „Los: …“ (Alarm im Worker),
     beim Beenden eine letzte. Gleiche Mitteilung wird ersetzt. Nur mit Schalter (settings.live) und Formwerk-Verbindung. */
  let liveT = null;
  function liveNext() {
    const a = st.active; if (!a) return null; const ci = curIndex(); if (ci < 0) return { done: true };
    const S = exState(a.exercises[ci]); if (!S.ex) return null; const hold = S.ex.kind === 'hold' || S.ex.kind === 'int';
    const tgt = hold ? fmt(S.rec.sec) + ' s' : (S.rec.w ? fmt(S.rec.w) + ' kg × ' : '') + fmt(S.rec.reps) + ' Wdh.';
    return { name: S.ex.name, line: 'Satz ' + Math.min(S.done.length + 1, S.planned) + '/' + S.planned + ' · ' + tgt };
  }
  function liveSend() {
    if (!settings().live || !FW.configured()) return;
    clearTimeout(liveT);
    liveT = setTimeout(() => {
      if (!st.active) return; const nx = liveNext(); if (!nx) return;
      if (nx.done) { FW.live({ title: 'Alles erledigt', body: 'Training speichern?', silent: true }); return; }
      const left = st.rest ? (st.rest.end - Date.now()) / 1000 : 0;
      if (left > 3) { const hm = new Date(st.rest.end).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); FW.live({ title: 'Pause bis ' + hm, body: nx.name + ' · ' + nx.line, restEnd: st.rest.end, endTitle: 'Los: ' + nx.name, endBody: nx.line }); }
      else FW.live({ title: nx.name, body: nx.line, silent: true });
    }, 150);
  }
  function startRest(sec, label) { if (!settings().autoRest) return; st.rest = { end: Date.now() + sec * 1000, total: sec, len: sec, label: label || '' }; renderRest(); liveSend(); }
  // Pause und Halte-Timer im laufenden Training mitspeichern (übersteht Neuladen durch iOS)
  function syncTimers() {
    const a = st.active; if (!a) return;
    const r = st.rest && !st.rest.fired ? { end: st.rest.end, total: st.rest.total, len: st.rest.len, label: st.rest.label || '' } : null;
    const h = st.hold ? { i: st.hold.i, key: st.hold.key, start: st.hold.start, name: st.hold.name } : null;
    if (JSON.stringify([r, h]) === JSON.stringify([a.rest || null, a.hold || null])) return;
    a.rest = r; a.hold = h; Store.saveActive();
  }
  const restTxt = left => left > 0 ? mmss(left) : '+' + mmss(-left);
  function restoreTimers() {
    const a = st.active; if (!a) return;
    const now = Date.now();
    if (a.rest && !st.rest) { if (a.rest.end > now - 900000) st.rest = Object.assign({}, a.rest); else { toast('Pause seit ' + mmss((now - a.rest.end) / 1000) + ' vorbei'); a.rest = null; } }
    if (a.hold && !st.hold) st.hold = Object.assign({}, a.hold);
  }
  function toFocus() { const o = document.getElementById('ov'); if (o) o.scrollTop = 0; }
  // 3.23: Platz unten im Training = echte Höhe der Leiste (Pause-Ring ist höher als das normale Panel) – nichts wird verdeckt
  function renderRest() {
    renderRestCore();
    const pn = document.querySelector('#rb .panel'); const h = pn ? Math.ceil(pn.getBoundingClientRect().height) : 0;
    document.documentElement.style.setProperty('--rbh', h + 'px');
    // 4.51: Haltezeit läuft, aber das Training ist nicht offen → Leiste steht über den Reitern (vorher verdeckte sie sie)
    const up = !!pn && pn.classList.contains('above'); const tb = document.querySelector('.tabs'); document.documentElement.style.setProperty('--tabr', (up && tb ? Math.ceil(tb.getBoundingClientRect().height) : 0) + 'px'); document.documentElement.style.setProperty('--rbx', (up ? h : 0) + 'px');
  }
  function renderRestCore() {
    const el = layerEl('rb');
    syncTimers();
    if (!st.ov || st.ov.type !== 'workout' || !st.active) { el.innerHTML = st.hold ? holdPanel(true) : ''; return; }
    if (st.hold) { el.innerHTML = holdPanel(); return; }
    const a = st.active; const ci = curIndex(); const S = ci >= 0 ? exState(a.exercises[ci]) : null;
    const left = st.rest ? (st.rest.end - Date.now()) / 1000 : 0;
    const resting = st.rest && left > 0, over = st.rest && left <= 0 && left > -900; // nach Ablauf: normales Panel (Satz fertig) mit Überzeit
    if (resting) {
      const C = 2 * Math.PI * 52, fr = Math.max(0, Math.min(1, left / (st.rest.total || 1)));
      const nx = S ? `${esc(S.ex.name)}` : 'Training beenden';
      const nd = S ? `Satz ${Math.min(S.done.length + 1, S.planned)} von ${S.planned} · ${S.ex.kind === 'hold' || S.ex.kind === 'int' ? fmt(S.rec.sec) + ' s' : (S.rec.w ? fmt(S.rec.w) + ' kg × ' : '') + fmt(S.rec.reps) + ' Wdh.'}` : '';
      el.innerHTML = `<div class="panel resting"><div class="restrow"><div class="ring"><svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="rgRest" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--g1,#2F7BFF)"/><stop offset="1" style="stop-color:var(--g2,#22C3F3)"/></linearGradient></defs><circle class="rtrack" cx="60" cy="60" r="52"/><circle id="restRing" class="rbar ${left <= 10 ? 'hot' : ''}" cx="60" cy="60" r="52" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - fr)).toFixed(1)}" transform="rotate(-90 60 60)"/></svg><div class="rtxt"><b id="restT" class="${restTxt(left).length > 4 ? 'long' : ''}">${restTxt(left)}</b><small id="restOf" class="${mmss(st.rest.len ?? st.rest.total).length > 4 ? 'long' : ''}">von ${mmss(st.rest.len ?? st.rest.total)}</small></div></div>
        <button class="nextup grow" data-a="toFocus"><small><span id="restLbl">${left > 0 ? 'Pause' : 'Bereit'}</span> · Dauer <span class="num" id="pElapsed">${mmss((Date.now() - a.start) / 1000)}</span> · Als Nächstes</small><b class="ell">${nx}</b><span class="ell">${nd}</span></button></div>
        <div class="ctrl"><button data-a="restAdj" data-s="-15">−15 s</button><button class="go" data-a="restSkip">Nächster Satz ${I.chev}</button><button data-a="restAdj" data-s="15">+15 s</button></div></div>`;
      return;
    }
    el.innerHTML = `<div class="panel">${S ? `<button class="pname" data-a="toFocus">${esc(S.ex.name)}</button>` : ''}<div class="cols"><div><small>Dauer</small><div class="v" id="pElapsed">${mmss((Date.now() - a.start) / 1000)}</div></div>
      <div><small style="text-align:center" id="restLbl">${over ? 'Pause · bereit' : S && S.finished ? 'Fertig' : S ? 'Nächster Satz' : a.exercises.length ? 'Fertig' : 'Übung'}</small><div class="big" id="restT">${over ? restTxt(left) : S && S.finished ? '✓' : S ? (S.ex.kind === 'hold' || S.ex.kind === 'int' ? fmt(S.rec.sec) + 's' : fmt(S.rec.reps) + '×') : a.exercises.length ? '✓' : '–'}</div>${resting ? `<div class="restof" id="restOf">von ${mmss(st.rest.len ?? st.rest.total)} Pause</div>` : ''}</div>
      <div style="text-align:right"><small>Satz</small><div class="v">${S ? Math.min(S.done.length + 1, S.planned) + '/' + S.planned : '–'}</div></div></div>
      ${resting ? `<div class="prog"><i id="restProg" style="width:${Math.max(0, Math.min(100, (1 - left / st.rest.total) * 100))}%"></i></div>` : ''}
      <div class="ctrl">${resting ? `<button data-a="restAdj" data-s="-15">−15 s</button><button data-a="restAdj" data-s="15">+15 s</button><button class="go" data-a="restSkip">Weiter</button>` : S ? `<button data-a="manualRest">${I.timer.replace('<svg', '<svg width="16" height="16" style="vertical-align:-3px"')} Pause</button>${S.finished ? `<button class="go" data-a="nextOpen">Nächste Übung</button>` : `<button class="go" data-a="doneCur">Satz fertig ✓</button>`}` : `<button class="go" data-a="finishAsk">Training beenden</button>`}</div></div>`;
  }
  function holdPanel(above) { return `<div class="panel${above ? ' above' : ''}"><div class="cols"><div><small>Halten</small><div class="v" style="font-size:14px">${esc(st.hold.name)}</div></div><div><small style="text-align:center">Sekunden</small><div class="big" id="holdT">${mmss((Date.now() - st.hold.start) / 1000)}</div></div><div></div></div><div class="ctrl"><button class="go" data-a="holdStop">Stopp</button></div></div>`; }
  function tickRest(now) {
    const pe = $('#pElapsed'); if (pe && st.active) pe.textContent = mmss((now - st.active.start) / 1000);
    if (!st.rest) return;
    const left = (st.rest.end - now) / 1000;
    const t = $('#restT'), p = $('#restProg');
    if (t) { t.textContent = restTxt(left); if (t.closest('.ring')) t.classList.toggle('long', t.textContent.length > 4); }
    if (p) p.style.width = Math.max(0, Math.min(100, (1 - left / st.rest.total) * 100)) + '%';
    const rg = $('#restRing'); if (rg) { const C = 2 * Math.PI * 52; rg.setAttribute('stroke-dashoffset', (C * (1 - Math.max(0, Math.min(1, left / (st.rest.total || 1))))).toFixed(1)); rg.classList.toggle('hot', left <= 10); }
    if (left <= 3 && left > 0 && st.rest.beeped !== Math.ceil(left)) { st.rest.beeped = Math.ceil(left); beep(700, 0.1); }
    if (left < -900) { st.rest = null; renderRest(); return; } // nach 15 min ausblenden
    if (left <= 0 && !st.rest.fired) { st.rest.fired = true; syncTimers(); flashPanel(); beep(1100, 0.45); buzz([250, 120, 250]); renderRest(); }
  }
  function tickHold(now) { if (st.hold) { const t = $('#holdT'); if (t) t.textContent = mmss((now - st.hold.start) / 1000); } }

  /* ================= Training ================= */
  function newEntry(exId, slot) {
    const ex = getEx(exId);
    const presc = E.prescription(slot || null, ex, P(), plan());
    const ra = ((P() && P().restAdj) || {})[exId]; if (ra && ra.s && presc.rest >= 60) presc.rest = Math.max(Math.min(presc.rest, E.restMin(presc.role)), presc.rest + ra.s); presc.rest = capRest(presc.rest, slot, presc.role); // 3.67: höchstens 3:30 (außer bewusst gewählt, 3.68)
    if (ex && !presc.deload && E.falling(ex, histOf(exId), E.bodyweight(P()))) { const r = capRest(presc.rest + 30, slot, presc.role); if (r > presc.rest) { presc.restFall = r - presc.rest; presc.rest = r; } } // 4.63: „Leistung fällt“ verlängert die Pause wirklich (bis zum Deckel)
    // 4.11 Gewöhnung (Repeated-Bout-Effekt, Metaanalyse Doma 2023: die erste Einheit einer neuen Übung macht den meisten Muskelkater, schon eine schützt): erstes Mal 1 Wdh. mehr Reserve
    const pe = st.active ? st.active.easy : newEntry.easy;
    if (pe && ex && !presc.deload && typeof presc.rir === 'number') { const h = histOf(exId), l = h.length ? E.daysAgo(h[h.length - 1].date) : 99; presc.rir = 3; presc.easy = l <= 21 ? 1 : 2; } // 4.53: 1 = letzte Einheit gilt danach weiter als Maßstab, 2 = „eine Stufe leichter“ (4.52) bzw. neu
    else if (ex && !presc.deload && typeof presc.rir === 'number' && !histOf(exId).length) { presc.rir = Math.min(3, presc.rir + 1); presc.first = true; }
    return Object.assign({ key: uid(), exId, slotId: slot ? slot.id : null, presc, sets: [], extra: 0 }, slot && slot.ss ? { ss: slot.ss } : {});
  }
  function startWorkout(di, loc, delta, rd) {
    const p = plan(); const day = rd ? rd.day : p.days[di];
    let exercises, timeNote = null; newEntry.easy = pauseEasy(loc);
    if (delta) {
      const tp = E.timePlan(day, loc, delta, P(), p);
      exercises = tp.items.map(it => {
        const e = newEntry(it.ex.id, it.slot);
        if (it.spec) { e.presc.sets = it.sets; e.presc.rest = it.rest; e.extraEx = true; e.tpx = true; }
        else { e.presc.sets = it.one || (it.slot && it.slot.keep1) ? 1 : e.presc.sets + it.boost; e.presc.rest = Math.max(30, Math.round(e.presc.rest * it.factor / 5) * 5); if (it.factor < 1) e.restCut = true; /* 4.51 */ }
        return e;
      });
      timeNote = { delta, minutes: (rd && rd.min) || tp.minutes, notes: (rd && rd.notes) || tp.notes };
    } else { exercises = day.slots.filter(s => s.ex[loc]).map(s => newEntry(s.ex[loc], s)); if (rd && rd.quick) timeNote = { delta: -1, minutes: rd.min, notes: rd.notes || [] }; } // 4.52: „Knapp“ kürzt über die fertige Liste (rd.items)
    // 3.46: Startfenster hat Sätze wegen Zeit-/Muskel-Deckel gekürzt oder Extra-Übungen gestrichen → genauso starten (nur kürzen, nie mehr)
    if (rd && rd.items) { const by = {}; for (const it of rd.items) by[it.ex.id] = it; exercises = exercises.filter(e => by[e.exId]); for (const e of exercises) { const it = by[e.exId]; const n = it.sets; if (n >= 1 && (n < e.presc.sets || it.floor || it.up)) e.presc.sets = n; if (it.restCut) { e.presc.rest = Math.min(e.presc.rest, it.rest); e.restCut = true; } if (it.floor) e.floorTxt = it.adj && it.adj[it.adj.length - 1]; else if (it.up) e.floorTxt = it.up; }
      // 4.12: Übung, die nur wegen Zeit fehlte und für die Untergrenze zurückkommt
      for (const it of rd.items) if (it.back && !exercises.some(e => e.exId === it.ex.id)) { const sl = it.slot || day.slots.find(q => q.id === it.slotId); const e = newEntry(it.ex.id, sl); e.presc.sets = it.sets; if (it.restCut) { e.presc.rest = Math.min(e.presc.rest, it.rest); e.restCut = true; } e.floorTxt = it.adj && it.adj[it.adj.length - 1]; exercises.push(e); }
      const ord = rd.items.map(it => it.ex.id); exercises.sort((a, b) => { const x = ord.indexOf(a.exId), y = ord.indexOf(b.exId); return (x < 0 ? 999 : x) - (y < 0 ? 999 : y); }); }
    if (rd && rd.adj) { // Tagesanpassung (3.23): Zeile über der Übung, Gewicht −10 %, keine Steigerung
      const by = {}; for (const sl of day.slots) by[sl.id] = sl;
      for (const e of exercises) { const sl = by[e.slotId]; if (!sl) continue; if ((sl._adj || []).length) e.adj = sl._adj.slice(); if (sl._loadF) e.presc.loadF = sl._loadF; if (sl._noUp) e.presc.noUp = 'pain'; if (rd.adj.noUp) e.presc.noUp = rd.rd.color === 'red' ? 'red' : rd.rd.feel === 1 ? 'feel' : 'pause'; /* Grund steht im Hinweis (E.recommend) */ if (sl._from) { e.adjFrom = sl._from; e.adjEx = e.exId; } }
    }
    { const by = {}; for (const sl of day.slots) by[sl.id] = sl; // 3.28: Dropsatz/Myo-Reps aus dem Startfenster
      for (const e of exercises) { const sl = by[e.slotId]; if (!sl || !sl.tech) continue; e.tech = sl.tech; e.adj = (e.adj || []).concat(TECH_TXT[sl.tech]); } }
    for (const e of exercises) if (e.floorTxt) { e.adj = (e.adj || []).concat(e.floorTxt); delete e.floorTxt; } // 4.12: Untergrenze sichtbar
    const counts = !rd || rd.counts; // angepasst und weniger als die Hälfte übrig → Plan-Tag bleibt als Nächstes dran
    st.active = { id: uid(), planId: p.id, dayIdx: counts ? di : null, dayId: counts ? day.id : null, name: rd && !rd.adj ? day.name + ' · angepasst' : day.name, loc, adjRemoved: rd && rd.adj ? rd.adj.removed.map(r => r.slotId).filter(Boolean).concat(rd.timeOut || []) : undefined, adjLine: rd && rd.adj ? rd.line : undefined, est: rd && rd.min > 0 ? Math.round(rd.min) : undefined, start: Date.now(), bw: E.bodyweight(P()), exercises, cur: 0, timeNote, left: rd && rd.left && rd.left.length ? rd.left : undefined, reentry: rd && rd.reentry ? 1 : undefined, easy: newEntry.easy || undefined };
    st.active.start0 = exercises.filter(e => e.slotId).map(e => [e.slotId, e.presc.sets]); // 4.40: Stand beim Start, damit „Plan übernehmen“ nur echte Änderungen meldet
    st.homeDay = null;
    Store.saveActive(true); openWorkout();
  }
  function openWorkout() { st.ov = { type: 'workout' }; restoreTimers(); keepAwake(true); render(); liveSend(); }
  function flashPanel() { const p = document.querySelector('#rb .panel'); if (!p) return; p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); }
  // exState wird pro Neuaufbau mehrfach gebraucht: Ergebnis merken, bis sich etwas ändert (jede Eingabe zählt st.ev hoch)
  const exCache = new Map();
  function exState(entry) {
    const last = entry.sets[entry.sets.length - 1];
    const sig = [st.ev || 0, Store.wv, st.workouts.length, entry.exId, entry.sets.length, last ? last.t : 0, entry.band || '', entry.extra || 0, entry.closed ? 1 : 0, entry.ignoreStop ? 1 : 0, entry.goBase ?? '', entry.presc && entry.presc.sets, E.todayISO()].join('|');
    const c = exCache.get(entry.key); if (c && c.sig === sig) return c.S;
    const S = exStateCalc(entry); exCache.set(entry.key, { sig, S }); return S;
  }
  function exStateCalc(entry) {
    const ex = getEx(entry.exId); const presc = entry.presc;
    const done = entry.sets.filter(s => s.done);
    const hist = histOf(entry.exId);
    let rec = E.recommend(ex, presc, done.filter(s => !s.nc), hist, { profile: P(), loc: st.active.loc, band: entry.band || null });
    // Modus „bestätigen“: Gewichtssteigerung erst nach Tipp (bis dahin gleiches Gewicht wie zuletzt, Wdh. oben)
    if (rec.up && adjMode() === 'confirm' && !entry.upOk && !done.length) rec = Object.assign({}, rec, { w: rec.up.from, reps: rec.up.reps0, upPending: rec.up, notes: rec.notes.filter(n => !/oben geschafft|^Mehr Gewicht statt/.test(n)) });
    // 4.49.2: nach „Trotzdem weiter“/„+ Satz“ gilt die beim Tippen gemerkte Satzzahl – rec.setsRec wächst nach einem Abbruch mit jedem Satz mit, die Übung wurde sonst nie fertig
    let planned = Math.max(1, (rec.stop && entry.ignoreStop ? entry.goBase ?? presc.sets : rec.setsRec) + (entry.extra || 0));
    if (rec.stop && !entry.ignoreStop) planned = Math.max(done.length, 1);
    if (entry.closed && done.length) planned = done.length;
    planned = Math.max(planned, done.length);
    if (entry.cutAll && !done.length) return { ex, presc, done, rec, planned: 0, finished: true, hist, cutAll: true }; // 4.16: wegen Zeit ganz gestrichen
    return { ex, presc, done, rec, planned, finished: done.length >= planned && done.length > 0, hist };
  }
  // 4.49.2: Übung von der App beendet, weil die Leistung stark fiel – wie viele geplante Sätze fallen weg, und warum
  const stopLeft = (S, e) => S.finished && S.rec && S.rec.stop && !e.ignoreStop && !e.closed ? Math.max(0, S.presc.sets + (e.extra || 0) - S.done.length) : 0;
  const stopWhy = S => { const m = /(\d+) ?%/.exec((S.rec.notes || []).find(n => /beenden/.test(n)) || ''); return 'Der letzte Satz war ' + (m ? m[1] + ' %' : 'deutlich') + ' schwächer als dein bester.'; };
  function curIndex() {
    const a = st.active; if (!a) return -1;
    // 3.26.1: bewusst angetippte (auch erledigte) Übung bleibt offen, bis ein Satz gespeichert oder eine andere gewählt wird
    if (a.cur != null && a.exercises[a.cur] && (a.pin || !exState(a.exercises[a.cur]).finished)) return a.cur;
    const i = a.exercises.findIndex(e => !exState(e).finished); return i;
  }
  function workoutView() {
    const a = st.active; if (!a) return '';
    const ci = curIndex();
    const wi = E.weekInfo(plan(), P());
    return `<div class="ohead"><button class="iconbtn" data-a="wMin" aria-label="Minimieren">${I.back}</button><div class="grow"><div class="eyebrow">${LOCN[a.loc]} · Woche ${wi.w}${wi.deload ? ' · Deload' : ''}</div><h2 style="font-size:20px">${esc(a.name)}</h2></div><button class="btn primary sm" data-a="finishAsk">Beenden</button></div>
      <div class="segbar" aria-label="Fortschritt">${a.exercises.map((e, i) => `<i class="${exState(e).finished ? 'on' : i === ci ? 'cur' : ''}"></i>`).join('')}</div>
      <div class="stack">
        ${ci >= 0 ? focusCard(a.exercises[ci], ci) : !a.exercises.length ? `<div class="card stack"><h2>Noch keine Übung</h2><div class="small muted">Füge eine Übung hinzu – Sätze, Gewicht und Pause rechnet die App wie im Plan.</div><button class="btn primary big" data-a="pickEx" data-mode="workout">${I.plus} Übung hinzufügen</button></div>` : `<div class="card lime rings-bg stack"><h2 class="xl">Alles erledigt!</h2><div style="font-weight:700">Speichere dein Training oder hänge noch eine Übung an.</div><button class="btn dark big" data-a="finishAsk">Training speichern</button></div>${freeCard()}`}
        <div class="section" id="wList" ${a.exercises.length ? '' : 'hidden style="display:none"'}><div class="head"><h3>Übungen</h3><span class="small muted">${a.exercises.filter(e => exState(e).finished).length}/${a.exercises.length} fertig</span></div>
          <div class="tiny muted" style="margin:-4px 0 2px">Gedrückt halten zum Verschieben.</div>${a.timeNote ? `<div class="card flat tiny" style="margin:2px 0"><b>${a.timeNote.delta < 0 ? 'Kürzere' : 'Längere'} Einheit (≈ ${a.timeNote.minutes} min)</b><br>${esc(a.timeNote.notes.join(' · '))}</div>` : ''}
          ${(() => { const SL = ssLabels(a.exercises); return a.exercises.map((e, i) => { const S = exState(e); if (!S.ex) return ''; return `<button class="qrow ${S.finished ? 'done' : ''} ${SL[i] ? 'ss' : ''}" data-a="focusEx" data-i="${i}" data-drag="wo" data-s="${i}" ${i === ci ? 'style="box-shadow:inset 0 0 0 2px var(--lime)"' : ''}>${thumb(S.ex)}<div class="grow">${(e.adj || []).length ? `<div class="adjline in">${esc(e.adj.join(' · '))}</div>` : ''}<b>${SL[i] ? `<span class="sstag">${SL[i]}</span>` : ''}${esc(S.ex.name)}</b><div class="small muted">${S.done.length ? S.done.map(x => shortSet(S.ex, x)).join(' · ') : S.planned + ' Sätze · ' + rrText(S.presc.rr, S.ex)}</div></div><span class="num small" style="color:${S.finished ? 'var(--good)' : 'var(--muted)'}">${S.finished ? '✓' : S.done.length + '/' + S.planned}</span></button>`; }).join(''); })()}
          <button class="btn" data-a="pickEx" data-mode="workout">${I.plus} Übung hinzufügen</button></div>
      </div>`;
  }
  const UNIT_RX = /^(Kilo|Wdh\.|Sekunden|Gesamtgewicht)/;
  function howtoHTML(ex, compact) {
    const h = (window.HOWTO || {})[ex.id];
    const units = (ex.c || []).filter(c => UNIT_RX.test(c));
    if (!h) {
      const cues = (ex.c || []).filter(c => !UNIT_RX.test(c));
      return `<p style="margin:0" class="ink2">${esc(ex.d)}</p>${cues.length ? `<div class="howlist">${cues.map(c => `<div class="howtip"><span class="hk ok">✓</span><span>${esc(c)}</span></div>`).join('')}</div>` : ''}`;
    }
    const tips = h.w.filter(c => !UNIT_RX.test(c));
    return `${compact ? '' : `<p style="margin:0" class="ink2">${esc(ex.d)}</p>`}
      <div class="howsec"><div class="howh">So geht's</div><ol class="howsteps">${h.s.map(x => `<li><span>${esc(x)}</span></li>`).join('')}</ol></div>
      <div class="howsec"><div class="howh">Darauf achten</div><div class="howlist">${tips.map(c => `<div class="howtip"><span class="hk ok">✓</span><span>${esc(c)}</span></div>`).join('')}
      ${h.f ? `<div class="howtip bad"><span class="hk no">✗</span><span><b>Häufiger Fehler:</b> ${esc(h.f)}</span></div>` : ''}</div></div>
      ${units.length && !compact ? `<div class="small muted">${units.map(esc).join(' · ')}</div>` : ''}`;
  }
  /* Leichtere / schwerere Variante: zuerst Progressionskette, sonst gleiche Bewegung mit anderem Level */
  function levelNeighbors(entry) {
    const ex = getEx(entry.exId); if (!ex) return {};
    const loc = st.active.loc;
    if (ex.grp) { const e = E.chainStep(ex, -1, P(), loc), h = E.chainStep(ex, 1, P(), loc); if (e || h) return { easier: e && getEx(e), harder: h && getEx(h) }; }
    const slot = findSlot(entry) || { p: [ex.pat], r: entry.presc.role };
    const used = st.active.exercises.map(e => e.exId);
    const alts = E.alternatives(Object.assign({}, slot, { p: [ex.pat] }), loc, P(), used).filter(x => x.ex.id !== ex.id && x.ex.pat === ex.pat);
    const pick = f => { const c = alts.filter(x => f(x.ex)); return c.length ? c[0].ex : null; };
    const near = (a, b) => Math.abs(a.lvl - b.lvl);
    const easierL = alts.filter(x => x.ex.lvl < ex.lvl).sort((a, b) => near(a.ex, ex) - near(b.ex, ex) || b.s - a.s)[0];
    const harderL = alts.filter(x => x.ex.lvl > ex.lvl).sort((a, b) => near(a.ex, ex) - near(b.ex, ex) || b.s - a.s)[0];
    // Bei Gewichtsübungen ohne höheres Level: einarmige/einbeinige Variante ist die schwerere
    const harder = harderL ? harderL.ex : (ex.kind === 'load' && !ex.uni ? pick(e => e.uni) : null);
    const easier = easierL ? easierL.ex : (ex.uni ? pick(e => !e.uni && e.lvl <= ex.lvl) : null);
    return { easier, harder };
  }
  function levelRec(entry, S, nb) {
    const r = S.rec;
    if (r.harder && nb.harder) return 'harder';
    if (r.easier && nb.easier) return 'easier';
    if (nb.harder && (r.notes || []).some(n => /Schwerstes verfügbares Gewicht|Mehr Wdh\. als geplant|Zu leicht/.test(n))) return 'harder';
    if (nb.easier && r.dayForm != null && r.dayForm <= -0.08) return 'easier';
    return 'cur';
  }
  function freeCard() {
    const a = st.active; const p = plan(); const day = p && p.days[a.dayIdx];
    let sug = [];
    if (day) { const have = new Set(a.exercises.map(e => e.exId)); sug = E.timePlan(day, a.loc, 3, P(), p, E.avoidOf(FW.readyData())).added.map(x => x.ex).filter(x => !have.has(x.id)).map(x => ({ x })).slice(0, 3);
      const lf = (a.left || []).map(id => day.slots.find(q => q.id === id)).filter(sl => sl && getEx(sl.ex[a.loc]) && !have.has(sl.ex[a.loc])).map(sl => ({ x: getEx(sl.ex[a.loc]), sl })); // 4.50: heute wegen der Zeit weggelassen → zuerst
      sug = lf.concat(sug.filter(q => !lf.some(z => z.x.id === q.x.id))).slice(0, Math.max(3, lf.length)); }
    return `<div class="card stack" style="gap:10px"><div><b style="font-size:1.1em">Noch Lust? Freies Training</b><div class="small muted">${day ? 'Dein Pflichtprogramm ist geschafft. ' : ''}Häng noch Übungen dran – die Empfehlung passt sich wie gewohnt nach jedem Satz an.</div></div>
      ${sug.length ? `<div class="list">${sug.map(({ x, sl }) => `<button class="li" data-a="freeAdd" data-id="${x.id}" data-sl="${sl ? sl.id : ''}">${thumb(x)}<div class="grow"><b>${esc(x.name)}</b><div class="small muted">${x.prim.map(m => D.MUSCLES[m]).join(', ')} · ${sl ? 'heute aus Zeitgründen weggelassen' : 'passt zu heute'}</div></div><span class="chev">${I.plus}</span></button>`).join('')}</div>` : ''}
      <button class="btn" data-a="pickEx" data-mode="workout">${I.plus} Andere Übung wählen</button></div>`;
  }
  function bandRow(entry, idx, ex) {
    if (!E.canBand(ex)) return '';
    const last = lastBand(ex.id); const cur = entry.band;
    const chips = `<div class="bandchips">${E.BANDS.map(b => `<button class="bchip ${cur === b.k ? 'on' : ''}" data-a="bandSet" data-i="${idx}" data-k="${b.k}"><span class="bdot" style="background:${b.c}"></span>${b.n}</button>`).join('')}<button class="bchip ${cur === '' ? 'on' : ''}" data-a="bandSet" data-i="${idx}" data-k="">Ohne</button></div>`;
    if (cur === undefined && last) {
      const b = bandOf(last);
      return `<div class="bandbox ask"><div class="small"><b>Letztes Mal mit Band ${bandDot(last)} ${esc(b ? b.n : last)}</b> – heute wieder?</div><div class="row wrap" style="gap:6px"><button class="btn sm primary" data-a="bandSet" data-i="${idx}" data-k="${last}">Ja, ${esc(b ? b.n : last)}</button><button class="btn sm" data-a="bandSet" data-i="${idx}" data-k="">Ohne Band</button><button class="btn sm ghost" data-a="bandOpen" data-i="${idx}">Andere Farbe</button></div>${st.bandOpen === entry.key ? chips : ''}</div>`;
    }
    const b = bandOf(cur);
    return `<div class="bandbox"><button class="bandtgl" data-a="bandOpen" data-i="${idx}">${b ? bandDot(cur) : '<span class="bdot none"></span>'}<span>Widerstandsband: <b>${b ? b.n : 'ohne'}</b>${b ? ` <span class="muted">· ≈ ${b.kg} kg Hilfe</span>` : ''}</span><span class="chev" style="transform:rotate(${st.bandOpen === entry.key ? -90 : 90}deg)">${I.chev}</span></button>${st.bandOpen === entry.key ? chips + '<div class="tiny muted">Die Empfehlung rechnet die Hilfe des Bands mit ein. Kg-Werte sind grobe Richtwerte, je nach Marke verschieden.</div>' : ''}</div>`;
  }
  // Supersätze: Gruppen-Buchstaben A, B, … in Reihenfolge
  function ssLabels(list) { const m = {}; let n = 0; const out = {}; list.forEach((e, i) => { if (!e || !e.ss) return; const cnt = list.filter(x => x && x.ss === e.ss).length; if (cnt < 2) return; if (!(e.ss in m)) m[e.ss] = { L: String.fromCharCode(65 + n++), k: 0 }; out[i] = m[e.ss].L + (++m[e.ss].k); }); return out; }
  function linkSS(list, i) { const a = list[i], b = list[i + 1]; if (!a || !b) return false; const id = a.ss || b.ss || ('ss' + uid()); a.ss = id; b.ss = id; return true; }
  function unlinkSS(list, i) { const id = list[i] && list[i].ss; if (!id) return; for (const x of list) if (x && x.ss === id) delete x.ss; }
  // Notizen bleiben bei der Übung, bis du sie änderst
  const exNote = id => ((P() && P().exNotes) || {})[id] || null;
  function noteChip(id, extra) { const n = exNote(id); return n && n.t ? `<div class="notechip" ${extra || ''}>${I.note.replace('<svg', '<svg width="14" height="14" style="vertical-align:-2px;flex:none"')}<span>${esc(n.t)}</span></div>` : ''; }
  const ownW = (ex, loc) => ((P() && P().exW) || {})[ex.id + '@' + loc] || null;
  const parseW = v => [...new Set(String(v || '').split(/[;\s]+|,(?=\s)/).map(x => parseFloat(x.replace(',', '.'))).filter(x => x >= 0 && x < 500))].sort((a, b) => a - b);
  const wChips = v => parseW(v).map(x => `<span class="chip on">${fmt(x)} kg</span>`).join('') || '<span class="tiny muted">Noch keine Gewichte</span>';
  // Rekord in Reichweite: Zeile, wenn die Empfehlung höchstens 3 % unter dem bisherigen Bestwert liegt
  function recordLine(ex, S, w, reps) {
    if (S.finished || !S.hist.length || ex.kind === 'hold' || ex.kind === 'int' || reps == null) return '';
    const bw = E.bodyweight(P());
    const best = Math.max(...S.hist.map(h => E.sessionBest(ex, h.entry, h.bw || bw)).filter(x => x > 0), ...S.done.map(s => E.setScore(ex, s, bw) || 0));
    if (!(best > 0)) return '';
    const sc = r => E.setScore(ex, { done: true, w, reps: r, rir: S.rec.rir }, bw) || 0;
    if (sc(reps) < best * 0.97) return '';
    if (sc(reps) > best * 1.005) return `<div class="note" style="font-weight:800">Mit dieser Empfehlung knackst du deinen Rekord</div>`;
    for (let r = reps + 1; r <= reps + 3; r++) if (sc(r) > best * 1.005) return `<div class="note" style="font-weight:800">Rekord bei ${r} Wdh.${w ? ' mit ' + fmt(w) + ' kg' : ''}</div>`;
    return '';
  }
  // 4.6.5: neue Gewichtsübung (kein Verlauf, noch kein Satz, kein Gewicht gewählt): erst Wdh. + Reserve, Gewicht kommt beim ersten Satz
  function newLoad(entry) { const ex = getEx(entry.exId); if (!ex || ex.kind !== 'load') return false; if (entry.sets.some(x => x.done !== false) || (entry.draft && entry.draft.w != null)) return false; return !prevEntry(ex.id); }
  function focusCard(entry, idx) {
    const S = exState(entry); const { ex, presc, done, rec, planned, finished } = S;
    if (!ex) return '';
    const kind = ex.kind; const isHold = kind === 'hold' || kind === 'int';
    const nw = newLoad(entry);
    const showW = !nw && (kind === 'load' || (kind === 'bw' && ex.addw && !entry.band && (E.loadOptions(ex, st.active.loc, P()) || []).length > 1));
    const v = entry.draft || {};
    const nextW = v.w ?? rec.w, nextR = v.reps ?? rec.reps, nextS = v.sec ?? rec.sec;
    const unitNote = ex.uni ? ' pro Seite' : '';
    const prev = prevEntry(ex.id); const prevSets = prev ? prev.entry.sets : [];
    const lastNote = prev && prev.entry.note;
    const pills = Array.from({ length: Math.min(planned, 8) }, (_, i) => `<i class="${i < done.length ? 'on' : i === done.length ? 'cur' : ''}"></i>`).join('');
    let target = '', wupHtml = '', tRest = '', tipBtn = '', lvlRow = '';
    if (!finished) {
      const n = done.length + 1;
      const main = isHold ? `${fmt(rec.sec)} s${unitNote}` : (showW ? (kind === 'bw' ? (rec.w ? '+' + fmt(rec.w) + ' kg · ' : 'Körpergewicht · ') : fmt(rec.w) + ' kg · ') : '') + `${fmt(rec.reps)} Wdh.${unitNote}`;
      wupHtml = !nw && rec.warmup && rec.warmup.length && !done.length ? `<div class="wup"><span>Aufwärmen</span>${rec.warmup.map(w => `<b>${fmt(w.w)} kg × ${w.reps}</b>`).join('')}<i>zählt nicht als Satz · kurze Pause</i></div>` : '';
      target = `<div class="target"><div class="row between"><span class="eyebrow">Satz ${n} von ${planned} · Empfehlung</span><span class="small" style="font-weight:800;opacity:.65">${settings().rpe && !isHold ? '' : 'Reserve '}${rirLabel(rec.rir, ex)}</span></div><b>${main}</b>
        ${rec.upPending ? `<button class="btn sm upbtn" data-a="upOk" data-i="${idx}">${rec.upPending.early ? 'Das nächste Gewicht müsste gehen' : 'Alle Sätze oben geschafft'} – auf ${fmt(rec.upPending.to)} kg steigern?</button>` : ''}
      </div>`;
      const tipOpen = !!st.tipOpen; // 4.37: Erklärung eingeklappt
      const last = prevSets[done.length] ? shortSet(ex, prevSets[done.length]) : '';
      tipBtn = `<button class="infob" data-a="tipToggle" aria-expanded="${tipOpen}"><span class="grow"><b>Ziel ${rrText(presc.rr, ex)}${unitNote}</b>${last ? `<em>Letztes Mal ${last}</em>` : ''}</span><span class="chev" style="transform:rotate(${tipOpen ? -90 : 90}deg)">${I.chev}</span></button>`;
      if (tipOpen) { const inner = recordLine(ex, S, nextW, nextR) + rec.notes.map(t => `<div class="note">${esc(t)}</div>`).join('') + (st.active.loc === 'gym' ? rirNote(rec.rir, ex) : ''); tRest = `<div class="card flat stack small tnotes" style="gap:6px">${inner || '<div class="note">Heute keine weiteren Hinweise.</div>'}</div>`; }
      lvlRow = st.active.loc === 'gym' && !SOLO ? '' : (() => { const nb = levelNeighbors(entry); if (!nb.easier && !nb.harder) return ''; const rc = levelRec(entry, S, nb); return `<div class="row"><button class="lvlpill" data-a="levelOpen" data-i="${idx}">${I.swap} Leichter / Schwerer${rc !== 'cur' ? `<span class="recdot">${rc === 'harder' ? '▲' : '▼'} Tipp</span>` : ''}</button></div>`; })();
    } else if (stopLeft(S, entry) > 0) target = `<div class="target"><b>Für heute reicht's</b><div class="note">${esc(stopWhy(S))} Mehr Sätze bringen heute kaum etwas und kosten Erholung.</div><div class="row"><button class="btn sm" data-a="ignoreStop" data-i="${idx}">Trotzdem weiter</button></div></div>`;
    else target = `<div class="target"><b>Übung erledigt ✓</b><div class="note">Tippe unten auf die nächste Übung oder „+ Satz“ für mehr.</div></div>`;
    const cols = isHold ? ['#', 'Vorher', 'Sek.', 'Res.', ''] : showW ? ['#', 'Vorher', kind === 'bw' ? '+kg' : 'kg', 'Wdh.', 'Res.', ''] : ['#', 'Vorher', 'Wdh.', 'Res.', ''];
    // 4.37 (Nutzerwunsch 25.12.): Werte nur beim Bestätigen ändern (Fenster `rir`); Felder nur, wo dieses Fenster nicht aufgeht
    const edit = kind === 'int' || (settings().quick && !nw); let rows = ''; const total = finished ? done.length : planned;
    for (let i = 0; i < total; i++) {
      const s = done[i]; const pv = `<td class="prev">${shortSet(ex, prevSets[i])}</td>`;
      if (s) rows += `<tr class="done"><td class="setno" data-a="editSet" data-i="${idx}" data-s="${i}">${i + 1}</td>${pv}${isHold ? `<td class="num" style="font-size:19px">${fmt(s.sec)}${s.band ? ' ' + bandDot(s.band) : ''}</td>` : `${showW ? `<td class="num" style="font-size:19px">${fmt(s.w || 0)}</td>` : ''}<td class="num" style="font-size:19px">${fmt(s.reps)}${s.band ? ' ' + bandDot(s.band) : ''}</td>`}<td class="rirtag">${rirLabel(s.rir, ex)}</td><td><button class="check" data-a="editSet" data-i="${idx}" data-s="${i}" aria-label="Satz bearbeiten">${I.check}</button></td></tr>`;
      else if (i === done.length) rows += `<tr class="next"><td class="setno">${i + 1}</td>${pv}${isHold ? `<td>${edit ? `<input id="in-${entry.key}-sec" inputmode="numeric" data-in="draft" data-i="${idx}" data-f="sec" value="${nextS ?? ''}">` : `<b class="num nx">${nextS ?? ''}</b>`}</td>` : `${showW ? `<td>${edit ? `<input id="in-${entry.key}-w" inputmode="decimal" data-in="draft" data-i="${idx}" data-f="w" value="${nextW != null ? fmt(nextW) : ''}">` : `<b class="num nx">${nextW != null ? fmt(nextW) : ''}</b>`}</td>` : ''}<td>${edit ? `<input id="in-${entry.key}-reps" inputmode="numeric" data-in="draft" data-i="${idx}" data-f="reps" value="${nextR ?? ''}">` : `<b class="num nx">${nextR ?? ''}</b>`}</td>`}<td class="muted small">${rirLabel(rec.rir, ex)}</td><td><button class="check" data-a="doneSet" data-i="${idx}" aria-label="Satz abschließen">${I.check}</button></td></tr>`;
      else rows += `<tr><td class="setno">${i + 1}</td>${pv}${isHold ? `<td class="muted num">${fmt(rec.sec)}</td>` : `${showW ? `<td class="muted num">${fmt(rec.w)}</td>` : ''}<td class="muted num">${fmt(rec.reps)}</td>`}<td class="muted small">${rirLabel(rec.rir, ex)}</td><td></td></tr>`;
    }
    const isBB = ex.eq.includes('bb') && ex.kind === 'load';
    return `${entry.test && !done.length ? '<div class="adjline">Testsatz: nimm ein leichtes Gewicht, mit dem ' + fmt(rec.reps) + ' Wdh. locker gehen. Danach passt die App das Gewicht an.</div>' : presc.easy && !done.length ? '<div class="adjline">Erstes Training nach der Pause: 3 Wdh. Reserve lassen, damit der Muskelkater kleiner bleibt</div>' : presc.first ? '<div class="adjline">Erstes Mal: 1 Wdh. mehr Reserve – der Muskel gewöhnt sich, weniger Muskelkater</div>' : ''}<div class="stage"><div class="over"><div class="eyebrow ell">${ROLE[presc.role] ? ROLE[presc.role][1] : ''} · ${ex.prim.map(m => D.MUSCLES[m]).join(', ')}</div><h2 style="font-size:${nameFs(ex.name)}px">${esc(ex.name)}</h2></div>${figSVG(ex, { anim: 2.6 })}<div class="setpill" aria-label="Satz ${done.length} von ${planned}">${pills}<b>${done.length}/${planned}</b></div></div>
      ${target}
      ${(() => { const L = ssLabels(st.active.exercises)[idx]; if (!L) return ''; const partners = st.active.exercises.filter((x, k) => k !== idx && x.ss === entry.ss).map(x => getEx(x.exId).name); return `<div class="sschip">⇄ Supersatz ${L} · mit ${esc(partners.join(', '))}<span class="tiny muted"> – nach jedem Satz direkt weiter</span></div>`; })()}
      ${bandRow(entry, idx, ex)}
      ${FW.painHint(ex)}
      ${(() => { const n = entry.note || (exNote(ex.id) || {}).t || lastNote; if (!n) return ''; const src = entry.note ? '' : '<span class="muted">Deine Notiz:</span> '; return `<div class="card flat small notecard" data-a="noteOpen" data-i="${idx}" style="cursor:pointer">${I.note.replace('<svg', '<svg width="16" height="16" style="vertical-align:-3px"')} ${src}${esc(n)}</div>`; })()}
      ${wupHtml}
      ${ex.uni ? `<div class="uniside">Starte mit: ${uniSide(ex.id) === 'R' ? 'Rechts' : 'Links'}</div>` : ''}
      <table class="sets"><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
      <div class="exfoot">${isHold && !finished && kind === 'hold' ? `<button class="btn sm primary" data-a="holdStart" data-i="${idx}">${I.play} Halten starten</button>` : ''}${kind === 'int' && !finished ? `<button class="btn sm primary" data-a="intStart" data-i="${idx}">${I.play} Intervall</button>` : ''}
      </div>
      <div class="inforow">${tipBtn}<button class="infob" data-a="howToggle" aria-expanded="${!!st.howOpen}">${I.info}<span class="grow"><b>So geht's</b></span><span class="chev" style="transform:rotate(${st.howOpen ? -90 : 90}deg)">${I.chev}</span></button></div>
      ${tRest}${st.howOpen ? `<div class="card flat howcard stack" style="gap:12px">${howtoHTML(ex, true)}</div>` : ''}
      ${lvlRow}
      ${platCard(entry.exId)}
      <div class="toolbar"><button data-a="setPlus" data-i="${idx}">${I.plus}<span>Satz</span></button><button data-a="swapWorkout" data-i="${idx}">${I.swap}<span>Tauschen</span></button><button data-a="exLater" data-i="${idx}" ${!finished && st.active.exercises.some((x, k) => k !== idx && !(entry.ss && x.ss === entry.ss) && !exState(x).finished) ? '' : 'disabled'}>${I.later}<span>Später</span></button><button data-a="cutSet" data-i="${idx}" ${finished ? 'disabled' : ''}>${I.timer}<span>Zeit knapp</span></button><button data-a="exMenu" data-i="${idx}">${I.more}<span>Mehr</span></button></div>`;
  }

  // 3.62 (Nutzerwunsch 14.12.): Tausch-Vorschläge = gleiche Bewegung UND gleiche Hauptmuskeln. Erst Übungen mit demselben ersten Hauptmuskel,
  // dann mit mindestens einem gemeinsamen Hauptmuskel; Übungen ohne gemeinsamen Hauptmuskel fallen weg (nur als Auffüllung, wenn < 3 passen)
  /* 4.59 (Nutzerwunsch 31.12.): Kelso Shrugs dürfen ein Rudern für den oberen Rücken ersetzen (Maschine mit Brustpolster oder Kabel) – sie treffen aber nur den Trapez,
     darum nur, wenn an dem Tag noch eine andere Übung für den Latissimus drin ist. Gleiches Gerät zuerst, steht an dritter Stelle der Vorschläge. */
  const latIn = ids => ids.some(id => ((getEx(id) || {}).prim || []).includes('lats'));
  function kelsoAlts(ex, loc, used) {
    if (SOLO || !ex || ex.pat !== 'hpull' || ex.role !== 'c' || !ex.prim.includes('upperback') || !ex.eq.some(q => q === 'mach' || q === 'gcable')) return [];
    const others = (used || []).filter(id => id && id !== ex.id); if (!latIn(others) || others.some(id => (getEx(id) || {}).pat === 'scap')) return []; const eq = E.locEquip(P(), loc);
    return (ex.eq.includes('gcable') ? ['kelso-shrug-cable', 'kelso-shrug'] : ['kelso-shrug', 'kelso-shrug-cable']).map(getEx).filter(x => x && !x.hidden && E.available(x, eq)).map(x => ({ ex: x, s: 0, reasons: ['Nur der obere Rücken – für den Latissimus ist heute schon eine andere Übung drin'] }));
  }
  function swapAlts(ex, slot, loc, used) {
    const K = kelsoAlts(ex, loc, used), L = swapAlts0(ex, slot, loc, used).filter(x => !(ex && ex.pat === 'hpull' && x.ex.pat === 'scap')); return K.length ? [...L.slice(0, 2), ...K, ...L.slice(2)] : L;
  }
  // Rudern gegen Kelso Shrugs getauscht: 3 Sätze reichen. Gilt der Platz auch für den anderen Ort, bleibt er dort unverändert und dieser Ort bekommt einen eigenen. Gibt die Stelle zurück
  function padSets(d, k, loc) {
    const sl = d.slots[k], ex = getEx(sl.ex[loc]); if (!ex || ex.pat !== 'scap' || sl.sets <= 3) return k;
    if (Object.keys(sl.ex).filter(l => sl.ex[l]).length < 2) { sl.sets = 3; return k; }
    const n = JSON.parse(JSON.stringify(sl)); n.id = 's' + uid(); n.sets = 3; n.ex = { [loc]: ex.id }; n.why = { [loc]: (sl.why || {})[loc] || [] }; n.locked = { [loc]: true }; delete n.ss; delete sl.ex[loc]; d.slots.splice(k + 1, 0, n); return k + 1;
  }
  function swapAlts0(ex, slot, loc, used) {
    const base = E.alternatives(slot, loc, P(), used).filter(x => !ex || x.ex.id !== ex.id);
    if (!ex || !ex.prim || !ex.prim.length) return base;
    const first = ex.prim[0];
    const rank = x => { const pm = x.ex.prim || []; return pm.includes(first) ? 0 : pm.some(m => ex.prim.includes(m)) ? 1 : 2; };
    const sorted = base.map((x, k) => ({ x, k, r: rank(x) })).sort((a, b) => a.r - b.r || ((a.x.ex.pat === ex.pat ? 0 : 1) - (b.x.ex.pat === ex.pat ? 0 : 1)) || a.k - b.k);
    const good = sorted.filter(o => o.r < 2).map(o => o.x);
    if (good.length >= 3) return good;
    // zu wenig mit gleichem Muskel in dieser Bewegung: andere Bewegungen mit gleichem Hauptmuskel dazunehmen
    const more = E.alternatives(Object.assign({}, slot, { p: [...new Set([...(slot.p || []), ...Object.keys(D.PATTERNS || {})])] }), loc, P(), used).filter(x => !ex || x.ex.id !== ex.id);
    const seen = new Set(good.map(x => x.ex.id)); const out = good.slice();
    for (const x of more) if (!seen.has(x.ex.id) && rank(x) < 2) { seen.add(x.ex.id); out.push(x); }
    return out.length >= 3 ? out : base;
  }
  function themeOf() { const t = ((st.profile || {}).settings || {}).theme; return t === 'light' || t === 'auto' ? t : 'dark'; }
  const TINTS = [['', 'Blau', '#2F7BFF'], ['teal', 'Türkis', '#1FBDBB'], ['green', 'Grün', '#2EC480'], ['violet', 'Violett', '#966BFF'], ['orange', 'Orange', '#FF8A3D'], ['pink', 'Pink', '#FF5F9E'], ['red', 'Rot', '#F04852'], ['gold', 'Gold', '#D9A02A'], ['graphite', 'Graphit', '#6E809C']]; // 4.47, Werte in index.html (data-accent)
  function tintOf() { const t = ((st.profile || {}).settings || {}).tint; return TINTS.some(x => x[0] === t) ? t : ''; }
  function applyTheme() {
    const c = tintOf(); if (c) document.documentElement.setAttribute('data-accent', c); else document.documentElement.removeAttribute('data-accent');
    const t = themeOf(); const light = t === 'light' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', light ? '#F2F4F8' : '#090B0F'));
  }
  try { if (window.matchMedia) matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (themeOf() === 'auto') applyTheme(); }); } catch (e) { }
  // 4.16: Pause dieser Übung heute = Plan-Pause + Anpassungen der Sätze (set.rd), innerhalb Untergrenze/Deckel
  function liveRest(entry) {
    const base = entry.presc.rest; const sum = entry.sets.filter(x => x.done && x.rd).reduce((t, x) => t + x.rd, 0); if (!sum) return base;
    return Math.max(Math.min(base, E.restMin(entry.presc.role)), Math.min(Math.max(base, E.restCap(entry.presc.role, P())), base + sum));
  }
  function commitSet(idx, vals, rir, nc) {
    if (Date.now() - (st.lastCommit || 0) < 400) return; // Doppeltipp-Schutz
    if (st.active) st.active.pin = false; // nach dem Satz wieder automatisch zur nächsten offenen Übung
    st.lastCommit = Date.now(); st.ev = (st.ev || 0) + 1;
    const a = st.active; const entry = a.exercises[idx]; const ex = getEx(entry.exId);
    const undoCur = a.cur;
    const before = exState(entry), nwBefore = newLoad(entry);
    for (const k of ['w', 'reps', 'sec']) if (vals[k] != null) vals[k] = setVal(k, vals[k]); // 4.39: nie negativ oder unsinnig groß
    const set = { done: true, rir, t: Date.now() };
    if (ex.kind === 'hold' || ex.kind === 'int') set.sec = vals.sec || 0; else { set.reps = vals.reps || 0; if (vals.w != null) set.w = vals.w; }
    if (entry.band) set.band = entry.band;
    if (!nc && before.rec && !before.rec.stop) set.v = [ex.kind === 'load' && nwBefore ? null : before.rec.w ?? null, before.rec.reps ?? before.rec.sec ?? null]; // 4.61: Vorschlag der App für diesen Satz (Auswertung „Vorschlag gegen Wirklichkeit“, E.fitCheck)
    if (nc) set.nc = 1; // 4.16: „Nicht werten“ – zählt nicht für Steigerung, Rekord, Lernen und Volumen
    // 4.16 (Nutzerwunsch 21.12.): Pause schon während der Übung anpassen – Vergleich mit dem vorigen gewerteten Satz bei gleichem Gewicht.
    // Wdh. gleich oder −1 → nächste Pause −15 s; −3 oder mehr → +30 s; dazwischen bleibt sie. Grenzen: E.restMin(Rolle) … E.restMax. Nicht bei Supersatz/Deload/„Nicht werten“.
    if (!nc && !entry.ss && entry.presc && !entry.presc.deload && (ex.kind === 'load' || ex.kind === 'bw')) {
      const prevS = entry.sets.filter(x => x.done && !x.nc && x.reps != null).slice(-1)[0];
      if (prevS && (prevS.w || 0) === (set.w || 0) && (prevS.band || '') === (set.band || '')) {
        const d = (prevS.reps || 0) - (set.reps || 0); set.rd = d <= 1 ? (rir === 0 || entry.presc.easy ? 0 : -15) : d >= 3 ? 30 : 0; // 4.60: gehalten, aber am Limit → Pause bleibt
      }
    }
    entry.sets.push(set); entry.draft = null;
    st.undo = { key: entry.key, t: set.t, cur: undoCur, draft: { w: vals.w, reps: vals.reps, sec: vals.sec } };
    const UNDO = { a: 'undoSet', l: 'Rückgängig' };
    // 3.40: Gewicht über 40 % über dem bisherigen Bestwert → kurz nachfragen (Tippfehler?)
    let typo = ''; if (ex.kind === 'load' && set.w > 0) { const bestW = Math.max(0, ...histOf(ex.id).flatMap(h => (h.entry.sets || []).filter(s => s.done !== false).map(s => +s.w || 0)), ...entry.sets.slice(0, -1).map(s => +s.w || 0)); /* 4.39: neue Übung → Sätze davor */ if (!(bestW > 0) && before.rec && before.rec.w > 0 && set.w > before.rec.w * 4) typo = 'Gewicht ' + fmt(set.w) + ' kg ist sehr hoch – Tippfehler? '; if (bestW > 0 && set.w > bestW * 1.4) typo = 'Gewicht ' + fmt(set.w) + ' kg ist sehr hoch (bisher max. ' + fmt(bestW) + ' kg) – Tippfehler? '; }
    if (!typo && set.reps > 40 && !(ex.rr && set.reps <= ex.rr[1] * 1.5)) { const bestR = Math.max(0, ...histOf(ex.id).flatMap(h => (h.entry.sets || []).map(s => +s.reps || 0)), ...entry.sets.slice(0, -1).map(s => +s.reps || 0)); if (set.reps > bestR * 1.5) typo = fmt(set.reps, 0) + ' Wiederholungen sind sehr viel – Tippfehler? '; } // 4.61
    const after = exState(entry);
    // Rückmeldung
    const sc = E.setScore(ex, set, E.bodyweight(P()));
    let msg = typo;
    if (ex.kind !== 'int') {
      const targetSc = E.setScore(ex, { done: true, w: before.rec.w, reps: before.rec.reps, sec: before.rec.sec, rir: before.rec.rir }, E.bodyweight(P()));
      if (sc && targetSc && !typo) { /* 4.39: Tippfehler-Hinweis nie überschreiben */ const d = sc / targetSc - 1; msg = d > 0.03 ? 'Stärker als erwartet (' + (d > 0 ? '+' : '') + Math.round(d * 100) + ' %). ' : d < -0.05 ? 'Etwas unter dem Ziel, Empfehlung angepasst. ' : E.isCut(P(), plan()) ? 'Kraft gehalten – genau richtig beim Abnehmen. ' : 'Genau im Ziel. '; }
    }
    // Supersatz: direkt zur Partnerübung, Pause erst nach der Runde
    const grp = entry.ss ? a.exercises.map((e, i) => ({ e, i })).filter(x => x.e.ss === entry.ss) : [];
    if (grp.length > 1) {
      const pos = grp.findIndex(x => x.i === idx); let nxt = null, k = 1;
      for (; k <= grp.length; k++) { const c = grp[(pos + k) % grp.length]; if (c.i !== idx && !exState(c.e).finished) { nxt = c; break; } }
      if (nxt) {
        a.cur = nxt.i; const roundDone = pos + k >= grp.length; const nm = getEx(nxt.e.exId).name;
        msg += roundDone ? 'Runde fertig – Pause, dann ' + nm + '.' : 'Supersatz: direkt weiter mit ' + nm + '.';
        startRest(roundDone ? Math.max(...grp.map(x => x.e.presc.rest)) : 15, 'Nächste: ' + nm);
        toast(msg, 6000, UNDO); Store.saveActive(); closeSheet(); render();
        return;
      }
    }
    if (after.finished) {
      a.cur = a.exercises.findIndex((e, i) => i > idx && !exState(e).finished);
      if (a.cur < 0) a.cur = a.exercises.findIndex(e => !exState(e).finished);
      if (stopLeft(after, entry) > 0) msg = typo + stopWhy(after) + ' Rest der Übung entfällt. Weitermachen: Übung in der Liste antippen.';
      else msg += a.cur >= 0 ? 'Übung fertig.' : 'Alle Übungen erledigt!';
      const nextE = a.cur >= 0 ? a.exercises[a.cur] : null;
      if (nextE) startRest(Math.min(entry.presc.rest, 180), 'Nächste: ' + getEx(nextE.exId).name);
    } else {
      a.cur = idx;
      const r = after.rec; const isHold = ex.kind === 'hold' || ex.kind === 'int';
      msg += 'Nächster Satz: ' + (isHold ? fmt(r.sec) + ' s' : (ex.kind === 'load' ? fmt(r.w) + ' kg × ' : (r.w ? '+' + fmt(r.w) + ' kg × ' : '')) + fmt(r.reps));
      const rs = liveRest(entry); if (set.rd) msg += set.rd < 0 ? ' · Pause −0:15 (Wdh. hielten)' : ' · Pause +0:30 (Einbruch)';
      startRest(rs, getEx(entry.exId).name);
    }
    toast(msg, 6000, UNDO);
    Store.saveActive(); closeSheet(); render();
  }

  /* Pause lernt pro Übung (3.15, Nutzerwunsch): profile.restAdj[exId] = {s: Zusatz-Sekunden, d}.
     Brechen die Wdh. bei gleichem Gewicht deutlich ein (≥ 3 bzw. ≥ 25 %) → +30 s. Pausiert er regelmäßig ≥ 30 s länger
     und hält die Leistung (≤ 1 Wdh. Verlust) → seine echte Pause übernehmen. Höchstens 5 min, Supersätze/Deload ausgenommen. */
  function learnRest(a) {
    const p = P(); if (!p) return []; const out = [];
    for (const e of a.exercises) {
      const ex = getEx(e.exId); if (!ex || e.ss || !e.presc || e.restCut /* 4.36: Pause war nur wegen der Zeit kürzer – daraus nichts lernen */ || (e.presc.deload) || e.presc.easy || e.presc.loadF < 1 || e.presc.restFall /* 4.63: nur wegen Leistungsabfall länger – nicht als Gewohnheit lernen */ || e.presc.noUp === 'red' /* 4.60: bewusst leichte Tage halten die Wdh. von selbst – sagt nichts über die Pause */ || !['load', 'bw'].includes(ex.kind)) continue;
      const S = e.sets.filter(x => x.done && !x.nc && x.reps != null); if (S.length < 2) continue;
      const same = S.filter(x => (x.w || 0) === (S[0].w || 0) && (x.band || '') === (S[0].band || '')); if (same.length < 2) continue;
      const r0 = same[0].reps, rl = same[same.length - 1].reps, drop = r0 - rl;
      const gaps = []; for (let i = 1; i < S.length; i++) if (S[i].t && S[i - 1].t) gaps.push((S[i].t - S[i - 1].t) / 1000 - 35);
      gaps.sort((x, y) => x - y); const real = gaps.length ? gaps[Math.floor(gaps.length / 2)] : null;
      const plan = e.presc.rest, cur = ((p.restAdj || {})[e.exId] || {}).s || 0, base = plan - cur;
      // 4.15: Lernen in beide Richtungen. Einbruch → +30 s; knapp (−2 Wdh.) und deutlich länger pausiert → +15 s;
      // Wdh. halten (≤ 1 weniger) an 2 Einheiten hintereinander → −15 s bis zur Untergrenze je Rolle (E.restMin, Grundübung 2:30).
      const ra0 = (p.restAdj || {})[e.exId] || {}; const per = drop / (same.length - 1); const bad = per > 2 || (drop >= 3 && drop / r0 >= 0.4); // 4.51: je Folgesatz bewertet – 1–2 Wdh. weniger pro Satz sind bei Reserve 1 normal (vorher „−3 insgesamt“ → Pausen wuchsen immer weiter)
      let next = cur, ok = ra0.ok || 0; const lim = same[same.length - 1].rir === 0; // 4.60: gehalten, aber am Limit = Pause nicht kürzen
      if (bad) { next = cur + 30; ok = 0; }
      else if (drop >= 2) { ok = 0; if (real != null && real >= plan + 30) next = cur + 15; }
      else if (!lim) { ok += 1; if (ok >= 2) { next = cur - 15; ok = 0; } }
      else ok = 0; // 4.62: am Limit unterbricht die Reihe – kürzer erst nach zwei guten Trainings direkt hintereinander
      const sh = ra0.sh; if (next < cur && sh && next <= sh.s && Date.now() - new Date(sh.d) < 120 * 864e5) next = cur; // 4.60: diese kürzere Pause war schon einmal zu kurz → 4 Monate nicht wieder probieren (vorher kürzer–Einbruch–länger im Kreis)
      const lo = Math.min(base, E.restMin(e.presc.role)) - base;
      next = Math.max(lo, Math.min(Math.max(base, E.restCap(e.presc.role, P())) - base, next)); // 3.67: Pause höchstens 3:30 – bei Einbruch wird stattdessen leichter (Back-off)
      if (next === cur && ok !== (ra0.ok || 0)) { p.restAdj = p.restAdj || {}; p.restAdj[e.exId] = Object.assign({}, ra0, { s: cur, ok }); }
      if (next !== cur) { p.restAdj = p.restAdj || {}; p.restAdj[e.exId] = Object.assign({}, ra0, { s: next, d: E.todayISO(), ok }, bad ? { sh: { s: cur, d: E.todayISO() } } : {}); out.push(ex.name + ' ' + mmss(base + next));
        decLog('pause', 'Pause ' + ex.name, mmss(base + cur), mmss(base + next), bad ? 'Wdh. brachen von ' + r0 + ' auf ' + rl + ' ein' : next < cur ? 'Wdh. hielten zweimal in Folge – kürzere Pause reicht' : 'Knapper Abfall bei langer Pause', { exs: [e.exId], expect: 'Wdh. bleiben in allen Sätzen stabil' }); }
    }
    return out;
  }
  /* Training → Plan übernehmen (3.17, Nutzerwunsch 18.11.): Unterschiede zwischen trainiertem Training und Plan-Tag.
     Nur für Trainings aus dem aktiven Plan (nicht frei, nicht angepasst). Ändert nur den gewählten Ort.
     Deload oder Tagesform kürzer/länger: Satzzahlen und Weglassen werden nicht übernommen. */
  const first0 = es => es[0] || {};
  function planDiff(a) {
    const p = plan(); if (!a || !p || !a.dayId || (a.planId && a.planId !== p.id)) return null;
    const day = p.days.find(d => d.id === a.dayId); if (!day) return null;
    const loc = a.loc; const free = !!a.timeNote; const ch = []; const ops = [];
    const nDone = e => e.sets.filter(x => x.done).length;
    // Platz, den sich beide Orte teilen: für diesen Ort abtrennen, damit Sätze/Reihenfolge den anderen Ort nicht ändern
    const idMap = {};
    const own = sl => {
      if (idMap[sl.id]) return day.slots.find(x => x.id === idMap[sl.id]) || sl;
      if (!Object.entries(sl.ex || {}).some(([l, v]) => l !== loc && v)) return sl;
      const n = JSON.parse(JSON.stringify(sl)); n.id = 's' + uid(); n.ex = { [loc]: sl.ex[loc] }; n.why = { [loc]: (sl.why || {})[loc] || [] }; n.locked = { [loc]: true }; delete n.ss;
      sl.ex[loc] = null; day.slots.splice(day.slots.indexOf(sl) + 1, 0, n); idMap[sl.id] = n.id; return n;
    };
    const bySlot = new Map(); // slotId → Einträge
    for (const e of a.exercises) if (e.slotId) { if (!bySlot.has(e.slotId)) bySlot.set(e.slotId, []); bySlot.get(e.slotId).push(e); }
    for (const sl of day.slots) {
      if (!sl.ex[loc]) continue;
      const es = (bySlot.get(sl.id) || []); const done = es.filter(e => nDone(e) > 0);
      const old = getEx(sl.ex[loc]);
      const at0 = a.start0 && a.start0.find(x => x[0] === sl.id); if (a.start0 && !at0 && !es.length) continue; // 4.40: war beim Start gar nicht dabei (Zeit, Anpassung)
      if (es.some(e => e.swapped)) continue; // 4.19: im Training getauscht (Gerät besetzt) gilt nur für heute
      if (!done.length) {
        if (free && !es.length) continue; // durch „kürzer“ weggefallen
        if ((a.adjRemoved || []).includes(sl.id) && !es.length) continue; // heute wegen Formwerk gestrichen
        if (free || es.length) continue; // 4.40: noch in der Liste, nur nicht (mehr) gemacht = offen oder „Zeit knapp“, keine Planänderung (vorher schrumpfte der Tag beim vorzeitigen Beenden)
        ch.push('Raus: ' + (old ? old.name : 'Übung')); ops.push(() => { sl.ex[loc] = null; }); continue;
      }
      const last = done[done.length - 1];
      if (last.exId !== sl.ex[loc] && !(first0(es).adjEx && last.exId === first0(es).adjEx)) { const nx = getEx(last.exId); ch.push('Getauscht: ' + (old ? old.name : '?') + ' → ' + (nx ? nx.name : '?'));
        ops.push(() => { sl.ex[loc] = last.exId; sl.why = sl.why || {}; sl.why[loc] = ['Von dir trainiert']; sl.locked = Object.assign({}, sl.locked, { [loc]: true }); }); }
      const first = es[0]; const tot = done.reduce((t, e) => t + nDone(e), 0);
      if (!free && first.presc && !first.presc.deload) { const d = tot - first.presc.sets;
        if (d > 0) { /* 4.40: nur zusätzliche Sätze – offene, gestrichene oder nicht geschaffte kürzen den Plan nie */ const nx = getEx(last.exId); ch.push((nx ? nx.name : 'Übung') + ': ' + (sl.sets + d) + ' statt ' + sl.sets + ' Sätze'); ops.push(() => { const t = own(sl); t.sets = t.sets + d; }); } }
    }
    for (const e of a.exercises) {
      if (e.slotId && day.slots.some(sl => sl.id === e.slotId)) continue;
      if (e.tpx || !nDone(e)) continue;
      const ex = getEx(e.exId); if (!ex) continue;
      if (day.slots.some(sl => sl.ex[loc] === e.exId)) continue;
      const r = roleOfEx(ex); const n = Math.max(2, nDone(e)); /* 4.11.1: nie unter 2 Sätzen in den Plan */
      ch.push('Neu: ' + ex.name + ' (' + n + (n === 1 ? ' Satz' : ' Sätze') + ')');
      ops.push(() => { const sl = { id: 's' + uid(), p: [ex.pat], r, sets: n, rest: E.defaultRest(r, p.goal), rr: (E.goalRanges(p.goal) || {})[r] || null, ex: { [loc]: e.exId }, why: { [loc]: ['Von dir trainiert'] }, locked: { [loc]: true } };
        e.slotId = sl.id; day.slots.push(sl); });
    }
    // Reihenfolge: trainierte Übungen in der Trainings-Reihenfolge, der Rest bleibt an seinem Platz
    // 4.40: verglichen wird mit der Reihenfolge beim Start – die App sortiert selbst (schwere Übungen, Prioritäten zuerst), das ist keine Änderung des Nutzers
    const seq = []; for (const e of a.exercises) if (nDone(e) && e.slotId && !seq.includes(e.slotId)) seq.push(e.slotId);
    const base0 = a.start0 ? a.start0.map(x => x[0]) : day.slots.filter(sl => sl.ex[loc]).map(sl => sl.id);
    const cur = base0.filter(id => seq.includes(id) && day.slots.some(sl => sl.id === id && sl.ex[loc]));
    if (cur.length > 1 && cur.join() !== seq.filter(id => cur.includes(id)).join()) {
      ch.push('Neue Reihenfolge');
    }
    ops.push(() => { // nach allen anderen Änderungen (neue Plätze haben jetzt ihre slotId)
      const order = []; for (const e of a.exercises) if (nDone(e) && e.slotId && !order.includes(e.slotId)) order.push(e.slotId);
      if (!ch.includes('Neue Reihenfolge')) { day.slots = day.slots.filter(sl => Object.values(sl.ex || {}).some(Boolean)); return; }
      for (let k = 0; k < order.length; k++) { const sl = day.slots.find(x => x.id === (idMap[order[k]] || order[k])); if (sl && sl.ex[loc]) order[k] = own(sl).id; else order[k] = idMap[order[k]] || order[k]; }
      const pos = day.slots.map((sl, i) => order.includes(sl.id) ? i : -1).filter(i => i >= 0);
      const inOrder = order.map(id => day.slots.find(sl => sl.id === id)).filter(Boolean);
      pos.slice(0, inOrder.length).forEach((i, k) => { day.slots[i] = inOrder[k]; });
      day.slots = day.slots.filter(sl => Object.values(sl.ex || {}).some(Boolean));
    });
    return ch.length ? { day, changes: ch, apply() { Backup.snapshot('vor-plan-anpassen'); ops.forEach(f => f()); touchPlan(); Store.saveProfile(); } } : null;
  }
  /* Volumen lernen (3.19): einmal pro Woche für die aktiven Pläne (je Ort) – Ziele je Muskel + Reserve, dann schrittweise
     ausgleichen (höchstens ±2 Sätze je Muskel). Vorher Sicherung, Karte auf Heute mit Rückgängig. Deload-Woche: nichts ändern. */
  // 3.32 (Nutzerwunsch 29.11.: „lass meine Pläne so“): nach dem Ausgleich nur Zuwächse behalten – gestrichene, getauschte oder gekürzte Übungen kommen zurück
  /* 4.10 (Nutzerwunsch 20.12.: die App entscheidet selbst – Übung dazu, Übung weg, Volumen rauf/runter): `down` = Muskeln, deren Ziel das Wochen-Lernen gesenkt hat.
     Dann darf eine Übung dieses Muskels 1 Satz verlieren (mind. 2) und höchstens EINE Nicht-Favoriten-Isolationsübung wegfallen, wenn der Muskel noch anders abgedeckt ist.
     Grundübungen und Favoriten werden nie gestrichen. Ohne `down` bleibt es wie 3.32 (nur Zuwachs). */
  function growOnly(pl, origDays, down) {
    down = down || new Set(); let removed = 0;
    const out = []; const by = P().planBy || {}; const loc = pl.place || Object.keys(by).find(l => by[l] === pl.id) || defLoc(); const nm = sl => { const id = sl.ex[loc] || Object.values(sl.ex || {}).find(Boolean); const e = id && getEx(id); return e ? e.name : 'Übung'; };
    pl.days = pl.days.map(d => { const od = origDays.find(x => x.id === d.id); if (!od) return d;
      const lc = pl.place || Object.keys(P().planBy || {}).find(l => (P().planBy || {})[l] === pl.id) || defLoc(); const favS = new Set(P().favs || []);
      const exOfS = sl => { const id = sl && sl.ex && (sl.ex[lc] || Object.values(sl.ex || {}).find(Boolean)); return id && getEx(id); };
      const coveredElse = (os, m) => origDays.some(dd => dd.slots.some(o => o !== os && o.id !== os.id && (exOfS(o) || {}).prim && exOfS(o).prim.includes(m)));
      const canDrop = os => { const e = exOfS(os); if (!e || removed >= 1 || os.r === 'main' || os.r === 'skill' || favS.has(e.id) || e.role === 'c') return false; return e.prim.every(m => down.has(m) && coveredElse(os, m)); };
      const slots = od.slots.map(os => { const ns = d.slots.find(s => s.id === os.id);
        if (!ns) { if (canDrop(os) && queueEx({ kind: 'drop', planId: pl.id, dayId: d.id, slotId: os.id, loc: lc, exId: (exOfS(os) || {}).id })) { removed++; out.push('Frage beim nächsten Training: ' + nm(os) + ' streichen? (' + d.name + ')'); } return os; }
        if (JSON.stringify(ns.ex) !== JSON.stringify(os.ex)) { // 3.33: Tausch nur zu einem Favoriten und nie weg von einem Favoriten (Nutzerwunsch: Favoriten zuerst, anzeigen und fragen)
          const oid = os.ex[loc], nid = ns.ex[loc]; const fav = new Set(P().favs || []);
          if (!oid || !nid || oid === nid || fav.has(oid) || !fav.has(nid) || !stuckEx(oid)) return os; // 4.13: tauschen nur bei echtem Stillstand
          if (queueSwap(pl.id, d.id, os.id, loc, oid, nid)) out.push('Frage beim nächsten Training: ' + nm(os) + ' → ' + nm(ns) + ' (' + d.name + ')'); return Object.assign({}, os, { sets: Math.max(os.sets, ns.sets) }); }
        if (ns.sets > os.sets) { out.push('+' + (ns.sets - os.sets) + (ns.sets - os.sets > 1 ? ' Sätze ' : ' Satz ') + nm(ns) + ' (' + d.name + ')'); return ns; }
        const eS = exOfS(os); if (ns.sets < os.sets && os.sets > 2 && eS && eS.prim.some(m => down.has(m))) { out.push('−1 Satz ' + nm(os) + ' (' + d.name + ')'); return Object.assign({}, ns, { sets: os.sets - 1 }); }
        return Object.assign({}, ns, { sets: os.sets }); }).filter(Boolean);
      for (const ns of d.slots) if (!od.slots.some(o => o.id === ns.id) && queueEx({ kind: 'add', planId: pl.id, dayId: d.id, slotId: ns.id, loc: lc, exId: (ns.ex || {})[lc], slot: ns })) out.push('Frage beim nächsten Training: ' + nm(ns) + ' dazu? (' + d.name + ')');
      return Object.assign({}, d, { slots }); });
    return out;
  }
  // 4.11: Lernen rechnet am Ort, an dem dieser Plan wirklich läuft (vorher fiel ein Plan für Studio + Zuhause ohne „place“ auf Zuhause zurück, obwohl im Studio trainiert wird)
  function learnLoc(pl) {
    if (pl.place) return pl.place; const by = (P() && P().planBy) || {}; const ls = Object.keys(by).filter(l => by[l] === pl.id); if (ls.length === 1) return ls[0];
    const w = st.workouts.slice().reverse().find(w => (pl.locs || []).includes(w.loc) && (!ls.length || ls.includes(w.loc))); return w ? w.loc : (ls[0] || defLoc());
  }
  function learnPlan(pl, opts) {
    if (!pl.place) { pl.place = learnLoc(pl); try { return learnPlanAt(pl, opts); } finally { delete pl.place; } }
    return learnPlanAt(pl, opts);
  }
  // 4.61: alles, was das Wochen-Lernen sich merkt, an EINER Stelle – im Modus „Bestätigen“ gingen `dn` und `expNo` (4.60) sonst verloren. Neue Merker aus E.learnVolume nur hier eintragen (tools/personen.test.js prüft beide Modi)
  const LEARN = ['T', 'low', 'why', 'rir', 'notes', 'n', 'exp', 'ref', 'expEnd', 'dn', 'expNo', 'bk', 'bx'], learnPart = o => Object.fromEntries(LEARN.filter(k => o && o[k] !== undefined).map(k => [k, o[k]]));
  function learnPlanAt(pl, opts) {
    opts = opts || {}; const pr = P(); const L = pl.learn = pl.learn || { auto: true };
    const wk = E.todayISO(E.startOfWeek());
    const undo = clone({ days: pl.days, T: L.T || null, rir: L.rir || 0 });
    const oldT = E.learnT(pr, pl);
    const r = E.learnVolume(pl, pr, { workouts: st.workouts, fw: FW.volSignals(), soreSoft: !SOLO, platM: new Set(Object.entries(pr.plat || {}).filter(([, x]) => x.st === 'yes').flatMap(([id]) => (getEx(id) || { prim: [] }).prim)) });
    Object.assign(L, learnPart(r)); L.low = r.low || {}; L.wk = wk; L.t = Date.now(); // 4.7: Experimente (+1 Satz) und Ergebnis
    if (E.timeCap(pr)) r.T = E.learnT(pr, pl); // 4.33: gelernt wird das volle Ziel (L.T), umgesetzt nur, was in die Wunschdauer passt
    const tCh = Object.keys(r.T).filter(m => r.T[m] !== oldT[m]).map(m => D.MUSCLES[m] + ': Ziel ' + oldT[m] + ' → ' + r.T[m] + ' Sätze' + (/Muskelkater:/.test(r.why[m]) ? ' (viel Muskelkater)' : /Erholung knapp/.test(r.why[m]) ? ' (Erholung knapp)' : /stärker/.test(r.why[m]) ? ' (wirst stärker)' : /Stagniert, aber/.test(r.why[m]) ? ' (mehr Reiz)' : ''));
    let ch;
    if (opts.full) ch = E.balancePlan(pl, pr);
    else { // schrittweise: Ziel dieser Woche höchstens 2 Sätze vom jetzigen Plan entfernt
      const v = E.planVolume(pl, pr, pl.place || undefined).week; const Ts = {};
      for (const m in r.T) Ts[m] = Math.max(v[m] - 2, Math.min(v[m] + 2, r.T[m]));
      const autoDays = pl.days.filter(d => !d.noAuto);
      if (!autoDays.length) ch = [];
      else {
        if (autoDays.length < pl.days.length) { const other = E.planVolume(Object.assign({}, pl, { days: pl.days.filter(d => d.noAuto) }), pr, pl.place || undefined).week; for (const m in Ts) Ts[m] = Math.max(0, Ts[m] - other[m]); }
        E.balancePlan(Object.assign({}, pl, { days: autoDays }), pr, Ts, 1, { maxNew: newExRecent(7) ? 0 : 1, maxDay: 30 }); // 4.12.1: keine 2. neue Übung in derselben Woche · 4.11: höchstens 30 Sätze je Einheit (≈ 2 h)
        ch = growOnly(pl, undo.days, new Set(Object.keys(r.T).filter(m => r.T[m] < oldT[m] || E.lowMuscles(pr).has(m))));
      }
    }
    const all = tCh.concat(r.rir !== r.rirWas ? [r.rir > r.rirWas ? 'Reserve +1 Wdh. – mehr Puffer zum Erholen' : 'Reserve wieder normal'] : [], ch);
    if (ch.length && !pl.custom) pl.edited = true;
    undo.set = setDiff(undo.days, pl.days); if (all.length) L.last = { wk, ch: all, undo, seen: false, plan: pl.name || pl.splitName };
    return all;
  }
  /* 3.21: läuft mit dem Wochenbericht (sonntags) – neuer Bericht (FW.coach().id) → Ziele für die NÄCHSTE Woche.
     Kommt keiner, ab Dienstag trotzdem einmal pro Woche (learn.wk = Woche, für die angepasst wurde). */
  function weeklyLearn() {
    const pr = P(); if (!pr || st.active || !(pr.plans || []).length) return;
    const now = new Date(); const wk = E.todayISO(E.startOfWeek(now)); const ids = new Set([pr.planId, ...Object.values(pr.planBy || {})]);
    const c = FW.coach(); const cT = c && c.created ? new Date(c.created) : null;
    const fresh = c && c.id && cT && !isNaN(cT) && now - cT < 4 * 864e5;
    const repWk = fresh ? E.todayISO(E.startOfWeek(new Date(cT.getTime() + 2 * 864e5))) : null;
    let snap = false, any = false;
    for (const pl of pr.plans) {
      if (!ids.has(pl.id) || !(pl.days || []).length) continue;
      const L = pl.learn = pl.learn || { auto: true };
      if (L.auto === false) continue;
      let forWk = null, rep = null;
      if (fresh && L.rep !== c.id && L.wk !== repWk) { forWk = repWk; rep = c.id; }
      else if (now.getDay() !== 1 && L.wk < wk || (now.getDay() !== 1 && !L.wk)) forWk = wk; // Ersatz ab Dienstag
      if (!forWk) continue;
      if (rep) L.rep = rep;
      if (E.weekInfo(pl, pr).deload) { L.wk = forWk; any = true; continue; }
      if (!snap) { Backup.snapshot('vor-volumen'); snap = true; }
      if (adjMode() === 'auto') applyLearn(pl, forWk); else stagePlan(pl, rep, forWk); L.wk = forWk; any = true; // 4.10: Vollautomatisch übernimmt direkt (Karte mit Rückgängig), sonst Frage wie 3.32
    }
    if (any) { Store.saveProfile(true); render(); }
  }
  // 4.10: Wochen-Lernen direkt übernehmen (Vollautomatisch) – Karte „Plan angepasst“ mit Rückgängig, Einträge im Entscheidungsprotokoll
  function applyLearn(pl, wk) {
    const L = pl.learn; const oT = E.learnT(P(), pl), oE = clone(L.exp || {}); delete L.pending;
    const ch = learnPlan(pl);
    try { const nT = E.learnT(P(), pl); for (const m in L.T || {}) { const isNew = L.exp && L.exp[m] && !oE[m], isEnd = oE[m] && !(L.exp || {})[m]; if (nT[m] !== oT[m] || isNew || isEnd) decLog(isNew ? 'volumen-test' : isEnd ? 'volumen-test-ende' : 'volumen', 'Volumen ' + (D.MUSCLES[m] || m), oT[m] + ' Sätze', nT[m] + ' Sätze', (L.why || {})[m] || '', { exs: decMainIds(m), expect: isNew ? 'Leistung steigt um mehr als 0,5 %/Woche' : '', data: { m } }); } } catch (e) { }
    if (ch.length && L.last) { L.last.rep = null; L.last.auto = true; }
    return ch;
  }
  /* 4.40: Wochen-Volumen wirkt nur auf Satzzahlen (Übungen dazu/weg/tauschen sind eigene Fragen). Übernehmen und Rückgängig ändern deshalb nur die Sätze der noch vorhandenen
     Plätze – vorher ersetzten sie den ganzen Plan durch eine alte Kopie, und zwischenzeitliche eigene Änderungen waren weg. */
  function setDiff(from, to) { const out = []; for (const d of from || []) { const t = (to || []).find(x => x.id === d.id); if (t) for (const sl of d.slots || []) { const n = (t.slots || []).find(x => x.id === sl.id); if (n && n.sets !== sl.sets) out.push([d.id, sl.id, n.sets - sl.sets]); } } return out; }
  function applySets(pl, diff, sign) { const done = []; for (const [di, si, dl] of diff || []) { const d = (pl.days || []).find(x => x.id === di), sl = d && d.slots.find(x => x.id === si); if (!sl) continue; const n = Math.max(Math.min(2, sl.sets), sl.sets + dl * (sign || 1)); if (n !== sl.sets) { done.push([di, si, n - sl.sets]); sl.sets = n; } } return done; }
  // Volumen-Abschnitt im Wochenbericht
  // Modus „bestätigen“: Änderungen an einer Kopie rechnen und vormerken – erst ein Tipp übernimmt sie
  function stagePlan(pl, rep, wk) {
    const cp = clone(pl); const ch = learnPlan(cp); const L = pl.learn;
    if (!ch.length) { Object.assign(L, learnPart(cp.learn), { t: Date.now() }); delete L.pending; return; }
    L.pending = Object.assign(learnPart(cp.learn), { rep: rep || null, wk, ch, days: cp.days, set: setDiff(pl.days, cp.days), plan: pl.name || pl.splitName });
  }
  function volPendingHTML(pl) {
    const pd = pl.learn.pending;
    return `<div class="card flat stack" style="gap:6px"><b>${esc(pd.plan)}</b><ul class="difflist">${pd.ch.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      ${pd.no ? '<div class="small muted">Abgelehnt – Plan bleibt</div>' : `<div class="row"><button class="btn primary grow" data-a="volAccept" data-id="${pl.id}">Übernehmen</button><button class="btn grow" data-a="volReject" data-id="${pl.id}">Nein</button></div>`}</div>`;
  }
  /* 3.30 (Nutzerwunsch 29.11.): Wochenbericht als Tabellen – Zahlen rechnet die App aus deinen Trainings der Berichtswoche (id „JJJJ-Www“), die Texte bleiben vom Trainer */
  function coachWeek(id) {
    const m = /^(\d{4})-W(\d{1,2})$/.exec(id || ''); if (!m) return null;
    const j4 = new Date(Date.UTC(+m[1], 0, 4)); const mon = new Date(j4.getTime() - ((j4.getUTCDay() + 6) % 7) * 864e5 + (+m[2] - 1) * 7 * 864e5);
    const iso = d => d.toISOString().slice(0, 10); const add = n => new Date(mon.getTime() + n * 864e5);
    return { w: +m[2], from: iso(mon), to: iso(add(6)), pFrom: iso(add(-7)), pTo: iso(add(-1)), dm: d => d.slice(8, 10).replace(/^0/, '') + '.' + d.slice(5, 7).replace(/^0/, '') + '.' };
  }
  // beste Satzleistung einer Übung in einer Liste von Trainings
  function bestOf(ex, L, bw) { let b = null, v = 0; for (const w of L) for (const e of w.exercises || []) if (e.exId === ex.id) for (const s of e.sets || []) { const sc = E.setScore(ex, s, w.bw || bw); if (sc > v) { v = sc; b = s; } } return b ? { s: b, v } : null; }
  /* 4.35 (Nutzerwunsch 24.12., nur Ausgabe für Freunde): Wochenbericht ohne Trainer und ohne Server – gleiche Form wie /v1/coach, Tabellen aus coachTables.
     Sonntags ab 18 Uhr für die laufende Woche, sonst für die letzte fertige. Woche ohne Training = kein Bericht. weeklyLearn hängt daran wie beim Trainer-Bericht (Volumen für nächste Woche). */
  let lcKey = '', lcVal = null;
  function localCoach() {
    const pr = P(), pl = plan(); if (!pr || !pl || !st.workouts.length) return null;
    const now = new Date(), d = new Date(now); if (d.getDay() !== 0 || d.getHours() < 18) d.setDate(d.getDate() - 7);
    const mo = E.startOfWeek(d), th = new Date(mo); th.setDate(th.getDate() + 3); const w1 = E.startOfWeek(new Date(th.getFullYear(), 0, 4, 12));
    const id = th.getFullYear() + '-W' + String(Math.round((mo - w1) / 6048e5) + 1).padStart(2, '0'); const key = id + '|' + Store.wv + '|' + st.workouts.length + '|' + pl.id + '|' + adjMode() + '|' + (E.timeCap(pr) || '') + '|' + ((pl.learn || {}).t || '') + '|' + miniLog().length;
    if (key === lcKey) return lcVal; lcKey = key; lcVal = null;
    const wk = coachWeek(id), cur = st.workouts.filter(w => w.date >= wk.from && w.date <= wk.to), before = st.workouts.filter(w => w.date < wk.from); if (!cur.length) return null;
    const names = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' und ' + L[L.length - 1] : L[0]; const bw = E.bodyweight(pr);
    const wn = pr.weekN && pr.weekN.wk === wk.from && pr.weekN.n; const goal = wn || +(pr.answers || {}).days || pl.days.length; /* wie „Diese Woche“ auf der Übersicht */ const first = !before.length, n = cur.length, full = n >= goal; const light = cur.some(w => (w.flags || {}).deload);
    const exs = [...new Set(cur.flatMap(w => (w.exercises || []).map(e => e.exId)))].map(getEx).filter(Boolean); const cmp = exs.map(x => ({ x, a: bestOf(x, cur, bw), b: bestOf(x, before, bw) })).filter(r => r.a && r.b); const up = cmp.filter(r => r.a.v > r.b.v * 1.01);
    const pts = [];
    if (light) pts.push({ t: 'Leichtere Woche', d: 'Weniger Sätze waren Absicht. Danach geht es wieder normal weiter.' });
    if (!first && !full) pts.push({ t: n + ' von ' + goal + ' Trainings', d: 'Wird die Zeit knapp, ist eine kurze Einheit besser als keine: beim Start „Knapp“ oder „Minimum“ wählen.' });
    if (!light) {
      const T = E.volTargets(pr, pl) || {}, got = E.weeklyMuscleSets(cur.concat(miniLog().filter(w => w.date >= wk.from && w.date <= wk.to)), wk.from), prio = E.prioMuscles(pr);
      const low = Object.keys(T).filter(m => T[m] > 0 && D.MUSCLES[m] && (got[m] || 0) < T[m] * 0.6).sort((a, b) => (prio.has(b) - prio.has(a)) || (got[a] || 0) / T[a] - (got[b] || 0) / T[b]).slice(0, 3);
      if (low.length && !first) { const V = E.planVolume(pl, pr, defLoc()).perDay || []; let bi = -1, bv = 0; pl.days.forEach((dy, i) => { const v = dy.off ? 0 : low.reduce((t, m) => t + ((V[i] || {})[m] || 0), 0); if (v > bv) { bv = v; bi = i; } });
        pts.push({ t: 'Zu kurz gekommen: ' + names(low.map(m => D.MUSCLES[m])), d: full ? (adjMode() === 'auto' ? 'Satzwerk erhöht hier nach und nach die Sätze' : 'Satzwerk schlägt hier nach und nach mehr Sätze vor') + ', soweit deine Trainingsdauer reicht.' : bi >= 0 ? 'Am meisten davon steckt in „' + pl.days[bi].name + '“ – damit nächste Woche anfangen.' : 'Nächste Woche zuerst einplanen.' }); }
      const fall = exs.filter(x => E.falling(x, histOf(x.id), bw)).slice(0, 3); if (fall.length) pts.push({ t: 'Leistung fällt: ' + names(fall.map(x => x.name)), d: 'Dort steigert die App erst einmal nicht. Achte auf Schlaf und Essen und nimm dir die volle Pause.' });
      const rs = cur.flatMap(w => (w.exercises || []).flatMap(e => (e.sets || []).filter(x => x.done !== false && x.rir != null))); if (rs.length >= 10 && rs.filter(x => +x.rir <= 0).length / rs.length >= 0.4) pts.push({ t: 'Oft bis zum Limit', d: 'Lass 1–2 Wiederholungen übrig. Das reicht fürs Wachstum, und du erholst dich schneller.' });
    }
    if (!pts.length) pts.push(first ? { t: 'Nächste Woche', d: 'Dann vergleicht der Bericht deine Leistung mit dieser Woche.' } : { t: 'Weiter so', d: 'Kein Muskel ist zu kurz gekommen, und keine Übung fällt ab.' });
    const so = new Date(mo); so.setDate(so.getDate() + 6); so.setHours(18, 0, 0, 0);
    lcVal = { id, created: so.toISOString(), title: first ? 'Guter Start' : !full ? n + ' von ' + goal + ' Trainings geschafft' : up.length ? 'Starke Woche' : 'Woche geschafft',
      summary: first ? 'Deine erste Woche ist geschafft.' : up.length ? 'Bei ' + up.length + ' von ' + cmp.length + ' Übungen warst du besser als je zuvor.' : light ? 'Diese Woche war zum Erholen da.' : 'Keine neuen Bestwerte. In einzelnen Wochen ist das normal.', points: pts.slice(0, 4), actions: [], built: [] };
    return lcVal;
  }
  function coachTables(c) {
    const wk = coachWeek(c.id); if (!wk) return '';
    const inR = (w, a, b) => w.date >= a && w.date <= b;
    const cur = st.workouts.filter(w => inR(w, wk.from, wk.to)), prev = st.workouts.filter(w => inR(w, wk.pFrom, wk.pTo)), before = st.workouts.filter(w => w.date < wk.from);
    if (!cur.length) return `<div class="small muted">In dieser Woche (${wk.dm(wk.from)}–${wk.dm(wk.to)}) sind keine Trainings gespeichert.</div>`;
    const setsOf = w => (w.exercises || []).reduce((t, e) => t + (e.sets || []).filter(s => s.done !== false).length, 0);
    const sum = (L, f) => L.reduce((t, w) => t + f(w), 0);
    const kp = (lbl, a, b, unit) => { const d = a - b; const dt = !prev.length || (lbl === 'Minuten' && !b) ? '' : d === 0 ? '= gleich' : (d > 0 ? '↑ +' : '↓ −') + fmt(Math.abs(d), 0); return `<div class="rkpi"><b>${fmt(a, 0)}${unit || ''}</b><span>${lbl}</span><i>${dt}</i></div>`; };
    const dur = w => (durOk(w.dur) ? w.dur / 60 : 0);
    const prsN = w => Array.isArray(w.prs) ? w.prs.length : +w.prs || 0;
    const kpis = `<div class="rkpis">${kp('Trainings', cur.length, prev.length)}${kp('Sätze', sum(cur, setsOf), sum(prev, setsOf))}${kp('Rekorde', sum(cur, prsN), sum(prev, prsN))}${kp('Minuten', sum(cur, dur), sum(prev, dur))}</div>`;
    // Muskeln: Sätze gegen Ziel
    const T = E.volTargets(P(), plan()) || {}; const got = E.weeklyMuscleSets(cur.concat(miniLog().filter(w => inR(w, wk.from, wk.to))), wk.from);
    const pmC = E.prioMuscles(P()), lmC = E.lowMuscles(P()), rk = k => pmC.has(k) ? 0 : lmC.has(k) ? 2 : 1; // 4.65.1 (Nutzerwunsch 02.01.): wichtige Muskeln oben – Priorität, normal, „Wenig“; darin wie bisher das Knappste zuerst
    const rows = Object.keys(T).filter(k => T[k] > 0 && D.MUSCLES[k]).map(k => { const s = Math.round((got[k] || 0) * 2) / 2, t = T[k]; const r = s / t; return { k, s, t, r, st: r < 0.8 ? 0 : r > 1.25 ? 2 : 1 }; })
      .sort((a, b) => rk(a.k) - rk(b.k) || (a.st === 0 && b.st === 0 ? a.r - b.r : (a.st === 0 ? -1 : b.st === 0 ? 1 : a.st - b.st || b.r - a.r)));
    const STX = ['zu wenig', 'im Ziel', 'viel'];
    const mus = `<div class="lbl">Muskeln · Sätze gegen Ziel</div><div class="rtab">${rows.map(x => `<div class="rrow rm ${x.st === 0 ? 'low' : ''}"><div class="rn ell">${esc(D.MUSCLES[x.k])}</div><div class="rbarw"><i style="width:${Math.min(100, Math.round(x.r * 100))}%"></i></div><div class="rv">${fmt(x.s, 1)} / ${fmt(x.t, 0)}</div><div class="rs">${STX[x.st]}</div></div>`).join('')}</div>`;
    // Übungen: beste Satzleistung diese Woche gegen vorher
    const bw = E.bodyweight(P()); const top = new Map();
    const setTxt = (ex, s) => ex.kind === 'hold' || ex.kind === 'int' ? fmt(s.sec, 0) + ' s' : ex.kind === 'bw' && !(ex.bwf > 0) ? fmt(s.reps, 0) + ' Wdh.' : (s.w ? fmt(s.w) + ' kg × ' : '') + fmt(s.reps, 0);
    const bestSet = (ex, L) => bestOf(ex, L, bw);
    for (const w of cur) for (const e of w.exercises || []) if (!top.has(e.exId)) top.set(e.exId, getEx(e.exId));
    const ex = [...top.values()].filter(Boolean).map(x => { const a = bestSet(x, cur), b = bestSet(x, before); return { x, a, b }; }).filter(r => r.a).slice(0, 12);
    const exs = ex.length ? `<div class="lbl">Übungen · beste Leistung</div><div class="rtab">${ex.map(r => { const d = !r.b ? 'neu' : r.a.v > r.b.v * 1.01 ? 'up' : r.a.v < r.b.v * 0.99 ? 'down' : 'same';
      const fl = E.falling(r.x, histOf(r.x.id), bw); const tag = fl ? '<span class="rtag dn">↓ fällt seit 3 Einheiten</span>' : d === 'neu' ? '<span class="rtag">neu</span>' : d === 'up' ? '<span class="rtag up">↑ Rekord</span>' : d === 'down' ? '<span class="rtag dn">↓ schwächer</span>' : '<span class="rtag">= gleich</span>';
      return `<div class="rrow re"><div class="rl"><div class="rn ell">${esc(r.x.name)}</div><div class="rsub ell">${r.b ? 'bisher ' + esc(setTxt(r.x, r.b.s)) : 'zum ersten Mal'}</div></div><div class="rr2"><b>${esc(setTxt(r.x, r.a.s))}</b>${tag}</div></div>`; }).join('')}</div>` : '';
    // 4.61 (Nutzerwunsch 01.01.): passt, was die App vorschlägt? Letzte 4 Wochen bis zum Ende dieser Woche
    const f0 = E.todayISO(new Date(Date.parse(wk.to + 'T12:00:00') - 27 * 864e5)), F = E.fitCheck(st.workouts.filter(w => inR(w, f0, wk.to) && durOk(w.dur)), getEx); const mmss = s => { const r = Math.round(s / 5) * 5; return Math.floor(r / 60) + ':' + String(r % 60).padStart(2, '0'); };
    const fr = []; if (F.n >= 8) {
      if (F.w.n) fr.push(['Gewicht', F.w.same + ' von ' + F.w.n + ' Sätzen wie vorgeschlagen', F.w.up > F.w.down * 2 && F.w.up >= 3 ? 'du nimmst oft mehr' : F.w.down > F.w.up * 2 && F.w.down >= 3 ? 'du nimmst oft weniger' : 'passt']);
      if (F.r.n >= 5) fr.push(['Wiederholungen', 'im Schnitt ' + (F.r.d > 0 ? '+' : F.r.d < 0 ? '−' : '±') + fmt(Math.abs(F.r.d), 1) + ' gegenüber dem Vorschlag', F.r.d >= 1.5 ? 'zu leicht' : F.r.d <= -1.5 ? 'zu schwer' : 'passt']);
      if (F.p.n >= 5) fr.push(['Pausen', 'geplant ' + mmss(F.p.plan) + ', gemacht ' + mmss(F.p.real), F.p.real > F.p.plan + 45 ? 'länger als geplant' : F.p.real < F.p.plan - 30 ? 'kürzer als geplant' : 'passt']); }
    if (F.t.n >= 1) fr.push(['Dauer', 'geplant ' + fmt(F.t.plan, 0) + ' min, gebraucht ' + fmt(F.t.real, 0) + ' min', F.t.real > F.t.plan + 12 ? 'dauert länger' : F.t.real < F.t.plan - 12 ? 'geht schneller' : 'passt']);
    const fit = fr.length ? `<div class="lbl">Vorschlag gegen Wirklichkeit · 4 Wochen</div><div class="rtab">${fr.map(x => `<div class="rrow re"><div class="rl"><div class="rn ell">${x[0]}</div><div class="rsub">${x[1]}</div></div><div class="rr2"><span class="rtag ${x[2] === 'passt' ? 'up' : ''}">${x[2]}</span></div></div>`).join('')}${F.off.slice(0, 2).map(o => { const x = getEx(o.id); return x ? `<div class="rrow re"><div class="rl"><div class="rn ell">${esc(x.name)}</div><div class="rsub">im Schnitt ${o.d > 0 ? '+' : '−'}${fmt(Math.abs(o.d), 1)} Wdh. gegenüber dem Vorschlag</div></div><div class="rr2"><span class="rtag dn">${o.d > 0 ? 'zu leicht' : 'zu schwer'}</span></div></div>` : ''; }).join('')}</div>` : '';
    // Formwerk: Erholung der letzten 7 Tage
    const vs = FW.volSignals(); const w0 = vs && vs.weeks && vs.weeks[0], w1 = vs && vs.weeks && vs.weeks[1];
    const fw = w0 && w0.avg != null ? `<div class="rfw"><b>Erholung Ø ${fmt(w0.avg, 0)} %</b> in den letzten 7 Tagen${w1 && w1.avg != null ? ` (davor ${fmt(w1.avg, 0)} %)` : ''}${w0.bad ? ` · ${w0.bad} Tage gelb/rot` : ''}</div>` : '';
    return `<div class="rhead">Woche ${wk.w} · ${wk.dm(wk.from)}–${wk.dm(wk.to)}</div>${kpis}${mus}${exs}${fit}${fw}`;
  }
  function volReport(repId) {
    const pend = (P().plans || []).filter(x => x.learn && x.learn.pending && x.learn.pending.rep === repId);
    if (pend.length) return `<div class="lbl">Volumen für nächste Woche – bitte bestätigen</div>${pend.map(volPendingHTML).join('')}<div class="small muted">Gelernt aus deiner Kraftentwicklung und deiner Erholung${ownCheck() ? '' : ' (Formwerk)'}. Vor dem Übernehmen wird gesichert.</div>`;
    const pls = (P().plans || []).filter(x => x.learn && x.learn.last && x.learn.last.rep === repId); if (!pls.length) return '';
    return `<div class="lbl">Volumen für nächste Woche</div>${pls.map(pl => { const l = pl.learn.last;
      return `<div class="card flat stack" style="gap:6px"><b>${esc(l.plan)}</b><ul class="difflist">${l.ch.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        ${l.undone ? '<div class="small muted">Rückgängig gemacht</div>' : `<div class="row"><button class="btn grow" data-a="volWhy" data-id="${pl.id}">Warum?</button><button class="btn ghost grow" data-a="volUndo" data-id="${pl.id}">Rückgängig</button></div>`}</div>`; }).join('')}
      <div class="small muted">Angepasst nach deiner Kraftentwicklung, deinem Muskelkater nach dem Training und deiner Erholung. Vorher wurde gesichert.</div>`;
  }
  function volLastCard() {
    const pp = (P().plans || []).find(x => x.learn && x.learn.pending && !x.learn.pending.rep && !x.learn.pending.no);
    if (pp) return `<div class="card stack" style="gap:10px"><b>Volumen für diese Woche – bestätigen?</b>${volPendingHTML(pp)}</div>`;
    const pr = P(); const pl = (pr.plans || []).find(x => x.learn && x.learn.last && !x.learn.last.seen && !x.learn.last.rep); if (!pl) return '';
    const l = pl.learn.last;
    return `<div class="card stack" style="gap:10px"><b>${l.auto ? 'Plan automatisch angepasst' : 'Plan an deine Erholung angepasst'}</b><div class="small muted">${esc(l.plan)} · diese Woche</div><ul class="difflist">${l.ch.slice(0, 6).map(c => `<li>${esc(c)}</li>`).join('')}${l.ch.length > 6 ? `<li>… und ${l.ch.length - 6} weitere</li>` : ''}</ul>
      <div class="row"><button class="btn primary grow" data-a="volOk" data-id="${pl.id}">OK</button><button class="btn grow" data-a="volWhy" data-id="${pl.id}">Warum?</button><button class="btn ghost" data-a="volUndo" data-id="${pl.id}">Rückgängig</button></div></div>`;
  }
  // 4.14: einseitige Übungen – Startseite wechselt von Training zu Training (profile.uniSide[exId] = {s:'L'|'R', d}, nur zusätzlich)
  function uniSide(exId) { const u = (P().uniSide || {})[exId]; return u && u.s === 'L' ? 'R' : 'L'; }
  function uniSideSave(a) { try { const pr = P(); const m = pr.uniSide || (pr.uniSide = {}); for (const e of a.exercises) { const ex = getEx(e.exId); if (ex && ex.uni && e.sets.some(x => x.done)) m[e.exId] = { s: uniSide(e.exId), d: E.todayISO() }; } Store.saveProfile(); } catch (er) { } }
  function finishWorkout(save, endTs) {
    const a = st.active; if (!a) return;
    if (settings().live && FW.configured()) { clearTimeout(liveT); const n = a.exercises.reduce((t, e) => t + e.sets.filter(x => x.done).length, 0); FW.live({ title: save ? 'Training gespeichert' : 'Training beendet', body: save ? n + (n === 1 ? ' Satz · ' : ' Sätze · ') + durTxt((Date.now() - a.start) / 1000) : '', silent: true }); }
    if (save) {
      setTimeout(() => miniSync(true), 1500);
      uniSideSave(a);
      const restNote = learnRest(a);
      if (restNote.length) setTimeout(() => toast('Pause angepasst: ' + restNote.join(', '), 5000), 900);
      const bw = E.bodyweight(P());
      const exs = a.exercises.map(e => { const ex = getEx(e.exId); const sets = e.sets.filter(s => s.done && !s.nc).map(s => { const o = { rir: s.rir }; if (s.w != null) o.w = s.w; if (s.reps != null) o.reps = s.reps; if (s.sec != null) o.sec = s.sec; if (s.band) o.band = s.band; if (s.t) o.t = s.t; if (s.v) o.v = s.v; return o; }); return { exId: e.exId, slotId: e.slotId || undefined, rest: e.presc.rest || undefined, sets, rirT: e.presc.rir, rr: e.presc.rr, tech: e.tech || undefined, rd: e.presc.loadF < 1 || e.presc.noUp === 'red' || e.presc.easy === 1 ? 1 : undefined, note: (e.note || '').trim() || undefined, best: ex ? E.sessionBest(ex, { sets: sets.map(s => Object.assign({ done: true }, s)) }, bw) : 0 }; }).filter(e => e.sets.length);
      const prs = [];
      for (const e of exs) {
        const ex = getEx(e.exId); if (!ex || !e.best) continue;
        const prev = histOf(e.exId).map(h => E.sessionBest(ex, h.entry, h.bw || bw));
        if (prev.length && e.best > Math.max(...prev) * 1.005) prs.push(e.exId);
      }
      try { for (const e of exs) { const ex = getEx(e.exId); if (!ex || ex.kind !== 'load') continue; const h = histOf(e.exId); const last = h[h.length - 1]; if (!last) continue; const wmax = en => Math.max(0, ...(en.sets || []).map(x => x.w || 0)); const w0 = wmax(last.entry), w1 = wmax(e); if (w0 > 0 && w1 > w0 && (a.exercises.find(x => x.exId === e.exId) || {}).presc && !(a.exercises.find(x => x.exId === e.exId).presc.deload)) decLog('steigerung', 'Gewicht ' + ex.name, fmt(w0) + ' kg', fmt(w1) + ' kg', upWhy(e, last.entry, w0, w1), { exs: [e.exId], expect: 'Wdh. fallen nur kurz ab, dann wieder oben' }); } } catch (er) { }
      const vol = exs.reduce((t, e) => { const ex = getEx(e.exId); return t + e.sets.reduce((u, s) => u + (ex && ex.kind === 'load' ? (s.w || 0) * (s.reps || 0) : ex && ex.kind === 'bw' ? (bw * (ex.bwf || 0) + (s.w || 0)) * (s.reps || 0) : 0), 0); }, 0);
      // 3.42: geplant/gemacht je Übung (Volumen-Lernen). 4.16: wegen Zeit gestrichene und „nicht gewertete“ Sätze zählen weder als geplant noch als
      // „nicht geschafft“ – 4. Feld = gestrichen (Zeit), 5. Feld = nicht gewertet. Offene Sätze beim Beenden gelten als „Zeit knapp“, außer im Fenster anders gewählt (a.openFail).
      const pl = a.exercises.filter(e => !(e.extra && !e.cut) && e.presc && e.presc.sets > 0).map(e => { const S = exState(e); const nd = e.sets.filter(x => x.done && !x.nc).length, nn = e.sets.filter(x => x.done && x.nc).length;
        const open = a.openFail || S.cutAll ? 0 : Math.max(0, S.planned - S.done.length); const cut = (e.cut || 0) + open;
        return [e.exId, Math.max(0, e.presc.sets - cut - nn), nd, cut, nn]; }).filter(x => x[1] > 0);
      // 4.19: Merker fürs Vergleichen (Plateau-Finder, Erholungswert-Check in Formwerk); leer = normale Einheit
      const flags = {}; { const X = a.exercises.filter(e => e.presc && !e.closed); const pn = pl.reduce((t, x) => t + x[1] + x[3], 0), dn = pl.reduce((t, x) => t + x[2], 0); if (X.some(e => e.presc.deload)) flags.deload = 1; if (a.reentry) flags.reentry = 1; if (pn >= 4 && dn < pn / 2) flags.aborted = 1; const rn = X.filter(e => e.presc.loadF < 1 || e.presc.noUp === 'red').length; if (rn && rn >= X.length / 2) flags.reduced = 1; }
      const w = { pl, flags, id: a.id, planId: a.planId || undefined, ts: Date.now(), date: E.todayISO(new Date(a.start)), name: a.name, dayId: a.dayId || null, loc: a.loc, est: a.est, dur: Math.round(((endTs || Date.now()) - a.start) / 1000), bw, exercises: exs, prs, vol: Math.round(vol) };
      if (exs.length) {
        { const k = st.workouts.findIndex(x => x.id === w.id); if (k >= 0) st.workouts[k] = w; else st.workouts.push(w); } Store.saveWorkout(w); Backup.snapshot('training'); // 4.61: gleiche Kennung nie zweimal
        autoFreq(); try { platScan(); } catch (er) { }
        try { const pr = P(); pr.prog = pr.prog || {}; const bw0 = E.bodyweight(pr); for (const e of w.exercises) { const ex = getEx(e.exId); if (!ex) continue; const pg = E.progProfile(ex, E.historyFor(e.exId, st.workouts), e.rr || ex.rr, bw0); pr.prog[e.exId] = { speed: pg.speed, rate: pg.rate, ok: pg.ok, fail: pg.fail, n: pg.n, d: w.date }; } Store.saveProfile(); } catch (err) { }
        try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { }); } catch (e) { }
        if (a.dayIdx != null && plan() && (!a.planId || a.planId === plan().id)) { const di = a.dayId ? plan().days.findIndex(d => d.id === a.dayId) : a.dayIdx; plan().next = ((di >= 0 ? di : a.dayIdx) + 1) % plan().days.length; Store.saveProfile(); }
        st.summary = w;
      }
    }
    st.active = null; st.rest = null; st.hold = null; st.undo = null; st.toast = null; st.toastAct = null; renderToast(); exCache.clear(); Store.saveActive(true); keepAwake(false);
    if (save) Cloud.soon(3000);
    st.ov = null; st.tab = 'heute';
    if (save && st.summary) openSheet({ type: 'summary' }); else closeSheet();
    render();
  }

  /* ================= Fragebogen ================= */
  function quizSteps(ans) { return E.Q.filter(q => !q.when || q.when(ans)); }
  function quizView() {
    const qz = st.ov; const steps = quizSteps(qz.answers); const i = Math.min(qz.i, steps.length - 1); const q = steps[i];
    const v = qz.answers[q.id];
    let body = '';
    if (q.type === 'text' || q.type === 'number') {
      body = `<input class="field" id="q-${q.id}" data-in="quiz" data-q="${q.id}" ${q.type === 'number' ? `inputmode="decimal"` : ''} placeholder="${esc(q.placeholder || '')}" value="${esc(v ?? '')}">${q.unit ? `<div class="small muted">${q.unit}${q.min != null && q.max != null ? ' · ' + fmt(q.min) + ' bis ' + fmt(q.max) : ''}</div>` : ''}`;
    } else if (q.type === 'single' || q.type === 'multi') {
      const arr = q.type === 'multi' ? (v || []) : null;
      body = q.options.map(([k, l, sub]) => { const on = q.type === 'multi' ? arr.includes(k) : v === k; return `<button class="opt ${q.type === 'multi' ? 'multi' : ''}" data-a="qOpt" data-q="${q.id}" data-k="${k}" aria-pressed="${on}"><span class="dot"></span><span class="grow"><b>${esc(l)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`; }).join('');
      if (q.id === 'priority' && arr && arr.length >= 3) body += '<div class="small muted">Maximal 3 auswählbar.</div>';
    } else if (q.type === 'db') {
      const d = qz.answers.dbSetup || (qz.answers.dbSetup = { count: 1, type: 'fixed', list: [12.5], min: 2.5, max: 20, step: 2.5 });
      body = `<label class="lbl">Anzahl</label><div class="seg"><button data-a="dbSet" data-k="count" data-v="1" aria-pressed="${d.count == 1}">Eine Kurzhantel</button><button data-a="dbSet" data-k="count" data-v="2" aria-pressed="${d.count == 2}">Ein Paar oder mehr</button></div>
        <label class="lbl" style="margin-top:8px">Art</label><div class="seg"><button data-a="dbSet" data-k="type" data-v="fixed" aria-pressed="${d.type === 'fixed'}">Feste Gewichte</button><button data-a="dbSet" data-k="type" data-v="adj" aria-pressed="${d.type === 'adj'}">Verstellbar</button></div>
        ${d.type === 'fixed' ? `<label class="lbl" for="dbList" style="margin-top:8px">Gewichte in kg (mit Leerzeichen trennen)</label><input class="field" id="dbList" data-in="dbList" inputmode="decimal" value="${esc((d.list || []).map(x => fmt(x)).join(' '))}" placeholder="z. B. 12,5 oder 5 10 15"><div class="small muted">Pro Hantel. Mehrere Hanteln verschiedener Gewichte einfach alle eintragen.</div>`
          : `<div class="row" style="margin-top:8px">${[['min', 'Min. kg'], ['max', 'Max. kg'], ['step', 'Schritt']].map(([k, l]) => `<div class="grow"><label class="lbl" for="db-${k}">${l}</label><input class="field" id="db-${k}" inputmode="decimal" data-in="dbNum" data-k="${k}" value="${fmt(d[k])}"></div>`).join('')}</div><div class="small muted">Pro Hantel, z. B. 2,5 bis 24 kg in 2,5er-Schritten.</div>`}`;
    } else if (q.type === 'cable') {
      const c = qz.answers.cableSetup || (qz.answers.cableSetup = { min: 5, max: 50, step: 5 });
      body = `<div class="row">${[['min', 'Min. kg'], ['max', 'Max. kg'], ['step', 'Schritt']].map(([k, l]) => `<div class="grow"><label class="lbl" for="cb-${k}">${l}</label><input class="field" id="cb-${k}" inputmode="decimal" data-in="cableNum" data-k="${k}" value="${fmt(c[k])}"></div>`).join('')}</div><div class="small muted">Bei Hantelscheiben am Seilzug: kleinstes Gewicht, größtes Gewicht und kleinste Steigerung.</div>`;
    }
    const canNext = q.optional || q.type === 'multi' || q.type === 'db' || q.type === 'cable' || (v != null && v !== '');
    return `<div class="ohead"><button class="iconbtn" data-a="qBack" aria-label="Zurück">${i === 0 ? I.x : I.back}</button><div class="grow"><div class="qprog"><i style="width:${(i + 1) / steps.length * 100}%"></i></div></div><span class="small muted num" style="font-size:16px">${i + 1}/${steps.length}</span></div>
      <div class="stack" style="margin-top:14px"><h1 style="font-size:30px">${esc(q.title)}</h1>${q.hint ? `<p class="ink2" style="margin:0">${esc(q.hint)}</p>` : ''}${body}
      <button class="btn primary big" data-a="qNext" ${canNext ? '' : 'disabled'}>${i === steps.length - 1 ? 'Plan erstellen' : 'Weiter'}</button>
      ${q.type === 'multi' && !(v || []).length ? '<div class="small muted" style="text-align:center">Nichts zutreffend? Einfach weiter.</div>' : ''}</div>`;
  }
  // 4.61: Zahlen im Fragebogen nur im gültigen Bereich (vorher ließ sich z. B. 1000 kg Körpergewicht übernehmen)
  const quizOk = (q, v) => q.optional && (v == null || v === '') ? true : v == null || v === '' ? false : q.type !== 'number' || ((q.min == null || v >= q.min) && (q.max == null || v <= q.max));
  function quizNext() {
    const qz = st.ov; const steps = quizSteps(qz.answers); { const q = steps[qz.i]; if (q && q.type === 'number' && !quizOk(q, num(qz.answers[q.id]))) { toast('Bitte einen Wert zwischen ' + fmt(q.min) + ' und ' + fmt(q.max) + ' eingeben'); return; } }
    if (qz.i < steps.length - 1) { qz.i++; renderOverlay(); $('#ov').scrollTop = 0; focusQuizInput(); return; }
    // Fertig: Plan bauen
    const prof = st.profile ? clone(st.profile) : { created: new Date().toISOString(), settings: {}, bwLog: [], custom: [], one444: E.todayISO() /* neuer Plan braucht die einmalige Umstellung nicht */ };
    const oldBw = E.bodyweight(prof);
    prof.answers = clone(qz.answers);
    if (!prof.bwLog || !prof.bwLog.length || (+prof.answers.bw && +prof.answers.bw !== oldBw)) { prof.bwLog = prof.bwLog || []; if (+prof.answers.bw) prof.bwLog.push({ d: E.todayISO(), kg: +prof.answers.bw }); }
    const newPlan = E.buildPlan(soloProfile(prof));
    st.ov = { type: 'result', prof, plan: newPlan, loc: newPlan.locs[0] };
    renderOverlay(); $('#ov').scrollTop = 0;
  }
  function focusQuizInput() { setTimeout(() => { const i = document.querySelector('#ov input.field'); if (i && !i.value) i.focus(); }, 50); }
  function resultView() {
    const r = st.ov; const p = r.plan; const loc = r.loc;
    const a = r.prof.answers; const ab = E.abilities(a);
    return `<div class="ohead"><button class="iconbtn" data-a="resultBack" aria-label="Zurück">${I.back}</button><div class="grow"><div class="eyebrow">Dein Ergebnis</div></div></div>
      <div class="stack"><h1>${esc(p.splitName)}, ${p.days.length}× pro Woche</h1>
      <p class="ink2" style="margin:0">Aus ${E.allExercises(r.prof).length} Übungen wurden die ausgewählt, die zu deiner Ausrüstung, deinem Level (≈${ab.tests.P} Klimmzüge, ≈${ab.tests.PU} Liegestütze) ${(a.injuries || []).length ? 'und deinen Beschwerden ' : ''}passen. Tippe im Plan später auf eine Übung, um sie zu tauschen.</p>
      ${p.locs.length > 1 ? `<div class="seg">${p.locs.map(l => `<button data-a="resultLoc" data-l="${l}" aria-pressed="${loc === l}">${LOCN[l]}</button>`).join('')}</div>` : ''}
      ${p.days.map(d => `<div class="section"><div class="head"><h2>${esc(d.name)}</h2><span class="small muted">≈ ${estMinutes(d, loc, r.prof, p)} min</span></div><div class="list">${d.slots.filter(s => s.ex[loc]).map(sl => { const ex = getEx(sl.ex[loc]); const pr = E.prescription(sl, ex, r.prof, p); return `<div class="li">${plateHTML(sl.r)}<div class="grow"><div style="font-weight:600">${esc(ex.name)}</div><div class="small muted">${pr.sets} × ${rrText(pr.rr, ex)}${ex.uni ? ' pro Seite' : ''}</div>${sl.why[loc] && sl.why[loc].length ? `<div class="why" style="margin-top:4px">${sl.why[loc].map(w => `<span>${esc(w)}</span>`).join('')}</div>` : ''}</div></div>`; }).join('')}</div></div>`).join('')}
      <button class="btn primary big" data-a="acceptPlan">Plan übernehmen</button>
      <button class="btn" data-a="resultOwn">Lieber eigenen Plan bauen</button>
      <button class="btn" data-a="reroll">Andere Übungsauswahl vorschlagen</button></div>`;
  }

  /* ================= Sheets ================= */
  // Tagesform-Check → eine der vorhandenen Längen (−2 … +2), keine neue Trainingslogik
  // Zeit im Startfenster: 0 knapp · 1 normal · 2 viel · 3 Minimum (Woche „Wenig Zeit“ → Knapp vorgewählt, 3.46)
  function tiOf(s) { return s.ti ?? (weekLite() ? 0 : 1); } // 3.46: Woche „Wenig Zeit“ → Knapp (80/20), Minimum bleibt wählbar
  function tfDelta(s) {
    const en = s.en ?? 1, sl = s.sl ?? 1, ti = tiOf(s);
    if (ti === 3) return 0; // Minimum regelt startCalc selbst
    let d = (ti === 0 ? -1 : ti === 2 ? 1 : 0) + (en === 0 ? -1 : 0) + (sl === 0 ? -1 : 0);
    if (ti === 2 && en === 2 && sl === 2) d = 2;
    return Math.max(-2, Math.min(2, d));
  }
  function plateRes(s) { return SHEETS._plateRes(s); }
  function pickResults(s) {
    const q = (s.q || '').trim().toLowerCase();
    const loc = st.active ? st.active.loc : (st.planLoc || defLoc());
    const eq = E.locEquip(P(), loc);
    const list = E.allExercises(P()).filter(ex => (!q || ex.name.toLowerCase().includes(q) || (D.PATTERNS[ex.pat] || '').toLowerCase().includes(q) || (ex.alias || []).some(a => String(a).toLowerCase().includes(q))) && (s.all || E.available(ex, eq))).sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) return `<div class="empty">Keine Übung gefunden.</div>`;
    return list.slice(0, 80).map(ex => `<button class="li" data-a="pickDo" data-id="${ex.id}"><div class="grow"><div style="font-weight:600">${esc(ex.name)}</div><div class="small muted">${esc(D.PATTERNS[ex.pat] || '')} · ${ex.eq.map(e => D.EQUIP[e]).join(' + ')}</div></div></button>`).join('');
  }
  /* 3.68 (Nutzerwunsch 17.12.): Trainingslogik-Wächter – bevor eine Änderung gegen die festen Regeln verstößt, kommt ein Fenster mit dem Grund
     („Abbrechen“ / „Trotzdem machen“). Regeln: je Muskel und Einheit ≤ 11 anteilige Sätze, je Woche ≤ 20 (bzw. Ziel × 1,5), priorisierte Muskeln ≥ 60 % des Wochenziels,
     kein Muskel mit Ziel fällt ganz raus, keine Sätze für „nicht trainieren“, Pause ≤ 3:30 / Grundübung ≥ 2:30, Wdh.-Bereich 3–30 (Grundübung ≤ 20),
     Grundübungs-Platz bleibt Mehrgelenksübung, Übung belastet keine eingetragene Beschwerde, im Training schwere Übungen vor Isolation. */
  const MN = m => D.MUSCLES[m] || m;
  function guardPlan(mutate, di) {
    const p = plan(); const loc = st.planLoc || defLoc(); const pr = P(); const c = JSON.parse(JSON.stringify(p)); mutate(c, loc);
    const a = E.planVolume(p, pr, loc), b = E.planVolume(c, pr, loc); const T = E.volTargets(pr, p); const pm = E.prioMuscles(pr); const skip = E.skipMuscles(pr); const out = [];
    for (const m in b.week) {
      const w0 = a.week[m] || 0, w1 = b.week[m] || 0; if (Math.abs(w1 - w0) < 0.25) continue;
      if (w1 > w0) {
        if (skip.has(m)) out.push(MN(m) + ' steht bei dir auf „nicht trainieren“.');
        const d1 = di != null && b.perDay[di] ? b.perDay[di][m] || 0 : 0; if (d1 > 11) out.push(MN(m) + ': ' + fmt(d1, 1) + ' Sätze in dieser Einheit – mehr als ≈ 11 bringt in einer Einheit kaum noch etwas, lieber auf zwei Tage verteilen.');
        if (T[m] > 0 && w1 > Math.max(20, T[m] * 1.5)) out.push(MN(m) + ': ' + fmt(w1, 1) + ' Sätze pro Woche (Ziel ' + T[m] + ') – das kostet Erholung für andere Muskeln.');
      } else {
        if (pm.has(m) && T[m] > 0 && w1 < T[m] * 0.6) out.push(MN(m) + ' ist priorisiert, hätte dann nur ' + fmt(w1, 1) + ' von ' + T[m] + ' Sätzen pro Woche.');
        else if (T[m] > 0 && w1 < 0.5 && w0 >= 0.5 && !skip.has(m)) out.push(MN(m) + ' wäre dann gar nicht mehr im Plan.');
      }
    }
    return out;
  }
  function guardEx(ex, slotR) {
    const out = []; if (!ex) return out; const inj = ((P().answers || {}).injuries || []).filter(t => (ex.inj || []).includes(t)); const favs = P().favs || [];
    const IN = { shoulder: 'Schulter', elbow: 'Ellbogen', wrist: 'Handgelenk', lowback: 'unteren Rücken', knee: 'Knie' };
    if (inj.length && !favs.includes(ex.id)) out.push(ex.name + ' belastet ' + inj.map(t => IN[t] || t).join(' & ') + ' – dort hast du Beschwerden eingetragen.');
    if (slotR === 'main' && ex.role !== 'c' && ex.pat !== 'scap') out.push(ex.name + ' ist eine Isolationsübung auf dem Platz einer Grundübung – schwere Mehrgelenksübungen bringen dort mehr.');
    return out;
  }
  function guard(msgs, go) {
    msgs = [...new Set(msgs || [])]; if (!msgs.length) return go();
    st.guardGo = go; st.guardPrev = st.sheet; st.sheet = { type: 'guard', msgs }; renderSheet();
  }
  const SHEETS = {
    wk() {
      const w = FW.week && FW.week(); if (!w) return '<div class="stack"><h2>Diese Woche</h2><div class="muted">Noch keine Daten aus Formwerk.</div></div>';
      const R = w.ride, S = w.steps; const dn = d => new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '');
      const rides = R.days.length ? R.days.map(r => `${dn(r.date)}${r.min ? ' ' + r.min + ' min' : ''}${r.src === 'hand' ? ' (von Hand)' : ''}`).join(' · ') : 'noch keine';
      const step = (a, v, l, sub) => `<div class="row" style="align-items:center;gap:12px"><div class="grow" style="min-width:0"><b>${l}</b><div class="tiny muted">${sub}</div></div><div class="mini" style="max-width:170px;flex:0 0 150px"><button data-a="${a}" data-d="-1" aria-label="${l} weniger">−</button><b class="num">${v}</b><button data-a="${a}" data-d="1" aria-label="${l} mehr">+</button></div></div>`;
      return `<div class="stack"><div><div class="eyebrow">Diese Woche</div><h2>Studio · Rolle · Schritte</h2></div>
        <div class="card flat stack" style="gap:6px"><b>Rolle: ${R.done} von ${R.goal}</b><div class="small muted">${esc(rides)}</div>${rideRow(R) ? '<div style="margin-top:6px">' + rideRow(R) + '</div>' : ''}</div>
        <div class="card flat stack" style="gap:6px"><b>Schritte: Ø ${S.avg == null ? '–' : fmt(S.avg, 0)} am Tag</b><div class="small muted">Letzte 7 Tage${S.today != null ? ' · heute bisher ' + fmt(S.today, 0) : ''}</div></div>
        <div class="card flat stack" style="gap:12px"><b>Ziele</b>${step('wkRide', R.goal, 'Rolle pro Woche', 'je 30–45 min locker')}${step('wkStep', fmt(S.goal, 0), 'Schritte pro Tag', 'Schnitt der Woche')}</div>
        <div class="tiny muted">Rolle zählt automatisch, wenn die Uhr eine Radfahrt aufzeichnet (≥ 10 min). Jeden zweiten Tag reicht; an Studio-Tagen bleibt sie frei. Die Erinnerung stellst du unter Einstellungen → Erinnerungen & Signale ein.</div>
        <button class="btn" data-a="settings" data-sec="signale">Erinnerung einstellen</button></div>`;
    },
    mini(s) {
      const step = (i, f, l, v) => `<div><small>${l}</small><div class="mini"><button data-a="miniAdj" data-i="${i}" data-f="${f}" data-d="-1" aria-label="${l} weniger">−</button><b class="num">${fmt(v, f === 'w' ? 1 : 0)}</b><button data-a="miniAdj" data-i="${i}" data-f="${f}" data-d="1" aria-label="${l} mehr">+</button></div></div>`;
      const row = (it, i) => `<div class="card flat stack" style="gap:8px"><b>${esc(it.name)}</b><div class="minigrid" style="grid-template-columns:repeat(2,1fr)">${step(i, 'sets', 'Sätze', it.sets)}${step(i, 'reps', 'Wdh.', it.reps)}${it.kind === 'load' ? step(i, 'w', 'kg', it.w) : ''}${step(i, 'rir', 'Reserve', it.rir || 2)}</div></div>`;
      return `<div class="stack"><div><div class="eyebrow">${s.guard ? 'Kurze Einheit' : 'Mini'}</div><h2>Was du geschafft hast</h2><div class="small muted">Reserve = wie viele Wdh. du noch geschafft hättest.${s.guard ? '' : ' Gewicht nach deinem Studio-Training, du kannst es ändern.'}</div></div>${s.items.map(row).join('')}<button class="btn primary big" data-a="miniSave">Speichern</button></div>`;
    },
    rir(s) {
      const entry = st.active.exercises[s.i]; const ex = getEx(entry.exId); const S = exState(entry);
      const isHold = ex.kind === 'hold' || ex.kind === 'int';
      const showW = ex.kind === 'load' || (ex.kind === 'bw' && ex.addw && (E.loadOptions(ex, st.active.loc, P()) || []).length > 1);
      const vals = s.vals;
      const stepper = (f, label, step) => `<div><label class="lbl" for="rs-${f}">${label}</label><div class="stepper"><button data-a="rirStep" data-f="${f}" data-d="${-step}" aria-label="weniger">−</button><input id="rs-${f}" inputmode="decimal" data-in="rirVal" data-f="${f}" value="${fmt(vals[f] ?? 0)}"><button data-a="rirStep" data-f="${f}" data-d="${step}" aria-label="mehr">+</button></div></div>`;
      const opts = isHold ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5];
      const lbl = isHold ? ['0 s', '3 s', '6 s', '9 s', '12 s', '15+ s'] : ['0', '1', '2', '3', '4', '5+'];
      const sub = isHold ? ['am Limit', '', '', '', '', 'locker'] : ['Versagen', 'sehr hart', 'hart', 'mittel', 'leicht', 'locker'];
      return `<div class="stack"><div><div class="eyebrow">${esc(ex.name)} · Satz ${S.done.length + 1}</div><h2>${isHold ? 'Wie lange hättest du noch halten können?' : 'Wie viele Wiederholungen wären noch gegangen?'}</h2></div>
        ${isHold ? stepper('sec', 'Gehaltene Sekunden', 1) : `<div class="stack" style="gap:12px">${showW ? stepper('w', ex.kind === 'bw' ? 'Zusatzgewicht kg' : 'Gewicht kg', wStep(ex)) : ''}${stepper('reps', 'Wiederholungen', 1)}</div>`}
        <div class="rirgrid">${opts.map((o, k) => `<button data-a="rirPick" data-r="${o}" class="${o === S.rec.rir ? 'suggest' : ''}"><b>${lbl[k]}</b><span>${settings().rpe && !isHold ? 'RPE ' + fmt(Math.max(5, 10 - o)) : sub[k]}</span></button>`).join('')}</div>
        <p class="tiny muted" style="margin:0">Ehrlich schätzen: Diese „Reserve“ ist die wichtigste Zahl für den Algorithmus. Umrandet = geplantes Ziel (${rirLabel(S.rec.rir, ex)}).</p>
        <button class="btn sm ncbtn" data-a="rirNc">Nicht werten <span class="muted">– Satz zählt, aber nicht für Steigerung, Rekord und Lernen</span></button></div>`;
    },
    editSet(s) {
      const entry = st.active.exercises[s.i]; const ex = getEx(entry.exId); const set = entry.sets.filter(x => x.done)[s.s]; if (!set) return '<div class="stack"><h2>Satz bearbeiten</h2><p class="muted" style="margin:0">Dieser Satz wurde zurückgenommen.</p><button class="btn primary" data-a="closeSheetRender">Schließen</button></div>';
      const isHold = ex.kind === 'hold' || ex.kind === 'int';
      const f = (k, l) => `<div class="grow"><label class="lbl" for="es-${k}">${l}</label><input class="field num" id="es-${k}" inputmode="decimal" data-in="editSet" data-k="${k}" value="${fmt(set[k] ?? 0)}"></div>`;
      return `<div class="stack"><h2>Satz ${s.s + 1} bearbeiten</h2><div class="row">${isHold ? f('sec', 'Sekunden') : (ex.kind !== 'bw' || set.w ? f('w', 'kg') : '') + f('reps', 'Wdh.')}${f('rir', 'Reserve')}</div>
        <button class="btn primary" data-a="closeSheetRender">Fertig</button>${s.confirm ? `<button class="btn danger" data-a="delSetYes">Wirklich löschen</button>` : `<button class="btn danger" data-a="delSet">Satz löschen</button>`}</div>`;
    },
    exInfo(s) {
      const ex = getEx(s.id); if (!ex) return '';
      const h = histOf(ex.id);
      const easier = ex.grp ? E.chainStep(ex, -1, P(), defLoc()) : null, harder = ex.grp ? E.chainStep(ex, 1, P(), defLoc()) : null;
      const chain = ex.grp ? E.allExercises(P()).filter(e => e.grp === ex.grp && e.pat === ex.pat).sort((a, b) => a.rank - b.rank) : [];
      const last = h.slice(-5).reverse();
      const bw = E.bodyweight(P());
      const best = h.reduce((m, x) => Math.max(m, E.sessionBest(ex, x.entry, x.bw || bw)), 0);
      const pctTable = ex.kind === 'load' && best > 0 ? `<div class="card stack" style="gap:8px"><div class="row between"><b>1RM-Tabelle</b><span class="small muted">geschätztes Maximum ${fmt(best, 1)} kg</span></div><div class="tbl"><table><thead><tr><th>%</th><th class="r">Gewicht</th><th class="r">≈ Wdh.</th></tr></thead><tbody>${[100, 95, 90, 85, 80, 75, 70, 65, 60].map(p => `<tr><td>${p} %</td><td class="r num">${fmt(Math.round(best * p / 100 * 2) / 2)} kg</td><td class="r num">${p === 100 ? 1 : Math.max(1, Math.round(30 * (100 / p - 1)))}</td></tr>`).join('')}</tbody></table></div></div>` : '';
      return `<div class="stack"><div class="stage" style="aspect-ratio:1/0.82"><div class="over"><div class="eyebrow">${esc(D.PATTERNS[ex.pat] || '')}</div><h2 style="font-size:${nameFs(ex.name)}px">${esc(ex.name)}</h2></div>${figSVG(ex, { anim: 2.6 })}<div class="setpill" style="gap:4px">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= ex.lvl ? 'on' : ''}"></i>`).reverse().join('')}<b>Lvl ${ex.lvl}</b></div></div>
        <div class="row" style="gap:10px;align-items:flex-start"><div class="row wrap grow" style="gap:6px;min-width:0">${ex.prim.map(m => `<span class="chip on">${D.MUSCLES[m]}</span>`).join('')}${(ex.sec || []).map(m => `<span class="chip">${D.MUSCLES[m]}</span>`).join('')}</div><button class="favbtn inl ${isFav(ex.id) ? 'on' : ''}" data-a="favToggle" data-id="${ex.id}" aria-label="${isFav(ex.id) ? 'Favorit entfernen' : 'Als Favorit markieren'}" aria-pressed="${isFav(ex.id)}">★</button></div>
        ${noteChip(ex.id)}
        ${platCard(ex.id)}
        ${st.tab === 'uebungen' && !st.ov ? (() => { const rr = rrOf(ex), sec = rrStep(ex) === 5, er = (P().exRR || {})[ex.id], cust = Array.isArray(er) || (er !== 'std' && (P().plans || []).some(p => p.days.some(d => d.slots.some(x => x.custRR && Object.values(x.ex || {}).includes(ex.id)))));
          return `<div class="card flat stack rrbox" style="gap:10px"><div class="row between"><b>${sec ? 'Zeit pro Satz' : 'Wiederholungen'}</b>${cust ? `<button class="btn ghost sm" data-a="exRR" data-k="std" data-id="${ex.id}">Standard</button>` : ''}</div>
          <div class="minigrid">${[['lo', 'von', rr[0]], ['hi', 'bis', rr[1]]].map(([k, l, v]) => `<div><span class="lbl">${l}${sec ? ' (Sek.)' : ''}</span><div class="mini"><button data-a="exRR" data-k="${k}" data-d="${-rrStep(ex)}" data-id="${ex.id}" aria-label="${l} weniger">−</button><b class="num" style="flex:1;text-align:center">${v}</b><button data-a="exRR" data-k="${k}" data-d="${rrStep(ex)}" data-id="${ex.id}" aria-label="${l} mehr">+</button></div></div>`).join('')}</div>
          <div class="small muted">Gilt in allen Plänen ab dem nächsten Training.${E.earlyOk(ex, roleOfEx(ex)) ? ` Ab ${E.earlyAt(rr)} Wdh. im ersten Satz prüft die App, ob du das nächste Gewicht schon schaffst.` : ''}</div></div>`; })() : ''}
        ${(() => { const pg = E.progProfile(ex, h, rrOf(ex), bw); if (pg.n < 3) return ''; const sp = { fast: 'Du steigerst dich hier schnell – größere Sprünge', slow: 'Hier geht es langsamer – erst 2× oben, dann kleinste Stufe', normal: 'Normales Tempo' }[pg.speed];
          return `<div class="card flat small"><b>Dein Tempo</b><div class="muted">${sp}${pg.rate != null ? ' · ≈ ' + (pg.rate > 0 ? '+' : '') + String(pg.rate).replace('.', ',') + ' % pro Woche' : ''}${pg.ok + pg.fail ? ' · Steigerungen ' + pg.ok + ' von ' + (pg.ok + pg.fail) + ' geklappt' : ''}</div></div>`; })()}
        ${ex.kind === 'load' || (ex.kind === 'bw' && ex.addw) ? `<button class="btn sm" style="align-self:flex-start" data-a="wOpen" data-id="${ex.id}">⚖ Verfügbare Gewichte${ownW(ex, st.active ? st.active.loc : defLoc()) ? ': ' + ownW(ex, st.active ? st.active.loc : defLoc()).map(x => fmt(x)).join(', ') + ' kg' : ' festlegen'}</button>` : ''}
        <div class="card stack" style="gap:12px"><b>Anleitung</b>${howtoHTML(ex)}
        <div class="small muted">${ex.eq.map(e => D.EQUIP[e]).join(' + ')} · ${ex.kind === 'load' ? 'mit Gewicht' : ex.kind === 'bw' ? 'Körpergewicht' + (ex.addw ? ' (+ Zusatzgewicht möglich)' : '') : ex.kind === 'hold' ? 'Haltezeit' : 'Intervall'} · Ziel ${rrText(rrOf(ex), ex)}${ex.uni ? ' pro Seite' : ''}</div></div>
        ${chain.length > 1 ? `<div class="stack" style="gap:8px"><b>Progressionsstufen</b><div class="chips" style="gap:10px">${chain.map(c => `<button class="extile" style="width:92px;flex:none" data-a="exInfo" data-id="${c.id}"><div class="tile" style="${c.id === ex.id ? 'box-shadow:inset 0 0 0 2px var(--lime)' : ''}">${figSVG(c)}</div><span>${c.id === harder ? '▲ ' : c.id === easier ? '▼ ' : ''}${esc(c.name)}</span></button>`).join('')}</div></div>` : ''}
        ${h.length ? `<div class="card stack" style="gap:8px"><b>Deine Leistung</b>${h.length >= 2 ? lineChart(exSeries(ex.id), exUnit(ex)) : ''}<div class="list" style="background:var(--surface2)">${last.map(x => `<div class="li"><div class="grow small">${dateDE(x.date)}</div><div class="small">${x.entry.sets.map(z => setTxt(ex, z)).join(' · ')}</div></div>`).join('')}</div></div>` : '<div class="small muted">Noch nicht trainiert.</div>'}
        ${pctTable}
        <div class="row wrap">${st.active ? `<button class="btn primary grow" data-a="addToWorkout" data-id="${ex.id}">${I.plus} Ins Training</button>` : ''}<button class="btn grow" data-a="addToPlanAsk" data-id="${ex.id}">${I.plus} In den Plan</button><button class="btn ${isFav(ex.id) ? 'primary' : ''} grow" data-a="favToggle" data-id="${ex.id}">★ ${isFav(ex.id) ? 'Favorit' : 'Favorit machen'}</button></div>
        ${ex.custom && ex.info ? `<div class="small muted">Gerät & Hinweise: ${esc(ex.info)}</div>` : ''}
        ${ex.custom ? `<div class="row"><button class="btn grow" data-a="cxEdit" data-id="${ex.id}">${I.note} Bearbeiten</button><button class="btn grow danger" data-a="cxDel" data-id="${ex.id}">Löschen</button></div>` : ''}
        ${ex.custom && !SOLO ? `<div class="card flat stack" style="gap:8px"><b>Bild & Anleitung ergänzen lassen</b><div class="small muted">Eigene Übungen liegen nur auf deinem Handy. Schick sie Claude – beim nächsten Update kommt die Übung mit Bild, Anleitung und allen Daten zurück, dein Verlauf bleibt erhalten.</div><button class="btn" data-a="shareCustom" data-id="${ex.id}">An Claude schicken</button></div>` : ''}</div>`;
    },
    checkin(s) {
      const done = E.CHECKIN.filter(q => s.ans[q.id] != null).length;
      return `<div class="stack"><div><h2>Wochen-Check-in</h2><div class="small muted">Wie war die letzte Woche? Daraus passe ich Sätze und Reserve für diese Woche an.</div>${s.fw ? `<div class="small" style="margin-top:6px;color:var(--highlight)">${s.fw} von ${E.CHECKIN.length} Antworten aus Formwerk vorausgefüllt – nur prüfen und den Rest antippen.</div>` : ''}</div>
        ${E.CHECKIN.map(q => `<div class="stack" style="gap:8px"><b>${q.q}</b><div class="chips" style="flex-wrap:wrap">${q.o.map(([v, n]) => `<button class="chip ${s.ans[q.id] === v ? 'on' : ''}" data-a="ciPick" data-q="${q.id}" data-v="${v}">${n}</button>`).join('')}</div></div>`).join('')}
        <button class="btn primary big" data-a="ciSave" ${done < E.CHECKIN.length ? 'disabled' : ''}>Auswerten (${done}/${E.CHECKIN.length})</button></div>`;
    },
    checkinDone(s) {
      const col = { deload: 'lilac', less: 'lav', more: 'lime', same: 'lime' }[s.res.kind];
      const title = { deload: 'Erholungswoche', less: 'Etwas weniger', more: 'Etwas mehr', same: 'Weiter wie geplant' }[s.res.kind];
      return `<div class="stack"><div class="card ${col} rings-bg stack" style="gap:8px"><div class="eyebrow">Ergebnis</div><h2 class="xl">${title}</h2><div style="font-weight:700">${esc(s.res.text)}</div></div>
        <div class="small muted">Gilt für diese Woche. Nächste Woche fragt die App erneut. Die Wochen des Zyklus (Aufbau, Peak, Deload) laufen normal weiter.</div>
        <button class="btn primary" data-a="closeSheet">Alles klar</button></div>`;
    },
    filter(s) {
      const F = st.libF || {}; let opts = [];
      if (s.k === 'lvl') opts = LVL.map(([v, n]) => [v, n]);
      if (s.k === 'group') opts = Object.keys(D.GROUPS).map(g => [g, g]);
      if (s.k === 'pat') opts = Object.entries(D.PATTERNS).map(([k, v]) => [k, v]);
      if (s.k === 'eq') opts = Object.entries(D.EQUIP).map(([k, v]) => [k, v]);
      const title = { lvl: 'Schwierigkeit', group: 'Muskelgruppe', pat: 'Kategorie', eq: 'Ausrüstung' }[s.k];
      return `<div class="stack"><h2>${title}</h2><div class="chips" style="flex-wrap:wrap"><button class="chip ${F[s.k] == null ? 'on' : ''}" data-a="filterPick" data-v="">Alle</button>${opts.map(([v, n]) => `<button class="chip ${F[s.k] == v ? 'on' : ''}" data-a="filterPick" data-v="${esc(v)}">${esc(n)}</button>`).join('')}</div></div>`;
    },
    weights(s) {
      const ex = getEx(s.id); const loc = s.loc || (st.active ? st.active.loc : (st.planLoc || defLoc()));
      const own = ownW(ex, loc); const std = (() => { const p = clone(P()); if (p.exW) delete p.exW[ex.id + '@' + loc]; return E.loadOptions(ex, loc, p) || []; })().filter(x => x > 0);
      if (s.v == null) s.v = (own || []).map(x => fmt(x)).join('; ');
      return `<div class="stack"><div><div class="eyebrow">${LOCN[loc]} · ${ex.kind === 'bw' ? 'Zusatzgewicht' : 'Gewicht'}</div><h2>Gewichte für ${esc(ex.name)}</h2><div class="small muted">Trag nur die Gewichte ein, die du bei dieser Übung wirklich einstellen kannst. Die Empfehlung wählt dann immer eins davon.</div></div>
        <div><label class="lbl" for="w-list">Gewichte in kg (mit ; trennen)</label><input class="field" id="w-list" inputmode="text" data-in="wList" value="${esc(s.v)}" placeholder="z. B. 4; 6; 8; 12,5"></div>
        <div class="chips" id="w-prev" style="flex-wrap:wrap">${wChips(s.v)}</div>
        <div class="tiny muted">Ohne eigene Liste gilt: ${std.length ? std.slice(0, 12).map(x => fmt(x)).join(', ') + (std.length > 12 ? ' …' : '') + ' kg' : 'Standard aus deinem Fragebogen'}.</div>
        <div class="row"><button class="btn primary grow" data-a="wSave">Speichern</button>${own ? '<button class="btn" data-a="wReset">Standard</button>' : ''}</div></div>`;
    },
    note(s) {
      const e = st.active.exercises[s.i]; const ex = getEx(e.exId); const prev = prevEntry(ex.id); const keep = exNote(ex.id);
      if (s.v == null) s.v = e.note || (keep && keep.t) || '';
      return `<div class="stack"><h2>Notiz · ${esc(ex.name)}</h2>${prev && prev.entry.note && prev.entry.note !== s.v ? `<div class="card flat small"><span class="muted">Letztes Mal:</span> ${esc(prev.entry.note)}</div>` : ''}
        <textarea class="field" id="noteText" data-in="noteText" rows="4" placeholder="z. B. Griffbreite, Sitzhöhe, Schmerzen, Tempo …">${esc(s.v)}</textarea>
        <div class="tiny muted">Die Notiz bleibt bei dieser Übung und wird in allen kommenden Einheiten, im Plan und in der Übungsinfo angezeigt – bis du sie änderst oder löschst.</div>
        <div class="row"><button class="btn primary grow" data-a="noteSave">Speichern</button>${s.v ? '<button class="btn" data-a="noteClear">Löschen</button>' : ''}</div></div>`;
    },
    plates(s) {
      const bar = s.bar || 20; const w = s.w || 60;
      return `<div class="stack"><h2>Scheibenrechner</h2><div class="small muted" style="margin-top:-8px">Gesamtgewicht und Stange wählen</div>
        <div class="stepper"><button data-a="plateStep" data-d="-2.5">−</button><input id="plateW" inputmode="decimal" data-in="plateW" value="${fmt(w)}" aria-label="Zielgewicht"><button data-a="plateStep" data-d="2.5">+</button></div>
        <div class="seg">${[20, 15, 10].map(b => `<button data-a="plateBar" data-b="${b}" aria-pressed="${bar === b}">${b} kg</button>`).join('')}</div>
        <div class="card" id="plateRes">${plateRes(s)}</div>
        <button class="btn ghost sm" data-a="settings" data-sec="gewichte">Welche Scheiben habe ich?</button></div>`;
    },
    _plateRes(s) {
      const bar = s.bar || 20; const w = s.w || 60;
      const per = Math.max(0, (w - bar) / 2), R = E.platesFor(per, E.platesOf({ settings: settings() })), use = R.use; const PC = { 25: 'var(--rose)', 20: 'var(--lav)', 15: 'var(--warn)', 10: 'var(--good)', 5: '#fff', 2.5: '#9C9CA7', 1.25: '#6E6E78' }; // 4.64: nur Scheiben, die es gibt
      const pl = p => `<div class="pl" style="height:${34 + p * 3.2}px;background:${PC[p]}">${fmt(p)}</div>`; const cnt = []; for (const p of use) { const l = cnt[cnt.length - 1]; if (l && l[1] === p) l[0]++; else cnt.push([1, p]); }
      return `<div class="platebar"><div class="sleeve"></div>${[...use].reverse().map(pl).join('')}<div class="bar"></div>${use.map(pl).join('')}<div class="sleeve"></div></div>
        <div class="small ink2" style="text-align:center">${w < bar ? 'Weniger als die leere Stange (' + fmt(bar) + ' kg)' : use.length ? 'Pro Seite: ' + (use.length > 6 ? cnt.map(c => c[0] + ' × ' + fmt(c[1])) : use.map(x => fmt(x))).join(' + ') + ' kg' : 'Nur die Stange'}${R.rest > 0 ? '<br>Mit deinen Scheiben gehen ' + fmt(bar + 2 * R.sum) + ' kg' : ''}</div>`;
    },
    slot(s) {
      const p = plan(); const day = p.days[s.d]; const sl = day.slots[s.s]; const loc = st.planLoc || defLoc();
      const ex = getEx(sl.ex[loc]);
      const alts = swapAlts(ex, sl, loc, day.slots.filter(x => x !== sl).map(x => x.ex[loc])).slice(0, 12);
      const pr = ex ? E.prescription(sl, ex, P(), p) : null;
      return `<div class="stack"><div><div class="eyebrow">${esc(day.name)} · ${ROLE[sl.r][1]}</div><h2>${ex ? esc(ex.name) : 'Keine Übung'}</h2></div>
        <div class="minigrid">${[['sets', 'Sätze', sl.sets, 1], ['rest', 'Pause (Sek.)', sl.rest, 15]].map(([k, l, v, st1]) => `<div><label class="lbl" for="sl-${k}">${l}</label><div class="mini"><button data-a="slotStep" data-k="${k}" data-d="${-st1}" aria-label="weniger">−</button><input class="num" id="sl-${k}" inputmode="numeric" data-in="slot" data-k="${k}" value="${v}"><button data-a="slotStep" data-k="${k}" data-d="${st1}" aria-label="mehr">+</button></div></div>`).join('')}</div>
        ${ex ? `<div class="small muted">${ex.kind === 'hold' || ex.kind === 'int' ? 'Zeit' : 'Wiederholungen'}: <b style="color:var(--ink)">${rrText(pr.rr, ex)}</b> · ändern im Reiter „Übungen“</div>` : ''}
        <div><div class="lbl">Rolle im Plan</div><div class="chips">${Object.keys(ROLE).map(r => `<button class="chip ${sl.r === r ? 'set' : ''}" data-a="slotRole" data-r="${r}">${ROLE[r][1]}</button>`).join('')}</div></div>
        ${sl.ss && day.slots.filter(x => x.ss === sl.ss).length > 1 ? `<button class="btn sm" data-a="ssUnlinkP">⇄ Supersatz auflösen</button>` : ssNextP(day, sl, loc) ? `<button class="btn sm" data-a="ssLinkP">⇄ Supersatz mit „${esc((getEx(ssNextP(day, sl, loc).ex[loc]) || {}).name || 'nächster Übung')}“</button>` : ''}
        ${ex ? noteChip(ex.id) : ''}
        <div class="row"><button class="btn sm" data-a="slotMove" data-dir="-1">Nach oben</button><button class="btn sm" data-a="slotMove" data-dir="1">Nach unten</button><span class="grow"></span>${s.confirm ? '<button class="btn sm danger" data-a="slotDelYes">Wirklich entfernen</button>' : '<button class="btn sm danger" data-a="slotDel">Entfernen</button>'}</div>
        <div class="section"><div class="head"><h3>Tauschen gegen</h3><span class="small muted">beste Treffer zuerst</span></div>
        <div class="list">${alts.map(x => `<button class="li" data-a="slotSwap" data-id="${x.ex.id}"><div class="grow"><div style="font-weight:600">${esc(x.ex.name)}</div><div class="small muted">${x.ex.eq.map(e => D.EQUIP[e]).join(' + ')}</div>${x.reasons.length ? `<div class="why" style="margin-top:3px">${x.reasons.map(w => `<span>${esc(w)}</span>`).join('')}</div>` : ''}</div><span class="chev">${I.swap}</span></button>`).join('') || '<div class="li muted small">Keine Alternativen mit deiner Ausrüstung.</div>'}</div>
        <button class="btn" data-a="pickEx" data-mode="slot" data-d="${s.d}" data-s="${s.s}">Aus allen Übungen wählen</button></div></div>`;
    },
    pick(s) {
      const loc = st.active ? st.active.loc : (st.planLoc || defLoc());
      return `<div class="stack pickbox"><h2>Übung wählen</h2><input class="field" id="pickq" type="search" data-in="pickQ" placeholder="Suchen" value="${esc(s.q || '')}">
        <label class="row small"><input type="checkbox" data-a="pickAll" ${s.all ? 'checked' : ''}> Auch Übungen ohne passende Ausrüstung (${LOCN[loc]})</label>
        <button class="btn" data-a="customFrom">${I.plus} Nicht dabei? Eigene Übung anlegen</button>
        <div class="list" id="pickRes">${pickResults(s)}</div></div>`;
    },
    backups(s) {
      if (!s.items) return `<div class="stack"><h2>Sicherungen</h2><div class="muted">Lädt …</div></div>`;
      const est = s.est ? `<div class="small muted">Belegt: ${fmt(s.est.usage / 1048576, 1)} MB${s.est.quota ? ' von ' + fmt(s.est.quota / 1048576, 0) + ' MB' : ''}${s.persisted ? ' · dauerhaft geschützt' : ''}</div>` : '';
      return `<div class="stack"><h2>Sicherungen</h2>
        ${s.warn ? `<div class="card" style="border:2px solid var(--rose)"><b>Deine Daten wurden nicht gefunden oder sind beschädigt.</b><div class="small">Stelle eine Sicherung wieder her. Beschädigte Daten bleiben unter „satzwerk.corrupt.*“ erhalten.</div></div>` : ''}
        <div class="small muted">Satzwerk legt automatisch Sicherungen auf diesem Gerät an (nach jedem Training und vor jeder größeren Änderung). Der Speicher wird mit den anderen Apps auf dieser Adresse geteilt (z. B. Lernwerk, Kochwerk) – exportiere deshalb ab und zu ein Backup in „Dateien“.</div>${est}
        ${s.items.length ? `<div class="list">${s.items.map(x => `<div class="li" style="flex-wrap:wrap"><div class="grow"><b>${new Date(x.ts).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</b><div class="small muted">${esc(SNAP_LBL[x.reason] || x.reason)} · ${(x.workouts || []).length} Trainings${x.profile && x.profile.plan ? ' · ' + esc(x.profile.plan.name || x.profile.plan.splitName || '') : ''}</div></div>
          ${s.confirm === x.id ? `<button class="btn danger sm" data-a="bkRestoreYes" data-id="${x.id}">Wirklich wiederherstellen</button>` : `<button class="btn sm" data-a="bkRestore" data-id="${x.id}">Wiederherstellen</button>`}<button class="btn sm" data-a="bkFile" data-id="${x.id}">Als Datei</button></div>`).join('')}</div>` : '<div class="empty">Noch keine Sicherung vorhanden.</div>'}</div>`;
    },
    cxReady(s) {
      const x = pendingCustom().find(y => y.c.id === s.id); if (!x) return `<div class="stack"><h2>Erledigt</h2><div class="small muted">Diese Übung ist schon übernommen.</div></div>`;
      const { c, b } = x; const n = st.workouts.filter(w => (w.exercises || []).some(e => e.exId === c.id)).length;
      const inPlans = (P().plans || []).filter(pl => (pl.days || []).some(d => d.slots.some(sl => Object.values(sl.ex || {}).includes(c.id)))).map(pl => pl.name || pl.splitName);
      const lv = LVL.find(l => l[0] === b.lvl);
      return `<div class="stack"><div><div class="eyebrow">Neue feste Übung · bitte prüfen</div><h2>${esc(b.name)}</h2><div class="small muted">Aus deiner eigenen Übung „${esc(c.name)}“${c.info ? ' (' + esc(c.info) + ')' : ''}</div></div>
        <div class="stage" style="aspect-ratio:1/0.7"><div class="figtile" style="width:100%;height:100%">${figSVG(b)}</div></div>
        <div class="card stack" style="gap:6px">
          <div class="row between"><span class="muted">Muskeln</span><b style="text-align:right">${b.prim.map(m => D.MUSCLES[m]).join(', ')}${(b.sec || []).length ? '<span class="muted" style="font-weight:400"> + ' + b.sec.map(m => D.MUSCLES[m]).join(', ') + '</span>' : ''}</b></div>
          <div class="row between"><span class="muted">Geräte</span><b>${b.eq.map(e => D.EQUIP[e]).join(' + ')}</b></div>
          <div class="row between"><span class="muted">Schwierigkeit</span><b>${lv ? b.lvl + ' · ' + lv[1] : b.lvl}</b></div>
          <div class="row between"><span class="muted">Ziel</span><b>${rrText(rrOf(b), b)}${b.uni ? ' pro Seite' : ''}</b></div>
          <div class="row between"><span class="muted">Bewegung</span><b>${esc(D.PATTERNS[b.pat] || b.pat)}</b></div></div>
        <div class="card stack" style="gap:12px"><b>Anleitung</b>${howtoHTML(b)}</div>
        <div class="card flat small">Beim Bestätigen wandern ${n ? '<b>' + n + (n === 1 ? ' Training</b>' : ' Trainings</b>') : 'Notizen'}${inPlans.length ? ' und die Plätze in <b>' + inPlans.map(esc).join(', ') + '</b>' : ''} auf die feste Übung. „${esc(c.name)}“ verschwindet aus „Eigene“. Vorher wird gesichert.</div>
        <button class="btn primary" data-a="cxReadyYes" data-id="${c.id}">Bestätigen</button><button class="btn" data-a="cxReadyNo" data-id="${c.id}">Passt nicht – eigene behalten</button></div>`;
    },
    coach(s) {
      const c = FW.coach(); if (!c) return `<div class="stack"><h2>Wochenbericht</h2><div class="small muted">Noch kein Bericht. Er kommt jeden Sonntagabend.</div></div>`;
      const rec = ((P() || {}).coachDone || {})[c.id] || { a: {} };
      const act = (c.actions || []).map(a => { const st2 = rec.a[a.id], ok = coachTarget(a);
        return `<div class="card flat stack" style="gap:6px"><b>${esc(a.label)}</b><div class="small muted">${esc(a.why)}</div>
          ${st2 === 'ok' ? '<div class="small">Übernommen</div>' : st2 === 'no' ? '<div class="small muted">Abgelehnt</div>' : !ok ? '<div class="small muted">Passt nicht mehr zum aktuellen Plan</div>'
          : `<div class="row"><button class="btn primary grow" data-a="coachYes" data-id="${esc(a.id)}">Übernehmen</button><button class="btn grow" data-a="coachNo" data-id="${esc(a.id)}">Nein</button></div>`}</div>`; }).join('');
      return `<div class="stack"><div><div class="eyebrow">Wochenbericht · ${esc(c.id)}</div><h2>${esc(c.title)}</h2></div>
        <div>${esc(c.summary)}</div>
        ${coachTables(c)}
        ${(c.points || []).length ? `<div class="lbl">Worauf du achten solltest</div><div class="list rpoints">${c.points.map(p => `<div class="li"><span class="rdot"></span><div class="grow"><b>${esc(p.t)}</b>${p.d ? `<div class="small muted">${esc(p.d)}</div>` : ''}</div></div>`).join('')}</div>` : ''}
        ${volReport(c.id)}
        ${act ? `<div class="lbl">Vorschläge für den Plan</div>${act}<div class="small muted">Vor jeder Änderung legt die App eine Sicherung an.</div>` : ''}
        ${pendingCustom().length ? `<div class="lbl">Neue feste Übungen – bitte prüfen</div>${pendingCustom().map(x => `<button class="card flat row" style="width:100%;text-align:left;gap:10px" data-a="cxReady" data-id="${x.c.id}">${thumb(x.b)}<div class="grow" style="min-width:0"><b class="ell">${esc(x.b.name)}</b><div class="small muted ell">aus „${esc(x.c.name)}“</div></div><span class="chev">${I.chev}</span></button>`).join('')}` : (c.built || []).length ? `<div class="small muted">Neu eingebaut: ${c.built.map(esc).join(', ')}</div>` : ''}
        <button class="btn" data-a="coachClose">Gelesen</button></div>`;
    },
    cxDel(s) {
      const ex = getEx(s.id); if (!ex) return ''; const n = histOf(ex.id).length;
      const inPlans = (P().plans || []).filter(pl => (pl.days || []).some(d => d.slots.some(sl => Object.values(sl.ex || {}).includes(ex.id)))).map(pl => pl.name || pl.splitName);
      return `<div class="stack"><h2>„${esc(ex.name)}“ löschen?</h2>
        <div class="card stack" style="gap:6px">${n ? `<div class="small">Du hast sie in <b>${n} Trainings</b> gemacht. Diese bleiben mit Namen und Werten im Verlauf, die Übung verschwindet nur aus der Liste.</div>` : '<div class="small">Noch nie trainiert – sie wird ganz entfernt.</div>'}
        ${inPlans.length ? `<div class="small">Steht im Plan: <b>${inPlans.map(esc).join(', ')}</b>. Dort wird sie herausgenommen (oder durch die Übung für den anderen Ort ersetzt).</div>` : ''}
        <div class="small muted">Vorher wird eine Sicherung angelegt.</div></div>
        <button class="btn danger" data-a="cxDelYes">Löschen</button><button class="btn" data-a="closeSheet">Abbrechen</button></div>`;
    },
    cloud(s) {
      const c = Cloud.cfg(), cs = Cloud.state(), kw = !c && Cloud.kochwerk();
      if (Store.mode === 'db') return `<div class="stack"><h2>Automatische Sicherung</h2><div class="small muted">In dieser Version liegen deine Daten schon in deinem Konto.</div></div>`;
      if (!c && SOLO) return `<div class="stack"><div><h2>Daten sichern</h2><div class="small muted">Deine Trainings liegen nur auf diesem Handy. Such dir aus, ob und wo du sie zusätzlich sicherst.</div></div>
        <div class="card flat stack" style="gap:8px"><b>Als Datei</b><div class="small muted">Am einfachsten: Datei erstellen und in iCloud Drive oder Google Drive ablegen. Die App erinnert dich alle zwei Wochen.</div><button class="btn primary" data-a="exportData">Datei sichern</button></div>
        <div class="card flat stack" style="gap:8px"><b>Automatisch online</b><div class="small muted">Nach jedem Training in dein eigenes, privates GitHub-Repository. Einmalig ca. 5 Minuten:</div>
          <div class="small muted">1. Auf github.com kostenlos anmelden und ein <b>privates</b> Repository anlegen.<br>2. Settings → Developer settings → Fine-grained tokens: Schlüssel nur für dieses Repository, Recht „Contents: Read and write“.<br>3. Beides hier eintragen.</div>
          <div><label class="lbl" for="cl-repo">Repository</label><input class="field" id="cl-repo" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="name/satzwerk-daten" value="${esc(s.repo || '')}"></div>
          <div><label class="lbl" for="cl-key">Schlüssel</label><input class="field" id="cl-key" type="password" autocomplete="off" placeholder="github_pat_…"></div>
          ${s.err ? `<div class="small" style="color:var(--rose)">${esc(s.err)}</div>` : ''}
          <button class="btn" data-a="cloudConnect">${s.busy ? 'Prüfe …' : 'Verbinden'}</button><div class="tiny muted">Der Schlüssel bleibt nur auf diesem Handy.</div></div></div>`;
      if (!c) return `<div class="stack"><div><h2>Automatische Sicherung</h2><div class="small muted">Nach jedem Training sichert Satzwerk still in dein privates GitHub-Repository (Datei ${Cloud.FILE}). Kein Knopf, kein Nachfragen. Ältere Stände bleiben im Verlauf von GitHub.</div></div>
        ${kw ? `<div class="card flat stack" style="gap:8px"><b>Zugang von Kochwerk gefunden</b><div class="small muted">Repository ${esc(kw.repo)} – Satzwerk nutzt eine eigene Datei darin.</div><button class="btn primary" data-a="cloudKw">Diesen Zugang nutzen</button></div>` : ''}
        <div><label class="lbl" for="cl-code">Zugangscode</label><textarea class="field" id="cl-code" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="kochwerk-zugang:name/repository:github_pat_…" style="font-size:16px"></textarea><div class="small muted" style="margin-top:6px">Den Code aus Kochwerk („Zugang ans iPad schicken“) hier einfügen. Der Schlüssel bleibt nur auf diesem Gerät.</div></div>
        ${s.err ? `<div class="small" style="color:var(--rose)">${esc(s.err)}</div>` : ''}
        <button class="btn ${kw ? '' : 'primary'}" data-a="cloudConnect">${s.busy ? 'Prüfe …' : 'Verbinden'}</button></div>`;
      const last = cs.last ? dateDE(E.todayISO(new Date(cs.last))) + ', ' + new Date(cs.last).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : 'noch nie';
      return `<div class="stack"><div><h2>Automatische Sicherung</h2><div class="small muted">${c.worker ? 'An – über deinen Formwerk-Worker (Cloudflare). Nach jedem Training still, die vorige Fassung bleibt zusätzlich erhalten.' : 'An – in ' + esc(c.repo) + ' (' + Cloud.FILE + ')'}</div></div>
        <div class="card stack" style="gap:4px"><div>Zuletzt gesichert: <b>${last}</b>${cs.n != null && cs.last ? ' · ' + cs.n + ' Trainings' : ''}</div>
        ${cs.conflict ? `<div class="small">In der Sicherung (${Cloud.where()}) liegen <b>${cs.conflict} Trainings, die hier fehlen</b>. Damit nichts verloren geht, wird sie nicht überschrieben. Bitte erst „Aus ${Cloud.where()} laden“ → Zusammenführen.</div>` : ''}
        ${cs.err ? `<div class="small" style="color:var(--rose)">${esc(cs.err)}</div>` : ''}</div>
        ${cs.conflict ? `<button class="btn ghost danger" data-a="cloudForce">${s.force ? 'Wirklich: ' + cs.conflict + ' Trainings aus der Sicherung entfernen' : 'Die fehlen absichtlich – trotzdem sichern'}</button>` : ''}
        <div class="row"><button class="btn grow" data-a="cloudNow">${s.busy ? 'Sichere …' : 'Jetzt sichern'}</button><button class="btn grow ${cs.conflict ? 'primary' : ''}" data-a="cloudPull">Aus ${Cloud.where()} laden</button></div>
        <div class="small muted">Laden zeigt erst eine Vorschau (Zusammenführen oder Ersetzen), vorher wird hier gesichert.</div>
        <button class="btn ghost danger" data-a="cloudOff">Automatische Sicherung ausschalten</button></div>`;
    },
    // 4.35 (Ausgabe für Freunde): neues Handy – vorhandene Daten laden, ohne den Fragebogen auszufüllen
    restore(s) {
      return `<div class="stack"><div><h2>Daten laden</h2><div class="small muted">Dein Plan, deine Trainings und Einstellungen kommen zurück. Den Fragebogen brauchst du nicht.</div></div>
        <div class="card flat stack" style="gap:8px"><b>Aus einer Datei</b><div class="small muted">Die Sicherung heißt „satzwerk-backup-…“ und liegt dort, wo du sie abgelegt hast, zum Beispiel in iCloud Drive.</div><label class="btn primary" for="importFile" style="cursor:pointer">Datei auswählen</label><input type="file" id="importFile" accept=".json,application/json" data-in="importFile" hidden></div>
        <div class="card flat stack" style="gap:8px"><b>Aus deinem Online-Speicher</b><div class="small muted">Nur wenn du „Automatisch online“ eingerichtet hattest.</div>
          <div><label class="lbl" for="cl-repo">Repository</label><input class="field" id="cl-repo" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="name/satzwerk-daten" value="${esc(s.repo || '')}"></div>
          <div><label class="lbl" for="cl-key">Schlüssel</label><input class="field" id="cl-key" type="password" autocomplete="off" placeholder="github_pat_…"></div>
          ${s.err ? `<div class="small" style="color:var(--rose)">${esc(s.err)}</div>` : ''}
          <button class="btn" data-a="restoreCloud">${s.busy ? 'Lade …' : 'Laden'}</button></div></div>`;
    },
    importPreview(s) {
      const d = s.d; const have = new Set(st.workouts.map(w => w.id)); const ws = d.workouts || []; const nNew = ws.filter(w => !have.has(w.id)).length;
      const pl = d.profile.plan; const plName = (d.profile.plans || []).length > 1 ? d.profile.plans.length + ' Pläne' : pl ? (pl.name || pl.splitName || 'Plan') : 'kein Plan';
      return `<div class="stack"><h2>Backup importieren</h2>
        <div class="card stack" style="gap:4px"><div>Datei vom <b>${d.exported ? dateDE(d.exported.slice(0, 10)) : 'unbekannt'}</b>${d.appVersion ? ' · Version ' + esc(d.appVersion) : ''}</div><div>${ws.length} Trainings, davon <b>${nNew} neu</b></div><div>Plan: ${esc(plName)}</div></div>
        ${SOLO && !st.profile ? '<button class="btn primary big" data-a="impReplaceYes">Daten laden</button></div>' : `<button class="btn primary big" data-a="impMerge">Zusammenführen</button>
        <div class="tiny muted" style="margin-top:-6px">Fehlende Trainings werden ergänzt${st.profile ? ', dein Plan und deine Einstellungen bleiben' : ''}.</div>
        ${s.confirm ? '<button class="btn danger" data-a="impReplaceYes">Wirklich alles ersetzen</button>' : '<button class="btn" data-a="impReplace">Alles ersetzen</button>'}
        <div class="tiny muted">Vorher wird automatisch eine Sicherung angelegt.</div></div>`}`;
    },
    cycleSheet() {
      const p = plan(); const wi = E.weekInfo(p, P()); const c = (P().checkins || []).slice(-1)[0];
      const txt = { deload: 'Deload diese Woche', less: 'Weniger Volumen diese Woche', more: 'Mehr Volumen diese Woche', same: 'Volumen wie geplant' };
      return `<div class="stack"><div><div class="eyebrow">Zyklus</div><h2>Woche ${wi.w} · ${wi.label}</h2></div>
        <div class="small ink2">Eine leichtere Woche kommt nur, wenn du sie brauchst (Belastung + Ermüdungszeichen). ‚Deload jetzt‘ geht immer und dauert 7 Tage. Gezählt werden nur Wochen, in denen du trainiert hast.</div>
        <div><div class="lbl">Wellenlänge (Wochen)</div><div class="seg">${[4, 5, 6, 8].map(n => `<button data-a="mesoLen" data-n="${n}" aria-pressed="${wi.len === n}">${n}</button>`).join('')}</div></div>
        <button class="btn" data-a="deloadToggle">${wi.deload ? 'Deload beenden' : 'Deload jetzt starten'}</button>
        <div class="card stack" style="gap:8px"><div class="eyebrow">Wochen-Check-in</div><div class="small ink2">${c ? 'Letzter Check-in (' + dateDE(c.week, { day: 'numeric', month: 'short' }) + '): ' + (txt[c.result] || '') : '7 kurze Fragen; danach passe ich das Volumen der Woche an.'}</div><button class="btn primary" data-a="ciOpen">Check-in ausfüllen</button></div>${E.isCut(P(), plan()) ? `<details class="card fold"><summary>So klappt „Fett weg & Muskeln“</summary><ul class="small ink2" style="margin:10px 0 0;padding-left:18px">
        <li>Schwer trainieren bleibt das Signal für die Muskeln – Gewicht und Wdh. halten ist beim Abnehmen schon ein Erfolg.</li>
        <li>Viel Eiweiß: Richtwert 1,6–2,2 g pro kg Körpergewicht am Tag, über die Mahlzeiten verteilt.</li>
        <li>Mäßiges Defizit: etwa 0,5 % Körpergewicht pro Woche abnehmen; schneller kostet eher Muskeln.</li>
        <li>Genug Schlaf und viele Alltagsschritte helfen mehr als zusätzliche Sätze.</li>
        <li>Der Plan gibt im Defizit etwas weniger Zusatzvolumen vor, weil die Erholung knapper ist.</li></ul></details>` : ''}</div>`;
    },
    planTools() {
      const p = plan();
      return `<div class="stack"><h2>Plan verwalten</h2>
        <div class="list">
          <button class="li" data-a="planOpen"><div class="grow"><b>Diesen Plan bearbeiten</b><div class="small muted">Umbenennen, Ort, kopieren, löschen</div></div><span class="chev">${I.chev}</span></button>
          <button class="li" data-a="plans"><div class="grow"><b>Pläne</b><div class="small muted">Wechseln, kopieren, neu anlegen</div></div><span class="chev">${I.chev}</span></button>
          <button class="li" data-a="dayAdd"><div class="grow"><b>Training hinzufügen</b><div class="small muted">Zusätzlich in diesem Plan, im Wechsel</div></div><span class="chev">${I.chev}</span></button>
          <button class="li" data-a="balanceNow"><div class="grow"><b>Plan ausbalancieren</b><div class="small muted">Sätze pro Muskel in den sinnvollen Bereich bringen</div></div><span class="chev">${I.chev}</span></button>
          <button class="li" data-a="rebuildAsk"><div class="grow"><b>${p.custom ? 'Plan empfehlen lassen' : 'Plan neu berechnen'}</b><div class="small muted">Neuer Plan aus deinen Antworten, der alte bleibt</div></div><span class="chev">${I.chev}</span></button>
          <button class="li" data-a="quizEdit"><div class="grow"><b>Fragebogen bearbeiten</b><div class="small muted">Ziel, Geräte, Tage, Level</div></div><span class="chev">${I.chev}</span></button>
        </div>
        <div class="tiny muted">Rollen im Plan: Grundübung zuerst, dann Ergänzung, Isolation und Rumpf. Jede Einheit hat 5–7 Übungen.</div></div>`;
    },
    dayPick() {
      const p = plan(); const loc = st.homeLoc || defLoc(); const nd = nextDayIdx(); const cur = st.homeDay ?? nd;
      return `<div class="stack"><h2>Einheit wählen</h2><div class="list">${p.days.map((d, i) => `<button class="li" data-a="pickDay" data-i="${i}" ${i === cur ? 'style="background:var(--navy)"' : ''}>${thumb(heroEx(d, loc))}<div class="grow"><div class="ell" style="font-weight:700">${esc(d.name)}</div><div class="small muted ell">${exN(d.slots.filter(s => s.ex[loc]).length)} · ${dayMin(d, loc)} min${i === nd ? ' · als Nächstes' : ''}</div>${(() => { const r = readyFor(i, loc); return r ? `<div class="tiny ell" style="color:var(--accent)">${r.kept} von ${r.total} Übungen bereit</div>` : ''; })()}</div>${i === cur ? `<span style="color:var(--accent)">${I.check.replace('<svg', '<svg width="20" height="20"')}</span>` : ''}</button>`).join('')}</div>
        <div class="card flat stack" style="gap:8px"><b>Feste Einheit</b><div class="small muted">Diese Einheit steht immer auf der Startseite und wird jeden Tag angepasst (Muskelkater, Schmerz, Vorschläge).</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px"><button class="chip ${!p.fixedDay ? 'on' : ''}" data-a="fixDay" data-id="" aria-pressed="${!p.fixedDay}">Abwechselnd</button>${p.days.filter(d => !d.off).map(d => `<button class="chip ${p.fixedDay === d.id ? 'on' : ''}" data-a="fixDay" data-id="${d.id}" aria-pressed="${p.fixedDay === d.id}">${esc(d.name)}</button>`).join('')}</div></div>
        <div class="tiny muted">${p.fixedDay ? 'Andere Einheiten kannst du hier trotzdem jederzeit für heute wählen.' : 'Abwechselnd: nach dem Training ist der Tag danach dran – Tage ohne Grundübung kommen nicht von selbst.'}</div></div>`;
    },
    decLog() {
      const L = ((P() && P().decLog) || []).slice(-30).reverse();
      const res = r => !r ? 'Ergebnis in 14 Tagen' : r.none ? 'Keine Daten dazu' : 'Leistung danach ' + (r.perf > 0 ? '+' : r.perf < 0 ? '−' : '') + Math.abs(r.perf).toString().replace('.', ',') + ' %';
      return `<div class="stack"><div><div class="eyebrow">Protokoll</div><h2>Warum hat Satzwerk das geändert?</h2></div>
        ${L.length ? L.map(x => `<div class="card flat stack" style="gap:3px;padding:12px 14px"><div class="row between" style="gap:8px"><b class="ell">${esc(x.area)}</b><span class="tiny muted">${dateDE(x.date, { day: 'numeric', month: 'short' })}</span></div><div class="small">${esc(x.old)}${x.old && x.neu ? ' → ' : ''}${esc(x.neu)}</div>${x.why ? `<div class="small ink2">${esc(x.why)}</div>` : ''}<div class="tiny muted">${esc(res(x.result))}</div></div>`).join('') : '<div class="small muted">Noch nichts geändert. Hier erscheint jede Anpassung mit Grund und späterem Ergebnis.</div>'}
        <button class="btn" data-a="closeSheet">Schließen</button></div>`;
    },
    guard(s) {
      return `<div class="stack"><div><div class="eyebrow">Trainingslogik</div><h2>Passt nicht ganz</h2><div class="small muted">Das widerspricht den Regeln, nach denen Satzwerk plant:</div></div>
        ${s.msgs.map(m => `<div class="card flat small" style="padding:12px 14px">${esc(m)}</div>`).join('')}
        <button class="btn prim" data-a="guardNo">Abbrechen</button><button class="btn ghost" data-a="guardYes">Trotzdem machen</button></div>`;
    },
    tagb() {
      const t = tagbInfo(); if (!t) return `<div class="stack"><h2>Tag B</h2><div class="small muted">Gerade kein Vorschlag.</div><button class="btn" data-a="closeSheet">Schließen</button></div>`;
      const a = t.p.days[t.aIdx], b = t.p.days[t.bIdx]; const keep = b.slots.filter(sl => Object.keys(sl.ex || {}).some(l => l !== t.loc && sl.ex[l])).length;
      const ML = { quads: 'Beine vorn', hams: 'Beinbeuger', glutes: 'Gesäß' }; const cov = t.r.covered.filter(c => c.b >= 1).sort((x, y) => y.b - x.b).slice(0, 6);
      return `<div class="stack"><div><div class="eyebrow">${esc(t.p.name || t.p.splitName)} · ${LOCN[t.loc]}</div><h2>${esc(b.name)} neu</h2><div class="small muted">Passend zu ${esc(a.name)}: andere Übungen für dieselben Muskeln und das, was dort fehlt. Zusammen ≈ ${t.r.aSets + t.r.total} Sätze pro Woche. Vorher wird gesichert.</div></div>
        ${t.r.slots.map(sl => { const ex = getEx(sl.ex[t.loc]); return `<div class="li card" style="width:100%;gap:10px">${thumb(ex)}<div class="grow" style="min-width:0"><div class="ell" style="font-weight:700">${(P().favs || []).includes(ex.id) ? '★ ' : ''}${esc(ex.name)}</div><div class="small muted">${sl.sets} Sätze${sl.rr ? ' · ' + sl.rr[0] + '–' + sl.rr[1] + ' Wdh.' : ''}</div></div></div>`; }).join('')}
        <div class="small muted">Pro Woche (${esc(a.name)} + neu): ${cov.map(c => esc(ML[c.m] || D.MUSCLES[c.m] || c.m) + ' ' + fmt(c.a) + ' → ' + fmt(c.a + c.b)).join(' · ')}${keep ? '. ' + esc(b.name) + ' für ' + (t.loc === 'gym' ? 'zu Hause' : 'das Studio') + ' bleibt, wie er ist.' : ''}</div>
        <button class="btn prim" data-a="tagbApply">Übernehmen</button><button class="btn ghost" data-a="tagbNo">Später</button></div>`;
    },
    better(s) {
      const p = plan(); const loc = p.place || st.planLoc || defLoc(); const L = betterList(p, loc); const fav = new Set(P().favs || []);
      if (!L.length) return `<div class="stack"><h2>Bessere Übungen</h2><div class="small muted">Für deinen Plan passt gerade alles – keine klar bessere Übung gefunden.</div><button class="btn" data-a="closeSheet">Schließen</button></div>`;
      return `<div class="stack"><div><div class="eyebrow">${esc(p.name || p.splitName)} · ${LOCN[loc]}</div><h2>Bessere Übungen</h2><div class="small muted">Für diese Plätze passen andere Übungen besser – deine Favoriten zuerst. Antippen tauscht im Plan (vorher Sicherung), „Behalten“ blendet den Vorschlag aus.</div></div>
        ${L.map(x => `<div class="card flat stack" style="gap:8px"><div class="small muted ell">${esc(x.d.name)} · jetzt</div><b class="ell">${esc(x.cur.name)}</b>
          ${x.o.map(o => `<button class="li card" style="width:100%;text-align:left;gap:10px" data-a="betterPick" data-d="${x.di}" data-s="${x.si}" data-id="${o.ex.id}">${thumb(o.ex)}<div class="grow" style="min-width:0"><div class="ell" style="font-weight:700">${fav.has(o.ex.id) ? '★ ' : ''}${esc(o.ex.name)}</div><div class="small muted clamp2">${esc((o.reasons || []).filter(r => !/Lieblingsübung/.test(r)).join(' · ') || (fav.has(o.ex.id) ? 'Dein Favorit' : 'Passt besser zu diesem Platz'))}</div></div><span class="chev">${I.chev}</span></button>`).join('')}
          <button class="btn sm ghost" data-a="betterKeep" data-k="${x.sl.id}@${loc}" data-id="${x.cur.id}">${esc(x.cur.name.length > 28 ? 'Behalten' : x.cur.name + ' behalten')}</button></div>`).join('')}
        <button class="btn" data-a="closeSheet">Fertig</button></div>`;
    },
    pre(s) {
      const seg = (k, list) => `<div class="seg">${list.map(([v, l]) => `<button data-a="preSet" data-k="${k}" data-v="${v}" aria-pressed="${s[k] != null && String(s[k]) === String(v)}">${l}</button>`).join('')}</div>`;
      const w = s.wid && st.workouts.find(x => x.id === s.wid); const wn = w ? w.name + ' am ' + ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'][new Date(w.date + 'T12:00:00').getDay()] : '';
      const hit = new Set(); if (w) for (const e of w.exercises || []) { const ex = getEx(e.exId); if (ex) E.groupsHit(ex).forEach(g => hit.add(g)); }
      const now = s.so === 'now', gs = Object.keys(E.ADJ_GL).filter(g => now && !s.mc || hit.has(g)); const areas = [['schulter', 'Schulter'], ['ellbogen', 'Ellenbogen'], ['knie', 'Knie'], ['ruecken', 'Rücken'], ['sonstiges', 'Sonstiges']];
      const soList = w ? [['none', 'Keiner'], ['short', '1–2 Tage'], ['long', '3+ Tage'], ...(s.mc ? [] : [['now', 'Noch da']])] : [['none', 'Keiner'], ['now', 'Ja']];
      const LV = ['', 'Sehr leicht', 'Leicht', 'Mittel', 'Stark', 'Sehr stark'];
      const mus = (f, list, lv) => { const pk = lv && list.find(g => s.pick === f + ':' + g);
        return `<div class="stack" style="gap:8px"><div class="tiny muted">${lv ? 'Muskel antippen, dann wie stark.' : 'Wo?'}</div><div style="display:flex;flex-wrap:wrap;gap:8px">${list.map(g => { const v = s[f][g] || 0; return `<button class="chip ${v ? 'on' : ''}" data-a="preWhere" data-f="${f}" data-k="${g}" aria-pressed="${!!v}"${pk === g ? ' style="outline:2px solid var(--accent);outline-offset:2px"' : ''}>${E.ADJ_GL[g]}${v && lv ? ' · ' + LV[v].toLowerCase() : ''}</button>`; }).join('')}</div>${pk ? `<div class="tiny" style="font-weight:700">${E.ADJ_GL[pk]}: wie stark?</div><div class="seg seg5">${[1, 2, 3, 4, 5].map(v => `<button data-a="preLv" data-v="${v}" aria-pressed="${s[f][pk] === v}">${LV[v]}</button>`).join('')}</div>` : ''}</div>`; };
      const Q = [];
      if (s.ask.feel) Q.push(['Wie fühlst du dich?', '', seg('feel', [[1, 'Sehr schlapp'], [2, 'Schlapp'], [3, 'Normal'], [4, 'Fit'], [5, 'Topfit']]).replace('class="seg"', 'class="seg seg5"')]);
      if (s.ask.so) Q.push([w ? 'Muskelkater nach dem letzten Mal?' : 'Muskelkater heute?', w ? 'Nach ' + esc(wn) : '', seg('so', soList) + (s.so === 'long' || now ? `${mus('where', gs, now)}` : '')]);
      if (s.ask.x) Q.push(['Muskelkater von etwas anderem?', 'Nicht vom Krafttraining, zum Beispiel Sport oder Arbeit', seg('xs', [['none', 'Nein'], ['yes', 'Ja']]) + (s.xs === 'yes' ? mus('whereX', Object.keys(E.ADJ_GL), true) : '')]);
      if (s.ask.vol) Q.push(['Wie war die Menge letztes Mal?', '', seg('vol', [['low2', 'Viel zu wenig'], ['low', 'Etwas wenig'], ['ok', 'Passt'], ['high', 'Etwas viel'], ['high2', 'Viel zu viel']]).replace('class="seg"', 'class="seg seg5"')]);
      if (s.ask.pain) Q.push(['Tut etwas weh?', '', seg('hurt', [[0, 'Nein'], [1, 'Ja']]) + (s.hurt ? `<div class="stack" style="gap:6px">${areas.map(([k, l]) => `<div class="row between" style="gap:8px"><span class="small" style="font-weight:700">${l}</span><div class="seg" style="flex:0 0 190px">${[[1, 'Leicht'], [3, 'Stark']].map(([v, n]) => `<button data-a="prePain" data-k="${k}" data-v="${v}" aria-pressed="${s.pain[k] === v}">${n}</button>`).join('')}</div></div>`).join('')}</div>` : '')]);
      return `<div class="stack prechk" style="gap:20px"><div><div class="eyebrow">Vor dem Training</div><h2>Kurz zu dir</h2></div>
        ${Q.map(([t, sub, h], i) => `<div class="stack" style="gap:8px"><div><b style="font-size:17px">${Q.length > 1 ? i + 1 + '. ' : ''}${t}</b>${sub ? `<div class="tiny muted" style="margin-top:2px">${sub}</div>` : ''}</div>${h}</div>`).join('')}
        ${s.err ? `<div class="small" role="alert" style="font-weight:700;color:var(--highlight)">${esc(s.err)}</div>` : ''}
        <button class="btn primary big" data-a="preSave">Weiter</button><button class="btn ghost" data-a="preSkip">${preToday() && !preToday().skip ? 'Nicht ändern' : 'Überspringen'}</button></div>`;
    },
    qck(s) {
      const areas = [['schulter', 'Schulter'], ['ellbogen', 'Ellenbogen'], ['knie', 'Knie'], ['ruecken', 'Rücken'], ['sonstiges', 'Sonstiges']];
      return `<div class="stack"><div><div class="eyebrow">${ownCheck() ? 'Dauert 10 Sekunden' : 'Kurzer Morgen-Check'}</div><h2>Wie geht's dir heute?</h2><div class="small muted">${ownCheck() ? 'Danach richtet sich dein Training heute. Bleibt nur auf deinem Handy.' : 'Wird in Formwerk gespeichert. Muskelkater trägst du in Formwerk ein.'}</div></div>
        <div class="seg">${[[1, 'Schlapp'], [2, 'Normal'], [3, 'Fit']].map(([v, l]) => `<button data-a="qckFeel" data-v="${v}" aria-pressed="${s.feel === v}">${l}</button>`).join('')}</div>
        ${ownCheck() ? `<div class="stack" style="gap:8px"><div class="eyebrow">Muskelkater</div><div class="chips" style="display:flex;flex-wrap:wrap;gap:8px">${Object.keys(E.ADJ_GL).map(g => { const v = s.sore[g] || 0; return `<button class="chip ${v ? 'on' : ''}" data-a="qckSore" data-k="${g}" aria-pressed="${!!v}">${E.ADJ_GL[g]}${v ? ' · ' + { 1: 'leicht', 3: 'mittel', 4: 'stark' }[v] : ''}</button>`; }).join('')}</div><div class="tiny muted">Mehrmals tippen: leicht, mittel, stark, keiner.</div></div>` : ''}
        <div class="stack" style="gap:6px"><div class="eyebrow">Schmerz${ownCheck() ? ' in Gelenken oder Rücken' : ''}</div>${areas.map(([k, l]) => `<div class="row between" style="gap:8px"><span style="font-weight:700">${l}</span><div class="seg" style="flex:0 0 210px">${[[0, 'Keiner'], [1, 'Leicht'], [3, 'Stark']].map(([v, n]) => `<button data-a="qckPain" data-k="${k}" data-v="${v}" aria-pressed="${(s.pain[k] || 0) === v}">${n}</button>`).join('')}</div></div>`).join('')}</div>
        <button class="li accrow" data-a="qckAlc" aria-pressed="${s.alc}"><span class="accbox">${s.alc ? I.check : ''}</span><div class="grow"><b>Gestern Alkohol</b></div></button>${ownCheck() ? `<button class="li accrow" data-a="qckSick" aria-pressed="${!!s.sick}"><span class="accbox">${s.sick ? I.check : ''}</span><div class="grow"><b>Ich bin krank</b></div></button>` : ''}
        ${s.err ? `<div class="small" style="color:var(--highlight)">${esc(s.err)}</div>` : ''}
        <button class="btn primary big" data-a="qckSave" ${s.busy ? 'disabled' : ''}>${s.busy ? 'Speichere …' : s.back ? 'Speichern und Training anpassen' : 'Speichern'}</button><button class="btn" data-a="closeSheet">Abbrechen</button></div>`;
    },
    trainer(s) {
      if (SOLO) return `<div class="stack"><h2>Deine Woche</h2>${weekCard()}</div>`;
      const it = s.items; const dt = t => new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
      return `<div class="stack">${weekCard()}<div><div class="eyebrow">Dein Trainer</div><h2>Nachricht an Claude</h2><div class="small muted">Schreib, was beim Training nicht passt oder was du dir wünschst. Claude liest es beim nächsten Update und im Wochenbericht und antwortet hier.</div></div>
        <textarea id="trainerTxt" rows="4" placeholder="z. B. Rücken blockiert bei Kreuzheben – bitte schonender" style="width:100%;font-size:16px;border-radius:18px;padding:12px 14px;background:var(--surface2);color:var(--ink);border:1px solid var(--line)"></textarea>
        ${s.err ? `<div class="small" style="color:var(--highlight)">${esc(s.err)}</div>` : ''}
        <button class="btn primary big" data-a="trainerSend" ${s.busy ? 'disabled' : ''}>${s.busy ? 'Sende …' : s.sent ? 'Gesendet – noch eine schicken' : 'Schicken'}</button>
        ${it === null ? '<div class="small muted">Lade Nachrichten …</div>' : it && it.length ? `<div class="eyebrow">Deine Nachrichten</div><div class="list">${it.slice().reverse().slice(0, 10).map(m => `<div class="li" style="display:block"><div class="small muted">${dt(m.t)} · ${m.done ? 'erledigt' : 'offen'}</div><div style="white-space:pre-wrap">${esc(m.text)}</div>${m.answer ? `<div class="small" style="margin-top:6px;color:var(--accent)">${esc(m.answer)}</div>` : ''}</div>`).join('')}</div>` : FW.configured() ? '' : '<div class="small muted">Dafür muss Formwerk verbunden sein (Einstellungen → Formwerk).</div>'}
      </div>`;
    },
    stale(s) {
      const a = st.active; const n = a.exercises.reduce((t, e) => t + e.sets.filter(x => x.done).length, 0); const last = lastSetTs(a);
      const hm = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
      return `<div class="stack"><h2>${n ? 'Training vergessen zu beenden?' : 'Training noch offen'}</h2><div class="small muted">${esc(a.name)} · begonnen ${dateDE(E.todayISO(new Date(a.start)))} um ${hm(a.start)} · ${n} ${n === 1 ? 'Satz' : 'Sätze'} erledigt${n ? ' · letzter Satz um ' + hm(last) : ''}</div>
        ${n ? `<div class="small">Beim Speichern endet das Training mit dem letzten Satz – die Dauer stimmt dann (${durTxt((last - a.start) / 1000 + 60)}).</div>` : ''}
        <button class="btn primary big" data-a="staleSave" ${n ? '' : 'disabled'}>Speichern und beenden</button>
        <button class="btn" data-a="staleGo">Weiter trainieren</button>
        ${s.confirm ? '<button class="btn danger" data-a="staleDropYes">Wirklich verwerfen</button>' : '<button class="btn ghost" data-a="staleDrop">Verwerfen</button>'}</div>`;
    },
    plans() {
      const pr = P(); const list = pr.plans || [plan()]; const two = locs().length > 1; const by = pr.planBy || {};
      const isAct = x => x.id === pr.planId || (two && x.place && by[x.place] === x.id);
      const row = x => `<button class="li" data-a="planGo" data-id="${x.id}" ${isAct(x) ? 'style="box-shadow:inset 0 0 0 2px var(--lime)"' : ''}><div class="grow"><b>${esc(x.name || x.splitName)}</b><div class="small muted">${x.days.length} ${x.days.length === 1 ? 'Tag' : 'Tage'} · ${x.custom ? 'Eigener Plan' : 'Empfohlen' + (x.edited ? ', angepasst' : '')}${isAct(x) ? ' · <b style="color:var(--lime)">aktiv</b>' : ''}</div></div><span class="chev">${I.chev}</span></button>`;
      const head = `<h2>Deine Pläne</h2><div class="small muted">Tippe auf einen Plan, um ihn zu aktivieren. Umbenennen, kopieren und löschen geht danach über „⋯“ oben im Plan. Verlauf und Rekorde gehören zu den Übungen und bleiben bei jedem Plan erhalten.</div>`;
      if (!two) return `<div class="stack">${head}<div class="list">${list.map(row).join('')}</div><button class="btn primary" data-a="planNew">${I.plus} Neuer Plan</button></div>`;
      const grp = (l, n) => { const xs = list.filter(x => (x.place || 'both') === l); return xs.length || l !== 'both' ? `<div class="stack" style="gap:8px"><div class="eyebrow">${n}</div>${xs.length ? `<div class="list">${xs.map(row).join('')}</div>` : `<div class="small muted">Noch kein Plan.</div>`}${l !== 'both' ? `<button class="btn" data-a="planNewAt" data-l="${l}">${I.plus} Neuer Plan ${l === 'home' ? 'für Zuhause' : 'fürs Studio'}</button>` : ''}</div>` : ''; };
      return `<div class="stack">${head}${grp('home', 'Zuhause')}${grp('gym', 'Studio')}${grp('both', 'Für beide Orte (alt)')}${list.some(x => !x.place) ? '<div class="tiny muted">Pläne für beide Orte kannst du im Plan-Menü in einen Zuhause- und einen Studio-Plan aufteilen.</div>' : ''}</div>`;
    },
    planMenu(s) {
      const pr = P(); const x = (pr.plans || []).find(p => p.id === s.id); if (!x) return '<div class="stack"><h2>Plan nicht gefunden</h2></div>';
      const two = locs().length > 1; const act = x.id === pr.planId || (two && x.place && (pr.planBy || {})[x.place] === x.id);
      return `<div class="stack"><h2>${esc(x.name || x.splitName)}</h2>
        <div><label class="lbl" for="pl-name">Name</label><input class="field" id="pl-name" data-in="planName" data-id="${x.id}" value="${esc(x.name || '')}"></div>
        <div class="small muted">${x.days.map(d => esc(d.name)).join(' · ')}</div>
        ${two ? `<div><div class="lbl">Gilt für</div><div class="seg">${[['home', 'Zuhause'], ['gym', 'Studio'], ['both', 'Beide']].map(([k, n]) => `<button data-a="planPlace" data-l="${k}" aria-pressed="${(x.place || 'both') === k}">${n}</button>`).join('')}</div></div>
          ${!x.place ? `<button class="btn" data-a="planSplit" data-id="${x.id}">In Zuhause- und Studio-Plan aufteilen</button><div class="tiny muted">Macht zwei Pläne aus den Zuhause- und den Studio-Übungen. Dieser Plan bleibt in der Liste, vorher wird gesichert.</div>` : ''}` : ''}
        ${act ? '<div class="small" style="font-weight:800">Dieser Plan ist aktiv.</div>' : `<button class="btn primary big" data-a="planAct" data-id="${x.id}">Diesen Plan aktivieren</button>`}
        <button class="btn" data-a="planDup" data-id="${x.id}">Kopieren</button>
        ${(pr.plans || []).length > 1 ? (s.confirm ? `<button class="btn danger" data-a="planDelYes" data-id="${x.id}">Wirklich löschen</button>` : `<button class="btn ghost" data-a="planDel">Plan löschen</button>`) : ''}
        <button class="btn ghost" data-a="plans">Zurück zur Liste</button></div>`;
    },
    planNew(s) { // 4.43: erst wie oft (1/2/3), dann Name und Weg
      const loc = curLoc(); const two = locs().length > 1;
      if (!s.n) return `<div class="stack"><div>${two ? `<div class="eyebrow">${LOCN[loc]}</div>` : ''}<h2>Wie oft willst du trainieren?</h2></div>
        ${[[1, 'Ein Training pro Woche'], [2, 'Zweier-Split: zwei Trainings im Wechsel'], [3, 'Dreier-Split: drei Trainings im Wechsel']].map(([n, t]) => `<button class="opt" data-a="spN" data-n="${n}"><span class="grow"><b>${n}× pro Woche</b><small>${t}</small></span><span class="chev">${I.chev}</span></button>`).join('')}
        <button class="btn ghost sm" data-a="planNewOld">Mehr Tage, Vorlage oder Kopie</button></div>`;
      return `<div class="stack"><div><div class="eyebrow">${s.n}× pro Woche${two ? ' · ' + LOCN[loc] : ''}</div><h2>${s.n > 1 ? spKind({ sp: s.n }) : 'Neuer Plan'}</h2></div>
        <div><label class="lbl" for="pn-name">Name</label><input class="field" id="pn-name" data-in="pnName" maxlength="40" value="${esc(s.name)}"></div>
        <button class="btn primary big" data-a="spBuild">Bauen lassen</button><div class="tiny muted">Satzwerk stellt die Trainings passend zueinander zusammen: deine Favoriten, Schwerpunkte und Dauer. Du siehst erst einen Vorschlag.</div>
        <button class="btn" data-a="spOwn">Selbst bauen</button><button class="btn ghost" data-a="spN" data-n="0">Zurück</button></div>`;
    },
    spEx(s) {
      const x = spCur(), d = x && x.days[s.d], sl = d && d.slots[s.s]; if (!sl) return '<div class="stack"><h2>Übung nicht gefunden</h2></div>'; const loc = spLoc(x), ex = getEx(sl.ex[loc]);
      const alts = swapAlts(ex, sl, loc, d.slots.filter(q => q !== sl).map(q => q.ex[loc])).slice(0, 8);
      return `<div class="stack"><div><div class="eyebrow">${esc(d.name)}</div><h2>${esc(ex.name)}</h2><div class="small muted">${ex.prim.map(m => D.MUSCLES[m]).join(', ')}</div></div>
        <div><div class="lbl">Sätze</div><div class="mini" style="max-width:180px"><button data-a="spSets" data-v="-1" aria-label="weniger">−</button><b class="num" style="flex:1;text-align:center">${sl.sets}</b><button data-a="spSets" data-v="1" aria-label="mehr">+</button></div></div>
        <div class="lbl">Tauschen gegen</div><div class="list">${alts.map(a => `<button class="li" data-a="spSwap" data-id="${a.ex.id}"><div class="grow" style="min-width:0"><b class="ell">${favMark(a.ex.id)}${esc(a.ex.name)}</b><div class="small muted ell">${a.ex.prim.map(m => D.MUSCLES[m]).join(', ')}</div></div></button>`).join('') || '<div class="li small muted">Keine passende Übung gefunden.</div>'}</div>
        <button class="btn" data-a="pickEx" data-mode="sp" data-d="${s.d}" data-s="${s.s}">Aus allen Übungen wählen</button>
        <button class="btn ghost" data-a="spDel">Übung entfernen</button><button class="btn primary" data-a="closeSheet">Fertig</button></div>`;
    },
    spName(s) { const x = spCur(), d = x && x.days[s.d]; return d ? `<div class="stack"><h2>Training benennen</h2><input class="field" id="sp-day" data-in="spDay" maxlength="40" value="${esc(d.name)}" aria-label="Name des Trainings"><button class="btn primary" data-a="spNameOk">Fertig</button></div>` : ''; },
    spDrop() { return `<div class="stack"><h2>Vorschlag verwerfen?</h2><div class="small muted">Er ist noch nicht gespeichert.</div><button class="btn primary" data-a="spSave">Speichern</button><button class="btn danger" data-a="spDropYes">Verwerfen</button><button class="btn ghost" data-a="closeSheet">Weiter ansehen</button></div>`; },
    planNewOld(s) {
      const segN = [1, 2, 3, 4, 5, 6].map(n => `<button data-a="pnN" data-n="${n}" aria-pressed="${s.n === n}">${n}</button>`).join('');
      return `<div class="stack"><h2>Mehr Tage, Vorlage oder Kopie</h2>
        <div><label class="lbl" for="pn-name">Name</label><input class="field" id="pn-name" data-in="pnName" value="${esc(s.name)}"></div>
        <div><div class="lbl">Tage pro Woche</div><div class="seg">${segN}</div></div>
        <button class="btn primary" data-a="pnCreate" data-k="empty">Leer anfangen (${s.n} Tage)</button>
        <div class="card stack" style="gap:10px"><b>Aus Vorlage</b><div class="seg">${[['fb', 'Ganzkörper'], ['ul', 'OK / UK'], ['ppl', 'Push/Pull/Beine']].map(([k, n]) => `<button data-a="pnSplit" data-k="${k}" aria-pressed="${s.split === k}">${n}</button>`).join('')}</div>
          <div class="small muted">Übungen passend zu deiner Ausrüstung; danach frei änderbar.</div><button class="btn" data-a="pnCreate" data-k="tpl" ${s.n < 2 ? 'disabled' : ''}>Vorlage mit ${s.n} Tagen</button></div>
        <button class="btn" data-a="pnCreate" data-k="copy">Kopie des aktuellen Plans</button>
        <button class="btn ghost" data-a="quizEdit">Neu empfehlen lassen (Fragebogen)</button></div>`;
    },
    dayEdit(s) {
      const p = plan(); const d = p.days[s.d]; if (!d) return '';
      return `<div class="stack"><h2>${s.fresh ? 'Neuer Tag' : 'Tag bearbeiten'}</h2>
        <div><label class="lbl" for="day-name">Name</label><input class="field" id="day-name" data-in="dayName" value="${esc(d.name)}"></div>
        ${p.days.length > 1 ? `<div><div class="lbl">Trainingsplan</div><div class="seg">${[['on', 'Aktiv'], ['off', 'Aus']].map(([k, l]) => `<button data-a="dayOnOff" data-d="${s.d}" data-v="${k}" aria-pressed="${(d.off ? 'off' : 'on') === k}">${l}</button>`).join('')}</div><div class="tiny muted" style="margin-top:6px">Aktive kommen der Reihe nach dran. Ausgeschaltete bleiben gespeichert.</div></div>` : ''}
        <div class="row"><button class="btn grow" data-a="dayMove" data-dir="-1" ${s.d === 0 ? 'disabled' : ''}>Nach oben</button><button class="btn grow" data-a="dayMove" data-dir="1" ${s.d === p.days.length - 1 ? 'disabled' : ''}>Nach unten</button></div>
        <button class="btn" data-a="pickEx" data-mode="plan" data-d="${s.d}">${I.plus} Übung hinzufügen</button>
        <button class="btn" data-a="dayDup">Tag kopieren</button>
        ${p.days.length > 1 ? (s.confirm ? '<button class="btn danger" data-a="dayDelYes">Wirklich löschen</button>' : '<button class="btn ghost" data-a="dayDel">Tag löschen</button>') : ''}
        <button class="btn primary" data-a="closeSheet">Fertig</button></div>`;
    },
    balanceInfo(s) {
      const cnt = new Map(); for (const c of s.ch || []) cnt.set(c, (cnt.get(c) || 0) + 1); const ch = [...cnt].map(([c, n]) => n > 1 && /^[+−-]1 Satz /.test(c) ? c[0] + n + ' Sätze ' + c.slice(8) : c); // 4.40: gleiche Zeilen zusammengefasst
      return `<div class="stack"><div><div class="eyebrow">Effizienz</div><h2>${s.dayPreview ? (ch.length ? 'Einheit ausbalancieren' : 'Einheit passt schon') : ch.length ? 'Plan ausbalanciert' : 'Plan passt schon'}</h2><div class="small muted">Ziel: jeder Muskel ~${settings().effort === 'eff' ? '10 harte Sätze pro Woche (Schwerpunkte ~12)' : '12 harte Sätze pro Woche (Schwerpunkte ~16)'}. Deine eigenen Übungen und die Reihenfolge bleiben, festgelegte Übungen werden nicht angefasst.</div></div>
        ${ch.length ? `<div class="list">${ch.map(c => `<div class="li small">${esc(c)}</div>`).join('')}</div>` : '<div class="small">Alle Muskeln liegen schon im effizienten Bereich.</div>'}
        ${s.preview && ch.length ? '<div class="small" style="font-weight:800">Das würde sich ändern. Übernehmen?</div><button class="btn primary" data-a="balanceApply">Übernehmen</button><button class="btn ghost" data-a="closeSheet">Abbrechen</button>' : '<button class="btn primary" data-a="closeSheet">Alles klar</button>'}</div>`;
    },
    time(s) {
      const p = plan(); const base = p.days[s.d]; const X = startCalc(s); const A = X.A; const ti = tiOf(s); const T = X.time; const tcs = E.btnCaps(P());
      const confList = A ? A.all.changes.filter(c => c.kind !== 'swap') : []; const conf = s.acc && confList.length; const autoM = adjMode() === 'auto';
      const label = { '-1': 'etwas kürzer', '0': '', '1': 'etwas länger' }[X.quick ? -1 : X.delta] || '';
      const rrT = it => (it.rr[0] === it.rr[1] ? it.rr[0] : it.rr[0] + '–' + it.rr[1]) + (it.ex.kind === 'hold' || it.ex.kind === 'int' ? ' s' : '');
      const row = it => `${it.adj.map(l => `<div class="adjline">${esc(l)}</div>`).join('')}<div class="exrow2"><div class="top">${thumb(it.ex)}<span class="grow ell" style="font-weight:700">${esc(it.ex.name)}</span><span class="tiny ink2 num">≈ ${it.min} min</span></div>
          <div class="bot"><span class="tiny ink2">${it.sets} × ${rrT(it)} · Pause ${mmss(it.rest)}</span></div></div>`;
      return `<div class="stack"><div><div class="eyebrow">${esc(base.name)}</div><h2>Dein Training heute</h2>
          <div class="small muted">${A ? (ownCheck() ? 'Heute: ' : 'Formwerk: ') + (A.line ? esc(A.line) + '.' : 'keine Auffälligkeiten.') + (A.adj.any ? ' Plan für heute angepasst.' : '') + (FW.health && FW.health().failing ? ' Abgleich mit Formwerk hakt – Werte evtl. nicht aktuell.' : '') : FW.configured() ? 'Noch keine Formwerk-Daten für heute – normaler Plan, ohne Anpassung an deine Erholung (weniger zuverlässig).' : 'Normaler Plan.'}</div></div>
        ${conf && !autoM ? `<div class="stack" style="gap:6px"><div class="row between"><div class="eyebrow">Anpassungen – antippen zum Bestätigen</div><button class="btn ghost sm" data-a="accAll">Alle</button></div>${confList.map(c => `<button class="li accrow" data-a="accTog" data-id="${esc(c.id)}" aria-pressed="${s.acc.has(c.id)}"><span class="accbox">${s.acc.has(c.id) ? I.check : ''}</span><div class="grow small">${esc(c.text)}</div></button>`).join('')}</div>` : ''}
        ${X.sug.some(x => !x.add && !x.ssAuto) && !autoM ? `<div class="stack" style="gap:6px"><div class="eyebrow">Vorschläge für deine Muskeln – antippen zum Übernehmen</div>${X.sug.filter(x => !x.add && !x.ssAuto).map(x => `<button class="li accrow" data-a="sgTog" data-id="${esc(x.id)}" aria-pressed="${X.sgOn(x.id)}"><span class="accbox">${X.sgOn(x.id) ? I.check : ''}</span><div class="grow"><div class="small" style="font-weight:700">${esc(x.text)}</div><div class="tiny muted">${esc(x.why)}</div></div></button>`).join('')}</div>` : ''}
        <div class="card navy stack" style="gap:4px"><div class="row between" style="align-items:flex-end"><div><div class="eyebrow">Dauer ungefähr${label ? ' · ' + label : ''}</div><div style="font-size:30px;font-weight:900;line-height:1.1" class="num">≈ ${T.total} min</div></div><span class="small ink2 num">${T.sets} Sätze</span></div><div class="tiny ink2">Sätze ≈ ${T.work} min · Pausen ≈ ${T.rest} min · Aufwärmen ≈ ${T.warm} min</div></div>
        ${weekAsked() ? weekMoreRow() : weekCard()}
        ${X.reentry ? `<div class="card flat small" style="border:1px solid var(--highlight)"><b>${X.reentryLoc && X.reentryLoc >= 999 ? 'Erstes Training ' + (s.l === 'home' ? 'zu Hause' : 'im Studio') : X.reentryLoc ? 'Wiedereinstieg ' + (s.l === 'home' ? 'zu Hause' : 'im Studio') + ' nach ' + X.reentryLoc + ' Tagen' : 'Wiedereinstieg nach ' + X.reentry + ' Tagen'}</b><br>${X.reSoft ? 'Heute etwa ⅔ der Sätze – danach geht es normal weiter.' : X.reentry > 21 ? 'Sätze wie geplant, Gewicht eine Stufe leichter. Läuft es gut, bist du nächstes Mal wieder beim alten Gewicht.' : 'Sätze und Gewicht wie geplant – der erste Satz entscheidet, ob es heute leichter weitergeht.'}${X.easy ? ' Hör heute überall 3 Wdh. vor dem Limit auf – das macht den Muskelkater nach der Pause meist kleiner.' : ''}</div>` : ''}
        ${A && A.adj.banner.length ? `<div class="card flat small" style="border:1px solid var(--highlight)">${A.adj.banner.map(esc).join('<br>')}</div>` : ''}
        ${preAns() ? '<button class="btn ghost sm" data-a="preOpen" style="align-self:flex-start">Angaben für heute ändern</button>' : ownCheck() && FW.readyData() && FW.readyData().checkin ? '<button class="btn ghost sm" data-a="qckOpen" style="align-self:flex-start">Angaben für heute ändern</button>' : !SOLO && PRE_ON ? '<button class="btn ghost sm" data-a="preOpen" style="align-self:flex-start">Kurze Fragen beantworten</button>' : ''}${SOLO && !preAns() && !(FW.readyData() && FW.readyData().checkin) ? `<button class="card row" style="width:100%;text-align:left;gap:12px" data-a="qckOpen"><div class="grow"><b>Wie geht's dir heute?</b><div class="small muted">${ownCheck() ? 'Kurz Gefühl, Muskelkater und Schmerz antippen, dann passt die App das Training an.' : 'Noch kein Morgen-Check – kurz Gefühl und Schmerz eintragen, dann passt die App das Training an.'}</div></div><span class="chev">${I.chev}</span></button>` : ''}
        ${(() => { const list = X.swaps.filter(x => !x.pain); return list.length ? `<div class="stack" style="gap:6px"><div class="eyebrow">Deine Übungen – du entscheidest</div>${list.map(x => `<div class="card flat stack" style="gap:6px"><div class="small" style="font-weight:700">${esc(x.text)}</div>${x.why ? `<div class="tiny muted">${esc(x.why)}</div>` : ''}<div class="seg">${[['no', (x.labels || ['Behalten'])[0]], ['yes', (x.labels || [0, 'Tauschen'])[1]]].map(([k, l]) => `<button data-a="swAns" data-id="${esc(x.id)}" data-v="${k}" aria-pressed="${x.answered && x.yes === (k === 'yes')}">${l}</button>`).join('')}</div></div>`).join('')}</div>` : ''; })()}
        ${A && A.all.painSlots.length ? `<div class="stack" style="gap:6px"><div class="eyebrow">Schmerz heute – du entscheidest je Übung</div>${A.all.painSlots.map(x => `<div class="card flat stack" style="gap:6px"><div class="row between" style="gap:8px"><b class="ell">${esc(x.name)}</b><span class="tiny muted" style="flex:none">${esc(x.lbl)}</span></div>${X.swaps.filter(q => q.pain && q.slotId === x.slotId).map(q => `<div class="tiny ink2">${esc(q.text)}</div>`).join('')}<div class="seg">${[['normal', 'Normal'], ['light', 'Leichter'], ['swap', 'Tauschen']].map(([k, l]) => `<button data-a="pmSet" data-id="${esc(x.slotId)}" data-v="${k}" aria-pressed="${((s.pm || {})[x.slotId] || (X.swaps.some(q => q.pain && q.slotId === x.slotId && !q.answered) ? '' : x.def)) === k}">${l}</button>`).join('')}</div></div>`).join('')}<div class="tiny muted">Leichter = 1 Satz weniger, −10 % Gewicht · Tauschen = schonende Übung für denselben Muskel · nur für heute</div></div>` : ''}
        ${(conf || X.sug.some(x => !x.add && !x.ssAuto)) && !autoM ? '<button class="btn ghost sm" data-a="noAsk" style="align-self:flex-start">Nicht mehr nachfragen</button>' : ''}
        <div><div class="eyebrow" style="margin-bottom:8px">Zeit</div><div class="tfrow">${[[3, 'Minimum'], [0, 'Knapp'], [1, 'Normal'], [2, 'Viel']].map(([k, o]) => `<button class="tf" data-a="tfPick" data-k="ti" data-v="${k}" aria-pressed="${ti === k}">${o}${SOLO ? '' : `<small>${tcs[k] ? 'max. ' + tcs[k] + ' min' : 'ohne Limit'}</small>`}</button>`).join('')}</div>${X.fit && X.fit.short.length ? `<div class="small" style="margin-top:8px"><b>Kommt in ${X.tc || X.fit.cap} min zu kurz:</b> ${esc(X.fit.short.filter(x => !x.sub).map(x => x.label + ' ' + x.got + ' statt ' + x.want + ' Sätze').join(', '))}</div>` : ''}${X.min ? '<div class="tiny muted" style="margin-top:6px">Minimum: je Muskel eine Grundübung mit 2 Sätzen, dazu höchstens 2 Isolationsübungen mit 1 Satz Myo-Reps/Dropsatz. Reicht, um Kraft zu halten und weiter etwas aufzubauen.</div>' : ti === 0 ? '<div class="tiny muted" style="margin-top:6px">Knapp: 80/20 – Vorschläge nur bis ≈ 10 Sätze je Muskel pro Woche, das bringt den Großteil des Zuwachses. Zuerst werden die Pausen bei kleineren Übungen kürzer, erst danach Sätze weniger.</div>' : ''}${X.sug.filter(x => x.ssAuto).map(x => `<button class="li accrow ssq" style="margin-top:8px" data-a="sgTog" data-id="${esc(x.id)}" aria-pressed="${X.sgOn(x.id)}"><span class="accbox">${X.sgOn(x.id) ? I.check : ''}</span><div class="grow"><div class="small" style="font-weight:700;white-space:normal">Supersatz: ${esc(x.pairs)}?</div><div class="tiny muted" style="white-space:normal">${esc(x.why)}</div></div></button>`).join('')}</div>
        <div class="card navy stack" style="gap:8px"><div class="eyebrow">Übungen und Sätze</div>
          <div class="planlist slim" style="gap:0">${X.items.map(row).join('')}</div></div>
        ${(() => { const n = []; if (A && A.adj.removed.length) n.push('Gestrichen: ' + A.adj.removed.map(r => r.ex.name + ' (' + r.why + ')').join(', ')); if (A && A.adj.noUp) n.push('Heute keine Gewichtssteigerung.'); if (X.notes.length) n.push(X.notes.join(' · ')); return n.length ? `<div class="tiny muted">${esc(n.join(' · '))}</div>` : ''; })()}
        <button class="btn primary big" data-a="tfGo">${X.open ? 'Erst oben entscheiden' : 'Training starten · ≈ ' + T.total + ' min'}</button></div>`;
    },
    level(s) {
      const entry = st.active.exercises[s.i]; const S = exState(entry); const ex = S.ex; const nb = levelNeighbors(entry); const rc = levelRec(entry, S, nb);
      const [lo, hi] = S.presc.rr; const u = ex.kind === 'hold' ? ' s' : ' Wdh.';
      const why = { easier: ex.kind === 'load' ? `Wenn du heute weniger als ${lo}${u} sauber schaffst oder die Form leidet` : `Wenn du weniger als ${lo}${u} schaffst oder heute nicht dein Tag ist`, cur: `Wenn du im Zielbereich ${lo}–${hi}${u} landest`, harder: ex.kind === 'load' ? `Wenn das Gewicht zu leicht ist und du mehr als ${hi}${u} schaffst` : `Wenn du locker mehr als ${hi}${u} schaffst` };
      const recWhy = { easier: S.rec.dayForm != null && S.rec.dayForm <= -0.08 ? 'Deine Tagesform ist heute niedriger' : 'Du liegst unter dem Zielbereich', harder: ex.kind === 'load' ? 'Das Gewicht ist für dich zu leicht' : 'Du schaffst mehr als den Zielbereich', cur: S.done.length || (S.hist && S.hist.length) ? 'Du liegst gut im Zielbereich' : 'Passt zu deinem aktuellen Stand' };
      const card = (k, e, label) => !e ? '' : `<button class="lvlopt ${rc === k ? 'rec' : ''}" ${k === 'cur' ? 'data-a="closeSheet"' : `data-a="levelPick" data-id="${e.id}"`}>${thumb(e)}<div class="grow" style="min-width:0"><div class="row between" style="gap:6px"><span class="eyebrow">${label}</span>${rc === k ? '<span class="rectag">Empfohlen</span>' : ''}</div><b>${esc(e.name)}</b><div class="tiny muted">Lvl ${e.lvl} · ${esc(why[k])}</div>${rc === k ? `<div class="tiny" style="color:var(--lime);margin-top:2px">${esc(recWhy[k])}</div>` : ''}</div></button>`;
      return `<div class="stack"><div><div class="eyebrow">Heute anpassen</div><h2>Leichter oder schwerer?</h2></div>
        <div class="stack" style="gap:10px">${card('harder', nb.harder, '▲ Schwerer')}${card('cur', ex, '● Aktuell')}${card('easier', nb.easier, '▼ Leichter')}</div>
        <div class="tiny muted">Bereits gemachte Sätze bleiben gespeichert. Der Plan ändert sich nicht.</div></div>`;
    },
    /* 4.19 (Auftrag 22.12.): Gerät besetzt – „Später machen“ oder tauschen, höchstens 3 Vorschläge mit letzten Werten und Startgewicht. Gilt nur für heute, Plan bleibt. */
    swapWorkout(s) {
      const entry = st.active.exercises[s.i]; const ex = getEx(entry.exId); const S = exState(entry); const left = Math.max(1, S.planned - S.done.length);
      const later = !S.finished && st.active.exercises.some((x, k) => k !== s.i && !(entry.ss && x.ss === entry.ss) && !exState(x).finished);
      const row = x => { const v = swapStart(entry, x.ex); return `<button class="li sw" data-a="swapDo" data-id="${x.ex.id}">${thumb(x.ex)}<div class="grow" style="min-width:0"><div style="font-weight:700">${esc(x.ex.name)}</div><div class="small muted">${v.last ? 'Zuletzt ' + v.last : 'Noch nie gemacht'}</div><div class="small" style="font-weight:700">${v.start}</div></div></button>`; };
      const alts = swapBusy(entry); return `<div class="stack"><div><div class="eyebrow">Gerät besetzt?</div><h2>${esc(ex.name)}</h2></div>
        ${later ? `<button class="btn" data-a="exLater" data-i="${s.i}">${I.later} Später machen</button>` : ''}
        <div class="small muted">Oder tauschen, nur für heute${S.done.length ? ` (${S.done.length} ${S.done.length === 1 ? 'Satz bleibt' : 'Sätze bleiben'}, noch ${left})` : ''}:</div>
        ${alts.length ? '<div class="eyebrow">Empfohlen</div>' : ''}<div class="list">${alts.length ? alts.slice(0, 3).map(row).join('') : '<div class="small muted" style="padding:12px">Keine passende Übung an diesem Ort.</div>'}</div>
        ${alts.length > 3 ? `<div class="eyebrow">Weitere passende</div><div class="list">${alts.slice(3).map(row).join('')}</div>` : ''}
        <button class="btn ghost sm" data-a="pickEx" data-mode="swapWorkout" data-i="${s.i}">Andere Übung wählen</button></div>`;
    },
    exMenu(s) {
      const entry = st.active.exercises[s.i]; const ex = getEx(entry.exId);
      return `<div class="stack"><h2>${esc(ex.name)}</h2>
        <button class="btn" data-a="exInfo" data-id="${ex.id}">${I.info} Anleitung & Verlauf</button>
        <button class="btn" data-a="noteOpen" data-i="${s.i}">${I.note} Notiz</button>
        ${ex.eq.includes('bb') && ex.kind === 'load' ? `<button class="btn" data-a="plates" data-i="${s.i}">Scheibenrechner</button>` : ''}
        ${entry.ss && st.active.exercises.filter(x => x.ss === entry.ss).length > 1 ? `<button class="btn" data-a="ssUnlinkW" data-i="${s.i}">⇄ Supersatz auflösen</button>` : s.i < st.active.exercises.length - 1 ? `<button class="btn" data-a="ssLinkW" data-i="${s.i}">⇄ Supersatz mit „${esc(getEx(st.active.exercises[s.i + 1].exId).name)}“</button>` : ''}
        ${ex.kind === 'load' || (ex.kind === 'bw' && ex.addw) ? `<button class="btn" data-a="wOpen" data-id="${ex.id}">⚖ Verfügbare Gewichte festlegen</button>` : ''}
        ${s.confirm ? `<button class="btn danger" data-a="exRemoveYes" data-i="${s.i}">Wirklich entfernen${(n => n ? ` (${n} ${n === 1 ? 'erledigter Satz geht' : 'erledigte Sätze gehen'} verloren)` : '')(entry.sets.filter(x => x.done).length)}</button>` : `<button class="btn danger" data-a="exRemove" data-i="${s.i}">Aus dem Training entfernen</button>`}</div>`;
    },
    finish(s) {
      const a = st.active; const done = a.exercises.reduce((t, e) => t + e.sets.filter(x => x.done).length, 0);
      const open = a.exercises.filter(e => !exState(e).finished).length;
      const openSets = a.exercises.reduce((t, e) => { const S = exState(e); return t + (S.finished ? 0 : Math.max(0, S.planned - S.done.length)); }, 0);
      const ocHtml = openSets ? `<div class="card flat stack" style="gap:8px"><b>${openSets} ${openSets === 1 ? 'Satz' : 'Sätze'} offen</b><div class="seg"><button data-a="finOpen" data-v="cut" aria-pressed="${!a.openFail}">Zeit knapp</button><button data-a="finOpen" data-v="fail" aria-pressed="${!!a.openFail}">Nicht geschafft</button></div><div class="tiny muted">„Zeit knapp“ ändert nichts am Lernen. „Nicht geschafft“ heißt: Erholung reichte nicht.</div></div>` : '';
      return `<div class="stack"><h2>Training beenden?</h2>${ocHtml}<div class="kpis"><div class="kpi"><b>${durTxt((Date.now() - a.start) / 1000)}</b><span>Dauer</span></div><div class="kpi"><b>${done}</b><span>Sätze</span></div><div class="kpi"><b>${open}</b><span>Übungen offen</span></div></div>
        ${(() => { const d = done ? planDiff(a) : null; return d ? `<div class="card flat stack" style="gap:6px"><b>Anders als im Plan</b><div class="small muted">${esc(d.day.name)} · ${LOCN[a.loc]}</div><ul class="difflist">${d.changes.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>
        <button class="btn primary big" data-a="finishAdopt">Speichern & Plan übernehmen</button><button class="btn" data-a="finishSave">Nur speichern</button>`
          : `<button class="btn primary big" data-a="finishSave" ${done ? '' : 'disabled'}>Speichern</button>`; })()}
        ${s.confirm ? '<button class="btn danger" data-a="finishDiscardYes">Wirklich verwerfen</button>' : '<button class="btn danger" data-a="finishDiscard">Verwerfen</button>'}
        <button class="btn ghost" data-a="closeSheet">Weiter trainieren</button></div>`;
    },
    summary() {
      const w = st.summary; if (!w) return '';
      const sets = w.exercises.reduce((t, e) => t + e.sets.length, 0);
      const gs = {}; for (const g in D.GROUPS) gs[g] = 0;
      for (const e of w.exercises) { const ex = getEx(e.exId); if (!ex) continue; const n = e.sets.length; for (const g in D.GROUPS) { const ms = D.GROUPS[g]; if (ex.prim.some(m => ms.includes(m))) gs[g] += n; else if ((ex.sec || []).some(m => ms.includes(m))) gs[g] += n * 0.5; } }
      const gl = Object.keys(gs).filter(g => gs[g] > 0).sort((a, b) => gs[b] - gs[a]); const mx = Math.max(1, ...gl.map(g => gs[g]));
      const vol = w.vol >= 10000 ? fmt(w.vol / 1000, 1) + ' t' : fmt(w.vol || 0) + ' kg';
      return `<div class="stack"><div><div class="eyebrow">Gespeichert · ${esc(w.name)}</div><h2 style="font-size:30px;font-weight:900">Starkes Training</h2></div>
        <div class="kpi4"><div><b>${durTxt(w.dur)}</b><span>Dauer</span></div><div><b>${sets}</b><span>Sätze</span></div><div><b class="ell">${vol}</b><span>Volumen</span></div><div><b>${w.prs.length}</b><span>Rekorde</span></div></div>
        ${w.prs.length ? `<div class="reccard"><div class="eyebrow">Neuer Rekord</div>${w.prs.map(id => `<div class="ell" style="font-weight:800;font-size:17px">${esc(getEx(id).name)}</div>`).join('')}</div>` : ''}
        ${gl.length ? `<div class="card stack" style="gap:10px"><div class="eyebrow">Trainierte Muskeln</div><div class="bars">${gl.map(g => `<div class="bar"><span class="ell">${g}</span><div class="track"><i style="width:${gs[g] / mx * 100}%"></i></div><span class="num small" style="text-align:right">${fmt(gs[g], 1)}</span></div>`).join('')}</div></div>` : ''}
        <div class="card stack" style="gap:10px"><div class="eyebrow">Wie war das Training?</div><div class="rate">${[1, 2, 3, 4, 5].map(r => `<button data-a="rateW" data-r="${r}" aria-pressed="${w.rating === r}">${r}</button>`).join('')}</div><div class="row between tiny muted"><span>schwer</span><span>super</span></div></div>
        <p class="small ink2" style="margin:0">Nächste Einheit: <b>${esc((plan().days[nextDayIdx()] || {}).name || '')}</b>.</p>
        <button class="btn primary big" data-a="closeSheet">Fertig</button></div>`;
    },
    wDetail(s) {
      const w = st.workouts.find(x => x.id === s.id); if (!w) return '';
      return `<div class="stack"><div><div class="eyebrow">${dateDE(w.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div><h2>${esc(w.name)}</h2><div class="small muted">${LOCN[w.loc] || ''} · ${durTxt(w.dur || 0)} · ${fmt(w.bw, 1)} kg Körpergewicht</div></div>
        ${w.exercises.map(e => { const ex = getEx(e.exId); return ex ? `<div class="card"><div class="row between"><b>${esc(ex.name)}</b>${(w.prs || []).includes(e.exId) ? '<span class="pr small">Rekord</span>' : ''}</div><div class="small ink2" style="margin-top:4px">${e.sets.map((z, i) => `${i + 1}. ${setTxt(ex, z)} ${z.rir != null ? `<span class="muted">(R ${rirLabel(z.rir, ex)})</span>` : ''}`).join('<br>')}</div></div>` : ''; }).join('')}
        ${s.confirm ? `<button class="btn danger" data-a="wDelYes" data-id="${w.id}">Wirklich löschen</button>` : `<button class="btn danger" data-a="wDel" data-id="${w.id}">Training löschen</button>`}</div>`;
    },
    bw() {
      return `<div class="stack"><h2>Körpergewicht</h2><div class="stepper"><button data-a="bwStep" data-d="-0.5">−</button><input id="bwIn" inputmode="decimal" value="${fmt(E.bodyweight(P()), 1)}"><button data-a="bwStep" data-d="0.5">+</button></div><button class="btn primary" data-a="bwSave">Speichern</button></div>`;
    },
    settings(s) {
      const se = settings();
      const tog = (k, l, sub) => `<label class="li" style="cursor:pointer"><div class="grow"><div style="font-weight:600">${l}</div>${sub ? `<div class="small muted">${sub}</div>` : ''}</div><input type="checkbox" data-a="setToggle" data-k="${k}" ${se[k] ? 'checked' : ''} style="width:22px;height:22px"></label>`;
      // 4.64 (Nutzerwunsch 01.01.: „alle Trainingssachen in einem Ordner“): vier Bereiche; alles rund ums Training liegt im Ordner „Training“ (TR), je mit kurzem Stand
      const nP = Object.keys(D.MUSCLES).filter(m => prioNow().has(m) && !E.skipMuscles(P()).has(m)).length, nS = [...E.skipMuscles(P())].filter(m => D.MUSCLES[m]).length, sd = sportDaysEff(); const PL = E.platesOf({ settings: se }), cs = se.cableStep > 0 ? se.cableStep : se.stackStep;
      const TR = {
        plan: ['Anpassung & Umfang', (adjMode() === 'auto' ? 'Vollautomatisch' : 'Bestätigen') + ' · ' + E.freqOf(P()) + '× pro Woche'],
        muskeln: ['Muskeln', [nP ? nP + ' mit Priorität' : '', nS ? nS + ' aus' : ''].filter(Boolean).join(', ') || 'Alle normal'],
        zeit: ['Dauer & Pausen', (SOLO ? (E.timeCap(P()) ? 'Training ' + E.timeCap(P()) + ' min · ' : '') : 'Normal bis ' + E.btnCaps(P())[1] + ' min · ') + 'Pause bis ' + mmss(E.restMax(P()))],
        gewichte: ['Gewichte & Scheiben', 'Maschinen ' + fmt(se.stackStep) + ' kg · Kabel ' + fmt(cs) + ' kg · Langhantel ' + fmt(se.bbStep) + ' kg'],
        saetze: ['Sätze abhaken', se.quick ? 'Schnell, ohne Nachfrage' : 'Mit Abfrage der Reserve'],
        mini: ['Mini-Einheit', (se.mini || {}).on ? 'An' : 'Aus'],
        sport: [SPORT + '-Tage', sd.length ? sd.map(k => DAYS[k]).join(', ') : 'Keine festen Tage']
      };
      const SEC = setAreas();
      const menu = o => `<div class="card list4">${Object.keys(o).map(k => `<button class="lrow" data-a="setSec" data-sec="${k}"><span class="grow"><b>${o[k][0]}</b><em>${o[k][1]}</em></span><span class="chev">${I.chev}</span></button>`).join('')}</div>`;
      if (!SEC[s.sec] && !TR[s.sec]) s.sec = 'training';
      const sel = (k, l, cur, list) => `<div><label class="lbl" for="set-${k}">${l}</label><select class="field" id="set-${k}" data-in="setNum" data-k="${k}">${list.map(([v, n]) => `<option value="${v}" ${(cur || '') == v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`, kg = (l, cur) => [...new Set(l.concat(cur > 0 ? [+cur] : []))].sort((a, b) => a - b).map(v => [v, fmt(v) + ' kg']);
      const own = Object.entries(P().exW || {}).map(([k, l]) => ({ id: k.split('@')[0], loc: k.split('@')[1], l })).filter(x => getEx(x.id) && Array.isArray(x.l) && x.l.length), minBB = 2 * PL[PL.length - 1];
      const body = {
        training: () => menu(TR),
        plan: () => `<div class="card flat stack" style="gap:8px"><b>Änderungen übernehmen</b><div class="seg">${[['confirm', 'Bestätigen'], ['auto', 'Vollautomatisch']].map(([k, n]) => `<button data-a="adjModeSet" data-k="${k}" aria-pressed="${adjMode() === k}">${n}</button>`).join('')}</div>
        <div class="tiny muted">${adjMode() === 'auto' ? 'Tagesanpassung' + (SOLO ? '' : ' aus Formwerk') + ', Gewichtssteigerung, Sätze je Muskel und leichtere Woche passieren ohne Nachfrage – mit Hinweis. Übungen ändert die App nie ohne dein Ja.' : 'Jede Änderung (Tagesanpassung, Gewichtssteigerung, Sätze je Muskel, leichtere Woche) übernimmst du mit einem Tipp.'}</div></div>
        <div class="card flat stack" style="gap:8px"><b>Ich trainiere meist</b><div class="seg">${[[1, '1× pro Woche'], [2, '2×'], [3, '3× +']].map(([v, l]) => `<button data-a="freqSet" data-v="${v}" aria-pressed="${(+settings().freq || +settings().freqAuto || Math.min(3, +settings().freqPlan || 2)) === v}">${l}</button>`).join('')}</div><div class="tiny muted">${weekAsked() ? 'Diese Woche gilt deine Antwort ' + (SOLO ? '' : 'beim Trainer ') + '(' + P().weekN.n + '×). ' : !settings().freq && settings().freqAuto ? 'Erkannt aus deinen Trainings der letzten 8 Wochen – antippen, um es festzulegen. ' : ''}${E.freqOf(P()) === 1 ? 'Eine Einheit pro Woche: je Muskel ' + (settings().effort === 'eff' ? '8 Sätze (Schwerpunkte 10)' : '10 Sätze (Schwerpunkte 11)') + ' – bis etwa 11 bringt eine Einheit noch etwas, darüber kaum. Im Startfenster gibt es Supersätze, damit mehr in die Zeit passt.' : 'Ziele je Muskel ca. ' + (settings().effort === 'eff' ? '10 Sätze pro Woche (Schwerpunkte 12)' : '12 Sätze pro Woche (Schwerpunkte 16)') + ', verteilt auf deine Einheiten.'}</div></div>
        <div class="card flat stack" style="gap:8px"><b>Aufwand</b><div class="seg">${[['auto', 'Maximal · 80/20 bei wenig Zeit'], ['eff', 'Immer 80/20']].map(([v, l]) => `<button data-a="effortSet" data-v="${v}" aria-pressed="${(settings().effort === 'eff' ? 'eff' : 'auto') === v}">${l}</button>`).join('')}</div><div class="tiny muted">${settings().effort === 'eff' ? 'Je Muskel ≈ 10 harte Sätze pro Woche (Schwerpunkte 12). Bis dahin wächst der Muskel deutlich, danach bringt jeder weitere Satz weniger – für Kraft reichen schon ≈ 3 Sätze.' : 'Für den besten Aufbau: je Muskel 12–20 harte Sätze pro Woche (Schwerpunkte 16), gesteigert, wenn Erholung und Leistung mitspielen. In Wochen „Wenig Zeit“ und an Tagen „Knapp“/„Minimum“ gilt automatisch 80/20 (≈ 10 Sätze).'}</div></div>`,
        zeit: () => `${SOLO ? capCard() : tiCapCard()}<div class="card flat stack ticaps" style="gap:10px"><div class="row" style="align-items:center;gap:12px"><div class="grow" style="min-width:0"><b>Längste Pause</b></div><div class="mini" style="flex:0 0 170px"><button data-a="restMaxSet" data-d="-15" aria-label="Längste Pause 15 Sekunden kürzer">−</button><b class="num">${mmss(E.restMax(P()))}</b><button data-a="restMaxSet" data-d="15" aria-label="Längste Pause 15 Sekunden länger">+</button></div></div><div class="tiny muted">Länger plant die App keine Pause. So lang wird sie nur, wenn deine Wiederholungen sonst einbrechen oder du „Viel“ Zeit hast. Kleine Übungen bleiben bei höchstens 2:30.</div></div><div class="list">${tog('autoRest', 'Pausentimer automatisch', 'Startet nach jedem Satz')}</div>`,
        gewichte: () => `<div class="card flat stack" style="gap:10px"><b>Gewichtssprünge im Studio</b><div class="tiny muted">In welchen Schritten du schwerer machen kannst. Die App schlägt nur solche Gewichte vor.</div>
          <div class="sgrid">${sel('stackStep', 'Maschinen', se.stackStep, kg([1.25, 2.5, 5, 7, 10], se.stackStep))}${sel('cableStep', 'Kabelturm', cs, kg([1.25, 2.5, 5, 7, 10], cs))}${sel('dbStep', 'Kurzhanteln', se.dbStep, [['', '1 / 2 kg'], ...kg([1, 2, 2.5, 5], se.dbStep)])}${sel('bbStep', 'Langhantel', se.bbStep, kg([1, 2, 2.5, 5, 10], se.bbStep))}</div>${se.bbStep < minBB - 1e-9 ? `<div class="tiny muted">Langhantel: Mit deinen Scheiben sind ${fmt(minBB)} kg der kleinste Sprung.</div>` : ''}${se.dbStep > 0 ? '' : '<div class="tiny muted">Kurzhanteln 1 / 2 kg: bis 10 kg in 1er-, darüber in 2er-Schritten.</div>'}</div>
        <div class="card flat stack" style="gap:10px"><b>Scheiben für die Langhantel</b><div class="tiny muted">Tippe an, welche es gibt (in kg). Gilt für den Scheibenrechner und die Vorschläge.</div><div class="chips platehave" style="flex-wrap:wrap">${E.PLATES.map(v => `<button class="chip ${PL.includes(v) ? 'on' : ''}" data-a="plateHave" data-v="${v}" aria-pressed="${PL.includes(v)}">${fmt(v)}</button>`).join('')}</div></div>
        <div class="card flat stack" style="gap:8px"><b>Eigene Gewichte je Übung</b><div class="tiny muted">${own.length ? 'Diese Listen gehen vor.' : 'Noch keine.'} Neue legst du in der Übung unter „Gewichte“ an.</div>${own.length ? `<div class="list">${own.map(x => `<button class="li" data-a="wOpen" data-id="${esc(x.id)}" data-l="${esc(x.loc)}" data-back="gewichte"><div class="grow" style="min-width:0"><b>${esc(getEx(x.id).name)}</b><div class="small muted">${x.loc === 'home' ? 'Zuhause · ' : ''}${x.l.length > 7 ? fmt(x.l[0]) + ' bis ' + fmt(x.l[x.l.length - 1]) + ' kg, ' + x.l.length + ' Gewichte' : x.l.map(v => fmt(v)).join(' · ') + ' kg'}</div></div><span class="chev">${I.chev}</span></button>`).join('')}</div>` : ''}</div>${locs().includes('home') ? '<div class="tiny muted">Hanteln und Seilzug zu Hause stehen im Fragebogen (Profil &amp; Daten).</div>' : ''}`,
        saetze: () => `<div class="list">${tog('quick', 'Schnell abhaken', '„Satz fertig“ speichert sofort mit der Ziel-Reserve')}${tog('rpe', 'RPE statt Reserve anzeigen', 'RPE 8 = 2 Wdh. Reserve')}</div>`,
        muskeln: () => musModeHtml(),
        mini: () => `<div class="card flat stack" style="gap:8px"><b>Mini-Einheit</b><div class="list"><label class="li" style="cursor:pointer"><div class="grow"><div style="font-weight:600">Zusätzlich fast täglich</div><div class="small muted">Nicht am Studio-Tag und nicht am Tag danach. Liegestütze, Curls und Seitheben zu Hause, ca. 5–7 Min, 2 Wdh. Reserve. Zählt zum Wochenvolumen, der Plan bleibt.</div></div><input type="checkbox" data-a="miniToggle" ${(se.mini || {}).on ? 'checked' : ''} style="width:22px;height:22px"></label></div>${(se.mini || {}).on ? `<div class="tiny muted">Die Sätze legt Satzwerk fest (2–3 je Muskel, nach Wochenziel und Erholung).</div>${FW.configured() ? '<div class="tiny muted">Erinnerung: Einstellungen → Erinnerungen & Signale.</div>' : ''}` : ''}</div>`,
        sport: () => `<div class="small muted">An welchen Tagen spielst oder trainierst du?</div>${FW.plan() ? `<div class="card flat small">Kommen aus Formwerk (Mehr → Feste Baseball-Zeiten): <b>${sportDaysEff().length ? sportDaysEff().map(k => DAYS[k]).join(', ') : 'keine festen Tage'}</b>. Einmal-Termine und Absagen trägst du in Formwerk auf „Heute“ ein.</div>` : `<div class="seg">${DAYS.map((d, k) => `<button data-a="sportDay" data-k="${k}" aria-pressed="${(P().sportDays || []).includes(k)}">${d}</button>`).join('')}</div>`}
        <div class="tiny muted">An diesen Tagen und am Tag davor warnt die App vor schweren Bein- und Überkopfübungen.</div>`,
        signale: () => `<div class="list">${FW.configured() ? `<label class="li" style="cursor:pointer"><div class="grow"><div style="font-weight:600">Mitteilung im Training</div><div class="small muted">Aktuelle Übung, Gewicht und Wdh. auf dem Sperrbildschirm</div></div><input type="checkbox" data-a="liveToggle" ${se.live ? 'checked' : ''} style="width:22px;height:22px"></label>` : ''}${tog('sound', 'Töne', 'Auf dem iPhone nur ohne Stumm-Schalter')}${tog('vib', 'Vibration', 'Geht auf dem iPhone in Web-Apps nicht – dafür blinkt das Pausenfeld')}</div>
        ${FW.configured() ? `<div class="card flat stack" style="gap:8px"><b>Tages-Erinnerung</b><div class="tiny muted">Höchstens eine kurze Mitteilung am Tag – nur wenn etwas dran ist.</div><div class="list"><label class="li" style="cursor:pointer"><div class="grow"><div style="font-weight:600">Mini-Einheit</div><div class="small muted">${(se.mini || {}).on ? 'Wenn Mini fällig ist' : 'Mini ist aus (Training → Mini-Einheit)'}</div></div><input type="checkbox" data-a="remindSet" data-k="miniRemind" ${se.miniRemind ? 'checked' : ''} style="width:22px;height:22px"></label><label class="li" style="cursor:pointer"><div class="grow"><div style="font-weight:600">Studio</div><div class="small muted">Wenn Einheiten der Woche fehlen und die Zeit knapp wird</div></div><input type="checkbox" data-a="remindSet" data-k="gymRemind" ${gymOn() ? 'checked' : ''} style="width:22px;height:22px"></label><label class="li" style="cursor:pointer"><div class="grow"><div style="font-weight:600">Rolle</div><div class="small muted">Wenn sie dran ist – nicht an Studio-Tagen</div></div><input type="checkbox" data-a="remindSet" data-k="rideRemind" ${se.rideRemind ? 'checked' : ''} style="width:22px;height:22px"></label></div><div class="row" style="align-items:center;gap:10px"><div class="grow small">Uhrzeit</div><div class="mini" style="max-width:170px;flex:0 0 150px"><button data-a="miniTime" data-d="-1" aria-label="Früher">−</button><b class="num">${esc(se.miniTime || '07:00')}</b><button data-a="miniTime" data-d="1" aria-label="Später">+</button></div></div></div>` : ''}
        <div class="tiny muted" style="margin-top:-6px">Bei gesperrtem Bildschirm kann eine Web-App nichts melden; im Training bleibt der Bildschirm an.</div>`,
        anzeige: () => `<div class="card flat stack" style="gap:8px"><b>Darstellung</b><div class="seg">${[['dark', 'Dunkel'], ['light', 'Hell'], ['auto', 'Automatisch']].map(([v, l]) => `<button data-a="themeSet" data-v="${v}" aria-pressed="${themeOf() === v}">${l}</button>`).join('')}</div><div class="tiny muted">Automatisch folgt dem ${PHONE}.</div></div><div class="card flat stack" style="gap:12px"><b>Farbe</b><div class="tints">${TINTS.map(([v, l, c]) => `<button class="tint" data-a="tintSet" data-v="${v}" aria-pressed="${tintOf() === v}"><i style="background:${c}"></i>${l}</button>`).join('')}</div><div class="tiny muted">Der Muskelstatus bleibt blau, gelb und rot. Dort zeigt die Farbe, wie erholt ein Muskel ist.</div></div><div class="card flat stack" style="gap:8px"><b>Kacheln anordnen</b><div class="tiny muted">Auf Übersicht, Plan und Analyse eine Kachel 1 Sekunde gedrückt halten, dann verschieben.</div><button class="btn ghost sm" data-a="tileReset">Anordnung zurücksetzen</button></div><div class="tiny muted" style="text-align:center">${dispLine()}</div>`,
        daten: () => `<div class="list"><button class="li" data-a="quizEdit"><div class="grow"><b>Fragebogen bearbeiten</b><div class="small muted">Name, Ziel, Geräte, Tage, Level</div></div><span class="chev">${I.chev}</span></button>${FW.configured() ? `<div class="li"><div class="grow"><b>Körpergewicht</b><div class="small muted">${fmt(E.bodyweight(P()), 1)} kg · kommt aus Formwerk</div></div></div>` : `<button class="li" data-a="bwSheet"><div class="grow"><b>Körpergewicht eintragen</b><div class="small muted">Aktuell ${fmt(E.bodyweight(P()), 1)} kg</div></div><span class="chev">${I.chev}</span></button>`}</div><div class="list">${SOLO ? '' : `<button class="li" data-a="planCopy"><div class="grow"><b>Plan &amp; Favoriten kopieren</b><div class="small muted">Nur Übungsnamen – zum Einfügen in den Chat</div></div><span class="chev">${I.chev}</span></button>`}${Store.mode !== 'db' ? `<button class="li" data-a="cloudSheet"><div class="grow"><b>Automatische Sicherung</b><div class="small muted">${cloudLine()}</div></div><span class="chev">${I.chev}</span></button>` : ''}<button class="li" data-a="formwerkSheet"><div class="grow"><b>${SOLO ? 'Uhr verbinden' : 'Formwerk (Erholung)'}</b><div class="small muted">${esc(FW.statusLine())}</div></div><span class="chev">${I.chev}</span></button><button class="li" data-a="backups"><div class="grow"><b>Sicherungen auf diesem Gerät</b><div class="small muted">${P() && P().lastExport ? 'Letztes Backup: ' + dateDE(P().lastExport) : 'Noch kein Backup exportiert'}</div></div><span class="chev">${I.chev}</span></button><button class="li" data-a="errCopy"><div class="grow"><b>Fehlerprotokoll</b><div class="small muted">${ErrLog.list().length ? ErrLog.list().length + ' Einträge – antippen zum Kopieren' : 'Keine Fehler protokolliert'}</div></div><span class="chev">${I.chev}</span></button><button class="li" data-a="exportData"><div class="grow"><b>Backup exportieren</b><div class="small muted">${Store.mode === 'db' ? 'Daten liegen in deinem Konto' : `Daten liegen nur auf diesem ${PHONE}`}</div></div><span class="chev">${I.chev}</span></button><label class="li" for="importFile" style="cursor:pointer"><div class="grow"><b>Backup importieren</b><div class="small muted">Mit Vorschau, nichts geht verloren</div></div><span class="chev">${I.chev}</span></label></div><input type="file" id="importFile" accept=".json,application/json" data-in="importFile" hidden>${SOLO ? '<button class="btn ghost" data-solo="logout">Abmelden</button><div class="tiny muted" style="margin-top:-6px;text-align:center">Deine Trainings bleiben auf dem Handy.</div>' : ''}`
      }[s.sec]();
      return `<div class="stack">${TR[s.sec] ? `<button class="setback" data-a="setSec" data-sec="training">${I.back}<span>Training</span></button>` : ''}<h2>${(TR[s.sec] || SEC[s.sec])[0]}</h2>${body}</div>`;
    },
    // 4.24: Hinweise gebündelt, Vorschlag je Muskel, einmalige Einweisung nach dem Umbau
    hints() { const L = hintList(); return `<div class="stack"><h2>Hinweise</h2>${L.length ? L.map(x => x[1]).join('') : '<div class="small muted">Alles erledigt.</div><button class="btn primary" data-a="closeSheet">Fertig</button>'}</div>`; },
    umbau() {
      const L = [['Mini-Einheit', 'Übersicht, unten in „Nächste Einheit“'], ['Hinweise', 'Übersicht, eine Zeile zum Öffnen'], ['Pläne und Splits', 'Training → Plan, unten „Weitere Pläne“ und „Neuer Plan“'], ['Sätze und Erholung je Muskel', 'Analyse → Muskeln, oder Tipp auf Muskelstatus'], ['Serie, Rekorde, Kraftkurven', 'Analyse → Kurz und Kraft'], ['Alte Trainings, Gewicht, Erfolge', 'Analyse → Verlauf'], ['Muskeln, Dauer, Gewichtssprünge, Scheiben', 'Mehr → Training'], ['Töne, Farbe, Sicherung', 'Mehr, ganz oben']];
      return `<div class="stack"><div><h2>Aufgeräumt: Was ist wo?</h2><div class="small muted">Nichts ist weg, alles hat jetzt genau einen Platz.</div></div><div class="card list4 wolist">${L.map(x => `<div class="lrow"><span class="grow"><b>${x[0]}</b><em>${x[1]}</em></span></div>`).join('')}</div><button class="btn primary big" data-a="closeSheet">Verstanden</button><div class="tiny muted" style="text-align:center">Später wieder unter Mehr → „Was ist wo?“</div></div>`;
    },
    formwerk() { return FW.sheet(); },
    rebuild() {
      return `<div class="stack"><h2>Neuen Plan berechnen?</h2><p class="ink2" style="margin:0">Mit deinen Antworten aus dem Fragebogen wird ein neuer Plan erstellt und aktiviert. Dein bisheriger Plan bleibt unter „Pläne“ erhalten, dein Trainingsverlauf sowieso.</p><button class="btn primary" data-a="rebuildYes">Neu berechnen</button><button class="btn ghost" data-a="closeSheet">Abbrechen</button></div>`;
    },
    addToPlan(s) {
      const ex = getEx(s.id);
      return `<div class="stack"><h2>${esc(ex.name)} hinzufügen</h2><div class="list">${plan().days.map((d, i) => `<button class="li" data-a="addToPlanDo" data-d="${i}" data-id="${ex.id}"><div class="grow">${esc(d.name)}</div><span class="chev">${I.chev}</span></button>`).join('')}</div></div>`;
    },
    custom(s) {
      const c = s.c || (s.c = { name: '', pat: 'biceps', kind: 'load', prim: [], eq: ['bw'], lo: 8, hi: 12 });
      return `<div class="stack"><div>${s.ret ? `<div class="eyebrow">${s.ret.mode === 'swapWorkout' || s.ret.mode === 'slot' ? 'Ersetzt ' + esc(s.base || 'die Übung') : s.ret.mode === 'plan' ? 'Kommt in den Plan' : 'Kommt ins Training'}</div>` : ''}<h2>${s.edit ? 'Übung bearbeiten' : 'Eigene Übung'}</h2>${s.base ? `<div class="small muted">Vorausgefüllt wie „${esc(s.base)}“ – nur Name und Unterschiede anpassen.</div>` : ''}</div>
        <div><label class="lbl" for="cx-name">Name</label><input class="field" id="cx-name" data-in="cx" data-k="name" value="${esc(c.name)}" placeholder="z. B. Zottman-Curls"><div id="cx-hit">${cxHit(c.name, !!s.ret)}</div></div>
        <div><label class="lbl" for="cx-info">Gerät & Hinweise${SOLO ? '' : ' für Claude'}</label><textarea class="field" id="cx-info" rows="2" data-in="cx" data-k="info" style="font-size:16px" placeholder="z. B. Gym80 Sygnum, Brustpolster 45°, enger Griff">${esc(c.info || '')}</textarea><div class="small muted" style="margin-top:6px">${SOLO ? 'Hersteller, Modell, Winkel, Griff – nur für dich.' : 'Hersteller, Modell, Winkel, Griff – Claude schaut sonntags nach, was gemeint ist, und baut die Übung mit Bild und Anleitung ein.'}</div></div>
        <div class="row"><div class="grow"><label class="lbl" for="cx-pat">Bewegung</label><select class="field" id="cx-pat" data-in="cx" data-k="pat">${Object.entries(D.PATTERNS).map(([k, v]) => `<option value="${k}" ${c.pat === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="grow"><label class="lbl" for="cx-kind">Art</label><select class="field" id="cx-kind" data-in="cx" data-k="kind">${[['load', 'Mit Gewicht'], ['bw', 'Körpergewicht'], ['hold', 'Halten (Sekunden)']].map(([k, v]) => `<option value="${k}" ${c.kind === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div>
        <div><div class="lbl">Muskeln</div><div class="row wrap">${Object.entries(D.MUSCLES).map(([k, v]) => `<button class="chip ${c.prim.includes(k) ? 'on' : ''}" data-a="cxMuscle" data-k="${k}">${v}</button>`).join('')}</div></div>
        <div><div class="lbl">Geräte</div><div class="row wrap">${Object.entries(D.EQUIP).map(([k, v]) => `<button class="chip ${c.eq.includes(k) ? 'on' : ''}" data-a="cxEq" data-k="${k}">${v}</button>`).join('')}</div></div>
        <div class="row"><div class="grow"><label class="lbl" for="cx-lo">${c.kind === 'hold' ? 'Sek. min' : 'Wdh. min'}</label><input class="field" id="cx-lo" inputmode="numeric" data-in="cx" data-k="lo" value="${c.lo}"></div><div class="grow"><label class="lbl" for="cx-hi">${c.kind === 'hold' ? 'Sek. max' : 'Wdh. max'}</label><input class="field" id="cx-hi" inputmode="numeric" data-in="cx" data-k="hi" value="${c.hi}"></div></div>${c.kind === 'load' ? '<div class="small muted">Mit Gewicht nimmt der Plan feste Bereiche: große Übungen 5–12, kleine 6–14 Wdh. Einen eigenen Bereich stellst du im Plan bei der Übung ein.</div>' : ''}
        <button class="btn primary" data-a="cxSave">${s.edit ? 'Änderungen speichern' : s.ret ? 'Anlegen & einsetzen' : 'Speichern'}</button>${s.edit ? '<div class="small muted">Dein Verlauf mit dieser Übung bleibt erhalten.</div>' : ''}</div>`;
    }
  };
  function cxHit(name, ret) { const b = name && name.trim().length > 3 ? findBuiltin(name) : null; return b ? `<button class="card flat row" style="margin-top:8px;width:100%;text-align:left;gap:10px" data-a="${ret ? 'cxUseBuiltin' : 'exInfo'}" data-id="${b.id}">${thumb(b)}<div class="grow small"><b>Gibt es schon:</b> ${esc(b.name)}<div class="muted">${ret ? 'Antippen, um diese Übung direkt einzusetzen' : 'Mit Bild, Anleitung und Empfehlungen – antippen'}</div></div></button>` : ''; }
  // 4.64: echter Grund einer Gewichtssteigerung fürs Protokoll (vorher immer „Alle Sätze an der Obergrenze – automatisch“, auch wenn er das Gewicht selbst gewählt hat)
  function upWhy(e, last, w0, w1) {
    const top = e.sets.find(s => s.w === w1) || {}, v = Array.isArray(top.v) && top.v[0] > 0 ? top.v[0] : null; if (v == null) return 'Mehr Gewicht als beim letzten Mal'; if (w1 > v + 1e-9) return 'Von dir gewählt (Vorschlag war ' + fmt(v) + ' kg)'; if (!(v > w0)) return 'Mehr Gewicht als beim letzten Mal';
    const r = +((last.sets || []).find(s => s.done !== false && (+s.reps || 0) > 0) || {}).reps || 0, hi = (e.rr || [])[1]; const how = adjMode() === 'confirm' ? ' – von dir bestätigt' : ' – automatisch';
    return (hi && r >= hi ? 'Erster Satz hatte mit ' + r + ' Wdh. die Obergrenze erreicht' : r ? 'Letztes Mal ' + r + ' Wdh. mit genug Luft fürs nächste Gewicht' : 'Nächste Stufe war dran') + how;
  }
  function wStep(ex) { const o = E.loadOptions(ex, st.active.loc, P()); if (o && o.length > 1) { let m = Infinity; for (let i = 1; i < o.length; i++) m = Math.min(m, o[i] - o[i - 1]); return isFinite(m) && m > 0 ? m : 2.5; } return ex.kind === 'bw' ? 2.5 : 1; }
  function findSlot(entry) { const p = plan(); if (!p || !entry.slotId) return null; for (const d of p.days) for (const s of d.slots) if (s.id === entry.slotId) return s; return null; }

  /* ================= Aktionen ================= */
  const A = {
    bandOpen(t) { const e = st.active.exercises[+t.dataset.i]; st.bandOpen = st.bandOpen === e.key ? null : e.key; renderOverlay(); },
    bandSet(t) { const e = st.active.exercises[+t.dataset.i]; e.band = t.dataset.k; e.draft = null; st.bandOpen = null; Store.saveActive(); renderOverlay(); const b = bandOf(e.band); toast(b ? 'Band ' + b.n + ' – Empfehlung angepasst' : 'Ohne Band'); },
    wOpen(t) { openSheet({ type: 'weights', id: t.dataset.id, loc: t.dataset.l, back: t.dataset.back }); },
    wSave() { const s = st.sheet; const ex = getEx(s.id); const loc = s.loc || (st.active ? st.active.loc : (st.planLoc || defLoc())); const l = parseW(s.v).filter(x => x <= E.KG_MAX); const p = P(); p.exW = p.exW || {}; if (l.length) p.exW[ex.id + '@' + loc] = l; else delete p.exW[ex.id + '@' + loc]; p.exWT = Object.assign({}, p.exWT, { [ex.id + '@' + loc]: E.todayISO() }); /* 4.64: ab wann die Liste gilt (E.withUsed) */ if (st.active) for (const e of st.active.exercises) if (e.exId === ex.id) e.draft = null; Store.saveProfile(); if (st.active) Store.saveActive(); if (s.back) A.setSec({ dataset: { sec: s.back } }); else closeSheet(); render(); toast(l.length ? 'Gewichte gespeichert: ' + l.map(x => fmt(x)).join(', ') + ' kg' : 'Standard-Gewichte'); },
    wReset() { st.sheet.v = ''; A.wSave(); },
    noteSave() { const s = st.sheet; const e = st.active.exercises[s.i]; const v = (s.v || '').trim(); e.note = v; const p = P(); p.exNotes = p.exNotes || {}; if (v) p.exNotes[e.exId] = { t: v, d: E.todayISO() }; else delete p.exNotes[e.exId]; Store.saveProfile(); Store.saveActive(); closeSheet(); render(); toast(v ? 'Notiz gespeichert – bleibt bei der Übung' : 'Notiz gelöscht'); },
    noteClear() { st.sheet.v = ''; A.noteSave(); },
    ssLinkW(t) { const i = +t.dataset.i; linkSS(st.active.exercises, i); Store.saveActive(); closeSheet(); renderOverlay(); toast('Supersatz erstellt'); },
    ssUnlinkW(t) { unlinkSS(st.active.exercises, +t.dataset.i); Store.saveActive(); closeSheet(); renderOverlay(); toast('Supersatz aufgelöst'); },
    ssLinkP() { const s = st.sheet, d = plan().days[s.d], sl = d.slots[s.s]; linkSS([sl, ssNextP(d, sl, plan().place || st.planLoc || defLoc())], 0); touchPlan(); Store.saveProfile(); renderSheet(); render(); toast('Supersatz im Plan erstellt'); },
    ssUnlinkP() { const s = st.sheet; unlinkSS(plan().days[s.d].slots, s.s); touchPlan(); Store.saveProfile(); renderSheet(); render(); toast('Supersatz aufgelöst'); },
    tipToggle() { st.tipOpen = !st.tipOpen; if (st.tipOpen) st.howOpen = false; render(); },
    howToggle() { st.howOpen = !st.howOpen; if (st.howOpen) st.tipOpen = false; render(); },
    favToggle(t) {
      const id = t.dataset.id; const ex = getEx(id); const f = P().favs = P().favs || [];
      const i = f.indexOf(id); const on = i < 0;
      if (on) f.push(id); else f.splice(i, 1);
      if (autoPlan(plan())) { const cp = clone(plan()); E.refreshSelection(cp, P()); // 4.17: neue Auswahl wird nur gefragt, nie einfach getauscht
        for (const d of plan().days) for (const sl of d.slots) { const n = ((cp.days.find(x => x.id === d.id) || {}).slots || []).find(x => x.id === sl.id); if (!n) continue; for (const l of Object.keys(n.ex)) if (sl.ex[l]) queueSwap(plan().id, d.id, sl.id, l, sl.ex[l], n.ex[l]); } }
      Store.saveProfile(); renderSheet(); render();
      const where = []; plan().days.forEach(d => d.slots.forEach(sl => { for (const l of locs()) if (sl.ex[l] === id) where.push(d.name + (locs().length > 1 ? ' (' + LOCN[l] + ')' : '')); }));
      if (!on) toast('Favorit entfernt. Die Übungsauswahl wurde neu bewertet.', 3500);
      else toast(where.length ? '★ Favorit. Passt gut und ist jetzt im Plan: ' + [...new Set(where)].join(', ') : '★ Favorit gespeichert. Sie wird bevorzugt, sobald sie sinnvoll passt. Gerade passt sie an keine freie Stelle, die Ausrüstung fehlt oder sie liegt noch zu weit über deinem Level.', 5000);
    },
    ciOpen() { const w = FW.weekPrefill(); const ans = {}; if (w && w.ans) for (const q of E.CHECKIN) if (w.ans[q.id] != null && q.o.some(o => o[0] === w.ans[q.id])) ans[q.id] = w.ans[q.id]; openSheet({ type: 'checkin', ans, fw: w && Object.keys(ans).length ? Object.keys(ans).length : 0 }); },
    ciPick(t) { st.sheet.ans[t.dataset.q] = +t.dataset.v; renderSheet(); },
    ciSave() {
      const s2 = st.sheet; if (E.CHECKIN.some(q => s2.ans[q.id] == null)) { toast('Bitte alle Fragen beantworten'); return; }
      const res = E.applyCheckin(P(), plan(), s2.ans, E.todayISO(E.startOfWeek()));
      Store.saveProfile(); st.sheet = { type: 'checkinDone', res }; renderSheet(); render();
    },
    ciLater() { st.ciLater = true; render(); },
    homeFilter(t) { st.homeFilter = t.dataset.k; render(); },
    progGo(t) { const from = st.tab; st.tab = st.trainSeg = 'fortschritt'; st.progSeg = t.dataset.k; st.anaFrom = from === 'heute' ? 'heute' : ''; render(); window.scrollTo(0, 0); },
    libTab(t) { st.libTab = t.dataset.k; render(); },
    libMore() { st.libMax = (st.libMax || 40) + 60; const el = $('#libRes'); if (el) el.innerHTML = libResults(); },
    libFilter(t) { openSheet({ type: 'filter', k: t.dataset.k }); },
    filterPick(t) { const k = st.sheet.k; const v = t.dataset.v; st.libF = Object.assign({}, st.libF, { [k]: v === '' ? null : (k === 'lvl' ? +v : v) }); closeSheet(); render(); },
    libAvailT() { st.libAvail = !st.libAvail; render(); },
    libReset() { st.libF = {}; render(); },
    miniFold() { st.miniOpen = !st.miniOpen; render(); }, // hieß bis 4.23 wie der Schalter in den Einstellungen und schaltete Mini dadurch aus
    libGrp(t) { st.libF = Object.assign({}, st.libF, { group: t.dataset.g || null }); render(); },
    manualRest() { const ci = curIndex(); const e = ci >= 0 ? st.active.exercises[ci] : null; const sec = e ? e.presc.rest : 90; st.rest = { end: Date.now() + sec * 1000, total: sec, len: sec, label: '' }; renderRest(); liveSend(); },
    doneCur() { const ci = curIndex(); if (ci >= 0) A.doneSet({ dataset: { i: ci } }); },
    noteOpen(t) { openSheet({ type: 'note', i: +t.dataset.i }); setTimeout(() => { const n = $('#noteText'); if (n) n.focus(); }, 80); },
    plates(t) { const e = st.active.exercises[+t.dataset.i]; const S = exState(e); openSheet({ type: 'plates', w: (e.draft && e.draft.w) ?? S.rec.w ?? 60, bar: e.exId === 'ez-curl' ? 10 : 20 }); },
    plateStep(t) { st.sheet.w = setVal('w', (st.sheet.w || 0) + +t.dataset.d); renderSheet(); },
    plateBar(t) { st.sheet.bar = +t.dataset.b; renderSheet(); },
    tab(t) { let k = t.dataset.k;
      if (k === 'plan') { st.planSee = null; if (st.tab === 'plan') st.planDay = null; else if (st.tab !== 'fortschritt' && st.trainSeg === 'fortschritt') k = 'fortschritt'; }
      if (k === 'timer') st.navFrom = tabOf(st.tab);
      st.anaFrom = ''; st.tab = k; if (k === 'plan' || k === 'fortschritt') st.trainSeg = k;
      if (st.ov && st.ov.type === 'workout') st.ov = null; render(); window.scrollTo(0, 0); },
    trainSeg(t) { st.anaFrom = ''; st.tab = st.trainSeg = t.dataset.k; render(); window.scrollTo(0, 0); },
    muskel() { const from = st.tab; st.tab = st.trainSeg = 'fortschritt'; st.progSeg = 'muscles'; st.anaFrom = from === 'heute' ? 'heute' : ''; render(); window.scrollTo(0, 0); }, // 4.24: Muskelstatus steht nur noch in der Analyse
    musGrp(t) { st.musGrp = st.musGrp === t.dataset.g ? '' : t.dataset.g; render(); },
    musLib(t) { st.tab = 'uebungen'; st.libTab = 'all'; st.libQ = ''; st.libF = { group: t.dataset.g }; render(); window.scrollTo(0, 0); },
    hints() { openSheet({ type: 'hints' }); },
    umbau() { openSheet({ type: 'umbau' }); },
    tourOpen() { if (window.SatzTour) window.SatzTour.menu(); },
    setSec(t) { st.sheet = { type: 'settings', sec: t.dataset.sec || 'training' }; renderSheet(); },
    histAll() { st.histAll = true; render(); },
    musFlip() { st.musView = st.musView === 'back' ? 'front' : 'back'; render(); },
    navBack() { goBack(); },
    scrim(t, e) { if (e.target === t) closeSheet(); },
    closeSheet() { closeSheet(); },
    closeSheetRender() { closeSheet(); Store.saveActive(); render(); },
    // 4.65: ohne Bereich (Zahnrad auf der Übersicht) geht es zum Reiter „Mehr“, dort stehen alle Bereiche offen oben
    settings(t) { const sec = t && t.dataset && t.dataset.sec; if (sec) return openSheet({ type: 'settings', sec }); closeSheet(); A.tab({ dataset: { k: 'mehr' } }); },
    quizStart() { st.ov = { type: 'quiz', i: 0, answers: { location: 'both', homeEq: ['bar', 'rings', 'db', 'cable'], skills: [], priority: [], injuries: [] } }; render(); focusQuizInput(); },
    quizEdit() { closeSheet(); st.ov = { type: 'quiz', i: 0, answers: clone(P().answers || {}) }; render(); },
    quickStart() {
      const answers = { name: '', sex: 'm', age: 30, bw: 80, exp: 'some', goal: 'muscle', skills: ['pullup', 'mu'], location: 'both', homeEq: ['bar', 'rings', 'db', 'cable', 'bench'], dbSetup: { count: 1, type: 'fixed', list: [12.5] }, cableSetup: { min: 5, max: 50, step: 5 }, addw: 'yes', days: '4', duration: '60', split: 'auto', pullups: '5', pushups: '22', dips: '9', legs: '1', core: '3', priority: ['Rücken', 'Arme'], injuries: [], intensity: 'hard', sleep: '7', stress: 'mid', finisher: 'no' };
      st.ov = { type: 'quiz', i: 0, answers }; st.ov.i = quizSteps(answers).length - 1; quizNext();
      toast('Beispielprofil geladen. Im Plan unter „Fragebogen bearbeiten“ an dich anpassen.', 4500);
    },
    qOpt(t) {
      const qz = st.ov; const q = E.Q.find(x => x.id === t.dataset.q); const k = t.dataset.k;
      if (q.type === 'multi') { const arr = qz.answers[q.id] = qz.answers[q.id] || []; const i = arr.indexOf(k); if (i >= 0) arr.splice(i, 1); else if (!q.max || arr.length < q.max) arr.push(k); renderOverlay(); }
      else { qz.answers[q.id] = k; renderOverlay(); const at = qz.i; clearTimeout(st.qT); st.qT = setTimeout(() => { if (st.ov === qz && qz.i === at) quizNext(); }, 170); } // 4.39: Doppeltipp überspringt keine Frage
    },
    qNext() { if (st.ov && st.ov.type === 'quiz') quizNext(); },
    qBack() { const qz = st.ov; if (!qz) return; clearTimeout(st.qT); if (qz.i === 0) { st.ov = null; render(); } else { qz.i--; renderOverlay(); } },
    dbSet(t) { const d = st.ov.answers.dbSetup; d[t.dataset.k] = t.dataset.k === 'count' ? +t.dataset.v : t.dataset.v; renderOverlay(); },
    resultLoc(t) { st.ov.loc = t.dataset.l; renderOverlay(); },
    resultBack() { const ans = st.ov.prof.answers; st.ov = { type: 'quiz', i: quizSteps(ans).length - 1, answers: ans }; renderOverlay(); },
    reroll() { const r = st.ov; r.prof.answers._seed = (r.prof.answers._seed || 0) + 1; const pl = E.buildPlan(r.prof); // leichte Variation
      for (const d of pl.days) for (const loc of pl.locs) { for (const sl of d.slots) if (sl.r !== 'main' && sl.r !== 'skill') { const alts = E.alternatives(sl, loc, r.prof, d.slots.map(x => x.ex[loc])).filter(x => x.ex.pat === (getEx(sl.ex[loc]) || {}).pat); const pick = alts[(r.prof.answers._seed) % Math.max(1, Math.min(3, alts.length))]; if (pick) { sl.ex[loc] = pick.ex.id; sl.why[loc] = pick.reasons; } } }
      r.plan = pl; renderOverlay(); toast('Neue Auswahl erstellt'); },
    acceptPlan() {
      const r = st.ov; const prof = r.prof; const old = plan();
      if (old && old.meso) r.plan.meso = clone(old.meso);
      if (!r.plan.name) r.plan.name = r.plan.splitName;
      if (old) Backup.snapshot('vor-plan');
      prof.plan = r.plan; st.profile = prof; registerCustom(); normalizePlans(); locSync(); activatePlan(prof.plan.id);
      Store.saveProfile(true); st.ov = null; st.tab = 'heute'; render(); toast(old ? 'Neuer Plan aktiv – der alte bleibt unter „Pläne“' : 'Plan gespeichert. Viel Erfolg!');
    },
    resultOwn() {
      const r = st.ov; const prof = r.prof; st.profile = prof; registerCustom(); locSync();
      const np = emptyPlan('Mein Plan', 3); prof.plan = np; normalizePlans(); activatePlan(np.id);
      Store.saveProfile(true); st.ov = null; st.tab = 'plan'; render(); toast('Leerer Plan angelegt: füge jedem Tag Übungen hinzu');
    },
    plans() { openSheet({ type: 'plans' }); },
    planOpen(t) { openSheet({ type: 'planMenu', id: t.dataset.id || P().planId }); },
    planGo(t) { if (st.active && t.dataset.id !== P().planId) { openSheet({ type: 'planMenu', id: t.dataset.id }); return; } activatePlan(t.dataset.id); closeSheet(); st.tab = 'plan'; render(); window.scrollTo(0, 0); },
    planAct(t) {
      if (st.active) { toast('Erst das laufende Training beenden'); return; }
      if (activatePlan(t.dataset.id)) { closeSheet(); render(); toast('Plan aktiv: ' + plan().name); }
    },
    planDup(t) { const src = (P().plans || []).find(x => x.id === t.dataset.id); if (!src) return; const np = clone(src); np.id = 'p' + uid(); np.name = (src.name || 'Plan') + ' (Kopie)'; np.custom = true; np.edited = false; np.created = new Date().toISOString(); np.next = 0; lockAll(np); addPlan(np, false); openSheet({ type: 'plans' }); toast('Kopie angelegt'); },
    planDel() { st.sheet.confirm = true; renderSheet(); },
    async planDelYes(t) {
      const pr = P(); if ((pr.plans || []).length < 2) return; const id = t.dataset.id;
      if (st.active && pr.planId === id) { toast('Erst das laufende Training beenden'); return; }
      await Backup.snapshot('vor-planloeschen');
      pr.plans = pr.plans.filter(x => x.id !== id);
      for (const k in pr.planBy || {}) if (pr.planBy[k] === id) delete pr.planBy[k];
      if (pr.planId === id) { const l = curLoc(); pr.plan = pr.plans.find(x => x.place === l) || pr.plans.find(x => !x.place) || pr.plans[0]; pr.planId = pr.plan.id; st.homeDay = null; }
      Store.saveProfile(true); openSheet({ type: 'plans' }); render(); toast('Plan gelöscht');
    },
    planNewAt(t) { switchLoc(t.dataset.l); render(); A.planNew(); },
    planNew() { openSheet({ type: 'planNew', n: 0, name: '' }); },
    spN(t) { const s = st.sheet; s.n = +t.dataset.n; const base = ['', 'Mein Training', 'Zweier-Split', 'Dreier-Split'][s.n]; const has = new Set((P().plans || []).map(x => x.name)); let nm = base, k = 2; while (s.n && has.has(nm)) nm = base + ' ' + k++; s.name = nm; renderSheet(); },
    spBuild() {
      const s = st.sheet, loc = curLoc(); const known = new Set(st.workouts.flatMap(w => w.exercises.map(e => e.exId)));
      let np = null; try { np = E.buildSplit(P(), loc, s.n, { goal: (plan() || {}).goal, known }); } catch (e) { np = null; }
      if (!np || np.days.some(d => !d.slots.length)) { toast('Dafür fehlen passende Übungen – prüfe deine Geräte im Fragebogen'); return; }
      Object.assign(np, { id: 'p' + uid(), name: (s.name || '').trim() || spKind({ sp: s.n }), custom: true, sp: s.n, split: 'custom', splitName: spKind({ sp: s.n }), created: new Date().toISOString() });
      if (locs().length > 1) np.place = loc; if (E.timeCap(P())) np.capMin = E.timeCap(P());
      st.draft = np; st.planDay = null; st.planSee = null; closeSheet(); st.tab = st.trainSeg = 'plan'; render(); window.scrollTo(0, 0);
    },
    spOwn() {
      const s = st.sheet, loc = curLoc(); const np = emptyPlan((s.name || '').trim() || spKind({ sp: s.n }), s.n); np.sp = s.n; np.splitName = spKind({ sp: s.n }); np.days.forEach((d, i) => { d.off = false; d.name = 'Training ' + 'ABC'[i]; });
      addPlan(np, false); st.planSee = np.id; st.draft = null; st.planDay = null; closeSheet(); st.tab = st.trainSeg = 'plan'; render(); window.scrollTo(0, 0); toast('Angelegt – füge jetzt deine Übungen hinzu');
    },
    spOpen(t) { st.planSee = t.dataset.id; st.planDay = null; render(); window.scrollTo(0, 0); },
    spBack() { if (st.draft) { openSheet({ type: 'spDrop' }); return; } st.planSee = null; render(); window.scrollTo(0, 0); },
    spDrop() { openSheet({ type: 'spDrop' }); },
    spDropYes() { st.draft = null; closeSheet(); render(); window.scrollTo(0, 0); },
    spSave(t) {
      const x = st.draft; if (!x) return; if (x.days.some(d => !d.slots.length)) { closeSheet(); toast('Ein Training ist noch leer – füge erst eine Übung hinzu'); return; }
      Backup.snapshot('vor-split'); const act = t.dataset.act && !st.active; st.draft = null; addPlan(x, !!act); st.planSee = x.id; closeSheet(); render(); window.scrollTo(0, 0);
      toast(act ? x.name + ' ist aktiv' : t.dataset.act ? 'Gespeichert – aktivieren kannst du nach dem Training' : 'Gespeichert');
    },
    spAct(t) { if (st.active) { toast('Erst das laufende Training beenden'); return; } const x = spCur(); if (!x) return; if (x.days.some(d => !d.off && !d.slots.some(q => q.ex[spLoc(x)]))) { toast('Ein Training ist noch leer – füge erst Übungen hinzu'); return; } if (activatePlan(t.dataset.id)) { render(); toast(plan().name + ' ist aktiv'); } },
    spStart(t) {
      if (st.active) { openWorkout(); return; } const x = spCur(); if (!x || st.draft) return; const cur = actPlanId();
      if (x.id !== P().planId) { activatePlan(x.id); if (cur !== x.id) P().planBack = cur; Store.saveProfile(true); }
      A.startWorkout({ dataset: { d: t.dataset.d, l: spLoc(x) } });
    },
    planSel(t) { st.planSel = t.dataset.id; render(); },
    spFold(t) { st.spOpen = Object.assign({}, st.spOpen, { [t.dataset.id]: !(st.spOpen || {})[t.dataset.id] }); render(); },
    spEx(t) { openSheet({ type: 'spEx', d: +t.dataset.d, s: +t.dataset.s }); },
    spName(t) { openSheet({ type: 'spName', d: +t.dataset.d }); },
    spNameOk() { closeSheet(); render(); },
    spSets(t) { const s = st.sheet, x = spCur(), sl = x.days[s.d].slots[s.s]; sl.sets = Math.max(2, Math.min(10, (sl.sets || 3) + +t.dataset.v)); spSaved(x); renderSheet(); render(); },
    spSwap(t) { const s = st.sheet; spPut(s.d, s.s, t.dataset.id); },
    spDel() { const s = st.sheet, x = spCur(), d = x.days[s.d], loc = spLoc(x), sl = d.slots[s.s]; if (st.draft !== x) Backup.snapshot('vor-uebung'); delete sl.ex[loc]; if (!Object.values(sl.ex).some(Boolean)) d.slots.splice(s.s, 1); spSaved(x); closeSheet(); render(); toast('Übung entfernt'); },
    planNewOld() { openSheet({ type: 'planNewOld', n: 3, split: 'fb', name: 'Eigener Plan ' + (((P().plans || []).filter(x => x.custom).length) + 1) }); },
    pnN(t) { st.sheet.n = +t.dataset.n; renderSheet(); },
    pnSplit(t) { st.sheet.split = t.dataset.k; renderSheet(); },
    pnCreate(t) {
      const s = st.sheet; const kind = t.dataset.k; const name = (s.name || '').trim() || 'Eigener Plan'; let np;
      if (kind === 'empty') np = emptyPlan(name, s.n);
      else if (kind === 'tpl') {
        const prof = clone(P()); prof.answers = Object.assign({}, prof.answers, { split: s.split, days: String(s.n) }, locs().length > 1 ? { location: curLoc() } : {});
        np = lockAll(E.buildPlan(prof)); np.id = 'p' + uid(); np.custom = true; np.name = name; np.next = 0; np.meso = { start: E.todayISO(), len: 5 };
      } else { np = lockAll(clone(plan())); np.id = 'p' + uid(); np.custom = true; np.edited = false; np.name = name; np.next = 0; np.created = new Date().toISOString(); }
      if (locs().length > 1) onlyLoc(np, curLoc());
      if (st.active) { addPlan(np, false); toast('Plan angelegt – aktivieren kannst du ihn nach dem Training'); closeSheet(); render(); return; }
      addPlan(np, true); closeSheet(); st.tab = 'plan'; render(); window.scrollTo(0, 0); toast('Plan angelegt und aktiv' + (np.place ? ' (' + LOCN[np.place] + ')' : ''));
    },
    dayEdit(t) { openSheet({ type: 'dayEdit', d: +t.dataset.d }); },
    dayAdd() {
      const p = plan(); const used = new Set(p.days.map(d => d.name)); let k = 0; while (used.has('Tag ' + 'ABCDEFGHIJ'[k]) && k < 9) k++;
      keepNext(p => p.days.push({ id: 'd' + uid(), key: 'C', name: 'Tag ' + 'ABCDEFGHIJ'[k], focus: 'full', slots: [] }));
      st.planSee = p.id; st.planDay = null; render(); openSheet({ type: 'dayEdit', d: p.days.length - 1, fresh: true });
    },
    dayMove(t) { const s = st.sheet; const j = s.d + +t.dataset.dir; const p = plan(); if (j < 0 || j >= p.days.length) return; keepNext(p => { [p.days[s.d], p.days[j]] = [p.days[j], p.days[s.d]]; }); s.d = j; renderSheet(); render(); },
    dayDup() { const s = st.sheet; const p = plan(); const nd = clone(p.days[s.d]); nd.id = 'd' + uid(); nd.name += ' (Kopie)'; for (const sl of nd.slots) { sl.id = 's' + uid(); delete sl.ss; } keepNext(p => p.days.splice(s.d + 1, 0, nd)); closeSheet(); render(); toast('Tag kopiert'); },
    dayDel() { st.sheet.confirm = true; renderSheet(); },
    dayDelYes() { const s = st.sheet; if (plan().days.length < 2) return; keepNext(p => p.days.splice(s.d, 1)); closeSheet(); render(); toast('Tag gelöscht'); },
    exRR(t) { // 4.54: Wdh.-Bereich der Übung ändern – nur im Reiter „Übungen“ (exInfo)
      const ex = getEx(t.dataset.id); if (!ex || st.ov) return; const m = P().exRR = P().exRR || {};
      if (t.dataset.k === 'std') m[ex.id] = 'std';
      else { const i = t.dataset.k === 'lo' ? 0 : 1, s = rrStep(ex), [mn, mx] = rrLim(ex), gap = s === 5 ? 5 : 2; const rr = rrOf(ex).slice();
        rr[i] = i ? Math.max(mn + gap, Math.min(mx, rr[1] + +t.dataset.d)) : Math.max(mn, Math.min(mx - gap, rr[0] + +t.dataset.d)); if (rr[1] - rr[0] < gap) { if (i) rr[0] = rr[1] - gap; else rr[1] = rr[0] + gap; } m[ex.id] = rr; }
      exCache.clear(); Store.saveProfile(); renderSheet();
    },
    slotStep(t) {
      const s = st.sheet; const sl = plan().days[s.d].slots[s.s]; const k = t.dataset.k; const d = +t.dataset.d;
      if (k === 'sets') sl.sets = Math.max(2, Math.min(10, (sl.sets || 3) + d)); // 4.11.1: mindestens 2
      else if (k === 'rest') sl.rest = Math.max(15, Math.min(600, (sl.rest || 90) + d));
      touchPlan(); Store.saveProfile(); renderSheet(); render();
    },
    slotRole(t) {
      const s = st.sheet; const sl = plan().days[s.d].slots[s.s]; const r = t.dataset.r; if (sl.r === r) return; const goal = plan().goal;
      if (sl.rest === E.defaultRest(sl.r, goal)) sl.rest = E.defaultRest(r, goal);
      sl.r = r; sl.rr = (E.goalRanges(goal) || {})[r] || null; touchPlan(); Store.saveProfile(); renderSheet(); render();
    },
    homeLoc(t) { switchLoc(t.dataset.l); render(); },
    homeDay(t) { st.homeDay = +t.dataset.i; if (st.sheet && st.sheet.type === 'hints') st.sheet = null; render(); window.scrollTo(0, 0); },
    fixDay(t) { const p = plan(); if (t.dataset.id) p.fixedDay = t.dataset.id; else delete p.fixedDay; st.homeDay = null; Store.saveProfile(); renderSheet(); render(); toast(t.dataset.id ? 'Feste Einheit: ' + (p.days.find(d => d.id === t.dataset.id) || {}).name : 'Einheiten wieder abwechselnd'); },
    pickDay(t) { const i = +t.dataset.i; st.homeDay = i === nextDayIdx() ? null : i; closeSheet(); render(); window.scrollTo(0, 0); },
    dayPick() { openSheet({ type: 'dayPick' }); },
    planTools() { openSheet({ type: 'planTools' }); },
    cycleSheet() { openSheet({ type: 'cycleSheet' }); },
    dayOpen(t) { const d = plan().days[+t.dataset.d]; if (!d) return; st.planDay = d.id; if (st.planSee !== P().planId) st.planSee = null; FW.fetchReadiness(); render(); window.scrollTo(0, 0); },
    dayBack() { st.planDay = null; render(); window.scrollTo(0, 0); },
    dayAuto(t) { const p = plan(); const d = p.days[+t.dataset.d]; if (!d) return; const L = p.learn = p.learn || {};
      if (t.checked) { L.auto = true; delete d.noAuto; } else d.noAuto = true; Store.saveProfile(); render(); toast(t.checked ? 'Einheit passt sich jede Woche an' : 'Automatik für diese Einheit aus'); },
    balanceDay(t) { const p = plan(); const di = +t.dataset.d; const d = p.days[di]; if (!d) return; const loc = p.place || st.planLoc || defLoc();
      const { tU } = dayTargets(p, di, loc); const cp = clone(d); const tmp = Object.assign({}, p, { days: [cp], sp: 0 }); // sp 0: tU gilt schon je Training
      const ch = E.balancePlan(tmp, P(), tU, 1); openSheet({ type: 'balanceInfo', ch, preview: ch.length ? true : null, dayPreview: { id: d.id, slots: cp.slots } }); },
    dayOnOff(t) { const p = plan(); const d = p.days[+t.dataset.d]; if (!d) return; if (t.dataset.v && (t.dataset.v === 'off') === !!d.off) return; if (!d.off && p.days.filter(x => !x.off).length < 2) { toast('Ein Tag muss aktiv bleiben'); return; }
      Backup.snapshot('vor-tage'); for (const x of p.days) if (!('off' in x)) x.off = false; d.off = !d.off; if (d.off && p.fixedDay === d.id) delete p.fixedDay; st.homeDay = null; touchPlan(); Store.saveProfile(); if (st.sheet) renderSheet(); render(); toast(d.off ? d.name + ' ausgeschaltet' : d.name + ' kommt wieder dran'); },
    dayToggle(t) { const p = plan(); const di = +t.dataset.d; const d = p.days[di]; st.planOpen = st.planOpen || {}; const cur = st.planOpen[d.id] ?? (di === nextDayIdx()); st.planOpen[d.id] = !cur; render(); },
    planLoc(t) { switchLoc(t.dataset.l); render(); },
    planSplit(t) { if (st.active) { toast('Erst das laufende Training beenden'); return; } splitPlan(t.dataset.id || P().planId).then(() => { closeSheet(); render(); toast('Aufgeteilt: je ein Plan für Zuhause und Studio'); }); },
    splitLater() { P().seen = Object.assign({}, P().seen, { splitAsk: true }); Store.saveProfile(); render(); },
    planPlace(t) { const x = (P().plans || []).find(y => y.id === st.sheet.id); if (!x) return; const l = t.dataset.l;
      if (l === 'both') { delete x.place; x.locs = locs(); } else { x.place = l; x.locs = [l]; }
      Store.saveProfile(true); if (x.id === P().planId) switchLoc(curLoc()); renderSheet(); render(); },
    startWorkout(t) { st.sheet = null; renderSheet(); if (st.active) { openWorkout(); return; }
      const d0 = plan().days[+t.dataset.d]; if (!d0 || !d0.slots.some(s => s.ex[t.dataset.l])) { st.tab = 'plan'; render(); toast('Füge diesem Tag zuerst Übungen hinzu'); return; }
      try { askTriceps(plan(), +t.dataset.d, t.dataset.l); } catch (e) { } try { askKelso(plan(), +t.dataset.d, t.dataset.l); } catch (e) { }
      const time = { type: 'time', d: +t.dataset.d, l: t.dataset.l, acc: adjMode() === 'confirm' ? new Set() : null };
      const pre = PRE_ON && !preToday() && !document.querySelector('.tour') ? preSheet(time) : null; FW.fetchReadiness(!!pre); openSheet(pre || time); },
    preOpen() { const s = preSheet(st.sheet, true); if (s) openSheet(s); },
    preSet(t) { const s = st.sheet, k = t.dataset.k, v = k === 'feel' || k === 'hurt' ? +t.dataset.v : t.dataset.v; s[k] = s[k] === v ? null : v; if (k === 'so') s.where = {}; if (k === 'xs') s.whereX = {}; if (k === 'so' || k === 'xs') s.pick = null; if (k === 'hurt') s.pain = {}; s.err = ''; renderSheet(); },
    // „3+ Tage“: nur an/aus. Sonst öffnet der Muskel die fünf Stufen (preLv), noch mal dieselbe Stufe = wieder weg
    preWhere(t) { const s = st.sheet, k = t.dataset.k, f = t.dataset.f || 'where'; if (f === 'where' && s.so === 'long') { if (s.where[k]) delete s.where[k]; else s.where[k] = 3; } else s.pick = s.pick === f + ':' + k ? null : f + ':' + k; s.err = ''; renderSheet(); },
    preLv(t) { const s = st.sheet, [f, k] = (s.pick || '').split(':'), v = +t.dataset.v; if (!k) return; if (s[f][k] === v) delete s[f][k]; else s[f][k] = v; s.err = ''; renderSheet(); },
    prePain(t) { const s = st.sheet, v = +t.dataset.v; if (s.pain[t.dataset.k] === v) delete s.pain[t.dataset.k]; else s.pain[t.dataset.k] = v; s.err = ''; renderSheet(); },
    preSkip() { const b = st.sheet.back; if (!preToday()) { P().pre = Object.assign({}, P().pre, { [E.todayISO()]: { t: Date.now(), skip: true } }); Store.saveProfile(true); } if (b) openSheet(b); else closeSheet(); },
    preSave() {
      const s = st.sheet; if (!s.feel && !s.so && !s.vol && s.hurt == null && !s.xs) { A.preSkip(); return; }
      if ((s.so === 'long' || s.so === 'now') && !Object.keys(s.where).length) { s.err = s.so === 'now' ? 'Wähle beim Muskelkater noch Muskel und Stärke.' : 'Tippe noch an, wo der Muskelkater war.'; renderSheet(); return; }
      if (s.xs === 'yes' && !Object.keys(s.whereX).length) { s.err = 'Wähle beim anderen Muskelkater noch Muskel und Stärke.'; renderSheet(); return; }
      if (s.hurt && !Object.keys(s.pain).length) { s.err = 'Tippe noch an, wo es weh tut.'; renderSheet(); return; }
      const d = E.todayISO(), w = s.wid && st.workouts.find(x => x.id === s.wid), old = preToday() || {}; const c = { t: Date.now(), d };
      { const r = preRaw(); if (!s.mc && r && r.checkin && !old.wait && (!old.sent || fwNewer(old, r))) { s.mc = true; s.hurt = null; s.pain = {}; if (r.feel && r.feel !== [0, 1, 1, 2, 3, 3][s.feel || 0]) s.feel = null; } } // 4.56.1: inzwischen steht in Formwerk ein (neuerer) Morgen-Check – der bleibt
      if (w) { c.wid = w.id; c.wd = w.date; } if (s.feel) { c.feel5 = s.feel; c.feel = [0, 1, 1, 2, 3, 3][s.feel]; } if (s.so) { c.so = s.so; if (Object.keys(s.where).length) c.where = s.where; } if (s.vol) c.vol = s.vol; if (s.hurt != null) c.pain = s.pain;
      const raw = preRaw(), srt = o => JSON.stringify(Object.entries(o || {}).sort()); if (s.xs) { c.x = s.whereX; if (!(raw && raw.xDay && srt(raw.soreX) === srt(c.x))) c.xw = true; }
      // an Formwerk nur, wenn dort heute noch nichts steht und Muskelkater UND Schmerz beantwortet sind (sonst stünde dort fälschlich „keiner“)
      const send = !s.mc && (FW.configured() || ownCheck()) && !!c.so && !!c.pain; if (send) { c.wait = c.q = true; if (old.sent || old.re) { c.re = true; c.fw = old.fw; } } else if (old.sent && !s.mc) c.wait = true;
      const min = E.todayISO(new Date(Date.now() - 400 * 864e5)), all = Object.assign({}, P().pre, { [d]: c }); for (const k in all) if (k < min) delete all[k]; P().pre = all; Store.saveProfile(true);
      preSend();
      const b = s.back; if (b) { b.acc = adjMode() === 'confirm' ? new Set() : null; openSheet(b); } else closeSheet(); render();
    },
    rateW(t) { const w = st.summary; if (!w) return; w.rating = +t.dataset.r; Store.saveWorkout(w); renderSheet(); },
    chartPick(t) { st.chartEx = t.dataset.id; render(); },
    tfPick(t) { st.sheet[t.dataset.k] = +t.dataset.v; renderSheet(); },
    swAns(t) { const s = st.sheet; const id = t.dataset.id, yes = t.dataset.v === 'yes'; if (/^add:/.test(id)) s.sg = Object.assign({}, s.sg, { [id]: yes }); else s.sw = Object.assign({}, s.sw, { [id]: yes }); renderSheet(); },
    tfGo() { const s = st.sheet; const X = startCalc(s); if (X.open) { toast('Bitte erst alle Fragen zu deinen Übungen beantworten'); const q = document.querySelector('[data-a="swAns"], [data-a="pmSet"]'); if (q) q.scrollIntoView({ block: 'center' }); return; }
      const asked = X.swaps.filter(x => x.learn); if (asked.length) { const pr = P(); Backup.snapshot('vor-tausch');
        for (const x of asked) { const q = x.learn; const sl = plan().days[s.d].slots.find(z => z.id === q.slotId); pr.swapAsk = (pr.swapAsk || []).filter(z => z !== q);
          if (!sl) continue; if (x.yes) { sl.ex[q.loc] = q.to; sl.why = Object.assign({}, sl.why, { [q.loc]: ['Von dir bestätigt: Tausch'] }); sl.locked = Object.assign({}, sl.locked, { [q.loc]: true }); noAgain(q, q.from); touchPlan(); } else pr.swapNo = Object.assign({}, pr.swapNo, { [swapKey(q)]: q.to });
          try { decLog('tausch', 'Übung ' + (getEx(q.from) || {}).name, (getEx(q.from) || {}).name, x.yes ? (getEx(q.to) || {}).name : 'behalten', 'Von dir entschieden', { exs: [q.from, q.to] }); } catch (e) { } }
        Store.saveProfile(); }
      const exA = X.swaps.filter(x => x.exAsk); const no = X.swaps.filter(x => x.sug && !x.yes);
      if (exA.length || no.length) { const pr = P(); Backup.snapshot('vor-uebung');
        for (const x of exA) { const q = x.exAsk; const d = plan().days[s.d]; pr.exAsk = (pr.exAsk || []).filter(z => z !== q); const nm = (getEx(q.exId) || {}).name;
          if (!x.yes) pr.exNo = Object.assign({}, pr.exNo, { [exKey(q)]: E.todayISO() });
          else { if (q.kind === 'add') d.slots.push(q.slot); else { noAgain(q, q.exId); const sl = d.slots.find(z => z.id === q.slotId); if (sl) { delete sl.ex[q.loc]; if (!Object.values(sl.ex).some(Boolean)) d.slots = d.slots.filter(z => z !== sl); } } touchPlan(); }
          try { decLog(q.kind === 'add' ? 'plan-neu' : 'plan-weg', 'Übung ' + nm, q.kind === 'add' ? '–' : nm, x.yes ? (q.kind === 'add' ? nm : 'gestrichen') : (q.kind === 'add' ? 'nicht dazu' : 'behalten'), 'Von dir entschieden', { exs: [q.exId] }); } catch (e) { } }
        // 4.61: ein Nein gilt 14 Tage, das zweite 28, ab dem dritten 12 Wochen (vorher kam dieselbe Frage endlos alle 14 Tage)
        for (const x of no) { const k = x.sug.add.m + '@' + plan().id, c = ((pr.addNoN || {})[k] || 0) + 1; pr.addNoN = Object.assign({}, pr.addNoN, { [k]: c }); pr.addNo = Object.assign({}, pr.addNo, { [k]: E.todayISO(new Date(Date.now() + (c > 2 ? 84 : 14 * c) * 864e5)) }); }
        Store.saveProfile(); }
      closeSheet(); try { recLogAdd(X, s); } catch (e) { }
      startWorkout(s.d, s.l, X.delta, { quick: X.quick, day: X.day, adj: Object.assign({}, X.A ? X.A.adj : { any: false, removed: [], noUp: false }, X.reSoft ? { noUp: true } : {}), reentry: !!X.reentry, rd: X.A ? X.A.rd : {}, line: X.A ? X.A.line : '', counts: true, items: X.items, timeOut: X.timeOut, left: X.left, min: X.time.total, notes: X.notes }); },
    setDelta(t) { const s = st.sheet; s.dm = Object.assign({}, s.dm); s.dm[t.dataset.id] = (s.dm[t.dataset.id] || 0) + +t.dataset.d; renderSheet(); },
    sgTog(t) { const s = st.sheet; const id = t.dataset.id; const cur = startCalc(s).sgOn(id); s.sg = Object.assign({}, s.sg, { [id]: !cur }); renderSheet(); },
    accTog(t) { const a = st.sheet.acc; if (!a) return; const id = t.dataset.id; if (a.has(id)) a.delete(id); else a.add(id); renderSheet(); },
    pmSet(t) { const s = st.sheet; const id = t.dataset.id, v = t.dataset.v; s.pm = Object.assign({}, s.pm, { [id]: v });
      if (s.acc) { for (const k of ['swap:' + id, 'pain1:' + id, 'pain1:' + id + ':w']) s.acc.delete(k); if (v === 'swap') s.acc.add('swap:' + id); if (v === 'light') { s.acc.add('pain1:' + id); s.acc.add('pain1:' + id + ':w'); } }
      renderSheet(); },
    qckOpen() { const back = st.sheet, c = (ownCheck() && (P().checks || {})[E.todayISO()]) || {}; openSheet({ type: 'qck', back, feel: c.feel || null, alc: !!c.alc, sick: !!c.sick, pain: Object.assign({}, c.pain), sore: Object.assign({}, c.sore) }); },
    qckSore(t) { const s = st.sheet, k = t.dataset.k, n = { 0: 1, 1: 3, 3: 4, 4: 0 }[s.sore[k] || 0]; if (n) s.sore[k] = n; else delete s.sore[k]; renderSheet(); },
    qckSick() { st.sheet.sick = !st.sheet.sick; renderSheet(); },
    qckFeel(t) { const s = st.sheet; s.feel = s.feel === +t.dataset.v ? null : +t.dataset.v; renderSheet(); },
    qckPain(t) { const s = st.sheet; const v = +t.dataset.v; if (v) s.pain[t.dataset.k] = v; else delete s.pain[t.dataset.k]; renderSheet(); },
    qckAlc() { st.sheet.alc = !st.sheet.alc; renderSheet(); },
    async qckSave() { const s = st.sheet; s.busy = true; renderSheet();
      try { await FW.quickCheck(ownCheck() ? { feel: s.feel || null, alc: s.alc, sick: s.sick, pain: s.pain, sore: s.sore } : { feel: s.feel || null, alc: s.alc, pain: s.pain, sore: {} }); toast(ownCheck() ? 'Gespeichert' : 'Morgen-Check gespeichert'); const b = s.back; st.sheet = null; if (b) { b.acc = adjMode() === 'confirm' ? new Set() : null; openSheet(b); } else closeSheet(); render(); }
      catch (e) { s.busy = false; s.err = e.message; renderSheet(); } },
    trainer() { openSheet({ type: 'trainer', items: null }); FW.inbox().then(it => { if (st.sheet && st.sheet.type === 'trainer') { st.sheet.items = it; renderSheet(); } }); },
    async trainerSend() { const ta = $('#trainerTxt'); const txt = ta ? ta.value.trim() : ''; if (!txt) return; const s = st.sheet; s.busy = true; renderSheet();
      try { const j = await FW.inboxSend(txt); s.items = (j && j.items) || s.items; s.busy = false; s.sent = true; renderSheet(); toast('An deinen Trainer geschickt'); } catch (e) { s.busy = false; s.err = e.message; renderSheet(); } },
    accAll() { const s = st.sheet; const A = dayAdjust(s.d, s.l, null); if (A) s.acc = new Set(A.adj.changes.map(c => c.id)); renderSheet(); },
    tfMode(t) { st.sheet.mode = t.dataset.k; renderSheet(); },
    timePick(t) { const d = st.sheet.d, l = st.sheet.l; closeSheet(); startWorkout(d, l, +t.dataset.delta); },
    freeWorkout() { if (st.active) { openWorkout(); return; } st.active = { id: uid(), dayIdx: null, name: 'Freies Training', easy: pauseEasy(st.homeLoc || defLoc()) || undefined, loc: st.homeLoc || defLoc(), start: Date.now(), bw: E.bodyweight(P()), exercises: [], cur: 0 }; Store.saveActive(true); openWorkout(); openSheet({ type: 'pick', mode: 'workout', q: '' }); },
    resume() { openWorkout(); },
    wMin() { st.ov = null; keepAwake(false); render(); },
    nextOpen() { const a = st.active; if (!a) return; a.pin = false; a.cur = null; Store.saveActive(); renderOverlay(); renderRest(); },
    focusEx(t) { st.active.cur = +t.dataset.i; st.active.pin = true; Store.saveActive(); renderOverlay(); renderRest(); }, // 3.27.1: Seite springt nicht nach oben
    toFocus() { toFocus(); },
    undoSet() {
      const u = st.undo; const a = st.active; if (!u || !a) return;
      const e = a.exercises.find(x => x.key === u.key); if (!e) return;
      const i = e.sets.findIndex(s => s.t === u.t); if (i < 0) return;
      e.sets.splice(i, 1); e.draft = u.draft; if (st.sheet && st.sheet.type === 'editSet') closeSheet(); a.cur = u.cur != null ? u.cur : a.exercises.indexOf(e); st.rest = null; st.undo = null; liveSend();
      Store.saveActive(); toast('Satz zurückgenommen'); render();
    },
    exLater(t) {
      const a = st.active; const i = +t.dataset.i; const e = a.exercises[i];
      const move = e.ss ? a.exercises.filter(x => x.ss === e.ss) : [e];
      a.exercises = a.exercises.filter(x => !move.includes(x)).concat(move);
      const k = a.exercises.findIndex(x => !move.includes(x) && !exState(x).finished); a.cur = k >= 0 ? k : a.exercises.indexOf(move[0]);
      Store.saveActive(); closeSheet(); render(); toast(getEx(e.exId).name + ' kommt später dran');
    },
    sportDay(t) { const p = P(); const k = +t.dataset.k; const s = new Set(p.sportDays || []); s.has(k) ? s.delete(k) : s.add(k); p.sportDays = [...s].sort(); Store.saveProfile(); renderSheet(); },
    bkLater() { st.bkLater = true; render(); },
    recompYes() { const p = P(); p.answers.goal = 'recomp'; plan().goal = 'recomp'; p.seen = Object.assign({}, p.seen, { recomp: true }); Store.saveProfile(true); render(); toast('Ziel: Fett weg & Muskeln aufbauen'); },
    recompNo() { P().seen = Object.assign({}, P().seen, { recomp: true }); Store.saveProfile(); render(); },
    dlYes() { decLog('deload-start', 'Deload', 'Normale Woche', 'Deload-Woche (−40 % Sätze)', st.dlWhy || 'Auf deinen Wunsch', { exs: decMainIds(), expect: 'Leistung steigt danach wieder' }); plan().deloadUntil = E.todayISO(new Date(Date.now() + 7 * 864e5)); P().dlAsk = E.todayISO(); Store.saveProfile(true); render(); toast('Deload-Woche läuft bis ' + dateDE(plan().deloadUntil)); },
    dlNo() { P().dlAsk = E.todayISO(); Store.saveProfile(); render(); },
    mesoLen(t) { const p = plan(); p.meso = Object.assign({ start: E.todayISO() }, p.meso, { len: +t.dataset.n }); Store.saveProfile(); render(); },
    async backups() {
      openSheet({ type: 'backups', items: null, warn: !!st.corrupt });
      const items = await Backup.list(); let est = null, persisted = false;
      try { est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false; } catch (e) { }
      if (st.sheet && st.sheet.type === 'backups') { Object.assign(st.sheet, { items, est, persisted }); renderSheet(); }
    },
    bkRestore(t) { st.sheet.confirm = +t.dataset.id; renderSheet(); },
    async bkRestoreYes(t) {
      await locked(async inTime => {
      const x = await inTime(Backup.get(+t.dataset.id)); if (!x) { toast('Sicherung nicht gefunden'); return; }
      await inTime(Backup.snapshot('vor-restore')); replaceAll(x); st.corrupt = false;
      closeSheet(); st.ov = null; render(); toast('Sicherung wiederhergestellt: ' + (x.workouts || []).length + ' Trainings'); });
    },
    async bkFile(t) { const x = await Backup.get(+t.dataset.id); if (x) exportData(x); },
    async impMerge() { const d = st.sheet.d; await locked(async inTime => { await inTime(Backup.snapshot('vor-import')); const n = mergeImport(d); closeSheet(); render(); toast('Backup importiert: ' + n + ' neue Trainings'); }); },
    impReplace() { st.sheet.confirm = true; renderSheet(); },
    async impReplaceYes() { const d = st.sheet.d; await locked(async inTime => { await inTime(Backup.snapshot('vor-import')); replaceAll(d); closeSheet(); st.ov = null; render(); toast('Backup übernommen: ' + (d.workouts || []).length + ' Trainings'); }); },
    staleGo() { closeSheet(); openWorkout(); },
    staleSave() { const a = st.active; closeSheet(); finishWorkout(true, lastSetTs(a) + 60e3); },
    staleDrop() { st.sheet.confirm = true; renderSheet(); },
    staleDropYes() { closeSheet(); finishWorkout(false); },
    doneSet(t) {
      const i = +t.dataset.i; const entry = st.active.exercises[i]; const ex = getEx(entry.exId); const S = exState(entry);
      const d = entry.draft || {};
      const nw = newLoad(entry);
      const vals = { w: nw ? undefined : d.w ?? S.rec.w, reps: d.reps ?? S.rec.reps, sec: d.sec ?? S.rec.sec };
      if (ex.kind === 'int') { commitSet(i, vals, 2); return; }
      if (st.rest) { st.rest = null; renderRest(); liveSend(); }
      if (settings().quick && !nw) { commitSet(i, vals, S.rec.rir); return; } // Schnell abhaken: Ziel-Reserve übernehmen
      openSheet({ type: 'rir', i, vals });
    },
    rirStep(t) { const s = st.sheet; const f = t.dataset.f; s.vals[f] = setVal(f, (s.vals[f] || 0) + +t.dataset.d); const inp = $('#rs-' + f); if (inp) inp.value = fmt(s.vals[f]); },
    rirPick(t) { const s = st.sheet; commitSet(s.i, s.vals, +t.dataset.r); },
    editSet(t) { openSheet({ type: 'editSet', i: +t.dataset.i, s: +t.dataset.s }); },
    delSet() { st.sheet.confirm = true; renderSheet(); },
    delSetYes() { const s = st.sheet; const entry = st.active.exercises[s.i]; const doneSets = entry.sets.filter(x => x.done); const target = doneSets[s.s]; entry.sets = entry.sets.filter(x => x !== target); Store.saveActive(); closeSheet(); render(); },
    setPlus(t) { const e = st.active.exercises[+t.dataset.i]; if (e.cut > 0) e.cut -= 1; if (e.cutAll) { e.cutAll = false; e.cut = 0; } if (e.closed) { e.closed = false; const S0 = exState(e); e.extra = (e.extra || 0) + S0.done.length - S0.planned; } { const S1 = exState(e); if (S1.rec.stop && !e.ignoreStop) { e.ignoreStop = true; e.goBase = S1.done.length - (e.extra || 0); } } e.extra = (e.extra || 0) + 1; st.active.cur = +t.dataset.i; Store.saveActive(); renderOverlay(); },
    cutSet(t) { // 4.16 (Nutzerwunsch 21.12.): Zeit knapp – einen offenen Satz streichen, zählt nicht als „nicht geschafft“
      const i = +t.dataset.i; const e = st.active.exercises[i]; const S = exState(e); if (S.finished) return; const cut0 = e.cut || 0;
      if (S.planned - S.done.length <= 1 && !S.done.length) { e.cutAll = true; e.cut = (e.cut || 0) + S.planned; } else { e.extra = (e.extra || 0) - 1; e.cut = (e.cut || 0) + 1; }
      st.ev = (st.ev || 0) + 1; st.cutUndo = { i, cut0, all: !!e.cutAll && !S.done.length };
      if (exState(e).finished) { const a = st.active; a.cur = a.exercises.findIndex((x, k) => k > i && !exState(x).finished); if (a.cur < 0) a.cur = a.exercises.findIndex(x => !exState(x).finished); }
      Store.saveActive(); toast('1 Satz gestrichen (Zeit) – zählt nicht als „nicht geschafft“', 5000, { a: 'cutUndo', l: 'Rückgängig' }); closeSheet(); render();
    },
    cutUndo() {
      const u = st.cutUndo; if (!u || !st.active) return; const e = st.active.exercises[u.i]; if (!e) return; st.cutUndo = null;
      if (u.all) { e.cutAll = false; e.cut = u.cut0 || 0; } else { const n = u.n || 1; e.extra = (e.extra || 0) + n; e.cut = Math.max(0, (e.cut || 0) - n); }
      st.active.cur = u.i; st.ev = (st.ev || 0) + 1; Store.saveActive(); render();
    },
    rirNc() { const s = st.sheet; const S = exState(st.active.exercises[s.i]); commitSet(s.i, s.vals, S.rec.rir, true); }, // 4.16: „Nicht werten“
    finOpen(t) { st.active.openFail = t.dataset.v === 'fail'; Store.saveActive(); renderSheet(); },
    ignoreStop(t) { const e = st.active.exercises[+t.dataset.i], S = exState(e); e.ignoreStop = true; e.goBase = Math.max(e.presc.sets, S.done.length + 1 - (e.extra || 0)); st.active.cur = +t.dataset.i; if (st.rest) st.rest = Object.assign({}, st.rest, { label: 'Nächste: ' + S.ex.name }); Store.saveActive(); renderOverlay(); renderRest(); },
    switchEx(t) { doSwapWorkout(+t.dataset.i, t.dataset.id, false); },
    levelOpen(t) { openSheet({ type: 'level', i: +t.dataset.i }); },
    levelPick(t) { const i = st.sheet.i; closeSheet(); doSwapWorkout(i, t.dataset.id, false); },
    swapWorkout(t) { openSheet({ type: 'swapWorkout', i: +t.dataset.i, plan: false }); },
    swapDo(t) { doSwapWorkout(st.sheet.i, t.dataset.id, st.sheet.plan); },
    exMenu(t) { openSheet({ type: 'exMenu', i: +t.dataset.i }); },
    exRemove() { st.sheet.confirm = true; renderSheet(); },
    exRemoveYes(t) { const rm = st.active.exercises[+t.dataset.i]; if (!rm) { closeSheet(); return; } if (st.hold && (st.hold.key ? st.hold.key === rm.key : st.hold.i === +t.dataset.i)) st.hold = null; st.active.exercises.splice(+t.dataset.i, 1); st.active.cur = null; Store.saveActive(); closeSheet(); renderOverlay(); },
    holdStart(t) { const e = st.active.exercises[+t.dataset.i]; st.hold = { i: +t.dataset.i, key: e.key, start: Date.now(), name: getEx(e.exId).name }; st.rest = null; beep(880, 0.12); renderRest(); liveSend(); },
    holdStop() { const h = st.hold; if (!h) return; st.hold = null; const sec = Math.round((Date.now() - h.start) / 1000); const L = (st.active || {}).exercises || []; const at = h.key ? L.findIndex(x => x.key === h.key) : h.i; const e = L[at]; if (!e) { renderRest(); renderOverlay(); return; } /* 4.39: Übung über ihren Schlüssel finden – Verschieben/Entfernen ändert die Nummer */ e.draft = Object.assign({}, e.draft, { sec }); beep(660, 0.2); renderRest(); renderOverlay(); A.doneSet({ dataset: { i: at } }); },
    intStart(t) { const e = st.active.exercises[+t.dataset.i]; const S = exState(e); T.mode = 'interval'; T.iv = { work: S.presc.rr[0], rest: S.presc.rest || 20, rounds: S.planned - S.done.length }; T.ivRun = { start: Date.now() }; st.ov = null; st.tab = 'timer'; render(); toast('Intervall läuft. Danach im Training die Runden abhaken.'); },
    finishAsk() { openSheet({ type: 'finish' }); },
    finishSave() { finishWorkout(true); },
    finishAdopt() { const d = planDiff(st.active); if (d) d.apply(); finishWorkout(true); if (d) toast('Plan angepasst: ' + d.day.name); },
    finishDiscard() { st.sheet.confirm = true; renderSheet(); },
    finishDiscardYes() { finishWorkout(false); },
    exInfo(t) { openSheet({ type: 'exInfo', id: t.dataset.id }); },
    pickEx(t) { openSheet({ type: 'pick', mode: t.dataset.mode, d: t.dataset.d != null ? +t.dataset.d : null, s: t.dataset.s != null ? +t.dataset.s : null, i: t.dataset.i != null ? +t.dataset.i : null, q: '' }); setTimeout(() => { const q = $('#pickq'); if (q) q.focus(); }, 80); },
    pickAll(t) { st.sheet.all = t.checked; renderSheet(); },
    pickDo(t) { applyPick(st.sheet, t.dataset.id); },
    customFrom() {
      const s = st.sheet; let ret, base = null;
      if (s.type === 'swapWorkout') { ret = { mode: 'swapWorkout', i: s.i, plan: !!s.plan }; base = getEx(st.active.exercises[s.i].exId); }
      else { ret = { mode: s.mode, i: s.i, d: s.d, s: s.s }; if (s.mode === 'swapWorkout' && st.active) base = getEx(st.active.exercises[s.i].exId); if (s.mode === 'slot') base = getEx(plan().days[s.d].slots[s.s].ex[st.planLoc || defLoc()]); }
      const c = base ? { name: s.q || '', pat: base.pat, kind: base.kind === 'int' ? 'bw' : base.kind, prim: base.prim.slice(), eq: base.eq.slice(), lo: (base.rr || [8])[0], hi: (base.rr || [8, 12])[1], skill: base.skill } : null;
      openSheet(Object.assign({ type: 'custom', ret, base: base && base.name }, c ? { c } : {}));
      setTimeout(() => { const n = $('#cx-name'); if (n) n.focus(); }, 80);
    },
    cxUseBuiltin(t) { const r = st.sheet.ret; applyPick(r, t.dataset.id); },
    addToWorkout(t) { addToWorkout(t.dataset.id); },
    balanceApply() { const dp = st.sheet.dayPreview; if (dp) { const d = plan().days.find(x => x.id === dp.id); if (d) { Backup.snapshot('vor-ausgleich'); d.slots = dp.slots; touchPlan(); Store.saveProfile(true); } closeSheet(); render(); toast('Einheit ausbalanciert'); return; } const cp = st.sheet.preview; if (!cp) return; plan().days = cp.days; Store.saveProfile(true); closeSheet(); render(); toast('Plan ausbalanciert'); },
    volOk(t) { const pl = (P().plans || []).find(x => x.id === t.dataset.id); if (pl && pl.learn && pl.learn.last) { pl.learn.last.seen = true; Store.saveProfile(); } render(); },
    volWhy(t) { const pl = (P().plans || []).find(x => x.id === t.dataset.id); if (pl && pl.learn && pl.learn.last) pl.learn.last.seen = true; if (pl && pl.id !== P().planId) activatePlan(pl.id); Store.saveProfile(); st.tab = 'plan'; st.planDay = (plan().days[nextDayIdx()] || plan().days[0] || {}).id || null; render(); setTimeout(() => { const c = $('#volCard'); if (c) c.scrollIntoView({ behavior: 'smooth' }); }, 60); },
    volAccept(t) { const pl = (P().plans || []).find(x => x.id === t.dataset.id); const L = pl && pl.learn; const pd = L && L.pending; if (!pd || pd.no) return;
      Backup.snapshot('vor-volumen'); L.last = { wk: pd.wk, ch: pd.ch, undo: clone({ days: pl.days, T: L.T || null, rir: L.rir || 0 }), seen: true, rep: pd.rep, plan: pd.plan };
      try { const oT = E.learnT(P(), pl), nT = E.learnT(P(), Object.assign({}, pl, { learn: Object.assign({}, L, learnPart(pd)) })), oE = L.exp || {}; for (const m in pd.T) { const isNew = pd.exp && pd.exp[m] && !oE[m], isEnd = oE[m] && !(pd.exp || {})[m]; if (nT[m] !== oT[m] || isNew || isEnd) decLog(isNew ? 'volumen-test' : isEnd ? 'volumen-test-ende' : 'volumen', 'Volumen ' + (D.MUSCLES[m] || m), oT[m] + ' Sätze', nT[m] + ' Sätze', (pd.why || {})[m] || '', { exs: decMainIds(m), expect: isNew ? 'Leistung steigt um mehr als 0,5 %/Woche' : '', data: { m } }); } } catch (e) { }
      L.last.undo.set = applySets(pl, pd.set || setDiff(pl.days, pd.days)); Object.assign(L, learnPart(pd), { t: Date.now() }); delete L.pending; if (!pl.custom) pl.edited = true;
      Store.saveProfile(true); if (st.sheet) renderSheet(); render(); toast('Übernommen'); },
    volReject(t) { const pl = (P().plans || []).find(x => x.id === t.dataset.id); const pd = pl && pl.learn && pl.learn.pending; if (!pd) return; pd.no = true; delete pd.days; Store.saveProfile(); if (st.sheet) renderSheet(); render(); toast('Plan bleibt wie er ist'); },
    async planCopy() {
      try {
        const p = P(), pl = p.plan, nm = id => { const e = getEx(id); return e ? e.name + ' [' + id + ']' : String(id); };
        const L = ['Satzwerk – Plan & Favoriten (nur Übungen)', 'Plan: ' + (pl && pl.name || '?') + (pl && pl.splitName ? ' · ' + pl.splitName : ''), ''];
        ((pl && pl.days) || []).forEach(d => {
          L.push('Tag: ' + d.name);
          (d.slots || []).forEach(sl => {
            const h = sl.ex && sl.ex.home, g = sl.ex && sl.ex.gym;
            L.push('  - ' + (g ? 'Studio: ' + nm(g) : '') + (g && h ? ' | ' : '') + (h ? 'Zuhause: ' + nm(h) : '') + ' · ' + (sl.sets || '?') + ' Sätze');
          });
        });
        L.push('', 'Favoriten:'); (p.favs || []).forEach(id => L.push('  - ' + nm(id)));
        const cu = (p.custom || []).filter(e => !e.hidden); if (cu.length) { L.push('', 'Eigene Übungen:'); cu.forEach(e => L.push('  - ' + e.name + ' [' + e.id + ']')); }
        await navigator.clipboard.writeText(L.join('\n')); toast('Kopiert – füge es im Claude-Chat ein');
      } catch (e) { toast('Kopieren hier nicht möglich'); }
    },
    tileReset() { Tiles.reset(); toast('Anordnung zurückgesetzt'); },
    tintSet(t) { const se = P().settings = settings(); se.tint = t.dataset.v; Store.saveProfile(); applyTheme(); renderSheet(); render(); },
    themeSet(t) { const se = P().settings = settings(); se.theme = t.dataset.v; Store.saveProfile(); applyTheme(); renderSheet(); render(); },
    restMaxSet(t) { const se = P().settings = settings(), v = Math.max(E.REST_LO, Math.min(E.REST_HI, E.restMax(P()) + +t.dataset.d)); if (v !== E.REST_MAX) se.restMax = v; else delete se.restMax; Store.saveProfile(); renderSheet(); render(); },
    tiCapSet(t) { const p = P(), se = p.settings = settings(); se.tiMax = E.btnCapStep(p, +t.dataset.k, +t.dataset.d); Store.saveProfile(); renderSheet(); render(); },
    capSet(t) { const v = +t.dataset.v; if (!SOLO || !(v >= 20)) return; const p = P(), se = p.settings = settings(), pl = plan(); if (pl && !pl.capMin && se.capMin) pl.capMin = se.capMin; se.capMin = v; p.answers = Object.assign({}, p.answers, { duration: String(v) }); Store.saveProfile(); renderSheet(); render(); },
    effortSet(t) { const se = P().settings = settings(); if (t.dataset.v === 'eff') se.effort = 'eff'; else delete se.effort; Store.saveProfile(); renderSheet(); render(); },
    weekMore() { const w = P().weekN, t = E.todayISO(), n = weekDoneN(); const m = E.weekMore(w, n, t); if (!m) return;
      if (m === 'on') { w.n = w.moreN; delete w.moreD; delete w.moreN; } else { w.moreN = w.n; w.moreD = t; w.n = n + 2; }
      Store.saveProfile(); renderSheet(); render(); miniSync(); },
    weekLite() { const pr = P(); const wk = E.todayISO(E.startOfWeek()); const w = pr.weekN && pr.weekN.wk === wk ? pr.weekN : { wk, n: 0, t: Date.now() }; w.lite = !w.lite; pr.weekN = w; Store.saveProfile(); renderSheet(); render(); },
    weekN(t) { const pr = P(); const was = pr.weekN && pr.weekN.wk === E.todayISO(E.startOfWeek()) && pr.weekN.lite; pr.weekN = { wk: E.todayISO(E.startOfWeek()), n: +t.dataset.v, t: Date.now(), lite: was || undefined }; Store.saveProfile(); renderSheet(); render(); },
    freqSet(t) { P().settings = Object.assign(settings(), { freq: +t.dataset.v }); Store.saveProfile(); renderSheet(); render(); },
    musMode(t) { const k = t.dataset.k, v = t.dataset.v || t.value; if (!D.MUSCLES[k]) return;
      const sk = new Set(E.skipMuscles(P())), pr = prioNow(), lw = E.lowMuscles(P()); sk.delete(k); pr.delete(k); lw.delete(k);
      if (v === 'skip') sk.add(k); else if (v === 'prio') pr.add(k); else if (v === 'low') lw.add(k);
      P().settings = Object.assign(settings(), { skipM: [...sk], prioM: [...pr], lowM: [...lw] }); Store.saveProfile(); renderSheet(); },
    skipM(t) { const s = [...E.skipMuscles(P())]; const k = t.dataset.k; const n = s.includes(k) ? s.filter(x => x !== k) : s.concat(k); P().settings = Object.assign(settings(), { skipM: n }); Store.saveProfile(); renderSheet(); },
    noAsk() { P().settings = Object.assign(settings(), { adjMode: 'auto' }); Store.saveProfile(); if (st.sheet) st.sheet.acc = null; renderSheet(); toast('Ab jetzt ohne Nachfrage – ändern unter Mehr → Training'); },
    adjModeSet(t) { P().settings = Object.assign(settings(), { adjMode: t.dataset.k }); Store.saveProfile(); renderSheet(); toast(t.dataset.k === 'auto' ? 'Vollautomatisch: Anpassungen ohne Nachfrage' : 'Jede Anpassung mit einem Tipp bestätigen'); },
    upOk(t) { const e = st.active.exercises[+t.dataset.i]; if (!e) return; e.upOk = true; e.draft = null; Store.saveActive(); renderOverlay(); },
    volUndo(t) { const pl = (P().plans || []).find(x => x.id === t.dataset.id); const l = pl && pl.learn && pl.learn.last; if (!l || !l.undo) return;
      Backup.snapshot('vor-rueckgaengig'); applySets(pl, l.undo.set ? l.undo.set.map(([d, s, n]) => [d, s, -n]) : setDiff(pl.days, l.undo.days)); pl.learn.T = l.undo.T || undefined; if (!l.undo.T) delete pl.learn.T; pl.learn.rir = l.undo.rir || 0; l.seen = true; l.undone = true; delete l.undo;
      Store.saveProfile(true); render(); toast('Rückgängig gemacht'); },
    volAuto(t) { const L = plan().learn = plan().learn || {}; L.auto = !!t.checked; Store.saveProfile(); render(); toast(L.auto ? 'Passt sich jede Woche an' : 'Automatik aus – du gleichst selbst aus'); },
    volLearnNow() { if (st.active) { toast('Erst das laufende Training beenden'); return; } Backup.snapshot('vor-volumen'); const ch = learnPlan(plan(), { full: false }); if (plan().learn) delete plan().learn.pending; /* 4.40: offene Frage ist damit beantwortet */ Store.saveProfile(true); render(); toast(ch.length ? ch.length + ' Änderungen – Details unten' : 'Ziele neu berechnet – passt'); },
    balanceNow() { { const cp = clone(plan()); const ch = E.balancePlan(cp, P()); openSheet({ type: 'balanceInfo', ch, preview: cp }); return; } const ch = E.balancePlan(plan(), P()); Store.saveProfile(); render(); openSheet({ type: 'balanceInfo', ch }); },
    freeAdd(t) { const a = st.active, d = a && plan() && plan().days[a.dayIdx]; const sl = t.dataset.sl && d && d.slots.find(q => q.id === t.dataset.sl); addToWorkout(t.dataset.id, sl); const e = a.exercises[a.exercises.length - 1]; if (e) { if (sl) e.presc.sets = Math.min(2, e.presc.sets); else e.extraEx = true; Store.saveActive(); st.ev = (st.ev || 0) + 1; renderOverlay(); } toast('Hinzugefügt – viel Spaß!'); },
    addToPlanAsk(t) { openSheet({ type: 'addToPlan', id: t.dataset.id }); },
    addToPlanDo(t) { addToPlan(+t.dataset.d, t.dataset.id); },
    tagbShow() { openSheet({ type: 'tagb' }); },
    guardYes() { const g = st.guardGo; st.guardGo = null; st.sheet = st.guardPrev || null; st.guardPrev = null; st.guardOk = true; try { if (g) g(); } finally { st.guardOk = false; } if (st.sheet && st.sheet.type === 'guard') st.sheet = null; renderSheet(); },
    guardUndo() { if (!st.guardUndo) return; try { plan().days = JSON.parse(st.guardUndo); } catch (e) { return; } st.guardUndo = null; touchPlan(); Store.saveProfile(true); if (st.sheet) renderSheet(); render(); toast('Rückgängig gemacht'); },
    guardNo() { st.guardGo = null; st.sheet = st.guardPrev || null; st.guardPrev = null; renderSheet(); },
    tagbNo() { const t = tagbInfo(); const pr = P(); pr.tagbNo = pr.tagbNo || {}; if (t) pr.tagbNo[t.p.id + '@' + t.loc] = E.todayISO(new Date(Date.now() + 30 * 864e5)); Store.saveProfile(); tagbInfo.k = null; closeSheet(); render(); },
    tagbApply() {
      const t = tagbInfo(); if (!t) { closeSheet(); return; } try { Backup.snapshot('vor-tagb'); } catch (e) { }
      const b = t.p.days[t.bIdx]; const loc = t.loc; const pr = P(); pr.tagbUndo = { planId: t.p.id, dayId: b.id, name: b.name, slots: JSON.parse(JSON.stringify(b.slots)), date: E.todayISO() };
      const an = t.p.days[t.aIdx].name || ''; if (/ A$/.test(an) && !/ B$/.test(b.name || '') && !t.p.days.some(d => d.name === an.replace(/ A$/, ' B'))) b.name = an.replace(/ A$/, ' B'); // z. B. „Ganzkörper A“ → „Ganzkörper B“
      const keep = b.slots.filter(sl => Object.keys(sl.ex || {}).some(l => l !== loc && sl.ex[l]));
      keep.forEach(sl => { delete sl.ex[loc]; if (sl.why) delete sl.why[loc]; if (sl.locked) delete sl.locked[loc]; });
      b.slots = JSON.parse(JSON.stringify(t.r.slots)).concat(keep);
      pr.tagbNo = pr.tagbNo || {}; pr.tagbNo[t.p.id + '@' + loc] = E.todayISO(new Date(Date.now() + 365 * 864e5)); tagbInfo.k = null;
      decLog('tag-b', 'Tag B übernommen', '', b.name || 'Tag B', 'Ergänzt Tag A, damit jeder Muskel sein Wochenziel erreicht', { exs: decMainIds() }); touchPlan(); Store.saveProfile(); closeSheet(); render(); toast(b.name + ' ist neu – viel Spaß', 9000, { a: 'tagbUndo', l: 'Rückgängig' });
    },
    tagbUndo() {
      const pr = P(); const u = pr.tagbUndo; if (!u) return; const p = (pr.plans || []).find(x => x.id === u.planId); const d = p && p.days.find(x => x.id === u.dayId); if (!d) return;
      try { Backup.snapshot('vor-tagb-zurueck'); } catch (e) { } d.slots = u.slots; if (u.name) d.name = u.name; pr.tagbUndo = null; tagbInfo.k = null;
      touchPlan(); Store.saveProfile(); render(); toast('Alter Tag wiederhergestellt');
    },
    gapOk() { const ga = P().gapAuto; if (ga) { ga.seen = true; Store.saveProfile(); render(); } },
    gapUndo() { const ga = P().gapAuto; if (!ga) return; let n = 0; for (const a of ga.added || []) { const pl = (P().plans || []).find(x => x.id === a.planId) || plan(); const d = pl && pl.days.find(x => x.id === a.dayId); if (!d) continue; const i = d.slots.findIndex(x => x.id === a.slotId); if (i >= 0) { d.slots.splice(i, 1); n++; } } ga.seen = true; ga.undone = true; touchPlan(); Store.saveProfile(true); render(); toast(n + (n === 1 ? ' Übung' : ' Übungen') + ' wieder entfernt'); },
    platYes(t) { const id = t.dataset.id; const pr = P(); const x = (pr.plat || {})[id]; const ex = getEx(id); if (!x || x.st !== 'open' || !ex) return;
      const pl = (pr.plans || []).concat(pr.plan || []).find(q => q && q.id === x.planId); const sl = pl && pl.days.flatMap(d => d.slots).find(q => q.id === x.slotId);
      if (['set', 'rr', 'swap'].includes(x.kind)) { if (!sl) { x.st = 'gone'; Store.saveProfile(); platUI(); toast('Übung ist nicht mehr im Plan'); return; } Backup.snapshot('vor-plateau'); if (x.kind === 'set') sl.sets = x.neu; if (x.kind === 'rr') { x.oldEx = (P().exRR || {})[id]; setRR(id, sl, x.neu); } if (x.kind === 'swap') queueSwap(x.planId, x.dayId, x.slotId, x.loc, x.old, x.neu); else touchPlan(); }
      x.at = E.todayISO(); x.tried = [...new Set((x.tried || []).concat(x.kind))]; x.st = x.kind === 'swap' ? 'done' : 'yes'; decLog('plateau', 'Plateau ' + ex.name, x.kind === 'set' ? x.old + ' Sätze' : x.kind === 'rr' ? x.old.join('–') + ' Wdh.' : 'wie bisher', x.kind === 'set' ? x.neu + ' Sätze' : x.kind === 'rr' ? x.neu.join('–') + ' Wdh.' : x.kind === 'swap' ? (getEx(x.neu) || {}).name : x.kind === 'hold' ? 'Gewicht halten' : 'regelmäßiger', 'Von dir übernommen', { exs: [id], expect: 'Steigerung in den nächsten 3 Einheiten' });
      Store.saveProfile(); platUI(); toast(x.kind === 'swap' ? 'Frage kommt beim nächsten Trainingsstart' : x.kind === 'set' || x.kind === 'rr' ? 'Gilt ab dem nächsten Training' : 'Gemerkt, wird nach 3 Einheiten geprüft'); },
    platNo(t) { const x = (P().plat || {})[t.dataset.id]; if (!x) return; x.st = 'no'; x.at = E.todayISO(); Store.saveProfile(); platUI(); },
    platDone(t) { const x = (P().plat || {})[t.dataset.id]; if (!x) return; x.st = 'done'; x.at = E.todayISO(); Store.saveProfile(); platUI(); },
    platBack(t) { const pr = P(); const x = (pr.plat || {})[t.dataset.id]; if (!x) return; const pl = (pr.plans || []).concat(pr.plan || []).find(q => q && q.id === x.planId); const sl = pl && pl.days.flatMap(d => d.slots).find(q => q.id === x.slotId);
      if (sl) { Backup.snapshot('vor-plateau'); if (x.kind === 'set' && sl.sets === x.neu) sl.sets = x.old; if (x.kind === 'rr') { if (x.oldEx !== undefined) P().exRR[t.dataset.id] = x.oldEx; else if (x.oldCust) sl.custRR = x.oldCust; else delete sl.custRR; } touchPlan(); } x.st = 'done'; x.at = E.todayISO(); Store.saveProfile(); platUI(); toast('Wieder wie vorher'); },
    slotSheet(t) { openSheet({ type: 'slot', d: +t.dataset.d, s: +t.dataset.s }); },
    slotSwap(t) { const s = st.sheet; const sl = plan().days[s.d].slots[s.s]; const loc = st.planLoc || defLoc(); const alts = E.alternatives(sl, loc, P(), []); const a = alts.concat(kelsoAlts(getEx(sl.ex[loc]), loc, plan().days[s.d].slots.map(x => x.ex[loc]))).find(x => x.ex.id === t.dataset.id); sl.ex[loc] = t.dataset.id; sl.why[loc] = a ? a.reasons : []; sl.locked = Object.assign({}, sl.locked, { [loc]: true }); if (getEx(t.dataset.id).pat !== sl.p[0] && !sl.p.includes(getEx(t.dataset.id).pat)) sl.p = [getEx(t.dataset.id).pat, ...sl.p]; s.s = padSets(plan().days[s.d], s.s, loc); touchPlan(); Store.saveProfile(); st.sheet.keepScroll = false; renderSheet(); render(); toast('Getauscht: ' + getEx(t.dataset.id).name); },
    slotMove(t) { const s = st.sheet; const d = plan().days[s.d], sl = d.slots[s.s], loc = plan().place || st.planLoc || defLoc(); const L = ordShown(d, loc), i = L.indexOf(sl), j = i + +t.dataset.dir; if (i < 0 || j < 0 || j >= L.length) return; if (!ordMove(d, loc, i, j)) { toast(ORD_NO, 3500); return; } s.s = d.slots.indexOf(sl); touchPlan(); Store.saveProfile(); renderSheet(); render(); },
    slotDel() { st.sheet.confirm = true; renderSheet(); },
    slotDelYes() { const s = st.sheet; plan().days[s.d].slots.splice(s.s, 1); touchPlan(); Store.saveProfile(); closeSheet(); render(); },
    deloadToggle() { const p = plan(); const on = E.weekInfo(p, P()).deload; if (on) { p.forceDeload = false; p.forceUntil = null; p.deloadUntil = null; p.meso.start = E.todayISO(); P().dlAsk = E.todayISO(); decLog('deload-ende', 'Deload', 'Deload-Woche', 'normal', 'Von dir beendet', { exs: decMainIds() }); } else { p.forceDeload = true; p.forceUntil = in7(); decLog('deload-start', 'Deload', 'Normale Woche', 'Deload-Woche (−40 % Sätze)', 'Von dir gestartet', { exs: decMainIds(), expect: 'Leistung steigt danach wieder' }); } Store.saveProfile(); closeSheet(); render(); toast(!on ? 'Deload aktiv: halbe Sätze, mehr Reserve' : 'Deload beendet – neuer Zyklus startet mit Woche 1'); },
    rebuildAsk() { openSheet({ type: 'rebuild' }); },
    betterOpen() { openSheet({ type: 'better' }); },
    betterPick(t) { const p = plan(); const loc = p.place || st.planLoc || defLoc(); const sl = p.days[+t.dataset.d].slots[+t.dataset.s]; const ex = getEx(t.dataset.id); if (!sl || !ex) return;
      Backup.snapshot('vor-tausch'); const old = getEx(sl.ex[loc]); sl.ex[loc] = ex.id; sl.why = sl.why || {}; sl.why[loc] = ['Von dir gewählt (bessere Übung)']; sl.locked = Object.assign({}, sl.locked, { [loc]: true });
      const pd = p.learn && p.learn.pending; if (pd && pd.days) for (const d of pd.days) for (const q of d.slots || []) if (q.id === sl.id) q.ex = Object.assign({}, q.ex, { [loc]: ex.id }); // offene Wochen-Frage soll den Tausch nicht zurückdrehen
      touchPlan(); Store.saveProfile(); renderSheet(); render(); toast((old ? old.name + ' → ' : '') + ex.name); },
    betterKeep(t) { const pr = P(); pr.betterNo = pr.betterNo || {}; pr.betterNo[t.dataset.k] = t.dataset.id; Store.saveProfile(); renderSheet(); render(); },
    rebuildYes() { Backup.snapshot('vor-plan'); const old = plan(); const np = E.buildPlan(soloProfile(P())); np.meso = clone(old.meso); np.next = 0; np.name = np.splitName; if (old.name && !/\(vorher\)$/.test(old.name)) old.name += ' (vorher)'; addPlan(np, true); closeSheet(); render(); toast('Neuer Plan aktiv – der alte bleibt unter „Pläne“'); },
    progSeg(t) { st.progSeg = t.dataset.k; st.anaFrom = ''; render(); window.scrollTo(0, 0); },
    chartTip(t) { const el = $('#chartTip', t.closest('.card, .sheet')) || $('#chartTip'); if (el) el.textContent = t.dataset.t; },
    wDetail(t) { openSheet({ type: 'wDetail', id: t.dataset.id }); },
    wDel() { st.sheet.confirm = true; renderSheet(); },
    wDelYes(t) { Backup.snapshot('vor-loeschen'); st.workouts = st.workouts.filter(w => w.id !== t.dataset.id); noteDeleted([t.dataset.id]); Store.saveProfile(); FW.forget([t.dataset.id]); Store.deleteWorkout(t.dataset.id); closeSheet(); render(); toast('Training gelöscht'); },
    bwSheet() { openSheet({ type: 'bw' }); },
    bwStep(t) { const i = $('#bwIn'); i.value = fmt((num(i.value) || 0) + +t.dataset.d, 1); },
    bwSave() { const v = num($('#bwIn').value); if (!(v > 25 && v < 300)) { toast('Bitte ein Gewicht zwischen 25 und 300 kg eingeben'); return; } const log = P().bwLog = P().bwLog || []; const today = E.todayISO(); const ex = log.find(x => x.d === today); if (ex) ex.kg = v; else log.push({ d: today, kg: v }); log.sort((a, b) => a.d < b.d ? -1 : 1); Store.saveProfile(); closeSheet(); render(); toast('Gespeichert: ' + fmt(v, 1) + ' kg'); },
    bwDel(t) { P().bwLog.splice(+t.dataset.i, 1); Store.saveProfile(); render(); },
    libGroup(t) { st.libGroup = t.dataset.g; render(); },
    libAvail(t) { st.libAvail = t.checked; render(); },
    customEx() { openSheet({ type: 'custom' }); },
    async shareCustom(t) {
      const ex = getEx(t.dataset.id); if (!ex) return; const text = customReport(ex);
      try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); toast('Kopiert – füge es im Chat mit Claude ein'); } catch (e) { toast('Teilen hier nicht möglich'); }
    },
    cxMuscle(t) { const c = st.sheet.c; const k = t.dataset.k; const i = c.prim.indexOf(k); if (i >= 0) c.prim.splice(i, 1); else c.prim.push(k); renderSheet(); },
    cxEq(t) { const c = st.sheet.c; const k = t.dataset.k; const i = c.eq.indexOf(k); if (i >= 0) c.eq.splice(i, 1); else c.eq.push(k); if (!c.eq.length) c.eq = ['bw']; renderSheet(); },
    cxSave() {
      const c = st.sheet.c; if (!c.name.trim()) { toast('Bitte einen Namen eingeben'); return; } if (!c.prim.length) { toast('Bitte mindestens einen Muskel wählen'); return; }
      if (st.sheet.edit) { const ex = (P().custom || []).find(x => x.id === st.sheet.edit); if (!ex) return; Backup.snapshot('vor-uebung-aendern');
        const role = ['core'].includes(c.pat) ? 'k' : ['skill'].includes(c.pat) ? 's' : ['cond'].includes(c.pat) ? 'x' : ['vpull', 'hpull', 'vpush', 'hpush', 'dip', 'squat', 'lunge', 'hinge'].includes(c.pat) ? 'c' : 'i';
        Object.assign(ex, { name: c.name.trim(), pat: c.pat, role, kind: c.kind, eq: c.eq.length ? c.eq.slice() : ['bw'], prim: c.prim.slice(), rr: [+c.lo || 8, +c.hi || 12], edited: new Date().toISOString() }); if (Array.isArray((P().exRR || {})[ex.id])) P().exRR[ex.id] = ex.rr.slice(); if ((c.info || '').trim()) ex.info = c.info.trim(); else delete ex.info;
        if (c.kind === 'bw') ex.bwf = ex.bwf || 0.6; if (c.skill && ex.pat === 'skill') ex.skill = c.skill;
        registerCustom(); exCache.clear(); Store.saveProfile(); render(); openSheet({ type: 'exInfo', id: ex.id }); toast('Übung geändert'); return; }
      const ex = { id: 'c-' + uid(), custom: true, name: c.name.trim(), pat: c.pat, role: ['core'].includes(c.pat) ? 'k' : ['skill'].includes(c.pat) ? 's' : ['cond'].includes(c.pat) ? 'x' : ['vpull', 'hpull', 'vpush', 'hpush', 'dip', 'squat', 'lunge', 'hinge'].includes(c.pat) ? 'c' : 'i', kind: c.kind, eq: c.eq.length ? c.eq : ['bw'], prim: c.prim, sec: [], lvl: 2, rr: [+c.lo || 8, +c.hi || 12], d: 'Eigene Übung.', c: [], std: 0.3, bwf: c.kind === 'bw' ? 0.6 : undefined };
      if (c.skill && ex.pat === 'skill') ex.skill = c.skill;
      if ((c.info || '').trim()) ex.info = c.info.trim();
      P().custom = P().custom || []; P().custom.push(ex); registerCustom(); Store.saveProfile();
      const ret = st.sheet.ret;
      if (ret) { closeSheet(); applyPick(ret, ex.id); toast('Übung angelegt und eingesetzt'); return; }
      render(); openSheet({ type: 'exInfo', id: ex.id }); toast('Übung angelegt');
    },
    cxEdit(t) { const ex = getEx(t.dataset.id); if (!ex || !ex.custom) return; openSheet({ type: 'custom', edit: ex.id, c: { name: ex.name, pat: ex.pat, kind: ex.kind, prim: ex.prim.slice(), eq: ex.eq.slice(), lo: (ownRR(ex) || ex.rr || [8])[0], hi: (ownRR(ex) || ex.rr || [8, 12])[1], skill: ex.skill, info: ex.info || '' } }); },
    cxDel(t) { openSheet({ type: 'cxDel', id: t.dataset.id }); },
    decOpen() { openSheet({ type: 'decLog' }); }, // 4.40: Knopf „Warum geändert?“ war seit 4.19 ohne Funktion
    cxDelYes() {
      const id = st.sheet.id; const pr = P(); const ex = (pr.custom || []).find(x => x.id === id); if (!ex) return;
      if (st.active && st.active.exercises.some(e => e.exId === id)) { toast('Die Übung ist im laufenden Training – erst danach löschen'); return; }
      Backup.snapshot('vor-uebung-loeschen');
      // Aus allen Plänen nehmen: anderer Ort hat eine andere Übung → die übernehmen, sonst Platz entfernen
      for (const pl of pr.plans || [pr.plan].filter(Boolean)) {
        let ch = false;
        for (const d of pl.days || []) d.slots = d.slots.filter(sl => {
          const locs = Object.keys(sl.ex || {}).filter(k => sl.ex[k] === id); if (!locs.length) return true;
          ch = true; const other = Object.values(sl.ex).find(v => v && v !== id); if (!other) return false;
          for (const k of locs) sl.ex[k] = other; return true;
        });
        if (ch && !pl.custom) pl.edited = true;
      }
      if (pr.favs) pr.favs = pr.favs.filter(x => x !== id);
      // Mit Verlauf: nur ausblenden, damit alte Trainings ihren Namen behalten
      if (histOf(id).length) ex.hidden = true; else { pr.custom = pr.custom.filter(x => x.id !== id); delete D.byId[id]; }
      normalizePlans(); exCache.clear(); Store.saveProfile(true); closeSheet(); render(); toast('Übung gelöscht');
    },
    setFont(t) { P().settings = Object.assign(settings(), { font: t.dataset.k }); Store.saveProfile(); render(); },
    async liveToggle(t) {
      if (!t.checked) { P().settings = Object.assign(settings(), { live: false }); Store.saveProfile(); if (!settings().miniRemind && !settings().rideRemind && !gymOn()) FW.liveDisable(); toast('Mitteilung aus'); return; }
      toast('Erlaubnis wird angefragt …', 4000);
      const r = await FW.liveEnable();
      if (r.ok) { P().settings = Object.assign(settings(), { live: true }); Store.saveProfile(); toast('Mitteilung im Training ist an', 4000); }
      else { t.checked = false; toast(r.error || 'Hat nicht geklappt', 6000); }
    },
    wkSheet() { openSheet({ type: 'wk' }); },
    async rideOn() { try { await FW.ride(true); toast('Rolle abgehakt', 2500); } catch (e) { toast(e.message || 'Hat nicht geklappt', 4000); } render(); if (st.sheet && st.sheet.type === 'wk') renderSheet(); },
    async rideOff() { try { await FW.ride(false); toast('Zurückgenommen', 2500); } catch (e) { toast(e.message || 'Hat nicht geklappt', 4000); } render(); if (st.sheet && st.sheet.type === 'wk') renderSheet(); },
    async wkRide(t) { const w = FW.week(); if (!w) return; const v = Math.min(7, Math.max(1, w.ride.goal + +t.dataset.d)); await FW.goals({ rideGoal: v }).catch(() => { }); renderSheet(); render(); },
    async wkStep(t) { const w = FW.week(); if (!w) return; const v = Math.min(20000, Math.max(3000, w.steps.goal + 500 * t.dataset.d)); await FW.goals({ stepGoal: v }).catch(() => { }); renderSheet(); render(); },
    miniDone() { const m = miniCalc(); if (m.due) miniSave(m.items, !!m.guard); },
    miniEdit() { const m = miniCalc(); if (m.due) openSheet({ type: 'mini', guard: !!m.guard, items: m.items.map(i => Object.assign({}, i)) }); },
    miniAdj(t) {
      const s = st.sheet; if (!s || s.type !== 'mini') return; const it = s.items[+t.dataset.i]; if (!it) return; const f = t.dataset.f, d = +t.dataset.d;
      if (f === 'w') { const opts = E.loadOptions(getEx(it.exId), 'home', P()) || []; if (opts.length) { let k = opts.findIndex(o => o >= it.w - 1e-9); if (k < 0) k = opts.length - 1; it.w = opts[Math.max(0, Math.min(opts.length - 1, k + d))]; } else it.w = Math.max(0, it.w + d * 0.5); }
      else if (f === 'rir') it.rir = Math.max(0, Math.min(5, (it.rir == null ? 2 : it.rir) + d)); else if (f === 'sets') it.sets = Math.max(0, Math.min(6, it.sets + d)); else it.reps = Math.max(1, Math.min(60, it.reps + d));
      renderSheet();
    },
    miniSave() { const s = st.sheet; if (!s || s.type !== 'mini') return; closeSheet(); miniSave(s.items, s.guard); },
    miniUndo() { const p = P(); const L = miniLog(); const last = L[L.length - 1]; if (!last || last.date !== E.todayISO()) return; p.mini = Object.assign({}, p.mini, { log: L.slice(0, -1) }); Store.saveProfile(); Store.wv++; FW.forget([last.id]); FW.changed(); st.miniForce = false; miniSync(true); render(); toast(last.guard ? 'Zurückgenommen' : 'Mini zurückgenommen'); },
    miniGym() { const p = P(); p.mini = Object.assign({}, p.mini, { gym: miniGym() ? 'off:' + E.todayISO() : E.todayISO() }); Store.saveProfile(); render(); },
    miniForce() { st.miniForce = true; render(); },
    miniToggle(t) { P().settings = Object.assign(settings(), { mini: Object.assign({ muscles: ['chest', 'biceps'] }, settings().mini, { on: t.checked }) }); Store.saveProfile(); miniSync(true); renderSheet(); render(); },
    miniTime(t) { const [h, m] = (settings().miniTime || '07:00').split(':').map(Number); let x = h * 60 + m + (+t.dataset.d) * 30; x = Math.max(5 * 60, Math.min(12 * 60, x)); P().settings = Object.assign(settings(), { miniTime: String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0') }); Store.saveProfile(); miniSync(true); renderSheet(); },
    miniSets(t) { const v = +t.dataset.v; P().settings = Object.assign(settings(), { mini: Object.assign({}, settings().mini, { sets: v }) }); Store.saveProfile(); renderSheet(); render(); },
    async remindSet(t) {
      const k = t.dataset.k === 'rideRemind' ? 'rideRemind' : t.dataset.k === 'gymRemind' ? 'gymRemind' : 'miniRemind';
      if (!t.checked) { P().settings = Object.assign(settings(), { [k]: false }); Store.saveProfile(); miniSync(true); if (!settings().live && !settings().miniRemind && !settings().rideRemind && !gymOn()) FW.liveDisable(); toast('Erinnerung aus'); renderSheet(); return; }
      toast('Erlaubnis wird angefragt …', 4000);
      const r = await FW.liveEnable();
      if (r.ok) { P().settings = Object.assign(settings(), { [k]: true }); Store.saveProfile(); miniSync(true); toast('Die Erinnerung kommt zur gewählten Uhrzeit, wenn etwas dran ist', 5000); renderSheet(); }
      else { t.checked = false; toast(r.error || 'Hat nicht geklappt', 6000); }
    },
    plateHave(t) { const v = +t.dataset.v, l = E.platesOf({ settings: settings() }), n = l.includes(v) ? l.filter(x => x !== v) : E.PLATES.filter(x => l.includes(x) || x === v); if (!n.length) { toast('Mindestens eine Scheibe muss bleiben'); return; } P().settings = Object.assign(settings(), { plates: n, stepT: E.todayISO() }); Store.saveProfile(); renderSheet(); render(); },
    setToggle(t) { P().settings = Object.assign(settings(), { [t.dataset.k]: t.checked }); Store.saveProfile(); render(); },
    cxReady(t) { openSheet({ type: 'cxReady', id: t.dataset.id }); },
    cxReadyYes(t) { const x = pendingCustom().find(y => y.c.id === t.dataset.id); if (!x) { closeSheet(); return; } upgradeOne(x.c, x.b); const next = pendingCustom()[0]; render(); if (next) openSheet({ type: 'cxReady', id: next.c.id }); else closeSheet(); toast('Jetzt feste Übung: ' + x.b.name); },
    cxReadyNo(t) { const x = pendingCustom().find(y => y.c.id === t.dataset.id); if (!x) { closeSheet(); return; } const p = P(); p.cxNo = Object.assign({}, p.cxNo, { [x.c.id]: x.b.id }); Store.saveProfile(); closeSheet(); render(); toast('Deine eigene Übung bleibt – Claude sieht das im nächsten Bericht'); },
    coachOpen() { const c = FW.coach(); if (c) { const r = coachRec(c.id); if (!r.seen) { r.seen = Date.now(); Store.saveProfile(); render(); } } openSheet({ type: 'coach' }); },
    coachClose() { const c = FW.coach(); if (c) { coachRec(c.id).closed = Date.now(); Store.saveProfile(); } closeSheet(); render(); },
    coachNo(t) { const c = FW.coach(); if (!c) return; coachRec(c.id).a[t.dataset.id] = 'no'; Store.saveProfile(); renderSheet(); },
    coachYes(t) {
      const c = FW.coach(); if (!c) return; const a = (c.actions || []).find(x => x.id === t.dataset.id); const tg = a && coachTarget(a);
      if (!tg) { toast('Passt nicht mehr zum aktuellen Plan'); renderSheet(); return; }
      Backup.snapshot('vor-wochenbericht');
      const { pl, sl } = tg;
      if (a.kind === 'deload') { pl.forceDeload = true; pl.forceUntil = in7(); }
      else if (a.kind === 'sets') sl.sets = a.sets;
      else if (a.kind === 'rr') setRR(sl.ex[a.loc || defLoc()] || a.exId, sl, a.rr);
      else if (a.kind === 'swap') { const ex = getEx(a.to); sl.ex[a.loc] = a.to; sl.why = Object.assign({}, sl.why, { [a.loc]: ['Vorschlag aus dem Wochenbericht'] }); sl.locked = Object.assign({}, sl.locked, { [a.loc]: true }); if (ex && sl.p && !sl.p.includes(ex.pat)) sl.p = [ex.pat, ...sl.p]; }
      if (!pl.custom) pl.edited = true;
      coachRec(c.id).a[a.id] = 'ok'; exCache.clear(); Store.saveProfile(true); renderSheet(); render(); toast('Übernommen: ' + a.label);
    },
    cloudSheet() { openSheet({ type: 'cloud' }); },
    formwerkSheet() { openSheet({ type: 'formwerk' }); },
    async cloudKw() { const k = Cloud.kochwerk(); if (!k) return; st.sheet.busy = true; renderSheet(); const r = await Cloud.connect(k); if (!st.sheet || st.sheet.type !== 'cloud') return; st.sheet.busy = false; st.sheet.err = r.ok ? '' : r.msg; renderSheet(); if (r.ok) { render(); toast('Automatische Sicherung an'); } },
    async cloudConnect() { const v = ($('#cl-code') || {}).value || ''; let k = Cloud.parse(v); if (SOLO) { const r = Cloud.clean(($('#cl-repo') || {}).value), t = String(($('#cl-key') || {}).value || '').trim(); st.sheet.repo = r; k = /^[^\/\s]+\/[^\/\s]+$/.test(r) && t ? { repo: r, token: t } : null; } if (!k) { st.sheet.err = SOLO ? 'Bitte Repository (name/repository) und Schlüssel eintragen.' : 'Das ist kein Zugangscode. Er beginnt mit „kochwerk-zugang:“.'; renderSheet(); return; } st.sheet.busy = true; renderSheet(); const r = await Cloud.connect(k); if (!st.sheet || st.sheet.type !== 'cloud') return; st.sheet.busy = false; st.sheet.err = r.ok ? '' : r.msg; renderSheet(); if (r.ok) { render(); toast('Automatische Sicherung an'); } },
    async cloudNow() { st.sheet.busy = true; renderSheet(); const ok = await Cloud.push(true); if (st.sheet && st.sheet.type === 'cloud') { st.sheet.busy = false; renderSheet(); } toast(ok ? 'Gesichert' : Cloud.state().conflict ? 'Nicht gesichert – erst aus GitHub laden' : 'Nicht gesichert – ' + (Cloud.state().err || 'offline?')); },
    async cloudForce() {
      if (!st.sheet.force) { st.sheet.force = true; renderSheet(); return; }
      st.sheet.force = false; const r = await Cloud.pull(); if (r.error || !r.d) { toast(r.error || 'Sicherung nicht lesbar'); return; }
      await Backup.snapshot('vor-ueberschreiben', { profile: r.d.profile, workouts: r.d.workouts, active: null }); // der bisherige Stand bleibt unter „Sicherungen“
      noteDeleted(missingHere(r.d.workouts).map(w => w.id)); Store.saveProfile(); const ok = await Cloud.push(true); if (st.sheet && st.sheet.type === 'cloud') renderSheet(); toast(ok ? 'Gesichert' : 'Sichern hat nicht geklappt'); },
    restoreOpen() { openSheet({ type: 'restore' }); },
    // Zugang erst behalten, wenn dort wirklich eine Sicherung liegt; danach sichert die App automatisch weiter dorthin
    async restoreCloud() {
      const s = st.sheet; if (!SOLO || !s || s.busy) return; const repo = Cloud.clean(($('#cl-repo') || {}).value), token = String(($('#cl-key') || {}).value || '').trim(); s.repo = repo;
      if (!/^[^\/\s]+\/[^\/\s]+$/.test(repo) || !token) { s.err = 'Bitte Repository (name/repository) und Schlüssel eintragen.'; renderSheet(); return; }
      s.busy = true; s.err = ''; renderSheet(); const k = { repo, token }; const t = await Cloud.test(k); let r = { error: t.msg };
      if (t.ok) { LS.set('cloud', k); r = await Cloud.pull(); if (!r.error && !validBackup(r.d)) r = { error: 'Dort liegt keine Satzwerk-Sicherung.' }; if (r.error) try { localStorage.removeItem('satzsolo.cloud'); } catch (e) { } }
      if (!r.error) Cloud.setState({ off: false, err: '', checked: false, conflict: 0 });
      if (st.sheet !== s) return; s.busy = false; if (r.error) { s.err = r.error; renderSheet(); return; } openSheet({ type: 'importPreview', d: r.d });
    },
    async cloudPull() { const r = await Cloud.pull(); if (r.error) { toast(r.error); return; } if (!validBackup(r.d)) { toast('Die Sicherung ist kein Satzwerk-Backup'); return; } openSheet({ type: 'importPreview', d: r.d }); },
    cloudOff() { Cloud.disconnect(); renderSheet(); render(); toast('Automatische Sicherung aus'); },
    exportData() { exportData(); },
    async lmCopy() { const r = _lm && _lm.r; if (!r) return; const names = {}; for (const id in r.exercises) { const e = getEx(id); if (e) names[id] = e.name; } const mus = {}; for (const m in r.muscles) mus[m] = (D.MUSCLES[m] && (D.MUSCLES[m].name || D.MUSCLES[m])) || m; try { await navigator.clipboard.writeText(window.MODEL.toText(r, names, mus, E.todayISO())); toast('Kopiert – füge es im Claude-Chat ein'); } catch (e) { toast('Kopieren hier nicht möglich'); } },
    async errCopy() { const l = ErrLog.list(); try { await navigator.clipboard.writeText(ErrLog.text()); toast(l.length ? 'Protokoll kopiert – füge es im Chat ein' : 'Kein Fehler protokolliert'); if (l.length) ErrLog.clear(); } catch (e) { toast('Kopieren hier nicht möglich'); } render(); },
    reset() { st.sheet.confirm = true; renderSheet(); },
    async resetYes() { await Backup.snapshot('vor-reset'); FW.forget(allW().map(w => w.id)); for (const w of st.workouts) Store.deleteWorkout(w.id); st.workouts = []; st.active = null; st.profile = null; LS.set('profile', null); LS.set('workouts', []); Store.saveActive(true); if (Store.mode === 'db') Store.write('p', () => Store.pRef().delete()); closeSheet(); render(); toast('Alle Daten gelöscht'); },
    timerMode(t) { T.mode = t.dataset.k; render(); },
    restPreset(t) { T.restDur = +t.dataset.s; if (T.restEnd) T.restEnd = Date.now() + T.restDur * 1000; render(); },
    restToggle() { T.restEnd = T.restEnd ? null : Date.now() + (T.restDur || 90) * 1000; beep(880, 0.08); render(); },
    ivPreset(t) { const [w, r, n] = t.dataset.v.split(',').map(Number); T.iv = { work: w, rest: r, rounds: n }; render(); },
    ivStart() { T.ivRun = { start: Date.now() + 3000 }; lastBeep = {}; beep(700, 0.1); render(); toast('Start in 3 Sekunden'); },
    ivStop() { T.ivRun = null; render(); },
    swToggle() { const sw = T.sw; if (sw.start) { sw.acc += Date.now() - sw.start; sw.start = null; } else sw.start = Date.now(); render(); },
    swLap() { const sw = T.sw; sw.laps.unshift(sw.acc + (Date.now() - sw.start)); render(); },
    swReset() { T.sw = { start: null, acc: 0, laps: [] }; render(); },
    restAdj(t) { if (!st.rest) return; liveSend(); st.rest.end += +t.dataset.s * 1000; st.rest.len = Math.max(0, (st.rest.len ?? st.rest.total) + +t.dataset.s); const o = $('#restOf'); if (o) { o.textContent = 'von ' + mmss(st.rest.len) + (o.closest('.ring') ? '' : ' Pause'); o.classList.toggle('long', o.textContent.length > 8); } st.rest.total = Math.max(st.rest.total, (st.rest.end - Date.now()) / 1000); st.rest.fired = false; tickRest(Date.now()); },
    restSkip() { st.rest = null; renderRest(); liveSend(); }
  };
  // 4.43: Übung in einem Split setzen (Platz k) oder anhängen – gilt für jeden Plan, auch nicht aktive und den ungespeicherten Vorschlag
  function spPut(di, k, id) {
    const x = spCur(), d = x && x.days[di], ex = getEx(id); if (!d || !ex) return; const loc = spLoc(x);
    if (d.slots.some((q, j) => j !== k && q.ex[loc] === id)) { toast(ex.name + ' ist in diesem Training schon drin'); return; }
    if (k != null) { const sl = d.slots[k]; sl.ex[loc] = id; sl.why = Object.assign({}, sl.why, { [loc]: ['Von dir gewählt'] }); sl.locked = Object.assign({}, sl.locked, { [loc]: true }); if (!(sl.p || []).includes(ex.pat)) sl.p = [ex.pat, ...(sl.p || [])]; delete sl.custRR; padSets(d, k, loc); }
    else { const r = ex.role === 'c' && d.slots.filter(q => q.r === 'main').length < 2 ? 'main' : roleOfEx(ex); d.slots.push({ id: 's' + uid(), p: [ex.pat], r, sets: 3, rest: E.defaultRest(r, x.goal), rr: (E.goalRanges(x.goal) || {})[r] || null, ex: { [loc]: id }, why: { [loc]: ['Von dir hinzugefügt'] }, locked: { [loc]: true } }); }
    spSaved(x); closeSheet(); render(); toast(ex.name + (k != null ? ' eingetauscht' : ' hinzugefügt'));
  }
  function applyPick(s, id) {
      const ex = getEx(id);
      if (s.mode === 'workout') { addToWorkout(id); return; }
      if (s.mode === 'swapWorkout') { doSwapWorkout(s.i, id, !!s.plan); return; }
      if (s.mode === 'plan') { addToPlan(s.d, id); return; }
      if (s.mode === 'sp') { spPut(s.d, s.s, id); return; }
      if (s.mode === 'slot') { const sl = plan().days[s.d].slots[s.s]; const loc = st.planLoc || defLoc(); sl.ex[loc] = id; sl.why[loc] = ['Von dir gewählt']; sl.locked = Object.assign({}, sl.locked, { [loc]: true }); padSets(plan().days[s.d], s.s, loc); touchPlan(); Store.saveProfile(); closeSheet(); render(); toast(ex.name + ' im Plan'); }
    }
  function addToWorkout(id, slot) {
    if (!st.active) return;
    st.active.exercises.push(newEntry(id, slot || null)); st.active.cur = st.active.exercises.length - 1;
    Store.saveActive(); closeSheet(); if (!st.ov) openWorkout(); else renderOverlay();
    // Seite bleibt stehen (3.27.2)
  }
  function addToPlan(di, id, nSets, silent) {
    const ex = getEx(id); const p = plan(); const day = p.days[di]; const r = roleOfEx(ex);
    const sl = { id: 's' + uid(), p: [ex.pat], r, sets: nSets || 3, rest: E.defaultRest(r, p.goal), rr: (E.goalRanges(p.goal) || {})[r] || null, ex: {}, why: {}, locked: {} };
    for (const l of (p.locs || locs())) {
      if (E.available(ex, E.locEquip(P(), l)) || l === (st.planLoc || defLoc())) { sl.ex[l] = id; sl.why[l] = ['Von dir hinzugefügt']; }
      else { const alt = E.alternatives(sl, l, P(), day.slots.map(x => x.ex[l]))[0]; if (alt) { sl.ex[l] = alt.ex.id; sl.why[l] = ['Ersatz für ' + ex.name]; } }
      sl.locked[l] = true;
    }
    day.slots.push(sl); touchPlan(); Store.saveProfile(); if (!silent) { closeSheet(); render(); toast(ex.name + ' zu ' + day.name + ' hinzugefügt'); }
    return { planId: p.id, dayId: day.id, slotId: sl.id, exId: id, name: ex.name, day: day.name };
  }
  // beste zuerst (die ersten 3 = Empfehlung, der Rest steht darunter): gleicher Hauptmuskel, ähnliche Bewegung, am Ort da, heute noch nicht drin; gleiche Bauart (zweimal Kabel/Langhantel/Bank) nach hinten, weil das Gerät besetzt ist
  function swapBusy(entry) {
    const ex = getEx(entry.exId); const slot = findSlot(entry) || { p: [ex.pat], r: entry.presc.role }; const inW = new Set(st.active.exercises.map(e => e.exId)); const rd = FW.readyData && FW.readyData(); const hurt = new Set(((rd && rd.pain) || []).filter(q => +q.lvl >= 1 && q.inj).map(q => q.inj));
    const m = ex.prim[0]; const same = q => q.eq.some(e => ['gcable', 'bb', 'rack'].includes(e) && ex.eq.includes(e));
    const L = swapAlts(ex, slot, st.active.loc, [...inW]).filter(x => !inW.has(x.ex.id) && ((x.ex.prim || []).includes(m) || x.ex.pat === 'scap' && ex.pat === 'hpull' /* 4.59 */) && !E.painOf(x.ex).some(q => hurt.has(q)));
    const R = L.map((x, k) => ({ x, k, r: (x.ex.prim[0] === m ? 0 : 2) + (x.ex.pat === ex.pat ? 0 : 1.5) + (x.ex.kind === ex.kind ? 0 : 1) + (same(x.ex) ? 1 : 0) - (histOf(x.ex.id).length ? 1 : 0) })).sort((a, b) => a.r - b.r || a.k - b.k).map(o => o.x);
    if (ex.pat !== 'hpull') return R; const pad = x => x.ex.pat === 'scap'; const N = R.filter(x => !pad(x)); return [...N.slice(0, 3), ...R.filter(pad), ...N.slice(3)]; // 4.59: Kelso Shrugs gleich nach den drei Empfehlungen
  }
  // letzte Werte und Startgewicht; ohne Verlauf nie ein Gewicht erfinden → Testsatz
  function swapStart(entry, nx) {
    const h = histOf(nx.id); const e = swapEntry(entry, nx.id); const l = h[h.length - 1]; const last = l ? (l.entry.sets || []).filter(q => q.done !== false).slice(0, 3).map(q => shortSet0(nx, q)).join(', ') + ' · ' + dateDE(l.date) : '';
    if (!h.length) return { last: '', start: nx.kind === 'load' ? 'Start mit leichtem Testsatz' : 'Start: ' + rrText(e.presc.rr, nx) + (nx.kind === 'hold' ? '' : ' Wdh.') };
    const r = E.recommend(nx, e.presc, [], h, { profile: P(), loc: st.active.loc, band: null }); const up = r.up && adjMode() === 'confirm'; const w = up ? r.up.from : r.w, reps = up ? r.up.reps0 : r.reps;
    return { last, start: 'Heute: ' + (nx.kind === 'hold' || nx.kind === 'int' ? fmt(r.sec) + ' s' : (w ? (nx.kind === 'bw' ? '+' : '') + fmt(w) + ' kg × ' : '') + fmt(reps) + (w ? '' : ' Wdh.')) };
  }
  // neue Übung auf dem Platz der alten: Satzzahl und Tagesanpassung (leichter, keine Steigerung) bleiben, der Rest kommt von der neuen Übung
  function swapEntry(e, id) {
    const n = newEntry(id, findSlot(e)); const p0 = e.presc || {}; n.presc.sets = Math.max(1, p0.sets || n.presc.sets); for (const k of ['loadF', 'noUp', 'deload']) if (p0[k]) n.presc[k] = p0[k]; if (p0.deload) n.presc.rir = p0.rir;
    if (e.ss) n.ss = e.ss; else delete n.ss; n.swapped = e.exId; if (!histOf(id).length && (getEx(id) || {}).kind === 'load') n.test = true; return n;
  }
  function doSwapWorkout(i, id, alsoPlan) {
    const e = st.active.exercises[i]; const ex = getEx(id);
    const slot = findSlot(e);
    if (!ex || id === e.exId) { closeSheet(); return; }
    const nd = e.sets.filter(s => s.done).length; const left = Math.max(1, exState(e).planned - nd); const n = swapEntry(e, id);
    // 4.19: erledigte Sätze bleiben bei der alten Übung (nicht „nicht geschafft“: Rest zählt als gestrichen), nur die restlichen wechseln
    if (nd) { e.closed = true; e.cut = Math.max(0, (e.presc.sets || 0) - nd); n.presc.sets = left; delete e.draft; st.active.exercises.splice(i + 1, 0, n); st.active.cur = i + 1; if (e.ss) delete e.ss; }
    else { n.presc.sets = ex.pat === 'scap' ? Math.min(3, left) : left; n.extraEx = e.extraEx; n.tpx = e.tpx; if (e.adj) n.adj = e.adj; st.active.exercises[i] = n; }
    st.active.pin = false;
    if (alsoPlan && slot) { slot.ex[st.active.loc] = id; slot.why[st.active.loc] = ['Von dir gewählt']; slot.locked = Object.assign({}, slot.locked, { [st.active.loc]: true }); touchPlan(); Store.saveProfile(); }
    Store.saveActive(); closeSheet(); renderOverlay(); toast('Getauscht: ' + ex.name);
  }
  // Export: Konto-Download (Artifact) → Teilen-Menü (iPhone: „In Dateien sichern“) → Download → Zwischenablage
  // Messwerte der Anzeige (iOS-Höhenfehler bei Home-Bildschirm-Apps), zum Nachfragen bei Darstellungsproblemen
  function dispLine() { const m = window.__disp || {}; const tb = document.querySelector('.tabs'); const r = tb ? tb.getBoundingClientRect() : null; return 'Anzeige ' + innerWidth + '×' + innerHeight + '/' + screen.height + ' · fix ' + m.fix + ' lvh ' + m.lvh + ' svh ' + m.svh + ' vv ' + m.vv + ' · oben ' + m.sat + ' unten ' + m.sab + ' · Leiste ' + (r ? Math.round(r.top) + '–' + Math.round(r.bottom) : '–') + (m.sa ? ' · App' : ' · Browser'); }
  function cloudLine() {
    const c = Cloud.cfg(), cs = Cloud.state();
    if (!c) return 'Aus – einmal einrichten, dann sichert die App von selbst';
    if (cs.conflict) return 'Wartet: in der Sicherung (' + Cloud.where() + ') liegen Trainings, die hier fehlen';
    if (cs.err) return 'Problem: ' + cs.err;
    return cs.last ? 'An · zuletzt ' + dateDE(E.todayISO(new Date(cs.last))) + ', ' + new Date(cs.last).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : 'An · sichert beim nächsten Speichern';
  }

  /* ================= Wochenbericht (von Claude über den Formwerk-Worker, nur Vorschläge) =================
     profile.coachDone[berichtId] = {seen, closed, a: {aktionId: 'ok'|'no'}} – liegt in der Sicherung, damit der
     nächste Bericht weiß, was angenommen/abgelehnt wurde. Plan-Änderungen nur nach Tipp, vorher Sicherung. */
  const coachRec = id => { const p = P(); if (!p) return {}; p.coachDone = p.coachDone || {}; return p.coachDone[id] || (p.coachDone[id] = { a: {} }); };
  const coachOpenN = c => (c.actions || []).filter(a => !(((P() || {}).coachDone || {})[c.id] || { a: {} }).a[a.id] && coachTarget(a)).length;
  function coachTarget(a) {
    const pl = ((P() || {}).plans || []).find(x => x.id === a.planId); if (!pl) return null;
    if (a.kind === 'deload') return pl.forceDeload ? null : { pl };
    const d = (pl.days || []).find(x => x.id === a.dayId); const sl = d && d.slots.find(x => x.id === a.slotId); if (!sl) return null;
    if (a.kind === 'swap' && (!getEx(a.to) || getEx(a.to).hidden || !['home', 'gym'].includes(a.loc))) return null;
    if (a.kind === 'sets' && !(a.sets >= 1 && a.sets <= 6)) return null;
    if (a.kind === 'rr' && !(Array.isArray(a.rr) && a.rr[0] >= 3 && a.rr[1] <= 30 && a.rr[0] < a.rr[1])) return null;
    if (!['swap', 'sets', 'rr'].includes(a.kind)) return null;
    return { pl, d, sl };
  }
  // 3.27.1: ungelesen (noch nicht geöffnet) → ganz oben auf Heute
  function coachUnseen() { const c = FW.coach(); return !!(c && P() && !coachRec(c.id).closed && !coachRec(c.id).seen); }
  function coachCard() {
    const c = FW.coach(); if (!c || !P() || coachRec(c.id).closed) return '';
    const n = coachOpenN(c);
    const isNew = !coachRec(c.id).seen; // 3.27: ungelesen = auffällig (Navy, „Neu“)
    return `<button class="card row ${isNew ? 'navy coachnew' : ''}" style="width:100%;text-align:left;gap:12px" data-a="coachOpen"><div class="grow" style="min-width:0"><div class="eyebrow">Wochenbericht${isNew ? ' <span class="tagx">Neu</span>' : ''}</div><b class="clamp2">${esc(c.title)}</b><div class="small muted">${[n ? n + (n === 1 ? ' Vorschlag' : ' Vorschläge') + ' zum Annehmen' : 'Zum Lesen', (P().plans || []).some(x => x.learn && x.learn.pending && x.learn.pending.rep === c.id && !x.learn.pending.no) ? 'Volumen bestätigen' : (P().plans || []).some(x => x.learn && x.learn.last && x.learn.last.rep === c.id && !x.learn.last.undone) ? 'Volumen angepasst' : ''].filter(Boolean).join(' · ')}</div></div><span class="chev">${I.chev}</span></button>`;
  }
  async function exportData(src) {
    const d = src || { profile: st.profile, workouts: st.workouts, active: st.active };
    const data = JSON.stringify({ app: 'satzwerk', version: 2, appVersion: APP_VERSION, exported: new Date().toISOString(), profile: d.profile, workouts: d.workouts, active: d.active || null }, null, 1);
    const name = 'satzwerk-backup-' + E.todayISO() + '.json';
    const ok = msg => { toast(msg); if (!src && st.profile) { st.profile.lastExport = E.todayISO(); Store.saveProfile(); if (!st.ov) render(); } };
    try {
      const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
      if (dl) { await dl.save({ filename: name, data }); ok('Backup gespeichert'); return; }
    } catch (e) { if (e && e.code === 'declined') return; }
    try {
      const file = new File([data], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Satzwerk-Backup' }); ok('Backup geteilt'); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); ok('Backup erstellt'); return; } catch (e) { }
    try { await navigator.clipboard.writeText(data); ok('Backup in die Zwischenablage kopiert'); } catch (e) { toast('Export hier nicht möglich'); }
  }
  function validBackup(d) {
    return d && d.app === 'satzwerk' && d.profile && typeof d.profile === 'object' && Array.isArray(d.workouts || []) && (d.workouts || []).every(w => w && w.id && Array.isArray(w.exercises));
  }
  function importData(file) {
    const r = new FileReader();
    r.onload = () => {
      let d = null; try { d = JSON.parse(r.result); } catch (e) { }
      if (!validBackup(d)) { toast('Diese Datei ist kein Satzwerk-Backup'); return; }
      openSheet({ type: 'importPreview', d });
    };
    r.readAsText(file);
  }
  // Nach jedem Laden/Ersetzen von Daten (Import, Wiederherstellen)
  function afterDataLoad() {
    registerCustom(); exCache.clear(); st.workouts.sort((x, y) => (x.ts || 0) - (y.ts || 0));
    if (typeof normalizePlans === 'function') normalizePlans();
    applyHomeLoc(); try { applyTheme(); } catch (e) { }
    autoFreq(); setTimeout(() => miniSync(true), 500);
  }
  // 3.41: Wie oft trainiert er wirklich? Ohne eigene Wahl aus den letzten 8 Wochen erkennen (Trainings je trainierte Woche, mind. 2 Wochen) → settings.freqAuto
  function autoFreq() {
    const pr = P(); if (!pr) return; const se = pr.settings = pr.settings || {}; const from = E.todayISO(new Date(Date.now() - 56 * 864e5));
    const ws = st.workouts.filter(w => w.date >= from && (w.exercises || []).some(e => (e.sets || []).length)); const weeks = new Set(ws.map(w => E.todayISO(E.startOfWeek(new Date(w.date + 'T12:00:00')))));
    const v = weeks.size < 2 ? undefined : ws.length / weeks.size < 1.5 ? 1 : ws.length / weeks.size < 2.5 ? 2 : 3;
    if (se.freqAuto !== v) { if (v) se.freqAuto = v; else delete se.freqAuto; Store.saveProfile(); }
  }
  // Ersetzt alle Daten (vorher immer Backup.snapshot aufrufen)
  // 4.62.2: Solange Daten geladen oder ersetzt werden, zählt kein anderer Tipp (er würde gleich überschrieben). Hängt der Speicher, bleibt alles, wie es war.
  async function locked(fn) {
    if (st.lock) return; st.lock = true;
    const inTime = p => new Promise((ok, no) => { const h = setTimeout(() => no(new Error('zeit')), 5000); p.then(v => { clearTimeout(h); ok(v); }, e => { clearTimeout(h); no(e); }); });
    try { await fn(inTime); } catch (e) { if (!e || e.message !== 'zeit') throw e; toast('Hat nicht geklappt – es wurde nichts geändert. Bitte nochmal versuchen.', 5000); } finally { st.lock = false; }
  }
  function replaceAll(d) {
    const newIds = new Set((d.workouts || []).map(w => w.id));
    const gone = st.workouts.filter(w => !newIds.has(w.id)).map(w => w.id);
    st.profile = clone(d.profile) || null; st.workouts = cleanWs(clone(d.workouts || [])).list; st.active = cleanActive(clone(d.active) || null, st.workouts).a; st.profile = cleanProfile(st.profile).p; st.rest = null; st.hold = null;
    afterDataLoad();
    if (st.profile) Store.saveProfile(true); else LS.set('profile', null);
    FW.forget(gone); for (const id of gone) Store.deleteWorkout(id);
    if (Store.mode === 'db') for (const w of st.workouts) Store.saveWorkout(w); else { Store.wv++; LS.set('workouts', st.workouts); }
    Store.saveActive(true);
  }
  // 4.28: beim Zusammenführen nur ergänzen, was hier fehlt – Vorhandenes bleibt unverändert
  function mergeProfile(mine, other) {
    for (const k of ['exNotes', 'exW', 'exWT', 'exRR', 'restAdj', 'prog', 'uniSide', 'plat', 'coachDone', 'seen', 'cxNo', 'betterNo', 'swapNo', 'exNo', 'addNo', 'addNoN', 'gapNo', 'tagbNo', 'painLog', 'checks', 'pre']) {
      if (!other[k] || typeof other[k] !== 'object') continue; mine[k] = mine[k] || {};
      for (const id in other[k]) if (mine[k][id] === undefined) mine[k][id] = clone(other[k][id]);
    }
    const list = (get, set, key, order) => { const b = get(other) || []; if (!b.length) return; const a = (get(mine) || []).slice(); const seen = new Set(a.map(key)); for (const x of b) if (!seen.has(key(x))) { a.push(clone(x)); seen.add(key(x)); } if (order) a.sort(order); set(a); };
    const by = f => (x, y) => String(f(x)).localeCompare(String(f(y)), 'de', { numeric: true });
    list(p => p.favs, a => { mine.favs = a; }, x => x);
    list(p => p.plans, a => { mine.plans = a; }, x => x.id);
    list(p => p.bwLog, a => { mine.bwLog = a; }, x => x.d, by(x => x.d));
    list(p => p.checkins, a => { mine.checkins = a; }, x => x.week, by(x => x.week));
    list(p => p.recLog, a => { mine.recLog = a.slice(-400); }, x => x.id + '|' + x.date + '|' + x.sid, by(x => x.date));
    list(p => p.decLog, a => { mine.decLog = a.slice(-300); }, x => x.t + '|' + x.rule + '|' + x.area, by(x => x.t));
    list(p => p.mini && p.mini.log, a => { mine.mini = Object.assign({}, mine.mini, { log: a }); }, x => x.id, by(x => x.ts));
  }
  function mergeImport(d) {
    if (!st.profile) st.profile = clone(d.profile);
    else { // eigene Übungen ergänzen, damit importierte Trainings ihre Übungen finden
      const mine = st.profile.custom = st.profile.custom || []; const ids = new Set(mine.map(c => c.id));
      for (const c of d.profile.custom || []) if (!ids.has(c.id)) mine.push(c);
      mergeProfile(st.profile, d.profile || {});
    }
    const have = new Set(st.workouts.map(w => w.id)); let n = 0;
    for (const w of cleanWs(clone(d.workouts || [])).list) if (!have.has(w.id)) { st.workouts.push(w); n++; }
    if (st.profile.delW) { const back = new Set(st.workouts.map(w => w.id)); st.profile.delW = st.profile.delW.filter(x => !back.has(x.id)); } // wieder da = nicht mehr „gelöscht“
    st.workouts.sort((x, y) => (x.ts || 0) - (y.ts || 0));
    afterDataLoad(); Store.saveProfile(true);
    if (Store.mode === 'db') { for (const w of st.workouts) if (!have.has(w.id)) Store.saveWorkout(w); } else { Store.wv++; LS.set('workouts', st.workouts); }
    return n;
  }
  // Leistung fällt bei mehreren Grund-/Ergänzungsübungen zweimal hintereinander (> 3 %) → Deload vorschlagen
  // 3.66 (einmalig): automatische leichtere Woche, die vor 3.64 trotz wenig Training gestartet wurde (< 5 Einheiten in 21 Tagen, keine Formwerk-Signale), beenden
  /* 4.10 (Nutzerwunsch 20.12.: „noch eine Brust- und Rückenübung, mit etwas weniger Volumen starten, dann jede Woche anpassen“):
     einmalig im aktiven Plan am Studio-Ort: je 1 neue Übung mit 2 Sätzen für die Brust (obere Brust, Mehrgelenk) und den schwächeren Rückenteil
     (Latissimus oder oberer Rücken, andere Bewegung als vorhanden) in der Einheit, die am häufigsten läuft; dafür −1 Satz an einer Übung
     desselben Muskels mit ≥ 4 Sätzen (keine Grundübung). Neue Übung macht beim ersten Mal mehr Muskelkater (Repeated-Bout-Effekt) → klein anfangen,
     das Wochen-Lernen steigert danach. Sicherung `vor-plan-4.10`, Karte mit Rückgängig (learn.last), Entscheidungsprotokoll. */
  function dlFix() {
    const pr = P(); const p = plan(); if (!pr || !p || pr.dlFix366 || st.active) return; pr.dlFix366 = E.todayISO(); Store.saveProfile();
    const t = E.todayISO(); if (!p.deloadUntil || p.deloadUntil <= t || p.forceDeload || !pr.dlAsk) return;
    const start = new Date(pr.dlAsk + 'T12:00:00').getTime(); const n = st.workouts.filter(w => { const d = new Date(w.date + 'T12:00:00').getTime(); return d <= start && d > start - 21 * 864e5; }).length;
    const fs = FW.signals(); if (n >= 5 || (fs && fs.deload && fs.deload.count >= 2)) return;
    p.deloadUntil = null; p.meso.start = t; Store.saveProfile(); render(); toast('Leichtere Woche beendet: bei wenig Training bremst sie nur. Du trainierst wieder normal.', 7000);
  }
  /* 4.11 (Nutzerwunsch 20.12.: „optimal trainieren“): leichtere Woche nur bei echter Belastung (Regel 4.7: ≥ 7 Einheiten in 28 Tagen) – läuft eine automatische
     oder vorgeschlagene ohne diese Belastung (nicht von dir über „Deload jetzt“ gestartet = forceDeload), endet sie beim Start. */
  function dlLoadCheck() {
    const pr = P(); const p = plan(); if (!pr || !p || st.active || p.forceDeload) return; const t = E.todayISO();
    if (!p.deloadUntil || p.deloadUntil <= t) return;
    const d28 = E.todayISO(new Date(Date.now() - 28 * 864e5)); const n = st.workouts.filter(w => w.date >= d28 && (w.exercises || []).length).length; if (n >= 7) return;
    p.deloadUntil = null; p.meso.start = t; pr.dlAsk = t;
    decLog('deload-ende', 'Deload', 'Leichtere Woche', 'normal', n + ' Einheiten in 28 Tagen – zu wenig Belastung für eine leichtere Woche (nötig ≥ 7)', { exs: decMainIds() });
    Store.saveProfile(); render(); toast('Leichtere Woche beendet: bei ' + n + ' Einheiten in 4 Wochen bremst sie nur. Ab jetzt wieder volles Volumen.', 7000);
  }
  /* 4.11: einmalig den ersten Aufbauschritt Richtung optimales Volumen sofort (sonst erst nächste Woche). Schrittweise wie das Wochen-Lernen:
     je Muskel höchstens 2 Sätze mehr als jetzt, höchstens 1 neue Übung (Gewöhnung / weniger Muskelkater) – jede weitere Woche der nächste Schritt. */
  function ramp411() {
    const pr = P(); if (!pr || pr.ramp411 || st.active) return; const pl = plan(); if (!pl || !(pl.days || []).length) return;
    if (E.weekInfo(pl, pr).deload) return; const L = pl.learn = pl.learn || { auto: true }; if (L.auto === false) { pr.ramp411 = { date: E.todayISO(), skip: 'aus' }; Store.saveProfile(); return; }
    const wk = E.todayISO(E.startOfWeek()); pr.ramp411 = { date: E.todayISO() };
    Backup.snapshot('vor-volumen-4.11');
    const prev = L.last && !L.last.seen && L.last.wk === wk ? clone(L.last) : null;
    if (adjMode() === 'auto') { const ch = applyLearn(pl, wk); if (ch.length && prev && L.last) { L.last.ch = prev.ch.concat(L.last.ch); L.last.undo = prev.undo; } }
    else stagePlan(pl, null, wk);
    L.wk = wk; Store.saveProfile(true); render();
  }
  function capRest(r, slot, role) { return slot && slot.restOk ? r : Math.min(r, Math.max(E.restCap(role, P()), Math.min(+(slot || {}).rest || 0, E.restMax(P())))); } // 4.7: Pause nie über dem Deckel (außer bewusst länger gewählt)
  function deloadNeeded() {
    const p = plan(); st.dlWhy = null; st.dlList = null; st.dlLow = false; if (!p || E.weekInfo(p, P()).deload) return false;
    if (E.restedLately(p)) return false; // 3.39: Erholung hat schon stattgefunden (trainingsfreie Woche)
    const asked = P().dlAsk; if (asked && (Date.now() - new Date(asked + 'T12:00:00').getTime()) / 864e5 < 21) return false;
    // 4.7: Deload nur bei Bedarf – Belastung + Ermüdungszeichen (Entscheidung als reine Funktion E.deloadCheck)
    const ids = new Set(); for (const d of p.days) for (const sl of d.slots) if (sl.r === 'main' || sl.r === 'sec') for (const l of p.locs || []) if (sl.ex[l]) ids.add(sl.ex[l]);
    const bw = E.bodyweight(P()); const exs = [...ids].map(getEx).filter(ex => ex && ex.kind !== 'hold' && ex.kind !== 'int');
    const cut28 = E.todayISO(new Date(Date.now() - 28 * 864e5)), cut14 = E.todayISO(new Date(Date.now() - 14 * 864e5));
    const w28 = st.workouts.filter(w => w.date >= cut28);
    const eff = Object.values(E.weeklyMuscleSets(w28, cut28)).reduce((t, x) => t + x, 0);
    let r0 = 0, rt = 0; for (const w of st.workouts.filter(w => w.date >= cut14)) for (const e of w.exercises || []) { if (!ids.has(e.exId)) continue; for (const s0 of e.sets || []) { if (s0.done === false) continue; rt++; if (s0.rir === 0) r0++; } }
    let pl = 0, pd = 0; for (const w of st.workouts.slice(-3)) if (Array.isArray(w.pl)) for (const x of w.pl) { pl += x[1] || 0; pd += Math.min(x[1] || 0, x[2] || 0); }
    const fs = FW.signals();
    const res = E.deloadCheck({ w: E.weekInfo(p, P()).w, sessions28: w28.length, effSets28: eff,
      stalledN: exs.filter(ex => E.stalled(ex, histOf(ex.id), bw)).length, fallingN: exs.filter(ex => E.falling(ex, histOf(ex.id), bw)).length,
      fwCount: fs && fs.deload ? fs.deload.count : 0, r0Sets: r0, r0Total: rt, plRatio: st.workouts.length >= 3 && pl >= 10 ? pd / pl : null });
    st.dlWhy = res.why.length ? res.why.join(' · ') + '.' : null; st.dlList = res.why; st.dlLow = res.low;
    return res.need;
  }
  // Baseball & Co.: vor/an Spieltagen keine schweren Bein- oder Überkopf-Grundübungen
  function heavyDay(d, loc) { return d.slots.some(sl => sl.r === 'main' && (getEx(sl.ex[loc]) || {}).pat && ['squat', 'hinge', 'lunge', 'vpush'].includes(getEx(sl.ex[loc]).pat)); }
  function sportHint() {
    const sd = sportDaysEff(); const fp = FW.plan(); if ((!sd.length && !(fp && fp.baseballToday)) || st.active) return '';
    const ti = (new Date().getDay() + 6) % 7; const tm = (ti + 1) % 7;
    const today = fp && FW.today() ? !!fp.baseballToday : sd.includes(ti); // in Formwerk abgewählt/angetippt zählt
    const when = today ? 'Heute' : sd.includes(tm) ? 'Morgen' : ''; if (!when) return '';
    const rdy = FW.readyData(); if (rdy && !E.bbHurt(rdy)) return ''; // 3.27.6: mit Formwerk nur bei Schmerz/Muskelkater
    const p = plan(); const loc = st.homeLoc || defLoc(); const di = st.homeDay ?? nextDayIdx(); const d = p.days[di];
    if (!d || !heavyDay(d, loc)) return '';
    const alt = p.days.map((x, i) => ({ x, i })).find(o => o.i !== di && o.x.slots.some(s => s.ex[loc]) && !heavyDay(o.x, loc));
    return `<div class="card stack" style="gap:10px"><b>${when} ist Spiel-/Trainingstag</b><div class="small muted">„${esc(d.name)}“ hat schwere Bein- oder Überkopfübungen. Die stecken in den Beinen und Schultern, wenn du werfen und sprinten willst.</div>${alt ? `<button class="btn primary" data-a="homeDay" data-i="${alt.i}">„${esc(alt.x.name)}“ vorziehen</button>` : '<div class="small">Tipp: heute leichter (kürzere Einheit) oder einen Tag schieben.</div>'}</div>`;
  }
  function splitCard() {
    const pr = P(); const cur = plan();
    if (locs().length < 2 || !cur || cur.place || (pr.seen || {}).splitAsk || (pr.plans || []).some(x => x.place)) return '';
    return `<div class="card stack" style="gap:10px"><b>Eigene Pläne für Zuhause und Studio</b><div class="small muted">Teile „${esc(cur.name || cur.splitName)}“ in einen Zuhause- und einen Studio-Plan auf. Danach hat jeder Ort eigene Tage, Übungen und Sätze, und du kannst pro Ort mehrere Pläne anlegen. Verlauf und Rekorde bleiben, vorher wird gesichert.</div>
      <div class="row"><button class="btn primary grow" data-a="planSplit">Aufteilen</button><button class="btn ghost" data-a="splitLater">Später</button></div></div>`;
  }
  function noPlanCard() {
    const l = curLoc(); const old = (P().plans || []).find(x => !x.place);
    return `<div class="card navy stack" style="gap:12px"><div class="eyebrow">${LOCN[l]}</div><h2 style="font-size:26px">Noch kein Plan ${l === 'home' ? 'für Zuhause' : 'fürs Studio'}</h2><div class="small ink2">Lege einen an – die Übungen passen zu deinen Geräten ${l === 'home' ? 'zu Hause' : 'im Studio'}.</div>
      ${locSeg()}<button class="btn primary big" data-a="planNewAt" data-l="${l}">${I.plus} Neuer Plan</button>${old ? `<button class="btn" data-a="planSplit" data-id="${old.id}">„${esc(old.name || old.splitName)}“ aufteilen</button>` : ''}</div>`;
  }
  const locSeg = (cls) => locs().length > 1 ? `<div class="seg ${cls || 'onlight'}">${['home', 'gym'].map(l => `<button data-a="homeLoc" data-l="${l}" aria-pressed="${curLoc() === l}">${LOCN[l]}</button>`).join('')}</div>` : '';
  // 4.18: die App ergänzt Lücken nicht mehr selbst (vorher 3.65) – die Karte „Dein Plan hat Lücken“ fragt
  function newExRecent(days) {
    const lim = E.todayISO(new Date(Date.now() - (days || 7) * 864e5)); const pr = P(); if (!pr) return false;
    if ((pr.decLog || []).some(x => x.date > lim && ['plan-neu', 'luecke-auto', 'tag-b'].includes(x.rule))) return true;
    const L = (plan() || {}).learn; return !!(L && L.last && L.last.wk > lim && (L.last.ch || []).some(c => /^Neu: /.test(c)));
  }
  function gapAutoCard() {
    const ga = P().gapAuto; if (!ga || ga.seen || !(ga.added || []).length || st.active) return '';
    return `<div class="card stack" style="gap:10px"><b>Plan ergänzt</b><div class="small muted">Dein Plan hatte Lücken. Neu dabei: ${ga.added.map(x => esc(x.name) + ' (' + esc(x.day) + ')').join(', ')}.</div><div class="row" style="gap:8px"><button class="btn sm grow" data-a="gapOk">Passt</button><button class="btn ghost sm" data-a="gapUndo">Rückgängig</button></div></div>`;
  }
  function homeCards(add) {
    const p = P(); add('Sätze angepasst', volLastCard()); add('Eigene Pläne je Ort', splitCard());
    const g = (p.answers || {}).goal;
    if (!(p.seen || {}).recomp && ['muscle', 'fit', 'health'].includes(g)) add('Neues Ziel', `<div class="card stack" style="gap:10px"><b>Neues Ziel: Fett weg & Muskeln aufbauen</b><div class="small muted">Für die Zeit, in der du Körperfett verlierst: gleiche Übungen, etwas weniger Zusatzvolumen, Fokus darauf, die Kraft zu halten. Dein Plan bleibt, wie er ist.</div><div class="row"><button class="btn primary grow" data-a="recompYes">Umstellen</button><button class="btn grow" data-a="recompNo">Nein danke</button></div></div>`);
    add('Plan ergänzt', gapAutoCard()); if (tagbInfo()) add('Zweiter Tag', tagbCard());
    add(SPORT, sportHint()); add('Schmerz', physioHint()); add('Gewicht', cutHint()); add('Übung wieder dran', platDue());
    if (deloadNeeded()) add('Leichtere Woche', `<div class="card stack" style="gap:10px"><b>Leichtere Woche empfohlen</b><ul class="difflist">${(st.dlList || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul><div class="small muted">Eine leichtere Woche (−40 % Sätze, mehr Reserve) bringt dich danach meist stärker zurück.</div><div class="row"><button class="btn primary grow" data-a="dlYes">Deload starten</button><button class="btn grow" data-a="dlNo">Nein</button></div></div>`);
    const since = p.lastExport || ''; const nNew = st.workouts.filter(w => w.date > since).length;
    const days = since ? (Date.now() - new Date(since + 'T12:00:00').getTime()) / 864e5 : 999;
    const cs = Cloud.state(), cOn = !!Cloud.cfg();
    if (Store.mode !== 'db' && cOn && (cs.conflict || (cs.last ? Date.now() - cs.last > 7 * 864e5 : Date.now() - (cs.errAt || Date.now()) > 864e5 && cs.err))) add('Sicherung', `<button class="card row" style="width:100%;text-align:left;gap:12px" data-a="cloudSheet"><div class="grow"><b>Sicherung braucht dich kurz</b><div class="small muted">${cs.conflict ? 'Auf GitHub liegen Trainings, die hier fehlen' : 'Automatische Sicherung klappt seit ein paar Tagen nicht'}</div></div><span class="chev">${I.chev}</span></button>`);
    else if (SOLO && !cOn && nNew >= 3 && days > 14) add('Daten sichern', `<div class="card stack" style="gap:10px"><b>Daten sichern</b><div class="small muted">${nNew} Trainings liegen nur auf diesem Handy. Leg eine Datei in iCloud Drive oder Google Drive ab, dann geht nichts verloren.</div><div class="row" style="gap:8px"><button class="btn primary sm grow" data-a="exportData">Datei sichern</button><button class="btn ghost sm" data-a="cloudSheet">Automatisch online</button></div></div>`);
    else if (Store.mode !== 'db' && !cOn && !st.bkLater && nNew >= 3 && days > 14) add('Sicherung', `<button class="card row" style="width:100%;text-align:left;gap:12px" data-a="cloudSheet"><div class="grow"><b>Automatisch sichern</b><div class="small muted">${nNew} Trainings liegen nur auf diesem iPhone – einmal einrichten, dann nie mehr dran denken</div></div><span class="chev">${I.chev}</span></button>`);
  }

  /* ================= Eingaben ================= */
  const IN = {
    noteText(t) { st.sheet.v = t.value; },
    musMode(t) { A.musMode(t); },
    wList(t) { st.sheet.v = t.value; const el = $('#w-prev'); if (el) el.innerHTML = wChips(t.value); },
    plateW(t) { const v = num(t.value); if (v != null) { st.sheet.w = setVal('w', v); /* 4.64: eine riesige Zahl legte Millionen Scheiben auf und fror die App ein */ const el = $('#plateRes'); if (el) el.innerHTML = plateRes(st.sheet); } },
    // Suche: nur die Treffer neu zeichnen, Suchfeld und Tastatur bleiben unberührt
    libQ(t) { st.libQ = t.value; later('libQ', 120, () => { const el = $('#libRes'); if (el) el.innerHTML = libResults(); }); },
    chartEx(t) { st.chartEx = t.value; render(); },
    quiz(t) { const q = E.Q.find(x => x.id === t.dataset.q); const v = q.type === 'number' ? num(t.value) : t.value; st.ov.answers[q.id] = v; const b = $('[data-a="qNext"]'); if (b) b.disabled = !quizOk(q, v); },
    dbList(t) { st.ov.answers.dbSetup.list = t.value.split(/[\s;]+/).map(num).filter(x => x > 0); },
    dbNum(t) { const v = num(t.value); st.ov.answers.dbSetup[t.dataset.k] = v == null ? null : setVal('w', v); },
    cableNum(t) { const v = num(t.value); st.ov.answers.cableSetup[t.dataset.k] = v == null ? null : setVal('w', v); },
    draft(t) { const e = st.active.exercises[+t.dataset.i]; e.draft = Object.assign({}, e.draft, { [t.dataset.f]: num(t.value) }); Store.saveActive(); },
    rirVal(t) { st.sheet.vals[t.dataset.f] = num(t.value); },
    editSet(t) { const s = st.sheet; const entry = st.active.exercises[s.i]; const set = entry.sets.filter(x => x.done)[s.s]; const v = num(t.value); if (!set || v == null) return; set[t.dataset.k] = setVal(t.dataset.k, v); Store.saveActive(); }, // 4.39: leeres Feld ändert nichts (vorher 0), sofort gespeichert
    planName(t) { const x = (P().plans || []).find(p => p.id === t.dataset.id); if (x) { x.name = t.value; Store.saveProfile(); later('plR', 400, () => { if (!st.ov) render(); }); } },
    pnName(t) { st.sheet.name = t.value; },
    spDay(t) { const x = spCur(), d = x && x.days[st.sheet.d]; if (d && t.value.trim()) { d.name = t.value.trim(); spSaved(x); } },
    dayName(t) { const d = plan().days[st.sheet.d]; if (d) { d.name = t.value; touchPlan(); Store.saveProfile(); later('dnR', 400, () => { if (!st.ov) render(); }); } },
    slot(t) { const s = st.sheet; const sl = plan().days[s.d].slots[s.s]; const v = num(t.value); if (v == null) return; const k = t.dataset.k; touchPlan();
      if (k === 'sets') sl.sets = Math.max(1, Math.min(10, Math.round(v))); else if (k === 'rest') sl.rest = Math.max(15, Math.min(600, Math.round(v)));
      Store.saveProfile(); render(); },
    pickQ(t) { st.sheet.q = t.value; later('pickQ', 120, () => { const el = $('#pickRes'); if (el && st.sheet) el.innerHTML = pickResults(st.sheet); }); },
    iv(t) { T.iv[t.dataset.k] = Math.min(t.dataset.k === 'rounds' ? 99 : 3600, Math.max(0, Math.round(num(t.value) || 0))); },
    setNum(t) { const k = t.dataset.k, o = settings(), ch = { [k]: num(t.value), stepT: E.todayISO() }; if (k === 'stackStep' && !(o.cableStep > 0)) ch.cableStep = o.stackStep; /* Kabelturm bleibt, wie er war */ P().settings = Object.assign(o, ch); Store.saveProfile(); st.ev = (st.ev || 0) + 1; renderSheet(); render(); },
    importFile(t) { if (t.files && t.files[0]) importData(t.files[0]); t.value = ''; },
    cx(t) { const c = st.sheet.c; c[t.dataset.k] = t.value; if (t.dataset.k === 'kind') renderSheet(); if (t.dataset.k === 'name') { const h = $('#cx-hit'); if (h) h.innerHTML = cxHit(t.value, !!st.sheet.ret); } }
  };

  document.addEventListener('click', e => {
    if (st.lock || Date.now() < (st.noClickUntil || 0)) { e.preventDefault(); return; }
    st.ev = (st.ev || 0) + 1;
    const t = e.target.closest('[data-a]'); if (!t) return;
    if (t.tagName === 'INPUT' && t.type === 'checkbox') { /* Checkbox: Aktion nach Zustandswechsel */ }
    const fn = A[t.dataset.a]; if (!fn) return;
    if (t.dataset.a === 'scrim' && e.target !== t) return;
    if (!actx && settings().sound) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (err) { } }
    fn(t, e);
  });
  document.addEventListener('input', e => { const t = e.target; if (st.lock) return; st.ev = (st.ev || 0) + 1; if (t.dataset && t.dataset.in && IN[t.dataset.in] && t.type !== 'file' && t.tagName !== 'SELECT') IN[t.dataset.in](t); });
  document.addEventListener('change', e => { const t = e.target; if (st.lock) return; st.ev = (st.ev || 0) + 1; if (t.dataset && t.dataset.in && IN[t.dataset.in] && (t.type === 'file' || t.tagName === 'SELECT')) IN[t.dataset.in](t); });
  // Plan: Übung gedrückt halten und ziehen, um die Reihenfolge zu ändern
  let lp = null;
  function lpStart(el, y) {
    lp = { el, y0: y, dy: 0, active: false, d: +el.dataset.d, s: +el.dataset.s };
    lp.timer = setTimeout(() => {
      if (!lp) return;
      lp.active = true; buzz(15);
      const list = el.parentElement; lp.rows = [...list.querySelectorAll('[data-drag]')]; lp.s = lp.rows.indexOf(el); // Zeilen-Nummer (ausgeblendete Plätze zählen nicht)
      lp.rects = lp.rows.map(r => r.getBoundingClientRect()); lp.to = lp.s;
      el.classList.add('dragging'); lp.rows.forEach(r => { if (r !== el) r.classList.add('shift'); });
    }, 380);
  }
  function lpMove(y, e) {
    if (!lp) return; const dy = y - lp.y0;
    if (!lp.active) { if (Math.abs(dy) > 8) { clearTimeout(lp.timer); lp = null; } return; }
    if (e && e.cancelable) e.preventDefault();
    lp.dy = dy; lp.el.style.transform = `translateY(${dy}px) scale(1.02)`;
    const me = lp.rects[lp.s]; const mid = me.top + me.height / 2 + dy;
    let to = lp.s; lp.rects.forEach((r, i) => { const c = r.top + r.height / 2; if (i < lp.s && mid < c) to = Math.min(to, i); if (i > lp.s && mid > c) to = Math.max(to, i); });
    lp.to = to;
    lp.rows.forEach((r, i) => { if (i === lp.s) return; let sh = 0; if (lp.s < to && i > lp.s && i <= to) sh = -me.height; if (lp.s > to && i < lp.s && i >= to) sh = me.height; r.style.transform = sh ? `translateY(${sh}px)` : ''; });
  }
  function lpEnd() {
    if (!lp) return; clearTimeout(lp.timer); const L = lp; lp = null;
    if (!L.active) return;
    st.noClickUntil = Date.now() + 450;
    if (L.to !== L.s && L.el.dataset.drag === 'wo' && st.active) {
      const a = st.active; const curKey = a.cur != null && a.exercises[a.cur] ? a.exercises[a.cur].key : null;
      const [m] = a.exercises.splice(L.s, 1); a.exercises.splice(L.to, 0, m);
      if (curKey) a.cur = a.exercises.findIndex(e => e.key === curKey);
      Store.saveActive(); toast('Reihenfolge geändert');
    } else if (L.to !== L.s) { if (ordMove(plan().days[L.d], plan().place || st.planLoc || defLoc(), L.s, L.to)) { touchPlan(); Store.saveProfile(); toast('Reihenfolge geändert'); } else toast(ORD_NO, 3500); }
    render();
  }
  document.addEventListener('touchstart', e => { const el = e.target.closest && e.target.closest('[data-drag]'); if (el && !st.sheet) lpStart(el, e.touches[0].clientY); }, { passive: true });
  document.addEventListener('touchmove', e => { if (lp) lpMove(e.touches[0].clientY, e); }, { passive: false });
  document.addEventListener('touchend', lpEnd); document.addEventListener('touchcancel', lpEnd);
  document.addEventListener('mousedown', e => { const el = e.target.closest && e.target.closest('[data-drag]'); if (el && !st.sheet && e.button === 0) lpStart(el, e.clientY); });
  document.addEventListener('mousemove', e => { if (lp) lpMove(e.clientY, e); });
  document.addEventListener('mouseup', lpEnd);
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('[data-drag]')) e.preventDefault(); });

  // Wischen vom linken Rand zur Mitte = einen Schritt zurück (3.21, Nutzerwunsch 18.11., wie in Kochwerk)
  function goBack() {
    if (st.sheet) { const b = st.sheet.type === 'settings' && document.querySelector('#layer .setback'); if (b) { A.setSec(b); return true; } closeSheet(); return true; }
    if (st.ov) {
      if (st.ov.type === 'workout') { A.wMin(); return true; }
      if (st.ov.type === 'quiz') { A.qBack(); return true; }
      if (st.ov.type === 'result') { A.resultBack(); return true; }
      st.ov = null; render(); return true;
    }
    if (st.tab === 'plan' && st.planDay) { A.dayBack(); return true; }
    if (st.tab === 'plan' && (st.draft || st.planSee)) { A.spBack(); return true; }
    // Unteransichten: Fortschritt-Segment, ausgewählter Tag auf Heute, sonst zurück auf Heute
    if (st.tab === 'fortschritt' && st.anaFrom) { st.tab = st.anaFrom; st.anaFrom = ''; render(); window.scrollTo(0, 0); return true; }
    if (st.tab === 'fortschritt' && PSUB[st.progSeg]) { st.progSeg = PSUB[st.progSeg]; render(); window.scrollTo(0, 0); return true; }
    if (st.tab === 'fortschritt' && st.progSeg && st.progSeg !== 'overview') { st.progSeg = 'overview'; render(); window.scrollTo(0, 0); return true; }
    if (st.tab === 'heute' && st.homeDay != null) { st.homeDay = null; render(); window.scrollTo(0, 0); return true; }
    if (st.tab === 'timer') { st.tab = st.navFrom || 'heute'; render(); window.scrollTo(0, 0); return true; }
    if (st.tab !== 'heute') { st.tab = 'heute'; render(); window.scrollTo(0, 0); return true; }
    return false;
  }
  let edge = null;
  const edgeEl = () => { let el = $('#edgeBack'); if (!el) { el = document.createElement('div'); el.id = 'edgeBack'; el.innerHTML = I.back; document.body.appendChild(el); } return el; };
  document.addEventListener('touchstart', e => { const t = e.touches[0]; edge = t.clientX <= 28 && !lp ? { x: t.clientX, y: t.clientY, dx: 0 } : null; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!edge) return; const t = e.touches[0]; const dx = t.clientX - edge.x, dy = t.clientY - edge.y;
    if (Math.abs(dy) > 40 && Math.abs(dy) > dx) { edge = null; edgeEl().className = ''; return; }
    if (edge.page || (dx > 6 && Math.abs(dx) > Math.abs(dy) && Nav.canDrag() && motionOk())) { edge.page = true; edge.dx = dx; edge.t1 = Date.now(); edge.v = (dx - (edge.lx || 0)) / Math.max(1, edge.t1 - (edge.lt || edge.t1 - 16)); edge.lx = dx; edge.lt = edge.t1; Nav.move(dx); if (e.cancelable) e.preventDefault(); return; }
    edge.dx = dx; const el = edgeEl(); el.style.transform = `translate(${Math.min(60, dx * 0.5) - 44}px, ${t.clientY - 22}px)`; el.className = dx > 80 ? 'on ready' : 'on';
    if (dx > 10 && e.cancelable) e.preventDefault();
  }, { passive: false });
  const edgeEnd = () => { if (!edge) return; if (edge.page) { const d = edge; edge = null; Nav.end(d.dx, d.v || 0); return; } const ok = edge.dx > 80; edge = null; edgeEl().className = ''; if (ok) goBack(); };
  document.addEventListener('touchend', edgeEnd); document.addEventListener('touchcancel', () => { if (edge && edge.page) Nav.end(0, 0); edge = null; edgeEl().className = ''; });

  // Fenster nach unten wischen zum Schließen
  let drag = null;
  document.addEventListener('touchstart', e => {
    const sh = e.target.closest && e.target.closest('.sheet'); if (!sh) return;
    const onTop = e.target.closest('.sheettop');
    if (sh.scrollTop > 0 && !onTop) return;
    if (e.target.closest('input,textarea,select')) return;
    drag = { sh, y0: e.touches[0].clientY, dy: 0, top: !!onTop };
  }, { passive: true });
  let tch = null;
  document.addEventListener('touchstart', e => { tch = st.sheet ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (drag) {
      const dy = e.touches[0].clientY - drag.y0;
      if (dy <= 0 || (!drag.top && drag.sh.scrollTop > 0)) { drag.dy = 0; drag.sh.style.transform = ''; }
      else { drag.dy = dy; drag.sh.style.transition = 'none'; drag.sh.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); return; }
    }
    // Wischen im offenen Fenster darf nie die Seite dahinter bewegen
    if (!st.sheet || !tch || !e.cancelable) return;
    const t = e.touches[0]; const vertical = Math.abs(t.clientY - tch.y) > Math.abs(t.clientX - tch.x);
    if (!vertical || (e.target.closest && e.target.closest('input,textarea,select'))) return;
    const sh = e.target.closest && e.target.closest('.sheet');
    if (!sh) { e.preventDefault(); return; }
    if (sh.scrollHeight <= sh.clientHeight + 1) { e.preventDefault(); return; }
    const down = t.clientY > tch.y;
    if ((down && sh.scrollTop <= 0) || (!down && sh.scrollTop + sh.clientHeight >= sh.scrollHeight - 1)) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchend', () => {
    if (!drag) return; const d = drag; drag = null;
    if (d.dy > 90) { st.sheetFrom = d.dy; closeSheet(); }
    else if (d.dy > 0) { d.sh.style.transition = ''; d.sh.style.transform = ''; if (motionOk()) d.sh.animate([{ transform: `translateY(${d.dy}px)` }, { transform: 'translateY(0)' }], { duration: 320, easing: EASE }); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && st.sheet) closeSheet();
    if (e.key === 'Enter' && st.ov && st.ov.type === 'quiz' && e.target.tagName === 'INPUT') { const b = $('[data-a="qNext"]'); if (b && !b.disabled) quizNext(); }
  });
  // Sperren / App-Wechsel: sofort speichern; bei Rückkehr Zeiten nachziehen
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (st.active) { syncTimers(); Store.saveActive(true); } return; }
    if (st.ov && st.ov.type === 'workout') { keepAwake(true); timerTick(); renderRest(); }
  });
  window.addEventListener('pagehide', () => { if (st.active) { syncTimers(); Store.saveActive(true); } });

  setInterval(() => {
    timerTick();
  }, 250);

  /* ================= Start ================= */
  // 3.68: Wächter um die Aktionen legen (Plan: Sätze/Pause/Wdh., Löschen, Hinzufügen, Tauschen, Reihenfolge · Training: Reihenfolge, Zusatzsatz, Übung vorziehen)
  function wrapGuards() {
    // 4.8: großes Fenster nur bei Beschwerden und Satzdeckel; alles andere läuft sofort, mit einer Zeile (4 s) und – wo möglich – „Rückgängig“
    const HARD = /Beschwerden eingetragen|in dieser Einheit –|Sätze pro Woche \(Ziel|Sätze heute –|„nicht trainieren“/;
    const first = m => m.split(/(?<=[.!?])\s/)[0];
    const W = (name, check, undo) => { const f = A[name]; if (!f || f._g) return; const g = (t, e) => { if (st.guardOk) return f(t, e); let m = []; try { m = check(t) || []; } catch (x) { m = []; } m = [...new Set(m)];
      const hard = m.filter(x => HARD.test(x)), soft = m.filter(x => !HARD.test(x));
      const run = () => { const snap = undo && soft.length ? JSON.stringify(plan().days) : null; const r = f(t, e); if (soft.length) { st.guardUndo = snap; toast(first(soft[0]), 4000, snap ? { a: 'guardUndo', l: 'Rückgängig' } : undefined); } return r; };
      if (hard.length) guard(hard, run); else run(); }; g._g = true; A[name] = g; };
    const slotOf = () => { const s = st.sheet; return s && s.d != null && plan().days[s.d] ? plan().days[s.d].slots[s.s] : null; };
    const ss0 = A.slotStep; A.slotStep = (t, e) => { const r = ss0(t, e); const sl = slotOf(); if (sl && t.dataset.k === 'rest' && (sl.rest || 0) > E.restMax(P())) { sl.restOk = true; Store.saveProfile(); } return r; };
    W('slotStep', t => {
      const s = st.sheet, sl = slotOf(); if (!sl) return []; const k = t.dataset.k, d = +t.dataset.d; const loc = st.planLoc || defLoc(); const ex = getEx(sl.ex[loc]); const role = E.slotRole(sl, ex) || sl.r;
      if (k === 'sets') return guardPlan((c) => { const x = c.days[s.d].slots[s.s]; x.sets = Math.max(1, Math.min(10, (x.sets || 3) + d)); }, s.d);
      if (k === 'rest') { const r = (sl.rest || 90) + d; const out = []; if (d > 0 && r > E.restMax(P()) && !sl.restOk) out.push('Mehr als ' + mmss(E.restMax(P())) + ' Pause – das zieht das Training in die Länge. Bei Einbruch macht Satzwerk die späteren Sätze lieber etwas leichter.'); if (d < 0 && role === 'main' && r < 150) out.push('Grundübung mit weniger als 2:30 Pause – die Folgesätze verlieren deutlich Wiederholungen.'); return out; }
      return [];
    });
    W('slotDelYes', () => { const s = st.sheet; return guardPlan(c => { c.days[s.d].slots.splice(s.s, 1); }, s.d); }, true);
    W('addToPlanDo', t => { const di = +t.dataset.d, id = t.dataset.id; const ex = getEx(id); const loc = st.planLoc || defLoc(); return guardPlan(c => { c.days[di].slots.push({ id: 'g', p: [ex.pat], r: 'iso', sets: 3, ex: { [loc]: id } }); }, di).concat(guardEx(ex)); }, true);
    W('slotSwap', t => { const s = st.sheet, sl = slotOf(); if (!sl) return []; const loc = st.planLoc || defLoc(); const ex = getEx(t.dataset.id), old = getEx(sl.ex[loc]); return guardEx(ex, sl.r).concat(ex && ex.pat === 'scap' && old && old.pat !== 'scap' && !latIn(plan().days[s.d].slots.filter(x => x !== sl).map(x => x.ex[loc])) ? ['Ohne das Rudern fehlt an diesem Tag eine Übung für den Latissimus – Kelso Shrugs trainieren nur den oberen Rücken.'] : []).concat(guardPlan(c => { c.days[s.d].slots[s.s].ex[loc] = t.dataset.id; }, s.d)); }, true);
    W('slotMove', () => (st.guardMv ? [] : (st.guardMv = true, ['Die Reihenfolge im Training legt Satzwerk selbst fest: erst die schweren Übungen (priorisierte Muskeln zuerst), dann die kleinen (priorisierte zuerst), dann Rumpf. Die Reihenfolge hier wirkt nur innerhalb dieser Gruppen.'])));
    const heavy = en => { const ex = getEx(en.exId); return !!(ex && (ex.role === 'c' || ex.pat === 'scap')); }; // 4.58: Kelso Shrugs gehören direkt hinter das Rudern
    W('focusEx', t => { const i = +t.dataset.i; const en = st.active.exercises[i]; if (!en || heavy(en) || en.sets.some(x => x.done) || st.active.gWarnF) return [];
      if (!st.active.exercises.some((e2, j) => j !== i && heavy(e2) && !e2.sets.some(x => x.done) && !e2.closed)) return []; st.active.gWarnF = true; return ['Es sind noch schwere Übungen offen. ' + getEx(en.exId).name + ' jetzt vorzuziehen kostet Leistung bei den Grundübungen.']; });
    W('setPlus', t => { const en = st.active.exercises[+t.dataset.i]; const ex = getEx(en && en.exId); if (!ex) return []; const out = []; const S0 = exState(en);
      if (S0.rec && S0.rec.stop) out.push('Deine Leistung ist bei ' + ex.name + ' schon deutlich gefallen – ein weiterer Satz bringt wenig und kostet Erholung.');
      for (const m of ex.prim) { let n = 0; for (const e2 of st.active.exercises) { const x = getEx(e2.exId); if (!x) continue; const k = exState(e2).planned + (e2 === en ? 1 : 0); if (x.prim.includes(m)) n += k; else if ((x.sec || []).includes(m)) n += k * 0.5; } if (n > 11) out.push(MN(m) + ': ' + fmt(n, 1) + ' Sätze heute – mehr als ≈ 11 bringt in einer Einheit kaum noch etwas.'); }
      return out; });
  }
  if (SOLO) window.SatzApi = { st, P, plan, getEx, render, openSheet, closeSheet, toast, loc: () => st.homeLoc || defLoc(), save: () => Store.saveProfile() }; // 4.42: für die Einführung (tour.js)
  (async function boot() {
    try { wrapGuards(); } catch (e) { }
    if (/[?&]sanity=1/.test(location.search) && /[?&]kaputt=1/.test(location.search)) throw new Error('Probe'); // nur für tools/daten.test.js: Rettungsseite prüfen
    E.setEarly(!SOLO); // 4.59: früher steigern, nur für ihn
    await Store.init(); try { heal(); } catch (e) { ErrLog.add('Reparatur: ' + e.message, 'start'); }
    E.setWorkouts(() => st.workouts);
    // 3.6: neue Standardschrift (System) – alte Handschrift-Voreinstellung einmalig umstellen, wählbar bleibt sie
    if (st.profile && st.profile.settings && st.profile.settings.font === 'hand' && !(st.profile.seen || {}).sysfont) { delete st.profile.settings.font; st.profile.seen = Object.assign({}, st.profile.seen, { sysfont: true }); Store.saveProfile(); }
    normalizePlans(); try { onePlan444(); } catch (e) { } try { curls454(); } catch (e) { } try { back4571(); } catch (e) { } try { kelso458(); } catch (e) { } try { autoFreq(); } catch (e) { }
    try { decChecks(); decLogFill(); } catch (e) { }
    try { applyTheme(); } catch (e) { }
    applyHomeLoc(); if (!st.planLoc) st.planLoc = curLoc(); // zuletzt gewählter Ort bleibt, mit seinem Plan
    // Pausen bei Isolationsübungen 75 → 90 s (nur unveränderte empfohlene Pläne)
    // 3.15: Pausen, die noch auf altem Standard stehen, anheben (eigene Werte bleiben), vorher Sicherung
    if (((st.profile && st.profile.plans) || []).some(pl => (pl.restV || 1) < 3)) {
      Backup.snapshot('vor-pausen');
      const goal = E.baseGoal ? E.baseGoal((st.profile.answers || {}).goal) : (st.profile.answers || {}).goal;
      const OLD = { main: [90, 105, 120, 150], sec: [90, 105, 120], skill: [90, 120], iso: [45, 60, 75, 90], core: [45, 60] };
      for (const pl of st.profile.plans) if ((pl.restV || 1) < 3) { for (const d of pl.days || []) for (const sl of d.slots || []) if ((OLD[sl.r] || []).includes(sl.rest)) sl.rest = E.defaultRest(sl.r, pl.goal || goal); pl.restV = 3; }
      Store.saveProfile();
    }
    for (const pl of (st.profile && st.profile.plans) || []) if ((pl.restV || 1) < 2) { if (autoPlan(pl)) for (const d of pl.days) for (const sl of d.slots) if (sl.r === 'iso' && sl.rest === 75) sl.rest = 90; pl.restV = 2; Store.saveProfile(); }
    if (plan() && E.mesoBreak(plan())) { Store.saveProfile(); setTimeout(() => toast('Nach der Pause beginnt dein Zyklus neu mit der Einstiegswoche', 4000), 500); }
    if (!LS.get('meta')) LS.set('meta', { schema: 1 });
    registerCustom();
    if (st.profile && st.profile.health) { delete st.profile.health; Store.saveProfile(true); }
    let balCh = null; if (st.profile && st.profile.plan && st.profile.answers && !st.profile.plan.bal && autoPlan(st.profile.plan)) { Backup.snapshot('vor-update'); balCh = E.balancePlan(st.profile.plan, st.profile); Store.saveProfile(true); }
    // eigene Übungen, die jetzt fest eingebaut sind, warten auf Bestätigung (Karte auf Heute, cxReadyCard)
    if (st.profile && st.profile.plan && (st.profile.plan.v || 1) < E.PLAN_VERSION) { st.profile.plan.v = E.PLAN_VERSION; Store.saveProfile(true); } // 4.18: nie ungefragt neu bauen
    restoreTimers();
    render();
    // 4.19: Plateau-Finder – einmal beim Start, nochmal wenn Schlaf/Erholung aus Formwerk da sind
    setTimeout(() => { try { platScan(); } catch (e) { } if (FW.fetchHist) Promise.resolve(FW.fetchHist()).then(d => { if (d) try { platScan(); } catch (e) { } }); }, 3000);
    FW.init({ workouts: () => allW(), getEx, bwLog: () => (P() && P().bwLog) || [], onWeight: syncWeight, onChange(force) { try { if (st.profile && !st.active) weeklyLearn(); } catch (e) { } miniSync(); try { preFresh(); } catch (e) { } if (st.sheet && (st.sheet.type === 'formwerk' || st.sheet.type === 'time')) { if (force || st.sheet.type === 'time') renderSheet(); } else if (!st.ov && !st.sheet && (st.tab === 'heute' || st.tab === 'plan')) render(); } });
    setTimeout(() => { try { umbauAsk(); } catch (e) { } }, 900);
    setTimeout(() => miniSync(), 4000);
    if (PRE_ON) { setTimeout(() => preSend(true), 2500); window.addEventListener('online', () => setTimeout(() => preSend(true), 1500)); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(() => preSend(true), 1500); }); } // 4.56.1: Antworten ohne Netz nachreichen
    Cloud.auto(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') Cloud.flush(); else Cloud.soon(5000); }); window.addEventListener('online', () => Cloud.soon(2000));
    // Daten beschädigt oder verschwunden? Sicherungen anbieten
    let missing = false; try { missing = !st.profile && localStorage.getItem('satzsolo.profile') === null; } catch (e) { }
    if (st.corrupt || missing) Backup.list().then(l => { if (l.length || st.corrupt) A.backups(); });
    // Laufendes Training sofort wieder öffnen (iOS lädt die App nach Sperren/App-Wechsel oft neu)
    if (st.profile && st.profile.plan && st.active) {
      if (Date.now() - (st.active.start || 0) < 12 * 3600e3 && !idleActive()) openWorkout();
      else openSheet({ type: 'stale' });
    }
    // 3.33: kommt die App nach langer Pause zurück (ohne Neuladen), ebenfalls fragen
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && st.active && idleActive() && !(st.sheet && st.sheet.type === 'stale') && !st.rest) { st.ov = null; renderOverlay(); renderRest(); openSheet({ type: 'stale' }); } });
    if (balCh && balCh.length) setTimeout(() => openSheet({ type: 'balanceInfo', ch: balCh }), 700);
    // 3.24: leichtere Woche spätestens alle 6 Wochen – Zykluslänge einmalig auf 6 (alter Wert bleibt in meso.lenOld), vorher Sicherung
    if (((st.profile && st.profile.plans) || []).some(pl => pl.meso && !pl.mesoV)) { Backup.snapshot('vor-zyklus'); for (const pl of st.profile.plans) if (pl.meso && !pl.mesoV) { if (pl.meso.len !== 6) { pl.meso.lenOld = pl.meso.len; pl.meso.len = 6; } pl.mesoV = 2; } Store.saveProfile(true); }
    setTimeout(() => { try { dlFix(); } catch (e) { } }, 4000);
    setTimeout(() => { try { dlLoadCheck(); } catch (e) { } }, 3500);
    setTimeout(() => { try { ramp411(); } catch (e) { console.warn('ramp411', e); } }, 7000);
    setTimeout(() => { try { if (adjMode() === 'auto' && !st.active && P() && deloadNeeded()) { A.dlYes(); toast('Leichtere Woche gestartet (−40 % Sätze)' + (st.dlWhy ? ': ' + st.dlWhy : ''), 5000); } } catch (e) { } }, 4500);
    setTimeout(() => { try { weeklyLearn(); } catch (e) { console.warn('Volumen lernen', e); } }, 4000); // nach dem Formwerk-Abruf
  })().catch(rescue); // 4.61
  // Plausibilitäts-Prüfer (tools/sanity.js): nur mit ?sanity=1 – macht interne Rechnungen von außen prüfbar, ändert nichts
  if (/[?&]sanity=1/.test(location.search)) window.__SATZ = { startCalc, nextDayIdx, plan, P, st, dayAdjust, getEx, settings, M2G, E, learnRest, startWorkout, planDiff, pauseEasy, miniCalc, commitSet, exState, weeklyLearn, newLoad, Backup };
})();
