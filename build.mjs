import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020' });
const js = r.outputFiles[0].text.replace(/<\/script>/g, '<\\/script>');
const html = fs.readFileSync('src/index.html', 'utf8').replace('<script>/*BUNDLE*/</script>', () => '<script>' + js + '</script>');
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/WattWise3D.html', html);
const ver = fs.readFileSync('src/changelog.js', 'utf8').match(/VERSION = '([^']+)'/)[1];
fs.mkdirSync('site', { recursive: true }); fs.writeFileSync('site/index.html', html);
fs.writeFileSync('site/version.json', JSON.stringify({ version: ver, built: new Date().toISOString() }));
console.log('ok', (html.length / 1024).toFixed(0) + 'KB', 'v' + ver);
