'use strict';
/* ==================================================================
   CVN SYSTEM — CONFIG, WEIGHTS, PRESETS & TOOLTIP DICTIONARY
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
    maxOverlap: 2,
    topCap: 0,
    diversityPenalty: 0.55,
    bestOfN: 32,
    bestOfNAttempts: 80,
    maxAttempts: 1500,
    maxSpecRepeat: 2,
    allowConsecutive: true,
    allowSameTail: true,
    allowSkew: false,
    defaultsRev: 5,
    twoOptEnable: true,
    twoOptIterations: 40,
    coverageTarget: 0.72,
    seed: 0,
    acceptLastDraw: true,
    extendData: false,
    extendedMaxDraws: 500,
    enabledFeatures: { f1: true, f2: true, f3: true, f4: true, f5: true, f6: true, f7: true, f8: true }
  },
  games: {
    lotto: {
      shortWin: 10,
      medWin: 50,
      longWin: 120,
      kdeBandwidth: 2.0,
      hawkesAlpha: 0.8,
      hawkesBeta: 0.22,
      w1: 0.95,
      w2: -0.9,
      w3: 1.7,
      w4: 1.35,
      w5: -1.7,
      w6: -0.05,
      w7: -1.8,
      w8: 0.65,
      minThreshold: 0.45
    },
    mega: {
      shortWin: 15,
      medWin: 60,
      longWin: 100,
      kdeBandwidth: 1.5,
      hawkesAlpha: 0.6,
      hawkesBeta: 0.22,
      w1: 0.8,
      w2: -0.3,
      w3: 0.75,
      w4: -0.7,
      w5: 1.0,
      w6: -0.7,
      w7: -0.8,
      w8: -0.95,
      minThreshold: 0.45
    },
    power: {
      shortWin: 15,
      medWin: 35,
      longWin: 120,
      kdeBandwidth: 1.5,
      hawkesAlpha: 0.6,
      hawkesBeta: 0.22,
      w1: -0.7,
      w2: -0.25,
      w3: -0.75,
      w4: 0.35,
      w5: -1.4,
      w6: 1.4,
      w7: 1.8,
      w8: -1.3,
      minThreshold: 0.45
    }
  },
  spec12: {
    shortWin: 8,
    medWin: 40,
    longWin: 80,
    kdeBandwidth: 1.0,
    hawkesAlpha: 0.9,
    hawkesBeta: 0.20,
    l2Reg: 0.01,
    w1: 0.15,
    w2: 0.25,
    w3: -1.25,
    w4: -0.3,
    w5: 0.8,
    w6: -0.5,
    w7: 0.5,
    w8: -0.3,
    w9: 1.0,
    minThreshold: 0.45
  }
};

// Bộ tham số tinh chỉnh riêng cho từng preset (300 kỳ 535/645/655): mỗi phong cách
// có bộ trùng cao nhất của chính nó thay vì dùng chung một bộ cho mọi game.
const TUNED_PRESETS = {
  near: {
    games: {
      lotto: { shortWin: 10, medWin: 28, longWin: 70, kdeBandwidth: 2.0, hawkesAlpha: 1.0, hawkesBeta: 0.22, w1: 2.75, w2: 0.3, w3: 0.3, w4: 0.35, w5: 1.75, w6: 1.3, w7: 1.8, w8: 1.5, minThreshold: 0.42 },
      mega: { shortWin: 12, medWin: 35, longWin: 80, kdeBandwidth: 2.0, hawkesAlpha: 1.0, hawkesBeta: 0.18, w1: 3.3, w2: 1.95, w3: 1.0, w4: 0.15, w5: 3.35, w6: 1.75, w7: 0.55, w8: -0.35, minThreshold: 0.42 },
      power: { shortWin: 12, medWin: 28, longWin: 80, kdeBandwidth: 1.5, hawkesAlpha: 1.1, hawkesBeta: 0.22, w1: 2.1, w2: 1.4, w3: -0.3, w4: 0.1, w5: 1.35, w6: 1.4, w7: 0.8, w8: 0.9, minThreshold: 0.42 }
    },
    spec12: { shortWin: 10, medWin: 32, longWin: 75, kdeBandwidth: 1.0, hawkesAlpha: 0.9, hawkesBeta: 0.20, l2Reg: 0.01, w1: 2.35, w2: 0.45, w3: -0.4, w4: -0.8, w5: 1.9, w6: 1.85, w7: -0.95, w8: 0.4, w9: 1.7, minThreshold: 0.42 }
  },
  far: {
    games: {
      lotto: { shortWin: 25, medWin: 70, longWin: 140, kdeBandwidth: 2.4, hawkesAlpha: 1.0, hawkesBeta: 0.22, w1: -1.65, w2: 1.0, w3: 1.4, w4: 1.65, w5: -2.4, w6: -0.25, w7: -0.9, w8: 0.7, minThreshold: 0.45 },
      mega: { shortWin: 20, medWin: 60, longWin: 110, kdeBandwidth: 2.0, hawkesAlpha: 0.8, hawkesBeta: 0.22, w1: -1.1, w2: 0.1, w3: 0.65, w4: 3.0, w5: -1.6, w6: -0.2, w7: 0.65, w8: 0.3, minThreshold: 0.45 },
      power: { shortWin: 25, medWin: 60, longWin: 120, kdeBandwidth: 2.4, hawkesAlpha: 1.0, hawkesBeta: 0.15, w1: -2.6, w2: -1.4, w3: 2.35, w4: 1.65, w5: -3.4, w6: 0.9, w7: -1.05, w8: 0.1, minThreshold: 0.45 }
    },
    spec12: { shortWin: 15, medWin: 35, longWin: 105, kdeBandwidth: 1.0, hawkesAlpha: 0.9, hawkesBeta: 0.20, l2Reg: 0.01, w1: -2.75, w2: 0.95, w3: -0.7, w4: 2.3, w5: -2.65, w6: 1.9, w7: -0.85, w8: -0.6, w9: 1.7, minThreshold: 0.45 }
  },
  markov: {
    games: {
      lotto: { shortWin: 20, medWin: 55, longWin: 120, kdeBandwidth: 2.0, hawkesAlpha: 1.0, hawkesBeta: 0.15, w1: -0.75, w2: 0.9, w3: 0.9, w4: 0.4, w5: 0.75, w6: 2.15, w7: 2.95, w8: 2.9, minThreshold: 0.42 },
      mega: { shortWin: 20, medWin: 55, longWin: 120, kdeBandwidth: 2.4, hawkesAlpha: 0.6, hawkesBeta: 0.22, w1: 1.05, w2: -0.4, w3: 0.5, w4: 1.35, w5: 0.15, w6: 1.6, w7: 2.1, w8: 3.05, minThreshold: 0.42 },
      power: { shortWin: 20, medWin: 45, longWin: 80, kdeBandwidth: 2.0, hawkesAlpha: 1.0, hawkesBeta: 0.22, w1: 1.05, w2: -0.7, w3: 0.65, w4: 0.1, w5: 0.45, w6: 2.6, w7: 2.55, w8: 2.25, minThreshold: 0.42 }
    },
    spec12: { shortWin: 15, medWin: 45, longWin: 95, kdeBandwidth: 1.0, hawkesAlpha: 0.9, hawkesBeta: 0.20, l2Reg: 0.01, w1: 0.8, w2: -0.45, w3: -0.7, w4: -0.95, w5: -0.6, w6: 1.9, w7: 2.8, w8: 1.95, w9: 2.75, minThreshold: 0.42 }
  }
};

const ALGO_PRESETS = {
  balanced: { label: '⚖️ Cân bằng (8F)', desc: 'Bộ trùng cao nhất 300 kỳ cho từng đài: Lotto 10/50/120, Mega 15/60/100, Power 15/35/120 với trọng số F1–F8 riêng' },
  near: { label: '🔥 Gần (Hawkes Burst)', desc: 'Tinh chỉnh riêng từng đài: ưu tiên F1/F5 ngắn hạn và lặp kỳ gần (Lotto 10/28/70, Mega 12/35/80, Power 12/28/80)' },
  far: { label: '❄️ Xa (Ép số lạnh)', desc: 'Tinh chỉnh riêng từng đài: trọng số âm F1 & F5 ép số lạnh, tăng F4 KDE Gap & baseline F3 (cửa sổ 20–25/60–70/110–140)' },
  blend: { label: '🌀 Hòa trộn 3 Cực (Nóng·Trung·Lạnh)', desc: 'Phủ cân bằng cả 3 nhóm Số Nóng (BURST), Trung tính (REGULAR) và Lâu ra (DORMANT) kết hợp 40% Gần · 40% Cân bằng · 20% Xa' },
  markov: { label: '🔗 Markov & Co-oc Sâu', desc: 'Tinh chỉnh riêng từng đài: tăng cường Markov bậc 1–2 (F6, F7) và cộng hưởng Co-oc kỳ liền trước (F8)' }
};

function normalizeEnabledFeatures(rawEf) {
  const out = { f1: true, f2: true, f3: true, f4: true, f5: true, f6: true, f7: true, f8: true };
  if (rawEf && typeof rawEf === 'object') {
    let anyOn = false;
    for (let i = 1; i <= 8; i++) {
      const k = 'f' + i;
      if (rawEf[k] !== undefined) out[k] = rawEf[k] !== false;
      if (out[k]) anyOn = true;
    }
    if (!anyOn) {
      for (let i = 1; i <= 8; i++) out['f' + i] = true;
    }
  }
  return out;
}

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

function buildPresetWeights(mode) {
  const w = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS));
  if (mode === 'blend') {
    const wNear = buildPresetWeights('near');
    const wBal = buildPresetWeights('balanced');
    const wFar = buildPresetWeights('far');
    const intKeys = new Set(['shortWin', 'medWin', 'longWin']);
    const mix = (target, n, b, f) => {
      Object.keys(target).forEach(k => {
        const raw = 0.40 * (Number(n[k]) || 0) + 0.40 * (Number(b[k]) || 0) + 0.20 * (Number(f[k]) || 0);
        target[k] = intKeys.has(k) ? Math.round(raw) : Math.round(raw * 1000) / 1000;
      });
    };
    ['lotto', 'mega', 'power'].forEach(g => mix(w.games[g], wNear.games[g], wBal.games[g], wFar.games[g]));
    mix(w.spec12, wNear.spec12, wBal.spec12, wFar.spec12);
  } else if (TUNED_PRESETS[mode]) {
    const t = TUNED_PRESETS[mode];
    ['lotto', 'mega', 'power'].forEach(g => Object.assign(w.games[g], t.games[g]));
    Object.assign(w.spec12, t.spec12);
  }
  return w;
}

const isCvnAlgo = algo => algo === 'algo1' || String(algo || '').startsWith('algo1_');

function getCustomPresetNameFromAlgo(algo) {
  const s = String(algo || '');
  return s.startsWith('algo1_custom:') ? s.slice(13) : '';
}

function getAlgoPresetMode(algo) {
  const s = String(algo || '');
  if (!s.startsWith('algo1_') || s.startsWith('algo1_custom:')) return null;
  const m = s.slice(6);
  return ALGO_PRESETS[m] ? m : null;
}

const _presetCache = {};
function getPresetWeights(mode) {
  if (!_presetCache[mode]) _presetCache[mode] = buildPresetWeights(mode);
  return _presetCache[mode];
}

const WEIGHTS_KEY = 'cvn_algo_weights_v11';
const LEGACY_WEIGHTS_KEY = 'cvn_algo_weights_v10';
const CUSTOM_PRESETS_KEY = 'cvn_custom_presets_v10';
const PRESET12_KEY = 'cvn_spec12_presets_v1';
const PSO_MAIN_RUNS_KEY = 'cvn_pso_main_runs_v1';
const CUSTOM_12SO_KEY = 'cvn_spec12_custom_draws_v1';

function _clampNum(v, lo, hi, fb) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb;
}

function _migrateGameWeights(rawG, defG) {
  const out = { ...defG };
  if (!rawG || typeof rawG !== 'object') return out;
  // Legacy L1–L4 -> 8F mapping if importing v10 config
  if (rawG.w1 === undefined && rawG.l1_shortWindow !== undefined) {
    out.shortWin = _clampNum(rawG.l1_shortWindow, 3, 60, defG.shortWin);
    out.longWin = _clampNum(rawG.l1_longWindow, 20, 350, defG.longWin);
    out.medWin = Math.round((out.shortWin + out.longWin) / 2);
    const l1w = Number(rawG.l4_w1 ?? 0.35), l2w = Number(rawG.l4_w2 ?? 0.25), l3w = Number(rawG.l4_w3 ?? 0.40);
    const fqW = Number(rawG.l1_freqWeight ?? 0.45), gpW = Number(rawG.l1_gapWeight ?? 0.55);
    out.w1 = Math.round(l1w * fqW * 6 * 100) / 100;
    out.w2 = Math.round(l1w * fqW * 4.5 * 100) / 100;
    out.w3 = Math.round(l1w * fqW * 3.0 * 100) / 100;
    out.w4 = Math.round(l1w * gpW * 6.5 * 100) / 100;
    out.w5 = rawG.l4_antiRepeatPenalty !== undefined && rawG.l4_antiRepeatPenalty < 0.6 ? -0.4 : 1.0;
    out.w6 = Math.round(l3w * Number(rawG.l3_order1Weight ?? 0.4) * 5 * 100) / 100;
    out.w7 = Math.round(l3w * Number(rawG.l3_order2Weight ?? 0.6) * 3.5 * 100) / 100;
    out.w8 = Math.round(l2w * 2.8 * 100) / 100;
    out.minThreshold = _clampNum(rawG.l4_minThreshold, 0.05, 0.9, defG.minThreshold);
    return out;
  }
  out.shortWin = Math.round(_clampNum(rawG.shortWin, 3, 60, defG.shortWin));
  out.medWin = Math.round(_clampNum(rawG.medWin, out.shortWin, 150, defG.medWin));
  out.longWin = Math.round(_clampNum(rawG.longWin, out.medWin, 350, defG.longWin));
  out.kdeBandwidth = _clampNum(rawG.kdeBandwidth, 0.3, 8.0, defG.kdeBandwidth);
  out.hawkesAlpha = _clampNum(rawG.hawkesAlpha, 0.05, 3.0, defG.hawkesAlpha);
  out.hawkesBeta = _clampNum(rawG.hawkesBeta, 0.02, 1.0, defG.hawkesBeta);
  for (let i = 1; i <= 8; i++) {
    const k = 'w' + i;
    out[k] = Math.round(_clampNum(rawG[k], -5, 5, defG[k]) * 1000) / 1000;
  }
  out.minThreshold = _clampNum(rawG.minThreshold, 0.05, 0.9, defG.minThreshold);
  return out;
}

function _migrateSpec12Weights(rawS, defS) {
  const out = { ...defS };
  if (!rawS || typeof rawS !== 'object') return out;
  out.shortWin = Math.round(_clampNum(rawS.shortWin, 3, 40, defS.shortWin));
  out.medWin = Math.round(_clampNum(rawS.medWin, out.shortWin, 100, defS.medWin));
  out.longWin = Math.round(_clampNum(rawS.longWin, out.medWin, 300, defS.longWin));
  out.kdeBandwidth = _clampNum(rawS.kdeBandwidth, 0.2, 5.0, defS.kdeBandwidth);
  out.hawkesAlpha = _clampNum(rawS.hawkesAlpha, 0.05, 3.0, defS.hawkesAlpha);
  out.hawkesBeta = _clampNum(rawS.hawkesBeta, 0.02, 1.0, defS.hawkesBeta);
  out.l2Reg = _clampNum(rawS.l2Reg, 0, 0.5, defS.l2Reg);
  for (let i = 1; i <= 9; i++) {
    const k = 'w' + i;
    out[k] = Math.round(_clampNum(rawS[k], -3, 3, defS[k]) * 1000) / 1000;
  }
  out.minThreshold = _clampNum(rawS.minThreshold, 0.05, 0.9, defS.minThreshold);
  return out;
}

const DRAW_LIMIT_BASE = 350;
const DRAW_LIMIT_MAX = 3000;
function getMaxDrawLimit() {
  try {
    const g = (typeof CVN !== 'undefined' && CVN.weights && CVN.weights.global) || DEFAULT_WEIGHTS.global;
    if (g && g.extendData === true) {
      const n = parseInt(g.extendedMaxDraws, 10);
      if (Number.isFinite(n)) return Math.max(DRAW_LIMIT_BASE, Math.min(DRAW_LIMIT_MAX, n));
    }
  } catch {}
  return DRAW_LIMIT_BASE;
}

function normalizeImportedWeights(raw) {
  if (!raw || typeof raw !== 'object' || (!raw.global && !raw.games && !raw.spec12)) {
    throw new Error('Cấu hình không đúng định dạng');
  }
  const merged = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS));
  if (raw.global) {
    const pg = raw.global, mg = merged.global;
    if (pg.convFreq30Target && typeof pg.convFreq30Target === 'object') Object.assign(mg.convFreq30Target, pg.convFreq30Target);
    ['sumBound5K', 'ticketSum'].forEach(k => {
      if (pg[k]) ['lotto', 'mega', 'power'].forEach(t => { if (pg[k][t]) Object.assign(mg[k][t], pg[k][t]); });
    });
    ['maxSameParity', 'maxSameTail', 'maxSameDecade', 'maxOverlap', 'diversityPenalty', 'bestOfN', 'bestOfNAttempts', 'maxAttempts', 'maxSpecRepeat', 'twoOptEnable', 'twoOptIterations', 'coverageTarget', 'seed'].forEach(k => {
      if (pg[k] !== undefined) mg[k] = pg[k];
    });
    if (pg.topCap !== undefined) mg.topCap = Math.max(0, Math.min(6, Math.round(Number(pg.topCap) || 0)));
    if (pg.allowConsecutive !== undefined) mg.allowConsecutive = pg.allowConsecutive !== false;
    if (pg.allowSameTail !== undefined) mg.allowSameTail = pg.allowSameTail !== false;
    if (pg.allowSkew !== undefined) mg.allowSkew = pg.allowSkew === true;
    if (pg.acceptLastDraw !== undefined) mg.acceptLastDraw = pg.acceptLastDraw !== false;
    if (pg.extendData !== undefined) mg.extendData = pg.extendData === true;
    if (pg.extendedMaxDraws !== undefined) mg.extendedMaxDraws = Math.max(DRAW_LIMIT_BASE, Math.min(DRAW_LIMIT_MAX, parseInt(pg.extendedMaxDraws, 10) || 500));
    if (pg.enabledFeatures && typeof pg.enabledFeatures === 'object') mg.enabledFeatures = normalizeEnabledFeatures(pg.enabledFeatures);
  }
  if (raw.games) {
    ['lotto', 'mega', 'power'].forEach(k => {
      merged.games[k] = _migrateGameWeights(raw.games[k], merged.games[k]);
    });
  }
  if (raw.spec12) {
    merged.spec12 = _migrateSpec12Weights(raw.spec12, merged.spec12);
  }
  ['lotto', 'mega', 'power'].forEach(type => {
    merged.global.convFreq30Target[type] = normalizeConv30Range(merged.global.convFreq30Target[type]);
  });
  return merged;
}

function loadCustomPresets() {
  try {
    const stored = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (stored === null && typeof DEFAULT_EXPORTED_CONFIG === 'object' && DEFAULT_EXPORTED_CONFIG && DEFAULT_EXPORTED_CONFIG.customPresets && typeof DEFAULT_EXPORTED_CONFIG.customPresets === 'object' && !Array.isArray(DEFAULT_EXPORTED_CONFIG.customPresets)) {
      return JSON.parse(JSON.stringify(DEFAULT_EXPORTED_CONFIG.customPresets));
    }
    const raw = JSON.parse(stored || '{}');
    return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  } catch { return {}; }
}

function saveCustomPresets(map) {
  try { localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(map || {})); return true; } catch { return false; }
}

function loadSpec12Presets() {
  try {
    const stored = localStorage.getItem(PRESET12_KEY);
    const arr = stored ? JSON.parse(stored) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function saveSpec12Presets(list) {
  try { localStorage.setItem(PRESET12_KEY, JSON.stringify(Array.isArray(list) ? list : [])); return true; } catch { return false; }
}

function loadPsoMainRuns() {
  try {
    const arr = JSON.parse(localStorage.getItem(PSO_MAIN_RUNS_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}
function savePsoMainRuns(list) {
  try { localStorage.setItem(PSO_MAIN_RUNS_KEY, JSON.stringify(Array.isArray(list) ? list : [])); return true; } catch { return false; }
}

function withGlobalRuntimeFlags(baseWeights, srcWeights = null) {
  const srcG = (srcWeights || (typeof CVN !== 'undefined' && CVN.weights) || DEFAULT_WEIGHTS).global || DEFAULT_WEIGHTS.global;
  const baseG = baseWeights?.global || DEFAULT_WEIGHTS.global;
  return {
    ...baseWeights,
    global: {
      ...baseG,
      topCap: Math.max(0, Math.min(6, Math.round(Number(srcG.topCap) || 0))),
      acceptLastDraw: srcG.acceptLastDraw !== false,
      allowConsecutive: srcG.allowConsecutive !== false,
      allowSameTail: srcG.allowSameTail !== false,
      allowSkew: srcG.allowSkew === true,
      extendData: srcG.extendData === true,
      extendedMaxDraws: Math.max(DRAW_LIMIT_BASE, Math.min(DRAW_LIMIT_MAX, parseInt(srcG.extendedMaxDraws, 10) || 500)),
      enabledFeatures: normalizeEnabledFeatures(srcG.enabledFeatures)
    }
  };
}

function resolveWeightsForTag(tag) {
  const t = String(tag || '');
  const activeW = (typeof CVN !== 'undefined' && CVN.weights) ? CVN.weights : DEFAULT_WEIGHTS;
  if (!t || t === 'algo1' || t === 'custom') return { weights: activeW, label: 'Theo Cài đặt', tag: '' };
  const cName = t.startsWith('algo1_custom:') ? t.slice(13) : (t.startsWith('saved:') ? t.slice(6) : '');
  if (cName) {
    const map = loadCustomPresets();
    if (map[cName]) {
      try { return { weights: withGlobalRuntimeFlags(normalizeImportedWeights(map[cName]), activeW), label: cName, tag: 'saved:' + cName }; } catch {}
    }
    return { weights: activeW, label: 'Theo Cài đặt', tag: '' };
  }
  const pm = t.startsWith('algo1_') ? t.slice(6) : t;
  if (ALGO_PRESETS[pm]) return { weights: withGlobalRuntimeFlags(getPresetWeights(pm), activeW), label: ALGO_PRESETS[pm].label, tag: pm };
  return { weights: activeW, label: 'Theo Cài đặt', tag: '' };
}

function refreshPresetSelectOptions() {
  const map = loadCustomPresets(), names = Object.keys(map).sort((a, b) => a.localeCompare(b, 'vi'));
  const escH = s => (typeof Utils !== 'undefined' && Utils.escapeHtml) ? Utils.escapeHtml(s) : String(s || '');
  const escA = s => (typeof Utils !== 'undefined' && Utils.escapeAttr) ? Utils.escapeAttr(s) : String(s || '');
  const algoGrp = document.getElementById('algoCustomPresetsGroup');
  if (algoGrp) {
    const algoSel = document.getElementById('algoSelect'), prev = algoSel?.value || 'algo1';
    algoGrp.innerHTML = names.map(n => `<option value="${escA('algo1_custom:' + n)}">&nbsp;&nbsp;├─ 🧩 ${escH(n)}</option>`).join('');
    algoGrp.style.display = names.length ? '' : 'none';
    if (algoSel) {
      const exists = [...algoSel.options].some(o => o.value === prev);
      algoSel.value = exists ? prev : 'algo1';
    }
  }
  const fltGrp = document.getElementById('feasibleCustomPresetsGroup');
  if (fltGrp) {
    const fltSel = document.getElementById('feasiblePresetSelect'), prev = fltSel?.value || 'custom';
    fltGrp.innerHTML = names.map(n => `<option value="${escA('saved:' + n)}">🧩 ${escH(n)}</option>`).join('');
    fltGrp.style.display = names.length ? '' : 'none';
    if (fltSel) {
      const exists = [...fltSel.options].some(o => o.value === prev);
      fltSel.value = exists ? prev : 'custom';
    }
  }
}

function migrateWeightsDefaults(w) {
  if (!w || typeof w !== 'object' || !w.global) return false;
  const g = w.global;
  const rev = Number(g.defaultsRev) || 1;
  if (rev >= 5) return false;
  if (rev < 3) {
    /* rev 3: mặc định "Nhận" — cho phép tái xuất, liên tiếp, trùng đuôi */
    g.acceptLastDraw = true;
    g.allowConsecutive = true;
    g.allowSameTail = true;
    g.allowSkew = g.allowSkew === true;
    g.extendData = g.extendData === true;
  }
  if (rev < 4) {
    /* rev 4: giới hạn hiệu chỉnh theo 300 kỳ — chỉ thay ô vẫn đang đúng mức mặc định cũ */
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
  /* rev 5: trọng số mô hình tinh chỉnh 300 kỳ — chỉ thay game/spec12 vẫn đang đúng mức cũ */
  const oldGames = {
    lotto: { shortWin: 15, medWin: 50, longWin: 100, kdeBandwidth: 2.0, hawkesAlpha: 0.8, hawkesBeta: 0.15, w1: 1.2, w2: 0.9, w3: 0.6, w4: 1.4, w5: 1.1, w6: 0.8, w7: 0.5, w8: 0.7, minThreshold: 0.45 },
    mega: { shortWin: 15, medWin: 50, longWin: 100, kdeBandwidth: 2.0, hawkesAlpha: 0.8, hawkesBeta: 0.15, w1: 1.1, w2: 0.9, w3: 0.7, w4: 1.4, w5: 1.0, w6: 0.8, w7: 0.5, w8: 0.7, minThreshold: 0.45 },
    power: { shortWin: 15, medWin: 50, longWin: 100, kdeBandwidth: 2.0, hawkesAlpha: 0.8, hawkesBeta: 0.15, w1: 1.1, w2: 0.9, w3: 0.7, w4: 1.4, w5: 1.0, w6: 0.8, w7: 0.5, w8: 0.7, minThreshold: 0.45 }
  };
  const oldSpec12 = { shortWin: 10, medWin: 30, longWin: 80, kdeBandwidth: 1.0, hawkesAlpha: 0.9, hawkesBeta: 0.20, l2Reg: 0.01, w1: 1.0, w2: 0.8, w3: 0.5, w4: 1.2, w5: 1.1, w6: 0.9, w7: 0.6, w8: 0.5, w9: 0.8, minThreshold: 0.45 };
  const sameAs = (obj, ref) => obj && typeof obj === 'object' &&
    Object.keys(ref).every(k => (obj[k] === undefined || Math.abs(Number(obj[k]) - ref[k]) < 1e-9));
  if (w.games && typeof w.games === 'object') {
    ['lotto', 'mega', 'power'].forEach(t => {
      if (sameAs(w.games[t], oldGames[t])) w.games[t] = { ...DEFAULT_WEIGHTS.games[t] };
    });
  }
  if (sameAs(w.spec12, oldSpec12)) w.spec12 = { ...DEFAULT_WEIGHTS.spec12 };
  g.defaultsRev = 5;
  return true;
}

