'use strict';
/* ==================================================================
   CVN SYSTEM — CONFIG, WEIGHTS, PRESETS & TOOLTIP DICTIONARY (V261129.1)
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

const STRATA_MIX_KEYS = ['strataTop', 'strataNearTop', 'strataNearBottom', 'strataBottom'];
const STRATA_MIX_DEFAULTS = { strataTop: 40, strataNearTop: 30, strataNearBottom: 20, strataBottom: 10 };

function normalizeStrataMix(raw, fallback = STRATA_MIX_DEFAULTS) {
  const source = raw && typeof raw === 'object' ? raw : (fallback || STRATA_MIX_DEFAULTS);
  const present = STRATA_MIX_KEYS.map(key => Object.prototype.hasOwnProperty.call(source, key));
  if (present.some(Boolean) && present.some(value => !value)) {
    const saved = STRATA_MIX_KEYS.map((key, index) => {
      if (!present[index]) return null;
      const value = Math.round(Number(source[key]));
      return Number.isFinite(value) && value >= 0 && value <= 100 ? value : NaN;
    });
    if (saved.every(value => value === null || Number.isFinite(value))) {
      const result = saved.map(value => value || 0);
      const savedTotal = result.reduce((sum, value) => sum + value, 0);
      if (savedTotal <= 100) {
        const missing = result.map((_, index) => index).filter(index => saved[index] === null);
        const weights = missing.map(index => {
          const value = Number(fallback?.[STRATA_MIX_KEYS[index]]);
          return Number.isFinite(value) && value > 0 ? value : 0;
        });
        const weightTotal = weights.reduce((sum, value) => sum + value, 0) || missing.length;
        const remaining = 100 - savedTotal;
        const exact = weights.map(value => remaining * value / weightTotal);
        const shares = exact.map(Math.floor);
        let leftover = remaining - shares.reduce((sum, value) => sum + value, 0);
        const order = exact.map((value, index) => ({ index, remainder: value - shares[index] }))
          .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
        for (let i = 0; i < leftover; i++) shares[order[i].index]++;
        missing.forEach((index, shareIndex) => { result[index] = shares[shareIndex]; });
      } else {
        let excess = savedTotal - 100;
        const order = result.map((value, index) => ({ index, value }))
          .filter(item => saved[item.index] !== null && item.value > 0)
          .sort((a, b) => a.value - b.value || b.index - a.index);
        for (const item of order) {
          const reduction = Math.min(item.value, excess);
          result[item.index] -= reduction;
          excess -= reduction;
          if (!excess) break;
        }
      }
      return Object.fromEntries(STRATA_MIX_KEYS.map((key, index) => [key, result[index]]));
    }
  }
  const values = STRATA_MIX_KEYS.map(key => {
    const rawValue = Object.prototype.hasOwnProperty.call(source, key) ? Number(source[key]) : Number(fallback?.[key]);
    return Number.isFinite(rawValue) ? Math.max(0, Math.min(100, Math.round(rawValue))) : 0;
  });
  const total = values.reduce((sum, value) => sum + value, 0);
  if (!total) return { ...STRATA_MIX_DEFAULTS };
  const exact = values.map(value => value * 100 / total);
  const counts = exact.map(Math.floor);
  let remaining = 100 - counts.reduce((sum, value) => sum + value, 0);
  const order = exact.map((value, index) => ({ index, remainder: value - counts[index] }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (let i = 0; i < remaining; i++) counts[order[i % 4].index]++;
  return Object.fromEntries(STRATA_MIX_KEYS.map((key, index) => [key, counts[index]]));
}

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
    maxOverlap: 3,
    topCap: 0,
    diversityPenalty: 0.55,
    bestOfN: 32,
    bestOfNAttempts: 80,
    maxAttempts: 1500,
    maxSpecRepeat: 2,
    allowConsecutive: true,
    allowSameTail: true,
    allowSkew: false,
    defaultsRev: 9,
    twoOptEnable: true,
    twoOptIterations: 40,
    coverageTarget: 0.92,
    seed: 0,
    acceptLastDraw: true,
    pureRandom: false,
    extendData: false,
    extendedMaxDraws: 500
  },
  games: {
    lotto: { poolSize: 18, ebWindow: 350, ebShrink: 8, stratifiedMix: false, ...STRATA_MIX_DEFAULTS },
    mega: { poolSize: 22, ebWindow: 350, ebShrink: 8, stratifiedMix: false, ...STRATA_MIX_DEFAULTS },
    power: { poolSize: 26, ebWindow: 350, ebShrink: 8, stratifiedMix: false, ...STRATA_MIX_DEFAULTS }
  },
  special: { poolSize: 8, ebWindow: 350, ebShrink: 6, stratifiedMix: false, ...STRATA_MIX_DEFAULTS }
};

const TUNED_PRESETS = {
  balanced: {
    games: {
      lotto: { poolSize: 18, ebWindow: 350, ebShrink: 8, stratifiedMix: false, ...STRATA_MIX_DEFAULTS },
      mega: { poolSize: 22, ebWindow: 350, ebShrink: 8, stratifiedMix: false, ...STRATA_MIX_DEFAULTS },
      power: { poolSize: 26, ebWindow: 350, ebShrink: 8, stratifiedMix: false, ...STRATA_MIX_DEFAULTS }
    },
    special: { poolSize: 8, ebWindow: 350, ebShrink: 6, stratifiedMix: false, ...STRATA_MIX_DEFAULTS }
  },
  wide: {
    games: {
      lotto: { poolSize: 22, ebWindow: 500, ebShrink: 10, stratifiedMix: false, ...STRATA_MIX_DEFAULTS },
      mega: { poolSize: 26, ebWindow: 500, ebShrink: 10, stratifiedMix: false, ...STRATA_MIX_DEFAULTS },
      power: { poolSize: 28, ebWindow: 500, ebShrink: 10, stratifiedMix: false, ...STRATA_MIX_DEFAULTS }
    },
    special: { poolSize: 10, ebWindow: 500, ebShrink: 8, stratifiedMix: false, ...STRATA_MIX_DEFAULTS }
  },
  stable: {
    games: {
      lotto: { poolSize: 16, ebWindow: 1200, ebShrink: 18, stratifiedMix: false, ...STRATA_MIX_DEFAULTS },
      mega: { poolSize: 20, ebWindow: 1200, ebShrink: 18, stratifiedMix: false, ...STRATA_MIX_DEFAULTS },
      power: { poolSize: 22, ebWindow: 1200, ebShrink: 18, stratifiedMix: false, ...STRATA_MIX_DEFAULTS }
    },
    special: { poolSize: 6, ebWindow: 1200, ebShrink: 10, stratifiedMix: false, ...STRATA_MIX_DEFAULTS }
  },
  stratified: {
    games: {
      lotto: { poolSize: 22, ebWindow: 350, ebShrink: 10, stratifiedMix: true, ...STRATA_MIX_DEFAULTS },
      mega: { poolSize: 26, ebWindow: 350, ebShrink: 10, stratifiedMix: true, ...STRATA_MIX_DEFAULTS },
      power: { poolSize: 28, ebWindow: 350, ebShrink: 10, stratifiedMix: true, ...STRATA_MIX_DEFAULTS }
    },
    special: { poolSize: 10, ebWindow: 350, ebShrink: 8, stratifiedMix: true, ...STRATA_MIX_DEFAULTS }
  }
};

const LEGACY_PRESET_ALIAS = { near: 'balanced', far: 'wide', blend: 'wide', markov: 'stable' };

const ALGO_PRESETS = {
  balanced: { label: '⚖️ Cân bằng · phủ vừa', desc: 'EB 350 kỳ, θ=8: Lotto 18 · Mega 22 · Power 26 số; giữ trọn ràng buộc bạn đang dùng' },
  wide: { label: '🌐 Phủ rộng · nhiều số', desc: 'EB 500 kỳ, θ=10: Lotto 22 · Mega 26 · Power 28 số; mở rộng dàn nguồn để giảm nghẽn' },
  stable: { label: '🛡️ Ổn định · ít rung', desc: 'EB tới 1200 kỳ, θ=18: Lotto 16 · Mega 20 · Power 22 số; ưu tiên độ ổn định của dàn' },
  stratified: { label: '🎯 Hoà trộn · 4 tầng', desc: 'Chọn pool theo bốn tầng xếp hạng EB: Top 40% · Gần top 30% · Gần cuối top 20% · Cuối top 10%' }
};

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

function buildPresetWeights(mode, baseWeights = DEFAULT_WEIGHTS) {
  const w = JSON.parse(JSON.stringify(baseWeights || DEFAULT_WEIGHTS));
  const key = LEGACY_PRESET_ALIAS[mode] || mode;
  const t = TUNED_PRESETS[key];
  if (t) {
    ['lotto', 'mega', 'power'].forEach(g => Object.assign(w.games[g], t.games[g]));
    Object.assign(w.special, t.special);
  }
  return w;
}

const DEFAULT_PREDICTION_ALGO = 'algo4';
const isCvnAlgo = algo => algo === 'algo1' || String(algo || '').startsWith('algo1_');

function getCustomPresetNameFromAlgo(algo) {
  const s = String(algo || '');
  return s.startsWith('algo1_custom:') ? s.slice(13) : '';
}

function getAlgoPresetMode(algo) {
  const s = String(algo || '');
  if (!s.startsWith('algo1_') || s.startsWith('algo1_custom:')) return null;
  const raw = s.slice(6);
  const m = LEGACY_PRESET_ALIAS[raw] || raw;
  return ALGO_PRESETS[m] ? m : null;
}

function getPresetWeights(mode, baseWeights = DEFAULT_WEIGHTS) {
  return buildPresetWeights(mode, baseWeights);
}

const WEIGHTS_KEY = 'cvn_algo_weights_v12';
const LEGACY_WEIGHTS_KEY = 'cvn_algo_weights_v11';
const LEGACY_WEIGHTS_KEY_OLD = 'cvn_algo_weights_v10';
const CUSTOM_PRESETS_KEY = 'cvn_custom_presets_v10';
const LEGACY_SPEC12_PRESETS_KEY = 'cvn_spec12_presets_v1';
const LEGACY_SPEC12_DRAWS_KEY = 'cvn_spec12_custom_draws_v1';

function _clampNum(v, lo, hi, fb) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb;
}

const ACTIVE_GLOBAL_WEIGHT_KEYS = new Set(Object.keys(DEFAULT_WEIGHTS.global));
const ACTIVE_GAME_WEIGHT_KEYS = new Set(Object.keys(DEFAULT_WEIGHTS.games.lotto));
const ACTIVE_SPECIAL_WEIGHT_KEYS = new Set(Object.keys(DEFAULT_WEIGHTS.special));

function _isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function _cloneConfig(value) {
  return JSON.parse(JSON.stringify(value));
}

function archiveLegacyWeightFields(raw) {
  if (!_isPlainObject(raw)) return null;
  const legacy = _isPlainObject(raw._legacy) ? _cloneConfig(raw._legacy) : {};
  const stash = (bucket, key, value) => {
    if (value !== undefined) bucket[key] = _cloneConfig(value);
  };
  if (_isPlainObject(raw.global)) {
    const removed = {};
    Object.keys(raw.global).forEach(key => {
      if (!ACTIVE_GLOBAL_WEIGHT_KEYS.has(key)) stash(removed, key, raw.global[key]);
    });
    if (Object.keys(removed).length) legacy.global = { ...(_isPlainObject(legacy.global) ? legacy.global : {}), ...removed };
  }
  if (_isPlainObject(raw.games)) {
    const removedGames = _isPlainObject(legacy.games) ? _cloneConfig(legacy.games) : {};
    Object.keys(raw.games).forEach(game => {
      if (!Object.prototype.hasOwnProperty.call(DEFAULT_WEIGHTS.games, game)) {
        stash(removedGames, game, raw.games[game]);
        return;
      }
      const src = raw.games[game];
      if (!_isPlainObject(src)) return;
      const removed = {};
      Object.keys(src).forEach(key => {
        if (!ACTIVE_GAME_WEIGHT_KEYS.has(key)) stash(removed, key, src[key]);
      });
      if (Object.keys(removed).length) removedGames[game] = { ...(_isPlainObject(removedGames[game]) ? removedGames[game] : {}), ...removed };
    });
    if (Object.keys(removedGames).length) legacy.games = removedGames;
  }
  if (_isPlainObject(raw.special)) {
    const removed = {};
    Object.keys(raw.special).forEach(key => {
      if (!ACTIVE_SPECIAL_WEIGHT_KEYS.has(key)) stash(removed, key, raw.special[key]);
    });
    if (Object.keys(removed).length) legacy.special = { ...(_isPlainObject(legacy.special) ? legacy.special : {}), ...removed };
  }
  if (_isPlainObject(raw.spec12)) {
    legacy.spec12 = { ...(_isPlainObject(legacy.spec12) ? legacy.spec12 : {}), ..._cloneConfig(raw.spec12) };
  }
  const extra = _isPlainObject(legacy.extra) ? _cloneConfig(legacy.extra) : {};
  Object.keys(raw).forEach(key => {
    if (!['global', 'games', 'special', 'spec12', '_legacy'].includes(key)) stash(extra, key, raw[key]);
  });
  if (Object.keys(extra).length) legacy.extra = extra;
  return Object.keys(legacy).length ? legacy : null;
}

function _migrateGameWeights(rawG, defG) {
  const out = { ...defG };
  if (!_isPlainObject(rawG)) return out;
  out.poolSize = Math.round(_clampNum(rawG.poolSize, 4, 30, defG.poolSize));
  out.ebWindow = Math.round(_clampNum(rawG.ebWindow, 30, DRAW_LIMIT_MAX, defG.ebWindow));
  out.ebShrink = Math.round(_clampNum(rawG.ebShrink, 1, 60, defG.ebShrink));
  if (rawG.stratifiedMix !== undefined) out.stratifiedMix = rawG.stratifiedMix === true;
  Object.assign(out, normalizeStrataMix(rawG, defG));
  return out;
}

function _migrateSpecialWeights(rawS, defS) {
  const out = { ...defS };
  if (!_isPlainObject(rawS)) return out;
  out.poolSize = Math.round(_clampNum(rawS.poolSize, 2, 12, defS.poolSize));
  out.ebWindow = Math.round(_clampNum(rawS.ebWindow, 30, DRAW_LIMIT_MAX, defS.ebWindow));
  out.ebShrink = Math.round(_clampNum(rawS.ebShrink, 1, 60, defS.ebShrink));
  if (rawS.stratifiedMix !== undefined) out.stratifiedMix = rawS.stratifiedMix === true;
  Object.assign(out, normalizeStrataMix(rawS, defS));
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
  if (!raw || typeof raw !== 'object' || (!raw.global && !raw.games && !raw.special && !raw.spec12)) {
    throw new Error('Cấu hình không đúng định dạng');
  }
  const merged = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS));
  const legacy = archiveLegacyWeightFields(raw);
  if (legacy) merged._legacy = legacy;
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
    if (pg.pureRandom !== undefined) mg.pureRandom = pg.pureRandom === true;
    if (pg.extendData !== undefined) mg.extendData = pg.extendData === true;
    if (pg.extendedMaxDraws !== undefined) mg.extendedMaxDraws = Math.max(DRAW_LIMIT_BASE, Math.min(DRAW_LIMIT_MAX, parseInt(pg.extendedMaxDraws, 10) || 500));
  }
  if (raw.games) {
    ['lotto', 'mega', 'power'].forEach(k => {
      merged.games[k] = _migrateGameWeights(raw.games[k], merged.games[k]);
    });
  }
  if (raw.special) {
    merged.special = _migrateSpecialWeights(raw.special, merged.special);
  } else if (raw.spec12 && (raw.spec12.poolSize !== undefined || raw.spec12.ebWindow !== undefined || raw.spec12.ebShrink !== undefined)) {
    merged.special = _migrateSpecialWeights(raw.spec12, merged.special);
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
  if (!t || t === 'algo1' || t === 'custom') return { weights: activeW, label: 'Theo Cài đặt', tag: '' };
  const cName = t.startsWith('algo1_custom:') ? t.slice(13) : (t.startsWith('saved:') ? t.slice(6) : '');
  if (cName) {
    const map = loadCustomPresets();
    if (map[cName]) {
      try { return { weights: normalizeImportedWeights(map[cName]), label: cName, tag: 'saved:' + cName }; } catch {}
    }
    return { weights: activeW, label: 'Theo Cài đặt', tag: '' };
  }
  const pmRaw = t.startsWith('algo1_') ? t.slice(6) : t;
  const pm = LEGACY_PRESET_ALIAS[pmRaw] || pmRaw;
  if (ALGO_PRESETS[pm]) return { weights: getPresetWeights(pm, activeW), label: ALGO_PRESETS[pm].label, tag: pm };
  return { weights: activeW, label: 'Theo Cài đặt', tag: '' };
}

function refreshPresetSelectOptions() {
  const map = loadCustomPresets(), names = Object.keys(map).sort((a, b) => a.localeCompare(b, 'vi'));
  const escH = s => (typeof Utils !== 'undefined' && Utils.escapeHtml) ? Utils.escapeHtml(s) : String(s || '');
  const escA = s => (typeof Utils !== 'undefined' && Utils.escapeAttr) ? Utils.escapeAttr(s) : String(s || '');
  const algoGrp = document.getElementById('algoCustomPresetsGroup');
  if (algoGrp) {
    const algoSel = document.getElementById('algoSelect'), prev = algoSel?.value || DEFAULT_PREDICTION_ALGO;
    algoGrp.innerHTML = names.map(n => `<option value="${escA('algo1_custom:' + n)}">&nbsp;&nbsp;├─ 🧩 ${escH(n)}</option>`).join('');
    algoGrp.style.display = names.length ? '' : 'none';
    if (algoSel) {
      const exists = [...algoSel.options].some(o => o.value === prev);
      algoSel.value = exists ? prev : DEFAULT_PREDICTION_ALGO;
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
  if (rev < 6) {
    if (Math.abs(Number(g.coverageTarget) - 0.72) < 1e-9) g.coverageTarget = DEFAULT_WEIGHTS.global.coverageTarget;
    if (w.games && typeof w.games === 'object') {
      ['lotto', 'mega', 'power'].forEach(t => {
        const gt = w.games[t];
        if (!gt || typeof gt !== 'object') return;
        if (gt.poolSize === undefined) gt.poolSize = DEFAULT_WEIGHTS.games[t].poolSize;
        if (gt.ebWindow === undefined) gt.ebWindow = DEFAULT_WEIGHTS.games[t].ebWindow;
        if (gt.ebShrink === undefined) gt.ebShrink = DEFAULT_WEIGHTS.games[t].ebShrink;
      });
    }
  }
  if (rev < 7) {
    if (!w.special && w.spec12 && typeof w.spec12 === 'object') {
      const legacy = {};
      ['poolSize', 'ebWindow', 'ebShrink'].forEach(k => { if (w.spec12[k] !== undefined) legacy[k] = w.spec12[k]; });
      if (Object.keys(legacy).length) w.special = _migrateSpecialWeights(legacy, DEFAULT_WEIGHTS.special);
    }
    if (Number(g.maxOverlap) === 2) g.maxOverlap = DEFAULT_WEIGHTS.global.maxOverlap;
    const oldProfiles = {
      lotto: { poolSize: 16, ebWindow: 350, ebShrink: 8 },
      mega: { poolSize: 20, ebWindow: 350, ebShrink: 8 },
      power: { poolSize: 22, ebWindow: 350, ebShrink: 8 }
    };
    if (w.games && typeof w.games === 'object') {
      ['lotto', 'mega', 'power'].forEach(t => {
        const gt = w.games[t];
        if (!gt || typeof gt !== 'object') return;
        if (['poolSize', 'ebWindow', 'ebShrink'].every(k => Number(gt[k]) === oldProfiles[t][k])) {
          ['poolSize', 'ebWindow', 'ebShrink'].forEach(k => { gt[k] = DEFAULT_WEIGHTS.games[t][k]; });
        }
        gt.stratifiedMix = gt.stratifiedMix === true;
      });
    }
  }
  if (rev < 9) {
    if (g.pureRandom === undefined) g.pureRandom = false;
    ['lotto', 'mega', 'power'].forEach(t => {
      const gt = w.games?.[t];
      if (!gt || typeof gt !== 'object') return;
      if (gt.stratifiedMix === undefined) gt.stratifiedMix = false;
      Object.assign(gt, normalizeStrataMix(gt, DEFAULT_WEIGHTS.games[t]));
    });
    if (!w.special || typeof w.special !== 'object') w.special = { ...DEFAULT_WEIGHTS.special };
    if (w.special.stratifiedMix === undefined) w.special.stratifiedMix = false;
    Object.assign(w.special, normalizeStrataMix(w.special, DEFAULT_WEIGHTS.special));
  }
  g.defaultsRev = DEFAULT_WEIGHTS.global.defaultsRev;
  return true;
}

function loadWeights() {
  let w;
  try {
    let raw = localStorage.getItem(WEIGHTS_KEY);
    if (!raw) raw = localStorage.getItem(LEGACY_WEIGHTS_KEY);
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
  chung_convFreq30: { title: 'Tần suất dạng quy đổi (30 kỳ)', explain: 'Số lần mẫu hàng chục (VD: 0 1 2 2 3) của dãy đã xuất hiện trong 30 kỳ quay gần nhất.', effect: 'Nhập một số 0–6 để khớp chính xác, hoặc nhập khoảng (VD: 2–4). Để trống hoặc dùng dấu – để không giới hạn.', recommend: "<span class='hl-green'>Để trống</span> để không giới hạn; có thể thử khoảng 1–3" },
  chung_sumBound5K: { title: 'Tổng biên 5K (Từ – Đến)', explain: 'Tổng số lần xuất hiện trong 5 kỳ gần nhất của tất cả các số trên 1 dãy.', effect: 'Giới hạn độ nóng/lạnh tổng thể của cả dãy số trong 5 kỳ gần nhất.', recommend: "Lotto: <span class='hl-green'>0–8</span> · Mega/Power: <span class='hl-green'>0–9</span> (300 kỳ gần nhất: cao nhất 8–9)" },
  chung_ticketSum: { title: 'Tổng các số trong dãy', explain: 'Tổng cộng giá trị các con số chính trên một dãy vé.', effect: 'Loại bỏ các dãy quá nhỏ hoặc quá lớn bất thường so với phân phối thống kê.', recommend: "Lotto: <span class='hl-green'>42–144</span> · Mega: <span class='hl-green'>66–225</span> · Power: <span class='hl-green'>83–270</span> (phủ 100% kỳ thật của 300 kỳ gần nhất)" },
  g_maxSameParity: { title: 'Tỷ lệ Chẵn / Lẻ tối đa', explain: 'Số lượng tối đa các số cùng tính chẵn hoặc lẻ trong cùng một dãy.', recommend: "Lotto/Mega/Power: <span class='hl-green'>5</span> — mức 4 từng loại oan 15–21% kỳ thật của Mega/Power" },
  g_maxSameTail: { title: 'Cùng đuôi tối đa', explain: 'Số lượng tối đa các số có cùng chữ số tận cùng trong 1 dãy.', recommend: "<span class='hl-green'>2–3</span>" },
  g_maxSameDecade: { title: 'Cùng hàng chục tối đa', explain: 'Số lượng tối đa các số nằm trong cùng một hàng chục khi chưa khoá hàng.', recommend: "<span class='hl-green'>4</span> — khớp mức cao nhất quan sát được trong 300 kỳ gần nhất" },
  g_maxOverlap: { title: 'Trùng tối đa giữa các dãy', explain: 'Số lượng số giống nhau tối đa giữa 2 dãy bất kỳ trong phiên phân tích.', recommend: "<span class='hl-green'>2–3</span>" },
  g_topCap: { title: 'Chặn dồn top (0 = tự động theo mức phủ)', explain: 'Giới hạn số dãy tối đa mà một số có thể xuất hiện trong toàn bộ bộ vé. 0 = tự động: đặt bằng ceil(tổng số ô ÷ cỡ dàn) để chia đều lượt xuất hiện cho mọi số trong dàn. Đặt 1–6 để tự ép chặt hơn.', recommend: "<span class='hl-green'>0 (tự động)</span>; đặt 2–3 nếu muốn mỗi số chỉ xuất hiện ở ít dãy" },
  g_diversityPenalty: { title: 'Diversity Penalty (Phạt lặp)', explain: 'Giảm trọng số của số đã được chọn vào các dãy trước, giúp bộ vé phủ đều hơn.', formula: "score' = score × (1 - penalty)^used", recommend: "<span class='hl-green'>0.4 – 0.65</span>" },
  g_coverageTarget: { title: 'Mục tiêu phủ dàn', explain: 'Tỷ lệ số trong dàn nguồn cần được ít nhất một vé chạm tới khi sinh đủ bộ vé. 0.92 = 92% dàn phủ. Hệ thống tăng ưu tiên cho số chưa được phủ cho tới khi đạt mục tiêu.', formula: 'phủ = |∪ vé| ÷ |dàn nguồn|', recommend: "<span class='hl-green'>0.90 – 0.95</span>" },
  g_bestOfN: { title: 'Best-of-N', explain: 'Sinh N dãy ứng viên hợp lệ rồi chọn dãy có tổng điểm cao nhất.', recommend: "<span class='hl-green'>20 – 40</span>" },
  g_bestOfNAttempts: { title: 'Số lần thử / ứng viên', explain: 'Số vòng thử tối đa để tìm 1 ứng viên thoả mãn mọi ràng buộc.', recommend: "<span class='hl-green'>60 – 100</span>" },
  g_maxAttempts: { title: 'Số lần thử tối đa', explain: 'Số vòng thử tối đa để tìm dãy thỏa ràng buộc. Chế độ ngẫu nhiên giữ nguyên các khoá và trả về báo lỗi nếu hết lượt thử.', recommend: "<span class='hl-green'>1000 – 2000</span>" },
  g_maxSpecRepeat: { title: 'Max Số ĐB lặp (Lotto)', explain: 'Số lần tối đa 1 số đặc biệt được lặp lại trong cùng 1 bộ 6 hàng.', recommend: "<span class='hl-green'>2</span>" },
  g_twoOptEnable: { title: '2-opt Local Search', explain: 'Hoán đổi từng số trong dãy để tìm tổ hợp điểm cao hơn nhưng vẫn đạt đủ ràng buộc.', recommend: "<span class='hl-green'>Bật</span>" },
  g_twoOptIterations: { title: '2-opt Iterations', explain: 'Số vòng lặp tối ưu cục bộ tối đa cho mỗi ứng viên.', recommend: "<span class='hl-green'>30 – 50</span>" },
  g_seed: { title: 'Seed ngẫu nhiên', explain: 'Đặt 0 để ngẫu nhiên mỗi lần phân tích; đặt >0 để tái lập cố định.', recommend: "<span class='hl-green'>0</span>" },
  g_pureRandom: { title: 'Ngẫu nhiên thuần (mặc định: tắt)', explain: 'Chỉ dùng cho thuật toán Ngẫu nhiên. Bật: bỏ qua các thông số chọn lấy, lấy mẫu đều trong toàn lồng rồi áp các khoá số, hàng chục, vị trí và khoá QĐ/Tổng 5K đang nhập; vẫn dùng Số lần thử tối đa. Tắt: lấy mẫu ngẫu nhiên nhưng phải thỏa thông số bộ sinh trước khi áp khoá.', recommend: '<span class="hl-green">Tắt</span> để dùng ràng buộc sinh vé; bật khi chỉ cần ngẫu nhiên thuần và khoá.' },
  stratifiedMix: { title: 'Phủ pool theo 4 tầng EB', explain: 'Chia dãy xếp hạng EB thành Top, Gần top, Gần cuối top và Cuối top. Tỷ lệ % quyết định số lượng chọn từ từng tầng để tạo pool; đây là chọn thành viên pool, không phải trọng số lấy mẫu trong vé.', recommend: 'Hoà trộn dùng 40/30/20/10. Tổng tỷ lệ được chuẩn hoá về 100%.' },
  g_acceptLastDraw: { title: 'Nhận số kỳ trước (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép các số vừa ra ở kỳ liền trước tiếp tục xuất hiện trong dàn phủ và bộ vé (không bị chặn). TẮT = áp dụng bộ lọc loại trừ, gạch các số vừa ra khỏi kết quả (số Khóa thủ công vẫn được giữ).', recommend: "<span class='hl-green'>Bật</span> để mô hình tự cân bằng theo dữ liệu; <span class='hl-yellow'>Tắt</span> nếu muốn ép số mới hoàn toàn." },
  g_allowConsecutive: { title: 'Nhận số liên tiếp (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép dãy có cặp số hơn kém nhau đúng 1 (như 10–11, 21–22) xuất hiện trong kết quả. TẮT = loại mọi ứng viên có ít nhất một cặp liền kề.', recommend: "<span class='hl-green'>Bật</span> để thuật toán chạy chuẩn; <span class='hl-yellow'>Tắt</span> nếu muốn dãy phân tán." },
  g_allowSameTail: { title: 'Nhận trùng đuôi (mặc định: nhận)', explain: 'Mặc định BẬT = cho phép dãy có 2–3 số trùng chữ số đuôi (vd 01–11–21), vẫn tuân thủ giới hạn "Cùng đuôi tối đa" trong Cài đặt. TẮT = loại mọi dãy trùng đuôi.', recommend: "<span class='hl-green'>Bật</span> để giữ đặc trưng tự nhiên; <span class='hl-yellow'>Tắt</span> khi cần tối đa độ phân tán đuôi." },
  g_allowSkew: { title: 'Lệch số (hướng lớn / nhỏ)', explain: 'Mặc định TẮT: bộ sinh giữ liên kết thuật toán chuẩn với dãy cân bằng quanh trung vị. BẬT: mỗi dãy được luân phiên đẩy lệch về phía số lớn hoặc số nhỏ (dạng dãy "lệch cao" / "lệch thấp"), giúp đa dạng cấu trúc — vẫn tuân thủ Khóa số, Hàng chục và Biên 5K.', recommend: "<span class='hl-green'>Bật</span> khi muốn thử cấu trúc cực trị; <span class='hl-yellow'>Tắt</span> cho dãy cân bằng thông thường." },
  g_extendData: { title: 'Mở rộng dữ liệu (giới hạn kỳ đồng bộ)', explain: 'Mặc định TẮT: mỗi lần đồng bộ chỉ giữ tối đa 350 kỳ gần nhất cho mỗi đài để ứng dụng nhẹ và nhanh. BẬT: cho phép nhập số kỳ tối đa (350–3000) — dữ liệu khi nhập tay, gộp file hoặc Web→data sẽ được giữ tới giới hạn này.', recommend: "<span class='hl-green'>Tắt</span> cho thiết bị yếu; <span class='hl-yellow'>Bật</span> khi cần phân tích chuỗi dài hơn 350 kỳ." },
  poolSize: { title: 'Cỡ dàn phủ (m)', explain: 'Số lượng số đưa vào dàn nguồn của mô hình Empirical-Bayes. Dàn càng lớn phủ càng rộng nhưng mỗi vé càng loãng.', effect: 'Cỡ dàn quyết định trực tiếp xác suất dàn chứa số trúng (siêu bội) và độ phủ của bộ vé.', recommend: "Lotto <span class='hl-green'>18</span> · Mega <span class='hl-green'>22</span> · Power <span class='hl-green'>26</span>; tăng 2–4 nếu muốn phủ rộng" },
  ebWindow: { title: 'Cửa sổ Empirical-Bayes (kỳ)', explain: 'Số kỳ gần nhất dùng để ước lượng tần suất nền của từng số. Cửa sổ dài cho ước lượng ổn định hơn; ngắn thì bám biến động gần đây hơn.', recommend: "<span class='hl-green'>350</span> · Ổn định: 800–1200 · Phủ rộng: 500" },
  ebShrink: { title: 'Độ co Empirical-Bayes (θ)', explain: 'Độ mạnh kéo điểm từng số về mức nền 1/K. θ càng lớn, điểm càng ít chênh lệch — dàn đổi chậm, ít gò dữ liệu 350 kỳ; θ nhỏ thì bám số nóng/lạnh nhiều hơn.', formula: 'p̂ᵢ = (cᵢ + θ·m) / (Σw + θ)', recommend: "<span class='hl-green'>8</span> · Ổn định: 16–20 · Phủ rộng: 10" },
  special_poolSize: { title: 'Số ĐB · Cỡ dàn EB', explain: 'Cỡ dàn dùng để lấy mẫu số đặc biệt Lotto 01–12 trong vé thường. Khi dàn cạn số hoặc đạt giới hạn lặp, hệ thống mới mở rộng ra toàn lồng.', recommend: "<span class='hl-green'>8</span> · Phủ rộng: 10 · Ổn định: 6" },

  uiThemeMode: { title: 'Chế độ Giao diện hiển thị', explain: 'Cho phép chuyển linh hoạt giữa 3 tông hiển thị: Tối (Neon Obsidian), Hòa trộn (Khung điều khiển Sáng + Ma trận/Biểu đồ Tối giữ nguyên độ tương phản cao) và Sáng (Toàn bộ nền sáng dễ nhìn ban ngày).', effect: 'Tự động đồng bộ 5 màu bảng chọn ma trận theo tông tương ứng và lưu vào bộ nhớ cục bộ lẫn file Sao lưu.', recommend: "<span class='hl-green'>Hòa trộn</span> nếu dùng ban ngày nhưng muốn soi ma trận/biểu đồ tối rõ nét." },
  fltPreset: { title: 'Hồ sơ phủ dàn nguồn', explain: 'Chọn trực tiếp cỡ dàn + độ co Empirical-Bayes khi bấm ⚡ LỌC mà không làm hỏng cấu hình cá nhân đang chỉnh trong Cài đặt.', effect: 'Bốn hồ sơ chuẩn: Cân bằng, Phủ rộng, Ổn định và Hoà trộn bốn tầng Top/Gần top/Gần cuối top/Cuối top, cùng các Preset cá nhân đã lưu.', recommend: "Dùng <span class='hl-green'>Cân bằng</span> cho nhu cầu chung; <span class='hl-green'>Hoà trộn</span> khi muốn tăng đa dạng vùng phủ." },
  fltFollowup: { title: 'Cặp đi cùng & Top 5 Xu hướng', explain: 'Khi bấm vào một số khả thi ở bảng/lưới, hệ thống thống kê các số hay xuất hiện cùng hoặc theo sau ngay kỳ kế tiếp.', effect: 'Giúp chọn nhanh cặp ghép khóa số chính trước khi bấm 📥 NẠP ra bảng khóa.', recommend: "Ưu tiên ghép 1–2 số có tỷ lệ đi cùng cao vào khung Khóa." },
  convSearchInputs: { title: 'Tìm theo mẫu hàng chục & QĐ', explain: 'Tra cứu nhanh các mẫu phân bổ hàng chục (VD: 0-1-2-2-3) và xem tần suất xuất hiện trong biên kỳ đang chọn hoặc 30 kỳ gần nhất.', effect: 'Bấm trực tiếp một dòng mẫu hoặc chip Top 5 để khóa nhanh vào thanh Hàng chục & QĐ 30K.', recommend: "Nên chọn các mẫu xuất hiện đều 1–3 lần/30 kỳ." },
  trendEbInfo: { title: 'Tần suất trượt thô + CI 95%', explain: 'Đường là tỷ lệ xuất hiện thô trong các cửa sổ gần nhất; dải mờ là khoảng tin cậy Wilson 95%.', effect: 'Dùng để quan sát biến động mẫu; vượt khỏi CI không chứng minh khả năng dự báo kỳ sau.', recommend: 'Đọc cùng EB p̂ và độ ổn định giữa các cửa sổ.' },
  trendGapInfo: { title: 'Khoảng vắng quan sát', explain: 'Gap hiện tại là số kỳ đã trôi qua từ lần xuất hiện gần nhất; khoảng giữa hai lần xuất hiện được thống kê riêng.', effect: 'Biểu đồ mô tả lịch sử, không ước lượng xác suất ra ở kỳ tiếp theo.', recommend: 'Đọc cùng tần suất và cỡ mẫu; gap dài không có nghĩa số sắp ra.' },
  trendRollingInfo: { title: 'EB trượt theo dải dữ liệu đang chọn', explain: 'Mỗi điểm là ước lượng EB tại thời điểm đó, chỉ dùng các kỳ đã xảy ra và nằm trong dải đang chọn.', effect: 'Các đường gần nhau cho thấy ước lượng tương đối ổn định; phân kỳ lớn cảnh báo kết quả phụ thuộc cửa sổ.', recommend: 'Không ngoại suy đường này thành kết quả kỳ tới.' },
  optMethod: { title: 'Thuật toán Tối ưu tổ hợp (dàn phủ EB)', explain: 'Ghép dàn số nguồn bằng điểm EB mới nhất (mô hình phủ Empirical-Bayes), sau đó quy đổi thành cấu trúc bộ đơn qua bộ chọn ít trùng đám đông.', effect: 'Phù hợp khi đã lọc được dàn nguồn và muốn tạo các bộ số chuẩn để lưu hoặc thử nghiệm.', recommend: "<span class='hl-green'>Dàn phủ EB + tối ưu dàn</span> cho luồng thống nhất với phần Lọc số." }
};
