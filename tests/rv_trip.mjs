import { createState, step, refresh } from '../src/engine.js';
import { makeJob } from '../src/jobs.js';
import { api } from '../src/levels.js';
const L = makeJob({ type:'trip', seed: 1, tier: 0 }); const st = createState(L);
for (const d of st.devices) if (d.type==='outlet') d.props.appOn = true;
st.devices.find(d=>d.id==='panel').props.breakers[2].rating = 30; refresh(st);
for (let i=0;i<100;i++) step(st,0.1);
const A = api(st); console.log(L.goals.map(g=>g.f(A,st)), A.maxRatio().toFixed(2), st.design.issues.map(i=>i.msg));
