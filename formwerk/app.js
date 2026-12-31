/* Formwerk – Erholung & Belastung für Krafttraining. Die Berechnung passiert im Worker (formwerk-worker/src/model.js),
   die App zeigt an. Speicher nur mit Präfix „formwerk_“ (geteilte Adresse mit Satzwerk, Kochwerk …). */
(function () {
  'use strict';
  const VERSION = '2.7.0';
  /* Fehlerprotokoll (1.24): unerwartete Fehler landen lokal in `formwerk_errlog` (letzte 30), sonst passiert nichts. Mehr → „Fehlerprotokoll“ kopiert es. */
  const ErrLog = {
    list() { try { const l = JSON.parse(localStorage.getItem('formwerk_errlog') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } },
    add(msg, where) {
      try {
        const l = this.list(); const m = String(msg || 'Fehler').slice(0, 300), w = String(where || '').slice(0, 120); const last = l[l.length - 1];
        if (last && last.m === m && last.w === w) { last.n = (last.n || 1) + 1; last.t = Date.now(); } else l.push({ t: Date.now(), m, w, v: VERSION, n: 1 });
        localStorage.setItem('formwerk_errlog', JSON.stringify(l.slice(-30)));
      } catch (e) { }
    },
    text() { const l = this.list(); return l.length ? 'Formwerk ' + VERSION + ' – Fehlerprotokoll\n' + l.map(x => new Date(x.t).toLocaleString('de-DE') + ' · ' + x.m + (x.w ? ' · ' + x.w : '') + (x.n > 1 ? ' (×' + x.n + ')' : '')).join('\n') : 'Kein Fehler protokolliert.'; },
    clear() { try { localStorage.removeItem('formwerk_errlog'); } catch (e) { } }
  };
  window.addEventListener('error', e => ErrLog.add(e && e.message, ((e && e.filename) || '').split('/').pop() + ':' + ((e && e.lineno) || 0)));
  window.addEventListener('unhandledrejection', e => { const r = e && e.reason; ErrLog.add(r && r.message ? r.message : String(r), 'promise'); });
  // Vorbelegung der Worker-Adresse (keine Geheimnisse – das Passwort gibt der Nutzer einmal ein)
  const DEFAULT_URL = 'https://formwerk.hendrikcharles48.workers.dev';

  /* ---------- Speicher ---------- */
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('formwerk_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('formwerk_' + k, JSON.stringify(v)); } catch (e) { } },
    del(k) { try { localStorage.removeItem('formwerk_' + k); } catch (e) { } }
  };
  const st = {
    cfg: LS.get('cfg', null),            // {url, pw}
    data: LS.get('summary', null),       // letzte Zusammenfassung vom Worker
    fetchedAt: LS.get('fetchedAt', 0),   // wann die App sie geholt hat
    tab: LS.get('tab', 'heute'),
    range: LS.get('range', 7),
    loading: false, error: null, sel: {}
  };

  /* ---------- Helfer ---------- */
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (x, d = 0) => (x == null || isNaN(x) ? '–' : Number(x).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const hm = sec => { if (sec == null) return '–'; const m = Math.round(sec / 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const wd = iso => (new Date(iso + 'T12:00:00').getDay() + 6) % 7;
  const dShort = iso => DAYS[wd(iso)] + ' ' + +iso.slice(8, 10) + '.' + +iso.slice(5, 7) + '.';
  const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const clock = ts => new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const ago = ts => { const m = Math.round((Date.now() - ts) / 60000); if (m < 1) return 'gerade eben'; if (m < 60) return 'vor ' + m + ' min'; const h = Math.round(m / 60); if (h < 24) return 'vor ' + h + ' h'; return 'am ' + new Date(ts).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }); };
  const COL = { green: 'var(--green)', yellow: 'var(--yellow)', red: 'var(--red)', none: 'var(--muted)' };
  const COLTXT = { green: 'Gut erholt', yellow: 'Teilweise erholt', red: 'Wenig erholt', none: 'Keine Bewertung' };
  const I = {
    heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7.5-4.4-9.3-9.2C1.4 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 2.9 1.6-1.8 3-2.9 5-2.9 3.4 0 5.6 3.3 4.3 6.8-1.8 4.8-9.3 9.2-9.3 9.2z"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.5 2.5c.6 3.4-1.6 5-3.1 7-1.2 1.6-2.4 3.1-2.4 5.6A5 5 0 0 0 12 20.5a5.6 5.6 0 0 0 5.5-5.7c0-2.3-1-4.3-2.2-5.6-.3 1.4-1 2.4-2 3 .6-3.1-.2-6.8-.8-9.7z"/></svg>',
    pulse: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7.5-4.4-9.3-9.2C1.4 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 2.9 1.6-1.8 3-2.9 5-2.9 3.4 0 5.6 3.3 4.3 6.8-1.8 4.8-9.3 9.2-9.3 9.2z"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" stroke-width="3"/></svg>',
    hist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>',
    walk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4.5" r="1.8"/><path d="M8 21l2.6-6.2L9.5 11l2.8-3 2.6 3.2 3.1 1.1M9.5 11L7 12.6M12.3 15l2.2 2.4.8 3.6"/></svg>',
    glass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10l-.8 6.2a4.2 4.2 0 0 1-8.4 0L7 3zM12 13.5V20M8.5 20.5h7"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>'
  };
  function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms || 2400); }

  /* ---------- Worker ---------- */
  const base = () => ((st.cfg && st.cfg.url) || DEFAULT_URL).trim().replace(/\/+$/, '');
  async function api(path, opt = {}) {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), opt.timeout || 30000);
    try {
      const r = await fetch(base() + path, { method: opt.method || 'GET', headers: Object.assign({ Authorization: 'Bearer ' + (st.cfg ? st.cfg.pw : '') }, opt.body ? { 'Content-Type': 'application/json' } : {}), body: opt.body ? JSON.stringify(opt.body) : undefined, signal: ctl.signal, cache: 'no-store' });
      let j = null; try { j = await r.json(); } catch (e) { }
      if (!r.ok) { const err = new Error((j && j.message) || ('Fehler ' + r.status)); err.status = r.status; throw err; }
      return j;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Zeitüberschreitung – Worker antwortet nicht.');
      if (e instanceof TypeError) throw new Error('Keine Verbindung zum Worker (offline oder Adresse falsch).');
      throw e;
    } finally { clearTimeout(tm); }
  }
  async function load(force) {
    if (!st.cfg || st.loading) return;
    st.loading = true; st.error = null; renderHead();
    try {
      const j = await api('/v1/summary' + (force ? '?force=1' : ''));
      st.data = j; st.fetchedAt = Date.now(); LS.set('summary', j); LS.set('fetchedAt', st.fetchedAt);
    } catch (e) {
      st.error = e.message;
      if (e.status === 401) { toast('Passwort falsch – bitte neu eingeben'); }
    }
    st.loading = false; render(); suppSync(); bedSync();
  }

  /* ---------- Ansichten ---------- */
  /* 2.1 (Nutzerwunsch 18.12.): Kacheln lange gedrückt halten und verschieben, Reihenfolge je Seite in formwerk_tiles */
  const Tiles = (() => {
    const page = () => st.tab + (st.sub ? ':' + st.sub : '');
    const root = () => document.querySelector('#view > .stack') || document.querySelector('#view .stack');
    const FIX = /(^|\s)(banner|standrow|seg|chips|head|ptitle|eyebrow|sethead)(\s|$)/; // 2.3.4: Ringe, Gewicht, Tagesabfrage verschiebbar
    const movable = r => [...r.children].filter(c => !FIX.test(c.className) && c.offsetHeight > 0);
    const keysOf = list => {
      const base = list.map(c => { const cls = c.className.toString().split(/\s+/).filter(x => x && !/^(card|stack|section|flat|row|on|open|set|navy|cmp|tdrag)$/.test(x)).join('.').replace('minismall', 'minicard'); const h = c.querySelector('h1,h2,h3,.fhead b'); return [cls, h ? h.textContent.trim().slice(0, 30) : '']; });
      const cnt = {}; base.forEach(([c]) => { cnt[c] = (cnt[c] || 0) + 1; });
      const seen = {}; return base.map(([c, h]) => { let k = (!c || cnt[c] > 1) ? c + '|' + h : c; seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? k + '#' + seen[k] : k; });
    };
    function apply() {
      const r = root(); if (!r) return; const ord = ((LS.get('tiles', {}) || {})[page()]) || []; if (!ord.length) return;
      const items = movable(r); const keys = keysOf(items); const pos = k => { const i = ord.indexOf(k); return i < 0 ? 1e6 : i; };
      const idx = items.map((_, i) => i).filter(i => pos(keys[i]) < 1e6); const sorted = idx.slice().sort((a, b) => pos(keys[a]) - pos(keys[b]));
      if (sorted.every((v, i) => v === idx[i])) return;
      // Plätze der bekannten Kacheln neu belegen, alles andere bleibt stehen
      const ph = idx.map(() => document.createComment('')); idx.forEach((slot, n) => items[slot].replaceWith(ph[n]));
      idx.forEach((slot, n) => ph[n].replaceWith(items[sorted[n]])); // nur bekannte Kacheln umstellen, unbekannte bleiben (vorher verschwanden sie)
    }
    function save(r) { const ks = keysOf(movable(r)); LS.set('tiles', Object.assign({}, LS.get('tiles', {}), { [page()]: ks })); }
    let drag = null, timer = 0, sup = 0, late = false;
    const clear = () => { clearTimeout(timer); timer = 0; };
    function down(e) {
      if (st.sheet || document.querySelector('#layer .sheet') || (e.button != null && e.button > 0)) return; const r = root(); if (!r) return;
      let el = e.target; while (el && el.parentNode !== r) el = el.parentNode; if (!el || el.nodeType !== 1 || !movable(r).includes(el)) return;
      if (e.target.closest('input,textarea,select')) return;
      const x0 = e.clientX, y0 = e.clientY; clear();
      timer = setTimeout(() => { timer = 0; start(el, r, x0, y0, e.pointerId); }, 1000);
      const mv = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 12 && !drag) { clear(); off(); } }; const off = () => { removeEventListener('pointermove', mv, true); removeEventListener('pointerup', off, true); removeEventListener('pointercancel', off, true); };
      addEventListener('pointermove', mv, true); addEventListener('pointerup', off, true); addEventListener('pointercancel', off, true);
    }
    function start(el, r, x0, y0, pid) {
      if (!el.isConnected) return;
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
    return { apply, busy() { if (drag) late = true; return !!drag; }, reset() { LS.set('tiles', {}); render(); } };
  })();
  function render() {
    if (Tiles.busy()) return; // 2.4.5: neue Werte mitten im Verschieben brachen das Ziehen ab
    renderTabs();
    const v = $('#view');
    if (!st.cfg) v.innerHTML = setupView();
    else { if (st.sub === 'muskel' && !st.data) st.sub = null; const nav = Nav.before(); v.innerHTML = st.sub === 'muskel' ? muskelView() : st.tab === 'verlauf' ? histView() : st.tab === 'schlaf' ? sleepView() : st.tab === 'mehr' ? moreView() : todayView(); Tiles.apply(); Nav.after(nav); }
    requestAnimationFrame(animateRing);
  }
  // 2.2 (Nutzerwunsch 18.12.): Reihenfolge der unteren Reiter selbst wählbar (Mehr bleibt rechts)
  function tabOrder() { const def = ['heute', 'verlauf', 'schlaf']; const o = (LS.get('taborder', null) || []).filter(k => def.includes(k)); def.forEach(k => { if (!o.includes(k)) o.push(k); }); return o.filter((k, i) => o.indexOf(k) === i); }
  function renderTabs() {
    const TB = { heute: ['heute', 'Übersicht', I.today], verlauf: ['verlauf', 'Analyse', I.hist], schlaf: ['schlaf', 'Schlaf', I.moon] };
    const tabs = tabOrder().map(k => TB[k]).concat([['mehr', 'Mehr', I.more]]);
    const sp = (() => { const S = suppData(); const t = (S.log[dLocal()] || []); return S.list.length && S.list.some(x => !t.includes(x.id)); })();
    $('#tabs').hidden = !st.cfg;
    $('#tabs').innerHTML = tabs.map(([k, l, ic]) => `<button data-a="tab" data-k="${k}" ${st.tab === k ? 'aria-current="page"' : ''}>${ic}<span>${l}</span>${k === 'schlaf' && sp ? '<i class="tdot"></i>' : ''}</button>`).join('');
  }
  function renderHead() { const b = $('#refreshBtn'); if (b) b.classList.toggle('busy', st.loading); }

  function standLine() {
    const d = st.data; if (!d) return '';
    const lf = d.status && d.status.lastFetch;
    const cls = st.error || (d.status && d.status.error) ? 'err' : (Date.now() - (lf || 0) < 3 * 3600e3 ? 'fresh' : 'old');
    // „Uhr bis …“ = bis wann Garmin den heutigen Tag von der Uhr kennt (letzte Synchronisierung der Uhr)
    const up = d.vitals && d.vitals.syncedUntil && d.date === todayIso() ? d.vitals.syncedUntil : null;
    return `<div class="stand ${cls}"><i></i><span class="ell">${up ? 'Uhr synchronisiert ' + up + ' · ' : ''}Stand ${lf ? clock(lf) : '–'}${lf && Date.now() - lf > 20 * 3600e3 ? ' (' + ago(lf) + ')' : ''}</span></div>`;
  }
  function header(title) {
    return `<div class="head brandhead">${brandBar()}</div><div class="ptitle"><h1>${title}</h1>${standLine()}</div>`;
  }
  function banners() {
    const d = st.data; let h = '';
    if (st.error) h += `<div class="banner bad"><div><b>Nicht aktualisiert.</b> ${esc(st.error)}${d ? ' Angezeigt wird der letzte Stand.' : ''}</div></div>`;
    const stt = d && d.status;
    if (stt && stt.errorKind === 'key') h += `<div class="banner bad"><div><b>Garmin-Schlüssel abgelaufen oder ungültig.</b> Es kommen keine neuen Werte. So erneuern:
      <ol style="margin:6px 0 0;padding-left:18px"><li>In Safari <b>connect.garmin.com/app/settings/personalApiToken</b> → „Create Key“, längste Gültigkeit, kopieren.</li>
      <li>Cloudflare → Workers → <b>formwerk</b> → Settings → Variables and Secrets → bei <b>GARMIN_API_KEY</b> auf den Stift → neuen Schlüssel einfügen → Deploy.</li>
      <li>Hier nach unten ziehen.</li></ol>${stt.lastOk ? `<div class="tiny muted" style="margin-top:6px">Letzte Werte von ${dShort((x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'))(new Date(stt.lastOk)))}</div>` : ''}</div></div>`;
    else if (stt && stt.errorKind === 'rate') h += `<div class="banner warn"><div><b>Garmin bremst gerade.</b> Zu viele Abrufe – Formwerk versucht es in ein paar Minuten von selbst wieder.</div></div>`;
    else if (stt && stt.error) h += `<div class="banner warn"><div><b>Garmin meldet ein Problem.</b> ${esc(stt.error)}</div></div>`;
    // Uhr synchronisiert seit vielen Stunden nicht (Akku leer, Bluetooth aus, Garmin-App beendet)
    const wl = d && d.vitals && d.vitals.watchLast; const wlT = wl ? new Date(wl.length === 16 ? wl + ':00' : wl).getTime() : 0;
    if (wlT && Date.now() - wlT > 14 * 3600e3) h += `<div class="banner warn"><div><b>Die Uhr hat seit ${dShort(wl.slice(0, 10))}, ${wl.slice(11, 16)} Uhr nicht synchronisiert.</b> Garmin Connect öffnen. Akku der Uhr leer? Bluetooth an?</div></div>`;
    if (d && d.date && d.date !== todayIso() && !st.loading) h += `<div class="banner warn"><div>Die Daten sind vom ${dShort(d.date)} – zum Aktualisieren nach unten ziehen.</div></div>`;
    return h;
  }

  /* ----- Design 2.0 (Nutzerwunsch 17.12.: 1:1 wie die Vorlage, Navigation wie auf dem iPhone) ----- */
  const LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="lgF" x1="0" y1="1" x2="1" y2="0"><stop offset="0" style="stop-color:var(--b2,#1E5BFF)"/><stop offset=".6" style="stop-color:var(--g1,#2FA6FF)"/><stop offset="1" style="stop-color:var(--g2,#3DE0B0)"/></linearGradient></defs><path fill="url(#lgF)" d="M4 20c0-9 6-15 17-16-1 10-6 16-15 16.5 3-4 6-7 9.5-10-4 2.2-7.6 5.4-11.5 9.5z"/></svg>';
  const FG = { brust: ['chest'], lat: ['lats'], trapez: ['upperback'], ruecken: ['lats', 'upperback'], schultern: ['fdelt', 'sdelt', 'rdelt'], bizeps: ['biceps'], trizeps: ['triceps'], griff: ['forearms'], rumpf: ['abs', 'obliques', 'lowback'], vorn: ['quads'], hinten: ['glutes', 'hams'], waden: ['calves'] };
  const REG = { Oberkörper: ['brust', 'lat', 'trapez', 'ruecken', 'schultern', 'rumpf'], Arme: ['bizeps', 'trizeps', 'griff'], Beine: ['vorn', 'hinten', 'waden'] };
  const LVS = [['on', 'Gut erholt', 'trainieren'], ['mid', 'Teilweise erholt', 'mit Vorsicht'], ['low', 'Stark ermüdet', 'nicht trainieren']];
  const lvOf = g => g.pain >= 2 || g.status === 'tired' ? 'low' : g.status === 'partial' || g.pain === 1 || g.sore >= 2 ? 'mid' : 'on';
  function musInfo(d) {
    const ms = d.muscles || []; const rec = {}, lv = {}; for (const g of ms) { rec[g.k] = Math.max(0, Math.min(100, Math.round(100 - (g.pct || 0)))); lv[g.k] = lvOf(g); }
    // je Muskel (2.0.1): Satzwerks Stand satzwerk.musFat (nur lesen, gleiche Adresse) fortgeschrieben + Formwerk-Gruppen (Muskelkater/Schmerz/Baseball gewinnen)
    let own = {}; try { own = BodyFig.decay(JSON.parse(localStorage.getItem('satzwerk.musFat') || 'null')); } catch (e) { own = {}; }
    const pm = BodyFig.perMuscle(own, ms.map(g => ({ m: FG[g.k] || [], pct: g.pct || 0, pain: g.pain || 0, sore: g.sore || 0 })));
    const m = pm.lv;
    const reg = {}; for (const k in REG) { const a = REG[k].filter(x => rec[x] != null).map(x => rec[x]); reg[k] = !a.length ? 100 : Math.round(a.reduce((s, v) => s + v, 0) / a.length); }
    const mk = Object.keys(m); const n = Math.max(1, mk.length); const share = LVS.map(([c]) => Math.round(mk.filter(k => m[k] === c).length / n * 100));
    return { rec, lv, m, reg, share };
  }
  const regLv = v => v >= 75 ? 'on' : v >= 45 ? 'mid' : 'low';
  function userName() { try { const p = JSON.parse(localStorage.getItem('satzwerk.profile') || 'null'); const n = p && p.answers && p.answers.name; return n ? String(n).trim().slice(0, 30) : ''; } catch (e) { return ''; } }
  function spark(vals, col) {
    const v = vals.filter(x => x != null && !isNaN(x)); if (v.length < 2) return '';
    const W = 120, H = 30, mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1;
    const d = v.map((x, i) => (i ? 'L' : 'M') + (i * W / (v.length - 1)).toFixed(1) + ' ' + (H - 3 - (x - mn) / r * (H - 6)).toFixed(1)).join(' ');
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  function brandBar() {
    return `<div class="brand"><span class="logo">${LOGO}</span><b>Formwerk</b><span class="grow"></span><button class="iconbtn sm ${st.loading ? 'busy' : ''}" id="refreshBtn" data-a="refresh" aria-label="Aktualisieren">${I.refresh}</button></div>`;
  }
  function vitalTiles(d) {
    const v = d.vitals || {}, sl = d.sleep || {}, L = d.load || {}; const h = (d.history || []).slice(-10);
    const r = d.recovery || {}; const hp = (r.parts || []).find(p => p.k === 'hrv'), rp = (r.parts || []).find(p => p.k === 'rhr');
    const dl = (x, u, inv) => x == null ? '' : `<em class="${(inv ? -x : x) >= 0 ? 'up' : 'down'}">${x > 0 ? '▲ +' : x < 0 ? '▼ −' : ''}${fmt(Math.abs(x), u === 'bpm' ? 1 : 0)}${u === '%' ? ' %' : ''}</em>`;
    const t = (ic, cls, n, val, unit, delta, sp, a) => `<button class="vt ${cls}" data-a="${a}"><div class="vth"><i>${ic}</i><span>${n}</span><span class="grow"></span>${I.chev}</div><div class="vtv"><b class="num">${val}</b>${unit ? `<small>${unit}</small>` : ''}${delta || ''}</div>${sp}</button>`;
    return `<div class="vt4">
      ${t(I.moon, 'c-sleep', 'Schlaf', sl.has ? hm(sl.total) : '–', sl.has ? 'h' : '', sl.has && sl.ofAvg ? `<em class="${sl.ofAvg >= 100 ? 'up' : 'down'}">${sl.ofAvg} % vom Ø</em>` : '', spark(h.map(x => x.sleep), '#2F8BFF'), 'tab" data-k="schlaf')}
      ${t(I.heart, 'c-hrv', 'HRV', fmt(v.hrv), v.hrv != null ? 'ms' : '', hp && hp.deltaPct != null ? dl(hp.deltaPct, '%') : '', spark(h.map(x => x.hrv), '#34DFA0'), 'why')}
      ${t(I.flame, 'c-load', 'Belastung', L.score == null ? '–' : L.score, '/ 100', '', `<div class="pbar"><i style="width:${Math.max(3, Math.min(100, L.score || 0))}%"></i></div>`, 'tab" data-k="verlauf')}
      ${t(I.pulse, 'c-rhr', 'Ruhepuls', fmt(v.rhr), v.rhr != null ? 'bpm' : '', rp && rp.delta != null ? dl(rp.delta, 'bpm', true) : '', spark(h.map(x => x.rhr), '#9B6BFF'), 'why')}</div>`;
  }
  function muscleCard2(d) {
    const M = musInfo(d);
    return `<button class="card mcard" data-a="muskel"><div class="ctitle"><h3>Muskelstatus</h3><span class="aside">${I.chev}</span></div>
      <div class="mrow"><div class="mfig">${window.BodyFig ? BodyFig.img({ view: 'front', m: M.m }) : ''}</div><div class="mlist">${LVS.map(([c, n], i) => `<div><i class="dot ${c}"></i><span>${n}</span><b class="num">${M.share[i]} %</b></div>`).join('')}</div></div></button>`;
  }
  function muskelView() {
    const d = st.data; if (!d) return '';
    const M = musInfo(d); const view = st.musView || 'front'; const last = d.strength && d.strength.last;
    return `<div class="topbar"><button class="iconbtn" data-a="navBack" aria-label="Zurück">${I.back}</button><h1>Muskelregeneration</h1></div>
      <div class="stack"><div class="mstage"><button class="mbig" data-a="musFlip" aria-label="Figur drehen">${window.BodyFig ? BodyFig.img({ view, m: M.m }) : ''}<span class="flip">${view === 'back' ? 'Hinten' : 'Vorn'} · antippen zum Drehen</span></button>
        <div class="mtiles">${Object.keys(REG).map(k => `<div class="mt"><span>${k}</span><b class="num">${M.reg[k]} %</b><div class="mbar ${regLv(M.reg[k])}"><i style="width:${M.reg[k]}%"></i></div></div>`).join('')}</div></div>
        <div class="mleg">${LVS.map(([c, n], i) => `<div><i class="dot ${c}"></i><span>${n}<em>${M.share[i]} %</em></span></div>`).join('')}</div>
        ${muscleCard(d)}
        <div class="tiny muted" style="text-align:center">${last ? 'Letzte Einheit: ' + esc(last.name || 'Kraft') + ' · ' + (last.date === todayIso() ? 'heute' : dShort(last.date)) + ' · ' : ''}${window.BodyFig ? BodyFig.credit : ''}</div></div>`;
  }
  /* iOS-Navigation (wie Satzwerk 4.0): Tabs weich überblenden, Unterseite von rechts, zurück umgekehrt, vom linken Rand wischen */
  const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
  const inert = c => { c.setAttribute('inert', ''); c.querySelectorAll('[data-a],[id]').forEach(x => { x.removeAttribute('data-a'); if (x.id && x.tagName.toLowerCase() !== 'lineargradient') x.removeAttribute('id'); }); return c; };
  const motionOk = () => !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) && Element.prototype.animate;
  const Nav = {
    key: null, dep: 0, drag: null,
    cur() { return { k: st.cfg ? st.tab + '|' + (st.sub || '') : 'setup', d: st.sub ? 1 : 0 }; },
    before() {
      const c = this.cur(); const prev = this.key; this.key = c.k; const pd = this.dep; this.dep = c.d;
      if (prev == null || prev === c.k || !motionOk()) return null;
      let kind = c.d > pd ? 'push' : c.d < pd ? 'pop' : 'fade'; if (this.drag === 'done') { kind = 'popd'; this.drag = null; }
      const v = $('#view'); const g = document.createElement('div'); g.className = 'navghost'; g.setAttribute('aria-hidden', 'true');
      const inner = inert(v.cloneNode(true)); inner.removeAttribute('id'); inner.style.transform = `translateY(${-window.scrollY}px)`; g.appendChild(inner); return { kind, g };
    },
    after(n) {
      if (!n) return; const v = $('#view'); const g = n.g; const T = { duration: n.kind === 'fade' ? 220 : 460, easing: EASE }; document.body.appendChild(g);
      const done = a => a.finished.then(() => g.remove(), () => g.remove());
      if (n.kind === 'fade') { g.style.zIndex = 3; v.animate([{ opacity: .4 }, { opacity: 1 }], T); done(g.animate([{ opacity: 1 }, { opacity: 0 }], T)); return; }
      if (n.kind === 'push') { g.style.zIndex = 1; v.classList.add('navtop'); v.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], T).finished.then(() => v.classList.remove('navtop'), () => {}); done(g.animate([{ transform: 'translateX(0)', filter: 'brightness(1)' }, { transform: 'translateX(-30%)', filter: 'brightness(.6)' }], T)); return; }
      g.style.zIndex = 4; g.classList.add('shadowed');
      v.animate([{ transform: 'translateX(-30%)', filter: 'brightness(.6)' }, { transform: 'translateX(0)', filter: 'brightness(1)' }], n.kind === 'popd' ? { duration: 300, easing: EASE } : T);
      if (n.kind === 'popd') { g.remove(); return; } done(g.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }], T));
    },
    back() { if (st.sub) { st.sub = null; render(); window.scrollTo(0, 0); return true; } return false; }
  };
  let edge = null;
  document.addEventListener('touchstart', e => { const t = e.touches[0]; edge = t.clientX <= 28 && st.sub && !$('#layer').classList.contains('open') ? { x: t.clientX, y: t.clientY, dx: 0, v: 0, lt: Date.now() } : null; }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!edge) return; const t = e.touches[0]; const dx = t.clientX - edge.x, dy = t.clientY - edge.y;
    if (!edge.on) { if (Math.abs(dy) > 12 && Math.abs(dy) > dx) { edge = null; return; } if (dx < 6) return; edge.on = true; }
    const now = Date.now(); edge.v = (dx - edge.dx) / Math.max(1, now - edge.lt); edge.lt = now; edge.dx = dx;
    const v = $('#view'); v.classList.add('navtop', 'dragging'); v.style.transform = `translateX(${Math.max(0, dx)}px)`; if (e.cancelable) e.preventDefault();
  }, { passive: false });
  const edgeEnd = () => {
    if (!edge || !edge.on) { edge = null; return; } const { dx, v: vel } = edge; edge = null; const v = $('#view'); const from = `translateX(${Math.max(0, dx)}px)`;
    if (!(dx > innerWidth * 0.35 || (vel > 0.5 && dx > 30))) { v.style.transform = ''; v.animate([{ transform: from }, { transform: 'translateX(0)' }], { duration: 300, easing: EASE }).finished.then(() => v.classList.remove('navtop', 'dragging'), () => {}); return; }
    const a = v.animate([{ transform: from }, { transform: 'translateX(100%)' }], { duration: Math.max(120, 300 * (1 - dx / innerWidth)), easing: 'ease-out', fill: 'forwards' });
    a.finished.then(() => { v.classList.remove('navtop', 'dragging'); v.style.transform = ''; Nav.drag = 'done'; Nav.back(); a.cancel(); }, () => {});
  };
  document.addEventListener('touchend', edgeEnd); document.addEventListener('touchcancel', edgeEnd);
  // Fenster am Griff/oben nach unten ziehen schließt (wie iOS)
  let sd = null;
  document.addEventListener('touchstart', e => { const s = e.target.closest && e.target.closest('#layer .sheet'); sd = s && (s.scrollTop <= 0) && !e.target.closest('input,textarea,select') ? { s, y: e.touches[0].clientY, dy: 0, t: Date.now() } : null; }, { passive: true });
  document.addEventListener('touchmove', e => { if (!sd) return; const dy = e.touches[0].clientY - sd.y; if (dy <= 0 || sd.s.scrollTop > 0) { sd.dy = 0; sd.s.style.transform = ''; return; } sd.dy = dy; sd.s.style.transition = 'none'; sd.s.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchend', () => { if (!sd) return; const d = sd; sd = null; d.s.style.transition = ''; const vel = d.dy / Math.max(1, Date.now() - d.t); if (d.dy > 110 || (vel > 0.6 && d.dy > 40)) { d.s.style.transform = ''; closeSheet(); } else { d.s.style.transform = ''; } });

  /* ----- Heute ----- */
  function todayView() {
    const d = st.data;
    if (!d) return header('Heute') + banners() + (st.loading ? '<div class="stack"><div class="skeleton" style="height:340px"></div><div class="skeleton"></div><div class="skeleton"></div></div>' : `<div class="card"><p class="ink2" style="margin:0">Noch keine Daten. Nach unten ziehen oder oben rechts aktualisieren.</p></div>`);
    const eve = new Date().getHours() >= 18 || new Date().getHours() < 3;
    // 2.3.1: Tagesabfrage ganz oben, solange sie heute noch offen ist (danach kompakte Zeile an alter Stelle)
    const ckC = checkCard(d); const ckTop = ckC.includes('class="ckq"') ? ckC.replace('<div class="card">', '<div class="card cktop">') : '';   // 2.3.3: offen = fest oben, eigene Kachel-Anordnung verschiebt sie nicht
    return `<div class="head brandhead">${brandBar()}</div>` + `<div class="stack">${banners()}${ckTop}${eve && !regen(d) ? sleepLine(d) : ''}${ringCard(d)}${recCard(d)}${vitalTiles(d)}${nightCard(d)}${ckTop ? '' : checkCard(d)}${signalCard(d)}${muscleCard2(d)}${weekCard(d)}${weightNudge(d)}${loadCard(d)}${weightCard(d)}${bbCard(d)}<div class="standrow">${standLine()}</div></div>`;
  }
  // Diese Woche (1.15 / Worker 2.19): Studio, Rolle, Schritte auf einen Blick; Rolle zählt die Uhr, sonst von Hand
  function weekCard(d) {
    const w = d.week; if (!w) return '';
    const R = w.ride, S = w.steps, K = w.strength;
    const ins = d.body && d.body.insights && d.body.insights.strengthDays; const days = ins && ins.days && ins.days.length ? ins.days.join(' · ') : '';
    const ok = (a, b) => a >= b ? ' done' : '';
    const k = v => v == null ? '–' : v >= 10000 ? (v / 1000).toFixed(0) + 'k' : (v / 1000).toFixed(1).replace('.', ',') + 'k';
    let row = '';
    if (R.today) row = `<div class="wkrow"><div class="grow"><b>Rolle heute erledigt</b><div class="tiny muted">${R.today.min ? R.today.min + ' min · ' : ''}${R.today.src === 'garmin' ? 'von der Uhr' : 'von Hand abgehakt'}</div></div>${R.today.src === 'hand' ? '<button class="btn ghost sm" data-a="rideOff">Rückgängig</button>' : ''}</div>`;
    else if (R.due) row = `<div class="wkrow"><div class="grow"><b>Rolle heute dran</b><div class="tiny muted">30–45 min locker – du kannst dich noch unterhalten</div></div><button class="btn sm" data-a="rideOn">Gefahren</button></div>`;
    else if (R.done < R.goal) row = `<div class="wkrow"><div class="grow"><b>Rolle: heute Pause</b><div class="tiny muted">Jeden zweiten Tag reicht – noch ${R.goal - R.done} diese Woche</div></div><button class="btn ghost sm" data-a="rideOn">Doch gefahren</button></div>`;
    return `<div class="card"><div class="ctitle"><h3>Diese Woche</h3><span class="aside">${w.mini && w.mini.done ? '+ ' + w.mini.done + ' Mini' : ''}</span></div>
      <div class="wk3"><div class="${ok(K.done, K.goal)}"><b class="num">${K.done}/${K.goal}</b><span>Studio</span></div><div class="${ok(R.done, R.goal)}"><b class="num">${R.done}/${R.goal}</b><span>Rolle</span></div><div class="${ok(S.avg || 0, S.goal)}"><b class="num">${k(S.avg)}</b><span>Schritte Ø</span></div></div>
      ${row}<div class="wkfoot tiny muted">${S.today != null ? 'Heute ' + fmt(S.today) + ' Schritte · ' : ''}Ziel Ø ${fmt(S.goal)}${days ? ' · gute Kraft-Tage ' + esc(days) : ''}</div></div>`;
  }
  function ringCard(d) {
    const r = d.recovery, v = d.vitals;
    const score = r.score, col = r.color || 'none';
    const C = 2 * Math.PI * 100;
    // 1.17: kompakte Kopfkarte – Ring links, Status + Werte rechts; ohne Wert ein ruhiger Strich statt leerem Riesenring
    const center = score == null ? `<div class="big num dim">–</div><div class="lbl">Erholung</div>`
      : `<div class="big num">${r.estimated ? '<small style="margin:0 1px 0 0">~</small>' : ''}${score}<small>%</small></div><div class="lbl">${r.estimated ? 'geschätzt' : 'Readiness'}</div>`;
    const status = r.building ? `<div class="rstat"><b>Basis wird aufgebaut</b><span>${r.baseNights || 0} von 5 Nächten</span></div>`
      : score == null ? `<div class="rstat"><b>${d.sleep && d.sleep.reason === 'notWorn' ? 'Uhr nachts nicht getragen' : 'Warte auf die Nacht'}</b><span>${d.sleep && d.sleep.reason === 'notWorn' ? 'Erholung wird geschätzt' : 'Nach dem Aufwachen synchronisieren'}</span></div>`
      : `<button class="rstat rtap c-${col}" data-a="why" aria-label="Warum heute ${({ green: 'grün', yellow: 'gelb', red: 'rot' }[col] || '')}?"><b><i class="bg-${col}"></i>${COLTXT[col]}<em class="rchev">›</em></b><span>${r.estimated ? 'geschätzt' : r.provisional ? 'vorläufig' : 'gegen deine 30-Tage-Basis'}</span></button>`;
    const hp = (r.parts || []).find(p => p.k === 'hrv');
    const hrvDelta = hp ? hp.deltaPct : null;
    const rp = (r.parts || []).find(p => p.k === 'rhr');
    const rhrDelta = rp ? rp.delta : null;
    const sl = d.sleep;
    const hr = new Date().getHours(); const hi = hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Guten Tag' : 'Guten Abend'; const nm = userName();
    const say = score == null ? '' : col === 'green' ? 'Deine Regeneration sieht heute sehr gut aus.' : col === 'yellow' ? 'Heute teilweise erholt – mach es dir nicht zu schwer.' : col === 'red' ? 'Dein Körper braucht heute Erholung.' : '';
    void hrvDelta; void rhrDelta; void sl;
    return `<div class="card ringcard hero2"><div class="rtop">
      <div class="rside"><h1 class="hi">${hi}${nm ? ',<br>' + esc(nm) + '!' : '!'}</h1>${say ? `<p class="say">${say}</p>` : ''}${status}</div>
      <div class="ring" data-a="why"><svg viewBox="0 0 232 232"><defs><linearGradient id="rgF" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--b1,#2A6BFF)"/><stop offset=".55" style="stop-color:var(--g1,#2FB8F5)"/><stop offset="1" style="stop-color:var(--g2,#3DE0A6)"/></linearGradient></defs><circle class="trk" cx="116" cy="116" r="100" fill="none" stroke-width="16"/>
        <circle class="val" id="ringVal" cx="116" cy="116" r="100" fill="none" stroke="url(#rgF)" stroke-width="16" stroke-linecap="round" ${r.estimated ? 'opacity=".55"' : ''} stroke-dasharray="${C}" stroke-dashoffset="${C}" data-to="${C * (1 - (score || 0) / 100)}"/></svg>
        <div class="center">${center}</div></div></div>
    </div>`;
  }
  // Nacht ohne Messung: klar sagen und die eigene Schlafangabe abfragen (fließt in die geschätzte Erholung ein)
  function nightCard(d) {
    const r = d.recovery, s = d.sleep || {};
    const part = s.reason === 'partial' || r.partialNight;
    if (!r.estimated && s.reason !== 'notWorn' && !part) return '';
    const se = (d.body && d.body.flags && d.body.flags.sleepEst) || {};
    const hrs = [5, 6, 7, 8, 9], feel = ['schlecht', 'okay', 'gut'];
    const pill = (attr, label, on) => `<button class="ckpill ${on ? 'on' : ''}" ${attr}>${label}</button>`;
    return `<div class="card"><div class="ctitle"><h3>${part ? 'Nacht nur teilweise gemessen' : 'Nacht ohne Messung'}</h3><span class="aside">${s.noMeasureMin ? '~' + Math.round(s.noMeasureMin / 60) + ' h ohne Werte' : ''}</span></div>
      <p class="small ink2" style="margin:0 0 10px">${part ? `Die Uhr hat einen Teil der Nacht nicht gemessen – Garmin zeigt nur ${hm(s.total)} h Schlaf. Das zählt deshalb nicht als kurzer Schlaf; HRV und Ruhepuls zählen weiter.` : `Die Uhr hat heute Nacht nichts gemessen. Die Erholung ist deshalb ${r.estimated && r.estBase != null ? 'aus deinen letzten Tagen geschätzt' : 'geschätzt'}; der Ruhepuls von heute ist ein Tageswert und zählt nicht.`} Wie hast du geschlafen?</p>
      <div class="ckpills" style="flex-wrap:wrap">${hrs.map(h => pill(`data-a="nightSet" data-h="${h}"`, (h === 5 ? '≤ 5' : h === 9 ? '9+' : h) + ' h', se.h === h)).join('')}</div>
      <div class="ckpills" style="margin-top:6px">${feel.map((l, q) => pill(`data-a="nightSet" data-q="${q}"`, l, se.h && se.q === q)).join('')}</div>
      <div class="tiny muted" style="margin-top:8px">Für echte Werte: Uhr nachts tragen, laden lieber tagsüber.</div></div>`;
  }
  function animateRing() { const c = $('#ringVal'); if (c) c.style.strokeDashoffset = c.dataset.to; }

  // Ein älterer Worker rät bei „gelb“ und nach Alkohol noch vom Steigern ab – Satzwerk 4.52 macht das nicht mehr (gleiche Texte wie Worker 2.31)
  const newTxt = t => String(t || '').replace('Sätze wie geplant, heute nicht steigern, eher 2 Wdh. Reserve.', 'Sätze und Gewicht wie geplant – der erste Satz zeigt, was heute geht, 1–2 Wdh. Reserve.').replace('Gestern Alkohol: Training geht, aber heute keine Steigerung und keine Rekordversuche – viel Wasser trinken.', 'Gestern Alkohol: Training wie geplant, viel Wasser trinken – der erste Satz zeigt, was geht.').replace(/(\d{2})\.(\d)(?!\d)/g, '$1,$2');
  // 1.10 (Nutzerwunsch 19.11.): eine kompakte Zusammenfassung – wie fit, was das fürs Training heißt, nichts doppelt
  function recCard(d) {
    const c = d.recommendation; const w = c.week || { done: 0, goal: 2 };
    const dots = Array.from({ length: Math.max(w.goal, w.done) }, (_, i) => `<i class="${i < w.done ? 'on' : ''}"></i>`).join('');
    const days = d.body && d.body.insights && d.body.insights.strengthDays.days.length ? d.body.insights.strengthDays.days.join(' · ') : '';
    const good = c.good && c.good.length && c.level !== 'rest' && c.level !== 'done' ? c.good.slice(0, 4) : [];
    const avoid = c.avoid && c.avoid.length && c.level !== 'rest' && c.level !== 'done' ? c.avoid : [];
    const notes = (c.notes || []).slice(0, 2);
    return `<div class="card navy rec compact"><div class="rrow"><i class="ric">${I.bulb}</i><div class="grow"><b>Deine Tagesempfehlung</b><span>${esc(c.title)}</span></div></div><p>${esc(newTxt(c.text))}</p>
      ${good.length ? `<div class="pills"><span class="pl">Gut</span>${good.map(g => `<span class="pill">${esc(g)}</span>`).join('')}</div>` : ''}
      ${avoid.length ? `<div class="pills"><span class="pl">Schonen</span>${avoid.map(g => `<span class="pill dim">${esc(g)}</span>`).join('')}</div>` : ''}
      ${notes.length ? `<ul class="notes">${notes.map(n => `<li>${esc(newTxt(n))}</li>`).join('')}</ul>` : ''}
      ${regenHtml(d)}
      ${d.week ? '' : `<div class="weekdots"><div class="dots">${dots}</div><span>${w.done} von ${w.goal} diese Woche${days ? ' · gute Tage ' + esc(days) : ''}</span></div>`}</div>`;
  }

  function muscleCard(d) {
    const ms = d.muscles || []; const last = d.strength && d.strength.last;
    const txt = m => m.pain >= 2 ? 'Schmerz stark · schonen' : m.pain === 1 ? 'Schmerz leicht · weniger' : m.sore ? 'Muskelkater ' + SORE_L[m.sore] : m.status === 'fresh' ? 'erholt' : (m.status === 'tired' ? 'ermüdet' : 'teilweise') + (m.readyIn ? ' · ~' + (m.readyIn >= 36 ? Math.round(m.readyIn / 24) + ' T' : m.readyIn + ' h') : '');
    const lastTxt = last ? `${esc(last.name || 'Kraft')} · ${last.date === todayIso() ? 'heute' : dShort(last.date)}` : 'Noch keine Einheit von Satzwerk';
    return `<div class="card"><div class="ctitle"><h3>Muskelgruppen</h3><span class="aside ell">${lastTxt}</span></div>
      <div class="muscles">${ms.map(m => `<div class="mus ${m.status}"><div class="top"><b class="ell">${esc(m.label)}</b><span>${txt(m)}</span></div><div class="bar"><i style="width:${Math.max(3, m.pct)}%"></i></div></div>`).join('')}</div>
      <div class="legend"><span><i style="background:var(--accent)"></i>erholt</span><span><i style="background:var(--yellow)"></i>teilweise</span><span><i style="background:var(--red)"></i>ermüdet</span><span>Balken = Restermüdung</span></div></div>`;
  }

  function sleepTime(ts, local) { return ts ? new Date(ts).toLocaleTimeString('de-DE', Object.assign({ hour: '2-digit', minute: '2-digit' }, local ? { timeZone: 'UTC' } : {})) : null; }
  /* 1.20 (Nutzerwunsch 17.12.): Schlaf-Plan aus den letzten 14 Nächten – wann ins Bett (übliche Aufwachzeit − Bedarf − 15 min Einschlafen),
     wie viel im Schnitt fehlt, wie stark die Einschlafzeit schwankt. Nur Hinweise, keine medizinischen Aussagen. */
  // 1.22 (Nutzerwunsch 17.12.: übersichtlicher): eigener Reiter „Schlaf“ – Schlaf-Plan, letzte Nacht, Supplemente; auf Heute abends nur eine Zeile
  function sleepView() {
    const d = st.data;
    if (!d) return header('Schlaf') + banners() + '<div class="card"><p class="ink2" style="margin:0">Noch keine Daten.</p></div>';
    return header('Schlaf') + `<div class="stack">${banners()}${sleepHero(d)}${sleepPlan(d)}${suppCard()}${sleepCard(d)}</div>`;
  }
  // Schlafdetails wie Vorlage: Ring mit Mond, Gesamtschlaf, Schlafwert und Tiefschlaf, ruhige Rückmeldung
  function sleepHero(d) {
    const s = d.sleep || {}; if (!s.has) return '';
    const need = (s.need || 8 * 3600); const C = 2 * Math.PI * 100; const f = Math.max(0.02, Math.min(1, s.total / need));
    const good = s.ofAvg != null ? s.ofAvg >= 100 : !s.short;
    return `<div class="card shero"><div class="sring"><svg viewBox="0 0 232 232"><defs><linearGradient id="rgS" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2A6BFF"/><stop offset="1" stop-color="#22C3F3"/></linearGradient></defs><circle class="trk" cx="116" cy="116" r="100" fill="none" stroke-width="14"/><circle cx="116" cy="116" r="100" fill="none" stroke="url(#rgS)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - f)).toFixed(1)}" transform="rotate(-90 116 116)"/></svg>
      <div class="center"><i>${I.moon}</i><b class="num">${Math.floor(Math.round(s.total / 60) / 60)}<small>h</small> ${Math.round(s.total / 60) % 60}<small>min</small></b><span>Gesamtschlaf</span></div></div>
      <div class="smet"><div><span>Schlafwert</span><b class="num">${s.score != null ? s.score : '–'}</b></div><div><span>Tiefschlaf</span><b class="num">${s.deep != null ? hm(s.deep) + ' h' : '–'}</b></div></div>
      <div class="smsg ${good ? 'ok' : ''}"><i>${good ? I.check : I.info}</i><span>${good ? ((d.recovery || {}).color === 'green' ? 'Dein Schlaf war erholsam. Du bist gut regeneriert.' : 'Du hast lang genug geschlafen. Ganz erholt bist du trotzdem noch nicht.') : 'Dein Schlaf war kürzer als sonst. Heute lieber früher ins Bett.'}</span></div></div>`;
  }
  function sleepLine(d) {
    const h = document.createElement('div'); h.innerHTML = sleepPlan(d);
    const v = h.querySelector('.bigval'); if (!v) return '';
    const lbl = h.querySelector('.bigval').previousElementSibling; const w = h.querySelector('.bigval + .small');
    return `<button class="card" data-a="tab" data-k="schlaf" style="display:flex;align-items:center;justify-content:space-between;gap:12px;text-align:left;width:100%;min-height:56px"><div><div class="tiny muted">${lbl ? lbl.textContent : 'Schlaf'}</div><b class="num" style="font-size:22px">${v.textContent}</b>${w ? `<div class="tiny" style="color:var(--accent)">${w.textContent}</div>` : ''}</div><span class="muted" style="font-size:22px">›</span></button>`;
  }
  function rhythmCard() {
    const C = LS.get('sleepcfg', {}) || {};
    const row = (k, l, def) => { const c = Object.assign({ mode: 'auto' }, C[k]); const w = c.wake != null ? c.wake : def; const hh = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      return `<div class="stack" style="gap:8px"><div class="lblf">${l}</div><div class="ckpills">${[['auto', 'Auto'], ['wake', 'Wecker'], ['free', 'Ausschlafen']].map(([v, n]) => `<button class="ckpill ${c.mode === v ? 'on' : ''}" data-a="rhMode" data-t="${k}" data-v="${v}" style="flex:1;min-height:44px;font-size:13px;padding:0 6px">${n}</button>`).join('')}</div>
        ${c.mode === 'wake' ? `<div class="goalrow"><div><div style="font-weight:600">Aufstehen um</div></div><div class="stepper"><button data-a="rhWake" data-t="${k}" data-d="-15" aria-label="Früher">−</button><b class="num">${hh(w)}</b><button data-a="rhWake" data-t="${k}" data-d="15" aria-label="Später">+</button></div></div>` : `<div class="tiny muted">${c.mode === 'free' ? 'Ohne Wecker: Bettzeit wie sonst, Aufwachen von selbst.' : 'Aufstehzeit aus deinen letzten Nächten.'}</div>`}</div>`; };
    const body = `<div class="stack" style="gap:12px;padding-top:10px">${row('work', 'Werktage (Mo–Fr)', 390)}${row('we', 'Wochenende (Sa–So)', 480)}<div class="tiny muted">Der Schlaf-Plan darüber richtet sich nach dem nächsten Morgen. Dort kannst du einzelne Tage abweichend setzen.</div></div>`;
    const open = !!(st.mo && st.mo.rh);
    return `<div class="rhfold" id="sleepRhythm" style="margin-top:14px;border-top:1px solid var(--line);padding-top:4px"><button class="fhead" data-a="moFold" data-k="rh" aria-expanded="${open}"><b>Mein Rhythmus</b><span class="aside">gilt jede Woche</span><i class="fchev${open ? ' up' : ''}">${I.chev}</i></button>${open ? body : ''}</div>`;
  }
  /* 2.7 (Nutzerwunsch 31.12.): EINE Rechnung für Schlaf-Plan, Tipps, Rückblick und Abend-Erinnerung.
     bedPlan(d, morgen) → {mode, wake, need, ideal, latest} – Zeiten in Minuten ab Mitternacht dieses Morgens (negativ = Abend davor). */
  const FALL = 15;   // Minuten zum Einschlafen
  const mod = (ts, loc) => { const x = new Date(ts); return loc ? x.getUTCHours() * 60 + x.getUTCMinutes() : x.getHours() * 60 + x.getMinutes(); };
  const bedOf = h => { const m = mod(h.sleepStart, h.sleepLocal); return m < 720 ? m : m - 1440; };
  const hhmm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const r5 = m => Math.round(m / 5) * 5;
  const avgOf = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const wdOf = iso => new Date(iso + 'T12:00:00').getDay();
  const isWork = iso => { const g = wdOf(iso); return g >= 1 && g <= 5; };
  const nights = d => (d.history || []).filter(h => h.sleepStart && h.sleepEnd && h.sleep);
  // Nächster Morgen: kurz nach Mitternacht heute; sobald die letzte Nacht gemessen ist (oder ab mittags) der morgige
  const planMorning = () => { const h = new Date().getHours(), s = (st.data || {}).sleep || {}; return h < 4 || (h < 12 && !(s.has && (st.data || {}).date === dLocal(0)) && s.reason !== 'notWorn') ? dLocal(0) : dLocal(1); };
  function bedPlan(d, morning) {
    const H = nights(d).slice(-14), work = isWork(morning);
    const med = a => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
    const usualOf = w => { const x = H.filter(h => isWork(h.date) === w); return x.length >= 3 ? r5(med(x.map(h => mod(h.sleepEnd, h.sleepLocal)))) : null; };
    let usualWake = usualOf(work) != null ? usualOf(work) : H.length >= 3 ? r5(med(H.map(h => mod(h.sleepEnd, h.sleepLocal)))) : 420, capped = false;
    // Wochenende ohne eigene Einstellung: höchstens 1 h später als werktags – sonst wird aus langem Ausschlafen eine Bettzeit um 2 Uhr
    if (!work) { const c = (LS.get('sleepcfg', {}) || {}).work || {}; const wW = c.mode === 'wake' && c.wake != null ? c.wake : usualOf(true); if (wW != null && usualWake > wW + 60) { usualWake = wW + 60; capped = true; } }
    const bed = H.map(bedOf), usualBed = bed.length >= 3 ? r5(med(bed)) : null;
    const need = Math.round(((d.sleep && d.sleep.need) || 8 * 3600) / 60);
    const set = (LS.get('sleepset', {}) || {})[morning] || {}; const cfg = Object.assign({ mode: 'auto' }, (LS.get('sleepcfg', {}) || {})[work ? 'work' : 'we']);
    const mode = set.mode || (cfg.mode === 'free' ? 'free' : 'wake'); const wake = set.wake != null ? set.wake : (cfg.mode === 'wake' && cfg.wake != null ? cfg.wake : usualWake);
    const ideal = r5(mode === 'free' && usualBed != null ? usualBed : wake - need - FALL);
    return { H, bed, work, set, cfg, mode, wake, need, usual: H.length >= 3, capped, ideal, latest: mode === 'free' ? ideal : r5(wake - Math.min(need, 420) - FALL) };
  }
  // Rückblick: letzte 7 Nächte rechtzeitig eingeschlafen? (Wecker: noch ≥ 7 h bis zum Aufstehen, Ausschlafen: höchstens 30 min später als sonst)
  function bedWeek(d) {
    const by = Object.fromEntries(nights(d).map(h => [h.date, h])); const out = [];
    for (let k = 6; k >= 0; k--) { const date = isoAdd(d.date, -k), h = by[date]; if (!h) { out.push({ date }); continue; } const p = bedPlan(d, date), b = bedOf(h); out.push({ date, at: b, ok: b <= p.latest + (p.mode === 'free' ? 30 + FALL : FALL) }); }
    const m = out.filter(x => x.at != null); return { days: out, n: m.length, ok: m.filter(x => x.ok).length };
  }
  const isoAdd = (iso, k) => { const x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
  // HRV und Ruhepuls: letzte 7 Tage gegen die Woche davor und gegen „früher“ (Tag 29–90). Der feste Vergleich ist nötig, weil die 30-Tage-Basis bei einem langen Tief mitsinkt.
  function bodyTrend(d) {
    const H = d.history || []; const part = (from, to, f) => H.filter(h => h.date <= isoAdd(d.date, -from) && h.date >= isoAdd(d.date, -to)).map(f).filter(v => v > 0);
    const one = (k, f, step, up) => { const a = part(0, 6, f), b = part(7, 13, f), c = part(28, 89, f); if (a.length < 4 || b.length < 4) return null; const x = avgOf(a), y = avgOf(b), z = c.length >= 15 ? avgOf(c) : null; const df = (x - y) * (up ? 1 : -1); return { k, now: x, prev: y, old: z, dir: df >= step(y) ? 1 : df <= -step(y) ? -1 : 0 }; };
    return { hrv: one('hrv', h => h.hrv, y => y * 0.03, true), rhr: one('rhr', h => (h.sleep || h.hrv) ? h.rhr : null, () => 0.7, false) };
  }
  // Eigene Werte: Erholung nach spätem gegen frühes Einschlafen (letzte 60 Tage), nur bei klarem Unterschied und ≥ 5 Nächten je Seite
  function lateEffect(d) {
    const H = nights(d).filter(h => h.rec != null && h.date > isoAdd(d.date, -60));
    for (const T of [30, 0, -30, -60]) { const a = H.filter(h => bedOf(h) >= T), b = H.filter(h => bedOf(h) < T); if (a.length < 5 || b.length < 5) continue; const x = avgOf(a.map(h => h.rec)), y = avgOf(b.map(h => h.rec)); if (y - x >= 8) return { T, late: Math.round(x), early: Math.round(y), n: a.length }; }
    return null;
  }
  /* „Was dir jetzt hilft“: nur wenn die Erholung nicht grün ist oder der Körper Zeichen zeigt; höchstens 3 Tipps aus den eigenen Werten, Bettzeit immer zuerst. Ändert die Erholungszahl nicht. */
  function regen(d, now = new Date()) {
    const r = d.recovery || {}, g = d.signals || {}; const flag = !!((g.stress && g.stress.flag) || (g.deload && g.deload.suggest));
    if (r.score == null || (r.color === 'green' && !flag)) return null;
    const ck = (d.body && d.body.checkin) || {}, s = d.sleep || {}, h = now.getHours(), tips = [];
    const p = bedPlan(d, planMorning()), late = lateEffect(d); const nowM = h * 60 + now.getMinutes() - (h < 12 ? 0 : 1440); const due = (h >= 18 || h < 4) && nowM >= p.ideal;
    const bedTxt = late ? `Nach ${hhmm(late.T)} Uhr eingeschlafen lag deine Erholung im Schnitt bei ${late.late} %, sonst bei ${late.early} %.` : p.mode === 'free' ? 'Ohne Wecker, aber zur gewohnten Zeit – so bleibt dein Rhythmus.' : `Dann schaffst du ${hm(p.need * 60)} h Schlaf.`;
    tips.push({ k: 'bed', i: 'moon', t: due ? 'Jetzt ins Bett' : `Heute bis ${hhmm(p.ideal)} ins Bett`, x: bedTxt });
    if (!ck.sick) {
      if (ck.alc) tips.push({ k: 'alc', i: 'glass', t: 'Heute keinen Alkohol', x: 'Gestern gab es welchen – das kann Ruhepuls und HRV in der Nacht verschlechtern.' });
      if (s.has && s.reason !== 'partial' && s.total < (p.need - 60) * 60 && h < 15) tips.push({ k: 'nap', i: 'moon', t: '20 min Mittagsschlaf', x: `Heute Nacht nur ${hm(s.total)} h. Kurz und vor 15 Uhr, sonst schläfst du abends schlechter ein.` });
      if (ck.stress) tips.push({ k: 'stress', i: 'pulse', t: 'Abends 10 min runterkommen', x: 'Du hast Stress eingetragen: langsam atmen, etwa 6 Atemzüge pro Minute, Handy weg.' });
      if (p.bed.length >= 5) { const m = avgOf(p.bed), sd = Math.sqrt(avgOf(p.bed.map(x => (x - m) ** 2))); if (sd >= 45) tips.push({ k: 'rhythm', i: 'clock', t: 'Jeden Tag ähnlich ins Bett', x: `In den letzten ${p.bed.length} Nächten bist du zwischen ${hhmm(Math.min(...p.bed))} und ${hhmm(Math.max(...p.bed))} Uhr eingeschlafen. Höchstens 1 h Unterschied, auch am Wochenende.` }); }
      const S = d.week && d.week.steps, low = S && S.avg != null && S.avg < 0.7 * S.goal, rest = (d.recommendation || {}).level === 'rest';
      if ((rest || low) && h >= 4 && h < 21) tips.push({ k: 'walk', i: 'walk', t: '20–30 min spazieren', x: (rest ? 'Ganz locker, kein hartes Training.' : 'Lockere Bewegung hilft beim Erholen.') + (low ? ` Zuletzt Ø ${fmt(Math.round(S.avg / 100) * 100)} Schritte am Tag, dein Ziel sind ${fmt(S.goal)}.` : '') });
    }
    const said = ((d.recommendation || {}).notes || []).slice(0, 2).some(n => /HRV|Ruhepuls/.test(n));   // steht schon in der Empfehlung → nicht doppelt
    const brake = said ? [] : (r.parts || []).filter(x => x.score < 60).sort((a, b) => a.score * 1 - b.score).map(x => x.k === 'hrv' ? `HRV ${x.value} statt ${x.base} ms` : x.k === 'rhr' ? `Ruhepuls ${x.value} statt ${fmt(x.base)}` : `Schlaf ${hm(x.value * 3600)} von ${hm(x.base * 3600)} h`);
    return { tips: tips.slice(0, 3), brake };
  }
  function regenHtml(d) {
    const g = regen(d); if (!g) return '';
    return `<div class="regen"><div class="pl">Was dir jetzt hilft</div>${g.brake.length ? `<div class="rgb">Bremst gerade: ${esc(g.brake.join(' · '))}</div>` : ''}
      ${g.tips.map(x => `<div class="rgi" data-tip="${x.k}"><i>${I[x.i]}</i><div><b>${esc(x.t)}</b><span>${esc(x.x)}</span></div></div>`).join('')}
      <button class="rgo" data-a="spShow">Schlaf-Plan öffnen<span>›</span></button></div>`;
  }
  // Abend-Erinnerung: Bettzeit der nächsten 10 Nächte an den Worker (nur Datum, Uhrzeit, Schlafdauer), Mitteilung etwa 45 min vorher
  function bedItems(d) {
    const out = []; let m = planMorning();
    for (let k = 0; k < 10; k++, m = isoAdd(m, 1)) { const p = bedPlan(d, m); if (p.mode === 'free' && p.H.length < 3) continue; const mid = new Date(m + 'T00:00:00').getTime(); const at = Math.floor((mid + (p.ideal - 45) * 60e3) / 900e3) * 900e3; if (at > Date.now()) out.push({ d: m, t: at, bed: hhmm(p.ideal), h: p.mode === 'free' ? null : hm(p.need * 60) }); }
    return out;
  }
  let bedSig = '', bedTm = 0;
  function bedSync(wait) {
    clearTimeout(bedTm); if (wait) { bedTm = setTimeout(() => bedSync(), 1500); return; }
    try {
      if (!st.cfg || !st.data || !nights(st.data).length) return; const body = { on: LS.get('bedRemind', true) !== false, items: bedItems(st.data) };
      const sig = JSON.stringify(body); if (sig === bedSig) return; bedSig = sig;
      api('/v1/bed', { method: 'PUT', body, timeout: 15000 }).then(r => { if (r && r.push != null && r.push !== LS.get('bedPush', null)) { LS.set('bedPush', r.push); if (st.tab === 'schlaf') render(); } }).catch(() => { bedSig = ''; });
    } catch (e) { bedSig = ''; }
  }
  // Rückblick und Erinnerung im aufgeklappten Schlaf-Plan
  function bedBack(d) {
    const w = bedWeek(d), T = bodyTrend(d), on = LS.get('bedRemind', true) !== false, N = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    const say = { hrv: ['sinkt noch', 'gleich geblieben', 'wird besser'], rhr: ['steigt noch', 'gleich geblieben', 'wird besser'] };
    const row = (x, name, unit, f) => x ? `<div class="bbt"><div><b>${name} ${f(x.now)}${unit}</b><span>Woche davor ${f(x.prev)}${x.old != null ? ` · vor 1–3 Monaten ${f(x.old)}` : ''}</span></div><em class="${x.dir > 0 ? 'up' : x.dir < 0 ? 'dn' : ''}">${say[x.k][x.dir + 1]}</em></div>` : '';
    const tr = row(T.hrv, 'HRV', ' ms', v => fmt(v)) + row(T.rhr, 'Ruhepuls', '', v => fmt(v, 1));
    const first = bedItems(d)[0];
    return `<div class="bedback">${w.n >= 3 ? `<div class="bbh"><b>Rechtzeitig eingeschlafen</b><span class="num">${w.ok} von ${w.n} Nächten</span></div>
      <div class="bbw">${w.days.map(x => `<div class="${x.at == null ? 'none' : x.ok ? 'ok' : ''}"><span>${N[wdOf(x.date)]}</span><i>${x.ok ? I.check : ''}</i><b class="num">${x.at == null ? '–' : hhmm(x.at)}</b></div>`).join('')}</div>
      <div class="tiny muted">Der Tag ist der Morgen danach. Haken = bis zum Aufstehen waren noch 7 h Schlaf drin.</div>` : ''}${tr ? `<div class="bbts">${tr}</div>` : ''}
      <div class="goalrow bedrem"><div class="grow"><div style="font-weight:600">Erinnerung am Abend</div><div class="tiny muted">${on && LS.get('bedPush', null) === false ? 'Erst Mitteilungen erlauben: Satzwerk → Einstellungen → Erinnerungen & Signale' : on && first ? `Etwa 45 min vorher, nächste ${first.d === dLocal(0) || first.t < new Date(dLocal(1) + 'T00:00:00').getTime() ? 'heute' : 'morgen'} um ${hhmm(mod(first.t, false))} Uhr` : 'Mitteilung etwa 45 min vor deiner Bettzeit'}</div></div><button class="ckpill ${on ? 'on' : ''}" data-a="bedRemind" aria-pressed="${on}" style="min-height:44px;min-width:64px">${on ? 'An' : 'Aus'}</button></div></div>`;
  }
  function sleepPlan(d) {
    // 1.21 (Nutzerwunsch 17.12.): Aufstehzeit oder „Ausschlafen“ für den nächsten Morgen wählbar, Einschlaf-Fenster (ideal ↔ spätestens), abends ganz oben
    const now = new Date(); const nowM = now.getHours() * 60 + now.getMinutes(); const morning = planMorning(), mDay = wdOf(morning);
    const { H, bed, work, set, cfg, mode, wake, need, usual, capped, ideal, latest } = bedPlan(d, morning);
    const avg = H.length ? H.reduce((t, h) => t + h.sleep, 0) / H.length * 60 : null; const miss = avg != null ? Math.round(need - avg) : 0;
    let main, sub, win = '';
    if (mode === 'wake') {
      main = hhmm(ideal) + (latest > ideal + 4 ? '–' + hhmm(latest) : '');
      sub = `Einschlafen ${latest > ideal + 4 ? 'zwischen ' + hhmm(ideal) + ' (' + hm(need * 60) + ' h, dein Ziel) und spätestens ' + hhmm(latest) + ' (7 h)' : 'bis ' + hhmm(ideal) + ' (' + hm(need * 60) + ' h)'} – inkl. ${FALL} min zum Einschlafen.`;
      const toIdeal = ((ideal - nowM) % 1440 + 1440) % 1440;
      if (now.getHours() >= 17 || now.getHours() < 3) win = toIdeal <= 600 ? `Noch ${hm(toIdeal * 60)} h bis zum Fenster` : 'Fenster läuft';
    } else {
      const extra = Math.max(0, Math.min(60, miss)); const dur = need + extra; const b = ideal;
      main = hhmm(b); sub = `Ausschlafen: ins Bett etwa wie sonst (${hhmm(b)}) und ohne Wecker bis etwa ${hhmm(b + FALL + dur)} schlafen (≈ ${hm(dur * 60)} h${extra ? ', holt ' + extra + ' min nach' : ''}). Viel später ins Bett verschiebt deinen Rhythmus für die nächsten Tage.`;
    }
    const tips = [];
    if (avg != null && miss >= 20) tips.push(`Dir fehlen im Schnitt etwa ${r5(miss)} min pro Nacht (Schnitt ${hm(avg * 60)} h, Ziel ${hm(need * 60)} h).`);
    if (bed.length >= 5) { const mean = bed.reduce((t, x) => t + x, 0) / bed.length; const sd = Math.sqrt(bed.reduce((t, x) => t + (x - mean) ** 2, 0) / bed.length); if (sd >= 45) tips.push(`Deine Einschlafzeit schwankt um etwa ±${r5(sd)} min – ungefähr gleiche Zeiten machen das Einschlafen leichter.`); }
    const dayN = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][mDay];
    // 2.3.9 (Nutzerwunsch 19.12.): Kachel standardmäßig klein (Titel + Bettzeit in einer Zeile), Tipp klappt auf (`st.mo.sp`)
    const when = `für ${morning === dLocal(0) ? 'heute' : 'morgen'} früh (${dayN})`; const spOpen = !!(st.mo && st.mo.sp), wk = spOpen ? null : bedWeek(d);
    if (!spOpen) return `<div class="card" id="sleepPlan" style="padding:0"><button class="fhead" data-a="moFold" data-k="sp" aria-expanded="false" style="min-height:64px;padding:12px 16px">
      <div style="flex:1;min-width:0"><div class="tiny muted">Schlaf-Plan · ${when}</div><div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><span class="small muted">${mode === 'wake' ? 'Einschlafen' : 'Ins Bett gegen'}</span><b class="bigval num" style="font-size:24px">${main}</b>${win ? `<span class="small" style="color:var(--accent)">${esc(win)}</span>` : ''}</div>${wk.n >= 3 ? `<div class="tiny muted" style="margin-top:2px">${wk.ok} von ${wk.n} Nächten rechtzeitig</div>` : ''}</div><i class="fchev">${I.chev}</i></button></div>`;
    return `<div class="card" id="sleepPlan"><button class="fhead" data-a="moFold" data-k="sp" aria-expanded="true" style="padding:0;min-height:44px;margin-bottom:8px"><b style="font-size:17px">Schlaf-Plan</b><span class="aside tiny muted">${when}</span><i class="fchev up">${I.chev}</i></button>
      <div class="ckpills" style="margin-bottom:12px"><button class="ckpill ${mode === 'wake' ? 'on' : ''}" data-a="spMode" data-v="wake" style="flex:1;min-height:44px">Aufstehen</button><button class="ckpill ${mode === 'free' ? 'on' : ''}" data-a="spMode" data-v="free" style="flex:1;min-height:44px">Ausschlafen</button></div>
      ${mode === 'wake' ? `<div class="goalrow" style="margin-bottom:10px"><div><div style="font-weight:600">Aufstehen um</div><div class="tiny muted">${set.wake != null ? 'von dir gewählt' : cfg.mode === 'wake' && cfg.wake != null ? 'dein Rhythmus (' + (work ? 'Werktage' : 'Wochenende') + ')' : capped ? 'höchstens 1 h später als werktags' : usual ? 'wie meist an ' + (work ? 'Werktagen' : 'Wochenenden') : 'Standard'}</div></div><div class="stepper"><button data-a="spWake" data-d="-15" aria-label="Früher">−</button><b class="num">${hhmm(wake)}</b><button data-a="spWake" data-d="15" aria-label="Später">+</button></div></div>` : ''}
      <div><div class="tiny muted">${mode === 'wake' ? 'Einschlaf-Fenster' : 'Ins Bett gegen'}</div><div class="bigval num" style="font-size:${main.length > 6 ? 34 : 44}px">${main}</div>${win ? `<div class="small" style="color:var(--accent);margin-top:2px">${esc(win)}</div>` : ''}</div>
      <p class="small ink2" style="margin:10px 0 0">${esc(sub)}</p>
      ${tips.map(t => `<p class="tiny muted" style="margin:8px 0 0">${esc(t)}</p>`).join('')}${bedBack(d)}${rhythmCard()}</div>`;
  }
  /* 1.20 (Nutzerwunsch 17.12.): Supplemente – eigene Liste, täglich abhaken, Einhaltung der letzten 7 Tage. Nur lokal (formwerk_supp), nie im Worker/Repo. */
  const SUPP_PRE = [['Kreatin', '5 g'], ['Vitamin D', ''], ['Omega-3', ''], ['Magnesium', ''], ['Eiweiß-Shake', '']];
  const dLocal = (k = 0) => { const x = new Date(Date.now() + k * 864e5); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
  function suppData() { const v = LS.get('supp', null); return v && v.list ? v : { list: [], log: {} }; }
  function suppCard() {
    const S = suppData(); const t = dLocal(); const done = new Set(S.log[t] || []);
    if (!S.list.length) return `<div class="card"><div class="ctitle"><h3>Supplemente</h3></div><p class="small ink2" style="margin:0 0 10px">Trag ein, was du nimmst – dann hakst du es hier jeden Tag mit einem Tipp ab und siehst, wie regelmäßig es klappt.</p><button class="btn block" data-a="suppEdit">Einrichten</button></div>`;
    const week = id => { let n = 0; for (let k = 0; k < 7; k++) if ((S.log[dLocal(-k)] || []).includes(id)) n++; return n; };
    const all = S.list.every(x => done.has(x.id));
    return `<div class="card"><div class="ctitle"><h3>Supplemente</h3><span class="aside">${all ? 'heute alles genommen' : done.size + ' von ' + S.list.length + ' heute'}</span></div>
      <div class="stack" style="gap:8px">${S.list.map(x => `<button class="ckchip ${done.has(x.id) ? 'on' : ''}" data-a="suppTap" data-k="${x.id}" style="width:100%;min-height:48px;display:flex;justify-content:space-between;align-items:center"><b class="ell">${done.has(x.id) ? '✓ ' : ''}${esc(x.name)}${x.dose ? ' · ' + esc(x.dose) : ''}</b><span class="tiny muted">${week(x.id)}/7 Tage</span></button>`).join('')}</div>
      <button class="btn ghost block" data-a="suppEdit" style="margin-top:8px">Bearbeiten</button></div>`;
  }
  // 1.23 (Nutzerwunsch 17.12.): Erinnerung 06:45 an nicht abgehakte Supplemente – Liste und Stand gehen (nur Namen) an den Worker, der die Mitteilung schickt
  let suppSig = '';
  function suppSync(force) {
    try {
      if (!st.cfg) return; const S = suppData(); const on = LS.get('suppRemind', true) !== false;
      const body = { on: on && S.list.length > 0, time: '06:45', date: dLocal(), items: S.list.map(x => ({ id: x.id, name: x.name })), done: S.log[dLocal()] || [] };
      const sig = JSON.stringify(body); if (!force && sig === suppSig) return; suppSig = sig;
      api('/v1/supp', { method: 'PUT', body, timeout: 15000 }).catch(() => { suppSig = ''; });
    } catch (e) { }
  }
  function suppSheet() {
    const S = suppData(); const have = new Set(S.list.map(x => x.name));
    return `<h2 style="margin:4px 0 6px">Supplemente</h2><p class="small ink2" style="margin:0 0 12px">Deine Liste. Formwerk empfiehlt keine Mittel – nimm, was du mit Arzt oder nach eigener Recherche festgelegt hast.</p>
      <div class="stack" style="gap:8px">${S.list.map(x => `<div class="goalrow"><div class="grow"><b>${esc(x.name)}</b>${x.dose ? `<div class="tiny muted">${esc(x.dose)}</div>` : ''}</div><button class="btn" data-a="suppDel" data-k="${x.id}" style="min-height:44px">Entfernen</button></div>`).join('') || '<div class="tiny muted">Noch nichts eingetragen.</div>'}</div>
      <div class="lblf" style="margin-top:14px">Schnell hinzufügen</div><div class="ckpills" style="flex-wrap:wrap">${SUPP_PRE.filter(([n]) => !have.has(n)).map(([n, ds]) => `<button class="ckpill" data-a="suppAdd" data-n="${esc(n)}" data-d="${esc(ds)}">+ ${esc(n)}${ds ? ' ' + esc(ds) : ''}</button>`).join('')}</div>
      <div class="lblf" style="margin-top:14px">Eigenes</div><div style="display:flex;gap:8px"><input id="suppName" placeholder="Name" style="flex:1;min-width:0;font-size:16px;min-height:44px;padding:0 12px;border-radius:14px;border:1px solid var(--line);background:var(--surface2);color:var(--ink)"><input id="suppDose" placeholder="Menge" style="width:90px;font-size:16px;min-height:44px;padding:0 12px;border-radius:14px;border:1px solid var(--line);background:var(--surface2);color:var(--ink)"></div>
      <button class="btn block" data-a="suppAddOwn" style="margin-top:8px">Hinzufügen</button><div class="goalrow" style="margin-top:14px;min-height:48px"><span class="grow"><b>Erinnerung 06:45</b><span class="tiny muted" style="display:block">Mitteilung mit den Supplementen, die noch offen sind (nur mit eingerichteten Mitteilungen)</span></span><button class="ckpill ${LS.get('suppRemind', true) !== false ? 'on' : ''}" data-a="suppRemind" style="min-height:44px;min-width:64px">${LS.get('suppRemind', true) !== false ? 'An' : 'Aus'}</button></div>
      <button class="btn primary block" data-a="closeSheet" style="margin-top:8px">Fertig</button>`;
  }
  function sleepCard(d) {
    const s = d.sleep;
    if (!s.has) {
      const msg = s.reason === 'notWorn' ? `Garmin hat für heute Nacht keinen Schlaf: Die Uhr hat ${s.noMeasureMin ? 'etwa ' + Math.round(s.noMeasureMin / 60) + ' Stunden ' : ''}nichts gemessen – sie war wohl nicht am Handgelenk oder saß zu locker. Synchronisiert ist alles bis ${s.syncedUntil} Uhr. Für Schlaf und HRV nachts tragen, laden lieber tagsüber.`
        : s.reason === 'noSleep' ? `Garmin hat für heute Nacht keinen Schlaf erkannt, obwohl bis ${s.syncedUntil} Uhr synchronisiert ist. In Garmin Connect nachsehen, ob dort Schlaf steht.`
        : 'Für heute Nacht noch kein Schlaf von Garmin. Garmin Connect kurz öffnen (synchronisiert), dann hier nach unten ziehen.';
      return `<div class="card"><div class="ctitle"><h3>Schlaf</h3></div><p class="small ink2" style="margin:0">${esc(msg)}</p></div>`;
    }
    const parts = [['deep', 'Tief', s.deep], ['light', 'Leicht', s.light], ['rem', 'REM', s.rem], ['awake', 'Wach', s.awake]];
    const tot = parts.reduce((t, p) => t + (p[2] || 0), 0);
    const from = sleepTime(s.start, s.local), to = sleepTime(s.end, s.local);
    return `<div class="card"><div class="ctitle"><h3>Schlaf</h3><span class="aside">${from && to ? from + ' – ' + to : ''}</span></div>
      <div class="split"><div class="bigval num">${hm(s.total)}<small>h</small></div>
        <div style="text-align:right"><div class="small ink2">${s.ofAvg != null ? s.ofAvg + ' % deines Schnitts' : ''}</div><div class="tiny muted">Schnitt ${hm(s.avg)}${s.score != null ? ' · Schlafwert ' + s.score : ''}</div></div></div>
      ${tot ? `<div class="phases">${parts.filter(p => p[2]).map(p => `<i class="ph-${p[0]}" style="flex:${p[2]}"></i>`).join('')}</div>
      <div class="phleg">${parts.map(p => `<div><i class="ph-${p[0]}"></i>${p[1]}<b class="num">${p[2] != null ? hm(p[2]) : '–'}</b></div>`).join('')}</div>` : '<div class="tiny muted" style="margin-top:10px">Keine Schlafphasen von Garmin.</div>'}
      ${s.short ? `<div class="banner warn" style="margin-top:12px"><div><b>Deutlich weniger als sonst.</b> Heute lieber früher ins Bett – Schlaf ist dein stärkster Erholungshebel.</div></div>` : ''}</div>`;
  }

  function loadCard(d) {
    const L = d.load; const hist = (d.history || []).slice(-7);
    const max = Math.max(30, ...hist.map(h => h.load || 0));
    const ratio = L.ratio && L.ratio.ratio;
    const ratioTxt = ratio == null ? '' : ratio > 1.5 ? 'deutlich mehr als gewohnt' : ratio > 1.2 ? 'etwas mehr als gewohnt' : ratio < 0.7 ? 'weniger als gewohnt' : 'im üblichen Rahmen';
    const acts = (L.activities || []).map(a => `<div class="act"><div class="grow"><b class="ell" style="display:block">${esc(a.name || actName(a.type))}</b><div class="tiny muted">${a.time ? a.time + ' · ' : ''}${Math.round((a.dur || 0) / 60)} min${a.avgHr ? ' · Ø ' + a.avgHr + ' bpm' : ''}</div></div><span class="pts num">${a.score}</span></div>`).join('');
    return `<div class="card"><div class="ctitle"><h3>Belastung heute</h3><span class="aside">${L.steps != null ? fmt(L.steps) + ' Schritte' : ''}</span></div>
      <div class="split"><div class="bigval num">${L.score}<small>/ 100</small></div><div class="small ink2" style="text-align:right">${ratioTxt ? 'Woche: ' + ratioTxt : ''}</div></div>
      ${acts ? `<div class="acts">${acts}</div>` : '<div class="tiny muted" style="margin-top:8px">Keine Aktivität aufgezeichnet – nur Alltag.</div>'}
      <div class="minibars" aria-label="Belastung der letzten 7 Tage">${hist.map((h, i) => `<div class="${i === hist.length - 1 ? 'today' : ''}"><i style="height:${Math.max(4, (h.load || 0) / max * 100)}%"></i><span>${DAYS[wd(h.date)]}</span></div>`).join('')}</div>
      <div class="tiny muted" style="margin-top:8px">Aus Herzfrequenz-Zonen deiner Garmin-Aktivitäten (auch Baseball, Rad). Kraft zählt bei den Muskelgruppen.</div></div>`;
  }
  function actName(t) { return ({ baseball: 'Baseball', cycling: 'Radfahren', road_biking: 'Rennrad', running: 'Laufen', walking: 'Gehen', hiking: 'Wandern', strength_training: 'Krafttraining' })[t] || (t || 'Aktivität').replace(/_/g, ' '); }

  // Stresszeichen (heute) und „leichtere Woche“ – nur wenn etwas auffällt
  function signalCard(d) {
    const g = d.signals; if (!g) return '';
    let h = '';
    const shown = ((d.recommendation || {}).notes || []).slice(0, 2), inRec = shown.some(n => /Stress/i.test(n));
    if (g.stress && g.stress.flag && !inRec) h += `<div class="banner bad"><div><b>Stresszeichen heute.</b> ${esc(g.stress.reasons.join(' · '))}. Locker bleiben, viel trinken, früh schlafen – fühlst du dich krank, ganz Pause. Keine Diagnose.</div></div>`;
    if (g.deload && g.deload.suggest && !shown.some(n => /^Leichtere Woche/.test(n))) h += `<div class="banner warn"><div><b>Leichtere Woche empfohlen.</b> ${esc(g.deload.reasons.join(' · '))}. In Satzwerk erscheint der Vorschlag für eine Deload-Woche.</div></div>`;
    return h;
  }
  /* ----- Morgen-Check: Muskelkater und Schmerz ----- */
  // Stufen 1–5 (Nutzerwunsch): Muskelkater und Schmerz gleich fein
  const SORE_L = ['', 'sehr leicht', 'leicht', 'mittel', 'stark', 'sehr stark'];
  const PAIN_L = ['', 'kaum', 'spürbar', 'störend', 'stark', 'sehr stark'];
  // 1.9 (Nutzerwunsch 19.11.): Muskelkater 4 Stufen, Schmerz ja/nein – ein Tipp schaltet weiter. Alte 1–5-Werte bleiben lesbar.
  const soreCat = v => (!v ? 0 : v <= 2 ? 1 : v === 3 ? 2 : 3);
  const lvTxt = (kind, v) => v ? (kind !== 'pain' ? SORE_L[v] : (v >= 2 ? 'stark' : 'leicht')) : (kind === 'sore' ? 'keiner' : 'keiner');
  const lvCls = (kind, v) => !v ? '' : kind === 'pain' ? (v >= 2 ? ' on lv4' : ' on lv2') : ' on lv' + v;
  const PAIN_AREAS = [['nacken', 'Nacken'], ['schulter', 'Schulter'], ['ellbogen', 'Ellbogen'], ['handgelenk', 'Handgelenk'], ['oberer_ruecken', 'Oberer Rücken'], ['unterer_ruecken', 'Unterer Rücken'], ['huefte', 'Hüfte'], ['leiste', 'Leiste'], ['oberschenkel', 'Oberschenkel hinten'], ['knie', 'Knie'], ['sprunggelenk', 'Sprunggelenk'], ['achilles', 'Achilles / Wade']];
  const painLabel = k => (PAIN_AREAS.concat([['ruecken', 'Rücken'], ['sonstiges', 'Sonstiges']]).find(a => a[0] === k) || [k, k])[1];
  const PAIN5 = [['schulter', 'Schulter'], ['ellbogen', 'Ellenbogen'], ['knie', 'Knie'], ['ruecken', 'Rücken'], ['sonstiges', 'Sonstiges']];
  const bbOff = () => !!LS.get('bbOff', false);
  function checkCard(d) {
    const b = d.body || {};
    const c = b.checkin && !b.checkin.partial ? b.checkin : null;   // nur Baseball angetippt = Check noch offen
    const ms = d.muscles || [];
    const bb = b.baseball || { today: {}, yesterday: {} };
    // Schalter zeigen den wirksamen Stand: feste Zeit = automatisch an (abwählbar), Uhr-Aktivität = fest
    const bbLabel = (x, l) => l + (x.recorded ? ' (Uhr)' : x.auto === true ? ' · am Puls erkannt' : x.auto === false ? ' · nicht erkannt' : x.planned ? ' ' + x.from : '');
    const tog = (k, x, l) => `<button class="ckchip ${x.on ? 'on' : ''}" ${x.recorded ? 'disabled' : `data-a="ckFlag" data-k="${k}" data-on="${x.on ? 1 : 0}"`} style="flex:1;min-height:44px"><b class="ell">${bbLabel(x, l)}</b>${x.on ? '<span>ja</span>' : ''}</button>`;
    const bbRow = bbOff() ? '' : `<div style="display:flex;gap:6px;margin-top:10px">${tog('bbToday', bb.today, 'Heute Baseball')}${tog('bb', bb.yesterday, 'Gestern Baseball')}</div>`;
    const bbQ = b.askBaseball && !bbOff() ? `<div class="row" style="display:flex;align-items:center;gap:8px;margin-top:12px"><span class="small ink2" style="flex:1">Gestern Baseball${b.askBaseball.from ? ' ' + b.askBaseball.from : ''} – warst du da?</span><button class="btn" data-a="ckBB" data-v="1" style="min-height:44px">Ja</button><button class="btn" data-a="ckBB" data-v="0" style="min-height:44px">Nein</button></div>` : '';
    if (!c) return `<div class="card"><div class="ctitle"><h3>Morgen-Check</h3><span class="aside">10 Sekunden</span></div>
      <div class="ckq"><button class="btn primary" data-a="ckOk">${I.check} Alles gut</button><button class="btn" data-a="ckOpen">Muskelkater / Schmerz</button></div>${bbQ || bbRow}</div>`;
    const sore = Object.entries(c.sore || {}).map(([k, v]) => `${(ms.find(m => m.k === k) || { label: k }).label} (${SORE_L[v]})`);
    const pain = Object.entries(c.pain || {}).map(([k, v]) => painLabel(k) + (v >= 2 ? ' (stark)' : ' (leicht)'));
    const txt = c.sick ? 'Krank' + (sore.length || pain.length ? ' · ' : '.') + [sore.join(', '), pain.join(', ')].filter(Boolean).join(' · ') : !sore.length && !pain.length ? 'Alles gut.' : [sore.length ? 'Muskelkater: ' + sore.join(', ') : '', pain.length ? 'Schmerz: ' + pain.join(', ') : ''].filter(Boolean).join(' · ');
    const sx = Object.entries(c.soreX || {}).map(([k, v]) => `${(ms.find(m => m.k === k) || { label: k }).label} (${SORE_L[v]})`);
    const extra = [sx.length ? 'Nicht vom Krafttraining: ' + sx.join(', ') : '', c.feel ? ['', 'Gefühl schlapp', 'Gefühl normal', 'Gefühl fit'][c.feel] : '', c.alc ? 'Alkohol gestern' : '', c.stress ? 'viel Stress' : ''].filter(Boolean); const txt2 = extra.length ? (txt === 'Alles gut.' ? '' : txt.replace(/\.$/, '') + ' · ') + extra.join(' · ') : txt;
    // fertig: kompakte Zeile – nur noch kurz, was eingetragen ist, plus die beiden Baseball-Schalter als kleine Pillen
    const pill = (k, x, l) => `<button class="ckpill ${x.on ? 'on' : ''}" ${x.recorded ? 'disabled' : `data-a="ckFlag" data-k="${k}" data-on="${x.on ? 1 : 0}"`}>${bbLabel(x, l)}${x.on ? ' ✓' : ''}</button>`;
    return `<div class="card ckdone"><button class="ckline" data-a="ckOpen"><span class="ckok">${I.check}</span><span class="ell small ink2" style="flex:1">${esc(txt2)}</span><span class="tiny muted">Ändern</span></button>
      ${bbQ || (bbOff() ? '' : `<div class="ckpills">${pill('bbToday', bb.today, 'Heute Baseball')}${pill('bb', bb.yesterday, 'Gestern Baseball')}</div>`)}</div>`;
  }
  function ckSheet() {
    const ms = (st.data && st.data.muscles) || []; const c = st.ck;
    const chip = (kind, k, label, v) => `<button class="ckchip${lvCls(kind, v)}" data-a="ckTap" data-kind="${kind}" data-k="${k}" data-label="${esc(label)}" id="ck-${kind}-${k}"><b class="ell">${esc(label)}</b><span>${lvTxt(kind, v)}</span></button>`;
    const areas = PAIN5.concat(Object.keys(c.pain).filter(k => !PAIN5.some(a => a[0] === k)).map(k => [k, painLabel(k)]));
    openSheet(`<div class="stack"><div><div class="eyebrow">Morgen-Check</div><h2>Muskelkater & Schmerz</h2><div class="small muted">Muskel antippen und die Stufe 1–5 wählen. Schmerz: Stelle antippen und Keiner, Leicht oder Stark wählen. Nichts antippen = alles gut.</div></div>
      <div><div class="lblf">Wie fühlst du dich?</div><div class="ckfeel">${[[1, 'Schlapp'], [2, 'Normal'], [3, 'Fit']].map(([v, l]) => `<button data-a="ckFeel" data-v="${v}" aria-pressed="${c.feel === v}">${l}</button>`).join('')}</div></div>
      <div class="ckgrid"><button class="ckchip ckflag" data-a="ckFlagT" data-k="alc" aria-pressed="${!!c.alc}"><b>Gestern Alkohol</b><span>${c.alc ? 'ja' : 'nein'}</span></button><button class="ckchip ckflag" data-a="ckFlagT" data-k="stress" aria-pressed="${!!c.stress}"><b>Viel Stress</b><span>${c.stress ? 'ja' : 'nein'}</span></button></div>
      <button class="ckchip ${c.sick ? 'on lv5' : ''}" data-a="ckSick" id="ck-sick" style="width:100%"><b>Krank / angeschlagen</b><span>${c.sick ? 'ja – heute Pause' : '–'}</span></button>
      <div><div class="lblf">Muskelkater</div><div class="ckgrid">${ms.map(m => chip('sore', m.k, m.label, c.sore[m.k] || 0)).join('')}</div></div>
      <button class="ckchip ${st.ckX ? 'on' : ''}" data-a="ckXTog" id="ck-x" aria-expanded="${!!st.ckX}" style="width:100%"><b>Muskelkater von etwas anderem</b><span>${st.ckX ? 'Muskel antippen' : 'nein'}</span></button>
      <div id="ckXBox" ${st.ckX ? '' : 'hidden'}><div class="lblf">Nicht vom Krafttraining, zum Beispiel Sport oder Arbeit. Wird heute geschont, zählt aber nicht gegen deine Sätze.</div><div class="ckgrid">${ms.map(m => chip('soreX', m.k, m.label, c.soreX[m.k] || 0)).join('')}</div></div>
      <div><div class="lblf">Schmerz – kein Muskelkater (Gelenke, Sehnen, stechend) · Leicht = Training geht mit weniger, Stark = diese Stelle nicht belasten</div><div class="ckgrid">${areas.map(([k, l]) => chip('pain', k, l, c.pain[k] || 0)).join('')}</div></div>
      <div class="tiny muted">Formwerk stellt keine Diagnose. Hält Schmerz an oder wird stärker: Arzt oder Physio.</div>
      <button class="btn primary block" data-a="ckSave">Speichern</button><button class="btn ghost block" data-a="closeSheet">Abbrechen</button>
      <div class="ckpick" id="ckPick" hidden></div></div>`);
  }
  const ckForm = (c, x) => ({ soreX: Object.assign({}, c.soreX || x), sore: Object.assign({}, c.sore), pain: Object.assign({}, c.pain), sick: !!c.sick, alc: !!c.alc, stress: !!c.stress, feel: c.feel || null });
  const ckNow = () => api('/v1/checkin?days=1', { timeout: 4000 }).then(j => ((j && j.checkins) || []).find(c => c.date === todayIso()) || null).catch(() => null);
  /* 2.6.1: Das Fenster öffnet sofort mit dem gespeicherten Stand; steht im Worker schon etwas Neueres (z. B. aus Satzwerk vor dem Training), kommt es dazu – außer du hast genau das schon angetippt.
     Vorher überschrieb „Speichern“ mit dem alten Stand die neueren Angaben. */
  async function ckFresh(cur, was) {
    const c = await ckNow(); if (!c || st.ck !== cur) return; const n = ckForm(c); let ch = false;
    for (const f of ['sore', 'soreX', 'pain']) for (const k of new Set([...Object.keys(was[f]), ...Object.keys(n[f])])) if ((cur[f][k] || 0) === (was[f][k] || 0) && (n[f][k] || 0) !== (was[f][k] || 0)) { if (n[f][k]) cur[f][k] = n[f][k]; else delete cur[f][k]; ch = true; }
    for (const f of ['sick', 'alc', 'stress', 'feel']) if (cur[f] === was[f] && n[f] !== was[f]) { cur[f] = n[f]; ch = true; }
    if (!ch || !$('#ck-x')) return; if (Object.keys(cur.soreX).length) st.ckX = true; const y = $('#layer .sheet').scrollTop; ckSheet(); $('#layer .sheet').scrollTop = y;
  }
  async function ckSend(body) {
    try { await api('/v1/checkin', { method: 'POST', body: Object.assign({ date: todayIso() }, body) }); closeSheet(); load(true); return true; }
    catch (e) { toast('Nicht gespeichert: ' + e.message, 4500); return false; } // 2.4.5: vorher überschrieb die Erfolgsmeldung den Fehler
  }
  function bodyCard(d) {
    const b = d.body; if (!b || !b.insights) return '';
    const I2 = b.insights; const items = I2.items || [];
    const row = x => `<div class="insrow"><div class="small">${esc(x.text)}</div>${x.tip ? `<div class="tiny muted" style="margin-top:3px">${esc(x.tip)}</div>` : ''}</div>`;
    const list = items.slice(0, st.insAll ? 99 : 3).map(row).join('') + (items.length > 3 ? `<button class="insmore" data-a="insAll">${st.insAll ? 'Weniger anzeigen' : 'Alle ' + items.length + ' Muster anzeigen'}</button>` : '');
    return `<div class="card"><div class="ctitle"><h3>Körpergefühl · 6 Wochen</h3><span class="aside">${I2.checkins} Check-ins</span></div>
      ${I2.strengthDays.days.length ? `<div class="small ink2">Gute Kraft-Tage für dich: <b>${I2.strengthDays.days.join(' · ')}</b></div><div class="tiny muted" style="margin:3px 0 6px">${esc(I2.strengthDays.why)}</div>` : ''}
      ${list || `<div class="small muted" style="padding-top:8px;border-top:1px solid var(--line)">${I2.enough ? 'Keine wiederkehrenden Beschwerden – gut so.' : `Noch ${Math.max(0, 14 - I2.checkins)} Morgen-Checks, dann erkennt Formwerk deine Muster und lernt, wie lange du nach Kraft und Baseball brauchst.`}</div>`}</div>`;
  }

  // 1.12: Gewicht seit mehr als 3 Tagen nicht eingetragen → eine schmale Zeile direkt unter der Erholung (Nutzerwunsch 30.11.)
  function weightNudge(d) {
    const L = d.weight && d.weight.latest; const days = L ? Math.round((new Date(todayIso() + 'T12:00:00') - new Date(L.date + 'T12:00:00')) / 864e5) : null;
    if (L && days <= 3) return '';
    return `<button class="wnudge" data-a="weightSheet"><span>Körpergewicht</span><b>${L ? 'zuletzt vor ' + days + ' Tagen' : 'noch nicht eingetragen'}</b><i>Eintragen</i></button>`;
  }
  function weightCard(d) {
    const w = d.weight || {}; const L = w.latest; const tr = w.trend;
    const when = L ? (L.date === todayIso() ? 'heute' : dShort(L.date)) + (L.src === 'garmin' ? ' · Garmin' : '') : '';
    const trTxt = tr ? `${tr.pct > 0 ? '+' : tr.pct < 0 ? '−' : '±'}${fmt(Math.abs(tr.pct), 2)} % pro Woche` : '';
    const trHint = tr ? (tr.pct <= -0.25 && tr.pct >= -0.5 ? 'im Ziel (−0,25 bis −0,5 %)' : tr.pct < -0.5 ? 'schneller als Ziel – Muskeln schützen' : tr.pct > 0 ? 'Gewicht steigt – Ziel wären −0,25 bis −0,5 %' : 'langsamer als Ziel (−0,25 bis −0,5 %)') : 'Trend nach zwei Wochen mit Werten';
    return `<div class="card"><div class="ctitle"><h3>Körpergewicht</h3><span class="aside">${when}</span></div>
      <div class="split"><div class="bigval num">${L ? fmt(L.kg, 1) : '–'}<small>kg</small></div>
        <button class="btn" data-a="weightSheet" style="min-height:44px">Eintragen</button></div>
      <div class="small ink2" style="margin-top:8px">${trTxt ? '<b>' + trTxt + '</b> · ' : ''}${trHint}</div>
      <div class="tiny muted" style="margin-top:4px">Satzwerk übernimmt den Wert für Klimmzüge, Dips & Co.</div></div>`;
  }
  function weightSheet() {
    const L = st.data && st.data.weight && st.data.weight.latest;
    st.wIn = st.wIn || (L ? L.kg : 85);
    openSheet(`<div class="stack"><div><div class="eyebrow">Heute, morgens nüchtern am besten</div><h2>Körpergewicht</h2></div>
      <div style="display:flex;align-items:center;justify-content:center;gap:10px">
        <button class="btn" data-a="wAdj" data-d="-1" style="width:56px">−1</button><button class="btn" data-a="wAdj" data-d="-0.1" style="width:56px">−</button>
        <div class="num" id="wVal" style="font-size:44px;font-weight:900;min-width:120px;text-align:center">${fmt(st.wIn, 1)}</div>
        <button class="btn" data-a="wAdj" data-d="0.1" style="width:56px">+</button><button class="btn" data-a="wAdj" data-d="1" style="width:56px">+1</button></div>
      <div class="small muted" style="text-align:center">kg</div>
      <button class="btn primary block" data-a="wSave">Speichern</button>
      ${L && L.date === todayIso() && L.src !== 'garmin' ? '<button class="btn ghost danger block" data-a="wDel">Heutigen Wert löschen</button>' : ''}
      <button class="btn ghost block" data-a="closeSheet">Abbrechen</button></div>`);
  }
  function bbCard(d) {
    const b = d.bodyBattery; if (b.high == null && b.now == null) return '';
    const c = b.curve || []; let path = '';
    if (c.length > 1) { const mx = 100; path = c.map((v, i) => `${(i / (c.length - 1) * 100).toFixed(1)},${(30 - v / mx * 28).toFixed(1)}`).join(' '); }
    return `<div class="card"><div class="ctitle"><h3>Body Battery</h3><span class="aside">nur Info</span></div>
      <div class="kpis"><div><b class="num">${fmt(b.high)}</b><span>Höchster</span></div><div><b class="num">${fmt(b.low)}</b><span>Tiefster</span></div>${b.charged != null ? `<div><b class="num">+${fmt(b.charged)}</b><span>Geladen</span></div>` : ''}</div>
      <div class="tiny muted" style="margin-top:8px">Fließt bewusst nicht in die Erholung ein.</div>${path ? `<svg viewBox="0 0 100 32" preserveAspectRatio="none" style="width:100%;height:46px;margin-top:10px"><polyline points="${path}" fill="none" stroke="var(--muted)" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>` : ''}</div>`;
  }

  /* ----- Verlauf ----- */
  function histView() {
    const d = st.data;
    const segs = [[7, 'Woche'], [30, 'Monat'], [90, '3 Monate']];
    const seg = `<div class="seg" role="group" aria-label="Zeitraum">${segs.map(([n, l]) => `<button data-a="range" data-n="${n}" aria-pressed="${st.range === n}">${l}</button>`).join('')}</div>`;
    if (!d || !d.history) return header('Analyse') + banners() + seg + '<div class="card" style="margin-top:12px"><p class="muted" style="margin:0">Noch keine Daten.</p></div>';
    const h = d.history.slice(-st.range);
    const avg = k => { const v = h.map(x => x[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const recCol = x => COL[x.color] || COL.none;
    return header('Analyse') + `<div class="stack">${banners()}${seg}
      ${chartCard('rec', 'Erholungstrend', h, { key: 'rec', type: 'line', max: 100, unit: '%', aside: avg('rec') != null ? 'Ø ' + fmt(avg('rec')) + ' %' : '' })}
      ${muscleCard2(d)}
      ${chartCard('hrv', 'HRV', h, { key: 'hrv', type: 'line', unit: 'ms', avg: avg('hrv'), aside: avg('hrv') != null ? 'Ø ' + fmt(avg('hrv')) + ' ms' : '' })}
      ${chartCard('rhr', 'Ruhepuls', h, { key: 'rhr', type: 'line', unit: 'bpm', avg: avg('rhr'), aside: avg('rhr') != null ? 'Ø ' + fmt(avg('rhr'), 1) + ' bpm' : '' })}
      ${chartCard('sleep', 'Schlaf', h, { key: 'sleep', type: 'bar', unit: 'h', fmtv: v => hm(v * 3600) + ' h', avg: avg('sleep'), aside: avg('sleep') != null ? 'Ø ' + hm(avg('sleep') * 3600) + ' h' : '' })}
      ${chartCard('kg', 'Körpergewicht', h, { key: 'kg', type: 'line', unit: 'kg', fmtv: v => fmt(v, 1) + ' kg', avg: avg('kg'), aside: avg('kg') != null ? 'Ø ' + fmt(avg('kg'), 1) + ' kg' : '' })}
      ${chartCard('load', 'Belastung', h, { key: 'load', type: 'bar', max: 100, unit: '', marks: 'strength', aside: (() => { const n = h.reduce((t, x) => t + (x.strength || 0), 0); return n + '× Kraft'; })() })}
      ${trendCard(d)}
      ${weekLoadCard(d)}
      ${recCheckCard(d)}
      ${bodyCard(d)}
      <div class="tiny muted" style="text-align:center">Auf ein Diagramm tippen zeigt den Tageswert. Punkte unter der Belastung = Kraft-Einheit aus Satzwerk.</div></div>`;
  }
  /* 1.25: Langzeittrend – letzte 28 Tage gegen die 28 davor (nur Anzeige, mit Mindestdaten, keine Diagnose) */
  function trendCard(d) {
    const hs = d.history || []; const a = hs.slice(-28), b = hs.slice(-56, -28);
    const mean = (arr, k) => { const v = arr.map(x => x[k]).filter(x => x != null); return v.length >= 14 ? v.reduce((p, q) => p + q, 0) / v.length : null; };
    const rows = [['hrv', 'HRV', 'ms', 0, 1], ['rhr', 'Ruhepuls', 'bpm', 1, -1], ['sleep', 'Schlaf', 'h', 1, 1], ['rec', 'Erholung', '%', 0, 1]].map(([k, n, u, dg, good]) => {
      const x = mean(a, k), y = mean(b, k); if (x == null || y == null) return '';
      const df = x - y, rel = y ? df / y * 100 : 0, small = Math.abs(rel) < 3;
      const word = small ? 'gleich geblieben' : (df > 0 ? 'höher' : 'niedriger') + ' (' + (df > 0 ? '+' : '') + fmt(rel, 1) + ' %)';
      return `<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0"><span>${n}</span><span class="muted">Ø ${fmt(x, dg)} ${u} · ${word}</span></div>`;
    }).join('');
    const body = rows || '<p class="muted small" style="margin:0">Noch zu wenig Daten – für einen Vergleich braucht es mindestens 2 × 14 Tage mit Werten.</p>';
    return `<div class="card"><div class="ctitle"><h3>Langzeittrend</h3><span class="tiny muted">28 Tage gegen davor</span></div>${body}<div class="tiny muted" style="margin-top:6px">Nur ein Überblick, kein medizinischer Befund. Einzelne Wochen schwanken normal.</div></div>`;
  }
  /* 1.27: Gemeinsame Übersicht je Woche – Kraft aus Satzwerk, Belastung aus Garmin, Erholung, Schlaf (nur Anzeige) */
  function weekLoadCard(d) {
    const hs = d.history || []; if (hs.length < 7) return '';
    const mon = iso => { const x = new Date(iso + 'T12:00:00'); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.toISOString().slice(0, 10); };
    const wk = {}; for (const h of hs) { const k = mon(h.date); (wk[k] = wk[k] || []).push(h); }
    const avg = (a, k) => { const v = a.map(x => x[k]).filter(x => x != null); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; };
    const keys = Object.keys(wk).sort().slice(-8).reverse();
    const rows = keys.map(k => { const a = wk[k]; const n = a.reduce((t, x) => t + (x.strength || 0), 0), sets = a.reduce((t, x) => t + (x.sets || 0), 0);
      const dt = new Date(k + 'T12:00:00'); const lbl = dt.getDate() + '.' + (dt.getMonth() + 1) + '.';
      return `<tr><td>${lbl}</td><td>${n ? n + '× · ' + sets : '–'}</td><td>${fmt(avg(a, 'load'))}</td><td>${avg(a, 'rec') != null ? fmt(avg(a, 'rec')) + ' %' : '–'}</td><td>${avg(a, 'sleep') != null ? hm(avg(a, 'sleep') * 3600) : '–'}</td></tr>`; }).join('');
    return `<div class="card"><div class="ctitle"><h3>Wochen im Überblick</h3></div>
      <table class="wtab"><thead><tr><th>Woche</th><th>Kraft · Sätze</th><th>Belastung Ø</th><th>Erholung Ø</th><th>Schlaf Ø</th></tr></thead><tbody>${rows}</tbody></table>
      ${(() => { const ls = d.insights && d.insights.loadSpike; if (!ls || !ls.enough || ls.level === 'normal') return ''; return `<div class="small" style="margin-top:8px">${ls.level === 'spike' ? 'Letzte 7 Tage deutlich mehr Belastung als sonst (' + fmt(ls.ratio * 100) + ' % deines Wochenschnitts) – auf Erholung achten.' : 'Letzte 7 Tage deutlich weniger Belastung als sonst (' + fmt(ls.ratio * 100) + ' % deines Wochenschnitts).'}</div>`; })()}<div class="tiny muted" style="margin-top:6px">Kraft aus Satzwerk, Belastung, Erholung und Schlaf aus Garmin. Laufende Woche ist noch nicht vollständig.</div></div>`;
  }
  /* 2.4: Passt der Erholungswert zu dir? (Worker 2.29, insights.recCheck). Nur Anzeige; fehlt die Auswertung (alter Worker), keine Karte. */
  const RC_LVL = { low: 'niedrig', mid: 'mittel', high: 'hoch' };
  const RC_KEY = { sleep: 'Schlafdauer', rhr: 'Ruhepuls', hrv: 'HRV', bb: 'Body Battery', feel: 'Dein Befinden' };
  const RC_WORD = { good: 'passt gut', some: 'passt etwas', none: 'passt bisher nicht' };
  const RC_TEXT = {
    good: 'Bisher passt er gut: An Tagen mit hoher Erholung warst du stärker.',
    some: 'Bisher passt er etwas: Bei hoher Erholung warst du eher stärker.',
    none: 'Bisher passt er nicht: Deine Leistung folgt dem Wert nicht erkennbar.'
  };
  function recCheckCard(d) {
    const rc = d.insights && d.insights.recCheck; if (!rc) return '';
    const head = '<div class="ctitle"><h3>Passt der Erholungswert zu dir?</h3></div>';
    if (!rc.enough) {
      const full = rc.n >= rc.need;
      return `<div class="card rcheck">${head}<div class="rcnum">${full ? rc.n + ' Trainings' : rc.n + ' von ' + rc.need + ' Trainings'}</div>
        <div class="rcbar"><i style="width:${Math.min(100, Math.round(rc.n / rc.need * 100))}%"></i></div>
        <div class="rccols">${rc.levels.map(l => `<div><b>${l.n}</b><span>${RC_LVL[l.k]}</span></div>`).join('')}</div>
        <div class="tiny muted" style="margin-top:10px">Ein Ergebnis gibt es ab ${rc.need} Trainings, davon mindestens ${rc.perLevel || 4} je Erholungsstufe.</div></div>`;
    }
    const max = Math.max(2, ...rc.levels.map(l => Math.abs(l.pct || 0)));
    const pct = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v), 1) + ' %';
    const cols = rc.levels.map(l => {
      const v = l.pct || 0, h = Math.max(2, Math.round(Math.abs(v) / max * 46));
      return `<div><b>${pct(v)}</b><div class="rcplot"><i class="${v < 0 ? 'neg' : ''}" style="height:${h}px;${v < 0 ? 'top' : 'bottom'}:50%"></i></div><span>${RC_LVL[l.k]}</span><span class="tiny">${l.n}×</span></div>`;
    }).join('');
    const rows = rc.singles.map(x => `<div class="rcrow"><span>${RC_KEY[x.k]}</span><span class="muted">${x.enough ? RC_WORD[x.level] : 'zu wenig Daten (' + Math.min(x.n, rc.need) + ' von ' + rc.need + ')'}</span></div>`).join('');
    return `<div class="card rcheck">${head}<p class="rcsay">${RC_TEXT[rc.verdict]}</p>
      <div class="rccols">${cols}</div>
      <div class="tiny muted" style="text-align:center;margin-top:6px">Leistung je Erholung, gegen deine letzten Trainings</div>
      <div class="small" style="margin-top:12px">${rc.best ? 'Am besten passt bisher: <b>' + RC_KEY[rc.best] + '</b>' : 'Noch passt kein einzelner Wert erkennbar.'}</div>
      <details><summary>Einzelne Werte und Erklärung</summary>${rows}
        <p class="tiny muted">Verglichen wird dein bester Satz je Übung mit deinen letzten drei Trainings dieser Übung. Leichtere oder abgebrochene Einheiten, Mini-Einheiten und der Wiedereinstieg zählen nicht.${rc.skipped ? ' ' + rc.skipped + '× absichtlich leicht trainiert zählt ebenfalls nicht.' : ''}</p>
        <p class="tiny muted" style="margin-bottom:0">${rc.n} Trainings aus höchstens einem Jahr. Ein Zusammenhang, kein Beweis. An der Berechnung der Erholung ändert sich nichts.</p></details></div>`;
  }
  // Glatte Linie (Catmull-Rom → Bézier), Lücken (null) trennen Abschnitte
  function smoothSegs(pts) {
    const segs = []; let cur = [];
    for (const p of pts.concat([null])) { if (p) cur.push(p); else if (cur.length) { segs.push(cur); cur = []; } }
    return segs.map(sg => {
      let d = 'M' + sg[0][0].toFixed(1) + ' ' + sg[0][1].toFixed(1);
      for (let i = 0; i < sg.length - 1; i++) {
        const p0 = sg[i - 1] || sg[i], p1 = sg[i], p2 = sg[i + 1], p3 = sg[i + 2] || p2;
        d += 'C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
      }
      return { d, x0: sg[0][0], x1: sg[sg.length - 1][0] };
    });
  }
  const CH_COL = { rec: '#2DD4BF', hrv: '#34DFA0', rhr: '#9B6BFF', kg: '#2F8BFF', sleep: '#2F7BFF', load: '#FFB547' };
  function chartCard(id, title, h, o) {
    const W = 320, H = 130, n = h.length; const col = o.line || CH_COL[id] || '#2F7BFF';
    const vals = h.map(x => x[o.key]);
    const have = vals.filter(v => v != null);
    if (!have.length) return `<div class="card"><div class="ctitle"><h3>${title}</h3></div><p class="muted small" style="margin:0">Keine Werte im Zeitraum.</p></div>`;
    let lo = o.type === 'bar' ? 0 : Math.min(...have), hi = o.max || Math.max(...have);
    if (o.type === 'line' && !o.max) { const pad = Math.max(2, (hi - lo) * 0.25); lo -= pad; hi += pad; }
    if (o.type === 'line' && o.max) lo = 0;
    if (hi <= lo) hi = lo + 1;
    const y = v => H - (v - lo) / (hi - lo) * H;
    const step = W / n, bw = Math.max(1.5, step * (n > 60 ? 0.7 : 0.55));
    // Hilfslinien + Werte rechts (wie Vorlage)
    const lv = o.max ? [0, .25, .5, .75, 1].map(f => lo + (hi - lo) * f) : [lo, (lo + hi) / 2, hi];
    const yfmt = v => (o.key === 'kg' || o.key === 'sleep') ? fmt(v, o.key === 'kg' ? 0 : 0) : fmt(v, 0);
    let body = `<defs><linearGradient id="ga-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".38"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>
      <linearGradient id="gb-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.key === 'sleep' ? '#7A6BFF' : '#3D8BFF'}"/><stop offset="1" stop-color="${o.key === 'sleep' ? '#2F5BFF' : '#1B4FD8'}"/></linearGradient></defs>`;
    body += lv.map(v => `<line x1="0" x2="${W}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="rgba(120,160,255,.10)" stroke-width="1"/>`).join('');
    if (o.type === 'bar') {
      body += h.map((x, i) => x[o.key] == null ? '' : `<rect x="${(i * step + (step - bw) / 2).toFixed(1)}" y="${y(x[o.key]).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, H - y(x[o.key])).toFixed(1)}" rx="${Math.min(4, bw / 2).toFixed(1)}" fill="${o.color ? o.color(x) : 'url(#gb-' + id + ')'}" opacity="${st.sel[id] == null || st.sel[id] === i ? 1 : .45}"/>`).join('');
    } else {
      const pts = h.map((x, i) => x[o.key] == null ? null : [(i * step + step / 2), y(x[o.key])]);
      for (const sg of smoothSegs(pts)) body += `<path d="${sg.d}L${sg.x1.toFixed(1)} ${H}L${sg.x0.toFixed(1)} ${H}Z" fill="url(#ga-${id})"/><path d="${sg.d}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
      const lastI = pts.map((p, i) => p ? i : -1).filter(i => i >= 0).pop();
      const sel = st.sel[id];
      if (sel != null && pts[sel]) body += `<line x1="${pts[sel][0].toFixed(1)}" x2="${pts[sel][0].toFixed(1)}" y1="0" y2="${H}" stroke="rgba(160,190,255,.3)"/><circle cx="${pts[sel][0].toFixed(1)}" cy="${pts[sel][1].toFixed(1)}" r="5" fill="#fff" stroke="${col}" stroke-width="2.5"/>`;
      else if (lastI != null && lastI >= 0) body += `<circle cx="${pts[lastI][0].toFixed(1)}" cy="${pts[lastI][1].toFixed(1)}" r="4.5" fill="${col}" stroke="#06101F" stroke-width="2"/>`;
    }
    if (o.marks) body += h.map((x, i) => x[o.marks] ? `<circle cx="${(i * step + step / 2).toFixed(1)}" cy="${H + 9}" r="2.8" fill="var(--highlight)"/>` : '').join('');
    const si = st.sel[id]; const sx = si != null ? h[si] : null;
    const fv = v => v == null ? 'kein Wert' : o.fmtv ? o.fmtv(v) : fmt(v, 0) + (o.unit ? ' ' + o.unit : '');
    const selTxt = sx ? `${dShort(sx.date)}: <b>${fv(sx[o.key])}</b>${o.marks && sx.strength ? ' · Kraft ' + sx.sets + ' Sätze' : ''}` : '&nbsp;';
    const lbl = i => n <= 7 ? DAYS[wd(h[i].date)] : dShort(h[i].date).slice(3);
    const axis = n <= 7 ? h.map((_, i) => `<span>${lbl(i)}</span>`).join('') : `<span>${lbl(0)}</span><span>${lbl(Math.floor(n / 2))}</span><span>${lbl(n - 1)}</span>`;
    const VH = H + (o.marks ? 18 : 0);
    const yl = lv.map(v => `<span style="top:${(y(v) / VH * 100).toFixed(1)}%">${o.key === 'sleep' ? hm(v * 3600).split(':')[0] : yfmt(v)}</span>`).join('');
    return `<div class="card"><div class="ctitle"><h3>${title}</h3><span class="aside">${o.aside || ''}</span></div>
      <div class="chart" data-a="chartSel" data-id="${id}" data-n="${n}" data-mr="34"><div class="plot"><svg viewBox="0 0 ${W} ${VH}">${body}</svg><div class="yl">${yl}</div></div>
      <div class="axis">${axis}</div><div class="sel">${selTxt}</div></div></div>`;
  }

  /* ----- Mehr ----- */
  function themeOf() { try { const t = localStorage.getItem('formwerk_theme'); return t === 'light' || t === 'auto' ? t : 'dark'; } catch (e) { return 'dark'; } }
  const TINTS = [['', 'Blau', '#2F7BFF'], ['teal', 'Türkis', '#1FBDBB'], ['green', 'Grün', '#2EC480'], ['violet', 'Violett', '#966BFF'], ['orange', 'Orange', '#FF8A3D'], ['pink', 'Pink', '#FF5F9E'], ['red', 'Rot', '#F04852'], ['gold', 'Gold', '#D9A02A'], ['graphite', 'Graphit', '#6E809C']]; // wie Satzwerk, Werte in style.css (data-accent)
  function tintOf() { try { const c = localStorage.getItem('formwerk_tint'); return TINTS.some(x => x[0] === c) ? c : ''; } catch (e) { return ''; } }
  function applyTheme() {
    if (tintOf()) document.documentElement.setAttribute('data-accent', tintOf()); else document.documentElement.removeAttribute('data-accent');
    const t = themeOf(); const light = t === 'light' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', light ? '#F2F4F8' : '#090B0F'));
  }
  try { applyTheme(); if (window.matchMedia) matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (themeOf() === 'auto') applyTheme(); }); } catch (e) { }
  const fold = (k, title, sub, inner) => { const o = !!(st.mo && st.mo[k]); return `<div class="folder${o ? ' open' : ''}"><button class="fhead" data-a="moFold" data-k="${k}" aria-expanded="${o}"><b>${title}</b><span class="small muted ell">${sub}</span><i class="fchev${o ? ' up' : ''}">${I.chev}</i></button>${o ? `<div class="fbody stack">${inner}</div>` : ''}</div>`; };
  function moreView() {
    const d = st.data; const s = Object.assign({ sportDays: [], sportTimes: {}, strengthPerWeek: 2 }, d && d.settings);
    const status = d && d.status;
    return header('Mehr') + `<div class="stack">
      ${fold('dar', 'Anzeige', 'Design, Kacheln, Reiter', `
      <div class="card stack" style="gap:8px"><div class="row" style="display:flex;gap:6px">${[['dark', 'Dunkel'], ['light', 'Hell'], ['auto', 'Automatisch']].map(([v, l]) => `<button class="btn" style="flex:1 1 auto;min-width:0;min-height:44px;padding:0 8px;font-size:15px;${themeOf() === v ? 'background:var(--navy);color:var(--accent);border-color:var(--accent)' : ''}" data-a="theme" data-v="${v}">${l}</button>`).join('')}</div><div class="tiny muted">Automatisch folgt dem iPhone.</div></div>
      <div class="card stack" style="gap:12px"><b>Farbe</b><div class="fcols" role="group" aria-label="Farbe">${TINTS.map(([v, l, c]) => `<button class="fcol" data-a="tint" data-v="${v}" aria-pressed="${tintOf() === v}"><i style="background:${c}"></i>${l}</button>`).join('')}</div></div>
      <div class="card flat stack" style="gap:8px"><b>Kacheln anordnen</b><div class="small muted">Eine Kachel 1 Sekunde gedrückt halten, dann verschieben.</div><button class="btn" data-a="tileReset" style="min-height:44px">Anordnung zurücksetzen</button></div>
      <div class="card flat stack" style="gap:6px"><b>Reiter anordnen</b><div class="small muted">Reihenfolge der unteren Leiste. „Mehr“ bleibt rechts.</div>${tabOrder().map((k, i, a) => `<div class="goalrow"><b>${({ heute: 'Übersicht', verlauf: 'Analyse', schlaf: 'Schlaf' })[k]}</b><div class="stepper"><button data-a="tabMove" data-k="${k}" data-d="-1" aria-label="Nach links" ${i === 0 ? 'disabled' : ''}>←</button><b class="num">${i + 1}</b><button data-a="tabMove" data-k="${k}" data-d="1" aria-label="Nach rechts" ${i === a.length - 1 ? 'disabled' : ''}>→</button></div></div>`).join('')}</div>
      `)}
      ${fold('zie', 'Meine Ziele', 'Kraft, Rolle, Schritte', `
      <div class="card goals"><div class="goalrow"><div><div style="font-weight:600">Kraft-Einheiten pro Woche</div><div class="tiny muted">Ziel für die Empfehlung</div></div>
        <div class="stepper"><button data-a="spw" data-d="-1" aria-label="Weniger">−</button><b class="num">${s.strengthPerWeek}</b><button data-a="spw" data-d="1" aria-label="Mehr">+</button></div></div>
        <div class="goalrow"><div><div style="font-weight:600">Rolle pro Woche</div><div class="tiny muted">30–45 min locker, jeden zweiten Tag</div></div>
        <div class="stepper"><button data-a="rgw" data-d="-1" aria-label="Weniger">−</button><b class="num">${s.rideGoal || 3}</b><button data-a="rgw" data-d="1" aria-label="Mehr">+</button></div></div>
        <div class="goalrow"><div><div style="font-weight:600">Schritte pro Tag</div><div class="tiny muted">Ziel für den Wochenschnitt</div></div>
        <div class="stepper"><button data-a="sgw" data-d="-1" aria-label="Weniger">−</button><b class="num">${fmt(s.stepGoal || 7500)}</b><button data-a="sgw" data-d="1" aria-label="Mehr">+</button></div></div></div>
      `)}
      ${fold('bas', 'Baseball', 'Tage und Zeiten', `
      <div class="card goals"><div class="goalrow"><div><div style="font-weight:600">Baseball-Tage aktiv</div><div class="tiny muted">${bbOff() ? 'Aus: Formwerk rechnet ohne Baseball. Tage und Zeiten bleiben gespeichert.' : 'Aus, wenn du gerade nicht hingehst.'}</div></div><button class="btn" data-a="bbSwitch" style="min-height:44px;min-width:76px;${bbOff() ? '' : 'background:var(--accent);color:#fff'}">${bbOff() ? 'Aus' : 'An'}</button></div></div>
      ${bbOff() ? '' : `<div class="card stack"><div><div class="lblf">Feste Baseball-Zeiten</div><div class="days7">${DAYS.map((l, i) => `<button data-a="sport" data-k="${i}" aria-pressed="${s.sportDays.includes(i)}">${l}</button>`).join('')}</div>
        ${s.sportDays.map(d => { const t = (s.sportTimes || {})[d] || { from: '18:00', dur: 120 }; const hrs = []; for (let h = 9; h <= 21; h++) for (const m of ['00', '30']) hrs.push(String(h).padStart(2, '0') + ':' + m);
          return `<div class="sporttime"><b>${DAYS[d]}</b><select class="field" data-ch="sportTime" data-d="${d}" data-f="from" aria-label="Beginn ${DAYS[d]}">${hrs.map(h => `<option ${h === t.from ? 'selected' : ''}>${h}</option>`).join('')}</select>
            <select class="field" data-ch="sportTime" data-d="${d}" data-f="dur" aria-label="Dauer ${DAYS[d]}">${[60, 90, 120, 150, 180, 240].map(m => `<option value="${m}" ${m === t.dur ? 'selected' : ''}>${m % 60 ? Math.floor(m / 60) + ',5' : m / 60} h</option>`).join('')}</select></div>`; }).join('')}
        <div class="tiny muted" style="margin-top:6px">${s.sportDays.length ? 'Diese Zeiten zählen automatisch. Gehst du nicht hin: auf „Heute“ den Schalter „Heute Baseball“ abwählen (oder am Morgen danach „Gestern Baseball“).' : 'Keine festen Zeiten: Wenn du spielst, auf „Heute“ einfach „Heute Baseball“ oder „Gestern Baseball“ antippen.'}</div></div>
`}</div>
      `)}
      ${fold('ver', 'So rechnet Formwerk', 'Erklärung', `
      <div class="list"><button class="li" data-a="explain"><div class="grow"><b>So rechnet Formwerk</b><div class="small muted">Erholung, Belastung, Muskeln, Empfehlung</div></div><span class="chev">${I.chev}</span></button></div>
      `)}
      ${fold('con', 'Verbindung & Daten', 'Worker, Garmin, Passwort', `
      <div class="list">
        <div class="li"><div class="grow"><b>Worker</b><div class="small muted ell">${esc(base().replace(/^https:\/\//, ''))}</div></div></div>
        <div class="li"><div class="grow"><b>Garmin</b><div class="small muted">${status ? (status.lastFetch ? 'Zuletzt abgerufen ' + ago(status.lastFetch) : 'Noch nie abgerufen') + (status.firstDate ? ' · Daten ab ' + dShort(status.firstDate) : '') : '–'}</div>${status && status.error ? `<div class="small c-red">${esc(status.error)}</div>` : ''}</div></div>
        <button class="li" data-a="refetch"><div class="grow"><b>Garmin-Daten komplett neu laden</b><div class="small muted">120 Tage – nur nötig, wenn etwas fehlt</div></div><span class="chev">${I.chev}</span></button>
        <button class="li" data-a="openTest"><div class="grow"><b>Rohdaten-Testseite</b><div class="small muted">Zeigt, was Garmin wirklich liefert</div></div><span class="chev">${I.chev}</span></button>
        <button class="li" data-a="setupEdit"><div class="grow"><b>Adresse oder Passwort ändern</b></div><span class="chev">${I.chev}</span></button>
      </div>
      `)}
      ${fold('app', 'App', 'Fehlerprotokoll', `
      <div class="list"><button class="li" data-a="errCopy"><div class="grow"><b>Fehlerprotokoll</b><div class="small muted">${ErrLog.list().length ? ErrLog.list().length + ' Einträge – antippen zum Kopieren' : 'Keine Fehler protokolliert'}</div></div></button><button class="li" data-a="forget"><div class="grow"><b class="c-red">Auf diesem Gerät abmelden</b><div class="small muted">Löscht nur Formwerks Zugang und Zwischenspeicher hier</div></div></button></div>
      `)}
      <p class="tiny muted" style="text-align:center;margin:8px 0 0">Formwerk ${VERSION} · Anzeige ${innerWidth}×${innerHeight}/${screen.height}${status ? ' · Worker ' + esc(status.worker || '') : ''}<br>Trainingshilfe – keine medizinischen Aussagen.</p></div>`;
  }

  /* ----- Einrichtung ----- */
  function setupView(edit) {
    const c = st.cfg || {};
    return `<div class="setup"><img class="logo" src="icon-192.png" alt=""><div><div class="eyebrow">Willkommen</div><h1>Formwerk</h1>
      <p class="ink2" style="margin:8px 0 0">Erholung, Schlaf und Belastung aus deiner Garmin-Uhr – mit Muskelgruppen aus Satzwerk.</p></div>
      <div><label class="lblf" for="su-url">Worker-Adresse</label><input class="field" id="su-url" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://formwerk.….workers.dev" value="${esc(c.url || DEFAULT_URL)}"></div>
      <div><label class="lblf" for="su-pw">App-Passwort</label><input class="field" id="su-pw" type="password" autocomplete="current-password" placeholder="wie im Cloudflare-Secret APP_PASSWORD" value="${esc(c.pw || '')}">
        ${edit && c.pw ? '<div style="display:flex;gap:10px;margin-top:10px"><button class="btn sm" style="flex:1" data-a="pwShow" aria-pressed="false">Anzeigen</button><button class="btn sm" style="flex:1" data-a="pwCopy">Kopieren</button></div>' : ''}</div>
      <div class="small c-red" id="su-err"></div>
      <button class="btn primary block" data-a="connect">Verbinden</button>
      ${edit ? '<button class="btn ghost block" data-a="closeSheet">Abbrechen</button>' : ''}
      <p class="tiny muted" style="margin:0">Die Worker-Adresse bekommst du erst, wenn der Worker bei Cloudflare läuft (Anleitung: formwerk-worker/EINRICHTEN.md). Der Garmin-Schlüssel kommt nie hier hinein. Das Passwort bleibt nur auf diesem Gerät. Ohne Passwort gibt der Worker keine Daten heraus.</p></div>`;
  }

  /* ---------- Fenster ---------- */
  function openSheet(html) {
    document.documentElement.classList.add('sheet-open'); // Seite dahinter sperren, nur das Fenster scrollt
    const L = $('#layer'); L.innerHTML = `<div class="dim" data-a="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    requestAnimationFrame(() => L.classList.add('open'));
  }
  function closeSheet() { document.documentElement.classList.remove('sheet-open'); const L = $('#layer'); L.classList.remove('open'); setTimeout(() => { if (!L.classList.contains('open')) L.innerHTML = ''; }, 300); }
  function whySheet() {
    const r = st.data.recovery; const col = r.color;
    const parts = r.parts.map(p => `<div class="part"><div class="score ${p.score >= 60 ? 'c-green' : p.score >= 34 ? 'c-yellow' : 'c-red'}">${p.score}<span>${p.weight} %</span></div><div class="grow" style="min-width:0"><b>${p.label}</b><div class="small ink2">${partText(p)}</div></div></div>`).join('');
    const head = r.score == null ? (r.building ? `Für eine faire Bewertung braucht Formwerk mindestens 5 Nächte mit HRV oder Ruhepuls. Bisher: ${r.baseNights}. Garmin-Daten der letzten Wochen werden automatisch nachgeladen.` : 'Für heute Nacht liegen noch keine Werte vor.')
      : `Heute <b>${r.estimated ? '~' : ''}${r.score} %</b> – ${COLTXT[col].toLowerCase()}${r.estimated ? ' (geschätzt)' : ''}. ${r.why && r.why[0] ? esc(r.why[0].text) : ''}`;
    openSheet(`<div class="stack"><div><div class="eyebrow">Erholung</div><h2>${r.score == null ? 'So entsteht der Wert' : 'Warum heute ' + ({ green: 'grün', yellow: 'gelb', red: 'rot' }[col]) + '?'}</h2></div>
      <p class="ink2" style="margin:0">${head}</p>
      ${parts ? `<div>${parts}</div>` : ''}
      <div class="formula">Erholung = 50 % HRV + 25 % Ruhepuls + 25 % Schlaf, jeweils verglichen mit <b>deinem</b> Schnitt der letzten 30 Tage. Ein Tag genau auf deiner Basis ergibt 71 Punkte. Grün ab 67, rot unter 34.${r.provisional ? ' Vorläufig, solange weniger als 14 Nächte Basis vorliegen.' : ''} Body Battery zählt nicht mit.</div>
      <button class="btn block" data-a="closeSheet">Schließen</button></div>`);
  }
  function partText(p) {
    if (p.k === 'hrv') return `${p.value} ms · Basis ${p.base} ms (${p.deltaPct > 0 ? '+' : ''}${p.deltaPct} %)`;
    if (p.k === 'rhr') return `${p.value} bpm · Basis ${fmt(p.base, 1)} (${p.delta > 0 ? '+' : ''}${fmt(p.delta, 1)})`;
    if (p.k === 'sleep') return `${hm(p.value * 3600)} h · Bedarf ${hm(p.base * 3600)} h (${p.ofNeed} %)${p.quality != null ? ' · Qualität ' + p.quality : ''}`;
    return '';
  }
  function explainSheet() {
    openSheet(`<div class="stack"><div><div class="eyebrow">Transparent</div><h2>So rechnet Formwerk</h2></div><div class="prose">
      <p><b>Erholung (0–100 %).</b> Nächtliche HRV (50 %), Ruhepuls (25 %) und Schlaf (25 %) – immer im Vergleich zu deinem eigenen 30-Tage-Schnitt, nie zu Normwerten. HRV wird logarithmisch verglichen (übliche Methode in der Sportwissenschaft). Schlaf = Dauer im Verhältnis zu deinem Bedarf (dein Schnitt, 7–9 h) plus Qualität (Garmin-Schlafwert). Grün ab 67, gelb 34–66, rot darunter. Body Battery wird nur angezeigt.</p>
      <p><b>Belastung (0–100).</b> Aus der Zeit in deinen Herzfrequenz-Zonen bei jeder Garmin-Aktivität (Zone 1 zählt 1×, Zone 5 zählt 5×) plus Alltagsschritte. Die Skala flacht oben ab: 1 h locker ≈ 35, 2 h Baseball ≈ 55–65.</p>
      <p><b>Muskelgruppen.</b> Jeder Satz aus Satzwerk zählt für die Hauptmuskeln voll, für mitbeteiligte halb – je weniger Wiederholungen in Reserve, desto mehr. 5 sehr harte Sätze = voll ermüdet. Die Ermüdung klingt ab: große Beinmuskeln und unterer Rücken am langsamsten (2–3 Tage), Arme, Waden und Bauch schneller (1–2 Tage). Baseball belastet Schultern, Rumpf, Unterarme und Beinbeuger mit.</p>
      <p><b>Körpergefühl.</b> Morgens kurz Muskelkater und Schmerzen antippen. Muskelkater macht die Gruppe für heute mindestens „teilweise“ (leicht) bzw. „ermüdet“ (stark). Schmerz ist kein Muskelkater: die Stelle wird geschont, bei 3/3 heute keine Kraft, an 3 von 5 Tagen kommt der Hinweis, es abklären zu lassen. Mit der Zeit vergleicht Formwerk deine Angaben mit der Rechnung und passt je Muskelgruppe an, wie lange du nach Kraft und nach Baseball brauchst. Im Verlauf erscheinen Muster und deine guten Kraft-Tage.</p>
      <p><b>Stresszeichen und leichtere Woche.</b> Steigen nachts Atemfrequenz und Ruhepuls deutlich über deinen Schnitt oder fällt die HRV stark ab, zeigt Formwerk „Stresszeichen“ und rät heute zu lockerer Bewegung. Liegen über eine Woche mindestens zwei Zeichen vor (HRV unter Basis, Ruhepuls erhöht, Erholung im Schnitt unter 50 %, oft starker Muskelkater oder Schmerz), wird eine leichtere Woche empfohlen – Satzwerk nimmt dazu seine Leistungsentwicklung.</p>
      <p><b>Satzwerk.</b> Satzwerk füllt mit Formwerk vor dem Training Energie und Schlaf vor, beim Wochen-Check-in fast alle Fragen, und übernimmt Baseball-Zeiten und gute Kraft-Tage. Du bestätigst immer selbst.</p>
      <p><b>Besondere Fälle.</b> Nacht ohne Messung → Erholung geschätzt (Tages-Ruhepuls zählt nicht). Nacht nur teilweise gemessen → zu kurzer Garmin-Schlaf zählt nicht. Krank (Morgen-Check) → Pause, der Tag zählt nicht zur Basis; einzelne Ausreißer werden ohnehin gekappt. Nach 10 Tagen ohne Kraft → „Wiedereinstieg“. Krafttraining nur auf der Uhr → zählt grob für die Muskeln. Fester Baseball-Termin ohne Uhr → am Morgen danach kurze Rückfrage. Garmin-Schlüssel abgelaufen oder Uhr lange nicht synchronisiert → Hinweis oben.</p>
      <p><b>Baseball automatisch.</b> Bei festen Zeiten schaut Formwerk nach dem Termin auf deinen Tagespuls: deutlich erhöht im Zeitfenster → du warst da und es zählt, ruhig → zählt nicht. Uhr in der Zeit nicht getragen → es zählt der Termin und Formwerk fragt am Morgen nach. Antippen geht immer vor.</p>
      <p><b>Empfehlung.</b> Rot → Pause. Grün → Kraft voll, gelb → Kraft leicht (Sätze und Gewicht wie geplant, der erste Satz entscheidet – so macht es auch Satzwerk). Eine Stufe leichter nach mehreren kurzen Nächten (oder einer sehr kurzen) oder deutlich mehr Wochenbelastung als gewohnt – eine einzelne kurze Nacht kostet kaum Kraft. An Baseball-Tagen höchstens leicht, am Tag davor keine schweren Beine/Überkopf. Letzte Kraft-Einheit unter 48 h und Muskeln noch müde → Kraft-Pause. Ziel: ${(st.data && st.data.settings && st.data.settings.strengthPerWeek) || 2} Einheiten pro Woche.</p>
      <p class="muted">Trainingshilfe, keine medizinische Aussage. Wenn du dich krank fühlst, zählt dein Gefühl.</p></div>
      <button class="btn block" data-a="closeSheet">Schließen</button></div>`);
  }

  /* ---------- Aktionen ---------- */
  const A = {
    tab(t) { st.tab = t.dataset.k; st.sub = null; LS.set('tab', st.tab); render(); window.scrollTo(0, 0); },
    muskel() { st.sub = 'muskel'; render(); window.scrollTo(0, 0); },
    musFlip() { st.musView = st.musView === 'back' ? 'front' : 'back'; render(); },
    navBack() { Nav.back(); },
    refresh() { load(true); },
    why() { if (st.data) whySheet(); },
    weightSheet() { st.wIn = null; weightSheet(); },
    nightSet(t) { const cur = (st.data && st.data.body && st.data.body.flags && st.data.body.flags.sleepEst) || {};
      const se = { h: t.dataset.h ? +t.dataset.h : (cur.h || 7), q: t.dataset.q != null ? +t.dataset.q : (cur.q ?? 1) };
      ckSend({ bbOnly: true, sleepEst: se }).then(ok => ok && toast('Schlaf eingetragen – Erholung neu geschätzt')); },
    async ckOk() { if (st.ckBusy) return; st.ckBusy = true; const c = await ckNow(); st.ckBusy = false; if (c && !c.partial) { toast('Heute schon eingetragen'); load(true); return; } // 2.6.1: z. B. in Satzwerk beantwortet, während Formwerk noch den alten Stand zeigte
      ckSend({ sore: {}, pain: {}, sick: false }).then(ok => ok && toast('Eingetragen')); },
    ckSick() { st.ck.sick = !st.ck.sick; const b = $('#ck-sick'); if (b) { b.className = 'ckchip' + (st.ck.sick ? ' on lv5' : ''); b.querySelector('span').textContent = st.ck.sick ? 'ja – heute Pause' : '–'; } },
    ckOpen() { const c = (st.data && st.data.body && st.data.body.checkin) || {}; const fx = (st.data && st.data.body && st.data.body.flags) || {}; st.ck = ckForm(c, fx.soreX); st.ckX = Object.keys(st.ck.soreX).length > 0; ckSheet(); st.ckNew = ckFresh(st.ck, ckForm(c, fx.soreX)); },
    ckXTog(t) { st.ckX = !st.ckX; const b = $('#ckXBox'), p = $('#ckPick'); if (!st.ckX) { st.ck.soreX = {}; document.querySelectorAll('[id^="ck-soreX-"]').forEach(x => { x.className = 'ckchip'; x.querySelector('span').textContent = 'keiner'; }); if (p) p.hidden = true; } b.hidden = !st.ckX; t.classList.toggle('on', st.ckX); t.setAttribute('aria-expanded', st.ckX); t.querySelector('span').textContent = st.ckX ? 'Muskel antippen' : 'nein'; },
    // Kachel antippen → Auswahl 0–5 unten im Fenster
    // Muskelkater: antippen → Stufen 0–5 unten im Fenster · Schmerz: ein Tipp schaltet ja/nein
    ckTap(t) { const kind = t.dataset.kind, k = t.dataset.k; const cur = st.ck[kind][k] || 0;
      const box = $('#ckPick'); box.hidden = false;
      if (kind === 'pain') { const sel = cur >= 2 ? 3 : cur; // 3 Stufen: Keiner · Leicht (1) · Stark (3 = bisheriges „ja“)
        box.innerHTML = `<div class="ckpick-h"><b>${esc(t.dataset.label)}</b><span class="tiny muted">Schmerz</span></div><div class="ckpick-row three">${[[0, 'Keiner', 'ok'], [1, 'Leicht', 'Training geht, weniger'], [3, 'Stark', 'Stelle nicht belasten']].map(([v, l, h]) => `<button class="ckl ${v === sel ? 'on' : ''} ${v === 1 ? 'lv3' : v ? 'lv4' : ''}" data-a="ckSet" data-kind="pain" data-k="${k}" data-v="${v}"><b>${l}</b><span>${h}</span></button>`).join('')}</div>`;
        document.querySelectorAll('.ckchip.sel').forEach(x => x.classList.remove('sel')); t.classList.add('sel'); return; }
      box.innerHTML = `<div class="ckpick-h"><b>${esc(t.dataset.label)}</b><span class="tiny muted">${kind === 'soreX' ? 'Nicht vom Krafttraining' : 'Muskelkater'}</span></div><div class="ckpick-row">${[0, 1, 2, 3, 4, 5].map(v => `<button class="ckl ${v === cur ? 'on' : ''} ${v ? 'lv' + v : ''}" data-a="ckSet" data-kind="${kind}" data-k="${k}" data-v="${v}"><b>${v || '–'}</b><span>${v ? SORE_L[v] : 'keiner'}</span></button>`).join('')}</div>`;
      document.querySelectorAll('.ckchip.sel').forEach(x => x.classList.remove('sel')); t.classList.add('sel'); },
    ckSet(t) { const kind = t.dataset.kind || 'sore', k = t.dataset.k, v = +t.dataset.v; if (v) st.ck[kind][k] = v; else delete st.ck[kind][k];
      const chip = $('#ck-' + kind + '-' + k); if (chip) { chip.className = 'ckchip' + lvCls(kind, v); chip.querySelector('span').textContent = lvTxt(kind, v); }
      const box = $('#ckPick'); box.hidden = true; box.innerHTML = ''; },
    async ckSave() { if (st.ckBusy) return; st.ckBusy = true; try { await st.ckNew; } finally { st.ckBusy = false; }
      ckSend({ sore: st.ck.sore, soreX: st.ck.soreX, pain: st.ck.pain, sick: !!st.ck.sick, alc: !!st.ck.alc, stress: !!st.ck.stress, feel: st.ck.feel || null }); },
    ckFeel(t) { const v = +t.dataset.v; st.ck.feel = st.ck.feel === v ? null : v; document.querySelectorAll('[data-a="ckFeel"]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === st.ck.feel))); },
    ckFlagT(t) { const k = t.dataset.k; st.ck[k] = !st.ck[k]; t.setAttribute('aria-pressed', String(!!st.ck[k])); t.querySelector('span').textContent = st.ck[k] ? 'ja' : 'nein'; },
    ckFlag(t) { ckSend({ bbOnly: true, [t.dataset.k]: t.dataset.on !== '1' }).then(ok => ok && toast(t.dataset.on !== '1' ? (t.dataset.k === 'bb' ? 'Gestern Baseball eingetragen' : 'Heute Baseball – Empfehlung angepasst') : 'Entfernt')); },
    ckBB(t) { const c = (st.data && st.data.body && st.data.body.checkin); ckSend({ bbOnly: true, bb: t.dataset.v === '1' }); },
    wAdj(t) { st.wIn = Math.min(300, Math.max(25, Math.round((st.wIn + +t.dataset.d) * 10) / 10)); const v = $('#wVal'); if (v) v.textContent = fmt(st.wIn, 1); },
    async wSave() { try { await api('/v1/weight', { method: 'POST', body: { date: todayIso(), kg: st.wIn } }); closeSheet(); toast('Gespeichert'); load(true); } catch (e) { toast(e.message, 3500); } },
    async wDel() { try { await api('/v1/weight', { method: 'POST', body: { date: todayIso(), kg: null } }); closeSheet(); toast('Gelöscht'); load(true); } catch (e) { toast(e.message, 3500); } },
    explain: explainSheet,
    closeSheet,
    insAll() { st.insAll = !st.insAll; render(); },
    spShow() { st.mo = st.mo || {}; st.mo.sp = true; A.tab({ dataset: { k: 'schlaf' } }); },
    bedRemind() { const on = LS.get('bedRemind', true) === false; LS.set('bedRemind', on); bedSync(); render(); toast(on ? 'Erinnerung am Abend an' : 'Erinnerung am Abend aus'); },
    spMode(t) { const m = planMorning(); const S = LS.get('sleepset', {}) || {}; S[m] = Object.assign({}, S[m], { mode: t.dataset.v }); for (const k of Object.keys(S)) if (k < dLocal(-7)) delete S[k]; LS.set('sleepset', S); render(); bedSync(true); },
    spWake(t) { const m = planMorning(); const S = LS.get('sleepset', {}) || {}; const cur = S[m] && S[m].wake != null ? S[m].wake : (+(($('#sleepPlan > .goalrow .stepper b') || {}).textContent || '07:00').split(':')[0] * 60 + +(($('#sleepPlan > .goalrow .stepper b') || {}).textContent || '07:00').split(':')[1]); S[m] = Object.assign({ mode: 'wake' }, S[m], { wake: Math.max(240, Math.min(720, cur + +t.dataset.d)) }); LS.set('sleepset', S); render(); bedSync(true); },
    suppEdit() { openSheet(suppSheet()); },
    suppTap(t) { const S = suppData(); const d = dLocal(); const a = new Set(S.log[d] || []); const k = t.dataset.k; a.has(k) ? a.delete(k) : a.add(k); S.log[d] = [...a];
      const cut = dLocal(-400); for (const k2 of Object.keys(S.log)) if (k2 < cut) delete S.log[k2]; LS.set('supp', S); suppSync(); render(); },
    suppRemind() { const on = LS.get('suppRemind', true) === false; LS.set('suppRemind', on); suppSync(true); openSheet(suppSheet()); toast(on ? 'Erinnerung um 06:45 an' : 'Erinnerung aus'); },
    suppAdd(t) { const S = suppData(); S.list.push({ id: 's' + Date.now().toString(36), name: t.dataset.n, dose: t.dataset.d || '' }); LS.set('supp', S); suppSync(); openSheet(suppSheet()); render(); },
    suppAddOwn() { const n = ($('#suppName') || {}).value || ''; if (!n.trim()) return toast('Bitte einen Namen eingeben'); const S = suppData(); S.list.push({ id: 's' + Date.now().toString(36), name: n.trim().slice(0, 40), dose: (($('#suppDose') || {}).value || '').trim().slice(0, 20) }); LS.set('supp', S); suppSync(); openSheet(suppSheet()); render(); },
    suppDel(t) { const S = suppData(); S.list = S.list.filter(x => x.id !== t.dataset.k); LS.set('supp', S); suppSync(); openSheet(suppSheet()); render(); },
    range(t) { st.range = +t.dataset.n; st.sel = {}; LS.set('range', st.range); render(); },
    chartSel(t, e) {
      const r = t.getBoundingClientRect(); const n = +t.dataset.n; const id = t.dataset.id;
      const i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / Math.max(1, r.width - (+t.dataset.mr || 0)) * n)));
      st.sel[id] = st.sel[id] === i ? null : i; const top = window.scrollY; render(); window.scrollTo(0, top);
    },
    async sport(t) { const s = Object.assign({ sportDays: [], sportTimes: {}, strengthPerWeek: 2 }, st.data && st.data.settings); const k = +t.dataset.k; const sd = s.sportDays.includes(k) ? s.sportDays.filter(x => x !== k) : s.sportDays.concat(k).sort(); await saveSettings({ sportDays: sd }); },
    async rideOn() { await rideSet(true); },
    async rideOff() { await rideSet(false); },
    tileReset() { Tiles.reset(); },
    moFold(t) { st.mo = st.mo || {}; st.mo[t.dataset.k] = !st.mo[t.dataset.k]; render(); },
    tabMove(t) { const o = tabOrder(); const i = o.indexOf(t.dataset.k), j = i + +t.dataset.d; if (i < 0 || j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; LS.set('taborder', o); render(); },
    async bbSwitch() {
      const s = Object.assign({ sportDays: [], sportTimes: {} }, st.data && st.data.settings);
      if (!bbOff()) { LS.set('bbkeep', { days: s.sportDays, times: s.sportTimes }); LS.set('bbOff', true); await saveSettings({ sportDays: [] }); toast('Baseball aus'); }
      else { const k = LS.get('bbkeep', null) || { days: [], times: {} }; LS.set('bbOff', false); await saveSettings({ sportDays: k.days || [], sportTimes: k.times || {} }); toast('Baseball an'); }
    },
    rhMode(t) { const C = LS.get('sleepcfg', {}) || {}; const k = t.dataset.t; C[k] = Object.assign({}, C[k], { mode: t.dataset.v }); LS.set('sleepcfg', C); render(); bedSync(true); },
    rhWake(t) { const C = LS.get('sleepcfg', {}) || {}; const k = t.dataset.t; const cur = C[k] && C[k].wake != null ? C[k].wake : (k === 'work' ? 390 : 480); C[k] = Object.assign({}, C[k], { mode: 'wake', wake: Math.max(240, Math.min(720, cur + +t.dataset.d)) }); LS.set('sleepcfg', C); render(); bedSync(true); },
    tint(t) { try { localStorage.setItem('formwerk_tint', t.dataset.v); } catch (e) { } applyTheme(); render(); },
    theme(t) { try { localStorage.setItem('formwerk_theme', t.dataset.v); } catch (e) { } applyTheme(); render(); },
    async rgw(t) { const s = Object.assign({ rideGoal: 3 }, st.data && st.data.settings); await saveSettings({ rideGoal: Math.min(7, Math.max(1, (s.rideGoal || 3) + +t.dataset.d)) }); },
    async sgw(t) { const s = Object.assign({ stepGoal: 7500 }, st.data && st.data.settings); await saveSettings({ stepGoal: Math.min(20000, Math.max(3000, (s.stepGoal || 7500) + 500 * t.dataset.d)) }); },
    async spw(t) { const s = Object.assign({ strengthPerWeek: 2 }, st.data && st.data.settings); const v = Math.min(6, Math.max(1, s.strengthPerWeek + +t.dataset.d)); await saveSettings({ strengthPerWeek: v }); },
    async errCopy() { const l = ErrLog.list(); try { await navigator.clipboard.writeText(ErrLog.text()); toast(l.length ? 'Protokoll kopiert – füge es im Chat ein' : 'Kein Fehler protokolliert'); if (l.length) ErrLog.clear(); } catch (e) { toast('Kopieren hier nicht möglich'); } render(); },
    async refetch() { if (!confirm('Garmin-Daten der letzten 120 Tage neu laden? Das dauert etwa 20 Sekunden.')) return; toast('Lade Garmin-Daten neu …', 4000); try { await api('/v1/refetch', { method: 'POST', timeout: 60000 }); await load(false); toast('Neu geladen'); } catch (e) { toast(e.message, 4000); } },
    openTest() { window.open(base() + '/', '_blank'); },
    setupEdit() { openSheet(setupView(true)); },
    // 2.4.3 (Nutzerwunsch 25.12.): gespeichertes Passwort ansehen/kopieren – bleibt auf dem Gerät, beim Öffnen immer verdeckt
    pwShow(t) { const f = $('#su-pw'); if (!f) return; const on = f.type === 'password'; f.type = on ? 'text' : 'password'; t.textContent = on ? 'Verbergen' : 'Anzeigen'; t.setAttribute('aria-pressed', on); },
    async pwCopy() { const f = $('#su-pw'); if (!f || !f.value.trim()) return; try { await navigator.clipboard.writeText(f.value.trim()); toast('Passwort kopiert'); } catch (e) { toast('Kopieren ging nicht – auf „Anzeigen“ tippen und abschreiben'); } },
    forget() { if (!confirm('Formwerk auf diesem Gerät abmelden? Deine Daten im Worker bleiben erhalten.')) return; for (const k of ['cfg', 'summary', 'fetchedAt', 'tab', 'range']) LS.del(k); st.cfg = null; st.data = null; render(); },
    async connect() {
      const url = ($('#layer #su-url') || $('#su-url')).value.trim().replace(/\/+$/, ''); const pw = ($('#layer #su-pw') || $('#su-pw')).value.trim();
      const err = $('#layer #su-err') || $('#su-err');
      if (/^GCDC_|^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(url) || /^GCDC_/i.test(pw)) { err.textContent = 'Das ist dein Garmin-Schlüssel – der gehört NICHT in die App, sondern nur als Secret GARMIN_API_KEY in Cloudflare. Hier kommt die Worker-Adresse hin (https://formwerk.….workers.dev), die es erst nach der Cloudflare-Einrichtung gibt.'; return; }
      if (!/^https:\/\/[^/\s]+\.[^/\s]+/.test(url)) { err.textContent = 'Bitte die vollständige https-Adresse des Workers eingeben.'; return; }
      if (!pw) { err.textContent = 'Bitte das App-Passwort eingeben.'; return; }
      const prev = st.cfg; st.cfg = { url, pw }; err.textContent = 'Verbinde …';
      try { await api('/v1/ping', { timeout: 15000 }); LS.set('cfg', st.cfg); closeSheet(); st.tab = 'heute'; render(); toast('Verbunden'); load(false); }
      catch (e) { st.cfg = prev; err.textContent = e.status === 401 ? 'Passwort falsch.' : e.message; }
    }
  };
  async function rideSet(on) {
    try { const r = await api('/v1/ride', { method: 'POST', body: { on } }); if (st.data && r.week) { st.data.week = r.week; LS.set('summary', st.data); } render(); toast(on ? 'Rolle abgehakt' : 'Zurückgenommen', 2500); }
    catch (e) { toast(e.message, 3500); }
  }
  async function saveSettings(patch) {
    try { const s = await api('/v1/settings', { method: 'PUT', body: patch }); if (st.data) { st.data.settings = s; LS.set('summary', st.data); } render(); load(true); }
    catch (e) { toast(e.message, 3500); }
  }
  // Auswahlfelder (z. B. Baseball-Zeiten)
  document.addEventListener('change', e => {
    const t = e.target.closest('[data-ch]'); if (!t) return;
    if (t.dataset.ch === 'sportTime') { const d = t.dataset.d; saveSettings({ sportTimes: { [d]: { [t.dataset.f]: t.dataset.f === 'dur' ? +t.value : t.value, [t.dataset.f === 'dur' ? 'from' : 'dur']: undefined } } }); }
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-a]'); if (!t) return;
    const f = A[t.dataset.a]; if (f) { e.preventDefault(); f(t, e); }
  });

  /* ---------- Ziehen zum Aktualisieren ---------- */
  (function pull() {
    const sc = document, v = $('#view'), ind = $('#ptr'); let y0 = null, dy = 0;
    sc.addEventListener('touchstart', e => { if (window.scrollY <= 0 && st.cfg && !st.loading && !$('#layer').classList.contains('open')) { y0 = e.touches[0].clientY; dy = 0; } else y0 = null; }, { passive: true });
    sc.addEventListener('touchmove', e => {
      if (y0 == null) return; dy = e.touches[0].clientY - y0;
      if (dy <= 0) { v.style.transform = ''; ind.classList.remove('show'); return; }
      if (e.cancelable) e.preventDefault();
      const pullY = Math.min(110, dy * 0.5); v.classList.add('pulling'); v.style.transform = `translateY(${pullY}px)`;
      ind.classList.add('show'); ind.style.setProperty('--r', (dy * 1.6) + 'deg');
    }, { passive: false });
    const end = () => {
      if (y0 == null) return; v.classList.remove('pulling'); v.style.transform = '';
      if (dy * 0.5 > 60) { ind.classList.add('spin'); load(true).finally(() => { ind.classList.remove('spin', 'show'); }); }
      else ind.classList.remove('show');
      y0 = null; dy = 0;
    };
    sc.addEventListener('touchend', end); sc.addEventListener('touchcancel', end);
  })();

  // Beim Zurückkehren in die App auffrischen, wenn älter als 15 min
  // Fehlt die Nacht noch (Garmin rechnet den Schlaf manchmal erst nach dem Sync fertig), schon nach 3 min neu fragen
  const nightMissing = () => { const d = st.data; return !d || d.date !== todayIso() || !(d.sleep && d.sleep.has) || !(d.vitals && d.vitals.hrv != null); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && st.cfg && Date.now() - st.fetchedAt > (nightMissing() ? 3 : 15) * 60e3) load(false); });

  // iOS: nach dem Schließen der Tastatur bleibt die Seite sonst manchmal verschoben
  document.addEventListener('focusout', () => setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) window.scrollTo(0, 0); }, 60));

  render();
  if (st.cfg) load(false);
  window.Formwerk = { st, render, load, VERSION, regen, bedPlan, bedWeek, bodyTrend, bedItems };
})();
