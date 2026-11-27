// ===== Levels: easiest → hardest =====
import { buildNets, linksOf, loadPower } from './sim.js';

const PI2 = Math.PI / 2;
// world positions of every device in the house
export const CAT = {
  meter: { type: 'meter', pos: [-8.2, 1.5, 1.2], rot: 0 },
  rod: { type: 'rod', pos: [-7.2, 0, 2.6], rot: 0 },
  panel: { type: 'panel', pos: [-4.6, 1.6, -3.9], rot: 0 },
  inv: { type: 'inverter', pos: [-2.5, 1.8, -3.88], rot: 0 },
  pviso: { type: 'pviso', pos: [-1.05, 2.15, -3.9], rot: 0 },
  dcbrk: { type: 'dcbrk', pos: [-1.05, 1.05, -3.9], rot: 0 },
  lightLiving: { type: 'light', pos: [-2.8, 2.7, 1.6], rot: 0, label: 'Living Light' },
  swLiving: { type: 'switch', pos: [-5.94, 1.3, 0.2], rot: PI2, label: 'Living Switch' },
  outTV: { type: 'outlet', pos: [-5.94, 0.4, 1.5], rot: PI2, label: 'Outlet TV' },
  outFan: { type: 'outlet', pos: [-5.94, 0.4, 3.2], rot: PI2, label: 'Outlet Fan' },
  outAC1: { type: 'outlet', pos: [-5.94, 2.15, 2.4], rot: PI2, label: 'Aircon Outlet' },
  outRef: { type: 'outlet', pos: [1.8, 0.45, -3.92], rot: 0, label: 'Outlet Ref' },
  outRice: { type: 'outlet', pos: [3.2, 1.15, -3.92], rot: 0, label: 'Counter Outlet 1' },
  outMicro: { type: 'outlet', pos: [4.4, 1.15, -3.92], rot: 0, label: 'Counter Outlet 2' },
  outKettle: { type: 'outlet', pos: [5.5, 1.15, -3.92], rot: 0, label: 'Counter Outlet 3' },
  lightKitchen: { type: 'light', pos: [3.6, 2.7, -2.0], rot: 0, label: 'Kitchen Light' },
  swKitchen: { type: 'switch', pos: [1.06, 1.3, -0.6], rot: PI2, label: 'Kitchen Switch' },
  lightBed: { type: 'light', pos: [3.6, 2.7, 2.1], rot: 0, label: 'Bedroom Light' },
  swBed: { type: 'switch', pos: [1.5, 1.3, 0.06], rot: 0, label: 'Bedroom Switch' },
  outAC2: { type: 'outlet', pos: [4.6, 2.15, 0.06], rot: 0, label: 'Bedroom Aircon Outlet' },
  outHeater: { type: 'outlet', pos: [2.5, 1.5, 0.06], rot: 0, label: 'Heater Outlet' },
  outBed: { type: 'outlet', pos: [5.6, 0.4, 0.06], rot: 0, label: 'Bedside Outlet' },
  spd: { type: 'spd', pos: [-3.68, 2.2, -3.9], rot: 0, label: 'Surge Protector' },
};
for (let i = 0; i < 8; i++) CAT['bat' + (i + 1)] = { type: 'bat', pos: [-3.75 + (i % 4) * 0.62, 0, i < 4 ? -3.35 : -2.7], rot: 0, label: 'Battery ' + (i + 1) };
for (let i = 0; i < 12; i++) { const r = Math.floor(i / 6), c = i % 6; const z = -1.9 + r * 2.1; CAT['pv' + (i + 1)] = { type: 'pv', pos: [7.25 + c * 1.22, 3.0 - 0.2 * z + 0.12, z], rot: 0, label: 'Panel ' + (i + 1) }; }

export const D = (id, props) => ({ id, type: CAT[id].type, props: props || {} });
export const brk = (arr) => ({ breakers: arr.map(x => (typeof x === 'number' ? { on: false, rating: x } : x)) });

