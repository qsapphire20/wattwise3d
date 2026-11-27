import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildWorld, buildDevice, KIND_COLOR, makeLabel } from './world.js';
import { FX } from './fx.js';
import { LEVELS, SANDBOX, CAT, api } from './levels.js';
import { createState, step, addWire, removeWire, toggleLink, repair, stars, dev as getDev, toast, refresh } from './engine.js';
import { termsOf, TYPES, GAUGES, gauge, APPLIANCES, BREAKER_RATINGS, V_AC, PV, INV, RATE } from './sim.js';
import { SHOP, shopItem, WIRE_PRICE, rankOf, loadCareer, saveCareer, wireBlock, starMult } from './career.js';
import { createWalk } from './walk.js';
import { initMeta, careerDefaults, checkAch, review, bizTick, makeHome, unlockedTier } from './meta.js';
import { COSMETICS, TIERS, LICENSES } from './extras.js';
import { spdOK } from './jobs.js';
import { freshCareer } from './career.js';
import { VERSION, CHANGES, newSince } from './changelog.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const peso = n => (n < 0 ? '−₱' : '₱') + Math.abs(Math.round(n)).toLocaleString();

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
$('#app').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.03, 300);
camera.position.set(4, 11, 15);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, -1); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 0.6; controls.maxDistance = 45;
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

const hemi = new THREE.HemisphereLight(0xcfe6ff, 0x3d5a2a, 0.8); scene.add(hemi);
const amb = new THREE.AmbientLight(0xffffff, 0.15); scene.add(amb);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 }); scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog(0x8ec5ff, 45, 130);
const W = buildWorld(scene);
const fx = new FX(scene, camera);
const walk = createWalk(camera, scene, W);

// ---------- career ----------
let career = careerDefaults(loadCareer());
const ALL = new Set(SHOP.map(s => s.id));
const owned = () => (level && level.sandbox ? ALL : new Set(career.owned));
const has = id => owned().has(id);
const free = () => !level || level.sandbox;
function spend(n, why) { if (free() || !n) return; career.money -= n; if (st) st.jobCost += n; saveCareer(career); }
function walletUI() { $('#wallet').textContent = level && level.sandbox ? '💰 Sandbox (free)' : `💰 ${peso(career.money)} · ${rankOf(career.earned)}`; }

// ---------- game state ----------
let st = null, devs = new Map(), wireMeshes = new Map(), level = null;
let mode = 'wire', sel = null, selected = null, meterA = null, roofMode = 0, thermal = false;
const pickables = () => { const a = []; for (const D of devs.values()) { for (const m of D.terms.values()) a.push(m); a.push(...D.toggles, ...D.bodies); if (D.app) D.app.g.traverse(o => { if (o.isMesh && o.userData.dev) a.push(o); }); } for (const w of wireMeshes.values()) a.push(w.mesh); return a; };

function clearLevel() {
  for (const D of devs.values()) scene.remove(D.group);
  for (const w of wireMeshes.values()) { scene.remove(w.mesh); w.mesh.geometry.dispose(); }
  devs.clear(); wireMeshes.clear(); sel = null; selected = null; meterA = null;
}
function loadLevel(L) {
  clearLevel(); level = L; st = createState(L, { tools: owned() });
  for (const d of st.devices) { const D = buildDevice(d, CAT[d.id]); devs.set(d.id, D); scene.add(D.group); }
  scene.updateMatrixWorld(true);
  syncWires();
  $('#gauge').value = L.gauge || '3.5';
  if (walk.P.on) exitWalk();
  setView(L.cam || 'house', true);
  $('#menu').classList.add('hidden'); $('#shop').classList.add('hidden');
  renderGoals(); showBrief();
  $('#lvlTitle').textContent = `${L.icon} ${L.sandbox ? 'Sandbox: ' : L.gen ? '' : 'Job ' + L.id + ': '}${L.title}`;
  $('#gridBtn').style.display = st.devices.some(d => d.type === 'meter') ? '' : 'none';
  st.speed = L.speed ?? 1; updateSpeedBtns();
  thermal = false; $('#thermal').classList.add('hidden');
  if (L.weather) st.weather = L.weather;
  if (L.looseIdx) for (const i of L.looseIdx) if (st.wires[i]) st.wires[i].loose = true;
  st.mv.t0 = null; st.mv.elapsed = 0;
  $('#inspectBtn').classList.toggle('hidden', !L.inspect); $('#timer').classList.toggle('hidden', !L.timeLimit);
  if (L.disasters) st.mv.nextDis = st.time + 600 + Math.random() * 900;
  fx.rain(false);
  infoPanel(null); walletUI(); setMode('wire'); applyCosmetics();
}

// ---------- wires ----------
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
function termPos(id, out = new THREE.Vector3()) { const D = devs.get(id.split('.')[0]); const m = D && D.terms.get(id); if (!m) return out.set(0, 0, 0); return m.getWorldPosition(out); }
function termKind(id) { const [d, k] = id.split('.'); const dv = getDev(st, d); const t = dv && termsOf(dv).find(t => t.k === k); return t ? t.kind : 'L'; }
function termLabel(id) { const [d, k] = id.split('.'); const dv = getDev(st, d); const t = dv && termsOf(dv).find(t => t.k === k); return `${(CAT[d] && CAT[d].label) || TYPES[dv.type].name} — ${t ? t.label : k}`; }
function devName(id) { const d = getDev(st, id); return (CAT[id] && CAT[id].label) || (d ? TYPES[d.type].name : id); }
const inH = v => v.x > -5.95 && v.x < 5.95 && v.z > -3.95 && v.z < 3.95;
let routeN = 0;
function wireCurve(a, b) {
  const d = a.distanceTo(b);
  if (inH(a) && inH(b) && d > 0.9) {
    const y = 2.8 - (routeN++ % 6) * 0.022, pts = [a.clone(), new THREE.Vector3(a.x, y, a.z), new THREE.Vector3(b.x, y, a.z), new THREE.Vector3(b.x, y, b.z), b.clone()];
    const path = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) if (pts[i].distanceTo(pts[i + 1]) > 0.001) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    if (path.curves.length) return path;
  }
  const mid = a.clone().add(b).multiplyScalar(0.5); mid.y += Math.min(1.1, 0.05 + 0.12 * d); return new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone());
}
function syncWires() {
  const ids = new Set(st.wires.map(w => w.id));
  for (const [id, w] of wireMeshes) if (!ids.has(id)) { scene.remove(w.mesh); w.mesh.geometry.dispose(); wireMeshes.delete(id); }
  for (const w of st.wires) {
    if (wireMeshes.has(w.id)) { const wm = wireMeshes.get(w.id); if (wm.g !== w.g) { scene.remove(wm.mesh); wireMeshes.delete(w.id); } else continue; }
    const a = termPos(w.a, new THREE.Vector3()), b = termPos(w.b, new THREE.Vector3());
    const curve = wireCurve(a, b); const mm = gauge(w.g).mm, kind = termKind(w.a);
    const col = new THREE.Color(KIND_COLOR[kind] === 0x2a2a2a ? 0x151515 : KIND_COLOR[kind]);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, curve.curves ? 90 : 40, 0.008 + Math.sqrt(mm) * 0.004, 7), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }));
    mesh.castShadow = true; mesh.userData.wire = w.id; scene.add(mesh);
    const dc = kind.startsWith('DC'), bat = /bat|dcbrk/.test(w.a + w.b);
    wireMeshes.set(w.id, { mesh, curve, lut: curve.getSpacedPoints(64), len: curve.getLength(), base: col.clone(), g: w.g, dotColor: dc ? (bat ? 0x33e0ff : 0xffa31a) : 0xffe14d });
  }
}
const wireLen = id => { const wm = wireMeshes.get(id); return wm ? wm.len : 0; };

// flow dots
const MAXD = 4000;
const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }), MAXD);
dots.frustumCulled = false; dots.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(dots);
const dm = new THREE.Matrix4(), dcol = new THREE.Color();
let flowPhase = new Map(), showFlow = true;
function updateDots(dt) {
  let n = 0;
  if (showFlow && st && st.currents) for (const [id, wm] of wireMeshes) {
    const I = st.currents.wires.get(id) || 0; if (I < 0.03) continue;
    const dir = st.dirs.get(id) || 1; const sp = 0.35 + Math.min(2.8, I / 5);
    const ph = ((flowPhase.get(id) || 0) + dt * sp * dir); flowPhase.set(id, ph);
    const cnt = Math.max(2, Math.min(70, Math.floor(wm.len / 0.22)));
    const sz = 0.7 + Math.min(1.6, Math.sqrt(I) / 4);
    dcol.setHex(wm.dotColor);
    for (let i = 0; i < cnt && n < MAXD; i++) {
      let f = ((i / cnt) + ph / wm.len) % 1; if (f < 0) f += 1;
      const k = f * 64, i0 = Math.floor(k), t = k - i0, p0 = wm.lut[i0], p1 = wm.lut[Math.min(64, i0 + 1)];
      dm.makeScale(sz, sz, sz); dm.setPosition(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t, p0.z + (p1.z - p0.z) * t);
      dots.setMatrixAt(n, dm); dots.setColorAt(n, dcol); n++;
    }
  }
  dots.count = n; dots.instanceMatrix.needsUpdate = true; if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
}

const prevGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const prevLine = new THREE.Line(prevGeo, new THREE.LineDashedMaterial({ color: 0xffff66, dashSize: 0.08, gapSize: 0.05, depthTest: false }));
prevLine.renderOrder = 10; prevLine.visible = false; scene.add(prevLine);

