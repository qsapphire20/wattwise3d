import { createState, step } from '../src/engine.js';
import { makeJob } from '../src/jobs.js';
import { api } from '../src/levels.js';
let tot=0, mism=0, zeroProb=0; const ex=[];
for (let tier=0; tier<5; tier++) for (let seed=1; seed<=400; seed++) {
  const L = makeJob({ type:'fixit', seed, tier }); tot++;
  const declared = +L.brief.match(/There are (\d+)/)[1];
  const st = createState(L); for (const i of L.looseIdx) if (st.wires[i]) st.wires[i].loose = true;
  const looseWanted = L.looseIdx.length, looseGot = st.wires.filter(w=>w.loose).length;
  // distinct problem kinds
  const kinds = new Set(st.design.issues.filter(i=>i.lvl!=='info').map(i=>i.msg.slice(0,25)));
  const eff = kinds.size + looseGot;
  if (eff < declared) { mism++; if (ex.length<5) ex.push({seed,tier,declared,looseWanted,looseGot,kinds:[...kinds]}); }
  if (eff===0) zeroProb++;
}
console.log({tot, mism, zeroProb}); console.log(JSON.stringify(ex,null,1));
