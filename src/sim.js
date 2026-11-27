// ===== WattWise simulation engine (no rendering) =====
export const V_AC = 230;
export const RATE = 12.5; // PHP per kWh (approx)

// Simplified ampacity table (game values, based on common PH practice). Always follow the PEC in real life.
export const GAUGES = [
  { id: '2.0', mm: 2.0, amp: 20 },
  { id: '3.5', mm: 3.5, amp: 30 },
  { id: '4.0', mm: 4.0, amp: 35, pv: true },
  { id: '5.5', mm: 5.5, amp: 40 },
  { id: '8.0', mm: 8.0, amp: 50 },
  { id: '14', mm: 14, amp: 70 },
  { id: '22', mm: 22, amp: 90 },
  { id: '30', mm: 30, amp: 110 },
  { id: '50', mm: 50, amp: 150 },
];
export const gauge = id => GAUGES.find(g => g.id === id) || GAUGES[0];
export const BREAKER_RATINGS = [15, 20, 30, 40, 60];

export const PV = { w: 550, voc: 49.6, vmp: 41.6, imp: 13.2, isc: 14.0 };
export const BAT = { v: 12.8, ah: 100, kwh: 1.28 };
export const INV = { w: 5000, mpptMin: 120, mpptMax: 450, vocMax: 500, pvMaxW: 6500, pvMaxI: 27, batMin: 44, batMax: 58, chargeW: 3000 };

export const APPLIANCES = {
  none: { name: 'Nothing plugged', w: 0, icon: '' },
  ref: { name: 'Refrigerator', w: 150, icon: '🧊' },
  tv: { name: 'TV 43"', w: 100, icon: '📺' },
  fan: { name: 'Electric Fan', w: 60, icon: '🌀' },
  laptop: { name: 'Laptop', w: 65, icon: '💻' },
  rice: { name: 'Rice Cooker', w: 700, icon: '🍚' },
  micro: { name: 'Microwave', w: 1200, icon: '📦' },
  kettle: { name: 'Electric Kettle', w: 1800, icon: '☕' },
  iron: { name: 'Flat Iron', w: 1000, icon: '👔' },
  washer: { name: 'Washing Machine', w: 500, icon: '🧺' },
  pump: { name: 'Water Pump', w: 750, icon: '💧' },
  ac1: { name: 'Aircon 1.0HP', w: 900, icon: '❄️' },
  ac2: { name: 'Aircon 2.0HP', w: 1800, icon: '❄️' },
  heater: { name: 'Shower Heater', w: 4500, icon: '🚿' },
};

