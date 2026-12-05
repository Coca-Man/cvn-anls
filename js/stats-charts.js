'use strict';
/* ==================================================================
   CVN SYSTEM — DESCRIPTIVE STATISTICS, ODDS & INTERACTIVE SVG CHARTS
   ================================================================== */

const _descriptiveViewCache = new Map();

function buildDescriptiveView(rows, type, winOpt = '30') {
  const cfg = CVN.GAMES[type];
  const allRows = Array.isArray(rows) ? rows : [];
  const requested = winOpt === 'all'
    ? allRows.length
    : Math.max(1, parseInt(winOpt, 10) || 30);
  const win = Math.min(allRows.length, Math.max(1, requested));
  const selected = allRows.slice(0, win);
  const firstR = allRows[0], lastR = allRows[win - 1];
  const cacheKey = `${type}:${winOpt}:${win}:${allRows.length}:${firstR?.date || ''}:${firstR?.slot || ''}:${(firstR?.main || []).join(',')}:${lastR?.date || ''}:${lastR?.slot || ''}:${(lastR?.main || []).join(',')}:${CVN._dataVer || 1}`;
  if (_descriptiveViewCache.has(cacheKey)) return _descriptiveViewCache.get(cacheKey);

  const poolRows = selected.map(row => {
    const meta = getRowMeta(row);
    const nums = [...meta.mainInts];
    if (type === 'power' && Number.isFinite(meta.specInt)) nums.push(meta.specInt);
    return Array.from(new Set(nums.filter(n => n >= 1 && n <= cfg.max)));
  });
  const recentN = Math.min(30, win);
  const summarize = (draws, max, expected) => {
    const counts = new Int32Array(max + 1);
    const recent = new Int32Array(max + 1);
    const last = new Int32Array(max + 1).fill(-1);
    const gapSum = new Float64Array(max + 1);
    const gapCount = new Int32Array(max + 1);
    const maxCompleted = new Int32Array(max + 1).fill(-1);
    const currentConsec = new Int32Array(max + 1);
    const maxConsec = new Int32Array(max + 1);
    for (let r = draws.length - 1; r >= 0; r--) {
      for (const n of draws[r]) {
        counts[n]++;
        if (r < recentN) recent[n]++;
        if (last[n] >= 0) {
          const distance = last[n] - r;
          gapSum[n] += distance;
          gapCount[n]++;
          maxCompleted[n] = Math.max(maxCompleted[n], distance);
        }
        currentConsec[n] = last[n] === r + 1 ? currentConsec[n] + 1 : 1;
        maxConsec[n] = Math.max(maxConsec[n], currentConsec[n]);
        last[n] = r;
      }
    }
    const items = [];
    for (let n = 1; n <= max; n++) {
      const rate = draws.length ? counts[n] / draws.length : 0;
      items.push({
        n,
        num: PAD2[n],
        count: counts[n],
        rate,
        expected: draws.length * expected,
        recentCount: recent[n],
        recentRate: recentN ? recent[n] / recentN : 0,
        gap: last[n] < 0 ? draws.length : last[n],
        avgGap: gapCount[n] ? gapSum[n] / gapCount[n] : null,
        maxGap: maxCompleted[n] < 0 ? null : maxCompleted[n],
        completedGaps: gapCount[n],
        consec: last[n] === 0 ? currentConsec[n] : 0,
        maxConsec: maxConsec[n],
        inLastDraw: last[n] === 0
      });
    }
    return { items, counts, recent, expected };
  };

  const main = summarize(poolRows, cfg.max, getGameExpectedPresence(type, 'main', cfg.max));
  const special = cfg.specSeparate
    ? summarize(selected.map(row => {
      const n = getRowMeta(row).specInt;
      return n >= 1 && n <= cfg.specMax ? [n] : [];
    }), cfg.specMax, 1 / cfg.specMax)
    : null;
  const powerPosition = type === 'power'
    ? summarize(selected.map(row => {
      const n = getRowMeta(row).specInt;
      return n >= 1 && n <= cfg.max ? [n] : [];
    }), cfg.max, 1 / cfg.max)
    : null;

  const structure = { sums: [], even: 0, odd: 0, low: 0, high: 0, total: 0 };
  for (const row of selected) {
    const nums = getRowMeta(row).mainInts.slice(0, cfg.size);
    let sum = 0;
    for (const n of nums) {
      sum += n;
      structure.total++;
      if (n % 2 === 0) structure.even++; else structure.odd++;
      if (n <= Math.floor(cfg.max / 2)) structure.low++; else structure.high++;
    }
    structure.sums.push(sum);
  }
  structure.evenRate = structure.total ? structure.even / structure.total : 0;
  structure.lowRate = structure.total ? structure.low / structure.total : 0;
  structure.avgSum = structure.sums.length ? structure.sums.reduce((a, b) => a + b, 0) / structure.sums.length : 0;
  structure.sdSum = structure.sums.length > 1
    ? Math.sqrt(structure.sums.reduce((sum, value) => sum + (value - structure.avgSum) ** 2, 0) / (structure.sums.length - 1))
    : 0;

  const view = { cfg, type, allRows, rows: selected, win, totalDraws: allRows.length, recentN, main, special, powerPosition, structure };
  _descriptiveViewCache.set(cacheKey, view);
  while (_descriptiveViewCache.size > 12) _descriptiveViewCache.delete(_descriptiveViewCache.keys().next().value);
  return view;
}

const Odds = {
  comb(n, k) { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); },
  fmt(n) { return Number(n).toLocaleString('vi-VN'); },
  info(type) {
    const c = CVN.GAMES[type], main = this.comb(c.max, c.size), lines = [];
    if (type === 'lotto') { lines.push(['Đủ 5 số chính', main]); lines.push(['Đủ 5 số chính + số ĐB (Jackpot)', main * c.specMax]); }
    else lines.push([`Đủ ${c.size} số (Jackpot)`, main]);
    return { main, lines };
  },
  jackpotOdds(type) { const o = this.info(type); return this.fmt(o.lines[o.lines.length - 1][1]); },
  hitsExpected(type) { const c = CVN.GAMES[type]; return c.size * c.size / c.max; },
  hitsVariance(type) { const c = CVN.GAMES[type], n = c.size, K = c.size, N = c.max; return n * (K / N) * (1 - K / N) * (N - n) / (N - 1); },
  probAtLeast(type, k) {
    const c = CVN.GAMES[type]; let p = 0;
    for (let x = k; x <= c.size; x++) p += this.comb(c.size, x) * this.comb(c.max - c.size, c.size - x) / this.comb(c.max, c.size);
    return p;
  }
};

