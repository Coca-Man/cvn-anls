'use strict';
/* ==================================================================
   CVN SYSTEM — VISUAL EFFECTS, PC FIREWORKS & TACTILE FEEDBACK
   ================================================================== */

/* ═══ 1. HEADER BALLS PAGE-WIDE FIREWORKS ENGINE (PC GRAND SHOW · MOBILE OFF) ═══ */
const CVNFireworks = (() => {
  let canvas = null, ctx = null, raf = 0, lastTs = 0;
  let rockets = [], sparks = [], rings = [], glows = [];
  const DARK_PALETTE = ['#00f2fe', '#00ff66', '#ff007f', '#ffab00', '#a855f7', '#38bdf8', '#f43f5e', '#fde047', '#ffffff'];
  const WILLOW_PALETTE = ['#fde047', '#ffab00', '#fbbf24', '#fffbeb', '#f59e0b'];
  const LIGHT_PALETTE = ['#0284c7', '#059669', '#e11d48', '#d97706', '#7c3aed', '#0ea5e9', '#be123c', '#b45309', '#0f172a'];
  const prefersReducedMotion = () => Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const activePalette = () => (typeof getThemeMode === 'function' && getThemeMode() === 'light') ? LIGHT_PALETTE : DARK_PALETTE;
  const maxSparkCap = perfLow => (perfLow ? 180 : 720);

  function isMobileViewport() {
    return (typeof isTouchMobile === 'function' && isTouchMobile()) || window.innerWidth <= 900;
  }

  function teardown() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    lastTs = 0; rockets.length = 0; sparks.length = 0; rings.length = 0; glows.length = 0;
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = null; ctx = null;
  }

  function ensureCanvas() {
    if (isMobileViewport()) { teardown(); return null; }
    if (canvas && canvas.isConnected) return canvas;
    canvas = document.getElementById('cvnFireworksCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'cvnFireworksCanvas';
      canvas.className = 'cvn-fireworks-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
    }
    ctx = canvas.getContext('2d');
    resize();
    return canvas;
  }

  function resize() {
    if (isMobileViewport()) { teardown(); return; }
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', () => { if (canvas && canvas.isConnected) resize(); }, { passive: true });

  function pushSpark(item, cap) {
    if (sparks.length < cap) sparks.push(item);
  }

  function burst(x, y, color, scale = 1, kind = 'auto') {
    if (isMobileViewport()) return;
    const perfLow = document.documentElement.classList.contains('perf');
    const isLight = typeof getThemeMode === 'function' && getThemeMode() === 'light';
    const pal = activePalette();
    const cap = maxSparkCap(perfLow);
    const styles = ['chrysanthemum', 'doubleRing', 'willow', 'crossette'];
    const style = kind === 'auto' ? styles[Math.floor(Math.random() * styles.length)] : kind;
    if (glows.length < 18) {
      glows.push({ x, y, r: 12 * scale, maxR: (perfLow ? 90 : 155) * scale, alpha: isLight ? 0.36 : 0.55, color: style === 'willow' ? '#fde047' : color });
    }
    rings.push({ x, y, r: 4, maxR: (perfLow ? 70 : 136) * scale, alpha: 0.95, color: style === 'willow' ? '#fde047' : color, lw: 2.2 * scale });
    if (!perfLow && scale >= 0.9) {
      rings.push({ x, y, r: 2, maxR: 72 * scale, alpha: 0.75, color: isLight ? '#0f172a' : '#ffffff', lw: 1.25 });
    }
    if (style === 'willow') {
      const count = Math.min(cap - sparks.length, Math.round((perfLow ? 26 : 66) * scale));
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i / count) + (Math.random() - 0.5) * 0.14;
        const spd = (2.1 + Math.random() * 4.4) * scale;
        const c = isLight ? '#b45309' : WILLOW_PALETTE[i % WILLOW_PALETTE.length];
        pushSpark({
          x, y, px: x, py: y,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 0.55,
          life: 0, maxLife: 1.4 + Math.random() * 0.65,
          size: 1.7 + Math.random() * 1.6,
          drag: 0.952, grav: 0.092,
          color: c, twinkle: true, split: false
        }, cap);
      }
      return;
    }
    if (style === 'doubleRing') {
      const outerN = Math.min(cap - sparks.length, Math.round((perfLow ? 24 : 48) * scale));
      const innerC = pal[(Math.max(0, pal.indexOf(color)) + 3) % pal.length];
      for (let i = 0; i < outerN; i++) {
        const ang = (Math.PI * 2 * i / outerN) + (Math.random() - 0.5) * 0.05;
        const spd = (4.4 + Math.random() * 0.65) * scale;
        pushSpark({
          x, y, px: x, py: y,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          life: 0, maxLife: 1.05 + Math.random() * 0.35,
          size: 1.8 + Math.random() * 1.4,
          drag: 0.962, grav: 0.058,
          color, twinkle: i % 2 === 0, split: false
        }, cap);
      }
      const innerN = Math.min(cap - sparks.length, Math.round((perfLow ? 12 : 26) * scale));
      for (let i = 0; i < innerN; i++) {
        const ang = (Math.PI * 2 * i / innerN) + 0.16;
        const spd = (2.3 + Math.random() * 0.5) * scale;
        pushSpark({
          x, y, px: x, py: y,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          life: 0, maxLife: 0.85 + Math.random() * 0.3,
          size: 1.5 + Math.random() * 1.1,
          drag: 0.96, grav: 0.055,
          color: innerC, twinkle: true, split: false
        }, cap);
      }
      return;
    }
    const count = Math.min(Math.max(14, cap - sparks.length), Math.round((perfLow ? 30 : 74) * scale));
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i / count) + (Math.random() - 0.5) * 0.18;
      const spd = (2.1 + Math.random() * 5.4) * scale;
      const c = Math.random() < 0.2 ? (isLight ? pal[8] : '#ffffff') : (Math.random() < 0.25 ? pal[Math.floor(Math.random() * pal.length)] : color);
      pushSpark({
        x, y, px: x, py: y,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        life: 0, maxLife: 0.98 + Math.random() * 0.72,
        size: 1.55 + Math.random() * 2.15,
        drag: 0.964, grav: 0.062,
        color: c, twinkle: Math.random() < 0.52,
        split: (style === 'crossette') && !perfLow && sparks.length < cap - 45 && i % 4 === 0
      }, cap);
    }
  }

  function spawnRocket(delayMs, targetX, targetY, forcedColor = null, forcedScale = null, forcedKind = 'auto') {
    if (isMobileViewport()) return;
    const w = window.innerWidth || 1200, h = window.innerHeight || 800;
    const tx = Number.isFinite(targetX) ? targetX : (w * (0.08 + Math.random() * 0.84));
    const ty = Number.isFinite(targetY) ? targetY : (h * (0.12 + Math.random() * 0.38));
    const sx = tx + (Math.random() - 0.5) * 130;
    const sy = h + 14;
    const pal = activePalette();
    const color = forcedColor || pal[Math.floor(Math.random() * pal.length)];
    rockets.push({
      x: sx, y: sy, px: sx, py: sy, sx, sy, tx, ty, color,
      scale: forcedScale || (0.95 + Math.random() * 0.42),
      kind: forcedKind,
      delay: Math.max(0, delayMs), duration: 420 + Math.random() * 240, elapsed: 0
    });
  }

  function tick(ts) {
    if (isMobileViewport() || !canvas || !ctx) { teardown(); return; }
    if (!lastTs) lastTs = ts;
    const dtMs = Math.min(40, Math.max(8, ts - lastTs));
    const dt = dtMs / 16.67;
    lastTs = ts;
    const w = window.innerWidth || 1200, h = window.innerHeight || 800;
    const perfLow = document.documentElement.classList.contains('perf');
    const isLight = typeof getThemeMode === 'function' && getThemeMode() === 'light';
    const pal = activePalette();
    const cap = maxSparkCap(perfLow);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = isLight ? 'rgba(0,0,0,0.26)' : 'rgba(0,0,0,0.17)';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';

    for (let i = glows.length - 1; i >= 0; i--) {
      const gl = glows[i];
      gl.r += (gl.maxR - gl.r) * 0.18 * dt;
      gl.alpha -= 0.042 * dt;
      if (gl.alpha <= 0.015) { glows.splice(i, 1); continue; }
      const grad = ctx.createRadialGradient(gl.x, gl.y, 0, gl.x, gl.y, gl.r);
      grad.addColorStop(0, gl.color);
      grad.addColorStop(1, 'transparent');
      ctx.globalAlpha = Math.max(0, gl.alpha);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(gl.x, gl.y, gl.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (let i = rockets.length - 1; i >= 0; i--) {
      const rk = rockets[i];
      if (rk.delay > 0) { rk.delay -= dtMs; continue; }
      rk.elapsed += dtMs;
      const t = Math.min(1, rk.elapsed / rk.duration);
      const ease = 1 - Math.pow(1 - t, 2.35);
      rk.px = rk.x; rk.py = rk.y;
      rk.x = rk.sx + (rk.tx - rk.sx) * ease;
      rk.y = rk.sy + (rk.ty - rk.sy) * ease;
      ctx.strokeStyle = rk.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(rk.px, rk.py); ctx.lineTo(rk.x, rk.y); ctx.stroke();
      ctx.fillStyle = isLight ? '#0f172a' : '#ffffff';
      ctx.beginPath(); ctx.arc(rk.x, rk.y, 2.3, 0, Math.PI * 2); ctx.fill();
      if (!perfLow && Math.random() < 0.65 && sparks.length < cap - 30) {
        sparks.push({
          x: rk.x, y: rk.y, px: rk.x, py: rk.y,
          vx: (Math.random() - 0.5) * 0.7, vy: 1.1 + Math.random() * 1.2,
          life: 0, maxLife: 0.24, size: 1.1, drag: 0.92, grav: 0.04,
          color: isLight ? '#d97706' : '#fde68a', twinkle: false, split: false
        });
      }
      if (t >= 1) {
        burst(rk.x, rk.y, rk.color, rk.scale, rk.kind);
        rockets.splice(i, 1);
      }
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.r += (rg.maxR - rg.r) * 0.16 * dt;
      rg.alpha -= 0.03 * dt;
      if (rg.alpha <= 0.02) { rings.splice(i, 1); continue; }
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = Math.max(0, rg.alpha * 0.62);
      ctx.lineWidth = rg.lw || 1.5;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dtMs / 1000;
      if (sp.life >= sp.maxLife) {
        if (sp.split && sparks.length < cap - 8) {
          const subC = pal[Math.floor(Math.random() * pal.length)];
          for (let k = 0; k < 5; k++) {
            const a = Math.PI * 2 * k / 5 + Math.random() * 0.4;
            sparks.push({ x: sp.x, y: sp.y, px: sp.x, py: sp.y, vx: Math.cos(a) * 2.3, vy: Math.sin(a) * 2.3, life: 0, maxLife: 0.48, size: 1.5, drag: 0.95, grav: 0.06, color: subC, twinkle: true, split: false });
          }
        }
        sparks.splice(i, 1); continue;
      }
      sp.px = sp.x; sp.py = sp.y;
      const drag = Math.pow(sp.drag || 0.964, dt);
      sp.vx *= drag;
      sp.vy = sp.vy * drag + (sp.grav || 0.062) * dt;
      sp.x += sp.vx * dt; sp.y += sp.vy * dt;
      const p = 1 - sp.life / sp.maxLife;
      const flicker = sp.twinkle ? (0.48 + 0.52 * Math.abs(Math.sin(sp.life * 30))) : 1;
      ctx.globalAlpha = Math.max(0, p * flicker);
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = Math.max(0.75, sp.size * p);
      ctx.beginPath(); ctx.moveTo(sp.px, sp.py); ctx.lineTo(sp.x, sp.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (rockets.length || sparks.length || rings.length || glows.length) {
      raf = requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, w, h);
      teardown();
    }
  }

  function launch(originX, originY) {
    if (isMobileViewport() || prefersReducedMotion()) return;
    if (!ensureCanvas()) return;
    const w = window.innerWidth || 1200, h = window.innerHeight || 800;
    const perfLow = document.documentElement.classList.contains('perf');
    const pal = activePalette();
    const ox = Number.isFinite(originX) ? originX : w * 0.5;
    const oy = Number.isFinite(originY) ? originY : Math.max(95, h * 0.18);
    burst(ox, oy, pal[Math.floor(Math.random() * pal.length)], 1.08, 'doubleRing');
    if (perfLow) {
      for (let i = 0; i < 5; i++) spawnRocket(i * 170 + Math.random() * 90);
    } else {
      spawnRocket(60, w * 0.22, h * 0.24, pal[0], 1.15, 'chrysanthemum');
      spawnRocket(95, w * 0.78, h * 0.24, pal[2], 1.15, 'crossette');
      for (let i = 0; i < 4; i++) spawnRocket(280 + i * 165, w * (0.14 + i * 0.24), h * (0.15 + Math.random() * 0.25));
      spawnRocket(980, w * 0.5, h * 0.2, '#fde047', 1.35, 'willow');
      spawnRocket(1120, w * 0.3, h * 0.28, pal[4], 1.22, 'doubleRing');
      spawnRocket(1180, w * 0.7, h * 0.28, pal[1], 1.22, 'doubleRing');
      spawnRocket(1380, w * 0.5, h * 0.16, pal[3], 1.3, 'crossette');
    }
    if (!raf) { lastTs = 0; raf = requestAnimationFrame(tick); }
  }

  function celebrateCompact(originX, originY) {
    if (isMobileViewport() || prefersReducedMotion()) return;
    if (document.documentElement.classList.contains('perf')) return;
    if (!ensureCanvas()) return;
    const w = window.innerWidth || 1200, h = window.innerHeight || 800;
    const pal = activePalette();
    const ox = Number.isFinite(originX) ? originX : w * 0.24;
    const oy = Number.isFinite(originY) ? originY : h * 0.32;
    burst(ox, oy, pal[0], 0.85, 'doubleRing');
    spawnRocket(110, ox + 110, Math.max(90, oy - 70), pal[3], 0.9, 'willow');
    if (!raf) { lastTs = 0; raf = requestAnimationFrame(tick); }
  }

  return { launch, celebrateCompact, teardown };
})();

if (typeof Actions !== 'undefined') {
  Actions['header-fireworks'] = function (el, evt) {
    if ((typeof isTouchMobile === 'function' && isTouchMobile()) || window.innerWidth <= 900) return;
    if (typeof Utils !== 'undefined' && Utils.haptic) Utils.haptic([15, 24, 18], el);
    if (el) {
      el.classList.remove('is-firing');
      void el.offsetWidth;
      el.classList.add('is-firing');
      setTimeout(() => el.classList.remove('is-firing'), 700);
    }
    const rect = el?.getBoundingClientRect?.();
    const ox = evt?.clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth * 0.5);
    const oy = rect ? Math.max(85, rect.bottom + 36) : window.innerHeight * 0.2;
    CVNFireworks.launch(ox, oy);
  };
}

