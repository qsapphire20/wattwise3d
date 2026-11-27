import { createState, step, addWire, refresh, toggleLink } from '../src/engine.js';
import { LEVELS } from '../src/levels.js';
const run = (st, n = 20) => { for (let i = 0; i < n; i++) step(st, 0.1); };
let ok = true; const check = (name, cond) => { console.log((cond ? '✔ ' : '✘ ') + name); ok = ok && cond; };
// battery short behind a closed DC breaker -> breaker trips, no wire melts
let st = createState(LEVELS[7]); run(st, 5);
const n0 = st.wires.length; addWire(st, 'dcbrk.op', 'dcbrk.on', '50'); run(st, 5);
check('battery short trips DC breaker', st.devices.find(d => d.id === 'dcbrk').props.tripped === true);
check('no unrelated wire melted', st.wires.length === n0 + 1);
// battery short on the battery side -> the shorting wire melts (not the last unrelated one)
st = createState(LEVELS[7]); run(st, 5); addWire(st, 'bat1.p', 'bat1.n', '50'); run(st, 5);
check('battery-side short melts the shorting wire', !st.wires.some(w => w.a === 'bat1.p' && w.b === 'bat1.n'));
// backfeed detected even when inverter is OFF
st = createState(LEVELS[7 + 0]); st.devices.find(d => d.id === 'meter').props.on = true; st.devices.find(d => d.id === 'inv').props.on = false; refresh(st);
addWire(st, 'meter.L', 'inv.outL', '14'); addWire(st, 'meter.N', 'inv.outN', '14'); run(st, 5);
check('backfeed with inverter off damages it', !!st.devices.find(d => d.id === 'inv').props.damaged);
// DC breaker re-toggle clears tripped flag
st = createState(LEVELS[7]); const b = st.devices.find(d => d.id === 'dcbrk'); b.props.on = false; b.props.tripped = true; toggleLink(st, b, 'pos');
check('toggling DC breaker clears trip flag', b.props.on && !b.props.tripped);
// partial isolator: a second string bypassing the isolator must still warn
st = createState(LEVELS[9]);
for (const w of [['pv5.n', 'pv6.p'], ['pv6.n', 'pv7.p'], ['pv7.n', 'pv8.p']]) addWire(st, ...w, '4.0');
addWire(st, 'pv8.n', 'inv.pvn', '4.0'); addWire(st, 'pv5.p', 'inv.pvp', '4.0'); run(st, 3);
check('isolator bypass is flagged', st.design.issues.some(i => i.msg.includes('No PV DC isolator')));
// clipping uses inverter current limit, not scaled by cloud
st = createState(LEVELS[9]); st.time = 12 * 60; st.weather = 'cloudy'; refresh(st);
check('cloudy output not over-clipped', st.R.inv.pvP > 0 && Math.abs(st.R.inv.pvP - Math.min(6500, st.R.pv.flow * 13.2 * st.R.irr * st.R.pv.vmp * 0.92)) < 1);
console.log(ok ? '✅ review fixes verified' : '❌ some checks failed');