function normCdf(z) {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  const az = Math.min(38, Math.abs(z));
  const t = 1 / (1 + 0.2316419 * az), d = 0.3989423 * Math.exp(-az * az / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return Math.max(0, Math.min(1, z > 0 ? 1 - p : p));
}

function chiSquareUniformity(rows, cfg) {
  const cnt = Array(cfg.max + 1).fill(0); let total = 0;
  rows.forEach(r => (r.main || []).forEach(n => { const v = parseInt(n, 10); if (v >= 1 && v <= cfg.max) { cnt[v]++; total++; } }));
  if (total === 0 || cfg.max <= 1) return null;
  const E = total / cfg.max; let chi = 0;
  for (let i = 1; i <= cfg.max; i++) chi += Math.pow(cnt[i] - E, 2) / E;
  const df = cfg.max - 1;
  const ratio = Math.max(1e-9, chi / df);
  const z = (Math.pow(ratio, 1 / 3) - (1 - 2 / (9 * df))) / Math.sqrt(2 / (9 * df));
  return { chi, df, p: Math.max(0, Math.min(1, 1 - normCdf(z))), total, draws: rows.length };
}

function computeStats(type, winLimit = 'all') {
  const cfg = CVN.GAMES[type], view = buildDescriptiveView(CVN.online[type] || [], type, winLimit), rows = view.rows, T = view.win, N = cfg.max, K = cfg.size;
  const draws = rows.map(row => getRowMeta(row).mainInts.slice(0, K)), poolDraws = rows.map(row => {
    const meta = getRowMeta(row), nums = [...meta.mainInts.slice(0, K)];
    if (type === 'power' && Number.isFinite(meta.specInt)) nums.push(meta.specInt);
    return Array.from(new Set(nums.filter(n => n >= 1 && n <= N)));
  });
  const freq = Array.from(view.main.counts), freq30 = Array.from(view.main.recent), freq5 = new Int32Array(N + 1);
  for (let r = 0; r < Math.min(5, T); r++) for (const n of poolDraws[r]) freq5[n]++;
  const gaps = view.main.items.map(x => ({
    n: x.n, num: x.num, gap: x.gap, avgGap: x.avgGap, maxGap: x.maxGap, freq: x.count, freq5: freq5[x.n], freq30: freq30[x.n],
    recentCount: x.recentCount, recentRate: x.recentRate, rate: x.rate, consec: x.consec, maxConsec: x.maxConsec, inLastDraw: x.inLastDraw
  }));
  const sums = draws.map(d => d.reduce((a, b) => a + b, 0)), sorted = [...sums].sort((a, b) => a - b);
  const pct = q => sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : 0;
  const spans = draws.map(d => d.length ? (Math.max(...d) - Math.min(...d)) : 0), sortedSpans = [...spans].sort((a, b) => a - b);
  const spanPct = q => sortedSpans.length ? sortedSpans[Math.min(sortedSpans.length - 1, Math.floor(q * sortedSpans.length))] : 0;
  const spanMean = spans.length ? spans.reduce((a, b) => a + b, 0) / spans.length : 0;
  const minSpan = sortedSpans[0] || 0, maxSpan = sortedSpans[sortedSpans.length - 1] || 0;
  const dist = fn => { const o = {}; for (const d of draws) { const k = fn(d); o[k] = (o[k] || 0) + 1; } return o; };
  const consecFn = d => { let c = 0; for (let i = 1; i < d.length; i++) if (d[i] - d[i - 1] === 1) c++; return c; };
  const decCount = cfg.decades || Math.ceil((N + 1) / 10), decFreqAll = new Array(decCount).fill(0), decFreq30 = new Array(decCount).fill(0), decZeroDraw = new Array(decCount).fill(0);
  const convAllMap = {}, conv30Map = {}, convLastSeen = {};
  for (let i = 0; i < T; i++) {
    const d = draws[i], decHit = new Int32Array(decCount);
    for (const n of d) { const g = getDecade(n, N); decFreqAll[g]++; if (i < 30) decFreq30[g]++; decHit[g]++; }
    for (let g = 0; g < decCount; g++) if (decHit[g] === 0) decZeroDraw[g]++;
    const pat = getRowMeta(rows[i]).convPat; convAllMap[pat] = (convAllMap[pat] || 0) + 1; if (i < 30) conv30Map[pat] = (conv30Map[pat] || 0) + 1;
    if (convLastSeen[pat] === undefined) convLastSeen[pat] = i;
  }
  const topConvPatterns = Object.keys(convAllMap).map(pat => ({ pat, countAll: convAllMap[pat], count30: conv30Map[pat] || 0, gap: convLastSeen[pat] ?? T })).sort((a, b) => (b.count30 - a.count30) || (b.countAll - a.countAll) || a.gap - b.gap);
  const zeroConv30Patterns = topConvPatterns.filter(x => x.count30 === 0).slice(0, 18);
  const sum5kHistVals = [];
  if (T > 5) {
    const win5 = new Int32Array(N + 1);
    for (let k = 1; k <= 5; k++) { const pd = poolDraws[k]; for (let j = 0; j < pd.length; j++) win5[pd[j]]++; }
    for (let i = 0; i + 5 < T; i++) {
      const di = draws[i]; let s5 = 0;
      for (let j = 0; j < di.length; j++) s5 += win5[di[j]];
      sum5kHistVals.push(s5);
      if (i + 6 < T) {
        const outD = poolDraws[i + 1], inD = poolDraws[i + 6];
        for (let j = 0; j < outD.length; j++) win5[outD[j]]--;
        for (let j = 0; j < inD.length; j++) win5[inD[j]]++;
      }
    }
  }
  const repeatPrevDist = {};
  const prevStamp = new Uint8Array(N + 1);
  for (let i = 0; i + 1 < T; i++) {
    prevStamp.fill(0);
    const pDraw = draws[i + 1]; for (let j = 0; j < pDraw.length; j++) prevStamp[pDraw[j]] = 1;
    let rep = 0; const cur = draws[i]; for (let j = 0; j < cur.length; j++) if (prevStamp[cur[j]]) rep++;
    repeatPrevDist[rep] = (repeatPrevDist[rep] || 0) + 1;
  }
  const pairMap = {};
  for (const d of poolDraws) { const sPair = [...d].sort((a, b) => a - b); for (let a = 0; a < sPair.length; a++) for (let b = a + 1; b < sPair.length; b++) { const key = PAD2[sPair[a]] + ' - ' + PAD2[sPair[b]]; pairMap[key] = (pairMap[key] || 0) + 1; } }
  const topPairs = Object.entries(pairMap).sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0])).slice(0, 20);
  const topPairsWithLift = topPairs.map(([pair, cnt]) => {
    const parts = pair.split(' - ');
    const a = parseInt(parts[0], 10), b = parseInt(parts[1], 10);
    const fa = freq[a] || 0, fb = freq[b] || 0;
    const lift = (fa > 0 && fb > 0 && T > 0) ? ((cnt * T) / (fa * fb)) : 1;
    return { pair, cnt, ratePct: T ? (cnt / T * 100) : 0, lift };
  });
  const chi = chiSquareUniformity(rows, cfg);
  const expCount = T * view.main.expected;
  const sdCount = Math.sqrt(Math.max(1e-6, T * view.main.expected * (1 - view.main.expected)));
  const zScores = [];
  for (let n = 1; n <= N; n++) {
    const f = freq[n] || 0;
    zScores.push({ n, num: PAD2[n], freq: f, exp: expCount, z: (f - expCount) / sdCount });
  }
  zScores.sort((a, b) => Math.abs(b.z) - Math.abs(a.z) || a.n - b.n);
  const specStats = view.special ? { sMax: cfg.specMax, sFreq: Array.from(view.special.counts), sGap: view.special.items.map(x => x.gap), items: view.special.items } : view.powerPosition ? { sMax: N, sFreq: Array.from(view.powerPosition.counts), sGap: view.powerPosition.items.map(x => x.gap), items: view.powerPosition.items } : null;
  const mid = Math.floor(N / 2);
  let totalOdd = 0, totalLow = 0, totalBalls = 0;
  const odd = {}, low = {}, maxTail = {}, maxDec = {};
  const _tc = new Int32Array(10), _dc = new Int32Array(decCount);
  for (let i = 0; i < T; i++) {
    const d = draws[i];
    _tc.fill(0); _dc.fill(0);
    let oddI = 0, lowI = 0, mT = 0, mD = 0;
    for (let j = 0; j < d.length; j++) {
      const n = d[j];
      totalBalls++;
      if (n & 1) { totalOdd++; oddI++; }
      if (n <= mid) { totalLow++; lowI++; }
      const tl = n % 10, dc = getDecade(n, N);
      const tv = ++_tc[tl]; if (tv > mT) mT = tv;
      const dv = ++_dc[dc]; if (dv > mD) mD = dv;
    }
    odd[oddI] = (odd[oddI] || 0) + 1;
    low[lowI] = (low[lowI] || 0) + 1;
    maxTail[mT] = (maxTail[mT] || 0) + 1;
    maxDec[mD] = (maxDec[mD] || 0) + 1;
  }
  const tailCounts = new Array(10).fill(0), tail30 = new Array(10).fill(0);
  for (let i = 0; i < T; i++) for (const n of poolDraws[i]) { tailCounts[n % 10]++; if (i < 30) tail30[n % 10]++; }
  return {
    view, cfg, N, K, T, p: view.main.expected, freq, freq5, freq30, gaps, sums, pct, mean: view.structure.avgSum, minSum: sorted[0] || 0, maxSum: sorted[sorted.length - 1] || 0,
    spans, spanPct, spanMean, minSpan, maxSpan, chi, zScores, topPairsWithLift,
    odd, low, consec: dist(consecFn), maxTail, maxDec,
    decCount, decFreqAll, decFreq30, decZeroDraw, convAllMap, conv30Map, topConvPatterns, zeroConv30Patterns,
    sum5kHistVals, sum5kMean: sum5kHistVals.length ? sum5kHistVals.reduce((a, b) => a + b, 0) / sum5kHistVals.length : 0, repeatPrevDist,
    topPairs, specStats, totalOdd, totalLow, totalBalls, recentRows: rows.slice(0, view.recentN), recentSums: sums.slice(0, view.recentN), recentSum5k: sum5kHistVals.slice(0, view.recentN), tailCounts, tail30
  };
}

const STAT_DIST_COLORS = ['#00f2fe', '#00ff66', '#ffab00', '#ff007f', '#b366ff', '#38bdf8', '#f43f5e', '#a3e635', '#fb923c', '#94a3b8'];
const STAT_CHART_COLORS = ['#00b8c4', '#22c55e', '#f59e0b', '#ec4899', '#8b5cf6', '#f97316', '#38bdf8', '#ef4444', '#84cc16', '#14b8a6', '#a855f7', '#fb7185'];

