#!/usr/bin/env node
/* Abgleich Formwerk ↔ Worker ↔ Satzwerk (4.56.1): beide Apps aus docs/ laufen im Browser gegen den echten Worker-Code (formwerk-worker/src, Speicher nur im Arbeitsspeicher).
   Nur erfundene Daten (tools/make-fixture.js). Alle Muskeln × Stufen, ohne Netz, geänderte Angaben in der anderen App. Start: node tools/abgleich.test.mjs (4 Teile gleichzeitig, ≈ 30 s). */
import http from 'http';import fs from 'fs';import path from 'path';import {execFileSync,spawn} from 'child_process';import {createRequire} from 'module';import {fileURLToPath} from 'url';
const R=fileURLToPath(new URL('../',import.meta.url));
const part=+process.argv[2]||0;
if(!part){const c=await Promise.all([1,2,3,4].map(n=>new Promise(r=>{const p=spawn(process.execPath,[fileURLToPath(import.meta.url),String(n)],{stdio:'inherit'});p.on('close',r)})));process.exit(c.some(Boolean)?1:0)}
const require=createRequire(import.meta.url);const {chromium}=require('playwright');
const {FormwerkStore}=await import(R+'formwerk-worker/src/index.js');const {FakeStorage}=await import(R+'formwerk-worker/test/fakes.js');
const root=R+'docs';const bk=JSON.parse(execFileSync(process.execPath,[R+'tools/make-fixture.js'],{maxBuffer:5e7}));const data=bk.data||bk;
let fail=0,n=0;const ok=(c,m,x)=>{n++;if(!c){fail++;console.log('FEHLER Teil '+part,m,x===undefined?'':JSON.stringify(x))}};
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const srv=http.createServer((q,a)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);if(!fs.existsSync(f)){a.writeHead(404);return a.end()}a.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(a)}).listen(0);
const B='http://127.0.0.1:'+srv.address().port;const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
let sto,dobj;const reset=()=>{sto=new FakeStorage();dobj=new FormwerkStore({storage:sto},{TZ:'Europe/Berlin'})};reset();const log=[];let online=true;
const W=async(p,o)=>{const r=await dobj.fetch(new Request('https://fw.test'+p,o));return r.json()};
const br=await chromium.launch();
async function ctx(){const c=await br.newContext({viewport:{width:375,height:812},serviceWorkers:'block',reducedMotion:'reduce',timezoneId:'Europe/Berlin',locale:'de-DE'});
 await c.route(u=>u.hostname==='fw.test',async x=>{const r=x.request(),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};if(!online)return x.abort();if(r.method()==='OPTIONS')return x.fulfill({status:204,headers:h});
  const u=new URL(r.url());if(u.pathname==='/v1/checkin'&&r.method()==='POST')log.push(JSON.parse(r.postData()));
  const res=await dobj.fetch(new Request(r.url(),{method:r.method(),body:r.method()==='GET'?undefined:r.postData()}));x.fulfill({status:res.status,headers:{...h,'content-type':'application/json'},body:await res.text()})});
 await c.route(u=>!['fw.test','127.0.0.1'].includes(u.hostname),x=>x.abort());return c}
const sleep=(p,t)=>p.waitForTimeout(t);
async function openF(c){const f=await c.newPage();f.on('pageerror',e=>ok(false,'Formwerk Programmfehler',e.message));await f.addInitScript(()=>localStorage.setItem('formwerk_cfg',JSON.stringify({url:'https://fw.test',pw:'x'})));await f.goto(B+'/formwerk/');await sleep(f,1500);return f}
const cfgKey=/cfg: *'([^']+)'/.exec(fs.readFileSync(R+'formwerk-link.js','utf8'));
async function openS(c){const g=await c.newPage();g.on('pageerror',e=>ok(false,'Satzwerk Programmfehler',e.message));await g.addInitScript(([d,k])=>{if(localStorage.getItem('satzwerk.profile'))return;localStorage.setItem('satzwerk.profile',JSON.stringify(Object.assign(d.profile,{pre:{}})));localStorage.setItem('satzwerk.workouts',JSON.stringify(d.workouts));localStorage.setItem('satzwerk.meta','{"schema":2}');localStorage.setItem('formwerk_cfg',JSON.stringify({url:'https://fw.test',pw:'x'}));if(k)localStorage.setItem(k,JSON.stringify({url:'https://fw.test',pw:'x'}))},[data,cfgKey&&cfgKey[1]]);
 await g.goto(B+'/?sanity=1&pre=1');await g.waitForFunction(()=>window.__SATZ&&__SATZ.P());await sleep(g,1600);await g.evaluate(()=>{window.tap=(a,d)=>{const e=document.createElement('button');e.dataset.a=a;Object.assign(e.dataset,d||{});document.body.appendChild(e);e.click();e.remove()}});return g}
