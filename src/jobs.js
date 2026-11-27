// ===== Procedural jobs: service calls, fix-it puzzles, storms, big projects, license exams =====
import { D, brk, SERVICE, outletWires, lightWires, pvString, PVOUT, BATT, INVGRID, api, nightTracker } from './levels.js';
import { CLIENTS, TIERS } from './extras.js';

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pickOne = (r, a) => a[Math.floor(r() * a.length)];
const shuffle = (r, a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function dateSeed(d = new Date()) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
export const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const LIGHTS = [['swLiving', 'lightLiving'], ['swKitchen', 'lightKitchen'], ['swBed', 'lightBed']];
const LIGHT_DEV = () => LIGHTS.flatMap(([s, l]) => [D(s, { on: true }), D(l)]);
const lightAll = cb => LIGHTS.flatMap(([s, l]) => lightWires(cb, s, l));
// a fully wired, grid-only house
function gridHouse(o = {}) {
  const outs = o.outs || [['outRef', 'ref'], ['outTV', 'tv'], ['outFan', 'fan'], ['outRice', 'rice'], ['outAC2', 'ac2']];
  const devices = [D('meter'), D('rod'), D('panel', brk([{ on: true, rating: 15 }, { on: true, rating: 20 }, { on: true, rating: 20 }, { on: true, rating: 20 }, { on: false, rating: 30 }, { on: false, rating: 20 }])), ...LIGHT_DEV(), ...outs.map(([id, app]) => D(id, { app, appOn: true }))];
  const circ = { outRef: 'b2', outTV: 'b2', outFan: 'b2', outRice: 'b3', outMicro: 'b3', outKettle: 'b3', outAC2: 'b4', outAC1: 'b4', outBed: 'b2', outHeater: 'b5' };
  const prewire = [...(o.noService ? [] : SERVICE), ...lightAll('b1'), ...outs.flatMap(([id]) => outletWires(circ[id], [id], id === 'outHeater' ? '5.5' : '3.5'))];
  if (outs.some(([id]) => id === 'outHeater')) devices.find(d => d.id === 'panel').props.breakers[4].on = true;
  return { devices, prewire, loads: ['lightLiving', 'lightKitchen', 'lightBed', ...outs.map(x => x[0])] };
}
// swap the house to be fed by a hybrid inverter with solar + battery
function hybridize(h, nPv = 6, o = {}) {
  h.devices[0].props = Object.assign({}, h.devices[0].props);
  h.devices.push(D('inv'), D('pviso', { on: true }), D('dcbrk', { on: true }), ...Array.from({ length: o.pvDevs || nPv }, (_, i) => D('pv' + (i + 1))), ...[1, 2, 3, 4].map(i => D('bat' + i)));
  h.prewire = h.prewire.filter(w => !SERVICE.some(s => s[0] === w[0] && s[1] === w[1]));
  h.prewire.push(...INVGRID, ...(nPv ? [...pvString(nPv), ...PVOUT] : []), ...(o.noBatt ? [] : BATT));
  return h;
}

const allRunGoal = loads => ({ t: 'Everything in the house works', f: A => A.allRunning(loads) });
const inspectGoal = { t: '📋 Pass the inspection (call the inspector)', f: (A, st) => !!st.mv.inspected, latch: true };
const noWarn = { t: 'Inspector: zero warnings', f: A => A.noWarnings() };

// ---- job types ----
const TYPES = {
  trip(r) {
    const heavy = shuffle(r, ['rice', 'micro', 'kettle', 'iron']);
    const outs = [['outRef', heavy[0]], ['outRice', heavy[1]], ['outMicro', heavy[2]], ['outKettle', heavy[3]]];
    const h = gridHouse({ outs: [['outTV', 'tv'], ...outs] });
    h.prewire = h.prewire.filter(w => !['outRice', 'outMicro', 'outKettle', 'outRef'].some(o => w[0].startsWith(o + '.') || w[1].startsWith(o + '.')));
    h.prewire.push(...outletWires('b3', outs.map(o => o[0])));
    return { kind: 'trip', icon: '⚡', title: 'Breaker keeps tripping!', pay: 5000 + Math.round(r() * 2500), time: 420, cam: 'kitchen',
      text: 'Every time we cook, the power in the kitchen dies! Please fix it.', tip: 'Turn everything on, watch the breaker, then split the kitchen over free breakers (CB5/CB6).',
      ...h, goals: [allRunGoal(h.loads), { t: 'No breaker over 80% with everything on', f: A => A.allRunning(h.loads) && A.maxRatio() <= 0.8 }, { t: 'Kitchen split over 2+ breakers', f: A => new Set(outs.map(o => { const b = A.breakerOf(o[0]); return b && b.l.key; })).size >= 2 }, noWarn] };
  },
  dead(r) {
    const h = gridHouse();
    const circuits = [['lightBed', 'swBed'], ['lightKitchen', 'swKitchen'], ['outRice'], ['outAC2'], ['outFan']];
    const target = pickOne(r, circuits); const k = 1 + Math.floor(r() * 2);
    const cand = h.prewire.filter(w => target.some(t => w[0].startsWith(t + '.') || w[1].startsWith(t + '.')));
    const kill = shuffle(r, cand).slice(0, k); h.prewire = h.prewire.filter(w => !kill.includes(w));
    return { kind: 'dead', icon: '🔌', title: 'Half the house has no power', pay: 3500 + Math.round(r() * 2000), time: 360, cam: 'house',
      text: 'Something stopped working after the renovation. Find out what and fix it!', tip: 'Use the tester pen: where does the power stop?',
      ...h, goals: [allRunGoal(h.loads), noWarn] };
  },
  outlet(r) {
    const pick = pickOne(r, [['outAC1', 'ac1', true], ['outHeater', 'heater', true], ['outKettle', 'kettle', false], ['outBed', 'laptop', false]]);
    const h = gridHouse(); h.devices.push(D(pick[0], { app: pick[1] }));
    const goals = [{ t: `New outlet works and its appliance is running`, f: A => A.running(pick[0]) }, { t: 'New outlet is grounded', f: A => A.grounded(pick[0] + '.PE') }, allRunGoal(h.loads), noWarn];
    if (pick[2]) goals.splice(1, 0, { t: 'Big load on its own (dedicated) breaker', f: A => A.dedicated(pick[0]) });
    return { kind: 'outlet', icon: '➕', title: 'Add a new outlet', pay: 3000 + Math.round(r() * 3000), time: 360, cam: 'house',
      text: `We bought a new appliance. Please install a proper outlet for it.`, tip: 'Free breakers: CB5 (30A) and CB6 (20A). Match the wire to the breaker.', ...h, goals };
  },
  solar(r, tier) {
    const n = Math.min(9, 4 + Math.floor(r() * 3) + tier);
    const h = hybridize(gridHouse(), 0, { pvDevs: Math.min(12, n + 2) }); h.devices.find(d => d.id === 'pviso').props.on = false;
    return { kind: 'solar', icon: '☀️', title: `Install a ${(n * 0.55).toFixed(1)} kW solar array`, pay: 9000 + n * 1200, time: 600, cam: 'solar', needs: ['mc4', 'ladder'], startTime: 10 * 60,
      text: `Hybrid inverter and batteries are ready. Mount and wire ${n} panels.`, tip: `Max 9 in series (500 V). More than 9? Use 2 equal strings in parallel.`,
      ...h, goals: [{ t: `Solar array at least ${(n * 0.55).toFixed(2)} kW`, f: A => A.pvKW() >= n * 0.55 - 0.01 }, { t: 'PV isolator in the circuit', f: A => A.pvKW() > 0 && !A.issueAny('No PV DC isolator') }, allRunGoal(h.loads), noWarn] };
  },
  backup(r) {
    const h = hybridize(gridHouse({ outs: [['outRef', 'ref'], ['outTV', 'tv'], ['outFan', 'fan']] }), 6, { noBatt: true });
    h.devices.find(d => d.id === 'dcbrk').props.on = false; h.devices.find(d => d.id === 'meter').props.on = true;
    return { kind: 'backup', icon: '🔋', title: 'Brownout backup batteries', pay: 11000 + Math.round(r() * 4000), time: 480, cam: 'utility', needs: ['cutter'], startTime: 18 * 60, gridOn: false, soc: 0.8,
      text: 'Brownouts every night! We have solar, but no batteries. Make the house run at night.', tip: '4 batteries in series, through the DC breaker, 50 mm² cable.',
      ...h, goals: [{ t: '48 V battery bank connected via DC breaker', f: (A, st) => st.R.bat && st.R.bat.ok && !A.issueAny('No DC breaker') }, { t: 'House runs on battery during the brownout', f: (A, st) => A.allRunning(h.loads) && st.flows.batW > 0 }, noWarn] };
  },
  fixit(r, tier) {
    let h = gridHouse(); if (tier >= 2 && r() < 0.5) h = hybridize(h, 6);
    const faults = shuffle(r, ['neutralSwitch', 'noGround', 'reversed', 'thinWire', 'loose', 'loose', 'noRod', 'bigBreaker']).slice(0, 2 + Math.min(3, tier));
    const W = h.prewire; let applied = 0;
    const find = (a, b) => W.findIndex(w => w[0] === a && w[1] === b);
    for (const f of faults) {
      if (f === 'neutralSwitch') { const [s, l] = pickOne(r, LIGHTS); const i1 = find('panel.b1', s + '.a'), i2 = find(s + '.b', l + '.L'), i3 = find(l + '.N', 'panel.nbar'); if (i1 < 0 || i2 < 0 || i3 < 0) continue; W[i1] = ['panel.b1', l + '.L', '2.0']; W[i2] = [l + '.N', s + '.a', '2.0']; W[i3] = [s + '.b', 'panel.nbar', '2.0']; applied++; }
      if (f === 'noGround') { const o = pickOne(r, ['outRef', 'outTV', 'outFan', 'outRice']); const i = W.findIndex(w => w[0] === o + '.PE'); if (i >= 0) { W.splice(i, 1); applied++; } }
      if (f === 'reversed') { const o = pickOne(r, ['outTV', 'outFan', 'outRice']); const i = W.findIndex(w => w[1] === o + '.L'), j = W.findIndex(w => w[0] === o + '.N'); if (i >= 0 && j >= 0) { W[i] = [W[i][0], o + '.N', W[i][2]]; W[j] = [o + '.L', W[j][1], W[j][2]]; applied++; } }
      if (f === 'thinWire') { const i = W.findIndex(w => w[1] === 'outAC2.L'); if (i >= 0) { W[i] = [W[i][0], W[i][1], '2.0']; h.devices.find(d => d.id === 'panel').props.breakers[3].rating = 30; applied++; } }
      if (f === 'bigBreaker') { h.devices.find(d => d.id === 'panel').props.breakers[1].rating = 40; applied++; }
      if (f === 'noRod') { const i = W.findIndex(w => w[1] === 'rod.PE'); if (i >= 0) { W.splice(i, 1); applied++; } }
    }
    const nLoose = faults.filter(f => f === 'loose').length;
    const looseIdx = shuffle(r, W.map((_, i) => i)).slice(0, nLoose); applied += looseIdx.length;
    return { kind: 'fixit', icon: '🕵️', title: 'Inspection & repair', pay: 6000 + applied * 1500, time: 600, cam: 'house', hideInspector: true, inspect: true, looseIdx,
      text: `A "cheap electrician" wired this house. There are ${applied} hidden problems. Find them with your tools, fix them, then call the inspector.`, tip: 'The Inspector panel is hidden on this job. Tester pen, multimeter and thermal camera are your friends. Each failed inspection costs ₱500.',
      ...h, goals: [allRunGoal(h.loads), inspectGoal] };
  },
  storm(r) {
    const h = hybridize(gridHouse(), 6);
    const broken = shuffle(r, [1, 2, 3, 4, 5, 6]).slice(0, 1 + Math.floor(r() * 2));
    broken.forEach(i => { h.devices.find(d => d.id === 'pv' + i).props.broken = true; });
    const pvw = h.prewire.filter(w => /^pv\d/.test(w[0])); const cut = pickOne(r, pvw); h.prewire = h.prewire.filter(w => w !== cut);
    h.devices.find(d => d.id === 'pviso').props.on = false;
    return { kind: 'storm', icon: '🌀', title: 'Typhoon damage repair', pay: 14000 + Math.round(r() * 5000), time: 600, cam: 'solar', needs: ['mc4', 'ladder'], startTime: 11 * 60, weather: 'cloudy',
      text: `Typhoon Ambo hit last night. ${broken.length} solar panel${broken.length > 1 ? 's are' : ' is'} broken and a cable was torn off. Replace and reconnect!`, tip: 'Click a broken panel → Replace (the client pays for parts). Turn the PV isolator OFF while working!',
      ...h, goals: [{ t: 'All 6 panels working again (3.3 kW)', f: A => A.pvKW() >= 3.29 }, allRunGoal(h.loads), noWarn] };
  },
  big(r, tier) {
    const h = hybridize(gridHouse({ outs: [['outRef', 'ref'], ['outTV', 'tv'], ['outAC1', 'ac1'], ['outRice', 'rice'], ['outAC2', 'ac2']] }), 0, { pvDevs: 12 });
    h.devices.find(d => d.id === 'pviso').props.on = false;
    h.devices.push(...[5, 6, 7, 8].map(i => D('bat' + i)));
    return { kind: 'big', icon: '🏗️', title: 'BIG project: 6.6 kW, 2 strings', pay: 30000 + tier * 6000, time: 900, cam: 'solar', needs: ['mc4', 'ladder', 'cutter'], startTime: 9 * 60,
      text: 'Big client, big system: 12 panels as 2 strings of 6 in parallel, and the battery bank doubled to 8 (2 × 4 in series, in parallel).', tip: 'Strings in parallel must be the SAME length. Battery strings too!',
      ...h, goals: [{ t: '12 panels working (6.6 kW)', f: A => A.pvKW() >= 6.59 }, { t: '8 batteries: 2 strings of 4 (200 Ah)', f: (A, st) => st.R.bat && st.R.bat.ok && st.R.bat.flow >= 2 }, allRunGoal(h.loads), noWarn] };
  },
};

export const EXAMS = [
  null,
  { lic: 1, title: 'License Exam I — House wiring', time: 600, pay: 15000, text: 'Inspector Santos is watching. Wire the service, a light with switch, and 3 grounded outlets. No mistakes!',
    build: () => { const devs = [D('meter', { on: false }), D('rod'), D('panel', brk([15, 20, 20])), D('swLiving'), D('lightLiving'), D('outTV', { app: 'tv' }), D('outFan', { app: 'fan' }), D('outRef', { app: 'ref' })]; return { devices: devs, prewire: [], loads: ['lightLiving', 'outTV', 'outFan', 'outRef'], needs: ['cutter'] }; } },
  { lic: 2, title: 'License Exam II — Off-grid solar', time: 720, pay: 30000, text: 'Off-grid cabin. Wire 6 panels, 4 batteries, both isolators. The AC side is done. Inspector Santos checks everything.',
    build: () => { const devs = [D('rod'), D('panel', brk([{ on: true, rating: 20 }, { on: true, rating: 15 }])), D('inv'), D('pviso'), D('dcbrk'), ...[1, 2, 3, 4, 5, 6].map(i => D('pv' + i)), ...[1, 2, 3, 4].map(i => D('bat' + i)), D('outRef', { app: 'ref', appOn: true }), D('swLiving', { on: true }), D('lightLiving')];
      return { devices: devs, prewire: [['inv.outL', 'panel.inL', '14'], ['inv.outN', 'panel.nbar', '14'], ['panel.pebar', 'rod.PE', '8.0'], ['inv.pe', 'panel.pebar', '8.0'], ...outletWires('b1', ['outRef']), ...lightWires('b2', 'swLiving', 'lightLiving')], loads: ['outRef', 'lightLiving'], needs: ['cutter', 'mc4', 'ladder'], gridOn: false }; } },
  { lic: 3, title: 'License Exam III — Full hybrid', time: 1080, pay: 60000, text: 'The final exam. Empty house: grid → inverter → panel, 6 panels, 4 batteries, SPD, 2 lights, 3 outlets. Perfect work only.',
    build: () => { const devs = [D('meter', { on: false }), D('rod'), D('panel', brk([15, 20, 20, 20])), D('inv'), D('pviso'), D('dcbrk'), D('spd'), ...[1, 2, 3, 4, 5, 6].map(i => D('pv' + i)), ...[1, 2, 3, 4].map(i => D('bat' + i)), D('swLiving'), D('lightLiving'), D('swKitchen'), D('lightKitchen'), D('outRef', { app: 'ref' }), D('outTV', { app: 'tv' }), D('outAC2', { app: 'ac2' })];
      return { devices: devs, prewire: [], loads: ['lightLiving', 'lightKitchen', 'outRef', 'outTV', 'outAC2'], needs: ['cutter', 'mc4', 'ladder'], spdGoal: true }; } },
];

export const spdOK = (A) => A.connAll('spd.L', 'panel.bus') && A.connAll('spd.N', 'panel.nbar') && A.grounded('spd.PE');

export function makeExam(lic) {
  const E = EXAMS[lic]; const b = E.build();
  const goals = [allRunGoal(b.loads)];
  if (b.spdGoal) goals.push({ t: 'Surge protector (SPD) installed on the panel', f: A => spdOK(A) });
  goals.push(inspectGoal);
  return { id: 'exam' + lic, gen: true, exam: lic, kind: 'exam', icon: '👮', title: E.title, diff: 'Boss', pay: E.pay, timeLimit: E.time, hardTime: true, inspect: true, hideInspector: true, strict: true,
    brief: `👮 Inspector Santos: "${E.text}"\n\n⏱️ Time limit: ${Math.round(E.time / 60)} minutes (real time). If time runs out, you fail.\n📋 When done, call the inspector. He is strict: any warning, loose screw or broken thing = fail (₱500 fine per try).`,
    devices: b.devices, prewire: b.prewire, needs: b.needs, gridOn: b.gridOn, cam: 'house', gauge: '3.5', goals, startTime: 10 * 60 };
}

// main factory
export function makeJob(spec) {
  const r = rng(spec.seed); const tier = spec.tier || 0; const T = TIERS[tier];
  const j = TYPES[spec.type](r, tier);
  const [cname, cicon] = pickOne(r, CLIENTS);
  const pay = Math.round(j.pay * T.mult * (spec.daily ? 2 : 1) / 50) * 50;
  const L = {
    id: (spec.daily ? 'daily-' : 'job-') + spec.type + '-' + spec.seed, gen: true, daily: !!spec.daily, kind: j.kind, tier, client: cname, clientIcon: cicon,
    icon: j.icon, title: j.title, diff: T.icon + ' ' + T.name, pay, timeLimit: j.time, devices: j.devices, prewire: j.prewire, goals: j.goals, needs: j.needs || [],
    cam: j.cam, gauge: '3.5', startTime: j.startTime ?? 9 * 60, gridOn: j.gridOn, soc: j.soc, hideInspector: j.hideInspector, inspect: j.inspect, looseIdx: j.looseIdx, weather: j.weather,
    brief: `${cicon} ${cname} (${T.icon} ${T.name}): "${j.text}"\n\n⏱️ Finish within ${Math.round(j.time / 60)} min (real time) for a 20% tip.`, tips: [j.tip],
  };
  return L;
}
export const JOB_KINDS = Object.keys(TYPES);
export function randomSpec(seed, career, unlockedTier) {
  const r = rng(seed);
  const kinds = ['trip', 'dead', 'outlet', 'fixit', 'trip', 'dead', 'outlet', 'fixit'];
  if (career.owned.includes('mc4') || career.jobs > 3) kinds.push('solar', 'storm', 'solar');
  if (career.owned.includes('cutter') || career.jobs > 3) kinds.push('backup');
  if (unlockedTier >= 2) kinds.push('big');
  const tier = Math.min(unlockedTier, Math.floor(r() * (unlockedTier + 1.6)));
  return { type: pickOne(r, kinds), seed: Math.floor(r() * 1e9), tier };
}