function _svgTheme() {
  const dark = (typeof getThemeMode === 'function' ? getThemeMode() : 'dark') === 'dark';
  return dark
    ? { dark: true, bg: '#0e0e16', cardBg: '#121322', grid: '#242438', text: '#cbd5e1', muted: '#8a8a9e', cyan: '#00f2fe', base: '#00b8c4', green: '#22c55e', hot: '#ff7300', cold: '#ff007f', amber: '#ffab00', purple: '#a855f7', out: '#3a3a52' }
    : { dark: false, bg: '#f8fafc', cardBg: '#ffffff', grid: '#e2e8f0', text: '#0f172a', muted: '#475569', cyan: '#0284c7', base: '#0284c7', green: '#16a34a', hot: '#ea580c', cold: '#db2777', amber: '#b45309', purple: '#7c3aed', out: '#cbd5e1' };
}

function svgFreq(st) {
  const th = _svgTheme();
  const bandCol = th.dark ? 'rgba(0,242,254,.08)' : 'rgba(2,132,199,.10)';
  const W = 640, H = 156, padL = 26, padB = 18, padT = 8, n = st.N, bw = (W - padL - 4) / n, exp = st.T * st.p, sd = Math.sqrt(Math.max(1e-6, st.T * st.p * (1 - st.p)));
  const maxV = Math.max(1, exp + 3.2 * sd, ...st.freq.slice(1)), y = v => padT + (H - padT - padB) * (1 - v / maxV);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Tần suất xuất hiện từng số" class="stats-svg-canvas" style="background:${th.bg}">`;
  s += `<rect x="${padL}" y="${y(exp + 2 * sd)}" width="${W - padL - 4}" height="${Math.max(1, y(exp - 2 * sd) - y(exp + 2 * sd))}" fill="${bandCol}"/>`;
  for (let i = 1; i <= n; i++) {
    const v = st.freq[i], z = (v - exp) / sd, x = padL + (i - 1) * bw, col = z > 2 ? th.hot : (z < -2 ? th.cold : th.base);
    s += `<rect x="${x + 0.5}" y="${y(v)}" width="${Math.max(1, bw - 1)}" height="${Math.max(0, H - padB - y(v))}" rx="1.2" fill="${col}"><title>Số ${padZero(i)}: ${v} lần (kỳ vọng ${exp.toFixed(1)}, z=${z >= 0 ? '+' : ''}${z.toFixed(1)})</title></rect>`;
    if (n <= 45 || i % 5 === 0 || i === 1) s += `<text x="${x + bw / 2}" y="${H - 4}" font-size="${n <= 35 ? 9 : 8}" fill="${th.muted}" text-anchor="middle">${i}</text>`;
  }
  s += `<line x1="${padL}" x2="${W - 4}" y1="${y(exp)}" y2="${y(exp)}" stroke="${th.amber}" stroke-dasharray="4 3" stroke-width="1.2"/><text x="2" y="${y(exp) + 3}" font-size="9" font-weight="700" fill="${th.amber}">${exp.toFixed(0)}</text></svg>`;
  return s;
}

function svgHist(values, lo, hi) {
  if (!Array.isArray(values) || !values.length) return '<div class="tl-note">Chưa có dữ liệu tổng dãy để vẽ biểu đồ.</div>';
  const th = _svgTheme();
  const W = 640, H = 124, padB = 18, bins = 24, mn = Math.min(...values), mx = Math.max(...values);
  const bw = Math.max(1, (mx - mn + 1) / bins), cnt = Array(bins).fill(0);
  values.forEach(v => { cnt[Math.min(bins - 1, Math.max(0, Math.floor((v - mn) / bw)))]++; });
  const m = Math.max(1, ...cnt), bx = (W - 8) / bins;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Phân bố tổng dãy" class="stats-svg-canvas" style="background:${th.bg}">`;
  cnt.forEach((c, i) => {
    const a = mn + i * bw, b = a + bw, inside = b >= lo && a <= hi, h = (H - padB - 8) * c / m;
    s += `<rect x="${4 + i * bx + 0.5}" y="${H - padB - h}" width="${Math.max(1, bx - 1)}" height="${Math.max(0, h)}" rx="1.5" fill="${inside ? th.base : th.out}"><title>Tổng ${Math.round(a)}–${Math.round(b)}: ${c} kỳ</title></rect>`;
    if (i % 3 === 0) s += `<text x="${4 + i * bx}" y="${H - 4}" font-size="9" fill="${th.muted}">${Math.round(a)}</text>`;
  });
  return s + '</svg>';
}

function svgStructuralDonuts(st, type) {
  const th = _svgTheme();
  const oddBase = type === 'lotto' ? 18 / 35 : type === 'mega' ? 23 / 45 : 28 / 55;
  const lowBase = type === 'lotto' ? 17 / 35 : type === 'mega' ? 22 / 45 : 27 / 55;
  const oddPct = st.totalBalls ? st.totalOdd / st.totalBalls * 100 : oddBase * 100;
  const evenPct = 100 - oddPct;
  const lowPct = st.totalBalls ? st.totalLow / st.totalBalls * 100 : lowBase * 100;
  const highPct = 100 - lowPct;
  const r = 30, cx = 44, cy = 44, C = 2 * Math.PI * r;
  const makeDonut = (pct, colA, colB, lblA, lblB, title, sub) => {
    const dashA = (Math.max(0, Math.min(100, pct)) / 100) * C;
    return `
      <div class="stats-donut-card">
        <svg viewBox="0 0 88 88" width="84" height="84" role="img" aria-label="${escapeAttr(title)}">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colB}" stroke-width="10" opacity="0.88"><title>${escapeHtml(lblB)}: ${(100 - pct).toFixed(1)}%</title></circle>
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${colA}" stroke-width="10" stroke-dasharray="${dashA.toFixed(2)} ${C.toFixed(2)}" transform="rotate(-90 ${cx} ${cy})" stroke-linecap="round"><title>${escapeHtml(lblA)}: ${pct.toFixed(1)}%</title></circle>
          <text x="${cx}" y="${cy - 1}" text-anchor="middle" font-size="13" font-weight="900" fill="${th.text}">${pct.toFixed(0)}%</text>
          <text x="${cx}" y="${cy + 11}" text-anchor="middle" font-size="8" font-weight="700" fill="${th.muted}">${escapeHtml(lblA)}</text>
        </svg>
        <div class="stats-donut-meta">
          <b>${escapeHtml(title)}</b>
          <span><i style="background:${colA}"></i>${escapeHtml(lblA)}: <b>${pct.toFixed(1)}%</b></span>
          <span><i style="background:${colB}"></i>${escapeHtml(lblB)}: <b>${(100 - pct).toFixed(1)}%</b></span>
          <small>${escapeHtml(sub)}</small>
        </div>
      </div>`;
  };
  const chiP = st.chi ? st.chi.p : 1;
  const chiPct = Math.round(Math.max(0, Math.min(100, chiP * 100)));
  return `<div class="stats-donut-row">
    ${makeDonut(oddPct, th.cyan, th.cold, 'Số Lẻ', 'Số Chẵn', 'Tỷ lệ Chẵn / Lẻ', `Nền lý thuyết lẻ ${(oddBase * 100).toFixed(1)}%`)}
    ${makeDonut(lowPct, th.green, th.amber, 'Số Thấp', 'Số Cao', `Thấp (≤${Math.floor(st.N / 2)}) / Cao`, `Nền lý thuyết thấp ${(lowBase * 100).toFixed(1)}%`)}
    ${makeDonut(chiPct, chiP >= 0.05 ? th.green : th.hot, th.grid, 'p-value χ²', 'Độ lệch', 'Độ đồng đều χ²', st.chi ? `χ² = ${st.chi.chi.toFixed(1)} (df ${st.chi.df})` : 'Chưa đủ kỳ')}
  </div>`;
}

