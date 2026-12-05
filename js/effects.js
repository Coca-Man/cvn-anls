'use strict';
/* ==================================================================
   CVN SYSTEM — VISUAL EFFECTS & SMOOTH RESULT-AREA MOTION ENGINE
   (Không bắn pháo hoa khi tạo bộ số — hiệu ứng gọn, mượt trong khung kết quả)
   ================================================================== */

/* ═══ 1. OPTIONAL HEADER EASTER-EGG FIREWORKS (CHỈ KHI BẤM BÓNG TRÊN HEADER PC) ═══ */
const CVNFireworks = (() => {
  let canvas = null, ctx = null, raf = 0, lastTs = 0;
  let rockets = [], sparks = [], rings = [], glows = [];
  const DARK_PALETTE = ['#00f2fe', '#00ff66', '#ff007f', '#ffab00', '#a855f7', '#38bdf8', '#f43f5e', '#fde047', '#ffffff'];
  const WILLOW_PALETTE = ['#fde047', '#ffab00', '#fbbf24', '#fffbeb', '#f59e0b'];
  const LIGHT_PALETTE = ['#0284c7', '#059669', '#e11d48', '#d97706', '#7c3aed', '#0ea5e9', '#be123c', '#b45309', '#0f172a'];
  const prefersReducedMotion = () => Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const activePalette = () => (typeof getThemeMode === 'function' && getThemeMode() === 'light') ? LIGHT_PALETTE : DARK_PALETTE;
  const maxSparkCap = perfLow => (perfLow ? 160 : 520);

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
    const styles = ['chrysanthemum', 'doubleRing', 'willow'];
    const style = kind === 'auto' ? styles[Math.floor(Math.random() * styles.length)] : kind;
    if (glows.length < 14) {
      glows.push({ x, y, r: 10 * scale, maxR: (perfLow ? 80 : 130) * scale, alpha: isLight ? 0.32 : 0.48, color: style === 'willow' ? '#fde047' : color });
    }
    rings.push({ x, y, r: 4, maxR: (perfLow ? 64 : 118) * scale, alpha: 0.88, color: style === 'willow' ? '#fde047' : color, lw: 2 * scale });
    if (style === 'willow') {
      const count = Math.min(cap - sparks.length, Math.round((perfLow ? 22 : 52) * scale));
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i / count) + (Math.random() - 0.5) * 0.14;
        const spd = (2.0 + Math.random() * 4.0) * scale;
        const c = isLight ? '#b45309' : WILLOW_PALETTE[i % WILLOW_PALETTE.length];
        pushSpark({ x, y, px: x, py: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 0.5, life: 0, maxLife: 1.25 + Math.random() * 0.55, size: 1.6 + Math.random() * 1.4, drag: 0.952, grav: 0.09, color: c, twinkle: true }, cap);
      }
      return;
    }
    if (style === 'doubleRing') {
      const outerN = Math.min(cap - sparks.length, Math.round((perfLow ? 20 : 40) * scale));
      const innerC = pal[(Math.max(0, pal.indexOf(color)) + 3) % pal.length];
      for (let i = 0; i < outerN; i++) {
        const ang = (Math.PI * 2 * i / outerN) + (Math.random() - 0.5) * 0.05;
        const spd = (4.1 + Math.random() * 0.6) * scale;
        pushSpark({ x, y, px: x, py: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 0, maxLife: 0.95 + Math.random() * 0.3, size: 1.7 + Math.random() * 1.2, drag: 0.962, grav: 0.058, color, twinkle: i % 2 === 0 }, cap);
      }
      const innerN = Math.min(cap - sparks.length, Math.round((perfLow ? 10 : 22) * scale));
      for (let i = 0; i < innerN; i++) {
        const ang = (Math.PI * 2 * i / innerN) + 0.16;
        const spd = (2.2 + Math.random() * 0.45) * scale;
        pushSpark({ x, y, px: x, py: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 0, maxLife: 0.8 + Math.random() * 0.25, size: 1.4 + Math.random(), drag: 0.96, grav: 0.055, color: innerC, twinkle: true }, cap);
      }
      return;
    }
    const count = Math.min(Math.max(12, cap - sparks.length), Math.round((perfLow ? 24 : 58) * scale));
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i / count) + (Math.random() - 0.5) * 0.18;
      const spd = (2.0 + Math.random() * 4.8) * scale;
      const c = Math.random() < 0.2 ? (isLight ? pal[8] : '#ffffff') : (Math.random() < 0.24 ? pal[Math.floor(Math.random() * pal.length)] : color);
      pushSpark({ x, y, px: x, py: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 0, maxLife: 0.9 + Math.random() * 0.6, size: 1.5 + Math.random() * 1.9, drag: 0.964, grav: 0.062, color: c, twinkle: Math.random() < 0.5 }, cap);
    }
  }

  function spawnRocket(delayMs, targetX, targetY, forcedColor = null, forcedScale = null, forcedKind = 'auto') {
    if (isMobileViewport()) return;
    const w = window.innerWidth || 1200, h = window.innerHeight || 800;
    const tx = Number.isFinite(targetX) ? targetX : (w * (0.14 + Math.random() * 0.72));
    const ty = Number.isFinite(targetY) ? targetY : (h * (0.14 + Math.random() * 0.32));
    const sx = tx + (Math.random() - 0.5) * 110;
    const sy = h + 14;
    const pal = activePalette();
    const color = forcedColor || pal[Math.floor(Math.random() * pal.length)];
    rockets.push({ x: sx, y: sy, px: sx, py: sy, sx, sy, tx, ty, color, scale: forcedScale || (0.9 + Math.random() * 0.35), kind: forcedKind, delay: Math.max(0, delayMs), duration: 420 + Math.random() * 200, elapsed: 0 });
  }

  function tick(ts) {
    if (isMobileViewport() || !canvas || !ctx) { teardown(); return; }
    if (!lastTs) lastTs = ts;
    const dtMs = Math.min(40, Math.max(8, ts - lastTs));
    const dt = dtMs / 16.67;
    lastTs = ts;
    const w = window.innerWidth || 1200, h = window.innerHeight || 800;
    const isLight = typeof getThemeMode === 'function' && getThemeMode() === 'light';
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = isLight ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.19)';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';

    for (let i = glows.length - 1; i >= 0; i--) {
      const gl = glows[i];
      gl.r += (gl.maxR - gl.r) * 0.18 * dt;
      gl.alpha -= 0.045 * dt;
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
      ctx.strokeStyle = rk.color; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(rk.px, rk.py); ctx.lineTo(rk.x, rk.y); ctx.stroke();
      if (t >= 1) { burst(rk.x, rk.y, rk.color, rk.scale, rk.kind); rockets.splice(i, 1); }
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.r += (rg.maxR - rg.r) * 0.16 * dt;
      rg.alpha -= 0.034 * dt;
      if (rg.alpha <= 0.02) { rings.splice(i, 1); continue; }
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = Math.max(0, rg.alpha * 0.58);
      ctx.lineWidth = rg.lw || 1.5;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dtMs / 1000;
      if (sp.life >= sp.maxLife) { sparks.splice(i, 1); continue; }
      sp.px = sp.x; sp.py = sp.y;
      const drag = Math.pow(sp.drag || 0.964, dt);
      sp.vx *= drag;
      sp.vy = sp.vy * drag + (sp.grav || 0.062) * dt;
      sp.x += sp.vx * dt; sp.y += sp.vy * dt;
      const p = 1 - sp.life / sp.maxLife;
      const flicker = sp.twinkle ? (0.5 + 0.5 * Math.abs(Math.sin(sp.life * 28))) : 1;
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
    burst(ox, oy, pal[Math.floor(Math.random() * pal.length)], 1.0, 'doubleRing');
    const total = perfLow ? 3 : 6;
    for (let i = 0; i < total; i++) {
      spawnRocket(100 + i * 190, w * (0.18 + (i / Math.max(1, total - 1)) * 0.64), h * (0.16 + Math.random() * 0.22));
    }
    if (!raf) { lastTs = 0; raf = requestAnimationFrame(tick); }
  }

  /* Giữ hàm tương thích nhưng vô hiệu hoá pháo hoa khi tạo bộ số theo yêu cầu */
  function celebrateCompact() {}

  return { launch, celebrateCompact, teardown };
})();