// ---------- picking ----------
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let hover = null, downXY = null, dragged = false, justLocking = false, lockFailed = false;
function pick(e, center) {
  if (center) mouse.set(0, 0); else mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hits = ray.intersectObjects(pickables(), false);
  if (!hits.length) { const g = ray.intersectObject(W.ground); return { point: g[0] ? g[0].point : ray.ray.at(3, new THREE.Vector3()) }; }
  const term = hits.find(h => h.object.userData.term && h.distance < hits[0].distance + (center ? 0.12 : 0.25));
  const h = term || hits[0];
  return { obj: h.object, point: h.point, ud: h.object.userData, dist: h.distance };
}
const walkCenter = () => walk.P.on && (walk.P.locked || document.pointerLockElement === renderer.domElement);
renderer.domElement.addEventListener('pointerdown', e => {
  downXY = [e.clientX, e.clientY]; dragged = false; fx.ctx();
  justLocking = false;
  if (walk.P.on && !walkCenter() && e.button === 0 && !lockFailed) { justLocking = true; try { const r = renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => { lockFailed = true; justLocking = false; }); } catch (err) { lockFailed = true; justLocking = false; } }
});
document.addEventListener('pointerlockerror', () => { lockFailed = true; justLocking = false; });
document.addEventListener('pointerlockchange', () => { walk.P.locked = document.pointerLockElement === renderer.domElement; $('#lockHint').classList.toggle('hidden', !walk.P.on || walk.P.locked); });
document.addEventListener('mousemove', e => {
  if (!walk.P.on) return;
  if (walkCenter()) walk.look(e.movementX, e.movementY);
  else if (e.buttons & 1 && e.target === renderer.domElement) { walk.look(e.movementX, e.movementY); if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) dragged = true; }
});
function hoverInfo(p) {
  const ud = p.ud || {};
  if (ud.term) { const cnt = st.wires.filter(w => w.a === ud.term || w.b === ud.term).length; return `<b>${termLabel(ud.term)}</b><br><span class="k k-${ud.kind.replace('+', 'p').replace('-', 'n')}">${ud.kind}</span> ${cnt ? cnt + ' wire' + (cnt > 1 ? 's' : '') : 'no wires'}`; }
  if (ud.toggle) { const k = ud.toggle.dev + ':' + (ud.toggle.key === 'on' || ud.toggle.key === 'sw' ? ud.toggle.key : ud.toggle.key); const I = st.currents && st.currents.links.get(k); return `Click to switch ON/OFF${mode === 'clamp' && has('clamp') && I !== undefined ? `<br>🧲 <b>${I.toFixed(1)} A</b>` : ''}`; }
  if (ud.wire) return wireTip(ud.wire);
  if (ud.dev) return `<b>${devName(ud.dev)}</b><br>click for details`;
  return '';
}
renderer.domElement.addEventListener('pointermove', e => {
  if (!st || walk.P.on) return;
  const p = pick(e);
  if (hover && hover !== p.obj && hover.userData.term) hover.scale.setScalar(sel === hover.userData.term ? 1.7 : 1);
  hover = p.obj || null;
  const tip = $('#tip'); const h = hoverInfo(p);
  if (p.ud && p.ud.term) p.obj.scale.setScalar(1.5);
  if (h) { tip.innerHTML = h; tip.style.display = 'block'; tip.style.left = e.clientX + 16 + 'px'; tip.style.top = e.clientY + 12 + 'px'; renderer.domElement.style.cursor = p.ud.term ? 'crosshair' : 'pointer'; }
  else { tip.style.display = 'none'; renderer.domElement.style.cursor = ''; }
  if (sel && p.point) previewTo(p.ud && p.ud.term ? termPos(p.ud.term, tmpB) : p.point);
});
function previewTo(q) { const pos = prevGeo.attributes.position; termPos(sel, tmpA); pos.setXYZ(0, tmpA.x, tmpA.y, tmpA.z); pos.setXYZ(1, q.x, q.y, q.z); pos.needsUpdate = true; prevLine.computeLineDistances(); prevLine.visible = true; }
function wireTip(id) {
  const w = st.wires.find(x => x.id === id); if (!w) return '';
  const I = st.currents ? st.currents.wires.get(id) || 0 : 0;
  return `<b>Wire ${gauge(w.g).mm} mm²</b> (max ${gauge(w.g).amp}A)<br>${has('clamp') ? (mode === 'clamp' ? '🧲 <b style="font-size:16px">' : 'Current: ') + I.toFixed(1) + ' A' + (mode === 'clamp' ? '</b>' : '') : 'Current: ? (needs 🧲 Clamp Meter)'}<br>${mode === 'cut' ? '✂️ click to cut' : 'click for details'}`;
}
renderer.domElement.addEventListener('pointerup', e => {
  if (!st || !downXY) return;
  const dxy = downXY; downXY = null;
  if (dragged || (!walkCenter() && Math.hypot(e.clientX - dxy[0], e.clientY - dxy[1]) > 5)) return;
  if (e.button !== 0) { cancelSel(); return; }
  if (justLocking) { justLocking = false; return; }
  useAt(pick(e, walkCenter()));
});
renderer.domElement.addEventListener('contextmenu', e => { e.preventDefault(); cancelSel(); });
function useAt(p) {
  const ud = p.ud || {};
  if (walk.P.on && (ud.term || ud.toggle || ud.wire || ud.dev)) { const why = walk.reachOK(p.point); if (why) { toast(st, why); return; } walk.poke(); }
  if (ud.term) {
    if (mode === 'meter') return meterClick(ud.term);
    if (mode === 'cut' || mode === 'clamp') return;
    if (!sel) { sel = ud.term; fx.sound('wire'); return; }
    if (sel === ud.term) return cancelSel();
    const g = $('#gauge').value;
    const block = free() ? null : wireBlock(owned(), sel, ud.term, g);
    if (block) { toast(st, block); fx.sound('buzz'); cancelSel(); return; }
    const w = addWire(st, sel, ud.term, g);
    cancelSel(); afterChange();
    if (w) { fx.sound('wire'); const cost = Math.round(wireLen(w.id) * (WIRE_PRICE[g] || 30)); w.cost = cost; spend(cost); walletUI(); }
    return;
  }
  if (ud.wire) {
    if (mode === 'cut') { const w = st.wires.find(x => x.id === ud.wire); if (w && w.cost && !free()) { career.money += Math.round(w.cost * 0.5); st.jobCost -= Math.round(w.cost * 0.5); saveCareer(career); } removeWire(st, ud.wire); fx.sound('click'); afterChange(); walletUI(); return; }
    if (mode === 'clamp') { if (!has('clamp')) { toast(st, '🔒 Buy the 🧲 Clamp Meter in the Shop to measure amps.'); return; } const I = st.currents ? st.currents.wires.get(ud.wire) || 0 : 0; toast(st, `🧲 Clamp meter: ${I.toFixed(2)} A`, 'meter'); fx.sound('click'); return; }
    selected = { wire: ud.wire }; infoPanel(selected); freeMouse(); return;
  }
  if (ud.toggle) { const d = getDev(st, ud.toggle.dev); toggleLink(st, d, ud.toggle.key); afterChange(); selected = { dev: d.id }; infoPanel(selected); return; }
  if (ud.dev) { selected = { dev: ud.dev }; infoPanel(selected); freeMouse(); return; }
  cancelSel();
}
function freeMouse() { if (walk.P.on && document.pointerLockElement) { document.exitPointerLock(); toast(st, '🖱️ Mouse freed to use the panel. Click the 3D view to continue walking.'); } }
function cancelSel() { if (sel) { const D = devs.get(sel.split('.')[0]); const m = D && D.terms.get(sel); if (m) m.scale.setScalar(1); } sel = null; prevLine.visible = false; }
function afterChange() { syncWires(); flushEvents(); infoPanel(selected); }
function meterClick(t) {
  if (!has('dmm')) {
    const R = st.R, n = R.uf.find(t); const live = R.sources.some(s => !s.short && n === s.L);
    walk.penGlow(live); setTimeout(() => walk.penGlow(false), 900);
    if (live) { toast(st, '🔴 BEEEP! Tester pen: LIVE AC voltage here!', 'zap'); fx.sound('zap'); } else { toast(st, '⚪ Tester pen: no AC detected. (Pens can\'t detect DC — buy a 📟 Digital Multimeter.)', 'meter'); fx.sound('click'); }
    return;
  }
  if (!meterA) { meterA = t; toast(st, '📟 Red probe on: ' + termLabel(t) + '. Now touch the black probe.'); fx.sound('wire'); walk.screen('RED ON'); return; }
  const r = measure(meterA, t); toast(st, `📟 ${r}`, 'meter'); $('#meterRead').textContent = r; meterA = null; fx.sound('click'); walk.screen(r.split(' ').slice(0, 2).join(''));
}
function measure(a, b) {
  const R = st.R, na = R.uf.find(a), nb = R.uf.find(b);
  if (na === nb) return '0.0 V — same wire (continuity ✔)';
  const ac = n => { for (const s of R.sources) { if (s.short) continue; if (n === s.L) return { g: s.id, v: V_AC }; if (n === s.N) return { g: s.id, v: 0 }; } return null; };
  const va = ac(na), vb = ac(nb);
  if (va && vb && va.g === vb.g) return `${Math.abs(va.v - vb.v).toFixed(0)} V AC`;
  const P = R.pots;
  if (P.pot.has(na) && P.pot.has(nb) && P.comp.get(na) === P.comp.get(nb)) return `${(P.pot.get(na) - P.pot.get(nb)).toFixed(1)} V DC`;
  if ((va && va.v) || (vb && vb.v)) return '230 V AC (live vs. floating point — careful!)';
  return '0 V — no circuit between these points';
}

