// ===== Game state + time stepping =====
import { analyze, computeCurrents, findTripFor, designCheck, makeDevice, gauge, V_AC, INV, RATE, linksOf, irradiance, flowDirections } from './sim.js';

let wireSeq = 1;
export function createState(level, opts = {}) {
  const st = {
    level, devices: [], wires: [], time: level.startTime ?? 8 * 60, speed: level.speed ?? 1, paused: false,
    gridOn: level.gridOn ?? true, gridFault: null, weather: 'sunny', soc: level.soc ?? 0.6,
    safety: 100, repairs: 0, events: [], toasts: [], mv: {}, goalsDone: {}, complete: false,
    stats: { loadWh: 0, pvWh: 0, gridWh: 0, batInWh: 0, batOutWh: 0, dayGridWh: 0, dayLoadWh: 0, dayPvWh: 0 },
    flows: { loadW: 0, pvW: 0, batW: 0, gridW: 0, gridToInv: 0, invLoadW: 0 },
    heat: {}, overT: {}, version: 0, design: null, lastWire: null, R: null, currents: null, dirs: new Map(),
    startTime: level.startTime ?? 8 * 60, tools: opts.tools || new Set(), jobCost: 0,
  };
  for (const d of level.devices) st.devices.push(makeDevice(d.type, d.id, d.props || {}));
  for (const w of level.prewire || []) st.wires.push({ id: 'w' + wireSeq++, a: w[0], b: w[1], g: w[2] || '3.5', pre: true });
  refresh(st);
  return st;
}
export const dev = (st, id) => st.devices.find(d => d.id === id);
export function ev(st, type, at, msg, extra) { st.events.push(Object.assign({ type, at, msg }, extra || {})); if (msg) toast(st, msg, type); }
export function toast(st, msg, kind = 'info') { st.toasts.push({ msg, kind, t: performance.now() }); }
export function penalty(st, n) { st.safety = Math.max(0, st.safety - n); }

export function refresh(st) {
  st.version++;
  st._terms = null;
  for (const d of st.devices) d._terms = null;
  st.design = designCheck(st);
  st.R = analyze(st);
}

function liveInfo(st, R) {
  const liveAC = new Set(R.sources.filter(s => !s.short).map(s => s.L));
  return liveAC;
}

export function addWire(st, a, b, g) {
  if (a === b) return null;
  if (st.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) { toast(st, 'Those are already connected.'); return null; }
  const R0 = analyze(st);
  const live = liveInfo(st, R0);
  const w = { id: 'w' + wireSeq++, a, b, g, loose: !st.tools.has('torque') && Math.random() < 0.1 };
  st.wires.push(w);
  st.lastWire = w.id;
  refresh(st);
  const R1 = st.R;
  if (live.has(R0.uf.find(a)) || live.has(R0.uf.find(b))) { penalty(st, st.tools.has('gloves') ? 3 : 10); ev(st, 'zap', live.has(R0.uf.find(a)) ? a : b, '⚡ ZAP! You touched a LIVE 230V wire. Turn OFF the breaker first!'); }
  if (R0.pv && R1.pv && R1.irr > 0.05 && Math.abs(R1.pv.vin) > 60 && Math.abs(R0.pv.vin) < 1) { penalty(st, st.tools.has('gloves') ? 4 : 10); ev(st, 'arc', b, `⚡ DC ARC! You closed a live ${Math.abs(R1.pv.vin).toFixed(0)}V solar circuit. Keep the PV isolator OFF while wiring.`); }
  if (R0.bat && R1.bat && Math.abs(R1.bat.vin) > 20 && Math.abs(R0.bat.vin) < 1 && !R1.batShort) { penalty(st, 5); ev(st, 'spark', b, '💥 SPARK! Battery hit the inverter capacitors. Keep the DC breaker OFF while wiring.'); }
  return w;
}
export function removeWire(st, id) { st.wires = st.wires.filter(w => w.id !== id); delete st.heat[id]; refresh(st); }

export function toggleLink(st, d, key) {
  const p = d.props;
  if (d.type === 'panel') {
    if (key === 'main') { p.mainOn = !p.mainOn; p.mainTripped = false; }
    else { const b = p.breakers[+key.slice(1) - 1]; b.on = !b.on; b.tripped = false; }
  } else if (d.type === 'meter') p.on = !p.on;
  else { p.on = !p.on; p.tripped = false; }
  ev(st, 'click', d.id);
  refresh(st);
}

function trip(st, d, l, why) {
  if (d.type === 'panel') {
    if (l.key === 'main') { d.props.mainOn = false; d.props.mainTripped = true; }
    else { const b = d.props.breakers[+l.key.slice(1) - 1]; b.on = false; b.tripped = true; }
  } else { d.props.on = false; d.props.tripped = true; }
  const name = d.type === 'panel' ? (l.key === 'main' ? 'MAIN breaker' : 'CB' + l.key.slice(1)) : d.type === 'dcbrk' ? 'Battery DC breaker' : 'Breaker';
  ev(st, why === 'short' ? 'short' : 'trip', d.id, why === 'short' ? `💥 SHORT CIRCUIT! ${name} tripped with a bang.` : `🔥 OVERLOAD! ${name} tripped — too many watts on one circuit.`, { link: l.key });
  refresh(st);
}

