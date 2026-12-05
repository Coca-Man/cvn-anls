"use strict";
/* ==================================================================
   CVN SYSTEM — RANDOM GENERATOR · SOLVER (V0001)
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
  /* mulberry32: phân phối đều hơn LCG ở chuỗi dài, vẫn tất định theo seed cấu hình */
  _seed=(_seed+0x6D2B79F5)>>>0;
  let t=_seed;
  t=Math.imul(t^(t>>>15),t|1);
  t^=t+Math.imul(t^(t>>>7),t|61);
  return ((t^(t>>>14))>>>0)/4294967296;
}
/* Điểm cân bằng cấu trúc của một dãy (0–1): tổng quanh tâm, chẵn/lẻ, trải hàng
   chục, trải đuôi và hạn chế số liền kề. Chỉ mô tả hình dạng dãy, không dự đoán. */
function rowBalanceQuality(arr,maxRange){
  const n=arr.length;
  if(!n) return 0;
  const vals=arr.map(v=>parseInt(v,10)).sort((a,b)=>a-b);
  let sum=0, evens=0, cons=0;
  const decs=new Set(), tails=new Set();
  for(let i=0;i<n;i++){
    const v=vals[i];
    sum+=v;
    if((v&1)===0) evens++;
    decs.add(Math.min((v/10)|0,5));
    tails.add(v%10);
    if(i&&v-vals[i-1]===1) cons++;
  }
  const target=n*(maxRange+1)/2;
  const span=Math.max(1,n*(maxRange-1)/2);
  const sumQ=1-Math.min(1,Math.abs(sum-target)/span);
  const parQ=1-Math.abs(evens-n/2)/Math.max(1,n/2);
  const decQ=Math.min(1,decs.size/Math.min(6,n));
  const tailQ=Math.min(1,tails.size/Math.min(10,n));
  const consQ=1-Math.min(1,cons/Math.max(1,n-1));
  return Math.max(0,0.40*sumQ+0.24*parQ+0.20*decQ+0.10*tailQ+0.06*consQ);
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

/* ═══ 3.2B — THỐNG KÊ MÔ TẢ BÓNG ═══ */
function getGameExpectedPresence(gameType, poolType = "main", maxRange = CVN.GAMES[gameType]?.max || 0) {
  const cfg = CVN.GAMES[gameType];
  if (!cfg) return 0;
  if (poolType === "spec" && cfg.specSeparate) return 1 / cfg.specMax;
  const size = cfg.size, k = cfg.max || maxRange;
  if (gameType === "power") return 1 - ((k - size) / k) * ((k - 1) / k);
  return size / k;
}

function getRecentDrawSet(rows, maxRange, poolType = "main", gameType = CVN.currentType) {
  const set = new Set();
  if (!rows || !rows.length) return set;
  const meta = getRowMeta(rows[0]);
  if (poolType === "spec") {
    if (Number.isFinite(meta.specInt) && meta.specInt >= 1 && meta.specInt <= maxRange) set.add(PAD2[meta.specInt]);
    return set;
  }
  for (let j = 0; j < meta.mainInts.length; j++) {
    const v = meta.mainInts[j];
    if (v >= 1 && v <= maxRange) set.add(PAD2[v]);
  }
  return set;
}

function computeBallStats(rows, maxRange, poolType = "main", gameType = CVN.currentType, period = 30) {
  const sourceRows = rows || [];
  if (!sourceRows.length || !maxRange) {
    return { calculatedNums: [], details: {}, freq5Map: {}, summary: { evenRatio: .5, lowRatio: .5, avgValRecent: 0, window: 0 } };
  }
  rows = getRowsForPool(sourceRows, poolType, gameType);
  const windowLength = Math.min(sourceRows.length, Math.max(1, parseInt(period, 10) || 30));
  const fullDraws = extractDrawInts(rows, maxRange, poolType);
  const draws = fullDraws.slice(0, windowLength);
  const counts = new Int32Array(maxRange + 1), counts5 = new Int32Array(maxRange + 1);
  const lastSeen = new Int32Array(maxRange + 1).fill(-1);
  const gapSum = new Float64Array(maxRange + 1), gapCount = new Int32Array(maxRange + 1);
  const maxConsec = new Int32Array(maxRange + 1);
  const currentConsec = new Int32Array(maxRange + 1);
  const stamp = new Uint8Array(maxRange + 1);
  for (let age = fullDraws.length - 1; age >= 0; age--) {
    const draw = fullDraws[age];
    stamp.fill(0);
    for (let j = 0; j < draw.length; j++) {
      const n = draw[j];
      if (n < 1 || n > maxRange || stamp[n]) continue;
      stamp[n] = 1;
      if (lastSeen[n] >= 0 && lastSeen[n] < windowLength) {
        gapSum[n] += lastSeen[n] - age;
        gapCount[n]++;
      }
      lastSeen[n] = age;
      if (age < windowLength) {
        counts[n]++;
        if (age < 5) counts5[n]++;
      }
    }
    for (let n = 1; n <= maxRange; n++) currentConsec[n] = stamp[n] ? currentConsec[n] + 1 : 0;
  }
  const latestArr = fullDraws[0] || [], prevArr = fullDraws[1] || [];
  const latestMap = new Uint8Array(maxRange + 1), prevMap = new Uint8Array(maxRange + 1);
  for (let j = 0; j < latestArr.length; j++) { const v = latestArr[j]; if (v >= 1 && v <= maxRange) latestMap[v] = 1; }
  for (let j = 0; j < prevArr.length; j++) { const v = prevArr[j]; if (v >= 1 && v <= maxRange) prevMap[v] = 1; }
  const windowConsec = new Int32Array(maxRange + 1);
  for (let age = 0; age < draws.length; age++) {
    const draw = draws[age];
    stamp.fill(0);
    for (let j = 0; j < draw.length; j++) { const v = draw[j]; if (v >= 1 && v <= maxRange) stamp[v] = 1; }
    for (let n = 1; n <= maxRange; n++) {
      const wc = stamp[n] ? windowConsec[n] + 1 : 0;
      windowConsec[n] = wc;
      if (wc > maxConsec[n]) maxConsec[n] = wc;
    }
  }
  const details = {}, freq5Map = {}, calculatedNums = [];
  const rateDenom = Math.max(1, draws.length);
  for (let n = 1; n <= maxRange; n++) {
    const key = PAD2[n];
    calculatedNums.push(key);
    freq5Map[key] = counts5[n];
    details[key] = {
      freq: counts[n], freq5: counts5[n], rate: counts[n] / rateDenom,
      gap: lastSeen[n] < 0 ? sourceRows.length : lastSeen[n],
      avgGap: gapCount[n] ? gapSum[n] / gapCount[n] : null,
      consec: currentConsec[n], maxConsec: maxConsec[n],
      inLastDraw: lastSeen[n] === 0, repeatedPrev: !!(latestMap[n] && prevMap[n]),
      removed: false, excludedRecent: false
    };
  }
  const mainDraws = extractDrawInts(getRowsForPool(sourceRows.slice(0, windowLength), "main", gameType), maxRange, "main");
  const mainSize = CVN.GAMES[gameType]?.size || 0;
  const mid = Math.floor(maxRange / 2);
  let evenCount = 0, lowCount = 0, total = 0, sumCount = 0, sum = 0;
  for (const draw of mainDraws) {
    for (let i = 0; i < Math.min(mainSize, draw.length); i++) {
      const n = draw[i];
      total++; if ((n & 1) === 0) evenCount++; if (n <= mid) lowCount++; sum += n; sumCount++;
    }
  }
  return {
    calculatedNums, details, freq5Map,
    summary: {
      evenRatio: total ? evenCount / total : .5,
      lowRatio: total ? lowCount / total : .5,
      avgValRecent: sumCount ? sum / sumCount : (maxRange + 1) / 2,
      window: windowLength
    }
  };
}

function ballStatsSignature(rows, maxRange, poolType, gameType, period = 30) {
  const list = rows || [];
  let h = 2166136261;
  for (let i = 0; i < list.length; i++) {
    const id = getRowMeta(list[i]).id;
    h = Math.imul(h ^ id, 16777619);
  }
  return `${gameType}:${poolType}:${maxRange}:${period}:${list.length}:${list[0]?.date || ""}:${(h >>> 0).toString(36)}`;
}

function runBallStats(rows, maxRange, poolType = "main", gameType = CVN.currentType, period = 30) {
  const signature = ballStatsSignature(rows, maxRange, poolType, gameType, period);
  if (CVN.filterCache.has(signature)) return CVN.filterCache.get(signature);
  const result = computeBallStats(rows, maxRange, poolType, gameType, period);
  CVN.filterCache.set(signature, result);
  while (CVN.filterCache.size > 64) CVN.filterCache.delete(CVN.filterCache.keys().next().value);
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
/* Efraimidis-Spirakis weighted without-replacement sampling */
function weightedPickSubset(pool,weightsMap,count){
  const len=pool?pool.length:0;
  if(count<=0||len===0) return [];
  if(count>=len) return pool.slice();
  const scored=new Array(len);
  for(let i=0;i<len;i++){
    const num=pool[i];
    const w=Math.max(0.01,Number(weightsMap?.[num])||1);
    const u=Math.max(1e-12,seededRandom());
    scored[i]={ num, key:-Math.log(u)/w };
  }
  scored.sort((a,b)=>a.key-b.key);
  const out=new Array(count);
  for(let i=0;i<count;i++) out[i]=scored[i].num;
  return out;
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
const _candDecScratch=new Uint8Array(6);
const _candTailScratch=new Uint8Array(10);
const _candValsScratch=new Int32Array(8);
const _STR_TO_INT=Object.create(null);
for(let _i=0;_i<100;_i++){ _STR_TO_INT[String(_i)]=_i; _STR_TO_INT[String(_i).padStart(2,'0')]=_i; }
function _toInt(x){ const v=_STR_TO_INT[x]; return v!==undefined?v:parseInt(x,10); }
function _popcount32(x){
  x=x-((x>>>1)&0x55555555);
  x=(x&0x33333333)+((x>>>2)&0x33333333);
  return Math.imul(((x+(x>>>4))&0x0F0F0F0F),0x01010101)>>>24;
}
function checkCandidateConstraints(candidate,ctx,opts){
  const { mainSize, freq5Map, conv30Map }=ctx;
  const { crc:optCrc, hasRange:optHasRange, isStrict:optIsStrict, rangeCons, boundCons, convFreqBounds, sum5kBounds, ticketSumBounds, maxSameParity, maxSameTail, maxSameDecade, forbiddenSigs, existing, existingSets, existingMasksLo, existingMasksHi, existingMaskCount, maxOverlap, topCap, capCounts, capLockSet, _existingCoveredByForbidden }=opts;

  const len=candidate.length;
  if(topCap>0&&capCounts){
    for(let i=0;i<len;i++) if(!capLockSet?.has(candidate[i])&&(capCounts[candidate[i]]||0)>=topCap) return false;
  }

  let crc=optCrc, hasRange=optHasRange, isStrict=optIsStrict;
  if(!crc){
    const nr=normalizeRangeCons(rangeCons,mainSize);
    crc=nr.crc; hasRange=nr.hasRange; isStrict=nr.isStrict;
  }

  _candDecScratch.fill(0);
  _candTailScratch.fill(0);
  let tSum=0, evens=0, maskLo=0, maskHi=0, prevVal=-1, isSorted=true;
  const noConsec=opts.allowConsecutive===false;
  for(let i=0;i<len;i++){
    const v=_toInt(candidate[i]);
    _candValsScratch[i]=v;
    if(noConsec){
      if(i>0){
        if(v<prevVal) isSorted=false;
        else if(isSorted&&v-prevVal===1) return false;
      }
      prevVal=v;
    }
    tSum+=v;
    if((v&1)===0) evens++;
    _candTailScratch[v%10]++;
    _candDecScratch[v<=0?0:Math.min((v/10)|0,5)]++;
    if(v>=1&&v<=30) maskLo|=(1<<(v-1));
    else if(v>=31&&v<=60) maskHi|=(1<<(v-31));
  }
  if(noConsec&&!isSorted){
    const sorted=_candValsScratch.subarray(0,len).slice().sort((a,b)=>a-b);
    for(let i=1;i<len;i++) if(sorted[i]-sorted[i-1]===1) return false;
  }

  if(hasRange){
    for(let i=0;i<6;i++){
      const req=crc[i]!==null?crc[i]:(isStrict?0:null);
      if(req!==null&&_candDecScratch[i]!==req) return false;
    }
  }
  if(maxSameParity&&maxSameParity>0){
    const odds=len-evens;
    if((evens>odds?evens:odds)>maxSameParity) return false;
  }
  if(maxSameTail&&maxSameTail>0){
    for(let t=0;t<10;t++) if(_candTailScratch[t]>maxSameTail) return false;
  }
  if(opts.allowSameTail===false){
    for(let t=0;t<10;t++) if(_candTailScratch[t]>1) return false;
  }
  if(maxSameDecade&&maxSameDecade>0&&!isStrict){
    for(let d=0;d<6;d++){
      const decLim=(hasRange&&crc[d]!==null)?Math.max(maxSameDecade,crc[d]):maxSameDecade;
      if(_candDecScratch[d]>decLim) return false;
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
      for(let c=0;c<_candDecScratch[g];c++) pat+=(pat?' ':'')+g;
    }
    const f30=conv30Map[pat]||0;
    if(f30<convFreqBounds.min||f30>convFreqBounds.max) return false;
  }
  if(maxOverlap!==null&&maxOverlap!==undefined){
    const mc=existingMaskCount||0;
    if(existingMasksLo&&mc>0){
      for(let t=0;t<mc;t++){
        const ov=_popcount32(maskLo&existingMasksLo[t])+_popcount32(maskHi&existingMasksHi[t]);
        if(ov>maxOverlap) return false;
      }
    } else if(existingSets&&existingSets.length>0){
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
  if((forbiddenSigs&&forbiddenSigs.size>0)||(!_existingCoveredByForbidden&&existing&&existing.length>0)){
    const sig=candidate.join(',');
    if(forbiddenSigs&&forbiddenSigs.has(sig)) return false;
    if(!_existingCoveredByForbidden&&existing&&existing.some(p=>p&&p.main&&p.main.join(',')===sig)) return false;
  }
  return true;
}

function trySolvePositional(ctx,algo,activeLocks,basePool,maxAttempts,opts,crc,hasRange,isStrict,compatPats){
  const { mainSize, freq5Map }=ctx;
  const { boundCons, sum5kBounds }=opts;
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
  /* Tổng tần suất của các vị trí bị chốt là hằng số; dùng để cắt sớm nhánh
     không thể đạt Biên 5K thay vì thử hàng trăm nghìn tổ hợp. */
  const boundSumSuffix=new Array(mainSize+1).fill(0), boundCntSuffix=new Array(mainSize+1).fill(0);
  for(let i=mainSize-1;i>=0;i--){
    const fv=fixedBound[i];
    boundSumSuffix[i]=boundSumSuffix[i+1]+(fv!==null?fv:0);
    boundCntSuffix[i]=boundCntSuffix[i+1]+(fv!==null?1:0);
  }
  const freqHistSuffix=sum5kBounds?Array.from({length:poolSorted.length+1},()=>null):null;
  if(freqHistSuffix){
    const hist=new Array(8).fill(0);
    freqHistSuffix[poolSorted.length]=hist.slice();
    for(let i=poolSorted.length-1;i>=0;i--){
      const f=Math.min(poolFreq5[i],7);
      hist[f]++;
      freqHistSuffix[i]=hist.slice();
    }
  }
  const takeSmallest=(k,start)=>{
    if(k<=0) return 0;
    const hist=freqHistSuffix[start]; let left=k, sum=0;
    for(let f=0;f<8&&left>0;f++){ const take=Math.min(hist[f],left); sum+=take*f; left-=take; }
    return sum;
  };
  const takeLargest=(k,start)=>{
    if(k<=0) return 0;
    const hist=freqHistSuffix[start]; let left=k, sum=0;
    for(let f=7;f>=0&&left>0;f--){ const take=Math.min(hist[f],left); sum+=take*f; left-=take; }
    return sum;
  };
  const overlapLimit=(opts.maxOverlap===null||opts.maxOverlap===undefined)?-1:opts.maxOverlap;
  const setHitIdx=opts.existingSets||[];
  const poolSetHits=overlapLimit>=0&&setHitIdx.length?poolSorted.map(num=>{
    const hits=[];
    for(let si=0;si<setHitIdx.length;si++) if(setHitIdx[si].has(num)) hits.push(si);
    return hits;
  }):null;
  const capOn=Number(opts.topCap)>0, capCounts=opts.capCounts||{}, capLockSet=opts.capLockSet||new Set();
  const decCapLim=hasRange?crc.map(v=>v!==null?v:(isStrict?0:null)):null;
  const reqSet=new Set(reqLocks);
  for(let i=0;i<reqLockIdx.length;i++){
    const idx=reqLockIdx[i], num=poolSorted[idx];
    if(capOn&&!capLockSet.has(num)&&(capCounts[num]||0)>=opts.topCap) return null;
    if(decCapLim){
      const lim=decCapLim[poolDecs[idx]];
      if(lim!==null&&lim<=0) return null;
    }
  }
  /* Đa dạng dạng quy đổi (convPat) trước khi dựng dãy theo Biên 5K: ưu tiên mẫu chưa dùng
     và tránh cấu trúc gần giống nhau; chỉ thả tự do targetDec ở 30% vòng cuối nếu Biên 5K quá chặt. */
  const patPlan=opts._diversePatPlan||null;
  let patWeights=null, patTotalW=0;
  let planPrimaryW=null, planPrimaryTotal=0, planAllW=null;
  if(compatPats&&compatPats.length>0&&!patPlan){
    const availByDec=[0,0,0,0,0,0], lockDec=[0,0,0,0,0,0];
    for(let i=0;i<poolSorted.length;i++){
      const num=poolSorted[i], g=poolDecs[i];
      if(reqSet.has(num)){ lockDec[g]++; continue; }
      if(capOn&&!capLockSet.has(num)&&(capCounts[num]||0)>=opts.topCap) continue;
      if(decCapLim&&decCapLim[g]===0) continue;
      availByDec[g]++;
    }
    const comb=(av,nd)=>{ if(nd<0||nd>av) return 0; let c=1; for(let k=0;k<nd;k++) c=c*(av-k)/(k+1); return c; };
    patWeights=new Float64Array(compatPats.length);
    for(let i=0;i<compatPats.length;i++){
      const p=compatPats[i]; let w=1;
      for(let g=0;g<6;g++){ w*=comb(availByDec[g],Math.max(0,p[g]-lockDec[g])); if(w===0) break; }
      patWeights[i]=w; patTotalW+=w;
    }
    if(patTotalW<=0) return null;
  } else if(patPlan&&patPlan.pats.length>0){
    planPrimaryW=patPlan.primaryWeights; planPrimaryTotal=patPlan.primaryTotal;
    planAllW=patPlan.allWeights;
  }
  const totalTries=Math.min(maxAttempts,600);
  const diverseCut=compatPats?totalTries:Math.ceil(totalTries*0.7);
  const decCounts=new Int32Array(6);
  const overlapCounts=poolSetHits?new Int32Array(setHitIdx.length):null;
  const depthBufs=Array.from({length:mainSize},()=>new Int32Array(poolSorted.length));
  const posPlanFails=patPlan?new Int32Array(patPlan.pats.length):null;
  for(let attempt=0;attempt<totalTries;attempt++){
    let targetDec=null;
    if(patPlan&&patPlan.pats.length>0&&attempt<diverseCut){
      const usePrimary=attempt<Math.ceil(diverseCut*0.75)&&planPrimaryTotal>0;
      const wArr=usePrimary?planPrimaryW:planAllW;
      const pi=pickPatternIdxWithFails(wArr,posPlanFails);
      if(pi>=0) targetDec=patPlan.pats[pi].vec;
      if(pi>=0) opts._lastPosPatIdx=pi;
    } else if(compatPats&&compatPats.length>0){
      let r=seededRandom()*patTotalW, pi=0;
      for(;pi<patWeights.length-1;pi++){ r-=patWeights[pi]; if(r<0) break; }
      targetDec=compatPats[pi];
    }
    const decLimit=targetDec?targetDec:crc;
    /* Hàng chục không nhập (null) chỉ bị ép = 0 khi chế độ STRICT; nếu không phải null → tự do,
       tránh trường hợp khoá Hàng chục dạng bộ phận + khoá Vị trí làm DFS bế tắc sai. */
    const decMin=targetDec?targetDec:(hasRange?crc.map((v,g)=>v!==null?v:(isStrict?0:null)):null);
    const chosen=new Array(mainSize);
    decCounts.fill(0);
    if(overlapCounts) overlapCounts.fill(0);
    let nodes=0, maxNodes=3000;

    const dfs=(pos,startPoolIdx,lockPtr,sum5)=>{
      if(nodes++>maxNodes) return false;
      if(pos===mainSize){
        return lockPtr===reqLockIdx.length && checkCandidateConstraints(chosen,ctx,opts);
      }
      const remSlots=mainSize-pos;
      const remLocks=reqLockIdx.length-lockPtr;
      if(remSlots<remLocks) return false;
      if(sum5kBounds){
        const freeSlots=remSlots-boundCntSuffix[pos];
        const baseSum=sum5+boundSumSuffix[pos];
        if(baseSum+takeSmallest(freeSlots,startPoolIdx)>sum5kBounds.max) return false;
        if(baseSum+takeLargest(freeSlots,startPoolIdx)<sum5kBounds.min) return false;
      }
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
      const validBuf=depthBufs[pos];
      let validLen=0;
      for(let idx=startPoolIdx;idx<=hi;idx++){
        const num=poolSorted[idx];
        if(reqB!==null&&poolFreq5[idx]!==reqB) continue;
        if(capOn&&!capLockSet.has(num)&&(capCounts[num]||0)>=opts.topCap) continue;
        const g=poolDecs[idx];
        const lim=decLimit[g]!==null?decLimit[g]:(isStrict?0:null);
        if(lim!==null&&decCounts[g]>=lim) continue;
        if(sum5kBounds&&sum5+poolFreq5[idx]>sum5kBounds.max) continue;
        if(poolSetHits){
          const hits=poolSetHits[idx]; let blocked=false;
          for(let h=0;h<hits.length;h++){ if(overlapCounts[hits[h]]>=overlapLimit){ blocked=true; break; } }
          if(blocked) continue;
        }
        validBuf[validLen++]=idx;
      }
      if(validLen===0) return false;

      /* Đảo thứ tự tại chỗ (Fisher-Yates trên buffer prealloc) tránh alloc mảng ở mọi nút DFS. */
      for(let i=validLen-1;i>0;i--){ const j=Math.floor(seededRandom()*(i+1)); const tmp=validBuf[i]; validBuf[i]=validBuf[j]; validBuf[j]=tmp; }

      for(let k=0;k<validLen;k++){
        const idx=validBuf[k];
        const g=poolDecs[idx];
        chosen[pos]=poolSorted[idx];
        decCounts[g]++;
        if(poolSetHits){
          const hits=poolSetHits[idx];
          for(let h=0;h<hits.length;h++) overlapCounts[hits[h]]++;
        }
        const nextLockPtr=(lockPtr<reqLockIdx.length&&idx===reqLockIdx[lockPtr])?lockPtr+1:lockPtr;
        if(dfs(pos+1,idx+1,nextLockPtr,sum5+poolFreq5[idx])) return true;
        if(poolSetHits){
          const hits=poolSetHits[idx];
          for(let h=0;h<hits.length;h++) overlapCounts[hits[h]]--;
        }
        decCounts[g]--;
        if(nodes>maxNodes) return false;
      }
      return false;
    };
    if(dfs(0,0,0,0)) return chosen;
    if(posPlanFails&&targetDec&&opts._lastPosPatIdx>=0) posPlanFails[opts._lastPosPatIdx]++;
  }
  return null;
}

function trySolve(ctx,algo,activeLocks,basePool,maxAttempts,opts){
  const { mainSize, conv30Map }=ctx;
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

  /* Chỉ Biên 5K theo vị trí mới cần DFS. Hàng chục / mẫu quy đổi được dựng
     trực tiếp theo đúng khung bên dưới nên không phải duyệt tổ hợp. */
  const hasBound=(boundNeed&&boundNeed.length>0);
  if(hasBound){
    const posSolved=trySolvePositional(ctx,algo,activeLocks,basePool,maxAttempts,opts,crc,hasRange,isStrict,compatPats);
    if(posSolved) return posSolved;
    return null;
  }

  const capOn=Number(opts.topCap)>0, capCounts=opts.capCounts||{}, capLockSet=opts.capLockSet||new Set();
  const lockSet=new Set(activeLocks);
  const lockedCounts=[0,0,0,0,0,0];
  for(let i=0;i<activeLocks.length;i++){
    const num=activeLocks[i];
    if(capOn&&!capLockSet.has(num)&&(capCounts[num]||0)>=opts.topCap) return null;
    const g=Math.min((_toInt(num)/10)|0,5);
    lockedCounts[g]++;
  }

  const goalForDecade=(targetDecCounts,hasRange,crc,isStrict,g)=>{
    if(targetDecCounts) return targetDecCounts[g];
    if(!hasRange) return null;
    return crc[g]!==null?crc[g]:(isStrict?0:null);
  };
  if(hasRange){
    for(let g=0;g<6;g++){
      const lim=goalForDecade(null,true,crc,isStrict,g);
      if(lim!==null&&lockedCounts[g]>lim) return null;
    }
  }

  const nonLockedPool=[];
  const nonLockedByDec=[[],[],[],[],[],[]];
  for(let i=0;i<basePool.length;i++){
    const ns=basePool[i];
    if(lockSet.has(ns)) continue;
    if(capOn&&!capLockSet.has(ns)&&(capCounts[ns]||0)>=opts.topCap) continue;
    const g=Math.min((_toInt(ns)/10)|0,5);
    if(hasRange&&goalForDecade(null,true,crc,isStrict,g)===0) continue;
    nonLockedPool.push(ns);
    nonLockedByDec[g].push(ns);
  }
  if(activeLocks.length+nonLockedPool.length<mainSize) return null;

  /* Đa dạng dạng quy đổi trước khi bốc số: dựng kế hoạch mẫu phân bổ hàng chục ưu tiên
     mẫu chưa xuất hiện & khác hình dạng cấu trúc so với các dãy gần trước. */
  const patPlan=opts._diversePatPlan||buildDiversePatPlan(ctx,activeLocks,basePool,{ ...opts, compatPats });
  const planPats=patPlan?patPlan.pats:null;
  if(compatPats&&compatPats.length>0&&(!planPats||planPats.length===0)) return null;

  const useWeighted=Boolean(opts.randomUseScores&&ctx.effScores);
  const weightedCut=useWeighted?Math.ceil(maxAttempts*0.6):0;
  const planFails=planPats?new Int32Array(planPats.length):null;
  const primaryPhaseEnd=Math.ceil(maxAttempts*0.7);

  for(let attempt=0;attempt<maxAttempts;attempt++){
    const candidate=activeLocks.slice();
    const usedSet=new Set(activeLocks);
    const decCounts=lockedCounts.slice();
    const weightedPass=attempt<weightedCut;
    let targetDecCounts=null, pickedPatIdx=-1;
    if(planPats&&planPats.length>0){
      const tryPrimary=attempt<primaryPhaseEnd&&patPlan.primaryTotal>0;
      const wArr=tryPrimary?patPlan.primaryWeights:patPlan.allWeights;
      pickedPatIdx=pickPatternIdxWithFails(wArr,planFails);
      if(pickedPatIdx<0&&tryPrimary) pickedPatIdx=pickPatternIdxWithFails(patPlan.allWeights,planFails);
      if(pickedPatIdx>=0) targetDecCounts=planPats[pickedPatIdx].vec;
    }

    const goal=targetDecCounts||hasRange;
    if(goal){
      for(let g=0;g<6;g++){
        const need=(goalForDecade(targetDecCounts,hasRange,crc,isStrict,g)??0)-lockedCounts[g];
        if(need<=0) continue;
        const src=nonLockedByDec[g];
        if(!src.length) continue;
        const lim=Math.min(need,src.length);
        if(weightedPass){
          const picks=weightedPickSubset(src,ctx.effScores,lim);
          for(let k=0;k<picks.length;k++){
            candidate.push(picks[k]); usedSet.add(picks[k]); decCounts[g]++;
          }
        } else {
          const sub=src.slice();
          for(let k=0;k<lim;k++){
            const j=k+Math.floor(seededRandom()*(sub.length-k));
            const pick=sub[j]; sub[j]=sub[k];
            candidate.push(pick); usedSet.add(pick); decCounts[g]++;
          }
        }
      }
    }

    if(candidate.length<mainSize){
      if(targetDecCounts){ if(planFails&&pickedPatIdx>=0) planFails[pickedPatIdx]++; continue; }
      const avail=[];
      for(let i=0;i<nonLockedPool.length;i++){
        const x=nonLockedPool[i];
        if(usedSet.has(x)) continue;
        const g=Math.min((_toInt(x)/10)|0,5);
        const req=goalForDecade(null,hasRange,crc,isStrict,g);
        if(req===null||decCounts[g]<req) avail.push(x);
      }
      const remNeed=mainSize-candidate.length;
      if(avail.length<remNeed) continue;
      if(weightedPass){
        if(!hasRange){
          const picks=weightedPickSubset(avail,ctx.effScores,remNeed);
          for(let i=0;i<picks.length;i++){
            candidate.push(picks[i]);
            decCounts[Math.min((_toInt(picks[i])/10)|0,5)]++;
          }
        } else {
          const weightsMap=ctx.effScores;
          const scored=new Array(avail.length);
          for(let i=0;i<avail.length;i++){
            const num=avail[i];
            const w=Math.max(0.01,Number(weightsMap?.[num])||1);
            const u=Math.max(1e-12,seededRandom());
            scored[i]={ num, key:-Math.log(u)/w };
          }
          scored.sort((a,b)=>a.key-b.key);
          for(let i=0;i<scored.length&&candidate.length<mainSize;i++){
            const pick=scored[i].num;
            const pg=Math.min((_toInt(pick)/10)|0,5);
            const req=goalForDecade(null,true,crc,isStrict,pg);
            if(req!==null&&decCounts[pg]>=req) continue;
            candidate.push(pick);
            decCounts[pg]++;
          }
        }
      } else {
        for(let i=0;i<avail.length&&candidate.length<mainSize;i++){
          const j=i+Math.floor(seededRandom()*(avail.length-i));
          const pick=avail[j]; avail[j]=avail[i];
          const pg=Math.min((_toInt(pick)/10)|0,5);
          const req=goalForDecade(null,hasRange,crc,isStrict,pg);
          if(req!==null&&decCounts[pg]>=req) continue;
          candidate.push(pick);
          decCounts[pg]++;
        }
      }
    }
    if(candidate.length<mainSize){ if(planFails&&pickedPatIdx>=0) planFails[pickedPatIdx]++; continue; }
    candidate.sort((a,b)=>_toInt(a)-_toInt(b));
    let hasDup=false; for(let i=1;i<candidate.length;i++){ if(candidate[i]===candidate[i-1]){ hasDup=true; break; } }
    if(hasDup){ if(planFails&&pickedPatIdx>=0) planFails[pickedPatIdx]++; continue; }
    if(!checkCandidateConstraints(candidate,ctx,opts)){ if(planFails&&pickedPatIdx>=0) planFails[pickedPatIdx]++; continue; }
    return candidate;
  }
  return null;
}

function computeStructStatsFromExisting(existing,mainSize,regenPatStr=''){
  const patCounts=Object.create(null);
  const shapeCounts=Object.create(null);
  const recentShapeCounts=Object.create(null);
  const recentShapeParityCounts=Object.create(null);
  const recentRows=[];
  const validRows=[];
  if(Array.isArray(existing)){
    for(let i=0;i<existing.length;i++){
      const m=existing[i]?.main;
      if(m&&m.length===mainSize) validRows.push(m);
    }
  }
  const recentStart=Math.max(0,validRows.length-6);
  for(let i=0;i<validRows.length;i++){
    const m=validRows[i];
    const vec=[0,0,0,0,0,0];
    let evens=0, sum=0;
    for(let j=0;j<m.length;j++){
      const v=_toInt(m[j]);
      vec[Math.min((v/10)|0,5)]++;
      sum+=v;
      if((v&1)===0) evens++;
    }
    let patStr='';
    const nz=[];
    for(let g=0;g<6;g++){
      if(vec[g]>0) nz.push(vec[g]);
      for(let c=0;c<vec[g];c++) patStr+=(patStr?' ':'')+g;
    }
    nz.sort((a,b)=>b-a);
    const shapeKey=nz.join('-');
    patCounts[patStr]=(patCounts[patStr]||0)+1;
    shapeCounts[shapeKey]=(shapeCounts[shapeKey]||0)+1;
    if(i>=recentStart){
      recentShapeCounts[shapeKey]=(recentShapeCounts[shapeKey]||0)+1;
      const spKey=`${shapeKey}|${evens}`;
      recentShapeParityCounts[spKey]=(recentShapeParityCounts[spKey]||0)+1;
      recentRows.push({ patStr, shapeKey, evens, sum, vec });
    }
  }
  if(regenPatStr) patCounts[regenPatStr]=(patCounts[regenPatStr]||0)+0.75;
  const prevInfo=recentRows.length>=1?recentRows[recentRows.length-1]:null;
  const prev2Info=recentRows.length>=2?recentRows[recentRows.length-2]:null;
  return { patCounts, shapeCounts, recentShapeCounts, recentShapeParityCounts, recentRows, prevInfo, prev2Info };
}

function pickPatternIdxWithFails(weights,fails){
  if(!weights||!weights.length) return -1;
  let total=0;
  for(let i=0;i<weights.length;i++){
    const base=weights[i];
    if(base<=0) continue;
    const f=fails?fails[i]:0;
    total+=f>0?(base/(1+f*2.5)):base;
  }
  if(total<=0) return -1;
  let r=seededRandom()*total;
  for(let i=0;i<weights.length;i++){
    const base=weights[i];
    if(base<=0) continue;
    const f=fails?fails[i]:0;
    const w=f>0?(base/(1+f*2.5)):base;
    r-=w;
    if(r<=0) return i;
  }
  for(let i=weights.length-1;i>=0;i--) if(weights[i]>0) return i;
  return -1;
}

function buildDiversePatPlan(ctx,activeLocks,basePool,opts){
  const { mainSize, freq5Map, conv30Map }=ctx;
  const { crc:optCrc, hasRange:optHasRange, isStrict:optIsStrict, rangeCons, convFreqBounds, sum5kBounds, ticketSumBounds, maxSameDecade }=opts;
  let crc=optCrc, hasRange=optHasRange, isStrict=optIsStrict;
  if(!crc){
    const nr=normalizeRangeCons(rangeCons,mainSize);
    crc=nr.crc; hasRange=nr.hasRange; isStrict=nr.isStrict;
  }
  const capOn=Number(opts.topCap)>0, capCounts=opts.capCounts||{}, capLockSet=opts.capLockSet||new Set();
  const lockSet=new Set(activeLocks);
  const lockedCounts=[0,0,0,0,0,0];
  let lockSum=0, lock5=0;
  for(let i=0;i<activeLocks.length;i++){
    const num=activeLocks[i];
    if(capOn&&!capLockSet.has(num)&&(capCounts[num]||0)>=opts.topCap) return null;
    const v=_toInt(num), g=Math.min((v/10)|0,5);
    lockedCounts[g]++;
    lockSum+=v;
    lock5+=(freq5Map[num]||0);
  }
  const nonLockedByDec=[[],[],[],[],[],[]];
  for(let i=0;i<basePool.length;i++){
    const ns=basePool[i];
    if(lockSet.has(ns)) continue;
    if(capOn&&!capLockSet.has(ns)&&(capCounts[ns]||0)>=opts.topCap) continue;
    const g=Math.min((_toInt(ns)/10)|0,5);
    if(hasRange&&(crc[g]!==null?crc[g]:(isStrict?0:null))===0) continue;
    nonLockedByDec[g].push(ns);
  }
  const valMinPref=[], valMaxPref=[], f5MinPref=[], f5MaxPref=[];
  for(let g=0;g<6;g++){
    const arr=nonLockedByDec[g];
    const len=arr.length;
    const vs=new Int32Array(len), fs=new Int32Array(len);
    for(let i=0;i<len;i++){ vs[i]=_toInt(arr[i]); fs[i]=freq5Map[arr[i]]||0; }
    vs.sort(); fs.sort();
    const vMin=new Int32Array(len+1), vMax=new Int32Array(len+1);
    const fMin=new Int32Array(len+1), fMax=new Int32Array(len+1);
    for(let i=0;i<len;i++){
      vMin[i+1]=vMin[i]+vs[i]; vMax[i+1]=vMax[i]+vs[len-1-i];
      fMin[i+1]=fMin[i]+fs[i]; fMax[i+1]=fMax[i]+fs[len-1-i];
    }
    valMinPref.push(vMin); valMaxPref.push(vMax);
    f5MinPref.push(fMin); f5MaxPref.push(fMax);
  }
  const comb=(avail,need)=>{ if(need<0||need>avail) return 0; let c=1; for(let k=0;k<need;k++) c=c*(avail-k)/(k+1); return c; };
  const makeEntry=(vec)=>{
    let cw=1, minS=lockSum, maxS=lockSum, min5=lock5, max5=lock5;
    let patStr='';
    const nz=[];
    for(let g=0;g<6;g++){
      const cnt=vec[g], need=cnt-lockedCounts[g];
      if(need<0||need>nonLockedByDec[g].length) return null;
      if(cnt>0) nz.push(cnt);
      cw*=comb(nonLockedByDec[g].length,need);
      if(cw<=0) return null;
      minS+=valMinPref[g][need]; maxS+=valMaxPref[g][need];
      min5+=f5MinPref[g][need]; max5+=f5MaxPref[g][need];
      for(let k=0;k<cnt;k++) patStr+=(patStr?' ':'')+g;
    }
    if(ticketSumBounds&&(maxS<ticketSumBounds.min||minS>ticketSumBounds.max)) return null;
    if(sum5kBounds&&(max5<sum5kBounds.min||min5>sum5kBounds.max)) return null;
    if(convFreqBounds){
      const f30=conv30Map[patStr]||0;
      if(f30<convFreqBounds.min||f30>convFreqBounds.max) return null;
    }
    nz.sort((a,b)=>b-a);
    return { vec:vec.slice(), patStr, shapeKey:nz.join('-'), combW:cw };
  };

  let rawEntries=[];
  let compatList=opts.compatPats||null;
  if(!compatList&&convFreqBounds&&convFreqBounds.min>=1){
    compatList=getCompatiblePatterns30(conv30Map,convFreqBounds,activeLocks,rangeCons,mainSize);
  }
  if(compatList&&compatList.length>0){
    for(let i=0;i<compatList.length;i++){
      const e=makeEntry(compatList[i]);
      if(e) rawEntries.push(e);
    }
    if(rawEntries.length===0){
      /* Giữ fallback không lọc tổng nếu bộ lọc biên quá sát ở rìa nhưng tổ hợp hàng chục hợp lệ */
      for(let i=0;i<compatList.length;i++){
        const vec=compatList[i]; let cw=1, patStr=''; const nz=[];
        for(let g=0;g<6;g++){
          const need=vec[g]-lockedCounts[g];
          if(need<0||need>nonLockedByDec[g].length){ cw=0; break; }
          if(vec[g]>0) nz.push(vec[g]);
          cw*=comb(nonLockedByDec[g].length,need);
          for(let k=0;k<vec[g];k++) patStr+=(patStr?' ':'')+g;
        }
        if(cw>0){ nz.sort((a,b)=>b-a); rawEntries.push({ vec:vec.slice(), patStr, shapeKey:nz.join('-'), combW:cw }); }
      }
    }
  } else {
    if(convFreqBounds&&convFreqBounds.min>=1) return null;
    const minArr=new Int32Array(6), maxArr=new Int32Array(6);
    for(let g=0;g<6;g++){
      const req=hasRange?(crc[g]!==null?crc[g]:(isStrict?0:null)):null;
      if(req!==null){
        minArr[g]=req; maxArr[g]=req;
      } else {
        const capByPool=lockedCounts[g]+nonLockedByDec[g].length;
        const capByDec=(maxSameDecade>0&&!isStrict)?maxSameDecade:mainSize;
        minArr[g]=lockedCounts[g];
        maxArr[g]=Math.min(capByPool,Math.max(lockedCounts[g],capByDec));
      }
      if(minArr[g]>maxArr[g]) return null;
    }
    const suffixMax=new Int32Array(7), suffixMin=new Int32Array(7);
    for(let g=5;g>=0;g--){ suffixMax[g]=suffixMax[g+1]+maxArr[g]; suffixMin[g]=suffixMin[g+1]+minArr[g]; }
    const cur=[0,0,0,0,0,0];
    const enumRec=(g,rem)=>{
      if(g===6){
        if(rem===0){ const e=makeEntry(cur); if(e) rawEntries.push(e); }
        return;
      }
      if(rem<suffixMin[g]||rem>suffixMax[g]) return;
      const lo=Math.max(minArr[g],rem-suffixMax[g+1]);
      const hi=Math.min(maxArr[g],rem-suffixMin[g+1]);
      for(let c=lo;c<=hi;c++){ cur[g]=c; enumRec(g+1,rem-c); }
    };
    enumRec(0,mainSize);
  }
  if(!rawEntries.length) return null;

  const divPen=Math.max(0,Math.min(1,Number(opts.diversityPenalty)||0));
  const stats=opts._structStats||computeStructStatsFromExisting(opts.existing,mainSize,opts.regenPatStr||'');
  const { patCounts, shapeCounts, recentShapeCounts, prevInfo, prev2Info }=stats;
  let minUsed=Infinity;
  for(let i=0;i<rawEntries.length;i++){
    const u=patCounts[rawEntries[i].patStr]||0;
    if(u<minUsed) minUsed=u;
  }
  const primaryWeights=new Float64Array(rawEntries.length);
  const allWeights=new Float64Array(rawEntries.length);
  let primaryTotal=0, allTotal=0;
  for(let i=0;i<rawEntries.length;i++){
    const e=rawEntries[i];
    const used=patCounts[e.patStr]||0;
    if(divPen<=0){
      /* Chế độ tự nhiên (mặc định): giữ đúng trọng số tổ hợp thực, không ép rải mẫu hay né dãy gần giống */
      const cw=Math.max(1,e.combW);
      primaryWeights[i]=cw; primaryTotal+=cw;
      allWeights[i]=cw; allTotal+=cw;
      continue;
    }
    const natW=Math.pow(Math.max(1,e.combW),1-0.12*divPen);
    const shapeF=1/(1+divPen*((recentShapeCounts[e.shapeKey]||0)*0.5+(shapeCounts[e.shapeKey]||0)*0.15));
    let distF=1;
    if(prevInfo){
      let d1=0; for(let g=0;g<6;g++) d1+=Math.abs(e.vec[g]-prevInfo.vec[g]);
      if(d1===0) distF*=Math.max(0.25,1-0.65*divPen);
      else if(d1<=2) distF*=Math.max(0.5,1-0.42*divPen);
      else if(d1>=4) distF*=(1+0.12*divPen);
    }
    if(prev2Info){
      let d2=0; for(let g=0;g<6;g++) d2+=Math.abs(e.vec[g]-prev2Info.vec[g]);
      if(d2===0) distF*=Math.max(0.55,1-0.38*divPen);
      else if(d2<=2) distF*=Math.max(0.75,1-0.2*divPen);
    }
    /* Giảm trọng số mượt theo divPen thay vì chặn cứng các mẫu đã dùng gây nghẽn */
    const repeatF=1/(1+used*divPen*2.4);
    const score=natW*shapeF*distF*repeatF;
    primaryWeights[i]=score; primaryTotal+=score;
    allWeights[i]=score; allTotal+=score;
  }
  return { pats:rawEntries, primaryWeights, primaryTotal, allWeights, allTotal, minUsed };
}

function selectBestDiverseCandidate(validCands,structStats,diversityPenalty=0){
  if(!validCands||!validCands.length) return null;
  if(validCands.length===1) return validCands[0];
  const divPen=Math.max(0,Math.min(1,Number(diversityPenalty)||0));
  if(divPen<=0){
    /* Chế độ tự nhiên: bốc đều ngẫu nhiên giữa các ứng viên hợp lệ, ưu tiên độ chính xác thay vì ép phủ số */
    return validCands[Math.floor(seededRandom()*validCands.length)];
  }
  const { patCounts, recentShapeCounts, recentShapeParityCounts, recentRows, prevInfo }=structStats;
  const meta=validCands.map(cand=>{
    const vec=[0,0,0,0,0,0];
    let evens=0, sum=0;
    for(let i=0;i<cand.length;i++){
      const v=_toInt(cand[i]);
      vec[Math.min((v/10)|0,5)]++;
      sum+=v;
      if((v&1)===0) evens++;
    }
    let patStr=''; const nz=[];
    for(let g=0;g<6;g++){
      if(vec[g]>0) nz.push(vec[g]);
      for(let c=0;c<vec[g];c++) patStr+=(patStr?' ':'')+g;
    }
    nz.sort((a,b)=>b-a);
    const shapeKey=nz.join('-');
    return { cand, patStr, shapeKey, evens, sum, patUsed:patCounts[patStr]||0 };
  });
  let totalW=0;
  const weights=new Float64Array(meta.length);
  for(let i=0;i<meta.length;i++){
    const m=meta[i];
    const sr=recentShapeCounts[m.shapeKey]||0;
    const spr=recentShapeParityCounts[`${m.shapeKey}|${m.evens}`]||0;
    const samePrevPar=(prevInfo&&prevInfo.evens===m.evens)?1:0;
    let closeSum=0;
    for(let r=0;r<recentRows.length;r++){
      if(recentRows[r].shapeKey===m.shapeKey&&Math.abs(recentRows[r].sum-m.sum)<=8){ closeSum=1; break; }
    }
    const w=1/(1+divPen*(m.patUsed*1.6+sr*0.45+spr*0.55+samePrevPar*0.25+closeSum*0.3));
    weights[i]=w; totalW+=w;
  }
  if(totalW<=0) return meta[Math.floor(seededRandom()*meta.length)].cand;
  let r=seededRandom()*totalW;
  for(let i=0;i<meta.length;i++){ r-=weights[i]; if(r<=0) return meta[i].cand; }
  return meta[meta.length-1].cand;
}

/* Rút "thô" trước: lấy đều ngẫu nhiên mainSize số từ nguồn (khoá giữ cố định) — mỗi số
   xác suất như nhau nên mọi hàng chục đều có khả năng như nhau. Ràng buộc cài đặt
   (hàng chục/mẫu quy đổi/biên/tổng/chẵn lẻ/đuôi/trùng dãy) chỉ được kiểm tra SAU khi rút,
   đúng luồng "qua bộ sinh vé mới theo yêu cầu cài đặt"; không dựng khung hàng chục trước. */
function trySolveUniform(ctx,activeLocks,basePool,maxAttempts,opts){
  const { mainSize }=ctx;
  const capOn=Number(opts.topCap)>0, capCounts=opts.capCounts||{}, capLockSet=opts.capLockSet||new Set();
  if(activeLocks.length>0){
    const baseSet=new Set(basePool);
    for(let i=0;i<activeLocks.length;i++){
      const num=activeLocks[i];
      if(!baseSet.has(num)) return null;
      if(capOn&&!capLockSet.has(num)&&(capCounts[num]||0)>=opts.topCap) return null;
    }
  }
  const lockSet=new Set(activeLocks);
  const rest=basePool.filter(x=>!lockSet.has(x)&&(!capOn||capLockSet.has(x)||(capCounts[x]||0)<opts.topCap));
  const need=mainSize-activeLocks.length;
  if(need<0||rest.length<need) return null;
  const src=rest.slice(), m=src.length, lockLen=activeLocks.length;
  const useWeighted=Boolean(opts.randomUseScores&&ctx.effScores&&need>0);
  const weightedCut=useWeighted?Math.ceil(maxAttempts*0.6):0;
  for(let attempt=0;attempt<maxAttempts;attempt++){
    let candidate;
    if(attempt<weightedCut){
      const picked=weightedPickSubset(src,ctx.effScores,need);
      candidate=activeLocks.concat(picked);
    } else {
      /* Partial Fisher-Yates chỉ xáo `need` phần tử đầu: phân phối đều hệt C(m, need) */
      candidate=new Array(mainSize);
      for(let i=0;i<lockLen;i++) candidate[i]=activeLocks[i];
      for(let i=0;i<need;i++){
        const j=i+Math.floor(seededRandom()*(m-i));
        const t=src[i]; src[i]=src[j]; src[j]=t;
        candidate[lockLen+i]=src[i];
      }
    }
    candidate.sort((a,b)=>_toInt(a)-_toInt(b));
    if(checkCandidateConstraints(candidate,ctx,opts)) return candidate;
  }
  return null;
}

function trySolvePureRandom(ctx,activeLocks,basePool,maxAttempts,opts){
  /* Mỗi dãy lấy entropy mới từ crypto: các dãy độc lập nhau, không dùng chung
     một luồng giả ngẫu nhiên nên không bị "dính" mẫu giữa các lần tạo. */
  if(opts.freshEntropy) initRngSeed(null,true);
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
    if(constraintOpts.topCap>0&&!constraintOpts.capLockSet?.has(n)&&(constraintOpts.capCounts?.[n]||0)>=constraintOpts.topCap) continue;
    allowedSet.add(n);
  }
  /* Trùng tối đa là ràng buộc của cả dãy, không phải của từng số. Chỉ có thể
     kết luận bất khả thi khi chính các số khoá đã vượt mức trùng với một dãy cũ. */
  if(constraintOpts.maxOverlap!==null&&constraintOpts.maxOverlap!==undefined&&uniqueLocks.length){
    const mc=constraintOpts.existingMaskCount||0;
    if(constraintOpts.existingMasksLo&&mc>0){
      let lLo=0, lHi=0;
      for(let i=0;i<uniqueLocks.length;i++){
        const v=_toInt(uniqueLocks[i]);
        if(v>=1&&v<=30) lLo|=(1<<(v-1));
        else if(v>=31&&v<=60) lHi|=(1<<(v-31));
      }
      for(let t=0;t<mc;t++){
        const hit=_popcount32(lLo&constraintOpts.existingMasksLo[t])+_popcount32(lHi&constraintOpts.existingMasksHi[t]);
        if(hit>constraintOpts.maxOverlap) return false;
      }
    } else {
      for(const ts of constraintOpts.existingSets||[]){
        let lockedHit=0;
        for(const n of uniqueLocks) if(ts.has(n)) lockedHit++;
        if(lockedHit>constraintOpts.maxOverlap) return false;
      }
    }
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
    if(sum5kBounds){
      let fixedFreqSum=0;
      for(const k of Object.keys(needCounts)) fixedFreqSum+=parseInt(k,10)*needCounts[k];
      if(fixedFreqSum>sum5kBounds.max) return false;
    }
    /* Khi mọi vị trí đều bị chốt tần suất, tổng số chỉ còn phụ thuộc các nhóm
       tần suất đó; kiểm tra ngay để không phải dò hàng triệu tổ hợp. */
    let boundPosCount=0;
    for(const k of Object.keys(needCounts)) boundPosCount+=needCounts[k];
    if(boundPosCount===mainSize&&constraintOpts.ticketSumBounds){
      let minSum=0,maxSum=0;
      for(const k of Object.keys(needCounts)){
        const need=needCounts[k];
        const vals=[];
        for(const n of allowedPool) if((freq5Map[n]||0)===parseInt(k,10)) vals.push(parseInt(n,10));
        if(vals.length<need) return false;
        vals.sort((a,b)=>a-b);
        for(let i=0;i<need;i++) minSum+=vals[i];
        for(let i=vals.length-need;i<vals.length;i++) maxSum+=vals[i];
      }
      if(maxSum<constraintOpts.ticketSumBounds.min||minSum>constraintOpts.ticketSumBounds.max) return false;
    }
    const poolSorted=allowedPool.slice().sort((a,b)=>parseInt(a,10)-parseInt(b,10));
    const poolDecs=poolSorted.map(n=>Math.min((parseInt(n,10)/10)|0,5));
    const reqLocks=uniqueLocks.slice().sort((a,b)=>parseInt(a,10)-parseInt(b,10));
    const pIdx=new Map(); poolSorted.forEach((n,idx)=>pIdx.set(n,idx));
    const reqIdx=reqLocks.map(n=>pIdx.has(n)?pIdx.get(n):-1);
    if(reqIdx.some(x=>x<0)) return false;
    const decLimArr=hasRange?crc.map(v=>v!==null?v:(isStrict?0:null)):null;
    const decCounts=new Int32Array(6);
    const deadMemo=hasRange?null:new Set();
    let nodes=0, hitBudget=false;
    const matchExists=(pos,startIdx,lPtr)=>{
      if(++nodes>12000){ hitBudget=true; return true; }
      if(pos===mainSize) return lPtr===reqIdx.length;
      const slots=mainSize-pos;
      if(slots<reqIdx.length-lPtr) return false;
      if(decLimArr){
        let minDecNeed=0;
        for(let g=0;g<6;g++){
          if(decLimArr[g]!==null&&decCounts[g]<decLimArr[g]) minDecNeed+=(decLimArr[g]-decCounts[g]);
        }
        if(minDecNeed>slots) return false;
      }
      const memoKey=deadMemo?((pos<<14)|(startIdx<<5)|lPtr):-1;
      if(deadMemo&&deadMemo.has(memoKey)) return false;
      const maxHi=Math.min(poolSorted.length-slots,lPtr<reqIdx.length?reqIdx[lPtr]:poolSorted.length-slots);
      const b=boundCons[pos], reqB=(b!==null&&b!==undefined&&b!==''&&!isNaN(b))?parseInt(b,10):null;
      for(let idx=startIdx;idx<=maxHi;idx++){
        if(reqB!==null&&(freq5Map[poolSorted[idx]]||0)!==reqB) continue;
        const g=poolDecs[idx];
        if(decLimArr&&decLimArr[g]!==null&&decCounts[g]>=decLimArr[g]) continue;
        decCounts[g]++;
        const nlp=(lPtr<reqIdx.length&&idx===reqIdx[lPtr])?lPtr+1:lPtr;
        const ok=matchExists(pos+1,idx+1,nlp);
        decCounts[g]--;
        if(ok) return true;
        if(hitBudget) return true;
      }
      if(deadMemo) deadMemo.add(memoKey);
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
const SIMPLE_STRUCTURE_LIMITS=Object.freeze({bestOfN:1,bestOfNAttempts:160,maxAttempts:320});
const _FULL_POOL_CACHE = new Map();
function getCachedFullPool(maxRange){
  let p=_FULL_POOL_CACHE.get(maxRange);
  if(!p){ p=Array.from({length:maxRange},(_,i)=>PAD2[i+1]); _FULL_POOL_CACHE.set(maxRange,p); }
  return p;
}
function solvePredictions(ctx,algo,locks,rangeCons,boundCons,existing,basePool,extraOpts={}){
  const effW=extraOpts.effWeights||W(), gameType=extraOpts.gameType||CVN.currentType;
  const hardConvSum=!!extraOpts.hardConvSum;
  if(algo!=='algo4'&&algo!=='algo5') algo='algo4';
  const mainSize=ctx.mainSize, gCfg=effW.global, pureRandom=algo==='algo5', generatorRules=!pureRandom;
  /* 3 công tắc bậc thầy cho 3 nhóm cài đặt bộ sinh (mặc định bật). Tắt = bỏ qua nhóm đó. */
  const secCons=gCfg.genConstraint!==false, secStruct=gCfg.genStructure!==false, secAccept=gCfg.genAccept!==false;
  const lim=extraOpts.overrideLimits||null;
  const simpleStructure=generatorRules&&!secStruct;
  const boundPositions=(boundCons||[]).filter(b=>b!==null&&b!==undefined&&b!==''&&!isNaN(b)).length;
  const baseBestOfN=simpleStructure?SIMPLE_STRUCTURE_LIMITS.bestOfN:(lim?(lim.bestOfN??6):(gCfg.bestOfN??32));
  /* Biên 5K chốt cả vị trí lẫn tần suất nên số dãy hợp lệ rất hẹp; chạy ít ứng viên
     nhưng sâu hơn sẽ nhanh hơn nhiều so với 32 ứng viên × 80 lần thử. */
  const effBestOfN=boundPositions>0?Math.min(baseBestOfN,6):baseBestOfN;
  const effBestAtt=simpleStructure?SIMPLE_STRUCTURE_LIMITS.bestOfNAttempts:(lim?(lim.bestOfNAttempts??25):(gCfg.bestOfNAttempts??80));
  const effMaxAtt=simpleStructure?SIMPLE_STRUCTURE_LIMITS.maxAttempts:(lim?Math.max(1,Number(lim.maxAttempts)||400):Math.max(1,Number(gCfg.maxAttempts)||1500));

  let uniqueLocks=[...new Set((locks||[]).filter(l=>l&&l!==''))];
  if(uniqueLocks.length>mainSize) uniqueLocks=uniqueLocks.slice(0,mainSize);
  const lockSetAll=new Set(uniqueLocks);
  const acceptRecent=secAccept?(generatorRules&&gCfg.acceptLastDraw!==false):true;
  const recentSet=(generatorRules&&!acceptRecent&&extraOpts.recentMainSet&&extraOpts.recentMainSet.size>0)?extraOpts.recentMainSet:null;
  const baseFullPool=getCachedFullPool(ctx.maxRange);
  const fullPoolFiltered=recentSet?baseFullPool.filter(x=>lockSetAll.has(x)||!recentSet.has(x)):baseFullPool;
  const fullPool=(fullPoolFiltered.length>=mainSize)?fullPoolFiltered:baseFullPool;

  /* "Ngẫu nhiên hoàn toàn": bỏ qua khoá + mọi thông số, lấy mẫu đều trong toàn lồng. */
  if(pureRandom){
    const r=trySolvePureRandom(ctx,[],fullPool,effMaxAtt,{
      rangeCons:[], crc:[null,null,null,null,null,null], hasRange:false, isStrict:false,
      boundCons:[], boundNeed:[], convFreqBounds:null, sum5kBounds:null, ticketSumBounds:null,
      maxSameParity:0, maxSameTail:0, maxSameDecade:0, maxOverlap:null,
      allowConsecutive:true, allowSameTail:true, randomUseScores:false, freshEntropy:true,
      topCap:0, capCounts:{}, forbiddenSigs:new Set(), existing:null, existingSets:[],
      needCoverageBoost:false, coveredSoFar:new Set()
    });
    return r?{ set:r, tier:'random-pure' }:{ set:null, tier:'none' };
  }

  const hasSourcePool=Array.isArray(basePool)&&basePool.length>0;
  if(hasSourcePool&&uniqueLocks.some(l=>!basePool.includes(l))){
    return { set:null, tier:'none', reason:'lock-outside-pool' };
  }
  let poolSet=new Set(basePool||[]);
  if(recentSet){
    const pr=[...poolSet].filter(x=>lockSetAll.has(x)||!recentSet.has(x));
    poolSet=new Set(pr);
  }
  const useRestrictedPool=hasSourcePool;
  const pool=useRestrictedPool?[...poolSet].filter(x=>{ const n=parseInt(x,10); return n>=1&&n<=ctx.maxRange; }):fullPool;
  ctx.allowedPoolSet=useRestrictedPool?new Set(pool):null;

  const delGame=extraOpts.ignoreDeletedHistory?'__none__':gameType;
  const forbiddenSigs=getForbiddenSignatureSet(existing,delGame,true);
  if(extraOpts.regenSignature) forbiddenSigs.add(extraOpts.regenSignature);
  const { crc, hasRange, isStrict }=normalizeRangeCons(rangeCons,mainSize);
  const boundNeed=(boundCons||[]).filter(b=>b!==null&&b!==undefined&&b!==''&&!isNaN(b)).map(b=>parseInt(b,10));
  const hasBound=boundNeed.length>0;

  const exLen=existing?existing.length:0;
  const existingSets=hasBound?[]:null;
  const existingMasksLo=exLen?new Uint32Array(exLen):null;
  const existingMasksHi=exLen?new Uint32Array(exLen):null;
  let existingMaskCount=0;
  if(existing){
    for(let i=0;i<exLen;i++){
      const m=existing[i]?.main;
      if(!m) continue;
      if(existingSets) existingSets.push(new Set(m));
      let lo=0, hi=0;
      for(let j=0;j<m.length;j++){
        const v=_toInt(m[j]);
        if(v>=1&&v<=30) lo|=(1<<(v-1));
        else if(v>=31&&v<=60) hi|=(1<<(v-31));
      }
      existingMasksLo[existingMaskCount]=lo;
      existingMasksHi[existingMaskCount]=hi;
      existingMaskCount++;
    }
  }

  /* Chặn dồn top là ràng buộc mềm đối với số đã khoá cứng: số khoá phải có mặt
     trong mọi dãy nên không thể đồng thời bị giới hạn số lần xuất hiện. */
  const topCap=pureRandom?0:(secStruct?Math.max(0,parseInt(extraOpts.topCap,10)||0):0);
  const capLockSet=extraOpts.topCapIgnoreLocks===true?new Set():new Set(uniqueLocks);
  const capCounts={};
  if(topCap>0){
    const skipIdx=Number.isInteger(extraOpts.topCapIgnoreIndex)?extraOpts.topCapIgnoreIndex:-1;
    const topCapRows=Array.isArray(extraOpts.topCapExisting)?extraOpts.topCapExisting:(existing||[]);
    topCapRows.forEach((t,ti)=>{ if(ti===skipIdx||!t||!t.main) return; for(let j=0;j<t.main.length;j++){ const k=t.main[j]; if(!capLockSet.has(k)) capCounts[k]=(capCounts[k]||0)+1; } });
  }

  const covTarget=generatorRules&&secStruct?Math.min(1,Math.max(0,Number(extraOpts.coverTarget??gCfg.coverageTarget)||0)):0;
  const poolCoverSet=new Set(pool);
  const coveredSoFar=new Set();
  const coverageRows=Array.isArray(extraOpts.coverageExisting)?extraOpts.coverageExisting:(existing||[]);
  coverageRows.forEach(t=>{ if(t&&t.main) t.main.forEach(n=>{ if(poolCoverSet.has(n)) coveredSoFar.add(n); }); });
  const currentCovRatio=poolCoverSet.size>0?(coveredSoFar.size/poolCoverSet.size):1;
  const needCoverageBoost=generatorRules&&poolCoverSet.size>0&&covTarget>0&&currentCovRatio<covTarget;

  const divPen=pureRandom?0:(secStruct?(gCfg.diversityPenalty??0):0);
  const allowSkew=generatorRules&&secAccept&&gCfg.allowSkew===true;
  const useWeightedSampling=Boolean(generatorRules&&secStruct&&(allowSkew||divPen>0||needCoverageBoost));
  const effScores={};
  if(useWeightedSampling){
    const usageCount={};
    if(existing) for(let i=0;i<existing.length;i++){ const m=existing[i]?.main; if(m) for(let j=0;j<m.length;j++) usageCount[m[j]]=(usageCount[m[j]]||0)+1; }
    /* Lệch số: luân phiên hướng lớn (+) / nhỏ (-) theo số dãy đã có để bộ vé đa dạng cấu trúc */
    const skewDir=allowSkew?((((existing||[]).filter(Boolean).length)%2===0)?1:-1):0;
    let scoreMax=0;
    for(let i=1;i<=ctx.maxRange;i++) scoreMax=Math.max(scoreMax,ctx.numScores[PAD2[i]]||0);
    const scoreMid=(ctx.maxRange+1)/2;
    for(let i=1;i<=ctx.maxRange;i++){
      const k=PAD2[i], used=usageCount[k]||0, n=_toInt(k);
      let s=(ctx.numScores[k]||0)*Math.pow(1-divPen,used);
      if(needCoverageBoost&&!coveredSoFar.has(k)) s*=1.35;
      if(skewDir&&scoreMax>0) s=Math.max(0.01,s+skewDir*scoreMax*0.55*((n-scoreMid)/scoreMid));
      effScores[k]=s;
    }
  }
  ctx.effScores=effScores;

  const regenPatStr=extraOpts.regenSignature?getConvertedPattern(extraOpts.regenSignature.split(',')):'';
  const structStats=computeStructStatsFromExisting(existing,mainSize,regenPatStr);
  const baseOpts={
    effWeights:effW,
    rangeCons,
    crc, hasRange, isStrict,
    boundCons,
    boundNeed,
    convFreqBounds:(hardConvSum||(generatorRules&&secCons))?(extraOpts.convFreqBounds??null):null,
    sum5kBounds:(hardConvSum||(generatorRules&&secCons))?(extraOpts.sum5kBounds??null):null,
    ticketSumBounds:generatorRules&&secCons?(extraOpts.ticketSumBounds??null):null,
    maxSameParity:generatorRules&&secStruct?(allowSkew?0:(gCfg.maxSameParity??5)):0,
    maxSameTail:generatorRules&&secStruct?(gCfg.maxSameTail??3):0,
    allowConsecutive:secAccept?(generatorRules?gCfg.allowConsecutive!==false:true):true,
    allowSameTail:secAccept?(generatorRules?gCfg.allowSameTail!==false:true):true,
    maxSameDecade:generatorRules&&secStruct?(allowSkew?0:(gCfg.maxSameDecade??4)):0,
    maxOverlap:(()=>{ if(!(generatorRules&&secStruct)) return null; const mo=Number(gCfg.maxOverlap??0); return Number.isFinite(mo)&&mo>0?Math.round(mo):null; })(),
    randomUseScores:useWeightedSampling,
    diversityPenalty:divPen,
    topCap, capCounts, capLockSet,
    forbiddenSigs,
    existing,
    existingSets,
    existingMasksLo,
    existingMasksHi,
    existingMaskCount,
    _existingCoveredByForbidden:true,
    needCoverageBoost,
    coveredSoFar,
    regenPatStr,
    _structStats:structStats
  };

  const poolFeasible=isPoolFeasibleForConstraints(pool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,baseOpts.convFreqBounds,ctx.conv30Map,uniqueLocks,baseOpts.sum5kBounds,baseOpts);
  if(poolFeasible){
    let compatForPlan=null;
    if(baseOpts.convFreqBounds&&baseOpts.convFreqBounds.min>=1){
      compatForPlan=getCompatiblePatterns30(ctx.conv30Map,baseOpts.convFreqBounds,uniqueLocks,rangeCons,mainSize);
    }
    baseOpts._diversePatPlan=buildDiversePatPlan(ctx,uniqueLocks,pool,{ ...baseOpts, compatPats:compatForPlan });
    const hasPatPlan=Boolean(baseOpts._diversePatPlan&&baseOpts._diversePatPlan.pats.length>0);
    const drawCandidate=()=>{
      /* Đa dạng dạng quy đổi trước khi bốc số áp bộ sinh; chỉ rơi về bốc đồng nhất nếu không dựng được kế hoạch mẫu */
      const solved=trySolve(ctx,algo,uniqueLocks,pool,effBestAtt,baseOpts);
      if(solved) return solved;
      if(!hasPatPlan&&!hasRange&&!baseOpts.convFreqBounds&&!hasBound){
        return trySolveUniform(ctx,uniqueLocks,pool,effBestAtt,baseOpts);
      }
      return null;
    };
    const validCands=[], seenCands=new Set();
    for(let n=0;n<effBestOfN;n++){
      const r=drawCandidate();
      if(r){
        const sig=r.join(',');
        if(!forbiddenSigs.has(sig)&&!seenCands.has(sig)){ seenCands.add(sig); validCands.push(r); }
      }
    }
    if(validCands.length){
      const pick=selectBestDiverseCandidate(validCands,structStats,divPen);
      return { set:pick, tier:'best-of-N' };
    }

    const r=trySolve(ctx,algo,uniqueLocks,pool,effMaxAtt,baseOpts);
    if(r) return { set:r, tier:'retry-same-constraints' };
  }
  if(topCap>0){
    /* Nới nhẹ trần lặp topCap trước khi phải bỏ các ràng buộc khóa/tổng để ưu tiên giữ độ chính xác */
    const relaxedTopOpts={ ...baseOpts, topCap:0, capCounts:{}, _diversePatPlan:null };
    if(isPoolFeasibleForConstraints(pool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,relaxedTopOpts.convFreqBounds,ctx.conv30Map,uniqueLocks,relaxedTopOpts.sum5kBounds,relaxedTopOpts)){
      relaxedTopOpts._diversePatPlan=buildDiversePatPlan(ctx,uniqueLocks,pool,relaxedTopOpts);
      const rTop=trySolve(ctx,algo,uniqueLocks,pool,360,relaxedTopOpts);
      if(rTop) return { set:rTop, tier:'relaxed-topcap' };
    }
  }
  if(baseOpts.maxOverlap!==null){
    /* Nới dần tới sát cỡ dãy (size-1) để các dãy gần giống nhau vẫn được tạo.
       Nhánh này chạy cả khi khả thi cơ sở thất bại vì số khoá vượt ngưỡng trùng,
       nên vẫn trả đúng tầng relaxed-overlap thay vì rơi xuống fallback cứng. */
    const relaxedCap=mainSize-1;
    for(let ov=baseOpts.maxOverlap+1;ov<=relaxedCap;ov++){
      if(uniqueLocks.length>ov) continue;
      const ovOpts={ ...baseOpts, maxOverlap:ov };
      if(!poolFeasible&&!isPoolFeasibleForConstraints(pool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,ovOpts.convFreqBounds,ctx.conv30Map,uniqueLocks,ovOpts.sum5kBounds,ovOpts)) continue;
      const r=trySolve(ctx,algo,uniqueLocks,pool,350,ovOpts);
      if(r) return { set:r, tier:'relaxed-overlap' };
    }
  }
  if(!hardConvSum&&isPoolFeasibleForConstraints(pool,mainSize,crc,hasRange,isStrict,boundCons,ctx.freq5Map,null,ctx.conv30Map,uniqueLocks,null,{...baseOpts,convFreqBounds:null,sum5kBounds:null,ticketSumBounds:null})){
    const noBoundOpts={ ...baseOpts, convFreqBounds:null, sum5kBounds:null, ticketSumBounds:null, _diversePatPlan:null };
    noBoundOpts._diversePatPlan=buildDiversePatPlan(ctx,uniqueLocks,pool,noBoundOpts);
    const r=trySolve(ctx,algo,uniqueLocks,pool,350,noBoundOpts);
    if(r) return { set:r, tier:'no-bound' };
  }
  if((hasBound||hasRange)&&!hardConvSum){
    const r=trySolve(ctx,algo,uniqueLocks,pool,200,{ ...baseOpts, rangeCons:[], crc:[null,null,null,null,null,null], hasRange:false, isStrict:false, boundCons:[], boundNeed:[], convFreqBounds:null, sum5kBounds:null, ticketSumBounds:null, maxSameParity:0, maxSameTail:0, allowSameTail:true, allowConsecutive:true, maxSameDecade:0, maxOverlap:null, topCap:0, capCounts:null });
    if(r) return { set:r, tier:'locks-only' };
  }

  if(hardConvSum) return { set:null, tier:'none' };

  let fallbackSet=null;
  for(let guard=0;guard<60;guard++){
    const remainingAll=pool.filter(x=>!uniqueLocks.includes(x));
    const remaining=topCap>0?remainingAll.filter(x=>capLockSet.has(x)||(capCounts[x]||0)<topCap):remainingAll;
    const source=remaining.length>=mainSize-uniqueLocks.length?remaining:remainingAll;
    const final=[...uniqueLocks], rem=source.slice();
    while(final.length<mainSize&&rem.length>0){ const idx=Math.floor(seededRandom()*rem.length); final.push(rem[idx]); rem.splice(idx,1); }
    if(final.length!==mainSize) break;
    final.sort((a,b)=>parseInt(a,10)-parseInt(b,10));
    if(!forbiddenSigs.has(final.join(','))){ fallbackSet=final; break; }
  }
  return fallbackSet?{ set:fallbackSet, tier:'random-fallback' }:{ set:null, tier:'none' };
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
  /* Không đưa số bộ/số dãy vào chữ ký: tăng số lượng chỉ nối thêm hàng mới,
     giữ nguyên các dãy đã tạo. Chỉ đổi ràng buộc mới cần sinh lại toàn bộ. */
  if(algo==='algo5') return JSON.stringify({t:CVN.currentType,a:'algo5'});
  const rows=CVN.online[CVN.currentType]||[], top=rows[0], ew=extraOpts?.effWeights;
  const g=ew?.global||{};
  const secCons=g.genConstraint!==false, secStruct=g.genStructure!==false, secAccept=g.genAccept!==false;
  return JSON.stringify({
    t:CVN.currentType,a:'algo4',l:locks,el:effectiveLocks,rc:rangeCons,bc:boundCons,sl:specLock,
    ss:selectedSpec,bp:basePool,sp:extraOpts.specPool||[],cf:extraOpts.convFreqBounds,s5:extraOpts.sum5kBounds,hc:extraOpts.hardConvSum,
    ts:extraOpts.ticketSumBounds,tc:(g.topCap||0),
    rg:{
      constraint:{on:secCons,ticketSum:secCons?(g.ticketSum?.[CVN.currentType]||null):null,sum5k:secCons?(g.sumBound5K?.[CVN.currentType]||null):null,conv30:secCons?(g.convFreq30Target?.[CVN.currentType]||null):null},
      structure:secStruct?{seed:g.seed||0,bestOfN:g.bestOfN??32,bestOfNAttempts:g.bestOfNAttempts??80,maxAttempts:g.maxAttempts??1500,diversityPenalty:g.diversityPenalty??0,coverageTarget:g.coverageTarget??0,maxSameParity:g.maxSameParity??5,maxSameTail:g.maxSameTail??3,maxSameDecade:g.maxSameDecade??4,maxOverlap:g.maxOverlap??0,maxSpecRepeat:g.maxSpecRepeat??2,specPreferUnused:g.specPreferUnused!==false}:null,
      accept:secAccept?{acceptLastDraw:g.acceptLastDraw!==false,specAcceptLastDraw:g.specAcceptLastDraw!==false,allowConsecutive:g.allowConsecutive!==false,allowSameTail:g.allowSameTail!==false,allowSkew:g.allowSkew===true}:null
    },
    dv:CVN._dataVer||1,top:(top?.date||'')+'|'+(top?.main||[]).join(','),dl:(CVN.deletedHistory[CVN.currentType]||[]).length
  });
}

function detectLockConstraintConflicts({ cfg, locks, rangeCons, boundCons, basePool, freq5Map, convFreqBounds, conv30Map }){
  const issues=[];
  const lockArr=Array.isArray(locks)?locks:[];
  const { crc, rSum, hasRange, isStrict }=normalizeRangeCons(rangeCons,cfg.size);
  const availByDec=[0,0,0,0,0,0];
  if(Array.isArray(basePool)){
    for(let i=0;i<basePool.length;i++) availByDec[Math.min((_toInt(basePool[i])/10)|0,5)]++;
  }
  const lockDec=[0,0,0,0,0,0];
  for(let i=0;i<lockArr.length;i++) lockDec[Math.min((_toInt(lockArr[i])/10)|0,5)]++;
  if(hasRange){
    if(rSum>cfg.size){
      issues.push(`tổng số lượng các Hàng chục (${rSum}) vượt quá ${cfg.size} số`);
    }
    let minAssigned=0;
    for(let g=0;g<6;g++){
      const req=crc[g]!==null?crc[g]:(isStrict?0:null);
      minAssigned+=req!==null?Math.max(req,lockDec[g]):lockDec[g];
      if(req!==null&&lockDec[g]>req){
        issues.push(`hàng ${g}x đã khóa ${lockDec[g]} số nhưng mục Hàng đang đặt ${req}`);
      }
      if(req!==null&&req>0&&Array.isArray(basePool)&&basePool.length&&availByDec[g]<req){
        issues.push(`hàng ${g}x yêu cầu ${req} số nhưng dàn nguồn chỉ có ${availByDec[g]} số`);
      }
    }
    if(rSum<=cfg.size&&minAssigned>cfg.size){
      issues.push(`số đã khóa ở hàng khác kết hợp mục Hàng vượt quá ${cfg.size} số`);
    }
  }
  if(Array.isArray(boundCons)&&boundCons.some(b=>b!==null&&b!==undefined&&b!==''&&!isNaN(b))){
    if(basePool&&basePool.length&&!isPoolFeasibleForConstraints(basePool,cfg.size,crc,hasRange,isStrict,boundCons,freq5Map||{},null,conv30Map,lockArr,null,{})){
      issues.push('các số đã khóa hoặc dàn nguồn không khớp điều kiện Biên 5K / Hàng chục');
    }
  }
  if(convFreqBounds&&convFreqBounds.min>=1){
    const pats=getCompatiblePatterns30(conv30Map,convFreqBounds,lockArr,rangeCons,cfg.size);
    if(!pats||!pats.length){
      issues.push(`không có mẫu QĐ 30K trong khoảng ${convFreqBounds.min}-${convFreqBounds.max} tương thích với các số/hàng đã khóa`);
    }
  }
  return issues;
}

function buildPredictionContext(options={}){
  const type=options.type||CVN.currentType, cfg=CVN.GAMES[type], rows=options.rows||CVN.online[type]||[];
  const requestedAlgo=options.algo||document.getElementById('algoSelect')?.value||'algo4';
  const algo=requestedAlgo==='algo5'?'algo5':'algo4';
  const resolvedPreset=resolveWeightsForTag('algo4');
  const effWeights=options.effWeights||resolvedPreset.weights, presetTag=options.presetTag||resolvedPreset.tag;
  const pureRandom=algo==='algo5', generatorRules=!pureRandom;
  const locks=[];
  if(!pureRandom){
    if(Array.isArray(options.locks)) locks.push(...options.locks);
    else document.querySelectorAll('.lock-main-val').forEach(inp=>{ const v=inp.value.trim(); if(v!==''){ const n=parseInt(v,10); if(n>=1&&n<=cfg.max) locks.push(pad2(n)); } });
  }
  const rangeCons=pureRandom?[]:(Array.isArray(options.rangeCons)?options.rangeCons:[...document.querySelectorAll('.lock-range-val')].map(i=>{
    const v=i.value.trim(); if(v==='') return null;
    const n=parseInt(v,10); return (Number.isFinite(n)&&n>=0)?n:null;
  }));
  const boundCons=pureRandom?[]:(Array.isArray(options.boundCons)?options.boundCons:[...document.querySelectorAll('.lock-bound-val')].map(i=>{
    const v=i.value.trim(); if(v==='') return null;
    const n=parseInt(v,10); return (Number.isInteger(n)&&n>=0&&n<=5)?n:null;
  }));
  let specLock=options.specLock||'';
  if(!pureRandom&&cfg.hasSpec&&cfg.specSeparate&&options.specLock===undefined){
    const inp=document.querySelector('.lock-spec-val');
    if(inp&&inp.value.trim()!==''){ const v=parseInt(inp.value.trim(),10); if(v>=1&&v<=cfg.specMax) specLock=pad2(v); }
  }

  const rawConv30=pureRandom?'':(options.convFreq30Text??document.getElementById('convFreq30LockInput')?.value??'').trim().toLowerCase();
  const rawSum5k=pureRandom?'':(options.sum5kText??document.getElementById('sumBound5KLockInput')?.value??'').trim();
  const gCfg=effWeights.global;
  const secCons=gCfg.genConstraint!==false, secStruct=gCfg.genStructure!==false;
  const convUnlimited=rawConv30==='-';
  let convFreqBounds=convUnlimited?null:parseConv30Range(rawConv30);
  if(!convUnlimited&&!convFreqBounds&&generatorRules&&secCons) convFreqBounds=normalizeConv30Range(gCfg.convFreq30Target?.[type]);
  let sum5kBounds=parseSum5KExpr(rawSum5k);
  if(!sum5kBounds&&generatorRules&&secCons&&gCfg.sumBound5K?.[type]){
    const sb=gCfg.sumBound5K[type];
    if(Number.isFinite(sb.min)&&Number.isFinite(sb.max)) sum5kBounds={ min:sb.min, max:sb.max };
  }
  const hardConvSum=Boolean((rawConv30&&rawConv30!=='-'?convFreqBounds:null)||(rawSum5k?sum5kBounds:null));
  const ticketSumBounds=(generatorRules&&secCons&&gCfg.ticketSum?.[type])?gCfg.ticketSum[type]:null;

  const pre=options.precomputed;
  const rowsForMain=pre?.rowsForMain||getRowsForPool(rows,'main',type);
  const conv30Map=pre?.conv30Map||buildConv30FreqMap(rows);
  const freq5Map=pre?.freq5Map||computeFreq5Map(rowsForMain,cfg.max,'main',type);
  const recentMainSet=pre?.recentMainSet||getRecentDrawSet(rowsForMain,cfg.max,'main',type);
  const recentSpecSet=pre?.recentSpecSet!==undefined?pre.recentSpecSet:((cfg.hasSpec&&cfg.specSeparate)?getRecentDrawSet(rows,cfg.specMax,'spec',type):null);

  const fbt=options.feasible||CVN.feasible[type]||{};
  const validMain=n=>/^\d{2}$/.test(n)&&parseInt(n,10)>=1&&parseInt(n,10)<=cfg.max;
  const validSpec=n=>/^\d{2}$/.test(n)&&parseInt(n,10)>=1&&parseInt(n,10)<=cfg.specMax;
  const selectedMain=pureRandom?[]:(options.selectedMain||fbt.selectedMain||[]).filter(validMain);
  const selectedSpec=pureRandom?[]:(options.selectedSpec||fbt.selectedSpec||[]).filter(validSpec);
  const selectionMode=options.selectionMode||fbt.selectionMode||'locks';
  const selectedAsPool=selectedMain.length>cfg.size||(selectedMain.length===cfg.size&&selectionMode==='pool');
  const basePool=selectedAsPool?[...new Set(selectedMain)]:[];
  const effectiveLocks=[...new Set(locks)].slice(0,cfg.size);
  const lockOutsidePool=basePool.length>0&&effectiveLocks.some(n=>!basePool.includes(n));
  const specLockOutsidePool=selectedSpec.length>0&&!!specLock&&!selectedSpec.includes(specLock);
  const lockConflicts=pureRandom?[]:detectLockConstraintConflicts({ cfg, locks:effectiveLocks, rangeCons, boundCons, basePool, freq5Map, convFreqBounds:hardConvSum?convFreqBounds:null, conv30Map });
  const numScores={};
  for(let i=1;i<=cfg.max;i++) numScores[pad2(i)]=1;
  const specScores={};
  if(cfg.hasSpec&&cfg.specSeparate) for(let i=1;i<=cfg.specMax;i++) specScores[pad2(i)]=1;
  const specPool=[...new Set(selectedSpec)];

  const mainCtx={ maxRange:cfg.max, mainSize:cfg.size, numScores, freq5Map, conv30Map };
  const specCtx=(cfg.hasSpec&&cfg.specSeparate)?{ maxRange:cfg.specMax, numScores:specScores }:null;
  const userCap=pureRandom?0:(secStruct?Math.max(0,parseInt(gCfg.topCap,10)||0):0);
  const ticketCount=Math.max(1,parseInt(options.ticketCount,10)||parseInt(document.getElementById('predictSizeSelect')?.value,10)||1);
  const slotNeed=Math.max(1,Number(options.slotNeed)||getActiveTicketLines()*ticketCount*cfg.size);
  const runtimeSet=new Set(pureRandom?[]:[...basePool,...effectiveLocks]);
  const runtimePool=pureRandom?[]:[...runtimeSet].sort((a,b)=>parseInt(a,10)-parseInt(b,10));
  const poolLen=pureRandom?0:(basePool.length||cfg.max);
  /* Khi topCap = 0: giữ nguyên 0 (tự nhiên, không ép chặn trần số lần lặp của từng số). */
  const topCap=pureRandom?0:userCap;
  const lockedInPool=basePool.length?effectiveLocks.filter(n=>basePool.includes(n)).length:effectiveLocks.length;
  const capRequired=slotNeed*Math.max(0,cfg.size-effectiveLocks.length)/cfg.size;
  const capInfeasible=!pureRandom&&secStruct&&userCap>0&&userCap*Math.max(0,poolLen-lockedInPool)<capRequired;
  const coverTarget=pureRandom?0:(secStruct?(Number(gCfg.coverageTarget)||0):0);
  if(!options.isolated) CVN._lastPool={ game:type, pool:runtimePool, topCap, coverTarget, slotNeed };
  initRngSeed(options.seed,pureRandom||!secStruct);
  return {
    type, cfg, rows, algo, locks, rangeCons, boundCons, specLock,
    selectedSpec, basePool, effectiveLocks, mainCtx, specCtx,
    lockOutsidePool, specLockOutsidePool, lockConflicts,
    extraOpts:{ convFreqBounds, sum5kBounds, ticketSumBounds, effWeights, presetTag, recentMainSet, recentSpecSet, hardConvSum, pureRandom, topCap, coverTarget, poolSize:poolLen, slotNeed, capInfeasible, specPool, gameType:type, ignoreDeletedHistory:options.ignoreDeletedHistory===true, lockOutsidePool, specLockOutsidePool, lockConflicts }
  };
}

function pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores, specPool=[], mainSig, specCount=null, delFull=null, gameType=CVN.currentType, recentSpecSet=null, acceptLastDraw=null, repeatCap=null, pureRandom=false, weights=null }){
  if(!cfg||!cfg.hasSpec||!cfg.specSeparate) return '';
  const baseAllSpec=Array.from({length:cfg.specMax},(_,i)=>PAD2[i+1]);
  if(pureRandom||algo==='algo5'){
    const num=baseAllSpec[Math.floor(seededRandom()*baseAllSpec.length)];
    if(specCount&&num) specCount[num]=(specCount[num]||0)+1;
    return num;
  }
  const restrictedSpec=(Array.isArray(selectedSpec)&&selectedSpec.length>0)||(Array.isArray(specPool)&&specPool.length>0);
  const selected=Array.isArray(selectedSpec)&&selectedSpec.length?selectedSpec:(Array.isArray(specPool)&&specPool.length?specPool:baseAllSpec);
  const filtered=selected.filter(s=>/^\d{2}$/.test(s)&&parseInt(s,10)>=1&&parseInt(s,10)<=cfg.specMax);
  if(specLock){
    if(restrictedSpec&&!filtered.includes(specLock)) return '';
    if(specCount) specCount[specLock]=(specCount[specLock]||0)+1;
    return specLock;
  }
  const deletedSet=delFull||getDeletedFullSignatureSet(gameType);
  const notDeleted=s=>!deletedSet.has(`${mainSig}|${s}`);
  const gw=weights?.global||(typeof W==='function'&&W()?.global)||{};
  const acceptRecent=gw.genAccept===false?true:(gw.specAcceptLastDraw!==undefined?(gw.specAcceptLastDraw!==false):((acceptLastDraw!==null&&acceptLastDraw!==undefined)?(acceptLastDraw!==false):(gw.acceptLastDraw!==false)));
  const notRecent=s=>(acceptRecent||!recentSpecSet||!recentSpecSet.has(s));
  const maxSpecRepeat=gw.genStructure===false?Number.MAX_SAFE_INTEGER:Math.max(1,parseInt(repeatCap??gw.maxSpecRepeat,10)||2);
  const preferUnused=gw.genStructure!==false&&gw.specPreferUnused!==false;
  const source=(filtered.length?filtered:baseAllSpec).filter(notRecent);
  const sourceBase=source.length?source:[];
  const avail=specCount?sourceBase.filter(s=>(specCount[s]||0)<maxSpecRepeat&&notDeleted(s)):sourceBase.filter(notDeleted);
  let pool=avail.length?avail:[];
  if(!pool.length&&!restrictedSpec) pool=sourceBase.filter(notDeleted);
  if(!pool.length&&!restrictedSpec) pool=sourceBase;
  if(!pool.length) return '';
  const scores={};
  for(const s of pool) scores[s]=preferUnused&&specCount&&!specCount[s]?3:1;
  const sNum=pickWeighted(pool,scores);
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
  if(trigger) trigger.disabled=true;
  container.innerHTML='<div class="prediction-progress"><span id="predictionProgressText">Chuẩn bị bộ sinh…</span><div class="prediction-progress-track"><div class="prediction-progress-fill" id="predictionProgressFill"></div></div><button type="button" class="prediction-cancel" data-action="cancel-predict">Dừng</button></div>';
  await yieldPredictionFrame();
  const tierCounts={ 'best-of-N':0, 'random-pure':0, 'retry-same-constraints':0, 'no-bound':0, 'locks-only':0, 'random-fallback':0, 'relaxed-overlap':0, 'none':0 }, labels=['A','B','C','D','E','F'];
  let completed=0, totalRows=0, wasCancelled=false;
  try{
    if(job.cancelled||CVN.currentType!==jobGame) return;
    const ctx=buildPredictionContext(), { cfg, algo, rangeCons, boundCons, specLock, selectedSpec, basePool, effectiveLocks, mainCtx, specCtx, extraOpts }=ctx;
    if(extraOpts.lockOutsidePool||extraOpts.specLockOutsidePool||(extraOpts.lockConflicts&&extraOpts.lockConflicts.length)){
      renderPredictionBox();
      const issues=[];
      if(extraOpts.lockOutsidePool) issues.push('khóa số chính nằm ngoài Dàn nguồn');
      if(extraOpts.specLockOutsidePool) issues.push('khóa số ĐB nằm ngoài dàn số ĐB đã chọn');
      if(extraOpts.lockConflicts?.length) issues.push(...extraOpts.lockConflicts);
      Utils.toast(`Không thể tạo: ${issues.join('; ')}. Hãy điều chỉnh lại ô Khóa hoặc Hàng/QĐ 30K.`,'error',6500);
      return;
    }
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
      for(let l=0;l<lpt;l++){ const saved=CVN.predictions[t*lpt+l]; if(saved?.spec) specCount[saved.spec]=(specCount[saved.spec]||0)+1; }
      const group=document.createElement('div'); group.className='predict-ticket-group'; group.dataset.ticket=String(t); group.innerHTML=ticketToolbarHtml(t,true);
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
            ? pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores:specCtx?.numScores, specPool:extraOpts.specPool, mainSig:result.set.join(','), specCount, delFull, gameType:jobGame, recentSpecSet:extraOpts.recentSpecSet, acceptLastDraw:extraOpts.effWeights?.global?.specAcceptLastDraw, repeatCap:extraOpts.effWeights?.global?.maxSpecRepeat, pureRandom:extraOpts.pureRandom===true, weights:extraOpts.effWeights })
            : '';
          if(cfg.hasSpec&&cfg.specSeparate&&!sNum){
            tierCounts['none']++;
            CVN.predictions[gi]=null; markPredFail(gi,true);
            const rowDiv=document.createElement('div'); rowDiv.className='predict-row'; rowDiv.id=`predictRow_${gi}`; group.appendChild(rowDiv);
            rowDiv.innerHTML=`<div class="predict-row-label">${labels[l]}</div><div class="predict-fail-hint">⛔ Không còn số ĐB hợp lệ trong dàn đã chọn — hãy bổ sung số hoặc nới giới hạn lặp.</div>`;
            completed++;
            continue;
          }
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
    const failed=tierCounts['none']||0;
    const fallbacks=(tierCounts['no-bound']||0)+(tierCounts['locks-only']||0)+(tierCounts['random-fallback']||0);
    const adjustments=tierCounts['relaxed-overlap']||0;
    const topCapNow=parseInt(extraOpts.topCap,10)||0;
    let capOver=0;
    if(topCapNow>0&&tierCounts['locks-only']===0&&tierCounts['random-fallback']===0){
      const cnt={};
      CVN.predictions.forEach(p=>{ if(p&&Array.isArray(p.main)) p.main.forEach(n=>cnt[n]=(cnt[n]||0)+1); });
      Object.keys(cnt).forEach(n=>{ if(!effectiveLocks.includes(n)&&cnt[n]>topCapNow) capOver++; });
    }
    if(fallbacks>0||adjustments>0||failed>0||capOver>0||extraOpts.capInfeasible){
      const warn=document.createElement('div'); warn.className='predict-fallback-warn';
      const parts=[];
      if(adjustments>0) parts.push(`ℹ️ Điều chỉnh mềm: ${adjustments} hàng`);
      if(tierCounts['relaxed-overlap']>0) parts.push(`nới Trùng tối đa: ${tierCounts['relaxed-overlap']}`);
      if(fallbacks>0) parts.push(`🚨 Fallback cứng: ${fallbacks} hàng`);
      if(tierCounts['no-bound']>0) parts.push(`bỏ Tổng vé, QĐ30K và Tổng 5K: ${tierCounts['no-bound']}`);
      if(tierCounts['locks-only']>0) parts.push(`chỉ giữ Khoá số: ${tierCounts['locks-only']}`);
      if(tierCounts['random-fallback']>0) parts.push(`ngẫu nhiên, bỏ ràng buộc cấu trúc: ${tierCounts['random-fallback']}`);
      if(failed>0) parts.push(`⛔ Không tạo được dãy thỏa ràng buộc: ${failed} hàng`);
      if(capOver>0) parts.push(`⚠️ ${capOver} số vượt Chặn dồn top (${topCapNow})`);
      if(extraOpts.capInfeasible) parts.push(`⚠️ Chặn dồn top ${topCapNow} không đủ chỗ cho các số không khoá (dàn ${extraOpts.poolSize}, ${extraOpts.slotNeed} ô); số khoá được miễn giới hạn`);
      const hint=(fallbacks>0||failed>0)?'Ràng buộc quá chặt — hãy nới lỏng trong Khoá hoặc Cài đặt':'Dãy vẫn được tạo thành công; điều chỉnh mềm không được tính là fallback.';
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
    if(typeof CVNEffects!=='undefined'){
      CVNEffects.pulsePredictionSuccess(box,{ validCount:CVN.predictions.filter(Boolean).length, ticketsCount:tickets, gameName:cfg.name, triggerEl:trigger });
    }
  }catch(err){
    if(CVN.currentType===jobGame){
      renderPredictionBox();
      Utils.toast('Không thể tạo bộ số: '+(err.message||'Lỗi không xác định'),'error',5000);
    }
  }finally{
    if(CVN._predictionJob===job) CVN._predictionJob=null;
    if(trigger) trigger.disabled=false;
  }
};
Actions['cancel-predict']=function(){
  if(!CVN._predictionJob) return;
  CVN._predictionJob.cancelled=true;
  const text=document.getElementById('predictionProgressText'); if(text) text.textContent='Đang dừng sau hàng hiện tại…';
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
  let validCount=0, oddCount=0, evenCount=0, sumTotal=0, balanceTotal=0;
  const cfg=CVN.GAMES[CVN.currentType];
  for(let i=0;i<total;i++){
    const pred=CVN.predictions[i];
    if(!pred||!pred.main) continue;
    validCount++;
    balanceTotal+=rowBalanceQuality(pred.main,cfg.max);
    for(let j=0;j<pred.main.length;j++){
      const n=pred.main[j], v=parseInt(n,10);
      uniqueNums.add(n); sumTotal+=v;
      if((v&1)===0) evenCount++; else oddCount++;
    }
  }
  if(validCount>0){
    const avgSum=Math.round(sumTotal/validCount);
    const avgBalance=Math.round(balanceTotal/validCount*100)/10;
    const strip=document.createElement('div'); strip.className='predict-summary-strip';
    strip.innerHTML=`<span>Dãy: <b>${validCount}/${total}</b></span><span title="Số riêng biệt đã xuất hiện trên toàn dải số của đài">Phủ toàn dải: <b>${uniqueNums.size}/${cfg.max}</b></span><span>Lẻ/Chẵn: <b>${oddCount}/${evenCount}</b></span><span>TB Tổng: <b>${avgSum}</b></span><span title="Điểm cân bằng cấu trúc 0–10: tổng quanh tâm, chẵn/lẻ, trải hàng chục, trải đuôi và hạn chế số liền kề. Chỉ mô tả hình dạng dãy, không phải dự đoán.">Cân bằng: <b>${avgBalance}/10</b></span>`;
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
    const group=document.createElement('div'); group.className='predict-ticket-group'; group.dataset.ticket=String(t);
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
  const performDelete=()=>{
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
  if(typeof CVNEffects!=='undefined') CVNEffects.animateTicketDelete(t,performDelete);
  else performDelete();
};

/* ═══ 3.7 — EDIT/DELETE/REGEN/SORT/RESET ═══ */
Actions['regen-pred']=el=>{
  Utils.haptic(20,el);
  const index=parseInt(el.dataset.index,10), ctx=buildPredictionContext();
  const { cfg, algo, rangeCons, boundCons, specLock, selectedSpec, basePool, effectiveLocks, mainCtx, specCtx, extraOpts }=ctx;
  if(extraOpts.lockOutsidePool||extraOpts.specLockOutsidePool||(extraOpts.lockConflicts&&extraOpts.lockConflicts.length)){
    const msg=extraOpts.lockConflicts?.length
      ? `Xung đột khóa: ${extraOpts.lockConflicts.join('; ')}.`
      : 'Khóa đang nằm ngoài dàn nguồn đã chọn. Hãy bỏ khoá hoặc bổ sung số vào dàn.';
    Utils.toast(msg,'error',5000);
    return;
  }
  if((CVN.online[CVN.currentType]||[]).length===0){ Utils.toast('Chưa có dữ liệu','error'); return; }
  const previous=CVN.predictions[index];
  const existingForRegen=CVN.predictions.map((row,i)=>i===index?null:row);
  const result=solvePredictions(mainCtx,algo,effectiveLocks,rangeCons,boundCons,existingForRegen,basePool,{ ...extraOpts, regenSignature:previous?.main?.join(',')||'' });
  if(!result.set){
    markPredFail(index,true);
    Utils.toast(result.reason==='lock-outside-pool'
      ? 'Khóa số chính nằm ngoài Dàn nguồn — hãy bỏ khoá hoặc bổ sung số vào dàn.'
      : 'Không tạo được dãy thỏa QĐ 30K / Tổng 5K đã nhập — hãy nới khoảng.','warning',4500);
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
    ? pickPredictionSpecNumber({ cfg, algo, specLock, selectedSpec, specScores:specCtx?.numScores, specPool:extraOpts.specPool, mainSig:result.set.join(','), specCount, delFull:getDeletedFullSignatureSet(CVN.currentType), gameType:CVN.currentType, recentSpecSet:extraOpts.recentSpecSet, acceptLastDraw:extraOpts.effWeights?.global?.specAcceptLastDraw, repeatCap:extraOpts.effWeights?.global?.maxSpecRepeat, pureRandom:extraOpts.pureRandom===true, weights:extraOpts.effWeights })
    : '';
  if(cfg.hasSpec&&cfg.specSeparate&&!sNum){
    markPredFail(index,true);
    renderPredictionBox();
    Utils.toast('Không còn số ĐB hợp lệ trong dàn đã chọn — hãy bổ sung số hoặc nới giới hạn lặp.','warning',4500);
    return;
  }
  const prevRow=CVN.predictions[index];
  if(prevRow) rememberDeletedRow(prevRow);
  CVN.predictions[index]=(cfg.hasSpec&&cfg.specSeparate)?{ main:result.set, spec:sNum }:{ main:result.set };
  if(CVN.activeTestIndex===index){
    CVN.testSets[CVN.currentType]={ main:[...result.set], spec:(cfg.hasSpec&&cfg.specSeparate)?(sNum||null):null, activeTestIndex:index };
  }
  markPredFail(index,false);
  renderPredictionBox(); saveTabState();
  if(CVN.matchInspectIndex===index||CVN.convInspectIndex===index||CVN.activeTestIndex===index) renderMatrix();
  const rowLbl=['A','B','C','D','E','F'][index%getRenderTicketLines()];
  if(typeof CVNEffects!=='undefined') CVNEffects.pulseRowRegen(index,rowLbl);
  Utils.toast(`Đã tạo mới [Hàng ${rowLbl}]`,'success',2200);
  const topCapNow=parseInt(extraOpts.topCap,10)||0;
  if(topCapNow>0){
    const cnt={};
    CVN.predictions.forEach((p,i)=>{ if(i===index||!p||!Array.isArray(p.main)) return; p.main.forEach(n=>cnt[n]=(cnt[n]||0)+1); });
    const over=result.set.filter(n=>!effectiveLocks.includes(n)&&(cnt[n]||0)>=topCapNow).length;
    if(over>0) Utils.toast(`Dãy mới vượt Chặn dồn top ở ${over} số — hãy tăng giới hạn nếu cần.`,'warning',4200);
  }
};
let _ballEditTarget=null;
function showBallEditError(msg){
  const errEl=document.getElementById('ballEditErrorMsg');
  if(!errEl) return;
  if(!msg){ errEl.textContent=''; errEl.classList.add('hidden'); return; }
  errEl.textContent=msg;
  errEl.classList.remove('hidden');
}
function applyEditedBallValue(rawVal){
  if(!_ballEditTarget) return false;
  const { index, isSpec, sub }= _ballEditTarget;
  const pred=CVN.predictions[index];
  if(!pred){ Actions['close-ball-edit'](); return false; }
  const cfg=CVN.GAMES[CVN.currentType], max=isSpec?cfg.specMax:cfg.max;
  const num=parseInt(String(rawVal??'').trim(),10);
  if(!Number.isFinite(num)||num<1||num>max){
    showBallEditError(`Vui lòng nhập số hợp lệ từ 01 đến ${pad2(max)}.`);
    return false;
  }
  const formatted=pad2(num);
  if(isSpec){
    pred.spec=formatted;
  } else {
    if(pred.main.some((n,i)=>i!==sub&&n===formatted)){
      showBallEditError(`Số ${formatted} đã tồn tại trong dãy này.`);
      return false;
    }
    pred.main[sub]=formatted;
    pred.main.sort((a,b)=>_toInt(a)-_toInt(b));
  }
  if(CVN.activeTestIndex===index){
    CVN.testSets[CVN.currentType].main=[...pred.main];
    if(cfg.hasSpec) CVN.testSets[CVN.currentType].spec=pred.spec||null;
  }
  Actions['close-ball-edit']();
  renderPredictionBox();
  if(CVN.matchInspectIndex===index||CVN.convInspectIndex===index||CVN.activeTestIndex===index) renderMatrix();
  saveTabState();
  const rowLbl=['A','B','C','D','E','F'][index%getRenderTicketLines()];
  Utils.toast(`Đã cập nhật ${isSpec?'số ĐB':'số'} ${formatted} [Hàng ${rowLbl}]`,'success',1600);
  return true;
}
function openBallEditModal(index,isSpec,sub){
  const pred=CVN.predictions[index]; if(!pred) return;
  const overlay=document.getElementById('ballEditModalOverlay');
  const titleEl=document.getElementById('ballEditModalTitle');
  const subEl=document.getElementById('ballEditModalSubtitle');
  const inp=document.getElementById('ballEditNumberInput');
  const grid=document.getElementById('ballEditQuickGrid');
  if(!overlay||!inp||!grid) return;
  closeOtherModals('ballEdit');
  _ballEditTarget={ index, isSpec, sub };
  const cfg=CVN.GAMES[CVN.currentType], max=isSpec?cfg.specMax:cfg.max;
  const current=isSpec?(pred.spec||'01'):pred.main[sub];
  const rowLbl=['A','B','C','D','E','F'][index%getRenderTicketLines()];
  const ticketNo=Math.floor(index/getRenderTicketLines())+1;
  if(titleEl) titleEl.textContent=isSpec?`✏️ Sửa số Đặc biệt · Bộ #${ticketNo} Hàng ${rowLbl}`:`✏️ Sửa số vị trí ${sub+1} · Bộ #${ticketNo} Hàng ${rowLbl}`;
  if(subEl) subEl.textContent=`Chọn hoặc nhập số trong khoảng 01 – ${pad2(max)} (hiện tại: ${current})`;
  inp.min='1'; inp.max=String(max); inp.value=String(parseInt(current,10)||'');
  showBallEditError('');
  const usedOther=new Set(isSpec?[]:pred.main.filter((_,i)=>i!==sub));
  const chips=[];
  for(let n=1;n<=max;n++){
    const s=pad2(n), isCur=s===current, isUsed=usedOther.has(s);
    const cls=`cvn-ball-pick${isCur?' is-current':''}${isSpec?' is-spec':''}`;
    chips.push(`<button type="button" class="${cls}" data-action="pick-ball-edit" data-num="${s}"${isUsed?' disabled aria-disabled="true" title="Đã có trong dãy"':''}>${s}</button>`);
  }
  grid.innerHTML=chips.join('');
  overlay.style.display='flex';
  requestAnimationFrame(()=>{ inp.focus(); inp.select(); });
}
Actions['close-ball-edit']=()=>{
  _ballEditTarget=null;
  const overlay=document.getElementById('ballEditModalOverlay');
  if(overlay) overlay.style.display='none';
  showBallEditError('');
};
Actions['confirm-ball-edit']=()=>{
  const inp=document.getElementById('ballEditNumberInput');
  if(inp) applyEditedBallValue(inp.value);
};
Actions['pick-ball-edit']=el=>{
  if(!el||el.disabled) return;
  applyEditedBallValue(el.dataset.num);
};
document.getElementById('ballEditNumberInput')?.addEventListener('keydown',e=>{
  if(e.key==='Enter'){ e.preventDefault(); Actions['confirm-ball-edit'](); }
});
document.getElementById('ballEditModalOverlay')?.addEventListener('click',e=>{
  if(e.target?.id==='ballEditModalOverlay') Actions['close-ball-edit']();
});
document.getElementById('readmeModalOverlay')?.addEventListener('click',e=>{
  if(e.target?.id==='readmeModalOverlay') Actions['close-readme']?.();
});
Actions['edit-ball']=el=>{
  const index=parseInt(el.dataset.index,10), isSpec=el.dataset.spec==='1', sub=parseInt(el.dataset.sub,10);
  openBallEditModal(index,isSpec,sub);
};
Actions['del-pred']=el=>{
  const index=parseInt(el.dataset.index,10);
  if(!Number.isFinite(index)||index<0||index>=CVN.predictions.length) return;
  const performDelete=()=>{
    const removedPred=CVN.predictions[index];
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
    Utils.haptic(14,el);
    Utils.toast(`Đã xóa [Hàng ${['A','B','C','D','E','F'][index%getRenderTicketLines()]}]`,'info',1800);
  };
  if(typeof CVNEffects!=='undefined') CVNEffects.animateRowDelete(index,performDelete);
  else performDelete();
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
Actions['reset-preds']=function(el,opts){
  const skipConfirm=!!(opts&&opts.skipConfirm), silent=!!(opts&&opts.silent);
  if(!skipConfirm&&!confirm('Xoá toàn bộ dãy dự đoán + khoá + hàng + biên?\n(Dàn số và số đặc biệt đã chọn vẫn được giữ nguyên)')) return;
  if(CVN._predictionJob) CVN._predictionJob.cancelled=true;
  const st=CVN.tabStates[CVN.currentType];
  st.mainLock=[]; st.specLock=''; st.rangeLock=[]; st.boundLock=[]; st.convFreq30Lock=''; st.sumBound5KLock=''; st.preds=[]; st.algo=DEFAULT_PREDICTION_ALGO; st.size='1'; st.lines='6'; st.activeLines=6;
  CVN.predictions=[]; CVN.predFail={}; CVN.activeTestIndex=-1; CVN.matchInspectIndex=-1; CVN.convInspectIndex=-1;
  const tSet=CVN.testSets[CVN.currentType]; tSet.main=[]; if(tSet.spec!==undefined) tSet.spec=null;
  renderLockInputs(); document.getElementById('predictContainer').innerHTML='';
  saveTabState();
  if(typeof renderMatrix==='function') renderMatrix();
  if(typeof updateFeasibleStatusBar==='function') updateFeasibleStatusBar();
  if(typeof updateSidebarPoolBadge==='function') updateSidebarPoolBadge();
  const tm=document.getElementById('toolsModalOverlay');
  if(tm&&tm.style.display==='flex'&&typeof Hub!=='undefined'&&['filter','opt'].includes(Hub.tab)&&typeof renderHub==='function') renderHub();
  if(!silent){
    if(typeof CVNEffects!=='undefined') CVNEffects.pulseReset();
    Utils.toast('Đã reset vé + khoá (dàn số đã chọn vẫn giữ nguyên)','success');
  }
};

