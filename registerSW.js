if ('serviceWorker' in navigator && location.protocol !== 'file:' && !document.getElementById('vite-plugin-pwa:register-dev-sw')) {
  (function () {
    var hadController = !!navigator.serviceWorker.controller;
    var reloadTriggered = false;
    var checkTimer = 0;
    var updateInFlight = false;
    var lastCheckAt = 0;
    var MIN_CHECK_INTERVAL_MS = 30000;
    var PERIODIC_CHECK_MS = 600000;

    function safeCheckUpdate(reg, force) {
      if (!reg || typeof reg.update !== 'function' || updateInFlight) return;
      if (navigator.onLine === false) return;
      var now = Date.now();
      if (!force && now - lastCheckAt < MIN_CHECK_INTERVAL_MS) return;
      updateInFlight = true;
      lastCheckAt = now;
      try {
        Promise.resolve(reg.update())
          .catch(function () {})
          .finally(function () { updateInFlight = false; });
      } catch (e) {
        updateInFlight = false;
      }
    }

    function isVersionAutoUpdateEnabled() {
      var localCfg = window.CVN_VERSION_CONFIG;
      if (!localCfg || typeof localCfg !== 'object' || String(localCfg.mode || 'on').trim().toLowerCase() === 'off') {
        return Promise.resolve(false);
      }
      var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      var timerId = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 4000) : 0;
      try {
        var verUrl = new URL('./version.json', location.href);
        verUrl.searchParams.set('t', String(Date.now()));
        var opts = { cache: 'no-store', credentials: 'same-origin' };
        if (ctrl) opts.signal = ctrl.signal;
        return fetch(verUrl.href, opts)
          .then(function (r) { return r && r.ok ? r.json() : null; })
          .then(function (cfg) {
            if (cfg && String(cfg.mode || 'on').trim().toLowerCase() === 'off') return false;
            return true;
          })
          .catch(function () { return true; })
          .finally(function () { if (timerId) clearTimeout(timerId); });
      } catch (e) {
        if (timerId) clearTimeout(timerId);
        return Promise.resolve(true);
      }
    }

    function forceReloadClean() {
      if (reloadTriggered) return;
      isVersionAutoUpdateEnabled().then(function (enabled) {
        if (!enabled || reloadTriggered) return;
        try {
          var lastAt = parseInt(sessionStorage.getItem('cvn_sw_reloading_at') || '0', 10) || 0;
          if (Date.now() - lastAt < 12000) return;
          sessionStorage.setItem('cvn_sw_reloading_at', String(Date.now()));
          localStorage.removeItem('cvn_force_reauth_next');
        } catch (e) {}
        reloadTriggered = true;
        try {
          var u = new URL(location.href);
          if (u.searchParams.has('v')) {
            u.searchParams.delete('v');
            location.replace(u.href);
            return;
          }
        } catch (e) {}
        location.reload();
      });
    }

    var register = function () {
      navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then(function (reg) {
        if (reg.waiting && navigator.serviceWorker.controller) {
          try { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {}
        }
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', function () {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              isVersionAutoUpdateEnabled().then(function (enabled) {
                if (enabled) {
                  try { window.dispatchEvent(new CustomEvent('cvn:sw-update-ready')); } catch (e) {}
                }
                try { nw.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {}
              });
            }
          });
        });
        safeCheckUpdate(reg, true);
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState === 'visible') safeCheckUpdate(reg, false);
        });
        window.addEventListener('focus', function () { safeCheckUpdate(reg, false); }, { passive: true });
        window.addEventListener('online', function () { safeCheckUpdate(reg, true); }, { passive: true });
        checkTimer = setInterval(function () { safeCheckUpdate(reg, true); }, PERIODIC_CHECK_MS);
        window.addEventListener('pagehide', function () {
          if (checkTimer) { clearInterval(checkTimer); checkTimer = 0; }
        }, { once: true });
      }).catch(function () {});

      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController) { hadController = true; return; }
        forceReloadClean();
      });
    };

    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  })();
}