function svgHotGapCompare(byFreq, byGap, recentN) {
  const th = _svgTheme();
  const hot = (byFreq || []).slice(0, 8), cold = (byGap || []).slice(0, 8);
  if (!hot.length || !cold.length) return '';
  const maxHot = Math.max(1, ...hot.map(x => x.recentCount));
  const maxGap = Math.max(1, ...cold.map(x => x.gap));
  const rowH = 19, padT = 24, H = padT + Math.max(hot.length, cold.length) * rowH + 8, W = 640;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="So sánh số nóng ${recentN}K và Gap dài nhất" class="stats-svg-canvas" style="background:${th.bg}">`;
  s += `<text x="12" y="15" font-size="10.5" font-weight="800" fill="${th.cyan}">🔥 TOP NÓNG (${recentN} KỲ GẦN)</text>`;
  s += `<text x="332" y="15" font-size="10.5" font-weight="800" fill="${th.amber}">⏳ GAP HIỆN TẠI DÀI NHẤT</text>`;
  s += `<line x1="320" y1="8" x2="320" y2="${H - 6}" stroke="${th.grid}" stroke-dasharray="3 3"/>`;
  hot.forEach((x, idx) => {
    const y = padT + idx * rowH, wBar = Math.max(8, (x.recentCount / maxHot) * 206);
    s += `<text x="12" y="${y + 12}" font-size="10" font-weight="800" fill="${th.text}">${pad2(x.n)}</text>`;
    s += `<rect x="34" y="${y + 2}" width="${wBar.toFixed(1)}" height="12" rx="3" fill="${idx < 3 ? th.hot : th.base}"><title>Số ${pad2(x.n)}: ${x.recentCount}/${recentN} kỳ gần nhất (tổng ${x.freq} lần, gap ${x.gap})</title></rect>`;
    s += `<text x="${(39 + wBar).toFixed(1)}" y="${y + 11.5}" font-size="9.5" font-weight="700" fill="${th.muted}">${x.recentCount} lần</text>`;
  });
  cold.forEach((x, idx) => {
    const y = padT + idx * rowH, wBar = Math.max(8, (x.gap / maxGap) * 202);
    s += `<text x="332" y="${y + 12}" font-size="10" font-weight="800" fill="${th.text}">${pad2(x.n)}</text>`;
    s += `<rect x="354" y="${y + 2}" width="${wBar.toFixed(1)}" height="12" rx="3" fill="${idx < 3 ? th.cold : th.purple}"><title>Số ${pad2(x.n)}: vắng ${x.gap} kỳ (TB ${x.avgGap === null ? '—' : x.avgGap.toFixed(1)} kỳ, dài nhất ${x.maxGap ?? '—'})</title></rect>`;
    s += `<text x="${(359 + wBar).toFixed(1)}" y="${y + 11.5}" font-size="9.5" font-weight="700" fill="${th.muted}">${x.gap} kỳ</text>`;
  });
  return s + '</svg>';
}

function svgDecadeGroupedBar(st) {
  const th = _svgTheme();
  const totalAll = st.decFreqAll.reduce((a, b) => a + b, 0) || 1;
  const total30 = st.decFreq30.reduce((a, b) => a + b, 0) || 1;
  const W = 560, H = 148, padL = 32, padB = 22, padT = 16, iw = W - padL - 12, ih = H - padT - padB;
  const pctAll = st.decFreqAll.map(v => v / totalAll * 100);
  const pct30 = st.decFreq30.map(v => v / total30 * 100);
  const yMax = Math.max(25, Math.ceil(Math.max(...pctAll, ...pct30) / 5) * 5);
  const gw = iw / st.decCount, bw = Math.min(20, gw * 0.32);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Biểu đồ tỷ trọng hàng chục" class="stats-svg-canvas" style="background:${th.bg}">`;
  for (let g = 0; g <= 4; g++) {
    const val = yMax * g / 4, y = padT + ih - (val / yMax) * ih;
    s += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - 8}" y2="${y.toFixed(1)}" stroke="${th.grid}"/><text x="${padL - 4}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="${th.muted}">${val.toFixed(0)}%</text>`;
  }
  for (let g = 0; g < st.decCount; g++) {
    const cx = padL + g * gw + gw / 2;
    const hAll = (pctAll[g] / yMax) * ih, h30 = (pct30[g] / yMax) * ih;
    const minD = Math.max(1, g * 10), maxD = Math.min(st.N, g * 10 + 9);
    s += `<rect x="${(cx - bw - 1.5).toFixed(1)}" y="${(padT + ih - hAll).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, hAll).toFixed(1)}" rx="2" fill="${th.base}"><title>Hàng ${g}x (${padZero(minD)}–${padZero(maxD)}) · Toàn phạm vi: ${st.decFreqAll[g]} lần (${pctAll[g].toFixed(1)}%)</title></rect>`;
    s += `<rect x="${(cx + 1.5).toFixed(1)}" y="${(padT + ih - h30).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, h30).toFixed(1)}" rx="2" fill="${th.amber}"><title>Hàng ${g}x · ${st.view.recentN}K gần nhất: ${st.decFreq30[g]} lần (${pct30[g].toFixed(1)}%)</title></rect>`;
    s += `<text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${th.text}">${g}x</text>`;
  }
  s += `<rect x="${W - 140}" y="4" width="8" height="8" rx="1.5" fill="${th.base}"/><text x="${W - 129}" y="11" font-size="8.5" fill="${th.muted}">Toàn kỳ</text>`;
  s += `<rect x="${W - 76}" y="4" width="8" height="8" rx="1.5" fill="${th.amber}"/><text x="${W - 65}" y="11" font-size="8.5" fill="${th.muted}">${st.view.recentN}K gần</text>`;
  return s + '</svg>';
}

function svgTailBars(st) {
  const th = _svgTheme();
  const totalAll = st.tailCounts.reduce((a, b) => a + b, 0) || 1;
  const total30 = st.tail30.reduce((a, b) => a + b, 0) || 1;
  const pAll = st.tailCounts.map(v => v / totalAll * 100);
  const p30 = st.tail30.map(v => v / total30 * 100);
  const W = 520, H = 136, padL = 30, padB = 20, padT = 14, iw = W - padL - 10, ih = H - padT - padB;
  const yMax = Math.max(18, Math.ceil(Math.max(...pAll, ...p30) / 5) * 5);
  const gw = iw / 10, bw = Math.min(16, gw * 0.34), y10 = padT + ih - (10 / yMax) * ih;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Biểu đồ đuôi số 0 đến 9" class="stats-svg-canvas" style="background:${th.bg}">`;
  for (let g = 0; g <= 3; g++) {
    const val = yMax * g / 3, y = padT + ih - (val / yMax) * ih;
    s += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - 8}" y2="${y.toFixed(1)}" stroke="${th.grid}"/><text x="${padL - 4}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="${th.muted}">${val.toFixed(0)}%</text>`;
  }
  s += `<line x1="${padL}" y1="${y10.toFixed(1)}" x2="${W - 8}" y2="${y10.toFixed(1)}" stroke="${th.amber}" stroke-dasharray="3 3" opacity="0.85"/>`;
  for (let d = 0; d < 10; d++) {
    const cx = padL + d * gw + gw / 2;
    const hAll = (pAll[d] / yMax) * ih, h30 = (p30[d] / yMax) * ih, delta = p30[d] - pAll[d];
    s += `<rect x="${(cx - bw - 1).toFixed(1)}" y="${(padT + ih - hAll).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, hAll).toFixed(1)}" rx="1.5" fill="${th.base}"><title>Đuôi ${d} · Toàn kỳ: ${st.tailCounts[d]} (${pAll[d].toFixed(1)}%)</title></rect>`;
    s += `<rect x="${(cx + 1).toFixed(1)}" y="${(padT + ih - h30).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, h30).toFixed(1)}" rx="1.5" fill="${delta >= 0 ? th.green : th.cold}"><title>Đuôi ${d} · ${st.view.recentN}K: ${st.tail30[d]} (${p30[d].toFixed(1)}%, chênh ${delta >= 0 ? '+' : ''}${delta.toFixed(1)} pp)</title></rect>`;
    s += `<text x="${cx.toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${th.text}">${d}</text>`;
  }
  return s + '</svg>';
}

function svgRecentTrendSparkline(st) {
  const th = _svgTheme();
  const sums = (st.recentSums || []).slice().reverse();
  const s5k = (st.recentSum5k || []).slice().reverse();
  if (sums.length < 2) return '';
  const drawPoly = (arr, col, label, lo = null, hi = null) => {
    const W = 320, H = 98, padL = 28, padR = 10, padT = 18, padB = 16, iw = W - padL - padR, ih = H - padT - padB;
    const mn = Math.min(...arr, lo ?? Infinity), mx = Math.max(...arr, hi ?? -Infinity);
    const span = Math.max(1, mx - mn);
    const xAt = i => padL + (arr.length > 1 ? i / (arr.length - 1) * iw : iw / 2);
    const yAt = v => padT + ih - ((v - mn) / span) * ih;
    let out = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${escapeAttr(label)}" class="stats-svg-canvas" style="background:${th.bg}">`;
    out += `<text x="${padL}" y="12" font-size="9.5" font-weight="800" fill="${col}">${escapeHtml(label)}</text>`;
    if (lo !== null && hi !== null && hi >= lo) {
      const yTop = yAt(hi), yBot = yAt(lo);
      out += `<rect x="${padL}" y="${yTop.toFixed(1)}" width="${iw}" height="${Math.max(2, yBot - yTop).toFixed(1)}" fill="${col}" opacity="0.10"/>`;
    }
    const pts = arr.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
    out += `<polyline fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" points="${pts}"/>`;
    arr.forEach((v, i) => {
      out += `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="${i === arr.length - 1 ? 3.5 : 2.1}" fill="${i === arr.length - 1 ? th.amber : col}"><title>${escapeHtml(label)} · Điểm ${i + 1}: ${v}</title></circle>`;
    });
    out += `<text x="${padL - 3}" y="${(padT + 6).toFixed(1)}" text-anchor="end" font-size="8" fill="${th.muted}">${Math.round(mx)}</text>`;
    out += `<text x="${padL - 3}" y="${(H - padB).toFixed(1)}" text-anchor="end" font-size="8" fill="${th.muted}">${Math.round(mn)}</text>`;
    out += `<text x="${padL}" y="${H - 4}" font-size="7.5" fill="${th.muted}">Cũ hơn</text><text x="${W - padR}" y="${H - 4}" text-anchor="end" font-size="7.5" fill="${th.muted}">Mới nhất (${arr[arr.length - 1]})</text>`;
    return out + '</svg>';
  };
  return `<div class="stats-trend-grid">${drawPoly(sums, th.cyan, `📈 Xu hướng Tổng dãy (${sums.length} kỳ)`, st.pct(0.05), st.pct(0.95))}${s5k.length >= 2 ? drawPoly(s5k, th.green, `🔥 Xu hướng Tổng biên 5K (${s5k.length} kỳ)`) : ''}</div>`;
}