export const SERVICE = [['meter.L', 'panel.inL', '14'], ['meter.N', 'panel.nbar', '14'], ['panel.pebar', 'rod.PE', '8.0']];
export const outletWires = (cb, ids, g = '3.5') => ids.flatMap(o => [[`panel.${cb}`, `${o}.L`, g], [`${o}.N`, 'panel.nbar', g], [`${o}.PE`, 'panel.pebar', g]]);
export const lightWires = (cb, sw, lt) => [[`panel.${cb}`, `${sw}.a`, '2.0'], [`${sw}.b`, `${lt}.L`, '2.0'], [`${lt}.N`, 'panel.nbar', '2.0']];
export const pvString = (n, start = 1) => { const w = [[`pv${start}.n`, 'pviso.in', '4.0']]; for (let i = start; i < start + n - 1; i++) w.push([`pv${i}.p`, `pv${i + 1}.n`, '4.0']); w.push([`pv${start + n - 1}.p`, 'pviso.ip', '4.0']); return w; };
export const PVOUT = [['pviso.op', 'inv.pvp', '4.0'], ['pviso.on', 'inv.pvn', '4.0']];
export const BATT = [['bat1.p', 'bat2.n', '50'], ['bat2.p', 'bat3.n', '50'], ['bat3.p', 'bat4.n', '50'], ['bat4.p', 'dcbrk.ip', '50'], ['bat1.n', 'dcbrk.in', '50'], ['dcbrk.op', 'inv.batp', '50'], ['dcbrk.on', 'inv.batn', '50']];
export const INVGRID = [['meter.L', 'inv.inL', '14'], ['meter.N', 'inv.inN', '14'], ['inv.outL', 'panel.inL', '14'], ['inv.outN', 'panel.nbar', '14'], ['panel.pebar', 'rod.PE', '8.0'], ['inv.pe', 'panel.pebar', '8.0']];

// ---------- goal helper API ----------
export function api(st) {
  const R = st.R;
  const ld = id => R.loads.get(id) || {};
  const A = {
    powered: id => !!ld(id).src,
    running: id => !!ld(id).src && ld(id).p > 0,
    src: id => ld(id).src,
    conn: (a, b) => R.uf.find(a) === R.uf.find(b),
    connAll: (a, b) => { const u = A._ua || (A._ua = buildNets(st, { closeAll: true })); return u.find(a) === u.find(b); },
    issueAt: (id, txt) => st.design.issues.concat(R.issues).some(i => i.at === id && (!txt || i.msg.includes(txt))),
    issueAny: txt => st.design.issues.concat(R.issues).some(i => i.msg.includes(txt)),
    noWarnings: () => !st.design.issues.some(i => i.lvl === 'warn') && !R.issues.some(i => i.lvl === 'error'),
    grounded: id => st.devices.filter(d => d.type === 'rod').some(r => A.connAll(id, r.id + '.PE')),
    wired: id => { const b = st.design.breakerDeps; return b.some(x => x.set.has(id)); },
    dedicated: id => st.design.breakerDeps.some(x => x.l.key !== 'main' && x.set.has(id) && x.set.size === 1),
    breakerOf: id => { const c = st.design.breakerDeps.filter(x => x.l.key !== 'main' && x.set.has(id)); return c.length ? c[0] : null; },
    maxRatio: () => { let m = 0; if (!st.currents) return 0; for (const d of st.devices) for (const l of linksOf(d)) { if (!l.rating || !l.ac || !l.closed) continue; const I = st.currents.links.get(d.id + ':' + l.key) || 0; m = Math.max(m, I / l.rating); } return m; },
    appRunning: (id, app) => { const d = st.devices.find(x => x.id === id); return !!d && d.props.app === app && A.running(id); },
    anyAppRunning: app => st.devices.some(d => d.type === 'outlet' && d.props.app === app && A.running(d.id)),
    allRunning: ids => ids.every(i => A.running(i)),
    pvKW: () => R.pv && R.pv.flow > 0 && R.pv.len * 41.6 >= 120 && R.pv.len * 41.6 <= 450 ? R.pv.flow * R.pv.len * 0.55 : 0,
    h: () => (st.time / 60) % 24,
    zaps: () => st.mv.zaps || 0,
  };
  return A;
}