// ---------- device type definitions ----------
const T = (k, kind, label, hidden) => ({ k, kind, label, hidden: !!hidden });
export const TYPES = {
  meter: { name: 'Utility Meter', terms: () => [T('L', 'L', 'Meter OUT — Line (L)'), T('N', 'N', 'Meter OUT — Neutral (N)')] },
  rod: { name: 'Ground Rod', terms: () => [T('PE', 'PE', 'Ground rod clamp')] },
  panel: {
    name: 'Breaker Panel',
    terms: d => {
      const t = [T('inL', 'L', 'MAIN breaker IN (Line)'), T('nbar', 'N', 'Neutral bar (N)'), T('pebar', 'PE', 'Ground bar (PE)'), T('bus', 'L', 'bus', true)];
      d.props.breakers.forEach((b, i) => t.push(T('b' + (i + 1), 'L', `CB${i + 1} OUT (${b.rating}A)`)));
      return t;
    },
    links: d => {
      const l = [{ key: 'main', a: 'inL', b: 'bus', closed: d.props.mainOn, sw: true, rating: d.props.mainRating, ac: true },
        { key: 'bond', a: 'nbar', b: 'pebar', closed: true }];
      d.props.breakers.forEach((b, i) => l.push({ key: 'b' + (i + 1), a: 'bus', b: 'b' + (i + 1), closed: b.on, sw: true, rating: b.rating, ac: true }));
      return l;
    },
  },
  inverter: {
    name: 'Hybrid Inverter 5kW',
    terms: () => [T('pvp', 'DC+', 'PV IN +'), T('pvn', 'DC-', 'PV IN −'), T('batp', 'DC+', 'BATTERY +'), T('batn', 'DC-', 'BATTERY −'),
      T('inL', 'L', 'AC IN — Line (from grid)'), T('inN', 'N', 'AC IN — Neutral'), T('outL', 'L', 'AC OUT — Line (to house)'), T('outN', 'N', 'AC OUT — Neutral'), T('pe', 'PE', 'Inverter ground (PE)')],
  },
  pv: { name: 'Solar Panel 550W', terms: () => [T('p', 'DC+', 'Panel + (MC4)'), T('n', 'DC-', 'Panel − (MC4)')] },
  bat: { name: 'LiFePO4 12.8V 100Ah', terms: () => [T('p', 'DC+', 'Battery +'), T('n', 'DC-', 'Battery −')] },
  pviso: {
    name: 'PV DC Isolator', terms: () => [T('ip', 'DC+', 'IN + (from panels)'), T('in', 'DC-', 'IN − (from panels)'), T('op', 'DC+', 'OUT + (to inverter)'), T('on', 'DC-', 'OUT − (to inverter)')],
    links: d => [{ key: 'pos', a: 'ip', b: 'op', closed: d.props.on, sw: true, rating: d.props.rating, dc: true }, { key: 'neg', a: 'in', b: 'on', closed: d.props.on, sw: true, rating: d.props.rating, dc: true, pair: true }],
  },
  dcbrk: {
    name: 'Battery DC Breaker', terms: () => [T('ip', 'DC+', 'IN + (from battery)'), T('in', 'DC-', 'IN − (from battery)'), T('op', 'DC+', 'OUT + (to inverter)'), T('on', 'DC-', 'OUT − (to inverter)')],
    links: d => [{ key: 'pos', a: 'ip', b: 'op', closed: d.props.on, sw: true, rating: d.props.rating, dc: true }, { key: 'neg', a: 'in', b: 'on', closed: d.props.on, sw: true, rating: d.props.rating, dc: true, pair: true }],
  },
  switch: { name: 'Light Switch', terms: () => [T('a', 'L', 'Switch terminal 1'), T('b', 'L', 'Switch terminal 2')], links: d => [{ key: 'sw', a: 'a', b: 'b', closed: d.props.on, sw: true }] },
  light: { name: 'LED Ceiling Light', terms: () => [T('L', 'L', 'Light — Line'), T('N', 'N', 'Light — Neutral')], load: true },
  spd: { name: 'Surge Protector (SPD)', terms: () => [T('L', 'L', 'SPD — Line (from a breaker)'), T('N', 'N', 'SPD — Neutral'), T('PE', 'PE', 'SPD — Ground')] },
  outlet: { name: 'Outlet', terms: () => [T('L', 'L', 'Outlet — Line (brass)'), T('N', 'N', 'Outlet — Neutral (silver)'), T('PE', 'PE', 'Outlet — Ground (green)')], load: true },
};
export const termsOf = d => d._terms || (d._terms = TYPES[d.type].terms(d));
export const linksOf = d => (TYPES[d.type].links ? TYPES[d.type].links(d) : []);
export const loadPower = d => d.type === 'light' ? (d.props.w || 12) : d.type === 'outlet' ? (d.props.appOn ? APPLIANCES[d.props.app || 'none'].w : 0) : 0;

export function makeDevice(type, id, props = {}) {
  const base = {
    panel: { mainOn: true, mainRating: 60, breakers: [] },
    meter: { on: true }, inverter: { on: true, damaged: null, fault: null }, pviso: { on: false, rating: 32 }, dcbrk: { on: false, rating: 125 },
    switch: { on: false }, light: { w: 12 }, spd: { spent: false }, pv: { broken: false }, outlet: { app: 'none', appOn: false },
  }[type] || {};
  const p = JSON.parse(JSON.stringify(Object.assign({}, base, props)));
  if (type === 'panel' && !p.breakers.length) for (let i = 0; i < (props.count || 6); i++) p.breakers.push({ on: false, rating: 20 });
  return { id, type, props: p };
}

// ---------- union find ----------
class UF {
  constructor() { this.p = new Map(); }
  find(x) { let p = this.p.get(x); if (p === undefined) { this.p.set(x, x); return x; } if (p === x) return x; const r = this.find(p); this.p.set(x, r); return r; }
  union(a, b) { a = this.find(a); b = this.find(b); if (a !== b) this.p.set(a, b); }
}

