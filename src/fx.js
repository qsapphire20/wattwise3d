// ===== Effects: sparks, smoke, fire, explosions, sound =====
import * as THREE from 'three';

function radialTex(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); return t;
}

export class FX {
  constructor(scene, camera) {
    this.scene = scene; this.camera = camera; this.shake = 0;
    // sparks (points)
    this.N = 3000; this.sp = []; const pos = new Float32Array(this.N * 3), col = new Float32Array(this.N * 3);
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.points = new THREE.Points(this.geo, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: radialTex([[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]) }));
    this.points.frustumCulled = false; scene.add(this.points);
    for (let i = 0; i < this.N; i++) this.sp.push({ life: 0 });
    // sprites
    this.smokeTex = radialTex([[0, 'rgba(90,90,90,0.9)'], [0.6, 'rgba(70,70,70,0.4)'], [1, 'rgba(60,60,60,0)']]);
    this.fireTex = radialTex([[0, 'rgba(255,255,220,1)'], [0.3, 'rgba(255,180,40,0.9)'], [0.7, 'rgba(255,60,0,0.4)'], [1, 'rgba(120,0,0,0)']]);
    this.arcTex = radialTex([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(160,200,255,0.9)'], [1, 'rgba(60,80,255,0)']]);
    this.sprites = [];
    this.lights = [];
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffaa55, 0, 14, 1.5); scene.add(l); this.lights.push({ l, t: 0 }); }
    this.rings = [];
    this.audio = null; this.muted = false;
  }
  _sprite(tex, pos, o) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: o.op ?? 1 }));
    s.position.copy(pos); s.scale.setScalar(o.size); this.scene.add(s);
    this.sprites.push({ s, life: o.life, max: o.life, grow: o.grow ?? 1, vel: o.vel || new THREE.Vector3(0, 0.6, 0), op: o.op ?? 1 });
  }
  sparks(pos, n, speed = 3, color = [1, 0.85, 0.4], spread = 1) {
    let k = 0;
    for (let i = 0; i < this.N && k < n; i++) {
      const p = this.sp[i]; if (p.life > 0) continue; k++;
      p.life = 0.4 + Math.random() * 0.9; p.x = pos.x; p.y = pos.y; p.z = pos.z;
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1) * spread, v = speed * (0.3 + Math.random());
      p.vx = Math.sin(ph) * Math.cos(th) * v; p.vy = Math.abs(Math.cos(ph)) * v * 0.9 + 0.5; p.vz = Math.sin(ph) * Math.sin(th) * v;
      p.c = color.map(c => Math.min(1, c * (0.7 + Math.random() * 0.5)));
    }
  }
  flash(pos, color, intensity, dur = 0.4) { const L = this.lights.reduce((a, b) => (a.t < b.t ? a : b)); L.l.position.copy(pos); L.l.color.setHex(color); L.l.intensity = intensity; L.t = dur; L.max = dur; L.i0 = intensity; }
  ring(pos, color = 0xffaa44, size = 3) { const m = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.25, 32), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.copy(pos); m.lookAt(this.camera.position); this.scene.add(m); this.rings.push({ m, life: 0.6, max: 0.6, size }); }
  smoke(pos, n = 1, size = 0.4) { for (let i = 0; i < n; i++) this._sprite(this.smokeTex, pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.2, 0, (Math.random() - 0.5) * 0.2)), { size, life: 2.5 + Math.random(), grow: 1.6, op: 0.7, vel: new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.2) }); }
  fire(pos, n = 1) { for (let i = 0; i < n; i++) this._sprite(this.fireTex, pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.25, 0, (Math.random() - 0.5) * 0.25)), { size: 0.25 + Math.random() * 0.2, life: 0.6 + Math.random() * 0.4, grow: 0.3, add: true, vel: new THREE.Vector3(0, 0.9, 0) }); }

  play(type, pos) {
    const P = pos.clone();
    switch (type) {
      case 'zap': this.sparks(P, 120, 2.5, [0.6, 0.8, 1]); this._sprite(this.arcTex, P, { size: 0.9, life: 0.25, grow: 2, add: true, vel: new THREE.Vector3() }); this.flash(P, 0x88aaff, 25, 0.25); this.shake = Math.max(this.shake, 0.15); this.sound('zap'); this.screen('rgba(140,180,255,0.35)'); break;
      case 'arc': this.sparks(P, 200, 3, [0.7, 0.85, 1]); this._sprite(this.arcTex, P, { size: 1.3, life: 0.4, grow: 2, add: true, vel: new THREE.Vector3() }); this.flash(P, 0x9fbfff, 40, 0.5); this.smoke(P, 4, 0.3); this.shake = Math.max(this.shake, 0.2); this.sound('zap'); this.screen('rgba(170,200,255,0.45)'); break;
      case 'spark': this.sparks(P, 90, 2.2); this.flash(P, 0xffcc66, 15, 0.2); this.sound('pop'); break;
      case 'short': this.sparks(P, 260, 3.5); this._sprite(this.fireTex, P, { size: 0.6, life: 0.3, grow: 2.5, add: true, vel: new THREE.Vector3() }); this.flash(P, 0xffbb55, 40, 0.35); this.smoke(P, 6, 0.35); this.shake = Math.max(this.shake, 0.25); this.sound('pop'); this.screen('rgba(255,220,150,0.3)'); break;
      case 'trip': this.sparks(P, 40, 1.5); this.smoke(P, 3, 0.25); this.sound('click'); this.sound('buzz'); break;
      case 'boom': this.sparks(P, 900, 6); for (let i = 0; i < 10; i++) this._sprite(this.fireTex, P.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6)), { size: 0.6 + Math.random() * 0.6, life: 0.5 + Math.random() * 0.4, grow: 3, add: true, vel: new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2) }); this.smoke(P, 18, 0.7); this.flash(P, 0xff8833, 120, 1.0); this.ring(P, 0xffaa44, 5); this.shake = 0.8; this.sound('boom'); this.screen('rgba(255,240,200,0.8)'); break;
      case 'fire': this.sparks(P, 500, 4); for (let i = 0; i < 14; i++) this.fire(P); this.smoke(P, 14, 0.6); this.flash(P, 0xff6622, 80, 1.2); this.ring(P, 0xff5522, 3); this.shake = 0.5; this.sound('boom'); this.sound('sizzle'); this.screen('rgba(255,140,60,0.5)'); break;
      case 'melt': this.sparks(P, 220, 2.5, [1, 0.5, 0.2]); for (let i = 0; i < 8; i++) this.fire(P); this.smoke(P, 10, 0.5); this.flash(P, 0xff5511, 35, 0.8); this.shake = 0.25; this.sound('sizzle'); this.sound('pop'); break;
      case 'smoke': this.smoke(P, 5, 0.35); this.sound('sizzle'); break;
      case 'click': this.sound('click'); break;
    }
  }
  bolt(to) {
    const pts = []; let p = to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 40, (Math.random() - 0.5) * 6));
    for (let i = 0; i <= 14; i++) { const k = i / 14; const q = p.clone().lerp(to, k); if (i > 0 && i < 14) { q.x += (Math.random() - 0.5) * 2.2; q.z += (Math.random() - 0.5) * 2.2; } pts.push(q); }
    for (const w of [0.12, 0.35]) { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, w, 5), new THREE.MeshBasicMaterial({ color: w < 0.2 ? 0xffffff : 0x99bbff, transparent: true, opacity: w < 0.2 ? 1 : 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); this.scene.add(m); this.rings.push({ m, life: 0.35, max: 0.35, size: 0, bolt: true }); }
    this.flash(to.clone().add(new THREE.Vector3(0, 6, 0)), 0xccddff, 300, 0.6); this.sparks(to, 400, 5, [0.8, 0.9, 1]); this.screen('rgba(230,240,255,0.9)'); this.shake = 0.9; this.sound('thunder');
  }
  rain(on) {
    if (on && !this.rainPts) {
      const N = 5000, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 60; pos[i * 3 + 1] = Math.random() * 25; pos[i * 3 + 2] = (Math.random() - 0.5) * 60; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.rainPts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xaabbdd, size: 0.06, transparent: true, opacity: 0.7, depthWrite: false })); this.rainPts.frustumCulled = false; this.scene.add(this.rainPts);
      this.windT = 0;
    }
    if (!on && this.rainPts) { this.scene.remove(this.rainPts); this.rainPts.geometry.dispose(); this.rainPts = null; }
  }
  screen(col) { const el = document.getElementById('flash'); if (!el) return; el.style.transition = 'none'; el.style.background = col; el.style.opacity = 1; requestAnimationFrame(() => { el.style.transition = 'opacity 0.6s'; el.style.opacity = 0; }); }

  update(dt) {
    const pos = this.geo.attributes.position.array, col = this.geo.attributes.color.array;
    for (let i = 0; i < this.N; i++) {
      const p = this.sp[i];
      if (p.life > 0) { p.life -= dt; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; } const f = Math.max(0, Math.min(1, p.life * 2)); pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 3] = p.c[0] * f; col[i * 3 + 1] = p.c[1] * f; col[i * 3 + 2] = p.c[2] * f; }
      else { pos[i * 3 + 1] = -100; }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const s = this.sprites[i]; s.life -= dt;
      if (s.life <= 0) { this.scene.remove(s.s); s.s.material.dispose(); this.sprites.splice(i, 1); continue; }
      s.s.position.addScaledVector(s.vel, dt); s.s.scale.multiplyScalar(1 + s.grow * dt); s.s.material.opacity = s.op * (s.life / s.max);
    }
    for (const L of this.lights) if (L.t > 0) { L.t -= dt; L.l.intensity = Math.max(0, L.i0 * (L.t / L.max)) * (0.7 + Math.random() * 0.3); }
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.life -= dt; if (r.life <= 0) { this.scene.remove(r.m); r.m.geometry.dispose(); this.rings.splice(i, 1); continue; } const k = 1 - r.life / r.max; if (!r.bolt) r.m.scale.setScalar(1 + k * r.size * 6); r.m.material.opacity = (r.bolt ? (Math.random() > 0.3 ? 1 : 0.2) : 1) * (1 - k); }
    if (this.rainPts) { const a = this.rainPts.geometry.attributes.position.array; const c = this.camera.position; for (let i = 0; i < a.length; i += 3) { a[i + 1] -= 22 * dt; a[i] += 6 * dt; if (a[i + 1] < 0) { a[i + 1] = 20 + Math.random() * 5; a[i] = c.x + (Math.random() - 0.5) * 60; a[i + 2] = c.z + (Math.random() - 0.5) * 60; } } this.rainPts.geometry.attributes.position.needsUpdate = true; this.windT = (this.windT || 0) - dt; if (this.windT <= 0) { this.windT = 2.2; this.sound('wind'); } }
    this.shake = Math.max(0, this.shake - dt * 1.5);
  }

  // ---- WebAudio synth ----
  ctx() { if (!this.audio) { try { this.audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.audio = null; } } return this.audio; }
  noise(a, dur) { const b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(); s.buffer = b; return s; }
  sound(type) {
    if (this.muted) return; const a = this.ctx(); if (!a) return; const t = a.currentTime;
    const out = a.createGain(); out.connect(a.destination);
    if (type === 'click') { const o = a.createOscillator(); o.type = 'square'; o.frequency.value = 1800; out.gain.setValueAtTime(0.15, t); out.gain.exponentialRampToValueAtTime(0.001, t + 0.04); o.connect(out); o.start(t); o.stop(t + 0.05); }
    if (type === 'zap') { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(120, t); for (let i = 0; i < 10; i++) o.frequency.setValueAtTime(80 + Math.random() * 400, t + i * 0.03); const n = this.noise(a, 0.4); const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2000; n.connect(f); f.connect(out); o.connect(out); out.gain.setValueAtTime(0.35, t); out.gain.exponentialRampToValueAtTime(0.001, t + 0.4); o.start(t); o.stop(t + 0.4); n.start(t); }
    if (type === 'pop') { const n = this.noise(a, 0.3); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; n.connect(f); f.connect(out); out.gain.setValueAtTime(0.9, t); out.gain.exponentialRampToValueAtTime(0.001, t + 0.25); n.start(t); const o = a.createOscillator(); o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.2); const g2 = a.createGain(); g2.gain.setValueAtTime(0.6, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g2); g2.connect(a.destination); o.start(t); o.stop(t + 0.3); }
    if (type === 'boom') { const n = this.noise(a, 2.2); const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.5); n.connect(f); f.connect(out); out.gain.setValueAtTime(1.2, t); out.gain.exponentialRampToValueAtTime(0.001, t + 2.0); n.start(t); const o = a.createOscillator(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(25, t + 1); const g2 = a.createGain(); g2.gain.setValueAtTime(1, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 1.2); o.connect(g2); g2.connect(a.destination); o.start(t); o.stop(t + 1.3); }
    if (type === 'sizzle') { const n = this.noise(a, 1.2); const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 4000; n.connect(f); f.connect(out); out.gain.setValueAtTime(0.25, t); out.gain.linearRampToValueAtTime(0.001, t + 1.2); n.start(t); }
    if (type === 'buzz') { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 60; out.gain.setValueAtTime(0.12, t); out.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(out); o.start(t); o.stop(t + 0.3); }
    if (type === 'thunder') { const n = this.noise(a, 3.5); const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(80, t + 3); n.connect(f); f.connect(out); out.gain.setValueAtTime(1.5, t); out.gain.exponentialRampToValueAtTime(0.001, t + 3.4); n.start(t); }
    if (type === 'wind') { const n = this.noise(a, 2.6); const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(300 + Math.random() * 300, t); f.frequency.linearRampToValueAtTime(700 + Math.random() * 400, t + 2.4); f.Q.value = 0.7; n.connect(f); f.connect(out); out.gain.setValueAtTime(0.001, t); out.gain.linearRampToValueAtTime(0.25, t + 0.8); out.gain.linearRampToValueAtTime(0.001, t + 2.6); n.start(t); }
    if (type === 'cash') { [1200, 1600].forEach((fq, i) => { const o = a.createOscillator(); o.type = 'square'; o.frequency.value = fq; const g = a.createGain(); g.gain.setValueAtTime(0.12, t + i * 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.15); o.connect(g); g.connect(a.destination); o.start(t + i * 0.08); o.stop(t + i * 0.08 + 0.2); }); }
    if (type === 'win') { [523, 659, 784, 1046].forEach((fq, i) => { const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = fq; const g = a.createGain(); g.gain.setValueAtTime(0.0001, t + i * 0.12); g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.12 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.4); o.connect(g); g.connect(a.destination); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.5); }); }
    if (type === 'wire') { const o = a.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(600, t); o.frequency.exponentialRampToValueAtTime(900, t + 0.06); out.gain.setValueAtTime(0.12, t); out.gain.exponentialRampToValueAtTime(0.001, t + 0.08); o.connect(out); o.start(t); o.stop(t + 0.1); }
  }
}