export const LEVELS = [
  {
    id: 1, pay: 2500, needs: [], title: 'Light It Up', diff: 'Very Easy', icon: '💡',
    brief: 'Your first job! The house already has power at the breaker panel. Wire ONE ceiling light with a switch.\n\n1. Click CB1 OUT → click switch terminal 1.\n2. Switch terminal 2 → Light Line.\n3. Light Neutral → Neutral bar.\n4. Turn CB1 ON, then click the switch.',
    devices: [D('meter'), D('rod'), D('panel', brk([15, 15])), D('swLiving'), D('lightLiving')],
    prewire: SERVICE, gauge: '2.0', cam: 'panel',
    goals: [
      { t: 'Light is wired (Line → switch → light → Neutral)', f: A => A.wired('lightLiving') },
      { t: 'Switch cuts the LINE wire (not neutral)', f: A => A.wired('lightLiving') && !A.issueAt('swLiving', 'NEUTRAL') },
      { t: 'Light is ON 💡', f: (A, st) => !!st.mv.on1, latch: true },
      { t: 'Turn it OFF with the switch', f: (A, st) => st.mv.offAfterOn, latch: true },
    ],
    update: (st) => { const A = api(st); if (A.running('lightLiving')) st.mv.on1 = true; else if (st.mv.on1 && !st.devices.find(d => d.id === 'swLiving').props.on) st.mv.offAfterOn = true; },
    tips: ['Wires: brown = Line (L, live), blue = Neutral (N), green = Ground (PE).', 'Always wire with the breaker OFF. You lose safety points if you touch a live wire!', 'Click a wire to delete it.'],
  },
  {
    id: 2, pay: 4000, needs: ['cutter'], title: 'Service Entrance', diff: 'Easy', icon: '🏠',
    brief: 'Bring power from the utility meter into the house. The light circuit is done.\n\nThe meter disconnect is OFF (safe). Wire it, then turn it ON.\n\nMain breaker is 60A, so the service wire must be thick (14 mm²). Ground the panel to the ground rod.',
    devices: [D('meter', { on: false }), D('rod'), D('panel', brk([{ on: true, rating: 15 }, 20])), D('swLiving', { on: true }), D('lightLiving')],
    prewire: lightWires('b1', 'swLiving', 'lightLiving'), gauge: '14', cam: 'yard',
    goals: [
      { t: 'Meter Line → MAIN breaker IN', f: A => A.connAll('meter.L', 'panel.inL') },
      { t: 'Meter Neutral → Neutral bar', f: A => A.connAll('meter.N', 'panel.nbar') },
      { t: 'Panel ground bar → Ground rod', f: A => A.grounded('panel.pebar') },
      { t: 'Service wire is thick enough (no wire warnings)', f: A => A.connAll('meter.L', 'panel.inL') && !A.issueAny('too small') },
      { t: 'Meter ON — the light works!', f: A => A.running('lightLiving') },
    ],
    tips: ['The meter is the utility side. Never wire it while it\'s ON.', 'Wire size must match the breaker. 60A needs 14 mm² in this game.'],
  },
  {
    id: 3, pay: 3500, needs: [], title: 'Outlets & Grounding', diff: 'Easy', icon: '🔌',
    brief: 'Add two outlets in the living room on CB1 (20A). Use 3.5 mm² wire.\n\nEach outlet needs 3 wires: Line, Neutral, and Ground (PE → ground bar).\n\nThen plug in the TV and the electric fan (click an outlet) and turn them ON.',
    devices: [D('meter'), D('rod'), D('panel', brk([20, 20])), D('outTV'), D('outFan')],
    prewire: SERVICE, gauge: '3.5', cam: 'living',
    goals: [
      { t: 'Both outlets have power', f: A => A.wired('outTV') && A.wired('outFan') },
      { t: 'Both outlets are grounded', f: A => A.grounded('outTV.PE') && A.grounded('outFan.PE') },
      { t: 'Correct polarity (L to brass, N to silver)', f: A => A.wired('outTV') && !A.issueAny('swapped') },
      { t: '📺 TV plugged in and running', f: A => A.appRunning('outTV', 'tv') || A.appRunning('outFan', 'tv') },
      { t: '🌀 Fan plugged in and running', f: A => A.appRunning('outFan', 'fan') || A.appRunning('outTV', 'fan') },
    ],
    tips: ['Ground wire saves lives: if a metal case gets live, the breaker trips instead of you.'],
  },
  {
    id: 4, pay: 4500, needs: [], title: 'Kitchen Overload', diff: 'Medium', icon: '🍚',
    brief: 'The kitchen was wired by a "cheap" electrician: ALL 4 kitchen outlets are on CB1 (15A).\n\nRef + rice cooker + microwave + kettle = too many watts! Turn them all on and watch.\n\nFix it: move some outlets to CB2/CB3 (20A) so no breaker runs over 80%. (Raising CB1 alone is not enough!)',
    devices: [D('meter'), D('rod'), D('panel', brk([{ on: true, rating: 15 }, 20, 20])),
      D('outRef', { app: 'ref', appOn: true }), D('outRice', { app: 'rice' }), D('outMicro', { app: 'micro' }), D('outKettle', { app: 'kettle' })],
    prewire: [...SERVICE, ...outletWires('b1', ['outRef', 'outRice', 'outMicro', 'outKettle'])], gauge: '3.5', cam: 'kitchen',
    goals: [
      { t: 'Ref, rice cooker, microwave and kettle ALL running together', f: A => ['outRef', 'outRice', 'outMicro', 'outKettle'].every(o => A.running(o)) },
      { t: 'No breaker over 80% load', f: A => ['outRef', 'outRice', 'outMicro', 'outKettle'].every(o => A.running(o)) && A.maxRatio() <= 0.8 },
      { t: 'All outlets still grounded', f: A => ['outRef', 'outRice', 'outMicro', 'outKettle'].every(o => A.grounded(o + '.PE')) },
    ],
    tips: ['Amps = Watts ÷ 230V. Kettle 1800W ≈ 7.8A.', 'Rule of thumb: keep a circuit under 80% of its breaker.', 'Turn the breaker OFF before moving wires!'],
  },
  {
    id: 5, pay: 6000, needs: [], title: 'Aircon & Heater Circuits', diff: 'Medium', icon: '❄️',
    brief: 'Big loads need their OWN circuit (dedicated).\n\nWire the bedroom aircon (2HP, 1800W) and the shower heater (4500W ≈ 20A).\n\nPick the right breaker size (click the panel to change ratings) and the right wire. Run both at the same time.',
    devices: [D('meter'), D('rod'), D('panel', brk([20, 20, 20, 20])), D('outAC2', { app: 'ac2' }), D('outHeater', { app: 'heater' })],
    prewire: SERVICE, gauge: '3.5', cam: 'bedroom',
    goals: [
      { t: 'Aircon on its own breaker', f: A => A.dedicated('outAC2') },
      { t: 'Heater on its own breaker', f: A => A.dedicated('outHeater') },
      { t: 'Both grounded', f: A => A.grounded('outAC2.PE') && A.grounded('outHeater.PE') },
      { t: 'Both running, no breaker over 80%', f: A => A.running('outAC2') && A.running('outHeater') && A.maxRatio() <= 0.8 },
      { t: 'No wire-size warnings', f: A => A.wired('outHeater') && !A.issueAny('too small') },
    ],
    tips: ['Heater 4500W ÷ 230V = 19.6A. 80% of 20A is only 16A — go bigger.', '30A breaker needs at least 3.5 mm² wire here.'],
  },
  {
    id: 6, pay: 12000, needs: ['mc4', 'ladder'], title: 'First Solar String', diff: 'Medium', icon: '☀️',
    brief: 'Off-grid! No utility here. The inverter already feeds the house.\n\nWire the solar panels in SERIES: panel 1 (+) → panel 2 (−) → ...\nThen string ends → PV ISOLATOR IN, isolator OUT → inverter PV+ / PV−.\n\nThe inverter needs 120–450V. One panel is only ~42V!\nKeep the isolator OFF while wiring. Watch polarity — reverse = BOOM.',
    devices: [D('rod'), D('panel', brk([{ on: true, rating: 20 }])), D('inv'), D('pviso'), ...[1, 2, 3, 4, 5, 6].map(i => D('pv' + i)),
      D('outFan', { app: 'fan', appOn: true }), D('outTV', { app: 'tv', appOn: true })],
    prewire: [['inv.outL', 'panel.inL', '14'], ['inv.outN', 'panel.nbar', '14'], ['panel.pebar', 'rod.PE', '8.0'], ['inv.pe', 'panel.pebar', '8.0'], ...outletWires('b1', ['outFan', 'outTV'])],
    gridOn: false, startTime: 9 * 60, gauge: '4.0', cam: 'solar',
    goals: [
      { t: 'Strings reach inverter voltage (120–450V)', f: A => A.pvKW() > 0 },
      { t: 'Array is at least 2.2 kW (4+ panels)', f: A => A.pvKW() >= 2.19 },
      { t: 'PV isolator is between panels and inverter', f: A => A.pvKW() > 0 && !A.issueAny('No PV DC isolator') },
      { t: 'Fan and TV run on pure sunlight', f: A => A.running('outFan') && A.running('outTV') && A.src('outFan') === 'inv' },
    ],
    tips: ['Series adds VOLTAGE. Parallel adds CURRENT.', 'Use the 📟 multimeter to check string voltage before connecting.', 'Panels make voltage any time the sun is up — DC is always live in daylight!'],
  },
  {
    id: 7, pay: 15000, needs: ['cutter'], title: 'Battery Bank — Survive the Night', diff: 'Hard', icon: '🔋',
    brief: 'Solar is done. Now add batteries so the house runs at night.\n\nThe inverter is 48V. Each battery is 12.8V. Wire 4 in SERIES (+ to −).\nBank → BATTERY DC BREAKER → inverter BAT+ / BAT−.\nBattery current is ~100A: use 50 mm² cable!\n\nGoal: keep the ref and living light on from 6PM to 6AM.',
    devices: [D('rod'), D('panel', brk([{ on: true, rating: 20 }, { on: true, rating: 15 }])), D('inv'), D('pviso', { on: true }), D('dcbrk'), ...[1, 2, 3, 4, 5, 6].map(i => D('pv' + i)),
      ...[1, 2, 3, 4].map(i => D('bat' + i)), D('outRef', { app: 'ref', appOn: true }), D('swLiving', { on: true }), D('lightLiving')],
    prewire: [['inv.outL', 'panel.inL', '14'], ['inv.outN', 'panel.nbar', '14'], ['panel.pebar', 'rod.PE', '8.0'], ['inv.pe', 'panel.pebar', '8.0'], ...outletWires('b1', ['outRef']), ...lightWires('b2', 'swLiving', 'lightLiving'), ...pvString(5), ...PVOUT],
    gridOn: false, startTime: 14 * 60, soc: 0.45, gauge: '50', cam: 'utility',
    goals: [
      { t: 'Battery bank is 48V (4 in series)', f: (A, st) => st.R.bat && st.R.bat.ok },
      { t: 'DC breaker between battery and inverter', f: (A, st) => st.R.bat && st.R.bat.flow > 0 && !A.issueAny('No DC breaker') },
      { t: 'Battery cables are thick enough', f: (A, st) => st.R.bat && st.R.bat.flow > 0 && !A.issueAny('too small') },
      { t: 'Ref + light stayed ON all night (6PM → 6AM)', f: (A, st) => st.mv.nightOk, latch: true },
    ],
    update: nightTracker(['outRef', 'lightLiving']),
    tips: ['Press ⏩ to speed up time once everything is wired.', 'Battery % shows at the bottom.'],
  },
  {
    id: 8, pay: 22000, needs: ['cutter'], title: 'Brownout Proof (Hybrid)', diff: 'Hard', icon: '⚡',
    brief: 'Hybrid system: grid + solar + battery. Solar and battery are done.\n\nWire the GRID into the inverter AC IN, and the inverter AC OUT into the main breaker.\nNEVER connect the grid directly to the panel and the inverter output together — that is BACKFEED and the inverter explodes.\n\nA brownout hits at 7PM. Keep the ref, TV and light on!',
    devices: [D('meter', { on: false }), D('rod'), D('panel', brk([{ on: true, rating: 20 }, { on: true, rating: 15 }])), D('inv'), D('pviso', { on: true }), D('dcbrk', { on: true }), ...[1, 2, 3, 4, 5, 6].map(i => D('pv' + i)), ...[1, 2, 3, 4].map(i => D('bat' + i)),
      D('outRef', { app: 'ref', appOn: true }), D('outTV', { app: 'tv', appOn: true }), D('swLiving', { on: true }), D('lightLiving')],
    prewire: [...outletWires('b1', ['outRef', 'outTV']), ...lightWires('b2', 'swLiving', 'lightLiving'), ...pvString(6), ...PVOUT, ...BATT],
    startTime: 17 * 60, soc: 0.55, gauge: '14', cam: 'utility', meterOff: true,
    schedule: (st, h) => { const want = !(h >= 19 && h < 21); if (st.gridOn !== want) { st.gridOn = want; st.toasts.push({ msg: want ? '🔌 Grid power is back.' : '🌑 BROWNOUT! The grid is down.', kind: 'info', t: performance.now() }); } },
    goals: [
      { t: 'Grid → inverter AC IN (L and N)', f: (A, st) => A.connAll('meter.L', 'inv.inL') && A.connAll('meter.N', 'inv.inN') },
      { t: 'Inverter AC OUT → main breaker + N bar', f: A => A.connAll('inv.outL', 'panel.inL') && A.connAll('inv.outN', 'panel.nbar') },
      { t: 'Everything grounded (panel + inverter)', f: A => A.grounded('panel.pebar') && A.grounded('inv.pe') },
      { t: 'Survived the brownout (7PM–9PM) with ref, TV, light ON', f: (A, st) => st.mv.brownOk, latch: true },
    ],
    update: (st) => { const A = api(st); const h = A.h(); const all = ['outRef', 'outTV', 'lightLiving'].every(x => A.running(x)); if (h >= 19 && h < 21) { st.mv.inB = true; if (!all) st.mv.bFail = true; } if (h >= 21 && st.mv.inB) { if (!st.mv.bFail) st.mv.brownOk = true; st.mv.inB = false; st.mv.bFail = false; } },
    tips: ['Grid feeds the inverter; the inverter feeds the house. Like a UPS.', 'Meter disconnect is OFF. Turn it ON after wiring.'],
  },
  {
    id: 9, pay: 40000, needs: ['cutter', 'mc4', 'ladder'], title: 'Full House Install', diff: 'Very Hard', icon: '🏗️',
    brief: 'Empty house. You do EVERYTHING:\n• Grid → inverter → panel\n• 6 panels in series → isolator → inverter\n• 4 batteries 48V → DC breaker → inverter\n• Lights with switches in living room, kitchen, bedroom\n• Outlets: ref, TV, rice cooker, bedroom aircon\n• Ground everything\n\nPass inspection with ZERO warnings and everything running.',
    devices: [D('meter', { on: false }), D('rod'), D('panel', brk([15, 20, 20, 20, 30, 20])), D('inv'), D('pviso'), D('dcbrk'), ...[1, 2, 3, 4, 5, 6].map(i => D('pv' + i)), ...[1, 2, 3, 4].map(i => D('bat' + i)),
      D('lightLiving'), D('swLiving'), D('lightKitchen'), D('swKitchen'), D('lightBed'), D('swBed'),
      D('outRef', { app: 'ref' }), D('outTV', { app: 'tv' }), D('outRice', { app: 'rice' }), D('outAC2', { app: 'ac2' })],
    prewire: [], startTime: 10 * 60, soc: 0.6, gauge: '2.0', cam: 'house',
    goals: [
      { t: 'Grid → inverter → panel (hybrid)', f: A => A.connAll('meter.L', 'inv.inL') && A.connAll('inv.outL', 'panel.inL') },
      { t: 'Solar producing (6 panels)', f: A => A.pvKW() >= 3.29 },
      { t: '48V battery connected via DC breaker', f: (A, st) => st.R.bat && st.R.bat.ok && !A.issueAny('No DC breaker') },
      { t: 'All 3 lights ON', f: A => ['lightLiving', 'lightKitchen', 'lightBed'].every(x => A.running(x)) },
      { t: 'Ref, TV, rice cooker, aircon running', f: A => ['outRef', 'outTV', 'outRice', 'outAC2'].every(x => A.running(x)) },
      { t: 'Aircon on a dedicated circuit', f: A => A.dedicated('outAC2') },
      { t: 'Inspection: ZERO warnings', f: A => A.noWarnings() && A.wired('outRef') },
    ],
    tips: ['Plan your breakers: CB1 lights (15A, 2.0mm²), CB2–3 outlets (20A, 3.5mm²), CB4 aircon.', 'Do one system at a time. Pause time while you work.'],
  },
  {
    id: 10, pay: 30000, needs: ['mc4', 'ladder'], title: 'Zero Bill Day', diff: 'Expert', icon: '💰',
    brief: 'The house is fully wired, but with only 4 panels (2.2 kW) the bill is high.\n\nThe family uses: ref 24h, aircon 1PM–5PM, rice cooker morning & evening, TV + lights at night.\n\nAdd more panels (up to 12). Goal: a full day (midnight to midnight) with LESS than 1 kWh from the grid.\n\nCareful: too many in series = overvoltage BOOM (max 500V). Too many parallel = clipping.',
    devices: [D('meter'), D('rod'), D('panel', brk([{ on: true, rating: 15 }, { on: true, rating: 20 }, { on: true, rating: 20 }, { on: true, rating: 20 }])), D('inv'), D('pviso', { on: true }), D('dcbrk', { on: true }),
      ...Array.from({ length: 12 }, (_, i) => D('pv' + (i + 1))), ...[1, 2, 3, 4].map(i => D('bat' + i)),
      D('lightLiving'), D('swLiving', { on: true }), D('lightKitchen'), D('swKitchen', { on: true }), D('lightBed'), D('swBed', { on: true }),
      D('outRef', { app: 'ref', appOn: true }), D('outTV', { app: 'tv' }), D('outRice', { app: 'rice' }), D('outAC2', { app: 'ac2' })],
    prewire: [...INVGRID, ...pvString(4), ...PVOUT, ...BATT, ...lightWires('b1', 'swLiving', 'lightLiving'), ...lightWires('b1', 'swKitchen', 'lightKitchen'), ...lightWires('b1', 'swBed', 'lightBed'),
      ...outletWires('b2', ['outRef', 'outTV']), ...outletWires('b3', ['outRice']), ...outletWires('b4', ['outAC2'])],
    startTime: 0, soc: 0.4, gauge: '4.0', cam: 'solar', speed: 1,
    schedule: (st, h) => {
      const set = (id, on) => { const d = st.devices.find(x => x.id === id); if (d && d.props.appOn !== on) d.props.appOn = on; };
      set('outAC2', h >= 13 && h < 17); set('outRice', (h >= 6 && h < 7) || (h >= 17 && h < 18)); set('outTV', h >= 19 && h < 23); set('outRef', true);
      for (const s of ['swLiving', 'swKitchen', 'swBed']) { const d = st.devices.find(x => x.id === s); const on = h >= 18 && h < 23; if (d.props.on !== on) d.props.on = on; }
    },
    goals: [
      { t: 'Full day finished (midnight → midnight)', f: (A, st) => st.mv.dayDone, latch: true },
      { t: 'Solar array is at least 3.8 kW (7+ panels)', f: A => A.pvKW() >= 3.8 },
      { t: 'Grid used that day < 1.0 kWh', f: (A, st) => st.mv.dayWin, latch: true },
    ],
    update: (st) => { const c = st.mv.dayCount || 0; if (c > (st.mv.dayHandled || 0)) { st.mv.dayHandled = c; const kwh = (st.mv.prevDayGrid || 0) / 1000; if (kwh < 1) { st.mv.dayDone = true; st.mv.dayWin = true; } else { st.mv.dayDone = true; st.toasts.push({ msg: `🌙 Day over: ${kwh.toFixed(2)} kWh from the grid. Not yet! Add panels — the next day counts too.`, kind: 'info', t: performance.now() }); } } },
    tips: ['Use ⏩ fast time. A full day takes a few minutes.', '9 panels in series ≈ 482V cold — the limit. Or try 2 strings of 6 in parallel.', 'Every string in parallel must have the SAME number of panels.'],
  },
];