if (typeof Actions !== 'undefined') {
  Actions['header-fireworks'] = function (el, evt) {
    if ((typeof isTouchMobile === 'function' && isTouchMobile()) || window.innerWidth <= 900) return;
    if (typeof Utils !== 'undefined' && Utils.haptic) Utils.haptic([12, 18, 14], el);
    if (el) {
      el.classList.remove('is-firing');
      void el.offsetWidth;
      el.classList.add('is-firing');
      setTimeout(() => el.classList.remove('is-firing'), 650);
    }
    const rect = el?.getBoundingClientRect?.();
    const ox = evt?.clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth * 0.5);
    const oy = rect ? Math.max(85, rect.bottom + 36) : window.innerHeight * 0.2;
    CVNFireworks.launch(ox, oy);
  };
}

/* ═══ 2. SMOOTH RESULT-AREA NUMBER GENERATION & TACTILE FEEDBACK ═══ */
const CVNEffects = (() => {
  let _bannerTimer = 0;
  let _boxGlowTimer = 0;
  const _activeRollRafs = new Set();

  const reducedMotion = () => document.documentElement.classList.contains('perf')
    || Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const RIPPLE_SELECTOR = [
    '.btn-login', '.btn-vertical-predict', '.btn-vertical-compose',
    '.btn-export-premium', '.btn-clear-premium', '.tab-btn',
    '.btn-top-action', '.hub-tab-btn', '.mobile-quick-nav button'
  ].join(',');

  function cancelActiveRolls() {
    _activeRollRafs.forEach(cancelFn => { try { cancelFn(); } catch {} });
    _activeRollRafs.clear();
  }

  function spawnRipple(target, evt) {
    if (reducedMotion() || !target || target.disabled) return;
    if (target.dataset && target.dataset.noRipple === '1') return;
    const rect = target.getBoundingClientRect();
    if (!rect || rect.width < 16 || rect.height < 16) return;
    const cs = getComputedStyle(target);
    if (cs.position === 'static') target.style.position = 'relative';
    if (cs.overflow === 'visible') target.classList.add('cvn-ripple-host');

    const size = Math.max(rect.width, rect.height) * 1.65;
    const x = (evt && Number.isFinite(evt.clientX) ? (evt.clientX - rect.left) : rect.width / 2) - size / 2;
    const y = (evt && Number.isFinite(evt.clientY) ? (evt.clientY - rect.top) : rect.height / 2) - size / 2;

    const old = target.querySelectorAll(':scope > .cvn-ripple-wave');
    if (old.length > 1) old[0].remove();

    const wave = document.createElement('span');
    wave.className = 'cvn-ripple-wave';
    wave.style.width = `${size.toFixed(0)}px`;
    wave.style.height = `${size.toFixed(0)}px`;
    wave.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(0.18)`;
    target.appendChild(wave);
    requestAnimationFrame(() => wave.classList.add('is-expanding'));
    const clean = () => { if (wave.parentNode) wave.parentNode.removeChild(wave); };
    wave.addEventListener('animationend', clean, { once: true });
    setTimeout(clean, 480);
  }

  function emit(name, detail) {
    try { window.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch {}
  }

  function getMaxRangeForBall(ball) {
    const isSpec = ball.classList.contains('spec') || ball.dataset.spec === '1';
    try {
      const t = typeof CVN !== 'undefined' ? CVN.currentType : 'lotto';
      const cfg = typeof CVN !== 'undefined' ? CVN.GAMES?.[t] : null;
      if (isSpec) return cfg?.specSeparate ? (cfg.specRange || 12) : (cfg?.range || 55);
      return cfg?.range || 45;
    } catch {
      return isSpec ? 12 : 45;
    }
  }

  /**
   * Hiệu ứng quay số slot mượt & hạ cánh nhịp nhàng (cascade settle)
   * Chỉ hoạt động bên trong vùng hiển thị kết quả, giữ nguyên giá trị thật cuối cùng.
   */
  function animateBallsCascade(container, opts = {}) {
    if (!container || reducedMotion()) return;
    const {
      rowStaggerMs = 42,
      ballStaggerMs = 34,
      rollDurationMs = 260,
      maxAnimatedRows = 18
    } = opts;

    const rows = Array.from(container.matches('.predict-row') ? [container] : container.querySelectorAll('.predict-row'));
    if (!rows.length) return;

    const startNow = performance.now();
    const tasks = [];

    rows.slice(0, maxAnimatedRows).forEach((row, rIdx) => {
      const balls = Array.from(row.querySelectorAll('.ball-predict'));
      if (!balls.length) return;
      row.classList.remove('is-just-created', 'is-sheen-active');
      row.style.setProperty('--row-delay', `${Math.min(rIdx, 10) * rowStaggerMs}ms`);
      void row.offsetWidth;
      row.classList.add('is-just-created');

      const rowBaseDelay = Math.min(rIdx, 8) * rowStaggerMs;
      balls.forEach((ball, bIdx) => {
        const finalText = (ball.dataset.finalVal || ball.textContent || '').trim();
        if (!/^\d{1,2}$/.test(finalText)) return;
        ball.dataset.finalVal = finalText;
        const maxN = getMaxRangeForBall(ball);
        const ballDelay = rowBaseDelay + bIdx * ballStaggerMs;
        const settleAt = startNow + ballDelay + rollDurationMs;
        ball.classList.remove('is-revealed', 'is-rolling');
        ball.classList.add('is-rolling');
        ball.style.setProperty('--ball-delay', `${ballDelay}ms`);
        tasks.push({
          ball,
          finalText,
          maxN,
          startAt: startNow + ballDelay,
          settleAt,
          lastSwap: 0,
          done: false
        });
      });

      const lastBallDoneMs = rowBaseDelay + balls.length * ballStaggerMs + rollDurationMs;
      setTimeout(() => {
        if (!row.isConnected) return;
        row.classList.add('is-sheen-active');
        setTimeout(() => {
          if (row.isConnected) row.classList.remove('is-just-created', 'is-sheen-active');
        }, 680);
      }, Math.max(120, lastBallDoneMs - 60));
    });

    if (!tasks.length) return;

    let rafId = 0;
    let stopped = false;

    const finishAll = () => {
      if (stopped) return;
      stopped = true;
      if (rafId) cancelAnimationFrame(rafId);
      tasks.forEach(tk => {
        if (!tk.ball.isConnected) return;
        tk.ball.textContent = tk.finalText;
        delete tk.ball.dataset.finalVal;
        tk.ball.classList.remove('is-rolling');
        tk.ball.classList.add('is-revealed');
      });
      _activeRollRafs.delete(finishAll);
    };
    _activeRollRafs.add(finishAll);

    const step = (ts) => {
      if (stopped) return;
      let remaining = 0;
      for (let i = 0; i < tasks.length; i++) {
        const tk = tasks[i];
        if (tk.done) continue;
        if (!tk.ball.isConnected) { tk.done = true; continue; }
        if (ts >= tk.settleAt) {
          tk.ball.textContent = tk.finalText;
          delete tk.ball.dataset.finalVal;
          tk.ball.classList.remove('is-rolling');
          tk.ball.classList.add('is-revealed');
          const refBall = tk.ball;
          setTimeout(() => { if (refBall.isConnected) refBall.classList.remove('is-revealed'); }, 460);
          tk.done = true;
          continue;
        }
        remaining++;
        if (ts >= tk.startAt) {
          const progress = (ts - tk.startAt) / Math.max(1, tk.settleAt - tk.startAt);
          const interval = 38 + progress * 58;
          if (ts - tk.lastSwap >= interval) {
            tk.lastSwap = ts;
            const n = 1 + Math.floor(Math.random() * tk.maxN);
            tk.ball.textContent = n < 10 ? ('0' + n) : String(n);
          }
        }
      }
      if (remaining > 0) rafId = requestAnimationFrame(step);
      else finishAll();
    };
    rafId = requestAnimationFrame(step);
  }

  function pulsePredictionSuccess(box, meta = {}) {
    if (!box) return;
    const { validCount = 0, ticketsCount = 1, gameName = '' } = meta;
    emit('cvn:predict-success', meta);

    if (reducedMotion()) return;
    cancelActiveRolls();

    box.classList.remove('is-result-pulsing');
    void box.offsetWidth;
    box.classList.add('is-result-pulsing');
    if (_boxGlowTimer) clearTimeout(_boxGlowTimer);
    _boxGlowTimer = setTimeout(() => {
      if (box.isConnected) box.classList.remove('is-result-pulsing');
    }, 950);

    const oldBanner = box.querySelector('.predict-success-banner');
    if (oldBanner) oldBanner.remove();
    const banner = document.createElement('div');
    banner.className = 'predict-success-banner';
    banner.setAttribute('role', 'status');
    banner.innerHTML = `<span class="psb-icon" aria-hidden="true">✦</span><span class="psb-copy"><b>Đã tạo ${validCount} dãy số</b> <small>${ticketsCount} bộ${gameName ? ' · ' + escapeHtml(gameName) : ''}</small></span><span class="psb-progress" aria-hidden="true"></span>`;
    box.prepend(banner);
    if (_bannerTimer) clearTimeout(_bannerTimer);
    _bannerTimer = setTimeout(() => {
      if (!banner.isConnected) return;
      banner.classList.add('is-fading');
      setTimeout(() => { if (banner.isConnected) banner.remove(); }, 300);
    }, 3200);

    const groups = box.querySelectorAll('.predict-ticket-group');
    groups.forEach((g, idx) => {
      g.classList.remove('is-just-created');
      void g.offsetWidth;
      g.style.setProperty('--stagger', `${Math.min(idx, 5) * 55}ms`);
      g.classList.add('is-just-created');
      setTimeout(() => { if (g.isConnected) g.classList.remove('is-just-created'); }, 880);
    });

    const isMany = validCount > 12;
    animateBallsCascade(box, {
      rowStaggerMs: isMany ? 24 : 40,
      ballStaggerMs: isMany ? 22 : 34,
      rollDurationMs: isMany ? 180 : 250,
      maxAnimatedRows: 24
    });
  }

  function pulseRowRegen(index, label) {
    emit('cvn:predict-regen', { index, label });
    if (reducedMotion()) return;
    const row = document.getElementById(`predictRow_${index}`);
    if (!row) return;
    animateBallsCascade(row, {
      rowStaggerMs: 0,
      ballStaggerMs: 36,
      rollDurationMs: 240,
      maxAnimatedRows: 1
    });
  }

  function animateRowDelete(index, onDone) {
    const row = document.getElementById(`predictRow_${index}`);
    emit('cvn:predict-delete', { kind: 'row', index });
    if (!row || reducedMotion()) { onDone(); return; }
    row.classList.add('is-deleting');
    setTimeout(onDone, 175);
  }

  function animateTicketDelete(ticketIdx, onDone) {
    const group = document.querySelector(`.predict-ticket-group[data-ticket="${ticketIdx}"]`);
    emit('cvn:predict-delete', { kind: 'ticket', ticketIdx });
    if (!group || reducedMotion()) { onDone(); return; }
    group.classList.add('is-deleting');
    setTimeout(onDone, 190);
  }

  function pulseReset() {
    cancelActiveRolls();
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
    animateBallsCascade,
    pulseReset,
    emit
  };
})();
