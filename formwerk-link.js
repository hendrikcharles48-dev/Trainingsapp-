/* Formwerk-Anbindung für Satzwerk – eigenständiges Modul (Schnittstelle: formwerk/SCHNITTSTELLE.md).
   - Sendet beendete Einheiten an den Formwerk-Worker (Abgleich über Prüfsummen: neue/geänderte/gelöschte).
     Offline bleibt nichts liegen: die Einheiten liegen ohnehin in Satzwerk, beim nächsten Abgleich gehen sie raus.
   - Liest die heutige Erholung + Empfehlung (rein lesend, ändert nichts am Plan).
   Satzwerk ruft nur auf: FormwerkLink.init({...}), .changed(), .card(), .sheet(). Alles andere ist intern.
   Speicher nur unter satzwerk.formwerk* (nie im Export, nie in Sicherungen). */
(function () {
  'use strict';
  const K = { cfg: 'satzwerk.formwerk', del: 'satzwerk.formwerkDel', sync: 'satzwerk.formwerkSync', today: 'satzwerk.formwerkToday', coach: 'satzwerk.formwerkCoach', ready: 'satzwerk.formwerkReady', ck: 'satzwerk.formwerkCk' };
  const WINDOW_DAYS = 45;
  const KEEP_DAYS = 395; // so lange behält der Worker Einheiten: nie Gesendetes wird bis dahin nachgeholt
  const MIN_WORKER = '2.21.0'; // älter kennt z. B. die Studio-Erinnerung nicht (Phase 2: Versionsprüfung)
  const vnum = v => String(v || '0').split('.').slice(0, 3).reduce((a, x) => a * 1000 + (parseInt(x, 10) || 0), 0);
  const SOLO = !!window.SOLO; // 4.33: Ausgabe für Freunde – keine Adresse vorbelegt, Verbindung nur mit eigenem Worker
  const DEFAULT_URL = SOLO ? '' : 'https://formwerk.hendrikcharles48.workers.dev'; // Adresse des Formwerk-Workers (kein Geheimnis)
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  let opt = { workouts: () => [], getEx: () => null, onChange: () => { }, bwLog: () => [], onWeight: () => { } };
  let timer = null, busy = false, msg = '';

  function cfg() { const c = get(K.cfg, null); return c && c.url && c.pw ? c : null; }
  function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

  // Satzwerk-Training → Schnittstellenformat
  function payload(w) {
    const exercises = (w.exercises || []).map(e => {
      const ex = opt.getEx(e.exId) || {};
      return {
        id: e.exId, name: ex.name || '', rd: e.rd ? 1 : undefined,
        muscles: { primary: (ex.prim || []).slice(), secondary: (ex.sec || []).slice() },
        sets: (e.sets || []).filter(s => s.done !== false).map(s => { const o = {}; if (s.reps != null) o.reps = s.reps; if (s.w != null) o.kg = s.w; if (s.sec != null) o.sec = s.sec; if (s.rir != null) o.rir = s.rir; if (s.band) o.band = s.band; return o; })
      };
    }).filter(e => e.sets.length);
    const end = w.ts || Date.parse(w.date + 'T18:00:00');
    const p = { id: String(w.id), date: w.date, start: w.dur > 0 && w.dur <= 5 * 3600 ? end - w.dur * 1000 : null, end, name: w.name || '', source: 'satzwerk', exercises };
    if (w.mini) p.mini = 1; // 3.48: Mini-Einheit – zählt für die Ermüdung, nicht als Trainingstag
    if (w.flags) { const f = {}; for (const k of ['deload', 'reduced', 'aborted', 'reentry']) if (w.flags[k]) f[k] = 1; p.flags = f; } // 4.19: für den Erholungswert-Check
    p.sig = hash(JSON.stringify(p));
    return p;
  }

  // Ein älterer Worker rät bei „gelb“ und nach Alkohol noch vom Steigern ab – Satzwerk 4.52 macht das nicht mehr (gleiche Texte wie Worker 2.31)
  const newTxt = t => String(t || '').replace('Sätze wie geplant, heute nicht steigern, eher 2 Wdh. Reserve.', 'Sätze und Gewicht wie geplant – der erste Satz zeigt, was heute geht, 1–2 Wdh. Reserve.').replace('Gestern Alkohol: Training geht, aber heute keine Steigerung und keine Rekordversuche – viel Wasser trinken.', 'Gestern Alkohol: Training wie geplant, viel Wasser trinken – der erste Satz zeigt, was geht.');
  async function api(path, o = {}) {
    const c = cfg(); if (!c) throw new Error('nicht eingerichtet');
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), o.timeout || 20000);
    try {
      const r = await fetch(c.url.replace(/\/+$/, '') + path, { method: o.method || 'GET', headers: Object.assign({ Authorization: 'Bearer ' + c.pw }, o.body || o.raw ? { 'Content-Type': 'application/json' } : {}), body: o.raw != null ? o.raw : o.body ? JSON.stringify(o.body) : undefined, signal: ctl.signal, cache: 'no-store' });
      if (o.text && r.ok) return await r.text();
      if (o.text && r.status === 404) return null;
      let j = null; try { j = await r.json(); } catch (e) { }
      if (!r.ok) throw new Error(r.status === 401 ? 'Passwort falsch' : (j && j.message) || 'Fehler ' + r.status);
      return j;
    } catch (e) { throw new Error(e.name === 'AbortError' ? 'Zeitüberschreitung' : e instanceof TypeError ? 'offline' : e.message); }
    finally { clearTimeout(tm); }
  }

  /* 4.28: im Worker wird nur gelöscht, was hier ausdrücklich gelöscht wurde. Vorher galt „fehlt auf diesem Gerät = gelöscht“ –
     ein neues oder geleertes Handy hätte dort beim zweiten Abgleich alle Einheiten entfernt. */
  const dayAgo = n => iso(new Date(Date.now() - n * 864e5));
  function pendingDel(all) { const ids = new Set(all.map(w => String(w.id))); return (get(K.del, []) || []).filter(id => !ids.has(id)); }
  function forget(list) { if (!list || !list.length) return; set(K.del, [...new Set((get(K.del, []) || []).concat(list.map(String)))].slice(-500)); clearTimeout(timer); if (cfg()) timer = setTimeout(sync, 4000); }

  async function sync() {
    if (!cfg() || busy || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    busy = true;
    const S = get(K.sync, { sent: {} });
    try {
      const all = opt.workouts() || [];
      const sent0 = S.sent || {};
      // letzte 45 Tage bei jeder Änderung; ältere, die noch nie angekommen sind, werden einmal nachgeholt
      const min = dayAgo(WINDOW_DAYS), old = dayAgo(KEEP_DAYS);
      const changed = all.filter(w => w.date >= old && (w.date >= min || !sent0[String(w.id)])).map(payload).filter(p => sent0[p.id] !== p.sig);
      const deleted = pendingDel(all);
      if (!changed.length && !deleted.length && S.last && Date.now() - S.last < 24 * 3600e3) { busy = false; return; }
      let res = null;
      for (let i = 0; i < Math.max(1, changed.length); i += 50) res = await api('/v1/sessions', { method: 'POST', body: { sessions: changed.slice(i, i + 50), deleted: i === 0 ? deleted : [] } });
      // Einmalig: bisherige Gewichtseinträge aus Satzwerk an Formwerk geben (überschreibt dort nichts)
      let bwSent = S.bwSent;
      if (!bwSent) { const log = (opt.bwLog() || []).filter(x => x && x.d && x.kg); if (log.length) await api('/v1/weight', { method: 'POST', body: { entries: log.map(x => ({ date: x.d, kg: x.kg, ifMissing: true, src: 'satzwerk' })) } }); bwSent = Date.now(); }
      // Der Worker meldet nur die letzten 60 Tage zurück (selbstheilend); für Älteres gilt der eigene Stand
      const since = dayAgo(58); const now = {}; for (const p of changed) now[p.id] = p.sig;
      const sent = {}; for (const w of all) { const id = String(w.id); if (w.date < since && (now[id] || sent0[id])) sent[id] = now[id] || sent0[id]; }
      Object.assign(sent, res ? res.have || now : sent0);
      set(K.sync, { sent, last: Date.now(), err: null, fails: 0, bwSent, wv: S.wv, wvAt: S.wvAt });
      if (res) set(K.del, (get(K.del, []) || []).filter(id => !deleted.includes(id) && !all.some(w => String(w.id) === id)));
      await checkWorker();
      if (changed.some(p => p.date === iso(new Date()))) refreshToday(true);
    } catch (e) {
      set(K.sync, Object.assign(S, { err: e.message, errAt: Date.now(), fails: (S.fails || 0) + 1 }));
    }
    busy = false;
  }

  // Versionsprüfung (höchstens einmal am Tag): meldet, wenn der Worker älter ist als das, was Satzwerk braucht
  async function checkWorker() {
    const S = get(K.sync, {}); if (S.wvAt && Date.now() - S.wvAt < 24 * 3600e3) return;
    try { const j = await api('/v1/ping', { timeout: 8000 }); set(K.sync, Object.assign(get(K.sync, {}), { wv: j && j.worker || null, wvAt: Date.now() })); } catch (e) { /* offline: später wieder */ }
  }
  // Zustand der Verbindung ohne Netz berechnet: für Hinweiszeile und Tests
  function health() {
    const c = cfg(); if (!c) return { configured: false };
    const S = get(K.sync, {}); const all = (opt.workouts() || []); const min = iso(new Date(Date.now() - WINDOW_DAYS * 864e5));
    const sent = S.sent || {};
    const pending = all.filter(w => w.date >= min).map(payload).filter(p => sent[p.id] !== p.sig).length + pendingDel(all).length;
    const ageH = S.last ? (Date.now() - S.last) / 3600e3 : null;
    const outdated = !!S.wv && vnum(S.wv) < vnum(MIN_WORKER);
    const failing = !!S.err && ((S.fails || 0) >= 3 || ageH == null || ageH > 48);
    const stale = pending > 0 && (ageH == null || ageH > 24);
    return { configured: true, last: S.last || null, err: S.err || null, fails: S.fails || 0, pending, ageH, worker: S.wv || null, minWorker: MIN_WORKER, outdated, failing, stale };
  }
  // Kurze Hinweiszeile für „Heute“ – nur bei echten Problemen (selten, damit sie ernst genommen wird)
  function nudge() {
    const h = health(); if (!h.configured) return '';
    let t = '', sub = '';
    if (h.outdated) { t = 'Formwerk-Worker ist veraltet'; sub = 'Version ' + h.worker + ', nötig ab ' + h.minWorker + '. Neue Funktionen (z. B. Erinnerungen) gehen erst nach dem Neubau.'; }
    else if (h.failing) { t = 'Abgleich mit Formwerk klappt nicht'; sub = (h.err || 'Fehler') + ' · deine Einheiten bleiben auf dem Gerät und gehen später raus.'; }
    else if (h.stale) { t = h.pending + (h.pending === 1 ? ' Einheit' : ' Einheiten') + ' noch nicht an Formwerk gesendet'; sub = 'Wird beim nächsten Abgleich nachgeholt.'; }
    if (!t) return '';
    return `<div class="card row"><div class="grow"><b>${esc(t)}</b><div class="small muted">${esc(sub)}</div></div><button class="btn sm" data-a="formwerkSheet">Ansehen</button></div>`;
  }

  // Tageszustand (Worker 2.7, /v1/readiness): Grundlage für Satzwerks Tagesanpassung. Höchstens alle 5 min neu holen.
  /* 4.19 (Plateau-Finder): Erholungszahl und Schlaf je Tag aus /v1/summary (90 Tage), höchstens einmal am Tag geholt und lokal gesammelt (≤ 400 Tage) – nichts Neues einzugeben */
  const HIST = 'satzwerk.formwerkHist'; let histBusy = null;
  function dayHist() { return (get(HIST, null) || {}).d || {}; }
  function fetchHist() {
    if (!cfg() || histBusy) return histBusy || Promise.resolve(null); const H = get(HIST, null) || { d: {} }; if (H.day === iso(new Date())) return Promise.resolve(H.d);
    histBusy = api('/v1/summary', { timeout: 30000 }).then(j => { const d = Object.assign({}, H.d); for (const x of (j && j.history) || []) if (x && x.date && (x.rec != null || x.sleep != null)) d[x.date] = { rec: x.rec ?? null, sleep: x.sleep ?? null };
      const cut = iso(new Date(Date.now() - 400 * 864e5)); for (const k of Object.keys(d)) if (k < cut) delete d[k]; if (j && j.history) set(HIST, { day: iso(new Date()), d }); return d; }).catch(() => null).finally(() => { histBusy = null; });
    return histBusy;
  }
  let readyBusy = null;
  function fetchReadiness(force) {
    if (!cfg() || readyBusy) return readyBusy;
    const R = get(K.ready, null); if (!force && R && R.data && R.data.date === iso(new Date()) && Date.now() - R.t < 5 * 60e3) return Promise.resolve(R.data);
    readyBusy = api('/v1/readiness').then(j => { if (j && j.date) set(K.ready, { t: Date.now(), data: j }); opt.onChange(true); return j; }).catch(() => null).finally(() => { readyBusy = null; });
    return readyBusy;
  }
  /* Mitteilung im Training (3.25): Abo anlegen (nur auf Tipp – iOS fragt dann nach Erlaubnis), Text-Schlüssel an den Service Worker geben */
  const keyBytes = b64 => { const p = b64.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(p + '='.repeat((4 - p.length % 4) % 4)), ch => ch.charCodeAt(0)); };
  async function swSend(msg) { const reg = await navigator.serviceWorker.ready; const t = reg.active || navigator.serviceWorker.controller; if (t) t.postMessage(msg); }
  async function liveEnable() {
    if (!cfg()) return { ok: false, error: 'Erst Formwerk verbinden.' };
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return { ok: false, error: 'Mitteilungen gehen nur, wenn Satzwerk auf dem Home-Bildschirm liegt (iOS 16.4 oder neuer).' };
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return { ok: false, error: 'Mitteilungen sind nicht erlaubt. iPhone: Einstellungen → Mitteilungen → Satzwerk.' };
      const reg = await navigator.serviceWorker.ready; const { key } = await api('/v1/push/key');
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
      const r = await api('/v1/push/subscribe', { method: 'POST', body: { sub: sub.toJSON() } });
      if (!r || !r.ok) return { ok: false, error: (r && r.error) || 'Anmelden fehlgeschlagen.' };
      await swSend({ type: 'live-cfg', cfg: { url: cfg().url, token: r.token } });
      return { ok: true };
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
  }
  async function liveDisable() { try { await api('/v1/push/off', { method: 'POST', body: {} }); await swSend({ type: 'live-cfg', cfg: null }); const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) { } }
  // Nachricht schicken (Fehler egal – die Mitteilung ist nur ein Zusatz)
  function live(m) { if (!cfg()) return; api('/v1/live', { method: 'POST', body: m, timeout: 8000 }).catch(() => { }); }
  async function refreshToday(quiet) {
    if (!cfg()) return;
    try { const j = await api('/v1/today'); set(K.today, { t: Date.now(), data: j }); if (j && j.weight) try { opt.onWeight(j.weight, j.weights || []); } catch (e) { } }
    catch (e) { const T = get(K.today, {}); set(K.today, Object.assign(T, { err: e.message })); }
    opt.onChange();
  }

  const COLOR = { green: '#7FBF9A', yellow: '#D9C27F', red: '#D98F8F', none: '#8D97A8' };
  // Kleine Karte für die Startseite (leer, wenn nicht eingerichtet oder keine Werte von heute)
  function card() {
    if (!cfg()) return '';
    const T = get(K.today, null); const d = T && T.data;
    if (!d || d.date !== iso(new Date())) return '';
    const r = d.recovery || {}, c = d.recommendation || {};
    const val = r.building ? 'Basis im Aufbau' : r.score == null ? 'noch keine Werte' : r.estimated ? '~' + r.score + ' % (geschätzt)' : r.score + ' %';
    const good = (c.good || []).slice(0, 4).join(', ');
    return `<button class="card fwcard" data-a="formwerkSheet" style="display:flex;align-items:center;gap:14px;width:100%;text-align:left;border:1px solid var(--line,#232A35);padding:14px 16px;min-height:64px;color:inherit">
      <span style="width:12px;height:12px;flex:0 0 12px;border-radius:50%;background:${COLOR[r.color] || COLOR.none}"></span>
      <span style="flex:1;min-width:0"><span style="display:block;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#8D97A8);font-weight:600">Formwerk · Erholung ${esc(val)}</span>
      <b style="display:block;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.title || '–')}</b>
      ${good ? `<span style="display:block;font-size:13px;color:var(--muted,#8D97A8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Gut heute: ${esc(good)}</span>` : ''}${(d.pain || []).length ? `<span style="display:block;font-size:13px;color:var(--highlight,#C9D8EA);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${d.pain.some(p => p.lvl >= 2) ? `Schonen: ${esc(d.pain.filter(p => p.lvl >= 2).map(p => p.label).join(', '))}` : `Leichter Schmerz: ${esc(d.pain.map(p => p.label).join(', '))}`}</span>` : ''}</span></button>`;
  }

  // Fenster „Formwerk“ (Einstellungen + heutige Details). Knöpfe über data-fw, nicht über Satzwerks data-a.
  function sheet() {
    const c = cfg() || get(K.cfg, {}) || {}; const S = get(K.sync, {}); const T = get(K.today, null); const d = T && T.data;
    const ago = t => { if (!t) return 'noch nie'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'gerade eben' : m < 60 ? 'vor ' + m + ' min' : m < 1440 ? 'vor ' + Math.round(m / 60) + ' h' : 'am ' + new Date(t).toLocaleDateString('de-DE'); };
    const today = d && d.date === iso(new Date()) ? d : null;
    return `<div class="stack"><div><div class="eyebrow">Anbindung</div><h2>${SOLO ? 'Uhr verbinden' : 'Formwerk'}</h2>
      <div class="small muted">${SOLO ? 'Satzwerk läuft komplett ohne Uhr. Mit einer Garmin kommen Schlaf und Erholung dazu und passen dein Training an. Dafür brauchst du die Begleit-App Formwerk mit einem eigenen kostenlosen Zugang – die Einrichtung macht am besten, wer dir Satzwerk geschickt hat. Apple Watch geht noch nicht.' : 'Satzwerk schickt jede beendete Einheit an Formwerk und zeigt hier die heutige Erholung. Am Plan ändert sich nichts.'}</div></div>
      ${today ? `<div class="card" style="border:1px solid var(--line)"><div class="eyebrow">Heute</div><b style="font-size:20px">${esc(today.recommendation.title)}</b><div class="small muted">Erholung ${today.recovery.building ? 'wird aufgebaut' : today.recovery.score == null ? '–' : today.recovery.score + ' %'}${today.recommendation.week ? ' · Kraft diese Woche ' + today.recommendation.week.done + '/' + today.recommendation.week.goal : ''}</div>
        <div class="small" style="margin-top:6px">${esc(newTxt(today.recommendation.text))}</div>${(today.recommendation.notes || []).map(n => `<div class="small muted" style="margin-top:4px">· ${esc(newTxt(n))}</div>`).join('')}</div>` : ''}
      <div><label class="lbl" for="fw-url">Worker-Adresse</label><input class="field" id="fw-url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://formwerk.….workers.dev" value="${esc(c.url || DEFAULT_URL)}"></div>
      <div><label class="lbl" for="fw-pw">App-Passwort</label><input class="field" id="fw-pw" type="password" autocomplete="current-password" value="${esc(c.pw || '')}"></div>
      <div class="small" id="fw-msg" style="min-height:20px;color:var(--muted)">${esc(msg || (cfg() ? 'Zuletzt abgeglichen: ' + ago(S.last) + (S.err ? ' · Fehler: ' + S.err : '') : 'Noch nicht verbunden.'))}</div>
      <button class="btn primary" data-fw="save">${cfg() ? 'Speichern & abgleichen' : 'Verbinden'}</button>
      ${cfg() ? '<button class="btn ghost danger" data-fw="off">Verbindung trennen</button>' : ''}</div>`;
  }

  async function save() {
    const url = (document.getElementById('fw-url') || {}).value || ''; const pw = (document.getElementById('fw-pw') || {}).value || '';
    const m = document.getElementById('fw-msg');
    if (!/^https:\/\/[^\s/]+\.[^\s/]+/.test(url.trim())) { if (m) m.textContent = 'Bitte die vollständige https-Adresse eingeben.'; return; }
    if (!pw.trim()) { if (m) m.textContent = 'Bitte das App-Passwort eingeben.'; return; }
    const prev = get(K.cfg, null);
    set(K.cfg, { url: url.trim().replace(/\/+$/, ''), pw: pw.trim() });
    if (m) m.textContent = 'Verbinde …';
    try {
      await api('/v1/ping');
      // neue Adresse = neuer Abgleich (alles im Fenster erneut senden)
      if (!prev || prev.url !== url.trim().replace(/\/+$/, '')) set(K.sync, { sent: {} });
      msg = 'Verbunden.'; await sync(); await refreshToday(true);
      const S = get(K.sync, {}); msg = S.err ? 'Verbunden, aber Abgleich fehlgeschlagen: ' + S.err : 'Verbunden und abgeglichen.';
    } catch (e) { set(K.cfg, prev); msg = 'Nicht verbunden: ' + e.message; }
    opt.onChange(true); setTimeout(() => { msg = ''; }, 8000);
  }
  function off() { try { localStorage.removeItem(K.cfg); localStorage.removeItem(K.sync); localStorage.removeItem(K.today); } catch (e) { } msg = 'Verbindung getrennt.'; opt.onChange(true); }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-fw]'); if (!b) return; e.preventDefault();
    if (b.dataset.fw === 'save') save(); else if (b.dataset.fw === 'off') off();
  });

  // Wochenbericht (von Claude, liegt im Worker unter /v1/coach) – höchstens alle 3 h holen
  async function refreshCoach(force) {
    if (!cfg()) return; const C = get(K.coach, null);
    if (!force && C && Date.now() - C.t < 3 * 3600e3) return;
    try { const j = await api('/v1/coach'); const old = C && C.data && C.data.id; set(K.coach, { t: Date.now(), data: (j && j.coach) || null }); if (((j && j.coach) || {}).id !== old) opt.onChange(); }
    catch (e) { /* offline: alten Bericht behalten */ }
  }

  // 4.49.1: an welchen Tagen gibt es einen vollständigen Morgen-Check? (nur die Daten, höchstens alle 30 min) – dann fragt Satzwerk den Muskelkater nicht noch mal
  function fetchCkDays() {
    const C = get(K.ck, null); if (!cfg() || SOLO || (C && Date.now() - C.t < 30 * 60e3)) return;
    api('/v1/checkin?days=16').then(j => { if (j && Array.isArray(j.checkins)) set(K.ck, { t: Date.now(), days: j.checkins.filter(c => c && c.date && !c.partial).map(c => c.date) }); }).catch(() => { });
  }

  window.FormwerkLink = {
    dayHist, fetchHist,
    // workouts(): alle gespeicherten Trainings, getEx(id): Übung mit prim/sec, onChange(): Ansicht neu zeichnen
    init(o) {
      opt = Object.assign(opt, o || {});
      if (!cfg()) return;
      setTimeout(sync, 2500);
      const T = get(K.today, null);
      if (!T || Date.now() - T.t > 5 * 60e3) setTimeout(() => refreshToday(true), 1200);
      setTimeout(() => refreshCoach(), 3000);
      setTimeout(() => fetchReadiness(), 900); setTimeout(fetchCkDays, 1100);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible' || !cfg()) return;
        const t = get(K.today, null); if (!t || Date.now() - t.t > 5 * 60e3) refreshToday(true);
        sync(); refreshCoach(); fetchReadiness(); fetchCkDays();
      });
      addEventListener('online', () => sync());
    },
    // nach jeder Änderung an Trainings (speichern/löschen) – gebündelt nach 4 s
    changed() { if (!cfg()) return; clearTimeout(timer); timer = setTimeout(sync, 4000); },
    forget,
    card, sheet,
    // Heutige Formwerk-Daten (nur wenn von heute) – Grundlage für Vorschläge in Satzwerk
    today() { const T = get(K.today, null); const d = T && T.data; return d && d.date === iso(new Date()) ? d : null; },
    plan() { const T = get(K.today, null); return cfg() && T && T.data && T.data.plan ? T.data.plan : null; }, // Baseball-Tage/gute Kraft-Tage gelten auch von gestern
    tfPrefill() { const d = this.today(); const p = d && d.prefill && d.prefill.tf; if (!p || (p.en == null && p.sl == null)) return {}; const o = { fw: p.why || 'Formwerk' }; if (p.en != null) o.en = p.en; if (p.sl != null) o.sl = p.sl; return o; },
    weekPrefill() { const d = this.today(); return (d && d.prefill && d.prefill.week) || null; },
    signals() { const d = this.today(); return (d && d.signals) || null; },
    fetchReadiness, liveEnable, liveDisable, live,
    // 3.49 / Worker 2.19: Woche (Studio, Rolle, Schritte) und Rolle von Hand abhaken
    week() { const d = this.today(); return (d && d.week) || null; },
    async ride(on) { const r = await api('/v1/ride', { method: 'POST', body: { on } }); const T = get(K.today, null); if (T && T.data && r && r.week) { T.data.week = r.week; set(K.today, T); } return r; },
    async goals(patch) { await api('/v1/settings', { method: 'PUT', body: patch }); const T = get(K.today, null); const w = T && T.data && T.data.week; if (w) { if (patch.rideGoal) w.ride.goal = patch.rideGoal; if (patch.stepGoal) w.steps.goal = patch.stepGoal; set(K.today, T); } refreshToday(true); },
    // 3.48 / Worker 2.17: Mini-Einheit – Stand für die Morgen-Mitteilung
    miniSync(body) { if (!cfg()) return; api('/v1/mini', { method: 'PUT', body, timeout: 8000 }).catch(() => { }); },
    // 3.37: Nachrichten an den Trainer (Worker 2.15) und kurzer Morgen-Check direkt aus Satzwerk
    async inbox() { try { const j = await api('/v1/inbox'); return (j && j.items) || []; } catch (e) { return null; } },
    async inboxSend(text) { return api('/v1/inbox', { method: 'POST', body: { text } }); },
    async quickCheck(body) { const j = await api('/v1/checkin', { method: 'POST', body: Object.assign({ date: iso(new Date()) }, body) }); if (readyBusy) await readyBusy; /* 4.56.1: eine Abfrage von vor dem Senden zählt nicht */ await fetchReadiness(true); return j; },
    ckDays() { const C = get(K.ck, null); return (cfg() && C && C.days) || []; },
    readyData() { const R = get(K.ready, null); return cfg() && R && R.data && R.data.date === iso(new Date()) ? R.data : null; },
    // Volumen-Signale (Worker 2.5): Erholung 7/28 Tage, Muskelkater nach dem Training je Gruppe – auch vom Vortag noch gültig
    volSignals() { const T = get(K.today, null); const d = T && T.data; return cfg() && d && d.vol && Date.now() - (T.t || 0) < 3 * 864e5 ? d.vol : null; },
    // Muskeln aus Formwerk für ein „Bereit-Training“: noch müde = auslassen, teilweise = eher meiden, Schmerz ab 2/5 = Stelle schonen
    readiness() {
      const d = this.today(); if (!d || !Array.isArray(d.muscles)) return null;
      const muscles = new Set(), partial = new Set(), inj = new Set(), labels = [], pain = [];
      for (const g of d.muscles) {
        if (g.status === 'tired') { (g.m || []).forEach(m => muscles.add(m)); labels.push(g.label); }
        else if (g.status === 'partial') (g.m || []).forEach(m => partial.add(m));
      }
      for (const p of d.pain || []) if (p.inj && p.lvl >= 2) { inj.add(p.inj); pain.push(p.label); }
      return muscles.size || inj.size ? { muscles, partial, inj, labels, pain } : null;
    },
    // Schmerz aus dem Formwerk-Morgen-Check: Hinweis bei Übungen, die diese Stelle belasten (ex.inj)
    painHint(ex) {
      const T = get(K.today, null); const d = T && T.data; if (!d || d.date !== iso(new Date()) || !ex || !ex.inj) return '';
      const hit = (d.pain || []).filter(p => p.inj && ex.inj.includes(p.inj) && p.lvl >= 2); if (!hit.length) return '';
      const p = hit[0];
      return `<div class="card flat small" style="border:1px solid var(--highlight,#C9D8EA);margin-top:8px"><b>${esc(p.label)} schmerzt heute (${p.lvl}/5)</b> – diese Übung belastet sie. ${p.lvl >= 4 ? 'Heute besser auslassen.' : 'Leichter oder über „Tauschen“ eine schonendere Variante wählen.'}${p.days >= 3 ? ' Seit mehreren Tagen – bitte abklären lassen.' : ''}</div>`;
    },
    // Sicherung von Satzwerk im Worker (Export-JSON). get → Objekt oder null (noch keine), Fehler werfen.
    async backupPut(text) { const r = await api('/v1/backup/satzwerk', { method: 'PUT', raw: text, timeout: 60000 }); if (!r || !r.ok) throw new Error((r && r.error) || 'Sicherung fehlgeschlagen'); return r; },
    async backupGet() { const t = await api('/v1/backup/satzwerk', { text: true, timeout: 60000 }); return t ? JSON.parse(t) : null; },
    configured: () => !!cfg(),
    coach() { const C = get(K.coach, null); return cfg() && C && C.data ? C.data : null; },
    refreshCoach,
    statusLine() { if (!cfg()) return 'Nicht verbunden'; const S = get(K.sync, {}); return S.err ? 'Fehler: ' + S.err : 'Verbunden' + (S.last ? ' · abgeglichen ' + new Date(S.last).toLocaleDateString('de-DE') : ''); },
    nudge, health,
    _payload: payload, _sync: sync, _checkWorker: checkWorker
  };
})();