export function nightTracker(ids) {
  return (st) => {
    const A = api(st); const h = A.h(); const all = ids.every(x => A.running(x));
    if (h >= 18 || h < 6) { if (!st.mv.inN && h >= 18) { st.mv.inN = true; st.mv.nFail = false; } if (st.mv.inN && !all) st.mv.nFail = true; }
    else if (st.mv.inN) { if (!st.mv.nFail) st.mv.nightOk = true; else st.toasts.push({ msg: '🌑 The house went dark during the night. Try again tonight!', kind: 'info', t: performance.now() }); st.mv.inN = false; }
  };
}

export const SANDBOX = {
  id: 0, title: 'Sandbox', diff: 'Free play', icon: '🧪', sandbox: true,
  brief: 'Everything unlocked. Build anything. Break anything. 💥\n\n12 panels, 8 batteries, 6 breakers, all outlets and lights. Toggle the grid, change the weather, test your designs.',
  devices: [D('meter', { on: false }), D('rod'), D('panel', brk([15, 20, 20, 20, 30, 20])), D('inv'), D('pviso'), D('dcbrk'), ...Array.from({ length: 12 }, (_, i) => D('pv' + (i + 1))), ...Array.from({ length: 8 }, (_, i) => D('bat' + (i + 1))),
    ...['lightLiving', 'swLiving', 'lightKitchen', 'swKitchen', 'lightBed', 'swBed', 'outTV', 'outFan', 'outAC1', 'outRef', 'outRice', 'outMicro', 'outKettle', 'outAC2', 'outHeater', 'outBed'].map(id => D(id))],
  prewire: [], startTime: 9 * 60, soc: 0.5, gauge: '3.5', cam: 'house', goals: [],
};
