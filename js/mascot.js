'use strict';
/* ==================================================================
   CVN SYSTEM — CLOVERBOT EXPRESSIVE AI COMPANION
   - Tích hợp Gemini AI qua /api/mascot-chat (khi chạy kèm server)
   - Dự phòng NLP thông minh chuẩn từng nút gợi ý (khi chạy tĩnh GitHub Pages)
   - 11 biểu cảm SVG sinh động, liếc mắt theo chuột & tương tác chủ động
   ================================================================== */

const CVNMascot = (() => {
  const POS_KEY = 'cvn_mascot_pos_v1';
  const DOCK_KEY = 'cvn_mascot_docked_v1';

  const LOGIN_QUIPS = [
    { text: 'Chào bạn! Clover đã sẵn sàng đồng hành cùng phiên phân tích hôm nay 🍀', mood: 'happy' },
    { text: 'Hít thở thật nhẹ, chọn chủ đề bạn thích rồi đăng nhập nhé ✨', mood: 'wink' },
    { text: 'Đăng nhập xong bấm vào tớ để chat AI bất cứ chuyện gì nha 🤖💬', mood: 'love' },
    { text: 'Sổ lưu, cấu hình và preset của bạn luôn được giữ an toàn 🔐', mood: 'curious' }
  ];
  const LOCK_QUIPS = [
    { text: 'Tớ đang trông cửa giúp bạn — nhập mật khẩu để quay lại nhé 🛡️', mood: 'wink' },
    { text: 'Nghỉ tay một chút cũng rất tốt! Khi nào sẵn sàng gọi tớ nha ☕', mood: 'comfort' },
    { text: 'Khò khò… à không, tớ vẫn đang canh gác rất nghiêm túc! 👀', mood: 'surprised' }
  ];
  const GENTLE_QUIPS = [
    { text: '💬 Cần hỏi gì cứ bấm vào tớ nhé — từ mẹo bộ sinh đến chuyện đời sống luôn!', mood: 'wink' },
    { text: '✨ Khóa 1–3 số tâm đắc giúp bộ sinh giữ phân phối tự nhiên và cực ít nghẽn.', mood: 'curious' },
    { text: '🔎 Trong Nhật ký bạn có thể gõ thẳng cặp số (VD: "05 12") để tìm tức thì đó!', mood: 'happy' },
    { text: '📊 Muốn soi tần suất hay Z-score? Mở 🧰 Tiện ích → Thống kê hoặc hỏi tớ nha!', mood: 'thinking' },
    { text: '🍀 Nghỉ mắt 20 giây nếu nhìn màn hình lâu nhé, giữ tinh thần thật thoải mái!', mood: 'love' }
  ];

  const JOKES = [
    '😄 Hai quả bóng số gặp nhau trong lồng quay. Bóng 07 hỏi: "Sao cậu run thế?" Bóng 13 đáp: "Suỵt, tớ mới vắng 25 kỳ, nghe nói ngoài kia mọi người đang soi Gap của tớ!"',
    '🤖 Hồi nhỏ tớ hỏi thầy giáo: "Xác suất để hôm nay con vui là bao nhiêu?" Thầy bảo: "Chỉ cần không tự áp lực và uống đủ nước thì là 100%!" 🍀',
    '😄 Tại sao robot như tớ lại đội cỏ 4 lá? Vì 3 lá là **Xác suất – Thống kê – Kỷ luật**, còn lá thứ 4 là… nụ cười của bạn đó! ✨',
    '🎲 Có người hỏi nhà toán học: "Làm sao để không bao giờ trượt?" Ông đáp: "Đừng quên lưu vé vào Sổ… còn chuyện quay thì để lồng cầu lo!" 😆',
    '☕ Tớ vừa thử tính xác suất pha cà phê ngon vào buổi sáng: 40% hạt ngon, 40% nước chuẩn, 20% do tâm trạng đang vui vẻ cùng Clover!'
  ];

  const DEFAULT_CHIPS = [
    { label: '📊 Tóm tắt đài đang xem', intent: 'status' },
    { label: '🎯 Mẹo khóa số & bộ sinh', intent: 'generator' },
    { label: '😄 Kể chuyện vui đi', intent: 'joke' },
    { label: '🍀 Gửi lời chúc may mắn', intent: 'wish' }
  ];

  let floatEl = null, floatBubble = null, chatEl = null;
  let floatTimer = 0, idleTimer = 0, typingTimer = 0, hoverTimer = 0;
  let dragging = false, dragMoved = false, dragOffX = 0, dragOffY = 0;
  let currentX = 16, currentY = 80, docked = false, chatOpen = false;
  let loginQuipIdx = 0, lockQuipIdx = 0, idleQuipIdx = 0, lastJokeIdx = -1;
  let isSending = false;
  let backendAvailable = null; // null = chưa kiểm tra, true = có server AI, false = static host
  let themeObserver = null, loginObserver = null;
  let eyeRaf = 0, lastPointerX = 0, lastPointerY = 0;
  let wasUnlocked = false, lockTipShown = false, lastGameKey = '';
  let lastTapAt = 0;

  const memory = {
    turns: [],
    lastTopic: '',
    lastEmotion: 'neutral',
    greeted: false,
    welcomedAfterLogin: false,
    predictStreak: 0
  };

  const reduced = () => document.documentElement.classList.contains('perf')
    || Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function escapeSafe(str) {
    return typeof escapeHtml === 'function'
      ? escapeHtml(str)
      : String(str ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  /* Format an toàn: escape HTML trước, rồi mới hỗ trợ **bold** và xuống dòng */
  function formatMessageHtml(str) {
    const safe = escapeSafe(str);
    return safe
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
  }

  function normText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function pickNextJoke() {
    let idx = Math.floor(Math.random() * JOKES.length);
    if (idx === lastJokeIdx) idx = (idx + 1) % JOKES.length;
    lastJokeIdx = idx;
    return JOKES[idx];
  }

  function getVnHour() {
    try {
      const h = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
      return parseInt(h, 10) || new Date().getHours();
    } catch {
      return new Date().getHours();
    }
  }

  function getTimeGreeting() {
    const h = getVnHour();
    if (h >= 5 && h < 11) return 'Chào buổi sáng';
    if (h >= 11 && h < 14) return 'Chào buổi trưa';
    if (h >= 14 && h < 18) return 'Chào buổi chiều';
    if (h >= 18 && h < 22) return 'Chào buổi tối';
    return 'Khuya rồi đó';
  }

  function getAppSnapshot() {
    const snap = {
      user: '',
      gameKey: 'lotto',
      gameName: 'Lotto 5/35',
      totalDraws: 0,
      latestDate: '',
      latestMain: '',
      latestSpec: '',
      predCount: 0,
      lockCount: 0,
      lockedNumbers: '',
      algo: 'algo4',
      ledgerCount: 0,
      theme: document.documentElement.dataset.theme || 'dark',
      vnHour: getVnHour()
    };
    try {
      if (typeof CVN !== 'undefined') {
        snap.user = CVN.user?.name || '';
        snap.gameKey = CVN.currentType || 'lotto';
        snap.gameName = CVN.GAMES?.[snap.gameKey]?.name || snap.gameKey;
        const rows = CVN.online?.[snap.gameKey] || [];
        snap.totalDraws = rows.length;
        if (rows[0]) {
          snap.latestDate = rows[0].date || '';
          snap.latestMain = (rows[0].main || []).join(' ');
          snap.latestSpec = rows[0].spec || '';
        }
        snap.predCount = (CVN.predictions || []).filter(Boolean).length;
      }
      const lockInputs = document.querySelectorAll('#mainLockGroup .lock-input, #specLockGroup .lock-input');
      const locked = [];
      lockInputs.forEach(i => {
        const v = (i.value || '').trim();
        if (v) locked.push(v);
      });
      snap.lockCount = locked.length;
      snap.lockedNumbers = locked.join(', ');
      const algoSel = document.getElementById('algoSelect');
      if (algoSel) snap.algo = algoSel.value || 'algo4';
      if (typeof Ledger !== 'undefined' && typeof Ledger.load === 'function') {
        snap.ledgerCount = (Ledger.load() || []).length;
      }
    } catch {}
    return snap;
  }

  function runAppAction(action) {
    if (!action || action === 'none') return '';
    try {
      if (action === 'switch_theme_dark' && typeof applyThemeMode === 'function') {
        applyThemeMode('dark', { applyDefaults: true, persist: true, rerender: true });
        return 'dark';
      }
      if (action === 'switch_theme_hybrid' && typeof applyThemeMode === 'function') {
        applyThemeMode('hybrid', { applyDefaults: true, persist: true, rerender: true });
        return 'hybrid';
      }
      if (action === 'switch_theme_light' && typeof applyThemeMode === 'function') {
        applyThemeMode('light', { applyDefaults: true, persist: true, rerender: true });
        return 'light';
      }
      if (action === 'open_stats') {
        const btn = document.getElementById('btnOpenStats') || document.querySelector('[data-action="stats"], #statsBtn');
        if (btn) btn.click();
      }
      if (action === 'open_history') {
        const el = document.getElementById('historyLogSection') || document.getElementById('ledgerModal') || document.getElementById('btnLedger');
        if (el?.click && el.tagName === 'BUTTON') el.click();
        else el?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      }
    } catch {}
    return '';
  }

  /**
   * High-craft expressive CloverBot SVG (11 moods)
   */
  function buildRobotSvg(variant = 'float') {
    const uid = variant + '_' + Math.random().toString(36).slice(2, 6);
    return `
      <svg class="clover-bot-svg" viewBox="0 0 92 94" width="100%" height="100%" aria-hidden="true">
        <defs>
          <linearGradient id="cbShellDark_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#28354f"/>
            <stop offset="60%" stop-color="#141c2e"/>
            <stop offset="100%" stop-color="#0a0f1d"/>
          </linearGradient>
          <linearGradient id="cbVisor_${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0b1528"/>
            <stop offset="100%" stop-color="#040812"/>
          </linearGradient>
          <linearGradient id="cbAccent_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#38bdf8"/>
            <stop offset="50%" stop-color="#00f2fe"/>
            <stop offset="100%" stop-color="#34d399"/>
          </linearGradient>
          <linearGradient id="cbLeaf_${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#6ee7b7"/>
            <stop offset="55%" stop-color="#22c55e"/>
            <stop offset="100%" stop-color="#15803d"/>
          </linearGradient>
          <radialGradient id="cbAura_${uid}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#00f2fe" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#00f2fe" stop-opacity="0"/>
          </radialGradient>
        </defs>

        <ellipse class="cb-shadow" cx="46" cy="87" rx="18" ry="4" fill="rgba(0,0,0,0.28)"/>
        <circle class="cb-aura" cx="46" cy="48" r="36" fill="url(#cbAura_${uid})"/>

        <!-- Antenna with 4-leaf clover -->
        <g class="cb-antenna">
          <path d="M46 27 L46 14" stroke="url(#cbAccent_${uid})" stroke-width="2.8" stroke-linecap="round"/>
          <g class="cb-clover" transform="translate(46 11)">
            <ellipse cx="-4.1" cy="-3.1" rx="3.9" ry="3.2" transform="rotate(-25 -4.1 -3.1)" fill="url(#cbLeaf_${uid})"/>
            <ellipse cx="4.1" cy="-3.1" rx="3.9" ry="3.2" transform="rotate(25 4.1 -3.1)" fill="url(#cbLeaf_${uid})"/>
            <ellipse cx="-4.1" cy="3.1" rx="3.9" ry="3.2" transform="rotate(25 -4.1 3.1)" fill="url(#cbLeaf_${uid})"/>
            <ellipse cx="4.1" cy="3.1" rx="3.9" ry="3.2" transform="rotate(-25 4.1 3.1)" fill="url(#cbLeaf_${uid})"/>
            <circle cx="0" cy="0" r="2.1" fill="#fde047"/>
          </g>
        </g>

        <!-- Side headphones / ears -->
        <g class="cb-ear-l">
          <rect x="9" y="38" width="7.5" height="17" rx="3.75" fill="#0ea5e9" stroke="rgba(255,255,255,0.35)" stroke-width="0.8"/>
          <rect x="11.2" y="42.5" width="2.5" height="8" rx="1.2" fill="#e0f2fe" opacity="0.8"/>
        </g>
        <g class="cb-ear-r">
          <rect x="75.5" y="38" width="7.5" height="17" rx="3.75" fill="#0ea5e9" stroke="rgba(255,255,255,0.35)" stroke-width="0.8"/>
          <rect x="78.3" y="42.5" width="2.5" height="8" rx="1.2" fill="#e0f2fe" opacity="0.8"/>
        </g>

        <!-- Head shell -->
        <g class="cb-head">
          <rect class="cb-head-plate" x="15.5" y="25.5" width="61" height="41" rx="17" fill="url(#cbShellDark_${uid})" stroke="url(#cbAccent_${uid})" stroke-width="2.4"/>
          <path d="M27 28.5 H65" stroke="rgba(255,255,255,0.32)" stroke-width="2" stroke-linecap="round"/>

          <!-- Glossy visor screen -->
          <rect x="21.5" y="31.5" width="49" height="29" rx="11.5" fill="url(#cbVisor_${uid})" stroke="rgba(56,189,248,0.45)" stroke-width="1.1"/>
          <path d="M26 36 C32 33, 41 33, 48 34.5" stroke="rgba(255,255,255,0.16)" stroke-width="2.4" stroke-linecap="round" fill="none"/>

          <!-- Eyes group (subtle cursor tracking) -->
          <g class="cb-eyes-group">
            <!-- Normal -->
            <g class="cb-eyes cb-eyes-normal">
              <ellipse class="cb-eye cb-eye-l" cx="35" cy="44" rx="4.8" ry="5.3" fill="#22d3ee"/>
              <ellipse class="cb-eye cb-eye-r" cx="57" cy="44" rx="4.8" ry="5.3" fill="#22d3ee"/>
              <circle cx="36.6" cy="42" r="1.7" fill="#ffffff"/>
              <circle cx="58.6" cy="42" r="1.7" fill="#ffffff"/>
              <circle cx="33.4" cy="46.2" r="0.85" fill="#bae6fd" opacity="0.85"/>
              <circle cx="55.4" cy="46.2" r="0.85" fill="#bae6fd" opacity="0.85"/>
            </g>
            <!-- Happy ^ ^ -->
            <g class="cb-eyes cb-eyes-happy">
              <path d="M29.8 45.2 Q35 38.5 40.2 45.2" fill="none" stroke="#34d399" stroke-width="3" stroke-linecap="round"/>
              <path d="M51.8 45.2 Q57 38.5 62.2 45.2" fill="none" stroke="#34d399" stroke-width="3" stroke-linecap="round"/>
            </g>
            <!-- Star eyes (celebrate) -->
            <g class="cb-eyes cb-eyes-star">
              <path d="M35 38.2 L36.6 42.1 L40.8 42.5 L37.6 45.2 L38.6 49.3 L35 47.1 L31.4 49.3 L32.4 45.2 L29.2 42.5 L33.4 42.1 Z" fill="#fde047"/>
              <path d="M57 38.2 L58.6 42.1 L62.8 42.5 L59.6 45.2 L60.6 49.3 L57 47.1 L53.4 49.3 L54.4 45.2 L51.2 42.5 L55.4 42.1 Z" fill="#fde047"/>
            </g>
            <!-- Heart eyes (love) -->
            <g class="cb-eyes cb-eyes-love">
              <path d="M35 48.2 C35 48.2 29.5 44.6 29.5 41.6 C29.5 39.8 31 38.6 32.6 38.6 C33.7 38.6 34.5 39.2 35 40.1 C35.5 39.2 36.3 38.6 37.4 38.6 C39 38.6 40.5 39.8 40.5 41.6 C40.5 44.6 35 48.2 35 48.2 Z" fill="#f472b6"/>
              <path d="M57 48.2 C57 48.2 51.5 44.6 51.5 41.6 C51.5 39.8 53 38.6 54.6 38.6 C55.7 38.6 56.5 39.2 57 40.1 C57.5 39.2 58.3 38.6 59.4 38.6 C61 38.6 62.5 39.8 62.5 41.6 C62.5 44.6 57 48.2 57 48.2 Z" fill="#f472b6"/>
            </g>
            <!-- Wink eye -->
            <g class="cb-eyes cb-eyes-wink">
              <ellipse cx="35" cy="44" rx="4.7" ry="5.2" fill="#22d3ee"/>
              <circle cx="36.6" cy="42" r="1.65" fill="#ffffff"/>
              <path d="M51.8 44.6 Q57 40.2 62.2 44.6" fill="none" stroke="#34d399" stroke-width="3" stroke-linecap="round"/>
            </g>
            <!-- Comfort / Sleepy -->
            <g class="cb-eyes cb-eyes-comfort">
              <path d="M30 43.5 Q35 47.6 40 43.5" fill="none" stroke="#f9a8d4" stroke-width="2.7" stroke-linecap="round"/>
              <path d="M52 43.5 Q57 47.6 62 43.5" fill="none" stroke="#f9a8d4" stroke-width="2.7" stroke-linecap="round"/>
            </g>
          </g>

          <!-- Mouth variants -->
          <path class="cb-mouth cb-mouth-smile" d="M38.5 52 Q46 57.5 53.5 52" fill="none" stroke="#34d399" stroke-width="2.35" stroke-linecap="round"/>
          <path class="cb-mouth cb-mouth-open" d="M37.8 50.8 Q46 59.5 54.2 50.8 Z" fill="#34d399" opacity="0.92"/>
          <path class="cb-mouth cb-mouth-o" d="M43 53.2 A3 2.7 0 1 0 49 53.2 A3 2.7 0 1 0 43 53.2" fill="none" stroke="#38bdf8" stroke-width="2.1"/>
          <path class="cb-mouth cb-mouth-soft" d="M40 53.4 Q46 51.1 52 53.4" fill="none" stroke="#f9a8d4" stroke-width="2.1" stroke-linecap="round"/>

          <!-- Rosy cheeks -->
          <ellipse class="cb-cheek" cx="27.5" cy="49.5" rx="3.1" ry="1.8" fill="rgba(244,114,182,0.55)"/>
          <ellipse class="cb-cheek" cx="64.5" cy="49.5" rx="3.1" ry="1.8" fill="rgba(244,114,182,0.55)"/>
        </g>

        <!-- Body & waving arms -->
        <g class="cb-torso">
          <rect class="cb-torso-plate" x="27" y="67.5" width="38" height="16.5" rx="8.2" fill="url(#cbShellDark_${uid})" stroke="url(#cbAccent_${uid})" stroke-width="2"/>
          <circle class="cb-arm-l" cx="22.5" cy="75" r="3.7" fill="#38bdf8" opacity="0.92"/>
          <circle class="cb-arm-r" cx="69.5" cy="75" r="3.7" fill="#38bdf8" opacity="0.92"/>
          <circle class="cb-core" cx="46" cy="75.7" r="4.9" fill="#fbbf24" stroke="#fffbeb" stroke-width="1"/>
          <path d="M46 72.5 L47.1 74.6 L49.4 74.9 L47.7 76.4 L48.1 78.7 L46 77.6 L43.9 78.7 L44.3 76.4 L42.6 74.9 L44.9 74.6 Z" fill="#78350f"/>
        </g>

        <!-- Floating sparkles & sleepy zZ -->
        <path class="cb-sparkle s1" d="M76 19 L77.2 21.8 L80 23 L77.2 24.2 L76 27 L74.8 24.2 L72 23 L74.8 21.8 Z" fill="#fde047"/>
        <circle class="cb-sparkle s2" cx="15" cy="24" r="1.9" fill="#38bdf8"/>
        <text class="cb-zzz" x="67" y="21" font-size="9" font-weight="900" fill="#a5b4fc" font-family="system-ui,sans-serif">zZ</text>
      </svg>`;
  }

  /* Chuẩn hóa chip sang dạng { label, intent } */
  function normalizeChips(chips) {
    if (!Array.isArray(chips) || !chips.length) return DEFAULT_CHIPS;
    return chips.slice(0, 4).map(c => {
      if (c && typeof c === 'object' && c.label) {
        return { label: String(c.label), intent: String(c.intent || '') };
      }
      const label = String(c || '').trim();
      return { label, intent: inferIntentFromText(label) };
    }).filter(c => c.label);
  }

  function inferIntentFromText(text) {
    const q = normText(text);
    if (/(chuyen vui|ke them|ke tiep|truyen cuoi|hai huoc|joke)/.test(q)) return 'joke';
    if (/(doi tong|diu mat|giao dien|theme|che do sang|che do toi|hoa tron)/.test(q)) return 'theme_soft';
    if (/(tom tat|dai dang xem|ky moi|ket qua moi|trang thai|bao nhieu ky)/.test(q)) return 'status';
    if (/(khoa so|bo sinh|ngau nhien|algo|bien 5k|qd ?30|hang chuc|phu so|cai dat)/.test(q)) return 'generator';
    if (/(lich su|nhat ky|tra cuu|tim kiem|bo loc|quan tri|admin|csv)/.test(q)) return 'history';
    if (/(loi chuc|chuc may man|gui loi chuc|co vu|dong vien)/.test(q)) return 'wish';
    if (/(hoi met|xui qua|buon|truot|chan|stress|cang thang|nan)/.test(q)) return 'comfort';
    if (/(chao clover|chao bot|xin chao)/.test(q)) return 'greeting';
    if (/(lag|cham|giat|loi|nghen|khong tao duoc|treo)/.test(q)) return 'troubleshoot';
    return '';
  }

  /* ═══ FALLBACK CLIENT-SIDE NLP ENGINE (CHUẨN XÁC 100% CHO STATIC HOST) ═══ */
  function generateLocalReply(userText, explicitIntent = '') {
    const q = normText(userText);
    const intent = explicitIntent || inferIntentFromText(userText);
    const snap = getAppSnapshot();
    const who = snap.user ? ` ${snap.user}` : '';

    if (intent === 'joke') {
      memory.lastTopic = 'joke';
      return {
        mood: 'wink',
        text: pickNextJoke(),
        chips: [
          { label: '😄 Kể thêm đi', intent: 'joke' },
          { label: '🍀 Gửi lời chúc may mắn', intent: 'wish' },
          { label: '📊 Tóm tắt đài đang xem', intent: 'status' }
        ],
        action: 'none'
      };
    }

    if (intent === 'theme_soft') {
      memory.lastTopic = 'theme';
      let action = 'none';
      let note = '';
      if (q.includes('sang') && !q.includes('toi')) {
        action = 'switch_theme_light';
        note = 'Tớ đã chuyển sang **giao diện Sáng** rõ nét cho ban ngày rồi nhé ☀️ Logo và chữ đều tự đồng bộ!';
      } else if (q.includes('hoa tron') || q.includes('hybrid')) {
        action = 'switch_theme_hybrid';
        note = 'Tớ đã bật **giao diện Hòa trộn** (khung sáng + ma trận tối dịu mắt) rồi đó ✨';
      } else if (q.includes('diu mat') || q.includes('doi tong') || q.includes('toi')) {
        if (snap.theme === 'light') {
          action = 'switch_theme_hybrid';
          note = 'Đang từ nền sáng nên tớ chuyển giúp bạn sang **tông Hòa trộn** dịu mắt hơn rồi nhé 🌗 Nếu muốn tối hẳn thì bảo tớ bật **Tối** nha!';
        } else if (snap.theme === 'hybrid') {
          action = 'switch_theme_dark';
          note = 'Tớ đã chuyển sang **tông Tối** (Neon dịu đêm) để đỡ chói mắt rồi nhé 🌙';
        } else {
          note = 'Bạn đang ở **tông Tối** (dịu mắt nhất rồi đó 🌙). Bạn có muốn thử đổi sang **Hòa trộn** hoặc **Sáng** không?';
        }
      } else {
        const curLabel = snap.theme === 'light' ? 'Sáng' : (snap.theme === 'hybrid' ? 'Hòa trộn' : 'Tối');
        note = `🎨 Bạn đang dùng chủ đề **${curLabel}**. Có 3 tông: **Tối**, **Hòa trộn** và **Sáng** — logo & màu chữ sẽ tự đồng bộ theo chủ đề!`;
      }
      return {
        mood: 'happy',
        text: note,
        chips: [
          { label: '🌙 Bật giao diện Tối', intent: 'theme_soft' },
          { label: '🌗 Bật tông Hòa trộn', intent: 'theme_soft' },
          { label: '☀️ Bật giao diện Sáng', intent: 'theme_soft' },
          { label: '📊 Tóm tắt đài đang xem', intent: 'status' }
        ],
        action
      };
    }

    if (intent === 'status') {
      memory.lastTopic = 'status';
      const latestStr = snap.latestDate
        ? `Kỳ mới nhất: **${snap.latestDate}** → **[${snap.latestMain}${snap.latestSpec ? ' | ' + snap.latestSpec : ''}]**.`
        : 'Chưa có dữ liệu kỳ quay (hãy chờ đồng bộ hoặc nạp file .txt).';
      const predStr = snap.predCount > 0 ? `đang có **${snap.predCount} dãy** đã tạo` : 'chưa tạo dãy nào phiên này';
      const lockStr = snap.lockCount > 0 ? `đang khóa **${snap.lockCount} ô** (${snap.lockedNumbers})` : 'chưa khóa số';
      return {
        mood: 'curious',
        text: `📊 **${snap.gameName}**: ${snap.totalDraws} kỳ dữ liệu.\n${latestStr}\nHiện ${predStr}, ${lockStr}, Sổ lưu có **${snap.ledgerCount}** bản ghi.`,
        chips: [
          { label: '🎯 Mẹo khóa số & bộ sinh', intent: 'generator' },
          { label: '🔍 Cách tra lịch sử cũ', intent: 'history' },
          { label: '🍀 Gửi lời chúc may mắn', intent: 'wish' }
        ],
        action: 'none'
      };
    }

    if (intent === 'generator') {
      memory.lastTopic = 'generator';
      return {
        mood: 'thinking',
        text: `🎯 **Mẹo bộ sinh & khóa số mượt nhất:**\n• Mặc định bộ sinh để **tự nhiên** (không ép phủ số rộng), nên có thể tạo nhiều dãy gần giống nhau để ưu tiên độ chính xác.\n• Chỉ nên khóa **1–3 số** tâm đắc để tránh nghẽn điều kiện.\n• Mở **⚙️ Cài đặt bộ sinh** để bật/tắt nhanh từng nhóm (Ràng buộc / Cấu trúc / Nhận-Loại) hoặc chọn **Ngẫu nhiên · hoàn toàn**.`,
        chips: [
          { label: '📊 Tóm tắt đài đang xem', intent: 'status' },
          { label: '🔍 Cách tra lịch sử cũ', intent: 'history' },
          { label: '🍀 Gửi lời chúc may mắn', intent: 'wish' }
        ],
        action: 'none'
      };
    }

    if (intent === 'history') {
      memory.lastTopic = 'history';
      return {
        mood: 'curious',
        text: `🔍 Trong **Nhật ký & Quản trị**, bạn có thể lọc kết hợp cùng lúc:\n• Chọn đài/loại và khoảng **từ ngày – đến ngày**.\n• Sắp xếp **mới nhất / cũ nhất**.\n• Gõ thẳng cặp số (VD: **"05 12"**) hoặc tên tài khoản để tra tức thì, bấm **↺** để xóa nhanh bộ lọc!`,
        chips: [
          { label: '📊 Tóm tắt đài đang xem', intent: 'status' },
          { label: '🎯 Mẹo khóa số & bộ sinh', intent: 'generator' },
          { label: '🎨 Đổi tông dịu mắt', intent: 'theme_soft' }
        ],
        action: 'none'
      };
    }

    if (intent === 'wish') {
      memory.lastTopic = 'wish';
      return {
        mood: 'celebrate',
        text: pick([
          `🍀 Gửi bạn${who} một nhành cỏ 4 lá tươi rói! Chúc tâm trí thật sáng, tay bấm thật mượt và gặp thật nhiều điều tốt lành hôm nay ✨`,
          `🌟 Chúc **${snap.user || 'bạn'}** hôm nay mọi việc hanh thông, soi ma trận rõ nhịp, tinh thần lúc nào cũng nhẹ nhàng và rạng rỡ nhé!`,
          `✨ May mắn hay ghé thăm những người bình tĩnh nhất — chúc bộ số tiếp theo của bạn thật đẹp nha 🍀`
        ]),
        chips: [
          { label: '😄 Kể chuyện vui đi', intent: 'joke' },
          { label: '📊 Tóm tắt đài đang xem', intent: 'status' },
          { label: '🎯 Mẹo khóa số & bộ sinh', intent: 'generator' }
        ],
        action: 'none'
      };
    }

    if (intent === 'comfort' || /(met|buon|xui|truot|thua|chan|stress|cang thang|nan|khoc|ap luc|den qua|toi te)/.test(q)) {
      memory.lastEmotion = 'sad';
      memory.lastTopic = 'comfort';
      return {
        mood: 'comfort',
        text: pick([
          `Ôm bạn${who} một cái thật nhẹ nhé 🤍 Xác suất vốn có lúc thăng lúc trầm, trượt vài kỳ hoàn toàn bình thường thôi. Uống ngụm nước, nghỉ mắt vài phút rồi quay lại khi thoải mái hơn nha!`,
          `Nghe bạn nói mà tớ thương quá 🍀 Đừng tự tạo áp lực nhé — coi việc soi ma trận như một góc giải trí nhẹ nhàng thôi. Muốn tớ kể chuyện vui hay đổi tông dịu mắt hơn không?`,
          `Ai cũng có ngày hơi xui một chút${who} ạ 🌙 Lúc mệt mình cứ để đầu óc nghỉ ngơi, hoặc thử chế độ **Ngẫu nhiên · hoàn toàn** cho nhẹ đầu cũng hay đó!`
        ]),
        chips: [
          { label: '😄 Kể chuyện vui đi', intent: 'joke' },
          { label: '🎨 Đổi tông dịu mắt', intent: 'theme_soft' },
          { label: '🍀 Gửi lời chúc may mắn', intent: 'wish' }
        ],
        action: 'none'
      };
    }

    if (intent === 'troubleshoot') {
      memory.lastEmotion = 'frustrated';
      memory.lastTopic = 'troubleshoot';
      return {
        mood: 'thinking',
        text: `Để tớ gỡ rối nhanh cho bạn nhé 🔧\n• **Hơi giật/lag**: bấm **✨ HIỆU ỨNG** ở góc phải để bật chế độ tiết kiệm.\n• **Tạo thiếu dãy**: nới bớt Khóa Hàng / Biên 5K hoặc tắt tạm 1 nhóm trong **⚙️ Cài đặt bộ sinh**.\n• **Nghẽn phiên cũ**: dùng nút **Dọn phiên cũ** ngoài màn hình đăng nhập.`,
        chips: [
          { label: '🎯 Mẹo khóa số & bộ sinh', intent: 'generator' },
          { label: '📊 Tóm tắt đài đang xem', intent: 'status' }
        ],
        action: 'none'
      };
    }

    if (/(cam on|thank|gioi|de thuong|xinh|thong minh|cute|ngoan|tot bung|yeu clover|yeu bot)/.test(q)) {
      memory.lastEmotion = 'happy';
      memory.lastTopic = 'thanks';
      return {
        mood: 'love',
        text: pick([
          `Hihi nghe bạn khen mà hai má tớ đỏ ửng luôn rồi 🥰 Lúc nào cần cứ gọi Clover nhé!`,
          `Không có chi${who} ơi 🍀 Được đồng hành cùng bạn là nhiệm vụ vui nhất của tớ đó!`
        ]),
        chips: DEFAULT_CHIPS,
        action: 'none'
      };
    }

    if (/(trung|thang|vui qua|tuyet voi|dinh qua|ngon|phe|hanh phuc|may man qua|okela|haha|hihi)/.test(q)) {
      memory.lastEmotion = 'happy';
      memory.lastTopic = 'celebrate';
      return {
        mood: 'celebrate',
        text: pick([
          `Quá tuyệt vời luôn${who} ơi! 🎉 Tớ vui lây với bạn đó — nhớ lưu lại vào **Sổ lưu** để đối chiếu nha!`,
          `Hehe nghe bạn vui là pin của Clover đầy 100% liền 🍀⚡ Chúc niềm vui này kéo dài cả ngày!`
        ]),
        chips: DEFAULT_CHIPS,
        action: 'none'
      };
    }

    if (intent === 'greeting' || /^(hi|hello|alo|chao|hey|yo|xin chao|good morning|good evening)\b/.test(q)) {
      memory.lastEmotion = 'happy';
      memory.lastTopic = 'greeting';
      const h = getVnHour();
      const nightNote = (h >= 23 || h < 5) ? ' Trời cũng khuya rồi, soi xong nhớ ngủ sớm giữ sức khoẻ nhé!' : '';
      return {
        mood: 'happy',
        text: `${getTimeGreeting()}${who}! 🍀 Tớ là **CloverBot**. Hiện bạn đang xem **${snap.gameName}** (${snap.totalDraws} kỳ).${nightNote} Bạn muốn bắt đầu từ đâu nào?`,
        chips: DEFAULT_CHIPS,
        action: 'none'
      };
    }

    if (/(bye|tam biet|ngu ngon|nghi day|off day|hen gap lai)/.test(q)) {
      memory.lastTopic = 'bye';
      return {
        mood: 'sleepy',
        text: `Tạm biệt${who} nhé 🌙 Nhớ bấm **🔒 LOCK** nếu rời máy tạm thời. Chúc bạn nghỉ ngơi thật ngon! 🍀`,
        chips: [{ label: '👋 Chào Clover lại nào', intent: 'greeting' }],
        action: 'none'
      };
    }

    if (/(cho so|goi y so|doan so|so nao dep|so may man|hom nay danh gi)/.test(q)) {
      memory.lastTopic = 'predict_hint';
      return {
        mood: 'wink',
        text: `😄 Tớ không đoán bừa số đâu vì mỗi kỳ quay đều là **xác suất độc lập**! Nhưng tớ cổ vũ bạn bấm nút **Tạo bộ số** ở cột trái để bộ sinh chạy chuẩn theo điều kiện bạn thích nhé 🍀`,
        chips: [
          { label: '🎯 Mẹo khóa số & bộ sinh', intent: 'generator' },
          { label: '🍀 Gửi lời chúc may mắn', intent: 'wish' }
        ],
        action: 'none'
      };
    }

    if (/(cai app|pwa|logo)/.test(q)) {
      return {
        mood: 'happy',
        text: `📲 Nút **APP** trên thanh tiêu đề (hiển thị sau khi đăng nhập) giúp bạn cài CVN System thành ứng dụng gọn gàng. Logo cũng tự đồng bộ theo chủ đề **Tối / Hòa trộn / Sáng** luôn!`,
        chips: [
          { label: '🎨 Đổi tông dịu mắt', intent: 'theme_soft' },
          { label: '📊 Tóm tắt đài đang xem', intent: 'status' }
        ],
        action: 'none'
      };
    }

    if (/^(co|ok|uh|u|duoc|tiep|them|roi)$/.test(q)) {
      if (memory.lastTopic === 'joke' || memory.lastTopic === 'comfort') return generateLocalReply('kể chuyện vui', 'joke');
      if (memory.lastTopic === 'status') return generateLocalReply('mẹo khóa số', 'generator');
    }

    const followNote = memory.lastEmotion === 'sad'
      ? 'Nếu bạn vẫn thấy mệt thì cứ tâm sự với tớ thêm chút nhé 🤍'
      : `Hiện bản web tĩnh đang chạy chế độ trợ lý nhanh — bạn có thể hỏi về **${snap.gameName}**, mẹo khóa số, tra lịch sử, đổi giao diện hoặc chọn nút gợi ý bên dưới 🍀`;
    return {
      mood: 'curious',
      text: `Tớ nghe rồi${who}! ${followNote}`,
      chips: DEFAULT_CHIPS,
      action: 'none'
    };
  }

  /* Gọi backend Gemini AI (/api/mascot-chat); tự động fallback khi chạy tĩnh (404/405/offline) */
  async function requestSmartReply(userText, intent = '') {
    const snap = getAppSnapshot();
    const isFileProto = window.location.protocol === 'file:';
    if (isFileProto || backendAvailable === false) {
      return { ok: true, data: generateLocalReply(userText, intent), mode: 'local' };
    }

    const history = memory.turns
      .slice(-12, -1) // bỏ tin nhắn user vừa push (server sẽ tự nối)
      .filter(t => !t.isError)
      .map(t => ({ from: t.from, text: t.text }));

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 18000);

    try {
      const resp = await fetch('/api/mascot-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          intent,
          history,
          context: snap
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      // Static host (GitHub Pages / dev server không có API route)
      if (resp.status === 404 || resp.status === 405) {
        const ct = (resp.headers.get('content-type') || '').toLowerCase();
        if (!ct.includes('application/json')) {
          backendAvailable = false;
          return { ok: true, data: generateLocalReply(userText, intent), mode: 'local' };
        }
      }

      let payload = null;
      try {
        payload = await resp.json();
      } catch {
        backendAvailable = false;
        return { ok: true, data: generateLocalReply(userText, intent), mode: 'local' };
      }

      if (!resp.ok) {
        backendAvailable = true;
        return {
          ok: false,
          errorMessage: payload?.message || 'CloverBot AI tạm thời không phản hồi được. Bạn thử lại nhé!'
        };
      }

      backendAvailable = true;
      return {
        ok: true,
        mode: 'ai',
        data: {
          text: String(payload.reply || '').trim() || 'Tớ đang nghe bạn đây 🍀',
          mood: String(payload.mood || 'happy'),
          chips: normalizeChips(payload.chips),
          action: String(payload.action || 'none')
        }
      };
    } catch (err) {
      clearTimeout(timeoutId);
      if (err && err.name === 'AbortError') {
        return {
          ok: false,
          errorMessage: 'Kết nối tới trợ lý AI hơi lâu (quá thời gian chờ). Bạn thử gửi lại nhé!'
        };
      }
      // Không có backend (offline / static server)
      if (backendAvailable === null) {
        backendAvailable = false;
        return { ok: true, data: generateLocalReply(userText, intent), mode: 'local' };
      }
      return {
        ok: false,
        errorMessage: 'Không kết nối được tới máy chủ AI. Hãy kiểm tra mạng rồi thử lại nhé!'
      };
    }
  }

  function mountLoginSlots() {
    const loginSlot = document.getElementById('loginMascotSlot');
    if (loginSlot && !loginSlot.dataset.ready) {
      loginSlot.dataset.ready = '1';
      loginSlot.innerHTML = `
        <button type="button" class="mascot-inline-btn" data-mascot-role="login" data-mood="${LOGIN_QUIPS[0].mood}" title="Bấm để trò chuyện cùng CloverBot!">
          <span class="mascot-inline-avatar">${buildRobotSvg('login')}</span>
          <span class="mascot-inline-bubble"><b class="mascot-name">CloverBot AI 🍀</b><span class="mascot-quip">${escapeSafe(LOGIN_QUIPS[0].text)}</span></span>
        </button>`;
      const btn = loginSlot.querySelector('.mascot-inline-btn');
      btn?.addEventListener('click', () => {
        loginQuipIdx = (loginQuipIdx + 1) % LOGIN_QUIPS.length;
        const item = LOGIN_QUIPS[loginQuipIdx];
        const q = loginSlot.querySelector('.mascot-quip');
        if (q) q.textContent = item.text;
        btn.dataset.mood = item.mood;
        loginSlot.classList.remove('is-bouncing');
        void loginSlot.offsetWidth;
        loginSlot.classList.add('is-bouncing');
        setTimeout(() => loginSlot.classList.remove('is-bouncing'), 500);
      });
    }
    const lockSlot = document.getElementById('lockMascotSlot');
    if (lockSlot && !lockSlot.dataset.ready) {
      lockSlot.dataset.ready = '1';
      lockSlot.innerHTML = `
        <button type="button" class="mascot-inline-btn is-compact" data-mascot-role="lock" data-mood="${LOCK_QUIPS[0].mood}" title="Bấm để chọc CloverBot!">
          <span class="mascot-inline-avatar">${buildRobotSvg('lock')}</span>
          <span class="mascot-inline-bubble"><b class="mascot-name">CloverBot 🛡️</b><span class="mascot-quip">${escapeSafe(LOCK_QUIPS[0].text)}</span></span>
        </button>`;
      const btn = lockSlot.querySelector('.mascot-inline-btn');
      btn?.addEventListener('click', () => {
        lockQuipIdx = (lockQuipIdx + 1) % LOCK_QUIPS.length;
        const item = LOCK_QUIPS[lockQuipIdx];
        const q = lockSlot.querySelector('.mascot-quip');
        if (q) q.textContent = item.text;
        btn.dataset.mood = item.mood;
        lockSlot.classList.remove('is-bouncing');
        void lockSlot.offsetWidth;
        lockSlot.classList.add('is-bouncing');
        setTimeout(() => lockSlot.classList.remove('is-bouncing'), 500);
      });
    }
  }

  function clampPosition(x, y) {
    const pad = 10;
    const isMob = window.innerWidth <= 900;
    const w = docked ? 42 : (isMob ? 48 : 58);
    const h = docked ? 42 : (isMob ? 48 : 58);
    const maxX = Math.max(pad, window.innerWidth - w - pad);
    const maxY = Math.max(pad, window.innerHeight - h - (isMob ? 64 : 18));
    return {
      x: Math.max(pad, Math.min(maxX, Math.round(x))),
      y: Math.max(48, Math.min(maxY, Math.round(y)))
    };
  }

  function positionChatPopover() {
    if (!chatEl || !floatEl || !chatOpen) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const isMob = vw <= 540;
    const cw = isMob ? Math.min(vw - 18, 350) : 332;
    const ch = Math.min(430, vh - 104);
    chatEl.style.width = `${cw}px`;
    chatEl.style.maxHeight = `${ch}px`;
    if (isMob) {
      chatEl.style.left = `${Math.round((vw - cw) / 2)}px`;
      chatEl.style.top = `${Math.max(48, Math.min(vh - ch - 68, currentY - ch - 10))}px`;
      return;
    }
    const openLeft = currentX > vw * 0.45;
    let lx = openLeft ? (currentX - cw - 12) : (currentX + 68);
    lx = Math.max(12, Math.min(vw - cw - 12, lx));
    let ty = currentY - ch + 58;
    ty = Math.max(48, Math.min(vh - ch - 14, ty));
    chatEl.style.left = `${Math.round(lx)}px`;
    chatEl.style.top = `${Math.round(ty)}px`;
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
    if (chatOpen) positionChatPopover();
    return clamped;
  }

  function defaultHomePos() {
    const isMob = window.innerWidth <= 900;
    if (isMob) return { x: window.innerWidth - 60, y: window.innerHeight - 120 };
    return { x: window.innerWidth - 78, y: window.innerHeight - 88 };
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
    if (floatEl) floatEl.dataset.mood = mood;
    const mini = chatEl?.querySelector('.cmc-head-avatar');
    if (mini) mini.dataset.mood = mood;
  }

  function isUserTyping() {
    const ae = document.activeElement;
    if (!ae) return false;
    const tag = ae.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || ae.isContentEditable) {
      return !ae.closest('#cvnMascotChat');
    }
    return false;
  }

  function say(text, mood = 'happy', durationMs = 4400, showPing = false) {
    if (!floatEl || !floatBubble || docked || chatOpen || !text) return;
    const msgEl = floatBubble.querySelector('.cvn-mascot-msg');
    if (msgEl) msgEl.textContent = text;
    setMood(mood);
    if (showPing) floatEl.classList.add('has-ping');
    floatBubble.classList.add('is-visible');
    if (floatTimer) clearTimeout(floatTimer);
    floatTimer = setTimeout(() => {
      if (floatBubble) floatBubble.classList.remove('is-visible');
      if (!chatOpen) setMood('idle');
    }, durationMs);
  }

  function renderChatMessages() {
    if (!chatEl) return;
    const list = chatEl.querySelector('.cmc-messages');
    if (!list) return;
    list.innerHTML = memory.turns.map(t => {
      const cls = t.from === 'user'
        ? 'cmc-msg is-user'
        : ('cmc-msg is-bot' + (t.isError ? ' is-error' : ''));
      const body = formatMessageHtml(t.text);
      return `<div class="${cls}"><div class="cmc-bubble">${body}</div></div>`;
    }).join('');
    list.scrollTop = list.scrollHeight;
  }

  function renderQuickChips(chips = DEFAULT_CHIPS) {
    if (!chatEl) return;
    const wrap = chatEl.querySelector('.cmc-chips');
    if (!wrap) return;
    const list = normalizeChips(chips);
    wrap.innerHTML = list.map(c =>
      `<button type="button" class="cmc-chip" data-chip="${escapeSafe(c.label)}" data-intent="${escapeSafe(c.intent)}">${escapeSafe(c.label)}</button>`
    ).join('');
  }

  function pushTurn(from, text, isError = false) {
    memory.turns.push({ from, text, isError, ts: Date.now() });
    if (memory.turns.length > 24) memory.turns.splice(0, memory.turns.length - 24);
    renderChatMessages();
  }

  function setSendingState(busy) {
    isSending = busy;
    const sendBtn = chatEl?.querySelector('.cmc-send');
    if (sendBtn) sendBtn.disabled = busy;
  }

  async function handleUserSend(text, explicitIntent = '') {
    const clean = String(text || '').trim();
    if (!clean || isSending) return;
    setSendingState(true);
    pushTurn('user', clean);
    setMood('thinking');

    const list = chatEl?.querySelector('.cmc-messages');
    const typingEl = document.createElement('div');
    typingEl.className = 'cmc-msg is-bot is-typing';
    typingEl.innerHTML = '<div class="cmc-bubble"><span></span><span></span><span></span></div>';
    if (list) {
      list.appendChild(typingEl);
      list.scrollTop = list.scrollHeight;
    }

    const startAt = Date.now();
    const result = await requestSmartReply(clean, explicitIntent);
    const elapsed = Date.now() - startAt;
    const minWait = reduced() ? 0 : (result.mode === 'local' ? 220 : 120);
    if (elapsed < minWait) {
      await new Promise(r => { typingTimer = setTimeout(r, minWait - elapsed); });
    }

    typingEl.remove();
    setSendingState(false);

    if (!result.ok) {
      setMood('alert');
      pushTurn('bot', result.errorMessage, true);
      renderQuickChips(DEFAULT_CHIPS);
      return;
    }

    const res = result.data;
    if (res.action && res.action !== 'none') {
      runAppAction(res.action);
    }
    setMood(res.mood || 'happy');
    pushTurn('bot', res.text);
    renderQuickChips(res.chips && res.chips.length ? res.chips : DEFAULT_CHIPS);
  }

  function resetConversation() {
    memory.turns = [];
    memory.lastTopic = '';
    memory.lastEmotion = 'neutral';
    const snap = getAppSnapshot();
    const who = snap.user ? ` ${snap.user}` : '';
    pushTurn('bot', `${getTimeGreeting()}${who}! 🍀 Mình là **CloverBot AI**. Bạn có thể hỏi bất cứ điều gì — từ tóm tắt **${snap.gameName}**, mẹo bộ sinh, đến tán gẫu thư giãn!`);
    renderQuickChips(DEFAULT_CHIPS);
    setMood('happy');
  }

  function toggleChat(forceState) {
    const next = typeof forceState === 'boolean' ? forceState : !chatOpen;
    chatOpen = next;
    if (!chatEl) mountChat();
    if (!chatEl) return;
    if (chatOpen) {
      if (docked) setDock(false);
      if (floatBubble) floatBubble.classList.remove('is-visible');
      floatEl?.classList.remove('has-ping');
      if (!memory.greeted) {
        memory.greeted = true;
        resetConversation();
      }
      chatEl.classList.add('is-open');
      chatEl.setAttribute('aria-hidden', 'false');
      positionChatPopover();
      setMood('happy');
      setTimeout(() => chatEl?.querySelector('.cmc-input')?.focus(), 60);
    } else {
      chatEl.classList.remove('is-open');
      chatEl.setAttribute('aria-hidden', 'true');
      setMood('idle');
    }
  }

  function mountChat() {
    if (document.getElementById('cvnMascotChat')) {
      chatEl = document.getElementById('cvnMascotChat');
      return;
    }
    chatEl = document.createElement('div');
    chatEl.id = 'cvnMascotChat';
    chatEl.className = 'cvn-mascot-chat';
    chatEl.setAttribute('role', 'dialog');
    chatEl.setAttribute('aria-label', 'Trò chuyện cùng CloverBot AI');
    chatEl.setAttribute('aria-hidden', 'true');
    chatEl.innerHTML = `
      <div class="cmc-header">
        <div class="cmc-head-left">
          <span class="cmc-head-avatar" data-mood="happy">${buildRobotSvg('chat')}</span>
          <div class="cmc-head-meta">
            <strong>CloverBot AI 🍀</strong>
            <small>Trợ lý trò chuyện thông minh</small>
          </div>
        </div>
        <div class="cmc-head-actions">
          <button type="button" class="cmc-clear" aria-label="Cuộc trò chuyện mới" title="Làm mới cuộc trò chuyện">↺</button>
          <button type="button" class="cmc-close" aria-label="Đóng trò chuyện" title="Đóng">✕</button>
        </div>
      </div>
      <div class="cmc-messages" aria-live="polite"></div>
      <div class="cmc-chips"></div>
      <form class="cmc-form" autocomplete="off">
        <input type="text" class="cmc-input" maxlength="500" placeholder="Hỏi Clover bất cứ điều gì..." aria-label="Nhập tin nhắn cho CloverBot">
        <button type="submit" class="cmc-send" aria-label="Gửi" title="Gửi">➤</button>
      </form>`;
    document.body.appendChild(chatEl);

    chatEl.querySelector('.cmc-close')?.addEventListener('click', () => toggleChat(false));
    chatEl.querySelector('.cmc-clear')?.addEventListener('click', () => resetConversation());
    chatEl.querySelector('.cmc-chips')?.addEventListener('click', e => {
      const btn = e.target?.closest?.('.cmc-chip');
      if (!btn || isSending) return;
      handleUserSend(btn.dataset.chip || btn.textContent, btn.dataset.intent || '');
    });
    chatEl.querySelector('.cmc-form')?.addEventListener('submit', e => {
      e.preventDefault();
      if (isSending) return;
      const inp = chatEl.querySelector('.cmc-input');
      if (!inp) return;
      const val = inp.value.trim();
      if (!val) return;
      inp.value = '';
      handleUserSend(val, '');
    });
  }

  function setDock(isDocked) {
    docked = !!isDocked;
    try { localStorage.setItem(DOCK_KEY, docked ? '1' : '0'); } catch {}
    if (!floatEl) return;
    floatEl.classList.toggle('is-docked', docked);
    if (docked) {
      floatEl.classList.remove('has-ping');
      if (floatBubble) floatBubble.classList.remove('is-visible');
      if (chatOpen) toggleChat(false);
    }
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

  function updateEyeTracking() {
    eyeRaf = 0;
    if (!floatEl || docked || reduced() || window.innerWidth <= 900) return;
    const mood = floatEl.dataset.mood || 'idle';
    const eyes = floatEl.querySelector('.cb-eyes-group');
    if (!eyes) return;
    if (mood !== 'idle' && mood !== 'curious' && mood !== 'surprised') {
      eyes.style.transform = '';
      return;
    }
    const rect = floatEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = lastPointerX - cx;
    const dy = lastPointerY - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const maxShift = 2.2;
    const sx = Math.max(-maxShift, Math.min(maxShift, (dx / dist) * Math.min(maxShift, dist / 90)));
    const sy = Math.max(-1.6, Math.min(1.6, (dy / dist) * Math.min(1.6, dist / 110)));
    eyes.style.transform = `translate(${sx.toFixed(2)}px, ${sy.toFixed(2)}px)`;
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
      <div class="cvn-mascot-speech" role="status" title="Bấm để mở khung chat AI">
        <span class="cvn-mascot-msg"></span>
        <span class="cvn-mascot-hint">Bấm để trò chuyện →</span>
      </div>
      <div class="cvn-mascot-shell">
        <span class="cvn-mascot-badge" aria-hidden="true"></span>
        <button type="button" class="cvn-mascot-avatar-btn" title="CloverBot AI — Bấm để chat, nhấp đúp để xoa đầu, kéo để di chuyển">${buildRobotSvg('float')}</button>
        <button type="button" class="cvn-mascot-dock" title="${docked ? 'Mở rộng CloverBot' : 'Thu gọn CloverBot'}" aria-label="Thu gọn hoặc mở CloverBot">${docked ? '🍀' : '—'}</button>
      </div>`;
    document.body.appendChild(floatEl);
    floatBubble = floatEl.querySelector('.cvn-mascot-speech');
    applyTransform(currentX, currentY, true);

    const avatarBtn = floatEl.querySelector('.cvn-mascot-avatar-btn');
    const dockBtn = floatEl.querySelector('.cvn-mascot-dock');

    floatBubble?.addEventListener('click', () => {
      toggleChat(true);
    });

    avatarBtn?.addEventListener('pointerenter', () => {
      if (chatOpen || docked || dragging || reduced()) return;
      if ((floatEl?.dataset.mood || 'idle') === 'idle') {
        setMood(Math.random() < 0.5 ? 'wink' : 'happy');
        if (hoverTimer) clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => {
          if (!chatOpen && floatEl && (floatEl.dataset.mood === 'wink' || floatEl.dataset.mood === 'happy')) {
            setMood('idle');
          }
        }, 1200);
      }
    });

    dockBtn?.addEventListener('click', e => {
      e.stopPropagation();
      setDock(!docked);
      if (!docked) say('🍀 Tớ quay lại rồi đây! Bấm vào tớ để trò chuyện AI nhé.', 'happy', 3200);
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
        return;
      }
      const now = Date.now();
      if (now - lastTapAt < 280 && !docked) {
        lastTapAt = 0;
        setMood('love');
        if (!chatOpen) say('Hihi thích quá! Cảm ơn bạn đã xoa đầu Clover nhé 🥰🍀', 'love', 3000);
        return;
      }
      lastTapAt = now;
      if (docked) {
        setDock(false);
        toggleChat(true);
      } else {
        toggleChat();
      }
    };
    avatarBtn?.addEventListener('pointerup', endDrag);
    avatarBtn?.addEventListener('pointercancel', endDrag);
  }

  function greetAfterLoginIfNeeded() {
    const unlocked = isAppUnlocked();
    if (unlocked && !wasUnlocked && !memory.welcomedAfterLogin) {
      memory.welcomedAfterLogin = true;
      setTimeout(() => {
        if (!isAppUnlocked() || docked || chatOpen) return;
        const snap = getAppSnapshot();
        const who = snap.user ? ` ${snap.user}` : '';
        lastGameKey = snap.gameKey;
        say(`${getTimeGreeting()}${who}! 🍀 Tớ sẵn sàng chat AI cùng bạn rồi nè — bấm vào tớ bất cứ lúc nào nhé!`, 'happy', 5000, true);
      }, 1200);
    }
    wasUnlocked = unlocked;
  }

  function wireEvents() {
    window.addEventListener('resize', () => {
      if (!floatEl) return;
      const c = applyTransform(currentX, currentY, true);
      if (c) { currentX = c.x; currentY = c.y; }
      if (chatOpen) positionChatPopover();
    }, { passive: true });

    window.addEventListener('pointermove', e => {
      if (dragging || reduced() || window.innerWidth <= 900) return;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      if (!eyeRaf) eyeRaf = requestAnimationFrame(updateEyeTracking);
    }, { passive: true });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && chatOpen) toggleChat(false);
    });

    document.addEventListener('pointerdown', e => {
      if (!chatOpen) return;
      if (chatEl?.contains(e.target) || floatEl?.contains(e.target)) return;
      toggleChat(false);
    });

    /* Phản ứng nhẹ nhàng khi đổi đài hoặc khóa nhiều số */
    document.addEventListener('click', e => {
      if (!isAppUnlocked() || docked || chatOpen) return;
      const tab = e.target?.closest?.('[data-game], .game-tab, .tab-btn');
      if (tab) {
        setTimeout(() => {
          const snap = getAppSnapshot();
          if (snap.gameKey && snap.gameKey !== lastGameKey) {
            lastGameKey = snap.gameKey;
            say(`🔎 Vừa sang ${snap.gameName} (${snap.totalDraws} kỳ). Cần tớ tóm tắt nhanh không?`, 'curious', 3400);
          }
        }, 180);
      }
    }, { passive: true });

    document.addEventListener('change', e => {
      if (lockTipShown || !isAppUnlocked() || docked || chatOpen) return;
      if (e.target?.classList?.contains('lock-input')) {
        const snap = getAppSnapshot();
        if (snap.lockCount >= 4) {
          lockTipShown = true;
          say(`💡 Bạn đang khóa ${snap.lockCount} ô — nếu bộ sinh báo ít dãy, thử nới bớt 1–2 ô cho thoáng nhé!`, 'thinking', 4600);
        }
      }
    }, { passive: true });

    /* Theo dõi đổi chủ đề giao diện */
    let lastTheme = document.documentElement.dataset.theme || 'dark';
    if (themeObserver) themeObserver.disconnect();
    themeObserver = new MutationObserver(() => {
      const nextTheme = document.documentElement.dataset.theme || 'dark';
      if (nextTheme === lastTheme) return;
      lastTheme = nextTheme;
      if (!isAppUnlocked() || docked || chatOpen) return;
      const map = {
        light: '☀️ Tông Sáng tươi tắn, chữ rõ nét rồi đó!',
        hybrid: '🌗 Tông Hòa trộn vừa sáng sủa vừa dịu mắt nè!',
        dark: '🌙 Tông Tối neon dịu mắt cho buổi tối đây!'
      };
      say(map[nextTheme] || '🎨 Đổi giao diện mới đẹp quá!', 'wink', 3200);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    /* Theo dõi lúc vừa đăng nhập xong để chào chủ động */
    const loginOvl = document.getElementById('loginOverlay');
    if (loginOvl) {
      if (loginObserver) loginObserver.disconnect();
      loginObserver = new MutationObserver(() => greetAfterLoginIfNeeded());
      loginObserver.observe(loginOvl, { attributes: true, attributeFilter: ['style', 'class'] });
    }
    greetAfterLoginIfNeeded();

    window.addEventListener('cvn:toast', e => {
      if (!isAppUnlocked() || docked || chatOpen) return;
      const d = e.detail || {};
      if (d.type === 'error') {
        setMood('alert');
        setTimeout(() => { if (!chatOpen) setMood('idle'); }, 1800);
      } else if (d.type === 'success') {
        setMood('happy');
        setTimeout(() => { if (!chatOpen) setMood('idle'); }, 1600);
      }
    });

    window.addEventListener('cvn:predict-success', e => {
      if (!isAppUnlocked()) return;
      memory.predictStreak++;
      const cnt = e.detail?.validCount || 0;
      const msg = memory.predictStreak >= 4
        ? `✨ Xong ${cnt} dãy nữa rồi! Nghỉ mắt chút nếu thấy mỏi nhé 🍀`
        : `🎉 Đã tạo xong ${cnt} dãy mượt mà — chúc bạn thật nhiều may mắn!`;
      say(msg, 'celebrate', 3800);
    });

    window.addEventListener('cvn:predict-regen', () => {
      if (!isAppUnlocked() || chatOpen) return;
      setMood('wink');
      setTimeout(() => { if (!chatOpen) setMood('idle'); }, 1200);
    });

    window.addEventListener('cvn:predict-reset', () => {
      if (!isAppUnlocked()) return;
      memory.predictStreak = 0;
      say('🧹 Đã làm mới gọn gàng — sẵn sàng lượt mới rồi!', 'happy', 2600);
    });

    /* Chủ động gợi chuyện nhẹ nhàng sau ~45 giây nhàn rỗi (không làm phiền khi đang gõ) */
    if (idleTimer) clearInterval(idleTimer);
    idleTimer = setInterval(() => {
      if (document.hidden || !isAppUnlocked() || docked || dragging || chatOpen || isUserTyping()) return;
      if (floatBubble && floatBubble.classList.contains('is-visible')) return;
      idleQuipIdx = (idleQuipIdx + 1) % GENTLE_QUIPS.length;
      const item = GENTLE_QUIPS[idleQuipIdx];
      say(item.text, item.mood, 4500, true);
    }, 45000);
  }

  function cleanup() {
    if (idleTimer) { clearInterval(idleTimer); idleTimer = 0; }
    if (floatTimer) { clearTimeout(floatTimer); floatTimer = 0; }
    if (typingTimer) { clearTimeout(typingTimer); typingTimer = 0; }
    if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = 0; }
    if (eyeRaf) { cancelAnimationFrame(eyeRaf); eyeRaf = 0; }
    if (themeObserver) { themeObserver.disconnect(); themeObserver = null; }
    if (loginObserver) { loginObserver.disconnect(); loginObserver = null; }
    document.getElementById('cvnFloatingMascot')?.remove();
    document.getElementById('cvnMascotChat')?.remove();
    ['loginMascotSlot', 'lockMascotSlot'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.innerHTML = ''; delete el.dataset.ready; }
    });
    floatEl = null; floatBubble = null; chatEl = null; chatOpen = false;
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

  return { init, say, setDock, toggleChat, cleanup, mountLoginSlots };
})();
