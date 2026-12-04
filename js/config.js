'use strict';
/* ==================================================================
   CVN SYSTEM — CONFIG, WEIGHTS, PRESETS & TOOLTIP DICTIONARY (V0001)
   ================================================================== */

const APP_VERSION_CONFIG = (typeof window!=='undefined' && window.CVN_VERSION_CONFIG && typeof window.CVN_VERSION_CONFIG==='object')
  ? window.CVN_VERSION_CONFIG
  : null;
const APP_VERSION_ENABLED = !!APP_VERSION_CONFIG && String(APP_VERSION_CONFIG.mode||'on').toLowerCase()!=='off';
const APP_VERSION = APP_VERSION_ENABLED ? String(APP_VERSION_CONFIG.version||'') : 'off';
const APP_VERSION_KEY = 'cvn_app_version';
const APP_CHANGELOG_SEEN_KEY = 'cvn_seen_changelog_version';
const APP_PENDING_UPDATE_KEY = 'cvn_pending_update_notice';
const APP_FORCE_REAUTH_KEY = 'cvn_force_reauth_next';

const APP_CHANGELOG = APP_VERSION_ENABLED && Array.isArray(APP_VERSION_CONFIG.changelog)
  ? APP_VERSION_CONFIG.changelog
  : [];

const THEME_PICKER_DEFAULTS = {
  dark:   { matrixBg: '#07070a', mainColor: '#005229', specColor: '#cc5c00', textColor: '#ffffff', hoverColor: '#00f2fe' },
  hybrid: { matrixBg: '#07070a', mainColor: '#005229', specColor: '#cc5c00', textColor: '#ffffff', hoverColor: '#00f2fe' },
  light:  { matrixBg: '#f8fafc', mainColor: '#15803d', specColor: '#c2410c', textColor: '#0f172a', hoverColor: '#0284c7' }
};

const DEFAULT_EXPORTED_CONFIG = {};

const DEFAULT_WEIGHTS = {
  global: {
    convFreq30Target: { lotto: null, mega: null, power: null },
    sumBound5K: {
      lotto: { min: 0, max: 8 },
      mega: { min: 0, max: 9 },
      power: { min: 0, max: 9 }
    },
    ticketSum: {
      lotto: { min: 42, max: 144 },
      mega: { min: 66, max: 225 },
      power: { min: 83, max: 270 }
    },
    maxSameParity: 5,
    maxSameTail: 3,
    maxSameDecade: 4,
    maxOverlap: 0,
    topCap: 0,
    diversityPenalty: 0,
    bestOfN: 32,
    bestOfNAttempts: 80,
    maxAttempts: 1500,
    maxSpecRepeat: 2,
    specPreferUnused: true,
    specAcceptLastDraw: true,
    allowConsecutive: true,
    allowSameTail: true,
    allowSkew: false,
    genConstraint: true,
    genStructure: true,
    genAccept: true,
    defaultsRev: 15,
    coverageTarget: 0,
    seed: 0,
    acceptLastDraw: true,
    pureRandom: false,
    extendData: false,
    extendedMaxDraws: 500
  }
};

const DEFAULT_PREDICTION_ALGO = 'algo4';
const WEIGHTS_KEY = 'cvn_algo_weights_v13';
const LEGACY_WEIGHTS_KEY = 'cvn_algo_weights_v12';
const LEGACY_WEIGHTS_KEY_V11 = 'cvn_algo_weights_v11';
const LEGACY_WEIGHTS_KEY_OLD = 'cvn_algo_weights_v10';
const CUSTOM_PRESETS_KEY = 'cvn_custom_presets_v10';
const LEGACY_SPEC12_PRESETS_KEY = 'cvn_spec12_presets_v1';
const LEGACY_SPEC12_DRAWS_KEY = 'cvn_spec12_custom_draws_v1';

function parseConv30Range(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s === '-') return null;
  const match = s.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
  if (!match) return null;
  const a = Number(match[1]), b = match[2] === undefined ? a : Number(match[2]);
  if (a > 6 || b > 6) return null;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

function normalizeConv30Range(value) {
  if (value && typeof value === 'object') {
    const min = Number(value.min), max = Number(value.max);
    if (Number.isInteger(min) && Number.isInteger(max) && min >= 0 && max <= 6) {
      return { min: Math.min(min, max), max: Math.max(min, max) };
    }
    return null;
  }
  return parseConv30Range(value);
}