export function buildNets(st, o = {}) {
  const uf = new UF();
  for (const d of st.devices) for (const t of termsOf(d)) uf.find(d.id + '.' + t.k);
  for (const w of st.wires) if (w.id !== o.skipWire) uf.union(w.a, w.b);
  for (const d of st.devices) for (const l of linksOf(d)) {
    const key = d.id + ':' + l.key;
    let c = l.closed;
    if (o.closeAll && l.sw) c = true;
    if (o.open && (o.open.has(key) || (l.pair && o.open.has(d.id + ':pos')))) c = false;
    if (c) uf.union(d.id + '.' + l.a, d.id + '.' + l.b);
  }
  return uf;
}

// ---------- DC helpers ----------
function maxflow(edges, s, t) {
  const used = edges.map(() => false); let flow = 0;
  for (;;) {
    const prev = new Map([[s, null]]); const q = [s];
    while (q.length && !prev.has(t)) {
      const u = q.shift();
      edges.forEach((e, i) => {
        if (!used[i] && e.from === u && !prev.has(e.to)) { prev.set(e.to, { i, f: true, u }); q.push(e.to); }
        if (used[i] && e.to === u && !prev.has(e.from)) { prev.set(e.from, { i, f: false, u }); q.push(e.from); }
      });
    }
    if (!prev.has(t)) break;
    let v = t; while (v !== s) { const p = prev.get(v); used[p.i] = p.f; v = p.u; }
    if (++flow > 60) break;
  }
  return { flow, used };
}

// potentials over all DC devices (undirected constraints)
function dcPotentials(st, uf, vOf) {
  const devs = st.devices.filter(d => d.type === 'pv' || d.type === 'bat');
  const adj = new Map(); const add = (a, e) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push(e); };
  for (const d of devs) {
    if (d.props.broken) continue;
    const n = uf.find(d.id + '.n'), p = uf.find(d.id + '.p'), v = vOf(d);
    if (n === p) continue;
    add(n, { to: p, dv: v, d }); add(p, { to: n, dv: -v, d });
  }
  const pot = new Map(), comp = new Map(); const conflicts = []; let c = 0;
  for (const start of adj.keys()) {
    if (pot.has(start)) continue; c++;
    pot.set(start, 0); comp.set(start, c); const q = [start];
    while (q.length) {
      const u = q.shift();
      for (const e of adj.get(u)) {
        const want = pot.get(u) + e.dv;
        if (!pot.has(e.to)) { pot.set(e.to, want); comp.set(e.to, c); q.push(e.to); }
        else if (Math.abs(pot.get(e.to) - want) > 0.6) conflicts.push({ d: e.d, diff: Math.abs(pot.get(e.to) - want) });
      }
    }
  }
  return { pot, comp, conflicts };
}

function dcSystem(st, uf, pots, type, posT, negT) {
  const devs = st.devices.filter(d => d.type === type && !d.props.broken);
  const src = uf.find(negT), dst = uf.find(posT);
  const edges = devs.map(d => ({ d, from: uf.find(d.id + '.n'), to: uf.find(d.id + '.p') })).filter(e => e.from !== e.to);
  const shorted = devs.filter(d => uf.find(d.id + '.n') === uf.find(d.id + '.p')).map(d => d.id);
  const r = { flow: 0, vin: 0, used: new Set(), shorted, inputShort: src === dst, connected: false, count: 0, len: 0 };
  if (src === dst) return r;
  const mf = maxflow(edges, src, dst);
  r.flow = mf.flow;
  edges.forEach((e, i) => { if (mf.used[i]) r.used.add(e.d.id); });
  r.count = r.used.size;
  r.len = r.flow ? Math.round(r.count / r.flow) : 0;
  if (pots.comp.has(src) && pots.comp.get(src) === pots.comp.get(dst)) { r.vin = pots.pot.get(dst) - pots.pot.get(src); r.connected = true; }
  const rev = maxflow(edges, dst, src); r.rev = rev.flow;
  return r;
}

