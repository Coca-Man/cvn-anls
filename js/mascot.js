'use strict';
/* ==================================================================
   CVN SYSTEM — CLOVERBOT LUCKY COMPANION (100% CLIENT-SIDE UI)
   ================================================================== */

const CVNMascot = (() => {
  const POS_KEY = 'cvn_mascot_pos_v1';
  const DOCK_KEY = 'cvn_mascot_docked_v1';
  const IDLE_QUIPS = [
    '🍀 Cỏ 4 lá chúc bạn hôm nay soi ma trận cực mượt và gặp nhiều may mắn!',
    '🎯 Mẹo nhỏ: Bấm vào bóng số trên đầu trang PC để bắn pháo hoa ăn mừng nhé!',
    '📊 Tab Thống kê mới có biểu đồ Z-score, Đuôi 0–9 và Trượt 30K siêu trực quan đó!',
    '😄 Tớ chỉ là bé rô-bốt may mắn — không đoán bừa đâu, nhưng rất giỏi cổ vũ bạn!',
    '✨ Dùng Khóa số + Hàng chục vừa phải sẽ giúp bộ sinh trả dãy tự nhiên hơn!',
    '⚡ Nếu muốn lọc nhanh hơn trên máy yếu, bấm ✨ HIỆU ỨNG ở góc trên nhé!',
    '🌈 Mỗi dãy số là một tổ hợp xác suất đẹp — giữ tâm lý thoải mái là vui nhất!',
    '🔎 Rê chuột vào cột hoặc bấm vào bóng trên ma trận để xem liên kết lịch sử!'
  ];
  const LOGIN_QUIPS = [
    '🍀 Xin chào! Bé Clover chúc bạn một phiên phân tích thật may mắn!',
    '✨ Mọi tổ hợp đều rõ ràng hơn khi tâm trạng vui vẻ — đăng nhập thôi nào!',
    '🔐 Dữ liệu cá nhân (Sổ lưu, Cấu hình, Preset) luôn được giữ an toàn!'
  ];
  const LOCK_QUIPS = [
    '😴 Phiên đang nghỉ giải lao chút — nhập mật khẩu để tụi mình chạy tiếp nha!',
    '🛡️ Tớ đang giữ cửa an toàn cho dữ liệu của bạn đây!'
  ];

  let floatEl = null, floatBubble = null, floatTimer = 0, idleTimer = 0;
  let dragging = false, dragMoved = false, dragOffX = 0, dragOffY = 0;
  let currentX = 16, currentY = 80, followActive = false, docked = false;
  let loginQuipIdx = 0, lockQuipIdx = 0, idleQuipIdx = 0;

  const reduced = () => document.documentElement.classList.contains('perf')
    || Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function buildRobotSvg(variant = 'float') {
    const uid = variant + '_' + Math.random().toString(36).slice(2, 6);
    return `
      <svg class="clover-bot-svg" viewBox="0 0 84 88" width="100%" height="100%" aria-hidden="true">
        <defs>
          <linearGradient id="cbBody_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1e293b"/>
            <stop offset="100%" stop-color="#0f172a"/>
          </linearGradient>
          <linearGradient id="cbTrim_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#00f2fe"/>
            <stop offset="100%" stop-color="#22c55e"/>
          </linearGradient>
          <linearGradient id="cbLeaf_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#4ade80"/>
            <stop offset="100%" stop-color="#16a34a"/>
          </linearGradient>
        </defs>
        <g class="cb-antenna">
          <line x1="42" y1="26" x2="42" y2="13" stroke="url(#cbTrim_${uid})" stroke-width="2.6" stroke-linecap="round"/>
          <g class="cb-clover" transform="translate(42 10)">
            <circle cx="-3.6" cy="-2.8" r="3.6" fill="url(#cbLeaf_${uid})"/>
            <circle cx="3.6" cy="-2.8" r="3.6" fill="url(#cbLeaf_${uid})"/>
            <circle cx="-3.6" cy="2.8" r="3.6" fill="url(#cbLeaf_${uid})"/>
            <circle cx="3.6" cy="2.8" r="3.6" fill="url(#cbLeaf_${uid})"/>
            <circle cx="0" cy="0" r="1.9" fill="#fde047"/>
          </g>
        </g>
        <g class="cb-ear-l">
          <rect x="8" y="37" width="6" height="14" rx="3" fill="#00b8c4"/>
        </g>
        <g class="cb-ear-r">
          <rect x="70" y="37" width="6" height="14" rx="3" fill="#00b8c4"/>
        </g>
        <g class="cb-head">
          <rect x="14" y="25" width="56" height="38" rx="14" fill="url(#cbBody_${uid})" stroke="url(#cbTrim_${uid})" stroke-width="2.4"/>
          <rect x="20" y="31" width="44" height="26" rx="9" fill="#07101f" stroke="rgba(0,242,254,.35)" stroke-width="1"/>
          <g class="cb-eyes">
            <ellipse class="cb-eye cb-eye-l" cx="32" cy="42" rx="4.2" ry="4.6" fill="#00f2fe"/>
            <ellipse class="cb-eye cb-eye-r" cx="52" cy="42" rx="4.2" ry="4.6" fill="#00f2fe"/>
            <circle cx="33.4" cy="40.3" r="1.3" fill="#ffffff"/>
            <circle cx="53.4" cy="40.3" r="1.3" fill="#ffffff"/>
          </g>
          <path class="cb-mouth" d="M35 49.5 Q42 54.5 49 49.5" fill="none" stroke="#4ade80" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="25.5" cy="47.5" r="2.3" fill="rgba(255,107,179,.48)"/>
          <circle cx="58.5" cy="47.5" r="2.3" fill="rgba(255,107,179,.48)"/>
        </g>
        <g class="cb-torso">
          <rect x="24" y="64" width="36" height="17" rx="8" fill="url(#cbBody_${uid})" stroke="url(#cbTrim_${uid})" stroke-width="2"/>
          <circle cx="42" cy="72.5" r="4.8" fill="#fbbf24" stroke="#fffbeb" stroke-width="1"/>
          <text x="42" y="75.2" text-anchor="middle" font-size="6.8" font-weight="900" fill="#78350f">★</text>
        </g>
        <circle class="cb-sparkle s1" cx="71" cy="21" r="2.1" fill="#fde047"/>
        <circle class="cb-sparkle s2" cx="12" cy="24" r="1.7" fill="#00f2fe"/>
      </svg>`;
  }

  function escapeSafe(str) {
    return typeof escapeHtml === 'function' ? escapeHtml(str) : String(str ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function mountLoginSlots() {
    const loginSlot = document.getElementById('loginMascotSlot');
    if (loginSlot && !loginSlot.dataset.ready) {
      loginSlot.dataset.ready = '1';
      loginSlot.innerHTML = `
        <button type="button" class="mascot-inline-btn" data-mascot-role="login" title="Bấm để bé Clover gửi lời chúc may mắn!">
          <span class="mascot-inline-avatar">${buildRobotSvg('login')}</span>
          <span class="mascot-inline-bubble"><b class="mascot-name">CloverBot 🍀</b><span class="mascot-quip">${escapeSafe(LOGIN_QUIPS[0])}</span></span>
        </button>`;
      loginSlot.querySelector('.mascot-inline-btn')?.addEventListener('click', () => {
        loginQuipIdx = (loginQuipIdx + 1) % LOGIN_QUIPS.length;
        const q = loginSlot.querySelector('.mascot-quip');
        if (q) q.textContent = LOGIN_QUIPS[loginQuipIdx];
        loginSlot.classList.remove('is-bouncing');
        void loginSlot.offsetWidth;
        loginSlot.classList.add('is-bouncing');
        setTimeout(() => loginSlot.classList.remove('is-bouncing'), 550);
      });
    }
    const lockSlot = document.getElementById('lockMascotSlot');
    if (lockSlot && !lockSlot.dataset.ready) {
      lockSlot.dataset.ready = '1';
      lockSlot.innerHTML = `
        <button type="button" class="mascot-inline-btn is-compact" data-mascot-role="lock" title="Bấm để đánh thức CloverBot!">
          <span class="mascot-inline-avatar">${buildRobotSvg('lock')}</span>
          <span class="mascot-inline-bubble"><b class="mascot-name">CloverBot 🛡️</b><span class="mascot-quip">${escapeSafe(LOCK_QUIPS[0])}</span></span>
        </button>`;
      lockSlot.querySelector('.mascot-inline-btn')?.addEventListener('click', () => {
        lockQuipIdx = (lockQuipIdx + 1) % LOCK_QUIPS.length;
        const q = lockSlot.querySelector('.mascot-quip');
        if (q) q.textContent = LOCK_QUIPS[lockQuipIdx];
        lockSlot.classList.remove('is-bouncing');
        void lockSlot.offsetWidth;
        lockSlot.classList.add('is-bouncing');
        setTimeout(() => lockSlot.classList.remove('is-bouncing'), 550);
      });
    }
  }

  function clampPosition(x, y) {
    const pad = 10;
    const isMob = window.innerWidth <= 900;
    const w = docked ? 42 : (isMob ? 46 : 54);
    const h = docked ? 42 : (isMob ? 46 : 54);
    const maxX = Math.max(pad, window.innerWidth - w - pad);
    const maxY = Math.max(pad, window.innerHeight - h - (isMob ? 64 : 18));
    return {
      x: Math.max(pad, Math.min(maxX, Math.round(x))),
      y: Math.max(48, Math.min(maxY, Math.round(y)))
    };
  }

  function applyTransform(x, y, instant = false) {
    if (!floatEl) return;
    const clamped = clampPosition(x, y);
    if (instant || reduced()) {
      floatEl.classList.add('is-instant');
      floatEl.style.transform = `translate3d(${clamped.x}px, ${clamped.y}px, 0)`;
      requestAnimationFrame(() => floatEl && floatEl.classList.remove('is-instant'));
    } else {
      floatEl.style.transform = `translate3d(${clamped.x}px, ${clamped.y}px, 0)`;
    }
    const bubbleOnRight = clamped.x < window.innerWidth * 0.56;
    floatEl.classList.toggle('bubble-right', bubbleOnRight);
    floatEl.classList.toggle('bubble-left', !bubbleOnRight);
    return clamped;
  }

  function defaultHomePos() {
    const isMob = window.innerWidth <= 900;
    if (isMob) return { x: window.innerWidth - 60, y: window.innerHeight - 118 };
    return { x: window.innerWidth - 78, y: window.innerHeight - 86 };
  }

  function loadSavedPos() {
    try {
      const raw = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
      if (raw && Number.isFinite(raw.x) && Number.isFinite(raw.y)) {
        return clampPosition(raw.x, raw.y);
      }
    } catch {}
    return clampPosition(defaultHomePos().x, defaultHomePos().y);
  }

  function saveHomePos(x, y) {
    try { localStorage.setItem(POS_KEY, JSON.stringify({ x, y })); } catch {}
  }

  function setMood(mood = 'idle') {
    if (!floatEl) return;
    floatEl.dataset.mood = mood;
  }

  function say(text, mood = 'happy', durationMs = 4200) {
    if (!floatEl || !floatBubble || docked || !text) return;
    const msgEl = floatBubble.querySelector('.cvn-mascot-msg');
    if (msgEl) msgEl.textContent = text;
    setMood(mood);
    floatBubble.classList.add('is-visible');
    if (floatTimer) clearTimeout(floatTimer);
    floatTimer = setTimeout(() => {
      if (floatBubble) floatBubble.classList.remove('is-visible');
      setMood('idle');
    }, durationMs);
  }

  function glideNearRect(rect, mood = 'curious', quip = '') {
    if (!floatEl || docked || dragging || !rect) return;
    const isMob = window.innerWidth <= 900;
    if (isMob) {
      if (quip) say(quip, mood, 3200);
      else setMood(mood);
      return;
    }
    followActive = true;
    const size = 54;
    let tx = rect.right + 14;
    if (tx + size > window.innerWidth - 16) tx = rect.left - size - 14;
    if (tx < 12) tx = Math.min(window.innerWidth - size - 12, rect.right - size);
    const ty = Math.max(54, Math.min(window.innerHeight - size - 20, rect.top + Math.min(18, rect.height * 0.2)));
    applyTransform(tx, ty, false);
    if (quip) say(quip, mood, 3400);
    else setMood(mood);
  }

  function returnHome() {
    if (!floatEl) return;
    followActive = false;
    setMood('idle');
    applyTransform(currentX, currentY, false);
  }

  function setDock(isDocked) {
    docked = !!isDocked;
    try { localStorage.setItem(DOCK_KEY, docked ? '1' : '0'); } catch {}
    if (!floatEl) return;
    floatEl.classList.toggle('is-docked', docked);
    if (docked && floatBubble) floatBubble.classList.remove('is-visible');
    const toggleBtn = floatEl.querySelector('.cvn-mascot-dock');
    if (toggleBtn) {
      toggleBtn.textContent = docked ? '🍀' : '—';
      toggleBtn.title = docked ? 'Mở rộng CloverBot' : 'Thu gọn CloverBot';
    }
    applyTransform(currentX, currentY, true);
  }

  function isAppUnlocked() {
    const loginOvl = document.getElementById('loginOverlay');
    const lockOvl = document.getElementById('lockOverlay');
    const loginVisible = loginOvl && getComputedStyle(loginOvl).display !== 'none';
    const lockVisible = lockOvl && getComputedStyle(lockOvl).display !== 'none';
    return !loginVisible && !lockVisible;
  }

  function mountFloating() {
    if (document.getElementById('cvnFloatingMascot')) {
      floatEl = document.getElementById('cvnFloatingMascot');
      floatBubble = floatEl.querySelector('.cvn-mascot-speech');
      return;
    }
    try { docked = localStorage.getItem(DOCK_KEY) === '1'; } catch { docked = false; }
    const start = loadSavedPos();
    currentX = start.x; currentY = start.y;

    floatEl = document.createElement('div');
    floatEl.id = 'cvnFloatingMascot';
    floatEl.className = 'cvn-floating-mascot' + (docked ? ' is-docked' : '');
    floatEl.dataset.mood = 'idle';
    floatEl.setAttribute('aria-live', 'polite');
    floatEl.innerHTML = `
      <div class="cvn-mascot-speech" role="status"><span class="cvn-mascot-msg"></span></div>
      <div class="cvn-mascot-shell">
        <button type="button" class="cvn-mascot-avatar-btn" title="CloverBot may mắn — Bấm để trò chuyện hoặc kéo để di chuyển">${buildRobotSvg('float')}</button>
        <button type="button" class="cvn-mascot-dock" title="${docked ? 'Mở rộng CloverBot' : 'Thu gọn CloverBot'}" aria-label="Thu gọn hoặc mở CloverBot">${docked ? '🍀' : '—'}</button>
      </div>`;
    document.body.appendChild(floatEl);
    floatBubble = floatEl.querySelector('.cvn-mascot-speech');
    applyTransform(currentX, currentY, true);

    const avatarBtn = floatEl.querySelector('.cvn-mascot-avatar-btn');
    const dockBtn = floatEl.querySelector('.cvn-mascot-dock');

    dockBtn?.addEventListener('click', e => {
      e.stopPropagation();
      setDock(!docked);
      if (!docked) say('🍀 CloverBot quay lại rồi đây! Chúc bạn soi số vui vẻ!', 'happy', 3000);
    });

    avatarBtn?.addEventListener('pointerdown', e => {
      if (e.button && e.button !== 0) return;
      dragging = true; dragMoved = false;
      const m = new DOMMatrixReadOnly(getComputedStyle(floatEl).transform);
      const curX = Number.isFinite(m.m41) ? m.m41 : currentX;
      const curY = Number.isFinite(m.m42) ? m.m42 : currentY;
      dragOffX = e.clientX - curX;
      dragOffY = e.clientY - curY;
      floatEl.classList.add('is-dragging');
      try { avatarBtn.setPointerCapture(e.pointerId); } catch {}
    });

    avatarBtn?.addEventListener('pointermove', e => {
      if (!dragging) return;
      const nx = e.clientX - dragOffX;
      const ny = e.clientY - dragOffY;
      if (Math.hypot(nx - currentX, ny - currentY) > 5) dragMoved = true;
      const c = applyTransform(nx, ny, true);
      if (c) { currentX = c.x; currentY = c.y; }
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      floatEl?.classList.remove('is-dragging');
      if (dragMoved) {
        saveHomePos(currentX, currentY);
      } else if (docked) {
        setDock(false);
        say('🍀 Hi! Có chuyện gì thế? Chúc bạn thật nhiều may mắn nha!', 'happy', 3200);
      } else {
        idleQuipIdx = (idleQuipIdx + 1) % IDLE_QUIPS.length;
        say(IDLE_QUIPS[idleQuipIdx], 'happy', 4200);
      }
    };
    avatarBtn?.addEventListener('pointerup', endDrag);
    avatarBtn?.addEventListener('pointercancel', endDrag);
  }

  function wireEvents() {
    window.addEventListener('resize', () => {
      if (!floatEl) return;
      const c = applyTransform(currentX, currentY, true);
      if (c) { currentX = c.x; currentY = c.y; }
    }, { passive: true });

    window.addEventListener('cvn:tooltip-open', e => {
      if (!isAppUnlocked() || docked) return;
      const rect = e.detail?.tooltipRect || e.detail?.anchorRect;
      if (rect) glideNearRect(rect, 'curious');
    });

    window.addEventListener('cvn:tooltip-close', () => {
      if (followActive) returnHome();
    });

    window.addEventListener('cvn:notif-open', e => {
      if (!isAppUnlocked() || docked) return;
      const rect = e.detail?.rect;
      if (rect) glideNearRect(rect, 'curious', '🔔 Có thông báo mới kìa! Để tớ ngó cùng bạn nhé!');
    });

    window.addEventListener('cvn:notif-close', () => {
      if (followActive) returnHome();
    });

    window.addEventListener('cvn:toast', e => {
      if (!isAppUnlocked() || docked) return;
      const d = e.detail || {};
      if (d.type === 'error') setMood('alert');
      else if (d.type === 'success') setMood('happy');
      const box = document.getElementById('toastContainer');
      const rect = box?.getBoundingClientRect();
      if (rect && rect.height > 8 && window.innerWidth > 900 && !followActive) {
        const prevMood = d.type === 'error' ? 'alert' : 'happy';
        setMood(prevMood);
        setTimeout(() => { if (!followActive) setMood('idle'); }, 1800);
      }
    });

    window.addEventListener('cvn:predict-success', e => {
      if (!isAppUnlocked()) return;
      const cnt = e.detail?.validCount || 0;
      say(`🎉 Xong ${cnt} dãy cực mượt rồi! Chúc bộ số này rực rỡ nha!`, 'celebrate', 4800);
    });

    window.addEventListener('cvn:predict-regen', () => {
      if (!isAppUnlocked()) return;
      say('🔄 Đã đảo gió tạo lại hàng mới tinh khôi!', 'happy', 3000);
    });

    window.addEventListener('cvn:predict-delete', e => {
      if (!isAppUnlocked()) return;
      const msg = e.detail?.kind === 'ticket' ? '🗑️ Dọn sạch bộ cũ — nhường chỗ cho bộ số may mắn hơn!' : '✨ Đã xoá gọn 1 hàng rồi nhé!';
      say(msg, 'idle', 2600);
    });

    window.addEventListener('cvn:predict-reset', () => {
      if (!isAppUnlocked()) return;
      say('🧹 Làm mới bàn cờ xong xuôi — bắt đầu ván mới nào!', 'happy', 3000);
    });

    if (idleTimer) clearInterval(idleTimer);
    idleTimer = setInterval(() => {
      if (document.hidden || !isAppUnlocked() || docked || followActive || dragging) return;
      if (floatBubble && floatBubble.classList.contains('is-visible')) return;
      idleQuipIdx = (idleQuipIdx + 1) % IDLE_QUIPS.length;
      say(IDLE_QUIPS[idleQuipIdx], 'idle', 4200);
    }, 48000);
  }

  function cleanup() {
    if (idleTimer) { clearInterval(idleTimer); idleTimer = 0; }
    if (floatTimer) { clearTimeout(floatTimer); floatTimer = 0; }
    document.getElementById('cvnFloatingMascot')?.remove();
    ['loginMascotSlot', 'lockMascotSlot'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.innerHTML = ''; delete el.dataset.ready; }
    });
    floatEl = null; floatBubble = null;
  }

  function init() {
    mountLoginSlots();
    mountFloating();
    wireEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  return { init, say, setDock, cleanup, mountLoginSlots };
})();
