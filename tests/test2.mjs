import { createState, step } from '../src/engine.js';
import { LEVELS } from '../src/levels.js';
import { pvString } from '../src/levels.js';
for (const n of [4,6,8]) {
let st=createState(LEVELS[9]); 
if(n>4){ st.wires=st.wires.filter(w=>!w.a.startsWith('pv')&&!w.b.startsWith('pv')||w.a.startsWith('pviso')); for(const w of pvString(n)) st.wires.push({id:'x'+Math.random(),a:w[0],b:w[1],g:'4.0'}); }
st.speed=60; let last=0, days=[];
for(let i=0;i<4*24*60/15;i++){ const before=st.stats.dayGridWh; step(st,0.25); if(st.stats.dayGridWh<before) days.push((before/1000).toFixed(2)); }
console.log(n,'panels daily grid kWh',days, 'soc',st.soc.toFixed(2), st.toasts.slice(-3).map(t=>t.msg));
}
