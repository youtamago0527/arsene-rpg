import { cp, readFile, rename, writeFile } from 'node:fs/promises';
import './build-web.mjs';

// Pages serves the portal at / and the same-origin game at /play.
await rename('dist/index.html', 'dist/play.html');
await cp('web/portal', 'dist', { recursive: true });

const manifestPath = 'dist/manifest.webmanifest';
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
manifest.start_url = '/play';
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

const rankingUrl = process.env.ARSENE_WEB_RANKING_API;
if (rankingUrl) {
  const endpoint = new URL(rankingUrl);
  if (endpoint.protocol !== 'https:') throw new Error('Ranking endpoint requires HTTPS');
  const gamePage = 'dist/play.html';
  const settings = { enabled: true, apiUrl: endpoint.origin };
  const html = (await readFile(gamePage, 'utf8'))
    .replace('</head>', '<link rel="stylesheet" href="css/infinite-ranking.css?v=1"></head>')
    .replace('</body>', '<script>window.ARSENE_INFINITE_RANKING_CONFIG=' + JSON.stringify(settings) +
      '</script><script src="js/infinite_ranking.js?v=1"></script></body>');
  await writeFile(gamePage, html);
}
