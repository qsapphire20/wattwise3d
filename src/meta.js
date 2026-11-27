// ===== Meta game: menu tabs, job board, daily, business, achievements, quiz, cosmetics, my house =====
import { QUIZ, ACH, TIERS, REVIEWS, LICENSES, BIZ, COSMETICS } from './extras.js';
import { makeJob, randomSpec, makeExam, dateSeed, dateKey, rng, EXAMS } from './jobs.js';
import { SHOP } from './career.js';

export function careerDefaults(c) {
  c.rep = c.rep ?? 0; c.license = c.license ?? 0; c.streak = c.streak ?? 0; c.bestStreak = c.bestStreak ?? 0;
  c.cnt = c.cnt || {}; c.daily = c.daily || {}; c.quiz = c.quiz || { correct: {}, answered: 0 }; c.ach = c.ach || {};
  c.biz = c.biz || { staff: {}, bank: 0, lastT: Date.now(), company: 'WattWise Solar' }; c.biz.staff = c.biz.staff || {};
  c.cos = c.cos || { skin: 'red', van: 'white', owned: ['skin:red', 'van:white'] };
  c.board = c.board || []; c.home = c.home || { inv: false, spd: false, pv: 0, bat: 0, wires: null, props: null, kw: 0 };
  c.seedN = c.seedN || Math.floor(Math.random() * 1e6);
  return c;
}
export const unlockedTier = c => TIERS.reduce((t, T, i) => (c.rep >= T.rep && c.license >= T.lic ? i : t), 0);
export function bizRate(c) {
  let r = 0; for (const b of BIZ) r += (c.biz.staff[b.id] || 0) * b.perHr;
  return Math.round(r * (1 + Math.min(1, (c.home.kw || 0) * 0.1)));
}
export function bizTick(c) {
  const now = Date.now(); const dtH = Math.max(0, (now - (c.biz.lastT || now)) / 3600000); c.biz.lastT = now;
  const cap = bizRate(c) * 12; c.biz.bank = Math.min(cap, (c.biz.bank || 0) + bizRate(c) * dtH);
}
export function review(st, level, elapsed) {
  let s = st.safety >= 100 ? 5 : st.safety >= 90 ? 4 : st.safety >= 70 ? 3 : st.safety >= 40 ? 2 : 1;
  if (level.timeLimit && elapsed > level.timeLimit * 1.5 && s > 3) s--;
  if (st.repairs > 0) s = Math.min(s, 2);
  const arr = REVIEWS[s]; return { stars: s, text: arr[Math.floor(Math.random() * arr.length)] };
}
export function checkAch(c, ctx) {
  c.allTools = SHOP.every(s => c.owned.includes(s.id));
  for (const [id, icon, name, desc, reward, test] of ACH) {
    if (c.ach[id]) continue;
    let ok = false; try { ok = test(c); } catch (e) { ok = false; }
    if (ok) { c.ach[id] = Date.now(); c.money += reward; ctx.toast(`🏆 Achievement: ${icon} ${name}! +₱${reward.toLocaleString()}`, 'win'); ctx.fx.sound('win'); }
  }
  ctx.save();
}