const ACTIVE_GLOBAL_WEIGHT_KEYS = new Set(Object.keys(DEFAULT_WEIGHTS.global));

function _isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

const _FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function _sanitizePlainMap(obj) {
  if (!_isPlainObject(obj)) return {};
  const out = {};
  Object.keys(obj).forEach(k => {
    if (!_FORBIDDEN_OBJECT_KEYS.has(k)) out[k] = obj[k];
  });
  return out;
}

function _cloneConfig(value) {
  return JSON.parse(JSON.stringify(value), (k, v) => (_FORBIDDEN_OBJECT_KEYS.has(k) ? undefined : v));
}

function _clampInt(val, defVal, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return defVal;
  const r = Math.round(n);
  return r < min ? min : (r > max ? max : r);
}

function _clampFloat(val, defVal, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return defVal;
  return n < min ? min : (n > max ? max : n);
}

function _normalizeBoundPair(src, defPair, absMin, absMax) {
  const dMin = defPair?.min ?? absMin;
  const dMax = defPair?.max ?? absMax;
  if (!_isPlainObject(src)) return { min: dMin, max: dMax };
  const lo = _clampInt(src.min, dMin, absMin, absMax);
  const hi = _clampInt(src.max, dMax, absMin, absMax);
  return { min: Math.min(lo, hi), max: Math.max(lo, hi) };
}

function archiveLegacyWeightFields(raw) {
  if (!_isPlainObject(raw)) return null;
  const legacy = _isPlainObject(raw._legacy) ? _cloneConfig(raw._legacy) : {};
  if (_isPlainObject(raw.global)) {
    const removed = {};
    Object.keys(raw.global).forEach(key => {
      if (!_FORBIDDEN_OBJECT_KEYS.has(key) && !ACTIVE_GLOBAL_WEIGHT_KEYS.has(key)) {
        removed[key] = _cloneConfig(raw.global[key]);
      }
    });
    if (Object.keys(removed).length) legacy.global = { ...(_isPlainObject(legacy.global) ? legacy.global : {}), ...removed };
  }
  if (raw.games !== undefined) legacy.games = { ...(_isPlainObject(legacy.games) ? legacy.games : {}), ..._cloneConfig(raw.games) };
  if (raw.special !== undefined) legacy.special = { ...(_isPlainObject(legacy.special) ? legacy.special : {}), ..._cloneConfig(raw.special) };
  if (_isPlainObject(raw.spec12)) legacy.spec12 = { ...(_isPlainObject(legacy.spec12) ? legacy.spec12 : {}), ..._cloneConfig(raw.spec12) };
  const extra = _isPlainObject(legacy.extra) ? _cloneConfig(legacy.extra) : {};
  Object.keys(raw).forEach(key => {
    if (!_FORBIDDEN_OBJECT_KEYS.has(key) && !['global', 'games', 'special', 'spec12', '_legacy'].includes(key)) {
      extra[key] = _cloneConfig(raw[key]);
    }
  });
  if (Object.keys(extra).length) legacy.extra = extra;
  return Object.keys(legacy).length ? legacy : null;
}

const DRAW_LIMIT_BASE = 350;
const DRAW_LIMIT_MAX = 3000;
function getMaxDrawLimit() {
  try {
    const g = (typeof CVN !== 'undefined' && CVN.weights && CVN.weights.global) || DEFAULT_WEIGHTS.global;
    if (g && g.extendData === true && g.genAccept !== false) {
      const n = parseInt(g.extendedMaxDraws, 10);
      if (Number.isFinite(n)) return Math.max(DRAW_LIMIT_BASE, Math.min(DRAW_LIMIT_MAX, n));
    }
  } catch {}
  return DRAW_LIMIT_BASE;
}

