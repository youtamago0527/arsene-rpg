import { cp, readFile, rename, writeFile } from 'node:fs/promises';
import './build-web.mjs';

// Pages serves the portal at / and the same-origin game at /play.
await rename('dist/index.html', 'dist/play.html');
await cp('web/portal', 'dist', { recursive: true });

const manifestPath = 'dist/manifest.webmanifest';
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
manifest.start_url = '/play';
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

const h5Mode = process.env.ARSENE_H5_MODE ??
  (process.env.CF_PAGES_BRANCH === 'staging/h5-web-preview-1214' ? 'test' : 'off');
if (!['off', 'test', 'live'].includes(h5Mode)) throw new Error('Invalid ARSENE_H5_MODE');
const playPath = 'dist/play.html';
let play = await readFile(playPath, 'utf8');
const config = '<script>window.arseneWebBossAds={enabled:false}</script>';
const adapter = h5Mode === 'off' ? '' : '<script src="/h5-reward.js?v=3" data-mode="' + h5Mode + '"></script>';
play = play.replace('</head>', config + adapter + '</head>').replace(/(js\/q_offer\.js\?v=[^"]+)/, '$1-h5v1')
  .replace(/(js\/game\.js\?v=[^"]+)/, '$1-h5preload');
await writeFile(playPath, play);
if (adapter) await cp('web/h5-reward.js', 'dist/h5-reward.js');

if (h5Mode === 'test') {
  // A dedicated save and a deterministic drop allow physical-phone QA without a boss grind.
  const check = play.replace(/<script src="js\/start-flow\.js[^"]*"><\/script>/, '')
    .replace('</body>', '<script src="/h5-phone-preview.js?v=3"></script></body>');
  await writeFile('dist/h5-check.html', check);
  await cp('tests/h5-phone-preview.js', 'dist/h5-phone-preview.js');
}
