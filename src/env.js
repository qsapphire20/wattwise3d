// ===== Realistic house + yard =====
import * as THREE from 'three';

const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75, metalness: 0.03 }, o));
const box = (w, h, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; m.receiveShadow = true; return m; };
const cyl = (rt, rb, h, mat, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.castShadow = true; m.receiveShadow = true; return m; };
const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
function tex(w, h, draw, rx = 1, ry = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; }
const noise = (g, w, h, n, a, base) => { for (let i = 0; i < n; i++) { const v = base + (Math.random() - 0.5) * a; g.fillStyle = `rgba(${v},${v},${v},0.05)`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); } };

export const HOUSE = { x0: -6, x1: 6, z0: -4, z1: 4, floorY: 0.15, h: 2.9 };
export const CARPORT = { x0: 6.7, x1: 14.1, z0: -4.2, z1: 4.2, y: z => 3.0 - 0.2 * z };

export function buildWorld(scene) {
  const W = { roof: [], walkOnly: [], orbitOnly: [], col: [], clouds: [] };
  const add = (m, grp) => { scene.add(m); if (grp === 'walk') W.walkOnly.push(m); if (grp === 'orbit') W.orbitOnly.push(m); return m; };
  const C = (x0, x1, z0, z1, pad = 0.18) => W.col.push({ x0: Math.min(x0, x1) - pad, x1: Math.max(x0, x1) + pad, z0: Math.min(z0, z1) - pad, z1: Math.max(z0, z1) + pad });

  // ---- textures ----
  const grassT = tex(256, 256, (g, w, h) => { g.fillStyle = '#5c8c3c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${40 + Math.random() * 60},${95 + Math.random() * 70},${25 + Math.random() * 30},0.55)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 3); } }, 40, 40);
  const paintT = tex(256, 256, (g, w, h) => { g.fillStyle = '#f3ead9'; g.fillRect(0, 0, w, h); noise(g, w, h, 900, 60, 200); }, 2, 1);
  const extT = tex(256, 256, (g, w, h) => { g.fillStyle = '#d9c3a0'; g.fillRect(0, 0, w, h); noise(g, w, h, 2500, 120, 150); }, 3, 1);
  const woodT = tex(512, 512, (g, w, h) => { const cols = ['#a87445', '#9b6a3e', '#b07d4c', '#94643a']; for (let y = 0; y < h; y += 32) { let x = -Math.random() * 200; while (x < w) { const L = 160 + Math.random() * 200; g.fillStyle = cols[Math.floor(Math.random() * 4)]; g.fillRect(x, y, L, 31); g.strokeStyle = 'rgba(60,35,15,0.25)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x, y + 6 + k * 6 + Math.random() * 3); g.lineTo(x + L, y + 6 + k * 6 + Math.random() * 3); g.stroke(); } g.fillStyle = 'rgba(40,20,5,0.6)'; g.fillRect(x, y, 2, 32); x += L; } g.fillStyle = 'rgba(40,20,5,0.5)'; g.fillRect(0, y + 31, w, 1); } }, 3, 3);
  const tileT = tex(256, 256, (g, w, h) => { g.fillStyle = '#e7e2d8'; g.fillRect(0, 0, w, h); noise(g, w, h, 600, 50, 200); g.strokeStyle = '#b9b2a4'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } }, 5, 4);
  const concT = tex(256, 256, (g, w, h) => { g.fillStyle = '#a9a7a2'; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, 90, 160); }, 4, 4);
  const roofT = tex(256, 256, (g, w, h) => { g.fillStyle = '#8a3b26'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 13, w, 3); for (let x = (y / 16) % 2 * 16; x < w; x += 32) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, y, 2, 16); } } noise(g, w, h, 1500, 100, 120); }, 6, 3);
  const rugT = tex(256, 256, (g, w, h) => { g.fillStyle = '#7a2f3a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8c27a'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 3; g.strokeRect(34, 34, w - 68, h - 68); g.fillStyle = '#e8c27a'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w / 2, h / 2, 12 + i * 14, 0, Math.PI * 2); g.stroke(); } });

  const paint = M(0xffffff, { map: paintT }), ext = M(0xffffff, { map: extT }), trim = M(0x6b4a30), white = M(0xf6f6f2);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false });

  // ---- ground, road ----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), M(0xffffff, { map: grassT }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground); W.ground = ground;
  add(at(box(140, 0.02, 5, M(0x34373c, { roughness: 0.9 })), 0, 0.01, 10));
  add(at(box(140, 0.05, 1.5, M(0xffffff, { map: concT })), 0, 0.025, 6.8));
  for (let x = -66; x < 70; x += 4) add(at(box(2, 0.025, 0.15, M(0xf3d34a)), x, 0.022, 10));
  add(at(box(7.8, 0.04, 3.2, M(0xffffff, { map: concT })), 10.4, 0.02, 5.6));
  add(at(box(7.8, 0.06, 8.6, M(0xffffff, { map: concT })), 10.4, 0.03, 0));
  // walkway + porch
  add(at(box(1.4, 0.04, 2.0, M(0xffffff, { map: concT })), -0.5, 0.02, 5.9));
  add(at(box(2.4, 0.15, 1.0, M(0xb8b2a6)), -0.5, 0.075, 4.6));

  // ---- slab + floors ----
  add(at(box(12.3, 0.15, 8.3, M(0x9c9890)), 0, 0.075, 0));
  const floor = (x0, x1, z0, z1, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m); p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, 0.152, (z0 + z1) / 2); p.receiveShadow = true; scene.add(p); };
  floor(-6, 1, -4, 4, M(0xffffff, { map: woodT, roughness: 0.55 }));
  const tileK = tileT.clone(); tileK.needsUpdate = true; floor(1, 6, -4, 0, M(0xffffff, { map: tileK, roughness: 0.4 }));
  const woodB = woodT.clone(); woodB.needsUpdate = true; woodB.repeat.set(2, 2); floor(1, 6, 0, 4, M(0xe8d2b8, { map: woodB, roughness: 0.6 }));

  // ---- walls with openings ----
  // axis 'x': wall runs along x at z=fixed. inSign: which side (+1/-1 on the other axis) faces the inside.
  function wall(axis, fixed, a0, a1, ops, o = {}) {
    const h = o.h ?? 2.9, t = o.t ?? 0.14, grp = o.grp, inM = o.inM || paint, outM = o.outM || paint, sgn = o.inSign ?? 1;
    const mats = axis === 'x' ? [outM, outM, outM, outM, sgn > 0 ? inM : outM, sgn > 0 ? outM : inM] : [sgn > 0 ? inM : outM, sgn > 0 ? outM : inM, outM, outM, outM, outM];
    const seg = (s0, s1, y0, y1, col) => {
      if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return;
      const L = s1 - s0, mid = (s0 + s1) / 2, hh = y1 - y0;
      const m = new THREE.Mesh(axis === 'x' ? new THREE.BoxGeometry(L, hh, t) : new THREE.BoxGeometry(t, hh, L), mats);
      m.castShadow = true; m.receiveShadow = true;
      if (axis === 'x') m.position.set(mid, y0 + hh / 2, fixed); else m.position.set(fixed, y0 + hh / 2, mid);
      add(m, grp);
      if (col && o.collide !== false) { if (axis === 'x') C(s0, s1, fixed - t / 2, fixed + t / 2); else C(fixed - t / 2, fixed + t / 2, s0, s1); }
    };
    let cur = a0;
    for (const op of [...ops].sort((p, q) => p.a - q.a)) {
      seg(cur, op.a, 0, h, true);
      const y1 = Math.min(h, op.y1);
      if (op.y0 > 0) seg(op.a, op.b, 0, op.y0, true);
      seg(op.a, op.b, y1, h, false);
      if (o.noFrames !== true) frame(axis, fixed, op, t, grp, o);
      cur = op.b;
    }
    seg(cur, a1, 0, h, true);
  }
  function frame(axis, fixed, op, t, grp, o) {
    const w = op.b - op.a, mid = (op.a + op.b) / 2, isDoor = op.y0 <= 0.01, y0 = Math.max(op.y0, 0.15), y1 = Math.min(op.y1, o.h ?? 2.9);
    const P = (lx, y, lz, sx, sy, sz, mat) => { const m = box(axis === 'x' ? sx : sz, sy, axis === 'x' ? sz : sx, mat); if (axis === 'x') m.position.set(mid + lx, y, fixed + lz); else m.position.set(fixed + lz, y, mid + lx); add(m, grp); return m; };
    const ft = t + 0.04;
    P(-w / 2 + 0.03, (y0 + y1) / 2, 0, 0.06, y1 - y0, ft, trim); P(w / 2 - 0.03, (y0 + y1) / 2, 0, 0.06, y1 - y0, ft, trim);
    P(0, y1 - 0.03, 0, w, 0.06, ft, trim);
    if (!isDoor) {
      P(0, y0 + 0.03, 0, w + 0.1, 0.06, ft + 0.06, trim);
      P(0, (y0 + y1) / 2, 0, w - 0.08, y1 - y0 - 0.08, 0.02, glass).castShadow = false;
      P(0, (y0 + y1) / 2, 0, 0.04, y1 - y0, 0.04, trim);
      if (o.curtain) { const cm = M(o.curtain); const s = o.inSign ?? 1; P(-w / 2 - 0.1, (y0 + y1) / 2 + 0.1, s * 0.12, 0.28, y1 - y0 + 0.4, 0.05, cm); P(w / 2 + 0.1, (y0 + y1) / 2 + 0.1, s * 0.12, 0.28, y1 - y0 + 0.4, 0.05, cm); P(0, y1 + 0.25, s * 0.12, w + 0.6, 0.04, 0.04, trim); }
    }
  }
  const win = (a, b, y0 = 1.1, y1 = 2.2) => ({ a, b, y0, y1 });
  const door = (a, b, y1 = 2.15) => ({ a, b, y0: 0, y1 });
  // exterior
  wall('x', -4.05, -6.12, 6.12, [win(-0.8, 0.4), win(2.4, 3.6, 1.5, 2.4)], { inM: paint, outM: ext, inSign: 1, curtain: 0x7d9cc2 });
  wall('z', -6.05, -4.12, 4.12, [win(-1.65, -0.35)], { inM: paint, outM: ext, inSign: 1, curtain: 0x7d9cc2 });
  wall('x', 4.05, -6.12, 6.12, [win(-4.7, -3.3), door(-1.0, 0.0), win(2.9, 4.3)], { inM: paint, outM: ext, inSign: -1, grp: 'walk', curtain: 0xc28a7d });
  wall('z', 6.05, -4.12, 4.12, [win(-2.5, -1.5), win(1.5, 2.5)], { inM: paint, outM: ext, inSign: -1, grp: 'walk', curtain: 0xc28a7d });
  // cutaway half walls for the overview camera
  wall('x', 4.05, -6.12, 6.12, [door(-1.0, 0.0)], { h: 0.55, outM: ext, grp: 'orbit', noFrames: true, collide: false });
  wall('z', 6.05, -4.12, 4.12, [], { h: 0.55, outM: ext, grp: 'orbit', collide: false });
  // partitions (with doorways)
  wall('z', 1, -4, 0, [door(-2.95, -2.05)], { h: 2.9, t: 0.1 });
  wall('z', 1, 0, 4, [door(0.25, 1.15)], { h: 2.9, t: 0.1 });
  wall('x', 0, 1, 6, [], { h: 2.9, t: 0.1 });
  // front door leaf (open)
  const dl = box(0.98, 2.1, 0.05, M(0x7a4a26)); dl.geometry.translate(0.49, 0, 0); dl.position.set(-1.0, 1.2, 4.05); dl.rotation.y = -1.25; add(dl, 'walk');
  add(at(box(0.05, 0.05, 0.12, M(0xd4af37, { metalness: 0.9 })), -0.73, 1.15, 4.92), 'walk');
  // baseboards
  [[0, -3.97, 12, 0.03], [0, 3.97, 12, 0.03]].forEach(([x, z, w, d]) => add(at(box(w, 0.1, d, trim), x, 0.2, z)));
  add(at(box(0.03, 0.1, 8, trim), -5.97, 0.2, 0));
  // ceiling (inside view only)
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12.1, 8.1), M(0xfbfaf6)); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 2.9, 0); ceil.receiveShadow = true; add(ceil, 'walk');

  // ---- roof (hip-ish gable) ----
  const roofM = M(0xffffff, { map: roofT, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, roughness: 0.8 });
  W.roofM = roofM;
  const ang = 0.45, half = 4.9 / Math.cos(ang);
  for (const s of [-1, 1]) { const r = box(13.2, 0.1, half, roofM); r.castShadow = true; r.position.set(0, 2.95 + Math.tan(ang) * 2.45 - 0.02, s * 2.45); r.rotation.x = s * ang; scene.add(r); W.roof.push(r); }
  const gable = new THREE.Shape(); gable.moveTo(-4.15, 0); gable.lineTo(4.15, 0); gable.lineTo(0, Math.tan(ang) * 4.15); gable.closePath();
  for (const x of [-6.06, 6.06]) { const g = new THREE.Mesh(new THREE.ShapeGeometry(gable), M(0xffffff, { map: extT, side: THREE.DoubleSide, transparent: true })); g.rotation.y = Math.PI / 2; g.position.set(x, 2.9, 0); scene.add(g); W.roof.push(g); g.userData.gable = true; }
  const ridge = box(13.3, 0.12, 0.2, M(0x5a2a1a)); ridge.position.set(0, 2.95 + Math.tan(ang) * 4.9, 0); scene.add(ridge); W.roof.push(ridge);

  // ---- furniture ----
  const wood = M(0x6e4a2e, { roughness: 0.6 }), fabric = M(0x3f6280, { roughness: 0.95 }), fabric2 = M(0x566f8c, { roughness: 0.95 });
  // living: sofa
  add(at(box(2.3, 0.42, 0.95, fabric), -2.2, 0.36, 3.35)); add(at(box(2.3, 0.55, 0.22, fabric), -2.2, 0.75, 3.78));
  add(at(box(0.22, 0.6, 0.95, fabric), -3.4, 0.45, 3.35)); add(at(box(0.22, 0.6, 0.95, fabric), -1.0, 0.45, 3.35));
  for (const x of [-2.75, -1.65]) add(at(box(1.0, 0.14, 0.75, fabric2), x, 0.64, 3.3));
  C(-3.5, -0.9, 2.85, 3.9);
  // rug + coffee table
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), M(0xffffff, { map: rugT })); rug.rotation.x = -Math.PI / 2; rug.position.set(-2.3, 0.156, 2.1); rug.receiveShadow = true; scene.add(rug);
  add(at(box(1.1, 0.05, 0.6, wood), -2.3, 0.52, 2.1)); [[-2.8, 1.85], [-1.8, 1.85], [-2.8, 2.35], [-1.8, 2.35]].forEach(([x, z]) => add(at(box(0.05, 0.36, 0.05, wood), x, 0.33, z))); C(-2.85, -1.75, 1.8, 2.4, 0.1);
  // plant
  const plant = (x, z) => { add(at(cyl(0.18, 0.14, 0.35, M(0xb5651d)), x, 0.33, z)); const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 1), M(0x3e7d3a, { flatShading: true })); f.position.set(x, 0.85, z); f.castShadow = true; scene.add(f); C(x - 0.2, x + 0.2, z - 0.2, z + 0.2, 0.1); };
  plant(-5.6, 3.6); plant(0.6, 3.6);
  // pictures + clock
  const art = (x, y, z, ry, hue) => { const t = tex(128, 96, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, `hsl(${hue},60%,60%)`); gr.addColorStop(1, `hsl(${hue + 60},60%,35%)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(w * 0.7, h * 0.35, 14, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.4, h * 0.5); g.lineTo(w, h); g.fill(); }); const f = box(0.86, 0.66, 0.04, M(0x2b2b2b)); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.56), M(0xffffff, { map: t })); p.position.z = 0.021; f.add(p); f.position.set(x, y, z); f.rotation.y = ry; scene.add(f); };
  art(0.94, 1.7, -1.0, -Math.PI / 2, 200); art(-3.2, 1.75, 3.96, Math.PI, 20); art(3.5, 1.7, 3.96, Math.PI, 280);
  const clockT = tex(128, 128, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 6; g.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillStyle = '#222'; g.fillRect(64 + Math.cos(a) * 48 - 2, 64 + Math.sin(a) * 48 - 2, 5, 5); } g.lineWidth = 5; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 28); g.moveTo(64, 64); g.lineTo(90, 70); g.stroke(); });
  const clk = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), M(0xffffff, { map: clockT })); clk.position.set(0.94, 2.2, -3.4); clk.rotation.y = -Math.PI / 2; scene.add(clk);
  // kitchen: counter, sink, upper cabinets, fridge corner, table
  add(at(box(3.65, 0.88, 0.65, M(0xd8d2c5)), 4.2, 0.59, -3.62)); add(at(box(3.7, 0.05, 0.7, M(0x2f2f33, { roughness: 0.3 })), 4.2, 1.055, -3.6));
  for (let x = 2.6; x < 5.9; x += 0.6) add(at(box(0.02, 0.6, 0.01, M(0x9a9385)), x, 0.6, -3.29));
  add(at(box(0.6, 0.04, 0.42, M(0xbfc5ca, { metalness: 0.8, roughness: 0.25 })), 3.0, 1.06, -3.6)); add(at(cyl(0.02, 0.02, 0.3, M(0xcccccc, { metalness: 0.9 })), 3.0, 1.22, -3.85));
  add(at(box(1.3, 0.65, 0.35, M(0xe9e2d2)), 5.35, 2.3, -3.8)); C(2.35, 6, -3.98, -3.28, 0.15);
  add(at(box(1.1, 0.05, 0.75, wood), 3.6, 0.78, -1.5)); [[3.1, -1.82], [4.1, -1.82], [3.1, -1.18], [4.1, -1.18]].forEach(([x, z]) => add(at(box(0.05, 0.62, 0.05, wood), x, 0.47, z))); C(3.0, 4.2, -1.9, -1.1, 0.12);
  const chair = (x, z, r) => { const g = new THREE.Group(); g.add(at(box(0.42, 0.04, 0.42, wood), 0, 0.47, 0)); g.add(at(box(0.42, 0.45, 0.04, wood), 0, 0.72, -0.19)); [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([a, b]) => g.add(at(box(0.04, 0.45, 0.04, wood), a, 0.25, b))); g.position.set(x, 0.15, z); g.rotation.y = r; g.traverse(o => { o.castShadow = true; }); scene.add(g); };
  chair(3.6, -0.75, Math.PI); chair(3.6, -2.25, 0);
  // bedroom: bed, nightstand, wardrobe
  add(at(box(1.8, 0.35, 2.15, M(0xffffff)), 4.6, 0.35, 2.92)); add(at(box(1.85, 0.95, 0.1, wood), 4.6, 0.62, 3.98)); add(at(box(1.75, 0.1, 1.55, M(0x6f8fb3)), 4.6, 0.57, 2.55));
  for (const x of [4.15, 5.05]) add(at(box(0.6, 0.14, 0.35, white), x, 0.6, 3.65));
  C(3.65, 5.55, 1.82, 4.0, 0.1);
  add(at(box(0.45, 0.5, 0.4, wood), 3.3, 0.4, 3.75)); add(at(cyl(0.1, 0.13, 0.25, M(0xf0e6cc)), 3.3, 0.78, 3.75));
  add(at(box(1.1, 2.0, 0.6, M(0x8a6240)), 1.8, 1.15, 3.65)); add(at(box(0.02, 1.9, 0.01, M(0x3a2a1a)), 1.8, 1.15, 3.34)); C(1.25, 2.35, 3.3, 3.98, 0.1);
  // utility: shoe rack by door, small cabinet
  add(at(box(0.9, 0.45, 0.32, wood), -2.0, 0.38, 3.8));

  // ---- carport + car ----
  const steel = M(0x7d848c, { metalness: 0.5, roughness: 0.4 });
  [[6.7, -3.8], [14.1, -3.8], [6.7, 3.8], [14.1, 3.8]].forEach(([x, z]) => { const h = CARPORT.y(z); add(at(box(0.15, h, 0.15, steel), x, h / 2, z)); C(x - 0.08, x + 0.08, z - 0.08, z + 0.08, 0.12); });
  const cr = box(7.8, 0.08, 8.4, M(0xa9adb2, { metalness: 0.4 })); cr.position.set(10.4, 3.0, 0); cr.rotation.x = Math.atan(0.2); scene.add(cr);
  const car = new THREE.Group(); const paintCar = M(0xb3262f, { metalness: 0.6, roughness: 0.3 });
  car.add(at(box(1.8, 0.55, 4.2, paintCar), 0, 0.6, 0)); car.add(at(box(1.62, 0.5, 2.2, M(0x1d2a38, { metalness: 0.7, roughness: 0.15 })), 0, 1.1, -0.2));
  car.add(at(box(1.66, 0.08, 2.0, paintCar), 0, 1.38, -0.2));
  [[-0.85, 1.35], [0.85, 1.35], [-0.85, -1.35], [0.85, -1.35]].forEach(([x, z]) => { const w = cyl(0.33, 0.33, 0.24, M(0x111111)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.33, z); car.add(w); });
  [[-0.6, 2.1], [0.6, 2.1]].forEach(([x, z]) => car.add(at(box(0.35, 0.12, 0.04, M(0xfff6cc, { emissive: 0x332a10 })), x, 0.7, z)));
  car.position.set(10.4, 0, 1.2); car.traverse(o => { o.castShadow = true; }); scene.add(car); C(9.5, 11.3, -0.9, 3.3, 0.1);

  // ---- utility pole, meter post ----
  const pole = cyl(0.14, 0.18, 8, M(0x6b4f35)); pole.position.set(-11, 4, 6.2); scene.add(pole); C(-11.2, -10.8, 6.0, 6.4, 0.05);
  add(at(box(2.2, 0.12, 0.12, M(0x6b4f35)), -11, 7.6, 6.2)); const tr = cyl(0.3, 0.3, 0.8, M(0x8c9196, { metalness: 0.5 })); tr.position.set(-10.75, 6.6, 6.2); scene.add(tr);
  const drop = new THREE.CatmullRomCurve3([new THREE.Vector3(-11, 7.4, 6.2), new THREE.Vector3(-9.6, 4.6, 3.8), new THREE.Vector3(-8.2, 2.85, 1.2)]);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(drop, 20, 0.02, 5), M(0x111111)));
  add(at(box(0.18, 3.0, 0.18, M(0x7a5a3a)), -8.2, 1.5, 1.05)); C(-8.3, -8.1, 0.95, 1.15, 0.1);
  // mailbox
  add(at(box(0.08, 1.0, 0.08, M(0x333333)), 1.4, 0.5, 6.0)); add(at(box(0.3, 0.25, 0.45, M(0x2a4d7a)), 1.4, 1.1, 6.0));

  // ---- trees, bushes, fence, clouds ----
  [[-12, -6], [17, -5], [-14, 2], [18, 3], [2, -9], [-6, -9], [-18, -2], [22, -8]].forEach(([x, z], i) => { const t = new THREE.Group(); t.add(at(cyl(0.18, 0.26, 2.2, M(0x6b4a2b)), 0, 1.1, 0)); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2 + (i % 3) * 0.25 - k * 0.15, 1), M([0x3f7a33, 0x4a8a3a, 0x356b2b][k], { flatShading: true })); c.position.set((k - 1) * 0.5, 2.6 + k * 0.7, (k % 2) * 0.4); c.castShadow = true; t.add(c); } t.position.set(x, 0, z); scene.add(t); C(x - 0.25, x + 0.25, z - 0.25, z + 0.25, 0.1); });
  [[-4, 4.7], [-2.2, 4.7], [2.2, 4.7], [4.5, 4.7], [-6.7, -2.5], [-6.7, -0.4]].forEach(([x, z]) => { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), M(0x4c8a3c, { flatShading: true })); b.position.set(x, 0.35, z); b.castShadow = true; scene.add(b); C(x - 0.3, x + 0.3, z - 0.3, z + 0.3, 0.05); });
  for (let x = -16; x <= 18; x += 0.6) add(at(box(0.08, 1.0, 0.08, M(0xe8e2d4)), x, 0.5, -7.5));
  add(at(box(34, 0.08, 0.06, M(0xe8e2d4)), 1, 0.85, -7.5)); C(-16, 18, -7.6, -7.4, 0.1);
  const cloudT = tex(128, 64, (g) => { g.fillStyle = 'rgba(255,255,255,0.9)'; [[40, 38, 24], [64, 30, 30], [90, 38, 22], [64, 44, 26]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); });
  for (let i = 0; i < 9; i++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudT, transparent: true, depthWrite: false, opacity: 0.85, fog: false })); c.position.set(-60 + Math.random() * 120, 26 + Math.random() * 10, -50 + Math.random() * 30); c.scale.set(16 + Math.random() * 10, 7, 1); scene.add(c); W.clouds.push(c); }
  return W;
}
