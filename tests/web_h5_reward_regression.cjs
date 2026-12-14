const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../web/h5-reward.js'), 'utf8');

function browser(mode = 'test', host = 'preview.example') {
  const scripts = [], listeners = new Map(), requests = [];
  const result = { inert: false }, field = { inert: true };
  const window = { arseneWebBossAds: { enabled: false },
    adsbygoogle: { push(options) { requests.push(options); if (options.onReady) options.onReady(); } },
    addEventListener(name, fn) { listeners.set(name, fn); },
    removeEventListener(name) { listeners.delete(name); }
  };
  const document = {
    currentScript: { dataset: { mode } }, createElement: () => ({ dataset: {} }),
    head: { appendChild(el) { scripts.push(el); } }, querySelectorAll: () => [field, result]
  };
  vm.runInNewContext(source, { window, document, location: { hostname: host }, setTimeout, clearTimeout });
  return { window, scripts, requests, listeners, result, field };
}
async function start(b) {
  let grants = 0, finishes = 0, shown = 0, click;
  const music = { paused: false, muted: false, src: 'a', pause() { this.paused = true; },
    async play() { this.paused = false; } };
  const ctx = { state: 'running', async suspend() { this.state = 'suspended'; }, async resume() { this.state = 'running'; } };
  const modal = { style: {}, addEventListener(_, handler) { click = handler; } };
  const watch = {}, count = {};
  const cancel = b.window.arseneWebBossAds.offer({ game: { audio: { music, ctx } }, modal, watch, count,
    available: () => true, grant: () => { grants++; }, finish: () => { finishes++; } });
  assert.equal(watch.disabled, true);
  await new Promise(resolve => setImmediate(resolve));
  const ad = b.requests.at(-1);
  assert.equal(ad.type, 'reward');
  function enter() {
    ad.beforeReward(() => { shown++; ad.beforeAd(); });
    assert.equal(shown, 0);
    assert.equal(watch.disabled, false);
    const event = { target: { closest: selector => selector === '[data-q-watch]' } };
    click(event); click(event);
    assert.equal(shown, 1);
    assert.equal(music.paused, true);
    assert.equal(ctx.state, 'suspended');
    assert.equal(b.result.inert, true);
  }
  return { enter, ad, cancel, music, ctx, grants: () => grants, finishes: () => finishes };
}
(async () => {
  assert.equal(browser('live').window.arseneWebBossAds.enabled, false);
  assert.equal(browser('off').window.arseneWebBossAds.enabled, false);
  const b = browser();
  assert.equal(b.scripts.length, 0);
  b.window.arseneQOffer = { hasAdSkip: () => true };
  b.window.arseneWebBossAds.preload();
  assert.equal(b.scripts.length, 0);
  b.window.arseneQOffer.hasAdSkip = () => false;
  b.window.arseneWebBossAds.preload(); b.window.arseneWebBossAds.preload();
  assert.equal(b.scripts.length, 1);
  assert.equal(b.requests.length, 1);
  assert.equal(b.requests[0].preloadAdBreaks, 'on');
  const win = await start(b); win.enter();
  win.ad.adViewed(); win.ad.adViewed(); win.ad.afterAd(); win.ad.adBreakDone({breakStatus:'viewed'});
  assert.equal(win.grants(), 1);
  assert.equal(win.finishes(), 1);
  assert.equal(win.music.paused, false); assert.equal(win.ctx.state, 'running');
  assert.equal(b.field.inert, true); assert.equal(b.result.inert, false);
  const dismiss = await start(b); dismiss.enter();
  dismiss.ad.adDismissed(); dismiss.ad.adViewed(); dismiss.ad.adBreakDone({breakStatus:'dismissed'});
  assert.equal(dismiss.grants(), 0); assert.equal(dismiss.music.paused, false);
  for (const reason of ['noAdPreloaded', 'error', 'viewed']) {
    const empty = await start(b); empty.ad.adBreakDone({breakStatus:reason}); empty.ad.adViewed();
    assert.equal(empty.grants(), 0); assert.equal(empty.finishes(), 1);
  }
  const oldPage = await start(b); oldPage.enter(); b.listeners.get('pagehide')();
  oldPage.ad.adViewed(); assert.equal(oldPage.grants(), 0);
  assert.equal(b.scripts.length, 1); assert.equal(b.scripts[0].dataset.adbreakTest, 'on');
  console.log('PASS H5 reward lifecycle, consent, audio/input restoration, stale callbacks and SDK isolation');
})().catch(error => { console.error(error); process.exitCode = 1; });
