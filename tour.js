/* 4.42: geführte Einführung, nur in der Ausgabe für Freunde (pwa/build.js bindet die Datei nur dort ein).
   Läuft in der echten App: abdunkeln, Stelle hervorheben, ein kurzer Satz. Jeder Schritt stellt seine Ansicht selbst her (Zurück und Fortsetzen gehen so immer).
   Gespeichert wird nur: Stand in `satzwerk.tour` (der Build macht daraus satzsolo.*) und „gesehen“ in profile.seen.tour. Der Probe-Satz speichert nichts. */
(function () {
  'use strict';
  const KEY = 'satzwerk.tour';
  const CH = ['Übersicht', 'Vor dem Training', 'Probe-Satz', 'Wenn etwas nicht passt', 'Plan und Analyse', 'Einstellungen und Sicherung'];
  const api = () => window.SatzApi;
  const $ = s => document.querySelector(s);
  const press = s => { const e = $(s); if (e) e.click(); return !!e; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = v => String(Math.round(v * 100) / 100).replace('.', ',');
  const sheetWith = sel => () => { const e = $('#layer .sheet ' + sel); return e && (e.closest('.card') || e); };

  /* go: Ansicht herstellen. tab/seg = Reiter, open = Fenster per Tipp auf ein echtes Element. sel = Stelle zum Hervorheben.
     tap: Weiter geht es durch Antippen der Stelle. pass: der Tipp geht an die App durch (echte Antwort). demo: Übungskarte ohne Speichern. */
  const S = [
    { ch: 0, tab: 'heute', t: 'Hallo!', x: 'Ich zeige dir in ein paar Minuten alles. Nichts davon zählt als Training. Du kannst jederzeit überspringen und später unter Mehr → „Einführung“ weitermachen.' },
    { ch: 0, tab: 'heute', sel: '.hello', t: 'Bist du bereit?', x: 'Der Ring schätzt, wie gut deine Muskeln erholt sind. Je höher, desto besser.' },
    { ch: 0, tab: 'heute', sel: '.nextcard', t: 'Deine nächste Einheit', x: 'Hier steht, was als Nächstes dran ist: Übungen, Sätze und ungefähre Dauer. Mit „Training starten“ geht es los.' },
    { ch: 0, tab: 'heute', sel: '.mcard', t: 'Muskelstatus', x: 'Blau = erholt, Gelb = mit Vorsicht, Rot = noch Pause. Ein Tipp darauf zeigt jeden Muskel einzeln.' },
    { ch: 0, tab: 'heute', sel: '.wkcard', t: 'Diese Woche', x: 'Hier siehst du, an welchen Tagen du trainiert hast und wie viele Trainings noch fehlen.' },
    { ch: 0, tab: 'heute', sel: '[data-a="trainer"]', tap: true, t: 'Wie oft diese Woche?', x: 'Tippe auf das Männchen oben. Dort beantwortest du die Wochenfrage.' },
    { ch: 0, tab: 'heute', open: '[data-a="trainer"]', sel: sheetWith('[data-a="weekN"]'), pass: true, t: 'Wähle deine Zahl', x: 'Tippe an, wie oft du diese Woche trainieren kannst. Danach richtet sich, wie viel jede Einheit enthält.' },
    { ch: 1, tab: 'mehr', sel: '[data-a="qckOpen"]', tap: true, t: 'Wie geht\'s dir?', x: 'Muskelkater, Schmerzen oder schlapp? Das trägst du hier ein. Tippe darauf.' },
    { ch: 1, tab: 'mehr', open: '[data-a="qckOpen"]', sel: '#layer .sheet', t: 'Deine Angaben', x: 'Danach passt sich das Training an: weniger Sätze, weniger Gewicht oder eine andere Übung. Ohne Beschwerden musst du nichts eintragen.' },
    { ch: 1, tab: 'heute', sel: '[data-a="startWorkout"]', tap: true, t: 'Training starten', x: 'Tippe darauf. Es startet noch nichts.' },
    { ch: 1, tab: 'heute', open: '[data-a="startWorkout"]', sel: '#layer .sheet', t: 'Dein Training heute', x: 'Vorher fragt die App kurz, wie es dir geht. Hier wählst du dann, wie viel Zeit du hast, und siehst alle Übungen. Fragt die App, ob eine Übung dazukommt oder getauscht wird, entscheidest immer du.' },
    { ch: 2, demo: 'set', t: 'Probe-Satz', x: 'So sieht eine Übung im Training aus: Die App sagt dir Gewicht und Wiederholungen. Unter „So geht\'s“ steht die Anleitung. Nach dem Satz tippst du auf „Satz fertig“.' },
    { ch: 2, demo: 'rir', t: 'Die wichtigste Frage', x: 'Waren es andere kg oder Wdh.? Dann ändere sie hier. Dann: Wie viele wären noch gegangen? Schätze ehrlich, danach richtet sich alles.' },
    { ch: 2, demo: 'rest', t: 'Pause und nächster Satz', x: 'Die Pause läuft von allein. Darunter steht, was die App dir für den nächsten Satz vorschlägt.' },
    { ch: 3, demo: 'tools', t: 'Wenn etwas nicht passt', x: 'Tippe die drei Knöpfe an. Du findest sie im Training unter der Übung.' },
    { ch: 4, tab: 'plan', sel: '.actcard', t: 'Dein Plan', x: 'Hier stehen die Übungen deiner Trainings. Tippe eine an, um die Erklärung zu sehen. Über „Bearbeiten“ änderst du das Training.' },
    { ch: 4, tab: 'plan', sel: '.planscard', t: 'Weitere Pläne', x: 'Hier stehen deine anderen Pläne. Unter „Neuer Plan“ baust du einen Plan für 1, 2 oder 3 Trainings pro Woche – selbst oder als Vorschlag der App.' },
    { ch: 4, tab: 'plan', sel: '.cyccard', t: 'Leichtere Woche', x: 'Nach harten Wochen kommt eine leichtere. Die App schlägt sie vor, wenn du sie brauchst.' },
    { ch: 4, tab: 'fortschritt', seg: 'muscles', sel: '.muslist', t: 'Sätze je Muskel', x: 'Links dein Stand der letzten 7 Tage gegen das Ziel, daneben die Erholung.' },
    { ch: 4, tab: 'fortschritt', seg: 'overview', sel: '.trainseg', t: 'Analyse und Wochenbericht', x: 'Hier findest du Kraftkurven, Rekorde und alte Trainings. Sonntags ab 18 Uhr kommt ein Wochenbericht.' },
    { ch: 5, tab: 'mehr', sel: '[data-a="settings"]:not([data-sec])', tap: true, t: 'Einstellungen', x: 'Tippe darauf.' },
    { ch: 5, tab: 'mehr', open: '[data-a="settings"]:not([data-sec])', then: ['#layer [data-a="setSec"][data-sec="training"]', '#layer [data-a="setSec"][data-sec="zeit"]'], sel: sheetWith('[data-a="capSet"]'), t: 'Trainingsdauer', x: 'Hier stellst du ein, wie lange ein Training höchstens dauern soll.' },
    { ch: 5, tab: 'mehr', open: '[data-a="settings"]:not([data-sec])', then: ['#layer [data-a="setSec"][data-sec="training"]', '#layer [data-a="setSec"][data-sec="muskeln"]'], sel: '#layer .sheet', t: 'Deine Muskeln', x: 'Pro Muskel wählst du: nicht trainieren, wenig, normal oder Priorität.' },
    { ch: 5, tab: 'mehr', open: '[data-a="settings"][data-sec="daten"]', sel: '#layer [data-a="exportData"]', t: 'Daten sichern', x: 'Wichtig: Deine Daten liegen nur auf diesem Handy. Speichere ab und zu ein Backup. Auf einem neuen Handy holst du es mit „Ich habe schon Daten“ zurück.' },
    { ch: 5, tab: 'heute', t: 'Fertig!', x: 'Das war alles. Die Einführung findest du jederzeit wieder unter Mehr → „Einführung“. Viel Spaß beim Training!' },
  ];

  const CSS = `.tour{position:fixed;inset:0;z-index:9000;touch-action:none}
.tour .hole{position:fixed;border-radius:18px;border:2px solid var(--accent,#2F7BFF);box-shadow:0 0 0 200vmax rgba(2,5,11,.74),0 0 22px rgba(var(--a,47,123,255),.55);pointer-events:none;transition:top .18s,left .18s,width .18s,height .18s}
.tour .hole.none{border:0;box-shadow:0 0 0 200vmax rgba(2,5,11,.74);width:0;height:0;top:-10px;left:-10px}
.tour .hole.tap{cursor:pointer;pointer-events:auto}
.tour .tc{position:fixed;left:12px;right:12px;max-width:440px;margin:0 auto;background:var(--surface,#0D1422);color:var(--ink,#EEF2F7);border:1px solid var(--line,#22304A);border-radius:22px;padding:14px 16px;box-shadow:0 12px 40px rgba(0,0,0,.5);max-height:calc(100% - 24px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));overflow:auto;touch-action:pan-y;overscroll-behavior:contain}
.tour .tc.bot{bottom:calc(env(safe-area-inset-bottom,0px) + 12px)}.tour .tc.top{top:calc(env(safe-area-inset-top,0px) + 12px)}.tour .tc.mid{top:50%;transform:translateY(-50%)}
.tour .thead{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;color:var(--muted,#8D97A8);text-transform:uppercase;letter-spacing:.04em;font-weight:700}
.tour button{font:inherit;cursor:pointer}
.tour .tx{background:none;border:0;color:var(--muted,#8D97A8);min-height:44px;margin:-10px -6px -10px 0;padding:0 6px;font-size:13px;font-weight:700;text-transform:none;letter-spacing:0}
.tour .tbar{height:4px;border-radius:2px;background:var(--line,#22304A);margin:8px 0 10px;overflow:hidden}.tour .tbar i{display:block;height:100%;background:var(--accent,#2F7BFF)}
.tour h2{margin:0 0 6px;font-size:21px}.tour p{margin:0;line-height:1.45;font-size:15px}.tour .hint{margin-top:8px;color:var(--accent,#2F7BFF);font-weight:700;font-size:14px}
.tour .tfoot{display:flex;gap:8px;margin-top:12px}.tour .tfoot button{min-height:48px;border-radius:16px;border:1px solid var(--line,#22304A);background:transparent;color:inherit;font-weight:700;padding:0 18px}
.tour .tfoot .go{flex:1;background:var(--accent,#2F7BFF);border-color:transparent;color:#fff}
.tour .demo{margin-top:12px;border:1px solid var(--line,#22304A);border-radius:18px;padding:12px}
.tour .demo .big{font-size:26px;font-weight:900;margin:2px 0 8px}.tour .demo small{color:var(--muted,#8D97A8);font-size:12px}
.tour .step{display:flex;gap:10px}.tour .step>div{flex:1;text-align:center}.tour .pill{display:flex;align-items:center;border:1px solid var(--line,#22304A);border-radius:16px;overflow:hidden}
.tour .pill button{flex:0 0 44px;height:44px;border:0;background:none;color:inherit;font-size:22px}.tour .pill b{flex:1;font-size:19px}
.tour .rir{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.tour .rir button{min-height:56px;border-radius:14px;border:1px solid var(--line,#22304A);background:none;color:inherit}
.tour .rir button.sug{border:2px solid var(--accent,#2F7BFF)}.tour .rir b{display:block;font-size:19px}.tour .rir span{font-size:11px;color:var(--muted,#8D97A8)}
.tour .tools{display:flex;gap:8px}.tour .tools button{flex:1;min-height:52px;border-radius:14px;border:1px solid var(--line,#22304A);background:none;color:inherit;font-size:13px;font-weight:700}
.tour .tools button[aria-pressed="true"]{border-color:var(--accent,#2F7BFF);background:rgba(var(--a,47,123,255),.16)}
.tour .clock{font-size:44px;font-weight:900;text-align:center;font-variant-numeric:tabular-nums}
.tour .menu{display:grid;gap:8px;margin-top:12px}.tour .menu button{min-height:48px;text-align:left;border-radius:14px;border:1px solid var(--line,#22304A);background:none;color:inherit;padding:0 14px;font-weight:700}
@media (prefers-reduced-motion:reduce){.tour .hole{transition:none}}`;

  let el = null, i = 0, timer = null, demo = null, menuOpen = false;

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { } };
  const seen = () => { const p = api().P(); return !!(p && p.seen && p.seen.tour); };
  function markSeen() { const p = api().P(); if (p) { p.seen = Object.assign({}, p.seen, { tour: true }); api().save(); } try { localStorage.removeItem(KEY); } catch (e) { } }

  /* Übungskarte für den Probe-Satz: die erste schwere Gewichtsübung aus seinem Plan, gerechnet wie im Training, nichts wird gespeichert */
  function makeDemo() {
    const a = api(), E = window.ENGINE, pl = a.plan(), loc = a.loc();
    const slots = []; for (const d of (pl && pl.days) || []) for (const s of d.slots) if (s.ex[loc]) { const ex = a.getEx(s.ex[loc]); if (ex) slots.push({ s, ex }); }
    const hit = slots.find(o => o.ex.kind === 'load' && o.s.r === 'main') || slots.find(o => o.ex.kind === 'load') || slots.find(o => o.ex.kind === 'bw') || slots[0];
    const ex = hit ? hit.ex : window.EXDB.byId.pushup;
    const presc = E.prescription(hit ? hit.s : { r: 'main', sets: 3 }, ex, a.P(), pl);
    const rr = presc.rr || [6, 10];
    let w = 0, step = 2.5;
    if (ex.kind === 'load') { const o = (E.loadOptions(ex, loc, a.P()) || []).filter(v => v > 0); if (o.length) { const k = Math.floor(o.length / 3); w = o[k]; step = Math.abs((o[k + 1] || o[k] + 2.5) - o[k]) || 2.5; } else w = 20; }
    return { ex, presc, loc, step, w, reps: Math.round((rr[0] + rr[1]) / 2), rir: null, tool: '', left: presc.rest || 150 };
  }
  function demoNext() {
    const d = demo; let rec = null;
    try { rec = window.ENGINE.recommend(d.ex, d.presc, [{ done: true, w: d.w, reps: d.reps, rir: d.rir == null ? 2 : d.rir }], [], { profile: api().P(), loc: d.loc }); } catch (e) { }
    if (!rec) return '';
    const txt = (d.ex.kind === 'load' ? num(rec.w) + ' kg · ' : '') + rec.reps + ' Wdh.';
    const r = d.rir == null ? 2 : d.rir;
    const why = r === 0 ? 'Du warst am Limit, darum nimmt die App etwas zurück oder bleibt vorsichtig.' : r >= 4 ? 'Das war locker, darum darf es jetzt mehr sein.' : 'Das hat gut gepasst, darum geht es so weiter.';
    return `<small>Vorschlag für Satz 2</small><div class="big">${txt}</div><p>${why} Schaffst du den ersten Satz oben im Wiederholungsbereich (${d.presc.rr ? d.presc.rr.join('–') : '6–10'}), wird es beim nächsten Training schwerer.</p>`;
  }
  const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  function demoHtml(kind) {
    const d = demo, load = d.ex.kind === 'load';
    const pill = (f, label, v) => `<div><small>${label}</small><div class="pill"><button data-t="adj" data-f="${f}" data-d="-1" aria-label="${label} weniger">−</button><b>${num(v)}</b><button data-t="adj" data-f="${f}" data-d="1" aria-label="${label} mehr">+</button></div></div>`;
    if (kind === 'set') return `<div class="demo"><small>${esc(d.ex.name)} · Satz 1 · Empfehlung</small><div class="big">${load ? num(d.w) + ' kg · ' : ''}${d.reps} Wdh.</div></div>`;
    if (kind === 'rir') return `<div class="demo"><div class="step" style="margin-bottom:10px">${load ? pill('w', 'kg', d.w) : ''}${pill('reps', 'Wdh.', d.reps)}</div><div class="rir">${[0, 1, 2, 3, 4, 5].map(n => `<button data-t="rir" data-r="${n}" class="${n === 2 ? 'sug' : ''}"><b>${n === 5 ? '5+' : n}</b><span>${['Versagen', 'sehr hart', 'hart', 'mittel', 'leicht', 'locker'][n]}</span></button>`).join('')}</div></div>`;
    if (kind === 'rest') return `<div class="demo"><small>Pause</small><div class="clock">${clock(d.left)}</div>${demoNext()}</div>`;
    const TOOL = { swap: ['Tauschen', 'Gerät besetzt oder die Übung liegt dir nicht? Du bekommst passende Vorschläge. Sätze, die du schon gemacht hast, bleiben.'], later: ['Später', 'Die Übung rückt nach hinten und kommt danach wieder.'], cut: ['Zeit knapp', 'Ein offener Satz wird gestrichen. Das zählt nicht als „nicht geschafft“.'] };
    return `<div class="demo"><div class="tools">${Object.keys(TOOL).map(k => `<button data-t="tool" data-k="${k}" aria-pressed="${d.tool === k}">${TOOL[k][0]}</button>`).join('')}</div>${d.tool ? `<p style="margin-top:10px">${TOOL[d.tool][1]}</p>` : ''}</div>`;
  }

  function card() {
    const s = S[i], tc = el.querySelector('.tc');
    if (menuOpen) { tc.innerHTML = `<div class="thead"><span>Einführung</span><button class="tx" data-t="close">Schließen</button></div><h2>Was möchtest du sehen?</h2><div class="menu"><button data-t="jump" data-i="0">Alles von vorn</button>${CH.map((c, k) => `<button data-t="jump" data-i="${S.findIndex(x => x.ch === k)}">${k + 1}. ${c}</button>`).join('')}</div>`; return; }
    const last = i === S.length - 1;
    const goTxt = last ? 'Los geht\'s' : s.demo === 'set' ? 'Satz fertig' : i === 0 ? 'Einführung starten' : 'Weiter';
    tc.innerHTML = `<div class="thead"><span>${s.ch + 1} von ${CH.length} · ${CH[s.ch]}</span>${last ? '' : '<button class="tx" data-t="skip">Überspringen</button>'}</div>
      <div class="tbar"><i style="width:${Math.round((i + 1) / S.length * 100)}%"></i></div><h2>${s.t}</h2><p aria-live="polite">${s.x}</p>
      ${s.tap ? '<div class="hint">Tippe auf das leuchtende Feld.</div>' : ''}${s.demo ? demoHtml(s.demo) : ''}
      <div class="tfoot">${i ? '<button data-t="back">Zurück</button>' : ''}${s.demo === 'rir' ? '' : `<button class="go" data-t="next">${goTxt}</button>`}</div>`;
  }

  /* Ansicht für den Schritt herstellen: Fenster zu, Reiter wählen, Fenster öffnen */
  function prepare() {
    const s = S[i], a = api(), st = a.st;
    if (st.sheet) a.closeSheet();
    if (s.tab) { const same = st.tab === s.tab && !st.planDay && !st.planSee && (s.tab !== 'fortschritt' || st.progSeg === s.seg); if (!same) { st.tab = s.tab; st.planDay = null; st.planSee = null; if (s.tab === 'plan' || s.tab === 'fortschritt') st.trainSeg = s.tab; if (s.seg) { st.progSeg = s.seg; st.anaFrom = ''; } a.render(); } window.scrollTo(0, 0); }
    if (s.open) { press(s.open); (s.then || []).forEach(press); }
  }
  const target = () => { const s = S[i]; if (menuOpen || s.demo || !s.sel) return null; return typeof s.sel === 'function' ? s.sel() : $(s.sel); };
  /* Stelle so scrollen, dass sie über (oder unter) der Erklärkarte frei liegt */
  function reveal() {
    const t = target(); if (!t) return;
    const sh = t.closest('.sheet'), r = t.getBoundingClientRect();
    if (t.closest('.trainseg') || t.matches('.sheet')) return;
    if (sh) sh.scrollTop += r.top - sh.getBoundingClientRect().top - 60;
    else { const head = $('.trainseg'), min = head ? head.getBoundingClientRect().bottom + 14 : 90; if (r.top < min || r.bottom > innerHeight * .55) window.scrollBy(0, r.top - min); }
  }
  function place() {
    if (!el) return;
    const s = S[i], hole = el.querySelector('.hole'), tc = el.querySelector('.tc'), t = target(), H = innerHeight;
    if (!t) { hole.className = 'hole none'; hole.style.cssText = ''; tc.className = 'tc ' + (menuOpen || s.demo || !s.sel ? 'mid' : 'bot'); return; }
    const r = t.getBoundingClientRect(), ch = tc.offsetHeight || 230, pad = 6;
    const top = r.top > H - ch - 70 || (r.top + r.height / 2 > H * .62); // Stelle unten → Karte nach oben
    tc.className = 'tc ' + (top ? 'top' : 'bot');
    const c = tc.getBoundingClientRect();
    const y0 = Math.max(top ? c.bottom + 8 : 4, r.top - pad), y1 = Math.min(top ? H - 4 : c.top - 8, r.bottom + pad);
    hole.className = 'hole' + (s.tap ? ' tap' : '') + (y1 - y0 < 20 ? ' none' : '');
    if (y1 - y0 >= 20) hole.style.cssText = `top:${y0}px;left:${Math.max(3, r.left - pad)}px;width:${Math.min(innerWidth - 6, r.width + pad * 2)}px;height:${y1 - y0}px`;
    else hole.style.cssText = '';
    // Durchlassen: die Schicht gibt nur im Loch den Tipp an die App weiter
    el.style.clipPath = s.pass && y1 - y0 >= 20 ? holeClip(hole) : '';
  }
  function holeClip(h) { const x = parseFloat(h.style.left), y = parseFloat(h.style.top), w = parseFloat(h.style.width), ht = parseFloat(h.style.height), W = innerWidth, H = innerHeight; return `path(evenodd,"M0 0H${W}V${H}H0Z M${x} ${y}H${x + w}V${y + ht}H${x}Z")`; }

  function show(n) {
    i = Math.max(0, Math.min(S.length - 1, n)); menuOpen = false;
    write({ i });
    if (S[i].demo && !demo) demo = makeDemo();
    if (S[i].demo === 'rest' && demo) demo.left = demo.presc.rest || 150;
    el.style.clipPath = '';
    prepare(); card(); place();
    const at = i; [120, 420].forEach(ms => setTimeout(() => { if (el && i === at && !menuOpen) { reveal(); place(); } }, ms));
  }
  function mount() {
    if (el) return;
    if (!$('#tourcss')) { const st = document.createElement('style'); st.id = 'tourcss'; st.textContent = CSS; document.head.appendChild(st); }
    el = document.createElement('div'); el.className = 'tour'; el.setAttribute('role', 'dialog'); el.innerHTML = '<div class="hole none"></div><div class="tc mid"></div>';
    document.body.appendChild(el);
    el.addEventListener('click', onClick);
    ['pointerdown', 'pointerup', 'touchstart', 'touchend'].forEach(n => el.addEventListener(n, e => e.stopPropagation(), { passive: true }));
    el.addEventListener('touchmove', e => { e.stopPropagation(); if (!e.target.closest('.tc')) e.preventDefault(); }, { passive: false });
    el.addEventListener('wheel', e => { if (!e.target.closest('.tc')) e.preventDefault(); }, { passive: false });
    document.addEventListener('click', onPass, true); // vor der App, die das Fenster gleich neu zeichnet
    let ticks = 0;
    timer = setInterval(() => {
      if (!el) return;
      if (api().st.active || api().st.ov) { stop(); return; } // nie über einem Training
      place(); if (S[i].demo === 'rest' && !menuOpen && ++ticks % 4 === 0 && demo.left > 0) { demo.left--; const c = el.querySelector('.clock'); if (c) c.textContent = clock(demo.left); }
    }, 250);
    addEventListener('resize', place);
  }
  function stop() {
    if (!el) return;
    clearInterval(timer); removeEventListener('resize', place); document.removeEventListener('click', onPass, true); el.remove(); el = null; demo = null;
  }
  function finish(msg) {
    markSeen(); stop(); const a = api(); if (a.st.sheet) a.closeSheet();
    a.st.tab = 'heute'; a.render(); window.scrollTo(0, 0); if (msg) a.toast(msg, 4000);
  }
  /* Schritt mit echter Antwort (Wochenfrage): nach dem Tipp kurz zeigen, dann weiter */
  function onPass(e) { if (el && S[i].pass && !menuOpen && e.target.closest('#layer [data-a="weekN"]')) { const at = i; setTimeout(() => { if (el && i === at) show(at + 1); }, 500); } }
  function onClick(e) {
    e.stopPropagation(); e.preventDefault();
    if (e.target.classList.contains('tap')) { show(i + 1); return; }
    const b = e.target.closest('[data-t]'); if (!b) return;
    const k = b.dataset.t;
    if (k === 'next') { if (i === S.length - 1) finish(); else show(i + 1); }
    else if (k === 'back') show(i - 1);
    else if (k === 'skip') finish('Einführung beendet. Du findest sie unter Mehr.');
    else if (k === 'close') finish();
    else if (k === 'jump') { demo = null; show(+b.dataset.i); }
    else if (k === 'adj') { const f = b.dataset.f, d = +b.dataset.d; if (f === 'w') demo.w = Math.max(0, Math.round((demo.w + d * demo.step) * 100) / 100); else demo.reps = Math.max(1, demo.reps + d); card(); }
    else if (k === 'rir') { demo.rir = +b.dataset.r; show(i + 1); }
    else if (k === 'tool') { demo.tool = b.dataset.k; card(); place(); }
  }

  const free = () => { const st = api().st; return !st.active && !st.ov && !st.sheet; };
  const ready = () => { const a = api(); return !!(a && a.P() && a.plan() && !document.documentElement.classList.contains('locked')); };
  window.SatzTour = {
    start(n) { mount(); show(n || 0); },
    menu() { if (!ready()) return; mount(); menuOpen = true; el.style.clipPath = ''; card(); place(); },
  };
  /* startet beim nächsten Öffnen bzw. direkt nach „Plan übernehmen“; nach dem Schließen der App an derselben Stelle */
  if (!/[?&]sanity=1/.test(location.search) || /[?&]tour=1/.test(location.search)) {
    const auto = setInterval(() => {
      if (!ready()) return;
      if (seen()) { clearInterval(auto); return; }
      if (el || !free() || document.visibilityState === 'hidden') return;
      window.SatzTour.start(read().i);
    }, 900);
  }
})();