function distVisualRow(label, o, hint) {
  const keys = Object.keys(o || {}).map(Number).sort((a, b) => a - b);
  if (!keys.length) return '';
  const total = keys.reduce((s, k) => s + (o[k] || 0), 0) || 1;
  const modeK = keys.reduce((a, b) => ((o[b] || 0) > (o[a] || 0) ? b : a), keys[0]);
  const segs = keys.map((k, i) => { const pct = 100 * (o[k] || 0) / total; return `<span class="stat-dist-seg" style="width:${pct.toFixed(2)}%;background:${STAT_DIST_COLORS[i % STAT_DIST_COLORS.length]}" title="${k}: ${o[k]} kỳ (${pct.toFixed(1)}%)"></span>`; }).join('');
  const leg = keys.map((k, i) => `<span class="stat-dist-leg"><i style="background:${STAT_DIST_COLORS[i % STAT_DIST_COLORS.length]}"></i>${k}: <b>${(100 * (o[k] || 0) / total).toFixed(1)}%</b></span>`).join('');
  return `<tr><td class="sd-label">${label}${hint ? `<small>${hint}</small>` : ''}</td><td><div class="stat-dist-bar">${segs}</div><div class="stat-dist-legend">${leg}</div></td><td class="sd-mode"><b>${modeK}</b><small>${(100 * (o[modeK] || 0) / total).toFixed(0)}%</small></td></tr>`;
}

function buildRolling30Series(rawRows, type, pool = 'main') {
  const cfg = CVN.GAMES[type], max = pool === 'spec' ? cfg.specMax : cfg.max, win = Math.min(30, rawRows.length);
  const count = Math.max(0, rawRows.length - win + 1);
  const series = Array.from({ length: max }, (_, i) => ({ num: pad2(i + 1), n: i + 1, values: new Array(count) }));
  const labels = new Array(count);
  if (!count) return { labels, items: series, win, baseProb: 0, pool };
  const counts = new Int32Array(max + 1);
  const seen = new Uint8Array(max + 1);
  const applyRow = (row, delta) => {
    if (!row) return;
    const meta = getRowMeta(row);
    if (pool === 'spec') {
      const n = meta.specInt;
      if (Number.isFinite(n) && n >= 1 && n <= max) counts[n] += delta;
      return;
    }
    seen.fill(0);
    const mi = meta.mainInts;
    for (let j = 0; j < mi.length; j++) {
      const n = mi[j];
      if (n >= 1 && n <= max && !seen[n]) { seen[n] = 1; counts[n] += delta; }
    }
    if (type === 'power' && Number.isFinite(meta.specInt) && meta.specInt >= 1 && meta.specInt <= max && !seen[meta.specInt]) {
      seen[meta.specInt] = 1;
      counts[meta.specInt] += delta;
    }
  };
  let start = rawRows.length - win, end = rawRows.length - 1;
  for (let r = start; r <= end; r++) applyRow(rawRows[r], 1);
  for (let point = 0; point < count; point++) {
    for (let n = 1; n <= max; n++) series[n - 1].values[point] = counts[n] / win * 100;
    labels[point] = normalizeDrawDateStr(rawRows[start]?.date || '').bareDate || `Kỳ ${start + 1}`;
    if (point + 1 < count) {
      applyRow(rawRows[end], -1);
      end--;
      start--;
      applyRow(rawRows[start], 1);
    }
  }
  const baseProb = (pool === 'spec' ? 1 : (cfg.size + (type === 'power' ? 1 : 0))) / max * 100;
  return { labels, items: series, win, baseProb, pool };
}

function svgRollingSeries(series, selectedNums, focusNum = null) {
  if (!series.labels.length) return '<div class="tl-note">Chưa đủ dữ liệu để vẽ tần suất trượt.</div>';
  const active = series.items.filter(it => selectedNums.includes(it.num));
  if (!active.length) return '<div class="tl-note">Chọn ít nhất 1 số để hiển thị biểu đồ.</div>';
  const th = _svgTheme();
  const W = 760, H = 250, L = 42, R = 54, T = 16, B = 34, iw = W - L - R, ih = H - T - B, M = series.labels.length;
  const maxV = Math.max(series.baseProb + 5, ...active.flatMap(it => it.values));
  const yMax = Math.max(10, Math.ceil((maxV + 1) / 5) * 5);
  const xAt = i => L + (M > 1 ? i / (M - 1) * iw : iw / 2), yAt = v => T + ih - v / yMax * ih;
  let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Biểu đồ tần suất trượt ${series.win} kỳ" class="stats-svg-canvas" style="background:${th.bg}">`;
  for (let g = 0; g <= 4; g++) {
    const v = yMax * g / 4, y = yAt(v);
    svg += `<line x1="${L}" y1="${y.toFixed(1)}" x2="${W - R}" y2="${y.toFixed(1)}" stroke="${th.grid}"/><text x="${L - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="9" fill="${th.muted}">${v.toFixed(1)}%</text>`;
  }
  const baseY = yAt(series.baseProb);
  svg += `<line x1="${L}" y1="${baseY.toFixed(1)}" x2="${W - R}" y2="${baseY.toFixed(1)}" stroke="${th.amber}" stroke-dasharray="4 3"/><text x="${W - R - 2}" y="${(baseY - 3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="${th.amber}">Nền ${series.baseProb.toFixed(2)}%</text>`;
  const labelStep = Math.max(1, Math.ceil(M / 7));
  series.labels.forEach((lb, i) => { if (i % labelStep === 0 || i === M - 1) svg += `<text x="${xAt(i).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="8.5" fill="${th.muted}">${escapeHtml(lb)}</text>`; });
  active.forEach((it, idx) => {
    const col = STAT_CHART_COLORS[idx % STAT_CHART_COLORS.length], opacity = focusNum && focusNum !== it.num ? 0.2 : 1;
    const pts = it.values.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');
    svg += `<polyline fill="none" stroke="${col}" stroke-width="${focusNum === it.num ? 2.8 : 1.8}" opacity="${opacity}" points="${pts}"/>`;
    it.values.forEach((v, i) => {
      if (i % Math.max(1, Math.ceil(M / 45)) !== 0 && i !== M - 1) return;
      svg += `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="${focusNum === it.num ? 3.6 : 2.4}" fill="${col}" opacity="${opacity}" data-action="stats-focus-num" data-pool="${series.pool || 'main'}" data-num="${it.num}" style="cursor:pointer"><title>Số ${it.num} · ${escapeHtml(series.labels[i])}: ${(v * series.win / 100).toFixed(0)}/${series.win} kỳ (${v.toFixed(2)}%)</title></circle>`;
    });
    const last = it.values[M - 1];
    svg += `<text x="${W - R + 5}" y="${(yAt(last) + 3).toFixed(1)}" font-size="9" font-weight="800" fill="${col}" opacity="${opacity}">${it.num}</text>`;
  });
  return svg + '</svg>';
}

function statsChartControls(series, type, pool, selected, focus) {
  const maxSelect = pool === 'spec' ? 12 : 8;
  const chips = series.items.map(it => {
    const on = selected.includes(it.num), idx = selected.indexOf(it.num), col = on ? STAT_CHART_COLORS[idx % STAT_CHART_COLORS.length] : '';
    return `<button type="button" class="stats-chart-num-chip${on ? ' on' : ''}" data-action="stats-toggle-num" data-pool="${pool}" data-num="${it.num}" style="${on ? `background:${col}` : ''}" title="Bật/tắt số ${it.num} trên biểu đồ">${it.num}</button>`;
  }).join('');
  const legend = selected.map((num, i) => `<button type="button" class="stats-chart-leg-pill" data-action="stats-focus-num" data-pool="${pool}" data-num="${num}" style="${focus === num ? 'border-color:' + STAT_CHART_COLORS[i % STAT_CHART_COLORS.length] : ''}"><span class="stats-chart-leg-dot" style="background:${STAT_CHART_COLORS[i % STAT_CHART_COLORS.length]}"></span><b>${num}</b></button>`).join('');
  const current = series.items.find(it => it.num === focus) || series.items.find(it => it.num === selected[0]);
  const callout = current ? `<div class="stats-chart-callout"><span>Số <b>${current.num}</b>: ${series.win}K gần nhất <b>${(current.values.at(-1) * series.win / 100).toFixed(0)}/${series.win}</b> (${current.values.at(-1).toFixed(2)}%)</span><span>Nền lý thuyết ${series.baseProb.toFixed(2)}% · tối đa ${maxSelect} số</span></div>` : '';
  return `${svgRollingSeries(series, selected, focus)}<div class="tl-note" style="margin:3px 0">Trục ngang: <b>quá khứ bên trái → hiện tại bên phải</b>.</div><div class="stats-chart-legend">${legend}</div>${callout}<div class="tl-sec" style="margin-top:4px">Chọn số hiển thị (tối đa ${maxSelect})</div><div class="stats-chart-num-grid">${chips}</div>`;
}