function normalizeImportedWeights(raw) {
  if (!_isPlainObject(raw) || !_isPlainObject(raw.global)) {
    throw new Error('Cấu hình không đúng định dạng');
  }
  const merged = _cloneConfig(DEFAULT_WEIGHTS);
  const legacy = archiveLegacyWeightFields(raw);
  if (legacy) merged._legacy = legacy;
  const pg = raw.global, mg = merged.global, dg = DEFAULT_WEIGHTS.global;
  if (_isPlainObject(pg.convFreq30Target)) {
    ['lotto', 'mega', 'power'].forEach(t => {
      if (pg.convFreq30Target[t] !== undefined) {
        mg.convFreq30Target[t] = normalizeConv30Range(pg.convFreq30Target[t]);
      }
    });
  }
  if (_isPlainObject(pg.sumBound5K)) {
    ['lotto', 'mega', 'power'].forEach(t => {
      mg.sumBound5K[t] = _normalizeBoundPair(pg.sumBound5K[t], dg.sumBound5K[t], 0, 30);
    });
  }
  if (_isPlainObject(pg.ticketSum)) {
    ['lotto', 'mega', 'power'].forEach(t => {
      mg.ticketSum[t] = _normalizeBoundPair(pg.ticketSum[t], dg.ticketSum[t], 15, 320);
    });
  }
  mg.maxSameParity = _clampInt(pg.maxSameParity, dg.maxSameParity, 2, 6);
  mg.maxSameTail = _clampInt(pg.maxSameTail, dg.maxSameTail, 1, 6);
  mg.maxSameDecade = _clampInt(pg.maxSameDecade, dg.maxSameDecade, 2, 6);
  mg.maxOverlap = _clampInt(pg.maxOverlap, dg.maxOverlap, 0, 6);
  mg.diversityPenalty = _clampFloat(pg.diversityPenalty, dg.diversityPenalty, 0, 1);
  mg.bestOfN = _clampInt(pg.bestOfN, dg.bestOfN, 1, 100);
  mg.bestOfNAttempts = _clampInt(pg.bestOfNAttempts, dg.bestOfNAttempts, 10, 300);
  mg.maxAttempts = _clampInt(pg.maxAttempts, dg.maxAttempts, 100, 5000);
  mg.maxSpecRepeat = _clampInt(pg.maxSpecRepeat, dg.maxSpecRepeat, 1, 12);
  mg.coverageTarget = _clampFloat(pg.coverageTarget, dg.coverageTarget, 0, 1);
  mg.seed = _clampInt(pg.seed, dg.seed, 0, 2147483647);
  if (pg.specPreferUnused !== undefined) mg.specPreferUnused = pg.specPreferUnused !== false;
  if (pg.specAcceptLastDraw !== undefined) mg.specAcceptLastDraw = pg.specAcceptLastDraw !== false;
  if (pg.topCap !== undefined) mg.topCap = _clampInt(pg.topCap, dg.topCap, 0, 6);
  if (pg.allowConsecutive !== undefined) mg.allowConsecutive = pg.allowConsecutive !== false;
  if (pg.allowSameTail !== undefined) mg.allowSameTail = pg.allowSameTail !== false;
  if (pg.allowSkew !== undefined) mg.allowSkew = pg.allowSkew === true;
  if (pg.genConstraint !== undefined) mg.genConstraint = pg.genConstraint !== false;
  if (pg.genStructure !== undefined) mg.genStructure = pg.genStructure !== false;
  if (pg.genAccept !== undefined) mg.genAccept = pg.genAccept !== false;
  if (pg.acceptLastDraw !== undefined) mg.acceptLastDraw = pg.acceptLastDraw !== false;
  if (pg.pureRandom !== undefined) mg.pureRandom = pg.pureRandom === true;
  if (pg.extendData !== undefined) mg.extendData = pg.extendData === true;
  if (pg.extendedMaxDraws !== undefined) mg.extendedMaxDraws = _clampInt(pg.extendedMaxDraws, 500, DRAW_LIMIT_BASE, DRAW_LIMIT_MAX);
  ['lotto', 'mega', 'power'].forEach(type => {
    merged.global.convFreq30Target[type] = normalizeConv30Range(merged.global.convFreq30Target[type]);
  });
  return merged;
}

