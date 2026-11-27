// ===== 3D world: house, yard, devices =====
import * as THREE from 'three';
import { termsOf, APPLIANCES } from './sim.js';

export const KIND_COLOR = { L: 0xb5561d, N: 0x1f6feb, PE: 0x2ea043, 'DC+': 0xe5262b, 'DC-': 0x2a2a2a };
const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.05 }, o));
const box = (w, h, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; m.receiveShadow = true; return m; };
const cyl = (rt, rb, h, mat, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.castShadow = true; return m; };
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

export function makeLabel(text, o = {}) {
  const c = document.createElement('canvas'); const ctx = c.getContext('2d');
  const fs = 44; ctx.font = `bold ${fs}px Segoe UI, Arial, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 28; c.width = w; c.height = fs + 22;
  ctx.font = `bold ${fs}px Segoe UI, Arial, sans-serif`;
  ctx.fillStyle = o.bg || 'rgba(15,20,30,0.78)'; roundRect(ctx, 0, 0, w, c.height, 14); ctx.fill();
  ctx.fillStyle = o.color || '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, 14, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: o.depthTest ?? true, transparent: true }));
  const sc = o.scale || 0.16; s.scale.set(sc * w / c.height, sc, 1); s.renderOrder = 5; s.userData.text = text;
  return s;
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
export function setLabel(s, text, o = {}) { if (s.userData.text === text && s.userData.col === o.color) return; const n = makeLabel(text, Object.assign({ scale: s.scale.y }, o)); s.material.map.dispose(); s.material.map = n.material.map; s.scale.copy(n.scale); s.userData.text = text; s.userData.col = o.color; }

export { buildWorld, HOUSE, CARPORT } from './env.js';

// ---------- devices ----------
function terminal(g, dev, k, kind, x, y, z, label) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), M(KIND_COLOR[kind], { emissive: KIND_COLOR[kind], emissiveIntensity: 0.25, metalness: 0.4 }));
  m.position.set(x, y, z); m.userData = { term: dev.id + '.' + k, kind };
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 16), M(0xd9b44a, { metalness: 0.8, roughness: 0.3 }));
  ring.position.copy(m.position); g.add(ring); g.add(m);
  if (label) { const l = makeLabel(label, { scale: 0.065 }); l.position.set(x, y - 0.09, z + 0.02); g.add(l); }
  return m;
}

export function buildDevice(dev, cat) {
  const g = new THREE.Group(); g.position.set(...cat.pos); g.rotation.y = cat.rot || 0;
  const D = { group: g, terms: new Map(), toggles: [], bodies: [], update: () => {} };
  const addT = (k, x, y, z, label) => { const t = termsOf(dev).find(t => t.k === k); const m = terminal(g, dev, k, t.kind, x, y, z, label); D.terms.set(dev.id + '.' + k, m); return m; };
  const body = m => { m.userData.dev = dev.id; D.bodies.push(m); g.add(m); return m; };
  const toggle = (m, key) => { m.userData.toggle = { dev: dev.id, key }; D.toggles.push(m); g.add(m); return m; };
  const title = (txt, y, sc = 0.13) => { const l = makeLabel(txt, { scale: sc }); l.position.set(0, y, 0.1); g.add(l); return l; };
  const P = dev.props;

  if (dev.type === 'panel') {
    body(at(box(1.3, 1.75, 0.14, M(0x8d959e, { metalness: 0.5, roughness: 0.4 })), 0, 0, 0));
    g.add(at(box(1.18, 1.62, 0.02, M(0x30353b)), 0, 0, 0.075));
    const main = toggle(at(box(0.34, 0.26, 0.08, M(0x111111)), 0, 0.56, 0.1), 'main');
    const mainLever = at(box(0.12, 0.08, 0.06, M(0x2ecc71)), 0, 0.56, 0.16); g.add(mainLever); mainLever.userData.toggle = main.userData.toggle; D.toggles.push(mainLever);
    const ml = makeLabel(`MAIN ${P.mainRating}A`, { scale: 0.07 }); ml.position.set(0, 0.4, 0.12); g.add(ml);
    addT('inL', 0, 0.79, 0.11, 'MAIN IN L');
    const levers = [];
    P.breakers.forEach((b, i) => {
      const col = i % 2, row = Math.floor(i / 2), x = col ? 0.27 : -0.27, y = 0.17 - row * 0.27;
      toggle(at(box(0.24, 0.21, 0.08, M(0x161616)), x, y, 0.1), 'b' + (i + 1));
      const lv = at(box(0.08, 0.07, 0.06, M(0x777777)), x, y, 0.16); lv.userData.toggle = { dev: dev.id, key: 'b' + (i + 1) }; D.toggles.push(lv); g.add(lv);
      const lb = makeLabel(`CB${i + 1} ${b.rating}A`, { scale: 0.055 }); lb.position.set(x, y - 0.088, 0.2); g.add(lb);
      addT('b' + (i + 1), col ? 0.55 : -0.55, y, 0.11, null);
      levers.push({ lv, lb, i });
    });
    g.add(at(box(0.42, 0.05, 0.04, M(0xc0c0c0, { metalness: 0.9 })), -0.32, -0.7, 0.1)); g.add(at(box(0.42, 0.05, 0.04, M(0x2ea043, { metalness: 0.5 })), 0.32, -0.7, 0.1));
    addT('nbar', -0.32, -0.62, 0.12, 'N BAR'); addT('pebar', 0.32, -0.62, 0.12, 'GROUND');
    title('BREAKER PANEL', 1.0);
    D.update = (st, t) => {
      mainLever.material.color.setHex(P.mainTripped ? (Math.sin(t * 10) > 0 ? 0xff8800 : 0x552200) : P.mainOn ? 0x2ecc71 : 0x777777); mainLever.position.y = 0.56 + (P.mainOn ? 0.05 : -0.05);
      setLabel(ml, `MAIN ${P.mainRating}A`);
      for (const { lv, lb, i } of levers) { const b = P.breakers[i]; lv.material.color.setHex(b.tripped ? (Math.sin(t * 10) > 0 ? 0xff8800 : 0x552200) : b.on ? 0x2ecc71 : 0x777777); lv.position.y = 0.17 - Math.floor(i / 2) * 0.27 + (b.on ? 0.045 : -0.045); setLabel(lb, `CB${i + 1} ${b.rating}A`); }
    };
  }
  else if (dev.type === 'inverter') {
    const bm = M(0xeeeeee, { roughness: 0.4 });
    body(at(box(1.1, 1.0, 0.26, bm), 0, 0, 0));
    g.add(at(box(1.1, 0.12, 0.2, M(0x333a44)), 0, -0.56, 0.02));
    const scr = canvasTex(256, 128, () => {}); const scrM = new THREE.MeshBasicMaterial({ map: scr });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), scrM); screen.position.set(0, 0.18, 0.132); g.add(screen);
    const logo = makeLabel('HYBRID 5kW · 48V', { scale: 0.06, bg: 'rgba(0,0,0,0)', color: '#333' }); logo.position.set(0, -0.12, 0.14); g.add(logo);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), new THREE.MeshBasicMaterial({ color: 0x00ff00 })); led.position.set(0.4, 0.38, 0.14); g.add(led);
    [['pvp', 'PV+'], ['pvn', 'PV−'], ['batp', 'BAT+'], ['batn', 'BAT−'], ['inL', 'IN L'], ['inN', 'IN N'], ['outL', 'OUT L'], ['outN', 'OUT N'], ['pe', 'PE']].forEach(([k, l], i) => addT(k, -0.44 + i * 0.11, -0.56, 0.14, l));
    title('INVERTER', 0.66);
    let acc = 0;
    D.update = (st, t, R) => {
      const p = dev.props, ok = R.inv && R.inv.op;
      bm.color.setHex(p.damaged ? 0x2a2522 : 0xeeeeee);
      led.material.color.setHex(p.damaged ? (Math.sin(t * 20) > 0 ? 0xff0000 : 0x220000) : p.fault ? 0xff9900 : ok ? 0x00ff44 : 0x444444);
      acc += 1; if (acc % 15) return;
      const c = scr.image.getContext('2d'); c.fillStyle = p.damaged ? '#200' : ok ? '#06261a' : '#111'; c.fillRect(0, 0, 256, 128);
      c.font = 'bold 22px Consolas, monospace'; c.fillStyle = p.damaged ? '#f44' : '#5f5';
      if (p.damaged) { c.fillText('!! FAULT !!', 60, 40); c.font = '16px Consolas'; c.fillText('DAMAGED', 80, 80); }
      else { c.fillText(`PV  ${(st.flows.pvAvail / 1000 || 0).toFixed(2)} kW`, 10, 28); c.fillText(`BAT ${R.bat && R.bat.ok ? Math.round(st.soc * 100) + '%' : '--'}`, 10, 58); c.fillText(`OUT ${Math.round(st.flows.invLoadW || 0)} W`, 10, 88); c.fillStyle = p.fault ? '#fa0' : '#8f8'; c.font = '15px Consolas'; c.fillText(p.fault ? p.fault.slice(0, 26) : ok ? 'RUNNING' : 'STANDBY', 10, 116); }
      scr.needsUpdate = true;
    };
  }
  else if (dev.type === 'pv') {
    const tilt = new THREE.Group(); tilt.rotation.x = Math.atan(0.2); g.add(tilt);
    const cells = canvasTex(128, 224, (c, w, h) => { c.fillStyle = '#0b1d4a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7f93b8'; c.lineWidth = 1; for (let x = 0; x <= w; x += w / 6) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += h / 10) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, 0, w / 2, h); });
    const top = M(0xffffff, { map: cells, metalness: 0.6, roughness: 0.25 });
    const pm = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.04, 1.95), [M(0xb0b6bd), M(0xb0b6bd), top, M(0x333333), M(0xb0b6bd), M(0xb0b6bd)]); pm.castShadow = true; pm.userData.dev = dev.id; D.bodies.push(pm); tilt.add(pm);
    const jb = at(box(0.3, 0.05, 0.1, M(0x111111)), 0, 0.05, 0.92); tilt.add(jb);
    const tp = terminal(tilt, dev, 'p', 'DC+', 0.22, 0.09, 0.92, null), tn = terminal(tilt, dev, 'n', 'DC-', -0.22, 0.09, 0.92, null);
    D.terms.set(dev.id + '.p', tp); D.terms.set(dev.id + '.n', tn);
    const pl = makeLabel('+', { scale: 0.08, color: '#ff6b6b' }); pl.position.set(0.22, 0.18, 0.92); tilt.add(pl);
    const nl = makeLabel('−', { scale: 0.08 }); nl.position.set(-0.22, 0.18, 0.92); tilt.add(nl);
    const lb = makeLabel(cat.label.replace('Panel ', 'P'), { scale: 0.11 }); lb.position.set(0, 0.25, 0.2); tilt.add(lb);
    const brokenL = makeLabel('💔 BROKEN', { scale: 0.13, color: '#ff6b6b' }); brokenL.position.set(0, 0.45, 0); brokenL.visible = false; tilt.add(brokenL);
    D.update = (st, t, R) => { brokenL.visible = !!P.broken; top.color.setHex(P.broken ? 0x885555 : 0xffffff); if (P.broken) { top.emissiveIntensity = 0; return; } top.emissive.setHex(0x223366); top.emissiveIntensity = R.irr * 0.35 * (R.pv && R.pv.used.has(dev.id) && R.inv && R.inv.pvP > 0 ? 1.6 : 0.5); };
  }
  else if (dev.type === 'bat') {
    body(at(box(0.5, 0.38, 0.3, M(0x2b3a55, { roughness: 0.5 })), 0, 0.19, 0));
    const lb = makeLabel('12.8V', { scale: 0.06 }); lb.position.set(0, 0.25, 0.16); g.add(lb);
    const barBg = at(box(0.36, 0.04, 0.01, M(0x111111)), 0, 0.1, 0.152); g.add(barBg);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.012), new THREE.MeshBasicMaterial({ color: 0x33dd66 })); bar.position.set(0, 0.1, 0.156); g.add(bar);
    addT('p', 0.15, 0.42, 0, null); addT('n', -0.15, 0.42, 0, null);
    const a = makeLabel('+', { scale: 0.08, color: '#ff6b6b' }); a.position.set(0.15, 0.52, 0); g.add(a); const b = makeLabel('−', { scale: 0.08 }); b.position.set(-0.15, 0.52, 0); g.add(b);
    D.update = (st, t, R) => { const s = R.bat && R.bat.used.has(dev.id) ? st.soc : 0.5; bar.scale.x = Math.max(0.02, s); bar.position.x = -0.18 + 0.18 * bar.scale.x; bar.material.color.setHex(s > 0.5 ? 0x33dd66 : s > 0.2 ? 0xffcc00 : 0xff3333); };
  }
  else if (dev.type === 'pviso' || dev.type === 'dcbrk') {
    const isPV = dev.type === 'pviso';
    body(at(box(0.34, 0.46, 0.16, M(isPV ? 0x9aa1a8 : 0x22262b)), 0, 0, 0));
    const handle = toggle(at(box(0.07, 0.2, 0.07, M(isPV ? 0xd62828 : 0xffcc00)), 0, 0, 0.11), 'pos');
    addT('ip', -0.08, 0.3, 0.09, '+IN'); addT('in', 0.08, 0.3, 0.09, '−IN'); addT('op', -0.08, -0.3, 0.09, '+OUT'); addT('on', 0.08, -0.3, 0.09, '−OUT');
    title(isPV ? 'PV ISOLATOR' : 'BATTERY BREAKER', 0.5, 0.09);
    const st0 = makeLabel('OFF', { scale: 0.06 }); st0.position.set(0, -0.14, 0.12); g.add(st0);
    D.update = (st, t) => { handle.rotation.z = P.on ? 0 : Math.PI / 2; setLabel(st0, P.tripped ? 'TRIPPED' : P.on ? 'ON' : 'OFF', { color: P.on ? '#5f5' : P.tripped ? '#fa0' : '#f66' }); };
  }
  else if (dev.type === 'meter') {
    body(at(box(0.44, 0.62, 0.22, M(0x9ba3ab, { metalness: 0.5 })), 0, 0.15, 0.12));
    const dome = cyl(0.16, 0.16, 0.08, new THREE.MeshStandardMaterial({ color: 0xddeeff, transparent: true, opacity: 0.6 })); dome.rotation.x = Math.PI / 2; dome.position.set(0, 0.22, 0.25); g.add(dome);
    const disc = cyl(0.12, 0.12, 0.01, M(0x444444, { metalness: 0.8 })); disc.position.set(0, 0.15, 0.24); g.add(disc);
    const mark = at(box(0.03, 0.01, 0.02, M(0xff0000)), 0.1, 0.16, 0.24); g.add(mark);
    body(at(box(0.36, 0.3, 0.18, M(0x5b636b)), 0, -0.36, 0.12));
    const lev = toggle(at(box(0.06, 0.18, 0.06, M(0xd62828)), 0.22, -0.36, 0.14), 'on');
    addT('L', -0.08, -0.56, 0.18, 'L'); addT('N', 0.08, -0.56, 0.18, 'N');
    title('METER', 0.62, 0.12);
    const s0 = makeLabel('OFF', { scale: 0.06 }); s0.position.set(0, -0.32, 0.23); g.add(s0);
    let ang = 0;
    D.update = (st, t) => { ang += (st.flows.gridW || 0) * 0.00004; disc.rotation.y = ang; mark.position.set(Math.cos(ang) * 0.1, 0.16, 0.24 + Math.sin(ang) * 0.0); lev.rotation.z = P.on ? 0 : -Math.PI / 2; setLabel(s0, st.gridFault ? 'FUSE BLOWN' : !st.gridOn ? 'NO GRID' : P.on ? 'ON' : 'OFF', { color: st.gridFault ? '#f44' : P.on && st.gridOn ? '#5f5' : '#f66' }); };
  }
  else if (dev.type === 'spd') {
    body(at(box(0.18, 0.3, 0.12, M(0xe9ecef)), 0, 0, 0));
    const win = at(box(0.08, 0.05, 0.01, new THREE.MeshBasicMaterial({ color: 0x22cc44 })), 0, 0.03, 0.062); g.add(win);
    addT('L', -0.05, 0.22, 0.05, 'L'); addT('N', 0.05, 0.22, 0.05, 'N'); addT('PE', 0, -0.22, 0.05, 'PE');
    title('SPD', 0.36, 0.08);
    D.update = () => { win.material.color.setHex(P.spent ? 0xdd2222 : 0x22cc44); };
  }
  else if (dev.type === 'rod') {
    g.add(at(cyl(0.025, 0.025, 0.8, M(0xc87533, { metalness: 0.8, roughness: 0.3 })), 0, 0, 0));
    g.add(at(box(0.08, 0.06, 0.08, M(0x996633, { metalness: 0.7 })), 0, 0.26, 0));
    body(at(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 16), M(0x5a4a3a)), 0, 0.02, 0));
    addT('PE', 0, 0.34, 0, null); title('GROUND ROD', 0.55, 0.1);
  }
  else if (dev.type === 'switch') {
    body(at(box(0.16, 0.24, 0.02, M(0xf8f8f2)), 0, 0, 0));
    const rk = toggle(at(box(0.07, 0.12, 0.03, M(0xffffff)), 0, 0, 0.02), 'sw');
    addT('a', 0, 0.2, 0.02, null); addT('b', 0, -0.2, 0.02, null);
    const l1 = makeLabel('1', { scale: 0.05 }); l1.position.set(0.08, 0.2, 0.03); g.add(l1); const l2 = makeLabel('2', { scale: 0.05 }); l2.position.set(0.08, -0.2, 0.03); g.add(l2);
    title(cat.label, 0.32, 0.075);
    D.update = () => { rk.rotation.x = P.on ? -0.35 : 0.35; rk.material.color.setHex(P.on ? 0xccffcc : 0xffffff); };
  }
  else if (dev.type === 'light') {
    body(at(cyl(0.13, 0.13, 0.05, M(0xffffff)), 0, 0, 0));
    g.add(at(cyl(0.008, 0.008, 0.25, M(0x222222)), 0, -0.15, 0));
    const bm = new THREE.MeshStandardMaterial({ color: 0xfff6d5, emissive: 0xffd27a, emissiveIntensity: 0 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), bm); bulb.position.y = -0.36; bulb.userData.dev = dev.id; D.bodies.push(bulb); g.add(bulb);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.18, 20, 1, true), M(0xe8e0d0, { side: THREE.DoubleSide })); shade.position.y = -0.27; g.add(shade);
    const pl = new THREE.PointLight(0xffd9a0, 0, 7, 1.6); pl.position.y = -0.45; g.add(pl);
    addT('L', -0.07, 0.06, 0, 'L'); addT('N', 0.07, 0.06, 0, 'N');
    const lb = makeLabel(cat.label + ' 12W', { scale: 0.08 }); lb.position.set(0, 0.28, 0); g.add(lb);
    D.update = (st, t, R) => { const on = R.loads.get(dev.id) && R.loads.get(dev.id).src; bm.emissiveIntensity = on ? 2.2 : 0; pl.intensity = on ? 3.5 : 0; };
  }
  else if (dev.type === 'outlet') {
    body(at(box(0.3, 0.24, 0.02, M(0xf3eedf)), 0, 0, 0));
    for (const x of [-0.06, 0.06]) { g.add(at(box(0.018, 0.05, 0.01, M(0x222222)), x - 0.012, 0.01, 0.012)); g.add(at(box(0.018, 0.05, 0.01, M(0x222222)), x + 0.012, 0.01, 0.012)); g.add(at(cyl(0.012, 0.012, 0.01, M(0x222222)), x, -0.05, 0.012)); }
    addT('L', -0.1, 0.19, 0.02, null); addT('N', 0, 0.19, 0.02, null); addT('PE', 0.1, 0.19, 0.02, null);
    const tl = makeLabel(cat.label, { scale: 0.07 }); tl.position.set(0, -0.2, 0.04); g.add(tl);
    D.app = null; D.appKey = null;
    D.update = (st, t, R) => {
      if (D.appKey !== P.app) { if (D.app) g.remove(D.app.g); D.app = P.app && P.app !== 'none' ? buildAppliance(P.app, cat.pos[1], dev.id) : null; if (D.app) g.add(D.app.g); D.appKey = P.app; }
      if (D.app) { const l = R.loads.get(dev.id); const run = l && l.src && l.p > 0; D.app.update(run, t, P.appOn, !!(l && l.src)); }
    };
  }
  return D;
}

function buildAppliance(key, y, devId) {
  const A = APPLIANCES[key]; const g = new THREE.Group();
  const floor = y < 0.7, counter = y >= 0.7 && y < 1.4;
  const base = floor ? -y + 0.15 : counter ? -y + 1.1 : 0;
  const glow = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x000000 });
  const lbl = makeLabel(`${A.icon} ${A.name} ${A.w}W`, { scale: 0.09 });
  const parts = []; let spin = null, screen = null;
  const add = (m, x, yy, z) => { m.position.set(x, yy, z); m.userData.dev = devId; g.add(m); parts.push(m); return m; };
  if (key === 'ref') { add(box(0.7, 1.7, 0.65, M(0xeaeef2, { metalness: 0.3 })), 0.6, base + 0.85, 0.4); add(box(0.04, 0.4, 0.04, M(0x999999)), 0.3, base + 1.2, 0.74); lbl.position.set(0.6, base + 1.9, 0.4); }
  else if (key === 'tv') { add(box(1.2, 0.5, 0.4, M(0x5a3d2b)), 0, base + 0.25, 0.5); add(box(1.1, 0.65, 0.05, M(0x111111)), 0, base + 0.9, 0.45); screen = add(new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.58), glow), 0, base + 0.9, 0.48); lbl.position.set(0, base + 1.4, 0.5); }
  else if (key === 'fan') { add(cyl(0.18, 0.2, 0.04, M(0x333333)), 0.2, base + 0.02, 0.6); add(cyl(0.02, 0.02, 1.0, M(0xcccccc)), 0.2, base + 0.5, 0.6); add(cyl(0.08, 0.08, 0.12, M(0x2266aa)), 0.2, base + 1.0, 0.62).rotation.x = Math.PI / 2; spin = new THREE.Group(); for (let i = 0; i < 3; i++) { const b = box(0.08, 0.28, 0.01, M(0x66aaff, { transparent: true, opacity: 0.8 })); b.position.y = 0.15; const p = new THREE.Group(); p.rotation.z = i * 2.094; p.add(b); spin.add(p); } spin.position.set(0.2, base + 1.0, 0.7); g.add(spin); lbl.position.set(0.2, base + 1.35, 0.6); }
  else if (key === 'ac1' || key === 'ac2') { add(box(0.95, 0.32, 0.24, M(0xf7f7f7)), 0, 0.45, 0.13); screen = add(box(0.85, 0.04, 0.02, glow), 0, 0.33, 0.26); lbl.position.set(0, 0.75, 0.2); }
  else if (key === 'heater') { add(box(0.3, 0.45, 0.1, M(0xffffff)), 0.4, 0, 0.06); screen = add(box(0.06, 0.06, 0.02, glow), 0.4, 0.1, 0.12); add(cyl(0.08, 0.05, 0.05, M(0xbbbbbb, { metalness: 0.8 })), 0.4, 0.6, 0.25); lbl.position.set(0.4, 0.4, 0.15); }
  else {
    const dims = { rice: [0.32, 0.28, 0.32, 0xffffff], micro: [0.5, 0.3, 0.38, 0x333333], kettle: [0.2, 0.28, 0.2, 0xb0b0b0], laptop: [0.35, 0.03, 0.25, 0x666666], iron: [0.25, 0.12, 0.14, 0x3366cc], washer: [0.6, 0.85, 0.6, 0xf2f2f2], pump: [0.35, 0.3, 0.25, 0x2255aa] }[key] || [0.3, 0.3, 0.3, 0x888888];
    add(box(dims[0], dims[1], dims[2], M(dims[3], { metalness: 0.2 })), 0, base + dims[1] / 2, 0.3);
    screen = add(box(0.05, 0.03, 0.02, glow), 0, base + dims[1] * 0.7, 0.3 + dims[2] / 2 + 0.01);
    lbl.position.set(0, base + dims[1] + 0.2, 0.3);
  }
  g.add(lbl);
  // cord
  const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -0.04, 0.02), new THREE.Vector3(0, base - 0.05 > -2 ? base : -0.3, 0.15), new THREE.Vector3(parts[0] ? parts[0].position.x : 0, parts[0] ? parts[0].position.y : 0, parts[0] ? parts[0].position.z - 0.1 : 0.3)), 12, 0.01, 4), M(0x222222));
  g.add(cord);
  return {
    g, update: (run, t, on, powered) => {
      glow.emissive.setHex(run ? (key === 'tv' ? new THREE.Color().setHSL((t * 0.2) % 1, 0.6, 0.45).getHex() : key.startsWith('ac') ? 0x55ccff : 0x33ff66) : on ? 0x331100 : 0x000000);
      if (spin && run) spin.rotation.z -= 0.5;
      setLabel(lbl, `${A.icon} ${A.name} ${A.w}W ${run ? '● ON' : on ? (powered ? '' : '✕ no power') : '○ OFF'}`, { color: run ? '#7f7' : on && !powered ? '#f88' : '#fff' });
    }
  };
}