// ---------- events → fx ----------
function eventPos(e) {
  const v = new THREE.Vector3();
  if (!e.at) return v.copy(walk.P.on ? camera.position : controls.target);
  if (e.wire || wireMeshes.has(e.at)) { const wm = wireMeshes.get(e.at); if (wm) return wm.curve.getPoint(0.5); }
  if (e.at.includes('.')) return termPos(e.at, v);
  const D = devs.get(e.at); if (!D) return v.copy(controls.target);
  D.group.getWorldPosition(v);
  if (e.link && getDev(st, e.at).type === 'panel') { const k = e.link; const t = D.terms.get(e.at + '.' + (k === 'main' ? 'inL' : k)); if (t) t.getWorldPosition(v); }
  return v;
}
function flushEvents() {
  if (!st) return;
  for (const e of st.events) {
    fx.play(e.type, eventPos(e));
    if (['zap', 'arc', 'boom', 'fire', 'melt', 'short', 'spark'].includes(e.type)) st.mv.bad = true;
    if (e.type === 'zap' || e.type === 'arc') career.cnt.zap = (career.cnt.zap || 0) + 1;
    if (e.type === 'boom' && e.at === 'inv') career.cnt.boom = (career.cnt.boom || 0) + 1;
  }
  if (st.events.length) checkAch(career, ctx);
  st.events = [];
  syncWires();
}

// ---------- info panel ----------
function infoPanel(s) {
  const box = $('#info'); if (!s || !st) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  let h = ''; const R = st.R; const clamp = has('clamp');
  const amps = I => clamp ? I.toFixed(1) + ' A' : '<span class="dim">? A</span>';
  if (s.wire) {
    const w = st.wires.find(x => x.id === s.wire); if (!w) { selected = null; box.classList.add('hidden'); return; }
    const I = st.currents ? st.currents.wires.get(w.id) || 0 : 0, info = st.design.wireInfo.get(w.id) || {};
    h = `<div class="x" id="infoX">✕</div><h3>🧵 Wire</h3><p>From: <b>${termLabel(w.a)}</b><br>To: <b>${termLabel(w.b)}</b></p>
    <p>Size: <select id="wg">${GAUGES.map(g => `<option value="${g.id}" ${g.id === w.g ? 'selected' : ''}>${g.mm} mm²${g.pv ? ' PV' : ''} (${g.amp}A)</option>`).join('')}</select></p>
    <p>Current now: <b>${amps(I)}</b>${clamp ? '' : ' <span class="dim">(🧲 Clamp Meter shows amps)</span>'}<br>Needs at least: <b>${info.need ? info.need.toFixed(0) + ' A' : '—'}</b> ${info.why ? '(' + info.why + ')' : ''}<br>${thermal || has('thermal') ? 'Heat: ' + bar(st.heat[w.id] || 0) + (w.loose ? ' <span class="warn">LOOSE terminal!</span>' : '') : ''}</p>
    <div class="row"><button id="wtight">🔧 Re-tighten terminals</button><button id="wdel" class="danger">✂️ Cut</button></div>`;
    box.innerHTML = h;
    $('#wg').onchange = ev => { const ng = ev.target.value; const blk = free() ? null : wireBlock(owned(), w.a, w.b, ng); if (blk) { toast(st, blk); ev.target.value = w.g; return; } const c2 = Math.round(wireLen(w.id) * (WIRE_PRICE[ng] || 30)); if (w.cost && !free()) { career.money += Math.round(w.cost * 0.5); st.jobCost -= Math.round(w.cost * 0.5); } spend(c2); w.cost = c2; w.g = ng; st.heat[w.id] = 0; w.smoking = false; w.loose = !has('torque') && Math.random() < 0.1; refresh(st); afterChange(); walletUI(); };
    $('#wtight').onclick = () => { if (w.loose) { w.loose = false; st.heat[w.id] = Math.min(st.heat[w.id] || 0, 0.3); toast(st, '🔧 It WAS loose! Tightened properly now. 👍'); } else toast(st, '🔧 Checked — already tight.'); fx.sound('click'); infoPanel(selected); };
    $('#wdel').onclick = () => { if (w.cost && !free()) { career.money += Math.round(w.cost * 0.5); st.jobCost -= Math.round(w.cost * 0.5); saveCareer(career); } removeWire(st, w.id); selected = null; afterChange(); walletUI(); };
    $('#infoX').onclick = () => { selected = null; infoPanel(null); };
    return;
  }
  const d = getDev(st, s.dev); if (!d) return; const P = d.props;
  const linkI = k => st.currents ? st.currents.links.get(d.id + ':' + k) || 0 : 0;
  h = `<div class="x" id="infoX">✕</div><h3>${devName(d.id)}</h3>`;
  if (d.type === 'panel') {
    h += `<div class="row"><button data-t="main" class="${P.mainOn ? 'on' : 'off'}">MAIN ${P.mainOn ? 'ON' : P.mainTripped ? 'TRIPPED' : 'OFF'}</button> ${P.mainRating}A · ${amps(linkI('main'))}</div>`;
    P.breakers.forEach((b, i) => { const I = linkI('b' + (i + 1)); h += `<div class="row"><button data-t="b${i + 1}" class="${b.on ? 'on' : b.tripped ? 'trip' : 'off'}">CB${i + 1} ${b.on ? 'ON' : b.tripped ? 'TRIPPED' : 'OFF'}</button><select data-r="${i}">${BREAKER_RATINGS.map(r => `<option ${r === b.rating ? 'selected' : ''}>${r}</option>`).join('')}</select>A ${clamp ? `<span class="meterbar">${bar(I / b.rating, true)}</span>` : ''} ${amps(I)}</div>`; });
    h += `<p class="dim">Turn a breaker OFF before wiring its circuit.${clamp ? ' Bars show load vs. breaker size.' : ' Buy the 🧲 Clamp Meter to see amps.'}</p>`;
  } else if (d.type === 'switch') h += `<button data-t="sw" class="${P.on ? 'on' : 'off'} big">${P.on ? 'ON' : 'OFF'}</button>`;
  else if (d.type === 'pviso' || d.type === 'dcbrk') h += `<button data-t="pos" class="${P.on ? 'on' : P.tripped ? 'trip' : 'off'} big">${P.on ? 'ON' : P.tripped ? 'TRIPPED' : 'OFF'}</button><p>Rating: ${P.rating}A · Current: ${amps(linkI('pos'))}</p><p class="dim">${d.type === 'pviso' ? 'Turn OFF before touching solar wires. DC arcs don\'t stop by themselves!' : 'Battery current can reach 100A+. This breaker stops a fire if something shorts.'}</p>`;
  else if (d.type === 'meter') h += `<button data-t="on" class="${P.on ? 'on' : 'off'} big">Disconnect ${P.on ? 'ON' : 'OFF'}</button><p>Grid: ${st.gridFault ? '❌ ' + st.gridFault : st.gridOn ? '✅ 230V available' : '🌑 Brownout'}<br>Using now: <b>${Math.round(st.flows.gridW)} W</b></p>${st.gridFault ? `<button id="rep" class="warnb">🔧 Call utility (${peso(1500)})</button>` : ''}`;
  else if (d.type === 'outlet') {
    const l = R.loads.get(d.id) || {}; const A = APPLIANCES[P.app || 'none'];
    if (P.fried) h += `<p class="bad">💀 The appliance here was fried by lightning.</p><button id="buyNew" class="warnb">🛒 Buy a new one (${peso(6000)})</button>`;
    else h += `<p>Plug in: <select id="app">${Object.entries(APPLIANCES).map(([k, a]) => `<option value="${k}" ${k === P.app ? 'selected' : ''}>${a.icon} ${a.name}${a.w ? ' — ' + a.w + 'W' : ''}</option>`).join('')}</select></p>
    ${P.app && P.app !== 'none' ? `<button id="appOn" class="${P.appOn ? 'on' : 'off'} big">${A.icon} ${P.appOn ? 'ON' : 'OFF'}</button>` : ''}
    <p>Power: ${l.src ? '✅ ' + (l.src === 'grid' ? 'from grid' : 'from inverter') : '❌ no power'}${l.rev ? ' <span class="warn">(L/N swapped)</span>' : ''}<br>Using: <b>${Math.round(l.p || 0)} W</b> = ${((l.p || 0) / V_AC).toFixed(2)} A</p>`;
  } else if (d.type === 'light') { const l = R.loads.get(d.id) || {}; h += `<p>${l.src ? '💡 ON — 12W LED' : '⚫ OFF / no power'}</p>`; }
  else if (d.type === 'inverter') {
    const pv = R.pv || {}, b = R.bat || {};
    h += `<p>Status: <b class="${P.damaged ? 'bad' : P.fault ? 'warn' : R.inv.op ? 'good' : ''}">${P.damaged || P.fault || R.inv.reason}</b></p>
    <table><tr><td>PV voltage</td><td>${pv.vin ? pv.vmp.toFixed(0) + ' V' : '—'} ${pv.vin && !pv.mpptOk ? '<span class="warn">out of range</span>' : ''}</td></tr>
    <tr><td>PV available</td><td>${Math.round(R.inv.pvP)} W</td></tr><tr><td>Battery</td><td>${b.connected ? b.voltage.toFixed(1) + ' V' : '—'} ${b.ok ? '· ' + Math.round(st.soc * 100) + '% · ' + (b.capWh / 1000).toFixed(1) + ' kWh' : ''}</td></tr>
    <tr><td>Grid AC IN</td><td>${R.acIn ? '✅ connected' : '—'}</td></tr><tr><td>Output</td><td>${Math.round(st.flows.invLoadW)} W / 5000 W</td></tr></table>
    <p class="dim">MPPT ${INV.mpptMin}–${INV.mpptMax} V · max ${INV.vocMax} V Voc · battery 48 V</p>
    ${P.damaged ? `<button id="rep" class="warnb">🔧 Replace inverter (${peso(45000)})</button>` : `<button data-t="inv" class="${P.on ? 'on' : 'off'}">Power ${P.on ? 'ON' : 'OFF'}</button>`}`;
  } else if (d.type === 'pv' && P.broken) h += `<p class="bad">💔 Cracked by the typhoon. It makes no power and breaks the string.</p><button id="pvRep" class="warnb">🔧 Replace panel (${level.home ? peso(7500) : 'client pays'})</button>`;
  else if (d.type === 'spd') h += `<p>${P.spent ? '🔴 SPENT — it absorbed a surge. Replace it!' : '🟢 Ready'} · ${spdOK(api(st)) ? '✅ installed correctly' : '⚠️ not connected right (L from a breaker/bus, N to N bar, PE to ground bar)'}</p>${P.spent ? `<button id="spdRep" class="warnb">🔧 Replace SPD (${peso(2500)})</button>` : ''}`;
  else if (d.type === 'pv') h += `<p>550 W · Voc ${PV.voc} V · Vmp ${PV.vmp} V · Imp ${PV.imp} A</p><p>${R.pv && R.pv.used.has(d.id) ? '✅ part of a working string' : '⚠️ not in a complete string'}</p><p class="dim">Series = more volts. Parallel = more amps.</p>`;
  else if (d.type === 'bat') h += `<p>LiFePO4 12.8 V · 100 Ah · 1.28 kWh</p><p>${R.bat && R.bat.used.has(d.id) ? '✅ in the bank (' + R.bat.voltage.toFixed(1) + ' V)' : '⚠️ not in a complete bank'}</p>`;
  else if (d.type === 'rod') h += `<p>Copper-clad ground rod. Connect the panel ground bar here. It sends fault current safely to earth.</p>`;
  const myIssues = level.hideInspector ? [] : st.design.issues.concat(R.issues).filter(i => i.at === d.id);
  if (myIssues.length) h += myIssues.map(i => `<p class="${i.lvl === 'error' ? 'bad' : 'warn'}">⚠️ ${i.msg}</p>`).join('');
  box.innerHTML = h;
  box.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { const k = b.dataset.t; if (k === 'inv') { P.on = !P.on; refresh(st); } else toggleLink(st, d, k); afterChange(); });
  box.querySelectorAll('[data-r]').forEach(s => s.onchange = () => { P.breakers[+s.dataset.r].rating = +s.value; d._terms = null; refresh(st); afterChange(); });
  const bn = $('#buyNew'); if (bn) bn.onclick = () => { spend(6000); P.fried = false; walletUI(); infoPanel(selected); };
  const a = $('#app'); if (a) a.onchange = () => { P.app = a.value; P.appOn = a.value !== 'none'; refresh(st); afterChange(); };
  const ao = $('#appOn'); if (ao) ao.onclick = () => { P.appOn = !P.appOn; fx.sound('click'); refresh(st); afterChange(); };
  const pr = $('#pvRep'); if (pr) pr.onclick = () => { P.broken = false; if (level.home) spend(7500); refresh(st); fx.sound('click'); afterChange(); walletUI(); };
  const sr = $('#spdRep'); if (sr) sr.onclick = () => { P.spent = false; spend(2500); refresh(st); afterChange(); walletUI(); };
  const rp = $('#rep'); if (rp) rp.onclick = () => { const c = repair(st, d); spend(c); walletUI(); afterChange(); };
  $('#infoX').onclick = () => { selected = null; infoPanel(null); };
}
const bar = (f, load) => { f = Math.max(0, Math.min(1.2, f)); const c = f > 1 ? '#ff4040' : f > 0.8 ? '#ffb020' : load ? '#40d070' : '#ff9040'; return `<span class="bar"><i style="width:${Math.min(100, f * 100)}%;background:${c}"></i></span>`; };