function loadCustomPresets() {
  try {
    const stored = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (stored === null && typeof DEFAULT_EXPORTED_CONFIG === 'object' && DEFAULT_EXPORTED_CONFIG && DEFAULT_EXPORTED_CONFIG.customPresets && typeof DEFAULT_EXPORTED_CONFIG.customPresets === 'object' && !Array.isArray(DEFAULT_EXPORTED_CONFIG.customPresets)) {
      return _sanitizePlainMap(_cloneConfig(DEFAULT_EXPORTED_CONFIG.customPresets));
    }
    const raw = JSON.parse(stored || '{}');
    return _sanitizePlainMap(raw);
  } catch { return {}; }
}

function saveCustomPresets(map) {
  try { localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(map || {})); return true; } catch { return false; }
}

function withGlobalRuntimeFlags(baseWeights, srcWeights = null) {
  const srcG = (srcWeights || (typeof CVN !== 'undefined' && CVN.weights) || DEFAULT_WEIGHTS).global || DEFAULT_WEIGHTS.global;
  const baseG = baseWeights?.global || DEFAULT_WEIGHTS.global;
  return {
    ...baseWeights,
    global: {
      ...DEFAULT_WEIGHTS.global,
      ...baseG,
      ...srcG,
      topCap: Math.max(0, Math.min(6, Math.round(Number(srcG.topCap) || 0)))
    }
  };
}

function resolveWeightsForTag(tag) {
  const t = String(tag || '');
  const activeW = (typeof CVN !== 'undefined' && CVN.weights) ? CVN.weights : DEFAULT_WEIGHTS;
  if (t.startsWith('saved:')) {
    const name = t.slice(6);
    const preset = loadCustomPresets()[name];
    if (preset) {
      try { return { weights: normalizeImportedWeights(preset), label: name, tag: 'saved:' + name }; } catch {}
    }
  }
  return { weights: activeW, label: t === 'algo5' ? 'Ngẫu nhiên hoàn toàn' : 'Theo Bộ sinh', tag: '' };
}

function refreshPresetSelectOptions() {
  const select = document.getElementById('customPresetSelect');
  if (!select) return;
  const names = Object.keys(loadCustomPresets()).sort((a, b) => a.localeCompare(b, 'vi'));
  const previous = select.value;
  select.innerHTML = names.length
    ? ['<option value="">-- Chọn preset tùy chỉnh (' + names.length + ') --</option>', ...names.map(name => `<option value="${escapeAttr(name)}">${escapeHtml(name)}</option>`)].join('')
    : '<option value="">-- Chưa có preset tùy chỉnh --</option>';
  if ([...select.options].some(option => option.value === previous)) select.value = previous;
}

function migrateWeightsDefaults(w) {
  if (!w || typeof w !== 'object' || !w.global) return false;
  const g = w.global;
  const rev = Number(g.defaultsRev) || 1;
  if (rev >= DEFAULT_WEIGHTS.global.defaultsRev) return false;
  if (rev < 3) {
    g.acceptLastDraw = true;
    g.allowConsecutive = true;
    g.allowSameTail = true;
    g.allowSkew = g.allowSkew === true;
    g.extendData = g.extendData === true;
  }
  if (rev < 4) {
    const oldSum5k = { lotto: { min: 0, max: 12 }, mega: { min: 0, max: 14 }, power: { min: 0, max: 14 } };
    const oldTSum = { lotto: { min: 50, max: 130 }, mega: { min: 90, max: 186 }, power: { min: 110, max: 226 } };
    ['lotto', 'mega', 'power'].forEach(t => {
      const cs = g.sumBound5K?.[t], ct = g.ticketSum?.[t];
      if (cs && Number(cs.min) === oldSum5k[t].min && Number(cs.max) === oldSum5k[t].max) g.sumBound5K[t] = { ...DEFAULT_WEIGHTS.global.sumBound5K[t] };
      if (ct && Number(ct.min) === oldTSum[t].min && Number(ct.max) === oldTSum[t].max) g.ticketSum[t] = { ...DEFAULT_WEIGHTS.global.ticketSum[t] };
    });
    if (Number(g.maxSameParity) === 4) g.maxSameParity = 5;
    if (Number(g.maxSameDecade) === 3) g.maxSameDecade = 4;
  }
  if (rev < 7 && Number(g.maxOverlap) === 2) g.maxOverlap = DEFAULT_WEIGHTS.global.maxOverlap;
  if (rev < 9 && g.pureRandom === undefined) g.pureRandom = false;
  if (rev < 10) {
    if (g.genConstraint === undefined) g.genConstraint = true;
    if (g.genStructure === undefined) g.genStructure = true;
    if (g.genAccept === undefined) g.genAccept = true;
  }
  if (rev < 12) {
    if (g.specPreferUnused === undefined) g.specPreferUnused = true;
    if (g.specAcceptLastDraw === undefined) g.specAcceptLastDraw = true;
  }
  if (rev < 14 && Number(g.maxOverlap) === 3) g.maxOverlap = DEFAULT_WEIGHTS.global.maxOverlap;
  if (rev < 15) {
    if (Number(g.diversityPenalty) === 0.55) g.diversityPenalty = DEFAULT_WEIGHTS.global.diversityPenalty;
    if (Number(g.coverageTarget) === 0.92) g.coverageTarget = DEFAULT_WEIGHTS.global.coverageTarget;
    if (Number(g.maxOverlap) === 4) g.maxOverlap = DEFAULT_WEIGHTS.global.maxOverlap;
  }
  g.defaultsRev = DEFAULT_WEIGHTS.global.defaultsRev;
  return true;
}