function loadWeights() {
  let w;
  try {
    let raw = localStorage.getItem(WEIGHTS_KEY);
    if (!raw) raw = localStorage.getItem(LEGACY_WEIGHTS_KEY);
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
  chung_convFreq30: { title: 'Tần suất dạng quy đổi (30 kỳ)', explain: 'Số lần mẫu hàng chục (VD: 0 1 2 2 3) của dãy đã xuất hiện trong 30 kỳ quay gần nhất.', effect: 'Nhập một số 0–6 để khớp chính xác, hoặc nhập khoảng (VD: 2–4). Để trống hoặc dùng dấu – để không giới hạn.', recommend: "<span class='hl-green'>Để trống</span> để không giới hạn; có thể thử khoảng 1–3" },
  chung_sumBound5K: { title: 'Tổng biên 5K (Từ – Đến)', explain: 'Tổng số lần xuất hiện trong 5 kỳ gần nhất của tất cả các số trên 1 dãy.', effect: 'Giới hạn độ nóng/lạnh tổng thể của cả dãy số trong 5 kỳ gần nhất.', recommend: "Lotto: <span class='hl-green'>0–8</span> · Mega/Power: <span class='hl-green'>0–9</span> (300 kỳ gần nhất: cao nhất 8–9)" },
  chung_ticketSum: { title: 'Tổng các số trong dãy', explain: 'Tổng cộng giá trị các con số chính trên một dãy vé.', effect: 'Loại bỏ các dãy quá nhỏ hoặc quá lớn bất thường so với phân phối thống kê.', recommend: "Lotto: <span class='hl-green'>42–144</span> · Mega: <span class='hl-green'>66–225</span> · Power: <span class='hl-green'>83–270</span> (phủ 100% kỳ thật của 300 kỳ gần nhất)" },
  g_maxSameParity: { title: 'Tỷ lệ Chẵn / Lẻ tối đa', explain: 'Số lượng tối đa các số cùng tính chẵn hoặc lẻ trong cùng một dãy.', recommend: "Lotto/Mega/Power: <span class='hl-green'>5</span> — mức 4 từng loại oan 15–21% kỳ thật của Mega/Power" },
  g_maxSameTail: { title: 'Cùng đuôi tối đa', explain: 'Số lượng tối đa các số có cùng chữ số tận cùng trong 1 dãy.', recommend: "<span class='hl-green'>2–3</span>" },
  g_maxSameDecade: { title: 'Cùng hàng chục tối đa', explain: 'Số lượng tối đa các số nằm trong cùng một hàng chục khi chưa khoá hàng.', recommend: "<span class='hl-green'>4</span> — khớp mức cao nhất quan sát được trong 300 kỳ gần nhất" },
  g_maxOverlap: { title: 'Trùng tối đa giữa các dãy', explain: 'Số lượng số giống nhau tối đa giữa 2 dãy bất kỳ trong phiên phân tích.', recommend: "<span class='hl-green'>2–3</span>" },
  g_topCap: { title: 'Chặn dồn top', explain: 'Giới hạn số dãy tối đa mà một số có thể xuất hiện trong toàn bộ bộ vé hiện tại. Giúp tránh dồn vé vào vài số điểm cao. 0 = tắt (mặc định).', recommend: "<span class='hl-green'>2–3</span> khi tạo nhiều dãy" },
  g_diversityPenalty: { title: 'Diversity Penalty (Phạt lặp)', explain: 'Giảm trọng số của số đã được chọn vào các dãy trước, giúp bộ vé phủ đều hơn.', formula: "score' = score × (1 - penalty)^used", recommend: "<span class='hl-green'>0.4 – 0.65</span>" },
  g_coverageTarget: { title: 'Mục tiêu phủ số', explain: 'Tỷ lệ tập số nguồn cần phủ khi sinh nhiều dãy.', recommend: "<span class='hl-green'>0.65 – 0.80</span>" },
  g_bestOfN: { title: 'Best-of-N', explain: 'Sinh N dãy ứng viên hợp lệ rồi chọn dãy có tổng điểm cao nhất.', recommend: "<span class='hl-green'>20 – 40</span>" },
  g_bestOfNAttempts: { title: 'Số lần thử / ứng viên', explain: 'Số vòng thử tối đa để tìm 1 ứng viên thoả mãn mọi ràng buộc.', recommend: "<span class='hl-green'>60 – 100</span>" },
  g_maxAttempts: { title: 'Max Attempts (Fallback)', explain: 'Số lần thử tối đa ở vòng dự phòng.', recommend: "<span class='hl-green'>1000 – 2000</span>" },
  g_maxSpecRepeat: { title: 'Max Số ĐB lặp (Lotto)', explain: 'Số lần tối đa 1 số đặc biệt được lặp lại trong cùng 1 bộ 6 hàng.', recommend: "<span class='hl-green'>2</span>" },
  g_twoOptEnable: { title: '2-opt Local Search', explain: 'Hoán đổi từng số trong dãy để tìm tổ hợp điểm cao hơn nhưng vẫn đạt đủ ràng buộc.', recommend: "<span class='hl-green'>Bật</span>" },
  g_twoOptIterations: { title: '2-opt Iterations', explain: 'Số vòng lặp tối ưu cục bộ tối đa cho mỗi ứng viên.', recommend: "<span class='hl-green'>30 – 50</span>" },
  g_seed: { title: 'Seed ngẫu nhiên', explain: 'Đặt 0 để ngẫu nhiên mỗi lần phân tích; đặt >0 để tái lập cố định.', recommend: "<span class='hl-green'>0</span>" },
  g_acceptLastDraw: { title: 'Nhận số kỳ trước (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép các số vừa ra ở kỳ liền trước tiếp tục xuất hiện trong dàn lọc 8F và bộ vé (không bị chặn). TẮT = áp dụng bộ lọc loại trừ, gạch các số vừa ra khỏi kết quả (số Khóa thủ công vẫn được giữ).', recommend: "<span class='hl-green'>Bật</span> để thuật toán tự cân bằng theo liên kết 8F; <span class='hl-yellow'>Tắt</span> nếu muốn ép số mới hoàn toàn." },
  g_allowConsecutive: { title: 'Nhận số liên tiếp (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép dãy có cặp số hơn kém nhau đúng 1 (như 10–11, 21–22) xuất hiện trong kết quả. TẮT = loại mọi ứng viên có ít nhất một cặp liền kề.', recommend: "<span class='hl-green'>Bật</span> để thuật toán chạy chuẩn; <span class='hl-yellow'>Tắt</span> nếu muốn dãy phân tán." },
  g_allowSameTail: { title: 'Nhận trùng đuôi (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép dãy có 2–3 số trùng chữ số đuôi (vd 01–11–21), vẫn tuân thủ giới hạn "Cùng đuôi tối đa" trong Cài đặt. TẮT = loại mọi dãy trùng đuôi.', recommend: "<span class='hl-green'>Bật</span> để giữ đặc trưng tự nhiên; <span class='hl-yellow'>Tắt</span> khi cần tối đa độ phân tán đuôi." },
  g_allowSkew: { title: 'Lệch số (hướng lớn / nhỏ)', explain: 'Mặc định TẮT: bộ sinh giữ liên kết thuật toán chuẩn với dãy cân bằng quanh trung vị. BẬT: mỗi dãy được luân phiên đẩy lệch về phía số lớn hoặc số nhỏ (dạng dãy "lệch cao" / "lệch thấp"), giúp đa dạng cấu trúc — vẫn tuân thủ Khóa số, Hàng chục và Biên 5K.', recommend: "<span class='hl-green'>Bật</span> khi muốn thử cấu trúc cực trị; <span class='hl-yellow'>Tắt</span> cho dãy cân bằng thông thường." },
  g_extendData: { title: 'Mở rộng dữ liệu (giới hạn kỳ đồng bộ)', explain: 'Mặc định TẮT: mỗi lần đồng bộ chỉ giữ tối đa 350 kỳ gần nhất cho mỗi đài để ứng dụng nhẹ và nhanh. BẬT: cho phép nhập số kỳ tối đa (350–3000) — dữ liệu khi nhập tay, gộp file hoặc Web→data sẽ được giữ tới giới hạn này.', recommend: "<span class='hl-green'>Tắt</span> cho thiết bị yếu; <span class='hl-yellow'>Bật</span> khi cần phân tích chuỗi dài hơn 350 kỳ." },
  g_enabledFeatures: { title: 'Bật / Tắt từng đặc trưng F1–F8', explain: 'Cho phép bật hoặc tắt độc lập từng đặc trưng (15K, 50K, 100K, KDE, Hawkes, Markov 1–2, Co-oc). Đặc trưng bị tắt sẽ nhận trọng số 0 trong cả Lọc 8F, Hòa trộn 3 Cực và Tối ưu PSO.', recommend: "Bật ít nhất 1 đặc trưng; tắt các đặc trưng nhiễu nếu muốn thử nghiệm chiến lược riêng." },

  shortWin: { title: 'Cửa sổ ngắn hạn (F1)', explain: 'Số kỳ gần nhất đo tốc độ xuất hiện tức thời (nóng/nguội ngắn hạn).', recommend: "Lotto: <span class='hl-green'>10</span> · Mega/Power: <span class='hl-green'>15</span> (Gần: 10–12) — Lồng 12: 8" },
  medWin: { title: 'Cửa sổ trung hạn (F2)', explain: 'Số kỳ đo xu hướng trung hạn.', recommend: "Lotto: <span class='hl-green'>50</span> · Mega: <span class='hl-green'>60</span> · Power: <span class='hl-green'>35</span> — Lồng 12: 40" },
  longWin: { title: 'Cửa sổ dài hạn (F3)', explain: 'Số kỳ đo baseline tần suất dài hạn.', recommend: "Lotto/Power: <span class='hl-green'>120</span> · Mega: <span class='hl-green'>100</span> (Xa: 110–140) — Lồng 12: 80" },
  kdeBandwidth: { title: 'KDE Bandwidth (F4)', explain: 'Độ mịn h của nhân Gaussian khi ước lượng hàm mật độ xác suất gap của từng số.', formula: 'KDE(g) = Σ exp(-(g - g_j)² / (2·bw²)) / (N·bw·√2π)', recommend: "Lotto: <span class='hl-green'>2.0</span> · Mega/Power: <span class='hl-green'>1.5</span> (Xa: 2.0–2.4) — Lồng 12: 1.0" },
  hawkesAlpha: { title: 'Hawkes α (Kích thích)', explain: 'Mức tăng cường độ tức thời ngay sau mỗi lần số xuất hiện.', formula: 'λ(t) = Σ α · exp(-β · (t_j - t))', recommend: "Lotto: <span class='hl-green'>0.8</span> · Mega/Power: <span class='hl-green'>0.6</span> (Gần/Xa: 1.0–1.1) — Lồng 12: 0.9" },
  hawkesBeta: { title: 'Hawkes β (Tốc độ tắt dần)', explain: 'Tốc độ suy giảm cường độ burst theo số kỳ trôi qua.', recommend: "Mặc định <span class='hl-green'>0.22</span> (Xa/Power: 0.15) — Lồng 12: 0.20" },
  w1: { title: 'w₁ · F1_FREQ_S (Ngắn hạn)', explain: 'Trọng số đặc trưng tần suất ngắn hạn ∈ [-5, +5]. Giá trị âm đảo logic để ưu tiên số ít ra gần đây.', recommend: "<span class='hl-green'>−2.6 … 3.3</span> (Cân bằng: −0.7…0.95 · Gần: 2.1–3.3)" },
  w2: { title: 'w₂ · F2_FREQ_M (Trung hạn)', explain: 'Trọng số đặc trưng tần suất trung hạn ∈ [-5, +5].', recommend: "<span class='hl-green'>−1.4 … 2.0</span> (Cân bằng: −0.9…−0.25 · Gần: lên 2.0)" },
  w3: { title: 'w₃ · F3_FREQ_L (Dài hạn)', explain: 'Trọng số đặc trưng baseline dài hạn ∈ [-5, +5].', recommend: "<span class='hl-green'>−1.25 … 2.35</span> (Cân bằng: 0.75–1.7 · Xa: cao nhất)" },
  w4: { title: 'w₄ · F4_KDE_GAP (Mật độ Gap)', explain: 'Trọng số mật độ KDE tại gap hiện tại của riêng từng số. Bắt số regular (1 đỉnh) và burst (đa đỉnh).', recommend: "<span class='hl-green'>−0.7 … 3.0</span> (Xa: 1.65–3.0 để bắt nhịp KDE)" },
  w5: { title: 'w₅ · F5_HAWKES (Cường độ Burst)', explain: 'Trọng số mô hình tự kích thích Hawkes. Âm để ép số lạnh (dormant), dương để bắt chuỗi bùng nổ.', recommend: "<span class='hl-green'>−3.4 … 3.35</span> (âm = số lạnh · Gần/Mega: lên 3.35)" },
  w6: { title: 'w₆ · F6_MARKOV_1', explain: 'Xác suất có điều kiện P(số i ra | kỳ trước có i) hoặc chuyển tiếp bậc 1 từ kỳ vừa ra.', recommend: "<span class='hl-green'>−0.7 … 2.6</span> (Markov: 1.6–2.6)" },
  w7: { title: 'w₇ · F7_MARKOV_2', explain: 'Xác suất chuỗi P(số i ra | 2 kỳ trước đều có i) để bắt streak liên hoàn.', recommend: "<span class='hl-green'>−1.8 … 2.95</span> (Markov: 2.1–2.95)" },
  w8: { title: 'w₈ · F8_COOC_LAST', explain: 'Mức độ đồng xuất hiện (co-occurrence) chuẩn hóa của số i với các số vừa nổ ở kỳ gần nhất.', recommend: "<span class='hl-green'>−1.3 … 3.05</span> (Markov: 2.25–3.05)" },
  minThreshold: { title: 'Ngưỡng lọc tối thiểu', explain: 'Tỷ lệ chuẩn hóa giữ số vào danh sách khả thi (luôn giữ tối thiểu 14 số Top đầu).', recommend: "<span class='hl-green'>0.40 – 0.55</span>" },

  spec12_l2Reg: { title: 'Lồng 12 số · L2 Regularization', explain: 'Phạt trọng số lớn penalty = l2Reg × Σ(w²) để tránh overfit trên không gian 12 số.', recommend: "<span class='hl-green'>0.01</span>" },
  pso_swarm: { title: 'PSO Swarm Size (100–200)', explain: 'Số lượng hạt trong bầy đàn PSO tối ưu đồng thời bộ trọng số.', recommend: "<span class='hl-green'>120 – 160</span>" },
  pso_evals: { title: 'Budget / Kỳ (2–5 triệu)', explain: 'Tổng số lần đánh giá tối đa mỗi kỳ (vượt ngưỡng nếu chưa đạt 5/5 sẽ tự reset bầy chạy tiếp).', recommend: "<span class='hl-green'>2,000,000 – 5,000,000</span>" },
  uiThemeMode: { title: 'Chế độ Giao diện hiển thị', explain: 'Cho phép chuyển linh hoạt giữa 3 tông hiển thị: Tối (Neon Obsidian), Hòa trộn (Khung điều khiển Sáng + Ma trận/Biểu đồ Tối giữ nguyên độ tương phản cao) và Sáng (Toàn bộ nền sáng dễ nhìn ban ngày).', effect: 'Tự động đồng bộ 5 màu bảng chọn ma trận theo tông tương ứng và lưu vào bộ nhớ cục bộ lẫn file Sao lưu.', recommend: "<span class='hl-green'>Hòa trộn</span> nếu dùng ban ngày nhưng muốn soi ma trận/biểu đồ tối rõ nét." },
  fltPeriod: { title: 'Số kỳ lọc quá khứ (8F)', explain: 'Số lượng kỳ quay gần nhất dùng làm tập dữ liệu để tính toán 8 đặc trưng (F1–F8), KDE Gap và Hawkes Intensity.', effect: 'Mỗi lần mở Lọc sẽ đặt lại 30 kỳ để bắt nhịp gần đây; có thể chọn 50–200 kỳ khi cần ổn định hơn cho KDE & Markov.', recommend: "<span class='hl-green'>30 kỳ mặc định</span>; tăng dần nếu cần quan sát dài hạn." },
  fltPreset: { title: 'Nhánh trọng số Lọc 8F', explain: 'Chọn trực tiếp bộ trọng số áp dụng khi bấm ⚡ LỌC mà không làm hỏng cấu hình cá nhân đang chỉnh trong Cài đặt.', effect: 'Hỗ trợ 5 preset chuẩn (Cân bằng, Gần/Burst, Xa/Số lạnh, Hòa trộn 3 Cực, Markov) cùng các Preset cá nhân đã lưu.', recommend: "Thử <span class='hl-green'>Cân bằng</span> hoặc <span class='hl-green'>Hòa trộn 3 Cực</span> để phủ đều nhóm." },
  fltFollowup: { title: 'Cặp đi cùng & Top 5 Xu hướng', explain: 'Khi bấm vào một số khả thi ở bảng/lưới, hệ thống thống kê các số hay xuất hiện cùng hoặc theo sau ngay kỳ kế tiếp.', effect: 'Giúp chọn nhanh cặp ghép khóa số chính trước khi bấm 📥 NẠP ra bảng khóa.', recommend: "Ưu tiên ghép 1–2 số có tỷ lệ đi cùng cao vào khung Khóa." },
  convSearchInputs: { title: 'Tìm theo mẫu hàng chục & QĐ', explain: 'Tra cứu nhanh các mẫu phân bổ hàng chục (VD: 0-1-2-2-3) và xem tần suất xuất hiện trong biên kỳ đang chọn hoặc 30 kỳ gần nhất.', effect: 'Bấm trực tiếp một dòng mẫu hoặc chip Top 5 để khóa nhanh vào thanh Hàng chục & QĐ 30K.', recommend: "Nên chọn các mẫu xuất hiện đều 1–3 lần/30 kỳ." },
  trendHawkesInfo: { title: 'Hawkes Intensity λ(t)', explain: 'Đo cường độ tự kích thích của một số sau mỗi lần xuất hiện. Đỉnh nhọn biểu thị chuỗi xuất hiện dồn dập (BURST).', formula: 'λ(t) = Σ α · exp(-β · Δt)', effect: 'Khi λ(t) vượt ngưỡng trung bình kèm chu kỳ đều, khả năng duy trì nhịp ngắn hạn cao.', recommend: "Đọc kết hợp với phân loại REGULAR / BURST / DORMANT." },
  trendKdeInfo: { title: 'KDE Gap Distribution', explain: 'Ước lượng mật độ xác suất theo khoảng cách giữa các lần về (Gap) của riêng con số đó. Đường đứt đứng là Gap hiện tại.', effect: 'Nếu đường đứt đứng đang nằm đúng đỉnh cong KDE, con số đang tiến sát nhịp rơi quen thuộc của chính nó.', recommend: "Chọn các số có 1 đỉnh KDE rõ (REGULAR) khi muốn đánh đều." },
  trendMomentumInfo: { title: 'Dòng chảy tiềm năng (hiện tại → +3 kỳ)', explain: 'Vẽ quỹ đạo xác suất ước lượng của 6 số có đà cao nhất qua 3 kỳ tới theo Markov B1–B2 kết hợp điểm 8F. Điểm sáng chạy dọc nét đứt cho biết hướng dịch chuyển.', effect: 'Dùng để hình dung số nào đang nhích lên hoặc hạ nhiệt theo mô hình — mang tính tham khảo thống kê, không dự báo kết quả quay.', recommend: "Kết hợp với Heatmap và bảng Z-score; tránh xem đây là căn cứ chắc chắn để chọn số." },
  trendHeatmapInfo: { title: 'Heatmap Ma trận Dự báo Kỳ tới', explain: 'Tổng hợp trực quan điểm nóng kỳ tới của toàn bộ 35/45/55 (hoặc 12 ĐB) số dưới 3 góc nhìn: Tổng hợp, Hawkes λ và KDE Chu kỳ.', effect: 'Bấm trực tiếp một ô trên Heatmap để soi biểu đồ Hawkes & KDE chi tiết hoặc 🔒 khóa nhanh số đó.', recommend: "Dùng để rà nhanh vùng chục nào đang tập trung mật độ nóng." },
  trendL12Info: { title: 'Lồng 12 Số (9F + L2 + Markov 12×12)', explain: 'Kiến trúc chuyên biệt cho riêng 12 số đặc biệt Lotto 5/35 gồm 9 đặc trưng + chuẩn hóa L2=0.01 tránh overfit + kiểm chứng chéo 80/20.', effect: 'Cung cấp Heatmap 12×30 kỳ, Sunburst tần suất 12 số và Ma trận chuyển trạng thái Markov 12×12.', recommend: "Thường xuyên chạy Đánh giá CV 80/20 để kiểm tra bộ trọng số lồng 12." },
  optMethod: { title: 'Thuật toán Tối ưu tổ hợp (CVN 8F)', explain: 'Ghép dàn số nguồn bằng điểm 8F mới nhất (F1–F8, KDE, Hawkes, Markov và Co-occurrence), sau đó quy đổi thành cấu trúc bộ đơn qua bộ chọn ít trùng đám đông.', effect: 'Phù hợp khi đã lọc được dàn 10–18 số và muốn tạo các bộ số chuẩn để lưu hoặc thử nghiệm.', recommend: "<span class='hl-green'>CVN 8F + tối ưu dàn</span> cho luồng thống nhất với phần Lọc số." }
};