export function irradiance(st) {
  const h = (st.time / 60) % 24;
  if (h < 6 || h > 18) return 0;
  return Math.pow(Math.sin(Math.PI * (h - 6) / 12), 1.3) * ({ sunny: 1, cloudy: 0.45, rainy: 0.15 }[st.weather] || 1);
}
export const batCellV = soc => 12.0 + 1.6 * Math.max(0, Math.min(1, soc));

// ---------- main analysis ----------
export function analyze(st, o = {}) {
  const uf = buildNets(st, o);
  const irr = irradiance(st);
  const R = { uf, irr, issues: [], sources: [], loads: new Map(), inv: null, pv: null, bat: null, acIn: false };
  const issue = (lvl, msg, at) => R.issues.push({ lvl, msg, at });
  const pvV = irr > 0.02 ? PV.voc : 0;
  const pots = dcPotentials(st, uf, d => d.type === 'pv' ? pvV : batCellV(st.soc));
  R.pots = pots;
  const inv = st.devices.find(d => d.type === 'inverter');
  const meter = st.devices.find(d => d.type === 'meter');

  // net kinds for mixing checks
  const kinds = new Map();
  for (const d of st.devices) for (const t of termsOf(d)) { if (t.hidden) continue; const n = uf.find(d.id + '.' + t.k); if (!kinds.has(n)) kinds.set(n, { dc: false, ac: false, pv: false, bat: false, d: d.id }); const k = kinds.get(n); if (t.kind.startsWith('DC')) k.dc = true; else k.ac = true; if (d.type === 'pv') k.pv = true; if (d.type === 'bat') k.bat = true; }
  R.mixed = false; R.pvBat = false;
  for (const k of kinds.values()) { if (k.dc && k.ac) R.mixed = true; if (k.pv && k.bat) R.pvBat = true; }
  if (R.mixed) issue('error', 'AC wire connected to a DC terminal! AC and DC must never mix.');
  if (R.pvBat) issue('error', 'Solar panel wired straight to a battery. It must go through the inverter/charge controller.');

  // battery shorts / loops
  R.batShort = false;
  for (const d of st.devices) if (d.type === 'bat' && uf.find(d.id + '.n') === uf.find(d.id + '.p')) { R.batShort = d.id; }
  for (const c of pots.conflicts) if (c.d.type === 'bat') R.batShort = c.d.id;
  if (R.batShort) issue('error', 'BATTERY SHORT CIRCUIT! Huge current — cables burn.', R.batShort);
  for (const d of st.devices) if (d.type === 'pv' && uf.find(d.id + '.n') === uf.find(d.id + '.p')) issue('warn', 'A solar panel is shorted (its + and − tied together). It makes no power.', d.id);
  if (pots.conflicts.some(c => c.d.type === 'pv')) issue('warn', 'Solar strings have different lengths in parallel. You lose power.');

  if (inv) {
    const ip = inv.props;
    const pv = dcSystem(st, uf, pots, 'pv', inv.id + '.pvp', inv.id + '.pvn');
    const bat = dcSystem(st, uf, pots, 'bat', inv.id + '.batp', inv.id + '.batn');
    R.pv = pv; R.bat = bat;
    pv.voc = pv.vin; pv.vmp = pv.vin * PV.vmp / PV.voc;
    pv.mpptOk = pv.vmp >= INV.mpptMin && pv.vmp <= INV.mpptMax;
    let pvP = 0;
    if (pv.flow > 0 && pv.vin > 0 && pv.mpptOk && irr > 0) pvP = Math.min(INV.pvMaxW, Math.min(pv.flow * PV.imp * irr, INV.pvMaxI) * pv.vmp * 0.92);
    if (pv.flow * PV.isc > INV.pvMaxI) issue('warn', `Too many parallel strings: ${(pv.flow * PV.isc).toFixed(0)}A > inverter limit ${INV.pvMaxI}A. Power is clipped.`);
    if (pv.vin > 0 && irr > 0.02 && !pv.mpptOk && pv.vmp < INV.mpptMin) issue('info', `PV voltage ${pv.vmp.toFixed(0)}V is too low. Inverter needs ${INV.mpptMin}–${INV.mpptMax}V. Add panels in SERIES.`);
    if (pv.inputShort && pv.connected !== undefined && st.wires.some(w => uf.find(w.a) === uf.find(inv.id + '.pvp'))) issue('warn', 'PV+ and PV− are tied together. The solar input is shorted.');
    pv.power = pvP;
    R.pvDamage = null; R.batDamage = null;
    if (pv.vin < -1 && irr > 0.02) R.pvDamage = 'PV REVERSE POLARITY — inverter PV input burned!';
    if (pv.vin * 1.08 > INV.vocMax && irr > 0.02) R.pvDamage = `PV OVERVOLTAGE (${(pv.vin * 1.08).toFixed(0)}V cold Voc > ${INV.vocMax}V) — inverter destroyed!`;
    const vb = bat.vin;
    bat.voltage = vb;
    if (vb < -1) R.batDamage = 'BATTERY REVERSE POLARITY — inverter fuse blown!';
    bat.ok = bat.flow > 0 && vb >= INV.batMin && vb <= INV.batMax && !R.batShort;
    bat.capWh = bat.ok ? bat.flow * bat.len * BAT.kwh * 1000 : 0;
    if (bat.connected && vb > 1 && !bat.ok && !R.batShort) {
      if (vb > INV.batMax) R.batDamage = `BATTERY OVERVOLTAGE ${vb.toFixed(1)}V on a 48V inverter — boom!`;
      else issue('error', `Battery bank is ${vb.toFixed(1)}V. This inverter needs 48V (4 batteries in SERIES).`);
    }
    // AC IN from grid
    const gridOn = meter && meter.props.on && st.gridOn && !st.gridFault;
    if (gridOn) {
      const gL = uf.find(meter.id + '.L'), gN = uf.find(meter.id + '.N');
      R.acIn = uf.find(inv.id + '.inL') === gL && uf.find(inv.id + '.inN') === gN && gL !== gN;
    }
    if (uf.find(inv.id + '.inL') === uf.find(inv.id + '.outL') && st.wires.some(w => uf.find(w.a) === uf.find(inv.id + '.inL'))) issue('error', 'Inverter AC IN is tied to its own AC OUT!');
    const invMixed = ['pvp', 'pvn', 'batp', 'batn', 'inL', 'outL'].some(k => { const kk = kinds.get(uf.find(inv.id + '.' + k)); return kk && kk.dc && kk.ac; });
    if (invMixed) R.mixDamage = 'AC 230V hit the DC side — inverter exploded!';
    const okE = !ip.damaged && ip.on && !ip.fault && !R.mixed;
    const has = (bat.ok && st.soc > 0.08) || pvP > 0 || R.acIn;
    R.inv = { op: okE && has, pvP, reason: ip.damaged ? 'DAMAGED' : !ip.on ? 'OFF' : ip.fault ? ip.fault : !has ? 'No power source' : 'Running' };
  }

  // AC sources
  const gridActive = meter && meter.props.on && st.gridOn && !st.gridFault;
  if (gridActive) R.sources.push({ id: 'grid', Lt: meter.id + '.L', Nt: meter.id + '.N', L: uf.find(meter.id + '.L'), N: uf.find(meter.id + '.N') });
  if (inv && R.inv.op) R.sources.push({ id: 'inv', Lt: inv.id + '.outL', Nt: inv.id + '.outN', L: uf.find(inv.id + '.outL'), N: uf.find(inv.id + '.outN') });
  for (const s of R.sources) s.short = s.L === s.N;
  R.backfeed = null;
  if (inv && meter) {
    const gL = uf.find(meter.id + '.L'), gN = uf.find(meter.id + '.N'), iL = uf.find(inv.id + '.outL'), iN = uf.find(inv.id + '.outN');
    const tied = gL === iL || gL === iN || gN === iL;
    if (tied && gridActive && !inv.props.damaged) R.backfeed = 'BACKFEED! Grid wired into the inverter OUTPUT — inverter blew up!';
    else if (tied && R.inv && R.inv.op) issue('error', 'Inverter output is tied to the utility line. It will backfeed and can kill linemen!');
  }
  // loads
  for (const d of st.devices) {
    if (!TYPES[d.type].load) continue;
    const l = uf.find(d.id + '.L'), n = uf.find(d.id + '.N');
    let st0 = { src: null, rev: false, p: 0 };
    for (const s of R.sources) {
      if (s.short) continue;
      if (l === s.L && n === s.N) { st0 = { src: s.id, rev: false }; break; }
      if (l === s.N && n === s.L) { st0 = { src: s.id, rev: true }; break; }
    }
    st0.p = st0.src ? loadPower(d) : 0;
    R.loads.set(d.id, st0);
  }
  return R;
}

