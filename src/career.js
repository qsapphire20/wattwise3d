// ===== Career: money, tools, ranks =====
export const SHOP = [
  { id: 'kit', icon: '🧰', name: 'Basic Toolkit', price: 0, starter: true, desc: 'Screwdrivers, pliers, wire stripper (up to 5.5 mm²), voltage tester pen, step ladder.' },
  { id: 'cutter', icon: '✂️', name: 'Heavy Cable Cutter + Lug Crimper', price: 2500, desc: 'Needed for big wires (8 mm² and up): service entrance, inverter and battery cables.' },
  { id: 'dmm', icon: '📟', name: 'Digital Multimeter', price: 2200, desc: 'Reads exact AC and DC volts between 2 points. The tester pen only beeps on live AC — it can\'t see DC!' },
  { id: 'gloves', icon: '🧤', name: 'Insulated Gloves (Class 0)', price: 1800, desc: 'A zap costs only −3 safety instead of −10. (Still turn the breaker off!)' },
  { id: 'clamp', icon: '🧲', name: 'Clamp Meter', price: 3800, desc: 'See real amps on wires and breakers (aim at a wire, or open the panel).' },
  { id: 'mc4', icon: '🔌', name: 'MC4 Crimper & Spanners', price: 3500, desc: 'Needed to make solar (PV) connector joints.' },
  { id: 'ladder', icon: '🪜', name: 'Extension Ladder', price: 4500, desc: 'Climb onto the carport roof to wire the solar panels.' },
  { id: 'torque', icon: '🔩', name: 'Torque Screwdriver', price: 5200, desc: 'Every terminal tightened to spec. Without it, about 1 in 10 connections ends up LOOSE and heats up.' },
  { id: 'boots', icon: '🥾', name: 'Work Boots & Tool Belt', price: 1500, desc: 'Walk 40% faster in first-person mode.' },
  { id: 'thermal', icon: '🌡️', name: 'Thermal Camera', price: 12000, desc: 'Press T to see heat. Finds hot wires and loose connections before they melt.' },
  { id: 'van', icon: '🚐', name: 'Service Van', price: 35000, desc: 'Bigger clients trust you: +15% pay on every job.' },
];
export const shopItem = id => SHOP.find(s => s.id === id);

// price per metre (PHP)
export const WIRE_PRICE = { '2.0': 25, '3.5': 40, '4.0': 55, '5.5': 60, '8.0': 90, '14': 160, '22': 250, '30': 340, '50': 560 };

export const RANKS = [[0, 'Apprentice'], [15000, 'Junior Electrician'], [50000, 'Licensed Electrician'], [100000, 'Solar Installer'], [180000, 'Master Solar Pro']];
export const rankOf = earned => RANKS.filter(r => earned >= r[0]).pop()[1];

const KEY = 'wattwise_career_v1';
export function loadCareer() {
  let c = null;
  try { c = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { c = null; }
  if (!c || typeof c !== 'object') c = {};
  return Object.assign({ money: 3000, earned: 0, owned: ['kit'], stars: {}, jobs: 0 }, c);
}
export function freshCareer() {
  return { money: 3000, earned: 0, owned: ['kit'], stars: {}, jobs: 0 };
}
export function saveCareer(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} }

// why a wire can't be made with the tools you own (null = ok)
export function wireBlock(owned, a, b, g) {
  const has = id => owned.has(id);
  const mm = parseFloat(g);
  const pv = t => /^pv\d+\./.test(t);
  if (mm >= 8 && !has('cutter')) return `🔒 ${g} mm² is too thick for your basic stripper. Buy the Heavy Cable Cutter in the 🧰 Shop.`;
  if ((pv(a) || pv(b)) && !has('ladder')) return '🔒 The panels are on the carport roof. You need an Extension Ladder (🧰 Shop).';
  if ((pv(a) || pv(b) || g === '4.0') && !has('mc4')) return '🔒 Solar connectors need an MC4 Crimper (🧰 Shop).';
  return null;
}
export const starMult = s => [0, 0.6, 0.8, 1][s] || 0.6;