// ---------- goals / HUD ----------
function renderGoals() {
  const g = $('#goals'); g.innerHTML = '';
  if (level.sandbox) { g.innerHTML = '<p class="dim">No goals. Experiment freely! 💥</p>'; return; }
  if (level.home) { g.innerHTML = '<p class="dim">🏡 Your house — no deadline. Saved automatically. Try a full day with &lt; 1 kWh from the grid!</p>'; return; }
  level.goals.forEach((x, i) => { const r = el('div', 'goal', `<span class="ck"></span> ${x.t}`); r.id = 'goal' + i; g.appendChild(r); });
}
function checkGoals() {
  if (level.sandbox || level.home || !level.goals || !level.goals.length || st.complete) return;
  const A = api(st); let all = true;
  level.goals.forEach((x, i) => {
    let ok = false; try { ok = !!x.f(A, st); } catch (e) { ok = false; }
    if (ok && x.latch) st.goalsDone[i] = true;
    const done = !!(ok || st.goalsDone[i]);
    if (done && !st['_g' + i]) { st['_g' + i] = true; fx.sound('wire'); }
    if (!done) st['_g' + i] = false;
    const r = $('#goal' + i); if (r) r.classList.toggle('done', done);
    if (!done) all = false;
  });
  if (all && !st.R.issues.some(i => i.lvl === 'error')) win();
  else if (level.hardTime && st.mv.elapsed > level.timeLimit) failJob('⏱️ Time is up! Inspector Santos: "Too slow. Try again next time."');
}
function win() {
  st.complete = true; st.paused = true; updateSpeedBtns(); if (document.pointerLockElement) document.exitPointerLock();
  const s = stars(st); const el2 = st.mv.elapsed || 0; const gen = !!level.gen;
  const repeat = !!level.paidOnce; level.paidOnce = true;
  const first = gen ? !repeat : !(career.stars[level.id] > 0);
  const noCredit = (level.daily && !!career.daily[level.dailyKey]) || (gen && repeat);
  const van = has('van') ? 1.15 : 1, mult = starMult(s), rep = first ? 1 : (gen ? 0 : 0.3);
  const perfect = !st.mv.bad && st.safety >= 100;
  const streakB = 1 + Math.min(0.5, career.streak * 0.1);
  const tipOk = level.timeLimit && !level.hardTime && el2 <= level.timeLimit;
  let pay = Math.round(level.pay * mult * van * rep * streakB);
  const tip = tipOk ? Math.round(pay * 0.2) : 0; pay += tip;
  const rv = gen && !level.exam && !level.home ? review(st, level, el2) : null;
  const streakBefore = career.streak;
  career.money += pay; career.earned += pay;
  for (const w of st.wires) w.cost = 0;
  if (!noCredit) { career.jobs++; career.streak = perfect ? career.streak + 1 : 0; career.bestStreak = Math.max(career.bestStreak, career.streak); }
  if (!gen) career.stars[level.id] = Math.max(career.stars[level.id] || 0, s);
  const cnt = noCredit ? {} : career.cnt; const kind = level.kind || '';
  if (['solar', 'storm', 'big', 'backup'].includes(kind) || [6, 7, 8, 9, 10].includes(level.id)) cnt.solar = (cnt.solar || 0) + 1;
  if (kind === 'fixit') cnt.fixit = (cnt.fixit || 0) + 1;
  if (kind === 'storm') cnt.storm = (cnt.storm || 0) + 1;
  if (level.tier === 4) cnt.tier4 = (cnt.tier4 || 0) + 1;
  if (level.timeLimit && el2 <= level.timeLimit / 2) cnt.fast = (cnt.fast || 0) + 1;
  if (rv && !noCredit) career.rep = Math.max(0, career.rep + ({ 5: 5, 4: 3, 3: 1, 2: -3, 1: -6 })[rv.stars]);
  let licMsg = '';
  if (level.exam) { career.license = Math.max(career.license, level.exam); licMsg = `<p class="good" style="font-size:18px">🪪 You earned: <b>${LICENSES[level.exam]}</b>! New clients unlocked.</p>`; }
  if (level.boardIdx != null) { const i = career.board.findIndex(b => b.seed === level.spec.seed && b.type === level.spec.type); if (i >= 0) career.board.splice(i, 1); meta.fillBoard(); }
  let dailyMsg = '';
  if (level.daily) {
    const key = level.dailyKey; const score = Math.round(1000 * s / 3 + Math.max(0, level.timeLimit - el2) * 2 + st.safety * 5); const prev = career.daily[key];
    if (!prev || score > prev.score) career.daily[key] = { score, time: el2, stars: s };
    if (prev) { career.money -= pay; career.earned -= pay; pay = 0; }
    dailyMsg = `<p>📅 Daily score: <b>${score}</b>${prev ? ` (best ${Math.max(prev.score, score)}) — replay, no pay` : ''}</p>`;
  }
  saveCareer(career); walletUI(); checkAch(career, ctx);
  fx.sound('win'); fx.sound('cash');
  const nxt = !gen && LEVELS.find(l => l.id === level.id + 1);
  const net = pay - st.jobCost;
  $('#win').innerHTML = `<div class="card"><h1>✅ ${level.exam ? 'EXAM PASSED!' : 'Job complete!'}</h1><h2>${level.icon} ${level.title}</h2><div class="stars">${'⭐'.repeat(s)}${'☆'.repeat(3 - s)}</div>
  ${rv ? `<div class="review">${level.clientIcon} <b>${level.client}</b> ${'★'.repeat(rv.stars)}${'☆'.repeat(5 - rv.stars)}<br>“${rv.text}”</div>` : ''}${licMsg}
  <table class="pay"><tr><td>Job price</td><td>${peso(level.pay)}</td></tr><tr><td>Quality (${s}★)</td><td>×${mult}</td></tr>${van > 1 ? '<tr><td>🚐 Van bonus</td><td>×1.15</td></tr>' : ''}${streakB > 1 ? `<tr><td>🔥 Streak bonus (${streakBefore} perfect jobs)</td><td>×${streakB.toFixed(1)}</td></tr>` : ''}${first ? '' : '<tr><td>Repeat visit</td><td>×0.3</td></tr>'}${tip ? `<tr><td>⏱️ Fast-work tip</td><td>+${peso(tip)}</td></tr>` : ''}
  <tr class="tot"><td>💰 You got paid</td><td>${peso(pay)}</td></tr><tr><td>🧾 Materials + repairs you paid</td><td>−${peso(st.jobCost)}</td></tr><tr class="tot"><td>Profit</td><td class="${net >= 0 ? 'good' : 'bad'}">${peso(net)}</td></tr></table>
  ${dailyMsg}<p>${perfect ? `🔥 Perfect job! Streak: <b>${career.streak}</b>` : '💔 Streak lost (a zap, spark or explosion happened).'} · Time ${Math.round(el2)}s · Wallet <b>${peso(career.money)}</b></p>
  <div class="row center"><button id="wMenu">☰ Menu</button><button id="wShop">🧰 Shop</button><button id="wStay">Keep playing</button>${nxt ? '<button id="wNext" class="on">Next job ▶</button>' : gen ? '<button id="wBoard" class="on">📋 Job board ▶</button>' : ''}</div></div>`;
  $('#win').classList.remove('hidden');
  $('#wMenu').onclick = () => { $('#win').classList.add('hidden'); showMenu(); };
  $('#wShop').onclick = () => { $('#win').classList.add('hidden'); showShop(); };
  $('#wStay').onclick = () => { $('#win').classList.add('hidden'); st.paused = false; updateSpeedBtns(); };
  if (nxt) $('#wNext').onclick = () => { $('#win').classList.add('hidden'); loadLevel(nxt); };
  const wb = $('#wBoard'); if (wb) wb.onclick = () => { $('#win').classList.add('hidden'); meta.setTab('board'); showMenu(); };
}
function failJob(msg) {
  st.complete = true; st.paused = true; updateSpeedBtns(); if (document.pointerLockElement) document.exitPointerLock();
  career.streak = 0; saveCareer(career); fx.sound('buzz');
  $('#win').innerHTML = `<div class="card"><h1>❌ Failed</h1><p style="font-size:17px">${msg}</p><div class="row center"><button id="fMenu">☰ Menu</button><button id="fRetry" class="on">🔄 Try again</button></div></div>`;
  $('#win').classList.remove('hidden');
  $('#fMenu').onclick = () => { $('#win').classList.add('hidden'); showMenu(); };
  $('#fRetry').onclick = () => { $('#win').classList.add('hidden'); loadLevel(level); };
}
function inspectProblems() {
  const A = api(st);
  return st.design.issues.filter(i => i.lvl !== 'info').length + st.R.issues.filter(i => i.lvl === 'error').length + st.wires.filter(w => w.loose).length
    + (level.goals || []).filter(g => { if (g.t.startsWith('📋')) return false; try { return !g.f(A, st); } catch (e) { return true; } }).length;
}
function callInspector() {
  if (!st || st.complete) return;
  const probs = inspectProblems();
  fx.sound('click');
  if (!probs) { st.mv.inspected = true; toast(st, '👮 Inspector Santos: "Very good. Malinis ang trabaho. PASSED!" ✅', 'win'); return; }
  spend(500); walletUI(); st.mv.fails = (st.mv.fails || 0) + 1;
  toast(st, `👮 Inspector Santos: "I found ${probs} problem${probs > 1 ? 's' : ''}. Fix ${probs > 1 ? 'them' : 'it'}!" (−₱500 fine)`, 'zap');
  if (level.strict && st.mv.fails >= 3) failJob('Inspector Santos failed you after 3 bad inspections. Study, practice, and come back!');
}
function issuesUI() {
  if (level.hideInspector) { $('#issCount').textContent = '🙈'; $('#issCount').className = 'dim'; $('#issues').innerHTML = '<div class="dim">Hidden on this job — find the problems yourself, then call the inspector.</div>'; return; }
  const all = st.R.issues.concat(st.design.issues); const seen = new Set();
  const list = all.filter(i => { if (seen.has(i.msg)) return false; seen.add(i.msg); return true; });
  $('#issCount').textContent = list.length ? `(${list.length})` : '✔';
  $('#issCount').className = list.some(i => i.lvl === 'error') ? 'bad' : list.length ? 'warn' : 'good';
  $('#issues').innerHTML = list.length ? list.slice(0, 8).map(i => `<div class="iss ${i.lvl}">${i.lvl === 'error' ? '⛔' : i.lvl === 'warn' ? '⚠️' : 'ℹ️'} ${i.msg}</div>`).join('') : '<div class="dim">All good. No code problems found. 👍</div>';
}
function hud() {
  const h = (st.time / 60) % 24, hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  $('#clock').textContent = `${h >= 6 && h < 18 ? '☀️' : '🌙'} Day ${Math.floor(st.time / 1440) + 1} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const f = st.flows, R = st.R;
  $('#sLoad').textContent = Math.round(f.loadW) + ' W';
  $('#sPV').textContent = Math.round(f.pvW) + ' W';
  $('#sPVa').textContent = R.inv ? `(can make ${Math.round(R.inv.pvP)} W)` : '';
  $('#sBat').textContent = R.bat && R.bat.ok ? `${Math.round(st.soc * 100)}% ${f.batW > 5 ? '↓' + Math.round(f.batW) + 'W' : f.batW < -5 ? '↑' + Math.round(-f.batW) + 'W' : ''}` : '—';
  $('#sGrid').textContent = st.gridFault ? 'FUSE BLOWN' : !st.gridOn ? 'BROWNOUT' : Math.round(f.gridW) + ' W';
  $('#sToday').textContent = `${(st.stats.dayLoadWh / 1000).toFixed(2)} / ${(st.stats.dayPvWh / 1000).toFixed(2)} / ${(st.stats.dayGridWh / 1000).toFixed(2)}`;
  $('#sBill').textContent = '₱' + (st.stats.gridWh / 1000 * RATE).toFixed(2);
  $('#sJob').textContent = free() ? 'free' : peso(st.jobCost);
  $('#sSafe').textContent = Math.round(st.safety);
  $('#sSafe').className = st.safety >= 90 ? 'good' : st.safety >= 70 ? 'warn' : 'bad';
  $('#gridBtn').textContent = st.gridOn ? '🔌 Grid' : '🌑 No grid';
  $('#wxBtn').textContent = { sunny: '☀️', cloudy: '⛅', rainy: '🌧️' }[st.weather]; $('#wxBtn').title = 'Weather: ' + st.weather;
  const tip = { wire: sel ? '🔌 Now click the 2nd terminal (right-click = cancel)' : '🔌 Click a terminal to start a wire', meter: has('dmm') ? (meterA ? '📟 Touch the black probe' : '📟 Touch the red probe') : '🖊️ Tester pen: click a terminal to check for live AC', cut: '✂️ Click a wire to cut it (50% scrap refund)', clamp: '🧲 Point at a wire to read amps' }[mode];
  $('#modeTip').textContent = tip; $('#hbTip').textContent = tip;
  $('#hbSize').textContent = `${gauge($('#gauge').value).mm} mm²`;
  if (level.timeLimit) { const left = level.timeLimit - (st.mv.elapsed || 0); $('#timer').textContent = `⏱️ ${left >= 0 ? '' : '+'}${Math.floor(Math.abs(left) / 60)}:${String(Math.floor(Math.abs(left) % 60)).padStart(2, '0')}${level.hardTime ? '' : left >= 0 ? ' tip' : ''}`; $('#timer').className = left < 60 && left >= 0 ? 'bad' : left < 0 ? 'dim' : ''; }
  issuesUI(); walletUI();
  if (selected && Math.random() < 0.35 && !(document.activeElement && document.activeElement.closest && document.activeElement.closest('#info'))) infoPanel(selected);
}
function toasts() {
  const box = $('#toasts');
  while (st.toasts.length) { const t = st.toasts.shift(); const d = el('div', 'toast ' + t.kind, t.msg); box.prepend(d); setTimeout(() => d.classList.add('fade'), 4500); setTimeout(() => d.remove(), 5200); while (box.children.length > 5) box.lastChild.remove(); }
}

// ---------- day / night ----------
const skyDay = new THREE.Color(0x8ec5ff), skyNight = new THREE.Color(0x0a1022), skyDusk = new THREE.Color(0xf29a5c), tmpC = new THREE.Color(), cloudy = new THREE.Color(0x7b8794);
function lighting() {
  const h = (st.time / 60) % 24; const a = (h - 6) / 12 * Math.PI; const e = Math.sin(a);
  const c = walk.P.on ? camera.position : controls.target;
  sun.position.set(c.x + Math.cos(a) * 30 + 4, Math.max(0.5, e) * 30, c.z + 14); sun.target.position.copy(c);
  const dayF = Math.max(0, Math.min(1, e * 3 + 0.15)); const wx = { sunny: 1, cloudy: 0.55, rainy: 0.35 }[st.weather];
  sun.intensity = Math.max(0, e) * 2.6 * wx; hemi.intensity = (0.12 + dayF * 0.75 * (0.6 + wx * 0.4)) * (walk.P.on ? 1.35 : 1); amb.intensity = 0.06 + dayF * 0.12 + (walk.P.on ? 0.08 : 0);
  const dusk = Math.max(0, 1 - Math.abs(e) * 4) * (h > 4 && h < 20 ? 1 : 0);
  tmpC.copy(skyNight).lerp(skyDay, dayF).lerp(skyDusk, dusk * 0.45); if (st.weather !== 'sunny') tmpC.lerp(cloudy, 0.4 * dayF);
  scene.background = tmpC; scene.fog.color.copy(tmpC);
  W.clouds.forEach(cl => { cl.material.opacity = 0.2 + dayF * 0.7; cl.position.x += 0.01; if (cl.position.x > 70) cl.position.x = -70; });
}
function roofAuto() {
  const w = walk.P.on;
  W.walkOnly.forEach(m => m.visible = w); W.orbitOnly.forEach(m => m.visible = !w);
  const far = camera.position.distanceTo(controls.target) > 11 || camera.position.y > 6;
  const vis = w || roofMode === 2 || (roofMode === 0 && far);
  W.roof.forEach(r => r.visible = vis);
  const solid = w || roofMode === 2;
  W.roofM.opacity = solid ? 1 : 0.2; W.roofM.depthWrite = solid; W.roofM.transparent = !solid;
}

// ---------- camera views ----------
const VIEWS = {
  house: [[4, 11, 15], [0, 1, -1]], panel: [[-3.3, 2.0, -1.2], [-3.4, 1.55, -3.9]], utility: [[-2.2, 2.4, 0.2], [-2.4, 1.1, -3.6]],
  solar: [[10.6, 7.6, 6.8], [10.4, 3.1, 0]], yard: [[-5.8, 2.6, 5.0], [-7.6, 1.1, 1.4]], living: [[-1.2, 2.4, 2.6], [-5.6, 0.9, 2.0]],
  kitchen: [[2.4, 2.3, -1.0], [3.8, 1.0, -3.9]], bedroom: [[3.4, 2.5, 3.8], [3.4, 1.2, 0]], top: [[0, 26, 2], [2, 0, 0]],
};
let camTween = null;
function setView(v, instant) { if (walk.P.on) exitWalk(); const [p, t] = VIEWS[v]; if (instant) { camTween = null; camera.position.set(...p); controls.target.set(...t); return; } camTween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...p), t1: new THREE.Vector3(...t), k: 0 }; }

// ---------- walk mode ----------
const WALK_START = { panel: [-3.6, 0, -1.6, 0], utility: [-2.4, 0, -1.6, 0], solar: [10.4, 0, 5.2, 0], yard: [-6.6, 0, 4.4, 0.5], living: [-3.0, 0, 1.6, 1.4], kitchen: [3.6, 0, -0.6, 0], bedroom: [3.0, 0, 1.2, -0.3], house: [-0.5, 0, 6.3, 0] };
function enterWalk() {
  if (!st || walk.P.on) return;
  const s = WALK_START[level.cam] || WALK_START.house; walk.P.pos.set(s[0], 0, s[2]); walk.P.yaw = s[3]; walk.P.pitch = -0.08;
  controls.enabled = false; camTween = null; camera.fov = 70; camera.updateProjectionMatrix();
  walk.enter(); document.body.classList.add('walking'); $('#walkBtn').textContent = '🦅 Overview'; setMode(mode);
  $('#lockHint').classList.remove('hidden'); prevLine.visible = false; cancelSel();
  toast(st, '🚶 Walk mode: WASD move · mouse look · click = use tool · 1–4 tools · Q ladder · Z/X wire size · V = overview');
}
function exitWalk() {
  if (!walk.P.on) return;
  walk.exit(); if (document.pointerLockElement) document.exitPointerLock();
  camera.fov = 50; camera.updateProjectionMatrix(); camera.rotation.order = 'XYZ'; controls.enabled = true;
  const [p, t] = VIEWS.house; camera.position.set(...p); controls.target.set(...t); controls.update();
  document.body.classList.remove('walking'); $('#walkBtn').textContent = '🚶 Walk inside'; $('#lockHint').classList.add('hidden'); $('#aim').textContent = '';
}
let aimT = 0, aimHover = null;
function walkAim() {
  const p = pick(null, true); const ud = p.ud || {};
  if (aimHover && aimHover !== p.obj && aimHover.userData.term) aimHover.scale.setScalar(1);
  aimHover = p.obj || null;
  let h = hoverInfo(p);
  if (p.obj && (ud.term || ud.toggle || ud.wire || ud.dev)) { const why = walk.reachOK(p.point); if (why) h = `<span class="dim">${h.replace(/<br>.*/, '')}</span><br><span class="warn">${why}</span>`; else if (ud.term) p.obj.scale.setScalar(1.5); }
  $('#aim').innerHTML = h;
  if (mode === 'meter' && !has('dmm')) walk.penGlow(ud.term && st.R.sources.some(s => !s.short && st.R.uf.find(ud.term) === s.L) && camera.position.distanceTo(p.point) < 0.9);
  if (sel) previewTo(ud.term ? termPos(ud.term, tmpB) : p.point);
}

// ---------- shop ----------
function showShop() {
  if (st) st.paused = true; updateSpeedBtns();
  if (document.pointerLockElement) document.exitPointerLock();
  const o = new Set(career.owned);
  $('#shop').innerHTML = `<div class="card wide"><h1>🧰 Tool Shop</h1><p class="sub">Wallet: <b>${peso(career.money)}</b> · Rank: <b>${rankOf(career.earned)}</b> · Jobs done: ${career.jobs}</p>
  <div class="shopgrid">${SHOP.map(s => `<div class="item ${o.has(s.id) ? 'owned' : ''}"><div class="ic">${s.icon}</div><div class="t">${s.name}</div><div class="dsc">${s.desc}</div><div class="pr">${o.has(s.id) ? '✅ Owned' : `<button data-buy="${s.id}" class="${career.money >= s.price ? 'on' : ''}" ${career.money >= s.price ? '' : 'disabled'}>Buy ${peso(s.price)}</button>`}</div></div>`).join('')}</div>
  <div class="row center"><button id="shopClose" class="on big">Done</button></div></div>`;
  $('#shop').classList.remove('hidden');
  $('#shop').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const it = shopItem(b.dataset.buy); if (career.money < it.price) return; career.money -= it.price; career.owned.push(it.id); saveCareer(career); fx.sound('win'); if (st) st.tools = owned(); walletUI(); setMode(mode); showShop(); });
  $('#shopClose').onclick = () => { $('#shop').classList.add('hidden'); if (st && $('#menu').classList.contains('hidden')) { st.paused = false; updateSpeedBtns(); } if (!$('#menu').classList.contains('hidden')) showMenu(); };
}

// ---------- buttons ----------
function setSpeed(s) { st.speed = s; st.paused = false; updateSpeedBtns(); }
function updateSpeedBtns() { if (!st) return; document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', !st.paused && +b.dataset.speed === st.speed)); $('#pauseBtn').classList.toggle('on', st.paused); }
document.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => setSpeed(+b.dataset.speed));
$('#pauseBtn').onclick = () => { st.paused = !st.paused; updateSpeedBtns(); };
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
function setMode(m) {
  if (m === 'clamp' && !has('clamp')) { if (st) toast(st, '🔒 Buy the 🧲 Clamp Meter in the Shop first.'); return; }
  mode = m; cancelSel(); meterA = null;
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  $('#meterRead').style.display = m === 'meter' && has('dmm') ? '' : 'none';
  document.querySelector('[data-mode="meter"]').textContent = has('dmm') ? '📟 Multimeter' : '🖊️ Tester pen';
  document.querySelectorAll('.hb').forEach(b => b.classList.toggle('on', b.dataset.hb === m));
  const hm = document.querySelector('.hb[data-hb="meter"]'); if (hm) hm.innerHTML = `<b>2</b>${has('dmm') ? '📟' : '🖊️'}<span>${has('dmm') ? 'Meter' : 'Tester'}</span>`;
  const hc = document.querySelector('.hb[data-hb="clamp"]'); if (hc) hc.classList.toggle('locked', !has('clamp'));
  const ht = document.querySelector('.hb[data-hb="thermal"]'); if (ht) ht.classList.toggle('locked', !has('thermal'));
  walk.setTool(m === 'meter' ? (has('dmm') ? 'dmm' : 'pen') : m);
}
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
$('#undoBtn').onclick = undo;
function undo() { const w = [...st.wires].reverse().find(w => !w.pre); if (w) { if (w.cost && !free()) { career.money += w.cost; st.jobCost -= w.cost; saveCareer(career); } removeWire(st, w.id); afterChange(); walletUI(); } }
$('#gridBtn').onclick = () => { st.gridOn = !st.gridOn; refresh(st); toast(st, st.gridOn ? '🔌 Grid restored' : '🌑 Brownout! Grid is down.'); };
$('#wxBtn').onclick = () => { st.weather = { sunny: 'cloudy', cloudy: 'rainy', rainy: 'sunny' }[st.weather]; refresh(st); };
$('#roofBtn').onclick = () => { roofMode = (roofMode + 1) % 3; $('#roofBtn').textContent = ['🏠 Auto', '🏠 Hidden', '🏠 Solid'][roofMode]; };
$('#flowBtn').onclick = () => { showFlow = !showFlow; $('#flowBtn').classList.toggle('on', showFlow); };
$('#soundBtn').onclick = () => { fx.muted = !fx.muted; $('#soundBtn').textContent = fx.muted ? '🔇' : '🔊'; };
let rsT = 0; $('#restartBtn').onclick = () => { const b = $('#restartBtn'); if (performance.now() - rsT < 3000) { rsT = 0; b.textContent = '🔄 Restart'; if (level.home) { saveHome(); loadHome(); return; } loadLevel(level); return; } rsT = performance.now(); b.textContent = '⚠️ Click again to restart'; setTimeout(() => { b.textContent = '🔄 Restart'; }, 3000); };
$('#menuBtn').onclick = showMenu; $('#briefBtn').onclick = showBrief; $('#shopBtn').onclick = showShop;
$('#walkBtn').onclick = () => walk.P.on ? exitWalk() : enterWalk();
$('#helpBtn').onclick = () => $('#help').classList.remove('hidden');
$('#helpClose').onclick = () => $('#help').classList.add('hidden');
$('#issHead').onclick = () => $('#issues').classList.toggle('hidden');
function toggleThermal() { if (!has('thermal')) { toast(st, '🔒 Buy the 🌡️ Thermal Camera in the Shop.'); return; } thermal = !thermal; $('#thermal').classList.toggle('hidden', !thermal); if (walk.P.on) walk.setTool(thermal ? 'thermal' : (mode === 'meter' ? (has('dmm') ? 'dmm' : 'pen') : mode)); toast(st, thermal ? '🌡️ Thermal view ON — hot = red, loose joints glow orange.' : '🌡️ Thermal view OFF'); }
function sizeStep(d) { const s = $('#gauge'); const i = Math.max(0, Math.min(GAUGES.length - 1, GAUGES.findIndex(g => g.id === s.value) + d)); s.value = GAUGES[i].id; }
const overlayOpen = () => ['#menu', '#brief', '#win', '#shop', '#quiz', '#help', '#news'].some(id => !$(id).classList.contains('hidden'));
addEventListener('keydown', e => {
  if (!st || e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (overlayOpen()) return;
  const k = e.key.toLowerCase();
  if (walk.P.on) { walk.P.keys[k] = true; if (e.shiftKey) walk.P.keys.shift = true; if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); }
  if (k === 'escape') cancelSel();
  if (k === '1') setMode('wire'); if (k === '2') setMode('meter'); if (k === '3') setMode('cut'); if (k === '4') setMode('clamp');
  if (k === ' ') { st.paused = !st.paused; updateSpeedBtns(); e.preventDefault(); }
  if ((e.ctrlKey || e.metaKey) && k === 'z') { undo(); return; }
  if (k === 'f') $('#flowBtn').click();
  if (k === 't' && !e.repeat) toggleThermal();
  if (k === 'v' && !e.repeat) walk.P.on ? exitWalk() : enterWalk();
  if (walk.P.on && k === 'q' && !e.repeat) walk.toggleLadder(has('ladder') || free(), m => toast(st, m));
  if (k === 'z' && !e.ctrlKey) sizeStep(-1); if (k === 'x') sizeStep(1);
  if (walk.P.on && k === 'e') useAt(pick(null, true));
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); walk.P.keys[k] = false; if (k === 'shift') walk.P.keys.shift = false; });
addEventListener('blur', () => { walk.P.keys = {}; });
$('#gauge').innerHTML = GAUGES.map(g => `<option value="${g.id}">${g.mm} mm²${g.pv ? ' PV' : ''} · ${g.amp}A · ₱${WIRE_PRICE[g.id]}/m</option>`).join('');
document.querySelectorAll('.hb').forEach(b => b.onclick = () => { const m = b.dataset.hb; if (m === 'thermal') toggleThermal(); else if (m === 'ladder') walk.toggleLadder(has('ladder') || free(), x => toast(st, x)); else setMode(m); });

function needsHTML(L) {
  if (L.sandbox || !L.needs || !L.needs.length) return '<p>🧰 Tools needed: your Basic Toolkit is enough.</p>';
  return '<p>🧰 Tools needed: ' + L.needs.map(id => { const it = shopItem(id); return `<span class="${has(id) ? 'good' : 'bad'}">${has(id) ? '✔' : '✘'} ${it.icon} ${it.name}</span>`; }).join(' · ') + '</p>';
}
function showBrief() {
  const missing = !level.sandbox && (level.needs || []).some(id => !has(id));
  $('#brief').innerHTML = `<div class="card"><div class="diff">${level.diff}</div><h1>${level.icon} ${level.title}</h1>${level.sandbox ? '' : `<p class="paytag">💰 Job pays <b>${peso(level.pay)}</b>${career.stars[level.id] ? ' (repeat visit: 30%)' : ''}</p>`}<p class="pre">${level.brief}</p>${needsHTML(level)}${missing ? '<p class="warn">You are missing a tool. Buy it in the 🧰 Shop or you can\'t finish this job.</p>' : ''}${level.tips ? '<ul>' + level.tips.map(t => `<li>${t}</li>`).join('') + '</ul>' : ''}
  <p class="dim">Tip: press <b>V</b> (or 🚶 Walk inside) to walk around the house in first-person with your tools.</p>
  <div class="row center">${missing ? '<button id="bShop">🧰 Shop</button>' : ''}<button id="bGo" class="on big">Let's go! ⚡</button></div></div>`;
  $('#brief').classList.remove('hidden'); st.paused = true; updateSpeedBtns();
  $('#bGo').onclick = () => { $('#brief').classList.add('hidden'); st.paused = false; updateSpeedBtns(); if (st.mv.t0 == null) st.mv.t0 = performance.now(); };
  const bs = $('#bShop'); if (bs) bs.onclick = () => { $('#brief').classList.add('hidden'); showShop(); };
}
function showMenu() {
  if (st) st.paused = true;
  if (document.pointerLockElement) document.exitPointerLock();
  if (level && level.home) saveHome();
  $('#menu').classList.remove('hidden');
  meta.render();
  $('#resume').style.display = st ? '' : 'none';
}
function renderStory(grid) {
  grid.innerHTML = '';
  [...LEVELS, SANDBOX].forEach(L => {
    const s = career.stars[L.id] || 0; const miss = !L.sandbox && (L.needs || []).filter(id => !has(id));
    const c = el('div', 'lvl', `<div class="ic">${L.icon}</div><div class="t">${L.sandbox ? '' : L.id + '. '}${L.title}</div><div class="d d-${L.diff.replace(/\s/g, '')}">${L.diff}</div>${L.sandbox ? '' : `<div class="pay">💰 ${peso(L.pay)}</div>`}<div class="st">${L.sandbox ? '' : '⭐'.repeat(s) + '☆'.repeat(3 - s)}</div>${miss && miss.length ? `<div class="need">needs ${miss.map(id => shopItem(id).icon).join(' ')}</div>` : ''}`);
    c.onclick = () => loadLevel(L); grid.appendChild(c);
  });
}
// ---- disasters (My House) ----
function disasters(dt) {
  if (st.paused || st.complete) return;
  if (st.mv.storm) {
    st.mv.storm -= dt;
    if (st.mv.storm <= 0) {
      st.mv.storm = 0; fx.rain(false); st.weather = 'sunny';
      const pvs = st.devices.filter(d => d.type === 'pv' && !d.props.broken); const nb = Math.min(pvs.length, Math.random() < 0.5 ? 1 : 2);
      for (let i = 0; i < nb; i++) { const d = pvs.splice(Math.floor(Math.random() * pvs.length), 1)[0]; d.props.broken = true; fx.play('short', devs.get(d.id).group.getWorldPosition(new THREE.Vector3())); }
      refresh(st); toast(st, nb ? `🌀 The typhoon passed. ${nb} solar panel${nb > 1 ? 's' : ''} broke! Click to replace.` : '🌀 The typhoon passed. No damage!', 'boom');
    }
  }
  if (st.mv.nextDis == null || st.time < st.mv.nextDis) return;
  st.mv.nextDis = st.time + 900 + Math.random() * 1800;
  if (Math.random() < 0.5 && st.devices.some(d => d.type === 'pv')) { st.mv.storm = 25; st.weather = 'rainy'; fx.rain(true); refresh(st); toast(st, '🌀 TYPHOON WARNING! Strong winds and rain — panels may break!', 'zap'); return; }
  fx.bolt(new THREE.Vector3(-4.6, 4.5, -3.9));
  const spd = st.devices.find(d => d.type === 'spd');
  if (spd && !spd.props.spent && spdOK(api(st))) { spd.props.spent = true; career.cnt.spdSave = (career.cnt.spdSave || 0) + 1; toast(st, '⚡ LIGHTNING STRIKE! Your SPD took the surge and saved the house! 🛡️ (replace the SPD)', 'win'); checkAch(career, ctx); }
  else {
    const victims = st.devices.filter(d => d.type === 'outlet' && d.props.app && d.props.app !== 'none' && st.R.loads.get(d.id) && st.R.loads.get(d.id).src);
    const v = victims[Math.floor(Math.random() * victims.length)];
    if (v) { const nm = APPLIANCES[v.props.app].name; v.props.app = 'none'; v.props.appOn = false; v.props.fried = true; fx.play('boom', devs.get(v.id).group.getWorldPosition(new THREE.Vector3())); toast(st, `⚡ LIGHTNING SURGE! No SPD — your ${nm} got fried! 💀`, 'boom'); }
    const inv = getDev(st, 'inv');
    if (inv && !inv.props.damaged && Math.random() < 0.5) { inv.props.damaged = 'Lightning surge — no SPD installed'; fx.play('boom', devs.get('inv').group.getWorldPosition(new THREE.Vector3())); toast(st, '⚡ The surge also killed the inverter! Install an SPD!', 'boom'); }
    if (!v && !(inv && inv.props.damaged)) toast(st, '⚡ LIGHTNING nearby! That was close. An SPD would protect you.', 'zap');
  }
  refresh(st); afterChange(); saveHome();
}
// ---- my house ----
let homeT = 0;
function saveHome() {
  if (!st || !level || !level.home) return;
  const h = career.home;
  h.wires = st.wires.map(w => [w.a, w.b, w.g]);
  h.props = {}; for (const d of st.devices) h.props[d.id] = JSON.parse(JSON.stringify(d.props));
  const inv = getDev(st, 'inv');
  h.kw = inv && !inv.props.damaged ? api(st).pvKW() : 0;
  saveCareer(career);
}
function homeTick(dt) {
  homeT += dt; if (homeT > 8) { homeT = 0; saveHome(); }
  const c = st.mv.dayCount || 0;
  if (c > (st.mv.homeDays || 0)) {
    st.mv.homeDays = c;
    if (c >= 2 && (st.mv.prevDayLoad || 0) >= 3000 && (st.mv.prevDayGrid || 0) < 1000) { career.cnt.homeZero = (career.cnt.homeZero || 0) + 1; toast(st, `🏡 Full day with only ${((st.mv.prevDayGrid || 0) / 1000).toFixed(2)} kWh from the grid!`, 'win'); checkAch(career, ctx); }
  }
}
function loadHome() { loadLevel(makeHome(career)); }
// ---- cosmetics ----
let vanMesh = null;
function applyCosmetics() {
  const sk = COSMETICS.skin.find(x => x[0] === career.cos.skin) || COSMETICS.skin[0]; walk.skin(sk[3]);
  updateVan();
}
function updateVan() {
  if (vanMesh) { scene.remove(vanMesh); vanMesh = null; }
  if (!career.owned.includes('van')) return;
  const col = (COSMETICS.van.find(x => x[0] === career.cos.van) || COSMETICS.van[0])[3];
  const g = new THREE.Group(); const M2 = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.9, 1.9), M2(col)); body.position.y = 1.25; body.castShadow = true; g.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.85), M2(0x223344)); cab.position.set(2.0, 1.5, 0); g.add(cab);
  if (career.cos.van === 'flag') { const s1 = new THREE.Mesh(new THREE.BoxGeometry(4.62, 0.5, 1.92), M2(0xce1126)); s1.position.y = 0.6; g.add(s1); const s2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.94), M2(0xfcd116)); s2.position.set(-1.6, 1.3, 0); g.add(s2); }
  for (const [x, z] of [[-1.5, 0.9], [1.5, 0.9], [-1.5, -0.9], [1.5, -0.9]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.25, 16), M2(0x111111)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.38, z); g.add(w); }
  const lbl = makeLabel(`⚡ ${career.biz.company}`, { scale: 0.45, bg: 'rgba(0,0,0,0.55)' }); lbl.position.set(0, 2.6, 0); g.add(lbl);
  g.position.set(4.5, 0, 9.2); scene.add(g); vanMesh = g;
}
$('#resume').onclick = () => { $('#menu').classList.add('hidden'); st.paused = false; updateSpeedBtns(); };
$('#menuShop').onclick = showShop;
$('#inspectBtn').onclick = callInspector;
$('#resetCareer').onclick = () => { const b = $('#resetCareer'); if (b.dataset.arm) { career = careerDefaults(freshCareer()); saveCareer(career); if (st) st.tools = owned(); b.dataset.arm = ''; b.textContent = 'Reset career'; showMenu(); } else { b.dataset.arm = '1'; b.textContent = '⚠️ Click again to erase progress'; setTimeout(() => { b.dataset.arm = ''; b.textContent = 'Reset career'; }, 3000); } };