// powered-load set given nets & fixed sources (for current calcs)
function poweredWith(st, uf, sources) {
  const res = new Map();
  const S = sources.map(s => ({ id: s.id, L: uf.find(s.Lt), N: uf.find(s.Nt) })).filter(s => s.L !== s.N);
  for (const d of st.devices) {
    if (!TYPES[d.type].load) continue;
    const l = uf.find(d.id + '.L'), n = uf.find(d.id + '.N');
    for (const s of S) if ((l === s.L && n === s.N) || (l === s.N && n === s.L)) { res.set(d.id, s.id); break; }
  }
  return res;
}
function acInWith(st, uf) {
  const meter = st.devices.find(d => d.type === 'meter'), inv = st.devices.find(d => d.type === 'inverter');
  if (!meter || !inv) return false;
  return uf.find(inv.id + '.inL') === uf.find(meter.id + '.L') && uf.find(inv.id + '.inN') === uf.find(meter.id + '.N');
}

// currents through wires and switch links (amps)
export function computeCurrents(st, R, flows) {
  const base = poweredWith(st, R.uf, R.sources);
  const P = new Map(); for (const [id, s] of R.loads) P.set(id, s.p);
  const inv = st.devices.find(d => d.type === 'inverter');
  const pvI = flows.pvW > 0 && R.pv && R.pv.vmp > 0 ? flows.pvW / R.pv.vmp : 0;
  const batI = R.bat && R.bat.ok ? Math.abs(flows.batW) / Math.max(1, R.bat.voltage) : 0;
  const acInI = flows.gridToInv / V_AC;
  const pots = R.pots;
  const lostI = uf2 => {
    let I = 0; const now = poweredWith(st, uf2, R.sources);
    for (const [id] of base) if (!now.has(id)) I += P.get(id) / V_AC;
    if (R.acIn && !acInWith(st, uf2)) I += acInI;
    if (inv && R.pv && R.pv.flow > 0) { const pv2 = dcSystem(st, uf2, pots, 'pv', inv.id + '.pvp', inv.id + '.pvn'); I += pvI * (R.pv.flow - Math.min(R.pv.flow, pv2.flow)) / R.pv.flow; }
    if (inv && R.bat && R.bat.flow > 0 && batI) { const b2 = dcSystem(st, uf2, pots, 'bat', inv.id + '.batp', inv.id + '.batn'); I += batI * (R.bat.flow - Math.min(R.bat.flow, b2.flow)) / R.bat.flow; }
    return I;
  };
  const wires = new Map(), links = new Map();
  for (const w of st.wires) wires.set(w.id, lostI(buildNets(st, { skipWire: w.id })));
  for (const d of st.devices) for (const l of linksOf(d)) if (l.sw && l.closed && !l.pair) links.set(d.id + ':' + l.key, lostI(buildNets(st, { open: new Set([d.id + ':' + l.key]) })));
  return { wires, links };
}

