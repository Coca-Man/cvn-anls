"use strict";
/* ==================================================================
   CVN SYSTEM — 8F ENGINE · 9F 12-BALL ENGINE · PSO + LOCAL SEARCH · SOLVER (V261127.2)
   ================================================================== */

/* ═══ 3.2 — SHARED DOMAIN HELPERS & RNG ═══ */
function getDecade(numStr){
  const n=typeof numStr==='number'?numStr:parseInt(numStr,10);
  return Number.isFinite(n)?Math.min(Math.max(0,Math.floor(n/10)),5):0;
}
function getConvertedPattern(nums){
  if(!nums||!nums.length) return '';
  const decs=[];
  for(let i=0;i<nums.length;i++) decs.push(getDecade(nums[i]));
  decs.sort((a,b)=>a-b);
  return decs.join(' ');
}
function buildConv30FreqMap(rows){
  const map={}, lim=Math.min(30,(rows||[]).length);
  for(let i=0;i<lim;i++){
    const r=rows[i]; if(!r||!Array.isArray(r.main)||!r.main.length) continue;
    const p=getRowMeta(r).convPat;
    map[p]=(map[p]||0)+1;
  }
  return map;
}
const _powerRowCache=new WeakMap();
const _powerRowsArrCache=new WeakMap();
function getRowsForPool(rows,poolType,gameType=CVN.currentType){
  if(poolType==='main'&&gameType==='power'&&Array.isArray(rows)){
    let cachedArr=_powerRowsArrCache.get(rows);
    if(cachedArr) return cachedArr;
    cachedArr=rows.map(r=>{
      if(!r||typeof r!=='object') return r;
      let pr=_powerRowCache.get(r);
      if(!pr){
        pr={ main:[...(r.main||[]),...(r.spec?[r.spec]:[])], spec:null, date:r.date };
        _powerRowCache.set(r,pr);
      }
      return pr;
    });
    _powerRowsArrCache.set(rows,cachedArr);
    return cachedArr;
  }
  return rows;
}
function extractDrawInts(rows,maxRange,poolType){
  const out=new Array(rows.length);
  for(let r=0;r<rows.length;r++){
    const row=rows[r];
    if(!row){ out[r]=[]; continue; }
    const meta=getRowMeta(row);
    if(poolType==='main'){
      const ints=meta.mainInts, arr=[];
      for(let j=0;j<ints.length;j++){ const v=ints[j]; if(v>=1&&v<=maxRange) arr.push(v); }
      out[r]=arr;
    } else {
      const s=meta.specInt;
      out[r]=(Number.isFinite(s)&&s>=1&&s<=maxRange)?[s]:[];
    }
  }
  return out;
}
let _seed=0;
function initRngSeed(){
  const cfgSeed=Number(W().global.seed)||0;
  if(cfgSeed>0) _seed=cfgSeed;
  else if(window.crypto&&window.crypto.getRandomValues){
    const buf=new Uint32Array(1); window.crypto.getRandomValues(buf);
    _seed=(buf[0]%999983)+1;
  } else _seed=(Date.now()%999983)+Math.floor(Math.random()*10000);
}
function seededRandom(){
  if(_seed<=0) initRngSeed();
  /* LCG 32-bit: dùng Math.imul để tránh mất chính xác số thực (>2^53) của phép nhân */
  _seed=(Math.imul(_seed,1664525)+1013904223)>>>0;
  return _seed/4294967296;
}
function computeFreq5Map(rows,maxRange,poolType='main',gameType=CVN.currentType){
  const counts=new Int32Array(maxRange+1), lim=Math.min(5,(rows||[]).length);
  for(let r=0;r<lim;r++){
    const row=rows[r]; if(!row) continue;
    const meta=getRowMeta(row);
    if(poolType==='main'){
      for(let j=0;j<meta.mainInts.length;j++){ const v=meta.mainInts[j]; if(v>=1&&v<=maxRange) counts[v]++; }
      if(gameType==='power'&&Number.isFinite(meta.specInt)&&meta.specInt>=1&&meta.specInt<=maxRange) counts[meta.specInt]++;
    } else if(poolType==='spec'&&Number.isFinite(meta.specInt)&&meta.specInt>=1&&meta.specInt<=maxRange){
      counts[meta.specInt]++;
    }
  }
  const freq5Map={};
  for(let i=1;i<=maxRange;i++) freq5Map[PAD2[i]]=counts[i];
  return freq5Map;
}

/* ═══ 3.3 — THUẬT TOÁN 8 ĐẶC TRƯNG (F1–F8) CHO MỖI SỐ i ═══ */
function _minMaxNormalize(arr, maxRange) {
  let mn = Infinity, mx = -Infinity;
  for (let i = 1; i <= maxRange; i++) {
    if (arr[i] < mn) mn = arr[i];
    if (arr[i] > mx) mx = arr[i];
  }
  const span = mx - mn;
  const out = new Float64Array(maxRange + 1);
  if (span <= 1e-12) {
    for (let i = 1; i <= maxRange; i++) out[i] = 0.5;
    return out;
  }
  for (let i = 1; i <= maxRange; i++) out[i] = (arr[i] - mn) / span;
  return out;
}

function extractFeatures8(draws, maxRange, gCfg = {}, poolType = "main") {
  const nRows = draws.length;
  const stride = maxRange + 1;
  const sw = Math.max(1, Math.round(gCfg.shortWin ?? 15));
  const mw = Math.max(sw, Math.round(gCfg.medWin ?? 50));
  const lw = Math.max(mw, Math.round(gCfg.longWin ?? 100));
  const bw = Math.max(0.2, Number(gCfg.kdeBandwidth ?? 2.0));
  const alpha = Math.max(0.01, Number(gCfg.hawkesAlpha ?? 0.8));
  const beta = Math.max(0.01, Number(gCfg.hawkesBeta ?? 0.15));

  const appearances = Array.from({ length: stride }, () => []);
  const freq5 = new Int32Array(stride);
  const f1Raw = new Float64Array(stride);
  const f2Raw = new Float64Array(stride);
  const f3Raw = new Float64Array(stride);
  const f4Raw = new Float64Array(stride);
  const f5Raw = new Float64Array(stride);
  const f6Raw = new Float64Array(stride);
  const f7Raw = new Float64Array(stride);
  const f8Raw = new Float64Array(stride);

  const rowStamp = new Int32Array(stride);
  for (let r = 0; r < nRows; r++) {
    const nums = draws[r] || [];
    const st = r + 1;
    for (let j = 0; j < nums.length; j++) {
      const v = nums[j];
      if (v >= 1 && v <= maxRange && rowStamp[v] !== st) {
        rowStamp[v] = st;
        appearances[v].push(r);
        if (r < 5) freq5[v]++;
        if (r < sw) f1Raw[v]++;
        if (r < mw) f2Raw[v]++;
        if (r < lw) f3Raw[v]++;
      }
    }
  }

  // Consecutive streak starting from r=0
  const consecArr = new Uint8Array(stride);
  for (let i = 1; i <= maxRange; i++) {
    const app = appearances[i];
    let c = 0;
    while (c < app.length && app[c] === c) c++;
    consecArr[i] = c;
  }

  // F4 KDE_GAP & F5 HAWKES per number
  const gapArr = new Int32Array(stride);
  const avgGapArr = new Float64Array(stride);
  const regimeArr = new Array(stride);
  const kdeNorm = bw * Math.sqrt(2 * Math.PI);
  const twoBw2 = 2 * bw * bw;
  const lastNums = draws[0] || [];
  const pApprox = Math.max(0.05, lastNums.length / Math.max(1, maxRange));
  const baselineLam = (alpha * pApprox) / Math.max(0.05, 1 - Math.exp(-beta));
  /* Số chỉ xuất hiện 1 lần → không có gapHist → KDE không xác định.
     Gán giá trị trung tính (trung bình KDE của các số khác) thay vì 0 để min-max không bị bóp méo. */
  const kdeMissing = new Uint8Array(stride);
  let kdeKnownSum = 0, kdeKnownCount = 0;

  for (let i = 1; i <= maxRange; i++) {
    const app = appearances[i];
    const curGap = app.length ? app[0] : nRows;
    gapArr[i] = curGap;
    const gapHist = [];
    let gapSum = 0;
    for (let j = 0; j < app.length - 1; j++) {
      const g = Math.max(0, app[j + 1] - app[j] - 1);
      gapHist.push(g);
      gapSum += g;
    }
    const avgG = gapHist.length ? (gapSum / gapHist.length) : (maxRange / Math.max(1, lastNums.length || 5));
    avgGapArr[i] = avgG;

    if (gapHist.length > 0) {
      let kSum = 0;
      for (let j = 0; j < gapHist.length; j++) {
        const diff = curGap - gapHist[j];
        kSum += Math.exp(-(diff * diff) / twoBw2);
      }
      f4Raw[i] = kSum / (gapHist.length * kdeNorm);
      kdeKnownSum += f4Raw[i]; kdeKnownCount++;
    } else {
      f4Raw[i] = 0;
      kdeMissing[i] = 1;
    }

    let lam = 0;
    for (let j = 0; j < app.length; j++) {
      lam += alpha * Math.exp(-beta * app[j]);
    }
    f5Raw[i] = lam;

    if (typeof classifyNumberRegime === "function") {
      regimeArr[i] = classifyNumberRegime(gapHist, curGap, avgG, lam, baselineLam);
    } else {
      regimeArr[i] = { regime: "REGULAR", label: "REGULAR", detail: "" };
    }
  }
  if (kdeKnownCount > 0) {
    const kdeNeutral = kdeKnownSum / kdeKnownCount;
    for (let i = 1; i <= maxRange; i++) if (kdeMissing[i]) f4Raw[i] = kdeNeutral;
  }

  // F6 MARKOV_1: P(i at t | t-1 had i) & cross transition from draws[0]
  // F7 MARKOV_2: P(i at t | t-1 & t-2 both had i) & order-2 transition from draws[1]
  // F8 COOC_LAST: normalized co-occurrence with numbers in draws[0]
  const lastFlags = new Uint8Array(stride);
  for (let j = 0; j < lastNums.length; j++) { const v = lastNums[j]; if (v >= 1 && v <= maxRange) lastFlags[v] = 1; }
  const prev2Nums = draws[1] || [];
  const prev2Flags = new Uint8Array(stride);
  for (let j = 0; j < prev2Nums.length; j++) { const v = prev2Nums[j]; if (v >= 1 && v <= maxRange) prev2Flags[v] = 1; }

  const drawHas = Array.from({ length: nRows }, (_, r) => {
    const s = new Uint8Array(stride);
    const d = draws[r] || [];
    for (let j = 0; j < d.length; j++) if (d[j] >= 1 && d[j] <= maxRange) s[d[j]] = 1;
    return s;
  });
  /* Bản chuyển vị theo từng số (bộ nhớ liền mạch) để tính Markov tự thân nhanh hơn */
  const presence = new Uint8Array(stride * nRows);
  for (let r = 0; r < nRows; r++) {
    const d = draws[r] || [];
    for (let j = 0; j < d.length; j++) { const v = d[j]; if (v >= 1 && v <= maxRange) presence[v * nRows + r] = 1; }
  }

  // Cross-transition matrices inside window lw
  const transLim1 = Math.min(lw, Math.max(0, nRows - 1));
  const transLim2 = Math.min(lw, Math.max(0, nRows - 2));
  const t1 = new Int32Array(stride * stride), r1 = new Int32Array(stride);
  const t2 = new Int32Array(stride * stride), r2 = new Int32Array(stride);
  for (let r = 0; r < transLim1; r++) {
    const cur = draws[r] || [], p1 = draws[r + 1] || [];
    for (let a = 0; a < p1.length; a++) {
      const pa = p1[a]; if (pa < 1 || pa > maxRange) continue;
      r1[pa] += cur.length;
      const base = pa * stride;
      for (let b = 0; b < cur.length; b++) { const cb = cur[b]; if (cb >= 1 && cb <= maxRange) t1[base + cb]++; }
    }
  }
  for (let r = 0; r < transLim2; r++) {
    const cur = draws[r] || [], p2 = draws[r + 2] || [];
    for (let a = 0; a < p2.length; a++) {
      const pa = p2[a]; if (pa < 1 || pa > maxRange) continue;
      r2[pa] += cur.length;
      const base = pa * stride;
      for (let b = 0; b < cur.length; b++) { const cb = cur[b]; if (cb >= 1 && cb <= maxRange) t2[base + cb]++; }
    }
  }

  const coocPairs = new Int32Array(stride);
  let lastDrawAppearTotal = 0;
  for (let r = 0; r < Math.min(lw, nRows); r++) {
    const hs = drawHas[r];
    let hitLast = 0;
    for (let j = 0; j < lastNums.length; j++) if (hs[lastNums[j]]) hitLast++;
    if (hitLast > 0) {
      lastDrawAppearTotal += hitLast;
      for (let i = 1; i <= maxRange; i++) {
        if (hs[i] && !lastFlags[i]) coocPairs[i] += hitLast;
        else if (hs[i] && lastFlags[i] && hitLast > 1) coocPairs[i] += (hitLast - 1);
      }
    }
  }

  const smoothA = 0.08, smoothN = smoothA * maxRange;
  for (let i = 1; i <= maxRange; i++) {
    // Self-conditional P(i at t | state of i at t-1)
    let c1Den = 0, c1Num = 0, c2Den = 0, c2Num = 0;
    const targetState1 = lastFlags[i];
    const targetState2 = (lastFlags[i] && prev2Flags[i]) ? 1 : 0;
    const base = i * nRows;
    for (let r = 0; r < nRows - 1; r++) {
      if (presence[base + r + 1] === targetState1) {
        c1Den++;
        if (presence[base + r]) c1Num++;
      }
      if (r < nRows - 2) {
        const s2Match = (presence[base + r + 1] && presence[base + r + 2]) ? 1 : 0;
        if (s2Match === targetState2) {
          c2Den++;
          if (presence[base + r]) c2Num++;
        }
      }
    }
    const selfP1 = (c1Num + 0.5) / (c1Den + 1);
    const selfP2 = (c2Num + 0.5) / (c2Den + 1);

    let crossP1 = 0;
    if (lastNums.length) {
      for (let j = 0; j < lastNums.length; j++) {
        const pa = lastNums[j];
        crossP1 += (t1[pa * stride + i] + smoothA) / (r1[pa] + smoothN);
      }
      crossP1 = (crossP1 * maxRange) / lastNums.length;
    }
    let crossP2 = 0;
    if (prev2Nums.length) {
      for (let j = 0; j < prev2Nums.length; j++) {
        const pa = prev2Nums[j];
        crossP2 += (t2[pa * stride + i] + smoothA) / (r2[pa] + smoothN);
      }
      crossP2 = (crossP2 * maxRange) / prev2Nums.length;
    }
    f6Raw[i] = 0.65 * selfP1 + 0.35 * crossP1;
    f7Raw[i] = 0.65 * selfP2 + 0.35 * crossP2;
    f8Raw[i] = lastDrawAppearTotal > 0 ? (coocPairs[i] / lastDrawAppearTotal) : 0;
  }

  // Scale frequencies by window size for interpretable raw values
  const dSw = Math.max(1, Math.min(sw, nRows)), dMw = Math.max(1, Math.min(mw, nRows)), dLw = Math.max(1, Math.min(lw, nRows));
  const f1Counts = new Int32Array(f1Raw);
  const f2Counts = new Int32Array(f2Raw);
  const f3Counts = new Int32Array(f3Raw);
  for (let i = 1; i <= maxRange; i++) {
    f1Raw[i] /= dSw;
    f2Raw[i] /= dMw;
    f3Raw[i] /= dLw;
  }

  return {
    f1: _minMaxNormalize(f1Raw, maxRange),
    f2: _minMaxNormalize(f2Raw, maxRange),
    f3: _minMaxNormalize(f3Raw, maxRange),
    f4: _minMaxNormalize(f4Raw, maxRange),
    f5: _minMaxNormalize(f5Raw, maxRange),
    f6: _minMaxNormalize(f6Raw, maxRange),
    f7: _minMaxNormalize(f7Raw, maxRange),
    f8: _minMaxNormalize(f8Raw, maxRange),
    raw: { f1: f1Raw, f2: f2Raw, f3: f3Raw, f4: f4Raw, f5: f5Raw, f6: f6Raw, f7: f7Raw, f8: f8Raw },
    counts: { f1: f1Counts, f2: f2Counts, f3: f3Counts, freq5 },
    gap: gapArr,
    avgGap: avgGapArr,
    consec: consecArr,
    regime: regimeArr
  };
}

/* ═══ FEATURE EXTRACTION 9 ĐẶC TRƯNG CHO LỒNG 12 SỐ (V15) ═══ */
function extractFeatures12(draws12, cfg12 = {}) {
  const maxRange = 12, stride = 13;
  const nRows = draws12.length;
  const sw = Math.max(1, Math.round(cfg12.shortWin ?? 10));
  const mw = Math.max(sw, Math.round(cfg12.medWin ?? 30));
  const lw = Math.max(mw, Math.round(cfg12.longWin ?? 80));
  const bw = Math.max(0.2, Number(cfg12.kdeBandwidth ?? 1.0));
  const alpha = Math.max(0.01, Number(cfg12.hawkesAlpha ?? 0.9));
  const beta = Math.max(0.01, Number(cfg12.hawkesBeta ?? 0.20));

  const appearances = Array.from({ length: stride }, () => []);
  const f1Raw = new Float64Array(stride), f2Raw = new Float64Array(stride), f3Raw = new Float64Array(stride);
  const f4Raw = new Float64Array(stride), f5Raw = new Float64Array(stride), f6Raw = new Float64Array(stride);
  const f7Raw = new Float64Array(stride), f8Raw = new Float64Array(stride), f9Raw = new Float64Array(stride);
  const freq5 = new Int32Array(stride);
  const rowStamp = new Int32Array(stride);
  const drawHas = Array.from({ length: nRows }, () => new Uint8Array(stride));

  for (let r = 0; r < nRows; r++) {
    const nums = draws12[r] || [];
    const st = r + 1;
    for (let j = 0; j < nums.length; j++) {
      const v = nums[j];
      if (v >= 1 && v <= 12 && rowStamp[v] !== st) {
        rowStamp[v] = st;
        drawHas[r][v] = 1;
        appearances[v].push(r);
        if (r < 5) freq5[v]++;
        if (r < sw) f1Raw[v]++;
        if (r < mw) f2Raw[v]++;
        if (r < lw) f3Raw[v]++;
      }
    }
  }

  const gapArr = new Int32Array(stride), avgGapArr = new Float64Array(stride), regimeArr = new Array(stride);
  const kdeNorm = bw * Math.sqrt(2 * Math.PI), twoBw2 = 2 * bw * bw;
  const lastNums = draws12[0] || [];
  const pBaseApprox = Math.max(1 / 12, lastNums.length / 12);
  const baselineLam = (alpha * pBaseApprox) / Math.max(0.05, 1 - Math.exp(-beta));
  const kdeMissing = new Uint8Array(stride);
  let kdeKnownSum = 0, kdeKnownCount = 0;

  for (let i = 1; i <= 12; i++) {
    const app = appearances[i];
    const curGap = app.length ? app[0] : nRows;
    gapArr[i] = curGap;
    const gapHist = [];
    let gSum = 0;
    for (let j = 0; j < app.length - 1; j++) {
      const g = Math.max(0, app[j + 1] - app[j] - 1);
      gapHist.push(g); gSum += g;
    }
    const avgG = gapHist.length ? (gSum / gapHist.length) : 2.4;
    avgGapArr[i] = avgG;
    if (gapHist.length > 0) {
      let ks = 0;
      for (let j = 0; j < gapHist.length; j++) {
        const df = curGap - gapHist[j];
        ks += Math.exp(-(df * df) / twoBw2);
      }
      f4Raw[i] = ks / (gapHist.length * kdeNorm);
      kdeKnownSum += f4Raw[i]; kdeKnownCount++;
    } else {
      kdeMissing[i] = 1;
    }
    let lam = 0;
    for (let j = 0; j < app.length; j++) lam += alpha * Math.exp(-beta * app[j]);
    f5Raw[i] = lam;
    regimeArr[i] = typeof classifyNumberRegime === "function"
      ? classifyNumberRegime(gapHist, curGap, avgG, lam, baselineLam)
      : { regime: "REGULAR", label: "REGULAR", detail: "" };
  }
  if (kdeKnownCount > 0) {
    const kdeNeutral = kdeKnownSum / kdeKnownCount;
    for (let i = 1; i <= 12; i++) if (kdeMissing[i]) f4Raw[i] = kdeNeutral;
  }

  // 12x12 Markov-1 Transition Matrix (P(j at t | i at t-1)) + Markov-1/2/3 self + Pair Lift
  const transMatrix = Array.from({ length: 13 }, () => new Float64Array(13));
  const rowTotals = new Float64Array(13);
  for (let r = 0; r < nRows - 1; r++) {
    const cur = draws12[r] || [], prev = draws12[r + 1] || [];
    for (let a = 0; a < prev.length; a++) {
      const pa = prev[a]; if (pa < 1 || pa > 12) continue;
      for (let b = 0; b < cur.length; b++) {
        const cb = cur[b]; if (cb < 1 || cb > 12) continue;
        transMatrix[pa][cb] += 1;
      }
      rowTotals[pa] += Math.max(1, cur.length);
    }
  }
  for (let a = 1; a <= 12; a++) {
    const den = rowTotals[a] || 1;
    for (let b = 1; b <= 12; b++) transMatrix[a][b] /= den;
  }

  for (let i = 1; i <= 12; i++) {
    const st1 = nRows >= 1 && drawHas[0][i] ? 1 : 0;
    const st2 = nRows >= 2 && drawHas[0][i] && drawHas[1][i] ? 1 : 0;
    const st3 = nRows >= 3 && drawHas[0][i] && drawHas[1][i] && drawHas[2][i] ? 1 : 0;
    let d1 = 0, n1 = 0, d2 = 0, n2 = 0, d3 = 0, n3 = 0;
    for (let r = 0; r < nRows - 1; r++) {
      if (drawHas[r + 1][i] === st1) { d1++; if (drawHas[r][i]) n1++; }
      if (r < nRows - 2) {
        const m2 = (drawHas[r + 1][i] && drawHas[r + 2][i]) ? 1 : 0;
        if (m2 === st2) { d2++; if (drawHas[r][i]) n2++; }
      }
      if (r < nRows - 3) {
        const m3 = (drawHas[r + 1][i] && drawHas[r + 2][i] && drawHas[r + 3][i]) ? 1 : 0;
        if (m3 === st3) { d3++; if (drawHas[r][i]) n3++; }
      }
    }
    const cross1 = lastNums.length
      ? lastNums.reduce((s, p) => s + (p >= 1 && p <= 12 ? transMatrix[p][i] : 0), 0) / lastNums.length
      : (1 / 12);
    f6Raw[i] = 0.55 * ((n1 + 0.5) / (d1 + 1)) + 0.45 * cross1;
    f7Raw[i] = (n2 + 0.5) / (d2 + 1);
    f8Raw[i] = (n3 + 0.5) / (d3 + 1);

    // F9 PAIR_LIFT: P(i at t | any number in prev draw t-1) - P(i baseline)
    const pBase = nRows ? appearances[i].length / nRows : (1 / 12);
    let liftAcc = 0;
    if (lastNums.length && nRows > 1) {
      for (let j = 0; j < lastNums.length; j++) {
        const pj = lastNums[j]; if (pj < 1 || pj > 12) continue;
        let den = 0, hit = 0;
        for (let r = 0; r < nRows - 1; r++) {
          if (drawHas[r + 1][pj]) { den++; if (drawHas[r][i]) hit++; }
        }
        const condP = den > 0 ? (hit / den) : pBase;
        liftAcc += (condP - pBase);
      }
      f9Raw[i] = liftAcc / lastNums.length;
    }
  }

  const dSw = Math.max(1, Math.min(sw, nRows)), dMw = Math.max(1, Math.min(mw, nRows)), dLw = Math.max(1, Math.min(lw, nRows));
  const f1Counts = new Int32Array(f1Raw);
  for (let i = 1; i <= 12; i++) { f1Raw[i] /= dSw; f2Raw[i] /= dMw; f3Raw[i] /= dLw; }

  return {
    f1: _minMaxNormalize(f1Raw, 12),
    f2: _minMaxNormalize(f2Raw, 12),
    f3: _minMaxNormalize(f3Raw, 12),
    f4: _minMaxNormalize(f4Raw, 12),
    f5: _minMaxNormalize(f5Raw, 12),
    f6: _minMaxNormalize(f6Raw, 12),
    f7: _minMaxNormalize(f7Raw, 12),
    f8: _minMaxNormalize(f8Raw, 12),
    f9: _minMaxNormalize(f9Raw, 12),
    raw: { f1: f1Raw, f2: f2Raw, f3: f3Raw, f4: f4Raw, f5: f5Raw, f6: f6Raw, f7: f7Raw, f8: f8Raw, f9: f9Raw },
    counts: { f1: f1Counts, freq5 },
    gap: gapArr,
    avgGap: avgGapArr,
    regime: regimeArr,
    transMatrix,
    appearances
  };
}

