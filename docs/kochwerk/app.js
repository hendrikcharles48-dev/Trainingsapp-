// Kochwerk – Oberfläche. Daten liegen in localStorage unter „kochwerk_data“ (nur Präfix kochwerk_).
(function () {
  'use strict';
  const KW = window.KW;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'kochwerk_data', KEY_UI = 'kochwerk_ui', KEY_DEV = 'kochwerk_device';
  const VERSION = '5.1';

  // ---------- Speicher ----------
  function load() {
    try { return KW.upgrade(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return KW.emptyDb(); }
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { toast('Speichern nicht möglich'); return false; }
  }
  // Speichern und kurz danach mit dem anderen Gerät abgleichen
  function save() { if (persist()) scheduleSync(); }
  function loadUi() { try { return Object.assign({ theme: 'auto' }, JSON.parse(localStorage.getItem(KEY_UI) || '{}')); } catch (e) { return { theme: 'auto' }; } }
  function saveUi() { try { localStorage.setItem(KEY_UI, JSON.stringify(ui)); } catch (e) { /* egal */ } }
  try { if (!localStorage.getItem(KEY_DEV)) localStorage.setItem(KEY_DEV, KW.uid()); } catch (e) { /* ohne Speicher */ }

  let db = load();
  const ui = loadUi();
  const S = { tab: 'rezepte', recipeId: null, filter: 'all', q: '', week: null, shopWeek: null, shopTab: 'week' };

  // ---------- Kleinigkeiten ----------
  const f0 = n => (n == null || !isFinite(n)) ? '–' : Math.round(n).toLocaleString('de-DE');
  const fNum = n => (n == null || !isFinite(n)) ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
  const IC = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    imp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/></svg>',
    chev: '›'
  };
  let tt;
  function toast(t) { const x = $('#toast'); x.textContent = t; x.hidden = false; clearTimeout(tt); tt = setTimeout(() => { x.hidden = true; }, 2200); }
  const TINTS = [['', 'Rot', '#C0391B'], ['blue', 'Blau', '#2F7BFF'], ['teal', 'Türkis', '#1FBDBB'], ['green', 'Grün', '#2EC480'], ['violet', 'Violett', '#966BFF'], ['pink', 'Pink', '#FF5F9E']]; // Werte in style.css (data-accent)
  const tintOf = () => TINTS.some(x => x[0] === ui.tint) ? ui.tint : '';
  function applyTheme() {
    if (tintOf()) document.documentElement.dataset.accent = tintOf(); else delete document.documentElement.dataset.accent;
    if (ui.theme === 'light' || ui.theme === 'dark') document.documentElement.dataset.theme = ui.theme;
    else delete document.documentElement.dataset.theme;
    // Statusleiste in der gewählten Farbe (sonst bleibt sie im hellen Modus schwarz, wenn das iPhone dunkel eingestellt ist)
    const dark = ui.theme === 'dark' || (ui.theme !== 'light' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.remove());
    const m = document.createElement('meta'); m.name = 'theme-color'; m.content = dark ? '#15100B' : '#F4EDE1'; document.head.appendChild(m);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  }
  const recipes = () => KW.live(db, 'recipes').sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const getRecipe = id => { const r = db.recipes[id]; return r && !r.del ? r : null; };
  async function shareText(title, text) {
    if (navigator.share) {
      try { await navigator.share({ title, text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); toast('In die Zwischenablage kopiert'); } catch (e) { toast('Teilen nicht möglich'); }
  }

  // Linien-Symbole für die Bedienung (Essen bleibt als Emoji, das ist Bebilderung)
  const SV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const HEART = 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z';
  const ICON = {
    heart: SV(`<path d="${HEART}"/>`),
    heartOn: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${HEART}"/></svg>`,
    cart: SV('<path d="M3 4h2.2l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.1"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>'),
    camera: SV('<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.2-1.8h5.6L16 6h1.5A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.3" r="3.2"/>'),
    folder: SV('<path d="M3.5 7.5a2 2 0 0 1 2-2h3.6l2 2.2h7.4a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
    star: SV('<path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z"/>'),
    flame: SV('<path d="M12 3c1 3.2 4.5 4.6 4.5 9a4.5 4.5 0 0 1-9 0c0-1.7.7-2.8 1.6-3.8.4 1.4 1.1 2.6 1.9 2.6-.6-2.6.2-5.6 1-7.8z"/>'),
    share: SV('<path d="M12 15V4M8.2 7.6 12 4l3.8 3.6"/><path d="M5.5 11.5v6.2a1.8 1.8 0 0 0 1.8 1.8h9.4a1.8 1.8 0 0 0 1.8-1.8v-6.2"/>'),
    dice: SV('<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/><circle cx="15" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="15" r="1" fill="currentColor"/>'),
    basket: SV('<path d="M4 10h16l-1.6 8.2a1.8 1.8 0 0 1-1.8 1.4H7.4a1.8 1.8 0 0 1-1.8-1.4z"/><path d="m8 10 3-5M16 10l-3-5"/>'),
    clock: SV('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    snow: SV('<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>'),
    plate: SV('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/>'),
    keep: SV('<rect x="6.5" y="3" width="11" height="18" rx="3"/><path d="M6.5 10h11M9.5 6.5v1.5M9.5 13v2.5"/>'),
    chip: SV('<rect x="5" y="7.5" width="14" height="11" rx="3"/><path d="M12 7.5V4.5M9.5 12h.01M14.5 12h.01M9.5 15.3h5"/>'),
    bookmark: SV('<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/>'),
    book: SV('<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/>'),
    pen: SV('<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/>'),
    download: SV('<path d="M12 4v10M8.2 10.5 12 14.2l3.8-3.7"/><path d="M5 14.5V18a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18v-3.5"/>'),
    upload: SV('<path d="M12 15V5M8.2 8.5 12 4.8l3.8 3.7"/><path d="M5 14.5V18a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18v-3.5"/>'),
    jar: SV('<path d="M8 4h8M9 4v2.2a3 3 0 0 0-1 2.2V19a1.5 1.5 0 0 0 1.5 1.5h5A1.5 1.5 0 0 0 16 19V8.4a3 3 0 0 0-1-2.2V4"/><path d="M8 12h8"/>'),
    doc: SV('<path d="M7 3.5h7l3.5 3.5V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z"/><path d="M13.5 3.5V7H17M8.5 12h7M8.5 15.5h7"/>'),
    archive: SV('<rect x="4" y="4.5" width="16" height="4" rx="1"/><path d="M5.5 8.5V18A1.5 1.5 0 0 0 7 19.5h10a1.5 1.5 0 0 0 1.5-1.5V8.5M10 12.5h4"/>'),
    palette: SV('<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 1.8-.9 1.4-1.8-.4-.9 0-2 1.1-2H17a3.5 3.5 0 0 0 3.5-3.5C20.5 7 16.8 3.5 12 3.5z"/><circle cx="8" cy="11" r="1" fill="currentColor"/><circle cx="12" cy="7.8" r="1" fill="currentColor"/><circle cx="16" cy="11" r="1" fill="currentColor"/>'),
    sync: SV('<path d="M20 11a8 8 0 0 0-14.5-4.2M4 4v3.5h3.5M4 13a8 8 0 0 0 14.5 4.2M20 20v-3.5h-3.5"/>')
  };

  // ---------- Seiten ----------
  function render(keepScroll) {
    const y = window.scrollY;
    const v = $('#view');
    KW.COMP.setExtra(KW.live(db, 'comps'));
    const pages = { rezepte: pageRezepte, fav: pageFav, kombi: pageKombi, mehr: pageMehr };
    if (!pages[S.tab]) S.tab = 'rezepte';
    v.innerHTML = '<div class="page' + (keepScroll ? '' : ' enter') + '">' + pages[S.tab]() + '</div>';
    const cur = S.tab;
    document.querySelectorAll('.tabbar button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === cur ? 'page' : 'false'));
    window.scrollTo(0, typeof keepScroll === 'number' ? keepScroll : keepScroll ? y : 0);
    alignChips();
    navTitle();
  }
  // Baukasten: gewählte Komponente in jeder Reihe an den Anfang schieben (bei Zufall sieht man alles untereinander)
  function alignChips() {
    document.querySelectorAll('#view .kchips').forEach(row => {
      const on = row.querySelector('[aria-pressed="true"]');
      if (!on) return;
      const x = Math.max(0, on.offsetLeft - row.offsetLeft - 16);
      try { row.scrollTo({ left: x, behavior: ALIGN_SMOOTH ? 'smooth' : 'auto' }); } catch (e) { row.scrollLeft = x; }
    });
    ALIGN_SMOOTH = false;
  }
  let ALIGN_SMOOTH = false;
  // Kompakte Titelleiste wie bei iOS, sobald der große Titel weggescrollt ist
  function navTitle() {
    const nb = $('#navbar'), h1 = document.querySelector('#view .top h1');
    if (!nb) return;
    nb.querySelector('span').textContent = h1 ? h1.textContent : '';
    nb.classList.toggle('show', !!h1 && window.scrollY > h1.offsetTop + h1.offsetHeight - 8);
  }
  addEventListener('scroll', navTitle, { passive: true });

  // ---------- Navigation: „Seite davor“ (Zurück-Knopf und Wischen vom linken Rand) ----------
  const HIST = [];
  const snap = () => ({ tab: S.tab, recipeId: S.recipeId, week: S.week, day: S.day, y: window.scrollY });
  function go(ch) {
    const before = snap();
    Object.assign(S, ch);
    if (before.tab === S.tab && before.recipeId === S.recipeId) { render(); return; }
    HIST.push(before); if (HIST.length > 40) HIST.shift();
    render();
  }
  function parentOf() {
    if (S.tab === 'rezepte' && S.recipeId) return { tab: 'rezepte', recipeId: null };
    return null;
  }
  const canBack = () => HIST.length > 0 || !!parentOf();
  function goBack() {
    const prev = HIST.pop();
    if (prev) { const y = prev.y; delete prev.y; Object.assign(S, prev); render(y || 0); return true; }
    const par = parentOf();
    if (par) { Object.assign(S, par); render(); return true; }
    return false;
  }
  function backLabel(fallback) {
    const prev = HIST[HIST.length - 1];
    if (!prev) return fallback;
    if (prev.tab === 'rezepte') return prev.recipeId && getRecipe(prev.recipeId) ? 'Zurück' : 'Bibliothek';
    return { fav: 'Favoriten', kombi: 'Kombinieren', mehr: 'Mehr' }[prev.tab] || fallback;
  }
  // Wischen vom linken Rand zur Mitte: Seite folgt dem Finger, ab ~⅓ Breite geht es zurück
  (function edgeSwipe() {
    let sx = 0, sy = 0, on = false, drag = false, dx = 0;
    const view = () => $('#view');
    const blocked = () => SH || CK || !$('#cook').hidden;
    addEventListener('touchstart', e => {
      const t = e.touches[0];
      on = e.touches.length === 1 && t.clientX <= 28 && !blocked() && canBack();
      drag = false; dx = 0; sx = t.clientX; sy = t.clientY;
    }, { passive: true });
    addEventListener('touchmove', e => {
      if (!on) return;
      const t = e.touches[0]; dx = t.clientX - sx; const dy = t.clientY - sy;
      if (!drag) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > dx) { on = false; return; }
        if (dx < 10) return;
        drag = true; document.body.classList.add('swiping');
      }
      e.preventDefault();
      view().style.transition = 'none';
      view().style.transform = `translateX(${Math.max(0, dx)}px)`;
    }, { passive: false });
    const end = () => {
      if (!on) return; on = false;
      if (!drag) return;
      const v = view(), w = window.innerWidth;
      v.style.transition = 'transform .22s ease-out';
      if (dx > Math.min(120, w / 3)) {
        v.style.transform = `translateX(${w}px)`;
        setTimeout(() => {
          v.style.transition = 'none'; v.style.transform = '';
          document.body.classList.remove('swiping');
          goBack();
        }, 200);
      } else {
        v.style.transform = '';
        setTimeout(() => { v.style.transition = ''; document.body.classList.remove('swiping'); }, 230);
      }
    };
    addEventListener('touchend', end, { passive: true });
    addEventListener('touchcancel', end, { passive: true });
  })();

  const today = () => KW.isoDate();

  // ---------- Grundzutaten (was du immer zu Hause hast) ----------
  // Grundzutaten: fest (Öl, Gewürze …) + selbst gewählt, was immer zu Hause ist
  let HM = null;
  function homeSheet() {
    const cur = KW.homeStock(db), on = x => cur.some(c => KW.norm(c) === KW.norm(x));
    const own = cur.filter(c => !KW.HOME_CHOICES.some(x => KW.norm(x) === KW.norm(c)));
    return `<div class="sheet-head"><span></span><h2>Grundzutaten</h2><button class="r" data-act="close">Fertig</button></div>
      <p style="margin:0">Grundzutaten kommen nie auf die Einkaufsliste. <b>Immer dabei:</b> Öl, Salz, Pfeffer, getrocknete Gewürze, Mehl, Zucker, Speisestärke, Essig und Brühe.</p>
      <span class="lbl">Was hast du außerdem immer zu Hause?</span>
      <div class="chips wrap">${KW.HOME_CHOICES.map(x => `<button class="chip" data-act="home-t" data-v="${esc(x)}" aria-pressed="${on(x)}">${on(x) ? '✓ ' : ''}${esc(x)}</button>`).join('')}
        ${own.map(x => `<button class="chip" data-act="home-t" data-v="${esc(x)}" aria-pressed="true">${esc(x)} ✕</button>`).join('')}</div>
      <div class="field"><label for="hm-new">Etwas anderes</label><div class="inline" style="gap:8px"><input id="hm-new" placeholder="z. B. Parmesan" value="${esc(HM ? HM.q : '')}" style="flex:1"><button class="btn small" data-act="home-add">Dazu</button></div></div>
      <p class="hint">Fehlt dir etwas doch mal, setzt du es in der Einkaufsliste unter „Grundzutaten prüfen“ auf „Kaufen“.</p>`;
  }

  // ---------- Kochmodus (ein Rezept, Schritt für Schritt) ----------
  const KEY_CK = 'kochwerk_session';
  let CK = null, ckTick = null, wake = null, audio = null;
  function ckSave() { try { localStorage.setItem(KEY_CK, JSON.stringify(CK)); } catch (e) { /* egal */ } }
  function ckLoad() { try { return JSON.parse(localStorage.getItem(KEY_CK) || 'null'); } catch (e) { return null; } }
  const ckRecipe = () => (CK && (CK.rec || getRecipe(CK.single))) || null;
  // Schritt 0: alles bereitlegen, dann ein Schritt pro Bildschirm
  function ckPlan() {
    const r = ckRecipe();
    if (!r) return { steps: [] };
    const steps = [{ intro: true, name: r.name }];
    r.steps.forEach((st, k) => steps.push({ k, n: k + 1, of: r.steps.length, name: r.name, text: st.text, tip: st.tip || '', min: st.min || null, passive: !!st.passive }));
    return { steps };
  }
  // rec: schon umgerechnetes Rezept (andere Portionszahl) oder Baukasten-Teller
  function openCookOne(id, rec) {
    const old = ckLoad();
    CK = !rec && old && old.single === id && old.phase === 'run' ? old : { single: id, rec: rec || null, phase: 'run', idx: 0, timers: [] };
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; }
    ckSave(); $('#cook').hidden = false; document.body.style.overflow = 'hidden';
    renderCook();
  }
  function closeCook() {
    $('#cook').hidden = true; $('#cook').innerHTML = ''; document.body.style.overflow = '';
    clearInterval(ckTick); ckTick = null; releaseWake();
    if (CK && CK.phase === 'end') { try { localStorage.removeItem(KEY_CK); } catch (e) { /* egal */ } } else ckSave();
    CK = null; render(true);
  }
  async function keepAwake() {
    try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch (e) { wake = null; }
  }
  function releaseWake() { try { if (wake) wake.release(); } catch (e) { /* egal */ } wake = null; }
  function beep() {
    try {
      if (!audio) return;
      const o = audio.createOscillator(), g = audio.createGain();
      o.connect(g); g.connect(audio.destination); o.frequency.value = 880; g.gain.value = 0.25;
      o.start(); o.stop(audio.currentTime + 0.6);
      setTimeout(() => { try { const o2 = audio.createOscillator(); o2.connect(g); o2.frequency.value = 660; o2.start(); o2.stop(audio.currentTime + 0.6); } catch (e) { /* egal */ } }, 750);
    } catch (e) { /* ohne Ton */ }
    try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) { /* egal */ }
  }
  const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function timersHtml() {
    if (!CK.timers.length) return '';
    const nowT = Date.now();
    return '<div class="timers">' + CK.timers.map(t => { const left = (t.end - nowT) / 1000; return `<button class="timer${left <= 0 ? ' ring' : ''}" data-act="ck-timer-x" data-id="${t.id}" style="--c:${t.c}"><b>${left <= 0 ? 'Fertig!' : mmss(left)}</b><span>${esc(t.label)}</span></button>`; }).join('') + '</div>';
  }
  function tickTimers() {
    if (!CK) return;
    const nowT = Date.now();
    for (const t of CK.timers) if (!t.rang && t.end <= nowT) { t.rang = true; beep(); toast('' + t.label + ' ist fertig'); ckSave(); }
    const el = $('#ck-timers'); if (el) el.innerHTML = timersHtml();
  }
  function renderCook() {
    const el = $('#cook'), r = ckRecipe();
    if (!r) { closeCook(); return; }
    if (CK.phase === 'end') {
      const real = getRecipe(CK.single);
      el.innerHTML = `<div class="in"><div class="bar"><span></span></div><div class="hero">${artOf(r)}</div><h1>Fertig! 🎉</h1><p class="lead">Guten Appetit mit „${esc(r.name)}“.${real ? ' Wie war es? Eine Bewertung hilft dir, deine Lieblinge zu finden.' : ''}</p>
        <div class="grow"></div><div class="btnrow">${real ? '<button class="btn tint" data-act="ck-rate">Bewerten</button>' : ''}<button class="btn" data-act="ck-finish">Fertig</button></div></div>`;
      el.scrollTop = 0; return;
    }
    const sc = ckPlan(), st = sc.steps[CK.idx];
    if (!st) { CK.phase = 'end'; renderCook(); return; }
    el.innerHTML = cookHtml(r, sc, st); el.scrollTop = 0;
    if (!ckTick) ckTick = setInterval(tickTimers, 1000);
    keepAwake();
  }
  function cookHtml(r, sc, st) {
    const head = `<div class="bar"><button class="back" data-act="ck-close">${IC.back}Pause</button><div class="dots">${sc.steps.map((_, k) => `<i class="${k <= CK.idx ? 'on' : ''}"></i>`).join('')}</div><span class="hint">${CK.idx}/${sc.steps.length - 1}</span></div>`;
    const nav = label => `<div class="grow"></div><div class="btnrow">${CK.idx ? '<button class="btn plain" style="flex:0 0 30%" data-act="ck-prev">Zurück</button>' : ''}<button class="btn" data-act="ck-next">${label}</button></div>`;
    if (st.intro) {
      const ings = r.ingredients.map(i => `<div class="row ingchk"><span class="mid"><span class="t">${esc(i.name)}</span>${KW.isBasic(i, db) ? '<span class="s">Grundzutat</span>' : ''}</span><span class="right"><b>${esc(KW.amountText(i))}</b></span></div>`).join('');
      return `<div class="in">${head}
        <div class="stepcard" style="--c:#34C76A"><span class="rtag">Dein Rezept${r.mc ? ' · 🤖 Monsieur Cuisine' : ''}</span>
          <p class="big-step">${esc(r.name)}</p>
          <span class="badge">🍽️ ${fNum(r.portions)} ${r.portions === 1 ? 'Portion' : 'Portionen'} · ${r.steps.length} ${r.steps.length === 1 ? 'Schritt' : 'Schritte'}${r.time ? ' · ca. ' + f0(r.time) + ' min' : ''}</span></div>
        <div class="field"><span class="lbl">Erst alles bereitlegen</span><div class="list">${ings}</div></div>
        ${nav(sc.steps.length > 1 ? 'Alles da – Schritt 1' : 'Fertig')}</div>`;
    }
    const next = sc.steps[CK.idx + 1], hasTimer = CK.timers.some(t => t.step === CK.idx);
    return `<div class="in">${head}
      <div class="awake">📱 Das Display bleibt an. Timer laufen nur, solange Kochwerk geöffnet ist.</div>
      <div id="ck-timers">${timersHtml()}</div>
      <div class="stepcard" style="--c:#34C76A"><span class="rtag">${esc(st.name)} · Schritt ${st.n} von ${st.of}</span>
        <p class="big-step">${esc(st.text)}</p>
        ${st.min ? `<span class="badge ${st.passive ? 'ok' : ''}">⏱ ${fNum(st.min)} min${st.passive ? ' · läuft nebenbei' : ''}</span>` : ''}
        ${st.tip ? `<div class="tip">${esc(st.tip)}</div>` : ''}</div>
      ${st.min && !hasTimer ? `<button class="btn tint" data-act="ck-timer" data-min="${st.min}">Timer ${fNum(st.min)} min starten</button>` : ''}
      ${next ? `<div class="field"><span class="lbl">Danach</span><div class="list"><div class="row" style="grid-template-columns:minmax(0,1fr)"><span class="mid"><span class="t" style="font-weight:500;white-space:normal">${esc(next.text)}</span></span></div></div></div>` : ''}
      ${nav(next ? 'Erledigt, weiter' : 'Fertig gekocht')}</div>`;
  }

  // ---------- Abgleich mit dem iPad ----------
  const Y = KW.Y;
  const KEY_SYNC = 'kochwerk_sync';
  function loadSync() { try { return Object.assign({ repo: '', token: '', on: false }, JSON.parse(localStorage.getItem(KEY_SYNC) || '{}')); } catch (e) { return { repo: '', token: '', on: false }; } }
  const SC = loadSync();
  function saveSync() { try { localStorage.setItem(KEY_SYNC, JSON.stringify(SC)); } catch (e) { /* egal */ } }
  function deviceName() {
    const ua = navigator.userAgent || '';
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/iPhone/.test(ua)) return 'iPhone';
    return 'Gerät';
  }
  let syncTimer = null, syncing = null, syncAgain = false;
  function scheduleSync(ms) {
    if (!SC.on) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => runSync(false), ms == null ? 2000 : ms);
  }
  async function runSync(manual) {
    if (!SC.on) return null;
    if (syncing) { syncAgain = true; return syncing; }
    syncing = (async () => {
      const res = await Y.syncOnce(SC, db, null, deviceName());
      if (res.ok) {
        SC.last = new Date().toISOString(); SC.err = null;
        if (res.fromRemote) {
          // Änderungen, die während des Abgleichs hier entstanden sind, bleiben erhalten
          const m = KW.merge(db, res.data);
          db = m.data; persist();
          if (m.fromLocal) syncAgain = true;
          afterRemote();
          if (manual !== 'quiet') toast('Stand vom anderen Gerät übernommen');
        } else if (manual === true) toast('Abgeglichen');
      } else {
        SC.err = res.offline ? null : res.error;
        if (manual === true) toast(res.error);
      }
      saveSync();
      if (res.ok) syncPhotos();
      if (S.tab === 'mehr' && !SH && !CK) render(true);
      if (SH && SH.fn === syncSheet) refreshSheet(true);
      return res;
    })();
    try { return await syncing; } finally {
      syncing = null;
      if (syncAgain) { syncAgain = false; scheduleSync(500); }
    }
  }
  function afterRemote() {
    if (PAKET) checkPaket();
    if (CK) return;
    if (SH && !SH.modal) refreshSheet(true);
    render(true);
  }
  function whenText(iso) {
    if (!iso) return 'noch nie';
    const d = new Date(iso), t = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    return KW.isoDate(d) === today() ? 'heute ' + t : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }) + ' ' + t;
  }
  function repoGuess() {
    const m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
    return (m ? m[1] : 'dein-name') + '/Kochwerk-Daten';
  }
  let SYF = null;
  function syncSheet() {
    if (SC.on) {
      return `<div class="sheet-head"><span></span><h2>Abgleich</h2><button class="r" data-act="close">Fertig</button></div>
        <div class="ecard"><b>${SC.err ? '⚠️ Problem beim Abgleich' : '✓ Verbunden'}</b><span class="hint">${esc(SC.repo)} · zuletzt ${esc(whenText(SC.last))}</span>${SC.err ? `<div class="errbox">${esc(SC.err)}</div>` : ''}</div>
        <p class="hint" style="margin:0">Abgleich beim Öffnen der App und kurz nach jeder Änderung. Ändert ihr denselben Eintrag auf beiden Geräten, gilt die neueste Änderung.</p>
        <div class="btns"><button class="btn" data-act="sync-now">Jetzt abgleichen</button>
        <button class="btn plain" data-act="sync-share">Zugang ans iPad schicken</button>
        <button class="btn danger" data-act="sync-off">Abgleich trennen</button></div>
        <p class="hint">Der Zugang enthält den Schlüssel. Nur an dein eigenes Gerät oder das deiner Freundin schicken, z. B. per AirDrop.</p>`;
    }
    const f = SYF || { repo: SC.repo || repoGuess(), token: SC.token || '', msg: null, busy: false };
    SYF = f;
    return `<div class="sheet-head"><button class="l" data-act="sync-cancel">Abbrechen</button><h2>Abgleich einrichten</h2><span></span></div>
      <p style="margin:0">So bleiben iPhone und iPad gleich – ohne gemeinsame iCloud. Die Daten liegen in einem privaten GitHub-Repository.</p>
      <div class="card" style="background:var(--fill-2)"><ol class="howto">
        <li>Auf <b>github.com</b> ein neues Repository anlegen, z. B. <b>Kochwerk-Daten</b>, Sichtbarkeit <b>Private</b>.</li>
        <li>Settings → Developer settings → Personal access tokens → <b>Fine-grained tokens</b> → Generate new token. Repository access: nur <b>Kochwerk-Daten</b>. Permissions: <b>Contents: Read and write</b>.</li>
        <li>Repository und Schlüssel hier eintragen. Auf dem iPad dasselbe – oder dort den Zugang einfügen, den du mit „Zugang ans iPad schicken“ sendest.</li></ol></div>
      <div class="field"><label for="sy-code">Zugang einfügen (vom anderen Gerät)</label><input id="sy-code" placeholder="kochwerk-zugang:…" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
      <div class="field"><label for="sy-repo">Repository</label><input id="sy-repo" value="${esc(f.repo)}" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
      <div class="field"><label for="sy-token">Schlüssel (Token)</label><input id="sy-token" type="password" value="${esc(f.token)}" placeholder="github_pat_…" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
      ${f.msg ? `<div class="errbox">${esc(f.msg)}</div>` : ''}
      <button class="btn" data-act="sync-connect"${f.busy ? ' disabled' : ''}>${f.busy ? 'Prüfe …' : 'Verbinden'}</button>
      <p class="hint">Der Schlüssel bleibt nur auf diesem Gerät. Er steht nie in der Datei auf GitHub und nie in einer Sicherung.</p>`;
  }
  async function syncConnect() {
    const code = Y.parseAccess($('#sy-code').value);
    const repo = code ? code.repo : Y.cleanRepo($('#sy-repo').value), token = code ? code.token : $('#sy-token').value.trim();
    SYF = { repo, token, msg: null, busy: true };
    if (!repo || !token || !repo.includes('/')) { SYF.busy = false; SYF.msg = 'Bitte Repository (name/Repository) und Schlüssel eintragen.'; refreshSheet(true); return; }
    refreshSheet(true);
    const t = await Y.test({ repo, token });
    if (!t.ok) { SYF.busy = false; SYF.msg = t.msg; refreshSheet(true); return; }
    Object.assign(SC, { repo, token, on: true, err: null }); saveSync();
    SYF = null;
    const res = await runSync('quiet');
    refreshSheet();
    if (res && res.ok) toast(res.fromRemote ? 'Verbunden – Stand vom anderen Gerät übernommen' : 'Verbunden');
  }

  // ---------- Datensicherung ----------
  async function exportBackup() {
    const text = Y.exportText(db, await collectFotos()), name = 'kochwerk-sicherung-' + today() + '.json';
    let done = false;
    try {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Kochwerk-Sicherung' }); done = true; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    if (!done) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      a.download = name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    ui.lastBackup = new Date().toISOString(); saveUi(); render(true); toast('Sicherung erstellt');
  }
  let BK = null;
  function backupSheet() {
    return `<div class="sheet-head"><button class="l" data-act="close">Abbrechen</button><h2>Sicherung importieren</h2><span></span></div>
      <div class="ecard"><b>${BK.recipes} Rezepte${Object.keys(BK.fotos || {}).length ? ' · ' + Object.keys(BK.fotos).length + ' Fotos' : ''}</b><span class="hint">${BK.exported ? 'Gesichert am ' + esc(new Date(BK.exported).toLocaleString('de-DE')) : ''}</span></div>
      <div class="btns"><button class="btn" data-act="bk-merge">Zusammenführen (empfohlen)</button><button class="btn danger" data-act="bk-replace">Alles hier ersetzen</button></div>
      <p class="hint">Zusammenführen behält alles, was hier neuer ist. Ersetzen übernimmt nur die Sicherung${SC.on ? ' – beim nächsten Abgleich kommen neuere Einträge vom anderen Gerät aber zurück' : ''}.</p>`;
  }

  // ---------- Rezeptbuch ----------
  // ======================================================================
  // Rezept-Bibliothek (ab 3.0, Nutzerwunsch 29.11.): sammeln, bewerten, Favoriten, Sammlungen, Beilagen kombinieren
  // ======================================================================
  const libOf = id => { const x = db.lib && db.lib[id]; return x && !x.del ? x : { id, fav: false, cols: [], note: '', cooked: [] }; };
  function setLib(id, patch) { KW.put(db, 'lib', Object.assign({}, libOf(id), patch, { id })); save(); }
  const isFav = id => !!libOf(id).fav;
  // Kochhistorie: Daten, an denen ein Rezept gekocht wurde (neueste zuletzt)
  const cookedList = id => (libOf(id).cooked || []).slice().sort();
  const lastCooked = id => { const l = cookedList(id); return l.length ? l[l.length - 1] : null; };
  function markCooked(id, date) { const d = date || today(), l = cookedList(id); if (l.includes(d)) return false; setLib(id, { cooked: l.concat(d).slice(-60) }); return true; }
  const daysAgo = d => Math.round((new Date(today() + 'T12:00:00') - new Date(d + 'T12:00:00')) / 86400000);
  function agoText(d) { const n = daysAgo(d); return n <= 0 ? 'heute' : n === 1 ? 'gestern' : n < 14 ? 'vor ' + n + ' Tagen' : n < 60 ? 'vor ' + Math.round(n / 7) + ' Wochen' : 'vor ' + Math.round(n / 30) + ' Monaten'; }
  // Einkaufskorb: Rezepte (und Baukasten-Teller) mit Portionen, gemeinsame Einkaufsliste
  const cartItems = () => { const v = KW.getSetting(db, 'cart'); return Array.isArray(v) ? v.filter(x => x && (x.kit || getRecipe(x.rid))) : []; };
  const setCart = list => { KW.setSetting(db, 'cart', list); save(); };
  const cartHas = id => cartItems().some(x => x.rid === id);
  function cartAdd(item) {
    const l = cartItems().filter(x => item.kit ? true : x.rid !== item.rid);
    setCart(l.concat(item));
  }
  function allCols() {
    const set = new Set(KW.getSetting(db, 'collections') || []);
    for (const x of KW.live(db, 'lib')) for (const c of x.cols || []) set.add(c);
    return [...set].sort((a, b) => a.localeCompare(b, 'de'));
  }
  // Bild: Foto aus img/ (wenn vorhanden), sonst gezeichnet. Kombis und eigene Rezepte bekommen die Zeichnung.
  const PHOTO = new Set(KW.PHOTOS || []);
  const userPhoto = r => { const m = r && r.id && db.photos && db.photos[r.id]; return m && !m.del && PURL[r.id] && PURL[r.id].v === m.v ? PURL[r.id].url : null; };
  const photoOf = r => { if (!r) return null; const u = userPhoto(r); if (u) return u; if (r.kit || r.side) return null; const sl = r.name ? KW.norm(r.name).replace(/ /g, '-') : ''; return PHOTO.has(sl) ? 'img/' + sl + '.jpg' : null; };

  // ---------- Eigene Fotos (Nutzerwunsch 29.11.: Fotos erlauben) ----------
  // Bild liegt verkleinert in IndexedDB „kochwerk_fotos“ (Schlüssel <Rezept-id>_<v>), Hinweis darauf in der Sammlung `photos`
  // ({id: Rezept-id, v}), damit das andere Gerät weiß, dass es ein Foto gibt. Die Datei selbst geht beim Abgleich nach
  // kochwerk-fotos/<id>_<v>.jpg im privaten Repo.
  const PURL = {};
  let fdbP = null;
  function fdb() {
    if (!fdbP) fdbP = new Promise((ok, no) => { try { const q = indexedDB.open('kochwerk_fotos', 1); q.onupgradeneeded = () => q.result.createObjectStore('p'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); } catch (e) { no(e); } });
    return fdbP;
  }
  async function fop(mode, fn) { const d = await fdb(); return new Promise(ok => { try { const q = fn(d.transaction('p', mode).objectStore('p')); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch (e) { ok(null); } }); }
  const fget = k => fop('readonly', s => s.get(k)), fput = (k, v) => fop('readwrite', s => s.put(v, k)), fdel = k => fop('readwrite', s => s.delete(k));
  const pkey = m => m.id + '_' + m.v;
  async function loadPhotos() {
    let changed = false;
    for (const m of KW.live(db, 'photos')) {
      if (PURL[m.id] && PURL[m.id].v === m.v) continue;
      const b = await fget(pkey(m)).catch(() => null);
      if (b) { if (PURL[m.id]) URL.revokeObjectURL(PURL[m.id].url); PURL[m.id] = { v: m.v, url: URL.createObjectURL(b) }; changed = true; }
    }
    if (changed && !SH && !CK) render(true);
  }
  // Auf höchstens 1200 px verkleinern, als JPEG
  function shrink(file) {
    return new Promise((ok, no) => {
      const u = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const s = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/jpeg', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(u); no(new Error('img')); };
      img.src = u;
    });
  }
  let PHID = null;
  async function onPhotoFile(file) {
    const id = PHID; PHID = null;
    if (!id || !file) return;
    try {
      const b = await shrink(file), v = KW.uid();
      const old = db.photos && db.photos[id];
      await fput(id + '_' + v, b);
      if (old && !old.del) fdel(pkey(old));
      KW.put(db, 'photos', { id, v }); save();
      PURL[id] = { v, url: URL.createObjectURL(b) }; render(true); toast('Foto gespeichert');
    } catch (e) { toast('Das Foto konnte nicht gelesen werden'); }
  }
  async function blobB64(b) { return new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.readAsDataURL(b); }); }
  const UPKEY = 'kochwerk_fotos_up';
  async function syncPhotos() {
    if (!SC.on || !window.indexedDB) return;
    const gh = Y.client(SC), repo = Y.cleanRepo(SC.repo);
    let up; try { up = new Set(JSON.parse(localStorage.getItem(UPKEY) || '[]')); } catch (e) { up = new Set(); }
    for (const m of KW.live(db, 'photos')) {
      const k = pkey(m), path = '/repos/' + repo + '/contents/kochwerk-fotos/' + k + '.jpg';
      try {
        const b = await fget(k);
        if (b && !up.has(k)) {
          const r = await gh(path, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Kochwerk: Foto', content: await blobB64(b) }) });
          if (r.ok || r.status === 422) up.add(k);
        } else if (!b) {
          const r = await gh(path, { headers: { Accept: 'application/vnd.github.raw+json' } });
          if (r.ok) { await fput(k, await r.blob()); up.add(k); }
        }
      } catch (e) { /* offline: beim nächsten Mal */ }
    }
    try { localStorage.setItem(UPKEY, JSON.stringify([...up])); } catch (e) { /* egal */ }
    loadPhotos();
  }
  const artOf = (r, opt) => { const ph = photoOf(r); if (ph) return `<img class="photo" src="${ph}" alt="" loading="lazy" decoding="async">`; try { return KW.art(r, opt); } catch (e) { return ''; } };
  const CAT_TAG = { main: 'Hauptgericht', snack: 'Snack', hunger: 'Hungersnack', emergency: 'Notfall' };
  const tagOf = r => KW.isBreakfast(r) && r.cat === 'main' ? ['bf', 'Frühstück'] : [r.cat, CAT_TAG[r.cat] || 'Rezept'];
  function rateBadge(rs) {
    if (!rs.n) return '';
    if (rs.bad) return '<span class="rb bad">👎</span>';
    const l = rs.lecker >= 0.5, s = rs.satt >= 0.5;
    return `<span class="rb">${l && s ? '😋 Top' : l ? '😋' : s ? '💪 satt' : '👌'}</span>`;
  }
  function card(r, opt = {}) {
    const t = KW.recipeTotals(r).portion, rs = KW.ratingSummary(db, r.id), [tc, tl] = tagOf(r), fav = isFav(r.id);
    return `<div class="rcard" data-cat="${tc}"><button class="rc-open" data-act="open" data-id="${r.id}" aria-label="${esc(r.name)} öffnen">
        <span class="rc-art">${artOf(r)}<span class="rc-tag t-${tc}">${esc(tl)}</span>${rateBadge(rs)}</span>
        <span class="rc-body"><span class="rc-name">${esc(r.name)}</span>
        <span class="rc-meta"><b>${f0(t.kcal)}</b> kcal · <b class="p">${f0(t.p)} g</b> Eiweiß</span>
        <span class="rc-icons">${r.mc ? `<i title="Monsieur Cuisine">${ICON.chip}MC</i>` : ''}${r.freeze ? `<i title="einfrierbar">${ICON.snow}</i>` : ''}${r.time ? `<i>${ICON.clock}${f0(r.time)}′</i>` : ''}</span></span></button>
      <button class="rc-fav${fav ? ' on' : ''}" data-act="fav" data-id="${r.id}" aria-pressed="${fav}" aria-label="Favorit">${fav ? ICON.heartOn : ICON.heart}</button></div>`;
  }
  const grid = list => `<div class="rgrid">${list.map(r => card(r)).join('')}</div>`;

  // ---------- Bibliothek ----------
  const LFILTER = {
    fav: { l: 'Favoriten', f: r => isFav(r.id) },
    top: { l: 'Top bewertet', f: r => KW.ratingSummary(db, r.id).good },
    bf: { l: 'Frühstück', f: r => r.cat === 'main' && KW.isBreakfast(r) },
    main: { l: 'Hauptgerichte', f: r => r.cat === 'main' && !KW.isBreakfast(r) },
    snack: { l: 'Snacks', f: r => r.cat === 'snack' || r.cat === 'hunger' },
    emergency: { l: 'Notfall', f: r => r.cat === 'emergency' },
    mc: { l: 'Monsieur Cuisine', f: r => !!r.mc },
    never: { l: '🆕 Noch nie gekocht', f: r => !cookedList(r.id).length },
    nophoto: { l: 'Ohne Foto', f: r => !photoOf(r) },
    prot: { l: 'Viel Eiweiß', f: r => KW.recipeTotals(r).portion.p >= 45 },
    fast: { l: 'Schnell', f: r => r.time && r.time <= 30 },
    frz: { l: 'Einfrierbar', f: r => !!r.freeze },
    bad: { l: 'Aussortieren', f: r => KW.ratingSummary(db, r.id).bad }
  };
  const SORTS = [['name', 'A–Z'], ['top', 'Beste zuerst'], ['prot', 'Meiste Eiweiß'], ['dens', 'Eiweiß pro kcal'], ['kcal', 'Wenigste kcal'], ['time', 'Schnellste'], ['new', 'Neueste'], ['recent', 'Zuletzt gekocht'], ['old', 'Lange nicht gekocht']];
  function sorted(list) {
    const k = S.sort || 'name', T = r => KW.recipeTotals(r).portion;
    const by = { name: (a, b) => a.name.localeCompare(b.name, 'de'), top: (a, b) => (KW.ratingSummary(db, b.id).score + (isFav(b.id) ? 3 : 0)) - (KW.ratingSummary(db, a.id).score + (isFav(a.id) ? 3 : 0)),
      prot: (a, b) => T(b).p - T(a).p, dens: (a, b) => T(b).p / (T(b).kcal || 1) - T(a).p / (T(a).kcal || 1),
      recent: (a, b) => String(lastCooked(b.id) || '').localeCompare(String(lastCooked(a.id) || '')), old: (a, b) => String(lastCooked(a.id) || '0').localeCompare(String(lastCooked(b.id) || '0')), kcal: (a, b) => T(a).kcal - T(b).kcal, time: (a, b) => (a.time || 999) - (b.time || 999), new: (a, b) => String(b.created || '').localeCompare(String(a.created || '')) };
    return list.slice().sort((a, b) => by[k](a, b) || a.name.localeCompare(b.name, 'de'));
  }
  function pageRezepte() {
    if (S.recipeId && getRecipe(S.recipeId)) return pageRecipe(getRecipe(S.recipeId));
    S.recipeId = null;
    const all = recipes();
    if (LFILTER[S.filter] === undefined && S.filter !== 'all') S.filter = 'all';
    const cn = cartItems().length;
    let h = `<div class="top"><div><div class="eyebrow">${all.length} Rezepte</div><h1>Bibliothek</h1></div><div class="acts">
      <button class="circle cartbtn" data-act="cart-open" aria-label="Einkaufskorb">${ICON.cart}${cn ? `<i class="badge-n">${cn}</i>` : ''}</button>
      <button class="circle" data-act="import" aria-label="Rezepte einfügen">${IC.imp}</button>
      <button class="circle" data-act="new" aria-label="Rezept anlegen">${IC.plus}</button></div></div>`;
    if (all.length && backupDue()) h += `<div class="card backupcard"><span class="em">${ICON.archive}</span><div class="mid"><b>Zeit für eine Sicherung</b><span>${ui.lastBackup ? 'Die letzte ist ' + esc(agoText(ui.lastBackup.slice(0, 10))) + '. ' : ''}Deine Rezepte, Bewertungen und Fotos liegen nur auf diesem Gerät.</span></div>
      <div class="btns"><button class="btn small" data-act="backup-export">Jetzt sichern</button><button class="btn plain small" data-act="backup-later">Später</button></div></div>`;
    if (PAKET) h += `<button class="card cookcard" data-act="paket"><span class="em">📦</span><span class="mid"><b>${PAKET.list.length} ${PAKET.list.length === 1 ? 'neues Rezept' : 'neue Rezepte'} aus dem Chat</b><span>Antippen, ansehen und übernehmen</span></span><span class="add">›</span></button>`;
    if (!all.length) {
      return h + `<div class="card empty"><span class="em">📖</span><div><b>Noch keine Rezepte</b>Rezepttext einfach hineinkopieren (auch ein normaler Text aus dem Internet), oder im Claude-Chat „Kochwerk“ und ein Gericht schreiben.</div>
        <div class="btns" style="width:100%"><button class="btn" data-act="import">Rezepte einfügen</button><button class="btn plain" data-act="sample">Beispielrezepte laden</button><button class="btn plain" data-act="new">Von Hand anlegen</button></div></div>`;
    }
    if (S.filter === 'all' && !S.q && (S.sort || 'name') === 'name') h += featuredHtml(recipes());
    h += `<label class="search">${IC.search}<input type="search" id="q" placeholder="Rezept oder Zutat suchen" value="${esc(S.q)}" autocomplete="off"></label>
      <div class="quick2"><button data-act="have-open">${ICON.basket}<span>Was habe ich da?</span></button><button data-act="rand-open">${ICON.dice}<span>Was koche ich heute?</span></button></div>`;
    const n = k => all.filter(LFILTER[k].f).length;
    h += '<div class="chips">' + `<button class="chip" data-act="filter" data-f="all" aria-pressed="${S.filter === 'all'}">Alle</button>` +
      Object.keys(LFILTER).filter(k => n(k)).map(k => `<button class="chip${k === 'bad' ? ' warn' : ''}" data-act="filter" data-f="${k}" aria-pressed="${S.filter === k}">${LFILTER[k].l} ${n(k)}</button>`).join('') + '</div>';
    h += `<div class="sortrow"><span class="hint">Sortieren</span><select id="l-sort">${SORTS.map(([v, l]) => `<option value="${v}"${(S.sort || 'name') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>`;
    h += '<div id="rlist">' + recipeList() + '</div>';
    return h;
  }
  // „Rezept des Tages“: pro Tag ein festes Rezept, bevorzugt Hauptgerichte mit Foto, die länger nicht gekocht wurden
  function featured(list) {
    const pool = list.filter(r => !KW.ratingSummary(db, r.id).bad && r.cat === 'main' && !KW.isBreakfast(r));
    if (!pool.length) return null;
    const ranked = pool.slice().sort((a, b) => ((photoOf(b) ? 1 : 0) - (photoOf(a) ? 1 : 0)) || ((lastCooked(a.id) || '0').localeCompare(lastCooked(b.id) || '0')) || a.name.localeCompare(b.name, 'de')).slice(0, Math.max(5, Math.ceil(pool.length / 3)));
    let h = 0; for (const c of today()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return ranked[h % ranked.length];
  }
  function featuredHtml(list) {
      const fr = featured(list);
      return fr ? (() => { const t = KW.recipeTotals(fr).portion; return `<div class="feature"><span class="f-tag">Rezept des Tages</span><span class="f-art">${artOf(fr)}</span>
        <div class="f-body"><div class="f-eyebrow">${esc(tagOf(fr)[1])}</div><div class="f-title">${esc(fr.name)}</div>
        <div class="f-meta">${f0(t.kcal)} kcal · ${f0(t.p)} g Eiweiß${fr.time ? ' · ' + f0(fr.time) + ' min' : ''}</div>
        <div class="f-acts"><button class="f-btn" data-act="open" data-id="${fr.id}">Ansehen</button><button class="f-btn ghost" data-act="cook-one" data-id="${fr.id}">Kochen</button></div></div></div>`; })() : '';
  }
  function recipeList() {
    const q = KW.norm(S.q);
    let list = recipes();
    if (LFILTER[S.filter]) list = list.filter(LFILTER[S.filter].f);
    if (q) list = list.filter(r => KW.norm(r.name).includes(q) || r.ingredients.some(i => KW.norm(i.name).includes(q)));
    if (!list.length) return '<div class="card empty">Nichts gefunden.</div>';
    let h = S.filter === 'bad' ? '<p class="hint" style="margin:0 4px 10px">Nicht satt gemacht oder nicht lecker. Löschen oder im Chat verbessern lassen.</p>' : '';
    // Ohne Filter, Suche und Sortierung: Reihen zum seitlichen Wischen, „Alle ›“ öffnet die ganze Gruppe
    if (S.filter === 'all' && !q && (S.sort || 'name') === 'name') {
      const groups = [['fav', 'Favoriten', 'fav'], ['bf', 'Frühstück', 'bf'], ['main', 'Hauptgerichte', 'main'], ['snack', 'Snacks', 'snack'], ['emergency', 'Notfall aus dem Vorrat', 'emergency']];
      const recent = list.filter(r => lastCooked(r.id)).sort((a, b) => lastCooked(b.id).localeCompare(lastCooked(a.id))).slice(0, 8);
      const top = recent.length ? `<section class="shelf"><div class="shelf-h"><h2><i class="dotc t-main"></i>Zuletzt gekocht</h2><button class="link" data-act="sort-recent">Alle ›</button></div><div class="hrow">${recent.map(r => card(r)).join('')}</div></section>` : '';
      return top + groups.map(([id, l, fk]) => { const g = sorted(list.filter(LFILTER[fk].f)); return g.length ? `<section class="shelf"><div class="shelf-h"><h2><i class="dotc t-${id}"></i>${l}</h2><button class="link" data-act="filter" data-f="${fk}">Alle ${g.length} ›</button></div><div class="hrow">${g.map(r => card(r)).join('')}</div></section>` : ''; }).join('');
    }
    return h + grid(sorted(list));
  }

  const SATT = [{ v: -1, e: '😕', l: 'Nicht satt' }, { v: 0, e: '😐', l: 'Geht so' }, { v: 1, e: '😋', l: 'Satt' }];
  const LECKER = [{ v: -1, e: '👎', l: 'Nicht so' }, { v: 0, e: '👌', l: 'Okay' }, { v: 1, e: '👍', l: 'Lecker' }];
  const word = (arr, v) => v == null ? '' : (v <= -0.5 ? arr[0] : v >= 0.5 ? arr[2] : arr[1]);

  // ---------- Sicherung fällig? ----------
  function backupDue() {
    if (SC.on) return false;
    if (ui.backupSnooze && ui.backupSnooze > Date.now()) return false;
    return !ui.lastBackup || Date.now() - new Date(ui.lastBackup).getTime() > 14 * 86400000;
  }

  // ---------- Einkaufskorb ----------
  let CART_DONE = new Set();
  function cartSheet() {
    const items = cartItems(), head = `<div class="sheet-head"><span></span><h2>Einkaufskorb</h2><button class="r" data-act="close">Fertig</button></div>`;
    if (!items.length) return head + `<div class="card empty"><span class="em">🛒</span><div><b>Noch nichts im Korb</b>Auf einer Rezeptseite „🛒 In den Korb“ antippen, oder beim Baukasten. Hier steht dann alles zusammen als Einkaufsliste, auch wenn mehrere Rezepte dieselbe Zutat brauchen.</div></div>`;
    const list = KW.LT.cartList(db, items);
    let h = head + '<div class="list">' + items.map((it, k) => {
      const r = it.kit ? KW.COMP.build(it.kit, 1) : getRecipe(it.rid), n = it.n || r.portions;
      return `<div class="row cartrow"><span class="mini-art sq">${artOf(r)}</span><span class="mid"><span class="t">${esc(r.name)}</span><span class="s">${fNum(n)} ${n === 1 ? 'Portion' : 'Portionen'}</span></span>
        <div class="stepper sm"><button data-act="cart-n" data-k="${k}" data-d="-1" aria-label="Weniger">−</button><b>${fNum(n)}</b><button data-act="cart-n" data-k="${k}" data-d="1" aria-label="Mehr">＋</button></div>
        <button class="x red" data-act="cart-del" data-k="${k}" aria-label="Aus dem Korb nehmen">✕</button></div>`;
    }).join('') + '</div>';
    const open = list.filter(i => !CART_DONE.has(i.name)).length;
    h += `<div class="shelf-h"><h2>Einkaufsliste</h2><span class="sect-r">${open} von ${list.length} offen</span></div><div class="list shoplist">`;
    let area = null;
    for (const i of list) {
      if (i.area !== area) { area = i.area; h += `<div class="areahead">${esc(KW.areaById(area).label)}</div>`; }
      const done = CART_DONE.has(i.name);
      h += `<button class="row shop${done ? ' done' : ''}" data-act="cart-check" data-n="${esc(i.name)}"><span class="chk${done ? ' on' : ''}">${done ? '✓' : ''}</span><span class="mid"><span class="t">${esc(i.name)}</span><span class="s">${esc(i.recipes.join(', '))}</span></span><span class="right"><b>${esc(i.text)}</b>${i.packText ? `<span>${esc(i.packText)}</span>` : ''}</span></button>`;
    }
    h += `</div><p class="hint">Grundzutaten wie Öl und Gewürze stehen nicht dabei (Mehr → Grundzutaten).</p>
      <div class="btns"><button class="btn" data-act="cart-share">Einkaufsliste teilen</button><button class="btn plain" data-act="cart-clear">Korb leeren</button></div>`;
    return h;
  }

  // ---------- Was habe ich da? ----------
  let HV = null;
  function haveSheet() {
    const tops = KW.LT.topIngredients(db, 44), res = KW.LT.whatHave(db, [...HV.have], [...HV.no]);
    let h = `<div class="sheet-head"><span></span><h2>Was habe ich da?</h2><button class="r" data-act="close">Fertig</button></div>
      <span class="lbl">Das habe ich zu Hause</span>
      <div class="chips wrap">${tops.map(t => `<button class="chip" data-act="have-t" data-k="${esc(t.key)}" aria-pressed="${HV.have.has(t.key)}">${esc(t.label)}</button>`).join('')}</div>
      <span class="lbl">Ohne …</span>
      <div class="chips wrap">${KW.LT.NO_LABELS.map(x => `<button class="chip" data-act="have-no" data-k="${x.id}" aria-pressed="${HV.no.has(x.id)}">${HV.no.has(x.id) ? '🚫 ' : ''}${esc(x.label)}</button>`).join('')}</div>
      <div class="shelf-h"><h2>${HV.have.size ? res.length + ' passende Rezepte' : res.length + ' Rezepte'}</h2>${HV.have.size || HV.no.size ? '<button class="link" data-act="have-reset">Zurücksetzen</button>' : ''}</div>`;
    if (!HV.have.size && !HV.no.size) h += '<p class="hint" style="margin:-6px 2px 0">Tippe oben an, was du da hast. Die Rezepte mit den meisten passenden Zutaten stehen ganz oben.</p>';
    h += '<div class="list">' + res.slice(0, 30).map(x => {
      const t = KW.recipeTotals(x.r).portion;
      const sub = HV.have.size ? (x.miss.length ? `${x.hit} von ${x.total} da · fehlt: ${esc(x.miss.slice(0, 3).join(', '))}${x.miss.length > 3 ? ' …' : ''}` : 'Alles da ✓') : `${x.total} Zutaten`;
      return `<button class="row combo-row" data-act="have-go" data-id="${x.r.id}"><span class="mini-art sq">${artOf(x.r)}</span><span class="mid"><span class="t">${esc(x.r.name)}</span><span class="s${HV.have.size && !x.miss.length ? ' ok' : ''}">${sub}</span></span><span class="right"><b>${f0(t.kcal)}</b><span>${f0(t.p)} g P</span></span></button>`;
    }).join('') + '</div>' + (res.length > 30 ? `<p class="hint" style="text-align:center">… und ${res.length - 30} weitere. Mehr Zutaten antippen, um einzugrenzen.</p>` : '');
    if (!res.length) h += '<div class="card empty">Kein Rezept passt. Nimm eine Zutat weg.</div>';
    return h;
  }

  // ---------- Was koche ich heute? ----------
  let RN = null;
  function randPick() {
    const k = RN.kind;
    let pool = recipes().filter(r => !KW.ratingSummary(db, r.id).bad && (k === 'bf' ? LFILTER.bf.f(r) : k === 'main' ? LFILTER.main.f(r) : k === 'snack' ? LFILTER.snack.f(r) : r.cat !== 'emergency'));
    if (!pool.length) return null;
    // Länger nicht gekocht und Favoriten kommen öfter dran; das gerade gezeigte kaum
    const w = pool.map(r => { const l = lastCooked(r.id), d = l ? daysAgo(l) : 60; return Math.max(0.3, Math.min(4, d / 14)) * (isFav(r.id) ? 2 : 1) * (r.id === RN.id ? 0.02 : 1); });
    let x = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < pool.length; i++) { x -= w[i]; if (x <= 0) return pool[i]; }
    return pool[pool.length - 1];
  }
  function randSheet() {
    const r = getRecipe(RN.id), t = r ? KW.recipeTotals(r).portion : null;
    let h = `<div class="sheet-head"><span></span><h2>Was koche ich heute?</h2><button class="r" data-act="close">Fertig</button></div>
      <div class="chips wrap">${[['all', 'Alles'], ['bf', 'Frühstück'], ['main', 'Hauptgericht'], ['snack', 'Snack']].map(([v, l]) => `<button class="chip" data-act="rand-kind" data-v="${v}" aria-pressed="${RN.kind === v}">${l}</button>`).join('')}</div>`;
    if (!r) return h + '<div class="card empty">Nichts gefunden.</div>';
    const lc = lastCooked(r.id);
    h += `<div class="hero" style="aspect-ratio:3/2">${artOf(r)}</div><h2 style="margin:0;font-size:22px">${esc(r.name)}</h2>
      <p class="hint" style="margin:-8px 0 0"><b>${f0(t.kcal)}</b> kcal · <b>${f0(t.p)} g</b> Eiweiß${r.time ? ' · ' + f0(r.time) + ' min' : ''} · ${lc ? 'zuletzt ' + esc(agoText(lc)) : 'noch nie gekocht'}</p>
      <div class="btns"><button class="btn" data-act="rand-cook" data-id="${r.id}">Das koche ich</button><div class="btnrow"><button class="btn tint" data-act="rand-again">Nochmal</button><button class="btn plain" data-act="rand-go" data-id="${r.id}">Ansehen</button></div></div>`;
    return h;
  }

  // ---------- Eigene Baukasten-Komponenten ----------
  let CM = null;
  const compKcal = c => c.ings.reduce((n, i) => n + i.g * i.per100.kcal / 100, 0), compP = c => c.ings.reduce((n, i) => n + i.g * i.per100.p / 100, 0);
  function compSheet() {
    const g = KW.COMP.GROUPS.find(x => x.id === CM.g), own = KW.live(db, 'comps').filter(c => c.grp === CM.g), cur = CM.id ? db.comps[CM.id] : null;
    let h = `<div class="sheet-head"><button class="l" data-act="close">Schließen</button><h2>${g.icon} Eigene ${esc(g.label)}</h2><button class="r" data-act="comp-save">Sichern</button></div><div class="page-in">`;
    if (own.length) h += `<span class="lbl">Meine ${esc(g.label)}-Komponenten</span><div class="list">${own.map(c => `<div class="row combo-row"><span class="ico sm">${esc(c.icon || '⭐')}</span><button class="mid" style="text-align:left" data-act="comp-edit" data-id="${c.id}"><span class="t">${esc(c.name)}</span><span class="s">${f0(compKcal(c))} kcal · ${f0(compP(c))} g Eiweiß pro Portion</span></button><button class="x red" data-act="comp-del" data-id="${c.id}" aria-label="Löschen">✕</button></div>`).join('')}</div>`;
    h += `<div class="ecard"><b>${cur ? 'Bearbeiten' : 'Neue Komponente'}</b>
      <div class="grid2" style="grid-template-columns:70px 1fr"><div class="field"><label>Symbol</label><input id="cm-icon" value="${esc(cur ? cur.icon || g.icon : g.icon)}" maxlength="2" style="text-align:center"></div>
        <div class="field"><label>Name</label><input id="cm-name" value="${esc(cur ? cur.name : '')}" placeholder="z. B. Meine Bolognese-Soße"></div></div>
      <div class="field"><label>Zutaten pro Portion (eine pro Zeile)</label><textarea id="cm-ings" rows="5" spellcheck="false" placeholder="150 g Putenhack&#10;1 Zwiebel&#10;100 g passierte Tomaten">${esc(cur ? cur.ings.map(i => fNum(i.g) + ' g ' + i.name).join('\n') : '')}</textarea></div>
      <p class="hint" id="cm-prev" style="margin:0">${esc(cmPreview(cur ? cur.ings.map(i => fNum(i.g) + ' g ' + i.name).join('\n') : ''))}</p>
      <div class="field"><label>Zubereitung (optional, eine Zeile pro Schritt)</label><textarea id="cm-steps" rows="3" placeholder="Zwiebel würfeln und anbraten.">${esc(cur ? cur.steps.map(x => x.text).join('\n') : '')}</textarea></div></div></div>`;
    return h;
  }
  function cmParse(text) {
    const ings = [], miss = [];
    for (const l of String(text || '').split('\n')) {
      const p = KW.LT.parseIngLine(l, db); if (!p) continue;
      const i = p.ing, g = i.unit === 'g' || i.unit === 'ml' ? i.qty : i.g;
      if (!(g > 0)) { miss.push(i.name); continue; }
      if (i.per100.kcal == null) miss.push(i.name);
      ings.push({ name: i.name, g: Math.round(g * 10) / 10, per100: { kcal: i.per100.kcal || 0, p: i.per100.p || 0, c: i.per100.c || 0, f: i.per100.f || 0 }, area: i.area, pack: i.pack || null });
    }
    return { ings, miss };
  }
  function cmPreview(text) {
    const { ings, miss } = cmParse(text);
    if (!ings.length) return 'Zutaten eintragen, die Nährwerte werden automatisch gesucht.';
    const c = { ings };
    return '≈ ' + f0(compKcal(c)) + ' kcal · ' + f0(compP(c)) + ' g Eiweiß pro Portion' + (miss.length ? ' · ⚠️ keine Werte für: ' + miss.join(', ') : '');
  }
  function saveComp() {
    const name = ($('#cm-name').value || '').trim(), { ings } = cmParse($('#cm-ings').value);
    if (!name) { toast('Bitte einen Namen eingeben'); return; }
    if (!ings.length) { toast('Mindestens eine Zutat mit Menge eintragen'); return; }
    const steps = ($('#cm-steps').value || '').split('\n').map(x => x.trim()).filter(Boolean).map(t => { const m = /(\d+)\s*min/i.exec(t); return { text: t, min: m ? +m[1] : null, passive: /nebenbei|köcheln|backen/i.test(t) }; });
    const g = KW.COMP.GROUPS.find(x => x.id === CM.g);
    const rec = { id: CM.id || 'c' + KW.uid(), grp: CM.g, name, short: name, icon: ($('#cm-icon').value || '').trim() || g.icon, ings, steps };
    KW.put(db, 'comps', rec); save();
    KW.COMP.setExtra(KW.live(db, 'comps'));
    S.kit = Object.assign({}, KIT_DEF, S.kit || {}, { [CM.g]: rec.id });
    CM.id = null; refreshSheet(); render(true); toast('„' + name + '“ gespeichert');
  }

  // ---------- Sicherung mit Fotos ----------
  async function collectFotos() { const o = {}; for (const m of KW.live(db, 'photos')) { try { const b = await fget(pkey(m)); if (b) o[pkey(m)] = await blobB64(b); } catch (e) { /* ohne */ } } return o; }
  async function restoreFotos(f) {
    for (const k of Object.keys(f || {})) { try { const bin = atob(f[k]), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); await fput(k, new Blob([u8], { type: 'image/jpeg' })); } catch (e) { /* weiter */ } }
    loadPhotos();
  }

  // ---------- Beilagen tauschen ----------
  // Grundrezept = alles außer der Sättigungsbeilage; Beilage frei wählbar, Menge pro Portion (roh)
  const SIDES = [
    { id: 'orig', icon: '↩︎', name: 'Wie im Rezept' },
    { id: 'reis', icon: '🍚', name: 'Reis', ing: 'Basmatireis', g: 70, pack: { kind: 'Packung', size: 500, unit: 'g' }, area: 'trocken', per100: { kcal: 350, p: 7.5, c: 77, f: 0.6 }, how: 'Reis in Wasser aus dem Wasserkocher 12 Minuten garen.' },
    { id: 'nudeln', icon: '🍝', name: 'Vollkornnudeln', ing: 'Vollkornnudeln', g: 75, pack: { kind: 'Packung', size: 500, unit: 'g' }, area: 'trocken', per100: { kcal: 350, p: 13, c: 64, f: 2.5 }, how: 'Nudeln nach Packung bissfest garen.' },
    { id: 'kartoffeln', icon: '🥔', name: 'Kartoffeln', ing: 'Kartoffeln, festkochend', g: 350, pack: { kind: 'Netz', size: 2000, unit: 'g' }, area: 'obst', per100: { kcal: 72, p: 2, c: 15, f: 0.1 }, how: 'Kartoffeln in Stücken 18 Minuten kochen.' },
    { id: 'couscous', icon: '🌾', name: 'Couscous', ing: 'Couscous', g: 70, pack: { kind: 'Packung', size: 500, unit: 'g' }, area: 'trocken', per100: { kcal: 355, p: 12, c: 72, f: 1.5 }, how: 'Couscous mit der gleichen Menge kochendem Wasser übergießen, 5 Minuten quellen lassen.' },
    { id: 'bulgur', icon: '🥣', name: 'Bulgur', ing: 'Bulgur', g: 70, pack: { kind: 'Packung', size: 500, unit: 'g' }, area: 'trocken', per100: { kcal: 340, p: 12, c: 70, f: 1.5 }, how: 'Bulgur in doppelter Menge Wasser 10 Minuten köcheln.' },
    { id: 'blumenkohlreis', icon: '🥦', name: 'Blumenkohlreis', ing: 'Blumenkohlreis (TK)', g: 300, pack: { kind: 'Beutel', size: 750, unit: 'g' }, area: 'tk', per100: { kcal: 25, p: 2, c: 2.3, f: 0.3 }, how: 'Blumenkohlreis 5 Minuten in der Pfanne garen.' },
    { id: 'brokkoli', icon: '🥦', name: 'Brokkoli', ing: 'Brokkoli (TK)', g: 300, pack: { kind: 'Beutel', size: 750, unit: 'g' }, area: 'tk', per100: { kcal: 34, p: 3, c: 2.7, f: 0.4 }, how: 'Brokkoli 6 Minuten dämpfen oder kochen.' },
    { id: 'salat', icon: '🥗', name: 'Salat', ing: 'Salatgurke', g: 250, pack: { kind: 'Stück', size: 1, unit: 'Stück' }, area: 'obst', per100: { kcal: 15, p: 0.6, c: 3, f: 0.1 }, pieceG: 400, how: 'Gurke in Scheiben, mit Essig, Salz und Pfeffer anmachen.' },
    { id: 'brot', icon: '🍞', name: 'Vollkornbrot', ing: 'Vollkornbrot', g: 100, pack: { kind: 'Packung', size: 500, unit: 'g' }, area: 'brot', per100: { kcal: 220, p: 7, c: 40, f: 1.5 }, how: 'Zwei Scheiben Brot dazu.' },
    { id: 'ohne', icon: '🚫', name: 'Ohne Beilage', how: '' }
  ];
  const STARCH_RE = /reis(?!s)|basmati|nudel|spaghetti|penne|pasta|couscous|bulgur|quinoa|kartoffel|brot|wrap|tortilla/;
  const isStarch = i => STARCH_RE.test(String(i.name || '').toLowerCase()) && !KW.isFixedBasic(i);
  const hasSide = r => r.ingredients.some(isStarch);
  function withSide(r, sideId) {
    const sd = SIDES.find(x => x.id === sideId);
    if (!sd || sd.id === 'orig') return r;
    const n = JSON.parse(JSON.stringify(r));
    n.ingredients = n.ingredients.filter(i => !isStarch(i));
    if (sd.ing) {
      // Sättigungsbeilagen: gleich viele kcal wie die Original-Beilage (sonst Standardmenge); Gemüse: feste große Menge
      const oldK = r.ingredients.filter(isStarch).reduce((t, i) => t + KW.ingGrams(i) * ((i.per100 && i.per100.kcal) || 0) / 100, 0);
      const veg = sd.per100.kcal < 60 && sd.id !== 'kartoffeln';
      const per = !veg && oldK > 0 ? oldK / n.portions / sd.per100.kcal * 100 : sd.g;
      const q = Math.round(per * n.portions / 10) * 10;
      n.ingredients.push(sd.pieceG ? { name: sd.ing, qty: Math.max(1, Math.round(q / sd.pieceG)), unit: 'Stück', pieceG: sd.pieceG, g: 0, pack: sd.pack, pantry: false, area: sd.area, per100: sd.per100 }
        : { name: sd.ing, qty: q, unit: 'g', pieceG: null, g: q, pack: sd.pack, pantry: false, area: sd.area, per100: sd.per100 });
    }
    const baseName = r.name.replace(/\s+(mit|und|auf)\s+(reis|basmatireis|vollkornnudeln|nudeln|couscous|kartoffeln|bulgur)$/i, '');
    n.name = baseName + (sd.ing ? (/ mit /.test(baseName) ? ' + ' : ' mit ') + sd.name : ' (ohne Beilage)');
    n.side = sd.id; n.id = null;
    return n;
  }
  function sideNote(sd) { return sd && sd.how ? 'Beilage: ' + sd.how : ''; }
  const combos = () => KW.live(db, 'combos').filter(c => c.kit || getRecipe(c.rid));
  // Gemerkte Kombis: Baukasten (kit) oder Rezept + Beilage
  function comboRecipe(c) { const x = c.kit ? KW.COMP.build(c.kit, 1) : withSide(getRecipe(c.rid), c.side); x.id = 'k' + c.id; return x; }
  function comboList(cb, del) {
    return '<div class="list">' + cb.map(c => {
      const n = comboRecipe(c), t = KW.recipeTotals(n).portion;
      const open = c.kit ? `data-act="kit-open" data-id="${c.id}"` : `data-act="kombi-open" data-id="${c.rid}" data-side="${c.side}"`;
      return `<div class="row combo-row"><span class="mini-art sq">${artOf(n)}</span><button class="mid" style="text-align:left" ${open}><span class="t">${esc(n.name)}</span><span class="s">${c.kit ? 'Baukasten' : 'Beilage getauscht'}${c.r != null ? ' · ' + ['👎', '👌', '😋'][c.r + 1] : ''} · ${f0(t.kcal)} kcal · ${f0(t.p)} g Eiweiß</span></button>${del ? `<button class="link" data-act="kombi-del" data-id="${c.id}" aria-label="Entfernen">✕</button>` : '<span class="chev">›</span>'}</div>`;
    }).join('') + '</div>';
  }

  // ---------- Rezeptseite ----------
  function pageRecipe(r) {
    const T = KW.recipeTotals(r), t = T.portion, rs = KW.ratingSummary(db, r.id), L = libOf(r.id), [tc, tl] = tagOf(r);
    const tab = S.rTab || 'ing';
    const mp = t.p * 4, mc = t.c * 4, mf = t.f * 9, ms = (mp + mc + mf) || 1, pc = v => Math.round(v / ms * 100), ph = photoOf(r);
    let h = `<div class="rtop" data-cat="${tc}">${artOf(r, { hero: true })}
      <button class="rh-btn rh-back" data-act="back" aria-label="${esc(backLabel('Bibliothek'))}">${IC.back}</button>
      <button class="rh-btn rh-fav${L.fav ? ' on' : ''}" data-act="fav" data-id="${r.id}" aria-pressed="${!!L.fav}" aria-label="Favorit">${L.fav ? ICON.heartOn : ICON.heart}</button>
      <span class="rc-tag t-${tc}">${esc(tl)}</span>${rateBadge(rs)}
      <button class="rh-btn rh-cam${ph ? '' : ' wide'}" data-act="photo-pick" data-id="${r.id}" aria-label="Eigenes Foto">${ICON.camera}${ph ? '' : '<span>Foto hinzufügen</span>'}</button></div>
      <div class="rhead"><h1>${esc(r.name)}</h1>
      <div class="facts"><span class="fact">${ICON.plate}${fNum(r.portions)} ${r.portions === 1 ? 'Portion' : 'Portionen'}</span>${r.time ? `<span class="fact">${ICON.clock}${f0(r.time)} min</span>` : ''}${r.mc ? `<span class="fact mc">${ICON.chip}Monsieur Cuisine</span>` : ''}
      <span class="fact">${ICON.keep}${fNum(r.keepDays)} ${r.keepDays === 1 ? 'Tag' : 'Tage'}</span>${r.freeze ? `<span class="fact">${ICON.snow}einfrierbar</span>` : ''}${lastCooked(r.id) ? `<span class="fact">${ICON.flame}${cookedList(r.id).length}× · ${esc(agoText(lastCooked(r.id)))}</span>` : ''}${(L.cols || []).map(c => `<span class="colpill">${esc(c)}</span>`).join('')}</div></div>
      <div class="macro"><div class="macro-top"><div class="macro-kcal">${f0(t.kcal)}<small>kcal</small></div><div class="macro-w">pro Portion<br>${f0(t.g)} g</div></div>
        <div class="macro-bar" aria-hidden="true"><i class="p" style="flex:${Math.max(mp, 1)}"></i><i class="c" style="flex:${Math.max(mc, 1)}"></i><i class="f" style="flex:${Math.max(mf, 1)}"></i></div>
        <div class="macro-leg"><div class="p"><span><i></i>Eiweiß</span><b>${f0(t.p)} g</b><em>${pc(mp)} %</em></div><div class="c"><span><i></i>Kohlenhydr.</span><b>${f0(t.c)} g</b><em>${pc(mc)} %</em></div><div class="f"><span><i></i>Fett</span><b>${f0(t.f)} g</b><em>${pc(mf)} %</em></div></div></div>
      ${T.missing ? '<div class="warnbox">Bei einigen Zutaten fehlen Werte. Die Zahlen sind deshalb zu niedrig.</div>' : ''}
      <div class="ractions"><button class="btn" data-act="cook-one" data-id="${r.id}">${ICON.flame}Kochen</button><button class="btn tint" data-act="cart-add" data-id="${r.id}">${ICON.cart}${cartHas(r.id) ? 'Im Korb' : 'In den Korb'}</button><button class="btn tint" data-act="rate" data-id="${r.id}">${ICON.star}Bewerten</button><button class="btn tint" data-act="col-pick" data-id="${r.id}">${ICON.folder}Sammlung</button></div>
      <div class="seg big rtabs">${[['ing', 'Zutaten'], ['steps', 'Zubereitung'], ['info', 'Mehr']].map(([v, l]) => `<button data-act="r-tab" data-v="${v}" aria-pressed="${tab === v}">${l}</button>`).join('')}</div>`;
    if (tab === 'ing') {
      // Zutaten für die gewählte Zahl an Portionen (Standard: so viele, wie das Rezept ergibt) + Einkaufsliste
      const np = (S.rPort && S.rPort[r.id]) || r.portions, sr = KW.LT.scaleRecipe(r, np);
      h += `<div class="portrow"><span class="lbl">Zutaten für</span><div class="stepper sm"><button data-act="r-np" data-id="${r.id}" data-d="-1" aria-label="Weniger Portionen">−</button><b>${fNum(np)} ${np === 1 ? 'Portion' : 'Portionen'}</b><button data-act="r-np" data-id="${r.id}" data-d="1" aria-label="Mehr Portionen">＋</button></div></div>`;
      h += `<div class="list ings">` + sr.ingredients.map(i => `<div class="row ingchk"><span class="mid"><span class="t">${esc(i.name)}</span>${KW.isBasic(i, db) ? '<span class="s">Grundzutat</span>' : ''}</span><span class="right"><b>${esc(KW.amountText(i))}</b></span></div>`).join('') + '</div>';
      h += `<div class="btnrow"><button class="btn tint" data-act="list-share" data-id="${r.id}">${ICON.share}Einkaufsliste teilen</button><button class="btn tint" data-act="cart-add" data-id="${r.id}">${ICON.cart}${cartHas(r.id) ? 'Im Korb' : 'In den Korb'}</button></div>`;
      const pr = KW.LT.pairing(db, r);
      if (pr.length) h += `<div class="card pairing"><span class="lbl">Passt dazu</span>${pr.map(x => `<div class="pair"><span class="pi">${x.icon}</span><span class="mid"><b>${esc(x.name)}</b><span>${esc(x.why)}</span></span><span class="pn">+${x.kcal} kcal<br>+${x.p} g Eiweiß</span></div>`).join('')}<button class="link" data-act="kombi-from" data-id="${r.id}" style="align-self:flex-start">Im Baukasten zusammenstellen ›</button></div>`;
      if (r.cat === 'main' && !KW.isBreakfast(r)) h += `<button class="card combocard" data-act="kombi-from" data-id="${r.id}"><span class="em">🔀</span><span class="mid"><b>Beilage tauschen</b><span>${hasSide(r) ? 'Statt ' + esc(r.ingredients.filter(isStarch).map(i => i.name.split(',')[0]).join(' und ')) + ' z. B. Kartoffeln oder Salat' : 'Reis, Nudeln, Kartoffeln oder Salat dazu'}</span></span><span class="add">›</span></button>`;
    } else if (tab === 'steps') {
      h += r.steps.length ? `<div class="steps">` + r.steps.map((s2, k) => `<div class="step"><span class="n">${k + 1}</span><div>
        <p>${esc(s2.text)}</p>${s2.min ? `<div class="meta"><span class="badge ${s2.passive ? 'ok' : ''}">⏱ ${fNum(s2.min)} min${s2.passive ? ' · nebenbei' : ''}</span></div>` : ''}
        ${s2.tip ? `<div class="tip">${esc(s2.tip)}</div>` : ''}</div></div>`).join('') + '</div>' : '<div class="card empty">Keine Schritte hinterlegt.</div>';
      for (const tip of r.tips || []) h += `<div class="tip">${esc(tip)}</div>`;
    } else {
      {
        const cl = cookedList(r.id);
        h += `<div class="card cookhist"><span class="lbl">Gekocht</span><p style="margin:2px 0 8px;font-weight:600">${cl.length ? cl.length + '× · zuletzt ' + esc(agoText(cl[cl.length - 1])) : 'Noch nie gekocht'}</p>
          ${cl.length ? `<p class="hint" style="margin:0 0 8px">${cl.slice(-5).reverse().map(d => esc(new Date(d + 'T12:00:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }))).join(' · ')}</p>` : ''}
          <button class="btn tint small" data-act="cooked-today" data-id="${r.id}">Heute gekocht</button></div>`;
      }
      h += `<div class="card rate"><div><span class="lbl">Bewertung</span><div class="face">${rs.n
        ? `${word(SATT, rs.satt).e} ${word(SATT, rs.satt).l} · ${word(LECKER, rs.lecker).e} ${word(LECKER, rs.lecker).l} <span class="muted">(${rs.n}×)</span>`
        : '<span class="muted">Noch nicht bewertet</span>'}</div></div><button class="btn tint small" data-act="rate" data-id="${r.id}">Bewerten</button></div>`;
      if (rs.bad) h += `<div class="errbox">Schlecht bewertet – zum Aussortieren vorgeschlagen.</div>`;
      h += `<div class="card mynote"><span class="lbl">Meine Notiz</span><textarea id="l-note" data-id="${r.id}" rows="2" placeholder="Was ich nächstes Mal anders mache …">${esc(L.note || '')}</textarea></div>`;
      if (r.note) h += `<div class="card"><span class="lbl">Hinweis</span><p style="margin:4px 0 0;white-space:pre-line">${esc(r.note)}</p></div>`;
      const alt = n => KW.recipeTotals(Object.assign({}, r, { portions: n })).portion;
      const big = r.portions > 1 ? alt(r.portions - 1) : null, small = alt(r.portions + 1);
      h += `<div class="card boxsize"><span class="lbl">Portionsgröße</span>
        <p class="hint" style="margin:0">${fNum(r.portions)} ${r.portions === 1 ? 'Portion' : 'Portionen'} à ${f0(t.g)} g. Dieselben Zutaten auf weniger oder mehr Portionen verteilen:</p>
        <div class="btnrow">${big ? `<button class="btn tint" data-act="r-port" data-id="${r.id}" data-d="-1">Größer<small>${fNum(r.portions - 1)} × ${f0(big.g)} g · ${f0(big.kcal)} kcal</small></button>` : ''}
        <button class="btn plain" data-act="r-port" data-id="${r.id}" data-d="1">Kleiner<small>${fNum(r.portions + 1)} × ${f0(small.g)} g · ${f0(small.kcal)} kcal</small></button></div></div>`;
      h += `<div class="card"><span class="lbl">Foto</span><div class="btnrow" style="margin-top:8px"><button class="btn tint" data-act="photo-pick" data-id="${r.id}">${userPhoto(r) ? 'Anderes Foto' : 'Eigenes Foto'}</button>${userPhoto(r) ? `<button class="btn plain" data-act="photo-del" data-id="${r.id}">Entfernen</button>` : ''}</div></div>`;
      h += `<div class="btns"><button class="btn tint" data-act="edit" data-id="${r.id}">Bearbeiten</button>
        <button class="btn tint" data-act="variant" data-id="${r.id}">Abwandeln (Kopie zum Ändern)</button>
        <button class="btn plain" data-act="share" data-id="${r.id}">Als Text teilen</button>
        <button class="btn danger" data-act="del" data-id="${r.id}">Rezept löschen</button></div>`;
    }
    return h;
  }

  // ---------- Favoriten & Sammlungen ----------
  function pageFav() {
    const all = recipes(), favs = sorted(all.filter(r => isFav(r.id))), cols = allCols();
    const cur = S.col && cols.includes(S.col) ? S.col : null;
    let h = `<div class="top"><div><div class="eyebrow">${favs.length} Lieblinge</div><h1>Favoriten</h1></div><div class="acts"><button class="circle" data-act="col-new" aria-label="Neue Sammlung">${IC.plus}</button></div></div>`;
    h += `<div class="chips colchips"><button class="chip" data-act="col-open" data-c="" aria-pressed="${!cur}">Favoriten ${favs.length}</button>` +
      cols.map(c => { const n = all.filter(r => (libOf(r.id).cols || []).includes(c)).length; return `<button class="chip" data-act="col-open" data-c="${esc(c)}" aria-pressed="${cur === c}">${esc(c)} ${n}</button>`; }).join('') +
      `<button class="chip add" data-act="col-new">＋ Sammlung</button></div>`;
    if (cur) {
      const list = sorted(all.filter(r => (libOf(r.id).cols || []).includes(cur)));
      h += `<div class="shelf-h"><h2>${esc(cur)}</h2><button class="link" data-act="col-del" data-c="${esc(cur)}">Löschen</button></div>`;
      h += list.length ? grid(list) : '<div class="card empty">Noch leer. Auf einer Rezeptseite „📁 Sammlung“ antippen.</div>';
    } else {
      h += favs.length ? grid(favs) : `<div class="card empty"><span class="em">🤍</span><div><b>Noch keine Favoriten</b>Tippe in der Bibliothek auf das Herz bei einem Rezept.</div></div>`;
    }
    const cb = combos();
    if (cb.length) h += `<section class="shelf"><div class="shelf-h"><h2>Meine Kombis</h2><span class="sect-r">${cb.length}</span></div>${comboList(cb)}</section>`;
    const top = sorted(all.filter(r => KW.ratingSummary(db, r.id).good && !isFav(r.id)));
    if (top.length) h += `<section class="shelf"><div class="shelf-h"><h2>Gut bewertet</h2><span class="sect-r">${top.length}</span></div><div class="hrow">${top.map(r => card(r)).join('')}</div></section>`;
    return h;
  }
  let CP = null;
  function colSheet() {
    const r = getRecipe(CP.id), cols = allCols(), mine = libOf(CP.id).cols || [];
    return `<div class="sheet-head"><span></span><h2>Sammlungen</h2><button class="r" data-act="close">Fertig</button></div>
      <p style="margin:0;font-weight:600">${esc(r ? r.name : '')}</p>
      <div class="opts">${cols.map(c => `<button class="opt" data-act="col-t" data-c="${esc(c)}" aria-pressed="${mine.includes(c)}"><span class="chk">${mine.includes(c) ? '✓' : ''}</span><span class="mid"><span class="t">📁 ${esc(c)}</span></span></button>`).join('') || '<p class="hint">Noch keine Sammlungen.</p>'}</div>
      <div class="field"><label for="col-name">Neue Sammlung</label><div class="inline" style="gap:8px"><input id="col-name" placeholder="z. B. Für Gäste" style="flex:1"><button class="btn small" data-act="col-add">Anlegen</button></div></div>`;
  }

  // ---------- Kombinieren ----------
  function pageKombi() {
    const mode = S.kMode || 'kit';
    let h = `<div class="top"><h1>Kombinieren</h1></div>
      <div class="seg big">${[['kit', 'Baukasten'], ['side', 'Rezept + Beilage']].map(([v, l]) => `<button data-act="kombi-mode" data-v="${v}" aria-pressed="${mode === v}">${l}</button>`).join('')}</div>`;
    h += mode === 'kit' ? kitView() : sideView();
    const cb = combos();
    if (cb.length) h += `<section class="shelf"><div class="shelf-h"><h2>Meine Kombis</h2><span class="sect-r">${cb.length}</span></div>${comboList(cb, true)}</section>`;
    return h;
  }
  const KIT_DEF = { p: 'hack', b: 'kartoffeln', g: 'brokkoli', s: 'tomate' };
  function kitView() {
    const CP = KW.COMP, sel = S.kit = Object.assign({}, KIT_DEF, S.kit || {});
    const n = S.kitN || 1, r = CP.build(sel, 1), t = KW.recipeTotals(r).portion, rn = CP.build(sel, n);
    const sc = combos().find(c => c.kit && ['p', 'b', 'g', 's'].every(x => c.kit[x] === sel[x]));
    const rArt = sc ? Object.assign({}, r, { id: 'k' + sc.id }) : r;
    let h = `<div class="card kitres"><div class="kit-top"><span class="kit-art">${artOf(rArt)}</span><div class="kit-info"><b class="kname">${esc(r.name)}</b>
      <span class="kit-nums"><b>${f0(t.kcal)}</b> kcal · <b class="p">${f0(t.p)} g</b> Eiweiß · ${f0(t.g)} g</span>
      <span class="hint">ca. ${f0(r.time)} min</span></div></div>
      <div class="kit-acts"><button class="btn tint small" data-act="kit-rand">${ICON.dice}Zufall</button><button class="btn small" data-act="kit-cook">${ICON.flame}Kochen</button><button class="btn tint small" data-act="kit-save">${ICON.bookmark}Merken</button><button class="btn plain small" data-act="kit-recipe">${ICON.book}Als Rezept</button></div></div>`;
    for (const g of CP.GROUPS) {
      const list = CP.all().filter(c => c.grp === g.id);
      h += `<div class="kgroup"><span class="kg-l g-${g.id}">${g.label}</span><div class="kchips">${list.map(c => {
        const k = c.ings.reduce((n, i) => n + i.g * i.per100.kcal / 100, 0);
        return `<button class="kchip g-${g.id}" data-act="kit-pick" data-g="${g.id}" data-v="${c.id}" aria-pressed="${sel[g.id] === c.id}"><span>${c.icon}</span>${esc(c.name)}${c.ings.length ? `<small>${f0(k)} kcal</small>` : ''}</button>`;
      }).join('')}<button class="kchip add" data-act="comp-new" data-g="${g.id}"><span>＋</span>Eigene</button></div></div>`;
    }
    if (sc) {
      const lp = db.photos && db.photos['k' + sc.id] && !db.photos['k' + sc.id].del;
      h += `<div class="card savedkit"><span class="lbl">Gemerkte Kombi</span><div class="btnrow">${[[-1, '👎'], [0, '👌'], [1, '😋']].map(([v, e]) => `<button class="btn ${sc.r === v ? '' : 'tint'} small" data-act="combo-rate" data-id="${sc.id}" data-v="${v}" aria-label="Bewertung ${e}">${e}</button>`).join('')}
        <button class="btn tint small" data-act="combo-photo" data-id="${sc.id}">${lp ? 'Foto ändern' : 'Foto'}</button><button class="btn plain small" data-act="kombi-del" data-id="${sc.id}">Entfernen</button></div></div>`;
    }
    // Zutaten zum Einkaufen, für die gewählte Zahl an Portionen
    h += `<div class="card kit-ings"><div class="shelf-h"><h2>Zutaten</h2><div class="stepper"><button data-act="kit-n" data-d="-1" aria-label="Weniger Portionen">−</button><b>${n} ${n === 1 ? 'Portion' : 'Portionen'}</b><button data-act="kit-n" data-d="1" aria-label="Mehr Portionen">＋</button></div></div>
      <div class="list ings">${rn.ingredients.map(i => `<div class="row ingchk"><span class="mid"><span class="t">${esc(i.name)}</span>${KW.isBasic(i, db) ? '<span class="s">Grundzutat</span>' : ''}</span><span class="right"><b>${esc(KW.amountText(i))}</b></span></div>`).join('')}</div>
      <div class="btnrow"><button class="btn tint" data-act="kit-share">Liste teilen</button><button class="btn tint" data-act="kit-cart">In den Korb</button></div></div>`;
    if (r.steps.length) h += `<details class="card kit-steps"><summary>Zubereitung · ${r.steps.length} Schritte</summary><ol>${r.steps.map(s => `<li><b>${esc(s.comp)}:</b> ${esc(s.text)}${s.min ? ` <span class="muted">(${f0(s.min)} min${s.passive ? ', nebenbei' : ''})</span>` : ''}</li>`).join('')}</ol></details>`;
    return h;
  }
  function sideView() {
    const mains = recipes().filter(r => r.cat === 'main' && !KW.isBreakfast(r));
    let h = '';
    if (!mains.length) return h + '<div class="card empty">Noch keine Hauptgerichte in der Bibliothek.</div>';
    const base = getRecipe(S.kBase) || sorted(mains.filter(r => isFav(r.id)))[0] || mains.find(hasSide) || mains[0];
    S.kBase = base.id;
    const side = S.kSide || 'orig';
    h += `<span class="kg-l g-p">1 · Grundrezept</span><div class="hscroll">${sorted(mains).sort((a, b) => (b.id === base.id) - (a.id === base.id) || isFav(b.id) - isFav(a.id)).map(r => `<button class="mini${r.id === base.id ? ' on' : ''}" data-act="kombi-base" data-id="${r.id}"><span class="mini-art">${artOf(r)}</span><span class="mini-n">${esc(r.name)}</span></button>`).join('')}</div>`;
    h += `<div class="kgroup"><span class="kg-l g-b">2 · Beilage</span><div class="kchips">${SIDES.map(sd => {
      const n = withSide(base, sd.id), t = KW.recipeTotals(n).portion;
      return `<button class="kchip g-b" data-act="kombi-side" data-v="${sd.id}" aria-pressed="${side === sd.id}"><span>${sd.icon}</span>${esc(sd.name)}<small>${f0(t.kcal)} kcal</small></button>`;
    }).join('')}</div></div>`;
    const n = withSide(base, side), T0 = KW.recipeTotals(base).portion, T1 = KW.recipeTotals(n).portion, sd = SIDES.find(x => x.id === side);
    const dk = Math.round(T1.kcal - T0.kcal), dp = Math.round(T1.p - T0.p);
    const old = base.ingredients.filter(isStarch);
    h += `<div class="card kres"><div class="hero small">${artOf(n)}</div>
      <h2 class="kname">${esc(n.name)}</h2>
      <div class="tiles"><div class="k"><b>${f0(T1.kcal)}</b><span>kcal</span></div><div class="p"><b>${f0(T1.p)}<small> g</small></b><span>Eiweiß</span></div><div class="c"><b>${f0(T1.c)}<small> g</small></b><span>Kohlenhydr.</span></div><div><b>${f0(T1.g)}<small> g</small></b><span>Portion</span></div></div>
      ${side !== 'orig' ? `<p class="hint" style="margin:0">${dk === 0 ? 'Gleich viele kcal' : (dk > 0 ? '+' : '−') + Math.abs(dk) + ' kcal'} und ${dp >= 0 ? '+' : '−'}${Math.abs(dp)} g Eiweiß pro Portion gegenüber dem Original.</p>
        <div class="swap"><span>${old.length ? 'statt ' + esc(old.map(i => KW.amountText(i) + ' ' + i.name).join(', ')) : 'zusätzlich'}</span>${sd.ing ? `<b>→ ${esc(KW.amountText(n.ingredients[n.ingredients.length - 1]))} ${esc(sd.ing)}</b>` : '<b>→ ohne Beilage</b>'}</div>
        ${sd.how ? `<div class="tip">${esc(sd.how)}</div>` : ''}` : '<p class="hint" style="margin:0">Das Original. Wähle oben eine andere Beilage.</p>'}
      <div class="btnrow">${side !== 'orig' ? `<button class="btn tint" data-act="kombi-save">Als Kombi merken</button><button class="btn plain" data-act="kombi-recipe">Als Rezept anlegen</button>` : `<button class="btn tint" data-act="open" data-id="${base.id}">Rezept ansehen</button>`}</div></div>`;
    return h;
  }

  // ---------- Mehr / Einstellungen ----------
  function pageMehr() {
    const bad = recipes().filter(r => KW.ratingSummary(db, r.id).bad).length;
    let h = `<div class="top"><h1>Mehr</h1></div>`;
    h += `<div class="group-title">Rezepte</div><div class="set">
      <button class="act" data-act="import"><span class="sl"><span class="si">${ICON.download}</span>Rezepte einfügen</span><span class="chev">${IC.chev}</span></button>
      <button class="act" data-act="new"><span class="sl"><span class="si">${ICON.pen}</span>Rezept von Hand anlegen</span><span class="chev">${IC.chev}</span></button>
      <button class="act" data-act="home"><span class="sl"><span class="si">${ICON.jar}</span>Grundzutaten – immer zu Hause</span><small>${KW.homeStock(db).length} gewählt</small><span class="chev">${IC.chev}</span></button>
      <button class="act" data-act="format"><span class="sl"><span class="si">${ICON.doc}</span>Import-Format</span><span class="chev">${IC.chev}</span></button>
      <button class="act" data-act="sample"><span class="sl"><span class="si">${ICON.book}</span>Beispielrezepte laden</span><span class="chev">${IC.chev}</span></button>
      ${bad ? `<button class="act" data-act="showbad"><span class="sl"><span class="si">${ICON.archive}</span>Zum Aussortieren</span><small>${bad}</small></button>` : ''}</div>
      <div class="group-title">Darstellung</div><div class="set">
      <div class="it"><span class="sl"><span class="si">${ICON.palette}</span>Modus</span><div class="seg" style="width:220px">${[['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([v, l]) => `<button data-act="theme" data-v="${v}" aria-pressed="${ui.theme === v}">${l}</button>`).join('')}</div></div>
      <div class="fcolset"><div class="fcols" role="group" aria-label="Farbe">${TINTS.map(([v, l, c]) => `<button class="fcol" data-act="tint" data-v="${v}" aria-pressed="${tintOf() === v}"><i style="background:${c}"></i>${l}</button>`).join('')}</div></div></div>
      <div class="group-title">Abgleich & Sicherung</div><div class="set">
      <button class="act" data-act="sync-open"><span class="sl"><span class="si">${ICON.sync}</span>Abgleich mit dem iPad</span><small>${SC.on ? (SC.err ? '⚠️ Problem' : '✓ ' + esc(whenText(SC.last))) : 'aus'}</small></button>
      <button class="act" data-act="backup-export"><span class="sl"><span class="si">${ICON.upload}</span>Sicherung exportieren</span><small>${ui.lastBackup ? esc(whenText(ui.lastBackup)) : ''}</small></button>
      <button class="act" data-act="backup-import"><span class="sl"><span class="si">${ICON.download}</span>Sicherung importieren</span><span class="chev">${IC.chev}</span></button></div>
      <p class="hint" style="text-align:center">Kochwerk ${VERSION} · Rezept-Bibliothek<br>${SC.on ? 'Abgleich über GitHub ist an.' : 'Die Daten liegen nur auf diesem Gerät.'}</p>`;
    return h;
  }

  const RANGES = { age: [12, 99], height: [120, 230], weight: [35, 250], protein: [40, 400], mealKcal: [150, 1500] };
  function onSetting(el) {
    const k = el.dataset.set;
    let v = el.value;
    if (k === 'tempo') v = String(v);
    else v = KW.num(v);
    if (RANGES[k] && !(v >= RANGES[k][0] && v <= RANGES[k][1])) { toast('Bitte einen Wert zwischen ' + RANGES[k][0] + ' und ' + RANGES[k][1] + ' eingeben'); render(true); return; }
    if (k === 'weight') KW.setWeight(db, v); else KW.setSetting(db, k, v);
    save(); render(true);
  }

  // ---------- Fenster von unten ----------
  let SH = null;
  function openSheet(fn, opts = {}) {
    SH = { fn, tall: !!opts.tall, modal: !!opts.modal };
    const w = $('#sheet');
    w.hidden = false;
    w.innerHTML = `<div class="sheet${SH.tall ? ' tall' : ''}" role="dialog" aria-modal="true"></div>`;
    document.body.style.overflow = 'hidden';
    refreshSheet();
  }
  function refreshSheet(keep) {
    if (!SH) return;
    const el = $('#sheet .sheet'), y = el.scrollTop;
    el.innerHTML = '<div class="grab"></div>' + SH.fn();
    if (keep) el.scrollTop = y;
  }
  function closeSheet() { SH = null; const w = $('#sheet'); w.hidden = true; w.innerHTML = ''; document.body.style.overflow = ''; }
  $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet' && SH && !SH.modal) closeSheet(); });
  // Fenster nach unten wegwischen wie bei iOS (Nutzerwunsch 30.11.): oben am Griff/Kopf jederzeit, im Inhalt nur, wenn ganz oben.
  // Fenster mit Eingaben (modal) gehen über ihren „Abbrechen“-Knopf zu – der fragt nach, wenn etwas verloren ginge.
  (function sheetSwipe() {
    const wrap = $('#sheet');
    let y0 = 0, x0 = 0, t0 = 0, on = false, drag = false, dy = 0, el = null;
    wrap.addEventListener('touchstart', e => {
      el = wrap.querySelector('.sheet'); if (!el || !SH || e.touches.length !== 1) { on = false; return; }
      const t = e.touches[0], head = e.target.closest('.grab, .sheet-head');
      if (e.target.closest('input, textarea, select, .kchips, .hscroll, video')) { on = false; return; }
      on = !!head || el.scrollTop <= 0; drag = false; dy = 0; y0 = t.clientY; x0 = t.clientX; t0 = Date.now();
    }, { passive: true });
    wrap.addEventListener('touchmove', e => {
      if (!on) return;
      const t = e.touches[0]; dy = t.clientY - y0;
      if (!drag) {
        if (dy < 0 || Math.abs(t.clientX - x0) > Math.abs(dy)) { if (Math.abs(dy) > 8 || Math.abs(t.clientX - x0) > 8) on = false; return; }
        if (dy < 8) return;
        if (!e.target.closest('.grab, .sheet-head') && el.scrollTop > 0) { on = false; return; }
        drag = true; el.style.transition = 'none'; el.style.animation = 'none';
      }
      e.preventDefault();
      el.style.transform = `translateY(${Math.max(0, dy)}px)`;
      wrap.style.background = `rgba(0,0,0,${Math.max(0.05, 0.45 - dy / 900)})`;
    }, { passive: false });
    const end = () => {
      if (!on) return; on = false;
      if (!drag || !el) return;
      const fast = dy / Math.max(1, Date.now() - t0) > 0.6;
      el.style.transition = 'transform .22s ease-out'; wrap.style.background = '';
      if (dy > 120 || (fast && dy > 40)) {
        const cancel = SH && SH.modal ? el.querySelector('.sheet-head .l, .sheet-head [data-act="close"]') : null;
        if (SH && SH.modal) {
          el.style.transform = '';
          const dirty = (ED && ED.draft && (ED.draft.name || (ED.draft.ingredients || []).some(i => i.name))) || (IM && IM.text);
          if (dirty) { toast('Nicht gesichert – „Sichern“ oder „Abbrechen“ tippen'); return; }
          if (cancel) cancel.click(); else closeSheet();
          return;
        }
        el.style.transform = 'translateY(100%)';
        setTimeout(() => { if (el) { el.style.transform = ''; el.style.transition = ''; } closeSheet(); }, 200);
      } else el.style.transform = '';
    };
    wrap.addEventListener('touchend', end, { passive: true });
    wrap.addEventListener('touchcancel', end, { passive: true });
  })();
  function confirmSheet(title, text, okLabel, onOk) {
    openSheet(() => `<div class="sheet-head"><span></span><h2>${esc(title)}</h2><span></span></div>
      <p style="margin:0;text-align:center">${esc(text)}</p>
      <div class="btns"><button class="btn danger" data-act="cfm-ok">${esc(okLabel)}</button><button class="btn plain" data-act="close">Abbrechen</button></div>`);
    CFM = onOk;
  }
  let CFM = null;

  // ---------- Bewerten ----------
  let RT = null;
  function openRate(id) {
    RT = { id, satt: null, lecker: null };
    openSheet(rateSheet);
  }
  function rateSheet() {
    const r = getRecipe(RT.id);
    const row = (k, arr) => `<div class="grid3">${arr.map(o => `<button class="opt" style="flex-direction:column;gap:4px;padding:12px 6px;text-align:center" data-act="rv" data-k="${k}" data-v="${o.v}" aria-pressed="${RT[k] === o.v}"><span style="font-size:28px">${o.e}</span><span style="font-size:14px;font-weight:600">${o.l}</span></button>`).join('')}</div>`;
    return `<div class="sheet-head"><button class="l" data-act="${RT.planId ? 'rate-skip' : 'close'}">${RT.planId ? 'Später' : 'Abbrechen'}</button><h2>${RT.planId ? 'Wie war’s?' : 'Bewerten'}</h2><button class="r" data-act="rate-save"${RT.satt == null || RT.lecker == null ? ' disabled' : ''}>Sichern</button></div>
      <p style="margin:0;text-align:center;font-weight:600">${esc(r ? r.name : '')}${RT.ask ? `<br><span class="hint">${esc(RT.ask)}</span>` : ''}</p>
      <div class="field"><span class="lbl">Hat es satt gemacht?</span>${row('satt', SATT)}</div>
      <div class="field"><span class="lbl">War es lecker?</span>${row('lecker', LECKER)}</div>
      <p class="hint">Gut bewertete Rezepte schlägt der Wochenplan bevorzugt vor, schlecht bewertete landen unter „Zum Aussortieren“.</p>`;
  }

  // ---------- Rezept-Editor ----------
  const UNITS = ['g', 'ml', 'Stück', 'EL', 'TL', 'Scheibe', 'Zehe', 'Bund', 'Becher', 'Dose', 'Packung', 'Glas', 'Beutel', 'Prise', 'Handvoll', 'Tasse'];
  let ED = null;
  const blankIng = () => ({ name: '', qty: 0, unit: 'g', pieceG: null, g: 0, pack: null, pantry: false, area: 'sonst', per100: { kcal: null, p: null, c: null, f: null } });
  function openEditor(id, opts = {}) {
    const src = id ? getRecipe(id) : null;
    const draft = src ? JSON.parse(JSON.stringify(src)) : { id: null, name: '', cat: 'main', portions: 2, keepDays: 3, freeze: false, box: true, time: null, note: '', tips: [], ingredients: [blankIng()], steps: [{ text: '', min: null, passive: false, tip: '' }] };
    if (src && opts.copy) { draft.id = null; delete draft.created; draft.name = src.name + ' (Variante)'; }
    ED = { draft, open: src ? -1 : 0, text: false, isNew: !src || !!opts.copy, warn: [], paste: false };
    openSheet(editorSheet, { tall: true, modal: true });
  }
  const packValue = i => i.pantry ? 'Vorrat' + (i.pack ? ', ' + KW.packText(i.pack) : '') : (i.pack ? KW.packText(i.pack) : '');
  function edSum() {
    const t = KW.recipeTotals(ED.draft).portion;
    return `<div class="tiles"><div><b>${f0(t.kcal)}</b><span>kcal</span></div><div class="p"><b>${f0(t.p)}<small> g</small></b><span>Protein</span></div><div><b>${f0(t.c)}<small> g</small></b><span>KH</span></div><div><b>${f0(t.f)}<small> g</small></b><span>Fett</span></div></div>`;
  }
  function ingHead(i) {
    const g = KW.ingGrams(i), k = i.per100.kcal != null ? f0(g * i.per100.kcal / 100) + ' kcal' : 'Werte fehlen';
    return (i.qty ? KW.amountText(i) : 'Menge fehlt') + ' · ' + k;
  }
  function editorSheet() {
    const d = ED.draft;
    const head = `<div class="sheet-head"><button class="l" data-act="ed-cancel">Abbrechen</button><h2>${ED.isNew ? 'Neues Rezept' : 'Bearbeiten'}</h2><button class="r" data-act="ed-save">Sichern</button></div>`;
    if (ED.text) {
      return head + `<div class="page-in"><p class="hint">Das ganze Rezept als Text im Import-Format. Ändern und „Übernehmen“ tippen.</p>
        <textarea class="code" id="ed-text" rows="18" spellcheck="false">${esc(KW.recipeToText(cleanDraft(d)))}</textarea>
        ${ED.warn.length ? `<div class="warnbox">${ED.warn.map(esc).join('<br>')}</div>` : ''}
        <div class="btnrow"><button class="btn plain" data-act="ed-form">Zurück zum Formular</button><button class="btn" data-act="ed-parse">Übernehmen</button></div></div>`;
    }
    const sel = (f, list, cur) => `<select data-f="${f}">${list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    let h = `<div class="sheet-top">${head}<div id="esum">${edSum()}</div></div><div class="page-in">
      ${ED.isNew && !d.name && !d.ingredients.some(i => i.name) ? '<button class="btn tint" data-act="ed-import">Ganzes Rezept als Text einfügen</button>' : ''}
      <div class="field"><label>Name</label><input data-f="name" value="${esc(d.name)}" placeholder="z. B. Chili con Carne"></div>
      <div class="field"><label>Kategorie</label>${sel('cat', KW.CATS.map(c => [c.id, c.icon + ' ' + c.label]), d.cat)}</div>
      <div class="grid2"><div class="field"><label>Portionen</label><input data-f="portions" inputmode="decimal" value="${esc(fNum(d.portions))}"></div>
        <div class="field"><label>Zeit (min)</label><input data-f="time" inputmode="numeric" value="${esc(d.time || '')}"></div></div>
      <button class="morebtn" data-act="ed-more" aria-expanded="${!!ED.more}">Weitere Angaben<span>${ED.more ? '⌃' : '⌄'}</span></button>
      ${ED.more ? `<div class="more-in boxed">
        <div class="field"><label>Haltbar im Kühlschrank (Tage)</label><input data-f="keepDays" inputmode="decimal" value="${esc(fNum(d.keepDays))}"></div>
        <div class="set"><div class="it"><span>❄️ Einfrierbar</span><label class="switch"><input type="checkbox" data-f="freeze"${d.freeze ? ' checked' : ''}><span></span></label></div>
          <div class="it"><span>🤖 Monsieur Cuisine</span><label class="switch"><input type="checkbox" data-f="mc"${d.mc ? ' checked' : ''}><span></span></label></div></div>
        <div class="field"><label>Notiz</label><textarea data-f="note" rows="2" placeholder="optional">${esc(d.note)}</textarea></div></div>` : ''}
      <h2 class="sec" style="margin-bottom:-4px">Zutaten</h2>`;
    d.ingredients.forEach((i, k) => {
      if (ED.open !== k) {
        h += `<button class="ecard ehead" data-act="ing-open" data-i="${k}"><span class="mid"><span class="t">${esc(i.name || 'Neue Zutat')}</span><span class="s" data-ih="${k}">${esc(ingHead(i))}</span></span><span class="muted">${IC.chev}</span></button>`;
        return;
      }
      const count = !(i.unit === 'g' || i.unit === 'ml');
      h += `<div class="ecard"><div class="inline"><b>Zutat ${k + 1}</b><span style="display:flex;gap:8px"><button class="x red" data-act="ing-del" data-i="${k}" aria-label="Zutat löschen">✕</button><button class="x" data-act="ing-open" data-i="-1" aria-label="Zuklappen">⌃</button></span></div>
        <div class="field"><label>Name</label><input data-f="i.name" data-i="${k}" value="${esc(i.name)}" placeholder="z. B. Hähnchenbrust"></div>
        <div class="grid${count ? '3' : '2'}"><div class="field"><label>Menge</label><input data-f="i.qty" data-i="${k}" inputmode="decimal" value="${esc(fNum(i.qty) || '')}"></div>
          <div class="field"><label>Einheit</label><select data-f="i.unit" data-i="${k}">${UNITS.map(u => `<option${u === i.unit ? ' selected' : ''}>${u}</option>`).join('')}</select></div>
          ${count ? `<div class="field"><label>g pro ${esc(i.unit)}</label><input data-f="i.pieceG" data-i="${k}" inputmode="decimal" value="${esc(fNum(i.pieceG) || '')}"></div>` : ''}</div>
        <p class="hint nutrhint" data-nh="${k}">${esc(nutrHint(i))}</p>
        <details class="more"><summary>Nährwerte pro 100 g${i.per100.kcal == null ? ' · fehlen' : ''}</summary><div class="more-in">
          <div class="grid4">${[['kcal', 'kcal'], ['p', 'Protein'], ['c', 'KH'], ['f', 'Fett']].map(([n, l]) => `<div class="field"><span class="lbl">${l}</span><input data-f="i.${n}" data-i="${k}" inputmode="decimal" value="${esc(fNum(i.per100[n]))}"></div>`).join('')}</div>
          <div class="grid2"><div class="field"><label>Packung (optional)</label><input data-f="i.pack" data-i="${k}" value="${esc(packValue(i))}" placeholder="Packung 500 g"></div>
            <div class="field"><label>Bereich</label><select data-f="i.area" data-i="${k}">${KW.AREAS.map(a => `<option value="${a.id}"${a.id === i.area ? ' selected' : ''}>${esc(a.label)}</option>`).join('')}</select></div></div></div></details></div>`;
    });
    if (ED.paste) h += `<div class="ecard"><b>Zutaten einfügen</b><p class="hint" style="margin:0">Pro Zeile eine Zutat, z. B. „200 g Hähnchenbrust“, „1 Zwiebel“, „2 EL Öl“. Die Nährwerte werden automatisch gesucht.</p>
        <textarea id="ed-paste" rows="6" spellcheck="false" placeholder="200 g Hähnchenbrust&#10;1 Zwiebel&#10;2 EL Öl"></textarea>
        <div class="btnrow"><button class="btn plain" data-act="ed-paste-x">Abbrechen</button><button class="btn" data-act="ed-paste-go">Übernehmen</button></div></div>`;
    h += `<div class="btnrow"><button class="btn tint" data-act="ing-add">+ Zutat</button><button class="btn tint" data-act="ed-paste">Mehrere einfügen</button></div><h2 class="sec" style="margin-bottom:-4px">Schritte</h2>`;
    d.steps.forEach((s, k) => {
      h += `<div class="ecard"><div class="inline"><b>Schritt ${k + 1}</b><span style="display:flex;gap:8px">
          ${k ? `<button class="x" data-act="step-up" data-s="${k}" aria-label="Nach oben">↑</button>` : ''}<button class="x red" data-act="step-del" data-s="${k}" aria-label="Schritt löschen">✕</button></span></div>
        <textarea data-f="s.text" data-s="${k}" rows="2" placeholder="Was ist zu tun?">${esc(s.text)}</textarea>
        <div class="grid2"><div class="field"><label>Minuten</label><input data-f="s.min" data-s="${k}" inputmode="decimal" value="${esc(fNum(s.min))}"></div>
          <div class="field"><label>Nebenbei</label><div class="inline" style="min-height:46px"><span class="hint">Andere Sachen gleichzeitig</span><label class="switch"><input type="checkbox" data-f="s.passive" data-s="${k}"${s.passive ? ' checked' : ''}><span></span></label></div></div></div>
        <input data-f="s.tip" data-s="${k}" value="${esc(s.tip)}" placeholder="💡 Spar-Tipp (optional)"></div>`;
    });
    h += `<button class="btn tint" data-act="step-add">+ Schritt</button>
      <button class="btn plain" data-act="ed-textmode">Als Text bearbeiten</button></div>`;
    return h;
  }
  function nutrHint(i) {
    if (i.per100.kcal != null) return KW.isBasic(i, db) ? 'Grundzutat – steht nicht auf der Einkaufsliste.' : (i.autoFrom ? '✓ Nährwerte aus „' + i.autoFrom + '“ übernommen' : '✓ Nährwerte vorhanden');
    return i.name ? '⚠️ Keine Nährwerte gefunden – unter „Nährwerte pro 100 g“ eintragen.' : 'Name eintippen, die Nährwerte werden automatisch gesucht.';
  }
  function autoFill(i, k) {
    if (!i.name || i.per100.kcal != null && !i.autoFrom) return;
    const nu = KW.LT.lookupNutr(db, i.name);
    if (nu) { i.per100 = Object.assign({ kcal: null, p: null, c: null, f: null }, nu.per100); i.autoFrom = nu.from; }
    else if (i.autoFrom) { i.per100 = { kcal: null, p: null, c: null, f: null }; delete i.autoFrom; }
    if (i.unit !== 'g' && i.unit !== 'ml' && !i.pieceG) { const pg = KW.LT.pieceFor(i.name); if (pg) { i.pieceG = pg; const el = document.querySelector(`[data-f="i.pieceG"][data-i="${k}"]`); if (el) el.value = fNum(pg); } }
    for (const n of ['kcal', 'p', 'c', 'f']) { const el = document.querySelector(`[data-f="i.${n}"][data-i="${k}"]`); if (el) el.value = fNum(i.per100[n]); }
    i.g = KW.ingGrams(i);
  }
  function onEditorInput(el, isChange) {
    const d = ED.draft, f = el.dataset.f;
    const val = el.type === 'checkbox' ? el.checked : el.value;
    if (f.startsWith('i.')) {
      const i = d.ingredients[+el.dataset.i], k = f.slice(2);
      if (k === 'name') i.name = val;
      else if (k === 'qty' || k === 'pieceG') { const n = KW.num(val); i[k] = isFinite(n) ? n : (k === 'qty' ? 0 : null); }
      else if (k === 'unit') { i.unit = val; if (val === 'g' || val === 'ml') i.pieceG = null; else if (!i.pieceG) i.pieceG = ({ EL: 10, TL: 4, Prise: 0.5 })[val] || null; }
      else if (k === 'area') i.area = val;
      else if (k === 'pack') { const p = KW.parsePack(val); i.pack = p.pack; i.pantry = p.pantry; }
      else { const n = KW.num(val); i.per100[k] = isFinite(n) ? n : null; delete i.autoFrom; }
      i.g = KW.ingGrams(i);
      if (k === 'name' && isChange) autoFill(i, +el.dataset.i);
      const nh = document.querySelector(`[data-nh="${el.dataset.i}"]`); if (nh) nh.textContent = nutrHint(i);
      if (k === 'unit' && isChange) { if (!i.pieceG && !(val === 'g' || val === 'ml')) autoFill(i, +el.dataset.i); refreshSheet(true); return; }
    } else if (f.startsWith('s.')) {
      const s = d.steps[+el.dataset.s], k = f.slice(2);
      if (k === 'min') { const n = KW.num(val); s.min = isFinite(n) && n > 0 ? n : null; }
      else s[k] = val;
    } else if (f === 'portions' || f === 'keepDays') { const n = KW.num(val); d[f] = isFinite(n) && n > 0 ? n : null; }
    else if (f === 'time') { const n = parseInt(val, 10); d.time = n > 0 ? n : null; }
    else d[f] = val;
    const sum = $('#esum'); if (sum) sum.innerHTML = edSum();
  }
  function cleanDraft(d) {
    const r = JSON.parse(JSON.stringify(d));
    r.name = (r.name || '').trim();
    r.ingredients = r.ingredients.filter(i => i.name && i.name.trim()).map(i => { delete i.autoFrom; return Object.assign(i, { name: i.name.trim(), g: KW.ingGrams(i) }); });
    r.steps = r.steps.filter(s => s.text && s.text.trim()).map(s => Object.assign(s, { text: s.text.trim(), tip: (s.tip || '').trim() }));
    if (!r.portions) r.portions = 1;
    if (r.keepDays == null) r.keepDays = 3;
    return r;
  }
  function saveEditor() {
    if (ED.text && !parseEditorText()) return;
    const r = cleanDraft(ED.draft);
    if (!r.name) { toast('Bitte einen Namen eingeben'); return; }
    if (!r.ingredients.length) { toast('Mindestens eine Zutat eintragen'); return; }
    const twin = KW.findByName(db, r.name);
    if (twin && twin.id !== r.id) { toast('Es gibt schon ein Rezept mit diesem Namen'); return; }
    if (!r.created) r.created = KW.isoDate();
    KW.put(db, 'recipes', r);
    save();
    closeSheet();
    if (ED.isNew || S.tab !== 'rezepte' || S.recipeId !== r.id) go({ tab: 'rezepte', recipeId: r.id }); else render(true);
    toast(ED.isNew ? 'Rezept angelegt' : 'Gesichert');
    ED = null;
  }
  function parseEditorText() {
    const res = KW.parseRecipes($('#ed-text').value);
    if (res.length !== 1) { ED.warn = [res.length ? 'Bitte nur ein Rezept im Text.' : 'Kein Rezept erkannt.']; refreshSheet(true); return false; }
    if (res[0].errors.length) { ED.warn = res[0].errors; refreshSheet(true); return false; }
    const keep = { id: ED.draft.id, created: ED.draft.created };
    ED.draft = Object.assign(res[0].recipe, keep);
    ED.warn = res[0].warnings;
    return true;
  }

  // ---------- Import ----------
  let IM = null;
  // ---------- Rezeptpaket: neue Rezepte, die Claude in rezepte-paket.txt mitliefert ----------
  let PAKET = null;
  async function checkPaket() {
    try {
      const r = await fetch('rezepte-paket.txt', { cache: 'no-cache' });
      if (!r.ok) return;
      const done = new Set(KW.getSetting(db, 'paketDone') || []);
      // Überarbeitete Paket-Rezepte still übernehmen, wenn das alte Rezept noch unverändert ist (Fingerabdruck der alten Fassung)
      let alt = {};
      try { const ra = await fetch('paket-alt.json', { cache: 'no-cache' }); if (ra.ok) alt = await ra.json(); } catch (e) { /* ohne */ }
      // Neu, oder schon da, aber früher ohne erkannte Packungen importiert → zum Ersetzen anbieten
      const broken = old => old.ingredients.some(i => !i.pack && !i.pantry);
      let upd = 0;
      const list = KW.parseRecipes(await r.text()).filter(x => {
        if (x.errors.length) return false;
        const old = KW.findByName(db, x.recipe.name);
        if (old && alt[old.name] && KW.recipeFp(old) === alt[old.name] && KW.recipeFp(old) !== KW.recipeFp(x.recipe)) {
          const nr = Object.assign(JSON.parse(JSON.stringify(x.recipe)), { id: old.id, created: old.created });
          KW.put(db, 'recipes', nr); upd++;
          return false;
        }
        if (!old) return !done.has(x.recipe.name);
        return broken(old) && x.recipe.ingredients.every(i => i.pack || i.pantry) && !done.has('fix:' + x.recipe.name);
      });
      if (upd) { save(); toast(upd === 1 ? '1 Rezept auf große Portionen umgestellt' : upd + ' Rezepte auf große Portionen umgestellt'); }
      const had = !!PAKET;
      PAKET = list.length ? { list } : null;
      if (upd && !SH && !CK) { render(true); return; }
      if ((had || PAKET) && S.tab === 'rezepte' && !S.recipeId && !SH && !CK) render(true);
    } catch (e) { /* offline: beim nächsten Mal */ }
  }
  function paketDone(names) {
    const all = new Set(KW.getSetting(db, 'paketDone') || []);
    for (const n of names) { all.add(n); all.add('fix:' + n); }
    KW.setSetting(db, 'paketDone', [...all]);
    PAKET = null;
  }
  function openImport(text, paket) {
    IM = { text: text || '', res: null, modes: [], paket: paket || null };
    openSheet(importSheet, { tall: true, modal: true });
    if (text) checkImport();
  }
  function importSheet() {
    if (!IM.res) {
      return `<div class="sheet-head"><button class="l" data-act="close">Abbrechen</button><h2>Rezepte einfügen</h2><button class="r" data-act="im-check">Prüfen</button></div>
        <div class="page-in"><p class="hint"><b>Normaler Rezepttext</b> geht: Name in die erste Zeile, dann „Zutaten“ (eine pro Zeile, z. B. „200 g Hähnchenbrust“) und „Zubereitung“. Die Nährwerte sucht die App selbst. Aus dem Claude-Chat („Kochwerk …“) kommt der feste Block, auch mehrere Rezepte auf einmal.</p>
        <textarea class="code" id="im-text" rows="14" spellcheck="false" placeholder="Hähnchen-Reis-Pfanne&#10;Für 2 Personen&#10;&#10;Zutaten&#10;300 g Hähnchenbrust&#10;150 g Reis&#10;1 Zwiebel&#10;&#10;Zubereitung&#10;1. Reis kochen.&#10;2. Hähnchen anbraten.">${esc(IM.text)}</textarea>
        <div class="btnrow"><button class="btn plain" data-act="im-paste">Aus Zwischenablage</button><button class="btn plain" data-act="im-sample">Beispiel</button></div>
        <button class="btn" data-act="im-check">Prüfen</button></div>`;
    }
    const ok = IM.res.filter((r, k) => !r.errors.length && IM.modes[k] !== 'skip').length;
    let h = `<div class="sheet-head"><button class="l" data-act="im-back">Zurück</button><h2>Vorschau</h2><span></span></div><div class="page-in">`;
    if (!IM.res.length) h += '<div class="errbox">Kein Rezept gefunden. Bitte den Text einfügen (Name, Zutaten, Zubereitung).</div>';
    else if (IM.free) h += '<div class="tip">📝 Normaler Text erkannt. Bitte Zutaten, Portionen und Nährwerte kurz prüfen.</div>';
    IM.res.forEach((res, k) => {
      const r = res.recipe, c = KW.catById(r.cat), t = KW.recipeTotals(r).portion, twin = r.name && KW.findByName(db, r.name);
      h += `<div class="ecard"><div class="ehead wrap"><span class="ico">${KW.recipeIcon(r)}</span><span class="mid"><span class="t">${esc(r.name || 'Ohne Namen')}</span>
        <span class="s">${esc(c.short)} · ${fNum(r.portions)} Port. · ${r.ingredients.length} Zutaten · ${r.steps.length} Schritte</span></span>
        <span class="right"><b>${f0(t.kcal)} kcal</b><span>${f0(t.p)} g P</span></span></div>`;
      if (res.errors.length) h += `<div class="errbox"><b>Wird nicht übernommen:</b><ul>${res.errors.map(e => '<li>' + esc(e) + '</li>').join('')}</ul></div>`;
      if (res.warnings.length) h += `<div class="warnbox"><b>Bitte prüfen:</b><ul>${res.warnings.map(e => '<li>' + esc(e) + '</li>').join('')}</ul></div>`;
      if (!res.errors.length && !twin && IM.paket) {
        h += `<div class="seg">${[['new', 'Übernehmen'], ['skip', 'Überspringen']].map(([v, l]) => `<button data-act="im-mode" data-k="${k}" data-v="${v}" aria-pressed="${IM.modes[k] === v}">${l}</button>`).join('')}</div>`;
      }
      if (!res.errors.length && twin) {
        h += `<div class="field"><span class="lbl">„${esc(twin.name)}“ gibt es schon</span><div class="seg">${[['replace', 'Ersetzen'], ['new', 'Als neues'], ['skip', 'Überspringen']].map(([v, l]) => `<button data-act="im-mode" data-k="${k}" data-v="${v}" aria-pressed="${IM.modes[k] === v}">${l}</button>`).join('')}</div></div>`;
      }
      h += '</div>';
    });
    h += `<button class="btn" data-act="im-go"${ok ? '' : ' disabled'}>${ok === 1 ? '1 Rezept übernehmen' : ok + ' Rezepte übernehmen'}</button>${IM.paket ? '<button class="btn plain" data-act="paket-no">Nicht übernehmen</button>' : ''}</div>`;
    return h;
  }
  function checkImport() {
    const ta = $('#im-text'); if (ta) IM.text = ta.value;
    // Fester Block („=== KOCHWERK REZEPT ===“ / „Name: …“) oder ganz normaler Rezepttext (z. B. aus dem Internet kopiert)
    IM.free = !/===\s*KOCHWERK|^\s*\**Name\**\s*:/im.test(IM.text);
    IM.res = IM.free ? (IM.text.trim() ? [KW.LT.parseFreeRecipe(IM.text, db)] : []) : KW.parseRecipes(IM.text);
    IM.modes = IM.res.map(r => r.errors.length ? 'skip' : (r.recipe.name && KW.findByName(db, r.recipe.name) ? 'replace' : 'new'));
    refreshSheet();
  }
  function doImport() {
    let n = 0, last = null;
    // Gleiche Namen im selben Block nicht gegenseitig ersetzen: der Reihe nach übernehmen
    IM.res.forEach((res, k) => {
      if (res.errors.length || IM.modes[k] === 'skip') return;
      const twin = KW.findByName(db, res.recipe.name);
      last = KW.importRecipe(db, res.recipe, IM.modes[k] === 'replace' && twin ? 'replace' : 'new'); n++;
    });
    if (IM.paket) paketDone(IM.paket);
    save(); closeSheet();
    S.filter = 'all'; S.q = ''; go({ tab: 'rezepte', recipeId: n === 1 && last ? last.id : null });
    toast(n === 1 ? '1 Rezept übernommen' : n + ' Rezepte übernommen');
  }
  async function sampleText() {
    try { const r = await fetch('beispiel-rezept.txt', { cache: 'no-cache' }); if (r.ok) return await r.text(); } catch (e) { /* offline */ }
    return '';
  }

  function formatSheet() {
    return `<div class="sheet-head"><span></span><h2>Import-Format</h2><button class="r" data-act="close">Fertig</button></div>
      <div class="page-in"><p style="margin:0">Rezepte kommen als Text-Block aus dem Claude-Chat (Skill „kochwerk-rezept“). Die App rechnet Kalorien und Protein pro Portion aus den Zutaten.</p>
      <textarea class="code" readonly rows="16">${esc(FORMAT_SHORT)}</textarea>
      <div class="set"><div class="it"><span>Kategorien</span><span class="muted" style="text-align:right;font-size:14px">Hauptmahlzeit, Snack, Hungersnack, Notfall</span></div>
      <div class="it"><span>Bereiche</span><span class="muted" style="text-align:right;font-size:14px">${KW.AREAS.map(a => a.label).join(', ')}</span></div>
      <div class="it"><span>Packung</span><span class="muted" style="text-align:right;font-size:14px">Packung 500 g, Dose 400 g, Packung 10 Stück, Bund, Vorrat</span></div></div>
      <p class="hint">Werte pro 100 g so, wie die Menge angegeben ist (Reis und Nudeln trocken). Zeit in eckigen Klammern, „nebenbei“ wenn man dabei etwas anderes machen kann. Die ganze Beschreibung steht in kochwerk/IMPORT-FORMAT.md.</p>
      <div class="btnrow"><button class="btn plain" data-act="copy-format">Kopieren</button><button class="btn" data-act="sample">Beispiel laden</button></div></div>`;
  }
  const FORMAT_SHORT = `=== KOCHWERK REZEPT ===
Name: Hähnchen-Reis-Pfanne
Kategorie: Hauptmahlzeit
Portionen: 4
Haltbar: 3 Tage
Einfrierbar: ja
Boxtauglich: ja
Zutaten:
- Hähnchenbrust | 1000 g | Packung 500 g | Fleisch | 105 kcal, 23,5 P, 0 K, 1,2 F
- Eier | 4 Stück à 60 g | Packung 10 Stück | Kühlregal | 137 kcal, 12 P, 1 K, 9 F
- Olivenöl | 1 EL à 10 g | Vorrat | Gewürze/Saucen | 884 kcal, 0 P, 0 K, 100 F
Schritte:
1. Wasser im Wasserkocher aufkochen. [3 min nebenbei]
   Tipp: Spart etwa die Hälfte Strom gegenüber dem Herd.
2. Hähnchen würfeln. [5 min]
=== ENDE ===`;

  // ---------- Ereignisse ----------
  const ACT = {
    tab: b => {
      let t = b.dataset.tab; if (t === 'tagebuch') t = 'heute';
      const fromBar = !!b.closest('.tabbar');
      // Nochmal auf den aktiven Reiter: zurück zu dessen Startseite
      if (fromBar && S.tab === t && (S.tab !== t || S.recipeId)) { go({ tab: t, recipeId: null }); return; }
      if (t === S.tab && !S.recipeId) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const ch = { tab: t, recipeId: null };
      if (t === 'heute' && S.tab !== 'heute') ch.day = null;
      go(ch);
    },
    open: b => { S.rTab = 'ing'; go({ tab: 'rezepte', recipeId: b.dataset.id }); },
    back: () => { if (!goBack()) { S.recipeId = null; render(); } },
    filter: b => { S.filter = b.dataset.f; render(true); },
    import: () => openImport(),
    sample: async () => {
      const t = await sampleText();
      if (!t) { toast('Beispiel nur mit Netz ladbar'); return; }
      closeSheet(); openImport(t);
    },
    new: () => openEditor(null),
    edit: b => openEditor(b.dataset.id),
    share: b => { const r = getRecipe(b.dataset.id); if (r) shareText(r.name, KW.recipeToText(r)); },
    del: b => {
      const r = getRecipe(b.dataset.id); if (!r) return;
      confirmSheet('Rezept löschen?', '„' + r.name + '“ wird aus dem Rezeptbuch entfernt.', 'Löschen', () => {
        KW.remove(db, 'recipes', r.id); save(); closeSheet(); S.recipeId = null; render(); toast('Gelöscht');
      });
    },
    'cfm-ok': () => { const f = CFM; CFM = null; if (f) f(); },
    close: () => closeSheet(),
    rate: b => openRate(b.dataset.id),
    rv: b => { RT[b.dataset.k] = +b.dataset.v; refreshSheet(true); },
    'rate-save': () => {
      KW.put(db, 'ratings', { id: RT.planId ? 'r' + RT.planId : null, recipeId: RT.id, date: KW.isoDate(), satt: RT.satt, lecker: RT.lecker });
      save(); closeSheet(); render(true); toast('Danke, gespeichert');
    },
    'r-port': b => {
      const r = getRecipe(b.dataset.id); if (!r) return;
      const n = Math.max(1, Math.min(12, (r.portions || 1) + (+b.dataset.d)));
      if (n === r.portions) return;
      KW.put(db, 'recipes', Object.assign({}, r, { portions: n })); save(); render(true);
      const t = KW.recipeTotals(getRecipe(b.dataset.id)).portion;
      toast(n + (n === 1 ? ' Box' : ' Boxen') + ' · ' + f0(t.kcal) + ' kcal, ' + f0(t.g) + ' g pro Box');
    },
    view: b => { closeSheet(); go({ tab: 'rezepte', recipeId: b.dataset.id }); },
    // Woche
    paket: () => { if (!PAKET) return; openImport(PAKET.list.map(x => KW.recipeToText(x.recipe)).join('\n\n'), PAKET.list.map(x => x.recipe.name)); },
    'paket-no': () => { paketDone(IM.paket || []); save(); closeSheet(); render(true); toast('Nicht übernommen'); },
    // Abgleich und Sicherung
    'sync-open': () => { SYF = null; openSheet(syncSheet, { modal: !SC.on }); },
    'sync-cancel': () => { SYF = null; closeSheet(); },
    'sync-connect': () => syncConnect(),
    'sync-now': () => runSync(true),
    'sync-share': () => shareText('Kochwerk-Zugang', Y.accessCode(SC)),
    'sync-off': () => confirmSheet('Abgleich trennen?', 'Die Daten bleiben auf diesem Gerät und auf GitHub. Der Schlüssel wird hier gelöscht.', 'Trennen', () => { Object.assign(SC, { on: false, token: '', err: null }); saveSync(); closeSheet(); render(true); toast('Abgleich getrennt'); }),
    'backup-export': () => exportBackup(),
    'backup-import': () => { const f = $('#bk-file'); f.value = ''; f.click(); },
    'bk-merge': () => { db = KW.merge(db, BK.data).data; restoreFotos(BK.fotos); save(); closeSheet(); render(true); toast('Sicherung zusammengeführt'); },
    'bk-replace': () => confirmSheet('Alles ersetzen?', 'Alle Daten auf diesem Gerät werden durch die Sicherung ersetzt.', 'Ersetzen', () => { db = BK.data; restoreFotos(BK.fotos); save(); closeSheet(); render(true); toast('Sicherung übernommen'); }),
    // Kochsession, Boxen, Hunger
    'ck-close': () => closeCook(),
    'ck-timer': b => {
      try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; }
      const st = ckPlan().steps[CK.idx]; if (!st || st.intro) return;
      CK.timers.push({ id: KW.uid(), step: CK.idx, label: 'Schritt ' + st.n + ': ' + st.text.split(' ').slice(0, 4).join(' '), end: Date.now() + (+b.dataset.min) * 60000, c: '#34C76A' });
      ckSave(); renderCook();
    },
    'ck-timer-x': b => { const t = CK.timers.find(x => x.id === b.dataset.id); if (!t) return; if (t.end <= Date.now()) { CK.timers = CK.timers.filter(x => x !== t); ckSave(); tickTimers(); } else toast('Läuft noch ' + mmss((t.end - Date.now()) / 1000)); },
    'ck-next': () => { const n = ckPlan().steps.length; CK.idx++; if (CK.idx >= n) CK.phase = 'end'; ckSave(); renderCook(); },
    'ck-prev': () => { CK.idx = Math.max(0, CK.idx - 1); ckSave(); renderCook(); },
    'ck-finish': () => { if (getRecipe(CK.single)) markCooked(CK.single); CK.phase = 'end'; closeCook(); toast('Guten Appetit!'); },
    'ck-rate': () => { const id = CK.single; if (id && getRecipe(id)) markCooked(id); CK.phase = 'end'; closeCook(); if (id && getRecipe(id)) openRate(id); },
    'cook-one': b => { const r = getRecipe(b.dataset.id); if (!r) return; const np = (S.rPort && S.rPort[r.id]) || r.portions; if (np !== r.portions) openCookOne(r.id, KW.LT.scaleRecipe(r, np)); else openCookOne(r.id); },
    fav: b => { const id = b.dataset.id, on = !isFav(id); setLib(id, { fav: on }); toast(on ? '❤️ Zu den Favoriten' : 'Aus den Favoriten entfernt');
      document.querySelectorAll('[data-act="fav"][data-id="' + id + '"]').forEach(x => { x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); x.innerHTML = on ? ICON.heartOn : ICON.heart; });
      if (S.tab === 'fav') render(true); },
    'col-pick': b => { CP = { id: b.dataset.id }; openSheet(colSheet); },
    'col-t': b => { const c = b.dataset.c, cur = libOf(CP.id).cols || []; setLib(CP.id, { cols: cur.includes(c) ? cur.filter(x => x !== c) : cur.concat(c) }); refreshSheet(true); render(true); },
    'col-add': () => { const el = $('#col-name'), v = el ? el.value.trim() : ''; if (!v) return; const cols = KW.getSetting(db, 'collections') || [];
      if (!cols.includes(v)) KW.setSetting(db, 'collections', cols.concat(v)); if (CP) { const cur = libOf(CP.id).cols || []; if (!cur.includes(v)) setLib(CP.id, { cols: cur.concat(v) }); } else save();
      refreshSheet(true); render(true); toast('Sammlung „' + v + '“ angelegt'); },
    'col-new': () => { CP = null; openSheet(() => `<div class="sheet-head"><span></span><h2>Neue Sammlung</h2><button class="r" data-act="close">Abbrechen</button></div>
      <div class="field"><label for="col-name">Name</label><input id="col-name" placeholder="z. B. Sonntags, Für Gäste, Schnell nach dem Training"></div><button class="btn" data-act="col-add">Anlegen</button>`); },
    'col-open': b => { S.col = b.dataset.c || null; render(true); },
    'col-del': b => { const c = b.dataset.c; confirmSheet('Sammlung löschen?', '„' + c + '“ wird entfernt. Die Rezepte bleiben in der Bibliothek.', 'Löschen', () => {
      KW.setSetting(db, 'collections', (KW.getSetting(db, 'collections') || []).filter(x => x !== c));
      for (const x of KW.live(db, 'lib')) if ((x.cols || []).includes(c)) KW.put(db, 'lib', Object.assign({}, x, { cols: x.cols.filter(y => y !== c) }));
      save(); S.col = null; closeSheet(); render(); }); },
    'kombi-from': b => { S.kMode = 'side'; S.kBase = b.dataset.id; S.kSide = 'kartoffeln'; go({ tab: 'kombi', recipeId: null }); },
    'kombi-open': b => { S.kMode = 'side'; S.kBase = b.dataset.id; S.kSide = b.dataset.side; go({ tab: 'kombi', recipeId: null }); },
    'kombi-mode': b => { S.kMode = b.dataset.v; render(true); },
    'kit-pick': b => { S.kit = Object.assign({}, KIT_DEF, S.kit || {}, { [b.dataset.g]: b.dataset.v }); render(true); },
    'kit-n': b => { S.kitN = Math.max(1, Math.min(8, (S.kitN || 1) + (+b.dataset.d))); render(true); },
    'kit-share': () => { const r = KW.COMP.build(S.kit || KIT_DEF, S.kitN || 1), list = r.ingredients.filter(i => !KW.isBasic(i, db));
      shareText('Einkauf: ' + r.name, r.name + ' (' + (S.kitN || 1) + ' Portionen)\n\n' + list.map(i => '☐ ' + KW.amountText(i) + ' ' + i.name).join('\n')); },
    'kit-cart': () => { cartAdd({ kit: Object.assign({}, KIT_DEF, S.kit || {}), n: S.kitN || 1 }); toast('Im Korb · ' + cartItems().length + ' ' + (cartItems().length === 1 ? 'Eintrag' : 'Einträge')); },
    'combo-rate': b => { const c = db.combos[b.dataset.id]; if (!c) return; KW.put(db, 'combos', Object.assign({}, c, { r: c.r === +b.dataset.v ? null : +b.dataset.v })); save(); render(true); },
    'combo-photo': b => { PHID = 'k' + b.dataset.id; const el = $('#photo-file'); el.value = ''; el.click(); },
    'comp-new': b => { CM = { g: b.dataset.g, id: null }; openSheet(compSheet, { tall: true, modal: true }); },
    'comp-edit': b => { CM.id = b.dataset.id; refreshSheet(); },
    'comp-del': b => { const id = b.dataset.id, c = db.comps[id]; if (!c) return; KW.remove(db, 'comps', id); if (S.kit && S.kit[c.grp] === id) delete S.kit[c.grp]; CM.id = null; save(); KW.COMP.setExtra(KW.live(db, 'comps')); refreshSheet(); render(true); toast('Komponente gelöscht'); },
    'comp-save': () => saveComp(),
    'kit-rand': () => { const L = KW.COMP.all(), pick = g => { const l = L.filter(c => c.grp === g && c.ings.length); return l[Math.floor(Math.random() * l.length)].id; };
      S.kit = { p: pick('p'), b: pick('b'), g: pick('g'), s: pick('s') }; ALIGN_SMOOTH = true; render(true); },
    'kit-cook': () => openCookOne('kit', KW.COMP.build(S.kit || KIT_DEF, 1)),
    'kit-save': () => { const k = Object.assign({}, KIT_DEF, S.kit || {}); if (combos().some(c => c.kit && ['p', 'b', 'g', 's'].every(g => c.kit[g] === k[g]))) { toast('Schon gemerkt'); return; }
      KW.put(db, 'combos', { id: KW.uid(), kit: k }); save(); render(true); toast('Kombi gemerkt – auch unter Favoriten'); },
    'kit-recipe': () => { const n = KW.COMP.build(S.kit || KIT_DEF, 2); delete n.kit; n.steps = n.steps.map(x => ({ text: x.comp + ': ' + x.text, min: x.min, passive: x.passive, tip: '' })); n.created = KW.isoDate();
      if (KW.findByName(db, n.name)) { toast('„' + n.name + '“ gibt es schon'); return; }
      const nr = KW.put(db, 'recipes', n); save(); go({ tab: 'rezepte', recipeId: nr.id }); toast('Als Rezept für 2 Portionen angelegt'); },
    'kit-open': b => { const c = db.combos[b.dataset.id]; if (!c || !c.kit) return; S.kMode = 'kit'; S.kit = Object.assign({}, c.kit); go({ tab: 'kombi', recipeId: null }); },
    'photo-pick': b => { PHID = b.dataset.id; const el = $('#photo-file'); el.value = ''; el.click(); },
    'photo-del': b => { const id = b.dataset.id, m = db.photos && db.photos[id]; if (m && !m.del) fdel(pkey(m)); KW.remove(db, 'photos', id); if (PURL[id]) { URL.revokeObjectURL(PURL[id].url); delete PURL[id]; } save(); render(true); toast('Foto entfernt'); },
    // Korb, „Was habe ich da?“, Zufall, Kochhistorie
    'cart-open': () => openSheet(cartSheet, { tall: true }),
    'cart-add': b => { const r = getRecipe(b.dataset.id); if (!r) return; if (cartHas(r.id)) { openSheet(cartSheet, { tall: true }); return; }
      cartAdd({ rid: r.id, n: (S.rPort && S.rPort[r.id]) || r.portions }); render(true); toast('Im Korb · ' + cartItems().length + ' ' + (cartItems().length === 1 ? 'Rezept' : 'Rezepte')); },
    'cart-n': b => { const l = cartItems(), it = l[+b.dataset.k]; if (!it) return; const r = it.kit ? null : getRecipe(it.rid); it.n = Math.max(1, Math.min(24, (it.n || (r ? r.portions : 1)) + (+b.dataset.d))); setCart(l); refreshSheet(true); },
    'cart-del': b => { const l = cartItems(); l.splice(+b.dataset.k, 1); setCart(l); refreshSheet(true); render(true); },
    'cart-check': b => { const n = b.dataset.n; if (CART_DONE.has(n)) CART_DONE.delete(n); else CART_DONE.add(n); refreshSheet(true); },
    'cart-clear': () => confirmSheet('Korb leeren?', 'Alle Rezepte werden aus dem Einkaufskorb genommen.', 'Leeren', () => { setCart([]); CART_DONE = new Set(); closeSheet(); render(true); }),
    'cart-share': () => shareText('Einkaufsliste', KW.LT.cartText(db, cartItems(), 'Einkaufsliste Kochwerk')),
    'list-share': b => { const r = getRecipe(b.dataset.id); if (!r) return; const n = (S.rPort && S.rPort[r.id]) || r.portions; shareText('Einkauf: ' + r.name, KW.LT.cartText(db, [{ rid: r.id, n }], 'Einkauf: ' + r.name + ' (' + fNum(n) + ' ' + (n === 1 ? 'Portion' : 'Portionen') + ')')); },
    'r-np': b => { const r = getRecipe(b.dataset.id); if (!r) return; S.rPort = S.rPort || {}; const cur = S.rPort[r.id] || r.portions, step = cur >= 8 ? 2 : 1; S.rPort[r.id] = Math.max(1, Math.min(24, cur + (+b.dataset.d) * step)); render(true); },
    'have-open': () => { HV = { have: new Set(), no: new Set() }; openSheet(haveSheet, { tall: true }); },
    'have-t': b => { const k = b.dataset.k; if (HV.have.has(k)) HV.have.delete(k); else HV.have.add(k); refreshSheet(true); },
    'have-no': b => { const k = b.dataset.k; if (HV.no.has(k)) HV.no.delete(k); else HV.no.add(k); refreshSheet(true); },
    'have-reset': () => { HV.have.clear(); HV.no.clear(); refreshSheet(true); },
    'have-go': b => { closeSheet(); S.rTab = 'ing'; go({ tab: 'rezepte', recipeId: b.dataset.id }); },
    'rand-open': () => { RN = { kind: 'all', id: null }; const r = randPick(); RN.id = r ? r.id : null; openSheet(randSheet); },
    'rand-kind': b => { RN.kind = b.dataset.v; const r = randPick(); RN.id = r ? r.id : null; refreshSheet(true); },
    'rand-again': () => { const r = randPick(); RN.id = r ? r.id : null; refreshSheet(true); },
    'rand-go': b => { closeSheet(); S.rTab = 'ing'; go({ tab: 'rezepte', recipeId: b.dataset.id }); },
    'rand-cook': b => { closeSheet(); openCookOne(b.dataset.id); },
    'sort-recent': () => { S.sort = 'recent'; S.filter = 'all'; render(true); },
    'cooked-today': b => { toast(markCooked(b.dataset.id) ? '🍳 Als gekocht eingetragen' : 'Heute schon eingetragen'); render(true); },
    'backup-later': () => { ui.backupSnooze = Date.now() + 7 * 86400000; saveUi(); render(true); },
    'r-tab': b => { S.rTab = b.dataset.v; render(true); },
    'kombi-base': b => { S.kBase = b.dataset.id; S.kSide = 'orig'; render(true); },
    'kombi-side': b => { S.kSide = b.dataset.v; render(true); },
    'kombi-save': () => { if (combos().some(c => c.rid === S.kBase && c.side === S.kSide)) { toast('Schon gemerkt'); return; } KW.put(db, 'combos', { id: KW.uid(), rid: S.kBase, side: S.kSide }); save(); render(true); toast('Kombi gemerkt – auch unter Favoriten'); },
    'kombi-del': b => { KW.remove(db, 'combos', b.dataset.id); save(); render(true); },
    'kombi-recipe': () => { const r = getRecipe(S.kBase); if (!r) return; const n = withSide(r, S.kSide), sd = SIDES.find(x => x.id === S.kSide);
      n.id = null; n.created = KW.isoDate(); delete n.side; if (sideNote(sd)) n.note = (n.note ? n.note + '\n' : '') + sideNote(sd);
      if (KW.findByName(db, n.name)) { toast('„' + n.name + '“ gibt es schon'); return; }
      const nr = KW.put(db, 'recipes', n); save(); go({ tab: 'rezepte', recipeId: nr.id }); toast('Neues Rezept angelegt'); },
    // Einkauf
    home: () => { HM = { q: '' }; openSheet(homeSheet, { tall: true }); },
    'home-t': b => { const v = b.dataset.v, cur = KW.homeStock(db); const has = cur.some(c => KW.norm(c) === KW.norm(v));
      KW.setSetting(db, 'homeStock', has ? cur.filter(c => KW.norm(c) !== KW.norm(v)) : cur.concat(v)); save(); refreshSheet(true); },
    'home-add': () => { const el = $('#hm-new'), v = el ? el.value.trim() : ''; if (!v) return; const cur = KW.homeStock(db);
      if (!cur.some(c => KW.norm(c) === KW.norm(v))) KW.setSetting(db, 'homeStock', cur.concat(v)); HM.q = ''; save(); refreshSheet(true); toast('„' + v + '“ ist jetzt Grundzutat'); },
    showbad: () => { S.filter = 'bad'; go({ tab: 'rezepte', recipeId: null }); },
    format: () => openSheet(formatSheet),
    'copy-format': async () => { try { await navigator.clipboard.writeText(FORMAT_SHORT); toast('Kopiert'); } catch (e) { toast('Kopieren nicht möglich'); } },
    tint: b => { ui.tint = b.dataset.v; saveUi(); applyTheme(); render(true); },
    theme: b => { ui.theme = b.dataset.v; saveUi(); applyTheme(); render(true); },
    'im-check': () => checkImport(),
    'im-back': () => { IM.res = null; refreshSheet(); },
    'im-mode': b => { IM.modes[+b.dataset.k] = b.dataset.v; refreshSheet(true); },
    'im-go': () => doImport(),
    'im-paste': async () => {
      try { const t = await navigator.clipboard.readText(); if (t) { IM.text = t; refreshSheet(); } else toast('Zwischenablage ist leer'); }
      catch (e) { toast('Bitte lange ins Feld tippen und „Einsetzen“ wählen'); }
    },
    'im-sample': async () => { const t = await sampleText(); if (t) { IM.text = t; refreshSheet(); } else toast('Beispiel nur mit Netz ladbar'); },
    // Editor
    'ed-cancel': () => { closeSheet(); ED = null; },
    'ed-save': () => saveEditor(),
    'ing-open': b => { ED.open = +b.dataset.i; refreshSheet(true); },
    'ed-import': () => { closeSheet(); ED = null; openImport(); },
    'ed-more': () => { ED.more = !ED.more; refreshSheet(true); },
    'ed-paste': () => { ED.paste = true; refreshSheet(true); },
    'ed-paste-x': () => { ED.paste = false; refreshSheet(true); },
    'ed-paste-go': () => { const ta = $('#ed-paste'); const lines = ta ? ta.value.split('\n') : []; let n = 0;
      for (const l of lines) { const p = KW.LT.parseIngLine(l, db); if (!p) continue; if (p.nutr) p.ing.autoFrom = p.nutr.from; ED.draft.ingredients = ED.draft.ingredients.filter(i => i.name || i.qty); ED.draft.ingredients.push(p.ing); n++; }
      ED.paste = false; ED.open = -1; refreshSheet(true); toast(n ? n + (n === 1 ? ' Zutat übernommen' : ' Zutaten übernommen') : 'Keine Zutat erkannt'); },
    'variant': b => openEditor(b.dataset.id, { copy: true }),
    'ing-add': () => { ED.draft.ingredients.push(blankIng()); ED.open = ED.draft.ingredients.length - 1; refreshSheet(true); },
    'ing-del': b => { ED.draft.ingredients.splice(+b.dataset.i, 1); ED.open = -1; refreshSheet(true); },
    'step-add': () => { ED.draft.steps.push({ text: '', min: null, passive: false, tip: '' }); refreshSheet(true); },
    'step-del': b => { ED.draft.steps.splice(+b.dataset.s, 1); refreshSheet(true); },
    'step-up': b => { const k = +b.dataset.s, s = ED.draft.steps; [s[k - 1], s[k]] = [s[k], s[k - 1]]; refreshSheet(true); },
    'ed-textmode': () => { ED.text = true; ED.warn = []; refreshSheet(); },
    'ed-form': () => { ED.text = false; ED.warn = []; refreshSheet(); },
    'ed-parse': () => { if (parseEditorText()) { ED.text = false; refreshSheet(); toast(ED.warn.length ? 'Übernommen, bitte Hinweise prüfen' : 'Übernommen'); } },
    // Einrichtung
  };
  document.addEventListener('click', e => {
    const tab = e.target.closest('.tabbar button');
    if (tab) { ACT.tab(tab); return; }
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const f = ACT[b.dataset.act];
    if (f) { e.preventDefault(); f(b); }
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'cm-ings') { const pv = $('#cm-prev'); if (pv) pv.textContent = cmPreview(el.value); return; }
    if (el.id === 'q') { S.q = el.value; const pg = document.querySelector('#view .page'); if (pg) pg.classList.toggle('searching', !!S.q.trim()); const l = $('#rlist'); if (l) l.innerHTML = recipeList(); return; }
    if (el.id === 'l-note') { clearTimeout(el._t); el._t = setTimeout(() => setLib(el.dataset.id, { note: el.value }), 500); return; }
    if (el.id === 'im-text' && IM) { IM.text = el.value; return; }
    if (el.dataset.f && ED && el.closest('#sheet')) onEditorInput(el, false);
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.set) { onSetting(el); return; }
    if (el.id === 'photo-file') { onPhotoFile(el.files && el.files[0]); return; }
    if (el.id === 'l-sort') { S.sort = el.value; const l = $('#rlist'); if (l) l.innerHTML = recipeList(); return; }
    if (el.id === 'bk-file' && el.files && el.files[0]) {
      el.files[0].text().then(t => { const b = Y.parseBackup(t); if (b.error) { toast(b.error); return; } BK = b; openSheet(backupSheet); });
      return;
    }
    if (el.dataset.f && ED && el.closest('#sheet') && (el.tagName === 'SELECT' || el.type === 'checkbox' || el.dataset.f === 'i.name')) onEditorInput(el, true);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && SH && !SH.modal) closeSheet();
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.set) e.target.blur();
  });

  // ---------- Start ----------
  applyTheme();
  try { if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch (e) { /* alt */ }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* egal */ }
  S.tab = 'rezepte';
  render();
  if (SC.on) runSync('quiet');
  checkPaket();
  loadPhotos();
  addEventListener('online', () => { if (SC.on) runSync('quiet'); });
  // Zurück in die App (z. B. am nächsten Tag): „gestern/heute“ neu zeichnen
  let lastDay = today();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (CK && CK.phase === 'run') { keepAwake(); tickTimers(); }
    if (SC.on && (!SC.last || Date.now() - new Date(SC.last).getTime() > 20000)) runSync('quiet');
    if (lastDay !== today()) { lastDay = today(); if (!SH) render(true); }
  });
  // Für Tests im Browser
  window.KochwerkApp = { get db() { return db; }, reload() { db = load(); render(); } };
})();
