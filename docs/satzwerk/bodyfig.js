/* Körperfigur (Satzwerk 4.0 / Formwerk 2.0): gerenderte 3D-Figur, vorn und hinten, Muskeln je Gruppe einfärbbar.
   Bilder in body/: <ansicht>-off.webp (alles graphit), -on.webp (alles blau), -id.png (Muskelkarte: Grauwert = Gruppen-Nummer).
   3D-Modell: Z-Anatomy (CC BY-SA 4.0), gerendert mit Blender. Gleiche Datei in formwerk/bodyfig.js.
   Nutzung: BodyFig.img({view:'front', m:{chest:'on', quads:'mid', lats:'low', biceps:0.5}, cls:'…'}) → <img>-HTML.
   Zustände: 'on' blau (gut erholt, trainierbar), 'mid' gelb (teilweise erholt), 'low' rot (nicht trainieren), Zahl 0–1 = Blau-Anteil. */
(function () {
  const ORDER = ['chest', 'lats', 'upperback', 'lowback', 'fdelt', 'sdelt', 'rdelt', 'biceps', 'triceps', 'forearms', 'quads', 'hams', 'glutes', 'calves', 'abs', 'obliques', 'traps', 'glutemed', 'adductors', 'hipflex'];
  const SUB = { traps: 'upperback', glutemed: 'glutes' };
  // Muskeln ohne eigenen Schlüssel in den Apps: Adduktoren arbeiten bei Kniebeuge/Ausfallschritt/Kreuzheben mit, Hüftbeuger beim Beinheben → schlechtester Zustand der Partner
  const DERIV = { adductors: ['quads', 'glutes', 'hams'], hipflex: ['abs', 'quads'] };
  const RANK = v => v === 'low' ? 4 : v === 'mid' ? 3 : v === 'on' || v === true ? 2 : typeof v === 'number' ? 1 + v : 0;
  const pick = (m, k) => { if (m[k] != null) return m[k]; if (SUB[k]) return m[SUB[k]]; if (DERIV[k]) { let b = null; for (const x of DERIV[k]) if (m[x] != null && RANK(m[x]) > RANK(b)) b = m[x]; return typeof b === 'number' ? b * 0.6 : b; } return null; };
  const B = { base: 'body/', data: {}, wait: {}, cache: {}, busy: {} };
  function load(view, sm) {
    const dk = view + (sm ? 's' : '');
    if (B.data[dk]) return Promise.resolve(B.data[dk]);
    if (B.wait[dk]) return B.wait[dk];
    const get = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = B.base + view + '-' + n; });
    return (B.wait[dk] = Promise.all([get('off.webp'), get('on.webp'), get('id.png')]).then(([off, on, id]) => {
      const sc = sm ? 0.5 : 1; const w = Math.round(off.naturalWidth * sc), h = Math.round(off.naturalHeight * sc); const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true });
      const px = (im, nearest) => { x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = !nearest; x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
      const d = { w, h, off: px(off), on: px(on), id: px(id, true) }; B.data[dk] = d; return d;
    }).catch(() => { B.wait[dk] = null; return null; }));
  }
  const lvl = v => v === 'on' || v === true ? [1, 0] : v === 'mid' ? [1, 1] : v === 'low' ? [1, 2] : typeof v === 'number' ? [Math.max(0, Math.min(1, v)), 0] : [0, 0];
  function compose(d, m) {
    const { w, h, off, on, id } = d; const n = w * h;
    const G = ORDER.map(k => lvl(pick(m, k)));
    const wt = new Float32Array(n), kd = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const g = id[i * 4]; if (g > 0 && g <= ORDER.length) { const L = G[g - 1]; const fa = off[i * 4 + 3]; wt[i] = fa ? L[0] * Math.min(1, on[i * 4 + 3] / fa) : 0; kd[i] = L[1]; } } // Deckkraft von -on gegen -off = wie stark die Farbe hier zählt (läuft an Hand- und Fußgelenk aus)
    // weiche Kanten (1 px)
    const t = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x0 = 0; x0 < w; x0++) { const i = y * w + x0; t[i] = (wt[i] * 2 + (x0 ? wt[i - 1] : wt[i]) + (x0 < w - 1 ? wt[i + 1] : wt[i])) / 4; }
    for (let y = 0; y < h; y++) for (let x0 = 0; x0 < w; x0++) { const i = y * w + x0; wt[i] = (t[i] * 2 + (y ? t[i - w] : t[i]) + (y < h - 1 ? t[i + w] : t[i])) / 4; }
    const out = new ImageData(w, h); const o = out.data;
    for (let i = 0; i < n; i++) {
      const j = i * 4, a = wt[i];
      let r = on[j], g = on[j + 1], b = on[j + 2];
      if (kd[i] === 1) { const bb = b, gg = g; r = Math.min(255, bb * 1.0); g = Math.min(255, bb * 0.76); b = gg * 0.1; } // gelb: teilweise erholt
      else if (kd[i] === 2) { const bb = b, gg = g; r = Math.min(255, bb * 0.96); g = gg * 0.2; b = gg * 0.24; } // rot: nicht trainieren
      o[j] = off[j] + (r - off[j]) * a; o[j + 1] = off[j + 1] + (g - off[j + 1]) * a; o[j + 2] = off[j + 2] + (b - off[j + 2]) * a; o[j + 3] = off[j + 3];
    }
    return out;
  }
  function key(view, m) { return view + ':' + ORDER.concat(Object.keys(m).filter(k => !ORDER.includes(k))).map(k => m[k] == null ? '' : m[k]).join(','); }
  function fill(k) { const u = B.cache[k]; if (!u) return; document.querySelectorAll('img[data-bfk="' + k + '"]').forEach(im => { if (im.src !== u) im.src = u; }); }
  function make(view, m, k, sm) {
    if (B.cache[k] || B.busy[k]) return; B.busy[k] = true;
    load(view, sm).then(d => {
      if (!d) { B.busy[k] = false; return; }
      const c = document.createElement('canvas'); c.width = d.w; c.height = d.h; c.getContext('2d').putImageData(compose(d, m), 0, 0);
      const done = u => { B.cache[k] = u; B.busy[k] = false; fill(k); };
      if (c.toBlob) c.toBlob(bl => done(bl ? URL.createObjectURL(bl) : c.toDataURL()), 'image/png'); else done(c.toDataURL());
    });
  }
  // Nach jedem Neuaufbau der Seite: fertige Bilder sofort einsetzen (src steht schon im HTML, falls im Speicher)
  if (typeof MutationObserver === 'function') new MutationObserver(() => { for (const k in B.cache) fill(k); }).observe(document.documentElement, { childList: true, subtree: true });
  window.BodyFig = {
    ORDER, set base(v) { B.base = v; }, get base() { return B.base; },
    img(o) {
      o = o || {}; const view = o.view === 'back' ? 'back' : 'front'; const m = o.m || {}; const sm = !!o.small; const k = key(view, m) + (sm ? '~s' : '');
      make(view, m, k, sm);
      return `<img class="bfig ${o.cls || ''}" alt="${o.alt || ''}" draggable="false" data-bfk="${k}" src="${B.cache[k] || B.base + view + '-off.webp'}">`;
    },
    preload() { load('front'); load('back'); },
    // Übungsfigur: 3D-Figur mit den trainierten Muskeln (Haupt blau, Hilfsmuskeln halb), Ansicht und Ausschnitt je nach Muskeln
    exercise(ex, o) {
      if (!ex) return '';
      // 4.2: eigene Aufnahme je Übung (Figur in Haltung mit Gerät); animiert nur auf Wunsch (o.anim), sonst Standbild
      if (this.EXI && this.EXI.has(ex.id)) return `<div class="fig exfig"><img src="../ex/${ex.id}${o && o.lvl > 1 ? '-l' + o.lvl : ''}${o && o.anim ? '' : '-s'}.webp?v=${window.SW_V || ''}" alt="${(ex.name || '').replace(/"/g, '')}" decoding="async" onerror="if(!this.dataset.r){this.dataset.r=1;var u=this.src.split('?')[0];this.src=u+'?r='+Date.now()}"${o && o.anim ? '' : ' loading="lazy"'} draggable="false"></div>`;
      const prim = ex.prim || [], sec = ex.sec || [];
      const BACK = ['lats', 'upperback', 'lowback', 'rdelt', 'triceps', 'hams', 'glutes', 'calves'], UP = ['chest', 'lats', 'upperback', 'fdelt', 'sdelt', 'rdelt', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'lowback'];
      const m = {}; for (const k of sec) m[k] = 0.4; for (const k of prim) m[k] = 'on';
      const back = prim.filter(k => BACK.includes(k)).length * 2 > prim.length; const up = prim.filter(k => UP.includes(k)).length; const lo = prim.length - up;
      const reg = up && lo ? 'all' : lo ? 'low' : 'up';
      return `<div class="fig fig3d ${reg}">${this.img({ view: back ? 'back' : 'front', m, small: true, alt: ex.name || '' })}</div>`;
    },
    credit: '3D-Modell: Z-Anatomy (CC BY-SA 4.0)',
    /* Erholung JE MUSKEL (Satzwerk 4.0.1, gleiche Rechnung wie der Formwerk-Worker `muscleFatigue`):
       Reiz je Satz = Anstrengung(Reserve) × (1 Hauptmuskel | 0,5 mitbeteiligt), Ermüdung = Σ Reiz · e^(−h/τ), 5 harte Sätze = 100 %. */
    TAU: { quads: 40, hams: 40, glutes: 36, lowback: 40, chest: 32, lats: 30, upperback: 30, fdelt: 26, sdelt: 24, rdelt: 24, biceps: 24, triceps: 24, forearms: 20, calves: 22, abs: 20, obliques: 20 },
    effort: r => (r == null || r === '' || isNaN(r) ? 0.8 : r <= 0 ? 1.15 : r <= 1 ? 0.95 : r <= 2 ? 0.85 : r <= 3 ? 0.7 : r <= 4 ? 0.55 : 0.4),
    // sessions: [{ts, ex:[{prim:[], sec:[], rir:[…je Satz]}]}] → {muskel: Ermüdung % (0–100, ohne Deckel nach oben: Rohwert)}
    fatigue(sessions, now) {
      now = now || Date.now(); const f = {}; const T = this.TAU;
      for (const s of sessions || []) {
        const h = (now - s.ts) / 36e5; if (!(h >= 0) || h > 24 * 14) continue;
        for (const e of s.ex || []) for (const r of e.rir || []) {
          const v = this.effort(r);
          for (const m of e.prim || []) if (T[m]) f[m] = (f[m] || 0) + v * Math.exp(-h / T[m]);
          for (const m of e.sec || []) if (T[m]) f[m] = (f[m] || 0) + v * 0.5 * Math.exp(-h / T[m]);
        }
      }
      for (const m in f) f[m] = Math.round(f[m] / 5 * 1000) / 10;
      return f;
    },
    // gespeicherten Stand {t, f} auf jetzt fortschreiben (reine Abklingrechnung, neue Einheiten kommen nur aus Satzwerk)
    decay(snap, now) {
      const out = {}; if (!snap || !snap.f) return out; const h = Math.max(0, ((now || Date.now()) - snap.t) / 36e5);
      for (const m in snap.f) if (this.TAU[m]) out[m] = snap.f[m] * Math.exp(-h / this.TAU[m]);
      return out;
    },
    /* own = eigene Ermüdung je Muskel (%), groups = Formwerk-Gruppen [{m:[Muskeln], pct, pain, sore}] (oder leer).
       Formwerk deutlich über der eigenen Rechnung (Muskelkater, Schmerz, Baseball) → gilt für alle Muskeln der Gruppe; sonst eigener Wert je Muskel.
       Ergebnis {rec: {muskel: Erholung %}, lv: {muskel: 'on'|'mid'|'low'}}; Stufen wie Formwerk: ≥ 75 % erholt, ≥ 45 % leicht ermüdet. */
    perMuscle(own, groups, keys) {
      own = own || {}; const rec = {}, lv = {}; const gOf = {};
      for (const g of groups || []) for (const m of g.m || []) gOf[m] = g;
      const ks = keys || Object.keys(this.TAU);
      for (const m of ks) {
        let p = own[m] || 0; const g = gOf[m];
        if (g) { const og = Math.max(0, ...(g.m || []).map(x => own[x] || 0)); if ((g.pct || 0) > og + 5) p = Math.max(p, g.pct || 0); }
        const r = Math.max(0, Math.min(100, Math.round(100 - p))); rec[m] = r;
        let l = r >= 75 ? 'on' : r >= 45 ? 'mid' : 'low';
        if (g && g.pain >= 2) l = 'low'; else if (g && (g.pain === 1 || g.sore >= 2) && l === 'on') l = 'mid';
        lv[m] = l;
      }
      return { rec, lv };
    }
  };
  window.BodyFig.LVL = new Set('kelso-shrug-db db-press seated-db-press db-curl hammer-curl db-lateral back-squat bench incline-bench db-incline db-bench bb-row db-row bb-curl incline-curl db-curl-seated ohp arnold-press close-bench ez-curl db-lateral-seated db-fly db-reverse-fly db-chest-row db-bss db-press-1arm db-floor-press-1arm lean-lateral conc-curl db-oh-ext db-kickback db-pullover goblet-squat front-squat db-reverse-lunge db-stepup db-rdl db-sl-rdl db-swing deadlift bb-rdl db-hip-thrust bb-hip-thrust calf-sl suitcase-carry db-thruster swing-int pendlay-row seal-row push-press db-squeeze-press incline-db-fly db-upright-row db-rear-row ytw-raise spider-curl db-preacher cross-hammer heel-goblet box-squat db-split-squat db-lateral-lunge good-morning sumo-dl db-sumo-dl db-glute-bridge db-leg-curl db-calf'.split(' '));   // Übungen mit Bildern für Hantelstufe 2–4: ex/<id>-l2.webp … -l4.webp (dazu je -s.webp)
  /*EXI*/window.BodyFig.EXI = new Set('kelso-shrug kelso-shrug-cable kelso-shrug-db incline-machine-fixed db-curl-seated hammer-curl-seated ab-machine abduction active-hang adv-tuck-fl air-squat archer-pullup archer-pushup arnold-press back-ext back-squat band-pull-apart band-pullup bayesian-curl bb-curl bb-hip-thrust bb-rdl bb-row bb-skull bear-crawl bench bench-dip bird-dog box-pistol box-squat bss-bw burpees cable-1arm-pulldown cable-abduction cable-crunch cable-curl cable-curl-high cable-curl-rope cable-fly cable-fly-high cable-fly-low cable-glute-kick cable-high-row cable-kickback cable-lateral cable-oh-ext cable-press cable-pull-through cable-pulldown cable-pushdown-1arm cable-reverse-fly cable-row-1arm cable-woodchop cable-y-raise calf-bw calf-machine calf-sl chest-wall-hs chinup close-bench conc-curl copenhagen cossack cross-hammer crow crunch db-bench db-bss db-calf db-chest-row db-curl db-floor-press db-floor-press-1arm db-fly db-front-squat db-glute-bridge db-hip-thrust db-incline db-kickback db-lateral db-lateral-lunge db-lateral-seated db-leg-curl db-oh-ext db-preacher db-press db-press-1arm db-pullover db-rdl db-rear-row db-reverse-fly db-reverse-lunge db-row db-row-pair db-skull db-sl-rdl db-snatch db-split-squat db-squeeze-press db-stepup db-sumo-dl db-swing db-thruster db-upright-row dead-bug dead-hang deadlift decline-pushup deficit-pushup diamond-pushup dip dip-support door-row dragon-flag ez-curl face-pull false-grip-hang farmer-carry free-hs frog-pump front-squat full-fl glute-bridge goblet-squat good-morning gym-pushdown hack-squat hammer-curl hanging-knee hanging-leg hanging-oblique heel-goblet high-knees hollow-hold incline-bench incline-curl incline-db-fly incline-machine incline-pushup inverted-row jump-squat jumping-jacks knee-pushup landmine-press lat-pulldown lean-lateral leg-curl leg-ext leg-press leg-press-calf leg-press-single lsit lsit-one lsit-pullup machine-chest machine-dip machine-high-row machine-hip-thrust machine-lateral machine-row machine-shoulder machine-triceps mountain mu-transition muscle-up neg-dip neg-mu neg-pullup neutral-pulldown neutral-pullup nordic-neg oap-neg ohp pallof pec-deck pendlay-row pike-pushup pike-pushup-elev pistol planche-lean plank plank-tap preacher-machine pseudo-planche-pu pullup push-press pushup reverse-crunch reverse-lunge reverse-nordic reverse-pec ring-archer-row ring-curl ring-dip ring-face-pull ring-fly ring-leg-curl ring-lsit ring-mu ring-pistol ring-pullup ring-pushup ring-rollout ring-row ring-row-elev ring-row-incline ring-support ring-tri-ext ring-tuck-lsit rope-pushdown rto-ring-dip scap-pull seal-row seated-calf seated-db-press seated-leg-curl seated-row shrimp-squat side-plank side-plank-hip sissy-squat skater-jumps skater-squat skin-cat sl-hip-thrust sl-leg-ext sl-rdl-bw sliding-curl spider-curl split-squat stepup-bw straddle-fl straight-arm-pd straight-bar-dip suitcase-carry sumo-dl swing-int table-row tbar-row toes-to-bar tuck-bl tuck-fl tuck-fl-row tuck-lsit tuck-planche v-up walking-lunge wall-hs wall-hspu wall-hspu-neg wall-pushup wall-sit wide-cable-row wide-pullup windshield ytw-raise'.split(' '));/*EXI-END*/
})();