function scoreSpec12(draws12, cfg12 = null) {
  const c = cfg12 || (W().spec12 || DEFAULT_WEIGHTS.spec12);
  const feat = extractFeatures12(draws12, c);
  const w = [c.w1 ?? 1, c.w2 ?? 0.8, c.w3 ?? 0.5, c.w4 ?? 1.2, c.w5 ?? 1.1, c.w6 ?? 0.9, c.w7 ?? 0.6, c.w8 ?? 0.5, c.w9 ?? 0.8];
  const rawArr = new Float64Array(13);
  let mn = Infinity, mx = -Infinity;
  for (let i = 1; i <= 12; i++) {
    const s = w[0]*feat.f1[i] + w[1]*feat.f2[i] + w[2]*feat.f3[i] + w[3]*feat.f4[i] + w[4]*feat.f5[i] +
              w[5]*feat.f6[i] + w[6]*feat.f7[i] + w[7]*feat.f8[i] + w[8]*feat.f9[i];
    rawArr[i] = s;
    if (s < mn) mn = s;
    if (s > mx) mx = s;
  }
  const span = (mx - mn) || 1;
  const items = [];
  for (let i = 1; i <= 12; i++) {
    const normScore = 0.05 + 0.95 * ((rawArr[i] - mn) / span);
    items.push({
      n: i, num: PAD2[i],
      rawScore: rawArr[i], normScore,
      f1: feat.f1[i], f2: feat.f2[i], f3: feat.f3[i], f4: feat.f4[i], f5: feat.f5[i],
      f6: feat.f6[i], f7: feat.f7[i], f8: feat.f8[i], f9: feat.f9[i],
      hawkes: feat.raw.f5[i], kde: feat.raw.f4[i], markov3: feat.raw.f8[i], pairLift: feat.raw.f9[i],
      gap: feat.gap[i], avgGap: feat.avgGap[i], freqS: feat.counts.f1[i],
      freqL: feat.raw.f3[i], regime: feat.regime[i]
    });
  }
  items.sort((a, b) => (b.rawScore - a.rawScore) || (a.n - b.n));
  return { feat, items };
}

// Backward-compatible Layer wrappers backed by 8F features (for Backtest / Inspect comparison)
function calcLayer1FreqDelay(rows, maxRange, poolType, gCfg, _preDraws) {
  const draws = _preDraws || extractDrawInts(rows, maxRange, poolType);
  const feat = extractFeatures8(draws, maxRange, gCfg, poolType);
  const scores = {}, gap = {}, shortFreq = {}, longFreq = {}, ema = {}, freq5 = {};
  for (let i = 1; i <= maxRange; i++) {
    const k = PAD2[i];
    scores[k] = Utils.clamp(0.35 * feat.f1[i] + 0.25 * feat.f3[i] + 0.40 * feat.f4[i], 0, 1);
    gap[k] = feat.gap[i];
    shortFreq[k] = feat.counts.f1[i];
    longFreq[k] = feat.counts.f3[i];
    ema[k] = feat.raw.f5[i];
    freq5[k] = feat.counts.freq5[i];
  }
  return { scores, gap, shortFreq, longFreq, ema, freq5 };
}

function calcLayer2Balance(rows, maxRange, poolType, gCfg, _preDraws) {
  const draws = _preDraws || extractDrawInts(rows, maxRange, poolType);
  const feat = extractFeatures8(draws, maxRange, gCfg, poolType);
  const scores = {}, mid = Math.floor(maxRange / 2), recentLim = Math.min(30, draws.length);
  let evenCnt = 0, totalCnt = 0, lowCnt = 0, drawSumTotal = 0, drawSumN = 0;
  for (let r = 0; r < recentLim; r++) {
    const nums = draws[r]; if (!nums.length) continue;
    let dSum = 0;
    for (let j = 0; j < nums.length; j++) {
      const n = nums[j]; totalCnt++;
      if ((n & 1) === 0) evenCnt++;
      if (n <= mid) lowCnt++;
      dSum += n;
    }
    drawSumTotal += dSum / nums.length; drawSumN++;
  }
  const evenRatio = totalCnt ? evenCnt / totalCnt : 0.5;
  const lowRatio = totalCnt ? lowCnt / totalCnt : 0.5;
  const avgValRecent = drawSumN ? drawSumTotal / drawSumN : (maxRange + 1) / 2;
  for (let i = 1; i <= maxRange; i++) {
    scores[PAD2[i]] = Utils.clamp(0.55 * feat.f8[i] + 0.45 * feat.f2[i], 0, 1);
  }
  return { scores, evenRatio, lowRatio, avgValRecent };
}

function calcLayer3Markov2(rows, maxRange, poolType, gCfg, _preDraws) {
  const draws = _preDraws || extractDrawInts(rows, maxRange, poolType);
  const feat = extractFeatures8(draws, maxRange, gCfg, poolType);
  const scores = {}, raw = {};
  for (let i = 1; i <= maxRange; i++) {
    const k = PAD2[i];
    const v = 0.6 * feat.f6[i] + 0.4 * feat.f7[i];
    raw[k] = v;
    scores[k] = Utils.clamp(v, 0.05, 1);
  }
  return { scores, raw };
}

function getEnabledFeatureMask(srcWeights) {
  const ef = (srcWeights || (typeof W === "function" ? W() : DEFAULT_WEIGHTS))?.global?.enabledFeatures;
  if (!ef || typeof ef !== "object") return [1, 1, 1, 1, 1, 1, 1, 1];
  const mask = [
    ef.f1 !== false ? 1 : 0,
    ef.f2 !== false ? 1 : 0,
    ef.f3 !== false ? 1 : 0,
    ef.f4 !== false ? 1 : 0,
    ef.f5 !== false ? 1 : 0,
    ef.f6 !== false ? 1 : 0,
    ef.f7 !== false ? 1 : 0,
    ef.f8 !== false ? 1 : 0
  ];
  return mask.some(Boolean) ? mask : [1, 1, 1, 1, 1, 1, 1, 1];
}

function getRecentDrawSet(rows, maxRange, poolType = "main", gameType = CVN.currentType) {
  const set = new Set();
  if (!rows || !rows.length) return set;
  const meta = getRowMeta(rows[0]);
  if (poolType === "spec") {
    if (Number.isFinite(meta.specInt) && meta.specInt >= 1 && meta.specInt <= maxRange) {
      set.add(PAD2[meta.specInt]);
    }
    return set;
  }
  for (let j = 0; j < meta.mainInts.length; j++) {
    const v = meta.mainInts[j];
    if (v >= 1 && v <= maxRange) set.add(PAD2[v]);
  }
  return set;
}

function _poleFromRegime(regime) {
  if (regime === "BURST") return "hot";
  if (regime === "DORMANT") return "cold";
  return "neutral";
}

function buildPoleAssignment(details, rawList, ensureBalanced = false) {
  const poleMap = {};
  const buckets = { hot: [], neutral: [], cold: [] };
  for (let i = 0; i < rawList.length; i++) {
    const k = rawList[i];
    const pole = _poleFromRegime(details[k]?.regime);
    poleMap[k] = pole;
    buckets[pole].push(k);
  }
  if (ensureBalanced && rawList.length >= 6) {
    const minPoleTarget = rawList.length >= 24 ? 4 : 2;
    if (buckets.cold.length < minPoleTarget && buckets.neutral.length > minPoleTarget + 1) {
      const need = Math.min(minPoleTarget - buckets.cold.length, Math.max(0, buckets.neutral.length - (minPoleTarget + 1)));
      const cands = buckets.neutral.slice().sort((a, b) => {
        const da = details[a] || {}, db = details[b] || {};
        const ra = (da.gap || 0) / Math.max(1, da.avgGap || 6);
        const rb = (db.gap || 0) / Math.max(1, db.avgGap || 6);
        return (rb - ra) || ((db.gap || 0) - (da.gap || 0));
      }).slice(0, need);
      cands.forEach(k => {
        poleMap[k] = "cold";
        buckets.cold.push(k);
        const idx = buckets.neutral.indexOf(k);
        if (idx > -1) buckets.neutral.splice(idx, 1);
      });
    }
    if (buckets.hot.length < minPoleTarget && buckets.neutral.length > minPoleTarget) {
      const need = Math.min(minPoleTarget - buckets.hot.length, Math.max(0, buckets.neutral.length - minPoleTarget));
      const cands = buckets.neutral.slice().sort((a, b) => {
        const da = details[a] || {}, db = details[b] || {};
        return ((db.hawkes || 0) - (da.hawkes || 0)) || ((db.freqS || 0) - (da.freqS || 0));
      }).slice(0, need);
      cands.forEach(k => {
        poleMap[k] = "hot";
        buckets.hot.push(k);
        const idx = buckets.neutral.indexOf(k);
        if (idx > -1) buckets.neutral.splice(idx, 1);
      });
    }
  }
  return { poleMap, buckets };
}

// Ensemble 8F Filter (supports signed weights [-5, +5], F1-F8 toggles, recent-draw filter & 3-pole blend)
function computeFourLayerFilter(rows, maxRange, poolType = "main", gameType = CVN.currentType, customWeights = null, presetTag = "") {
  if (!rows || rows.length === 0) return { calculatedNums: [], scores: {}, rawScores: {}, details: {}, poleMap: {}, freq5Map: {} };
  const srcW = customWeights || W();
  const featMask = getEnabledFeatureMask(srcW);
  const acceptRecent = srcW?.global?.acceptLastDraw !== false;
  const recentExcludeSet = (!acceptRecent && rows.length > 0) ? getRecentDrawSet(rows, maxRange, poolType, gameType) : null;
  const mainSizeGame = CVN.GAMES[gameType]?.size || 6;
  const minEligibleNeed = poolType === "spec" ? Math.min(4, maxRange) : Math.min(mainSizeGame, maxRange);
  const minKeep = poolType === "spec" ? Math.min(maxRange, 6) : Math.min(maxRange, Math.max(mainSizeGame * 2, 14));

  if (presetTag === "blend") {
    const withMaskNoRecent = baseW => ({
      ...baseW,
      global: { ...(baseW.global || {}), acceptLastDraw: true, enabledFeatures: srcW?.global?.enabledFeatures }
    });
    const rN = runFourLayerFilter(rows, maxRange, poolType, gameType, withMaskNoRecent(getPresetWeights("near")), "near");
    const rB = runFourLayerFilter(rows, maxRange, poolType, gameType, withMaskNoRecent(getPresetWeights("balanced")), "balanced");
    const rF = runFourLayerFilter(rows, maxRange, poolType, gameType, withMaskNoRecent(getPresetWeights("far")), "far");
    const scores = {}, rawScores = {}, details = {}, rawList = [];
    let mnRaw = Infinity, mxRaw = -Infinity;
    for (let i = 1; i <= maxRange; i++) {
      const k = PAD2[i];
      const rs = 0.40 * (rN.rawScores?.[k] ?? rN.scores[k] ?? 0) + 0.40 * (rB.rawScores?.[k] ?? rB.scores[k] ?? 0) + 0.20 * (rF.rawScores?.[k] ?? rF.scores[k] ?? 0);
      rawScores[k] = rs;
      if (rs < mnRaw) mnRaw = rs;
      if (rs > mxRaw) mxRaw = rs;
      rawList.push(k);
    }
    const spanRaw = (mxRaw - mnRaw) || 1;
    for (let i = 1; i <= maxRange; i++) {
      const k = PAD2[i];
      const norm = (rawScores[k] - mnRaw) / spanRaw;
      const posScore = 0.05 + 0.95 * norm;
      scores[k] = posScore;
      const dB = rB.details[k] || {};
      details[k] = {
        ...dB,
        l4: posScore,
        rawScore: rawScores[k],
        excludedRecent: false,
        removed: false
      };
    }
    rawList.sort((a, b) => (rawScores[b] - rawScores[a]) || (parseInt(a, 10) - parseInt(b, 10)));
    const gBlend = srcW.games?.[gameType] || getPresetWeights("blend").games?.[gameType] || DEFAULT_WEIGHTS.games.lotto;
    const thr = gBlend.minThreshold ?? 0.45;

    const { poleMap, buckets } = buildPoleAssignment(details, rawList, true);
    rawList.forEach(k => { details[k].pole = poleMap[k]; });

    const canExcludeRecent = Boolean(recentExcludeSet && recentExcludeSet.size > 0 && (rawList.length - recentExcludeSet.size) >= minEligibleNeed);
    const eligibleList = canExcludeRecent ? rawList.filter(k => !recentExcludeSet.has(k)) : rawList;
    if (canExcludeRecent) {
      recentExcludeSet.forEach(k => {
        if (details[k]) {
          details[k].excludedRecent = true;
          details[k].removed = true;
        }
      });
    }
    const eligSet = new Set(eligibleList);
    const hotB = buckets.hot.filter(k => eligSet.has(k)).sort((a, b) => ((0.60 * (rN.scores[b] || 0) + 0.40 * scores[b]) - (0.60 * (rN.scores[a] || 0) + 0.40 * scores[a])) || (parseInt(a, 10) - parseInt(b, 10)));
    const neuB = buckets.neutral.filter(k => eligSet.has(k)).sort((a, b) => ((0.60 * (rB.scores[b] || 0) + 0.40 * scores[b]) - (0.60 * (rB.scores[a] || 0) + 0.40 * scores[a])) || (parseInt(a, 10) - parseInt(b, 10)));
    const colB = buckets.cold.filter(k => eligSet.has(k)).sort((a, b) => ((0.60 * (rF.scores[b] || 0) + 0.40 * scores[b]) - (0.60 * (rF.scores[a] || 0) + 0.40 * scores[a])) || (parseInt(a, 10) - parseInt(b, 10)));

    let qualCount = 0;
    for (let i = 0; i < eligibleList.length; i++) if (scores[eligibleList[i]] >= thr) qualCount++;
    const effMinKeep = Math.min(eligibleList.length, minKeep);
    const targetCount = Math.min(eligibleList.length, Math.max(effMinKeep, qualCount));

    const calculatedNums = [];
    const pickedSet = new Set();
    const ptr = { hot: 0, neutral: 0, cold: 0 };
    const orderCycle = ["hot", "neutral", "cold"];
    const poleArrays = { hot: hotB, neutral: neuB, cold: colB };

    while (calculatedNums.length < targetCount) {
      let progressed = false;
      for (let ci = 0; ci < orderCycle.length && calculatedNums.length < targetCount; ci++) {
        const pName = orderCycle[ci], arr = poleArrays[pName];
        while (ptr[pName] < arr.length && pickedSet.has(arr[ptr[pName]])) ptr[pName]++;
        if (ptr[pName] < arr.length) {
          const pick = arr[ptr[pName]++];
          calculatedNums.push(pick);
          pickedSet.add(pick);
          progressed = true;
        }
      }
      if (!progressed) break;
    }
    for (let i = 0; i < eligibleList.length && calculatedNums.length < targetCount; i++) {
      const k = eligibleList[i];
      if (!pickedSet.has(k)) { calculatedNums.push(k); pickedSet.add(k); }
    }
    const poleCounts = { hot: 0, neutral: 0, cold: 0 };
    for (let i = 0; i < rawList.length; i++) {
      const k = rawList[i];
      if (pickedSet.has(k)) {
        poleCounts[poleMap[k] || "neutral"]++;
      } else {
        details[k].removed = true;
      }
    }
    return {
      calculatedNums, scores, rawScores, details, poleMap, freq5Map: rB.freq5Map,
      layerSummaries: { ...(rB.layerSummaries || {}), poleCounts }
    };
  }

  const isSpec12 = (poolType === "spec" && gameType === "lotto");
  const gCfg = isSpec12 ? (srcW.spec12 || DEFAULT_WEIGHTS.spec12) : ((srcW.games && srcW.games[gameType]) || DEFAULT_WEIGHTS.games.lotto);
  const preDraws = extractDrawInts(rows, maxRange, poolType);

  let feat, rawScoresArr = new Float64Array(maxRange + 1);
  if (isSpec12) {
    feat = extractFeatures12(preDraws, gCfg);
    const ws = [gCfg.w1 ?? 1, gCfg.w2 ?? 0.8, gCfg.w3 ?? 0.5, gCfg.w4 ?? 1.2, gCfg.w5 ?? 1.1, gCfg.w6 ?? 0.9, gCfg.w7 ?? 0.6, gCfg.w8 ?? 0.5, gCfg.w9 ?? 0.8];
    for (let i = 1; i <= 12; i++) {
      rawScoresArr[i] = ws[0]*feat.f1[i] + ws[1]*feat.f2[i] + ws[2]*feat.f3[i] + ws[3]*feat.f4[i] + ws[4]*feat.f5[i] +
                        ws[5]*feat.f6[i] + ws[6]*feat.f7[i] + ws[7]*feat.f8[i] + ws[8]*feat.f9[i];
    }
  } else {
    feat = extractFeatures8(preDraws, maxRange, gCfg, poolType);
    const ws = [
      (gCfg.w1 ?? 1.2) * featMask[0],
      (gCfg.w2 ?? 0.9) * featMask[1],
      (gCfg.w3 ?? 0.6) * featMask[2],
      (gCfg.w4 ?? 1.4) * featMask[3],
      (gCfg.w5 ?? 1.1) * featMask[4],
      (gCfg.w6 ?? 0.8) * featMask[5],
      (gCfg.w7 ?? 0.5) * featMask[6],
      (gCfg.w8 ?? 0.7) * featMask[7]
    ];
    for (let i = 1; i <= maxRange; i++) {
      rawScoresArr[i] = ws[0]*feat.f1[i] + ws[1]*feat.f2[i] + ws[2]*feat.f3[i] + ws[3]*feat.f4[i] +
                        ws[4]*feat.f5[i] + ws[5]*feat.f6[i] + ws[6]*feat.f7[i] + ws[7]*feat.f8[i];
    }
  }

  // Layer summaries (evenRatio, lowRatio, avgValRecent)
  const mid = Math.floor(maxRange / 2), recentLim = Math.min(30, preDraws.length);
  let evenCnt = 0, totalCnt = 0, lowCnt = 0, drawSumTotal = 0, drawSumN = 0;
  for (let r = 0; r < recentLim; r++) {
    const d = preDraws[r]; if (!d.length) continue;
    let ds = 0;
    for (let j = 0; j < d.length; j++) { const n = d[j]; totalCnt++; if ((n & 1) === 0) evenCnt++; if (n <= mid) lowCnt++; ds += n; }
    drawSumTotal += ds / d.length; drawSumN++;
  }
  const evenRatio = totalCnt ? evenCnt / totalCnt : 0.5;
  const lowRatio = totalCnt ? lowCnt / totalCnt : 0.5;
  const avgValRecent = drawSumN ? drawSumTotal / drawSumN : (maxRange + 1) / 2;

  let mnRaw = Infinity, mxRaw = -Infinity;
  for (let i = 1; i <= maxRange; i++) {
    if (rawScoresArr[i] < mnRaw) mnRaw = rawScoresArr[i];
    if (rawScoresArr[i] > mxRaw) mxRaw = rawScoresArr[i];
  }
  const spanRaw = (mxRaw - mnRaw) || 1;

  const scores = {}, rawScores = {}, details = {}, poleMap = {}, freq5Map = {}, rawList = [];
  for (let i = 1; i <= maxRange; i++) {
    const k = PAD2[i];
    const rScore = rawScoresArr[i];
    const normScore = 0.05 + 0.95 * ((rScore - mnRaw) / spanRaw);
    rawScores[k] = rScore;
    scores[k] = normScore;
    const f5 = feat.counts?.freq5 ? feat.counts.freq5[i] : (feat.counts?.f1?.[i] || 0);
    freq5Map[k] = f5;
    const l1Compat = Utils.clamp((feat.f1[i] + feat.f2[i] + feat.f3[i] + feat.f4[i]) / 4, 0, 1);
    const l2Compat = Utils.clamp(isSpec12 ? feat.f9[i] : feat.f8[i], 0, 1);
    const l3Compat = Utils.clamp((feat.f6[i] + feat.f7[i]) / 2, 0, 1);
    const reg = feat.regime[i]?.regime || "REGULAR";
    const pole = _poleFromRegime(reg);
    poleMap[k] = pole;
    details[k] = {
      l1: l1Compat, l2: l2Compat, l3: l3Compat, l4: normScore,
      rawScore: rScore,
      f1: feat.f1[i], f2: feat.f2[i], f3: feat.f3[i], f4: feat.f4[i],
      f5: feat.f5[i], f6: feat.f6[i], f7: feat.f7[i], f8: feat.f8[i],
      hawkes: feat.raw.f5[i], kde: feat.raw.f4[i], markov1: feat.raw.f6[i], markov2: feat.raw.f7[i],
      cooc: isSpec12 ? feat.raw.f9[i] : feat.raw.f8[i],
      gap: feat.gap[i], avgGap: feat.avgGap[i],
      freq: feat.counts.f3 ? feat.counts.f3[i] : Math.round((feat.raw.f3[i] || 0) * Math.min(100, rows.length)),
      freqS: feat.counts.f1[i], freq5: f5,
      consec: feat.consec ? feat.consec[i] : 0,
      regime: reg,
      regimeDetail: feat.regime[i]?.detail || "",
      pole,
      excludedRecent: false,
      removed: false
    };
    rawList.push(k);
  }
  rawList.sort((a, b) => (rawScores[b] - rawScores[a]) || (parseInt(a, 10) - parseInt(b, 10)));
  const thr = gCfg.minThreshold ?? 0.45;
  const canExcludeRecent = Boolean(recentExcludeSet && recentExcludeSet.size > 0 && (rawList.length - recentExcludeSet.size) >= minEligibleNeed);
  const eligibleList = canExcludeRecent ? rawList.filter(k => !recentExcludeSet.has(k)) : rawList;
  if (canExcludeRecent) {
    recentExcludeSet.forEach(k => {
      if (details[k]) {
        details[k].excludedRecent = true;
        details[k].removed = true;
      }
    });
  }
  const effMinKeep = Math.min(eligibleList.length, minKeep);
  const calculatedNums = [];
  for (let idx = 0; idx < eligibleList.length; idx++) {
    const k = eligibleList[idx];
    if (scores[k] >= thr || idx < effMinKeep) calculatedNums.push(k);
    else details[k].removed = true;
  }
  return {
    calculatedNums, scores, rawScores, details, poleMap, freq5Map,
    layerSummaries: { evenRatio, lowRatio, avgValRecent, hawkesAvg: Object.values(details).reduce((s, d) => s + d.hawkes, 0) / Math.max(1, maxRange) }
  };
}

