// Loaded exclusively by the Pages game, never by the native app or the portal.
(() => {
  'use strict';
  const mode = document.currentScript.dataset.mode;
  if (mode !== 'test' && !(mode === 'live' && location.hostname === 'arsene-rpg.pages.dev')) return;
  if (window.Capacitor?.isNativePlatform?.() || window.arseneWebBossAds?.enabled) return;

  const client = 'ca-pub-2798969445522147';
  let initialization;
  function adBreak(options) {
    (window.adsbygoogle ||= []).push(options);
  }
  const adConfig = adBreak;
  function ready() {
    if (initialization) return initialization;
    initialization = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      if (mode === 'test') script.dataset.adbreakTest = 'on';
      script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + client;
      const config = { preloadAdBreaks: 'on', onReady: resolve };
      script.onerror = () => {
        script.remove();
        const queue = window.adsbygoogle;
        const index = Array.isArray(queue) ? queue.indexOf(config) : -1;
        if (index >= 0) queue.splice(index, 1);
        initialization = undefined;
        reject(new Error('sdk-unavailable'));
      };
      adConfig(config);
      document.head.appendChild(script);
    });
    return initialization;
  }

  // This placement only runs at a completed battle, where auto-battle is already paused.
  function pauseResult(game) {
    const inert = [...document.querySelectorAll('#game, #result')].map(el => [el, el.inert]);
    inert.forEach(([el]) => { el.inert = true; });
    const audio = game.audio, music = audio?.music, ctx = audio?.ctx;
    const playing = music && !music.paused, muted = music?.muted;
    const source = music?.src, running = ctx?.state === 'running';
    if (music) { music.muted = true; music.pause(); }
    if (running) ctx.suspend().catch(() => {});
    return () => {
      inert.forEach(([el, wasInert]) => { el.inert = wasInert; });
      if (running) ctx.resume().catch(() => {});
      if (music) {
        music.muted = muted || audio.muted;
        if (playing && music.src === source && !audio.muted) music.play().catch(() => {});
      }
    };
  }

  function offer({ modal, watch, count, game, available, grant, finish }) {
    let phase = 'loading', viewed = false, showAd, resume, timer;
    function restore() { if (resume) { resume(); resume = null; } }
    function cancel() {
      phase = 'closed';
      clearTimeout(timer);
      restore();
      window.removeEventListener('pagehide', leavePage);
    }
    function end(reason) {
      if (phase === 'closed') return;
      cancel();
      finish(viewed, reason);
    }
    function leavePage() { end('declined'); }
    function timeout(ms) { clearTimeout(timer); timer = setTimeout(() => end('timeout'), ms); }

    count.textContent = '読込中';
    watch.textContent = '広告を見てボス素材を追加抽選';
    watch.disabled = true;
    window.addEventListener('pagehide', leavePage);
    modal.addEventListener('click', event => {
      if (event.target.closest('[data-q-close]')) { end('declined'); return; }
      if (!event.target.closest('[data-q-watch]') || phase !== 'ready' || !available()) return;
      phase = 'accepted';
      watch.disabled = true;
      timeout(15000);
      try { showAd(); } catch { end('display-error'); }
    });
    timeout(15000);
    ready().then(() => {
      if (phase !== 'loading') return;
      adBreak({
        type: 'reward', name: 'boss-rematch-material',
        beforeReward(showAdFn) {
          if (phase !== 'loading' || !available()) return;
          clearTimeout(timer);
          phase = 'ready';
          showAd = showAdFn;
          count.textContent = 'READY';
          watch.disabled = false;
        },
        beforeAd() {
          if (phase !== 'accepted') return;
          phase = 'playing';
          resume = pauseResult(game);
          modal.style.visibility = 'hidden';
          timeout(300000);
        },
        adDismissed() { if (phase === 'playing') phase = 'dismissed'; },
        adViewed() {
          if (phase !== 'playing' || !available()) return;
          phase = 'viewed';
          grant();
          viewed = true;
        },
        afterAd: restore,
        adBreakDone(info) { end(info?.breakStatus || 'unavailable'); }
      });
    }).catch(() => end('sdk-error'));
    return cancel;
  }
  function preload() {
    if (!window.arseneQOffer || window.arseneQOffer.hasAdSkip()) return;
    // Load inventory only. beforeReward still owns the prompt and the tap starts playback.
    ready().catch(() => {});
  }
  window.arseneWebBossAds = { enabled: true, preload, offer };
})();