const rd=g=>g.evaluate(()=>window.FormwerkLink.readyData());
const start=async g=>{await g.evaluate(()=>{tap('closeSheet');tap('homeLoc',{l:'gym'});});await sleep(g,200);await g.evaluate(()=>tap('startWorkout',{d:0,l:'gym'}));await sleep(g,500)};
const net=v=>online=v;const post=b=>W('/v1/checkin',{method:'POST',body:JSON.stringify(Object.assign({date:day},b))});const X={reset,net};
if(part===1){
const G=['brust','lat','trapez','schultern','bizeps','trizeps','griff','rumpf','vorn','hinten','waden'];const cat=v=>v<=2?1:v===3?2:3;const eq=(a,b)=>JSON.stringify(Object.entries(a||{}).sort())===JSON.stringify(Object.entries(b||{}).sort());
const c=await ctx(),f=await openF(c);
// 1) Formwerk: jede Gruppe, jede Stufe, beide Arten über die echte Oberfläche; danach Worker-Antwort
ok(await f.$('[data-a="ckOpen"]'),'Morgen-Check fehlt');
for(let v=1;v<=5;v++){await f.evaluate(()=>{const e=document.createElement('button');e.dataset.a='ckOpen';document.body.appendChild(e);e.click();e.remove()});await sleep(f,350);
 const own={},x={};if(await f.evaluate(()=>document.querySelector('#ckXBox').hidden))await f.click('#ck-x');
 for(let i=0;i<G.length;i++){const a=(i+v)%5+1,b=(i*2+v)%5+1;own[G[i]]=a;x[G[i]]=b;for(const [k,l] of [['sore',a],['soreX',b]]){await f.evaluate(id=>document.getElementById(id).click(),`ck-${k}-${G[i]}`);await f.evaluate(l=>document.querySelector('#ckPick [data-a="ckSet"][data-v="'+l+'"]').click(),l)}}
 await f.evaluate(()=>document.querySelector('[data-a="ckSave"]').click());await sleep(f,350);const p=log.at(-1);ok(eq(p.sore,own)&&eq(p.soreX,x),'Formwerk sendet falsch '+v,p);
 const r=await W('/v1/readiness');ok(r.checkin&&r.xDay,'readiness checkin/xDay');for(const g of G){ok(r.sore[g]===cat(Math.max(own[g],x[g])),'sore '+g,[own[g],x[g],r.sore[g]]);ok(r.soreOwn[g]===cat(own[g]),'soreOwn '+g);ok(r.soreX[g]===x[g],'soreX '+g)}}
// wieder öffnen: vorausgefüllt; Knopf aus → leer; „keiner“ löscht einzeln
const open=()=>f.evaluate(()=>{const e=document.createElement('button');e.dataset.a='ckOpen';document.body.appendChild(e);e.click();e.remove()});
await open();await sleep(f,350);ok(!(await f.evaluate(()=>document.querySelector('#ckXBox').hidden)),'nicht vorausgefüllt');await f.evaluate(()=>{document.getElementById('ck-soreX-waden').click();document.querySelector('#ckPick [data-v="0"]').click();document.querySelector('[data-a="ckSave"]').click()});await sleep(f,350);let r=await W('/v1/readiness');ok(!r.soreX.waden&&r.soreX.brust,'einzeln löschen',r.soreX);
await open();await sleep(f,350);await f.click('#ck-x');await f.evaluate(()=>document.querySelector('[data-a="ckSave"]').click());await sleep(f,350);r=await W('/v1/readiness');ok(eq(r.soreX,{})&&eq(r.sore,r.soreOwn),'alles weg',r);
await f.close();
// 2) Satzwerk zuerst nur „von etwas anderem“, dann Formwerk voller Check: beides bleibt
X.reset();log.length=0;const c2=await ctx(),g=await openS(c2);await start(g);ok(await g.$('[data-k="xs"]'),'Frage fehlt');
for(const [i,k] of G.entries()){if(!i)await g.click('[data-k="xs"][data-v="yes"]');await g.click(`[data-f="whereX"][data-k="${k}"]`);await g.click(`[data-a="preLv"][data-v="${i%5+1}"]`)}
await g.evaluate(()=>tap('preSave'));await sleep(g,900);ok(log.length===1&&log[0].xOnly,'xOnly gesendet',log);r=await W('/v1/readiness');ok(!r.checkin&&r.xDay&&Object.keys(r.soreX).length===11,'xOnly Worker',r);let s=await rd(g);ok(s.xDay&&!s.checkin,'Satzwerk Stand');
let sm=await W('/v1/today');ok(sm.body===undefined||1,'');const f2=await openF(c2);await f2.evaluate(()=>{const e=document.createElement('button');e.dataset.a='ckOpen';document.body.appendChild(e);e.click();e.remove()});await sleep(f2,400);
ok(await f2.evaluate(()=>/sehr leicht/i.test(document.getElementById('ck-soreX-brust').innerText)),'Formwerk füllt X nicht vor',await f2.evaluate(()=>document.getElementById('ck-soreX-brust').innerText));
await f2.evaluate(()=>{document.getElementById('ck-sore-bizeps').click();document.querySelector('#ckPick [data-v="3"]').click();document.getElementById('ck-soreX-brust').click();document.querySelector('#ckPick [data-v="5"]').click();document.querySelector('[data-a="ckSave"]').click()});await sleep(f2,500);r=await W('/v1/readiness');ok(r.checkin&&r.soreX.brust===5&&r.soreOwn.bizeps===2,'voller Check nach xOnly',r);
// 3) danach in Satzwerk die Fragen wieder öffnen: zeigt es den neuen Formwerk-Wert (5) oder den alten (1)?
await g.evaluate(()=>FormwerkLink.fetchReadiness(true));await sleep(g,400);await g.evaluate(()=>tap('preOpen'));await sleep(g,400);const wx=await g.evaluate(()=>__SATZ.st.sheet.whereX);ok(wx&&wx.brust===5,'Satzwerk zeigt alten Wert statt Formwerk-Änderung',wx);
await g.evaluate(()=>tap('preSave'));await sleep(g,600);r=await W('/v1/readiness');ok(r.soreX.brust===5,'Satzwerk überschreibt neueren Formwerk-Wert',r.soreX.brust);
}
if(part===2){
// A) voller Satz Antworten in Satzwerk → Formwerk; Schmerz, Gefühl, beide Muskelkater
const c=await ctx(),g=await openS(c);await start(g);let q=await g.evaluate(()=>__SATZ.st.sheet&&__SATZ.st.sheet.ask);ok(q&&q.x,'Fragen offen',q);
await g.click('[data-k="feel"][data-v="5"]');await g.click('[data-k="so"][data-v="now"]');await g.click('[data-f="where"][data-k="brust"]');await g.click('[data-a="preLv"][data-v="2"]');await g.click('[data-k="xs"][data-v="yes"]');await g.click('[data-f="whereX"][data-k="brust"]');await g.click('[data-a="preLv"][data-v="5"]');await g.click('[data-k="hurt"][data-v="0"]');await g.evaluate(()=>tap('preSave'));await sleep(g,900);
let r=await W('/v1/readiness');ok(r.checkin&&r.soreOwn.brust===1&&r.sore.brust===3&&r.soreX.brust===5&&r.feel===3,'Antworten bei Formwerk',r);
ok((await rd(g)).sore.brust===3,'heute stark');
// B) in Formwerk danach geändert: Bizeps stark + krank; Satzwerk-Fragen wieder öffnen und nur speichern → darf Formwerk nicht zurücksetzen
await W('/v1/checkin',{method:'POST',body:JSON.stringify({date:day,sore:{bizeps:5},soreX:{waden:2},pain:{schulter:3},feel:1,sick:false})});await g.evaluate(()=>FormwerkLink.fetchReadiness(true));await sleep(g,500);let s=await rd(g);ok(s.sore.bizeps===3&&s.feel===1,'Satzwerk übernimmt Formwerk-Änderung',s);
const nl=log.length;await g.evaluate(()=>tap('preOpen'));await sleep(g,400);const vor=await g.evaluate(()=>{const s=__SATZ.st.sheet;return {where:s.where,x:s.whereX,pain:s.pain,feel:s.feel,ask:s.ask}});await g.evaluate(()=>tap('preSave'));await sleep(g,800);r=await W('/v1/readiness');ok(r.soreOwn.bizeps===3&&r.pain.length===1&&r.feel===1&&r.soreX.waden===2,'Speichern in Satzwerk überschreibt Formwerk',{gesendet:log.slice(nl),r});
// C) ohne Netz: gilt lokal, geht später mit?
X.reset();log.length=0;const c3=await ctx(),h=await openS(c3);await start(h);X.net(false);await h.click('[data-k="xs"][data-v="yes"]');await h.click('[data-f="whereX"][data-k="vorn"]');await h.click('[data-a="preLv"][data-v="4"]');await h.evaluate(()=>tap('preSave'));await sleep(h,800);s=await rd(h);ok(s&&s.sore.vorn===3,'offline lokal gültig',s&&s.sore);X.net(true);
await h.reload();await h.waitForFunction(()=>window.__SATZ&&__SATZ.P());await sleep(h,4200);s=await rd(h);ok(s&&s.sore.vorn===3,'offline nach Neustart gültig');r=await W('/v1/readiness');ok(r.soreX.vorn===4&&!r.checkin,'offline nur X nachgereicht',r);
}
if(part===3){
const full=async(g)=>{await g.click('[data-k="feel"][data-v="3"]');await g.click('[data-k="so"][data-v="now"]');await g.click('[data-f="where"][data-k="lat"]');await g.click('[data-a="preLv"][data-v="3"]');await g.click('[data-k="hurt"][data-v="0"]')};
const pre=g=>g.evaluate(()=>Object.values(__SATZ.P().pre)[0]);const vis=g=>g.evaluate(()=>dispatchEvent(new Event('online')));
// 1 volle Antworten offline → kommen nach
let c=await ctx(),g=await openS(c);await start(g);X.net(false);await full(g);await g.evaluate(()=>tap('preSave'));await sleep(g,500);ok((await rd(g)).sore.lat===2,'offline gilt');let r=await W('/v1/readiness');ok(!r.checkin,'noch nichts dort');X.net(true);await vis(g);await sleep(g,2500);r=await W('/v1/readiness');ok(r.checkin&&r.soreOwn.lat===2,'nachgereicht',r);let p=await pre(g);ok(p.sent&&!p.q&&!p.wait&&p.fw,'Zustand sauber',p);const n0=log.length;await vis(g);await sleep(g,2200);ok(log.length===n0,'nicht doppelt gesendet');
// 2 eigene Antworten danach ändern: geht weiter
await g.evaluate(()=>tap('preOpen'));await sleep(g,300);ok((await g.evaluate(()=>__SATZ.st.sheet.where)).lat===3,'eigene Werte vorausgefüllt');await g.click('[data-f="where"][data-k="lat"]');await g.click('[data-a="preLv"][data-v="5"]');await g.evaluate(()=>tap('preSave'));await sleep(g,800);r=await W('/v1/readiness');ok(r.soreOwn.lat===3,'eigene Änderung kommt an',r.soreOwn);
// 3 eigene Änderung offline, dazwischen Formwerk geändert → Formwerk bleibt
await g.evaluate(()=>tap('preOpen'));await sleep(g,300);X.net(false);await g.click('[data-f="where"][data-k="lat"]');await g.click('[data-a="preLv"][data-v="1"]');await g.evaluate(()=>tap('preSave'));await sleep(g,400);X.net(true);await post({sore:{waden:5},soreX:{},pain:{knie:3}});await vis(g);await sleep(g,2600);r=await W('/v1/readiness');ok(r.soreOwn.waden===3&&r.pain.length===1,'neuerer Formwerk-Stand bleibt',r);ok((await rd(g)).sore.waden===3&&!(await rd(g)).sore.lat,'Satzwerk übernimmt ihn',await rd(g));
// 4 offline beantwortet, dann voller Formwerk-Check, dann wieder da → Formwerk bleibt
await c.close();X.reset();c=await ctx();g=await openS(c);await start(g);X.net(false);await full(g);await g.evaluate(()=>tap('preSave'));X.net(true);await post({sore:{bizeps:4},soreX:{},pain:{schulter:1},feel:1});await vis(g);await sleep(g,2600);r=await W('/v1/readiness');ok(r.soreOwn.bizeps===3&&!r.soreOwn.lat&&r.feel===1,'Formwerk-Check bleibt (2)',r);ok((await rd(g)).sore.bizeps===3,'Satzwerk folgt');
// 5 Fenster offen mit altem Stand, Formwerk-Check kommt dazwischen: Speichern überschreibt nichts; ohne Tippen verschwinden die Fragen
await c.close();X.reset();c=await ctx();g=await openS(c);await start(g);await full(g);await post({sore:{trizeps:5},soreX:{waden:3},pain:{ellbogen:3},feel:1});await g.evaluate(()=>FormwerkLink.fetchReadiness(true));await sleep(g,300);await g.evaluate(()=>tap('preSave'));await sleep(g,700);r=await W('/v1/readiness');ok(r.soreOwn.trizeps===3&&r.pain.length===1&&r.feel===1&&r.soreX.waden===3,'dazwischen: bleibt',r);
await c.close();X.reset();c=await ctx();g=await openS(c);await start(g);ok(await g.$('[data-k="hurt"]'),'Schmerz-Frage da');await post({sore:{trizeps:5},soreX:{waden:3},pain:{},feel:2});await g.evaluate(()=>FormwerkLink.fetchReadiness(true));await sleep(g,400);const s=await g.evaluate(()=>{const s=__SATZ.st.sheet;return s&&{t:s.type,ask:s.ask,x:s.whereX}});ok(s&&(s.t!=='pre'||(!s.ask.pain&&!s.ask.feel&&s.x.waden===3)),'Fragen aktualisiert',s);
}
if(part===4){
const tapF=(f,a)=>f.evaluate(a=>{const e=document.createElement('button');e.dataset.a=a;document.body.appendChild(e);e.click();e.remove()},a);
// Formwerk mit altem Stand, Satzwerk hat inzwischen geantwortet
const c=await ctx(),f=await openF(c);await post({sore:{brust:4},soreX:{waden:2},pain:{knie:3},feel:1});
await tapF(f,'ckOpen');await sleep(f,500);ok(await f.evaluate(()=>/stark/.test(document.getElementById('ck-sore-brust').innerText)&&!document.querySelector('#ckXBox').hidden),'neuer Stand erscheint im Fenster');await f.evaluate(()=>{document.getElementById('ck-sore-bizeps').click();document.querySelector('#ckPick [data-v="2"]').click();document.querySelector('[data-a="ckSave"]').click()});await sleep(f,500);let r=await W('/v1/readiness');ok(r.soreOwn.brust===3&&r.soreOwn.bizeps===1&&r.soreX.waden===2&&r.pain.length===1&&r.feel===1,'nichts verloren',r);
// Eigene Eingabe während des Ladens gewinnt
await post({sore:{brust:1},soreX:{},pain:{}});await f.evaluate(()=>{const e=document.createElement('button');e.dataset.a='ckOpen';document.body.appendChild(e);e.click();e.remove();document.getElementById('ck-sore-brust').click();document.querySelector('#ckPick [data-v="5"]').click()});await sleep(f,500);await tapF(f,'ckSave');await sleep(f,500);r=await W('/v1/readiness');ok(r.soreOwn.brust===3&&!r.pain.length,'eigene Eingabe gilt, Rest neu',r);
// „Alles gut“ mit altem Stand überschreibt nichts; ohne Eintrag geht es
X.reset();const f2=await openF(await ctx());await post({sore:{brust:4},pain:{knie:3}});await tapF(f2,'ckOk');await sleep(f2,600);r=await W('/v1/readiness');ok(r.soreOwn.brust===3&&r.pain.length===1,'Alles gut überschreibt nicht',r);
X.reset();const f3=await openF(await ctx());await tapF(f3,'ckOk');await sleep(f3,600);r=await W('/v1/readiness');ok(r.checkin,'Alles gut eingetragen');
// ohne Netz: Fenster öffnet, Fehlermeldung, nichts verloren
X.net(false);await tapF(f3,'ckOpen');await sleep(f3,300);await tapF(f3,'ckSave');await sleep(f3,800);ok(await f3.evaluate(()=>/Nicht gespeichert/.test(document.querySelector('#toast').innerText)&&!!document.querySelector('#ck-x')),'offline Meldung');
}
console.log((fail?'FEHLER ':'ok ')+'Abgleich Teil '+part+': '+n+' Prüfungen, '+fail+' Fehler');await br.close();srv.close();process.exit(fail?1:0);
