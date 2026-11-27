// Newest first. Bump VERSION and add an entry for every update.
export const VERSION = '3.1.0';
export const CHANGES = [
  { v: '3.1.0', date: '2026-11-27', items: ['📰 This "What\'s New" window!', '🔄 Auto-updates: the game now updates itself when you open it.', '🐞 Fixed 9 bugs found by the bug-hunter (money exploits, timers, fix-it puzzles).'] },
  { v: '3.0.0', date: '2026-11-27', items: ['📋 Job board with random clients', '📅 Daily challenge', '🏢 Business: hire workers, earn while away', '🏡 My House (saved) with typhoons & lightning', '🕵️ Fix-it puzzles + 👮 Inspector exams', '🔥 Streak bonus, 🎨 tool colors & van paint', '🏆 24 achievements, 🧠 40-question quiz'] },
  { v: '2.0.0', date: '2026-11-27', items: ['🚶 Walk inside the house (first-person)', '🧰 Tool shop and money from jobs', '🏠 More realistic house'] },
  { v: '1.0.0', date: '2026-11-27', items: ['⚡ First release: 10 levels, solar, batteries, explosions'] },
];
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
export function newSince(seen) { return seen ? CHANGES.filter(c => cmp(c.v, seen) > 0) : CHANGES.slice(0, 1); }