// ---------- main loop ----------
let last = performance.now(), hudT = 0, smokeT = 0;
const hot = new THREE.Color(), cool = new THREE.Color(0x2040ff), mid = new THREE.Color(0xffe020), red = new THREE.Color(0xff2000);
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
  if (st) {
    step(st, dt);
    if (level.update) level.update(st);
    if (st.mv.t0 == null && !st.paused && !st.complete && !overlayOpen()) st.mv.t0 = now;
    if (st.mv.t0 != null && !st.complete && (!st.paused || (level.timeLimit && !overlayOpen()))) st.mv.elapsed = (st.mv.elapsed || 0) + dt;
    if (level.disasters) disasters(dt);
    if (level.home) homeTick(dt);
    flushEvents();
    for (const D of devs.values()) D.update(st, t, st.R);
    for (const [id, wm] of wireMeshes) {
      const w = st.wires.find(x => x.id === id); if (!w) continue;
      const heat = st.heat[id] || 0, I = st.currents ? st.currents.wires.get(id) || 0 : 0, amp = gauge(wm.g).amp * (w.loose ? 0.45 : 1);
      const mat = wm.mesh.material;
      if (thermal) {
        const T = Math.min(1, Math.max(heat * 1.2, I / amp * 0.8) + (w.loose && I > 0.05 ? 0.35 : 0));
        hot.copy(cool).lerp(T < 0.5 ? mid : red, T < 0.5 ? T * 2 : (T - 0.5) * 2); if (T >= 0.5) hot.copy(mid).lerp(red, (T - 0.5) * 2);
        mat.color.copy(hot); mat.emissive.copy(hot); mat.emissiveIntensity = 0.6 + (w.loose && I > 0.05 ? 0.4 * Math.sin(t * 8) : 0);
      } else {
        mat.color.copy(wm.base).lerp(tmpC.setHex(0xff3300), Math.min(1, heat * 1.2));
        mat.emissive.setHex(heat > 0.2 ? 0xff2200 : 0x000000); mat.emissiveIntensity = heat > 0.2 ? heat * (0.6 + 0.4 * Math.sin(t * 15)) : 0;
      }
      if (w.loose && I > amp * 0.6 && Math.random() < 0.02) fx.sparks(Math.random() < 0.5 ? wm.lut[1] : wm.lut[63], 4, 0.8);
    }
    smokeT += dt;
    if (smokeT > 0.15) {
      smokeT = 0;
      const inv = getDev(st, 'inv');
      if (inv && inv.props.damaged) { const p = devs.get('inv').group.getWorldPosition(new THREE.Vector3()); p.y += 0.4; fx.smoke(p, 1, 0.35); if (Math.random() < 0.3) fx.fire(p.clone().add(new THREE.Vector3(0, -0.2, 0.15))); if (Math.random() < 0.05) fx.sparks(p, 20, 1.5); }
      if (st.gridFault && devs.get('meter')) { const p = devs.get('meter').group.getWorldPosition(new THREE.Vector3()); p.y += 0.3; fx.smoke(p, 1, 0.3); }
      for (const [id, wm] of wireMeshes) { const hv = st.heat[id] || 0; if (hv > 0.45 && Math.random() < hv) { fx.smoke(wm.curve.getPoint(Math.random()), 1, 0.15); if (hv > 0.75 && Math.random() < 0.3) fx.sparks(wm.curve.getPoint(Math.random()), 6, 1); } }
    }
    lighting(); roofAuto();
    if (walk.P.on) { walk.update(dt, has('boots')); aimT += dt; if (aimT > 0.08) { aimT = 0; walkAim(); } }
    hudT += dt; if (hudT > 0.25) { hudT = 0; hud(); checkGoals(); }
    toasts();
    if (sel) { const D = devs.get(sel.split('.')[0]); const m = D && D.terms.get(sel); if (m) m.scale.setScalar(1.5 + Math.sin(t * 8) * 0.3); }
  }
  updateDots(dt);
  fx.update(dt);
  if (!walk.P.on) {
    if (camTween) { camTween.k = Math.min(1, camTween.k + dt * 1.6); const e = 1 - Math.pow(1 - camTween.k, 3); camera.position.lerpVectors(camTween.p0, camTween.p1, e); controls.target.lerpVectors(camTween.t0, camTween.t1, e); if (camTween.k >= 1) camTween = null; }
    controls.update();
  }
  const sh = fx.shake; if (sh > 0) { camera.position.x += (Math.random() - 0.5) * sh * 0.3; camera.position.y += (Math.random() - 0.5) * sh * 0.3; }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