function filterWeightsSignature(w, gameType, poolType) {
  const src = w || (typeof W === "function" ? W() : null) || DEFAULT_WEIGHTS;
  const isSpec12 = (poolType === "spec" && gameType === "lotto");
  const g = isSpec12 ? (src.spec12 || DEFAULT_WEIGHTS.spec12) : ((src.games && src.games[gameType]) || DEFAULT_WEIGHTS.games.lotto);
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n.toFixed(4) : "x"; };
  const keys = isSpec12
    ? ["shortWin","medWin","longWin","kdeBandwidth","hawkesAlpha","hawkesBeta","l2Reg","w1","w2","w3","w4","w5","w6","w7","w8","w9","minThreshold"]
    : ["shortWin","medWin","longWin","kdeBandwidth","hawkesAlpha","hawkesBeta","w1","w2","w3","w4","w5","w6","w7","w8","minThreshold"];
  /* Cờ vận hành (nhận số kỳ trước, bật/tắt F1–F8) cũng làm đổi kết quả lọc → phải nằm trong chữ ký */
  const flags = (src?.global?.acceptLastDraw !== false ? "R1" : "R0") + ":" + getEnabledFeatureMask(src).join("");
  return keys.map(k => k + "=" + num(g[k])).join(",") + ";" + flags;
}
function _filterSigHash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}
function runFourLayerFilter(rows, maxRange, poolType = "main", gameType = CVN.currentType, customWeights = null, presetTag = "") {
  if (!rows || rows.length === 0) return computeFourLayerFilter(rows, maxRange, poolType, gameType, customWeights, presetTag);
  let h1 = 2166136261, h2 = 0x9e3779b9;
  for (let i = 0; i < rows.length; i++) {
    const rid = getRowMeta(rows[i]).id;
    h1 = Math.imul(h1 ^ rid, 16777619);
    h2 = Math.imul(h2 + (rid ^ (i + 1)), 2246822519);
  }
  const srcW = customWeights || W();
  const maskSig = getEnabledFeatureMask(srcW).join("");
  const acceptSig = (srcW?.global?.acceptLastDraw !== false) ? "R1" : "R0";
  const cfgSig = _filterSigHash(filterWeightsSignature(srcW, gameType, poolType));
  const dataKey = `${rows.length}:${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}:${rows[0]?.date || ""}`;
  const weightTag = (presetTag ? ("p:" + presetTag) : ("w" + (CVN._weightsVer || 1))) + `:${maskSig}:${acceptSig}:${cfgSig}`;
  const key = `${gameType}:${poolType}:${maxRange}:${weightTag}:${dataKey}`;
  const cache = CVN.filterCache;
  if (cache.has(key)) return cache.get(key);
  const result = computeFourLayerFilter(rows, maxRange, poolType, gameType, customWeights, presetTag);
  cache.set(key, result);
  while (cache.size > 64) cache.delete(cache.keys().next().value);
  return result;
}

/* ═══ 3.3B — PSO + LOCAL SEARCH AUTO-PRESET OPTIMIZER (8F & 9F 12-BALL) ═══ */
CVN._psoJob = null;

const PSO_FEATURE_LABELS = ["w₁ F1 (15K)", "w₂ F2 (50K)", "w₃ F3 (100K)", "w₄ F4 KDE", "w₅ F5 Hawkes", "w₆ Markov1", "w₇ Markov2", "w₈ Cooc"];

const _psoTargetArrCache = new WeakMap();

function _evalWeightsTopK(featMatrix, maxRange, targets, wVec, topK, l2Reg = 0) {
  const scores = new Float64Array(maxRange + 1);
  const dims = wVec.length;
  if (dims === 8) {
    const w0 = wVec[0], w1 = wVec[1], w2 = wVec[2], w3 = wVec[3],
          w4 = wVec[4], w5 = wVec[5], w6 = wVec[6], w7 = wVec[7];
    for (let i = 1; i <= maxRange; i++) {
      const b = i * 8;
      scores[i] = w0 * featMatrix[b] + w1 * featMatrix[b + 1] + w2 * featMatrix[b + 2] + w3 * featMatrix[b + 3]
        + w4 * featMatrix[b + 4] + w5 * featMatrix[b + 5] + w6 * featMatrix[b + 6] + w7 * featMatrix[b + 7];
    }
  } else {
    for (let i = 1; i <= maxRange; i++) {
      let s = 0;
      const base = i * dims;
      for (let d = 0; d < dims; d++) s += wVec[d] * featMatrix[base + d];
      scores[i] = s;
    }
  }
  let targetArr;
  if (targets instanceof Set) {
    targetArr = _psoTargetArrCache.get(targets);
    if (!targetArr) {
      targetArr = Array.from(targets);
      _psoTargetArrCache.set(targets, targetArr);
    }
  } else {
    targetArr = targets;
  }
  let hits = 0, marginSum = 0;
  for (let t = 0; t < targetArr.length; t++) {
    const tn = targetArr[t];
    const ts = scores[tn];
    let higher = 0;
    for (let i = 1; i <= maxRange; i++) {
      if (scores[i] > ts || (scores[i] === ts && i < tn)) higher++;
    }
    if (higher < topK) hits++;
    marginSum += (topK - 1 - higher);
  }
  let l2 = 0;
  if (l2Reg > 0) {
    for (let d = 0; d < dims; d++) l2 += wVec[d] * wVec[d];
    l2 *= l2Reg;
  }
  return { hits, fitness: hits * 100 + marginSum * 0.5 - l2, l2 };
}

function _buildPsoTopKSnapshot(featMatrix, maxRange, targets, wVec, topK = 10) {
  const dims = wVec.length;
  const arr = [];
  for (let i = 1; i <= maxRange; i++) {
    let s = 0;
    const base = i * dims;
    for (let d = 0; d < dims; d++) s += wVec[d] * featMatrix[base + d];
    arr.push({ i, num: PAD2[i], score: s, hit: targets.has(i) });
  }
  arr.sort((a, b) => (b.score - a.score) || (a.i - b.i));
  const rankMap = {};
  for (let idx = 0; idx < arr.length; idx++) {
    arr[idx].rank = idx + 1;
    rankMap[arr[idx].i] = { rank: idx + 1, score: arr[idx].score };
  }
  const targetRanks = Array.from(targets).map(tn => ({
    num: PAD2[tn],
    rank: rankMap[tn]?.rank || maxRange,
    score: rankMap[tn]?.score || 0,
    hit: (rankMap[tn]?.rank || 999) <= topK
  })).sort((a, b) => a.rank - b.rank);
  return {
    topKItems: arr.slice(0, topK).map(x => ({ num: x.num, rank: x.rank, score: Math.round(x.score * 100) / 100, hit: x.hit })),
    targetRanks
  };
}

function _localSearchTopK(featMatrix, maxRange, targets, startW, topK, wMin, wMax, l2Reg = 0, activeMask = null) {
  let bestW = Float64Array.from(startW);
  let bestEval = _evalWeightsTopK(featMatrix, maxRange, targets, bestW, topK, l2Reg);
  const steps = [1.0, 0.5, 0.25, 0.1];
  const dims = bestW.length;
  const acceptedSteps = [];
  let testedCount = 0;
  for (let si = 0; si < steps.length; si++) {
    const step = steps[si];
    let improved = true, guard = 0;
    while (improved && guard++ < 25) {
      improved = false;
      for (let d = 0; d < dims; d++) {
        if (activeMask && !activeMask[d]) continue;
        for (const dir of [-1, 1]) {
          const candW = Float64Array.from(bestW);
          const oldVal = candW[d];
          candW[d] = Math.max(wMin, Math.min(wMax, candW[d] + dir * step));
          if (Math.abs(candW[d] - oldVal) < 1e-9) continue;
          testedCount++;
          const ev = _evalWeightsTopK(featMatrix, maxRange, targets, candW, topK, l2Reg);
          if (ev.fitness > bestEval.fitness + 1e-6) {
            acceptedSteps.push({
              stepSize: step,
              dim: d,
              label: PSO_FEATURE_LABELS[d] || ("w" + (d + 1)),
              dir,
              oldVal: Math.round(oldVal * 100) / 100,
              newVal: Math.round(candW[d] * 100) / 100,
              hitsBefore: bestEval.hits,
              hitsAfter: ev.hits,
              fitBefore: Math.round(bestEval.fitness * 100) / 100,
              fitAfter: Math.round(ev.fitness * 100) / 100
            });
            bestEval = ev;
            bestW = candW;
            improved = true;
            if (bestEval.hits >= targets.size) return { w: bestW, ...bestEval, steps: acceptedSteps, testedCount };
          }
        }
      }
    }
  }
  return { w: bestW, ...bestEval, steps: acceptedSteps, testedCount };
}

async function runPsoOptimizer(opts = {}) {
  const gameType = opts.gameType || CVN.algoGame || CVN.currentType || "lotto";
  const cfg = CVN.GAMES[gameType];
  const rows = CVN.online[gameType] || [];
  const periodIdx = Math.max(0, Math.min(rows.length - 35, parseInt(opts.periodIdx, 10) || 0));
  if (rows.length < 35) throw new Error("Cần ít nhất 35 kỳ dữ liệu lịch sử để chạy PSO");

  const targetRow = rows[periodIdx];
  const targetSize = cfg.size; // Lotto 5 · Mega 6 · Power 6 — không cố định 5 như trước
  const targets = new Set(getRowMeta(targetRow).mainInts.filter(v => v >= 1 && v <= cfg.max).slice(0, targetSize));
  if (targets.size < targetSize) throw new Error(`Kỳ mục tiêu không đủ ${targetSize} số hợp lệ`);

  const histRows = getRowsForPool(rows.slice(periodIdx + 1, periodIdx + 161), "main", gameType);
  const preDraws = extractDrawInts(histRows, cfg.max, "main");
  const curW = W();
  const gCfg = (curW.games && curW.games[gameType]) || DEFAULT_WEIGHTS.games.lotto;
  const feat = extractFeatures8(preDraws, cfg.max, gCfg, "main");
  const featMask = getEnabledFeatureMask(curW);

  const dims = 8, wMin = -5, wMax = 5, topK = 10;
  const featMatrix = new Float64Array((cfg.max + 1) * dims);
  for (let i = 1; i <= cfg.max; i++) {
    const b = i * dims;
    featMatrix[b + 0] = feat.f1[i] * featMask[0]; featMatrix[b + 1] = feat.f2[i] * featMask[1];
    featMatrix[b + 2] = feat.f3[i] * featMask[2]; featMatrix[b + 3] = feat.f4[i] * featMask[3];
    featMatrix[b + 4] = feat.f5[i] * featMask[4]; featMatrix[b + 5] = feat.f6[i] * featMask[5];
    featMatrix[b + 6] = feat.f7[i] * featMask[6]; featMatrix[b + 7] = feat.f8[i] * featMask[7];
  }

  const swarmSize = Utils.clamp(parseInt(opts.swarmSize, 10) || 150, 100, 200);
  const maxEvals = Utils.clamp(parseInt(opts.maxEvals, 10) || 2000000, 100000, 5000000);
  const infiniteReset = opts.infiniteReset !== false;

  const job = { cancelled: false, running: true, gameType, periodIdx, targetDate: targetRow.date };
  CVN._psoJob = job;

  const pos = Array.from({ length: swarmSize }, () => new Float64Array(dims));
  const vel = Array.from({ length: swarmSize }, () => new Float64Array(dims));
  const pBest = Array.from({ length: swarmSize }, () => new Float64Array(dims));
  const pBestFit = new Float64Array(swarmSize);
  let gBest = new Float64Array(dims);
  let gBestFit = -Infinity, gBestHits = 0;

  const convHistory = [];
  const stepLogs = [];
  let bestLsSteps = [];
  let lastAvgFit = 0;

  const pushLog = (phase, evals, iter, hits, fit, msg, detail = "") => {
    stepLogs.push({
      phase,
      evals,
      iter,
      hits,
      fit: Math.round(fit * 100) / 100,
      msg,
      detail
    });
    if (stepLogs.length > 48) stepLogs.splice(1, 1);
  };

  const pushConv = (evals, iter, hits, fit, avgFit, resetIdx, phase) => {
    const item = {
      evals,
      iter,
      hits,
      fit: Math.round(fit * 100) / 100,
      avgFit: Math.round(avgFit * 100) / 100,
      resetIdx,
      phase
    };
    convHistory.push(item);
    if (convHistory.length > 96) {
      const keep = [convHistory[0]];
      const stride = Math.ceil((convHistory.length - 2) / 72);
      for (let i = 1; i < convHistory.length - 1; i++) {
        if (convHistory[i].phase === "ls" || convHistory[i].phase === "reset" || i % stride === 0) keep.push(convHistory[i]);
      }
      keep.push(convHistory[convHistory.length - 1]);
      convHistory.length = 0;
      convHistory.push(...keep);
    }
  };

  const initSwarm = () => {
    const initW = Array.isArray(opts.initWeights) ? opts.initWeights : null;
    let sumFit = 0;
    for (let p = 0; p < swarmSize; p++) {
      for (let d = 0; d < dims; d++) {
        const seed = (p === 0 && initW && Number.isFinite(Number(initW[d]))) ? Utils.clamp(Number(initW[d]), wMin, wMax) : null;
        pos[p][d] = featMask[d] ? (seed !== null ? seed : (wMin + Math.random() * (wMax - wMin))) : 0;
        vel[p][d] = featMask[d] ? ((Math.random() - 0.5) * 1.5) : 0;
        pBest[p][d] = pos[p][d];
      }
      const ev = _evalWeightsTopK(featMatrix, cfg.max, targets, pos[p], topK, 0);
      pBestFit[p] = ev.fitness;
      sumFit += ev.fitness;
      if (ev.fitness > gBestFit) {
        gBestFit = ev.fitness; gBestHits = ev.hits;
        gBest.set(pos[p]);
      }
    }
    lastAvgFit = sumFit / swarmSize;
  };

  initSwarm();
  let totalEvals = swarmSize, resets = 0, lsCalls = 0, iter = 0;
  const activeFeatNames = PSO_FEATURE_LABELS.filter((_, idx) => featMask[idx]).map(s => s.split(" ")[0]).join(",");
  pushConv(totalEvals, 0, gBestHits, gBestFit, lastAvgFit, resets, "init");
  pushLog("init", totalEvals, 0, gBestHits, gBestFit,
    `Khởi tạo bầy ${swarmSize} hạt (${featMask.reduce((a, b) => a + b, 0)}/8 đặc trưng: ${activeFeatNames})`,
    `Đạt ngay ${gBestHits}/${targetSize} số mục tiêu trong Top 10 (Fit: ${gBestFit.toFixed(1)})`
  );
  if (gBestHits === targetSize - 1) {
    lsCalls++;
    const beforeLsFit = gBestFit;
    const ls = _localSearchTopK(featMatrix, cfg.max, targets, gBest, topK, wMin, wMax, 0, featMask);
    totalEvals += Math.max(1, ls.testedCount || 250);
    if (ls.steps && ls.steps.length) bestLsSteps = ls.steps;
    if (ls.fitness > gBestFit) {
      gBestFit = ls.fitness; gBestHits = ls.hits;
      gBest.set(ls.w);
    }
    pushConv(totalEvals, 0, gBestHits, gBestFit, lastAvgFit, resets, "ls");
    pushLog("ls", totalEvals, 0, gBestHits, gBestFit,
      `Local Search #${lsCalls} kích hoạt ngay sau khởi tạo ở mức ${targetSize - 1}/${targetSize}`,
      ls.steps?.length
        ? `Thử ${ls.testedCount} hướng · Chấp nhận ${ls.steps.length} bước · Fit ${beforeLsFit.toFixed(1)} → ${gBestFit.toFixed(1)} (${gBestHits}/${targetSize})`
        : `Thử ${ls.testedCount} hướng quanh gBest · giữ ${gBestHits}/${targetSize} (Fit ${gBestFit.toFixed(1)})`
    );
  }

  const buildTraceSnapshot = (stage, done = false) => {
    const activeDims = [];
    for (let d = 0; d < dims; d++) if (featMask[d]) activeDims.push(d);
    const rankedAxes = (activeDims.length >= 2 ? activeDims : Array.from({ length: dims }, (_, d) => d))
      .map(d => ({ d, abs: Math.abs(gBest[d]) }))
      .sort((a, b) => b.abs - a.abs);
    let axisA = rankedAxes[0]?.d ?? 3;
    let axisB = rankedAxes[1]?.d ?? 4;
    if (axisA === axisB) axisB = (axisA + 1) % dims;
    if (axisA > axisB) { const tmp = axisA; axisA = axisB; axisB = tmp; }

    const sampleStride = Math.max(1, Math.floor(swarmSize / 50));
    const particles = [];
    for (let p = 0; p < swarmSize; p += sampleStride) {
      particles.push({
        x: Math.round(pos[p][axisA] * 100) / 100,
        y: Math.round(pos[p][axisB] * 100) / 100,
        fit: Math.round(pBestFit[p] * 10) / 10
      });
    }
    const roundedW = Array.from(gBest).map((v, d) => featMask[d] ? Math.round(v * 1000) / 1000 : 0);
    return {
      stage,
      evals: totalEvals,
      maxEvals,
      iter,
      resets,
      lsCalls,
      bestHits: gBestHits,
      totalTargets: targets.size,
      bestFit: gBestFit,
      avgFit: lastAvgFit,
      weights: roundedW,
      targetNums: Array.from(targets).map(n => PAD2[n]),
      top10: _buildPsoTopKSnapshot(featMatrix, cfg.max, targets, gBest, topK),
      convHistory: convHistory.slice(),
      stepLogs: stepLogs.slice(),
      lastLsSteps: bestLsSteps.slice(0, 16),
      axisA,
      axisB,
      axisLabels: [PSO_FEATURE_LABELS[axisA], PSO_FEATURE_LABELS[axisB]],
      particles,
      gBestPt: { x: roundedW[axisA], y: roundedW[axisB] },
      done
    };
  };

  if (typeof opts.onProgress === "function") {
    opts.onProgress(buildTraceSnapshot("init", false));
  }

  let lastYield = performance.now();

  while (!job.cancelled) {
    iter++;
    const inertia = 0.72 - 0.3 * Math.min(1, (totalEvals % maxEvals) / maxEvals);
    const c1 = 1.45, c2 = 1.65;
    let iterHitSum = 0, milestoneHit = false;
    let stageNow = "pso";

    for (let p = 0; p < swarmSize; p++) {
      for (let d = 0; d < dims; d++) {
        if (!featMask[d]) { pos[p][d] = 0; vel[p][d] = 0; continue; }
        const r1 = Math.random(), r2 = Math.random();
        vel[p][d] = inertia * vel[p][d] + c1 * r1 * (pBest[p][d] - pos[p][d]) + c2 * r2 * (gBest[d] - pos[p][d]);
        vel[p][d] = Math.max(-2.0, Math.min(2.0, vel[p][d]));
        pos[p][d] = Math.max(wMin, Math.min(wMax, pos[p][d] + vel[p][d]));
      }
      const ev = _evalWeightsTopK(featMatrix, cfg.max, targets, pos[p], topK, 0);
      iterHitSum += ev.fitness;
      totalEvals++;
      if (ev.fitness > pBestFit[p]) {
        pBestFit[p] = ev.fitness;
        pBest[p].set(pos[p]);
      }
      if (ev.fitness > gBestFit) {
        const prevHits = gBestHits;
        const prevFit = gBestFit;
        gBestFit = ev.fitness; gBestHits = ev.hits;
        gBest.set(pos[p]);
        if (gBestHits > prevHits) {
          milestoneHit = true;
          pushLog("pso", totalEvals, iter, gBestHits, gBestFit,
            `PSO Vòng #${iter} · Hạt #${p + 1} nâng mức trùng ${prevHits}/${targetSize} → ${gBestHits}/${targetSize}`,
            `Fitness ${prevFit.toFixed(1)} → ${gBestFit.toFixed(1)} · Trọng số nổi bật: ${PSO_FEATURE_LABELS[3].split(" ")[0]}=${gBest[3].toFixed(2)}, ${PSO_FEATURE_LABELS[4].split(" ")[0]}=${gBest[4].toFixed(2)}`
          );
        }
        if (gBestHits === targetSize - 1) {
          lsCalls++;
          stageNow = "local_search";
          const beforeLsFit = gBestFit;
          const ls = _localSearchTopK(featMatrix, cfg.max, targets, gBest, topK, wMin, wMax, 0, featMask);
          totalEvals += Math.max(1, ls.testedCount || 250);
          if (ls.steps && ls.steps.length) bestLsSteps = ls.steps;
          if (ls.fitness > gBestFit) {
            gBestFit = ls.fitness; gBestHits = ls.hits;
            gBest.set(ls.w);
          }
          milestoneHit = true;
          pushConv(totalEvals, iter, gBestHits, gBestFit, iterHitSum / (p + 1), resets, "ls");
          pushLog("ls", totalEvals, iter, gBestHits, gBestFit,
            `Local Search #${lsCalls} kích hoạt tại ${targetSize - 1}/${targetSize} (dò ±1.0 → ±0.1)`,
            ls.steps?.length
              ? `Thử ${ls.testedCount} hướng · Chấp nhận ${ls.steps.length} bước · Fit ${beforeLsFit.toFixed(1)} → ${gBestFit.toFixed(1)} (${gBestHits}/${targetSize})`
              : `Thử ${ls.testedCount} hướng quanh gBest · giữ ${gBestHits}/${targetSize} (Fit ${gBestFit.toFixed(1)})`
          );
        }
      }
      if (gBestHits >= targetSize) break;
    }

    lastAvgFit = iterHitSum / swarmSize;
    if (milestoneHit || iter <= 5 || iter % 8 === 0) {
      pushConv(totalEvals, iter, gBestHits, gBestFit, lastAvgFit, resets, stageNow === "local_search" ? "ls" : "pso");
    }

    if (gBestHits >= targetSize) break;

    if (totalEvals >= (resets + 1) * maxEvals) {
      if (!infiniteReset) break;
      resets++;
      initSwarm();
      pushConv(totalEvals, iter, gBestHits, gBestFit, lastAvgFit, resets, "reset");
      pushLog("reset", totalEvals, iter, gBestHits, gBestFit,
        `Reset bầy lần #${resets} sau ${Odds.fmt(totalEvals)} lượt (chưa đủ ${targetSize}/${targetSize})`,
        `Giữ gBest ${gBestHits}/${targetSize} · Tái phân tán ${swarmSize} hạt tìm vùng cực trị mới`
      );
    }

    if (milestoneHit || iter === 1 || performance.now() - lastYield >= 24) {
      if (typeof opts.onProgress === "function") {
        opts.onProgress(buildTraceSnapshot(stageNow, false));
      }
      await new Promise(r => setTimeout(r, 0));
      lastYield = performance.now();
    }
  }

  job.running = false;
  pushConv(totalEvals, iter, gBestHits, gBestFit, lastAvgFit, resets, "done");
  pushLog("done", totalEvals, iter, gBestHits, gBestFit,
    job.cancelled
      ? `Đã dừng thủ công tại ${gBestHits}/${targets.size} số vào Top 10`
      : (gBestHits >= targetSize ? `Hoàn tất! Đạt ${targetSize}/${targetSize} số mục tiêu trong Top 10` : `Kết thúc chu kỳ: ${gBestHits}/${targets.size} số Top 10`),
    `Tổng ${Odds.fmt(totalEvals)} đánh giá · ${iter} vòng lặp · ${lsCalls} lần Local Search · ${resets} lần Reset`
  );

  const finalSnapshot = buildTraceSnapshot("done", true);
  const res = {
    cancelled: job.cancelled,
    gameType,
    periodIdx,
    targetDate: targetRow.date,
    targetNums: finalSnapshot.targetNums,
    hits: gBestHits,
    totalTargets: targets.size,
    evals: totalEvals,
    resets,
    lsCalls,
    weights: finalSnapshot.weights,
    trace: finalSnapshot
  };
  if (typeof opts.onProgress === "function") {
    opts.onProgress(finalSnapshot);
  }
  return res;
}

