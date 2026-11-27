import { createState, step, addWire, refresh } from '../src/engine.js';
import { makeJob, JOB_KINDS, makeExam } from '../src/jobs.js';
import { api, LEVELS } from '../src/levels.js';
import { makeHome, careerDefaults } from '../src/meta.js';
const run = (st, n = 30) => { for (let i = 0; i < n; i++) { step(st, 0.1); st.level.update && st.level.update(st); } };
const goals = st => { const A = api(st); return st.level.goals.map(g => { try { return !!g.f(A, st); } catch (e) { return 'ERR ' + e.message; } }); };
let bad = 0;
for (const k of JOB_KINDS) for (const tier of [0, 2, 4]) for (const seed of [1, 2, 3]) {
  const L = makeJob({ type: k, seed: seed * 1000 + tier, tier });
  const st = createState(L); if (L.looseIdx) for (const i of L.looseIdx) if (st.wires[i]) st.wires[i].loose = true;
  run(st);
  const g = goals(st);
  const errs = g.filter(x => typeof x === 'string');
  const allDone = g.every(x => x === true);
  const probs = st.design.issues.filter(i => i.lvl !== 'info').length + st.R.issues.filter(i => i.lvl === 'error').length + st.wires.filter(w => w.loose).length;
  if (errs.length || (allDone && !L.inspect) || (L.inspect && probs === 0)) { bad++; console.log('PROBLEM', k, tier, seed, g, 'probs', probs, st.design.issues.map(i => i.msg).slice(0, 3)); }
  if (seed === 1 && tier === 0) console.log(k.padEnd(7), L.title.padEnd(36), 'pay', L.pay, 'goals', JSON.stringify(g), 'probs', probs, 'safety', st.safety);
}
for (const e of [1, 2, 3]) { const L = makeExam(e); const st = createState(L); run(st); console.log('exam', e, JSON.stringify(goals(st))); }
const c = careerDefaults({ money: 0, owned: ['kit'], stars: {} }); c.home.inv = true; c.home.pv = 6; c.home.bat = 4; c.home.spd = true;
const H = makeHome(c); const sh = createState(H); run(sh); console.log('home devices', sh.devices.length, 'wires', sh.wires.length, 'loads running', [...sh.R.loads.values()].filter(l => l.src).length);
// dead: restore full wiring should solve
const D = makeJob({ type: 'dead', seed: 5, tier: 0 }); const sd = createState(D); run(sd); console.log('dead before', goals(sd));
const full = makeJob({ type: 'outlet', seed: 1, tier: 0 }).prewire; for (const w of full) if (!sd.wires.some(x => x.a === w[0] && x.b === w[1])) addWire(sd, w[0], w[1], w[2]); run(sd, 40); console.log('dead after restore', goals(sd));
// storm: repair panels + re-add cut wire
const S = makeJob({ type: 'storm', seed: 7, tier: 0 }); const ss = createState(S); ss.devices.filter(d => d.props.broken).forEach(d => d.props.broken = false);
for (let i = 1; i < 6; i++) if (!ss.wires.some(w => w.a === `pv${i}.p`)) addWire(ss, `pv${i}.p`, `pv${i + 1}.n`, '4.0');
if (!ss.wires.some(w => w.a === 'pv1.n')) addWire(ss, 'pv1.n', 'pviso.in', '4.0'); if (!ss.wires.some(w => w.a === 'pv6.p')) addWire(ss, 'pv6.p', 'pviso.ip', '4.0');
ss.devices.find(d => d.id === 'pviso').props.on = true; refresh(ss); run(ss); console.log('storm after fix', goals(ss));
console.log(bad ? `❌ ${bad} problems` : '✅ all job types OK');
