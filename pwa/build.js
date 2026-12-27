// Baut die eigenständige PWA nach pwa/dist (node pwa/build.js)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'dist');
fs.mkdirSync(out, { recursive: true });
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const head = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover">
<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#050913"><link rel="apple-touch-icon" href="icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black"><meta name="apple-mobile-web-app-title" content="Satzwerk">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style></head><body>`;
const tail = `<script>(function(){function f(){var d=document.documentElement,p=document.createElement('div');p.style.cssText='position:fixed;left:0;top:0;bottom:0;width:1px;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)';document.body.appendChild(p);var cs=getComputedStyle(p),t=parseFloat(cs.paddingTop)||0,b=parseFloat(cs.paddingBottom)||0,r=p.getBoundingClientRect();p.style.cssText='position:fixed;top:0;height:100lvh;width:1px;visibility:hidden';var l=p.getBoundingClientRect().height;p.style.height='100svh';var sv=p.getBoundingClientRect().height;p.remove();var vv=window.visualViewport;window.__disp={sat:t,sab:b,fix:Math.round(r.height),lvh:Math.round(l),svh:Math.round(sv),vv:vv?Math.round(vv.height):0,sa:!!(navigator.standalone||matchMedia('(display-mode: standalone)').matches)};d.classList.toggle('vfit',t<1);d.style.setProperty('--sat',t+'px');d.style.setProperty('--sab',b+'px')}f();setTimeout(f,600);addEventListener('resize',f);addEventListener('orientationchange',function(){setTimeout(f,300)})})();</script><script>addEventListener('scroll',function(){document.documentElement.classList.toggle('scrolled',scrollY>4)},{passive:true});</script><script>if('serviceWorker' in navigator){addEventListener('load',()=>navigator.serviceWorker.register('sw.js').then(r=>{document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})});r.update().catch(()=>{})}).catch(()=>{}));let had=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had){had=true;return}let a=null;try{a=JSON.parse(localStorage.getItem('satzwerk.active'))}catch(e){}if(!a)location.reload()})}</script></body></html>`;
fs.writeFileSync(path.join(out, 'index.html'), head + page + tail);
for (const f of ['exercises.js', 'howto.js', 'engine.js', 'figures.js', 'formwerk-link.js', 'model.js', 'bodyfig.js', 'app.js']) fs.copyFileSync(path.join(root, f), path.join(out, f));
for (const f of ['sw.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png']) fs.copyFileSync(path.join(__dirname, f), path.join(out, f));
fs.mkdirSync(path.join(out, 'body'), { recursive: true });
for (const f of fs.readdirSync(path.join(root, 'body'))) fs.copyFileSync(path.join(root, 'body', f), path.join(out, 'body', f));
// 4.2: Übungsbilder (3D-Figur in Haltung mit Gerät, animiertes WebP + Standbild), werden beim Ansehen zwischengespeichert
if (fs.existsSync(path.join(root, 'ex'))) { fs.mkdirSync(path.join(out, 'ex'), { recursive: true }); for (const f of fs.readdirSync(path.join(root, 'ex'))) fs.copyFileSync(path.join(root, 'ex', f), path.join(out, 'ex', f)); }

/* 4.33: zweite Ausgabe „für Freunde“ (ohne Uhr, mit Anmeldung) nach dist/satzwerk/ → docs/satzwerk/. Gleiche Quellen; hier werden nur die Speicher-Namen getauscht:
   `satzwerk.*` → `satzsolo.*`, IndexedDB und Service-Worker-Cache „satzsolo“ – so können sich die beiden Ausgaben auf derselben Adresse nie in die Quere kommen.
   Übungsbilder kommen aus ../ex/ (nicht doppelt ablegen, ≈ 90 MB). Verhalten: `solo.js` (window.SOLO) und SOLO in app.js. */
const solo = path.join(out, 'satzwerk'); fs.mkdirSync(path.join(solo, 'body'), { recursive: true });
const must = (s, a, b) => { if (!s.includes(a)) throw new Error('Ausgabe für Freunde: „' + a + '“ nicht gefunden'); return s.split(a).join(b); };
const own = s => s.replace(/(['"`])satzwerk\./g, '$1satzsolo.');
const js = f => own(fs.readFileSync(path.join(root, f), 'utf8'));
for (const f of ['exercises.js', 'howto.js', 'engine.js', 'figures.js', 'formwerk-link.js', 'model.js', 'solo.js', 'tour.js']) fs.writeFileSync(path.join(solo, f), js(f));
fs.writeFileSync(path.join(solo, 'app.js'), must(js('app.js'), "indexedDB.open('satzwerk'", "indexedDB.open('satzsolo'"));
fs.writeFileSync(path.join(solo, 'bodyfig.js'), must(js('bodyfig.js'), 'src="ex/', 'src="../ex/'));
fs.writeFileSync(path.join(solo, 'index.html'), own(must(head, '</style></head>', `html.locked #app,html.locked #layer{visibility:hidden}.sologate{position:fixed;inset:0;z-index:9999;background:var(--bg,#050913);overflow:auto;padding:calc(env(safe-area-inset-top,0px) + 12vh) 20px 40px}.sologate form{max-width:380px;margin:0 auto}.sologate p{margin:0;color:var(--ink2,#C3CAD6)}.sologate .solofoot{font-size:13px;text-align:center;color:var(--muted,#8D97A8)}.solomsg{min-height:20px;font-size:14px;color:var(--highlight,#C9D8EA)}</style><meta name="robots" content="noindex"><script src="solo.js"></script></head>`) + page + '<script src="tour.js"></script>' + tail));
fs.writeFileSync(path.join(solo, 'sw.js'), must(must(must(fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8'), "'satzwerk-", "'satzsolo-"), "'./ex/'", "'../ex/'"), "'./app.js',", "'./app.js', './solo.js', './tour.js',"));
for (const f of ['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png']) fs.copyFileSync(path.join(__dirname, f), path.join(solo, f));
for (const f of fs.readdirSync(path.join(root, 'body'))) fs.copyFileSync(path.join(root, 'body', f), path.join(solo, 'body', f));
for (const f of fs.readdirSync(solo)) if (/\.(js|html)$/.test(f) && /['"`]satzwerk\./.test(fs.readFileSync(path.join(solo, f), 'utf8'))) throw new Error('Ausgabe für Freunde: ' + f + ' greift noch auf satzwerk.* zu');
console.log('PWA gebaut in', out, '+ satzwerk/ (für Freunde)');