async function runPso12Optimizer(draws12, opts = {}) {
  if (!Array.isArray(draws12) || draws12.length < 30) {
    throw new Error("Cần ít nhất 30 kỳ dữ liệu 12 số để chạy CV 80/20 + PSO");
  }
  const c12 = W().spec12 || DEFAULT_WEIGHTS.spec12;
  const l2Reg = Number(c12.l2Reg ?? 0.01);
  const wMin = -3, wMax = 3, dims = 9, maxRange = 12;

  // Chronological split: newest 20% = Test set (indices 0..testLen-1), older 80% = Train set
  const testLen = Math.max(5, Math.floor(draws12.length * 0.20));
  const trainDraws = draws12.slice(testLen);
  if (trainDraws.length < 20) throw new Error("Tập train sau chia 80/20 không đủ dữ liệu");

  /* Mẫu đánh giá KHÔNG chồng lấn: dữ liệu 1 số/kỳ phải gộp 5 kỳ liên tiếp thành 1 mẫu và nhảy
     con trỏ qua đúng số kỳ đã dùng. Trước đây idx++ khiến mẫu train/test chồng nhau tới 4/5
     → kiểm chứng 80/20 bị rò rỉ, không còn giá trị chống overfit. */
  const buildEvalSamples = (srcDraws, startOffset, maxSamples, stopIdx) => {
    const stop = Math.min(Number.isFinite(stopIdx) ? stopIdx : srcDraws.length, srcDraws.length);
    const samples = [];
    let idx = startOffset, guard = 0;
    while (samples.length < maxSamples && idx < stop - 15 && guard++ < 500) {
      let targetNums = (srcDraws[idx] || []).filter(v => v >= 1 && v <= 12);
      let histStart = idx + 1, nextIdx = idx + 1;
      if (targetNums.length < 5) {
        const grp = new Set();
        let k = idx;
        while (grp.size < 5 && k < stop && k < srcDraws.length - 12) {
          (srcDraws[k] || []).forEach(v => { if (v >= 1 && v <= 12 && grp.size < 5) grp.add(v); });
          k++;
        }
        targetNums = Array.from(grp);
        histStart = k;
        nextIdx = Math.max(idx + 1, k);
      }
      idx = nextIdx;
      if (targetNums.length < 4) continue;
      const hist = srcDraws.slice(histStart, histStart + 100);
      if (hist.length < 12) continue;
      const f = extractFeatures12(hist, c12);
      const fm = new Float64Array(13 * dims);
      for (let i = 1; i <= 12; i++) {
        const b = i * dims;
        fm[b+0]=f.f1[i]; fm[b+1]=f.f2[i]; fm[b+2]=f.f3[i]; fm[b+3]=f.f4[i]; fm[b+4]=f.f5[i];
        fm[b+5]=f.f6[i]; fm[b+6]=f.f7[i]; fm[b+7]=f.f8[i]; fm[b+8]=f.f9[i];
      }
      samples.push({ targets: new Set(targetNums.slice(0, 5)), fm });
    }
    return samples;
  };

  const trainSamples = buildEvalSamples(draws12, testLen, 25);
  /* Test chỉ lấy mục tiêu trong đúng cửa sổ 20% mới nhất (< testLen) — không trộn kỳ của tập train. */
  const testSamples = buildEvalSamples(draws12, 0, 20, testLen);
  if (!trainSamples.length) throw new Error("Không tạo được mẫu huấn luyện hợp lệ");

  const evalAcross = (samples, wVec, applyL2) => {
    let minHits = 5, sumHits = 0, sumFit = 0;
    for (let s = 0; s < samples.length; s++) {
      const ev = _evalWeightsTopK(samples[s].fm, maxRange, samples[s].targets, wVec, 6, applyL2 ? l2Reg : 0);
      sumHits += ev.hits;
      sumFit += ev.fitness;
      if (ev.hits < minHits) minHits = ev.hits;
    }
    return { avgHits: sumHits / samples.length, bestWindowHits: minHits, fitness: sumFit / samples.length };
  };

  const swarmSize = Utils.clamp(parseInt(opts.swarmSize, 10) || 120, 80, 200);
  const maxIters = Utils.clamp(parseInt(opts.maxIters, 10) || 80, 30, 250);
  const pos = Array.from({ length: swarmSize }, () => new Float64Array(dims));
  const vel = Array.from({ length: swarmSize }, () => new Float64Array(dims));
  const pBest = Array.from({ length: swarmSize }, () => new Float64Array(dims));
  const pBestFit = new Float64Array(swarmSize);
  const gBest = new Float64Array(dims);
  let gBestFit = -Infinity;

  for (let p = 0; p < swarmSize; p++) {
    for (let d = 0; d < dims; d++) {
      pos[p][d] = wMin + Math.random() * (wMax - wMin);
      vel[p][d] = (Math.random() - 0.5);
      pBest[p][d] = pos[p][d];
    }
    const ev = evalAcross(trainSamples, pos[p], true);
    pBestFit[p] = ev.fitness;
    if (ev.fitness > gBestFit) { gBestFit = ev.fitness; gBest.set(pos[p]); }
  }

  let lastYield = performance.now();
  for (let iter = 0; iter < maxIters; iter++) {
    const wIn = 0.72 - 0.3 * (iter / maxIters);
    for (let p = 0; p < swarmSize; p++) {
      for (let d = 0; d < dims; d++) {
        vel[p][d] = wIn * vel[p][d] + 1.4 * Math.random() * (pBest[p][d] - pos[p][d]) + 1.6 * Math.random() * (gBest[d] - pos[p][d]);
        vel[p][d] = Math.max(-1.2, Math.min(1.2, vel[p][d]));
        pos[p][d] = Math.max(wMin, Math.min(wMax, pos[p][d] + vel[p][d]));
      }
      const ev = evalAcross(trainSamples, pos[p], true);
      if (ev.fitness > pBestFit[p]) { pBestFit[p] = ev.fitness; pBest[p].set(pos[p]); }
      if (ev.fitness > gBestFit) { gBestFit = ev.fitness; gBest.set(pos[p]); }
    }
    if (performance.now() - lastYield >= 18) {
      if (typeof opts.onProgress === "function") opts.onProgress({ iter: iter + 1, maxIters, gBestFit });
      await new Promise(r => setTimeout(r, 0));
      lastYield = performance.now();
    }
  }

  /* Kiểm chứng 20% Test (chống overfit): yêu cầu cửa sổ đạt 5/5, hoặc 4/5 kèm trung bình ≥ 2.75/5.
     Mức ngẫu nhiên của Top 6/12 là 2.5/5, nên 2.75 (~1.25σ) vẫn là ngưỡng cao hơn hẳn ngẫu nhiên
     nhưng khả thi với mô hình thật; 3.0 gần như không đạt được (đo thực tế TB ~2.85-2.90). */
  let testMaxHits = 0, testSumHits = 0;
  for (let s = 0; s < testSamples.length; s++) {
    const ev = _evalWeightsTopK(testSamples[s].fm, maxRange, testSamples[s].targets, gBest, 6, 0);
    if (ev.hits > testMaxHits) testMaxHits = ev.hits;
    testSumHits += ev.hits;
  }
  const testAvgHits = testSamples.length ? (testSumHits / testSamples.length) : 0;
  const testPassed = testSamples.length > 0 && (testMaxHits >= 5 || (testMaxHits >= 4 && testAvgHits >= 2.75));
  const roundedW = Array.from(gBest).map(v => Math.round(v * 1000) / 1000);
  let l2Val = 0;
  roundedW.forEach(v => { l2Val += v * v; });
  l2Val = Math.round(l2Val * l2Reg * 10000) / 10000;

  return {
    weights: roundedW,
    l2Penalty: l2Val,
    trainSamples: trainSamples.length,
    testSamples: testSamples.length,
    testHits: testMaxHits,
    testBestHits: testMaxHits,
    testAvgHits,
    cvPassed: testPassed,
    targetSampleNums: testSamples[0] ? Array.from(testSamples[0].targets).map(n => PAD2[n]) : []
  };
}

/* ═══ 3.4 — SOLVER ENGINE (KẾ THỪA LỌC SỐ + KHOÁ + CÀI ĐẶT / NGẪU NHIÊN) ═══ */
function pickWeighted(pool,scores){
  let total=0; for(const n of pool) total+=(scores[n]||0);
  if(total<=0) return pool[Math.floor(seededRandom()*pool.length)];
  let r=seededRandom()*total;
  for(const n of pool){ r-=(scores[n]||0); if(r<=0) return n; }
  return pool[pool.length-1];
}
function getForbiddenSignatureSet(existing,gameType=CVN.currentType,includeExistingMain=true){
  const set=new Set();
  if(includeExistingMain) (existing||[]).forEach(p=>{ if(p&&p.main) set.add(p.main.join(',')); });
  (CVN.deletedHistory[gameType]||[]).forEach(sig=>{
    /* Dãy đã xóa của 535 lưu kèm "|số ĐB"; luôn chặn theo phần 5 số chính,
       nếu không thì dãy vừa xóa có thể được sinh lại y hệt chỉ khác số ĐB. */
    set.add(sig.includes('|')?sig.split('|')[0]:sig);
  });
  return set;
}
function getDeletedFullSignatureSet(gameType=CVN.currentType){
  return new Set(CVN.deletedHistory[gameType]||[]);
}
function rememberDeletedRow(pred){
  if(!pred||!pred.main) return;
  const specSep=!!CVN.GAMES[CVN.currentType]?.specSeparate;
  const sig=pred.main.join(',')+(specSep&&pred.spec?('|'+pred.spec):'');
  const list=CVN.deletedHistory[CVN.currentType]||(CVN.deletedHistory[CVN.currentType]=[]);
  const idx=list.indexOf(sig); if(idx>-1) list.splice(idx,1);
  list.unshift(sig); if(list.length>30) list.length=30;
}
function rememberReplacedRows(list){
  (list||[]).forEach(p=>{ if(p&&p.main) rememberDeletedRow(p); });
}
function normalizeRangeCons(rangeCons,mainSize){
  const crc=[null,null,null,null,null,null];
  let rSum=0, hasRange=false;
  if(Array.isArray(rangeCons)){
    for(let i=0;i<6&&i<rangeCons.length;i++){
      const raw=rangeCons[i];
      if(raw===null||raw===undefined||raw==='') continue;
      const n=parseInt(raw,10);
      if(Number.isFinite(n)&&n>=0){ crc[i]=n; rSum+=n; hasRange=true; }
    }
  }
  const isStrict=hasRange&&rSum===mainSize;
  return { crc, rSum, hasRange, isStrict };
}
function matchBoundPositional(candidate,boundCons,freq5Map){
  if(!Array.isArray(boundCons)||boundCons.length===0) return true;
  const lim=Math.min(candidate.length,boundCons.length);
  for(let i=0;i<lim;i++){
    const b=boundCons[i];
    if(b===null||b===undefined||b===''||isNaN(b)) continue;
    const req=parseInt(b,10);
    if((freq5Map[candidate[i]]||0)!==req) return false;
  }
  return true;
}
function parseSum5KExpr(raw){
  const s=String(raw||'').trim();
  if(!s) return null;
  const m=s.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
  if(!m) return null;
  const a=parseInt(m[1],10), b=m[2]!==undefined?parseInt(m[2],10):a;
  return { min:Math.min(a,b), max:Math.max(a,b) };
}
function parseConv30Range(raw){
  const s=String(raw??'').trim();
  if(!s||s==='-') return null;
  const match=s.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
  if(!match) return null;
  const a=Number(match[1]), b=match[2]===undefined?a:Number(match[2]);
  if(a>6||b>6) return null;
  return { min:Math.min(a,b), max:Math.max(a,b) };
}
function normalizeConv30Range(value){
  if(value&&typeof value==='object'){
    const min=Number(value.min), max=Number(value.max);
    if(Number.isInteger(min)&&Number.isInteger(max)&&min>=0&&max<=6) return { min:Math.min(min,max), max:Math.max(min,max) };
    return null;
  }
  return parseConv30Range(value);
}
function getCompatiblePatterns30(conv30Map,bounds,activeLocks,rangeCons,mainSize){
  if(!bounds||bounds.min<1) return null;
  const { crc, hasRange, isStrict }=normalizeRangeCons(rangeCons,mainSize);
  const lockedDec=[0,0,0,0,0,0];
  (activeLocks||[]).forEach(ns=>{ lockedDec[Math.min(Math.floor(parseInt(ns,10)/10),5)]++; });
  const pats=[];
  Object.keys(conv30Map).forEach(pat=>{
    const freq=conv30Map[pat]||0;
    if(freq<bounds.min||freq>bounds.max) return;
    const decs=pat.split(' ').map(Number);
    if(decs.length!==mainSize) return;
    const cnt=[0,0,0,0,0,0];
    decs.forEach(d=>{ if(d>=0&&d<=5) cnt[d]++; });
    let ok=true;
    for(let g=0;g<6;g++){
      if(cnt[g]<lockedDec[g]){ ok=false; break; }
      if(hasRange){
        const req=crc[g]!==null?crc[g]:(isStrict?0:null);
        if(req!==null&&cnt[g]!==req){ ok=false; break; }
      }
    }
    if(ok) pats.push(cnt);
  });
  return pats;
}
function checkCandidateConstraints(candidate,ctx,opts){
  const { mainSize, freq5Map, conv30Map }=ctx;
  const { crc:optCrc, hasRange:optHasRange, isStrict:optIsStrict, rangeCons, boundCons, convFreqBounds, sum5kBounds, ticketSumBounds, maxSameParity, maxSameTail, maxSameDecade, forbiddenSigs, existing, existingSets, maxOverlap, topCap, capCounts, _existingCoveredByForbidden }=opts;

  const sig=candidate.join(',');
  if(forbiddenSigs&&forbiddenSigs.has(sig)) return false;
  if(!_existingCoveredByForbidden&&existing&&existing.some(p=>p&&p.main&&p.main.join(',')===sig)) return false;
  if(topCap>0&&capCounts){
    for(let i=0;i<candidate.length;i++) if((capCounts[candidate[i]]||0)>=topCap) return false;
  }

  let crc=optCrc, hasRange=optHasRange, isStrict=optIsStrict;
  if(!crc){
    const nr=normalizeRangeCons(rangeCons,mainSize);
    crc=nr.crc; hasRange=nr.hasRange; isStrict=nr.isStrict;
  }

  const len=candidate.length;
  let tSum=0, evens=0;
  if(opts.allowConsecutive===false){
    const sorted=[...candidate].map(v=>parseInt(v,10)).sort((a,b)=>a-b);
    for(let i=1;i<sorted.length;i++) if(sorted[i]-sorted[i-1]===1) return false;
  }
  const decCounts=[0,0,0,0,0,0], tailCount=[0,0,0,0,0,0,0,0,0,0];
  for(let i=0;i<len;i++){
    const v=parseInt(candidate[i],10);
    tSum+=v;
    if((v&1)===0) evens++;
    tailCount[v%10]++;
    decCounts[v<=0?0:Math.min((v/10)|0,5)]++;
  }

  if(hasRange){
    for(let i=0;i<6;i++){
      const req=crc[i]!==null?crc[i]:(isStrict?0:null);
      if(req!==null&&decCounts[i]!==req) return false;
    }
  }
  if(maxSameParity&&maxSameParity>0){
    const odds=len-evens;
    if((evens>odds?evens:odds)>maxSameParity) return false;
  }
  if(maxSameTail&&maxSameTail>0){
    for(let t=0;t<10;t++) if(tailCount[t]>maxSameTail) return false;
  }
  if(opts.allowSameTail===false){
    for(let t=0;t<10;t++) if(tailCount[t]>1) return false;
  }
  if(maxSameDecade&&maxSameDecade>0&&!isStrict){
    for(let d=0;d<6;d++){
      const decLim=(hasRange&&crc[d]!==null)?Math.max(maxSameDecade,crc[d]):maxSameDecade;
      if(decCounts[d]>decLim) return false;
    }
  }
  if(ticketSumBounds&&(tSum<ticketSumBounds.min||tSum>ticketSumBounds.max)) return false;

  if(sum5kBounds){
    let s5=0; for(let i=0;i<len;i++) s5+=(freq5Map[candidate[i]]||0);
    if(s5<sum5kBounds.min||s5>sum5kBounds.max) return false;
  }
  if(boundCons&&boundCons.length>0){
    if(!matchBoundPositional(candidate,boundCons,freq5Map)) return false;
  }
  if(convFreqBounds){
    let pat='';
    for(let g=0;g<6;g++){
      for(let c=0;c<decCounts[g];c++) pat+=(pat?' ':'')+g;
    }
    const f30=conv30Map[pat]||0;
    if(f30<convFreqBounds.min||f30>convFreqBounds.max) return false;
  }
  if(maxOverlap!==null&&maxOverlap!==undefined){
    if(existingSets&&existingSets.length>0){
      for(let t=0;t<existingSets.length;t++){
        const ts=existingSets[t]; let ov=0;
        for(let i=0;i<len;i++) if(ts.has(candidate[i])){ if(++ov>maxOverlap) return false; }
      }
    } else if(existing&&existing.length>0){
      for(let t=0;t<existing.length;t++){
        const ex=existing[t]; if(!ex||!ex.main) continue;
        let ov=0;
        for(let i=0;i<len;i++) if(ex.main.includes(candidate[i])){ if(++ov>maxOverlap) return false; }
      }
    }
  }
  return true;
}