// find the breaker that clears a short on source s
export function findTripFor(st, s) {
  let best = null;
  for (const d of st.devices) for (const l of linksOf(d)) {
    if (!l.ac || !l.closed) continue;
    const key = d.id + ':' + l.key;
    const uf = buildNets(st, { open: new Set([key]) });
    if (uf.find(s.Lt) !== uf.find(s.Nt)) { const sc = (l.rating || 99) + (l.key === 'main' ? 0.5 : 0); if (!best || sc < best.sc) best = { d, l, sc }; }
  }
  return best;
}

// ---------- design checks (independent of switch states) ----------
export function designCheck(st) {
  const issues = []; const add = (lvl, msg, at) => issues.push({ lvl, msg, at });
  const meter = st.devices.find(d => d.type === 'meter'), inv = st.devices.find(d => d.type === 'inverter');
  const srcs = [];
  if (meter) srcs.push({ id: 'grid', Lt: meter.id + '.L', Nt: meter.id + '.N' });
  if (inv) srcs.push({ id: 'inv', Lt: inv.id + '.outL', Nt: inv.id + '.outN' });
  const ufA = buildNets(st, { closeAll: true });
  const base = poweredWith(st, ufA, srcs);
  const dep = o => { const now = poweredWith(st, buildNets(st, Object.assign({ closeAll: true }, o)), srcs); const s = new Set(); for (const [id] of base) if (!now.has(id)) s.add(id); return s; };
  const brk = [];
  for (const d of st.devices) for (const l of linksOf(d)) if (l.ac) brk.push({ d, l, key: d.id + ':' + l.key, set: dep({ open: new Set([d.id + ':' + l.key]) }) });
  const pots = dcPotentials(st, ufA, d => d.type === 'pv' ? PV.voc : BAT.v);
  const pvBase = inv ? dcSystem(st, ufA, pots, 'pv', inv.id + '.pvp', inv.id + '.pvn') : null;
  const batBase = inv ? dcSystem(st, ufA, pots, 'bat', inv.id + '.batp', inv.id + '.batn') : null;
  const wireInfo = new Map();
  for (const w of st.wires) {
    const g = gauge(w.g); const lost = dep({ skipWire: w.id }); let need = 0, why = '';
    if (lost.size) {
      let prot = null;
      for (const b of brk) { let ok = true; for (const x of lost) if (!b.set.has(x)) { ok = false; break; } if (ok && (!prot || b.l.rating < prot.l.rating)) prot = b; }
      if (prot) { need = prot.l.rating; why = `${prot.l.rating}A breaker`; }
      else add('warn', 'A circuit has no breaker protecting it.', w.id);
    }
    if (inv) {
      const uf2 = buildNets(st, { closeAll: true, skipWire: w.id });
      const pv2 = dcSystem(st, uf2, pots, 'pv', inv.id + '.pvp', inv.id + '.pvn');
      if (pvBase.flow > pv2.flow) { const n = (pvBase.flow - pv2.flow) * PV.isc * 1.25; if (n > need) { need = n; why = 'solar string current'; } }
      const b2 = dcSystem(st, uf2, pots, 'bat', inv.id + '.batp', inv.id + '.batn');
      if (batBase.flow > b2.flow) { const dcb = st.devices.find(d => d.type === 'dcbrk'); const n = dcb ? dcb.props.rating : 130; if (n > need) { need = n; why = dcb ? `${n}A battery breaker` : 'battery current (~130A)'; } }
    }
    wireInfo.set(w.id, { need, why });
    if (need > g.amp + 0.01) add('warn', `Wire ${g.mm}mm² (${g.amp}A) is too small for ${why} (${need.toFixed(0)}A). It can overheat!`, w.id);
  }
  // switch on neutral
  for (const d of st.devices) if (d.type === 'switch') {
    const lost = dep({ open: new Set([d.id + ':sw']) });
    if (!lost.size) continue;
    const uf2 = buildNets(st, { closeAll: true, open: new Set([d.id + ':sw']) });
    for (const id of lost) {
      for (const s of srcs) {
        const hotT = [id + '.L', id + '.N'].find(t => ufA.find(t) === ufA.find(s.Lt));
        if (hotT && uf2.find(hotT) === uf2.find(s.Lt)) { add('warn', 'Switch is on the NEUTRAL wire. The light stays LIVE when off — shock risk. Switch the LINE.', d.id); break; }
      }
    }
  }
  // grounding & polarity
  const rods = st.devices.filter(d => d.type === 'rod');
  const grounded = t => rods.some(r => ufA.find(t) === ufA.find(r.id + '.PE'));
  for (const d of st.devices) {
    if (d.type === 'outlet' && base.has(d.id)) {
      if (!grounded(d.id + '.PE')) add('warn', 'Outlet is not grounded (PE not connected to ground rod).', d.id);
      const s = srcs.find(s => s.id === base.get(d.id));
      if (s && ufA.find(d.id + '.L') !== ufA.find(s.Lt)) add('warn', 'Outlet has Line and Neutral swapped (reversed polarity).', d.id);
    }
    if (d.type === 'panel' && rods.length && st.wires.some(w => w.a.startsWith(d.id + '.') || w.b.startsWith(d.id + '.')) && !grounded(d.id + '.pebar')) add('warn', 'Panel ground bar is not connected to the ground rod.', d.id);
    if (d.type === 'inverter' && rods.length && st.wires.some(w => w.a.startsWith(d.id + '.') || w.b.startsWith(d.id + '.')) && !grounded(d.id + '.pe')) add('warn', 'Inverter chassis is not grounded (PE).', d.id);
  }
  // DC protection devices
  if (inv && pvBase && pvBase.flow > 0) {
    const isos = st.devices.filter(d => d.type === 'pviso');
    const prot = isos.some(i => dcSystem(st, buildNets(st, { closeAll: true, open: new Set([i.id + ':pos']) }), pots, 'pv', inv.id + '.pvp', inv.id + '.pvn').flow === 0);
    if (!prot) add('warn', 'No PV DC isolator between panels and inverter. You can\'t safely switch the solar off.', inv.id);
  }
  if (inv && batBase && batBase.flow > 0) {
    const bs = st.devices.filter(d => d.type === 'dcbrk');
    const prot = bs.some(i => dcSystem(st, buildNets(st, { closeAll: true, open: new Set([i.id + ':pos']) }), pots, 'bat', inv.id + '.batp', inv.id + '.batn').flow === 0);
    if (!prot) add('warn', 'No DC breaker between battery and inverter. A short could start a fire.', inv.id);
  }
  return { issues, wireInfo, breakerDeps: brk };
}

