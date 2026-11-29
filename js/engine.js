"use strict";
/* ==================================================================
   CVN SYSTEM — EB ENGINE · SOLVER (V261129.1)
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
        pr={ main:Array.from(new Set([...(r.main||[]),...(r.spec?[r.spec]:[])])), spec:null, date:r.date };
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
function initRngSeed(seed=null,ignoreConfigured=false){
  const explicitSeed=Number(seed);
  if(Number.isFinite(explicitSeed)&&explicitSeed>0){ _seed=explicitSeed>>>0; return; }
  const cfgSeed=ignoreConfigured?0:(Number(W().global.seed)||0);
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
      const seen=new Set();
      for(let j=0;j<meta.mainInts.length;j++){ const v=meta.mainInts[j]; if(v>=1&&v<=maxRange&&!seen.has(v)){ seen.add(v); counts[v]++; } }
      if(gameType==='power'&&Number.isFinite(meta.specInt)&&meta.specInt>=1&&meta.specInt<=maxRange&&!seen.has(meta.specInt)) counts[meta.specInt]++;
    } else if(poolType==='spec'&&Number.isFinite(meta.specInt)&&meta.specInt>=1&&meta.specInt<=maxRange){
      counts[meta.specInt]++;
    }
  }
  const freq5Map={};
  for(let i=1;i<=maxRange;i++) freq5Map[PAD2[i]]=counts[i];
  return freq5Map;
}

/* ═══ 3.2B — MÔ HÌNH EMPIRICAL-BAYES + DÀN PHỦ ═══
   Điểm của từng số = tần suất có trọng số thời gian được co (shrink) về mức nền hiệu dụng của lồng.
   Power dùng 1 − (49/55)×(54/55); SĐB Lotto dùng 1/12. Cửa sổ, θ và cỡ dàn lấy từ hồ sơ phủ. */
function _ebDecadeOf(v){ return Math.min((v/10)|0,5); }

function _pickEbPool(order, target, maxRange) {
  const decTotals=new Array(6).fill(0);
  for(let v=1;v<=maxRange;v++) decTotals[_ebDecadeOf(v)]++;
  const decPicked=new Array(6).fill(0), picked=[], deferred=[];
  const softCap=d=>Math.max(1,Math.ceil(target*(decTotals[d]/maxRange))+1);
  for(let idx=0;idx<order.length;idx++){
    const v=order[idx], d=_ebDecadeOf(v);
    if(picked.length<target&&decPicked[d]<softCap(d)){ picked.push(v); decPicked[d]++; }
    else deferred.push(v);
    if(picked.length>=target) break;
  }
  for(let idx=0;idx<deferred.length&&picked.length<target;idx++) picked.push(deferred[idx]);
  return picked;
}

function allocateCoverageStrata(target, sizes, cfg) {
  const mix = normalizeStrataMix(cfg, STRATA_MIX_DEFAULTS);
  const exact = STRATA_MIX_KEYS.map((key, index) => target * mix[key] / 100);
  const counts = exact.map((value, index) => Math.min(sizes[index] || 0, Math.floor(value)));
  let remaining = target - counts.reduce((sum, value) => sum + value, 0);
  const order = exact.map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  let guard = 0;
  while (remaining > 0 && guard++ < 16) {
    let progressed = false;
    for (const item of order) {
      if (counts[item.index] >= (sizes[item.index] || 0)) continue;
      counts[item.index]++;
      remaining--;
      progressed = true;
      if (remaining <= 0) break;
    }
    if (!progressed) break;
  }
  return counts;
}

function selectCoveragePool(ebPool, ranked, target, eligible, cfg) {
  const targetSize = Math.min(target, eligible ? eligible.size : ranked.length);
  if (cfg?.stratifiedMix !== true) {
    const picked = [], seen = new Set();
    for (const source of [ebPool || [], ranked || []]) {
      for (const num of source) {
        if (picked.length >= targetSize) break;
        if ((!eligible || eligible.has(num)) && !seen.has(num)) { picked.push(num); seen.add(num); }
      }
      if (picked.length >= targetSize) break;
    }
    return picked;
  }
  const ordered = (ranked || []).filter(num => !eligible || eligible.has(num));
  if (ordered.length < targetSize) return selectCoveragePool(ebPool, ranked, target, eligible, { ...cfg, stratifiedMix: false });
  const groups = [[], [], [], []];
  ordered.forEach((num, index) => groups[Math.min(3, Math.floor(index * 4 / ordered.length))].push(num));
  const quotas = allocateCoverageStrata(targetSize, groups.map(group => group.length), cfg);
  const picked = [], seen = new Set();
  groups.forEach((group, index) => {
    for (let i = 0; i < quotas[index]; i++) { picked.push(group[i]); seen.add(group[i]); }
  });
  for (const num of ordered) {
    if (picked.length >= targetSize) break;
    if (!seen.has(num)) { picked.push(num); seen.add(num); }
  }
  return picked;
}

function ebScanRowCount(rows, gameType, weights, period) {
  const gCfg = (weights?.games && weights.games[gameType]) || DEFAULT_WEIGHTS.games[gameType] || {};
  const ebWin = Math.max(30, Math.round(Number(gCfg.ebWindow) || 350));
  const p = Math.max(1, parseInt(period, 10) || 30);
  return Math.min(rows.length, Math.max(p, ebWin));
}

function getGameExpectedPresence(gameType, poolType = "main", maxRange = CVN.GAMES[gameType]?.max || 0) {
  const cfg = CVN.GAMES[gameType];
  if (!cfg) return 0;
  if (poolType === "spec" && cfg.specSeparate) return 1 / cfg.specMax;
  const size = cfg.size, k = cfg.max || maxRange;
  if (gameType === "power") return 1 - ((k - size) / k) * ((k - 1) / k);
  return size / k;
}

function computeEbModelFromDraws(preDraws, maxRange, gCfg = {}, mainSize = 0, expectedRate = null) {
  const K=maxRange, src=gCfg||{};
  const nAll=preDraws.length;
  const win=Math.min(nAll,Math.max(30,Math.round(Number(src.ebWindow)||350)));
  const shrink=Math.max(1,Number(src.ebShrink)||8);
  const poolTarget=Math.min(K,Math.max(mainSize||0,Math.round(Number(src.poolSize)||Math.round(K*0.45))));
  const recent=preDraws.slice(0,win);
  const halfLife=Math.max(20,win/2);
  const wCount=new Float64Array(K+1), rawCount=new Int32Array(K+1), shortCount=new Int32Array(K+1), recent5Count=new Int32Array(K+1);
  const lastSeen=new Int32Array(K+1).fill(-1), prevSeen=new Int32Array(K+1).fill(-1);
  const gapSum=new Float64Array(K+1), gapCnt=new Int32Array(K+1);
  let weightSum=0, weightSqSum=0, drawSizeSum=0, drawSizeN=0;
  for(let age=0;age<recent.length;age++){
    const d=recent[age]; if(!d||!d.length) continue;
    const w=Math.pow(0.5,age/halfLife);
    weightSum+=w; weightSqSum+=w*w; drawSizeSum+=d.length; drawSizeN++;
    for(let j=0;j<d.length;j++){
      const v=d[j];
      if(v<1||v>K) continue;
      wCount[v]+=w; rawCount[v]++;
      if(age<30) shortCount[v]++;
      if(age<5) recent5Count[v]++;
      if(lastSeen[v]<0) lastSeen[v]=age;
      if(prevSeen[v]>=0){ gapSum[v]+=(age-prevSeen[v]); gapCnt[v]++; }
      prevSeen[v]=age;
    }
  }
  const meanDrawSize=drawSizeN?(drawSizeSum/drawSizeN):Math.max(1,Math.round(K*0.12));
  const m=Math.min(1,Math.max(1e-6,Number.isFinite(expectedRate)?expectedRate:(meanDrawSize/K)));
  const denom=weightSum+shrink;
  const nEff=weightSqSum>0?(weightSum*weightSum)/weightSqSum:0;
  const se=Math.sqrt(Math.max(1e-9,m*(1-m)/Math.max(1,nEff+shrink)));
  const scores={}, rawScores={}, details={}, order=[];
  for(let i=1;i<=K;i++){
    const k=PAD2[i];
    const p=(wCount[i]+shrink*m)/denom;
    const z=(p-m)/se;
    const norm=0.5+0.5*Math.tanh(z/2);
    const gapNow=lastSeen[i]<0?recent.length:lastSeen[i];
    const avgGap=gapCnt[i]?(gapSum[i]/gapCnt[i]):null;
    rawScores[k]=z;
    scores[k]=norm;
    details[k]={
      ebZ:z, ebProb:p, ebLift:m>0?(p/m):1,
      ebCount:rawCount[i], ebWeighted:wCount[i], ebScore:norm, ebEffectiveN:nEff,
      ebFreqShort:shortCount[i], freq5:recent5Count[i],
      gap:gapNow, avgGap, consec:lastSeen[i]===0?1:0
    };
    order.push(i);
  }
  order.sort((a,b)=>(rawScores[PAD2[b]]-rawScores[PAD2[a]])||(a-b));
  const pool=_pickEbPool(order,poolTarget,K).map(i=>PAD2[i]);
  return {
    scores, rawScores, details, pool,
    poolSize:poolTarget, window:recent.length, shrink, expected:m,
    meanDrawSize, poolRatio:poolTarget/K,
    flat:Math.abs(rawScores[PAD2[order[0]]]-rawScores[PAD2[order[K-1]]])<1e-9
  };
}