function trySolvePositional(ctx,algo,activeLocks,basePool,maxAttempts,opts,crc,hasRange,isStrict,compatPats,scoreMap){
  const { mainSize, freq5Map }=ctx;
  const { boundCons, sum5kBounds }=opts;
  const isCvn=isCvnAlgo(algo);
  const poolSorted=basePool.slice().sort((a,b)=>parseInt(a,10)-parseInt(b,10));
  const reqLocks=activeLocks.slice().sort((a,b)=>parseInt(a,10)-parseInt(b,10));
  const poolVals=poolSorted.map(x=>parseInt(x,10));
  const poolDecs=poolVals.map(v=>Math.min((v/10)|0,5));
  const poolFreq5=poolSorted.map(x=>freq5Map[x]||0);
  const poolIdxByNum=new Map();
  poolSorted.forEach((x,idx)=>poolIdxByNum.set(x,idx));
  const reqLockIdx=reqLocks.map(x=>poolIdxByNum.has(x)?poolIdxByNum.get(x):-1);
  if(reqLockIdx.some(i=>i<0)) return null;

  const fixedBound=Array.from({length:mainSize},(_,i)=>{
    const b=boundCons?.[i];
    return (b===null||b===undefined||b===''||isNaN(b))?null:parseInt(b,10);
  });
  const totalTries=Math.min(maxAttempts,90);
  for(let attempt=0;attempt<totalTries;attempt++){
    const targetDec=compatPats&&compatPats.length>0?compatPats[Math.floor(seededRandom()*compatPats.length)]:null;
    const decLimit=targetDec?targetDec:crc;
    /* Hàng chục không nhập (null) chỉ bị ép = 0 khi chế độ STRICT; nếu không phải null → tự do,
       tránh trường hợp khoá Hàng chục dạng bộ phận + khoá Vị trí làm DFS bế tắc sai. */
    const decMin=targetDec?targetDec:(hasRange?crc.map((v,g)=>v!==null?v:(isStrict?0:null)):null);
    const chosen=new Array(mainSize);
    const decCounts=[0,0,0,0,0,0];
    let nodes=0, maxNodes=320;

    const dfs=(pos,startPoolIdx,lockPtr,sum5)=>{
      if(nodes++>maxNodes) return false;
      if(pos===mainSize){
        return lockPtr===reqLockIdx.length && checkCandidateConstraints(chosen,ctx,opts);
      }
      const remSlots=mainSize-pos;
      const remLocks=reqLockIdx.length-lockPtr;
      if(remSlots<remLocks) return false;
      if(decMin){
        let minDecNeed=0;
        for(let g=0;g<6;g++){
          if(decMin[g]!==null&&decCounts[g]<decMin[g]) minDecNeed+=(decMin[g]-decCounts[g]);
        }
        if(minDecNeed>remSlots) return false;
      }
      const maxEndIdx=poolSorted.length-remSlots;
      const lockCapIdx=lockPtr<reqLockIdx.length?reqLockIdx[lockPtr]:maxEndIdx;
      const hi=Math.min(maxEndIdx,lockCapIdx);
      if(startPoolIdx>hi) return false;

      const reqB=fixedBound[pos];
      const validIdxs=[];
      for(let idx=startPoolIdx;idx<=hi;idx++){
        if(reqB!==null&&poolFreq5[idx]!==reqB) continue;
        const g=poolDecs[idx];
        const lim=decLimit[g]!==null?decLimit[g]:(isStrict?0:null);
        if(lim!==null&&decCounts[g]>=lim) continue;
        if(sum5kBounds&&sum5+poolFreq5[idx]>sum5kBounds.max) continue;
        validIdxs.push(idx);
      }
      if(validIdxs.length===0) return false;

      const order=[];
      const poolCopy=validIdxs.slice();
      while(poolCopy.length>0){
        let pickedIdx;
        if(isCvn){
          let tot=0; for(let i=0;i<poolCopy.length;i++) tot+=(scoreMap[poolSorted[poolCopy[i]]]||0.1);
          let r=seededRandom()*tot, sel=0;
          for(let i=0;i<poolCopy.length;i++){ r-=(scoreMap[poolSorted[poolCopy[i]]]||0.1); if(r<=0){ sel=i; break; } }
          pickedIdx=poolCopy.splice(sel,1)[0];
        } else {
          pickedIdx=poolCopy.splice(Math.floor(seededRandom()*poolCopy.length),1)[0];
        }
        order.push(pickedIdx);
      }

      for(let k=0;k<order.length;k++){
        const idx=order[k];
        const g=poolDecs[idx];
        chosen[pos]=poolSorted[idx];
        decCounts[g]++;
        const nextLockPtr=(lockPtr<reqLockIdx.length&&idx===reqLockIdx[lockPtr])?lockPtr+1:lockPtr;
        if(dfs(pos+1,idx+1,nextLockPtr,sum5+poolFreq5[idx])) return true;
        decCounts[g]--;
        if(nodes>maxNodes) return false;
      }
      return false;
    };
    if(dfs(0,0,0,0)) return chosen;
  }
  return null;
}

function trySolve(ctx,algo,activeLocks,basePool,maxAttempts,opts){
  const { mainSize, numScores, conv30Map }=ctx;
  const { crc:optCrc, hasRange:optHasRange, isStrict:optIsStrict, rangeCons, boundNeed, convFreqBounds, needCoverageBoost, coveredSoFar, existing }=opts;
  let crc=optCrc, hasRange=optHasRange, isStrict=optIsStrict;
  if(!crc){
    const nr=normalizeRangeCons(rangeCons,mainSize);
    crc=nr.crc; hasRange=nr.hasRange; isStrict=nr.isStrict;
  }
  let compatPats=null;
  if(convFreqBounds&&convFreqBounds.min>=1){
    const patCache=ctx._compatPatCache||(ctx._compatPatCache=new Map());
    const pk=`${convFreqBounds.min}|${convFreqBounds.max}|${activeLocks.join(',')}|${crc.join(',')}|${mainSize}`;
    if(patCache.has(pk)) compatPats=patCache.get(pk);
    else{
      compatPats=getCompatiblePatterns30(conv30Map,convFreqBounds,activeLocks,crc,mainSize);
      if(patCache.size>=48) patCache.delete(patCache.keys().next().value);
      patCache.set(pk,compatPats);
    }
  }
  if(compatPats!==null&&compatPats.length===0) return null;
  if(compatPats!==null&&compatPats.length>0){
    const poolDecCap=[0,0,0,0,0,0];
    for(let i=0;i<basePool.length;i++){
      const v=parseInt(basePool[i],10);
      poolDecCap[Math.min((v/10)|0,5)]++;
    }
    const feasiblePats=compatPats.filter(pat=>pat.every((cnt,g)=>poolDecCap[g]>=cnt));
    if(feasiblePats.length>0) compatPats=feasiblePats;
    else return null;
  }

  const isCvn=isCvnAlgo(algo);
  const lockSig=activeLocks.join(',');
  const existingLen=existing?existing.length:-1;
  let prep=opts._prep;
  if(!prep||prep.pool!==basePool||prep.lockSig!==lockSig||prep.existingLen!==existingLen){
    const lockSet=new Set(activeLocks);
    const nonLockedPool=basePool.filter(x=>!lockSet.has(x));
    const lockedCounts=[0,0,0,0,0,0];
    for(let i=0;i<activeLocks.length;i++){
      const v=parseInt(activeLocks[i],10);
      lockedCounts[Math.min((v/10)|0,5)]++;
    }
    const nonLockedByDec=[[],[],[],[],[],[]];
    for(let i=0;i<nonLockedPool.length;i++){
      const ns=nonLockedPool[i], g=Math.min((parseInt(ns,10)/10)|0,5);
      nonLockedByDec[g].push(ns);
    }
    const scoreMap={};
    if(isCvn){
      const usageCount={};
      if(existing) for(let i=0;i<existing.length;i++){ const m=existing[i]?.main; if(m) for(let j=0;j<m.length;j++) usageCount[m[j]]=(usageCount[m[j]]||0)+1; }
      const divPen=(opts.effWeights||W()).global.diversityPenalty??0.55;
      for(let i=0;i<basePool.length;i++){
        const num=basePool[i], used=usageCount[num]||0;
        let s=Math.max(0.01,(numScores[num]||0.1)*Math.pow(1-divPen,used));
        if(needCoverageBoost&&coveredSoFar&&!coveredSoFar.has(num)) s*=1.45;
        if(opts.poleMap){
          const p=opts.poleMap[num];
          if(p==='cold'||p==='hot') s=Math.max(s,0.42*Math.pow(1-divPen,used));
        }
        scoreMap[num]=s;
      }
    }
    prep={pool:basePool,lockSig,existingLen,lockSet,nonLockedPool,lockedCounts,nonLockedByDec,scoreMap};
    opts._prep=prep;
  }
  const {nonLockedPool,lockedCounts,nonLockedByDec,scoreMap}=prep;

  const hasBound=(boundNeed&&boundNeed.length>0);
  if(hasBound||(hasRange&&crc.some(v=>v===0))){
    const posSolved=trySolvePositional(ctx,algo,activeLocks,basePool,maxAttempts,opts,crc,hasRange,isStrict,compatPats,scoreMap);
    if(posSolved) return posSolved;
    if(hasBound) return null;
  }

  const pickFrom=(arr)=>{
    if(isCvn) return pickWeighted(arr,scoreMap);
    return arr[Math.floor(seededRandom()*arr.length)];
  };

  for(let attempt=0;attempt<maxAttempts;attempt++){
    const candidate=activeLocks.slice();
    const usedSet=new Set(activeLocks);
    const decCounts=lockedCounts.slice();
    const targetDecCounts=compatPats&&compatPats.length>0?compatPats[Math.floor(seededRandom()*compatPats.length)]:null;

    if(targetDecCounts){
      for(let g=0;g<6;g++){
        const need=targetDecCounts[g]-lockedCounts[g]; if(need<=0) continue;
        const sub=nonLockedByDec[g].slice();
        for(let k=0;k<need&&sub.length>0;k++){
          const pick=pickFrom(sub);
          candidate.push(pick); usedSet.add(pick); decCounts[g]++;
          const rmIdx=sub.indexOf(pick); if(rmIdx>-1) sub.splice(rmIdx,1);
        }
      }
    } else if(hasRange){
      for(let g=0;g<6;g++){
        const req=crc[g];
        if(req===null||req<=0) continue;
        const need=req-lockedCounts[g]; if(need<=0) continue;
        const sub=nonLockedByDec[g].slice();
        for(let k=0;k<need&&sub.length>0;k++){
          const pick=pickFrom(sub);
          candidate.push(pick); usedSet.add(pick); decCounts[g]++;
          const rmIdx=sub.indexOf(pick); if(rmIdx>-1) sub.splice(rmIdx,1);
        }
      }
    }
    if(candidate.length<mainSize){
      let avail=nonLockedPool.filter(x=>{
        if(usedSet.has(x)) return false;
        if(!hasRange) return true;
        const g=Math.min((parseInt(x,10)/10)|0,5);
        const req=crc[g]!==null?crc[g]:(isStrict?0:null);
        return req===null||decCounts[g]<req;
      });
      let safeAttempts=0;
      while(candidate.length<mainSize&&avail.length>0&&safeAttempts<800){
        safeAttempts++;
        const pick=pickFrom(avail);
        candidate.push(pick);
        const pg=Math.min((parseInt(pick,10)/10)|0,5);
        decCounts[pg]++;
        const req=hasRange?(crc[pg]!==null?crc[pg]:(isStrict?0:null)):null;
        if(req!==null&&decCounts[pg]>=req){
          let w=0;
          for(let q=0;q<avail.length;q++){
            const x=avail[q];
            if(x!==pick&&Math.min((parseInt(x,10)/10)|0,5)!==pg) avail[w++]=x;
          }
          avail.length=w;
        } else {
          const rmIdx=avail.indexOf(pick); if(rmIdx>-1) avail.splice(rmIdx,1);
        }
      }
    }
    if(candidate.length<mainSize) continue;
    candidate.sort((a,b)=>parseInt(a,10)-parseInt(b,10));
    let hasDup=false; for(let i=1;i<candidate.length;i++){ if(candidate[i]===candidate[i-1]){ hasDup=true; break; } }
    if(hasDup) continue;
    if(!checkCandidateConstraints(candidate,ctx,opts)) continue;
    return candidate;
  }
  return null;
}

function isPoolFeasibleForConstraints(poolArr,mainSize,crc,hasRange,isStrict,boundCons,freq5Map,convFreqBounds,conv30Map,uniqueLocks,sum5kBounds=null){
  if(!poolArr||poolArr.length<mainSize) return false;
  const poolDecCap=[0,0,0,0,0,0], lockDec=[0,0,0,0,0,0], poolFreqHave=[0,0,0,0,0,0];
  const allowedPool=[];
  for(let i=0;i<poolArr.length;i++){
    const v=parseInt(poolArr[i],10), g=Math.min((v/10)|0,5);
    const req=hasRange?(crc[g]!==null?crc[g]:(isStrict?0:null)):null;
    if(req===0) continue;
    allowedPool.push(poolArr[i]);
    poolDecCap[g]++;
    const f=freq5Map[poolArr[i]]||0;
    if(f>=0&&f<=5) poolFreqHave[f]++; else poolFreqHave[f]=(poolFreqHave[f]||0)+1;
  }
  if(allowedPool.length<mainSize) return false;
  for(let i=0;i<uniqueLocks.length;i++){
    const v=parseInt(uniqueLocks[i],10), g=Math.min((v/10)|0,5);
    lockDec[g]++;
  }
  if(hasRange){
    let fixedSum=0;
    for(let g=0;g<6;g++){
      const req=crc[g]!==null?crc[g]:(isStrict?0:null);
      if(req!==null){
        if(poolDecCap[g]<req) return false;
        if(lockDec[g]>req) return false;
        fixedSum+=req;
      } else {
        fixedSum+=lockDec[g];
      }
    }
    if(fixedSum>mainSize) return false;
  }
  if(Array.isArray(boundCons)&&boundCons.some(b=>b!==null&&b!==undefined&&b!==''&&!isNaN(b))){
    const needCounts={};
    for(let i=0;i<mainSize;i++){
      const b=boundCons[i];
      if(b!==null&&b!==undefined&&b!==''&&!isNaN(b)){
        const r=parseInt(b,10);
        needCounts[r]=(needCounts[r]||0)+1;
      }
    }
    for(const k of Object.keys(needCounts)){
      if((poolFreqHave[k]||0)<needCounts[k]) return false;
    }
    const poolSorted=allowedPool.slice().sort((a,b)=>parseInt(a,10)-parseInt(b,10));
    const reqLocks=uniqueLocks.slice().sort((a,b)=>parseInt(a,10)-parseInt(b,10));
    const pIdx=new Map(); poolSorted.forEach((n,idx)=>pIdx.set(n,idx));
    const reqIdx=reqLocks.map(n=>pIdx.has(n)?pIdx.get(n):-1);
    if(reqIdx.some(x=>x<0)) return false;
    const matchExists=(pos,startIdx,lPtr)=>{
      if(pos===mainSize) return lPtr===reqIdx.length;
      const rem=mainSize-pos;
      if(rem<reqIdx.length-lPtr) return false;
      const maxHi=Math.min(poolSorted.length-rem,lPtr<reqIdx.length?reqIdx[lPtr]:poolSorted.length-rem);
      const b=boundCons[pos], reqB=(b!==null&&b!==undefined&&b!==''&&!isNaN(b))?parseInt(b,10):null;
      for(let idx=startIdx;idx<=maxHi;idx++){
        if(reqB!==null&&(freq5Map[poolSorted[idx]]||0)!==reqB) continue;
        const nlp=(lPtr<reqIdx.length&&idx===reqIdx[lPtr])?lPtr+1:lPtr;
        if(matchExists(pos+1,idx+1,nlp)) return true;
      }
      return false;
    };
    if(!matchExists(0,0,0)) return false;
  }
  if(sum5kBounds){
    const freqs=allowedPool.map(n=>freq5Map[n]||0).sort((a,b)=>a-b);
    let minS=0, maxS=0;
    for(let i=0;i<mainSize;i++){ minS+=freqs[i]; maxS+=freqs[freqs.length-1-i]; }
    if(minS>sum5kBounds.max||maxS<sum5kBounds.min) return false;
  }
  if(convFreqBounds&&convFreqBounds.min>=1){
    const pats=getCompatiblePatterns30(conv30Map,convFreqBounds,uniqueLocks,crc,mainSize);
    if(!pats||!pats.some(pat=>pat.every((cnt,g)=>poolDecCap[g]>=cnt))) return false;
  }
  return true;
}
function combCountSmall(n,k){
  if(k<0||k>n) return 0;
  let r=1; for(let i=1;i<=k;i++) r=r*(n-k+i)/i;
  return Math.round(r);
}
function localSearch2Opt(ticket,ctx,maxIterations,activeLocks,opts){
  let best=ticket.slice();
  const lockSet=new Set(activeLocks||[]);
  const candOrder=ctx.sortedCandPool||Array.from({length:ctx.maxRange},(_,j)=>PAD2[j+1]);
  const candScores=ctx.effScores||ctx.numScores;
  const hasRange=opts.hasRange&&opts.crc, isStrict=opts.isStrict, crc=opts.crc;
  let improved=true, iter=0;
  while(improved&&iter<maxIterations){
    improved=false; iter++;
    const bestDec=hasRange?[0,0,0,0,0,0]:null;
    if(bestDec) for(let k=0;k<best.length;k++) bestDec[Math.min((parseInt(best[k],10)/10)|0,5)]++;
    for(let i=0;i<best.length;i++){
      const curNum=best[i];
      if(lockSet.has(curNum)) continue;
      const curNumScore=candScores[curNum]||0;
      const curDec=hasRange?Math.min((parseInt(curNum,10)/10)|0,5):0;
      const candBase=best.slice();
      for(let j=0;j<candOrder.length;j++){
        const candNum=candOrder[j];
        const candNumScore=candScores[candNum]||0;
        if(candNumScore<=curNumScore+1e-6) break;
        if(best.includes(candNum)) continue;
        if(hasRange){
          const newDec=Math.min((parseInt(candNum,10)/10)|0,5);
          const req=crc[newDec]!==null?crc[newDec]:(isStrict?0:null);
          if(newDec!==curDec&&req!==null&&bestDec[newDec]>=req) continue;
        }
        candBase[i]=candNum;
        const candidate=candBase.slice().sort((a,b)=>parseInt(a,10)-parseInt(b,10));
        if(!checkCandidateConstraints(candidate,ctx,opts)) continue;
        best=candidate;
        improved=true;
        break;
      }
      if(improved) break;
    }
  }
  return best;
}