/* ═══ 2. TACTILE RIPPLE & INTERACTIVE MOTION ENGINE ═══ */
const CVNEffects = (() => {
  let _bannerTimer = 0;
  const reducedMotion = () => document.documentElement.classList.contains('perf')
    || Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const RIPPLE_SELECTOR = [
    'button', '.tab-btn', '.action-inline-btn', '.btn-mini-pill',
    '.btn-top-action', '.btn-export-premium', '.btn-clear-premium',
    '.btn-login', '.btn-vertical-predict', '.btn-vertical-compose',
    '.btn-vertical-reset', '.btn-vertical-sort', '.matrix-toggle-btn',
    '.stats-chart-num-chip', '.stats-chart-leg-pill', '.hist-pill-btn',
    '.mobile-quick-nav button', '.ball-predict', '.hub-tab-btn', '.hub-chip'
  ].join(',');

  function spawnRipple(target, evt) {
    if (reducedMotion() || !target || target.disabled) return;
    if (target.dataset && target.dataset.noRipple === '1') return;
    const rect = target.getBoundingClientRect();
    if (!rect || rect.width < 12 || rect.height < 12) return;
    const cs = getComputedStyle(target);
    if (cs.position === 'static') target.style.position = 'relative';
    if (cs.overflow === 'visible') target.classList.add('cvn-ripple-host');

    const size = Math.max(rect.width, rect.height) * 1.85;
    const x = (evt && Number.isFinite(evt.clientX) ? (evt.clientX - rect.left) : rect.width / 2) - size / 2;
    const y = (evt && Number.isFinite(evt.clientY) ? (evt.clientY - rect.top) : rect.height / 2) - size / 2;

    const old = target.querySelectorAll(':scope > .cvn-ripple-wave');
    if (old.length > 2) old[0].remove();

    const wave = document.createElement('span');
    wave.className = 'cvn-ripple-wave';
    wave.style.width = `${size.toFixed(0)}px`;
    wave.style.height = `${size.toFixed(0)}px`;
    wave.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(0.15)`;
    target.appendChild(wave);
    requestAnimationFrame(() => { wave.classList.add('is-expanding'); });
    const clean = () => { if (wave.parentNode) wave.parentNode.removeChild(wave); };
    wave.addEventListener('animationend', clean, { once: true });
    setTimeout(clean, 560);
  }

  function emit(name, detail) {
    try { window.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch {}
  }

  function pulsePredictionSuccess(box, meta = {}) {
    if (!box) return;
    const { validCount = 0, ticketsCount = 1, gameName = '', triggerEl = null } = meta;
    emit('cvn:predict-success', meta);

    if (!reducedMotion()) {
      const oldBanner = box.querySelector('.predict-success-banner');
      if (oldBanner) oldBanner.remove();
      const banner = document.createElement('div');
      banner.className = 'predict-success-banner';
      banner.setAttribute('role', 'status');
      banner.innerHTML = `<span class="psb-icon" aria-hidden="true">🎯</span><span class="psb-copy"><b>Tạo bộ số thành công!</b> <small>${validCount} dãy · ${ticketsCount} bộ${gameName ? ' (' + escapeHtml(gameName) + ')' : ''}</small></span><span class="psb-spark" aria-hidden="true">✦</span>`;
      box.prepend(banner);
      if (_bannerTimer) clearTimeout(_bannerTimer);
      _bannerTimer = setTimeout(() => {
        if (!banner.isConnected) return;
        banner.classList.add('is-fading');
        setTimeout(() => { if (banner.isConnected) banner.remove(); }, 340);
      }, 3600);

      const groups = box.querySelectorAll('.predict-ticket-group');
      groups.forEach((g, idx) => {
        g.classList.remove('is-just-created');
        void g.offsetWidth;
        g.style.setProperty('--stagger', `${Math.min(idx, 6) * 45}ms`);
        g.classList.add('is-just-created');
        setTimeout(() => g.classList.remove('is-just-created'), 950);
      });
    }

    if (triggerEl) {
      const rect = triggerEl.getBoundingClientRect();
      CVNFireworks.celebrateCompact(rect.left + rect.width * 0.5, Math.max(120, rect.top));
    }
  }

  function pulseRowRegen(index, label) {
    emit('cvn:predict-regen', { index, label });
    if (reducedMotion()) return;
    const row = document.getElementById(`predictRow_${index}`);
    if (!row) return;
    row.classList.remove('is-just-created');
    void row.offsetWidth;
    row.classList.add('is-just-created');
    setTimeout(() => row.classList.remove('is-just-created'), 760);
  }

  function animateRowDelete(index, onDone) {
    const row = document.getElementById(`predictRow_${index}`);
    emit('cvn:predict-delete', { kind: 'row', index });
    if (!row || reducedMotion()) { onDone(); return; }
    row.classList.add('is-deleting');
    setTimeout(onDone, 185);
  }

  function animateTicketDelete(ticketIdx, onDone) {
    const group = document.querySelector(`.predict-ticket-group[data-ticket="${ticketIdx}"]`);
    emit('cvn:predict-delete', { kind: 'ticket', ticketIdx });
    if (!group || reducedMotion()) { onDone(); return; }
    group.classList.add('is-deleting');
    setTimeout(onDone, 200);
  }

  function pulseReset() {
    emit('cvn:predict-reset', {});
  }

  document.addEventListener('pointerdown', e => {
    if (e.button && e.button !== 0) return;
    const target = e.target && e.target.closest ? e.target.closest(RIPPLE_SELECTOR) : null;
    if (target) spawnRipple(target, e);
  }, { passive: true });

  return {
    pulsePredictionSuccess,
    pulseRowRegen,
    animateRowDelete,
    animateTicketDelete,
    pulseReset,
    emit
  };
})();
