global.window = global; require('/home/user/Trainingsapp-/exercises.js'); require('/home/user/Trainingsapp-/figures.js');
const F = window.FIG, D = window.EXDB; const N = +process.argv[2] || 5;
const out = {};
for (const ex of D.list) {
  try {
    const r = F._resolve(ex); const K = r.k; const frames = (r.pp ? F._frames(K, r.pp) : K.length > 2 ? [...Array(K.length).keys()].map(i => F._frames([K[i], K[i]], 1)[0]) : F._frames(K, N));
    out[ex.id] = { name: ex.name, fr: !!K[0].fr, n: K.length, frames, props: (r.p || r.props || []).filter(p => p && p.k !== 'none'), prim: ex.prim || [], sec: ex.sec || ex.syn || [] };
  } catch (e) { out[ex.id] = { err: String(e).slice(0, 100) }; }
}
require('fs').writeFileSync(process.argv[3] || '/tmp/claude-0/s/195161051944/scratchpad/ex3d/ex.json', JSON.stringify(out));
console.log(Object.keys(out).length, Object.values(out).filter(o => o.err).length, 'Fehler');
const k = out['bench'] || out[Object.keys(out)[0]]; console.log(JSON.stringify(k).slice(0, 900));
