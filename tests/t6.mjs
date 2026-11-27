import { createState, step } from '../src/engine.js';
import { LEVELS, pvString, api } from '../src/levels.js';
for (const n of [4,7,8]) {
 const L=LEVELS[9]; const st=createState(L);
 st.wires=st.wires.filter(w=>!(w.a.startsWith('pv')&&!w.a.startsWith('pviso'))&&!(w.b.startsWith('pv')&&!w.b.startsWith('pviso')));
 for(const w of pvString(n)) st.wires.push({id:'x'+Math.random(),a:w[0],b:w[1],g:'4.0'});
 st.speed=60; for(let i=0;i<1500*4;i++){ step(st,0.25); L.update(st); if(st.mv.dayWin) break; }
 const A=api(st); console.log(n, 'win',!!st.mv.dayWin, 'days',st.mv.dayCount, 'lastday', ((st.mv.prevDayGrid||0)/1000).toFixed(2), L.goals.map(g=>g.f(A,st)), st.toasts.map(t=>t.msg).slice(-2));
}