function loadWeights() {
  let w;
  try {
    let raw = localStorage.getItem(WEIGHTS_KEY);
    if (!raw) raw = localStorage.getItem(LEGACY_WEIGHTS_KEY);
    if (!raw) raw = localStorage.getItem(LEGACY_WEIGHTS_KEY_V11);
    if (!raw) raw = localStorage.getItem(LEGACY_WEIGHTS_KEY_OLD);
    if (!raw && typeof DEFAULT_EXPORTED_CONFIG === 'object' && DEFAULT_EXPORTED_CONFIG?.weights) {
      w = normalizeImportedWeights(DEFAULT_EXPORTED_CONFIG.weights);
    } else if (!raw) {
      w = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS));
    } else {
      const parsed = JSON.parse(raw);
      // Migrate bản lưu cũ TRƯỚC khi chuẩn hóa: normalize luôn gắn defaultsRev của DEFAULT_WEIGHTS
      // nên nếu chạy sau sẽ tưởng đã migrate và bỏ qua.
      const migratedRaw = migrateWeightsDefaults(parsed);
      w = normalizeImportedWeights(parsed);
      if (migratedRaw) { try { saveWeights(w); } catch {} }
    }
  } catch { w = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS)); }
  if (migrateWeightsDefaults(w)) { try { saveWeights(w); } catch {} }
  return w;
}

function saveWeights(w) {
  if (typeof CVN !== 'undefined') CVN._weightsVer = (CVN._weightsVer || 1) + 1;
  try { localStorage.setItem(WEIGHTS_KEY, JSON.stringify(w)); } catch {}
}