function computeEbModel(rows, maxRange, poolType='main', gameType=CVN.currentType, gCfg=null, mainSize=0){
  const poolRows=getRowsForPool(rows||[],poolType,gameType);
  return computeEbModelFromDraws(extractDrawInts(poolRows,maxRange,poolType),maxRange,gCfg||{},mainSize,getGameExpectedPresence(gameType,poolType,maxRange));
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

// Dàn nguồn dùng điểm EB; các trường còn lại chỉ mô tả lịch sử.
function computeFourLayerFilter(rows, maxRange, poolType = "main", gameType = CVN.currentType, customWeights = null) {
  if (!rows || !rows.length) return { calculatedNums: [], scores: {}, rawScores: {}, details: {}, freq5Map: {} };
  const sourceRows=rows;
  rows=getRowsForPool(rows,poolType,gameType);
  const srcW=customWeights||W(), cfg=CVN.GAMES[gameType];
  const acceptRecent=srcW?.global?.acceptLastDraw!==false;
  const recentExcludeSet=acceptRecent?null:getRecentDrawSet(rows,maxRange,poolType,gameType);
  const isSpecialPool=poolType==="spec"&&gameType==="lotto";
  const mainSize=cfg?.size||6;
  const gCfg=isSpecialPool
    ? {...((srcW.games&&srcW.games.lotto)||DEFAULT_WEIGHTS.games.lotto||{}),...(srcW.special||DEFAULT_WEIGHTS.special||{})}
    : ((srcW.games&&srcW.games[gameType])||DEFAULT_WEIGHTS.games[gameType]||DEFAULT_WEIGHTS.games.lotto);
  const preDraws=extractDrawInts(rows,maxRange,poolType);
  const eb=computeEbModelFromDraws(preDraws,maxRange,gCfg,isSpecialPool?1:mainSize,getGameExpectedPresence(gameType,poolType,maxRange));
  const poolTarget=Math.min(maxRange,eb.poolSize);
  const consec=new Int32Array(maxRange+1), running=new Int32Array(maxRange+1);
  for(const draw of preDraws){
    if(!draw.length){ for(let i=1;i<=maxRange;i++) running[i]=0; continue; }
    const present=new Set(draw);
    for(let i=1;i<=maxRange;i++) running[i]=present.has(i)?running[i]+1:0;
    for(const n of present) consec[n]=Math.max(consec[n],running[n]);
  }
  const scores={},rawScores={},details={},freq5Map={},rawList=[];
  for(let i=1;i<=maxRange;i++){
    const k=PAD2[i],d=eb.details[k]||{};
    scores[k]=d.ebScore??0.5; rawScores[k]=d.ebZ??0; freq5Map[k]=d.freq5||0;
    details[k]={
      ebZ:d.ebZ??0,ebProb:d.ebProb??0,ebLift:d.ebLift??1,ebScore:d.ebScore??0.5,
      ebCount:d.ebCount??0,ebWeighted:d.ebWeighted??0,ebEffectiveN:d.ebEffectiveN??0,
      ebFreqShort:d.ebFreqShort??0,freq5:d.freq5||0,freq:d.ebCount??0,
      gap:d.gap??0,avgGap:d.avgGap,consec:consec[i],excludedRecent:false,removed:false
    };
    rawList.push(k);
  }
  const structuralDraws=extractDrawInts(sourceRows,maxRange,"main");
  const mid=Math.floor(maxRange/2),recentLim=Math.min(30,structuralDraws.length);
  let evenCnt=0,totalCnt=0,lowCnt=0,drawSumTotal=0,drawSumN=0;
  for(let r=0;r<recentLim;r++){
    const d=structuralDraws[r].slice(0,mainSize); if(!d.length) continue;
    let sum=0;
    for(const n of d){ totalCnt++; if((n&1)===0) evenCnt++; if(n<=mid) lowCnt++; sum+=n; }
    drawSumTotal+=sum/d.length; drawSumN++;
  }
  const evenRatio=totalCnt?evenCnt/totalCnt:0.5,lowRatio=totalCnt?lowCnt/totalCnt:0.5;
  const avgValRecent=drawSumN?drawSumTotal/drawSumN:(maxRange+1)/2;
  const canExcludeRecent=Boolean(recentExcludeSet&&recentExcludeSet.size&&rawList.length-recentExcludeSet.size>=Math.min(mainSize,maxRange));
  if(canExcludeRecent) recentExcludeSet.forEach(k=>{ if(details[k]){ details[k].excludedRecent=true; details[k].removed=true; } });
  const eligible=new Set(canExcludeRecent?rawList.filter(k=>!recentExcludeSet.has(k)):rawList);
  const ebOrder=rawList.slice().sort((a,b)=>(rawScores[b]-rawScores[a])||(parseInt(a,10)-parseInt(b,10)));
  const calculatedNums=selectCoveragePool(eb.pool,ebOrder,poolTarget,eligible,gCfg);
  const picked=new Set(calculatedNums);
  rawList.forEach(k=>{ if(!picked.has(k)) details[k].removed=true; });
  return {
    calculatedNums,scores,rawScores,details,freq5Map,
    layerSummaries:{evenRatio,lowRatio,avgValRecent,ebWindow:eb.window,ebShrink:eb.shrink,ebExpected:eb.expected,
      ebPool:calculatedNums.length,stratifiedMix:gCfg.stratifiedMix===true,coverageTarget:Utils.clamp(Number(srcW?.global?.coverageTarget)||0,0,1),poolRatio:calculatedNums.length/Math.max(1,maxRange)}
  };
}
function filterWeightsSignature(w, gameType, poolType) {
  const src = w || (typeof W === "function" ? W() : null) || DEFAULT_WEIGHTS;
  const isSpecialPool = poolType === "spec" && gameType === "lotto";
  const g = isSpecialPool
    ? { ...((src.games && src.games.lotto) || DEFAULT_WEIGHTS.games.lotto || {}), ...(src.special || DEFAULT_WEIGHTS.special || {}) }
    : ((src.games && src.games[gameType]) || DEFAULT_WEIGHTS.games[gameType] || DEFAULT_WEIGHTS.games.lotto);
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n.toFixed(4) : "x"; };
  const keys = ["poolSize","ebWindow","ebShrink",...STRATA_MIX_KEYS];
  const flags = (src?.global?.acceptLastDraw !== false ? "R1" : "R0") + (g.stratifiedMix === true ? ":M1" : ":M0");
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
  const acceptSig = (srcW?.global?.acceptLastDraw !== false) ? "R1" : "R0";
  const cfgSig = _filterSigHash(filterWeightsSignature(srcW, gameType, poolType));
  const dataKey = `${rows.length}:${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}:${rows[0]?.date || ""}`;
  const weightTag = (presetTag ? ("p:" + presetTag) : ("w" + (CVN._weightsVer || 1))) + `:${acceptSig}:${cfgSig}`;
  const key = `${gameType}:${poolType}:${maxRange}:${weightTag}:${dataKey}`;
  const cache = CVN.filterCache;
  if (cache.has(key)) return cache.get(key);
  const result = computeFourLayerFilter(rows, maxRange, poolType, gameType, customWeights, presetTag);
  cache.set(key, result);
  while (cache.size > 64) cache.delete(cache.keys().next().value);
  return result;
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
  const isCvn=isCvnAlgo(algo), useScores=isCvn||opts.randomUseScores===true;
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
  const totalTries=Math.min(maxAttempts,600);
  for(let attempt=0;attempt<totalTries;attempt++){
    const targetDec=compatPats&&compatPats.length>0?compatPats[Math.floor(seededRandom()*compatPats.length)]:null;
    const decLimit=targetDec?targetDec:crc;
    /* Hàng chục không nhập (null) chỉ bị ép = 0 khi chế độ STRICT; nếu không phải null → tự do,
       tránh trường hợp khoá Hàng chục dạng bộ phận + khoá Vị trí làm DFS bế tắc sai. */
    const decMin=targetDec?targetDec:(hasRange?crc.map((v,g)=>v!==null?v:(isStrict?0:null)):null);
    const chosen=new Array(mainSize);
    const decCounts=[0,0,0,0,0,0];
    let nodes=0, maxNodes=3000;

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
        if(useScores){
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

  const isCvn=isCvnAlgo(algo), useScores=isCvn||opts.randomUseScores===true;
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
    if(useScores){
      const usageCount={};
      if(existing) for(let i=0;i<existing.length;i++){ const m=existing[i]?.main; if(m) for(let j=0;j<m.length;j++) usageCount[m[j]]=(usageCount[m[j]]||0)+1; }
      const divPen=(opts.effWeights||W()).global.diversityPenalty??0.55;
      for(let i=0;i<basePool.length;i++){
        const num=basePool[i], used=usageCount[num]||0;
        let s=Math.max(0.01,(numScores[num]||0.1)*Math.pow(1-divPen,used));
        if(needCoverageBoost&&coveredSoFar&&!coveredSoFar.has(num)) s*=1.45;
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
    if(useScores) return pickWeighted(arr,scoreMap);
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

function trySolvePureRandom(ctx,activeLocks,basePool,maxAttempts,opts){
  const { mainSize }=ctx, lockSet=new Set(activeLocks);
  const nonLockedPool=basePool.filter(num=>!lockSet.has(num));
  const lockedCounts=[0,0,0,0,0,0], nonLockedByDec=[[],[],[],[],[],[]];
  for(const num of activeLocks) lockedCounts[Math.min((parseInt(num,10)/10)|0,5)]++;
  for(const num of nonLockedPool) nonLockedByDec[Math.min((parseInt(num,10)/10)|0,5)].push(num);
  const { crc, hasRange, isStrict }=opts;
  for(let attempt=0;attempt<maxAttempts;attempt++){
    const candidate=activeLocks.slice(), usedSet=new Set(activeLocks), decCounts=lockedCounts.slice();
    if(hasRange){
      for(let g=0;g<6;g++){
        const req=crc[g];
        if(req===null||req<=0) continue;
        const need=req-lockedCounts[g];
        if(need<0) return null;
        const sub=nonLockedByDec[g].slice();
        for(let k=0;k<need&&sub.length>0;k++){
          const pick=sub[Math.floor(seededRandom()*sub.length)];
          candidate.push(pick); usedSet.add(pick); decCounts[g]++;
          sub.splice(sub.indexOf(pick),1);
        }
      }
    }
    if(candidate.length<mainSize){
      const avail=nonLockedPool.filter(num=>{
        if(usedSet.has(num)) return false;
        if(!hasRange) return true;
        const g=Math.min((parseInt(num,10)/10)|0,5), req=crc[g]!==null?crc[g]:(isStrict?0:null);
        return req===null||decCounts[g]<req;
      });
      while(candidate.length<mainSize&&avail.length>0){
        const idx=Math.floor(seededRandom()*avail.length), pick=avail[idx];
        candidate.push(pick); usedSet.add(pick); decCounts[Math.min((parseInt(pick,10)/10)|0,5)]++;
        avail.splice(idx,1);
      }
    }
    if(candidate.length!==mainSize) continue;
    candidate.sort((a,b)=>parseInt(a,10)-parseInt(b,10));
    if(new Set(candidate).size!==mainSize) continue;
    if(checkCandidateConstraints(candidate,ctx,opts)) return candidate;
  }
  return null;
}

function isPoolFeasibleForConstraints(poolArr,mainSize,crc,hasRange,isStrict,boundCons,freq5Map,convFreqBounds,conv30Map,uniqueLocks,sum5kBounds=null,constraintOpts={}){
  if(!poolArr||poolArr.length<mainSize) return false;
  const lockSet=new Set(uniqueLocks);
  const allowedSet=new Set();
  for(const n of poolArr){
    const v=parseInt(n,10), g=Math.min((v/10)|0,5);
    const req=hasRange?(crc[g]!==null?crc[g]:(isStrict?0:null)):null;
    if(req===0) continue;
    if(constraintOpts.topCap>0&&(constraintOpts.capCounts?.[n]||0)>=constraintOpts.topCap) continue;
    let overlaps=false;
    if(constraintOpts.maxOverlap!==null&&constraintOpts.maxOverlap!==undefined){
      for(const ts of constraintOpts.existingSets||[]){
        let ov=0; for(const x of ts) if(x===n) ov++;
        if(ov>constraintOpts.maxOverlap){ overlaps=true; break; }
      }
    }
    if(!overlaps) allowedSet.add(n);
  }
  if(uniqueLocks.some(n=>!allowedSet.has(n))) return false;
  const allowedPool=[...allowedSet];
  if(allowedPool.length<mainSize) return false;

  const poolDecCap=[0,0,0,0,0,0], lockDec=[0,0,0,0,0,0], poolFreqHave=[0,0,0,0,0,0];
  const nonLocks=[];
  for(const n of allowedPool){
    const v=parseInt(n,10), g=Math.min((v/10)|0,5);
    poolDecCap[g]++;
    const f=freq5Map[n]||0;
    poolFreqHave[f]=(poolFreqHave[f]||0)+1;
    if(lockSet.has(n)) lockDec[g]++; else nonLocks.push(n);
  }
  const rem=mainSize-uniqueLocks.length;
  if(rem<0) return false;
  if(hasRange){
    let fixedSum=0;
    for(let g=0;g<6;g++){
      const req=crc[g]!==null?crc[g]:(isStrict?0:null);
      if(req!==null){
        if(poolDecCap[g]<req||lockDec[g]>req) return false;
        fixedSum+=req;
      } else fixedSum+=lockDec[g];
    }
    if(fixedSum>mainSize) return false;
  }

  const maxDec=Number(constraintOpts.maxSameDecade)||0;
  if(maxDec>0&&!isStrict){
    let capacity=0;
    for(let g=0;g<6;g++){
      const rangeReq=hasRange&&crc[g]!==null?crc[g]:null;
      const lim=rangeReq!==null?Math.max(maxDec,rangeReq):maxDec;
      if(lockDec[g]>lim) return false;
      capacity+=Math.min(poolDecCap[g]-lockDec[g],lim-lockDec[g]);
    }
    if(capacity<rem) return false;
  }

  const maxParity=Number(constraintOpts.maxSameParity)||0;
  if(maxParity>0){
    let lockEven=0; uniqueLocks.forEach(n=>{ if((parseInt(n,10)&1)===0) lockEven++; });
    const lockOdd=uniqueLocks.length-lockEven;
    if(lockEven>maxParity||lockOdd>maxParity) return false;
    let availEven=0; nonLocks.forEach(n=>{ if((parseInt(n,10)&1)===0) availEven++; });
    const availOdd=nonLocks.length-availEven;
    if(lockEven+availEven<mainSize-maxParity||lockOdd+availOdd<mainSize-maxParity) return false;
  }

  const maxTail=constraintOpts.allowSameTail===false?1:(Number(constraintOpts.maxSameTail)||0);
  if(maxTail>0){
    const lockTail=new Array(10).fill(0), availTail=new Array(10).fill(0);
    uniqueLocks.forEach(n=>lockTail[parseInt(n,10)%10]++);
    nonLocks.forEach(n=>availTail[parseInt(n,10)%10]++);
    let capacity=0;
    for(let t=0;t<10;t++){
      if(lockTail[t]>maxTail) return false;
      capacity+=Math.min(availTail[t],maxTail-lockTail[t]);
    }
    if(capacity<rem) return false;
  }

  const numericNonLocks=nonLocks.map(n=>parseInt(n,10)).sort((a,b)=>a-b);
  const lockSum=uniqueLocks.reduce((s,n)=>s+parseInt(n,10),0);
  if(constraintOpts.ticketSumBounds){
    let minSum=lockSum,maxSum=lockSum;
    for(let i=0;i<rem;i++){ minSum+=numericNonLocks[i]; maxSum+=numericNonLocks[numericNonLocks.length-1-i]; }
    if(minSum>constraintOpts.ticketSumBounds.max||maxSum<constraintOpts.ticketSumBounds.min) return false;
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
      const slots=mainSize-pos;
      if(slots<reqIdx.length-lPtr) return false;
      const maxHi=Math.min(poolSorted.length-slots,lPtr<reqIdx.length?reqIdx[lPtr]:poolSorted.length-slots);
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
    const lock5=uniqueLocks.reduce((s,n)=>s+(freq5Map[n]||0),0);
    const freqs=nonLocks.map(n=>freq5Map[n]||0).sort((a,b)=>a-b);
    let minS=lock5,maxS=lock5;
    for(let i=0;i<rem;i++){ minS+=freqs[i]; maxS+=freqs[freqs.length-1-i]; }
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
  const pureRandom=!isCvn&&gCfg.pureRandom===true, generatorRules=isCvn||!pureRandom;
  const specSep=!!CVN.GAMES[gameType]?.specSeparate;
  const lim=extraOpts.overrideLimits||null;
  const effBestOfN=lim?(lim.bestOfN??6):(gCfg.bestOfN??32);
  const effBestAtt=lim?(lim.bestOfNAttempts??25):(gCfg.bestOfNAttempts??80);
  const effMaxAtt=lim?Math.max(1,Number(lim.maxAttempts)||400):Math.max(1,Number(gCfg.maxAttempts)||1500);
  const eff2OptIter=lim?(lim.twoOptIterations??15):(gCfg.twoOptIterations??40);

  let uniqueLocks=[...new Set((locks||[]).filter(l=>l&&l!==''))];
  if(uniqueLocks.length>mainSize) uniqueLocks=uniqueLocks.slice(0,mainSize);
  const lockSetAll=new Set(uniqueLocks);
  const acceptRecent=generatorRules&&gCfg.acceptLastDraw!==false;
  const recentSet=(generatorRules&&!acceptRecent&&extraOpts.recentMainSet&&extraOpts.recentMainSet.size>0)?extraOpts.recentMainSet:null;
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
  const topCap=pureRandom?0:Math.max(0,parseInt(extraOpts.topCap,10)||0);
  const capCounts={};
  if(topCap>0){
    const skipIdx=Number.isInteger(extraOpts.topCapIgnoreIndex)?extraOpts.topCapIgnoreIndex:-1;
    const topCapRows=Array.isArray(extraOpts.topCapExisting)?extraOpts.topCapExisting:(existing||[]);
    topCapRows.forEach((t,ti)=>{ if(ti===skipIdx||!t||!t.main) return; for(let j=0;j<t.main.length;j++){ const k=t.main[j]; capCounts[k]=(capCounts[k]||0)+1; } });
  }

  const { crc, hasRange, isStrict }=normalizeRangeCons(rangeCons,mainSize);
  const boundNeed=(boundCons||[]).filter(b=>b!==null&&b!==undefined&&b!==''&&!isNaN(b)).map(b=>parseInt(b,10));
  const hasBound=boundNeed.length>0;

  const covTarget=generatorRules?Math.min(1,Math.max(0,Number(extraOpts.coverTarget??gCfg.coverageTarget)||0)):0;
  const poolCoverSet=new Set(pool);
  const coveredSoFar=new Set();
  const coverageRows=Array.isArray(extraOpts.coverageExisting)?extraOpts.coverageExisting:(existing||[]);
  coverageRows.forEach(t=>{ if(t&&t.main) t.main.forEach(n=>{ if(poolCoverSet.has(n)) coveredSoFar.add(n); }); });
  const currentCovRatio=poolCoverSet.size>0?(coveredSoFar.size/poolCoverSet.size):1;
  const needCoverageBoost=generatorRules&&poolCoverSet.size>0&&covTarget>0&&currentCovRatio<covTarget;

  const usageCount={};
  if(existing) for(let i=0;i<existing.length;i++){ const m=existing[i]?.main; if(m) for(let j=0;j<m.length;j++) usageCount[m[j]]=(usageCount[m[j]]||0)+1; }
  const divPen=pureRandom?0:(gCfg.diversityPenalty??0.55);
  const allowSkew=generatorRules&&gCfg.allowSkew===true;
  /* Lệch số: luân phiên hướng lớn (+) / nhỏ (-) theo số dãy đã có để bộ vé đa dạng cấu trúc */
  const skewDir=allowSkew?((((existing||[]).filter(Boolean).length)%2===0)?1:-1):0;
  let scoreMax=0;
  for(let i=1;i<=ctx.maxRange;i++) scoreMax=Math.max(scoreMax,ctx.numScores[PAD2[i]]||0);
  const scoreMid=(ctx.maxRange+1)/2;
  const effScores={};
  for(let i=1;i<=ctx.maxRange;i++){
    const k=PAD2[i], used=usageCount[k]||0, n=parseInt(k,10);
    let s=(ctx.numScores[k]||0)*Math.pow(1-divPen,used);
    if(needCoverageBoost&&!coveredSoFar.has(k)) s*=1.35;
    if(skewDir&&scoreMax>0) s=Math.max(0.01,s+skewDir*scoreMax*0.55*((n-scoreMid)/scoreMid));
    effScores[k]=s;
  }
  ctx.effScores=effScores;
  ctx.sortedCandPool=(ctx.allowedPoolSet?[...ctx.allowedPoolSet]:fullPool).sort((a,b)=>((effScores[b]||0)-(effScores[a]||0))||(parseInt(a,10)-parseInt(b,10)));

  const baseOpts={
    effWeights:effW,
    rangeCons,
    crc, hasRange, isStrict,
    boundCons,
    boundNeed,
    convFreqBounds:(generatorRules||hardConvSum)?(extraOpts.convFreqBounds??null):null,
    sum5kBounds:(generatorRules||hardConvSum)?(extraOpts.sum5kBounds??null):null,
    ticketSumBounds:generatorRules?(extraOpts.ticketSumBounds??null):null,
    maxSameParity:generatorRules?(allowSkew?0:(gCfg.maxSameParity??4)):0,
    maxSameTail:generatorRules?(gCfg.maxSameTail??3):0,
    allowConsecutive:generatorRules?gCfg.allowConsecutive!==false:true,
    allowSameTail:generatorRules?gCfg.allowSameTail!==false:true,
    maxSameDecade:generatorRules?(allowSkew?0:(gCfg.maxSameDecade??3)):0,
    maxOverlap:generatorRules?(gCfg.maxOverlap??2):null,
    randomUseScores:!isCvn&&!pureRandom,
    topCap, capCounts,
    forbiddenSigs,
    existing,
    existingSets,
    _existingCoveredByForbidden:true,
    needCoverageBoost,
    coveredSoFar
  };

  if(!isCvn){
    if(!isPoolFeasibleForConstraints(fullPool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,baseOpts.convFreqBounds,ctx.conv30Map,uniqueLocks,baseOpts.sum5kBounds,baseOpts)){
      return { set:null, tier:'none' };
    }
    if(pureRandom){
      const r=trySolvePureRandom(ctx,uniqueLocks,fullPool,effMaxAtt,baseOpts);
      return r?{ set:r, tier:'random-pure' }:{ set:null, tier:'none' };
    }
    let bestTicket=null, bestScore=-1;
    const evalScore=arr=>arr.reduce((sum,num)=>sum+(ctx.effScores[num]??1),0);
    for(let n=0;n<effBestOfN;n++){
      const r=trySolve(ctx,'algo4',uniqueLocks,fullPool,effBestAtt,baseOpts);
      if(!r) continue;
      let bestCand=r, sc=evalScore(r);
      if(gCfg.twoOptEnable){
        const r2=localSearch2Opt(r,ctx,eff2OptIter,uniqueLocks,baseOpts);
        if(!forbiddenSigs.has(r2.join(','))){ bestCand=r2; sc=evalScore(r2); }
      }
      const rankSc=sc*(0.99+seededRandom()*0.02);
      if(rankSc>bestScore&&!forbiddenSigs.has(bestCand.join(','))){ bestScore=rankSc; bestTicket=bestCand; }
    }
    if(bestTicket) return { set:bestTicket, tier:'best-of-N' };
    const retry=trySolve(ctx,'algo4',uniqueLocks,fullPool,effMaxAtt,baseOpts);
    return retry?{ set:retry, tier:'retry-same-constraints' }:{ set:null, tier:'none' };
  } else {
    const poolFeasible=isPoolFeasibleForConstraints(pool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,baseOpts.convFreqBounds,ctx.conv30Map,uniqueLocks,baseOpts.sum5kBounds,baseOpts);
    const smallSpecPool=specSep&&useRestrictedPool&&pool.length<=mainSize+3&&((existing||[]).filter(Boolean).length>=combCountSmall(pool.length,mainSize));
    if(poolFeasible){
      let bestTicket=null, bestScore=-1;
      const evalScore=arr=>{
        let s=0;
        for(let i=0;i<arr.length;i++){
          const num=arr[i];
          s+=ctx.effScores[num]??ctx.numScores[num]??0;
        }
        return s;
      };
      for(let n=0;n<effBestOfN;n++){
        const r=trySolve(ctx,algo,uniqueLocks,pool,effBestAtt,baseOpts);
        if(r){
          let bestCand=r, sc=evalScore(r);
          if(gCfg.twoOptEnable){
            const r2=localSearch2Opt(r,ctx,eff2OptIter,uniqueLocks,baseOpts);
            if(!forbiddenSigs.has(r2.join(','))){ bestCand=r2; sc=evalScore(r2); }
          }
          /* Chấm điểm có dao động nhỏ (±1%) để các dãy gần bằng điểm không phải lúc nào cũng
             chọn đúng một dãy tất định — bấm Tạo lại sẽ ra bộ khác thay vì lặp y hệt. */
          const rankSc=sc*(0.99+seededRandom()*0.02);
          if(rankSc>bestScore&&!forbiddenSigs.has(bestCand.join(','))){ bestScore=rankSc; bestTicket=bestCand; }
        }
      }
      if(bestTicket) return { set:bestTicket, tier:'best-of-N' };

      let r=trySolve(ctx,algo,uniqueLocks,pool,effMaxAtt,baseOpts);
      if(r) return { set:r, tier:'retry-same-constraints' };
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
      const prevPool=ctx.allowedPoolSet, prevSorted=ctx.sortedCandPool;
      ctx.allowedPoolSet=null;
      ctx.sortedCandPool=fullPool.slice().sort((a,b)=>((effScores[b]||0)-(effScores[a]||0))||(parseInt(a,10)-parseInt(b,10)));
      try{
        if(isPoolFeasibleForConstraints(fullPool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,baseOpts.convFreqBounds,ctx.conv30Map,uniqueLocks,baseOpts.sum5kBounds,baseOpts)){
          const r=trySolve(ctx,algo,uniqueLocks,fullPool,500,baseOpts);
          if(r) return { set:r, tier:'pool-expanded' };
        }
      } finally {
        ctx.allowedPoolSet=prevPool;
        ctx.sortedCandPool=prevSorted;
      }
    }
    if(!hardConvSum&&isPoolFeasibleForConstraints(fullPool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,null,ctx.conv30Map,uniqueLocks,null,{...baseOpts,convFreqBounds:null,sum5kBounds:null,ticketSumBounds:null})){
      const r=trySolve(ctx,algo,uniqueLocks,fullPool,350,{ ...baseOpts, convFreqBounds:null, sum5kBounds:null, ticketSumBounds:null });
      if(r) return { set:r, tier:'no-bound' };
    }
    if((hasBound||hasRange)&&!hardConvSum){
      const r=trySolve(ctx,algo,uniqueLocks,fullPool,200,{ ...baseOpts, rangeCons:[], crc:[null,null,null,null,null,null], hasRange:false, isStrict:false, boundCons:[], boundNeed:[], convFreqBounds:null, sum5kBounds:null, ticketSumBounds:null, maxSameParity:0, maxSameTail:0, allowSameTail:true, allowConsecutive:true, maxSameDecade:0, maxOverlap:null, topCap:0, capCounts:null });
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
  const { algo, locks, effectiveLocks, rangeCons, boundCons, specLock, selectedSpec, basePool, extraOpts }=ctx;
  const rows=CVN.online[CVN.currentType]||[], top=rows[0], fbt=CVN.feasible[CVN.currentType];
  const ew=extraOpts?.effWeights;
  const period=Math.max(Number(ew?.games?.[CVN.currentType]?.ebWindow)||350,CVN.GAMES[CVN.currentType]?.specSeparate?Number(ew?.special?.ebWindow)||350:0);
  const randomMode=!isCvnAlgo(algo), pureRandom=randomMode&&ew?.global?.pureRandom===true;
  const randomConfig=randomMode?JSON.stringify({
    pureRandom,
    maxAttempts:ew?.global?.maxAttempts||1500,
    ...(pureRandom?{}:{
      seed:ew?.global?.seed||0,
      allowConsecutive:ew?.global?.allowConsecutive!==false,
      allowSameTail:ew?.global?.allowSameTail!==false,
      maxSpecRepeat:ew?.global?.maxSpecRepeat||2,
      maxSameParity:ew?.global?.maxSameParity??5,
      maxSameTail:ew?.global?.maxSameTail??3,
      maxSameDecade:ew?.global?.maxSameDecade??4,
      maxOverlap:ew?.global?.maxOverlap??3,
      ticketSum:ew?.global?.ticketSum?.[CVN.currentType]||null,
      sum5k:ew?.global?.sumBound5K?.[CVN.currentType]||null,
      conv30:ew?.global?.convFreq30Target?.[CVN.currentType]||null,
      bestOfN:ew?.global?.bestOfN??32,
      bestOfNAttempts:ew?.global?.bestOfNAttempts??80,
      twoOptEnable:ew?.global?.twoOptEnable!==false,
      twoOptIterations:ew?.global?.twoOptIterations??40,
      diversityPenalty:ew?.global?.diversityPenalty??0.55,
      coverageTarget:ew?.global?.coverageTarget??0.92,
      allowSkew:ew?.global?.allowSkew===true
    })
  }):'';
  return JSON.stringify({
    t:CVN.currentType, a:algo, ln:getActiveTicketLines(), l:locks, el:effectiveLocks, rc:rangeCons, bc:boundCons, sl:specLock,
    ss:selectedSpec, bp:randomMode?[]:basePool, sp:randomMode?[]:(extraOpts.specPool||[]), cf:extraOpts.convFreqBounds, s5:extraOpts.sum5kBounds, hc:extraOpts.hardConvSum,
    ts:extraOpts.ticketSumBounds, wv:randomMode?0:(CVN._weightsVer||1), dv:CVN._dataVer||1, tc:pureRandom?0:(extraOpts.topCap||0),
    ald:pureRandom?true:(ew?.global?.acceptLastDraw!==false), rg:randomConfig,
    per:randomMode?0:period, fp:randomMode?'':(fbt?.presetTag||''), top:(top?.date||'')+'|'+(top?.main||[]).join(','),
    dl:(CVN.deletedHistory[CVN.currentType]||[]).length,
    ps:document.getElementById('predictSizeSelect')?.value||'1'
  });
}
function buildPredictionContext(options={}){
  const type=CVN.currentType, cfg=CVN.GAMES[type], rows=CVN.online[type]||[];
  const algo=document.getElementById('algoSelect').value;
  const isCvn=isCvnAlgo(algo), resolvedPreset=resolveWeightsForTag(algo);
  const effWeights=resolvedPreset.weights, presetTag=resolvedPreset.tag;
  const pureRandom=!isCvn&&effWeights.global.pureRandom===true, generatorRules=isCvn||!pureRandom;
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
  if(!convFreqBounds&&generatorRules) convFreqBounds=normalizeConv30Range(gCfg.convFreq30Target?.[type]);

  let sum5kBounds=parseSum5KExpr(rawSum5k);
  if(!sum5kBounds&&generatorRules&&gCfg.sumBound5K?.[type]){
    const sb=gCfg.sumBound5K[type];
    if(Number.isFinite(sb.min)&&Number.isFinite(sb.max)) sum5kBounds={ min:sb.min, max:sb.max };
  }
  const hardConvSum=Boolean((rawConv30&&rawConv30!=='-'?convFreqBounds:null)||(rawSum5k?sum5kBounds:null));
  const ticketSumBounds=(generatorRules&&gCfg.ticketSum?.[type])?gCfg.ticketSum[type]:null;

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
  let specScores={}, specPool=[];

  if(isCvn){
    const fbt=CVN.feasible[type];
    const period=Math.max(Number(effWeights.games?.[type]?.ebWindow)||350,(cfg.hasSpec&&cfg.specSeparate)?Number(effWeights.special?.ebWindow)||350:0);
    const targetTag=presetTag||'';
    const curWVer=CVN._weightsVer||1, curDVer=CVN._dataVer||1;
    const sigMain=filterWeightsSignature(effWeights,type,'main');
    const sigSpec=(cfg.hasSpec&&cfg.specSeparate)?filterWeightsSignature(effWeights,type,'spec'):'';
    const canReuseFbt=Boolean(
      fbt && fbt.presetTag===targetTag &&
      fbt.weightsVer===curWVer &&
      fbt.dataVer===curDVer &&
      fbt.mainSig===sigMain &&
      fbt.scannedPeriod===ebScanRowCount(rows,type,effWeights,period) &&
      fbt.calculatedMain?.length>0 && fbt.scores && Object.keys(fbt.scores).length>0
    );
    let filterRes=null;
    if(canReuseFbt){
      filterRes={ calculatedNums:fbt.calculatedMain, scores:fbt.scores, details:fbt.details||{} };
    } else {
      /* Dàn phủ dùng toàn bộ cửa sổ EB của hồ sơ. */
      filterRes=runFourLayerFilter(rowsForMain,cfg.max,'main',type,effWeights,targetTag);
    }
    for(let i=1;i<=cfg.max;i++){ const k=pad2(i); numScores[k]=filterRes.scores[k]??0.5; }
    const selectedMain=(fbt?.selectedMain||[]).slice(), selectedSpec=(fbt?.selectedSpec||[]).slice();
    const poolNums=(filterRes.calculatedNums||[]).slice();
    const selectedAsPool=selectedMain.length>cfg.size||(selectedMain.length===cfg.size&&fbt?.selectionMode==='pool');
    if(selectedAsPool) basePool=[...selectedMain];
    else {
      /* Dàn nguồn = dàn phủ EB (∪ số người dùng đã nạp) để vé luôn bám mô hình phủ */
      const merged=poolNums.slice();
      selectedMain.forEach(s=>{ if(!merged.includes(s)) merged.push(s); });
      basePool=merged.length>=cfg.size?merged:[];
      if(selectedMain.length>0){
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
    }

    if(cfg.hasSpec&&cfg.specSeparate){
      if(canReuseFbt&&fbt.specSig===sigSpec&&fbt.specScores&&Object.keys(fbt.specScores).length>0&&fbt.calculatedSpec?.length>0){
        specScores=fbt.specScores;
        specPool=(fbt.calculatedSpec||[]).slice();
      } else {
        const specRes=runFourLayerFilter(rows,cfg.specMax,'spec',type,effWeights,targetTag);
        specScores=specRes.scores;
        specPool=(specRes.calculatedNums||[]).slice();
      }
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
  /* Chặn dồn top: 0 = tự động đủ chỗ cho mọi số trong dàn xuất hiện đều qua bộ vé
     (ceil(tổng ô ÷ cỡ dàn)); người dùng đặt 1–6 thì tôn trọng, kèm cảnh báo nếu thiếu chỗ. */
  const userCap=Math.max(0,parseInt(gCfg.topCap,10)||0);
  const ticketCount=parseInt(document.getElementById('predictSizeSelect')?.value,10)||1;
  const slotNeed=Math.max(1,Number(options.slotNeed)||getActiveTicketLines()*ticketCount*cfg.size);
  const poolLen=isCvn?basePool.length:(pureRandom?0:cfg.max);
  const runtimePool=isCvn?basePool.slice():(pureRandom?[]:Array.from({length:cfg.max},(_,i)=>PAD2[i+1]));
  let topCap=pureRandom?0:userCap;
  if(!pureRandom&&!userCap&&poolLen>0) topCap=Math.max(1,Math.ceil(slotNeed/poolLen));
  const capInfeasible=!pureRandom&&userCap>0&&poolLen>0&&userCap*poolLen<slotNeed;
  const coverTarget=pureRandom?0:(Number(gCfg.coverageTarget)||0);
  CVN._lastPool={ game:type, pool:runtimePool, topCap, coverTarget, slotNeed };
  initRngSeed(null,pureRandom);
  return {
    cfg, rows, algo, locks, rangeCons, boundCons, specLock,
    selectedSpec:selectedSpecPool, basePool, effectiveLocks, mainCtx, specCtx,
    extraOpts:{ convFreqBounds, sum5kBounds, ticketSumBounds, effWeights, presetTag, recentMainSet, recentSpecSet, hardConvSum, pureRandom, topCap, coverTarget, poolSize:poolLen, slotNeed, capInfeasible, specPool }
  };
}

function pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores, specPool=[], mainSig, specCount=null, delFull=null, gameType=CVN.currentType, recentSpecSet=null, acceptLastDraw=null, repeatCap=null, pureRandom=false, weights=null }){
  if(!cfg||!cfg.hasSpec||!cfg.specSeparate) return '';
  if(specLock){
    if(specCount) specCount[specLock]=(specCount[specLock]||0)+1;
    return specLock;
  }
  const deletedSet=delFull||getDeletedFullSignatureSet(gameType);
  const notDeleted=s=>!deletedSet.has(`${mainSig}|${s}`);
  const gw=weights?.global||(typeof W==='function'&&W()?.global)||{};
  const acceptRecent=!pureRandom&&((acceptLastDraw!==null&&acceptLastDraw!==undefined)?(acceptLastDraw!==false):(gw.acceptLastDraw!==false));
  const notRecent=s=>(acceptRecent||!recentSpecSet||!recentSpecSet.has(s));
  const maxSpecRepeat=pureRandom?Infinity:Math.max(1,parseInt(repeatCap??gw.maxSpecRepeat,10)||2);
  const baseAllSpec=Array.from({length:cfg.specMax},(_,i)=>PAD2[i+1]);
  const allSpecNoRec=baseAllSpec.filter(notRecent);
  const allSpec=allSpecNoRec.length?allSpecNoRec:baseAllSpec;
  let sNum='';
  if(!isCvnAlgo(algo)){
    const source=pureRandom?baseAllSpec:allSpec;
    const avail=specCount?source.filter(s=>(specCount[s]||0)<maxSpecRepeat&&notDeleted(s)):source.filter(notDeleted);
    const pool=avail.length?avail:(source.filter(notDeleted).length?source.filter(notDeleted):source);
    sNum=pool[Math.floor(seededRandom()*pool.length)];
  } else if(Array.isArray(selectedSpec)&&selectedSpec.length>0){
    const selFiltered=selectedSpec.filter(notRecent);
    const selBase=selFiltered.length?selFiltered:selectedSpec;
    const avail=specCount?selBase.filter(s=>(specCount[s]||0)<maxSpecRepeat&&notDeleted(s)):selBase.filter(notDeleted);
    const availSoft=avail.length?avail:selBase.filter(notDeleted);
    const pool=availSoft.length?availSoft:selBase;
    sNum=pickWeighted(pool,specScores||{});
  } else {
    const activePool=(Array.isArray(specPool)&&specPool.length?specPool:allSpec).filter(notRecent);
    const poolBase=activePool.length?activePool:allSpec;
    const avail=specCount?poolBase.filter(s=>(specCount[s]||0)<maxSpecRepeat&&notDeleted(s)):poolBase.filter(notDeleted);
    let pool=avail.length?avail:[];
    if(!pool.length){
      const expanded=allSpec.filter(s=>(!specCount||(specCount[s]||0)<maxSpecRepeat)&&notDeleted(s));
      pool=expanded.length?expanded:poolBase.filter(notDeleted);
    }
    if(!pool.length) pool=poolBase.length?poolBase:allSpec;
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
  const tierCounts={ 'best-of-N':0, 'random-pure':0, 'retry-same-constraints':0, 'pool-expanded':0, 'no-bound':0, 'locks-only':0, 'random-fallback':0, 'relaxed-overlap':0 }, labels=['A','B','C','D','E','F'];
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
            rowDiv.innerHTML=`<div class="predict-row-label">${labels[l]}</div><div class="predict-fail-hint">⛔ Không tạo được dãy thỏa các khoá/ràng buộc đã nhập — hãy nới khoảng.</div>`;
            completed++;
            continue;
          }
          const sNum=(cfg.hasSpec&&cfg.specSeparate)
            ? pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores:specCtx?.numScores, specPool:extraOpts.specPool, mainSig:result.set.join(','), specCount, delFull, gameType:jobGame, recentSpecSet:extraOpts.recentSpecSet, acceptLastDraw:extraOpts.effWeights?.global?.acceptLastDraw, repeatCap:extraOpts.effWeights?.global?.maxSpecRepeat, pureRandom:extraOpts.pureRandom===true, weights:extraOpts.effWeights })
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
    const fallbacks=(tierCounts['no-bound']||0)+(tierCounts['locks-only']||0)+(tierCounts['random-fallback']||0)+(tierCounts['none']||0);
    const adjustments=(tierCounts['pool-expanded']||0)+(tierCounts['relaxed-overlap']||0);
    const topCapNow=parseInt(extraOpts.topCap,10)||0;
    let capOver=0;
    if(topCapNow>0&&tierCounts['locks-only']===0&&tierCounts['random-fallback']===0){
      const cnt={};
      CVN.predictions.forEach(p=>{ if(p&&Array.isArray(p.main)) p.main.forEach(n=>cnt[n]=(cnt[n]||0)+1); });
      Object.keys(cnt).forEach(n=>{ if(cnt[n]>topCapNow) capOver++; });
    }
    if(fallbacks>0||adjustments>0||capOver>0||extraOpts.capInfeasible){
      const warn=document.createElement('div'); warn.className='predict-fallback-warn';
      const parts=[];
      if(adjustments>0) parts.push(`ℹ️ Điều chỉnh mềm: ${adjustments} hàng`);
      if(tierCounts['pool-expanded']>0) parts.push(`mở rộng ngoài dàn phủ: ${tierCounts['pool-expanded']}`);
      if(tierCounts['relaxed-overlap']>0) parts.push(`nới Trùng tối đa: ${tierCounts['relaxed-overlap']}`);
      if(fallbacks>0) parts.push(`🚨 Fallback cứng: ${fallbacks} hàng`);
      if(tierCounts['no-bound']>0) parts.push(`bỏ Tổng vé, QĐ30K và Tổng 5K: ${tierCounts['no-bound']}`);
      if(tierCounts['locks-only']>0) parts.push(`chỉ giữ Khoá số: ${tierCounts['locks-only']}`);
      if(tierCounts['random-fallback']>0) parts.push(`ngẫu nhiên, bỏ ràng buộc cấu trúc: ${tierCounts['random-fallback']}`);
      if(tierCounts['none']>0) parts.push(`không thỏa QĐ 30K / Tổng 5K: ${tierCounts['none']}`);
      if(capOver>0) parts.push(`⚠️ ${capOver} số vượt Chặn dồn top (${topCapNow})`);
      if(extraOpts.capInfeasible) parts.push(`⚠️ Chặn dồn top ${topCapNow} × dàn ${extraOpts.poolSize} < ${extraOpts.slotNeed} ô — không đủ chỗ phủ dàn`);
      const hint=fallbacks>0?'Ràng buộc quá chặt — hãy nới lỏng trong Khoá hoặc Cài đặt':'Dãy vẫn được tạo thành công; điều chỉnh mềm không được tính là fallback.';
      warn.innerHTML=`<b>Chú ý:</b> ${parts.join(' • ')}<br><span style="color:var(--muted);font-size:.58rem">${hint}</span>`;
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

/* Mỗi hồ sơ giữ giới hạn phủ riêng, nhưng vẫn dùng chung lịch sử trùng toàn bộ. */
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
  container.innerHTML='<div class="prediction-progress"><span id="predictionProgressText">Chuẩn bị chia vé theo hồ sơ phủ…</span><div class="prediction-progress-track"><div class="prediction-progress-fill" id="predictionProgressFill"></div></div><button type="button" class="prediction-cancel" data-action="cancel-predict">Dừng</button></div>';
  await yieldPredictionFrame();
  const PRESET_TAGS=Object.keys(ALGO_PRESETS), labels=['A','B','C','D','E','F'];
  const presetNames=PRESET_TAGS.map(tag=>ALGO_PRESETS[tag].label.replace(/^\S+\s/,'').split(' · ')[0]);
  const tickets=parseInt(document.getElementById('predictSizeSelect')?.value,10)||1;
  const lpt=getActiveTicketLines();
  if(CVN.tabStates[jobGame]) CVN.tabStates[jobGame].activeLines=lpt;
  const totalRows=tickets*lpt;
  const algoSel=document.getElementById('algoSelect'), prevAlgo=algoSel?algoSel.value:DEFAULT_PREDICTION_ALGO;
  let completed=0, failed=0;
  const tierCounts={'best-of-N':0,'random-pure':0,'retry-same-constraints':0,'pool-expanded':0,'no-bound':0,'locks-only':0,'random-fallback':0,'relaxed-overlap':0};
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
    const ctxCache={}, rowsByPreset={}, specCountsByTicket={};
    const ctxForTag=tag=>{
      if(!ctxCache[tag]){
        if(algoSel) algoSel.value='algo1_'+tag;
        const tagIndex=PRESET_TAGS.indexOf(tag);
        const profileRows=Math.floor(totalRows/PRESET_TAGS.length)+(tagIndex<totalRows%PRESET_TAGS.length?1:0);
        ctxCache[tag]=buildPredictionContext({slotNeed:Math.max(1,profileRows*CVN.GAMES[jobGame].size)});
      }
      return ctxCache[tag];
    };
    for(let gi=0;gi<totalRows&&!job.cancelled&&CVN.currentType===jobGame;gi++){
      const tag=PRESET_TAGS[gi%PRESET_TAGS.length];
      const ctx=ctxForTag(tag);
      const { cfg, algo, rangeCons, boundCons, specLock, selectedSpec, basePool, effectiveLocks, mainCtx, specCtx, extraOpts }=ctx;
      const profileRows=rowsByPreset[tag]||(rowsByPreset[tag]=[]);
      const result=solvePredictions(mainCtx,algo,effectiveLocks,rangeCons,boundCons,CVN.predictions,basePool,{
        ...extraOpts,topCapExisting:profileRows,coverageExisting:profileRows
      });
      tierCounts[result.tier]=(tierCounts[result.tier]||0)+1;
      if(!result.set){
        CVN.predictions[gi]=null;
        markPredFail(gi,true);
        failed++;
      } else {
        let sNum='';
        if(cfg.hasSpec&&cfg.specSeparate){
          const tIdx=Math.floor(gi/lpt);
          const specCount=specCountsByTicket[tIdx]||(specCountsByTicket[tIdx]={});
          sNum=pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores:specCtx?.numScores, specPool:extraOpts.specPool, mainSig:result.set.join(','), specCount, delFull, gameType:jobGame, recentSpecSet:extraOpts.recentSpecSet, acceptLastDraw:extraOpts.effWeights?.global?.acceptLastDraw, repeatCap:extraOpts.effWeights?.global?.maxSpecRepeat, pureRandom:extraOpts.pureRandom===true, weights:extraOpts.effWeights });
        }
        CVN.predictions[gi]=(cfg.hasSpec&&cfg.specSeparate)?{ main:result.set, spec:sNum }:{ main:result.set };
        profileRows.push(CVN.predictions[gi]);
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
    const usedTags=Object.keys(ctxCache),unionPool=[...new Set(usedTags.flatMap(t=>ctxCache[t].basePool||[]))];
    const topCaps=usedTags.map(t=>parseInt(ctxCache[t]?.extraOpts?.topCap,10)||0);
    CVN._lastPool={game:jobGame,pool:unionPool,topCap:Math.max(0,...topCaps),coverTarget:Math.max(0,...usedTags.map(t=>Number(ctxCache[t]?.extraOpts?.coverTarget)||0)),slotNeed:totalRows*CVN.GAMES[jobGame].size,label:`Phủ hợp nhất ${PRESET_TAGS.length} hồ sơ`};
    renderPredictionBox();
    const warnParts=[];
    if(tierCounts['pool-expanded']) warnParts.push(`Điều chỉnh mềm · mở rộng ngoài dàn phủ: ${tierCounts['pool-expanded']} hàng`);
    if(tierCounts['relaxed-overlap']) warnParts.push(`Điều chỉnh mềm · nới Trùng tối đa: ${tierCounts['relaxed-overlap']} hàng`);
    if(tierCounts['no-bound']) warnParts.push(`Fallback cứng · bỏ Tổng vé/QĐ30K/Tổng 5K: ${tierCounts['no-bound']} hàng`);
    if(tierCounts['locks-only']) warnParts.push(`Fallback cứng · chỉ giữ Khoá số: ${tierCounts['locks-only']} hàng`);
    if(tierCounts['random-fallback']) warnParts.push(`Fallback cứng · ngẫu nhiên, bỏ ràng buộc cấu trúc: ${tierCounts['random-fallback']} hàng`);
    if(tierCounts['none']) warnParts.push(`Fallback cứng · không thỏa khoá cứng: ${tierCounts['none']} hàng`);
    usedTags.forEach(tag=>{
      const cap=parseInt(ctxCache[tag]?.extraOpts?.topCap,10)||0;
      if(cap<=0) return;
      const counts={};
      (rowsByPreset[tag]||[]).forEach(p=>{ if(p&&Array.isArray(p.main)) p.main.forEach(n=>counts[n]=(counts[n]||0)+1); });
      const over=Object.keys(counts).filter(n=>counts[n]>cap).length;
      if(over) warnParts.push(`${presetNames[PRESET_TAGS.indexOf(tag)]}: ${over} số vượt Chặn dồn top ${cap} riêng của hồ sơ`);
    });
    if(warnParts.length){
      const warn=document.createElement('div');warn.className='predict-fallback-warn';
      warn.innerHTML=`<b>Chú ý khi chia ${PRESET_TAGS.length} hồ sơ:</b> ${warnParts.join(' • ')}<br><span style="color:var(--muted);font-size:.58rem">Các mức Giới hạn/Phủ khác nhau được áp dụng riêng; kiểm tra lại trước khi lưu vé.</span>`;
      container.appendChild(warn);
    }
    if(typeof updateSidebarPoolBadge==='function') updateSidebarPoolBadge();
    saveTabState();
    if(failed>0) Utils.toast(`Đã chia ${completed-failed}/${completed} hàng theo ${PRESET_TAGS.length} hồ sơ phủ; ${failed} hàng chưa thỏa khoá.`,'warning',4500);
    else Utils.toast(`Đã chia ${completed} hàng theo ${PRESET_TAGS.length} hồ sơ phủ (${presetNames.join(' · ')}).`,'success',3600);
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
    +(hasAny?`<button type="button" class="btn-mini-pill" data-action="copy-ticket-sms" data-ticket="${t}">📋 Copy mẫu</button>`:'')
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
    const avgSum=Math.round(sumTotal/validCount);
    const strip=document.createElement('div'); strip.className='predict-summary-strip';
    strip.innerHTML=`<span>Dãy: <b>${validCount}/${total}</b></span><span title="Số riêng biệt đã xuất hiện trên toàn dải số của đài">Phủ toàn dải: <b>${uniqueNums.size}/${cfg.max}</b></span><span>Lẻ/Chẵn: <b>${oddCount}/${evenCount}</b></span><span>TB Tổng: <b>${avgSum}</b></span><span title="Xác suất trùng khớp mức cao nhất của MỖI dãy ở mỗi kỳ">1 dãy ≈ <b>1/${Odds.jackpotOdds(CVN.currentType)}</b></span>`;
    container.appendChild(strip);
  }
}
/* Lý do slot trống: chỉ hiển thị khi Khoá QĐ/Tổng + dữ liệu hiện tại trùng thời điểm ghi nhận */
function getPredLockSig(){
  const q=document.getElementById('convFreq30LockInput'), s=document.getElementById('sumBound5KLockInput'), rows=CVN.online[CVN.currentType]||[];
  const dataSig=getOnlineDataSig({[CVN.currentType]:rows});
  return `${CVN.currentType}|${dataSig}|${q?q.value.trim():''}|${s?s.value.trim():''}`;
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
          ? `<div class="predict-row-label">${labels[l]}</div><div class="predict-fail-hint">⛔ ${escapeHtml(failMsg)}</div><button class="action-inline-btn" style="border-color:var(--green);color:var(--green)" data-action="regen-pred" data-index="${gi}">🆕 Tạo</button>`
          : `<div class="predict-row-label">${labels[l]}</div><div class="predict-slot-empty">— Slot trống —</div><button class="action-inline-btn" style="border-color:var(--green);color:var(--green)" data-action="regen-pred" data-index="${gi}">🆕 Tạo</button>`;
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
    ? pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores:specCtx?.numScores, specPool:extraOpts.specPool, mainSig:result.set.join(','), specCount, delFull:getDeletedFullSignatureSet(CVN.currentType), gameType:CVN.currentType, recentSpecSet:extraOpts.recentSpecSet, acceptLastDraw:extraOpts.effWeights?.global?.acceptLastDraw, repeatCap:extraOpts.effWeights?.global?.maxSpecRepeat, pureRandom:extraOpts.pureRandom===true, weights:extraOpts.effWeights })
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
  if(!confirm('Xoá toàn bộ phân tích vé + khoá + hàng + biên?\n(Kết quả lọc EB vẫn được giữ nguyên)')) return;
  if(CVN._predictionJob) CVN._predictionJob.cancelled=true;
  const st=CVN.tabStates[CVN.currentType];
  st.mainLock=[]; st.specLock=''; st.rangeLock=[]; st.boundLock=[]; st.convFreq30Lock=''; st.sumBound5KLock=''; st.preds=[]; st.algo=DEFAULT_PREDICTION_ALGO; st.size='1'; st.lines='6'; st.activeLines=6;
  CVN.predictions=[]; CVN.predFail={}; CVN.activeTestIndex=-1; CVN.matchInspectIndex=-1; CVN.convInspectIndex=-1;
  const tSet=CVN.testSets[CVN.currentType]; tSet.main=[]; if(tSet.spec!==undefined) tSet.spec=null;
  renderLockInputs(); document.getElementById('predictContainer').innerHTML='';
  if(typeof renderMatrix==='function') renderMatrix();
  Utils.toast('Đã reset vé + khoá (Kết quả lọc EB giữ nguyên)','success');
};