if (typeof Actions !== 'undefined') {
  Actions['stats-toggle-num'] = el => {
    const type = Hub.game, pool = el.dataset.pool === 'spec' ? 'spec' : 'main', num = el.dataset.num, key = 'statsChart_' + type + '_' + pool;
    const max = pool === 'spec' ? 12 : 8, list = [...(Hub[key] || [])];
    const idx = list.indexOf(num);
    if (idx >= 0) { if (list.length <= 1) { Utils.toast('Cần giữ ít nhất 1 số trên biểu đồ', 'warning'); return; } list.splice(idx, 1); }
    else { if (list.length >= max) list.shift(); list.push(num); }
    Hub[key] = list; renderStats();
  };
  Actions['stats-focus-num'] = el => {
    const n = el.dataset.num; if (!n) return;
    const pool = el.dataset.pool === 'spec' ? 'spec' : 'main';
    const key = 'statsFocus_' + Hub.game + (pool === 'spec' ? '_spec' : '');
    Hub[key] = Hub[key] === n ? null : n; renderStats();
  };
}

function buildBallRelationTables(statsRows, type, pool = 'main') {
  const cfg = CVN.GAMES[type], sourceMax = pool === 'spec' ? cfg.specMax : cfg.max;
  const mainPool = row => {
    const meta = getRowMeta(row), nums = [...meta.mainInts];
    if (type === 'power' && Number.isFinite(meta.specInt)) nums.push(meta.specInt);
    return [...new Set(nums.filter(n => n >= 1 && n <= cfg.max))];
  };
  const specPool = row => {
    const n = getRowMeta(row).specInt;
    return Number.isFinite(n) && n >= 1 && n <= sourceMax ? [n] : [];
  };
  const sourcePool = pool === 'spec' ? specPool : mainPool;
  const after = Array.from({ length: sourceMax + 1 }, () => new Int32Array(cfg.max + 1));
  const together = Array.from({ length: sourceMax + 1 }, () => new Int32Array(cfg.max + 1));
  const specAfter = pool === 'spec' ? Array.from({ length: sourceMax + 1 }, () => new Int32Array(sourceMax + 1)) : null;
  for (let i = 1; i < statsRows.length; i++) {
    const older = sourcePool(statsRows[i]), newer = mainPool(statsRows[i - 1]), newerSpec = specPool(statsRows[i - 1]);
    for (const a of older) for (const b of newer) if (a !== b) after[a][b]++;
    if (specAfter) for (const a of older) for (const b of newerSpec) specAfter[a][b]++;
  }
  for (const row of statsRows) {
    const sources = sourcePool(row), targets = mainPool(row);
    for (const a of sources) for (const b of targets) if (a !== b) together[a][b]++;
  }
  const sourceLabel = pool === 'spec' ? (cfg.specSeparate ? 'số đặc biệt' : 'số Power') : (type === 'power' ? 'số chính & số Power' : 'số chính');
  const targetLabel = type === 'power' ? 'số chính & số Power' : 'số chính';
  const specLabel = cfg.specSeparate ? 'số ĐB' : 'số Power';
  const rowsHtml = (map, kind, specMap = null) => {
    let html = '';
    for (let a = 1; a <= sourceMax; a++) {
      const ranked = [];
      for (let b = 1; b <= cfg.max; b++) if (map[a][b] > 0) ranked.push([b, map[a][b]]);
      ranked.sort((x, y) => (y[1] - x[1]) || (x[0] - y[0]));
      const top = ranked.slice(0, 8);
      const list = top.length ? top.map(([n, c]) => `<span class="stats-followup-item"><b>${pad2(n)}</b><span>(${c})</span></span>`).join('') : '<span style="color:var(--muted)">—</span>';
      let specCell = '';
      if (specMap) {
        const specRanked = [];
        for (let b = 1; b <= sourceMax; b++) if (specMap[a][b] > 0) specRanked.push([b, specMap[a][b]]);
        specRanked.sort((x, y) => (y[1] - x[1]) || (x[0] - y[0]));
        const specTop = specRanked.slice(0, 8);
        const specList = specTop.length ? specTop.map(([n, c]) => `<span class="stats-followup-item is-spec"><b>${pad2(n)}</b><span>(${c})</span></span>`).join('') : '<span style="color:var(--muted)">—</span>';
        specCell = `<td>${specList}</td>`;
      }
      html += `<tr><td><b style="color:${pool === 'spec' ? 'var(--orange)' : 'var(--glow)'}">${pad2(a)}</b></td><td>${list}</td>${specCell}</tr>`;
    }
    const relation = kind === 'after' ? `${sourceLabel} → ${targetLabel} kỳ kế tiếp` : `${sourceLabel} ↔ ${targetLabel} cùng kỳ`;
    const specHead = specMap ? `<th>8 ${specLabel} kỳ kế tiếp (số lần)</th>` : '';
    return `<details class="stats-followup-details" open><summary>${kind === 'after' ? 'Số hay ra sau' : 'Số hay đi cùng'} · ${relation}</summary><div class="table-scroll stats-followup-scroll"><table class="tl-table tl-compact stats-followup-table"><thead><tr><th>Số nguồn</th><th>8 ${targetLabel} tần suất cao nhất (số lần)</th>${specHead}</tr></thead><tbody>${html}</tbody></table></div></details>`;
  };
  return rowsHtml(after, 'after', specAfter) + rowsHtml(together, 'together');
}

