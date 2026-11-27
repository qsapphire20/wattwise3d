import { createState, addWire, step, toggleLink, dev } from '../src/engine.js';
import { LEVELS, api, pvString } from '../src/levels.js';
const run=(st,sec,dt=0.1)=>{for(let i=0;i<sec/dt;i++){step(st,dt); st.level.update&&st.level.update(st);}};
const goals=st=>{const A=api(st);return st.level.goals.map(g=>(g.f(A,st)?'✔':'✘')+' '+g.t).join('\n')};
// L1
let L=LEVELS[0], st=createState(L);
addWire(st,'panel.b1','swLiving.a','2.0'); addWire(st,'swLiving.b','lightLiving.L','2.0'); addWire(st,'lightLiving.N','panel.nbar','2.0');
toggleLink(st,dev(st,'panel'),'b1'); toggleLink(st,dev(st,'swLiving'),'sw'); run(st,1); toggleLink(st,dev(st,'swLiving'),'sw'); run(st,1);
console.log('L1\n'+goals(st), st.safety, st.design.issues);
// L4 overload
L=LEVELS[3]; st=createState(L); ['outRice','outMicro','outKettle'].forEach(o=>dev(st,o).props.appOn=true); run(st,5);
console.log('L4 trip?', dev(st,'panel').props.breakers[0], st.toasts.map(t=>t.msg));
// L6
L=LEVELS[5]; st=createState(L); for(const w of pvString(5)) addWire(st,...w); addWire(st,'pviso.op','inv.pvp','4.0'); addWire(st,'pviso.on','inv.pvn','4.0');
toggleLink(st,dev(st,'pviso'),'pos'); run(st,2);
console.log('L6\n'+goals(st), st.safety, st.R.pv.vin, st.R.inv, st.flows, st.design.issues.map(i=>i.msg));
// reverse test
st=createState(L); for(const w of pvString(5)) addWire(st,...w); addWire(st,'pviso.op','inv.pvn','4.0'); addWire(st,'pviso.on','inv.pvp','4.0'); toggleLink(st,dev(st,'pviso'),'pos'); run(st,1);
console.log('rev', dev(st,'inv').props.damaged, st.toasts.map(t=>t.msg));
// L7 night
L=LEVELS[6]; st=createState(L);
for (const w of [['bat1.p','bat2.n'],['bat2.p','bat3.n'],['bat3.p','bat4.n'],['bat4.p','dcbrk.ip'],['bat1.n','dcbrk.in'],['dcbrk.op','inv.batp'],['dcbrk.on','inv.batn']]) addWire(st,...w,'50');
toggleLink(st,dev(st,'dcbrk'),'pos'); st.speed=60; run(st,1200,0.25);
console.log('L7\n'+goals(st), st.soc.toFixed(2), st.R.bat.voltage, st.safety, st.toasts.slice(-5).map(t=>t.msg));
// L10: 7 panels in series should win the day
L=LEVELS[9]; st=createState(L);
st.wires=st.wires.filter(w=>!/^pv\d/.test(w.a) && !/^pv\d/.test(w.b));
for(const w of pvString(7)) addWire(st,...w);
st.speed=60; for(let i=0;i<1500*4 && !st.mv.dayWin;i++){ step(st,0.25); L.update(st); }
console.log('L10\n'+goals(st), 'grid kWh that day', ((st.mv.prevDayGrid||0)/1000).toFixed(2));