window.CVN_TOOLTIP_DATA = {
  chung_convFreq30: { title: 'Tần suất dạng quy đổi (30 kỳ)', explain: 'Số lần mẫu hàng chục (VD: 0 1 2 2 3) của dãy đã xuất hiện trong 30 kỳ quay gần nhất.', effect: 'Nhập một số 0–6 để khớp chính xác, hoặc nhập khoảng (VD: 2–4). Để trống để dùng mục tiêu của nhóm Ràng buộc; nhập dấu – để bỏ toàn bộ giới hạn QĐ30K.', recommend: "<span class='hl-green'>Để trống</span> để dùng mục tiêu đã cài đặt; nhập <code>-</code> nếu không muốn giới hạn" },
  chung_sumBound5K: { title: 'Tổng biên 5K (Từ – Đến)', explain: 'Tổng số lần xuất hiện trong 5 kỳ gần nhất của tất cả các số trên 1 dãy.', effect: 'Giới hạn độ nóng/lạnh tổng thể của cả dãy số trong 5 kỳ gần nhất.', recommend: "Lotto: <span class='hl-green'>0–8</span> · Mega/Power: <span class='hl-green'>0–9</span> (300 kỳ gần nhất: cao nhất 8–9)" },
  chung_ticketSum: { title: 'Tổng các số trong dãy', explain: 'Tổng cộng giá trị các con số chính trên một dãy vé.', effect: 'Loại bỏ các dãy quá nhỏ hoặc quá lớn bất thường so với phân phối thống kê.', recommend: "Lotto: <span class='hl-green'>42–144</span> · Mega: <span class='hl-green'>66–225</span> · Power: <span class='hl-green'>83–270</span> (phủ 100% kỳ thật của 300 kỳ gần nhất)" },
  g_maxSameParity: { title: 'Tỷ lệ Chẵn / Lẻ tối đa', explain: 'Số lượng tối đa các số cùng tính chẵn hoặc lẻ trong cùng một dãy.', recommend: "Lotto/Mega/Power: <span class='hl-green'>5</span> — mức 4 từng loại oan 15–21% kỳ thật của Mega/Power" },
  g_maxSameTail: { title: 'Cùng đuôi tối đa', explain: 'Số lượng tối đa các số có cùng chữ số tận cùng trong 1 dãy.', recommend: "<span class='hl-green'>2–3</span>" },
  g_maxSameDecade: { title: 'Cùng hàng chục tối đa', explain: 'Số lượng tối đa các số nằm trong cùng một hàng chục khi chưa khoá hàng.', recommend: "<span class='hl-green'>4</span> — khớp mức cao nhất quan sát được trong 300 kỳ gần nhất" },
  g_maxOverlap: { title: 'Trùng tối đa giữa các dãy', explain: 'Số lượng số giống nhau tối đa giữa 2 dãy bất kỳ trong phiên phân tích. Đặt 0 để bỏ giới hạn: các số trùng lặp giữa nhiều dãy xuất hiện tự nhiên theo xác suất, vẫn chặn trùng hệt 100%.', recommend: "<span class='hl-green'>0 (tự nhiên)</span> cho phép các dãy trùng số tự nhiên; đặt 2–4 nếu muốn chủ động tách thưa bộ vé" },
  g_topCap: { title: 'Chặn dồn top (0 = tự nhiên)', explain: 'Giới hạn số dãy tối đa mà một số có thể xuất hiện trong toàn bộ bộ vé. 0 = tự nhiên (không chặn trần, để số có thể lặp nhiều dãy như phân phối ngẫu nhiên thật). Đặt 1–6 nếu muốn tự giới hạn độ lặp.', recommend: "<span class='hl-green'>0 (tự nhiên)</span> để không ép phân bố đều; đặt 2–4 nếu muốn chống dồn một số" },
  g_diversityPenalty: { title: 'Diversity Penalty (Phạt lặp số)', explain: 'Giảm trọng số của số đã được chọn vào các dãy trước. Mặc định 0 để mỗi số xuất hiện tự nhiên (có thể lặp nhiều dãy), trong khi dạng quy đổi vẫn được đa dạng trước khi áp bộ sinh.', formula: "score' = score × (1 - penalty)^used", recommend: "<span class='hl-green'>0 (tự nhiên)</span>; tăng lên 0.35–0.60 nếu muốn ép rải đều toàn dàn" },
  g_coverageTarget: { title: 'Mục tiêu phủ dàn nguồn', explain: 'Tỷ lệ số trong dàn nguồn cần được ít nhất một vé chạm tới khi sinh đủ bộ vé. Mặc định 0 = tự nhiên, không ép phủ đều cả dàn nguồn; đặt 0.85–0.95 nếu muốn bộ vé ưu tiên phủ rộng nhiều số khác nhau.', formula: 'phủ = |∪ vé| ÷ |dàn nguồn|', recommend: "<span class='hl-green'>0 (tự nhiên)</span>; đặt 0.85–0.95 nếu muốn phủ rộng" },
  g_bestOfN: { title: 'Best-of-N', explain: 'Sinh N dãy ứng viên đã qua ràng buộc rồi chọn đều ngẫu nhiên — không chấm điểm “đẹp”. Khi có Biên 5K theo vị trí, số ứng viên được giới hạn để giữ tốc độ ổn định.', recommend: "<span class='hl-green'>20 – 40</span>" },
  g_bestOfNAttempts: { title: 'Số lần thử / ứng viên', explain: 'Số vòng thử tối đa để tìm 1 ứng viên thoả mãn mọi ràng buộc.', recommend: "<span class='hl-green'>60 – 100</span>" },
  g_maxAttempts: { title: 'Số lần thử tối đa', explain: 'Số vòng thử tối đa để tìm dãy thỏa ràng buộc của “Ngẫu nhiên theo Bộ sinh”. “Ngẫu nhiên hoàn toàn” không dùng giới hạn này.', recommend: "<span class='hl-green'>1000 – 2000</span>" },
  g_maxSpecRepeat: { title: 'Max Số ĐB lặp (Lotto)', explain: 'Số lần tối đa 1 số đặc biệt được lặp lại trong cùng 1 bộ 6 hàng.', recommend: "<span class='hl-green'>2</span>" },
  g_specPreferUnused: { title: 'Ưu tiên số ĐB chưa dùng', explain: 'Trong cùng một bộ vé, tăng trọng số chọn số đặc biệt chưa xuất hiện so với số đã dùng. Không thay đổi xác suất lý thuyết của từng kỳ quay.', recommend: '<span class="hl-green">Bật</span> để bộ vé đa dạng hơn.' },
  g_specAcceptLastDraw: { title: 'Nhận số ĐB kỳ trước', explain: 'Cho phép số đặc biệt của kỳ mới nhất được chọn lại. Tắt sẽ loại số ĐB vừa ra khỏi nguồn chọn, độc lập với quy tắc nhận số chính.', recommend: '<span class="hl-green">Bật</span> để giữ phân phối tự nhiên.' },
  g_seed: { title: 'Seed ngẫu nhiên', explain: 'Đặt 0 để ngẫu nhiên mỗi lần phân tích; đặt >0 để tái lập cố định.', recommend: "<span class='hl-green'>0</span>" },
  g_genConstraint: { title: 'Bật/tắt nhóm Ràng buộc theo 3 loại xổ số', explain: 'Công tắc nhóm 1: các thiết lập ràng buộc riêng cho Lotto / Mega / Power. Tắt = thuật toán “Ngẫu nhiên theo Bộ sinh” bỏ qua toàn bộ nhóm này.', recommend: '<span class="hl-green">Bật</span> để dùng ràng buộc theo đài; tắt nếu chỉ muốn kiểm tra phần cấu trúc.' },
  g_genStructure: { title: 'Bật/tắt nhóm Cấu trúc & Thông số bộ sinh', explain: 'Công tắc nhóm 2: tỷ lệ cấu trúc, thông số bộ sinh vé và seed. Tắt = bộ sinh bỏ qua toàn bộ nhóm này (sinh ngẫu nhiên đơn giản hơn).', recommend: '<span class="hl-green">Bật</span> cho nhu cầu thường ngày.' },
  g_genAccept: { title: 'Bật/tắt nhóm Quy tắc Nhận / Loại', explain: 'Công tắc nhóm 3: cho phép nhận số kỳ trước, số liên tiếp, trùng đuôi, lệch số và mở rộng dữ liệu. Tắt = bộ sinh không áp các quy tắc nhận/loại này.', recommend: '<span class="hl-green">Bật</span> (mặc định = Nhận) để giữ đặc trưng tự nhiên.' },
  g_acceptLastDraw: { title: 'Nhận số kỳ trước (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép các số vừa ra ở kỳ liền trước tiếp tục xuất hiện trong dãy sinh theo Bộ sinh. TẮT = loại các số kỳ trước khỏi ứng viên, trừ số được khoá thủ công. “Ngẫu nhiên hoàn toàn” bỏ qua thiết lập này.', recommend: "<span class='hl-green'>Bật</span> để không áp đặt quy tắc loại trừ; <span class='hl-yellow'>Tắt</span> nếu muốn thử dãy không chứa số kỳ trước." },
  g_allowConsecutive: { title: 'Nhận số liên tiếp (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép dãy có cặp số hơn kém nhau đúng 1 (như 10–11, 21–22) xuất hiện trong kết quả. TẮT = loại mọi ứng viên có ít nhất một cặp liền kề.', recommend: "<span class='hl-green'>Bật</span> để thuật toán chạy chuẩn; <span class='hl-yellow'>Tắt</span> nếu muốn dãy phân tán." },
  g_allowSameTail: { title: 'Nhận trùng đuôi (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép dãy có 2–3 số trùng chữ số đuôi (vd 01–11–21), vẫn tuân thủ giới hạn "Cùng đuôi tối đa" trong Cài đặt. TẮT = loại mọi dãy trùng đuôi.', recommend: "<span class='hl-green'>Bật</span> để giữ đặc trưng tự nhiên; <span class='hl-yellow'>Tắt</span> khi cần tối đa độ phân tán đuôi." },
  g_allowSkew: { title: 'Lệch số (hướng lớn / nhỏ)', explain: 'Mặc định TẮT: bộ sinh giữ liên kết thuật toán chuẩn với dãy cân bằng quanh trung vị. BẬT: mỗi dãy được luân phiên đẩy lệch về phía số lớn hoặc số nhỏ (dạng dãy "lệch cao" / "lệch thấp"), giúp đa dạng cấu trúc — vẫn tuân thủ Khóa số, Hàng chục và Biên 5K.', recommend: "<span class='hl-green'>Bật</span> khi muốn thử cấu trúc cực trị; <span class='hl-yellow'>Tắt</span> cho dãy cân bằng thông thường." },
  g_extendData: { title: 'Mở rộng dữ liệu (giới hạn kỳ đồng bộ)', explain: 'Mặc định TẮT: mỗi lần đồng bộ chỉ giữ tối đa 350 kỳ gần nhất cho mỗi đài để ứng dụng nhẹ và nhanh. BẬT: cho phép nhập số kỳ tối đa (350–3000) — dữ liệu khi nhập tay, gộp file hoặc Web→data sẽ được giữ tới giới hạn này.', recommend: "<span class='hl-green'>Tắt</span> cho thiết bị yếu; <span class='hl-yellow'>Bật</span> khi cần phân tích chuỗi dài hơn 350 kỳ." },

  uiThemeMode: { title: 'Chế độ Giao diện hiển thị', explain: 'Cho phép chuyển linh hoạt giữa 3 tông hiển thị: Tối (Neon Obsidian), Hòa trộn (Khung điều khiển Sáng + Ma trận/Biểu đồ Tối giữ nguyên độ tương phản cao) và Sáng (Toàn bộ nền sáng dễ nhìn ban ngày).', effect: 'Tự động đồng bộ 5 màu bảng chọn ma trận theo tông tương ứng và lưu vào bộ nhớ cục bộ lẫn file Sao lưu.', recommend: "<span class='hl-green'>Hòa trộn</span> nếu dùng ban ngày nhưng muốn soi ma trận/biểu đồ tối rõ nét." },
  fltFollowup: { title: 'Cặp đi cùng & số ra sau', explain: 'Khi bấm vào một số khả thi ở bảng/lưới, hệ thống thống kê các số hay xuất hiện cùng hoặc theo sau ngay kỳ kế tiếp.', effect: 'Giúp quan sát các cặp từng xuất hiện cùng hoặc theo sau nhau trong lịch sử.', recommend: 'Chỉ dùng để tham khảo mô tả; không suy ra khả năng ra của kỳ tiếp theo.' },
  fltLatestFollow: { title: 'Số gộp sau kỳ mới nhất (Top 10–30)', explain: 'Gộp mọi kỳ trong dữ liệu có chứa ít nhất một số của kỳ mới nhất, đếm các số xuất hiện ngay kỳ kế tiếp rồi lấy Top N số có tần suất cao nhất — chọn N trong 10/15/20/25/30 (mặc định 15).', effect: 'Cho thấy nhóm số từng theo sau các số vừa ra nhiều nhất trong lịch sử, kèm số kỳ đối chiếu.', recommend: 'Chỉ là thống kê mô tả lịch sử; không dự đoán kết quả kỳ tới.' },
  convSearchInputs: { title: 'Tìm theo mẫu hàng chục & QĐ', explain: 'Tra cứu nhanh các mẫu phân bổ hàng chục (VD: 0-1-2-2-3) và xem tần suất xuất hiện trong biên kỳ đang chọn hoặc 30 kỳ gần nhất.', effect: 'Bấm một dòng mẫu hoặc chip mẫu phổ biến để điền vào ô tra cứu. Mẫu quy đổi = 0 hiển thị top 20 theo tần suất 30 kỳ.', recommend: 'Chỉ dùng để quan sát lịch sử; không suy ra khả năng ra của kỳ tiếp theo.' },
};