function renderStats() {
  const type = Hub.game;
  const allowed = ['10', '30', '50', '100', '200', '350'];
  const win = allowed.includes(String(Hub.statsWin || '30')) ? String(Hub.statsWin || '30') : '30';
  Hub.statsWin = win;
  const st = computeStats(type, win), cfg = st.cfg;
  const pane = document.getElementById('hubPane'); if (!pane) return;
  if (st.T < 6) { pane.innerHTML = '<div class="tl-note">Cần ít nhất 6 kỳ dữ liệu để xem thống kê.</div>'; return; }

  const byFreq = [...st.gaps].sort((a, b) => (b.recentCount - a.recentCount) || (b.freq - a.freq) || (a.n - b.n));
  const byGap = [...st.gaps].sort((a, b) => (b.gap - a.gap) || ((b.avgGap ?? 0) - (a.avgGap ?? 0)) || (a.n - b.n));
  const exp = st.T * st.p, sd = Math.sqrt(Math.max(1e-6, st.T * st.p * (1 - st.p))), out2 = st.freq.slice(1).filter(v => Math.abs(v - exp) > 2 * sd).length;
  const oddBase = type === 'lotto' ? 18 / 35 : type === 'mega' ? 23 / 45 : 28 / 55, lowBase = type === 'lotto' ? 17 / 35 : type === 'mega' ? 22 / 45 : 27 / 55;
  const oddPct = st.totalBalls ? st.totalOdd / st.totalBalls * 100 : oddBase * 100, lowPct = st.totalBalls ? st.totalLow / st.totalBalls * 100 : lowBase * 100;
  const winSel = `<select id="statsWindow" class="count-select" title="Phạm vi dữ liệu cho toàn bộ thống kê">${[10, 30, 50, 100, 200, 350].map(n => `<option value="${n}" ${win === String(n) ? 'selected' : ''}>${n} kỳ gần nhất</option>`).join('')}</select>`;

  let decRows = '';
  for (let g = 0; g < st.decCount; g++) {
    const minD = Math.max(1, g * 10), maxD = Math.min(st.N, g * 10 + 9), cnt30 = st.decFreq30[g], balls30 = st.tail30.reduce((a, b) => a + b, 0);
    decRows += `<tr><td><b style="color:var(--glow)">${g}x</b> <span style="color:var(--muted);font-size:.66rem">(${padZero(minD)}–${padZero(maxD)})</span></td><td><b>${st.decFreqAll[g]}</b></td><td>${(st.decFreqAll[g] / st.T).toFixed(2)}</td><td><b>${cnt30}</b> <span style="color:var(--muted)">(${balls30 ? (cnt30 / balls30 * 100).toFixed(1) : '0.0'}%)</span></td><td>${(st.decZeroDraw[g] / st.T * 100).toFixed(0)}%</td></tr>`;
  }
  const topConvHtml = st.topConvPatterns.slice(0, 20).map((it, idx) => `<tr><td>${idx + 1}</td><td style="font-family:var(--font-mono);color:var(--glow)">[ ${escapeHtml(it.pat)} ]</td><td><b>${it.count30}</b></td><td>${it.countAll} <span style="color:var(--muted)">(${(it.countAll / st.T * 100).toFixed(1)}%)</span></td><td>${it.gap === 0 ? 'Kỳ mới nhất' : it.gap + ' kỳ'}</td></tr>`).join('');
  const recentRows = st.recentRows.map((r, idx) => {
    const nums = (r.main || []).map(n => parseInt(n, 10)).filter(Number.isFinite), pat = getConvertedPattern(r.main || []), sum = nums.reduce((a, b) => a + b, 0), odd = nums.filter(n => n % 2).length, low = nums.filter(n => n <= Math.floor(st.N / 2)).length;
    const tails = nums.map(n => n % 10), maxTail = tails.length ? Math.max(...Object.values(tails.reduce((m, t) => (m[t] = (m[t] || 0) + 1, m), {}))) : 0;
    const sorted = [...nums].sort((a, b) => a - b), consec = sorted.reduce((a, n, i) => a + (i > 0 && n - sorted[i - 1] === 1 ? 1 : 0), 0), s5 = st.recentSum5k[idx];
    return `<tr><td style="white-space:nowrap;color:var(--yellow)">${escapeHtml(r.date || 'Kỳ ' + (idx + 1))}</td><td style="white-space:nowrap;font-family:var(--font-mono)">${escapeHtml((r.main || []).join(' '))}${r.spec ? ` <b style="color:var(--orange)">| ${escapeHtml(r.spec)}</b>` : ''}</td><td style="font-family:var(--font-mono)">[ ${escapeHtml(pat)} ]</td><td>${st.conv30Map[pat] || 0}</td><td>${sum}</td><td>${s5 ?? '—'}</td><td>${odd}L–${nums.length - odd}C</td><td>${low}T–${nums.length - low}C</td><td>${maxTail}</td><td>${consec}</td></tr>`;
  }).join('');

  const rawAll = CVN.online[type] || [];
  const statsRows = rawAll.slice(0, Number(win));
  const followHtml = `<div class="tl-sec">4. Quan hệ bóng số · ${st.T} kỳ đang chọn</div><div class="tl-note">Mỗi hàng là một số nguồn, sắp theo thứ tự số; liệt kê 8 số có tần suất cao nhất, số trong ngoặc là số lần. “Ra sau” đếm từ kỳ nguồn sang kỳ kế tiếp; “đi cùng” đếm trong cùng kỳ. Đây chỉ là quan sát mô tả lịch sử, không phải quy tắc dự đoán.</div>${buildBallRelationTables(statsRows, type, 'main')}`;
  let specHtml = '';
  if (st.specStats) {
    const items = [...st.specStats.items].sort((a, b) => b.count - a.count || a.gap - b.gap), longest = [...st.specStats.items].sort((a, b) => b.gap - a.gap).slice(0, 6);
    specHtml = `<div class="tl-sec">${cfg.specSeparate ? 'Số đặc biệt Lotto 01–12' : 'Số Power theo vị trí (01–55)'}</div><div class="tl-note">${cfg.specSeparate ? 'Lồng ĐB riêng, kỳ vọng 1/12 ≈ 8,33% mỗi số.' : 'Bảng này chỉ đếm số ở vị trí Power, kỳ vọng 1/55 ≈ 1,82%. Tần suất cùng lồng đã gộp ở bảng số chính và không đếm trùng hai lần.'}</div><div class="stats-grid-2"><div class="stats-visual-card"><h6>Xuất hiện nhiều trong ${st.T} kỳ</h6><p>${items.slice(0, 8).map(x => `<span class="hub-chip">${pad2(x.n)} (${x.count})</span>`).join(' ')}</p></div><div class="stats-visual-card"><h6>Gap hiện tại dài</h6><p>${longest.map(x => `<span class="hub-chip">${pad2(x.n)} (${x.gap} kỳ)</span>`).join(' ')}</p></div></div>${buildBallRelationTables(statsRows, type, 'spec')}`;
  }

  const mainSeries = buildRolling30Series(rawAll, type, 'main');
  const mainKey = 'statsChart_' + type + '_main';
  let mainSelected = Array.isArray(Hub[mainKey]) ? Hub[mainKey].filter(n => mainSeries.items.some(it => it.num === n)).slice(0, 8) : [];
  if (!mainSelected.length) mainSelected = [...mainSeries.items].sort((a, b) => b.values.at(-1) - a.values.at(-1) || a.n - b.n).slice(0, 8).map(it => it.num);
  Hub[mainKey] = mainSelected;
  const mainFocusKey = 'statsFocus_' + type;
  const mainFocus = mainSelected.includes(Hub[mainFocusKey]) ? Hub[mainFocusKey] : null;
  const mainChart = `<div class="tl-sec">5. Tần suất trượt 30K tương tác · số chính</div>${statsChartControls(mainSeries, type, 'main', mainSelected, mainFocus)}`;

  let specChart = '';
  if (cfg.specSeparate) {
    const specSeries = buildRolling30Series(rawAll, type, 'spec'), specKey = 'statsChart_' + type + '_spec';
    let selected = Array.isArray(Hub[specKey]) ? Hub[specKey].filter(n => specSeries.items.some(it => it.num === n)).slice(0, 12) : [];
    if (!selected.length) selected = specSeries.items.map(it => it.num);
    Hub[specKey] = selected;
    const focusKey = 'statsFocus_' + type + '_spec', focus = selected.includes(Hub[focusKey]) ? Hub[focusKey] : null;
    specChart = `<div class="tl-sec">6. Tần suất trượt 30K · Số đặc biệt Lotto (01–12)</div>${statsChartControls(specSeries, type, 'spec', selected, focus)}`;
  }

  const tailTotal = st.tailCounts.reduce((a, b) => a + b, 0) || 1, tail30Total = st.tail30.reduce((a, b) => a + b, 0) || 1;
  const tailRows = st.tailCounts.map((c, d) => { const pct = c / tailTotal * 100, recentPct = st.tail30[d] / tail30Total * 100, delta = recentPct - pct; return `<tr><td><b style="color:var(--glow)">${d}</b></td><td>${c}</td><td>${pct.toFixed(1)}%</td><td>${st.tail30[d]} <span style="color:var(--muted)">(${recentPct.toFixed(1)}%)</span></td><td style="color:${delta > 0 ? 'var(--green)' : delta < 0 ? 'var(--pink)' : 'var(--muted)'}">${delta >= 0 ? '+' : ''}${delta.toFixed(1)} pp</td></tr>`; }).join('');
  const notableZ = (st.zScores || []).filter(it => Math.abs(it.z) >= 1.0).slice(0, 18);
  const zBadgesHtml = notableZ.length
    ? notableZ.map(it => {
      const cls = it.z >= 2 ? 'z-hot-anom' : it.z >= 1 ? 'z-hot-mild' : it.z <= -1.5 ? 'z-cold-anom' : 'z-norm';
      return `<span class="z-badge ${cls}" title="Số ${it.num}: ra ${it.freq} lần / kỳ vọng ${it.exp.toFixed(1)}">${it.num} · z=${it.z >= 0 ? '+' : ''}${it.z.toFixed(1)} (${it.freq})</span>`;
    }).join(' ')
    : '<span style="font-size:.7rem;color:var(--muted)">Phân bố tần suất nằm gọn trong biên ±1.0σ — chưa có số lệch chuẩn đáng kể.</span>';
  const maxPairCnt = (st.topPairsWithLift && st.topPairsWithLift[0]?.cnt) || 1;
  const maxLiftVal = Math.max(1.5, ...(st.topPairsWithLift || []).map(x => x.lift || 1));
  const pairRowsHtml = (st.topPairsWithLift || []).map((it, idx) => {
    const wCnt = Math.max(4, Math.min(100, (it.cnt / maxPairCnt) * 100));
    const wLift = Math.max(4, Math.min(100, (it.lift / maxLiftVal) * 100));
    const liftCls = it.lift >= 1.35 ? 'pr-good' : it.lift >= 1.05 ? 'pr-warn' : 'pr-mute';
    return `<tr><td class="pr-rank">${idx + 1}</td><td class="pr-pair">${escapeHtml(it.pair)}</td><td class="pr-cnt">${it.cnt}</td><td class="pr-pct">${it.ratePct.toFixed(1)}%</td><td><div class="pair-bar"><i style="width:${wCnt.toFixed(0)}%"></i></div></td><td class="pr-cnt ${liftCls}">${it.lift.toFixed(2)}×</td><td><div class="pair-bar lift"><i style="width:${wLift.toFixed(0)}%"></i></div></td></tr>`;
  }).join('');
  const chiClass = (st.chi && st.chi.p >= 0.05) ? 'ok' : 'warn';

  pane.innerHTML = `
    <div class="stats-header-bar"><div class="tl-sec" style="margin:0">📊 Thống kê mô tả &amp; Biểu đồ trực quan · ${escapeHtml(cfg.name)}</div>${winSel}</div>
    <div class="stats-kpi-strip">
      <div class="stats-kpi-card"><small>Kỳ dữ liệu</small><b>${st.T}</b></div>
      <div class="stats-kpi-card"><small>Kỳ vọng mỗi số</small><b>${exp.toFixed(1)} lần</b></div>
      <div class="stats-kpi-card ok"><small>Nóng nhất ${st.view.recentN}K</small><b>${byFreq[0] ? pad2(byFreq[0].n) + ' · ' + byFreq[0].recentCount : '—'}</b></div>
      <div class="stats-kpi-card warn"><small>Gap dài nhất</small><b>${byGap[0] ? pad2(byGap[0].n) + ' · ' + byGap[0].gap : '—'}</b></div>
      <div class="stats-kpi-card"><small>TB tổng ${cfg.size} số</small><b>${st.mean.toFixed(1)}</b></div>
      <div class="stats-kpi-card"><small>Ngoài ±2σ</small><b>${out2}/${st.N}</b></div>
      <div class="stats-kpi-card"><small>Biên độ TB</small><b>${st.spanMean.toFixed(1)}</b></div>
      <div class="stats-kpi-card ${chiClass}"><small>Kiểm định χ²</small><b>p = ${st.chi ? st.chi.p.toFixed(2) : '—'}</b></div>
      <div class="stats-kpi-card"><small>Lẻ / Thấp</small><b>${oddPct.toFixed(0)}% / ${lowPct.toFixed(0)}%</b></div>
    </div>
    <div class="tl-note">Mọi biểu đồ mô tả dữ liệu lịch sử đã quay (${st.T} kỳ). Di chuột hoặc chạm lên thanh/điểm biểu đồ để xem chi tiết. Không có số nào “đến hạn”.</div>

    <div class="tl-sec">⚡ Toàn cảnh cấu trúc &amp; Nóng – Gap</div>
    ${svgStructuralDonuts(st, type)}
    <div style="margin-top:6px">${svgHotGapCompare(byFreq, byGap, st.view.recentN)}</div>

    <div class="tl-sec">1. Tần suất, Hàng chục &amp; Mẫu quy đổi</div>
    ${svgFreq(st)}
    <div class="stats-grid-2" style="margin-top:6px">
      <div class="stats-visual-card"><h6>Biểu đồ tỷ trọng Hàng chục (Toàn kỳ vs ${st.view.recentN}K)</h6>${svgDecadeGroupedBar(st)}</div>
      <div class="stats-visual-card"><h6>Bảng tần suất hàng chục</h6><table class="tl-table tl-compact"><tr><th>Hàng chục</th><th>Tổng</th><th>TB/kỳ</th><th>30K</th><th>% vắng</th></tr>${decRows}</table></div>
      <div class="stats-visual-card"><h6>Top tần suất toàn kỳ</h6><table class="tl-table tl-compact"><tr><th>Số</th><th>Tổng</th><th>30K</th><th>Gap</th><th>Khoảng TB</th></tr>${[...st.gaps].sort((a, b) => b.freq - a.freq || a.n - b.n).slice(0, 12).map(x => `<tr><td><b>${pad2(x.n)}</b></td><td>${x.freq}</td><td>${x.freq30}</td><td>${x.gap}</td><td>${x.avgGap === null ? '—' : x.avgGap.toFixed(1)}</td></tr>`).join('')}</table></div>
      <div class="stats-visual-card"><h6>Gap hiện tại dài</h6><table class="tl-table tl-compact"><tr><th>Số</th><th>Gap</th><th>Khoảng TB</th><th>Dài nhất</th><th>Số lần ra</th></tr>${byGap.slice(0, 12).map(x => `<tr><td><b>${pad2(x.n)}</b></td><td>${x.gap}</td><td>${x.avgGap === null ? '—' : x.avgGap.toFixed(1)}</td><td>${x.maxGap ?? '—'}</td><td>${x.freq}</td></tr>`).join('')}</table></div>
      <div class="stats-visual-card wide"><h6>Mẫu quy đổi phổ biến · Top 20</h6><div class="table-scroll" style="max-height:220px"><table class="tl-table tl-compact"><tr><th>#</th><th>Mẫu</th><th>30K</th><th>Tổng</th><th>Lần cuối</th></tr>${topConvHtml}</table></div></div>
      <div class="stats-visual-card wide"><h6>Độ lệch chuẩn Z-score theo số (|z| ≥ 1.0) · χ² = ${st.chi ? st.chi.chi.toFixed(1) : '—'} (p = ${st.chi ? st.chi.p.toFixed(2) : '—'})</h6><div style="display:flex;flex-wrap:wrap;gap:5px">${zBadgesHtml}</div></div>
    </div>

    <div class="tl-sec">2. Đuôi số, Cấu trúc &amp; Cặp đi cùng</div>
    <div class="stats-grid-2">
      <div class="stats-visual-card"><h6>Biểu đồ Đuôi 0–9 (% Toàn kỳ vs ${st.view.recentN}K)</h6>${svgTailBars(st)}<div class="tl-note" style="margin-top:4px">Đường nét đứt cam = mốc tham chiếu 10%. Màu xanh lá khi 30K cao hơn toàn kỳ, hồng khi thấp hơn.</div></div>
      <div class="stats-visual-card"><h6>Bảng chi tiết Đuôi 0–9${type === 'power' ? ' · lồng gộp 7 số' : ''}</h6><table class="tl-table tl-compact"><tr><th>Đuôi</th><th>Tổng</th><th>Tỷ lệ</th><th>30K</th><th>Chênh</th></tr>${tailRows}</table></div>
      <div class="stats-visual-card wide"><h6>Phân bố cấu trúc ${st.T} kỳ</h6><table class="stats-dist-table"><tbody>${distVisualRow('Số lẻ / kỳ', st.odd, 'Số lẻ trong dãy')}${distVisualRow('Số thấp / kỳ', st.low, `Số ≤ ${Math.floor(st.N / 2)}`)}${distVisualRow('Cặp liền kề', st.consec, 'Số cặp liền nhau')}${distVisualRow('Đuôi trùng nhiều nhất', st.maxTail, 'Cùng đuôi')}${distVisualRow('Chục trùng nhiều nhất', st.maxDec, 'Cùng hàng chục')}${distVisualRow('Lặp kỳ trước', st.repeatPrevDist, 'Số trùng kỳ liền trước')}</tbody></table></div>
      <div class="stats-visual-card wide"><h6>Top 20 Cặp số hay đi cùng &amp; Lực nâng (Lift)${type === 'power' ? ' · gộp lồng Power' : ''}</h6><div class="pair-table-scroll"><table class="stats-pair-table"><thead><tr><th>#</th><th>Cặp</th><th style="text-align:right">Số lần</th><th style="text-align:right">Tỷ lệ</th><th>Mức lặp</th><th style="text-align:right">Lift</th><th>Độ nâng</th></tr></thead><tbody>${pairRowsHtml}</tbody></table></div><div class="tl-note"><b>Lift &gt; 1.00×</b> nghĩa là cặp số xuất hiện cùng nhau nhiều hơn mức ngẫu nhiên độc lập trong ${st.T} kỳ.</div></div>
    </div>

    <div class="tl-sec">3. Tổng dãy, Xu hướng &amp; ${st.recentRows.length} kỳ gần nhất</div>
    ${svgHist(st.sums, st.pct(0.05), st.pct(0.95))}
    <div style="margin-top:6px">${svgRecentTrendSparkline(st)}</div>
    <div class="tl-note">Tổng ${cfg.size} số chính: Min ${st.minSum} · P5 ${st.pct(0.05)} · P50 ${st.pct(0.5)} · P95 ${st.pct(0.95)} · Max ${st.maxSum}. Tổng biên 5K TB ${st.sum5kMean.toFixed(1)}. · <b>Biên độ (Max − Min):</b> Min ${st.minSpan} · P10 ${st.spanPct(0.1)} · P50 ${st.spanPct(0.5)} · P90 ${st.spanPct(0.9)} · Max ${st.maxSpan} (TB ${st.spanMean.toFixed(1)}).</div>
    <div class="table-scroll" style="max-height:330px;overflow:auto;margin-top:6px"><table class="tl-table tl-compact"><tr><th>Ngày</th><th>Kết quả</th><th>QĐ</th><th>QĐ 30K</th><th>Tổng</th><th>Tổng 5K</th><th>Lẻ/Chẵn</th><th>Thấp/Cao</th><th>Đuôi×</th><th>LK</th></tr>${recentRows}</table></div>

    ${followHtml}
    ${specHtml}
    ${mainChart}
    ${specChart}`;
}