function solvePredictions(ctx,algo,locks,rangeCons,boundCons,existing,basePool,extraOpts={}){
  const effW=extraOpts.effWeights||W(), gameType=extraOpts.gameType||CVN.currentType;
  const hardConvSum=!!extraOpts.hardConvSum;
  const mainSize=ctx.mainSize, gCfg=effW.global, isCvn=isCvnAlgo(algo);
  const specSep=!!CVN.GAMES[gameType]?.specSeparate;
  const lim=extraOpts.overrideLimits||null;
  const effBestOfN=lim?(lim.bestOfN??6):(gCfg.bestOfN??32);
  const effBestAtt=lim?(lim.bestOfNAttempts??25):(gCfg.bestOfNAttempts??80);
  const effMaxAtt=lim?(lim.maxAttempts??250):(gCfg.maxAttempts??1500);
  const eff2OptIter=lim?(lim.twoOptIterations??15):(gCfg.twoOptIterations??40);

  let uniqueLocks=[...new Set((locks||[]).filter(l=>l&&l!==''))];
  if(uniqueLocks.length>mainSize) uniqueLocks=uniqueLocks.slice(0,mainSize);
  const lockSetAll=new Set(uniqueLocks);
  const acceptRecent=gCfg.acceptLastDraw!==false;
  const recentSet=(!acceptRecent&&extraOpts.recentMainSet&&extraOpts.recentMainSet.size>0)?extraOpts.recentMainSet:null;
  const baseFullPool=Array.from({length:ctx.maxRange},(_,i)=>PAD2[i+1]);
  const fullPoolFiltered=recentSet?baseFullPool.filter(x=>lockSetAll.has(x)||!recentSet.has(x)):baseFullPool;
  const fullPool=(fullPoolFiltered.length>=mainSize)?fullPoolFiltered:baseFullPool;

  let poolSet=new Set(basePool||[]); uniqueLocks.forEach(l=>poolSet.add(l));
  if(recentSet){
    const pr=[...poolSet].filter(x=>lockSetAll.has(x)||!recentSet.has(x));
    if(pr.length>=mainSize) poolSet=new Set(pr);
  }
  const useRestrictedPool=(isCvn&&basePool&&basePool.length>0&&poolSet.size>=mainSize);
  const pool=useRestrictedPool?[...poolSet].filter(x=>{ const n=parseInt(x,10); return n>=1&&n<=ctx.maxRange; }):fullPool;
  ctx.allowedPoolSet=useRestrictedPool?new Set(pool):null;

  const delGame=extraOpts.ignoreDeletedHistory?'__none__':gameType;
  const forbiddenSigs=getForbiddenSignatureSet(existing,delGame,true);
  const existingSets=[];
  if(existing) for(let i=0;i<existing.length;i++){ if(existing[i]?.main) existingSets.push(new Set(existing[i].main)); }

  /* Chặn dồn top: mỗi số chỉ được xuất hiện tối đa topCap dãy trong toàn bộ bộ vé.
     0 = tắt (mặc định). Bỏ qua hàng đang được tạo lại (topCapIgnoreIndex) để Tạo lại không bị chính dãy cũ chặn. */
  const topCap=Math.max(0,Math.min(mainSize,parseInt(extraOpts.topCap,10)||0));
  const capCounts={};
  if(topCap>0){
    const skipIdx=Number.isInteger(extraOpts.topCapIgnoreIndex)?extraOpts.topCapIgnoreIndex:-1;
    (existing||[]).forEach((t,ti)=>{ if(ti===skipIdx||!t||!t.main) return; for(let j=0;j<t.main.length;j++){ const k=t.main[j]; capCounts[k]=(capCounts[k]||0)+1; } });
  }

  const { crc, hasRange, isStrict }=normalizeRangeCons(rangeCons,mainSize);
  const boundNeed=(boundCons||[]).filter(b=>b!==null&&b!==undefined&&b!==''&&!isNaN(b)).map(b=>parseInt(b,10));
  const hasBound=boundNeed.length>0;

  const covTarget=Number(gCfg.coverageTarget)||0;
  const coveredSoFar=new Set(); (existing||[]).forEach(t=>{ if(t&&t.main) t.main.forEach(n=>coveredSoFar.add(n)); });
  const currentCovRatio=pool.length>0?(coveredSoFar.size/pool.length):1;
  const needCoverageBoost=isCvn&&(existing||[]).filter(Boolean).length>0&&currentCovRatio<covTarget;

  const usageCount={};
  if(existing) for(let i=0;i<existing.length;i++){ const m=existing[i]?.main; if(m) for(let j=0;j<m.length;j++) usageCount[m[j]]=(usageCount[m[j]]||0)+1; }
  const divPen=gCfg.diversityPenalty??0.55;
  const allowSkew=gCfg.allowSkew===true;
  /* Lệch số: luân phiên hướng lớn (+) / nhỏ (-) theo số dãy đã có để bộ vé đa dạng cấu trúc */
  const skewDir=allowSkew?((((existing||[]).filter(Boolean).length)%2===0)?1:-1):0;
  let scoreMax=0;
  for(let i=1;i<=ctx.maxRange;i++) scoreMax=Math.max(scoreMax,ctx.numScores[PAD2[i]]||0);
  const scoreMid=(ctx.maxRange+1)/2;
  const effScores={};
  for(let i=1;i<=ctx.maxRange;i++){
    const k=PAD2[i], used=usageCount[k]||0, n=parseInt(k,10);
    let s=(ctx.numScores[k]||0)*Math.pow(1-divPen,used);
    if(needCoverageBoost&&!coveredSoFar.has(k)) s*=1.25;
    if(skewDir&&scoreMax>0) s=Math.max(0.01,s+skewDir*scoreMax*0.55*((n-scoreMid)/scoreMid));
    effScores[k]=s;
  }
  ctx.effScores=effScores;
  ctx.sortedCandPool=(ctx.allowedPoolSet?[...ctx.allowedPoolSet]:fullPool).sort((a,b)=>((effScores[b]||0)-(effScores[a]||0))||(parseInt(a,10)-parseInt(b,10)));

  const poleMap=(extraOpts.presetTag==='blend'&&extraOpts.poleMap)?extraOpts.poleMap:null;
  const countPoles=arr=>{
    if(!poleMap) return 0;
    const s=new Set();
    for(let i=0;i<arr.length;i++){ const p=poleMap[arr[i]]; if(p) s.add(p); }
    return s.size;
  };

  const baseOpts={
    effWeights:effW,
    rangeCons,
    crc, hasRange, isStrict,
    boundCons,
    boundNeed,
    convFreqBounds:extraOpts.convFreqBounds??null,
    sum5kBounds:extraOpts.sum5kBounds??null,
    ticketSumBounds:isCvn?(extraOpts.ticketSumBounds??null):null,
    maxSameParity:isCvn?(allowSkew?0:(gCfg.maxSameParity??4)):0,
    maxSameTail:isCvn?(gCfg.maxSameTail??3):0,
    allowConsecutive:gCfg.allowConsecutive!==false,
    allowSameTail:gCfg.allowSameTail!==false,
    maxSameDecade:isCvn?(allowSkew?0:(gCfg.maxSameDecade??3)):0,
    maxOverlap:isCvn?(gCfg.maxOverlap??2):null,
    topCap, capCounts,
    forbiddenSigs,
    existing,
    existingSets,
    _existingCoveredByForbidden:true,
    needCoverageBoost,
    coveredSoFar,
    poleMap
  };

  if(!isCvn){
    if(isPoolFeasibleForConstraints(fullPool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,baseOpts.convFreqBounds,ctx.conv30Map,uniqueLocks,baseOpts.sum5kBounds)){
      let r=trySolve(ctx,'algo4',uniqueLocks,fullPool,gCfg.maxAttempts||1500,baseOpts);
      if(r) return { set:r, tier:'best-of-N' };
    }
    if(!hardConvSum&&(baseOpts.convFreqBounds||baseOpts.sum5kBounds)){
      const o2={ ...baseOpts, convFreqBounds:null, sum5kBounds:null };
      if(isPoolFeasibleForConstraints(fullPool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,null,ctx.conv30Map,uniqueLocks,null)){
        const r=trySolve(ctx,'algo4',uniqueLocks,fullPool,400,o2);
        if(r) return { set:r, tier:'no-bound' };
      }
    }
    if(hasBound&&!hardConvSum){
      const o3={ ...baseOpts, boundCons:boundCons.map(()=>null), boundNeed:[], convFreqBounds:null, sum5kBounds:null };
      const r=trySolve(ctx,'algo4',uniqueLocks,fullPool,300,o3);
      if(r) return { set:r, tier:'no-bound' };
    }
    if((hasBound||hasRange)&&!hardConvSum){
      const o4={ ...baseOpts, rangeCons:[], crc:[null,null,null,null,null,null], hasRange:false, isStrict:false, boundCons:[], boundNeed:[], convFreqBounds:null, sum5kBounds:null };
      const r=trySolve(ctx,'algo4',uniqueLocks,fullPool,200,o4);
      if(r) return { set:r, tier:'locks-only' };
    }
  } else {
    const poolFeasible=isPoolFeasibleForConstraints(pool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,baseOpts.convFreqBounds,ctx.conv30Map,uniqueLocks,baseOpts.sum5kBounds);
    const smallSpecPool=specSep&&useRestrictedPool&&pool.length<=mainSize+3&&((existing||[]).filter(Boolean).length>=combCountSmall(pool.length,mainSize));
    if(poolFeasible){
      let bestTicket=null, bestScore=-1;
      const evalScore=arr=>{
        let s=0;
        for(let i=0;i<arr.length;i++){
          const num=arr[i];
          s+=ctx.effScores[num]??ctx.numScores[num]??0;
        }
        if(poleMap) s+=1.8*countPoles(arr);
        return s;
      };
      for(let n=0;n<effBestOfN;n++){
        const r=trySolve(ctx,algo,uniqueLocks,pool,effBestAtt,baseOpts);
        if(r){
          let bestCand=r, sc=evalScore(r);
          if(gCfg.twoOptEnable){
            const r2=localSearch2Opt(r,ctx,eff2OptIter,uniqueLocks,baseOpts);
            if(!forbiddenSigs.has(r2.join(','))&&(!poleMap||countPoles(r2)>=countPoles(r))){ bestCand=r2; sc=evalScore(r2); }
          }
          /* Chấm điểm có dao động nhỏ (±1%) để các dãy gần bằng điểm không phải lúc nào cũng
             chọn đúng một dãy tất định — bấm Tạo lại sẽ ra bộ khác thay vì lặp y hệt. */
          const rankSc=sc*(0.99+seededRandom()*0.02);
          if(rankSc>bestScore&&!forbiddenSigs.has(bestCand.join(','))){ bestScore=rankSc; bestTicket=bestCand; }
        }
      }
      if(bestTicket) return { set:bestTicket, tier:'best-of-N' };

      let r=trySolve(ctx,algo,uniqueLocks,pool,effMaxAtt,baseOpts);
      if(r) return { set:r, tier:'full-fallback' };
      if(useRestrictedPool&&baseOpts.maxOverlap!==null){
        for(let step=1;step<=2;step++){
          const relaxedOv=Math.min(mainSize-1,baseOpts.maxOverlap+step);
          if(relaxedOv>baseOpts.maxOverlap){
            r=trySolve(ctx,algo,uniqueLocks,pool,350,{ ...baseOpts, maxOverlap:relaxedOv });
            if(r) return { set:r, tier:'relaxed-overlap' };
          }
        }
      }
      if(smallSpecPool){
        const dupOpts={ ...baseOpts, forbiddenSigs:getForbiddenSignatureSet(existing,delGame,false), _existingCoveredByForbidden:true, maxOverlap:mainSize };
        r=trySolve(ctx,algo,uniqueLocks,pool,220,dupOpts);
        if(r) return { set:r, tier:'relaxed-overlap' };
      }
    }
    if(useRestrictedPool){
      ctx.allowedPoolSet=null;
      ctx.sortedCandPool=fullPool.slice().sort((a,b)=>((effScores[b]||0)-(effScores[a]||0))||(parseInt(a,10)-parseInt(b,10)));
      if(isPoolFeasibleForConstraints(fullPool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,baseOpts.convFreqBounds,ctx.conv30Map,uniqueLocks,baseOpts.sum5kBounds)){
        const r=trySolve(ctx,algo,uniqueLocks,fullPool,500,baseOpts);
        if(r) return { set:r, tier:'full-fallback' };
      }
    }
    if(!hardConvSum&&isPoolFeasibleForConstraints(fullPool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,null,ctx.conv30Map,uniqueLocks,null)){
      const r=trySolve(ctx,algo,uniqueLocks,fullPool,350,{ ...baseOpts, convFreqBounds:null, sum5kBounds:null, ticketSumBounds:null });
      if(r) return { set:r, tier:'no-bound' };
    }
    if((hasBound||hasRange)&&!hardConvSum){
      const r=trySolve(ctx,algo,uniqueLocks,fullPool,200,{ ...baseOpts, rangeCons:[], crc:[null,null,null,null,null,null], hasRange:false, isStrict:false, boundCons:[], boundNeed:[], convFreqBounds:null, sum5kBounds:null, ticketSumBounds:null, maxOverlap:null });
      if(r) return { set:r, tier:'locks-only' };
    }
  }

  if(hardConvSum) return { set:null, tier:'none' };

  let fallbackSet=null;
  for(let guard=0;guard<60;guard++){
    const remainingAll=fullPool.filter(x=>!uniqueLocks.includes(x));
    const remaining=topCap>0?remainingAll.filter(x=>(capCounts[x]||0)<topCap):remainingAll;
    const source=remaining.length>=mainSize-uniqueLocks.length?remaining:remainingAll;
    const final=[...uniqueLocks], rem=source.slice();
    while(final.length<mainSize&&rem.length>0){ const idx=Math.floor(seededRandom()*rem.length); final.push(rem[idx]); rem.splice(idx,1); }
    for(let j=1;j<=ctx.maxRange&&final.length<mainSize;j++){ const n=PAD2[j]; if(!final.includes(n)) final.push(n); }
    final.sort((a,b)=>parseInt(a,10)-parseInt(b,10));
    fallbackSet=final; if(!forbiddenSigs.has(final.join(','))) break;
  }
  return { set:fallbackSet, tier:'random-fallback' };
}

/* ═══ 3.5 — CONTEXT & PREDICT ═══ */
function getActiveTicketLines(){
  const raw=parseInt(document.getElementById('predictLinesSelect')?.value||CVN.tabStates[CVN.currentType]?.lines||'6',10);
  return Utils.clamp(Number.isFinite(raw)?raw:6,1,6);
}
function getRenderTicketLines(){
  const st=CVN.tabStates[CVN.currentType];
  const raw=parseInt(st?.activeLines||st?.lines||document.getElementById('predictLinesSelect')?.value||'6',10);
  return Utils.clamp(Number.isFinite(raw)?raw:6,1,6);
}
function getPredictConfigSignature(ctx){
  const { algo, locks, rangeCons, boundCons, specLock, selectedSpec, basePool, extraOpts }=ctx;
  const rows=CVN.online[CVN.currentType]||[], top=rows[0], fbt=CVN.feasible[CVN.currentType];
  const period=parseInt(document.getElementById('feasiblePeriodSelect')?.value,10)||100;
  const ew=extraOpts?.effWeights;
  return JSON.stringify({
    t:CVN.currentType, a:algo, ln:getActiveTicketLines(), l:locks, rc:rangeCons, bc:boundCons, sl:specLock,
    ss:selectedSpec, bp:basePool, cf:extraOpts.convFreqBounds, s5:extraOpts.sum5kBounds,
    ts:extraOpts.ticketSumBounds, wv:CVN._weightsVer||1, dv:CVN._dataVer||1, tc:extraOpts.topCap||0,
    ald:ew?.global?.acceptLastDraw!==false, fm:getEnabledFeatureMask(ew).join(''),
    per:period, fp:fbt?.presetTag||'', top:(top?.date||'')+'|'+(top?.main||[]).join(','),
    dl:(CVN.deletedHistory[CVN.currentType]||[]).length
  });
}
function buildPredictionContext(){
  const type=CVN.currentType, cfg=CVN.GAMES[type], rows=CVN.online[type]||[];
  const algo=document.getElementById('algoSelect').value;
  const isCvn=isCvnAlgo(algo), resolvedPreset=resolveWeightsForTag(algo);
  const effWeights=resolvedPreset.weights, presetTag=resolvedPreset.tag;
  const locks=[]; document.querySelectorAll('.lock-main-val').forEach(inp=>{ const v=inp.value.trim(); if(v!==''){ const n=parseInt(v,10); if(n>=1&&n<=cfg.max) locks.push(pad2(n)); } });
  const rangeCons=[...document.querySelectorAll('.lock-range-val')].map(i=>{
    const v=i.value.trim();
    if(v==='') return null;
    const n=parseInt(v,10);
    return (Number.isFinite(n)&&n>=0)?n:null;
  });
  const boundCons=[...document.querySelectorAll('.lock-bound-val')].map(i=>i.value.trim()===''?null:parseInt(i.value.trim(),10));
  let specLock='';
  if(cfg.hasSpec&&cfg.specSeparate){ const inp=document.querySelector('.lock-spec-val'); if(inp&&inp.value.trim()!==''){ const v=parseInt(inp.value.trim(),10); if(v>=1&&v<=cfg.specMax) specLock=pad2(v); } }

  const rawConv30=(document.getElementById('convFreq30LockInput')?.value||'').trim().toLowerCase();
  const rawSum5k=(document.getElementById('sumBound5KLockInput')?.value||'').trim();
  const gCfg=effWeights.global;

  let convFreqBounds=parseConv30Range(rawConv30);
  if(!convFreqBounds&&isCvn) convFreqBounds=normalizeConv30Range(gCfg.convFreq30Target?.[type]);

  let sum5kBounds=parseSum5KExpr(rawSum5k);
  if(!sum5kBounds&&isCvn&&gCfg.sumBound5K?.[type]){
    const sb=gCfg.sumBound5K[type];
    if(Number.isFinite(sb.min)&&Number.isFinite(sb.max)) sum5kBounds={ min:sb.min, max:sb.max };
  }
  const hardConvSum=!!(rawConv30||rawSum5k);
  const ticketSumBounds=(isCvn&&gCfg.ticketSum?.[type])?gCfg.ticketSum[type]:null;

  const rowsForMain=getRowsForPool(rows,'main',type);
  /* QĐ 30K tính trên hàng chục của 6 số chính. Số ĐB Power chỉ tham khảo trên biểu đồ và được
     cộng vào tần suất 5K/đặc trưng qua rowsForMain — không thuộc mẫu QĐ. Nếu dựng mẫu từ
     rowsForMain (7 chục) thì mẫu vé 6 chục không bao giờ khớp → khoá QĐ30K luôn trượt. */
  const conv30Map=buildConv30FreqMap(rows);
  const freq5Map=computeFreq5Map(rowsForMain,cfg.max,'main',type);
  const recentMainSet=getRecentDrawSet(rowsForMain,cfg.max,'main',type);
  const recentSpecSet=(cfg.hasSpec&&cfg.specSeparate)?getRecentDrawSet(rows,cfg.specMax,'spec',type):null;

  let basePool=[], effectiveLocks=[...locks];
  const numScores={};
  let specScores={}, poleMap=null;

  if(isCvn){
    const fbt=CVN.feasible[type];
    const period=parseInt(document.getElementById('feasiblePeriodSelect')?.value,10)||100;
    const targetTag=presetTag||'';
    const curWVer=CVN._weightsVer||1, curDVer=CVN._dataVer||1;
    const sigMain=filterWeightsSignature(effWeights,type,'main');
    const sigSpec=(cfg.hasSpec&&cfg.specSeparate)?filterWeightsSignature(effWeights,type,'spec'):'';
    const canReuseFbt=Boolean(
      fbt && fbt.presetTag===targetTag &&
      fbt.weightsVer===curWVer &&
      fbt.dataVer===curDVer &&
      fbt.mainSig===sigMain &&
      fbt.scannedPeriod===Math.min(period,rows.length) &&
      fbt.calculatedMain?.length>0 && fbt.scores && Object.keys(fbt.scores).length>0
    );
    let filterRes=null;
    if(canReuseFbt){
      filterRes={ calculatedNums:fbt.calculatedMain, scores:fbt.scores, poleMap:fbt.poleMap||null, details:fbt.details||{} };
    } else {
      filterRes=runFourLayerFilter(rowsForMain.slice(0,period),cfg.max,'main',type,effWeights,targetTag);
    }
    poleMap=filterRes.poleMap||null;
    if(!poleMap&&filterRes.details){
      poleMap={};
      Object.keys(filterRes.details).forEach(k=>{ poleMap[k]=filterRes.details[k].pole||_poleFromRegime(filterRes.details[k].regime); });
    }
    for(let i=1;i<=cfg.max;i++){ const k=pad2(i); numScores[k]=filterRes.scores[k]??0.1; }
    const selectedMain=(fbt?.selectedMain||[]).slice(), selectedSpec=(fbt?.selectedSpec||[]).slice();
    if(selectedMain.length>=cfg.size) basePool=[...selectedMain];
    else if(selectedMain.length>0){
      const { crc:normCrc, hasRange:hasRc, isStrict:strictRc }=normalizeRangeCons(rangeCons,cfg.size);
      const curDec=[0,0,0,0,0,0];
      effectiveLocks.forEach(s=>{ curDec[Math.min((parseInt(s,10)/10)|0,5)]++; });
      selectedMain.forEach(s=>{
        if(effectiveLocks.includes(s)||effectiveLocks.length>=cfg.size) return;
        const g=Math.min((parseInt(s,10)/10)|0,5);
        const req=hasRc?(normCrc[g]!==null?normCrc[g]:(strictRc?0:null)):null;
        if(req!==null&&curDec[g]>=req) return;
        effectiveLocks.push(s); curDec[g]++;
      });
    }
    else if(filterRes.calculatedNums?.length>=cfg.size) basePool=[...filterRes.calculatedNums];

    if(cfg.hasSpec&&cfg.specSeparate){
      if(canReuseFbt&&fbt.specSig===sigSpec&&fbt.specScores&&Object.keys(fbt.specScores).length>0) specScores=fbt.specScores;
      else specScores=runFourLayerFilter(rows.slice(0,period),cfg.specMax,'spec',type,effWeights,targetTag).scores;
    }
    if(effectiveLocks.length>cfg.size) effectiveLocks=effectiveLocks.slice(0,cfg.size);
    var selectedSpecPool=selectedSpec;
  } else {
    for(let i=1;i<=cfg.max;i++) numScores[pad2(i)]=1;
    if(cfg.hasSpec&&cfg.specSeparate){ for(let i=1;i<=cfg.specMax;i++) specScores[pad2(i)]=1; }
    var selectedSpecPool=[];
  }

  const mainCtx={ maxRange:cfg.max, mainSize:cfg.size, numScores, freq5Map, conv30Map };
  const specCtx=(cfg.hasSpec&&cfg.specSeparate)?{ maxRange:cfg.specMax, numScores:specScores }:null;
  const topCap=Math.max(0,Math.min(cfg.size,parseInt(gCfg.topCap,10)||0));
  initRngSeed();
  return {
    cfg, rows, algo, locks, rangeCons, boundCons, specLock,
    selectedSpec:selectedSpecPool, basePool, effectiveLocks, mainCtx, specCtx,
    extraOpts:{ convFreqBounds, sum5kBounds, ticketSumBounds, effWeights, presetTag, poleMap, recentMainSet, recentSpecSet, hardConvSum, topCap }
  };
}

function pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores, mainSig, specCount=null, delFull=null, gameType=CVN.currentType, recentSpecSet=null, acceptLastDraw=null }){
  if(!cfg||!cfg.hasSpec||!cfg.specSeparate) return '';
  if(specLock){
    if(specCount) specCount[specLock]=(specCount[specLock]||0)+1;
    return specLock;
  }
  const deletedSet=delFull||getDeletedFullSignatureSet(gameType);
  const notDeleted=s=>!deletedSet.has(`${mainSig}|${s}`);
  const gw=(typeof W==='function'&&W()?.global)||{};
  const acceptRecent=(acceptLastDraw!==null&&acceptLastDraw!==undefined)?(acceptLastDraw!==false):(gw.acceptLastDraw!==false);
  const notRecent=s=>(acceptRecent||!recentSpecSet||!recentSpecSet.has(s));
  const maxSpecRepeat=gw.maxSpecRepeat||2;
  const baseAllSpec=Array.from({length:cfg.specMax},(_,i)=>PAD2[i+1]);
  const allSpecNoRec=baseAllSpec.filter(notRecent);
  const allSpec=allSpecNoRec.length?allSpecNoRec:baseAllSpec;
  let sNum='';
  if(algo==='algo4'){
    const cand=allSpec.filter(notDeleted);
    const pool=cand.length?cand:allSpec;
    sNum=pool[Math.floor(seededRandom()*pool.length)];
  } else if(Array.isArray(selectedSpec)&&selectedSpec.length>0){
    const selFiltered=selectedSpec.filter(notRecent);
    const selBase=selFiltered.length?selFiltered:selectedSpec;
    const avail=specCount?selBase.filter(s=>(specCount[s]||0)<maxSpecRepeat&&notDeleted(s)):selBase.filter(notDeleted);
    const availSoft=avail.length?avail:selBase.filter(notDeleted);
    const pool=availSoft.length?availSoft:selBase;
    sNum=pool[Math.floor(seededRandom()*pool.length)];
  } else {
    const avail=specCount?allSpec.filter(s=>(specCount[s]||0)<maxSpecRepeat&&notDeleted(s)):allSpec.filter(notDeleted);
    const availSoft=avail.length?avail:allSpec.filter(notDeleted);
    const pool=availSoft.length?availSoft:allSpec;
    sNum=pickWeighted(pool,specScores||{});
  }
  if(specCount&&sNum) specCount[sNum]=(specCount[sNum]||0)+1;
  return sNum;
}
function yieldPredictionFrame(){
  return new Promise(resolve=>{
    // rAF không chạy ở tab nền; timeout dự phòng giữ tiến trình không bị treo
    let done=false;
    const settle=()=>{ if(done) return; done=true; clearTimeout(timer); resolve(); };
    const timer=setTimeout(settle,60);
    if(window.requestAnimationFrame) requestAnimationFrame(()=>setTimeout(settle,0));
    else setTimeout(settle,16);
  });
}
Actions['predict']=async function(btnEl){
  if(CVN._predictionJob) return;
  const trigger=btnEl||document.querySelector('[data-action="predict"]');
  Utils.haptic([18,24,18],trigger);
  const jobGame=CVN.currentType;
  const container=document.getElementById('predictContainer'), rows=CVN.online[jobGame]||[];
  if(rows.length===0){ container.innerHTML=`<div style="font-size:.72rem;color:var(--pink);text-align:center;padding:8px">Chưa có dữ liệu đài ${jobGame.toUpperCase()}</div>`; return; }
  const job={ cancelled:false, game:jobGame }; CVN._predictionJob=job;
  const splitTrigger=document.querySelector('[data-action="split-presets"]');
  if(trigger) trigger.disabled=true;
  if(splitTrigger) splitTrigger.disabled=true;
  container.innerHTML='<div class="prediction-progress"><span id="predictionProgressText">Chuẩn bị bộ lọc…</span><div class="prediction-progress-track"><div class="prediction-progress-fill" id="predictionProgressFill"></div></div><button type="button" class="prediction-cancel" data-action="cancel-predict">Dừng</button></div>';
  await yieldPredictionFrame();
  const tierCounts={ 'best-of-N':0, 'full-fallback':0, 'no-bound':0, 'locks-only':0, 'random-fallback':0, 'relaxed-overlap':0 }, labels=['A','B','C','D','E','F'];
  let completed=0, totalRows=0, wasCancelled=false;
  try{
    if(job.cancelled||CVN.currentType!==jobGame) return;
    const ctx=buildPredictionContext(), { cfg, algo, rangeCons, boundCons, specLock, selectedSpec, basePool, effectiveLocks, mainCtx, specCtx, extraOpts }=ctx;
    const tickets=parseInt(document.getElementById('predictSizeSelect').value,10)||1;
    const lpt=getActiveTicketLines();
    if(CVN.tabStates[jobGame]) CVN.tabStates[jobGame].activeLines=lpt;
    totalRows=tickets*lpt;
    CVN._lastPredictSig=CVN._lastPredictSig||{};
    const curSig=getPredictConfigSignature(ctx);
    const hasEmptySlots=CVN.predictions.length<totalRows||CVN.predictions.slice(0,totalRows).some(p=>!p);
    if(CVN._lastPredictSig[jobGame]!==curSig||!hasEmptySlots){
      rememberReplacedRows(CVN.predictions);
      CVN.predictions=[];
      CVN.predFail={};
      CVN.activeTestIndex=-1; CVN.matchInspectIndex=-1; CVN.convInspectIndex=-1;
      CVN.testSets[jobGame]={ main:[], spec:null, activeTestIndex:-1 };
      if(typeof renderMatrix==='function') renderMatrix();
    }
    CVN._lastPredictSig[jobGame]=curSig;
    if(CVN.predictions.length>totalRows){
      rememberReplacedRows(CVN.predictions.slice(totalRows));
      CVN.predictions.length=totalRows;
      let needSyncMatrix=false;
      if(CVN.activeTestIndex>=totalRows){
        CVN.activeTestIndex=-1;
        CVN.testSets[jobGame]={ main:[], spec:null, activeTestIndex:-1 };
        needSyncMatrix=true;
      }
      if(CVN.matchInspectIndex>=totalRows){ CVN.matchInspectIndex=-1; needSyncMatrix=true; }
      if(CVN.convInspectIndex>=totalRows){ CVN.convInspectIndex=-1; needSyncMatrix=true; }
      if(needSyncMatrix&&typeof renderMatrix==='function') renderMatrix();
    }
    const progress=document.querySelector('.prediction-progress');
    if(!progress) throw new Error('Không tìm thấy thanh tiến trình.');
    const predRowCtx=buildPredictionRenderCtx();
    const delFull=getDeletedFullSignatureSet(jobGame);
    let lastYieldAt=performance.now();
    for(let t=0;t<tickets&&!job.cancelled&&CVN.currentType===jobGame;t++){
      const specCount={}; for(let i=1;i<=(cfg.specSeparate?cfg.specMax:cfg.max);i++) specCount[PAD2[i]]=0;
      const group=document.createElement('div'); group.className='predict-ticket-group'; group.innerHTML=ticketToolbarHtml(t,true);
      container.appendChild(group);
      for(let l=0;l<lpt&&!job.cancelled&&CVN.currentType===jobGame;l++){
        const gi=t*lpt+l;
        if(!CVN.predictions[gi]){
          const result=solvePredictions(mainCtx,algo,effectiveLocks,rangeCons,boundCons,CVN.predictions,basePool,extraOpts);
          tierCounts[result.tier]=(tierCounts[result.tier]||0)+1;
          if(!result.set){
            CVN.predictions[gi]=null; markPredFail(gi,true);
            const rowDiv=document.createElement('div'); rowDiv.className='predict-row'; rowDiv.id=`predictRow_${gi}`; group.appendChild(rowDiv);
            rowDiv.innerHTML=`<div class="predict-row-label">${labels[l]}</div><div class="predict-fail-hint">⛔ Không tạo được dãy thỏa QĐ 30K / Tổng 5K đã nhập — hãy nới khoảng.</div>`;
            completed++;
            continue;
          }
          const sNum=(cfg.hasSpec&&cfg.specSeparate)
            ? pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores:specCtx?.numScores, mainSig:result.set.join(','), specCount, delFull, gameType:jobGame, recentSpecSet:extraOpts.recentSpecSet, acceptLastDraw:extraOpts.effWeights?.global?.acceptLastDraw })
            : '';
          CVN.predictions[gi]=(cfg.hasSpec&&cfg.specSeparate)?{ main:result.set, spec:sNum }:{ main:result.set };
          markPredFail(gi,false);
        }
        const rowDiv=document.createElement('div'); rowDiv.className='predict-row'; rowDiv.id=`predictRow_${gi}`; group.appendChild(rowDiv); renderPredictionRow(gi,labels[l],rowDiv,predRowCtx);
        completed++;
        const text=document.getElementById('predictionProgressText'), fill=document.getElementById('predictionProgressFill');
        if(text) text.textContent=`Đang tạo bộ số: ${completed}/${totalRows}`;
        if(fill) fill.style.width=`${Math.round(completed/totalRows*100)}%`;
        const now=performance.now();
        if(completed===1||now-lastYieldAt>=12){ await yieldPredictionFrame(); lastYieldAt=performance.now(); }
      }
    }
    wasCancelled=job.cancelled||CVN.currentType!==jobGame;
    if(wasCancelled){
      if(CVN.currentType===jobGame){
        renderPredictionBox();
        saveTabState();
        Utils.toast(`Đã dừng sau ${completed}/${totalRows} hàng; các hàng đã tạo được giữ lại.`,'info',4000);
      }
      return;
    }
    progress.remove();
    appendPredictionSummaryStrip(container);
    if(typeof updateSidebarPoolBadge==='function') updateSidebarPoolBadge();
    const box=document.getElementById('predictContainer');
    const fallbacks=(tierCounts['no-bound']||0)+(tierCounts['locks-only']||0)+(tierCounts['random-fallback']||0)+(tierCounts['relaxed-overlap']||0)+(tierCounts['none']||0);
    const topCapNow=parseInt(extraOpts.topCap,10)||0;
    let capOver=0;
    if(topCapNow>0){
      const cnt={};
      CVN.predictions.forEach(p=>{ if(p&&Array.isArray(p.main)) p.main.forEach(n=>cnt[n]=(cnt[n]||0)+1); });
      Object.keys(cnt).forEach(n=>{ if(cnt[n]>topCapNow) capOver++; });
    }
    if(fallbacks>0||capOver>0){
      const warn=document.createElement('div'); warn.className='predict-fallback-warn';
      const parts=[]; if(tierCounts['no-bound']>0) parts.push(`⚠️ ${tierCounts['no-bound']} hàng nới Biên/QĐ30K`); if(tierCounts['locks-only']>0) parts.push(`⚠️ ${tierCounts['locks-only']} hàng chỉ giữ Khoá số`); if(tierCounts['relaxed-overlap']>0) parts.push(`⚠️ ${tierCounts['relaxed-overlap']} hàng nới Trùng tối đa giữa dãy`); if(tierCounts['random-fallback']>0) parts.push(`🚨 ${tierCounts['random-fallback']} hàng fallback`); if(tierCounts['none']>0) parts.push(`⛔ ${tierCounts['none']} hàng không thỏa QĐ 30K / Tổng 5K đã nhập`); if(capOver>0) parts.push(`⚠️ ${capOver} số vượt Chặn dồn top (${topCapNow})`);
      warn.innerHTML=`<b>Chú ý:</b> ${parts.join(' • ')}<br><span style="color:var(--muted);font-size:.58rem">Ràng buộc quá chặt — hãy nới lỏng trong Khoá hoặc Cài đặt</span>`;
      box.appendChild(warn);
    }
    const ledgerEntries=(typeof Ledger!=='undefined'&&Ledger.load)?Ledger.load().filter(e=>e.game===jobGame):[];
    if(ledgerEntries.length&&CVN.predictions.length){
      const storedSigs=new Map();
      ledgerEntries.forEach(e=>{
        (e.lines||[]).forEach(ln=>{
          const m=[...(ln.main||[])].map(x=>pad2(parseInt(x,10))).sort((a,b)=>parseInt(a,10)-parseInt(b,10));
          const sig=m.join('-')+(cfg.specSeparate&&ln.spec?'|'+pad2(parseInt(ln.spec,10)):'');
          if(!storedSigs.has(sig)) storedSigs.set(sig,`${e.date}${e.slot?' ('+e.slot+')':''}`);
        });
      });
      const dups=[];
      for(let i=0;i<CVN.predictions.length;i++){
        const p=CVN.predictions[i]; if(!p||!Array.isArray(p.main)) continue;
        const m=[...p.main].map(x=>pad2(parseInt(x,10))).sort((a,b)=>parseInt(a,10)-parseInt(b,10));
        const sig=m.join('-')+(cfg.specSeparate&&p.spec?'|'+pad2(parseInt(p.spec,10)):'');
        if(storedSigs.has(sig)){
          const tIdx=Math.floor(i/lpt)+1, rLbl=labels[i%lpt];
          dups.push(`Bộ ${tIdx}-${rLbl} (kỳ ${storedSigs.get(sig)})`);
        }
      }
      if(dups.length){
        const dupBox=document.createElement('div'); dupBox.className='predict-dup-warn';
        dupBox.innerHTML=`🔔 <b>Trùng Sổ lưu (${dups.length}):</b> ${escapeHtml(dups.slice(0,4).join(', '))}${dups.length>4?'…':''}`;
        box.appendChild(dupBox);
      }
    }
    saveTabState();
    Utils.haptic([24,30,28]);
  }catch(err){
    if(CVN.currentType===jobGame){
      renderPredictionBox();
      Utils.toast('Không thể tạo bộ số: '+(err.message||'Lỗi không xác định'),'error',5000);
    }
  }finally{
    if(CVN._predictionJob===job) CVN._predictionJob=null;
    if(trigger) trigger.disabled=false;
    if(splitTrigger) splitTrigger.disabled=false;
  }
};
Actions['cancel-predict']=function(){
  if(!CVN._predictionJob) return;
  CVN._predictionJob.cancelled=true;
  const text=document.getElementById('predictionProgressText'); if(text) text.textContent='Đang dừng sau hàng hiện tại…';
};

/* Chia đều các hàng cho 5 preset CVN theo chu kỳ Cân bằng → Nóng → Trễ → Hòa trộn → Markov.
   Mỗi preset dùng đúng trọng số 8F của nó; Khoá/Hàng/Biên/QĐ 30K/Tổng 5K và giới hạn trùng vẫn áp dụng. */
Actions['split-presets']=async function(btnEl){
  if(CVN._predictionJob) return;
  const trigger=btnEl||document.querySelector('[data-action="split-presets"]');
  Utils.haptic([18,24,18],trigger);
  const jobGame=CVN.currentType;
  const container=document.getElementById('predictContainer'), rows=CVN.online[jobGame]||[];
  if(rows.length===0){ if(container) container.innerHTML=`<div style="font-size:.72rem;color:var(--pink);text-align:center;padding:8px">Chưa có dữ liệu đài ${jobGame.toUpperCase()}</div>`; return; }
  const job={ cancelled:false, game:jobGame }; CVN._predictionJob=job;
  const predictBtn=document.querySelector('[data-action="predict"]');
  if(trigger) trigger.disabled=true;
  if(predictBtn) predictBtn.disabled=true;
  container.innerHTML='<div class="prediction-progress"><span id="predictionProgressText">Chuẩn bị chia vé theo preset…</span><div class="prediction-progress-track"><div class="prediction-progress-fill" id="predictionProgressFill"></div></div><button type="button" class="prediction-cancel" data-action="cancel-predict">Dừng</button></div>';
  await yieldPredictionFrame();
  const PRESET_TAGS=['balanced','near','far','blend','markov'], labels=['A','B','C','D','E','F'];
  const tickets=parseInt(document.getElementById('predictSizeSelect')?.value,10)||1;
  const lpt=getActiveTicketLines();
  if(CVN.tabStates[jobGame]) CVN.tabStates[jobGame].activeLines=lpt;
  const totalRows=tickets*lpt;
  const algoSel=document.getElementById('algoSelect'), prevAlgo=algoSel?algoSel.value:'algo1';
  let completed=0, failed=0;
  try{
    rememberReplacedRows(CVN.predictions);
    CVN.predictions=[];
    CVN.predFail={};
    CVN.activeTestIndex=-1; CVN.matchInspectIndex=-1; CVN.convInspectIndex=-1;
    CVN.testSets[jobGame]={ main:[], spec:null, activeTestIndex:-1 };
    /* Bỏ chữ ký cũ để lần bấm Tạo bộ số kế tiếp tạo lại thay vì tưởng cấu hình không đổi */
    CVN._lastPredictSig=CVN._lastPredictSig||{};
    CVN._lastPredictSig[jobGame]=null;
    const delFull=getDeletedFullSignatureSet(jobGame);
    const progress=document.querySelector('.prediction-progress');
    if(!progress) throw new Error('Không tìm thấy thanh tiến trình.');
    const ctxCache={}, specCountsByTicket={};
    const ctxForTag=tag=>{
      if(!ctxCache[tag]){
        if(algoSel) algoSel.value='algo1_'+tag;
        ctxCache[tag]=buildPredictionContext();
      }
      return ctxCache[tag];
    };
    for(let gi=0;gi<totalRows&&!job.cancelled&&CVN.currentType===jobGame;gi++){
      const tag=PRESET_TAGS[gi%PRESET_TAGS.length];
      const ctx=ctxForTag(tag);
      const { cfg, algo, rangeCons, boundCons, specLock, selectedSpec, basePool, effectiveLocks, mainCtx, specCtx, extraOpts }=ctx;
      const result=solvePredictions(mainCtx,algo,effectiveLocks,rangeCons,boundCons,CVN.predictions,basePool,extraOpts);
      if(!result.set){
        CVN.predictions[gi]=null;
        markPredFail(gi,true);
        failed++;
      } else {
        let sNum='';
        if(cfg.hasSpec&&cfg.specSeparate){
          const tIdx=Math.floor(gi/lpt);
          const specCount=specCountsByTicket[tIdx]||(specCountsByTicket[tIdx]={});
          sNum=pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores:specCtx?.numScores, mainSig:result.set.join(','), specCount, delFull, gameType:jobGame, recentSpecSet:extraOpts.recentSpecSet, acceptLastDraw:extraOpts.effWeights?.global?.acceptLastDraw });
        }
        CVN.predictions[gi]=(cfg.hasSpec&&cfg.specSeparate)?{ main:result.set, spec:sNum }:{ main:result.set };
        markPredFail(gi,false);
      }
      completed++;
      const text=document.getElementById('predictionProgressText'), fill=document.getElementById('predictionProgressFill');
      if(text) text.textContent=`Đang chia vé theo preset: ${completed}/${totalRows}`;
      if(fill) fill.style.width=`${Math.round(completed/totalRows*100)}%`;
      await yieldPredictionFrame();
    }
    if(job.cancelled||CVN.currentType!==jobGame){
      if(CVN.currentType===jobGame){ renderPredictionBox(); saveTabState(); Utils.toast(`Đã dừng sau ${completed}/${totalRows} hàng; các hàng đã tạo được giữ lại.`,'info',4000); }
      return;
    }
    progress.remove();
    renderPredictionBox();
    const topCapNow=parseInt(ctxCache[PRESET_TAGS[0]]?.extraOpts?.topCap,10)||0;
    if(topCapNow>0){
      const cnt={};
      CVN.predictions.forEach(p=>{ if(p&&Array.isArray(p.main)) p.main.forEach(n=>cnt[n]=(cnt[n]||0)+1); });
      const over=Object.keys(cnt).filter(n=>cnt[n]>topCapNow).length;
      if(over>0){
        const warn=document.createElement('div'); warn.className='predict-fallback-warn';
        warn.innerHTML=`<b>Chú ý:</b> ⚠️ ${over} số vượt Chặn dồn top (${topCapNow})<br><span style="color:var(--muted);font-size:.58rem">Hãy tăng giới hạn hoặc giảm số dãy</span>`;
        container.appendChild(warn);
      }
    }
    if(typeof updateSidebarPoolBadge==='function') updateSidebarPoolBadge();
    saveTabState();
    if(failed>0) Utils.toast(`Đã chia ${completed-failed}/${completed} hàng theo 5 preset; ${failed} hàng chưa thỏa khoá.`,'warning',4500);
    else Utils.toast(`Đã chia ${completed} hàng theo 5 preset (Cân bằng · Nóng · Trễ · Hòa trộn · Markov).`,'success',3200);
    Utils.haptic([24,30,28]);
  }catch(err){
    if(CVN.currentType===jobGame){
      renderPredictionBox();
      Utils.toast('Không thể chia vé theo preset: '+(err.message||'Lỗi không xác định'),'error',5000);
    }
  }finally{
    if(algoSel) algoSel.value=prevAlgo;
    if(CVN._predictionJob===job) CVN._predictionJob=null;
    if(trigger) trigger.disabled=false;
    if(predictBtn) predictBtn.disabled=false;
  }
};