const ctx = {
  get career() { return career; }, save: () => saveCareer(career), loadLevel, loadHome, toast: (m, k) => { if (st) toast(st, m, k); else { const d = el('div', 'toast ' + (k || ''), m); $('#toasts').prepend(d); setTimeout(() => d.remove(), 5000); } },
  fx, peso, has, rankOf, renderStory, updateVan, applyCosmetics,
};
const meta = initMeta(ctx);
setInterval(() => { bizTick(career); saveCareer(career); }, 15000);
walletUI(); showMenu();
function showNews(all) {
  let seen = null; try { seen = localStorage.getItem('ww_seen_version'); } catch (e) {}
  const list = all ? CHANGES : newSince(seen);
  if (!list.length) return;
  $('#news').innerHTML = `<div class="card"><h1>📰 What's New</h1><p class="dim">You have version <b>${VERSION}</b></p>${list.map(c => `<h3>v${c.v} <span class="dim">· ${c.date}</span></h3><ul>${c.items.map(i => `<li>${i}</li>`).join('')}</ul>`).join('')}<div class="row center"><button id="newsOk" class="on big">Let's play! ⚡</button></div></div>`;
  $('#news').classList.remove('hidden');
  $('#newsOk').onclick = () => { $('#news').classList.add('hidden'); try { localStorage.setItem('ww_seen_version', VERSION); } catch (e) {} };
}
showNews(false);
$('#newsBtn').onclick = () => showNews(true);
$('#verTag').textContent = 'v' + VERSION;
window.__game = { meta, callInspector, makeHome,
  get st() { return st; }, get career() { return career; }, api, loadLevel, LEVELS, walk, enterWalk, exitWalk, camera, setView, showShop,
  addWire: (a, b, g) => { const w = addWire(st, a, b, g); afterChange(); return w; }, toggle: (d, k) => { toggleLink(st, getDev(st, d), k); afterChange(); },
  screen: t => { const v = termPos(t, new THREE.Vector3()).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; },
  look: t => { const v = termPos(t, new THREE.Vector3()); camTween = null; camera.position.copy(v.clone().add(new THREE.Vector3(0.8, 0.6, 2.2))); controls.target.copy(v); controls.update(); },
  useCenter: () => useAt(pick(null, true)), aimAt: t => { const v = termPos(t, new THREE.Vector3()); const c = camera.position; const dx = v.x - c.x, dy = v.y - c.y, dz = v.z - c.z; walk.P.yaw = Math.atan2(-dx, -dz); walk.P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); }, give: (m, tools) => { career.money = m; if (tools) career.owned = tools; saveCareer(career); if (st) st.tools = owned(); walletUI(); setMode(mode); },
};
