/* Körperfigur (Satzwerk 4.0 / Formwerk 2.0): gerenderte 3D-Figur, vorn und hinten, Muskeln je Gruppe einfärbbar.
   Bilder in body/: <ansicht>-off.webp (alles graphit), -on.webp (alles blau), -id.png (Muskelkarte: Grauwert = Gruppen-Nummer).
   3D-Modell: Z-Anatomy (CC BY-SA 4.0), gerendert mit Blender. Gleiche Datei in formwerk/bodyfig.js.
   Nutzung: BodyFig.img({view:'front', m:{chest:'on', quads:'mid', lats:'low', biceps:0.5}, cls:'…'}) → <img>-HTML.
   Zustände: 'on' blau (erholt/aktiv), 'mid' hellblau (leicht ermüdet), 'low' violett (stark ermüdet), Zahl 0–1 = Blau-Anteil. */
(function () {
  const ORDER = ['chest', 'lats', 'upperback', 'lowback', 'fdelt', 'sdelt', 'rdelt', 'biceps', 'triceps', 'forearms', 'quads', 'hams', 'glutes', 'calves', 'abs', 'obliques', 'traps', 'glutemed'];
  const SUB = { traps: 'upperback', glutemed: 'glutes' };
  const B = { base: 'body/', data: {}, wait: {}, cache: {}, busy: {} };
  function load(view) {
    if (B.data[view]) return Promise.resolve(B.data[view]);
    if (B.wait[view]) return B.wait[view];
    const get = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = B.base + view + '-' + n; });
    return (B.wait[view] = Promise.all([get('off.webp'), get('on.webp'), get('id.png')]).then(([off, on, id]) => {
      const w = off.naturalWidth, h = off.naturalHeight; const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true });
      const px = im => { x.clearRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
      const d = { w, h, off: px(off), on: px(on), id: px(id) }; B.data[view] = d; return d;
    }).catch(() => { B.wait[view] = null; return null; }));
  }
  const lvl = v => v === 'on' || v === true ? [1, 0] : v === 'mid' ? [1, 1] : v === 'low' ? [1, 2] : typeof v === 'number' ? [Math.max(0, Math.min(1, v)), 0] : [0, 0];
  function compose(d, m) {
    const { w, h, off, on, id } = d; const n = w * h;
    const G = ORDER.map(k => lvl(m[k] != null ? m[k] : SUB[k] ? m[SUB[k]] : null));
    const wt = new Float32Array(n), kd = new Uint8Array(n);
    for (let i = 0; i < n; i++) { const g = id[i * 4]; if (g > 0 && g <= ORDER.length) { const L = G[g - 1]; wt[i] = L[0]; kd[i] = L[1]; } }
    // weiche Kanten (1 px)
    const t = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x0 = 0; x0 < w; x0++) { const i = y * w + x0; t[i] = (wt[i] * 2 + (x0 ? wt[i - 1] : wt[i]) + (x0 < w - 1 ? wt[i + 1] : wt[i])) / 4; }
    for (let y = 0; y < h; y++) for (let x0 = 0; x0 < w; x0++) { const i = y * w + x0; wt[i] = (t[i] * 2 + (y ? t[i - w] : t[i]) + (y < h - 1 ? t[i + w] : t[i])) / 4; }
    const out = new ImageData(w, h); const o = out.data;
    for (let i = 0; i < n; i++) {
      const j = i * 4, a = wt[i];
      let r = on[j], g = on[j + 1], b = on[j + 2];
      if (kd[i] === 1) { r = r * 0.3; g = Math.min(255, g * 1.45 + 20); b = Math.min(255, b * 1.2 + 30); }
      else if (kd[i] === 2) { const bb = b; r = bb * 0.66; g = g * 0.42; b = bb * 0.96; }
      o[j] = off[j] + (r - off[j]) * a; o[j + 1] = off[j + 1] + (g - off[j + 1]) * a; o[j + 2] = off[j + 2] + (b - off[j + 2]) * a; o[j + 3] = Math.max(off[j + 3], on[j + 3] * a);
    }
    return out;
  }
  function key(view, m) { return view + ':' + ORDER.concat(Object.keys(m).filter(k => !ORDER.includes(k))).map(k => m[k] == null ? '' : m[k]).join(','); }
  function fill(k) { const u = B.cache[k]; if (!u) return; document.querySelectorAll('img[data-bfk="' + k + '"]').forEach(im => { if (im.src !== u) im.src = u; }); }
  function make(view, m, k) {
    if (B.cache[k] || B.busy[k]) return; B.busy[k] = true;
    load(view).then(d => {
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
      o = o || {}; const view = o.view === 'back' ? 'back' : 'front'; const m = o.m || {}; const k = key(view, m);
      make(view, m, k);
      return `<img class="bfig ${o.cls || ''}" alt="${o.alt || ''}" draggable="false" data-bfk="${k}" src="${B.cache[k] || B.base + view + '-off.webp'}">`;
    },
    preload() { load('front'); load('back'); },
    credit: '3D-Modell: Z-Anatomy (CC BY-SA 4.0)'
  };
})();