// grounded test (runtime helper for goals)
export function isGrounded(st, uf, term) { return st.devices.filter(d => d.type === 'rod').some(r => uf.find(term) === uf.find(r.id + '.PE')); }

// Flow direction: distance maps over the terminal graph
export function flowDirections(st, R) {
  // graph over terminals: wires + closed links
  const adj = new Map(); const add = (a, b, w) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push({ to: b, w }); };
  for (const w of st.wires) { add(w.a, w.b, w.id); add(w.b, w.a, w.id); }
  for (const d of st.devices) for (const l of linksOf(d)) if (l.closed) { add(d.id + '.' + l.a, d.id + '.' + l.b); add(d.id + '.' + l.b, d.id + '.' + l.a); }
  const bfs = (starts, extra) => {
    const dist = new Map(); const q = [];
    for (const s of starts) { dist.set(s, 0); q.push(s); }
    while (q.length) {
      const u = q.shift(); const du = dist.get(u);
      for (const e of (adj.get(u) || []).concat(extra ? extra(u) : [])) if (!dist.has(e.to)) { dist.set(e.to, du + 1); q.push(e.to); }
    }
    return dist;
  };
  const dirs = new Map();
  for (const s of R.sources) {
    if (s.short) continue;
    const dL = bfs([s.Lt]), dN = bfs([s.Nt]);
    for (const w of st.wires) {
      if (dirs.has(w.id)) continue;
      if (R.uf.find(w.a) === s.L && dL.has(w.a) && dL.has(w.b)) dirs.set(w.id, dL.get(w.a) <= dL.get(w.b) ? 1 : -1);
      else if (R.uf.find(w.a) === s.N && dN.has(w.a) && dN.has(w.b)) dirs.set(w.id, dN.get(w.a) >= dN.get(w.b) ? 1 : -1);
    }
  }
  const inv = st.devices.find(d => d.type === 'inverter');
  if (inv) {
    // DC loop: traverse through panels/batteries (n->p)
    const dcExtra = u => { const [id, k] = u.split('.'); const d = st.devices.find(x => x.id === id); if (d && (d.type === 'pv' || d.type === 'bat') && k === 'n') return [{ to: id + '.p' }]; return []; };
    const dPV = bfs([inv.id + '.pvn'], dcExtra), dB = bfs([inv.id + '.batn'], dcExtra);
    for (const w of st.wires) {
      if (dirs.has(w.id)) continue;
      if (dPV.has(w.a) && dPV.has(w.b) && dPV.get(w.a) !== dPV.get(w.b)) dirs.set(w.id, dPV.get(w.a) < dPV.get(w.b) ? 1 : -1);
      else if (dB.has(w.a) && dB.has(w.b) && dB.get(w.a) !== dB.get(w.b)) dirs.set(w.id, (dB.get(w.a) < dB.get(w.b) ? 1 : -1) * (st.flows && st.flows.batW < 0 ? -1 : 1));
    }
    // AC IN wires from grid
  }
  return dirs;
}
