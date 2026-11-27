// WattWise 3D launcher: checks GitHub Pages for a newer game, caches it, and opens it.
// If offline, it opens the last downloaded copy (or the copy that came with the .exe).
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const SITE = process.env.WW_SITE || 'https://qsapphire20.github.io/wattwise3d/';
const BUNDLED_HTML = path.join(__dirname, 'WattWise3D.html');
const BUNDLED_VER = (() => { try { return fs.readFileSync(path.join(__dirname, 'version.txt'), 'utf8').trim(); } catch (e) { return '0.0.0'; } })();

const cmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
const cacheDir = () => path.join(app.getPath('userData'), 'game');
const cachedVer = () => { try { return fs.readFileSync(path.join(cacheDir(), 'version.txt'), 'utf8').trim(); } catch (e) { return '0.0.0'; } };

async function getWithTimeout(url, ms) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url + '?t=' + Date.now(), { signal: ctl.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return r; }
  finally { clearTimeout(t); }
}

async function checkForUpdate(say) {
  try {
    say('Checking for updates…');
    const online = (await (await getWithTimeout(SITE + 'version.json', 6000)).json()).version;
    const have = cmp(cachedVer(), BUNDLED_VER) > 0 ? cachedVer() : BUNDLED_VER;
    if (cmp(online, have) <= 0) { say('Game is up to date ✔'); return; }
    say(`Downloading update v${online}…`);
    const html = await (await getWithTimeout(SITE + 'index.html', 60000)).text();
    if (html.length < 100000 || !html.includes('WattWise')) throw new Error('bad download');
    fs.mkdirSync(cacheDir(), { recursive: true });
    fs.writeFileSync(path.join(cacheDir(), 'index.html.tmp'), html);
    fs.renameSync(path.join(cacheDir(), 'index.html.tmp'), path.join(cacheDir(), 'index.html'));
    fs.writeFileSync(path.join(cacheDir(), 'version.txt'), online);
    say(`Updated to v${online} ✔`);
  } catch (e) { say('Offline — playing the saved version'); }
}

function gameFile() {
  const cached = path.join(cacheDir(), 'index.html');
  return fs.existsSync(cached) && cmp(cachedVer(), BUNDLED_VER) > 0 ? cached : BUNDLED_HTML;
}

const splash = msg => 'data:text/html;charset=utf-8,' + encodeURIComponent(`<html><body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0b1020;color:#e8eef7;font-family:Segoe UI,Arial">
<div style="font-size:54px">⚡</div><div style="font-size:30px;font-weight:700">WattWise 3D</div><div id="m" style="margin-top:14px;color:#9fb3d6">${msg}</div></body></html>`);

if (process.env.WW_TEST) module.exports = { checkForUpdate, gameFile }; else app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  const w = new BrowserWindow({ width: 1600, height: 900, title: 'WattWise 3D', backgroundColor: '#0b1020', autoHideMenuBar: true });
  w.maximize();
  await w.loadURL(splash('Starting…'));
  const say = m => w.webContents.executeJavaScript(`document.getElementById('m').textContent=${JSON.stringify(m)}`).catch(() => {});
  await checkForUpdate(say);
  await new Promise(r => setTimeout(r, 400));
  w.loadFile(gameFile());
});
app.on('window-all-closed', () => app.quit());
