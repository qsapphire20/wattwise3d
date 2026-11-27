// ===== First-person "walk inside" mode: movement, collisions, ladders, tools in hand =====
import * as THREE from 'three';
import { HOUSE, CARPORT } from './env.js';

const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0.2 }, o));
const B = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const Cy = (r, h, m, x = 0, y = 0, z = 0, rx = 0) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), m); o.position.set(x, y, z); o.rotation.x = rx; return o; };

export const REACH = 2.3, ARM = 2.3;

export function createWalk(camera, scene, W) {
  const P = { on: false, yaw: 0, pitch: -0.05, pos: new THREE.Vector3(-0.5, 0, 6.3), keys: {}, ladder: 0, roof: false, locked: false, bob: 0, poke: 0, speedMul: 1 };
  scene.add(camera);
  // ---- hand tools ----
  const hand = new THREE.Group(); hand.scale.setScalar(0.75); hand.position.set(0.3, -0.27, -0.55); camera.add(hand); hand.visible = false;
  const tools = {};
  const red = M(0xd62828, { roughness: 0.6 }), metal = M(0xb8bec4, { metalness: 0.9, roughness: 0.25 }), black = M(0x1b1b1b), yellow = M(0xf2c200), orange = M(0xf28c28);
  { const g = new THREE.Group(); g.add(B(0.03, 0.16, 0.03, red, -0.02, -0.08, 0)); g.add(B(0.03, 0.16, 0.03, red, 0.02, -0.08, 0)); g.add(B(0.05, 0.07, 0.02, metal, 0, 0.03, 0)); g.rotation.set(-0.6, 0.3, 0.2); tools.wire = g; }
  { const g = new THREE.Group(); g.add(Cy(0.016, 0.2, yellow, 0, 0, 0)); const tip = Cy(0.008, 0.05, M(0xffffff, { emissive: 0x000000 }), 0, 0.12, 0); g.add(tip); g.userData.tip = tip; g.rotation.set(-0.9, 0, 0.3); tools.pen = g; }
  { const g = new THREE.Group(); g.add(B(0.09, 0.15, 0.03, orange)); const sc = document.createElement('canvas'); sc.width = 128; sc.height = 64; const t = new THREE.CanvasTexture(sc); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.035), new THREE.MeshBasicMaterial({ map: t })); s.position.set(0, 0.035, 0.016); g.add(s); g.userData.screen = { c: sc, t }; g.add(Cy(0.005, 0.12, red, -0.07, 0.06, 0.02, 0.4)); g.add(Cy(0.005, 0.12, black, 0.07, 0.06, 0.02, 0.4)); g.rotation.set(-0.5, -0.2, 0); tools.dmm = g; }
  { const g = new THREE.Group(); g.add(B(0.03, 0.22, 0.03, M(0x2255aa), -0.025, -0.1, 0)); g.add(B(0.03, 0.22, 0.03, M(0x2255aa), 0.025, -0.1, 0)); g.add(B(0.09, 0.06, 0.025, metal, 0, 0.04, 0)); g.rotation.set(-0.5, 0.3, 0.3); tools.cut = g; }
  { const g = new THREE.Group(); g.add(B(0.07, 0.16, 0.035, M(0xe8b400))); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 20), black); ring.position.y = 0.12; g.add(ring); g.rotation.set(-0.6, -0.2, 0); tools.clamp = g; }
  { const g = new THREE.Group(); g.add(B(0.09, 0.12, 0.07, M(0x555a60))); g.add(B(0.05, 0.05, 0.03, M(0xff6600, { emissive: 0x552200 }), 0, 0.02, 0.04)); g.rotation.set(-0.3, -0.2, 0); tools.thermal = g; }
  Object.values(tools).forEach(t => { t.visible = false; hand.add(t); t.traverse(o => { if (o.material) o.material.depthTest = true; }); });
  // step ladder (seen when looking down)
  const ladder = new THREE.Group(); const al = M(0xc0c4c8, { metalness: 0.7 });
  for (const s of [-1, 1]) { const r = B(0.04, 1.1, 0.04, al, s * 0.25, 0.5, 0); r.rotation.x = 0.18; ladder.add(r); const r2 = B(0.04, 1.1, 0.04, al, s * 0.25, 0.5, 0.35); r2.rotation.x = -0.18; ladder.add(r2); }
  for (let i = 0; i < 3; i++) ladder.add(B(0.5, 0.03, 0.12, al, 0, 0.3 + i * 0.3, 0.17));
  ladder.add(B(0.56, 0.04, 0.45, M(0xd62828), 0, 0.95, 0.17)); ladder.visible = false; scene.add(ladder);
  const extL = new THREE.Group(); for (const s of [-1, 1]) extL.add(B(0.05, 4.2, 0.05, al, s * 0.22, 2.1, 0)); for (let i = 0; i < 13; i++) extL.add(B(0.44, 0.03, 0.03, al, 0, 0.2 + i * 0.3, 0)); extL.rotation.x = -0.25; extL.visible = false; scene.add(extL);

  const inHouse = (x, z) => x > HOUSE.x0 && x < HOUSE.x1 && z > HOUSE.z0 && z < HOUSE.z1;
  const inCarport = (x, z, m = 0) => x > CARPORT.x0 - m && x < CARPORT.x1 + m && z > CARPORT.z0 - m && z < CARPORT.z1 + m;
  const feetY = () => P.roof ? CARPORT.y(P.pos.z) + 0.07 : inHouse(P.pos.x, P.pos.z) ? HOUSE.floorY : 0;
  const blocked = (x, z) => {
    if (P.roof) return !inCarport(x, z, -0.2);
    if (x < -40 || x > 40 || z < -7.3 || z > 13) return true;
    for (const c of W.col) if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return true;
    return false;
  };
  function setTool(name) { Object.entries(tools).forEach(([k, t]) => t.visible = k === name); }
  function apply() {
    const y = feetY() + 1.62 + (P.ladder === 1 ? 0.9 : 0) + Math.sin(P.bob) * 0.03;
    camera.position.set(P.pos.x, y, P.pos.z);
    camera.rotation.order = 'YXZ'; camera.rotation.set(P.pitch, P.yaw, 0);
  }
  return {
    P, tools, setTool, feetY, eyeY: () => camera.position.y,
    enter() { P.on = true; hand.visible = true; apply(); },
    exit() { P.on = false; hand.visible = false; ladder.visible = false; extL.visible = false; P.ladder = 0; P.roof = false; P.keys = {}; P.bob = 0; },
    look(dx, dy) { P.yaw -= dx * 0.0024; P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - dy * 0.0024)); },
    poke() { P.poke = 1; },
    toggleLadder(ownExt, say) {
      if (P.roof) { P.roof = false; P.pos.z = Math.min(CARPORT.z1 + 0.6, Math.max(P.pos.z, CARPORT.z1 + 0.6)); if (blocked(P.pos.x, P.pos.z)) P.pos.z += 0.6; extL.visible = false; say('🪜 Climbed down from the roof.'); return; }
      if (P.ladder === 1) { P.ladder = 0; ladder.visible = false; say('🪜 Step ladder down. You can walk again.'); return; }
      if (inCarport(P.pos.x, P.pos.z, 1.2) && !inHouse(P.pos.x, P.pos.z)) {
        if (!ownExt) { say('🔒 You need the Extension Ladder (🧰 Shop) to get onto the carport roof.'); return; }
        extL.position.set(P.pos.x, 0, Math.min(CARPORT.z1 + 0.4, P.pos.z + 0.3)); extL.visible = true;
        P.roof = true; P.pos.x = Math.max(CARPORT.x0 + 0.4, Math.min(CARPORT.x1 - 0.4, P.pos.x)); P.pos.z = Math.max(CARPORT.z0 + 0.4, Math.min(CARPORT.z1 - 0.5, P.pos.z));
        say('🪜 You climbed onto the carport roof. Watch your step! (Q = climb down)'); return;
      }
      P.ladder = 1; ladder.visible = true;
      const f = new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); ladder.position.set(P.pos.x - f.x * 0.1, feetY(), P.pos.z - f.z * 0.1); ladder.rotation.y = P.yaw;
      say('🪜 Step ladder up — you can reach the ceiling. (Q = climb down)');
    },
    update(dt, boots) {
      if (!P.on) return;
      const k = P.keys; let mx = 0, mz = 0;
      if (k.w || k.arrowup) mz += 1; if (k.s || k.arrowdown) mz -= 1; if (k.a || k.arrowleft) mx -= 1; if (k.d || k.arrowright) mx += 1;
      const moving = (mx || mz) && P.ladder !== 1;
      if (moving) {
        const sp = (k.shift ? 4.0 : 2.3) * (boots ? 1.4 : 1) * (P.roof ? 0.6 : 1) * dt;
        const f = new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)), r = new THREE.Vector3(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
        const d = f.multiplyScalar(mz).add(r.multiplyScalar(mx)).normalize().multiplyScalar(sp);
        if (!blocked(P.pos.x + d.x, P.pos.z)) P.pos.x += d.x;
        if (!blocked(P.pos.x, P.pos.z + d.z)) P.pos.z += d.z;
        P.bob += dt * (k.shift ? 13 : 9);
      }
      P.poke = Math.max(0, P.poke - dt * 5);
      hand.position.set(0.3 + Math.sin(P.bob * 0.5) * 0.008, -0.27 + Math.abs(Math.cos(P.bob * 0.5)) * 0.008 + P.poke * 0.04, -0.55 - P.poke * 0.12);
      apply();
    },
    reachOK(point) {
      const d = camera.position.distanceTo(point);
      if (d > REACH) return 'Too far — walk closer (' + d.toFixed(1) + ' m away).';
      if (point.y - feetY() - (P.ladder === 1 ? 0.9 : 0) > ARM) return '⬆️ Too high to reach. Press Q for the step ladder.';
      return null;
    },
    screen(txt) { const s = tools.dmm.userData.screen; const g = s.c.getContext('2d'); g.fillStyle = '#c9d6b8'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#111'; g.font = 'bold 26px Consolas, monospace'; g.fillText(txt.slice(0, 9), 6, 42); s.t.needsUpdate = true; },
    skin(hex) { red.color.setHex(hex); },
    penGlow(on) { tools.pen.userData.tip.material.emissive.setHex(on ? 0xff2200 : 0x000000); },
  };
}