function damageInverter(st, inv, msg, kind = 'boom') {
  if (inv.props.damaged) return;
  inv.props.damaged = msg; penalty(st, 25);
  ev(st, kind, inv.id, '💥 ' + msg);
  refresh(st);
}

export function repair(st, d) {
  let cost = 0;
  if (d.type === 'inverter') { d.props.damaged = null; d.props.fault = null; cost = 45000; st.repairs += 45000; toast(st, '🔧 New inverter installed. Cost: ₱45,000. Ouch!'); }
  if (d.type === 'meter') { st.gridFault = null; cost = 1500; st.repairs += 1500; toast(st, '🔧 Utility replaced the service fuse. Cost: ₱1,500.'); }
  refresh(st);
  return cost;
}

export function step(st, dt) {
  const inv = dev(st, 'inv'), meter = st.devices.find(d => d.type === 'meter');
  // time
  const dtMin = st.paused ? 0 : dt * st.speed;
  const prevH = (st.time / 60) % 24;
  st.time += dtMin;
  const h = (st.time / 60) % 24;
  if (Math.floor(st.time / 1440) > Math.floor((st.time - dtMin) / 1440)) { st.mv.prevDayGrid = st.stats.dayGridWh; st.mv.prevDayLoad = st.stats.dayLoadWh; st.mv.dayCount = (st.mv.dayCount || 0) + 1; st.stats.dayGridWh = 0; st.stats.dayLoadWh = 0; st.stats.dayPvWh = 0; }
  if (st.level.schedule) st.level.schedule(st, h);
  if (inv && inv.props.fault && inv.props.faultT !== undefined) { inv.props.faultT -= dt; if (inv.props.faultT <= 0) { inv.props.fault = null; delete inv.props.faultT; } }

  let R = analyze(st);
  // instant damage events
  if (inv && !inv.props.damaged) {
    if (R.mixDamage) damageInverter(st, inv, R.mixDamage);
    else if (R.backfeed) damageInverter(st, inv, R.backfeed);
    else if (R.pvDamage) damageInverter(st, inv, R.pvDamage);
    else if (R.batDamage) damageInverter(st, inv, R.batDamage, 'boom');
    R = analyze(st);
  }
  if (R.batShort && !st.mv._batShortHandled) {
    st.mv._batShortHandled = true;
    // 1) a closed battery DC breaker that isolates the fault trips first
    const brk = st.devices.find(d => d.type === 'dcbrk' && d.props.on && !analyze(st, { open: new Set([d.id + ':pos']) }).batShort);
    if (brk) { penalty(st, 5); brk.props.on = false; brk.props.tripped = true; ev(st, 'short', brk.id, '💥 BATTERY SHORT! The DC breaker tripped with a bang — it saved you. Find the short!'); refresh(st); R = analyze(st); }
    else {
      // 2) melt the wire whose removal clears the short (prefer the last one added)
      penalty(st, 20);
      const order = [...st.wires].sort((a, b) => (b.id === st.lastWire) - (a.id === st.lastWire));
      const culprit = order.find(w => { const keep = st.wires; st.wires = keep.filter(x => x !== w); const ok = !analyze(st).batShort; st.wires = keep; return ok; });
      ev(st, 'fire', culprit ? culprit.id : R.batShort, '🔥 BATTERY SHORT! Cable melted and caught fire. Never connect + to − directly!');
      if (culprit) { st.wires = st.wires.filter(w => w !== culprit); delete st.heat[culprit.id]; refresh(st); R = analyze(st); }
    }
  }
  if (!R.batShort) st.mv._batShortHandled = false;
  // shorts -> trips
  for (let i = 0; i < 4; i++) {
    const s = R.sources.find(s => s.short);
    if (!s) break;
    const t = findTripFor(st, s);
    if (t) trip(st, t.d, t.l, 'short');
    else if (s.id === 'grid') { st.gridFault = 'Service fuse blown'; penalty(st, 15); ev(st, 'boom', meter.id, '💥 BOOM! Short before the main breaker. The meter fuse exploded!'); }
    else { inv.props.fault = 'Output short — protection'; inv.props.faultT = 5; penalty(st, 5); ev(st, 'short', inv.id, '💥 Inverter output SHORT! Inverter protection shut it down.'); }
    R = analyze(st);
  }
  if (R.sources.some(s => s.short)) R = analyze(st);

  // power flow
  let gridDirect = 0, invLoad = 0;
  for (const [, s] of R.loads) { if (s.src === 'grid') gridDirect += s.p; if (s.src === 'inv') invLoad += s.p; }
  let fl = { loadW: gridDirect + invLoad, pvW: 0, batW: 0, gridW: 0, gridToInv: 0, invLoadW: invLoad, pvAvail: R.inv ? R.inv.pvP : 0 };
  if (inv && R.inv && R.inv.op) {
    if (invLoad > INV.w) {
      inv.props.fault = 'OVERLOAD — load over 5000W'; inv.props.faultT = 8; invLoad = 0;
      ev(st, 'trip', inv.id, `🔥 Inverter OVERLOAD (${invLoad.toFixed(0)}W > 5000W). It shut down.`);
    } else {
      const pv = R.inv.pvP; const bat = R.bat && R.bat.ok;
      const cap = R.bat ? R.bat.capWh : 0;
      let need = invLoad, used = Math.min(pv, need); need -= used;
      let batW = 0, g = 0;
      const surplus = pv - used;
      if (need > 0) {
        if (bat && st.soc > (R.acIn ? 0.25 : 0.1)) { batW = need; need = 0; }
        else if (R.acIn) { g = need; need = 0; }
      }
      let charge = 0;
      if (bat && st.soc < 1) { charge = Math.min(INV.chargeW, surplus); if (R.acIn && st.soc < 0.25) charge = Math.max(charge, 1000); }
      const fromGridCharge = Math.max(0, charge - surplus);
      batW -= charge;
      g += fromGridCharge;
      if (need > 1) {
        inv.props.fault = 'Not enough power (low battery / weak sun)'; inv.props.faultT = 6; ev(st, 'trip', inv.id, '🔋 Inverter shut down — not enough power! Loads went dark.');
        invLoad = 0; used = 0; batW = -charge; g = fromGridCharge; // loads not served this step
      }
      fl.pvW = used + Math.min(surplus, charge);
      fl.batW = batW; fl.gridToInv = g;
      if (cap > 0) st.soc = Math.max(0, Math.min(1, st.soc - batW * (dtMin / 60) / cap));
    }
  }
  fl.invLoadW = invLoad; fl.loadW = gridDirect + invLoad;
  fl.gridW = gridDirect + fl.gridToInv;
  st.flows = fl;
  const hrs = dtMin / 60;
  st.stats.loadWh += fl.loadW * hrs; st.stats.pvWh += fl.pvW * hrs; st.stats.gridWh += fl.gridW * hrs;
  st.stats.dayGridWh += fl.gridW * hrs; st.stats.dayLoadWh += fl.loadW * hrs; st.stats.dayPvWh += fl.pvW * hrs;
  st.R = R = analyze(st);

  // currents, overloads, wire heat (real-time based)
  st._curAcc = (st._curAcc || 0) + dt;
  if (st._curAcc > 0.2) {
    const dd = st._curAcc; st._curAcc = 0;
    st.currents = computeCurrents(st, R, fl);
    st.dirs = flowDirections(st, R);
    let changed = false;
    for (const d of st.devices) for (const l of linksOf(d)) {
      if (!l.sw || !l.rating || l.pair) continue;
      const k = d.id + ':' + l.key, I = l.closed && !changed ? st.currents.links.get(k) || 0 : 0;
      if (I > l.rating) { st.overT[k] = (st.overT[k] || 0) + dd * (I / l.rating); if (st.overT[k] > 3) { st.overT[k] = 0; trip(st, d, l, 'overload'); changed = true; } }
      else st.overT[k] = Math.max(0, (st.overT[k] || 0) - dd);
    }
    if (changed) { st.R = R = analyze(st); st.currents = computeCurrents(st, R, fl); }
    for (const w of [...st.wires]) {
      const I = st.currents.wires.get(w.id) || 0, amp = gauge(w.g).amp * (w.loose ? 0.45 : 1);
      let hv = st.heat[w.id] || 0;
      if (I > amp) hv += dd * (I / amp - 1) * 0.6; else hv = Math.max(0, hv - dd * 0.15);
      st.heat[w.id] = hv;
      if (hv > 0.6 && !w.smoking) { w.smoking = true; ev(st, 'smoke', w.id, w.loose && I < gauge(w.g).amp ? '🌡️ A connection is smoking — it may be LOOSE! Re-tighten it (click the wire).' : `🌡️ Wire is overheating! (${I.toFixed(0)}A in a ${gauge(w.g).amp}A wire)`); }
      if (hv < 0.3) w.smoking = false;
      if (hv >= 1) { penalty(st, 15); ev(st, 'melt', w.id, w.loose && I < gauge(w.g).amp ? '🔥 LOOSE CONNECTION burned! Loose terminals get hot even at normal current. Tighten every screw!' : '🔥 WIRE MELTED! The wire was too thin for the current. Use a bigger wire or smaller breaker.', { wire: w }); st.wires = st.wires.filter(x => x !== w); delete st.heat[w.id]; refresh(st); st.R = R = analyze(st); st.currents = computeCurrents(st, R, fl); }
    }
  }
  return R;
}

export function stars(st) { return st.safety >= 90 ? 3 : st.safety >= 70 ? 2 : 1; }
export { irradiance };