/* ═══ 3.6 — PREDICTION ROW UI ═══ */
function buildPredictionRenderCtx(){
  const type=CVN.currentType, cfg=CVN.GAMES[type], allRows=CVN.online[type]||[];
  const recent5Counts=new Int32Array(cfg.max+1);
  const r5Lim=Math.min(5,allRows.length);
  for(let r=0;r<r5Lim;r++){
    const meta=getRowMeta(allRows[r]);
    for(let j=0;j<meta.mainInts.length;j++){ const v=meta.mainInts[j]; if(v>=1&&v<=cfg.max) recent5Counts[v]++; }
    if(type==='power'&&Number.isFinite(meta.specInt)&&meta.specInt>=1&&meta.specInt<=cfg.max) recent5Counts[meta.specInt]++;
  }
  const conv30Map=buildConv30FreqMap(allRows);
  return { type, cfg, allRows, recent5Counts, conv30Map };
}
function calcHistoricalMatchStats(pred){
  const type=CVN.currentType, rows=CVN.online[type]||[], cfg=CVN.GAMES[type];
  if(!rows.length||!pred||!pred.main) return { maxHit:0, hit3Plus:0, sum:0 };
  const cKey=`${type}:${CVN._dataVer||1}:${pred.main.join(',')}:${cfg.specSeparate?(pred.spec||''):''}`;
  const cache=CVN._histMatchCache||(CVN._histMatchCache=new Map());
  if(cache.has(cKey)) return cache.get(cKey);
  let sum=0; for(let i=0;i<pred.main.length;i++) sum+=parseInt(pred.main[i],10);
  let maxHit=0, hit3Plus=0;
  for(let r=0;r<rows.length;r++){
    const h=countHistoricalHits(pred,rows[r],cfg);
    if(h>maxHit) maxHit=h;
    if(h>=3) hit3Plus++;
  }
  const res={ maxHit, hit3Plus, sum };
  cache.set(cKey,res);
  while(cache.size>300) cache.delete(cache.keys().next().value);
  return res;
}
function countHistoricalHits(pred,row,cfg){
  const meta=getRowMeta(row), mainSet=meta.mainSet;
  const specStr=Number.isFinite(meta.specInt)?pad2(meta.specInt):'';
  let hits=0;
  const pm=pred.main||[];
  for(let i=0;i<pm.length;i++){
    const n=pm[i];
    if(mainSet.has(n)||(!cfg.specSeparate&&specStr===n)) hits++;
  }
  if(cfg.specSeparate&&pred.spec&&specStr===pred.spec) hits++;
  return hits;
}
function ticketToolbarHtml(t,hasAny){
  const actions=`<div style="display:flex;align-items:center;gap:3px;flex-shrink:0">`
    +(hasAny?`<button type="button" class="btn-mini-pill" data-action="copy-ticket-sms" data-ticket="${t}" title="Sao chép nhanh mẫu dãy Bộ số ${t+1}">📋 Copy mẫu</button>`:'')
    +`<button type="button" class="btn-mini-pill btn-mini-del" data-action="del-ticket" data-ticket="${t}" title="Xoá nhanh Bộ số ${t+1} (không xoá cài đặt Khoá / Hàng / Biên)">🗑️ Xoá bộ</button>`
    +`</div>`;
  return `<div class="ticket-toolbar"><div class="predict-ticket-title" style="margin:0">🎟️ Bộ số ${t+1}</div>${actions}</div>`;
}
function renderPredictionRow(index,label,rowDiv,sharedCtx){
  const pred=CVN.predictions[index]; if(!pred||!rowDiv) return;
  const rctx=sharedCtx||buildPredictionRenderCtx();
  const { cfg, recent5Counts, conv30Map }=rctx;
  const stats=calcHistoricalMatchStats(pred);
  const pat=getConvertedPattern(pred.main);
  const conv30=conv30Map[pat]||0;
  const convCls='c'+Math.min(6,Math.max(0,conv30));
  let sum5k=0;

  let html=`<div style="display:flex;align-items:center;gap:2px;flex-shrink:0"><div class="predict-row-label">${label}</div><div style="display:flex;gap:1.5px;align-items:center">`;
  for(let i=0;i<pred.main.length;i++){ html+=`<div class="ball-predict ball-main-custom" data-action="edit-ball" data-index="${index}" data-spec="0" data-sub="${i}" title="Bấm để sửa số">${escapeHtml(pred.main[i])}</div>`; }
  if(cfg.hasSpec&&cfg.specSeparate&&pred.spec){ html+=`<div style="color:#3a3a52;font-weight:700;font-size:.6rem">|</div><div class="ball-predict ball-spec-custom" data-action="edit-ball" data-index="${index}" data-spec="1" data-sub="0" title="Bấm để sửa số ĐB">${escapeHtml(pred.spec)}</div>`; }
  html+=`</div></div><div class="freq-stat-box">`;
  for(let i=0;i<pred.main.length;i++){
    const v=parseInt(pred.main[i],10), cnt=(v>=1&&v<=cfg.max)?recent5Counts[v]:0;
    sum5k+=cnt;
    html+=`<div class="freq-stat-item" title="Số lần xuất hiện trong 5 kỳ gần">${cnt}</div>`;
  }
  html+=`</div><div style="display:flex;gap:2px;align-items:center;flex-shrink:0">`;
  const inspectActive=CVN.matchInspectIndex===index;
  const convInspectActive=CVN.convInspectIndex===index;
  html+=`<button type="button" class="match-badge ${stats.maxHit>=4?'high':''} ${inspectActive?'inspect-active':''}" data-action="inspect-pred-history" data-index="${index}" aria-pressed="${inspectActive}" title="Bấm để làm sáng các kỳ trùng trên ma trận; kỳ trùng nhiều nhất sẽ tô đỏ. Tối đa ${stats.maxHit} số · ${stats.hit3Plus} kỳ trùng từ 3 số · Tổng dãy ${stats.sum} · Tổng biên 5K ${sum5k}">Max:${stats.maxHit}</button>`;
  html+=`<button type="button" class="conv30-badge ${convCls} ${convInspectActive?'inspect-active':''}" data-action="inspect-conv-history" data-index="${index}" aria-pressed="${convInspectActive}" title="Bấm để hiển thị các kỳ trùng dạng quy đổi [${escapeAttr(pat)}] trên biểu đồ dòng chảy · 30K: ${conv30} lần · Tổng biên 5K = ${sum5k}">${conv30}</button></div>`;
  html+=`<div style="display:flex;gap:2px;align-items:center;flex-shrink:0">`;
  if(CVN.activeTestIndex===index) html+=`<button class="action-inline-btn btn-del" data-action="clear-test" title="Bỏ thử nghiệm">Bỏ</button>`;
  else html+=`<button class="action-inline-btn btn-try" data-action="try-pred" data-index="${index}" title="Đưa dãy này vào hàng THỬ NGHIỆM trên ma trận">Thử</button>`;
  html+=`<button class="action-inline-btn btn-del" style="min-width:15px;text-align:center" data-action="del-pred" data-index="${index}" title="Xoá dãy này">✕</button></div>`;
  rowDiv.innerHTML=html;
}
function appendPredictionSummaryStrip(container){
  const total=CVN.predictions.length;
  if(!total||!container) return;
  const uniqueNums=new Set();
  let validCount=0, oddCount=0, evenCount=0, sumTotal=0;
  for(let i=0;i<total;i++){
    const pred=CVN.predictions[i];
    if(!pred||!pred.main) continue;
    validCount++;
    for(let j=0;j<pred.main.length;j++){
      const n=pred.main[j], v=parseInt(n,10);
      uniqueNums.add(n); sumTotal+=v;
      if((v&1)===0) evenCount++; else oddCount++;
    }
  }
  if(validCount>0){
    const cfg=CVN.GAMES[CVN.currentType];
    const covPct=Math.round((uniqueNums.size/cfg.max)*100), avgSum=Math.round(sumTotal/validCount);
    const strip=document.createElement('div'); strip.className='predict-summary-strip';
    strip.innerHTML=`<span>Dãy: <b>${validCount}/${total}</b></span><span>Phủ: <b>${uniqueNums.size}/${cfg.max} (${covPct}%)</b></span><span>Lẻ/Chẵn: <b>${oddCount}/${evenCount}</b></span><span>TB Tổng: <b>${avgSum}</b></span><span title="Xác suất trùng khớp mức cao nhất của MỖI dãy ở mỗi kỳ">1 dãy ≈ <b>1/${Odds.jackpotOdds(CVN.currentType)}</b></span>`;
    container.appendChild(strip);
  }
}
/* Lý do slot trống: chỉ hiển thị khi Khoá QĐ/Tổng + dữ liệu hiện tại trùng thời điểm ghi nhận */
function getPredLockSig(){
  const q=document.getElementById('convFreq30LockInput'), s=document.getElementById('sumBound5KLockInput'), rows=CVN.online[CVN.currentType]||[];
  return `${CVN.currentType}|${rows.length}|${rows[0]?.date||''}|${q?q.value.trim():''}|${s?s.value.trim():''}`;
}
function markPredFail(index,on){
  if(!CVN.predFail) CVN.predFail={};
  if(on) CVN.predFail[index]={ sig:getPredLockSig() };
  else if(CVN.predFail[index]) delete CVN.predFail[index];
}
function getPredFailMsg(index){
  const f=CVN.predFail&&CVN.predFail[index];
  return (f&&f.sig===getPredLockSig())?'Không tạo được dãy thỏa QĐ 30K / Tổng 5K đã nhập — hãy nới khoảng.':'';
}
function renderPredictionBox(){
  const container=document.getElementById('predictContainer'); if(!container) return;
  container.innerHTML='';
  const labels=['A','B','C','D','E','F'], total=CVN.predictions.length;
  if(total===0) return;
  const lpt=getRenderTicketLines(), ticketsCount=Math.ceil(total/lpt), rctx=buildPredictionRenderCtx();
  const frag=document.createDocumentFragment();
  for(let t=0;t<ticketsCount;t++){
    const group=document.createElement('div'); group.className='predict-ticket-group';
    const hasAny=CVN.predictions.slice(t*lpt,(t+1)*lpt).some(Boolean);
    group.innerHTML=ticketToolbarHtml(t,hasAny);
    frag.appendChild(group);
    for(let l=0;l<lpt;l++){
      const gi=t*lpt+l; if(gi>=total) continue;
      const pred=CVN.predictions[gi], rowDiv=document.createElement('div'); rowDiv.className='predict-row'; rowDiv.id=`predictRow_${gi}`; group.appendChild(rowDiv);
      if(pred) renderPredictionRow(gi,labels[l],rowDiv,rctx);
      else{
        const failMsg=getPredFailMsg(gi);
        rowDiv.innerHTML=failMsg
          ? `<div class="predict-row-label">${labels[l]}</div><div class="predict-fail-hint" title="Khoá QĐ 30K / Tổng 5K hiện tại không thể thỏa — hãy nới khoảng hoặc tắt khoá">⛔ ${escapeHtml(failMsg)}</div><button class="action-inline-btn" style="border-color:var(--green);color:var(--green)" data-action="regen-pred" data-index="${gi}" title="Thử tạo lại dãy cho slot này">🆕 Tạo</button>`
          : `<div class="predict-row-label">${labels[l]}</div><div class="predict-slot-empty">— Slot trống —</div><button class="action-inline-btn" style="border-color:var(--green);color:var(--green)" data-action="regen-pred" data-index="${gi}" title="Tạo mới dãy cho slot này (không trùng dãy vừa xóa)">🆕 Tạo</button>`;
      }
    }
  }
  container.appendChild(frag);
  appendPredictionSummaryStrip(container);
}
Actions['copy-ticket-sms']=async function(el){
  const t=parseInt(el.dataset.ticket,10);
  const gameKey=CVN.currentType, lpt=getRenderTicketLines();
  const cfg=CVN.GAMES[gameKey];
  const pickedPreds=[];
  for(let l=0;l<lpt;l++){
    const p=CVN.predictions[t*lpt+l]; if(!p||!p.main) continue;
    pickedPreds.push(p);
  }
  const built=buildVietlottSmsMessages(gameKey,'single',pickedPreds,lpt);
  if(!built.joined){ Utils.toast('Bộ số trống','warning'); return; }
  if(await Utils.copyText(built.joined,`Đã sao chép mẫu Bộ số ${t+1}`)){
    const def=VNTime.defaultDrawMeta(gameKey);
    const savedMeta=CVN.composeMeta?.[gameKey]||def;
    const purchaseDate=Ledger.extractDate(savedMeta.date)||def.date;
    const purchaseSlot=VNTime.normalizeSlotForGame(gameKey,savedMeta.slot);
    CVN.composeMeta[gameKey]={ iso:VNTime.displayToIso(purchaseDate), date:purchaseDate, slot:purchaseSlot };
    pushPredictionsToLog(`Sao chép nhanh mẫu Bộ ${t+1}`,{ purchaseDate, purchaseSlot, game:gameKey, lines:pickedPreds, linesPerTicket:lpt });
    addNotification('copy',`Đã sao chép bộ số ${cfg.name}`,`${purchaseDate} · ${purchaseSlot}`,{ game:gameKey, purchaseDate, purchaseSlot });
  }
};
Actions['del-ticket']=function(el){
  if(CVN._predictionJob){ Utils.toast('Đang tạo bộ số, vui lòng dừng trước khi xoá bộ số','warning'); return; }
  const t=parseInt(el.dataset.ticket,10), lpt=getRenderTicketLines();
  if(!Number.isFinite(t)||t<0) return;
  const start=t*lpt, count=Math.min(lpt,Math.max(0,CVN.predictions.length-start));
  if(count<=0) return;
  const end=start+count;
  for(let i=start;i<end;i++){ if(CVN.predictions[i]) rememberDeletedRow(CVN.predictions[i]); }
  let needSyncMatrix=false;
  if(CVN.activeTestIndex>=start&&CVN.activeTestIndex<end){
    CVN.activeTestIndex=-1;
    CVN.testSets[CVN.currentType]={ main:[], spec:null, activeTestIndex:-1 };
    needSyncMatrix=true;
  } else if(CVN.activeTestIndex>=end){ CVN.activeTestIndex-=count; if(CVN.testSets[CVN.currentType]) CVN.testSets[CVN.currentType].activeTestIndex=CVN.activeTestIndex; }
  if(CVN.matchInspectIndex>=start&&CVN.matchInspectIndex<end){ CVN.matchInspectIndex=-1; needSyncMatrix=true; }
  else if(CVN.matchInspectIndex>=end){ CVN.matchInspectIndex-=count; }
  if(CVN.convInspectIndex>=start&&CVN.convInspectIndex<end){ CVN.convInspectIndex=-1; needSyncMatrix=true; }
  else if(CVN.convInspectIndex>=end){ CVN.convInspectIndex-=count; }
  CVN.predictions.splice(start,count);
  CVN.predFail={};
  renderPredictionBox();
  if(needSyncMatrix&&typeof renderMatrix==='function') renderMatrix();
  saveTabState();
  Utils.haptic(18,el);
  Utils.toast(`Đã xoá nhanh Bộ số ${t+1} (giữ nguyên cài đặt Khoá)`,'info',2200);
};

/* ═══ 3.7 — EDIT/DELETE/REGEN/SORT/RESET ═══ */
Actions['regen-pred']=el=>{
  Utils.haptic(20,el);
  const index=parseInt(el.dataset.index,10), ctx=buildPredictionContext();
  const { cfg, algo, rangeCons, boundCons, specLock, selectedSpec, basePool, effectiveLocks, mainCtx, specCtx, extraOpts }=ctx;
  if((CVN.online[CVN.currentType]||[]).length===0){ Utils.toast('Chưa có dữ liệu','error'); return; }
  const result=solvePredictions(mainCtx,algo,effectiveLocks,rangeCons,boundCons,CVN.predictions,basePool,{ ...extraOpts, topCapIgnoreIndex:index });
  if(!result.set){
    markPredFail(index,true);
    Utils.toast('Không tạo được dãy thỏa QĐ 30K / Tổng 5K đã nhập — hãy nới khoảng.','warning',4500);
    renderPredictionBox();
    return;
  }
  let specCount=null;
  if(cfg.hasSpec&&cfg.specSeparate){
    const lpt=getRenderTicketLines(), ticketStart=Math.floor(index/lpt)*lpt;
    specCount={}; for(let i=1;i<=cfg.specMax;i++) specCount[PAD2[i]]=0;
    for(let k=ticketStart;k<ticketStart+lpt;k++){
      if(k===index) continue;
      const p=CVN.predictions[k];
      if(p&&p.spec) specCount[p.spec]=(specCount[p.spec]||0)+1;
    }
  }
  const sNum=(cfg.hasSpec&&cfg.specSeparate)
    ? pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores:specCtx?.numScores, mainSig:result.set.join(','), specCount, delFull:getDeletedFullSignatureSet(CVN.currentType), gameType:CVN.currentType, recentSpecSet:extraOpts.recentSpecSet, acceptLastDraw:extraOpts.effWeights?.global?.acceptLastDraw })
    : '';
  const prevRow=CVN.predictions[index];
  if(prevRow) rememberDeletedRow(prevRow);
  CVN.predictions[index]=(cfg.hasSpec&&cfg.specSeparate)?{ main:result.set, spec:sNum }:{ main:result.set };
  if(CVN.activeTestIndex===index){
    CVN.testSets[CVN.currentType]={ main:[...result.set], spec:(cfg.hasSpec&&cfg.specSeparate)?(sNum||null):null, activeTestIndex:index };
  }
  markPredFail(index,false);
  renderPredictionBox(); saveTabState();
  if(CVN.matchInspectIndex===index||CVN.convInspectIndex===index||CVN.activeTestIndex===index) renderMatrix();
  Utils.toast(`Đã tạo mới [Hàng ${['A','B','C','D','E','F'][index%getRenderTicketLines()]}]`,'success',2200);
  const topCapNow=parseInt(extraOpts.topCap,10)||0;
  if(topCapNow>0){
    const cnt={};
    CVN.predictions.forEach((p,i)=>{ if(i===index||!p||!Array.isArray(p.main)) return; p.main.forEach(n=>cnt[n]=(cnt[n]||0)+1); });
    const over=result.set.filter(n=>(cnt[n]||0)>=topCapNow).length;
    if(over>0) Utils.toast(`Dãy mới vượt Chặn dồn top ở ${over} số — hãy tăng giới hạn nếu cần.`,'warning',4200);
  }
};
Actions['edit-ball']=el=>{
  const index=parseInt(el.dataset.index,10), isSpec=el.dataset.spec==='1', sub=parseInt(el.dataset.sub,10), pred=CVN.predictions[index]; if(!pred) return;
  const cfg=CVN.GAMES[CVN.currentType], max=isSpec?cfg.specMax:cfg.max, current=isSpec?pred.spec:pred.main[sub];
  const raw=prompt(`Nhập số mới (01-${pad2(max)}):`,current); if(raw===null) return;
  const num=parseInt(raw.trim(),10); if(!Number.isFinite(num)||num<1||num>max){ Utils.toast('Số không hợp lệ','error'); return; }
  const formatted=pad2(num);
  if(isSpec) pred.spec=formatted;
  else {
    if(pred.main.some((n,i)=>i!==sub&&n===formatted)){ Utils.toast('Số đã có trong dãy','error'); return; }
    pred.main[sub]=formatted; pred.main.sort((a,b)=>parseInt(a,10)-parseInt(b,10));
  }
  if(CVN.activeTestIndex===index){
    CVN.testSets[CVN.currentType].main=[...pred.main];
    if(cfg.hasSpec) CVN.testSets[CVN.currentType].spec=pred.spec||null;
  }
  renderPredictionBox();
  if(CVN.matchInspectIndex===index||CVN.convInspectIndex===index||CVN.activeTestIndex===index) renderMatrix();
  saveTabState();
};
Actions['del-pred']=el=>{
  const index=parseInt(el.dataset.index,10), removedPred=CVN.predictions[index];
  const wasInspected=CVN.matchInspectIndex===index||CVN.convInspectIndex===index;
  if(removedPred) rememberDeletedRow(removedPred);
  CVN.predictions[index]=null;
  if(CVN.matchInspectIndex===index) CVN.matchInspectIndex=-1;
  if(CVN.convInspectIndex===index) CVN.convInspectIndex=-1;
  if(CVN.activeTestIndex===index){
    CVN.activeTestIndex=-1; CVN.testSets[CVN.currentType]={ main:[], spec:null, activeTestIndex:-1 };
    if(typeof renderMatrix==='function') renderMatrix();
  }
  if(wasInspected) renderMatrix();
  renderPredictionBox(); saveTabState();
  Utils.toast(`Đã xóa [Hàng ${['A','B','C','D','E','F'][index%getRenderTicketLines()]}]`,'info',1800);
};
Actions['sort-preds']=function(){
  const total=CVN.predictions.length, valid=CVN.predictions.filter(p=>p&&Array.isArray(p.main));
  if(valid.length===0){ Utils.toast('Chưa có dãy số nào để sắp xếp','warning'); return; }
  if(!confirm(`Xác nhận sắp xếp lại ${valid.length} dãy số hiện có?\n\n• Các dãy hợp lệ sẽ được sắp xếp tăng dần và dồn lên trên.\n• Các slot trống sẽ chuyển xuống dưới cùng.`)) return;
  const activePred=(CVN.activeTestIndex>=0&&CVN.predictions[CVN.activeTestIndex])?CVN.predictions[CVN.activeTestIndex]:null;
  const inspectPred=CVN.matchInspectIndex>=0?CVN.predictions[CVN.matchInspectIndex]:null;
  const convPred=CVN.convInspectIndex>=0?CVN.predictions[CVN.convInspectIndex]:null;
  valid.sort((a,b)=>{
    for(let i=0;i<Math.min(a.main.length,b.main.length);i++){
      const diff=parseInt(a.main[i],10)-parseInt(b.main[i],10); if(diff!==0) return diff;
    }
    return (parseInt(a.spec||'0',10))-(parseInt(b.spec||'0',10));
  });
  const lpt=getRenderTicketLines(), targetLen=Math.max(total,Math.ceil(valid.length/lpt)*lpt), nextArr=Array(targetLen).fill(null);
  valid.forEach((item,idx)=>{ nextArr[idx]=item; });
  CVN.predictions=nextArr; CVN.activeTestIndex=activePred?CVN.predictions.indexOf(activePred):-1;
  if(CVN.testSets[CVN.currentType]) CVN.testSets[CVN.currentType].activeTestIndex=CVN.activeTestIndex;
  CVN.matchInspectIndex=inspectPred?CVN.predictions.indexOf(inspectPred):-1;
  CVN.convInspectIndex=convPred?CVN.predictions.indexOf(convPred):-1;
  renderPredictionBox(); saveTabState();
  if(inspectPred||convPred) renderMatrix();
  Utils.toast(`Đã sắp xếp xong ${valid.length} dãy số!`,'success',2200);
};
Actions['try-pred']=el=>{
  const index=parseInt(el.dataset.index,10), pred=CVN.predictions[index]; if(!pred) return;
  CVN.activeTestIndex=index;
  CVN.testSets[CVN.currentType]={ main:[...pred.main], spec:CVN.GAMES[CVN.currentType].hasSpec?(pred.spec||null):null, activeTestIndex:index };
  renderPredictionBox(); renderMatrix();
};
Actions['inspect-pred-history']=el=>{
  const index=parseInt(el.dataset.index,10);
  if(!CVN.predictions[index]) return;
  CVN.convInspectIndex=-1;
  CVN.matchInspectIndex=CVN.matchInspectIndex===index?-1:index;
  if(CVN.currentView!=='matrix') switchView('matrix');
  renderMatrix(); renderPredictionBox();
  if(CVN.matchInspectIndex>=0){
    const rows=CVN.online[CVN.currentType]||[], pred=CVN.predictions[CVN.matchInspectIndex], cfg=CVN.GAMES[CVN.currentType];
    let maxHit=0, maxIndex=-1;
    rows.forEach((row,i)=>{ const hit=countHistoricalHits(pred,row,cfg); if(hit>maxHit){ maxHit=hit; maxIndex=i; } });
    if(maxIndex>=0) document.getElementById(`historyRow_${maxIndex}`)?.scrollIntoView({ block:'center', behavior:'smooth' });
  }
};
Actions['inspect-conv-history']=el=>{
  const index=parseInt(el.dataset.index,10), pred=CVN.predictions[index];
  if(!pred||!pred.main) return;
  CVN.matchInspectIndex=-1;
  CVN.convInspectIndex=CVN.convInspectIndex===index?-1:index;
  if(CVN.currentView!=='matrix') switchView('matrix');
  renderMatrix(); renderPredictionBox();
  if(CVN.convInspectIndex>=0){
    const rows=CVN.online[CVN.currentType]||[], pat=getConvertedPattern(pred.main);
    /* Mẫu QĐ chỉ tính trên 6 số chính (khớp convPat của rows gốc, không gộp số ĐB) */
    let firstIdx=-1, totalHits=0, hits30=0;
    for(let i=0;i<rows.length;i++){
      if(getRowMeta(rows[i]).convPat===pat){
        if(firstIdx===-1) firstIdx=i;
        totalHits++;
        if(i<30) hits30++;
      }
    }
    if(firstIdx>=0){
      document.getElementById(`historyRow_${firstIdx}`)?.scrollIntoView({ block:'center', behavior:'smooth' });
      Utils.toast(`Dạng QĐ [${pat}]: ${totalHits} kỳ lịch sử (${hits30} kỳ trong 30K gần nhất)`,'info',2600);
    } else {
      Utils.toast(`Dạng QĐ [${pat}] chưa xuất hiện trong ${rows.length} kỳ lịch sử`,'info',2400);
    }
  }
};
Actions['clear-test']=()=>{
  CVN.testSets[CVN.currentType].main=[];
  if(CVN.testSets[CVN.currentType].spec!==undefined) CVN.testSets[CVN.currentType].spec=null;
  CVN.activeTestIndex=-1; renderPredictionBox(); renderMatrix();
};
Actions['reset-preds']=function(){
  if(!confirm('Xoá toàn bộ phân tích vé + khoá + hàng + biên?\n(Kết quả Lọc số 8F vẫn được giữ nguyên)')) return;
  if(CVN._predictionJob) CVN._predictionJob.cancelled=true;
  const st=CVN.tabStates[CVN.currentType];
  st.mainLock=[]; st.specLock=''; st.rangeLock=[]; st.boundLock=[]; st.convFreq30Lock=''; st.sumBound5KLock=''; st.preds=[]; st.algo='algo1'; st.size='1'; st.lines='6'; st.activeLines=6;
  CVN.predictions=[]; CVN.predFail={}; CVN.activeTestIndex=-1; CVN.matchInspectIndex=-1; CVN.convInspectIndex=-1;
  const tSet=CVN.testSets[CVN.currentType]; tSet.main=[]; if(tSet.spec!==undefined) tSet.spec=null;
  renderLockInputs(); document.getElementById('predictContainer').innerHTML='';
  if(typeof renderMatrix==='function') renderMatrix();
  Utils.toast('Đã reset vé + khoá (Kết quả Lọc số 8F giữ nguyên)','success');
};