export function initMeta(ctx) {
  const $ = s => document.querySelector(s); const peso = ctx.peso;
  let tab = 'story';
  const C = () => ctx.career;
  function fillBoard() {
    const c = C(); const ut = unlockedTier(c);
    while (c.board.length < 4) { c.seedN++; c.board.push(randomSpec(c.seedN * 7919 + 13, c, ut)); }
    ctx.save();
  }
  function examAvailable(c) { const need = [0, 8000, 60000, 150000]; const n = c.license + 1; return n <= 3 && c.earned >= need[n] ? n : 0; }
  const tabs = [['story', '🗺️ Story'], ['board', '📋 Job Board'], ['daily', '📅 Daily'], ['home', '🏡 My House'], ['biz', '🏢 Business'], ['ach', '🏆 Achievements'], ['quiz', '🧠 Quiz'], ['style', '🎨 Style']];
  function render() {
    const c = C(); bizTick(c);
    $('#profile').innerHTML = `👷 <b>${ctx.rankOf(c.earned)}</b> · ${LICENSES[c.license]} · 💰 <b>${peso(c.money)}</b> · ⭐ Reputation ${c.rep} · 🔥 Streak ${c.streak} · Jobs ${c.jobs}`;
    $('#tabs').innerHTML = tabs.map(([id, n]) => `<button data-tab="${id}" class="${tab === id ? 'on' : ''}">${n}</button>`).join('');
    $('#tabs').querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
    const box = $('#levels'); box.className = tab === 'story' ? 'grid' : 'tabbody';
    if (tab === 'story') return ctx.renderStory(box);
    if (tab === 'board') {
      fillBoard(); const ex = examAvailable(c); const ut = unlockedTier(c);
      box.innerHTML = `<p class="dim">New calls come in after every job. Clients you can get: ${TIERS.map((T, i) => `<span class="${i <= ut ? 'good' : 'dim'}">${T.icon} ${T.name}${i > ut ? ` (rep ${T.rep}${T.lic ? ', ' + LICENSES[T.lic].replace(/^\S+ /, '') : ''})` : ''}</span>`).join(' · ')}</p>
      ${ex ? `<div class="jobcard exam" data-exam="${ex}"><div class="ic">👮</div><div><b>${EXAMS[ex].title}</b><br><span class="dim">BOSS: Inspector Santos · ⏱️ ${Math.round(EXAMS[ex].time / 60)} min · pays ${peso(EXAMS[ex].pay)} + license</span></div><button class="on">Take exam</button></div>` : ''}
      <div class="jobs">${c.board.map((s, i) => { const L = makeJob(s); const miss = (L.needs || []).filter(n => !ctx.has(n)); return `<div class="jobcard"><div class="ic">${L.icon}</div><div><b>${L.title}</b><br>${L.clientIcon} ${L.client} · ${L.diff}<br><span class="pay">💰 ${peso(L.pay)}</span> <span class="dim">· ⏱️ ${Math.round(L.timeLimit / 60)} min tip</span>${miss.length ? `<br><span class="bad">needs ${miss.map(m => SHOP.find(x => x.id === m).icon).join(' ')}</span>` : ''}</div><button data-job="${i}" class="on">Accept</button></div>`; }).join('')}</div>
      <div class="row center"><button id="reroll">🔄 New calls (₱300)</button></div>`;
      box.querySelectorAll('[data-job]').forEach(b => b.onclick = () => { const s = c.board[+b.dataset.job]; const L = makeJob(s); L.boardIdx = +b.dataset.job; L.spec = s; ctx.loadLevel(L); });
      box.querySelectorAll('[data-exam]').forEach(b => b.onclick = () => ctx.loadLevel(makeExam(+b.dataset.exam)));
      $('#reroll').onclick = () => { if (c.money < 300) return; c.money -= 300; c.board = []; fillBoard(); render(); };
      return;
    }
    if (tab === 'daily') {
      const key = dateKey(); const s = { type: ['trip', 'dead', 'fixit', 'outlet', 'storm', 'solar'][dateSeed() % 6], seed: dateSeed(), tier: Math.min(2, unlockedTier(c)), daily: true };
      const L = makeJob(s); const done = c.daily[key];
      const hist = Object.entries(c.daily).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 10);
      const best = Object.values(c.daily).reduce((m, d) => Math.max(m, d.score), 0);
      box.innerHTML = `<div class="jobcard daily"><div class="ic">📅</div><div><b>Today's challenge: ${L.icon} ${L.title}</b><br>${L.clientIcon} ${L.client} · same job for everyone today · <span class="pay">💰 ${peso(L.pay)} (double pay, first finish only)</span>${done ? `<br><span class="good">✔ Done today — score ${done.score}. You can replay to beat it.</span>` : ''}</div><button id="dailyGo" class="on">${done ? 'Replay' : 'Play'}</button></div>
      <h3>🏆 Your leaderboard</h3><p class="dim">Saved on this computer. Score = stars + speed + safety. Personal best: <b>${best}</b></p>
      <table class="pay">${hist.length ? hist.map(([d, v]) => `<tr><td>${d}</td><td>${'⭐'.repeat(v.stars)}</td><td>${Math.round(v.time)}s</td><td><b>${v.score}</b></td></tr>`).join('') : '<tr><td class="dim">No dailies yet.</td></tr>'}</table>`;
      $('#dailyGo').onclick = () => { L.dailyKey = key; ctx.loadLevel(L); };
      return;
    }
    if (tab === 'home') {
      const h = c.home;
      const items = [['inv', '⚡', 'Hybrid inverter 5 kW + PV isolator + battery breaker', 45000, !h.inv, h.inv ? 'Installed' : ''], ['spd', '🛡️', 'Surge protector (SPD)', 2500, !h.spd, h.spd ? 'Installed' : ''],
        ['pv', '☀️', `Solar panel 550 W (${h.pv}/12)`, 7500, h.pv < 12 && h.inv, ''], ['bat', '🔋', `LiFePO4 battery 12.8 V 100 Ah (${h.bat}/8)`, 22000, h.bat < 8 && h.inv, '']];
      box.innerHTML = `<p>Your own house! 🏡 Everything you wire here is <b>saved</b>. Buy equipment, wire it yourself, and cut your own bill. Working solar at home boosts your business income (+10% per kW).<br><span class="dim">Disasters (typhoons, lightning) can happen here — an SPD helps!</span></p>
      <div class="jobs">${items.map(([id, ic, n, p, can, note]) => `<div class="jobcard"><div class="ic">${ic}</div><div><b>${n}</b><br><span class="pay">${peso(p)}</span> ${note ? `<span class="good">✔ ${note}</span>` : ''}</div>${can ? `<button data-home="${id}" ${c.money >= p ? 'class="on"' : 'disabled'}>Buy</button>` : ''}</div>`).join('')}</div>
      <p>Home solar now: <b>${(h.kw || 0).toFixed(2)} kW</b> working.</p>
      <div class="row center"><button id="homeGo" class="on big">🏡 Go to my house</button></div>`;
      box.querySelectorAll('[data-home]').forEach(b => b.onclick = () => { const id = b.dataset.home; const p = items.find(x => x[0] === id)[3]; if (c.money < p) return; c.money -= p; if (id === 'inv') h.inv = true; else if (id === 'spd') h.spd = true; else h[id]++; ctx.save(); ctx.fx.sound('win'); render(); });
      $('#homeGo').onclick = () => ctx.loadHome();
      return;
    }
    if (tab === 'biz') {
      const rate = bizRate(c);
      box.innerHTML = `<p>Company name: <input id="coName" maxlength="24" value="${escapeHtml(c.biz.company)}"> <span class="dim">(shown on your van)</span></p>
      <p>Income: <b>${peso(rate)}/hour</b> (real time, also while the game is closed, up to 12 h). ${c.home.kw ? `Includes +${Math.round(Math.min(1, c.home.kw * 0.1) * 100)}% from your solar home.` : ''}</p>
      <div class="jobcard"><div class="ic">🏦</div><div><b>Earnings waiting: ${peso(c.biz.bank || 0)}</b></div><button id="collect" class="on" ${c.biz.bank >= 1 ? '' : 'disabled'}>Collect</button></div>
      <div class="jobs">${BIZ.map(b => { const n = c.biz.staff[b.id] || 0; const lock = b.lic && c.license < b.lic; return `<div class="jobcard"><div class="ic">${b.icon}</div><div><b>${b.name}</b> × ${n}/${b.max}<br><span class="dim">${b.desc}</span><br>+${peso(b.perHr)}/hour · <span class="pay">${peso(b.price)}</span></div>${n < b.max ? `<button data-hire="${b.id}" ${!lock && c.money >= b.price ? 'class="on"' : 'disabled'}>${lock ? '🔒' : 'Hire'}</button>` : '<span class="good">MAX</span>'}</div>`; }).join('')}</div>`;
      $('#coName').onchange = e => { c.biz.company = e.target.value.slice(0, 24) || 'WattWise Solar'; ctx.save(); ctx.updateVan(); };
      $('#collect').onclick = () => { const g = Math.floor(c.biz.bank); c.money += g; c.earned += g; c.biz.bank -= g; ctx.save(); ctx.fx.sound('win'); checkAch(c, ctx); render(); };
      box.querySelectorAll('[data-hire]').forEach(b => b.onclick = () => { const it = BIZ.find(x => x.id === b.dataset.hire); if (c.money < it.price) return; c.money -= it.price; c.biz.staff[it.id] = (c.biz.staff[it.id] || 0) + 1; ctx.save(); checkAch(c, ctx); render(); });
      return;
    }
    if (tab === 'ach') {
      const got = ACH.filter(a => c.ach[a[0]]).length;
      box.innerHTML = `<p><b>${got}/${ACH.length}</b> unlocked</p><div class="achs">${ACH.map(([id, ic, n, d, rw]) => `<div class="ach ${c.ach[id] ? 'got' : ''}"><div class="ic">${c.ach[id] ? ic : '🔒'}</div><div><b>${n}</b><br><span class="dim">${d}</span><br><span class="pay">+${peso(rw)}</span></div></div>`).join('')}</div>`;
      return;
    }
    if (tab === 'quiz') {
      const n = Object.keys(c.quiz.correct).length;
      box.innerHTML = `<p>Answer real electrical questions. First time right: <b>+₱500</b>. (Repeats are just practice.) You've mastered <b>${n}/${QUIZ.length}</b>.</p><div class="row center"><button id="quizGo" class="on big">🧠 Start a 5-question round</button></div>`;
      $('#quizGo').onclick = () => quiz(5);
      return;
    }
    if (tab === 'style') {
      const row = (kind, title) => `<h3>${title}</h3><div class="jobs">${COSMETICS[kind].map(([id, n, p, col]) => { const own = c.cos.owned.includes(kind + ':' + id); const on = c.cos[kind] === id; return `<div class="jobcard"><div class="sw" style="background:#${col.toString(16).padStart(6, '0')}"></div><div><b>${n}</b><br>${own ? '<span class="good">owned</span>' : `<span class="pay">${peso(p)}</span>`}</div><button data-cos="${kind}:${id}" class="${on ? 'on' : ''}" ${!own && c.money < p ? 'disabled' : ''}>${on ? 'Using' : own ? 'Use' : 'Buy'}</button></div>`; }).join('')}</div>`;
      box.innerHTML = row('skin', '🔧 Tool colors (first-person)') + row('van', `🚐 Van paint ${c.owned.includes('van') ? '' : '<span class="dim">(buy the Service Van in the Tool Shop to see it)</span>'}`);
      box.querySelectorAll('[data-cos]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.cos.split(':'); const it = COSMETICS[k].find(x => x[0] === id); const key = k + ':' + id; if (!c.cos.owned.includes(key)) { if (c.money < it[2]) return; c.money -= it[2]; c.cos.owned.push(key); } c.cos[k] = id; ctx.save(); ctx.applyCosmetics(); render(); });
    }
  }
  function quiz(n) {
    const c = C(); const r = rng(Date.now()); const pool = QUIZ.map((q, i) => i).sort(() => r() - 0.5).slice(0, n);
    let i = 0, right = 0, won = 0; const box = $('#quiz');
    const show = () => {
      if (i >= pool.length) { box.innerHTML = `<div class="card"><h1>🧠 Round done!</h1><p style="font-size:20px">${right}/${pool.length} correct · +${peso(won)}</p><div class="row center"><button id="qAgain" class="on">Another round</button><button id="qClose">Close</button></div></div>`; $('#qAgain').onclick = () => quiz(n); $('#qClose').onclick = () => { box.classList.add('hidden'); render(); }; checkAch(c, ctx); return; }
      const qi = pool[i], [q, opts, ans, why] = QUIZ[qi];
      box.innerHTML = `<div class="card"><div class="dim">Question ${i + 1}/${pool.length}</div><h2>${q}</h2><div class="opts">${opts.map((o, k) => `<button data-o="${k}">${o}</button>`).join('')}</div><p id="qWhy" class="dim"></p><div class="row center"><button id="qNext" class="hidden on">Next ▶</button></div></div>`;
      box.querySelectorAll('[data-o]').forEach(b => b.onclick = () => {
        if (box.dataset.locked === '1') return; box.dataset.locked = '1';
        const k = +b.dataset.o, ok = k === ans;
        box.querySelectorAll('[data-o]').forEach((x, j) => x.classList.add(j === ans ? 'on' : j === k ? 'off' : 'x'));
        if (ok) { right++; const first = !c.quiz.correct[qi]; const g = first ? 500 : 0; c.quiz.correct[qi] = true; c.money += g; won += g; ctx.fx.sound('wire'); } else ctx.fx.sound('buzz');
        c.quiz.answered++; ctx.save();
        $('#qWhy').innerHTML = (ok ? '✅ ' : '❌ ') + why; $('#qNext').classList.remove('hidden'); $('#qNext').onclick = () => { box.dataset.locked = '0'; i++; show(); };
      });
    };
    box.dataset.locked = '0'; box.classList.remove('hidden'); show();
  }
  return { render, fillBoard, setTab: t => { tab = t; } };
}
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }

// ---- My House level ----
import { D, brk, SERVICE, outletWires, lightWires } from './levels.js';
export function makeHome(c) {
  const h = c.home;
  const outs = [['outRef', 'ref', 'b2'], ['outTV', 'tv', 'b2'], ['outFan', 'fan', 'b2'], ['outRice', 'rice', 'b3'], ['outMicro', 'micro', 'b3'], ['outAC2', 'ac2', 'b4'], ['outBed', 'laptop', 'b2'], ['outAC1', 'ac1', 'b5']];
  const devices = [D('meter'), D('rod'), D('panel', brk([{ on: true, rating: 15 }, { on: true, rating: 20 }, { on: true, rating: 20 }, { on: true, rating: 20 }, { on: true, rating: 20 }, { on: false, rating: 20 }])),
    D('swLiving', { on: true }), D('lightLiving'), D('swKitchen', { on: true }), D('lightKitchen'), D('swBed', { on: true }), D('lightBed'), ...outs.map(([id, app]) => D(id, { app, appOn: id === 'outRef' }))];
  if (h.inv) devices.push(D('inv'), D('pviso'), D('dcbrk'));
  if (h.spd) devices.push(D('spd'));
  for (let i = 1; i <= h.pv; i++) devices.push(D('pv' + i));
  for (let i = 1; i <= h.bat; i++) devices.push(D('bat' + i));
  const ids = new Set(devices.map(d => d.id));
  let prewire = h.wires ? h.wires.filter(w => ids.has(w[0].split('.')[0]) && ids.has(w[1].split('.')[0])) : [...SERVICE, ...lightWires('b1', 'swLiving', 'lightLiving'), ...lightWires('b1', 'swKitchen', 'lightKitchen'), ...lightWires('b1', 'swBed', 'lightBed'), ...outs.flatMap(([id, , cb]) => outletWires(cb, [id]))];
  if (h.props) for (const d of devices) if (h.props[d.id]) Object.assign(d.props, h.props[d.id]);
  return { id: 'home', home: true, gen: true, icon: '🏡', title: 'My House', diff: 'Your home', pay: 0, devices, prewire, goals: [], cam: 'house', gauge: '3.5', startTime: 9 * 60, soc: 0.5, disasters: true,
    brief: 'Welcome home! 🏡 Everything here is saved. Buy equipment in Menu → My House, then wire it yourself.\n\nGoal: get your grid use under 1 kWh for a full day (achievement). Watch out for typhoons and lightning — install the SPD!\n\nTip: rewire the house to go THROUGH the inverter (grid → AC IN, AC OUT → main breaker) to get backup power.', tips: ['Materials still cost money here.', 'Use ⏩ fast time to see a whole day.'] };
}
