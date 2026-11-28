'use strict';
/* ==================================================================
   CVN SYSTEM — CORE · AUTH · MATRIX · SYNC · TREND PANEL (V261127.2)
   ================================================================== */

/* ═══ 2.1 — NAMESPACE ═══ */
const CVN = {
  app:null, auth:null, db:null,
  user:{ name:'', role:'guest', uid:null, email:null },
  sessionKey:null, viewingSessionKey:null, predictionCount:0, cachedLogSnapshot:'', _loginInProgress:false,
  currentType:'lotto', currentView:'matrix', iframeZoomed:false, resultDrawerOpen:false,
  showGapRow:true, showHeatHead:true,
  online:{ lotto:[], mega:[], power:[] },
  testSets:{ lotto:{main:[],spec:null,activeTestIndex:-1}, mega:{main:[],activeTestIndex:-1}, power:{main:[],spec:null,activeTestIndex:-1} },
  predictions:[], activeTestIndex:-1, matchInspectIndex:-1, convInspectIndex:-1,
  deletedHistory:{ lotto:[], mega:[], power:[] },
  tabStates:{
    lotto:{ mainLock:[], specLock:'', rangeLock:[], boundLock:[], convFreq30Lock:'', sumBound5KLock:'', algo:'algo1', size:'1', lines:'6', activeLines:6, preds:[] },
    mega: { mainLock:[], specLock:'', rangeLock:[], boundLock:[], convFreq30Lock:'', sumBound5KLock:'', algo:'algo1', size:'1', lines:'6', activeLines:6, preds:[] },
    power:{ mainLock:[], specLock:'', rangeLock:[], boundLock:[], convFreq30Lock:'', sumBound5KLock:'', algo:'algo1', size:'1', lines:'6', activeLines:6, preds:[] }
  },
  feasible:{ lotto:freshFeasible(), mega:freshFeasible(), power:freshFeasible() },
  accounts:{}, userAccess:{}, adminLogsPage:1, adminAuditPage:1, memberLogsPage:1,
  cachedAdminLogs:[], cachedMemberLogs:[], cachedAuditLogs:[],
  donateDeviceState:null, donateAdminReqs:[], donateAdminDevices:{}, donateAdminFilter:'all', donateModalTab:'confirm', _donateLastToastStatus:'',
  _versionMode:APP_VERSION_ENABLED?'on':'off',
  filterCache:new Map(), _histMatchCache:new Map(), _statsCache:new Map(), _dataVer:1, _predictionJob:null,
  activeBoundTarget:null, historySelections:{}, composeMeta:{ lotto:null, mega:null, power:null }, algoTab:'chung', algoGame:'lotto',
  historyChunks:[], historyPage:1, historyFilterGame:'all', historyFilterStatus:'all',
  LOGS_PER_PAGE:20, AUDIT_PER_PAGE:15, LOGIN_MAX_ATTEMPTS:3, LOGIN_LOCK_MS:30000, LOGIN_KEY_PREFIX:'cvn_login_attempts_',
  DRAW_SCHEDULE:{
    lotto:{ label:'Lotto 5/35', timeOptions:['13h00','21h00'], days:[0,1,2,3,4,5,6], slotMode:true },
    mega:{ label:'Mega 6/45', timeOptions:['18h15'], days:[0,3,5], slotMode:false },
    power:{ label:'Power 6/55', timeOptions:['18h15'], days:[2,4,6], slotMode:false }
  },
  GAMES:{
    lotto:{ name:'Lotto 5/35', max:35, size:5, hasSpec:true,  specMax:12, specSeparate:true,  decades:4 },
    mega: { name:'Mega 6/45',  max:45, size:6, hasSpec:false, specMax:0,  specSeparate:false, decades:5 },
    power:{ name:'Power 6/55', max:55, size:6, hasSpec:true,  specMax:55, specSeparate:false, decades:6 }
  },
  firebaseConfig:{
    apiKey:"AIzaSyDn0LiMLPmx33L-bNtkBiWgdX6rAkaf3O0",
    authDomain:"cvn-anls.firebaseapp.com",
    databaseURL:"https://cvn-anls-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId:"cvn-anls",
    storageBucket:"cvn-anls.firebasestorage.app",
    messagingSenderId:"355760609634",
    appId:"1:355760609634:web:4fbfcd32cd2ef68680f43b"
  },
  matrixTrend: { pool: 'main', num: '01' },
  weights: null
};
CVN._weightsVer = 1;
CVN.weights = typeof loadWeights === 'function' ? loadWeights() : JSON.parse(JSON.stringify(DEFAULT_WEIGHTS));
const W = () => CVN.weights;
function freshFeasible(){
  return { calculatedMain:[], calculatedSpec:[], selectedMain:[], selectedSpec:[],
    scores:{}, details:{}, specScores:{}, specDetails:{}, layerSummaries:null, scannedPeriod:0, presetLabel:'', presetTag:'', weightsVer:0, dataVer:0, mainSig:'', specSig:'' };
}

/* ═══ 2.2 — UTILS ═══ */
const PAD2=Array.from({length:100},(_,i)=>String(i).padStart(2,'0'));
const _rowMetaCache=new WeakMap();
let _rowMetaSeq=0;
function getRowMeta(row){
  if(!row||typeof row!=='object') return { id:0, mainInts:[], specInt:NaN, mainSet:new Set(), convPat:'' };
  let m=_rowMetaCache.get(row);
  if(m) return m;
  const rawMain=Array.isArray(row.main)?row.main:[];
  const mainInts=[], decs=[], mainSet=new Set();
  for(let i=0;i<rawMain.length;i++){
    const v=parseInt(rawMain[i],10);
    if(Number.isFinite(v)){
      mainInts.push(v);
      decs.push(v<=0?0:Math.min(Math.floor(v/10),5));
      mainSet.add(v>=0&&v<100?PAD2[v]:String(v).padStart(2,'0'));
    }
  }
  decs.sort((a,b)=>a-b);
  const specInt=row.spec?parseInt(row.spec,10):NaN;
  m={ id:++_rowMetaSeq, mainInts, specInt, mainSet, convPat:decs.join(' ') };
  _rowMetaCache.set(row,m);
  return m;
}
const _vnPartsFmt=new Intl.DateTimeFormat('en-CA',{ timeZone:'Asia/Ho_Chi_Minh', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false, weekday:'short' });
const _vnLongDateFmt=new Intl.DateTimeFormat('vi-VN',{ weekday:'long', year:'numeric', month:'2-digit', day:'2-digit', timeZone:'Asia/Ho_Chi_Minh' });
const _vnWdMap={ Sun:0, Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6 };
const _mqlCoarse=(typeof window!=='undefined'&&window.matchMedia)?window.matchMedia('(pointer: coarse)'):null;
const _mqlTouchMob=(typeof window!=='undefined'&&window.matchMedia)?window.matchMedia('(max-width:900px),(pointer:coarse)'):null;
let _isCoarsePtr=_mqlCoarse?_mqlCoarse.matches:false;
let _isTouchMob=_mqlTouchMob?_mqlTouchMob.matches:false;
const _bindMql=(mql,fn)=>{ if(!mql) return; if(mql.addEventListener) mql.addEventListener('change',e=>fn(e.matches)); else if(mql.addListener) mql.addListener(e=>fn(e.matches)); };
_bindMql(_mqlCoarse,v=>{ _isCoarsePtr=v; });
_bindMql(_mqlTouchMob,v=>{ _isTouchMob=v; });
const isCoarsePointer=()=>_isCoarsePtr;
const isTouchMobile=()=>window.innerWidth<=900||_isCoarsePtr;

const VNTime = {
  parts(date=new Date()){
    const d=(date instanceof Date)?date:new Date(date);
    const map={};
    const pts=_vnPartsFmt.formatToParts(d);
    for(let i=0;i<pts.length;i++){ const p=pts[i]; if(p.type!=='literal') map[p.type]=p.value; }
    const hh=parseInt(map.hour,10)%24;
    return {
      year:parseInt(map.year,10), month:parseInt(map.month,10), day:parseInt(map.day,10),
      hour:hh, minute:parseInt(map.minute,10), second:parseInt(map.second,10),
      weekday:_vnWdMap[map.weekday]??d.getDay(),
      dd:map.day, mm:map.month, yyyy:map.year,
      hh:PAD2[hh]||String(hh).padStart(2,'0'), mi:map.minute, ss:map.second
    };
  },
  dateStr(d=new Date()){ const p=this.parts(d); return `${p.dd}/${p.mm}/${p.yyyy}`; },
  isoStr(d=new Date()){ const p=this.parts(d); return `${p.yyyy}-${p.mm}-${p.dd}`; },
  timeStr(d=new Date()){ const p=this.parts(d); return `${p.hh}:${p.mi}:${p.ss}`; },
  dateTimeStr(d=new Date()){ const p=this.parts(d); return `${p.hh}:${p.mi}:${p.ss} ${p.dd}/${p.mm}/${p.yyyy}`; },
  longDateStr(d=new Date()){ return _vnLongDateFmt.format(d instanceof Date?d:new Date(d)); },
  epochFromVn(year,month,day,hour=0,minute=0,second=0){ return Date.UTC(year,month-1,day,hour-7,minute,second); },
  isoToDisplay(iso){ const m=String(iso||'').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/); return m?`${m[3]}/${m[2]}/${m[1]}`:''; },
  displayToIso(disp){ const m=String(disp||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m?`${m[3]}-${String(m[2]).padStart(2,'0')}-${String(m[1]).padStart(2,'0')}`:''; },
  weekdayFromDisplay(disp){
    const m=String(disp||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if(!m) return -1;
    return new Date(Date.UTC(parseInt(m[3],10),parseInt(m[2],10)-1,parseInt(m[1],10))).getUTCDay();
  },
  normalizeSlotForGame(type,rawSlot,now=new Date()){
    const s=String(rawSlot||'').trim().toLowerCase();
    if(type==='lotto'){
      if(s.includes('13')) return '13h00';
      if(s.includes('21')) return '21h00';
      const p=this.parts(now);
      return (p.hour*60+p.minute)<(13*60+5)?'13h00':'21h00';
    }
    return '18h15';
  },
  defaultDrawMeta(type,now=new Date()){
    const p=this.parts(now), mins=p.hour*60+p.minute;
    if(type==='lotto'){
      if(mins<13*60+5) return { iso:this.isoStr(now), date:this.dateStr(now), slot:'13h00' };
      if(mins<21*60+5) return { iso:this.isoStr(now), date:this.dateStr(now), slot:'21h00' };
      const tmr=new Date(this.epochFromVn(p.year,p.month,p.day+1,12,0,0));
      return { iso:this.isoStr(tmr), date:this.dateStr(tmr), slot:'13h00' };
    }
    const days=CVN.DRAW_SCHEDULE[type]?.days||[];
    let off=0;
    for(let i=0;i<7;i++){
      const wd=(p.weekday+i)%7;
      if(days.includes(wd)&&(i>0||mins<18*60+20)){ off=i; break; }
    }
    const td=new Date(this.epochFromVn(p.year,p.month,p.day+off,12,0,0));
    return { iso:this.isoStr(td), date:this.dateStr(td), slot:'18h15' };
  }
};
const _dragState={ box:null, sx:0, sy:0, il:0, it:0 };
function _setDragPos(box,x,y){
  /* inline !important để thắng các rule canh giữa có !important trong CSS (compact-utility-modal) */
  box.style.setProperty('left',x+'px','important');
  box.style.setProperty('top',y+'px','important');
  box.style.setProperty('transform','none','important');
}
function _onDragMove(cx,cy){
  const box=_dragState.box; if(!box) return;
  const maxX=Math.max(4,window.innerWidth-Math.min(box.offsetWidth||200,120));
  const maxY=Math.max(4,window.innerHeight-50);
  const nx=Math.max(4-Math.max(0,(box.offsetWidth||0)-120),Math.min(maxX,_dragState.il+cx-_dragState.sx));
  const ny=Math.max(4,Math.min(maxY,_dragState.it+cy-_dragState.sy));
  _setDragPos(box,nx,ny);
}
const _onMouseMove=e=>_onDragMove(e.clientX,e.clientY);
const _onTouchMove=e=>{ if(_dragState.box&&e.touches.length===1) _onDragMove(e.touches[0].clientX,e.touches[0].clientY); };
function _stopActiveDrag(){
  if(!_dragState.box) return;
  _dragState.box=null;
  document.removeEventListener('mousemove',_onMouseMove);
  document.removeEventListener('mouseup',_stopActiveDrag);
  document.removeEventListener('touchmove',_onTouchMove);
  document.removeEventListener('touchend',_stopActiveDrag);
}
const Utils = {
  escapeHtml(s){ return s==null?'':String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); },
  escapeAttr(s){ return s==null?'':String(s).replace(/"/g,'&quot;').replace(/'/g,'&#39;'); },
  csvCell(v){ let s=String(v??'').replace(/\r\n/g,'\n').replace(/\r/g,'\n'); if(/^[=+\-@\t]/.test(s)) s="'"+s; return '"'+s.replace(/"/g,'""')+'"'; },
  padZero(n,len=2){
    const num=parseInt(n,10);
    if(len===2&&Number.isInteger(num)&&num>=0&&num<100) return PAD2[num];
    return String(n??'').padStart(len,'0');
  },
  pad2(v){
    const n=parseInt(v,10);
    if(Number.isInteger(n)&&n>=0&&n<100) return PAD2[n];
    return String(v??'').replace(/\D/g,'').padStart(2,'0');
  },
  clamp(v,min,max){ return Math.max(min,Math.min(max,v)); },
  toast(msg,type='info',dur=3200){
    const c=document.getElementById('toastContainer'); if(!c) return console.log(msg);
    const icons={ success:'✅', error:'❌', warning:'⚠️', info:'ℹ️' };
    const el=document.createElement('div'); el.className='toast-item '+type;
    el.innerHTML=`<span style="font-size:.9rem">${icons[type]||'ℹ️'}</span><span>${Utils.escapeHtml(msg)}</span>`;
    c.appendChild(el);
    setTimeout(()=>{ el.classList.add('fade-out'); setTimeout(()=>el.remove(),300); },dur);
  },
  downloadTextFile(name,text,mime=null){
    if(!mime){
      const ext=String(name||'').split('.').pop().toLowerCase();
      mime=ext==='json'?'application/json;charset=utf-8':(ext==='csv'?'text/csv;charset=utf-8':(ext==='js'?'application/javascript;charset=utf-8':((ext==='html'||ext==='htm')?'text/html;charset=utf-8':'text/plain;charset=utf-8')));
    }
    const a=document.createElement('a');
    let objUrl=null;
    try{
      if(typeof Blob!=='undefined'&&typeof URL!=='undefined'&&typeof URL.createObjectURL==='function'){
        objUrl=URL.createObjectURL(new Blob([String(text??'')],{ type:mime }));
        a.href=objUrl;
      }
    }catch{}
    if(!objUrl) a.href=`data:${mime},`+encodeURIComponent(text);
    a.download=name; a.style.display='none';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    if(objUrl) setTimeout(()=>URL.revokeObjectURL(objUrl),1500);
  },
  async copyText(text,successMsg='Đã sao chép'){
    const str=String(text??'');
    if(!str){ this.toast('Không có nội dung để sao chép','warning'); return false; }
    try{
      if(navigator.clipboard?.writeText){ await navigator.clipboard.writeText(str); this.toast(successMsg,'success'); return true; }
    }catch{}
    const ta=document.createElement('textarea');
    ta.value=str; ta.style.cssText='position:fixed;opacity:0;left:-9999px';
    document.body.appendChild(ta); ta.select();
    let ok=false;
    try{ ok=document.execCommand('copy'); }catch{}
    ta.remove();
    this.toast(ok?successMsg:'Không thể sao chép',ok?'success':'error');
    return ok;
  },
  haptic(pattern=18,el=null){
    const isMob=_isTouchMob;
    if(isMob&&typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'){
      try{ navigator.vibrate(pattern); }catch{}
    }
    if(el&&isMob){
      el.classList.remove('btn-haptic-pulse');
      void el.offsetWidth;
      el.classList.add('btn-haptic-pulse');
      setTimeout(()=>el.classList.remove('btn-haptic-pulse'),260);
    }
  },
  makeDraggable(boxId,titleId){
    const box=document.getElementById(boxId), title=document.getElementById(titleId);
    if(!box||!title) return;
    box.dataset.dragBound='1';
    const start=(cx,cy,target,evt)=>{
      if(target.closest('button')||['INPUT','TEXTAREA','SELECT'].includes(target.tagName)) return;
      _stopActiveDrag();
      const r=box.getBoundingClientRect();
      box.style.setProperty('transform','none','important');
      box.style.setProperty('left',r.left+'px','important');
      box.style.setProperty('top',r.top+'px','important');
      _dragState.box=box; _dragState.sx=cx; _dragState.sy=cy; _dragState.il=r.left; _dragState.it=r.top;
      document.addEventListener('mousemove',_onMouseMove);
      document.addEventListener('mouseup',_stopActiveDrag);
      document.addEventListener('touchmove',_onTouchMove,{ passive:true });
      document.addEventListener('touchend',_stopActiveDrag);
      if(evt&&evt.cancelable) evt.preventDefault();
    };
    title.addEventListener('mousedown',e=>start(e.clientX,e.clientY,e.target,e));
    title.addEventListener('touchstart',e=>{ if(window.innerWidth<=900) return; if(e.touches.length===1) start(e.touches[0].clientX,e.touches[0].clientY,e.target,e); },{ passive:false });
    /* Cho phép kéo bằng ngón tay trên mobile ở vùng tiêu đề (giữ nguyên khả năng bấm nút ✕) */
    title.addEventListener('touchstart',e=>{ if(window.innerWidth>900) return; if(e.touches.length!==1) return; if(e.target.closest('button')) return; start(e.touches[0].clientX,e.touches[0].clientY,e.target,e); },{ passive:false });
  }
};
const RESERVED_NAME='daica'; /* tên dành riêng cho vai trò superadmin (rules cũng chặn) */
const isSuperUser=()=>CVN.user.role==='superadmin';
const roleLevel=()=>CVN.user.role==='superadmin'?2:CVN.user.role==='admin'?1:0;
const escapeHtml=Utils.escapeHtml, escapeAttr=Utils.escapeAttr, padZero=Utils.padZero, pad2=Utils.pad2, downloadTextFile=Utils.downloadTextFile;
function buildVietlottSmsMessages(gameKey, mode, payload, linesPerTicket=6){
  const cfg=CVN.GAMES[gameKey]||CVN.GAMES.lotto;
  const prefix=cfg.specSeparate?'535 K1':(gameKey==='mega'?'645 K1':'655 K1');
  if(mode==='bao'){
    const rawMain=(payload&&Array.isArray(payload.main))?payload.main:[];
    const mainStrs=[...new Set(rawMain.map(n=>parseInt(n,10)).filter(n=>Number.isInteger(n)&&n>=1&&n<=cfg.max))].sort((a,b)=>a-b).map(n=>pad2(n));
    if(mainStrs.length<cfg.size) return { messages:[], joined:'', isBao:true, baoSize:0, mainStrs:[], specStr:null };
    const baoSize=parseInt(payload?.baoSize,10)||mainStrs.length;
    const spInt=parseInt(payload?.spec,10);
    const specStr=(cfg.specSeparate&&Number.isInteger(spInt)&&spInt>=1&&spInt<=cfg.specMax)?pad2(spInt):null;
    if(payload?.baoMode==='spec'&&cfg.specSeparate){
      if(mainStrs.length!==cfg.size) return { messages:[], joined:'', isBao:true, baoSize:0, mainStrs:[], specList:[], baoMode:'spec' };
      const specList=[...new Set((Array.isArray(payload.specList)?payload.specList:[]).map(n=>parseInt(n,10)).filter(n=>Number.isInteger(n)&&n>=1&&n<=cfg.specMax))].sort((a,b)=>a-b).map(n=>pad2(n));
      if(specList.length<4) return { messages:[], joined:'', isBao:true, baoSize:0, mainStrs, specList, baoMode:'spec' };
      const sms=`${prefix} BD${specList.length} S ${mainStrs.join(' ')}-${specList.join(' ')}`;
      return { messages:[sms], joined:sms, isBao:true, baoMode:'spec', baoSize:specList.length, mainStrs, specList, specStr:null };
    }
    const sms=cfg.specSeparate
      ? `${prefix} BC${baoSize} S ${mainStrs.join(' ')}${specStr?'-'+specStr:''}`
      : `${prefix} B${baoSize} S ${mainStrs.join(' ')}`;
    return { messages:[sms], joined:sms, isBao:true, baoSize, mainStrs, specStr };
  }
  const items=Array.isArray(payload)?payload:[];
  const tokens=[];
  for(let i=0;i<items.length;i++){
    const ln=items[i]; if(!ln||!Array.isArray(ln.main)) continue;
    const m=[...new Set(ln.main.map(n=>parseInt(n,10)).filter(n=>Number.isInteger(n)&&n>=1&&n<=cfg.max))].sort((a,b)=>a-b).map(n=>pad2(n));
    if(m.length!==cfg.size) continue;
    const spInt=parseInt(ln.spec,10);
    const sp=(cfg.specSeparate&&Number.isInteger(spInt)&&spInt>=1&&spInt<=cfg.specMax)?pad2(spInt):null;
    if(cfg.specSeparate&&!sp) continue;
    tokens.push(cfg.specSeparate?`S ${m.join(' ')}-${sp}`:`S ${m.join(' ')}`);
  }
  const chunk=Math.max(1,Math.min(6,parseInt(linesPerTicket,10)||6));
  const messages=[];
  for(let i=0;i<tokens.length;i+=chunk) messages.push(`${prefix} ${tokens.slice(i,i+chunk).join(' ')}`);
  return { messages, joined:messages.join('\n'), isBao:false };
}
function normalizeMainNumbers(values,maxRange,size=0){
  const out=[];
  for(const value of (Array.isArray(values)?values:[])){
    const n=parseInt(String(value).replace(/[^0-9]/g,''),10);
    if(Number.isInteger(n)&&n>=1&&n<=maxRange&&!out.includes(n)) out.push(n);
  }
  out.sort((a,b)=>a-b);
  return size>0?out.slice(0,size):out;
}
function normalizeSpecNumber(value,maxRange){
  const n=parseInt(String(value??'').replace(/[^0-9]/g,''),10);
  return Number.isInteger(n)&&n>=1&&n<=maxRange?n:null;
}

/* ═══ 2.2B — SAFE ARITHMETIC EVALUATOR (thay cho new Function) ═══ */
function safeEvalArith(expr,val){
  const src=String(expr).replace(/\bval\b/g,'('+Number(val)+')');
  if(!/^[0-9+\-*/().\seE]*$/.test(src)) throw new Error('bad expr');
  let i=0;
  const skip=()=>{ while(src[i]===' ') i++; };
  function factor(){
    skip();
    if(src[i]==='-'){ i++; return -factor(); }
    if(src[i]==='+'){ i++; return factor(); }
    if(src[i]==='('){ i++; const v=expr_(); skip(); if(src[i]!==')') throw new Error('paren'); i++; return v; }
    const m=src.slice(i).match(/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/);
    if(!m) throw new Error('num'); i+=m[0].length; return parseFloat(m[0]);
  }
  function term(){ let v=factor(); for(;;){ skip(); const c=src[i]; if(c==='*'){ i++; v*=factor(); } else if(c==='/'){ i++; v/=factor(); } else return v; } }
  function expr_(){ let v=term(); for(;;){ skip(); const c=src[i]; if(c==='+'){ i++; v+=term(); } else if(c==='-'){ i++; v-=term(); } else return v; } }
  const r=expr_(); skip(); if(i<src.length) throw new Error('trailing'); return r;
}

/* ═══ 2.3 — TOOLTIP ENGINE ═══ */
const TooltipEngine = {
  portal: null, activeTooltip: null,
  init() { this.portal = document.getElementById('cvn-tooltip-portal'); },
  show(target, data) {
    if (!this.portal || !data) return;
    this.hide();
    const tt = document.createElement('div'); tt.className = 'cvn-tooltip';
    const ttId = target.dataset.tooltipId;
    const inputEl = document.getElementById(ttId);
    const currentVal = inputEl ? (parseFloat(inputEl.value) || 0) : 0;
    const processText = (text) => {
      if (!text) return '';
      let out = text.replace(/\{val\}/g, currentVal);
      out = out.replace(/\{\((.*?)\)\.toFixed\((\d+)\)\}/g, (m, expr, d) => {
        try { const r = safeEvalArith(expr,currentVal); return Number(r).toFixed(parseInt(d)); } 
        catch (e) { return '0'; }
      });
      return out;
    };
    let s = '';
    if (data.explain) s += `<div class="tt-section tt-explain"><b>📝 Giải thích</b><div>${processText(data.explain)}</div></div>`;
    if (data.effect) s += `<div class="tt-section tt-effect"><b>📊 Tác động</b><div>${processText(data.effect)}</div></div>`;
    if (data.formula) s += `<div class="tt-section tt-formula"><b>🧮 Công thức</b><div><code>${processText(data.formula)}</code></div></div>`;
    if (data.recommend) s += `<div class="tt-section tt-recommend"><b>💡 Khuyến nghị</b><div>${processText(data.recommend)}</div></div>`;
    if (data.example) s += `<div class="tt-section tt-example"><b>📈 Ví dụ</b><div>${processText(data.example)}</div></div>`;
    if (data.warning) s += `<div class="tt-section tt-warning"><b>⚠️ Lưu ý</b><div>${processText(data.warning)}</div></div>`;
    tt.innerHTML = `<div class="tt-header"><span>${escapeHtml(data.title||'Thông tin')}</span><span class="tt-close-btn" style="cursor:pointer;color:#666" role="button" aria-label="Đóng">✕</span></div><div class="tt-body">${s}</div>`;
    tt.querySelector('.tt-close-btn')?.addEventListener('click', () => this.hide());
    this.portal.appendChild(tt); this.activeTooltip = tt;
    const r = target.getBoundingClientRect(), tr = tt.getBoundingClientRect();
    let l = r.left + (r.width / 2) - (tr.width / 2), t = r.bottom + 8;
    if (l + tr.width > window.innerWidth - 10) l = window.innerWidth - tr.width - 10;
    if (l < 10) l = 10;
    if (t + tr.height > window.innerHeight - 10) t = r.top - tr.height - 8;
    if (t < 8) t = 8;
    tt.style.left = `${l}px`; tt.style.top = `${t}px`;
  },
  hide() {
    if (this.activeTooltip?.parentNode) this.activeTooltip.parentNode.removeChild(this.activeTooltip);
    this.activeTooltip = null;
  }
};

function setupTooltips() {
  TooltipEngine.init();
  const showTT = (e) => {
    const el = e.target.closest('[data-tooltip-id]');
    if (el?.dataset.tooltipId && window.CVN_TOOLTIP_DATA) {
      const data = window.CVN_TOOLTIP_DATA[el.dataset.tooltipId];
      if (data) TooltipEngine.show(el, data);
    }
  };
  const hideTT = (e) => { if (e.target.closest('[data-tooltip-id]')) TooltipEngine.hide(); };
  document.addEventListener('mouseover', (e) => { if (!isTouchMobile()) showTT(e); });
  document.addEventListener('mouseout', (e) => { if (!isTouchMobile()) hideTT(e); });
  document.addEventListener('focusin', (e) => {
    if (e.target?.classList?.contains('conv-custom-input')) { requestAnimationFrame(() => e.target.select()); return; }
    if (!isTouchMobile()) showTT(e);
  });
  document.addEventListener('focusout', hideTT);
  document.addEventListener('scroll', () => TooltipEngine.hide(), { passive: true, capture: true });
}

/* ═══ 2.4 — ACTIONS REGISTRY & UNIFIED EVENT DELEGATION ═══ */
const Actions={};
function dispatch(action,el,evt){
  const fn=Actions[action];
  if(typeof fn!=='function') return;
  try{ fn(el,evt); }catch(err){ console.error(err); Utils.toast(`Lỗi: ${err.message}`,'error',5000); }
}
document.addEventListener('click',e=>{
  const t=e.target;
  if(t.tagName==='INPUT'&&t.type==='file') return;

  const nlBox=document.getElementById('notificationList'), dlWrap=document.getElementById('drawLampWrap');
  if(nlBox&&!nlBox.classList.contains('hidden')&&!(dlWrap&&dlWrap.contains(t))){
    nlBox.classList.add('hidden');
    document.getElementById('drawLamp')?.setAttribute('aria-expanded','false');
  }
  if(t.id==='donateModalOverlay'){ Actions['close-donate']?.(); return; }
  if(t.id==='changelogModalOverlay'){ Actions['close-changelog']?.(); return; }
  const bpModal=document.getElementById('boundPickerModal');
  if(bpModal&&bpModal.style.display==='block'&&!bpModal.contains(t)&&!t.matches('[data-bound]')){
    bpModal.style.display='none';
  }
  if(!t.closest('.cvn-tooltip')){
    const icon=t.closest('.tooltip-icon');
    const ttField=icon?icon.closest('[data-tooltip-id]'):(isTouchMobile()&&t.closest('label')?t.closest('[data-tooltip-id]'):null);
    if(ttField&&window.CVN_TOOLTIP_DATA?.[ttField.dataset.tooltipId]){
      TooltipEngine.show(ttField,window.CVN_TOOLTIP_DATA[ttField.dataset.tooltipId]);
      return;
    }
    if(TooltipEngine.activeTooltip&&!t.closest('[data-tooltip-id]')) TooltipEngine.hide();
  }

  const a=t.closest('[data-action]'); if(a&&!a.disabled){ e.preventDefault(); dispatch(a.dataset.action,a,e); return; }
  const g=t.closest('[data-game]'); if(g){ e.preventDefault(); switchGame(g.dataset.game); return; }
  const v=t.closest('[data-view]'); if(v){ e.preventDefault(); switchView(v.dataset.view); return; }
  const at=t.closest('[data-algo-tab]'); if(at){ e.preventDefault(); dispatch('algo-tab',at); return; }
  const ag=t.closest('[data-algo-game]'); if(ag){ e.preventDefault(); dispatch('algo-game',ag); return; }
  const b=t.closest('[data-bound]'); if(b){ e.preventDefault(); openBoundPicker(b.dataset.bound,e); return; }

  const ball=t.closest('.feasible-num-ball');
  if(ball&&typeof toggleFeasibleBall==='function'){ toggleFeasibleBall(ball.dataset.num,ball.dataset.spec==='1'); return; }
  const fltRow=t.closest('.flt-row-item');
  if(fltRow&&!t.closest('button')&&typeof toggleFeasibleBall==='function'){ toggleFeasibleBall(fltRow.dataset.num,fltRow.dataset.spec==='1'); }
});
document.addEventListener('change',e=>{
  const t=e.target; if(!t) return;
  const id=String(t.id||'');
  if(t.matches('[data-color]')){ applyThemeFromPickers(); return; }
  if(id==='predictLinesSelect'){
    const type=CVN.currentType, st=CVN.tabStates[type];
    const oldLines=Utils.clamp(parseInt(st.activeLines||st.lines||'6',10)||6,1,6);
    const newLines=Utils.clamp(parseInt(t.value||'6',10)||6,1,6);
    const oldPreds=CVN.predictions.map(p=>p?{main:[...p.main],spec:p.spec}:null);
    const tickets=Utils.clamp(parseInt(document.getElementById('predictSizeSelect')?.value||st.size||'1',10)||1,1,6);
    const rebuilt=[];
    for(let ti=0;ti<tickets;ti++){
      for(let li=0;li<newLines;li++){
        rebuilt.push(li<oldLines?(oldPreds[ti*oldLines+li]||null):null);
      }
    }
    CVN.predictions=rebuilt;
    if(CVN.predFail) CVN.predFail={};
    st.lines=String(newLines);
    st.activeLines=newLines;
    st.size=String(tickets);
    saveTabState();
    /* Yêu cầu 07: chọn số dãy / số bộ chỉ thay đổi khung hiển thị — KHÔNG tự sinh bộ số */
    if(typeof renderPredictionBox==='function') renderPredictionBox();
    if(typeof renderMatrix==='function') renderMatrix();
    Utils.toast(`Đã đổi khung hiển thị: ${tickets} bộ × ${newLines} dãy. Bấm “Tạo bộ số” khi muốn sinh dãy mới.`,'info',2600);
    return;
  }
  if(id==='predictSizeSelect'||id==='algoSelect'){ saveTabState(); return; }
  if(id==='smsPurchaseDate'||id==='smsPurchaseSlot'){
    if(typeof getComposeSelectedMeta==='function'){
      const gameKey=CVN.currentType;
      const { purchaseDate, purchaseSlot, iso }=getComposeSelectedMeta(gameKey);
      CVN.composeMeta[gameKey]={ iso, date:purchaseDate, slot:purchaseSlot };
    }
    return;
  }
  const dateMatch=id.match(/^journalDate_(\d+)$/);
  if(dateMatch){
    const idx=parseInt(dateMatch[1],10);
    CVN.historySelections[idx]={...(CVN.historySelections[idx]||{}),date:t.value};
    if(typeof renderHistoryPage==='function') renderHistoryPage(CVN.historyPage||1);
    return;
  }
  const slotMatch=id.match(/^journalSlot_(\d+)$/);
  if(slotMatch){
    const idx=parseInt(slotMatch[1],10);
    CVN.historySelections[idx]={...(CVN.historySelections[idx]||{}),slot:t.value};
    if(typeof renderHistoryPage==='function') renderHistoryPage(CVN.historyPage||1);
    return;
  }
  if(id==='hubGame'){
    Hub.game=t.value; Hub.trendSelected=null; Hub.trendFocus=null;
    if(Hub.tab==='filter'&&t.value!==CVN.currentType) switchGame(t.value);
    else if(typeof renderHub==='function') renderHub();
    return;
  }
  if(id==='optMetaDate_bao'||id==='optMetaSlot_bao'||id==='optMetaDate_single'||id==='optMetaSlot_single'){
    if(typeof getOptDrawMeta==='function'){
      const kind=id.endsWith('_bao')?'bao':'single';
      const meta=getOptDrawMeta(Hub.game,kind);
      if(CVN.composeMeta) CVN.composeMeta[Hub.game]={ iso:meta.iso, date:meta.date, slot:meta.drawTime };
    }
    return;
  }
  if(id==='statsWindow'){ Hub.statsWin=t.value; if(typeof renderStats==='function') renderStats(); return; }
  if(id==='trendWindow'){ Hub.trendWin=t.value; if(typeof renderTrend==='function') renderTrend(); return; }
  if(id==='trendHeatSort'){ Hub.trendHeatSort=t.value; if(typeof renderTrend==='function') renderTrend(); return; }
  if(id==='btPeriod'){ Hub.btPeriod=parseInt(t.value,10)||300; return; }
  if(id==='btTickets'){ Hub.btTickets=parseInt(t.value,10)||1; if(typeof syncBacktestComboInfo==='function') syncBacktestComboInfo(); return; }
  if(id==='btLines'){ Hub.btLines=parseInt(t.value,10)||6; if(typeof syncBacktestComboInfo==='function') syncBacktestComboInfo(); return; }
  if(id==='btMode'){ Hub.btMode=(t.value==='presets')?'presets':'layers'; return; }
  if(id==='lgGame'){ Hub._pendingBaoMeta=null; if(typeof syncLedgerGameInputs==='function') syncLedgerGameInputs(t.value,true); return; }
  if(id==='lgFilterGame'){ Hub.lgFilterGame=t.value||'all'; if(typeof renderLedgerList==='function') renderLedgerList(true); return; }
  if(id==='lgFilterStatus'){ Hub.lgFilterStatus=t.value||'all'; if(typeof renderLedgerList==='function') renderLedgerList(true); return; }
  if(id==='lgFilterMonth'){ Hub.lgFilterMonth=t.value||'all'; if(typeof renderLedgerList==='function') renderLedgerList(true); return; }
  if(id==='lgGroupMode'){ Hub.lgGroupMode=t.value||'game-month'; if(typeof renderLedgerList==='function') renderLedgerList(true); return; }
  if(t.classList&&t.classList.contains('lg-prize')&&typeof Ledger!=='undefined'){
    const all=Ledger.load(), it=all.find(x=>x.id===t.dataset.id); if(!it) return;
    it.prize=parseInt((t.value||'').replace(/\D/g,''),10)||0;
    Ledger.save(all,'ledger-prize');
    if(typeof renderLedgerList==='function') renderLedgerList(true);
  }
});
['loginForm','lockForm','newAccountForm'].forEach(id=>{
  const el=document.getElementById(id); if(!el) return;
  el.addEventListener('submit',e=>{ e.preventDefault(); dispatch({loginForm:'login',lockForm:'unlock',newAccountForm:'create-account'}[id],el,e); });
});
/* ═══ 2.4B — SMART LOCK INPUT UX (AUTO-PAD, AUTO-ADVANCE, ARROW KEYS) ═══ */
function highlightFilledLocks(){
  document.querySelectorAll('.lock-input').forEach(inp=>{
    inp.classList.toggle('locked-filled', inp.value.trim()!=='');
  });
}
document.addEventListener('input',e=>{
  const t=e.target; if(!t) return;
  if(t.id==='searchAccInput'){ Actions['render-accounts']?.(); return; }
  if(t.id==='fltSearchInput'&&typeof getFilteredTableItems==='function'){
    CVN.filterUI.query=t.value.trim();
    const tbody=document.getElementById('fltTableBody');
    if(tbody){
      const fbt=CVN.feasible[CVN.currentType], allMain=Object.keys(fbt.details||{});
      const avgGap=allMain.length?(allMain.reduce((a,n)=>a+(fbt.details[n]?.gap||0),0)/allMain.length):8;
      const items=getFilteredTableItems(fbt,CVN.filterUI,allMain,avgGap);
      tbody.innerHTML=renderFeasibleTableRowsHtml(items,fbt,avgGap);
    } else if(typeof renderFeasibleNumbersUI==='function') renderFeasibleNumbersUI();
    return;
  }
  if(t.id==='lgFilterSearch'){
    Hub.lgFilterQuery=t.value||'';
    if(typeof renderLedgerList==='function') renderLedgerList(true);
    return;
  }
  if(t.matches('.conv-custom-input')){
    const cfg=CVN.GAMES[CVN.currentType];
    const isDel=!!(e.inputType&&e.inputType.startsWith('delete'));
    const raw=t.value, evData=(typeof e.data==='string'&&/^[0-9]$/.test(e.data))?e.data:'';
    if(isDel||raw.trim()===''){
      t.value='';
      if(typeof recalcConversionSearch==='function') recalcConversionSearch(cfg.size);
      return;
    }
    const digits=raw.replace(/[^0-9]/g,'');
    const d=evData||(digits.length>1?digits.slice(-1):digits);
    if(!/^[0-6]$/.test(d)){
      t.value='';
      if(typeof recalcConversionSearch==='function') recalcConversionSearch(cfg.size);
      if(digits) Utils.toast('Ô tra cứu quy đổi chỉ nhập số từ 0 đến 6','warning',1800);
      return;
    }
    t.value=d;
    if(typeof recalcConversionSearch==='function') recalcConversionSearch(cfg.size);
    const all=[...document.querySelectorAll('.conv-custom-input')];
    const idx=all.indexOf(t);
    if(idx>-1&&idx<all.length-1){ all[idx+1].focus(); all[idx+1].select(); }
    return;
  }
  if(!t.matches('.lock-input')) return;
  if(t.id==='convFreq30LockInput'){
    t.value=t.value.replace(/[^0-9\-\s]/g,'').slice(0,7);
    t.classList.toggle('locked-filled',t.value.trim()!==''); saveTabState(); return;
  }
  if(t.id==='sumBound5KLockInput'){
    t.value=t.value.replace(/[^0-9\-]/g,'');
    t.classList.toggle('locked-filled',t.value.trim()!==''); saveTabState(); return;
  }
  t.value=t.value.replace(/[^0-9]/g,'');
  if(t.matches('.lock-range-val')&&t.value!==''){
    const cfg=CVN.GAMES[CVN.currentType], rangeEls=[...document.querySelectorAll('.lock-range-val')], decIdx=rangeEls.indexOf(t);
    const decCap=decIdx===0?9:(Math.min(cfg.max,decIdx*10+9)-decIdx*10+1);
    const maxAllowed=Math.min(cfg.size,decCap), n=parseInt(t.value,10);
    if(!Number.isFinite(n)||n<0||n>maxAllowed){
      t.value=''; t.classList.remove('locked-filled'); saveTabState();
      Utils.toast(`Hàng ${decIdx}x nhập từ 0 đến ${maxAllowed}`,'warning',1800);
      return;
    }
  }
  t.classList.toggle('locked-filled',t.value.trim()!==''); saveTabState();
  if(t.value.length>=t.maxLength){
    const all=[...document.querySelectorAll('.lock-input:not([disabled])')].filter(el=>el.offsetParent!==null);
    const idx=all.indexOf(t);
    if(idx>-1&&idx<all.length-1){ all[idx+1].focus(); all[idx+1].select(); }
  }
});
document.addEventListener('blur',e=>{
  const t=e.target; if(!t||typeof t.matches!=='function') return;
  if(t.id==='convFreq30LockInput'){
    const v=t.value.trim().toLowerCase();
    const parsed=parseConv30Range(v);
    if(v!==''&&v!=='-'&&!parsed){
      t.value=''; Utils.toast('QĐ 30K nhập số 0-6 hoặc khoảng (VD: 2-4)','warning',2500);
    } else t.value=v==='-'?'':v;
    highlightFilledLocks(); saveTabState(); return;
  }
  if(t.id==='sumBound5KLockInput'){
    const v=t.value.trim();
    if(v!==''&&!/^\d+(\s*-\s*\d+)?$/.test(v)){
      t.value=''; Utils.toast('Tổng biên 5K nhập số (VD: 5) hoặc khoảng (VD: 3-7)','warning',2500);
    }
    highlightFilledLocks(); saveTabState(); return;
  }
  if(t.matches('.lock-bound-val')){
    const v=t.value.trim();
    if(v!==''&&(!/^\d$/.test(v)||parseInt(v,10)>5)){
      t.value=''; Utils.toast('Biên 5K chỉ nhập 0-5','warning',2000);
    }
    highlightFilledLocks(); saveTabState(); return;
  }
  if(t.matches('.lock-range-val')){
    const v=t.value.trim();
    if(v!==''){
      const cfg=CVN.GAMES[CVN.currentType], decIdx=[...document.querySelectorAll('.lock-range-val')].indexOf(t);
      const decCap=decIdx===0?9:(Math.min(cfg.max,decIdx*10+9)-decIdx*10+1);
      const n=parseInt(v,10);
      if(!Number.isFinite(n)||n<0||n>Math.min(cfg.size,decCap)){
        t.value=''; Utils.toast(`Hàng ${decIdx}x nhập từ 0 đến ${Math.min(cfg.size,decCap)}`,'warning',2000);
      } else {
        const sum=[...document.querySelectorAll('.lock-range-val')].reduce((s,el)=>s+(el.value.trim()===''?0:(parseInt(el.value,10)||0)),0);
        if(sum>cfg.size){
          t.value=''; Utils.toast(`Tổng số các hàng (${sum}) vượt quá ${cfg.size} số của đài`,'warning',2400);
        }
      }
    }
    highlightFilledLocks(); saveTabState(); return;
  }
  if(!t.matches('.lock-main-val, .lock-spec-val')) return;
  const v=t.value.trim();
  if(v==='') return;
  const cfg=CVN.GAMES[CVN.currentType];
  const max=t.classList.contains('lock-spec-val')?cfg.specMax:cfg.max;
  const n=parseInt(v,10);
  if(!Number.isFinite(n)||n<1||n>max){
    t.value='';
    Utils.toast(`Số khóa phải trong khoảng 01-${pad2(max)}`,'warning',2000);
  } else {
    t.value=pad2(n);
  }
  highlightFilledLocks();
  saveTabState();
  if(typeof renderMatrix==='function') renderMatrix();
},true);
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='m'){
    e.preventDefault();
    const tm=document.getElementById('toolsModalOverlay');
    if(tm&&tm.style.display==='flex'){
      if(typeof Actions['close-tools']==='function') Actions['close-tools']();
    }else if(typeof openHub==='function'){
      openHub('filter');
    }
    return;
  }
  if(e.key==='Escape'){
    const nl=document.getElementById('notificationList'); if(nl&&!nl.classList.contains('hidden')){ nl.classList.add('hidden'); document.getElementById('drawLamp')?.setAttribute('aria-expanded','false'); return; }
    if(CVN.iframeZoomed){ closeIframeZoom(); return; }
    const bp=document.getElementById('boundPickerModal'); if(bp&&bp.style.display==='block'){ bp.style.display='none'; return; }
    const clm=document.getElementById('changelogModalOverlay'); if(clm&&clm.style.display==='flex'){ Actions['close-changelog']?.(); return; }
    const dm=document.getElementById('donateModalOverlay'); if(dm&&dm.style.display==='flex'){ Actions['close-donate'](); return; }
    const ex=document.getElementById('extractorModalOverlay'); if(ex&&ex.style.display==='flex'){ Actions['close-extractor']?.(); return; }
    const cm=document.getElementById('composeModal'); if(cm&&cm.style.display==='flex'){ Actions['close-compose'](); return; }
    const tm=document.getElementById('toolsModalOverlay'); if(tm&&tm.style.display==='flex'){ Actions['close-tools'](); return; }
  }
  const t=e.target;
  if(!t||!t.matches) return;
  if(t.matches('.conv-custom-input')){
    const all=[...document.querySelectorAll('.conv-custom-input')];
    const idx=all.indexOf(t);
    if(e.key==='ArrowRight'&&idx<all.length-1){ e.preventDefault(); all[idx+1].focus(); all[idx+1].select(); }
    else if(e.key==='ArrowLeft'&&idx>0){ e.preventDefault(); all[idx-1].focus(); all[idx-1].select(); }
    else if(e.key==='Backspace'&&t.value===''&&idx>0){ e.preventDefault(); all[idx-1].focus(); all[idx-1].select(); }
    return;
  }
  if(!t.matches('.lock-input')) return;
  const all=[...document.querySelectorAll('.lock-input:not([disabled])')].filter(el=>el.offsetParent!==null);
  const idx=all.indexOf(t);
  if(e.key==='ArrowRight'&&idx<all.length-1){ e.preventDefault(); all[idx+1].focus(); all[idx+1].select(); }
  else if(e.key==='ArrowLeft'&&idx>0){ e.preventDefault(); all[idx-1].focus(); all[idx-1].select(); }
  else if(e.key==='Backspace'&&t.value===''&&idx>0){ e.preventDefault(); all[idx-1].focus(); all[idx-1].select(); }
  else if(e.key==='Enter'){ e.preventDefault(); t.blur(); Actions['predict']?.(); }
});
Actions['clear-all-locks']=function(){
  const st=CVN.tabStates[CVN.currentType];
  st.mainLock=[]; st.specLock=''; st.rangeLock=[]; st.boundLock=[]; st.convFreq30Lock=''; st.sumBound5KLock='';
  renderLockInputs();
  if(typeof renderMatrix==='function') renderMatrix();
  Utils.toast('Đã xóa toàn bộ ô khóa số, hàng chục, biên 5K & QĐ 30K/Tổng 5K','info',2000);
};
const UI_PREFS_KEY='cvn_ui_prefs_v1';
const DEFAULT_UI_PREFS={
  themeMode:'dark',
  showGapRow:true,
  showHeatHead:true,
  matrixZoom:'md',
  perfMode:false,
  screenScale:'auto',
  heatPalette:'warm',
  colors:{ matrixBg:'#07070a', mainColor:'#005229', specColor:'#cc5c00', textColor:'#ffffff', hoverColor:'#00f2fe', countColor:'', testColor:'', gapColor:'' }
};
function getThemeMode(){
  const m=document.documentElement.dataset.theme;
  return (m==='light'||m==='hybrid')?m:'dark';
}
function isAnalyticsDarkSurface(){
  return getThemeMode()!=='light';
}
function syncModalBoundsToChart(){
  const root=document.documentElement;
  if(window.innerWidth<=900){
    ['--cvn-chart-left','--cvn-chart-top','--cvn-chart-w','--cvn-chart-h'].forEach(k=>root.style.removeProperty(k));
    return;
  }
  const mc=document.querySelector('.main-content');
  if(!mc) return;
  const r=mc.getBoundingClientRect();
  if(r.width<240||r.height<240) return;
  const pad=2;
  const left=Math.max(4,Math.round(r.left+pad));
  const top=Math.max(4,Math.round(r.top+pad));
  const w=Math.max(320,Math.min(Math.round(r.width-pad*2),window.innerWidth-left-4));
  const h=Math.max(280,Math.min(Math.round(r.height-pad*2),window.innerHeight-top-4));
  root.style.setProperty('--cvn-chart-left',left+'px');
  root.style.setProperty('--cvn-chart-top',top+'px');
  root.style.setProperty('--cvn-chart-w',w+'px');
  root.style.setProperty('--cvn-chart-h',h+'px');
}
function resetModalPositionToChart(boxId){
  syncModalBoundsToChart();
  const box=document.getElementById(boxId);
  if(!box) return;
  box.style.left=''; box.style.top=''; box.style.width=''; box.style.height=''; box.style.transform='';
}
function syncThemeModeUI(){
  const mode=getThemeMode();
  document.querySelectorAll('.theme-mode-card[data-theme-mode]').forEach(btn=>{
    const on=btn.dataset.themeMode===mode;
    btn.classList.toggle('is-active',on);
    btn.setAttribute('aria-pressed',String(on));
  });
}
function applyThemeMode(mode,{ applyDefaults=false, persist=true, rerender=true }={}){
  const m=(mode==='light'||mode==='hybrid')?mode:'dark';
  document.documentElement.dataset.theme=m;
  const metaTheme=document.querySelector('meta[name="theme-color"]');
  if(metaTheme) metaTheme.setAttribute('content',m==='light'?'#f4f6fa':(m==='hybrid'?'#0b1120':'#07070a'));
  if(applyDefaults){
    const defs=(typeof THEME_PICKER_DEFAULTS!=='undefined'&&THEME_PICKER_DEFAULTS[m])||DEFAULT_UI_PREFS.colors;
    const map=[['pickerMatrixBg',defs.matrixBg],['pickerMainColor',defs.mainColor],['pickerSpecColor',defs.specColor],['pickerTextColor',defs.textColor],['pickerHoverColor',defs.hoverColor]];
    map.forEach(([id,val])=>{ const el=document.getElementById(id); if(el&&val) el.value=val; });
    ['--row-count-color','--row-test-color','--row-gap-color'].forEach(p=>document.documentElement.style.removeProperty(p));
    applyThemeFromPickers(false);
  }
  syncThemeModeUI();
  if(persist) saveUiPrefs();
  if(rerender){
    _matrixBaseKey='';
    if(typeof renderMatrix==='function') renderMatrix();
    const tm=document.getElementById('toolsModalOverlay');
    if(tm&&tm.style.display==='flex'&&typeof Hub!=='undefined'){
      if(['trend','stats','verify','filter','opt','ui','embeds'].includes(Hub.tab)&&typeof renderHub==='function') renderHub();
      else if(Hub.tab==='settings'&&CVN.algoTab==='nangcao'&&CVN._psoLastResult?.trace&&typeof renderPsoVisualizer==='function') renderPsoVisualizer(CVN._psoLastResult.trace);
    }
  }
}
function getScreenScale(){
  const s=document.documentElement.dataset.screen;
  return (s==='hd'||s==='fhd'||s==='4k')?s:'auto';
}
function applyScreenScale(scale,{ persist=false }={}){
  const s=(scale==='hd'||scale==='fhd'||scale==='4k')?scale:'auto';
  if(s==='auto') delete document.documentElement.dataset.screen;
  else document.documentElement.dataset.screen=s;
  if(persist) saveUiPrefs();
  _matrixBaseKey=''; if(typeof renderMatrix==='function') renderMatrix();
  if(typeof syncModalBoundsToChart==='function') syncModalBoundsToChart();
}
function collectUiPrefs(){
  const pick=(id,def)=>document.getElementById(id)?.value||def;
  const rootVar=prop=>{ const v=document.documentElement.style.getPropertyValue(prop).trim(); return /^#[0-9a-f]{6}$/i.test(v)?v:''; };
  return {
    themeMode:getThemeMode(),
    showGapRow:CVN.showGapRow!==false,
    showHeatHead:CVN.showHeatHead!==false,
    matrixZoom:typeof getMatrixZoomMode==='function'?getMatrixZoomMode():'md',
    perfMode:document.documentElement.classList.contains('perf'),
    screenScale:getScreenScale(),
    heatPalette:getHeatPalette(),
    colors:{
      matrixBg:pick('pickerMatrixBg',DEFAULT_UI_PREFS.colors.matrixBg),
      mainColor:pick('pickerMainColor',DEFAULT_UI_PREFS.colors.mainColor),
      specColor:pick('pickerSpecColor',DEFAULT_UI_PREFS.colors.specColor),
      textColor:pick('pickerTextColor',DEFAULT_UI_PREFS.colors.textColor),
      hoverColor:pick('pickerHoverColor',DEFAULT_UI_PREFS.colors.hoverColor),
      countColor:rootVar('--row-count-color'),
      testColor:rootVar('--row-test-color'),
      gapColor:rootVar('--row-gap-color')
    }
  };
}
function saveUiPrefs(prefs=null){
  const p=prefs||collectUiPrefs();
  try{
    localStorage.setItem(UI_PREFS_KEY,JSON.stringify(p));
    localStorage.setItem('cvn_show_gap_row',p.showGapRow?'1':'0');
    localStorage.setItem('cvn_matrix_zoom',p.matrixZoom||'md');
    localStorage.setItem('cvn_perf_mode',p.perfMode?'1':'0');
  }catch{}
}
function applyUiPrefs(raw,rerender=false){
  if(!raw||typeof raw!=='object') return;
  if(typeof raw.themeMode==='string'){
    applyThemeMode(raw.themeMode,{ applyDefaults:false, persist:false, rerender:false });
  }
  if(typeof raw.showGapRow==='boolean'){
    CVN.showGapRow=raw.showGapRow;
    const gb=document.getElementById('btnToggleGapRow');
    if(gb){ gb.classList.toggle('active',CVN.showGapRow); gb.setAttribute('aria-pressed',String(CVN.showGapRow)); }
  }
  if(typeof raw.showHeatHead==='boolean'){
    CVN.showHeatHead=raw.showHeatHead;
    const hb=document.getElementById('btnToggleHeatHead');
    if(hb){ hb.classList.toggle('active',CVN.showHeatHead); hb.setAttribute('aria-pressed',String(CVN.showHeatHead)); }
  }
  if(['sm','md','lg'].includes(raw.matrixZoom)){
    try{ localStorage.setItem('cvn_matrix_zoom',raw.matrixZoom); }catch{}
    if(typeof syncMatrixFont==='function'&&rerender) syncMatrixFont();
    else if(typeof applyMatrixZoomBtn==='function') applyMatrixZoomBtn();
  }
  if(typeof raw.perfMode==='boolean'){
    document.documentElement.classList.toggle('perf',raw.perfMode);
    try{ localStorage.setItem('cvn_perf_mode',raw.perfMode?'1':'0'); }catch{}
    const pb=document.getElementById('perfBtn');
    if(pb) pb.textContent=raw.perfMode?'🐢 TIẾT KIỆM':'✨ HIỆU ỨNG';
  }
  if(typeof raw.heatPalette==='string'&&HEAT_PALETTES[raw.heatPalette]){ CVN.heatPalette=raw.heatPalette; }
  if(typeof raw.screenScale==='string') applyScreenScale(raw.screenScale,{ persist:false });
  if(raw.colors&&typeof raw.colors==='object'){
    const pairs=[['pickerMatrixBg',raw.colors.matrixBg],['pickerMainColor',raw.colors.mainColor],['pickerSpecColor',raw.colors.specColor],['pickerTextColor',raw.colors.textColor],['pickerHoverColor',raw.colors.hoverColor]];
    pairs.forEach(([id,val])=>{ const el=document.getElementById(id); if(el&&typeof val==='string'&&/^#[0-9a-f]{6}$/i.test(val)) el.value=val; });
    applyThemeFromPickers(false);
    [['--row-count-color',raw.colors.countColor],['--row-test-color',raw.colors.testColor],['--row-gap-color',raw.colors.gapColor]].forEach(([prop,val])=>{
      if(typeof val==='string'&&/^#[0-9a-f]{6}$/i.test(val)) document.documentElement.style.setProperty(prop,val);
      else document.documentElement.style.removeProperty(prop);
    });
  }
  if(rerender){ _matrixBaseKey=''; if(typeof renderMatrix==='function') renderMatrix(); }
}
Actions['set-theme-mode']=function(el){
  const m=el?.dataset?.themeMode||'dark';
  applyThemeMode(m,{ applyDefaults:true, persist:true, rerender:true });
  const names={ dark:'Tối (Dark)', hybrid:'Hòa trộn (Hybrid)', light:'Sáng (Light)' };
  Utils.toast(`Đã chuyển sang giao diện ${names[m]||m}`,'success',2000);
};
Actions['toggle-gap-row']=function(el){
  CVN.showGapRow = !(CVN.showGapRow!==false);
  el.classList.toggle('active', CVN.showGapRow);
  el.setAttribute('aria-pressed',String(CVN.showGapRow));
  saveUiPrefs();
  const table=document.getElementById('matrixTable');
  if(!CVN.showGapRow){ table?.querySelector('tr.gap-row')?.remove(); }
  renderMatrix();
};
Actions['toggle-heat-head']=function(el){
  CVN.showHeatHead = !(CVN.showHeatHead!==false);
  el.classList.toggle('active', CVN.showHeatHead);
  el.setAttribute('aria-pressed',String(CVN.showHeatHead));
  saveUiPrefs();
  renderMatrix();
};

/* ═══ 2.5 — THEME ═══ */
function applyThemeFromPickers(persist=true){
  const p=id=>document.getElementById(id)?.value||'';
  const r=document.documentElement.style;
  r.setProperty('--custom-bg-matrix',p('pickerMatrixBg'));
  r.setProperty('--custom-main',p('pickerMainColor'));
  r.setProperty('--custom-spec',p('pickerSpecColor'));
  r.setProperty('--custom-text',p('pickerTextColor'));
  const h=p('pickerHoverColor');
  r.setProperty('--custom-hover',`rgba(${parseInt(h.substr(1,2),16)||0},${parseInt(h.substr(3,2),16)||242},${parseInt(h.substr(5,2),16)||254},.32)`);
  if(persist) saveUiPrefs();
}
Actions['reset-colors']=function(){
  const mode=getThemeMode();
  const defs=(typeof THEME_PICKER_DEFAULTS!=='undefined'&&THEME_PICKER_DEFAULTS[mode])||DEFAULT_UI_PREFS.colors;
  const vals=[defs.matrixBg,defs.mainColor,defs.specColor,defs.textColor,defs.hoverColor];
  ['pickerMatrixBg','pickerMainColor','pickerSpecColor','pickerTextColor','pickerHoverColor'].forEach((id,i)=>{ const el=document.getElementById(id); if(el) el.value=vals[i]; });
  ['--row-count-color','--row-test-color','--row-gap-color'].forEach(p=>document.documentElement.style.removeProperty(p));
  applyThemeFromPickers(true);
  _matrixBaseKey='';
  if(typeof renderMatrix==='function') renderMatrix();
  Utils.toast(`Đã đặt lại bảng màu mặc định (${mode==='light'?'Sáng':(mode==='hybrid'?'Hòa trộn':'Tối')})`,'success');
};
Actions['set-heat-palette']=function(el){
  const name=el?.dataset?.palette;
  if(!HEAT_PALETTES[name]) return;
  CVN.heatPalette=name;
  saveUiPrefs();
  _matrixBaseKey='';
  if(typeof renderMatrix==='function') renderMatrix();
  document.querySelectorAll('.ui-seg-btn[data-action="set-heat-palette"]').forEach(b=>{
    const on=b.dataset.palette===name;
    b.classList.toggle('is-active',on);
    b.setAttribute('aria-pressed',String(on));
  });
  Utils.toast(`Màu nhiệt cột: ${HEAT_PALETTES[name].label}`,'info',1600);
};
Actions['set-matrix-zoom']=function(el){
  const z=el?.dataset?.zoom;
  if(!MATRIX_ZOOM_META[z]) return;
  try{ localStorage.setItem('cvn_matrix_zoom',z); }catch{}
  saveUiPrefs();
  applyMatrixZoomBtn();
  syncMatrixFont();
  document.querySelectorAll('.ui-seg-btn[data-action="set-matrix-zoom"]').forEach(b=>{
    const on=b.dataset.zoom===z;
    b.classList.toggle('is-active',on);
    b.setAttribute('aria-pressed',String(on));
  });
  Utils.toast(`Cỡ ô biểu đồ: ${MATRIX_ZOOM_META[z].label}`,'info',1500);
};
const UI_PRESET_KEY='cvn_ui_preset_v1';
Actions['ui-save-preset']=function(){
  try{ localStorage.setItem(UI_PRESET_KEY,JSON.stringify(collectUiPrefs())); }
  catch{ Utils.toast('Trình duyệt đang chặn bộ nhớ — không lưu được preset','warning'); return; }
  renderUiTab();
  Utils.toast('Đã lưu preset giao diện hiện tại','success',2200);
};
Actions['ui-load-preset']=function(){
  let raw=null;
  try{ raw=JSON.parse(localStorage.getItem(UI_PRESET_KEY)||'null'); }catch{}
  if(!raw){ Utils.toast('Chưa có preset giao diện đã lưu','warning'); return; }
  applyUiPrefs(raw,true);
  applyMatrixZoomBtn();
  if(typeof renderUiTab==='function') renderUiTab();
  Utils.toast('Đã nạp preset giao diện đã lưu','success',2200);
};

/* ═══ 2.6 — LOCK INPUTS & TAB STATE ═══ */
function renderLockInputs(){
  const type=CVN.currentType, cfg=CVN.GAMES[type], st=CVN.tabStates[type];
  const mainG=document.getElementById('mainLockGroup'), specG=document.getElementById('specLockGroup'),
        rangeG=document.getElementById('rangeLockGroup'), boundG=document.getElementById('boundLockGroup'),
        specSec=document.getElementById('specLockSection');
  if(!mainG) return;
  const mainParts=[], rangeParts=[], boundParts=[];
  for(let i=0;i<cfg.size;i++){
    const v=st.mainLock[i]||'';
    mainParts.push(`<input type="text" maxlength="2" inputmode="numeric" class="lock-input lock-main-val" placeholder="-" value="${escapeAttr(v)}" title="Khoá #${i+1} (01-${cfg.max})">`);
  }
  mainG.innerHTML=mainParts.join('');
  if(cfg.hasSpec&&cfg.specSeparate){
    specSec.style.display='flex';
    const v=st.specLock||'';
    specG.innerHTML=`<input type="text" maxlength="2" inputmode="numeric" class="lock-input spec-lock lock-spec-val" placeholder="-" value="${escapeAttr(v)}" title="Khoá ĐB (01-${cfg.specMax})">`;
  } else { specSec.style.display='none'; specG.innerHTML=''; }
  for(let i=0;i<cfg.decades;i++){
    const v=st.rangeLock[i]||'';
    const maxD=i*10+9>cfg.max?cfg.max:i*10+9;
    rangeParts.push(`<input type="text" maxlength="1" inputmode="numeric" class="lock-input range-input lock-range-val" placeholder="-" value="${escapeAttr(v)}" title="Hàng ${i}x (${i*10}-${maxD}, tối đa ${Math.min(cfg.size,i===0?9:(maxD-i*10+1))})">`);
  }
  rangeG.innerHTML=rangeParts.join('');
  for(let i=0;i<cfg.size;i++){
    const v=st.boundLock[i]||'';
    boundParts.push(`<input type="text" maxlength="1" inputmode="numeric" class="lock-input bound-input lock-bound-val" placeholder="-" value="${escapeAttr(v)}" title="Biên #${i+1}: số lần xuất hiện 5 kỳ gần nhất (0-5) ứng với vị trí #${i+1} trên dãy (khớp cột Khoá #${i+1})">`);
  }
  boundG.innerHTML=boundParts.join('');
  const convInp=document.getElementById('convFreq30LockInput'), sum5Inp=document.getElementById('sumBound5KLockInput');
  if(convInp) convInp.value=st.convFreq30Lock||'';
  if(sum5Inp) sum5Inp.value=st.sumBound5KLock||'';
  if(typeof refreshPresetSelectOptions==='function') refreshPresetSelectOptions();
  const algoSel=document.getElementById('algoSelect');
  if(algoSel){
    algoSel.value=st.algo||'algo1';
    if(algoSel.value!==(st.algo||'algo1')) algoSel.value='algo1';
  }
  const sizeSel=document.getElementById('predictSizeSelect');
  if(sizeSel) sizeSel.value=st.size||'1';
  const linesSel=document.getElementById('predictLinesSelect');
  if(linesSel) linesSel.value=String(Utils.clamp(parseInt(st.lines||'6',10)||6,1,6));
  CVN.predictions=st.preds.map(p=>p?{ main:[...p.main], spec:p.spec }:null);
  highlightFilledLocks();
  if(typeof renderPredictionBox==='function') renderPredictionBox();
}
function saveTabState(){
  const type=CVN.currentType, st=CVN.tabStates[type];
  st.mainLock=[...document.querySelectorAll('.lock-main-val')].map(i=>i.value.trim());
  const sp=document.querySelector('.lock-spec-val'); st.specLock=sp?sp.value.trim():'';
  st.rangeLock=[...document.querySelectorAll('.lock-range-val')].map(i=>i.value.trim());
  st.boundLock=[...document.querySelectorAll('.lock-bound-val')].map(i=>i.value.trim());
  st.convFreq30Lock=document.getElementById('convFreq30LockInput')?.value.trim()||'';
  st.sumBound5KLock=document.getElementById('sumBound5KLockInput')?.value.trim()||'';
  st.algo=document.getElementById('algoSelect')?.value||'algo1';
  st.size=document.getElementById('predictSizeSelect')?.value||'1';
  st.lines=String(Utils.clamp(parseInt(document.getElementById('predictLinesSelect')?.value||'6',10)||6,1,6));
  st.preds=CVN.predictions.map(p=>p?{ main:[...p.main], spec:p.spec }:null);
}

/* ═══ 2.7 — SWITCH GAME / VIEW ═══ */
function switchGame(type){
  if(!CVN.GAMES[type]||type===CVN.currentType) return;
  if(CVN._predictionJob) CVN._predictionJob.cancelled=true;
  closeIframeZoom();
  if(CVN.testSets[CVN.currentType]) CVN.testSets[CVN.currentType].activeTestIndex=CVN.activeTestIndex;
  saveTabState(); CVN.currentType=type; if(type!=='lotto'&&CVN.matrixTrend) CVN.matrixTrend.pool='main'; CVN.matchInspectIndex=-1; CVN.convInspectIndex=-1;
  /* Hàng chục / từ khoá / số đang xem của đài trước không hợp lệ ở đài mới (đổi 6/45 → 5/35
     mà giữ chip hàng chục 4–5 sẽ lọc sạch danh sách). Đưa bộ lọc phụ về mặc định. */
  if(CVN.filterUI){
    CVN.filterUI.decade='all';
    CVN.filterUI.query='';
    CVN.filterUI.inspectNum=null;
    CVN.filterUI.inspectSpec=false;
    CVN.filterUI.followupPick=null;
  }
  CVN.activeTestIndex=CVN.testSets[type]?.activeTestIndex ?? -1;
  document.querySelectorAll('#gameTabs [data-game]').forEach(b=>b.classList.toggle('active',b.dataset.game===type));
  const ifr=document.getElementById('sidebarResultIframe');
  if(ifr){
    if(CVN.resultDrawerOpen||CVN.iframeZoomed) loadSidebarResultIframe();
    else ifr.setAttribute('src','about:blank');
  }
  renderLockInputs();
  if(typeof syncExtractorCurrentOption==='function') syncExtractorCurrentOption();
  if(typeof renderMatrix==='function') renderMatrix();
  if(typeof updateFeasibleStatusBar==='function') updateFeasibleStatusBar();
  if(typeof updateSidebarPoolBadge==='function') updateSidebarPoolBadge();
  const tm=document.getElementById('toolsModalOverlay');
  if(tm&&tm.style.display==='flex'&&typeof Hub!=='undefined'){
    if(['filter','trend','stats','opt','verify'].includes(Hub.tab)){
      Hub.game=type; Hub.trendSelected=null; Hub.trendFocus=null;
      if(typeof renderHub==='function') renderHub();
    }
  }
}
function switchView(view){
  if(!['matrix','iframe','admin'].includes(view)||(view==='admin'&&CVN.user.role==='guest')) return;
  CVN.currentView=view;
  document.getElementById('matrixView').classList.toggle('hidden',view!=='matrix');
  document.getElementById('iframeView').classList.toggle('hidden',view!=='iframe');
  document.getElementById('adminView').classList.toggle('hidden',view!=='admin');
  document.getElementById('viewMatrixBtn').classList.toggle('active',view==='matrix');
  document.getElementById('viewIframeBtn').classList.toggle('active',view==='iframe');
  document.getElementById('viewAdminBtn').classList.toggle('active',view==='admin');
  if(view==='iframe'){
    const ifr=document.getElementById('resultIframe');
    if(ifr&&ifr.getAttribute('src')==='about:blank') ifr.src=ifr.dataset.src;
  }
  if(view==='admin'&&(CVN.user.role==='admin'||CVN.user.role==='superadmin')){
    if(!CVN._adminAuditRef&&typeof loadAdminPanels==='function') loadAdminPanels();
    else if(typeof renderAdminAudit==='function') renderAdminAudit(CVN.adminAuditPage||1);
  }
}
function loadSidebarResultIframe(){
  const ifr=document.getElementById('sidebarResultIframe'); if(!ifr) return;
  const key='src'+CVN.currentType.charAt(0).toUpperCase()+CVN.currentType.slice(1);
  if(ifr.dataset[key]&&ifr.getAttribute('src')!==ifr.dataset[key]) ifr.src=ifr.dataset[key];
}
function setResultDrawerOpen(open){
  CVN.resultDrawerOpen=!!open;
  const drawer=document.getElementById('sidebarResultDrawer');
  const btn=document.getElementById('sidebarResultToggleBtn');
  const arrow=document.getElementById('sidebarResultToggleArrow');
  if(drawer) drawer.classList.toggle('is-open',CVN.resultDrawerOpen);
  if(btn) btn.setAttribute('aria-expanded',String(CVN.resultDrawerOpen));
  if(arrow) arrow.textContent=CVN.resultDrawerOpen?'▾ Thu gọn':'▴ Mở';
  if(CVN.resultDrawerOpen) loadSidebarResultIframe();
}
Actions['toggle-result-drawer']=function(){
  if(CVN.iframeZoomed&&CVN.resultDrawerOpen) closeIframeZoom();
  setResultDrawerOpen(!CVN.resultDrawerOpen);
};
function closeIframeZoom(){ if(CVN.iframeZoomed) Actions['toggle-zoom'](); }
Actions['toggle-zoom']=function(){
  const box=document.getElementById('sidebarResultIframeContainer'), btn=document.getElementById('iframeZoomTriggerBtn');
  const nextZoom=!CVN.iframeZoomed;
  if(nextZoom){
    CVN._savedZoomScrollY=window.scrollY||window.pageYOffset||document.documentElement.scrollTop||0;
  }
  CVN.iframeZoomed=nextZoom;
  if(CVN.iframeZoomed){
    if(!CVN.resultDrawerOpen) setResultDrawerOpen(true);
    else loadSidebarResultIframe();
  }
  box.classList.toggle('zoomed-state',CVN.iframeZoomed);
  document.body.classList.toggle('iframe-zoomed',CVN.iframeZoomed);
  btn.textContent=CVN.iframeZoomed?'✕':'⛶';
  btn.style.background=CVN.iframeZoomed?'#2a2a3d':'var(--pink)';
  btn.title=CVN.iframeZoomed?'Thu nhỏ khung xem kết quả':'Phóng to khung xem kết quả';
  btn.setAttribute('aria-label',btn.title);
  btn.setAttribute('aria-expanded',String(CVN.iframeZoomed));
  if(!CVN.iframeZoomed){
    const y=CVN._savedZoomScrollY||0;
    requestAnimationFrame(()=>{ try{ window.scrollTo(0,y); }catch{} });
  }
};

/* ═══ 2.8 — BOUND PICKER ═══ */
function openBoundPicker(target,evt){
  CVN.activeBoundTarget=target;
  const modal=document.getElementById('boundPickerModal'), grid=document.getElementById('boundPickerGrid');
  grid.innerHTML='';
  for(let i=1;i<=100;i++){
    const btn=document.createElement('div');
    btn.className='bound-grid-btn'; btn.textContent=padZero(i);
    btn.addEventListener('click',()=>selectBoundValue(i));
    grid.appendChild(btn);
  }
  const boundMax=typeof getMaxDrawLimit==='function'?getMaxDrawLimit():350;
  const custom=document.createElement('div');
  custom.style='grid-column:1/-1;display:flex;gap:5px;margin-top:6px;padding-top:6px;border-top:1px dashed #00f2fe';
  custom.innerHTML=`<input type="number" id="customBoundInput" min="1" max="${boundMax}" placeholder="Số khác..." title="Nhập kỳ bất kỳ (1-${boundMax})" style="flex:1;background:#0f0f17;color:#00f2fe;border:1px solid #00f2fe;border-radius:3px;padding:3px;text-align:center;font-weight:700;outline:none"><button type="button" id="applyCustomBound" title="Áp dụng số kỳ vừa nhập" style="background:var(--pink);color:#fff;border:none;border-radius:3px;font-weight:700;padding:0 8px;font-size:.65rem">NẠP</button>`;
  grid.appendChild(custom);
  custom.querySelector('#applyCustomBound').addEventListener('click',applyCustomBound);
  const r=evt.target.getBoundingClientRect(), modalW=230;
  const left=Math.max(8,Math.min(r.left,window.innerWidth-modalW-10));
  let top=r.bottom+6;
  modal.style.display='block';
  const mh=modal.offsetHeight||280;
  if(top+mh>window.innerHeight-8) top=Math.max(8,r.top-mh-6);
  modal.style.left=left+'px'; modal.style.top=top+'px';
  if(window.innerWidth>900) setTimeout(()=>document.getElementById('customBoundInput')?.focus(),50);
}
function selectBoundValue(v){
  const maxK=typeof getMaxDrawLimit==='function'?getMaxDrawLimit():350;
  const v2=Utils.clamp(parseInt(v)||1,1,maxK);
  if(CVN.activeBoundTarget==='top') document.getElementById('boundTopInput').value=padZero(v2);
  else if(CVN.activeBoundTarget==='bottom') document.getElementById('boundBottomInput').value=padZero(v2);
  document.getElementById('boundPickerModal').style.display='none';
  validateBounds();
  if(typeof renderMatrix==='function') renderMatrix();
  if(typeof syncMatrixFont==='function') syncMatrixFont();
}
function applyCustomBound(){
  const maxK=typeof getMaxDrawLimit==='function'?getMaxDrawLimit():350;
  const v=parseInt(document.getElementById('customBoundInput').value);
  if(!Number.isFinite(v)||v<1||v>maxK){ Utils.toast(`Nhập số kỳ 1-${maxK}`,'warning'); return; }
  selectBoundValue(v);
}
function validateBounds(){
  const maxK=typeof getMaxDrawLimit==='function'?getMaxDrawLimit():350;
  const topEl=document.getElementById('boundTopInput'), botEl=document.getElementById('boundBottomInput');
  let top=parseInt(topEl.value)||1, bot=parseInt(botEl.value)||10;
  top=Utils.clamp(top,1,maxK); bot=Utils.clamp(bot,1,maxK);
  if(top>bot) [top,bot]=[bot,top];
  topEl.value=pad2(top); botEl.value=pad2(bot);
  return { top, bottom:bot };
}

/* ═══ 2.9 — IDLE TRACKER ═══ */
let _idleTimer=null, _lastIdleResetAt=0, _lastActiveWriteAt=0; const IDLE_TIMEOUT_MS=60*60*1000;
function readLastActive(){ try{ return localStorage.getItem('cvn_last_active'); }catch{ return null; } }
function writeLastActive(value=Date.now()){ try{ localStorage.setItem('cvn_last_active',String(value)); _lastActiveWriteAt=value; }catch(e){ console.warn('Không lưu được mốc hoạt động trên trình duyệt:',e); } }
function clearLastActive(){ try{ localStorage.removeItem('cvn_last_active'); _lastActiveWriteAt=0; }catch{} }
function setSessionFlag(k,on){ try{ if(on) localStorage.setItem(k,'1'); else localStorage.removeItem(k); }catch{} }
function getSessionFlag(k){ try{ return localStorage.getItem(k)==='1'; }catch{ return false; } }
const LOCKED_IDENTITY_KEY='cvn_locked_identity';
function saveLockedIdentity(){ if(!CVN.user||!CVN.user.name) return; try{ localStorage.setItem(LOCKED_IDENTITY_KEY,JSON.stringify({ uid:CVN.user.uid, name:CVN.user.name, role:CVN.user.role, at:Date.now() })); }catch{} }
function readLockedIdentity(){ try{ return JSON.parse(localStorage.getItem(LOCKED_IDENTITY_KEY)||'null'); }catch{ return null; } }
function clearLockedIdentity(){ try{ localStorage.removeItem(LOCKED_IDENTITY_KEY); }catch{} }
function resetIdleTimer(force=false){
  const now=Date.now();
  if(force!==true&&_idleTimer&&now-_lastIdleResetAt<1000) return;
  _lastIdleResetAt=now;
  if(_idleTimer) clearTimeout(_idleTimer);
  const isLocked=document.getElementById('lockOverlay')?.style.display==='flex';
  if(CVN.user.name&&!isLocked){
    _idleTimer=setTimeout(()=>{ Actions['lock-session'](); Utils.toast('Tự động khóa sau 60 phút không hoạt động để bảo mật.','warning',6000); },IDLE_TIMEOUT_MS);
  }
  if(CVN.user.name&&!isLocked&&(force===true||now-_lastActiveWriteAt>=2000)) writeLastActive(now);
}
['mousemove','keydown','click','scroll','touchstart'].forEach(evt=>document.addEventListener(evt,()=>resetIdleTimer(false),{ passive:true }));

/* ═══ 2.10 — MATRIX RENDERING ═══ */
const HEAT_PALETTES={
  warm:{ label:'Cam đỏ', lo:[15,80,40], mid:[180,130,20], hi:[230,30,10] },
  cool:{ label:'Xanh lam', lo:[8,38,72], mid:[0,140,190], hi:[0,225,255] },
  violet:{ label:'Tím', lo:[38,16,58], mid:[140,62,200], hi:[222,130,255] },
  emerald:{ label:'Ngọc lục', lo:[8,42,24], mid:[18,150,88], hi:[110,255,160] },
  graphite:{ label:'Xám', lo:[20,20,26], mid:[88,92,106], hi:[205,210,220] }
};
function getHeatPalette(){
  const p=(typeof CVN!=='undefined'&&CVN.heatPalette)||'warm';
  return HEAT_PALETTES[p]?p:'warm';
}
function getHeatColor(count,max){
  if(count===0||max<=0) return isAnalyticsDarkSurface() ? '#101016' : '#e2e8f0';
  const ratio=Math.max(0,Math.min(1,count/max)), pal=HEAT_PALETTES[getHeatPalette()]||HEAT_PALETTES.warm;
  const lerp=(a,b,t)=>Math.round(a+(b-a)*t);
  let r,g,b;
  if(ratio<=0.5){ const k=ratio/0.5; r=lerp(pal.lo[0],pal.mid[0],k); g=lerp(pal.lo[1],pal.mid[1],k); b=lerp(pal.lo[2],pal.mid[2],k); }
  else{ const k=(ratio-0.5)/0.5; r=lerp(pal.mid[0],pal.hi[0],k); g=lerp(pal.mid[1],pal.hi[1],k); b=lerp(pal.mid[2],pal.hi[2],k); }
  return `rgb(${r},${g},${b})`;
}
const ROW_COLOR_DEFAULTS={
  dark:{ count:'#00ff66', test:'#00f2fe', gap:'#ffab00' },
  hybrid:{ count:'#00ff66', test:'#00f2fe', gap:'#ffab00' },
  light:{ count:'#15803d', test:'#0369a1', gap:'#b45309' }
};
function getRowColorDefault(kind){
  const set=ROW_COLOR_DEFAULTS[getThemeMode()]||ROW_COLOR_DEFAULTS.dark;
  return set[kind]||'';
}
const MATRIX_ZOOM_META={ sm:{ label:'Nhỏ', cellW:15, fs:'8.5px' }, md:{ label:'Vừa', cellW:20, fs:'10px' }, lg:{ label:'Lớn', cellW:26, fs:'11.5px' } };
function getMatrixZoomMode(){
  try{ const v=localStorage.getItem('cvn_matrix_zoom'); return MATRIX_ZOOM_META[v]?v:'md'; }catch{ return 'md'; }
}
function applyMatrixZoomBtn(){
  const mode=getMatrixZoomMode(), btn=document.getElementById('btnMatrixZoom');
  if(btn){
    btn.textContent=`📐 Ô: ${MATRIX_ZOOM_META[mode].label}`;
    btn.classList.toggle('active',mode!=='md');
  }
}
Actions['cycle-matrix-zoom']=function(){
  const order=['md','lg','sm'], cur=getMatrixZoomMode(), next=order[(order.indexOf(cur)+1)%order.length];
  try{ localStorage.setItem('cvn_matrix_zoom',next); }catch{}
  saveUiPrefs();
  applyMatrixZoomBtn(); syncMatrixFont();
  Utils.toast(`Cỡ ô ma trận: ${MATRIX_ZOOM_META[next].label}`,'info',1400);
};
function syncStickyMatrixTops(table){
  if(!table) return;
  const header=table.querySelector('tr.header-nums');
  const count=table.querySelector('tr.count-row');
  const test=table.querySelector('tr.test-row');
  const gap=table.querySelector('tr.gap-row');
  const idxTh=header?.querySelector('.col-fixed-idx');
  const idxW=idxTh?.offsetWidth||22;
  const headerH=header?.offsetHeight||20;
  const countH=count?.offsetHeight||20;
  const testH=test?.offsetHeight||20;
  table.style.setProperty('--sticky-idx-w',`${idxW}px`);
  table.style.setProperty('--sticky-count-top',`${headerH}px`);
  table.style.setProperty('--sticky-test-top',`${headerH+countH}px`);
  table.style.setProperty('--sticky-gap-top',`${headerH+countH+testH}px`);
  if(gap) gap.style.setProperty('--sticky-gap-top',`${headerH+countH+testH}px`);
}
function syncMatrixFont(skipSticky=false){
  const viewport=document.getElementById('matrixScrollInner')||document.getElementById('matrixView'); if(!viewport) return;
  const matrixView=document.getElementById('matrixView');
  const cfg=CVN.GAMES[CVN.currentType], table=document.getElementById('matrixTable');
  const numCols=cfg.max+(cfg.specSeparate?cfg.specMax:0);
  const mode=getMatrixZoomMode(), zm=MATRIX_ZOOM_META[mode]||MATRIX_ZOOM_META.md;
  const winW=window.innerWidth, availW=viewport.clientWidth-22-69-(cfg.specSeparate?2:0)-8;
  applyMatrixZoomBtn();
  if(table){
    table.classList.toggle('matrix-zoom-sm',mode==='sm');
    table.classList.toggle('matrix-zoom-lg',mode==='lg');
  }
  if(winW<=900){
    const padDate=mode==='sm'?56:(mode==='lg'?80:76);
    if(table) table.style.minWidth=(padDate+numCols*zm.cellW)+'px';
    matrixView?.style.setProperty('--matrix-fs',zm.fs);
  } else {
    if(table) table.style.minWidth=mode==='lg'?(82+numCols*24)+'px':'';
    if(numCols>0&&availW>0){
      const fsBase=Math.max(6,Math.min(10,Math.floor(availW/numCols-2)));
      const fs=mode==='sm'?Math.max(6,fsBase-1):(mode==='lg'?Math.min(12,fsBase+2):fsBase);
      matrixView?.style.setProperty('--matrix-fs',fs+'px');
    }
  }
  if(!skipSticky) syncStickyMatrixTops(table);
}
function toggleLockFromHeader(numStr, isSpec, metaTip){
  const cfg=CVN.GAMES[CVN.currentType], infoStr=metaTip?` · ${metaTip}`:'';
  if(isSpec){
    const sp=document.querySelector('.lock-spec-val'); if(!sp) return;
    sp.value = (sp.value.trim()===numStr) ? '' : numStr;
    highlightFilledLocks(); saveTabState(); renderMatrix();
    Utils.toast((sp.value?`Đã khóa ĐB [${numStr}]`:`Đã bỏ khóa ĐB [${numStr}]`)+infoStr,'info',1800);
    return;
  }
  const inps=[...document.querySelectorAll('.lock-main-val')];
  const existing=inps.find(i=>i.value.trim()===numStr);
  if(existing){
    existing.value='';
    highlightFilledLocks(); saveTabState(); renderMatrix();
    Utils.toast(`Đã bỏ khóa số [${numStr}]${infoStr}`,'info',1800);
    return;
  }
  const empty=inps.find(i=>i.value.trim()==='');
  if(!empty){
    Utils.toast(`Đã khóa đủ ${cfg.size} số chính — bấm vào số đã khóa để bỏ bớt`,'warning',2500);
    return;
  }
  empty.value=numStr;
  highlightFilledLocks(); saveTabState(); renderMatrix();
  Utils.toast(`Đã khóa nhanh số [${numStr}]${infoStr}`,'success',1800);
}
function setupCrosshair(){
  const viewport=document.getElementById('matrixScrollInner')||document.getElementById('matrixView'), table=document.getElementById('matrixTable');
  if(!viewport||!table) return;
  let chH=document.getElementById('crosshairH'), chV=document.getElementById('crosshairV');
  if(!chH){ chH=document.createElement('div'); chH.id='crosshairH'; chH.className='crosshair-h'; document.body.appendChild(chH); }
  if(!chV){ chV=document.createElement('div'); chV.id='crosshairV'; chV.className='crosshair-v'; document.body.appendChild(chV); }
  function hide(){ chH.style.display='none'; chV.style.display='none'; }
  let _lastTouchAt=0;
  viewport.addEventListener('touchstart',()=>{ _lastTouchAt=Date.now(); hide(); },{ passive:true });
  table.addEventListener('click',e=>{
    const th=e.target.closest('tr.header-nums th');
    if(!th) return;
    const tip=th.dataset.meta||'';
    if(th.classList.contains('main-num-head')) toggleLockFromHeader(th.dataset.num,false,tip);
    else if(th.classList.contains('spec-num-head')) toggleLockFromHeader(th.dataset.num,true,tip);
  });
  let _pending=false, _lastEvt=null;
  viewport.addEventListener('mouseover',e=>{
    if(Date.now()-_lastTouchAt<700 || isCoarsePointer()) return;
    _lastEvt=e; if(_pending) return; _pending=true;
    requestAnimationFrame(()=>{
      _pending=false; const ev=_lastEvt; if(!ev) return;
      const cell=ev.target.closest('td, th'); if(!cell||!table.contains(cell)) return hide();
      const row=cell.parentElement;
      const isIdxCol=cell.classList.contains('cell-idx')||cell.classList.contains('col-fixed-idx');
      const isDateCol=cell.classList.contains('cell-date')||cell.classList.contains('col-fixed-date');
      const isHeaderRow=row.classList.contains('header-nums')||row.classList.contains('count-row')||row.classList.contains('test-row')||row.classList.contains('gap-row');
      let showH=true, showV=true;
      if(isIdxCol||isDateCol){ showH=true; showV=false; } else if(isHeaderRow){ showH=false; showV=true; }
      const vp=viewport.getBoundingClientRect(), c=cell.getBoundingClientRect();
      if(showV){ chV.style.left=c.left+'px'; chV.style.top=vp.top+'px'; chV.style.width=c.width+'px'; chV.style.height=vp.height+'px'; chV.style.display='block'; } else chV.style.display='none';
      if(showH){ chH.style.left=vp.left+'px'; chH.style.top=c.top+'px'; chH.style.width=vp.width+'px'; chH.style.height=c.height+'px'; chH.style.display='block'; } else chH.style.display='none';
    });
  });
  viewport.addEventListener('mouseleave',hide); viewport.addEventListener('scroll',hide,{ passive:true });
}
let _matrixBaseKey='', _matrixRowsRef=null;
function syncGapRow(table,cfg,rows){
  const gapRow=table?.querySelector('tr.gap-row'); if(!gapRow) return;
  const gapMain=new Int32Array(cfg.max+1); gapMain.fill(rows.length);
  const gapSpec=cfg.specSeparate?new Int32Array(cfg.specMax+1):null;
  if(gapSpec) gapSpec.fill(rows.length);
  const seenMain=new Uint8Array(cfg.max+1), seenSpec=gapSpec?new Uint8Array(cfg.specMax+1):null;
  for(let rowIndex=0;rowIndex<rows.length;rowIndex++){
    const meta=getRowMeta(rows[rowIndex]);
    const mInts=meta.mainInts;
    for(let j=0;j<mInts.length;j++){
      const number=mInts[j];
      if(number>=1&&number<=cfg.max&&!seenMain[number]){
        seenMain[number]=1; gapMain[number]=rowIndex;
      }
    }
    if(cfg.specSeparate&&Number.isFinite(meta.specInt)){
      const number=meta.specInt;
      if(number>=1&&number<=cfg.specMax&&!seenSpec[number]){
        seenSpec[number]=1; gapSpec[number]=rowIndex;
      }
    }
  }
  const cells=gapRow.children;
  for(let i=1;i<=cfg.max;i++){
    const cell=cells[1+i];
    if(cell){
      const val=String(gapMain[i]);
      if(cell.textContent!==val) cell.textContent=val;
    }
  }
  if(gapSpec){
    const specOffset=3+cfg.max;
    for(let i=1;i<=cfg.specMax;i++){
      const cell=cells[specOffset+i-1];
      if(cell){
        const val=String(gapSpec[i]);
        if(cell.textContent!==val) cell.textContent=val;
      }
    }
  }
}
function syncMatrixHighlights(table,cfg,rows,lockedMainSet,lockedSpec,tSet,hasTest,testMainFlags,testSpecInt,testSpecStr,inspectedPred,inspectedConvPred,inspectedConvPat,inspectMainFlags,inspectedSpecInt,inspectHits,maxInspectHits,inspectMatchedRowsCount){
  const setCls=(el,cls)=>{ if(el&&el.className!==cls) el.className=cls; }; syncGapRow(table,cfg,rows);
  const headRow=table.querySelector('tr.header-nums');
  if(headRow){
    headRow.querySelectorAll('th.main-num-head').forEach(th=>th.classList.toggle('locked-col-head',lockedMainSet.has(th.dataset.num)));
    headRow.querySelectorAll('th.spec-num-head').forEach(th=>th.classList.toggle('locked-col-head',lockedSpec===th.dataset.num));
  }
  const testRow=table.querySelector('tr.test-row');
  if(testRow){
    const cells=testRow.children;
    for(let i=1;i<=cfg.max;i++){
      const td=cells[1+i]; if(!td) continue;
      const active=testMainFlags[i]===1||(!cfg.specSeparate&&testSpecInt===i);
      setCls(td,active?'cell-test-active':'');
      const txt=active?PAD2[i]:'';
      if(td.textContent!==txt) td.textContent=txt;
    }
    if(cfg.specSeparate){
      const specOffset=3+cfg.max;
      for(let i=1;i<=cfg.specMax;i++){
        const td=cells[specOffset+i-1]; if(!td) continue;
        const active=testSpecStr===PAD2[i];
        setCls(td,active?'cell-test-spec-active':'');
        const txt=active?PAD2[i]:'';
        if(td.textContent!==txt) td.textContent=txt;
      }
    }
  }
  const rowStamp=new Int32Array(cfg.max+1), rowLabels=['A','B','C','D','E','F'];
  const inspectLabel=inspectedPred?rowLabels[CVN.matchInspectIndex%6]:'';
  const testMainInts=[];
  if(hasTest) for(let i=0;i<tSet.main.length;i++){ const v=parseInt(tSet.main[i],10); if(v>=1&&v<=cfg.max) testMainInts.push(v); }
  let matchedRowsCount=0, convMatchedAllCount=0, convMatched30Count=0;
  for(let idx=0;idx<rows.length;idx++){
    const tr=document.getElementById(`historyRow_${idx}`); if(!tr) continue;
    const row=rows[idx], meta=getRowMeta(row), stamp=idx+1;
    const mInts=meta.mainInts, rowSpecInt=meta.specInt;
    for(let j=0;j<mInts.length;j++){ const v=mInts[j]; if(v>=1&&v<=cfg.max) rowStamp[v]=stamp; }
    let hitCount=0;
    if(hasTest){
      for(let j=0;j<testMainInts.length;j++){
        const tm=testMainInts[j];
        if(rowStamp[tm]===stamp||(!cfg.specSeparate&&rowSpecInt===tm)) hitCount++;
      }
      if(cfg.specSeparate&&Number.isFinite(testSpecInt)&&rowSpecInt===testSpecInt) hitCount++;
      if(hitCount>=3) matchedRowsCount++;
    }
    const inspectHitCount=inspectHits?inspectHits[idx]:0;
    const inspectMax=inspectHitCount>0&&inspectHitCount===maxInspectHits;
    const convMatched=Boolean(inspectedConvPat&&meta.convPat===inspectedConvPat);
    if(convMatched){ convMatchedAllCount++; if(idx<30) convMatched30Count++; }
    const rowCls=[
      hitCount>=3?'row-matched':'',
      inspectHitCount>0?'row-inspect-matched':'',
      inspectMax?'row-inspect-max':'',
      convMatched?'row-conv-matched':''
    ].filter(Boolean).join(' ');
    setCls(tr,rowCls);
    const rowTitle=inspectedPred?`Đối chiếu dãy ${inspectLabel}: trùng ${inspectHitCount} số`:(convMatched?`Cùng dạng quy đổi [${inspectedConvPat}]${idx<30?' (trong 30K gần nhất)':''}`:'');
    if(tr.title!==rowTitle) tr.title=rowTitle;
    const dateTd=tr.children[1];
    if(dateTd){
      const dateTitle=[
        hitCount>0?`Trùng ${hitCount} số với dãy THỬ NGHIỆM`:'',
        inspectHitCount>0?`Trùng ${inspectHitCount} số với dãy đang soi`:'',
        convMatched?`Cùng dạng QĐ [${inspectedConvPat}]${idx<30?' (30K)':''}`:''
      ].filter(Boolean).join(' · ');
      if(dateTd.title!==dateTitle) dateTd.title=dateTitle;
    }
    const cells=tr.children;
    for(let i=1;i<=cfg.max;i++){
      const td=cells[1+i]; if(!td) continue;
      const isMain=rowStamp[i]===stamp, isSpec=rowSpecInt===i, isTest=testMainFlags[i]===1, isTestSpec=!cfg.specSeparate&&testSpecInt===i;
      let cls='cell-main-num', hasNum=false;
      if(cfg.specSeparate){
        if(isMain){ cls='cell-main-num active'+(isTest?' cell-match-hit':''); hasNum=true; } else if(isTest){ cls='cell-main-num test-active'; }
      } else {
        if(isSpec){ cls='cell-spec-num active-spec'+(isTest||isTestSpec?' cell-match-hit':''); hasNum=true; }
        else if(isMain){ cls='cell-main-num active'+(isTest||isTestSpec?' cell-match-hit':''); hasNum=true; }
        else if(isTestSpec){ cls='cell-spec-num test-spec-active'; }
        else if(isTest){ cls='cell-main-num test-active'; }
      }
      if(hasNum&&inspectMainFlags[i]===1&&(isMain||(!cfg.specSeparate&&isSpec))) cls+=' cell-inspect-hit';
      if(hasNum&&convMatched&&(isMain||(!cfg.specSeparate&&isSpec))) cls+=' cell-conv-hit';
      setCls(td,cls);
    }
    if(cfg.specSeparate){
      const specOffset=3+cfg.max;
      for(let i=1;i<=cfg.specMax;i++){
        const td=cells[specOffset+i-1]; if(!td) continue;
        const isSpec=rowSpecInt===i, isTest=testSpecInt===i, inspectHit=inspectedSpecInt===i&&isSpec;
        const specCls=(isSpec?('cell-spec-num active-spec'+(isTest?' cell-match-hit':'')):(isTest?'cell-spec-num test-spec-active':'cell-spec-num'))+(inspectHit?' cell-inspect-hit':'');
        setCls(td,specCls);
      }
    }
  }
  updateMatrixPills(hasTest,matchedRowsCount,inspectedPred,inspectLabel,inspectMatchedRowsCount,maxInspectHits,inspectedConvPat,convMatchedAllCount,convMatched30Count);
}
function updateMatrixPills(hasTest,matchedRowsCount,inspectedPred,inspectLabel,inspectMatchedRowsCount,maxInspectHits,inspectedConvPat,convMatchedAllCount,convMatched30Count){
  const pill=document.getElementById('statTestMatchPill'), pillVal=document.getElementById('statTestMatchVal');
  if(pill&&pillVal){
    if(hasTest){ pill.style.display='inline-flex'; pillVal.textContent=`${matchedRowsCount} kỳ (≥3 số)`; }
    else pill.style.display='none';
  }
  const iPill=document.getElementById('statInspectPill'), iLbl=document.getElementById('statInspectLabel'), iVal=document.getElementById('statInspectVal');
  if(iPill&&iLbl&&iVal){
    if(inspectedPred){
      iPill.style.display='inline-flex';
      iPill.style.borderColor='var(--yellow)';
      iLbl.textContent=`Soi Max (${inspectLabel}):`;
      iVal.style.color='var(--yellow)';
      iVal.textContent=maxInspectHits>0?`${inspectMatchedRowsCount} kỳ · tối đa ${maxInspectHits} số`:'Chưa trùng kỳ nào';
    } else if(inspectedConvPat){
      iPill.style.display='inline-flex';
      iPill.style.borderColor='var(--glow)';
      iLbl.textContent=`Soi QĐ [${inspectedConvPat}]:`;
      iVal.style.color='var(--glow)';
      iVal.textContent=`${convMatchedAllCount} kỳ (30K: ${convMatched30Count})`;
    } else iPill.style.display='none';
  }
}
function renderMatrix(){
  const type=CVN.currentType, cfg=CVN.GAMES[type], rows=CVN.online[type]||[], table=document.getElementById('matrixTable');
  if(!table) return;
  const totalEl=document.getElementById('statTotalRows'), dateEl=document.getElementById('statLatestDate');
  if(totalEl) totalEl.textContent=rows.length;
  if(dateEl) dateEl.textContent=rows[0]?.date||'--/--';
  if(rows.length===0){
    _matrixBaseKey=''; _matrixRowsRef=null;
    table.innerHTML=`<tr><td colspan="${2+cfg.max+(cfg.specSeparate?1+cfg.specMax:0)}" style="padding:40px;color:var(--muted);text-align:center">Đang đồng bộ dữ liệu đám mây...</td></tr>`;
    return;
  }
  const bounds=validateBounds();
  const showGap=CVN.showGapRow!==false, showHeat=CVN.showHeatHead!==false;
  const heatTxt=getThemeMode()==='light'?'#0f172a':'#fff';
  const st=CVN.tabStates[type];
  const lockedMainSet=new Set((st.mainLock||[]).filter(Boolean));
  const lockedSpec=st.specLock||'';

  const tSet=CVN.testSets[type], hasTest=tSet.main.length>0||!!tSet.spec;
  const testMainFlags=new Uint8Array(cfg.max+1);
  for(let i=0;i<tSet.main.length;i++){ const v=parseInt(tSet.main[i],10); if(v>=1&&v<=cfg.max) testMainFlags[v]=1; }
  const testSpecInt=tSet.spec?parseInt(tSet.spec,10):NaN;
  const testSpecStr=tSet.spec||'';

  const inspectedPred=CVN.matchInspectIndex>=0?CVN.predictions[CVN.matchInspectIndex]:null;
  const inspectedConvPred=(!inspectedPred&&CVN.convInspectIndex>=0)?CVN.predictions[CVN.convInspectIndex]:null;
  const inspectedConvPat=inspectedConvPred?.main?getConvertedPattern(inspectedConvPred.main):'';
  const inspectMainFlags=new Uint8Array(cfg.max+1);
  if(inspectedPred?.main) for(let i=0;i<inspectedPred.main.length;i++){ const v=parseInt(inspectedPred.main[i],10); if(v>=1&&v<=cfg.max) inspectMainFlags[v]=1; }
  const inspectedSpecInt=inspectedPred?.spec?parseInt(inspectedPred.spec,10):NaN;
  const inspectHits=inspectedPred?rows.map(row=>countHistoricalHits(inspectedPred,row,cfg)):null;
  let maxInspectHits=0, inspectMatchedRowsCount=0;
  if(inspectHits) for(let i=0;i<inspectHits.length;i++){ if(inspectHits[i]>0) inspectMatchedRowsCount++; if(inspectHits[i]>maxInspectHits) maxInspectHits=inspectHits[i]; }

  const baseKey=`${type}|${rows.length}|${rows[0]?.date||''}|${(rows[0]?.main||[]).join(',')}|${rows[0]?.spec||''}|${bounds.top}-${bounds.bottom}|${showGap?1:0}|${showHeat?1:0}`;
  if(_matrixBaseKey===baseKey&&_matrixRowsRef===rows&&document.getElementById('historyRow_0')){
    syncMatrixHighlights(table,cfg,rows,lockedMainSet,lockedSpec,tSet,hasTest,testMainFlags,testSpecInt,testSpecStr,inspectedPred,inspectedConvPred,inspectedConvPat,inspectMainFlags,inspectedSpecInt,inspectHits,maxInspectHits,inspectMatchedRowsCount);
    return;
  }

  const mainCounts=new Int32Array(cfg.max+1), specCounts=(cfg.hasSpec&&cfg.specSeparate)?new Int32Array(cfg.specMax+1):null;
  const freqMain=new Int32Array(cfg.max+1), freqSpec=specCounts?new Int32Array(cfg.specMax+1):null;
  const gapMain=new Int32Array(cfg.max+1), gapSpec=specCounts?new Int32Array(cfg.specMax+1):null;
  gapMain.fill(rows.length); if(gapSpec) gapSpec.fill(rows.length);
  const seenM=new Uint8Array(cfg.max+1), seenS=specCounts?new Uint8Array(cfg.specMax+1):null;
  const topIdx=bounds.top-1, botIdx=bounds.bottom;

  for(let r=0;r<rows.length;r++){
    const meta=getRowMeta(rows[r]), inSubset=(r>=topIdx&&r<botIdx);
    const mInts=meta.mainInts;
    for(let j=0;j<mInts.length;j++){
      const v=mInts[j];
      if(v>=1&&v<=cfg.max){
        mainCounts[v]++;
        if(inSubset) freqMain[v]++;
        if(!seenM[v]){ seenM[v]=1; gapMain[v]=r; }
      }
    }
    const s=meta.specInt;
    if(Number.isFinite(s)){
      if(cfg.specSeparate&&s>=1&&s<=cfg.specMax){
        specCounts[s]++;
        if(inSubset) freqSpec[s]++;
        if(!seenS[s]){ seenS[s]=1; gapSpec[s]=r; }
      } else if(!cfg.specSeparate&&s>=1&&s<=cfg.max){
        mainCounts[s]++;
        if(inSubset) freqMain[s]++;
        if(!seenM[s]){ seenM[s]=1; gapMain[s]=r; }
      }
    }
  }
  let maxMain=0, maxSpec=0;
  for(let i=1;i<=cfg.max;i++) if(mainCounts[i]>maxMain) maxMain=mainCounts[i];
  if(specCounts) for(let i=1;i<=cfg.specMax;i++) if(specCounts[i]>maxSpec) maxSpec=specCounts[i];

  let matchedRowsCount=0, convMatchedAllCount=0, convMatched30Count=0;
  const parts=[];

  parts.push('<tr class="header-nums"><th class="col-fixed-idx">Kỳ</th><th class="col-fixed-date">Ngày quay</th>');
  for(let i=1;i<=cfg.max;i++){
    const ns=PAD2[i], isLocked=lockedMainSet.has(ns);
    const bg=showHeat?(mainCounts[i]>0?`background-color:${getHeatColor(mainCounts[i],maxMain)};color:${heatTxt}`:`background-color:${getHeatColor(0,maxMain)};color:var(--chart-muted)`):'';
    parts.push(`<th class="main-num-head ${isLocked?'locked-col-head':''}" data-num="${ns}" data-meta="Ra ${mainCounts[i]}/${rows.length} kỳ · Vắng ${gapMain[i]}K" title="Số ${ns} · Tổng ra: ${mainCounts[i]}/${rows.length} kỳ · Vắng: ${gapMain[i]} kỳ (Bấm để Khóa/Mở khóa nhanh)" style="${bg}">${ns}</th>`);
  }
  if(cfg.specSeparate){
    parts.push('<th style="background:var(--custom-bg-matrix);width:2px"></th>');
    for(let i=1;i<=cfg.specMax;i++){
      const ns=PAD2[i], isLocked=lockedSpec===ns;
      const bg=showHeat?(specCounts[i]>0?`background-color:${getHeatColor(specCounts[i],maxSpec)};color:${heatTxt}`:`background-color:${getHeatColor(0,maxSpec)};color:var(--chart-muted)`):'';
      parts.push(`<th class="spec-num-head ${isLocked?'locked-col-head':''}" data-num="${ns}" data-meta="ĐB ra ${specCounts[i]}/${rows.length} kỳ · Vắng ${gapSpec[i]}K" title="Số ĐB ${ns} · Tổng ra: ${specCounts[i]}/${rows.length} kỳ · Vắng: ${gapSpec[i]} kỳ (Bấm để Khóa/Mở khóa ĐB)" style="${bg}">${ns}</th>`);
    }
  }
  parts.push('</tr>');

  parts.push('<tr class="count-row"><td class="cell-idx">📊</td><td class="cell-date" style="text-align:left;padding-left:4px;font-weight:700;white-space:nowrap;color:var(--row-count-color,var(--green))">TẦN SUẤT</td>');
  for(let i=1;i<=cfg.max;i++) parts.push(`<td>${freqMain[i]>0?freqMain[i]:''}</td>`);
  if(cfg.specSeparate){
    parts.push('<td style="background:var(--custom-bg-matrix)"></td>');
    for(let i=1;i<=cfg.specMax;i++) parts.push(`<td>${freqSpec[i]>0?freqSpec[i]:''}</td>`);
  }
  parts.push('</tr>');

  parts.push('<tr class="test-row"><td class="cell-idx">🧪</td><td class="cell-date" style="text-align:left;padding-left:4px;font-weight:700;white-space:nowrap">THỬ NGHIỆM</td>');
  for(let i=1;i<=cfg.max;i++){
    const ns=PAD2[i], active=testMainFlags[i]===1, specA=!cfg.specSeparate&&testSpecInt===i;
    parts.push(`<td class="${active||specA?'cell-test-active':''}">${active||specA?ns:''}</td>`);
  }
  if(cfg.specSeparate){
    parts.push('<td style="background:var(--custom-bg-matrix)"></td>');
    for(let i=1;i<=cfg.specMax;i++){ const ns=PAD2[i], active=testSpecStr===ns; parts.push(`<td class="${active?'cell-test-spec-active':''}">${active?ns:''}</td>`); }
  }
  parts.push('</tr>');

  if(showGap){
    parts.push('<tr class="gap-row"><td class="cell-idx">⏳</td><td class="cell-date" style="text-align:left;padding-left:4px;font-weight:700;white-space:nowrap;color:var(--row-gap-color,var(--yellow))">KỲ VẮNG</td>');
    for(let i=1;i<=cfg.max;i++) parts.push(`<td data-gap-main="${PAD2[i]}">${gapMain[i]}</td>`);
    if(cfg.specSeparate){
      parts.push('<td style="background:var(--custom-bg-matrix)"></td>');
      for(let i=1;i<=cfg.specMax;i++) parts.push(`<td data-gap-spec="${PAD2[i]}">${gapSpec[i]}</td>`);
    }
    parts.push('</tr>');
  }

  const rowStamp=new Int32Array(cfg.max+1);
  const rowLabels=['A','B','C','D','E','F'];
  const inspectLabel=inspectedPred?rowLabels[CVN.matchInspectIndex%6]:'';
  const testMainInts=[];
  if(hasTest) for(let i=0;i<tSet.main.length;i++){ const v=parseInt(tSet.main[i],10); if(v>=1&&v<=cfg.max) testMainInts.push(v); }

  for(let idx=0;idx<rows.length;idx++){
    const row=rows[idx], meta=getRowMeta(row), stamp=idx+1;
    const mInts=meta.mainInts, rowSpecInt=meta.specInt;
    for(let j=0;j<mInts.length;j++){ const v=mInts[j]; if(v>=1&&v<=cfg.max) rowStamp[v]=stamp; }
    let hitCount=0;
    if(hasTest){
      for(let j=0;j<testMainInts.length;j++){
        const tm=testMainInts[j];
        if(rowStamp[tm]===stamp||(!cfg.specSeparate&&rowSpecInt===tm)) hitCount++;
      }
      if(cfg.specSeparate&&Number.isFinite(testSpecInt)&&rowSpecInt===testSpecInt) hitCount++;
      if(hitCount>=3) matchedRowsCount++;
    }
    const inspectHitCount=inspectHits?inspectHits[idx]:0;
    const inspectMax=inspectHitCount>0&&inspectHitCount===maxInspectHits;
    const convMatched=Boolean(inspectedConvPat&&meta.convPat===inspectedConvPat);
    if(convMatched){ convMatchedAllCount++; if(idx<30) convMatched30Count++; }
    const rowClasses=[
      hitCount>=3?'row-matched':'',
      inspectHitCount>0?'row-inspect-matched':'',
      inspectMax?'row-inspect-max':'',
      convMatched?'row-conv-matched':''
    ].filter(Boolean).join(' ');
    const rowTitle=inspectedPred?`Đối chiếu dãy ${inspectLabel}: trùng ${inspectHitCount} số`:(convMatched?`Cùng dạng quy đổi [${inspectedConvPat}]${idx<30?' (trong 30K gần nhất)':''}`:'');
    const dateTitle=[
      hitCount>0?`Trùng ${hitCount} số với dãy THỬ NGHIỆM`:'',
      inspectHitCount>0?`Trùng ${inspectHitCount} số với dãy đang soi`:'',
      convMatched?`Cùng dạng QĐ [${inspectedConvPat}]${idx<30?' (30K)':''}`:''
    ].filter(Boolean).join(' · ');
    parts.push(`<tr id="historyRow_${idx}" class="${rowClasses}" title="${escapeAttr(rowTitle)}"><td class="cell-idx">${padZero(idx+1)}</td><td class="cell-date" title="${escapeAttr(dateTitle)}">${escapeHtml(row.date)}</td>`);
    for(let i=1;i<=cfg.max;i++){
      const ns=PAD2[i], isMain=rowStamp[i]===stamp, isSpec=rowSpecInt===i,
            isTest=testMainFlags[i]===1, isTestSpec=!cfg.specSeparate&&testSpecInt===i;
      let cls='cell-main-num', txt='';
      if(cfg.specSeparate){
        if(isMain){ cls='cell-main-num active'+(isTest?' cell-match-hit':''); txt=ns; } else if(isTest){ cls='cell-main-num test-active'; }
      } else {
        if(isSpec){ cls='cell-spec-num active-spec'+(isTest||isTestSpec?' cell-match-hit':''); txt=ns; }
        else if(isMain){ cls='cell-main-num active'+(isTest||isTestSpec?' cell-match-hit':''); txt=ns; }
        else if(isTestSpec){ cls='cell-spec-num test-spec-active'; }
        else if(isTest){ cls='cell-main-num test-active'; }
      }
      const inspectMainHit=inspectMainFlags[i]===1&&(isMain||(!cfg.specSeparate&&isSpec));
      if(txt&&inspectMainHit) cls+=' cell-inspect-hit';
      if(txt&&convMatched&&(isMain||(!cfg.specSeparate&&isSpec))) cls+=' cell-conv-hit';
      parts.push(`<td class="${cls}">${txt}</td>`);
    }
    if(cfg.specSeparate){
      parts.push('<td style="background:var(--custom-bg-matrix)"></td>');
      for(let i=1;i<=cfg.specMax;i++){
        const ns=PAD2[i], isSpec=rowSpecInt===i, isTest=testSpecInt===i;
        const inspectHit=inspectedSpecInt===i&&isSpec;
        const specCls=(isSpec?('cell-spec-num active-spec'+(isTest?' cell-match-hit':'')):(isTest?'cell-spec-num test-spec-active':'cell-spec-num'))+(inspectHit?' cell-inspect-hit':'');
        parts.push(`<td class="${specCls}">${isSpec?ns:''}</td>`);
      }
    }
    parts.push('</tr>');
  }
  table.innerHTML=parts.join('');
  _matrixBaseKey=baseKey; _matrixRowsRef=rows;
  syncMatrixFont(true);
  requestAnimationFrame(()=>syncStickyMatrixTops(table));
  updateMatrixPills(hasTest,matchedRowsCount,inspectedPred,inspectLabel,inspectMatchedRowsCount,maxInspectHits,inspectedConvPat,convMatchedAllCount,convMatched30Count);
}
let _resizeRaf=0;
const _scheduleMatrixFont=()=>{
  syncModalBoundsToChart();
  const tm=document.getElementById('toolsModalOverlay');
  if(tm&&tm.style.display==='flex'&&typeof Hub!=='undefined'&&Hub.tab==='trend'&&typeof renderMatrixTrendPanel==='function') renderMatrixTrendPanel(true);
  if(_resizeRaf) return;
  _resizeRaf=requestAnimationFrame(()=>{ _resizeRaf=0; syncMatrixFont(); });
};
if(window.ResizeObserver){
  new ResizeObserver(_scheduleMatrixFont).observe(document.getElementById('matrixView')||document.body);
} else {
  let _resizeTimer;
  window.addEventListener('resize',()=>{ syncModalBoundsToChart(); clearTimeout(_resizeTimer); _resizeTimer=setTimeout(syncMatrixFont,100); });
}
window.addEventListener('resize',syncModalBoundsToChart,{ passive:true });

/* ═══ 2.11 — DATA SYNC & OFFLINE ═══ */
function getOnlineDataSig(obj){
  return ['lotto','mega','power'].map(g=>{
    const arr=(obj&&obj[g])||[], first=arr[0];
    return `${g}:${arr.length}:${first?.date||''}:${Array.isArray(first?.main)?first.main.join(','):''}:${first?.spec||''}`;
  }).join('|');
}
function applyOnlineMatrixData(data){
  const d=data||{};
  const previousOnline={ lotto:CVN.online.lotto, mega:CVN.online.mega, power:CVN.online.power };
  const prevSig=getOnlineDataSig(previousOnline);
  CVN.online.lotto=Array.isArray(d.lotto)?d.lotto:[];
  CVN.online.mega =Array.isArray(d.mega) ?d.mega :[];
  CVN.online.power=Array.isArray(d.power)?d.power:[];
  const nextSig=getOnlineDataSig(CVN.online);
  if(typeof reconcileLedgerResults==='function'){
    try{ reconcileLedgerResults(CVN.online,previousOnline); }catch(e){ console.warn('Ledger result reconciliation failed',e); }
  }
  if(typeof recalcLocalNotifications==='function') recalcLocalNotifications('sync');
  if(nextSig!==prevSig){
    CVN._dataVer=(CVN._dataVer||1)+1;
    CVN.filterCache?.clear();
    CVN._histMatchCache?.clear();
    CVN._statsCache?.clear();
    CVN._heatmapCache?.clear();
    invalidateFeasibleScoreCache();
  }
  try{ localStorage.setItem('cvn_offline_data',JSON.stringify(CVN.online)); }catch(e){}
  const has={ lotto:CVN.online.lotto.length>0, mega:CVN.online.mega.length>0, power:CVN.online.power.length>0 };
  document.getElementById('statusLotto')?.classList.toggle('active',has.lotto);
  document.getElementById('statusMega') ?.classList.toggle('active',has.mega);
  document.getElementById('statusPower')?.classList.toggle('active',has.power);
  const gsb=document.getElementById('globalStatusBox');
  if(gsb) gsb.style.borderColor=(has.lotto&&has.mega&&has.power)?'var(--green)':'#2a2a38';
  renderMatrix();
  if(typeof renderPredictionBox==='function') renderPredictionBox();
}
function startSyncingDatabase(){
  if(!CVN.db){ console.warn('DB chưa init'); return; }
  if(CVN._matrixSyncFallbackTimer){ clearTimeout(CVN._matrixSyncFallbackTimer); CVN._matrixSyncFallbackTimer=null; }
  if(CVN._matrixSyncRef) try{ CVN._matrixSyncRef.off('value'); }catch{}
  const ref=CVN.db.ref('vietlott_matrix_data');
  CVN._matrixSyncRef=ref;
  let receivedLive=false;
  ref.on('value',snap=>{
    receivedLive=true;
    if(CVN._matrixSyncFallbackTimer){ clearTimeout(CVN._matrixSyncFallbackTimer); CVN._matrixSyncFallbackTimer=null; }
    applyOnlineMatrixData(snap.val());
  });
  CVN._matrixSyncFallbackTimer=setTimeout(async ()=>{
    if(receivedLive||!CVN.user.uid) return;
    try{
      const user=CVN.auth?.currentUser;
      if(!user) return;
      const data=await fetchRtdbRestJson('vietlott_matrix_data',user,10000);
      if(!receivedLive&&data&&typeof data==='object') applyOnlineMatrixData(data);
      resetRtdbTransport();
    }catch(e){ console.warn('Matrix REST fallback:',e?.message||e); }
  },5000);
}
function loadOfflineData(){
  try{
    const raw=localStorage.getItem('cvn_offline_data'); if(!raw) return;
    const d=JSON.parse(raw);
    CVN.online.lotto=Array.isArray(d.lotto)?d.lotto:[];
    CVN.online.mega =Array.isArray(d.mega) ?d.mega :[];
    CVN.online.power=Array.isArray(d.power)?d.power:[];
    CVN._dataVer=(CVN._dataVer||1)+1;
    CVN.filterCache?.clear();
    CVN._histMatchCache?.clear();
    CVN._statsCache?.clear();
    CVN._heatmapCache?.clear();
    renderMatrix();
    if(typeof renderPredictionBox==='function') renderPredictionBox();
  }catch(e){}
}

/* ═══ 2.12 — CLOCK & LOCAL NOTIFICATIONS ═══ */
let _clockEls=null, _lastClockDayKey='', _lastClockDateStr='', _lastNotifMinKey='';
function storageAccountId(){ return CVN.user.uid||CVN.user.name||'guest'; }
function migrateLegacyUserStorage(newKey,legacyKey){
  try{
    if(!newKey||!legacyKey||newKey===legacyKey) return;
    if(localStorage.getItem(newKey)===null){
      const oldVal=localStorage.getItem(legacyKey);
      if(oldVal!==null) localStorage.setItem(newKey,oldVal);
    }
  }catch{}
}
function notificationKey(){
  const key='cvn_notifications_v1_'+storageAccountId();
  if(CVN.user.uid&&CVN.user.name) migrateLegacyUserStorage(key,'cvn_notifications_v1_'+CVN.user.name);
  return key;
}
function notificationMetaKey(){ return 'cvn_notif_meta_v1_'+storageAccountId(); }
function notificationSeenKey(){ return 'cvn_notif_seen_v1_'+storageAccountId(); }
function notificationDismissKey(){ return 'cvn_notif_dismiss_v1_'+storageAccountId(); }
function getNotificationLastSeenAt(){
  try{ return parseInt(localStorage.getItem(notificationSeenKey())||'0',10)||0; }catch{ return 0; }
}
function markAllNotificationsSeen(at=Date.now()){
  try{ localStorage.setItem(notificationSeenKey(),String(at)); }catch{}
}
function getDismissedNotifMap(){
  try{
    const raw=JSON.parse(localStorage.getItem(notificationDismissKey())||'{}');
    const cutoff=Date.now()-7*86400*1000, clean={};
    for(const [k,ts] of Object.entries(raw||{})){ if(Number(ts)>=cutoff) clean[k]=Number(ts); }
    return clean;
  }catch{ return {}; }
}
function dismissNotifKey(key){
  if(!key) return;
  const m=getDismissedNotifMap();
  m[key]=Date.now();
  try{ localStorage.setItem(notificationDismissKey(),JSON.stringify(m)); }catch{}
}
function saveNotificationItems(items,source='auto',extraMeta={}){
  const clean=(Array.isArray(items)?items:[]).slice(0,30);
  try{
    localStorage.setItem(notificationKey(),JSON.stringify(clean));
    localStorage.setItem(notificationMetaKey(),JSON.stringify({ recalculatedAt:Date.now(), source, count:clean.length, ...extraMeta }));
  }catch{}
  return clean;
}
function pingDrawLamp(){
  const lamp=document.getElementById('drawLamp');
  if(!lamp||document.documentElement.classList.contains('perf')) return;
  lamp.classList.remove('lamp-ping');
  void lamp.offsetWidth;
  lamp.classList.add('lamp-ping');
}
function addNotification(type,title,message,meta={}){
  if(!CVN.user.name||CVN.user.name==='guest'||CVN.user.role==='guest') return;
  if(isNotificationHiddenByMode({type,title,message})) return;
  let items=getNotifications();
  const dedupKey=meta?.dedupKey||'';
  if(dedupKey) items=items.filter(n=>n?.meta?.dedupKey!==dedupKey);
  const nowMs=Date.now();
  const id=meta?.id||(nowMs.toString(36)+Math.random().toString(36).slice(2,6));
  items.unshift({ id, type, title, message, meta:{ ...meta, savedAt:nowMs }, at:nowMs, updatedAt:nowMs });
  saveNotificationItems(items,'event');
  pingDrawLamp();
  refreshDrawLamp(null,null,items);
}
function getNotifications(){
  try{
    const v=JSON.parse(localStorage.getItem(notificationKey()));
    if(!Array.isArray(v)) return [];
    const weekAgo=Date.now()-7*86400*1000;
    return v.filter(n=>!n?.at||n.at>=weekAgo);
  }catch{ return []; }
}
function getUnreadNotifCount(items){
  const seenAt=getNotificationLastSeenAt();
  return getVisibleNotifications(items).filter(n=>(n?.at||0)>seenAt).length;
}
function formatCountdownMs(ms){
  const totalSec=Math.max(0,Math.floor(ms/1000));
  const h=Math.floor(totalSec/3600), m=Math.floor((totalSec%3600)/60), s=totalSec%60;
  return `${padZero(h)}:${padZero(m)}:${padZero(s)}`;
}
function relativeTimeVi(ts){
  if(!ts) return '';
  const diff=Math.max(0,Date.now()-ts);
  if(diff<45000) return 'Vừa xong';
  if(diff<3600000) return `${Math.floor(diff/60000)} phút trước`;
  if(diff<86400000) return `${Math.floor(diff/3600000)} giờ trước`;
  return `${Math.floor(diff/86400000)} ngày trước`;
}
function getNextDrawCountdown(now=new Date()){
  const nowMs=now.getTime(), entries=(typeof Ledger!=='undefined'&&Ledger.load)?Ledger.load():[];
  const slots=[];
  for(let dayOff=0;dayOff<=3;dayOff++){
    const refDate=new Date(nowMs+dayOff*86400*1000);
    const p=VNTime.parts(refDate), dStr=VNTime.dateStr(refDate), wd=p.weekday;
    slots.push({ game:'lotto', label:'Lotto 5/35', slot:'13h', timeStr:'13h00', date:dStr, epoch:VNTime.epochFromVn(p.year,p.month,p.day,13,0,0) });
    slots.push({ game:'lotto', label:'Lotto 5/35', slot:'21h', timeStr:'21h00', date:dStr, epoch:VNTime.epochFromVn(p.year,p.month,p.day,21,0,0) });
    if((CVN.DRAW_SCHEDULE.mega.days||[0,3,5]).includes(wd)) slots.push({ game:'mega', label:'Mega 6/45', slot:'', timeStr:'18h15', date:dStr, epoch:VNTime.epochFromVn(p.year,p.month,p.day,18,15,0) });
    if((CVN.DRAW_SCHEDULE.power.days||[2,4,6]).includes(wd)) slots.push({ game:'power', label:'Power 6/55', slot:'', timeStr:'18h15', date:dStr, epoch:VNTime.epochFromVn(p.year,p.month,p.day,18,15,0) });
  }
  const upcoming=slots.filter(s=>s.epoch>nowMs).sort((a,b)=>a.epoch-b.epoch);
  if(!upcoming.length) return null;
  const next=upcoming[0], diffMs=next.epoch-nowMs;
  const hasTicket=entries.some(e=>e.game===next.game&&(Ledger.extractDate?Ledger.extractDate(e.date):e.date)===next.date&&(!next.slot||!e.slot||e.slot===next.slot));
  return { ...next, diffMs, hasTicket, urgent:diffMs<=5*3600*1000 };
}
function updateLiveNotifCountdown(){
  const box=document.getElementById('notificationList');
  if(!box||box.classList.contains('hidden')) return;
  const timerEl=document.getElementById('notifLiveCountdown');
  const barEl=document.getElementById('notifCountdownBar');
  const fillEl=document.getElementById('notifCountdownFill');
  if(!timerEl) return;
  const next=getNextDrawCountdown();
  if(!next) return;
  timerEl.textContent=formatCountdownMs(next.diffMs);
  if(barEl) barEl.classList.toggle('is-urgent',next.urgent);
  if(fillEl){
    const windowMs=12*3600*1000;
    const pct=Math.max(4,Math.min(100,Math.round((1-Math.min(next.diffMs,windowMs)/windowMs)*100)));
    fillEl.style.width=pct+'%';
  }
}
function resolveNotificationType(n){
  const raw=String(n?.type||'').toLowerCase();
  const title=String(n?.title||'');
  const message=String(n?.message||'');
  if(raw==='update'||/cập nhật phiên bản|hệ thống vừa cập nhật|đã cập nhật hệ thống|lịch sử thay đổi/i.test(title+' '+message)) return 'update';
  if(raw==='schedule'||n?.urgent&&n?.game) return 'schedule';
  if(raw==='win'||raw==='ledger'||raw==='purchase') return raw;
  if(raw==='donate'||/donate đã|xác nhận donate|hỗ trợ đổi máy/i.test(title+' '+message)) return 'donate';
  if(raw==='copy'||raw==='journal') return raw;
  return raw||'info';
}
function isNotificationHiddenByMode(n){
  const type=resolveNotificationType(n);
  return (type==='donate'&&!isDonateEnabled())||(type==='update'&&!isVersionCheckEnabled());
}
function getVisibleNotifications(items=getNotifications()){
  return (items||[]).filter(n=>!isNotificationHiddenByMode(n));
}
function getNotificationCardAction(n){
  const type=resolveNotificationType(n);
  if(type==='update') return 'notif-jump-changelog';
  if(type==='win'||type==='ledger'||type==='purchase') return 'notif-jump-ledger';
  if(type==='donate') return 'open-donate-from-notif';
  if(type==='schedule') return 'notif-quick-add';
  if(type==='copy'||type==='journal') return 'notif-jump-journal';
  return '';
}
function renderNotificationPopup(){
  const box=document.getElementById('notificationList'); if(!box) return;
  const all=getVisibleNotifications(recalcLocalNotifications('popup'));
  const seenBefore=getNotificationLastSeenAt();
  const unreadBefore=getUnreadNotifCount(all);
  const schedule=getTodayDrawSchedule();
  const auto=(all.some(a=>a.type==='schedule'))?[]:[{id:'today_sched',type:'schedule',title:'Lịch xổ hôm nay (Giờ VN)',message:schedule.map(s=>`${s.label} · ${s.time}`).join(' • ')||'Không có đài theo lịch hôm nay',at:seenBefore}];
  const list=[...auto,...all].slice(0,25);
  const next=getNextDrawCountdown();
  const cdPct=next?Math.max(4,Math.min(100,Math.round((1-Math.min(next.diffMs,12*3600*1000)/(12*3600*1000))*100))):0;
  const headHtml=`<div class="notif-popup-head">
    <span class="notif-popup-title">🔔 Thông báo${unreadBefore>0?` <span style="background:var(--pink);color:#fff;padding:0 5px;border-radius:9px;font-size:.56rem">${unreadBefore} mới</span>`:''}</span>
    <span class="notif-head-actions">
      <button type="button" class="notif-mini-btn" data-action="mark-notifs-read" title="Đánh dấu tất cả đã đọc">✓ Đã đọc</button>
      <button type="button" class="notif-mini-btn" data-action="refresh-notifs" title="Tính toán lại từ Sổ lưu &amp; lịch quay">⟳</button>
    </span>
  </div>`;
  const cdHtml=next?`<div id="notifCountdownBar" class="notif-countdown-bar${next.urgent?' is-urgent':''}">
    <div class="notif-cd-top">
      <span>${next.urgent?'⏰ Sắp quay:':'⏳ Kỳ kế tiếp:'} <b style="color:var(--text)">${escapeHtml(next.label)}</b> <span style="color:var(--glow)">${escapeHtml(next.timeStr)} (${escapeHtml(next.date)})</span></span>
      <span id="notifLiveCountdown" class="notif-cd-timer">${formatCountdownMs(next.diffMs)}</span>
    </div>
    <div class="notif-cd-track"><div id="notifCountdownFill" class="notif-cd-fill" style="width:${cdPct}%"></div></div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:4px;font-size:.58rem;color:var(--muted)">
      <span>${next.hasTicket?'<b style="color:var(--green)">✓ Đã lưu bộ số trong Sổ lưu</b>':'Chưa lưu bộ số cho kỳ này'}</span>
      <button type="button" class="notif-cta" data-action="notif-quick-add" data-game="${escapeAttr(next.game)}" data-date="${escapeAttr(next.date)}" data-slot="${escapeAttr(next.slot||'')}">${next.hasTicket?'Xem Sổ lưu →':'+ Lưu bộ số ngay'}</button>
    </div>
  </div>`:'';
  const cardsHtml=list.length?list.map((n,idx)=>{
    const time=n.at?VNTime.timeStr(new Date(n.at)).slice(0,5):'';
    const rel=n.at?relativeTimeVi(n.at):'';
    const isUnread=(n.at||0)>seenBefore;
    const resolvedType=resolveNotificationType(n);
    const cls=[
      resolvedType==='win'?'win':(n.urgent?'schedule':(resolvedType||'')),
      isUnread?'is-unread':''
    ].filter(Boolean).join(' ');
    const dKey=n.meta?.dedupKey||n.id||'';
    let cta='';
    if(resolvedType==='update') cta=`<button type="button" class="notif-cta" data-action="notif-jump-changelog">Xem thay đổi →</button>`;
    else if(resolvedType==='win'||resolvedType==='ledger'||resolvedType==='purchase') cta=`<button type="button" class="notif-cta" data-action="notif-jump-ledger">Mở Sổ lưu →</button>`;
    else if(resolvedType==='journal'||resolvedType==='copy') cta=`<button type="button" class="notif-cta" data-action="notif-jump-journal">Xem Nhật ký →</button>`;
    else if(resolvedType==='donate') cta=`<button type="button" class="notif-cta" data-action="open-donate-from-notif">Mở Donate →</button>`;
    else if(resolvedType==='schedule'&&n.game) cta=`<button type="button" class="notif-cta" data-action="notif-quick-add" data-game="${escapeAttr(n.game)}" data-date="${escapeAttr(VNTime.dateStr())}" data-slot="${escapeAttr(n.slot||'')}">Sổ lưu →</button>`;
    const dismissBtn=dKey&&n.id!=='today_sched'?`<button type="button" class="notif-dismiss" data-action="dismiss-notif" data-key="${escapeAttr(dKey)}" data-idx="${idx}" title="Ẩn thông báo này">✕</button>`:'';
    const cardAction=getNotificationCardAction(n);
    const cardAttrs=cardAction
      ? ` data-action="${cardAction}" data-game="${escapeAttr(n.game||n.meta?.game||'')}" data-date="${escapeAttr(n.meta?.date||n.meta?.purchaseDate||VNTime.dateStr())}" data-slot="${escapeAttr(n.slot||n.meta?.slot||n.meta?.purchaseSlot||'')}"`
      : '';
    return `<div class="notification-item ${cls}"${cardAttrs}>
      ${dismissBtn}
      <div class="notif-item-top"><strong>${escapeHtml(n.title)}</strong></div>
      <div style="margin-top:2px">${escapeHtml(n.message)}</div>
      <div class="notif-item-meta"><span>${rel?`${escapeHtml(rel)} · `:''}${time?`${escapeHtml(time)} VN`:''}</span>${cta}</div>
    </div>`;
  }).join(''):'<div class="notification-item">Chưa có thông báo.</div>';
  const donateEnabled=typeof isDonateEnabled==='function'?isDonateEnabled():true;
  const donateDetail=donateEnabled?getDonateDetailState():null;
  const donatedInfo=donateEnabled?getDonateState():null;
  const devCode=donateEnabled?getOrCreateDeviceCode():'';
  const donateFooterHtml=!donateEnabled?'':(donatedInfo?`<div class="notif-donate-footer is-donated">
    <div class="notif-donate-top">
      <span class="notif-donate-title">🎉 Đã xác nhận ủng hộ!</span>
    </div>
    <div class="notif-donate-desc">${escapeHtml(donatedInfo.donorName||'Nhà hảo tâm')}${donatedInfo.amount?` · ${Number(donatedInfo.amount).toLocaleString('vi-VN')}đ`:''} · Mã: <code>${escapeHtml(devCode)}</code></div>
    <div class="notif-donate-actions">
      <button type="button" class="notif-donate-btn" data-action="open-donate-from-notif">📱 Xem chi tiết / Ủng hộ thêm</button>
    </div>
  </div>`:(donateDetail&&donateDetail.status==='pending'?`<div class="notif-donate-footer">
    <div class="notif-donate-top">
      <span class="notif-donate-title">⏳ Đang chờ Superadmin duyệt Donate</span>
    </div>
    <div class="notif-donate-desc">Mã máy <code>${escapeHtml(devCode)}</code>${donateDetail.donorName?` · ${escapeHtml(donateDetail.donorName)}`:''} đang chờ Superadmin xác nhận.</div>
    <div class="notif-donate-actions">
      <button type="button" class="notif-donate-btn" data-action="open-donate-from-notif">📱 Xem trạng thái / Hỗ trợ</button>
    </div>
  </div>`:`<div class="notif-donate-footer">
    <div class="notif-donate-top">
      <span class="notif-donate-title">💖 Ủng hộ duy trì hệ thống</span>
    </div>
    <div class="notif-donate-desc">Quét QR &amp; gửi xác nhận theo mã máy <code>${escapeHtml(devCode)}</code> để Superadmin kích hoạt Donate ✓.</div>
    <div class="notif-donate-actions">
      <button type="button" class="notif-donate-btn" data-action="open-donate-from-notif">📱 Mở QR &amp; Gửi xác nhận</button>
    </div>
  </div>`));
  box.innerHTML=`${headHtml}${cdHtml}<div class="notif-scroll-body">${cardsHtml}</div>${donateFooterHtml}`;
  markAllNotificationsSeen(Date.now());
  refreshDrawLamp(null,null,all);
}
function positionNotificationList(box){
  const lamp=document.getElementById('drawLamp'); if(!lamp||!box) return;
  const rect=lamp.getBoundingClientRect();
  const menuWidth=Math.min(352,Math.max(250,window.innerWidth-16));
  const left=Math.max(8,Math.min(rect.right-menuWidth,window.innerWidth-menuWidth-8));
  let top=rect.bottom+8;
  const menuHeight=Math.min(540,window.innerHeight-56);
  if(top+menuHeight>window.innerHeight-8) top=Math.max(8,rect.top-menuHeight-8);
  box.style.left=`${left}px`; box.style.top=`${top}px`; box.style.right='auto'; box.style.width=`${menuWidth}px`;
}
function toggleNotificationList(){
  const box=document.getElementById('notificationList'), lamp=document.getElementById('drawLamp');
  if(!box) return;
  if(!box.classList.contains('hidden')){
    box.classList.add('hidden');
    if(lamp) lamp.setAttribute('aria-expanded','false');
    return;
  }
  positionNotificationList(box);
  renderNotificationPopup();
  box.classList.remove('hidden');
  if(lamp) lamp.setAttribute('aria-expanded','true');
}
Actions['toggle-notification-list']=toggleNotificationList;
Actions['mark-notifs-read']=function(){
  markAllNotificationsSeen(Date.now());
  renderNotificationPopup();
  Utils.toast('Đã đánh dấu tất cả thông báo là đã đọc','success',1500);
};
Actions['refresh-notifs']=function(){
  recalcLocalNotifications('manual');
  renderNotificationPopup();
  Utils.toast('Đã làm mới thông báo theo dữ liệu mới nhất','info',1500);
};
Actions['dismiss-notif']=function(el){
  const key=el.dataset.key||'';
  if(key) dismissNotifKey(key);
  const filtered=getNotifications().filter(n=>(n.meta?.dedupKey||n.id||'')!==key);
  saveNotificationItems(filtered,'dismiss');
  renderNotificationPopup();
};
Actions['notif-jump-ledger']=function(){
  document.getElementById('notificationList')?.classList.add('hidden');
  document.getElementById('drawLamp')?.setAttribute('aria-expanded','false');
  openHub('ledger');
};
Actions['notif-jump-journal']=function(){
  document.getElementById('notificationList')?.classList.add('hidden');
  document.getElementById('drawLamp')?.setAttribute('aria-expanded','false');
  Actions['open-history']?.();
};
Actions['notif-jump-changelog']=function(){
  document.getElementById('notificationList')?.classList.add('hidden');
  document.getElementById('drawLamp')?.setAttribute('aria-expanded','false');
  Actions['open-changelog']?.();
};
Actions['notif-quick-add']=function(el){
  const g=el.dataset.game||CVN.currentType, d=el.dataset.date||VNTime.dateStr(), s=el.dataset.slot||'';
  document.getElementById('notificationList')?.classList.add('hidden');
  document.getElementById('drawLamp')?.setAttribute('aria-expanded','false');
  Hub._prefill={ game:g, text:'', date:d, slot:s, drawTime:(g==='lotto'?(s==='13h'?'13h00':'21h00'):'18h15'), note:'' };
  openHub('ledger');
};
const DEVICE_CODE_STORAGE_KEY='cvn_device_code_v1';
const DONATE_VERIFIED_CACHE_PREFIX='cvn_donate_verified_v2_';
function sanitizeDeviceCode(raw){
  const clean=String(raw||'').trim().toUpperCase().replace(/[^A-Z0-9-]/g,'');
  return /^CVN-[A-Z0-9]{4,12}(-[A-Z0-9]{2,6})?$/.test(clean)?clean:'';
}
function generateDeviceCode(){
  const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const pick=len=>{
    let out='';
    if(typeof crypto!=='undefined'&&crypto.getRandomValues){
      const arr=new Uint32Array(len); crypto.getRandomValues(arr);
      for(let i=0;i<len;i++) out+=alphabet[arr[i]%alphabet.length];
    } else {
      for(let i=0;i<len;i++) out+=alphabet[Math.floor(Math.random()*alphabet.length)];
    }
    return out;
  };
  return `CVN-${pick(6)}-${pick(2)}`;
}
function getOrCreateDeviceCode(){
  if(CVN._cachedDeviceCode) return CVN._cachedDeviceCode;
  try{
    const saved=sanitizeDeviceCode(localStorage.getItem(DEVICE_CODE_STORAGE_KEY));
    if(saved){ CVN._cachedDeviceCode=saved; return saved; }
    const created=generateDeviceCode();
    localStorage.setItem(DEVICE_CODE_STORAGE_KEY,created);
    CVN._cachedDeviceCode=created;
    return created;
  }catch{
    CVN._cachedDeviceCode=generateDeviceCode();
    return CVN._cachedDeviceCode;
  }
}
function donateVerifiedCacheKey(deviceCode=getOrCreateDeviceCode()){
  return DONATE_VERIFIED_CACHE_PREFIX+deviceCode;
}
function formatVndAmount(amount){
  const num=Number(amount);
  return Number.isFinite(num)&&num>0?`${Math.round(num).toLocaleString('vi-VN')}đ`:'—';
}
function formatVnDateTime(ts){
  if(!ts) return '';
  try{
    const d=new Date(ts);
    return `${VNTime.timeStr(d).slice(0,5)} · ${VNTime.dateStr(d)}`;
  }catch{ return ''; }
}
function getClientAgentSummary(){
  const ua=String(navigator.userAgent||'');
  const os=/Windows/i.test(ua)?'Windows':(/Android/i.test(ua)?'Android':(/iPhone|iPad|iPod/i.test(ua)?'iOS':(/Mac OS X/i.test(ua)?'macOS':(/Linux/i.test(ua)?'Linux':'Khác'))));
  const br=/Edg/i.test(ua)?'Edge':(/Chrome/i.test(ua)?'Chrome':(/Firefox/i.test(ua)?'Firefox':(/Safari/i.test(ua)?'Safari':'Browser')));
  return `${br} · ${os}`;
}
function saveVerifiedDonateCache(deviceCode, data){
  try{
    if(data&&data.status==='approved'){
      localStorage.setItem(donateVerifiedCacheKey(deviceCode),JSON.stringify({
        status:'approved',
        deviceCode,
        donorName:data.donorName||'',
        amount:Number(data.amount)||0,
        approvedAt:data.approvedAt||data.updatedAt||Date.now(),
        approvedBy:data.approvedBy||'daica',
        transferredFromDeviceCode:data.transferredFromDeviceCode||''
      }));
    } else {
      localStorage.removeItem(donateVerifiedCacheKey(deviceCode));
    }
  }catch{}
}
function getDonateDetailState(){
  const deviceCode=getOrCreateDeviceCode();
  if(CVN.donateDeviceState&&typeof CVN.donateDeviceState==='object'){
    return CVN.donateDeviceState;
  }
  try{
    const raw=localStorage.getItem(donateVerifiedCacheKey(deviceCode));
    if(!raw) return null;
    const parsed=JSON.parse(raw);
    return parsed&&parsed.status==='approved'?parsed:null;
  }catch{ return null; }
}
const DEFAULT_DONATE_CONFIG={
  mode:'off',
  qrImage:'images/donate.png',
  title:'Ủng hộ phát triển CVN System',
  description:'Mỗi sự ủng hộ qua mã QR là nguồn động lực thực tế giúp nhà phát triển duy trì máy chủ và nâng cấp hệ thống. Trạng thái Đã donate chỉ bật sau khi Superadmin xác nhận đúng mã thiết bị của máy này.',
  qrCaption:'Quét mã QR bên trên, sau đó điền tên & số tiền để gửi xác nhận về Superadmin.',
  presetAmounts:[20000,50000,100000,200000,500000]
};
function getDonateConfig(){
  const ext=(typeof window!=='undefined'&&window.CVN_DONATE_CONFIG&&typeof window.CVN_DONATE_CONFIG==='object')?window.CVN_DONATE_CONFIG:{};
  return {
    ...DEFAULT_DONATE_CONFIG,
    ...ext,
    mode:String(ext.mode||DEFAULT_DONATE_CONFIG.mode||'off').toLowerCase()==='off'?'off':'on',
    presetAmounts:Array.isArray(ext.presetAmounts)&&ext.presetAmounts.length?ext.presetAmounts:DEFAULT_DONATE_CONFIG.presetAmounts
  };
}
function isDonateEnabled(){
  return !!(typeof window!=='undefined'&&window.CVN_DONATE_CONFIG&&typeof window.CVN_DONATE_CONFIG==='object')
    &&getDonateConfig().mode!=='off';
}
function applyDonateModeUI(){
  const cfg=getDonateConfig();
  const enabled=cfg.mode!=='off';
  ['btnDonateQuick','loginDonateBtn','btnDonateAboveCompose'].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.classList.toggle('hidden',!enabled);
  });
  document.querySelectorAll('.matrix-controls-row').forEach(r=>r.classList.toggle('donate-disabled',!enabled));
  const isSup=typeof isSuperUser==='function'?isSuperUser():(CVN.user?.role==='superadmin');
  const donateBox=document.getElementById('adminDonateBox');
  if(donateBox) donateBox.classList.toggle('hidden',!(enabled&&isSup));
  const donateQuickBar=document.getElementById('adminDonateQuickBar');
  if(donateQuickBar) donateQuickBar.classList.toggle('hidden',!(enabled&&isSup));
  const titleTextEl=document.getElementById('donateCardTitleText');
  if(titleTextEl) titleTextEl.textContent='✨ '+(cfg.title||DEFAULT_DONATE_CONFIG.title);
  const descEl=document.getElementById('donateDescText');
  if(descEl) descEl.textContent=cfg.description||DEFAULT_DONATE_CONFIG.description;
  const capEl=document.getElementById('donateQrCaptionText');
  if(capEl) capEl.textContent=cfg.qrCaption||DEFAULT_DONATE_CONFIG.qrCaption;
  const qrImg=document.getElementById('donateQrImage');
  if(qrImg&&cfg.qrImage&&qrImg.getAttribute('src')!==cfg.qrImage) qrImg.setAttribute('src',cfg.qrImage);
  const presetsWrap=document.querySelector('.donate-amount-presets');
  if(presetsWrap&&Array.isArray(cfg.presetAmounts)&&cfg.presetAmounts.length){
    presetsWrap.innerHTML=cfg.presetAmounts.map(a=>{
      const n=Math.max(1000,Math.round(Number(a)||0));
      return `<button type="button" class="donate-preset-chip" data-action="set-donate-amount" data-amount="${n}">${n.toLocaleString('vi-VN')}đ</button>`;
    }).join('');
  }
  if(!enabled){
    closeDonateModal();
    const donateModal=document.getElementById('donateModalOverlay');
    if(donateModal){ donateModal.style.display='none'; donateModal.classList.remove('is-open'); }
    if(CVN._donateDeviceRef){ try{ CVN._donateDeviceRef.off('value'); }catch{} CVN._donateDeviceRef=null; }
    if(typeof stopDonateAdminPanel==='function') stopDonateAdminPanel();
    if(typeof renderAdminDonatePanel==='function') renderAdminDonatePanel();
    CVN.donateDeviceState=null;
    CVN.donateAdminReqs=[];
    CVN.donateAdminDevices={};
    if(CVN.user?.name&&typeof recalcLocalNotifications==='function') recalcLocalNotifications('donate-mode');
  }
  if(typeof renderAdminAudit==='function') renderAdminAudit(CVN.adminAuditPage||1);
}
function getDonateState(){
  const detail=getDonateDetailState();
  if(!detail||detail.status!=='approved') return null;
  const at=detail.approvedAt||detail.updatedAt||detail.requestedAt||0;
  return {
    donated:true,
    deviceCode:detail.deviceCode||getOrCreateDeviceCode(),
    donorName:detail.donorName||'',
    amount:Number(detail.amount)||0,
    approvedBy:detail.approvedBy==='Đại ca'||detail.approvedBy==='Đại ca tối cao'?'Superadmin':(detail.approvedBy||'Superadmin'),
    at,
    atStr:at?formatVnDateTime(at):''
  };
}
function setDonateModalTab(tab){
  if(!isDonateEnabled()) return;
  CVN.donateModalTab=(tab==='support')?'support':'confirm';
  const isSup=CVN.donateModalTab==='support';
  document.getElementById('donateTabConfirmBtn')?.classList.toggle('active',!isSup);
  document.getElementById('donateTabSupportBtn')?.classList.toggle('active',isSup);
  document.getElementById('donateConfirmPanel')?.classList.toggle('hidden',isSup);
  document.getElementById('donateSupportPanel')?.classList.toggle('hidden',!isSup);
  const newDevInp=document.getElementById('donateNewDeviceReadonly');
  if(newDevInp) newDevInp.value=getOrCreateDeviceCode();
}
function syncDonateUI(){
  applyDonateModeUI();
  if(!isDonateEnabled()){
    const nl=document.getElementById('notificationList');
    if(nl&&!nl.classList.contains('hidden')) renderNotificationPopup();
    return;
  }
  const deviceCode=getOrCreateDeviceCode();
  const detail=getDonateDetailState();
  const info=getDonateState();
  const isPending=!!(detail&&(detail.status==='pending'||detail.pendingStatus==='pending'));
  const isRejected=!!(!info&&detail&&(detail.status==='rejected'||detail.status==='revoked'));

  ['btnDonateQuick','loginDonateBtn','btnDonateAboveCompose'].forEach(id=>{
    const el=document.getElementById(id);
    if(!el) return;
    el.classList.toggle('is-donated',!!info);
    el.classList.toggle('is-pending',!info&&isPending);
    if(info){
      el.textContent='💖 Donate ✓';
      el.title=`Đã được Superadmin xác nhận Donate (${info.donorName||'—'} · ${formatVndAmount(info.amount)})`;
    } else if(isPending){
      el.textContent='⏳ Chờ duyệt Donate';
      el.title=`Đang chờ Superadmin xác nhận cho mã thiết bị ${deviceCode}`;
    } else {
      el.textContent='💖 Donate';
      el.title=`Bấm để quét QR & gửi xác nhận theo mã máy ${deviceCode}`;
    }
  });

  const codeEl=document.getElementById('donateDeviceCodeText');
  if(codeEl) codeEl.textContent=deviceCode;
  const newDevInp=document.getElementById('donateNewDeviceReadonly');
  if(newDevInp) newDevInp.value=deviceCode;
  const warnBox=document.getElementById('donateLoginWarnBox');
  if(warnBox) warnBox.classList.toggle('hidden',!!(CVN.auth?.currentUser&&CVN.user?.role&&CVN.user.role!=='guest'));

  const banner=document.getElementById('donateStatusBanner');
  if(banner){
    banner.classList.remove('is-pending','is-approved','is-rejected');
    if(info){
      banner.classList.add('is-approved');
      banner.innerHTML=`✅ <b>Đã xác nhận Donate</b> · Người gửi: <b>${escapeHtml(info.donorName||'—')}</b> · Số tiền: <b style="color:var(--green)">${escapeHtml(formatVndAmount(info.amount))}</b>${detail?.transferredFromDeviceCode?` · Chuyển từ mã cũ <code>${escapeHtml(detail.transferredFromDeviceCode)}</code>`:''}`;
    } else if(isPending){
      banner.classList.add('is-pending');
      const pType=detail.pendingType==='support_transfer'||detail.requestType==='support_transfer'?'yêu cầu hỗ trợ đổi máy':'xác nhận Donate';
      const pAmt=detail.pendingAmount||detail.amount;
      const pName=detail.pendingDonorName||detail.donorName;
      banner.innerHTML=`⏳ <b>Đang chờ Superadmin duyệt ${pType}</b>${pName?` · Tên: <b>${escapeHtml(pName)}</b>`:''}${pAmt?` · Số tiền: <b>${escapeHtml(formatVndAmount(pAmt))}</b>`:''}${detail.oldDeviceCode?` · Mã cũ: <code>${escapeHtml(detail.oldDeviceCode)}</code>`:''}.`;
    } else if(isRejected){
      banner.classList.add('is-rejected');
      const stLabel=detail.status==='revoked'?'Xác nhận trước đó đã bị thu hồi':'Yêu cầu trước đó chưa được duyệt';
      banner.innerHTML=`❌ <b>${stLabel}</b>${detail.rejectReason?` — Lý do: ${escapeHtml(detail.rejectReason)}`:''}. Bạn có thể kiểm tra lại thông tin và gửi lại.`;
    } else {
      banner.textContent='⚪ Máy này chưa được xác nhận Donate. Sau khi chuyển khoản, hãy gửi Tên & Số tiền để Superadmin duyệt.';
    }
  }

  const tyCard=document.getElementById('donateThankYouCard');
  const tyDesc=document.getElementById('donateThankYouDesc');
  const tyTime=document.getElementById('donateThankYouTime');
  const confirmBtn=document.getElementById('btnConfirmDonate');
  if(tyCard) tyCard.classList.toggle('is-visible',!!info);
  if(tyDesc&&info){
    tyDesc.innerHTML=`Cảm ơn <b>${escapeHtml(info.donorName||'bạn')}</b> đã ủng hộ <b style="color:var(--green)">${escapeHtml(formatVndAmount(info.amount))}</b> cho mã thiết bị <code>${escapeHtml(deviceCode)}</code>!`;
  }
  const approver=info?.approvedBy==='Đại ca'||info?.approvedBy==='Đại ca tối cao'?'Superadmin':(info?.approvedBy||'Superadmin');
  if(tyTime) tyTime.textContent=info?.atStr?`Xác nhận bởi ${approver} lúc ${info.atStr}`:'';
  if(confirmBtn) confirmBtn.textContent=info?'📨 Gửi xác nhận ủng hộ thêm':'📨 Gửi xác nhận về Superadmin';

  const nl=document.getElementById('notificationList');
  if(nl&&!nl.classList.contains('hidden')) renderNotificationPopup();
}
function startDonateWatcher(){
  if(CVN._donateDeviceRef){ try{ CVN._donateDeviceRef.off('value'); }catch{} CVN._donateDeviceRef=null; }
  if(!isDonateEnabled()) return;
  if(!CVN.db||!CVN.auth?.currentUser) return;
  const deviceCode=getOrCreateDeviceCode();
  const ref=CVN.db.ref('donate_devices/'+deviceCode);
  CVN._donateDeviceRef=ref;
  ref.on('value',snap=>{
    const val=snap.val();
    const prevStatus=CVN.donateDeviceState?.status||'';
    CVN.donateDeviceState=val&&typeof val==='object'?{ deviceCode, ...val }:null;
    saveVerifiedDonateCache(deviceCode,CVN.donateDeviceState);
    syncDonateUI();
    if(val&&val.status==='approved'&&prevStatus&&prevStatus!=='approved'){
      Utils.toast(`Superadmin đã xác nhận Donate cho thiết bị ${deviceCode}!`,'success',5500);
      addNotification('donate','💖 Donate đã được Superadmin xác nhận!',`Thiết bị ${deviceCode} (${val.donorName||''} · ${formatVndAmount(val.amount)}) đã được duyệt.`,{ dedupKey:'donate_approved_'+deviceCode });
    }
  },err=>{
    console.warn('Donate device watch:',err?.message||err);
  });
}
function openDonateModal(defaultTab='confirm'){
  if(!isDonateEnabled()) return;
  closeOtherModals('donate');
  const ov=document.getElementById('donateModalOverlay'), box=document.getElementById('donateModalBox');
  if(!ov||!box) return;
  box.style.left=''; box.style.top=''; box.style.transform='';
  setDonateModalTab(defaultTab);
  syncDonateUI();
  ov.style.display='flex';
  const instant=document.documentElement.classList.contains('perf')||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(instant){ ov.classList.add('is-open'); return; }
  requestAnimationFrame(()=>{ requestAnimationFrame(()=>ov.classList.add('is-open')); });
}
function closeDonateModal(){
  const ov=document.getElementById('donateModalOverlay');
  if(!ov||ov.style.display==='none') return;
  ov.classList.remove('is-open');
  const instant=document.documentElement.classList.contains('perf')||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(instant){ ov.style.display='none'; return; }
  setTimeout(()=>{ if(!ov.classList.contains('is-open')) ov.style.display='none'; },240);
}
async function submitDonateRequest(){
  if(!isDonateEnabled()) return;
  if(!CVN.db||!CVN.auth?.currentUser||!CVN.user?.uid){
    Utils.toast('Vui lòng đăng nhập hệ thống (kể cả tài khoản xemchung) để gửi xác nhận về Superadmin!','warning',5000);
    return;
  }
  const nameEl=document.getElementById('donateDonorName');
  const amtEl=document.getElementById('donateAmountInput');
  const noteEl=document.getElementById('donateNoteInput');
  const btn=document.getElementById('btnConfirmDonate');
  const donorName=(nameEl?.value||'').trim().slice(0,60);
  const amount=Math.round(Number(amtEl?.value||0));
  const note=(noteEl?.value||'').trim().slice(0,160);
  if(!donorName||donorName.length<2){ Utils.toast('Vui lòng nhập Tên người ủng hộ (tối thiểu 2 ký tự).','warning'); nameEl?.focus(); return; }
  if(!Number.isFinite(amount)||amount<1000){ Utils.toast('Vui lòng nhập số tiền hợp lệ (tối thiểu 1.000đ).','warning'); amtEl?.focus(); return; }

  const deviceCode=getOrCreateDeviceCode();
  const now=Date.now();
  const prevApproved=CVN.donateDeviceState?.status==='approved';
  const origText=btn?.textContent||'';
  if(btn){ btn.disabled=true; btn.textContent='⏳ ĐANG GỬI...'; }
  try{
    const reqRef=CVN.db.ref('donate_requests').push();
    const reqId=reqRef.key;
    const reqPayload={
      requestType:'donate',
      deviceCode,
      donorName,
      amount,
      note,
      accountUsername:CVN.user.name||'member',
      uid:CVN.user.uid,
      status:'pending',
      createdAt:now,
      userAgentSummary:getClientAgentSummary()
    };
    await reqRef.set(reqPayload);
    const devPatch=prevApproved?{
      deviceCode,
      pendingStatus:'pending',
      pendingType:'donate',
      pendingDonorName:donorName,
      pendingAmount:amount,
      latestRequestId:reqId,
      updatedAt:now
    }:{
      deviceCode,
      status:'pending',
      pendingStatus:'pending',
      requestType:'donate',
      pendingType:'donate',
      donorName,
      pendingDonorName:donorName,
      amount,
      pendingAmount:amount,
      note,
      accountUsername:CVN.user.name||'member',
      uid:CVN.user.uid,
      requestId:reqId,
      latestRequestId:reqId,
      requestedAt:now,
      oldDeviceCode:null,
      rejectedBy:null,
      rejectedAt:null,
      rejectReason:null,
      updatedAt:now
    };
    await CVN.db.ref('donate_devices/'+deviceCode).update(devPatch);
    if(nameEl) nameEl.value='';
    if(amtEl) amtEl.value='';
    if(noteEl) noteEl.value='';
    Utils.haptic([18,30,18],btn);
    Utils.toast(`Đã gửi xác nhận Donate (${formatVndAmount(amount)}) kèm mã ${deviceCode} về Superadmin!`,'success',5500);
    addNotification('donate','⏳ Đã gửi xác nhận Donate',`Mã ${deviceCode} (${donorName} · ${formatVndAmount(amount)}) đang chờ Superadmin xác nhận.`,{ dedupKey:'donate_pending_'+deviceCode });
    syncDonateUI();
  }catch(err){
    Utils.toast('Không gửi được xác nhận lên Firebase: '+(err?.message||err),'error',6000);
  }finally{
    if(btn){ btn.disabled=false; btn.textContent=origText||'📨 Gửi xác nhận về Superadmin'; }
  }
}
async function submitDonateSupportRequest(){
  if(!isDonateEnabled()) return;
  if(!CVN.db||!CVN.auth?.currentUser||!CVN.user?.uid){
    Utils.toast('Vui lòng đăng nhập hệ thống (kể cả tài khoản xemchung) để gửi yêu cầu hỗ trợ!','warning',5000);
    return;
  }
  const oldEl=document.getElementById('donateOldDeviceInput');
  const nameEl=document.getElementById('donateSupportNameInput');
  const noteEl=document.getElementById('donateSupportNoteInput');
  const btn=document.getElementById('btnSubmitDonateSupport');
  const newDeviceCode=getOrCreateDeviceCode();
  const oldDeviceCode=sanitizeDeviceCode(oldEl?.value||'');
  const donorName=(nameEl?.value||'').trim().slice(0,60);
  const note=(noteEl?.value||'').trim().slice(0,180);
  if(!oldDeviceCode){ Utils.toast('Mã thiết bị cũ không hợp lệ (định dạng VD: CVN-XXXXXX-XX).','warning',4500); oldEl?.focus(); return; }
  if(oldDeviceCode===newDeviceCode){ Utils.toast('Mã thiết bị cũ đang trùng với mã máy hiện tại!','warning'); oldEl?.focus(); return; }
  if(!donorName||donorName.length<2){ Utils.toast('Vui lòng nhập Tên người đã donate để Superadmin đối soát.','warning'); nameEl?.focus(); return; }

  const now=Date.now();
  const prevApproved=CVN.donateDeviceState?.status==='approved';
  const origText=btn?.textContent||'';
  if(btn){ btn.disabled=true; btn.textContent='⏳ ĐANG GỬI...'; }
  try{
    const reqRef=CVN.db.ref('donate_requests').push();
    const reqId=reqRef.key;
    await reqRef.set({
      requestType:'support_transfer',
      deviceCode:newDeviceCode,
      oldDeviceCode,
      donorName,
      amount:0,
      note,
      accountUsername:CVN.user.name||'member',
      uid:CVN.user.uid,
      status:'pending',
      createdAt:now,
      userAgentSummary:getClientAgentSummary()
    });
    const devPatch=prevApproved?{
      deviceCode:newDeviceCode,
      pendingStatus:'pending',
      pendingType:'support_transfer',
      oldDeviceCode,
      latestRequestId:reqId,
      updatedAt:now
    }:{
      deviceCode:newDeviceCode,
      status:'pending',
      pendingStatus:'pending',
      requestType:'support_transfer',
      pendingType:'support_transfer',
      oldDeviceCode,
      donorName,
      pendingDonorName:donorName,
      note,
      accountUsername:CVN.user.name||'member',
      uid:CVN.user.uid,
      requestId:reqId,
      latestRequestId:reqId,
      requestedAt:now,
      amount:0,
      rejectedBy:null,
      rejectedAt:null,
      rejectReason:null,
      updatedAt:now
    };
    await CVN.db.ref('donate_devices/'+newDeviceCode).update(devPatch);
    if(oldEl) oldEl.value='';
    if(nameEl) nameEl.value='';
    if(noteEl) noteEl.value='';
    Utils.haptic([18,30,18],btn);
    Utils.toast(`Đã gửi yêu cầu đối soát từ mã cũ ${oldDeviceCode} sang máy mới ${newDeviceCode}!`,'success',6000);
    addNotification('donate','🔄 Đã gửi hỗ trợ đổi máy Donate',`Đối soát từ ${oldDeviceCode} → ${newDeviceCode} đang chờ Superadmin duyệt.`,{ dedupKey:'donate_support_'+newDeviceCode });
    syncDonateUI();
  }catch(err){
    Utils.toast('Không gửi được yêu cầu hỗ trợ: '+(err?.message||err),'error',6000);
  }finally{
    if(btn){ btn.disabled=false; btn.textContent=origText||'🆘 Gửi yêu cầu đối soát'; }
  }
}
Actions['open-donate']=function(){ openDonateModal('confirm'); };
Actions['close-donate']=function(){ closeDonateModal(); };
Actions['open-donate-from-notif']=function(){
  if(!isDonateEnabled()) return;
  document.getElementById('notificationList')?.classList.add('hidden');
  document.getElementById('drawLamp')?.setAttribute('aria-expanded','false');
  openDonateModal('confirm');
};
Actions['switch-donate-tab']=function(el){ setDonateModalTab(el?.dataset?.tab||'confirm'); };
Actions['copy-device-code']=function(){
  if(!isDonateEnabled()) return;
  const code=getOrCreateDeviceCode();
  Utils.copyText(code,`Đã sao chép mã thiết bị: ${code}`);
};
Actions['set-donate-amount']=function(el){
  if(!isDonateEnabled()) return;
  const amtInp=document.getElementById('donateAmountInput');
  if(amtInp){ amtInp.value=el?.dataset?.amount||''; amtInp.focus(); }
};
Actions['confirm-donate']=function(){ submitDonateRequest(); };
Actions['confirm-donate-inline']=function(){ openDonateModal('confirm'); };
Actions['submit-donate-support']=function(){ submitDonateSupportRequest(); };
function getTodayDrawSchedule(now=new Date()){
  const weekday=VNTime.parts(now).weekday;
  const games=[];
  games.push({ game:'lotto', label:'LOTTO 5/35', time:'13h00 & 21h00' });
  if((CVN.DRAW_SCHEDULE.mega.days||[0,3,5]).includes(weekday)) games.push({ game:'mega', label:'MEGA 6/45', time:'18h15' });
  if((CVN.DRAW_SCHEDULE.power.days||[2,4,6]).includes(weekday)) games.push({ game:'power', label:'POWER 6/55', time:'18h15' });
  return games;
}
function getUpcomingDrawAlerts(now=new Date(), preloadedEntries=null){
  const p=VNTime.parts(now), weekday=p.weekday, todayVN=VNTime.dateStr(now), alerts=[], candidateDraws=[];
  candidateDraws.push({ game:'lotto', label:'Lotto 5/35', slot:'13h', timeStr:'13h00', hour:13, minute:0 });
  candidateDraws.push({ game:'lotto', label:'Lotto 5/35', slot:'21h', timeStr:'21h00', hour:21, minute:0 });
  if((CVN.DRAW_SCHEDULE.mega.days||[0,3,5]).includes(weekday)) candidateDraws.push({ game:'mega', label:'Mega 6/45', slot:'', timeStr:'18h15', hour:18, minute:15 });
  if((CVN.DRAW_SCHEDULE.power.days||[2,4,6]).includes(weekday)) candidateDraws.push({ game:'power', label:'Power 6/55', slot:'', timeStr:'18h15', hour:18, minute:15 });
  const nowMs=now.getTime(), FIVE_HOURS_MS=5*3600*1000;
  const entries=Array.isArray(preloadedEntries)?preloadedEntries:((typeof Ledger!=='undefined'&&Ledger.load)?Ledger.load():[]);
  for(const d of candidateDraws){
    const drawEpoch=VNTime.epochFromVn(p.year,p.month,p.day,d.hour,d.minute,0);
    const diffMs=drawEpoch-nowMs;
    if(diffMs>0&&diffMs<=FIVE_HOURS_MS){
      const rh=Math.floor(diffMs/3600000), rm=Math.floor((diffMs%3600000)/60000);
      const remainStr=rh>0?`${rh}h${pad2(rm)}'`:`${Math.max(1,rm)} phút`;
      const hasTicket=entries.some(e=>e.game===d.game&&(Ledger.extractDate?Ledger.extractDate(e.date):e.date)===todayVN&&(!d.slot||!e.slot||e.slot===d.slot));
      alerts.push({
        type:'schedule', urgent:true, game:d.game, slot:d.slot,
        title:`⏰ Sắp mở thưởng ${d.label} (${d.timeStr})`,
        message:`Đài ${d.label} quay lúc ${d.timeStr} hôm nay — còn ${remainStr} (trước 5h). ${hasTicket?'Đã lưu bộ số trong Sổ lưu.':'Chưa lưu bộ số trong Sổ lưu.'}`,
        remainStr, drawTimeStr:d.timeStr, at:nowMs, meta:{ dedupKey:`upcoming_${d.game}_${d.slot||'main'}_${todayVN}` }
      });
    }
  }
  return alerts.sort((a,b)=>a.drawTimeStr.localeCompare(b.drawTimeStr));
}
function getTodayLedgerSnapshot(preloadedEntries=null){
  const entries=Array.isArray(preloadedEntries)?preloadedEntries:((typeof Ledger!=='undefined'&&Ledger.load)?Ledger.load():[]);
  const today=VNTime.dateStr();
  const todayEntries=entries.filter(e=>(Ledger.extractDate?Ledger.extractDate(e.date):e.date)===today);
  const todayWins=todayEntries.filter(e=>(e.prize||0)>0||e.resultCheck?.hasWin===true||(e.resultCheck?.lineHits||[]).some(h=>h.main>=3||h.bonus));
  const purchasedEntries=entries.filter(e=>{
    if(Number.isFinite(e.created)) return VNTime.dateStr(new Date(e.created))===today;
    return (Ledger.extractDate?Ledger.extractDate(e.date):e.date)===today;
  });
  let fixedWin=0, jpCnt=0;
  todayWins.forEach(e=>{
    if((e.prize||0)>0) fixedWin+=e.prize;
    else if((e.resultCheck?.estimatedFixedSum||0)>0) fixedWin+=e.resultCheck.estimatedFixedSum;
    if((e.resultCheck?.jackpotCount||0)>0) jpCnt+=e.resultCheck.jackpotCount;
  });
  return { today, entries, todayEntries, todayWins, purchasedCount:purchasedEntries.length, fixedWin, jpCnt };
}
function recalcLocalNotifications(source='auto'){
  if(!CVN.user.name||CVN.user.name==='guest'||CVN.user.role==='guest') return [];
  const entries=(typeof Ledger!=='undefined'&&Ledger.load)?Ledger.load():[];
  const snap=getTodayLedgerSnapshot(entries);
  const prevItems=getNotifications();
  const prevByKey=new Map();
  prevItems.forEach(n=>{ const dk=n?.meta?.dedupKey; if(dk&&!prevByKey.has(dk)) prevByKey.set(dk,n); });
  const dismissed=getDismissedNotifMap();
  const existing=prevItems.filter(n=>['copy','purchase','manual','journal'].includes(n.type)&&!isNotificationHiddenByMode(n));
  const generated=[]; let hasNewAlert=false;
  const upcoming=getUpcomingDrawAlerts(new Date(),entries);
  upcoming.forEach(a=>{
    const dk=a.meta?.dedupKey;
    if(dk&&dismissed[dk]) return;
    const prev=dk?prevByKey.get(dk):null;
    if(!prev) hasNewAlert=true;
    generated.push({ ...a, id:prev?.id||dk||('u_'+Math.random().toString(36).slice(2,7)), at:prev?.at||a.at, updatedAt:Date.now() });
  });
  if(snap.todayWins.length>0){
    const __fmtVnd=n=>(typeof _vnd==='function'?_vnd(n):(Number(n).toLocaleString('vi-VN')+'đ'));
    const prizeDesc=snap.fixedWin>0?`giá trị tham chiếu: ${__fmtVnd(snap.fixedWin)}${snap.jpCnt>0?` (+${snap.jpCnt} Jackpot)`:''}`:`có ${snap.jpCnt||snap.todayWins.length} dãy chạm giải ĐB/Jackpot`;
    const dk=`win_${snap.today}`, msg=`Có ${snap.todayWins.length} bộ số trùng khớp ngày ${snap.today} (${prizeDesc})`;
    const prev=prevByKey.get(dk);
    if(!dismissed[dk]){
      const changed=!prev||prev.message!==msg;
      if(changed) hasNewAlert=true;
      generated.push({ id:prev?.id||dk, type:'win', title:'🏆 Trùng khớp Sổ lưu hôm nay!', message:msg, at:changed?Date.now():prev.at, updatedAt:Date.now(), meta:{ source, dedupKey:dk } });
    }
  } else if(snap.todayEntries.length>0){
    const checkedCnt=snap.todayEntries.filter(e=>!!e.resultCheck).length;
    const dk=`ledger_${snap.today}`, msg=`Đã lưu ${snap.todayEntries.length} bộ số ngày ${snap.today} (${checkedCnt}/${snap.todayEntries.length} đã đối chiếu KQ).`;
    const prev=prevByKey.get(dk);
    if(!dismissed[dk]){
      const changed=!prev||prev.message!==msg;
      if(changed) hasNewAlert=true;
      generated.push({ id:prev?.id||dk, type:'ledger', title:`📋 Sổ lưu hôm nay (${snap.todayEntries.length} bộ)`, message:msg, at:changed?Date.now():prev.at, updatedAt:Date.now(), meta:{ source, dedupKey:dk } });
    }
  }
  const journalCount=Array.isArray(CVN.historyChunks)?CVN.historyChunks.length:0;
  const combined=[...generated,...existing].slice(0,30);
  saveNotificationItems(combined,source,{ upcomingCount:upcoming.length, todayPurchased:snap.purchasedCount, todayWinners:snap.todayWins.length, journalCount });
  if(hasNewAlert&&source!=='popup') pingDrawLamp();
  refreshDrawLamp(snap,upcoming,combined);
  return combined;
}
function refreshDrawLamp(_snap=null,_upcoming=null,_notifications=null){
  const lamp=document.getElementById('drawLamp'), badge=document.getElementById('drawLampBadge');
  if(!lamp) return;
  if(!CVN.user.name||CVN.user.name==='guest'||CVN.user.role==='guest'){
    lamp.classList.add('hidden'); lamp.classList.remove('on','win','urgent');
    if(badge) badge.classList.add('hidden');
    return;
  }
  const schedule=getTodayDrawSchedule();
  const entries=(_snap?.entries)||((typeof Ledger!=='undefined'&&Ledger.load)?Ledger.load():[]);
  const upcoming=_upcoming||getUpcomingDrawAlerts(new Date(),entries);
  const snap=_snap||getTodayLedgerSnapshot(entries);
  const stats={ purchased:snap.purchasedCount, winners:snap.todayWins.length };
  const recent=[...entries].sort((a,b)=>(b.created||0)-(a.created||0)).slice(0,3)
    .map(e=>`${CVN.GAMES[e.game]?.name||e.game} ${e.date}${e.slot?' '+e.slot:(e.drawTime?' '+e.drawTime:'')}`);
  const today=snap.today;
  lamp.classList.remove('hidden','win','on','urgent');
  let label='', detail='', state='on';
  if(stats.winners>0){
    state='win'; label='🏆 HÔM NAY TRÙNG KHỚP';
    detail=`${stats.winners} bộ số trong sổ lưu của ${CVN.user.name} trùng khớp hôm nay ${today}`;
  } else if(upcoming.length>0){
    state='urgent'; label=upcoming[0].title;
    detail=upcoming.map(u=>`${u.message}`).join('\n');
  } else if(stats.purchased>0){
    label='Đã ghi nhận bộ số hôm nay';
    detail=`${stats.purchased} bộ số đã ghi trong sổ của ${CVN.user.name} ngày ${today}`;
  } else {
    label='Lịch xổ hôm nay';
    detail=schedule.map(s=>`${s.label} · ${s.time}`).join(' • ')||'Không có đài theo lịch cố định hôm nay';
  }
  lamp.textContent=state==='win'?'🏆':(upcoming.length?'⏰':'🔔');
  if(recent.length) detail+=`\nGhi nhận gần đây: ${recent.join(' • ')}`;
  lamp.title=`${label}\n${detail}`;
  lamp.setAttribute('aria-label',lamp.title);
  lamp.setAttribute('aria-current',state);
  lamp.dataset.todayLabel=label;
  const notifications=getVisibleNotifications(_notifications||getNotifications());
  const unread=getUnreadNotifCount(notifications);
  lamp.classList.toggle('on',notifications.length>0||stats.purchased>0||stats.winners>0||upcoming.length>0||schedule.length>0);
  lamp.classList.toggle('win',stats.winners>0);
  lamp.classList.toggle('urgent',stats.winners===0&&upcoming.length>0);
  if(badge){
    if(unread>0){
      badge.textContent=unread>9?'9+':String(unread);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
}
Actions['open-ledger-from-lamp']=function(){
  if(!CVN.user.name||CVN.user.name==='guest') return;
  openHub('ledger');
};
function updateClock(forceLock=false){
  if(!_clockEls){
    _clockEls={
      lockOv:document.getElementById('lockOverlay'),
      rtT:document.getElementById('realtimeClockDisplay'),
      rtD:document.getElementById('realtimeDateDisplay'),
      hdT:document.getElementById('headerClockTimeDisplay'),
      hdD:document.getElementById('headerClockDateDisplay')
    };
  }
  const now=new Date(), vp=VNTime.parts(now);
  const t=`${vp.hh}:${vp.mi}:${vp.ss}`;
  const dayKey=`${vp.yyyy}${vp.mm}${vp.dd}`, minKey=`${dayKey}${vp.hh}${vp.mi}`;
  const isMobClock=window.innerWidth<=900;
  if(dayKey!==_lastClockDayKey||_clockEls._lastMob!==isMobClock){
    _lastClockDayKey=dayKey;
    _clockEls._lastMob=isMobClock;
    _lastClockDateStr=VNTime.longDateStr(now);
    if(_clockEls.hdD) _clockEls.hdD.textContent=isMobClock?`${vp.dd}/${vp.mm}/${vp.yyyy}`:_lastClockDateStr;
  }
  if(_clockEls.hdT) _clockEls.hdT.textContent=t;
  if(minKey!==_lastNotifMinKey){
    _lastNotifMinKey=minKey;
    recalcLocalNotifications('clock');
  }
  updateLiveNotifCountdown();
  if(forceLock||_clockEls.lockOv?.style.display==='flex'){
    if(_clockEls.rtT) _clockEls.rtT.textContent=t;
    if(_clockEls.rtD) _clockEls.rtD.textContent=_lastClockDateStr;
  }
}

/* ═══ 2.13 — FIREBASE INIT & AUTH ═══ */
function clearFirebaseWebStorage(includeAuthStore=false){
  const shouldRemove=k=>{
    if(!k||typeof k!=='string') return false;
    if(k.startsWith('firebase:previous_websocket_failure')||k.startsWith('firebase:host:')||k.startsWith('firebase:heartbeat:')) return true;
    if(includeAuthStore&&(k.startsWith('firebase:authUser:')||k.startsWith('firebase:redirectUser:')||k.startsWith('firebase:pendingRedirect:')||k.startsWith('firebase:'))) return true;
    return false;
  };
  [localStorage,sessionStorage].forEach(store=>{
    try{
      const toDel=[];
      for(let i=0;i<store.length;i++){ const k=store.key(i); if(shouldRemove(k)) toDel.push(k); }
      toDel.forEach(k=>{ try{ store.removeItem(k); }catch{} });
    }catch{}
  });
}
function deleteFirebaseAuthIndexedDb(timeoutMs=1000){
  return new Promise(resolve=>{
    if(typeof indexedDB==='undefined'||!indexedDB.deleteDatabase){ resolve(false); return; }
    let done=false;
    const finish=ok=>{ if(done) return; done=true; clearTimeout(t); resolve(ok); };
    const t=setTimeout(()=>finish(false),timeoutMs);
    try{
      const req=indexedDB.deleteDatabase('firebaseLocalStorageDb');
      req.onsuccess=()=>finish(true);
      req.onerror=()=>finish(false);
      req.onblocked=()=>finish(false);
    }catch{ finish(false); }
  });
}
async function clearFirebaseTransientState(opts={}){
  const includeAuth=!!opts.includeAuthStore;
  clearFirebaseWebStorage(includeAuth);
  if(includeAuth) await deleteFirebaseAuthIndexedDb(opts.timeoutMs||1000);
}
function stopAllDbListeners(){
  if(CVN._matrixSyncFallbackTimer){ clearTimeout(CVN._matrixSyncFallbackTimer); CVN._matrixSyncFallbackTimer=null; }
  ['_matrixSyncRef','_accessWatchRef','_adminUaRef','_adminAccRef','_adminLogRef','_adminAuditRef','_adminReqRef','_memberLogRef','_memberReqRef','_donateDeviceRef','_adminDonateReqRef','_adminDonateDevRef'].forEach(k=>{
    if(CVN[k]){ try{ CVN[k].off('value'); }catch{} CVN[k]=null; }
  });
}
function resetRtdbTransport(){
  clearFirebaseWebStorage(false);
  if(!CVN.db) return;
  try{ CVN.db.goOffline(); }catch{}
  try{ CVN.db.goOnline(); }catch{}
}
function ensureAuthPersistence(forceReset=false){
  if(!CVN.auth||!window.firebase?.auth?.Auth?.Persistence) return Promise.resolve(false);
  if(forceReset) CVN._persistencePromise=null;
  if(CVN._persistencePromise) return CVN._persistencePromise;
  const P=firebase.auth.Auth.Persistence;
  CVN._persistencePromise=(async()=>{
    for(const mode of [P.LOCAL,P.SESSION,P.NONE]){
      try{
        await Promise.race([
          CVN.auth.setPersistence(mode),
          new Promise((_,rej)=>setTimeout(()=>rej({ code:'auth/persistence-timeout' }),2500))
        ]);
        return mode;
      }catch(e){ console.warn('Persist fallback:',mode,e?.code||e?.message); }
    }
    return false;
  })();
  return CVN._persistencePromise;
}
function safeAuthSignOut(){
  if(!CVN.auth) return Promise.resolve();
  const p=Promise.race([
    CVN.auth.signOut().catch(()=>{}),
    new Promise(r=>setTimeout(r,2000))
  ]).finally(()=>{ if(CVN._pendingSignOutPromise===p) CVN._pendingSignOutPromise=null; });
  CVN._pendingSignOutPromise=p;
  return p;
}
function readOnceWithTimeout(ref,ms=12000){
  let timer=null;
  return Promise.race([
    ref.once('value'),
    new Promise((_,rej)=>{ timer=setTimeout(()=>rej({ code:'auth/rtdb-timeout', message:'Kết nối máy chủ quyền truy cập bị chậm hoặc nghẽn trên trình duyệt. Vui lòng thử lại.' }),ms); })
  ]).finally(()=>{ if(timer) clearTimeout(timer); });
}
async function fetchRtdbRestJson(dbPath,firebaseUser,timeoutMs=7000,forceRefresh=false){
  const base=(CVN.firebaseConfig?.databaseURL||'').replace(/\/+$/,'');
  if(!base||!firebaseUser) throw { code:'auth/rtdb-timeout', message:'Thiếu cấu hình kết nối dữ liệu.' };
  const token=await Promise.race([
    firebaseUser.getIdToken(!!forceRefresh),
    new Promise((_,rej)=>setTimeout(()=>rej({ code:'auth/rtdb-timeout', message:'Hết thời gian lấy mã phiên.' }),Math.min(4500,timeoutMs)))
  ]);
  const cleanPath=String(dbPath||'').replace(/^\/+|\/+$/g,'');
  const url=`${base}/${cleanPath}.json?auth=${encodeURIComponent(token)}`;
  const ctrl=typeof AbortController!=='undefined'?new AbortController():null;
  const timer=setTimeout(()=>{ try{ ctrl?.abort(); }catch{} },timeoutMs);
  try{
    const resp=await fetch(url,{ cache:'no-store', signal:ctrl?ctrl.signal:undefined });
    if(!resp.ok){
      if(resp.status===401||resp.status===403){
        if(!forceRefresh) return await fetchRtdbRestJson(dbPath,firebaseUser,timeoutMs,true);
        throw { code:'auth/no-meta', message:'Tài khoản chưa được kích hoạt quyền truy cập.' };
      }
      throw { code:'auth/rtdb-timeout', message:'Lỗi máy chủ HTTP '+resp.status };
    }
    return await resp.json();
  }catch(err){
    if(err?.name==='AbortError') throw { code:'auth/rtdb-timeout', message:'Kết nối kiểm tra quyền bị hết thời gian chờ.' };
    if(err?.code) throw err;
    throw { code:navigator.onLine?'auth/rtdb-timeout':'auth/network-request-failed', message:err?.message||'Lỗi kết nối.' };
  }finally{ clearTimeout(timer); }
}
async function readUserAccess(uid,firebaseUser,totalMs=12000){
  try{ CVN.db.goOnline(); }catch{}
  let settled=false;
  const rtdbPromise=(async()=>{
    const snap=await readOnceWithTimeout(CVN.db.ref('user_access/'+uid),totalMs);
    return { source:'rtdb', val:snap.val() };
  })();
  const restPromise=(async()=>{
    await new Promise(r=>setTimeout(r,450));
    if(settled) throw new Error('already_settled');
    const val=await fetchRtdbRestJson('user_access/'+uid,firebaseUser,Math.max(4000,totalMs-450));
    return { source:'rest', val };
  })();
  try{
    const res=await Promise.any([rtdbPromise,restPromise]);
    settled=true;
    return res.val;
  }catch(aggErr){
    settled=true;
    const errs=aggErr?.errors||[aggErr];
    const permErr=errs.find(e=>e?.code==='auth/no-meta');
    if(permErr) throw permErr;
    const netErr=errs.find(e=>e?.code==='auth/network-request-failed');
    if(netErr||!navigator.onLine) throw { code:'auth/network-request-failed' };
    throw { code:'auth/rtdb-timeout' };
  }
}
function initFirebase(){
  if(!window.firebase) return false;
  try{
    CVN.app=firebase.apps.find(a=>a.name==='[DEFAULT]')||firebase.initializeApp(CVN.firebaseConfig);
    CVN.auth=firebase.auth(); CVN.db=firebase.database();
    ensureAuthPersistence();
    return true;
  }catch(err){ console.error(err); Utils.toast('Lỗi khởi tạo Firebase: '+err.message,'error',8000); return false; }
}
const toAuthEmail=u=>u.toLowerCase().trim()+'@cvn.local';
const fromAuthEmail=e=>(e||'').split('@')[0];
async function verifyCurrentPassword(password){
  const u=CVN.auth.currentUser;
  if(!u) return { success:false, error:'Chưa đăng nhập.' };
  if(!password) return { success:false, error:'Chưa nhập mật khẩu.' };
  try{
    await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email,password));
    return { success:true };
  }catch(err){
    if(err.code==='auth/wrong-password'||err.code==='auth/invalid-credential') return { success:false, error:'Mật khẩu không đúng.' };
    if(err.code==='auth/network-request-failed') return { success:false, error:'Cần kết nối mạng để xác thực mở khóa. Kiểm tra mạng rồi thử lại.' };
    if(err.code==='auth/too-many-requests') return { success:false, error:'Quá nhiều lần thử. Vui lòng đợi vài phút.' };
    return { success:false, error:err.message||'Lỗi xác thực.' };
  }
}
function getLoginAttempts(u){ try{ return JSON.parse(localStorage.getItem(CVN.LOGIN_KEY_PREFIX+u.toLowerCase())) || { count:0, until:0 }; }catch{ return { count:0, until:0 }; } }
function setLoginAttempts(u,d){ try{ localStorage.setItem(CVN.LOGIN_KEY_PREFIX+u.toLowerCase(),JSON.stringify(d)); }catch{} }
function clearLoginAttempts(u){ try{ localStorage.removeItem(CVN.LOGIN_KEY_PREFIX+u.toLowerCase()); }catch{} }
function getLockRemaining(u){ const d=getLoginAttempts(u); return Math.max(0,Math.ceil((d.until-Date.now())/1000)); }
function recordLoginFailure(u){ const d=getLoginAttempts(u); d.total=(d.total||0)+1; d.count=(d.count||0)+1; if(d.count>=CVN.LOGIN_MAX_ATTEMPTS){ const level=Math.max(1,Math.floor(d.total/CVN.LOGIN_MAX_ATTEMPTS)); d.until=Date.now()+Math.min(900000,CVN.LOGIN_LOCK_MS*Math.pow(2,level-1)); d.count=0; } setLoginAttempts(u,d); }

function setCleanBootFlag(on){
  try{ if(on) sessionStorage.setItem('cvn_clean_boot','1'); else sessionStorage.removeItem('cvn_clean_boot'); }catch{}
}
function hasCleanBootFlag(){
  try{ return sessionStorage.getItem('cvn_clean_boot')==='1'; }catch{ return false; }
}
function signInWithTimeout(email,password,timeoutMs=15000){
  let timer=null;
  return Promise.race([
    CVN.auth.signInWithEmailAndPassword(email,password),
    new Promise((_,rej)=>{ timer=setTimeout(()=>rej({ code:'auth/signin-timeout', message:'Xác thực đăng nhập bị hết thời gian chờ. Vui lòng thử lại.' }),timeoutMs); })
  ]).finally(()=>{ if(timer) clearTimeout(timer); });
}

Actions['reset-browser-session']=async function(){
  const btn=document.getElementById('loginResetSessionBtn'), errEl=document.getElementById('loginError');
  if(btn){ btn.disabled=true; btn.textContent='⏳ ĐANG DỌN PHIÊN...'; }
  try{
    if(CVN._initPromise) await Promise.race([CVN._initPromise,new Promise(r=>setTimeout(r,1000))]);
    if(_idleTimer) clearTimeout(_idleTimer);
    stopAllDbListeners();
    try{ CVN.db?.goOffline(); }catch{}
    clearLastActive(); setSessionFlag('cvn_explicit_logout',false); setSessionFlag('cvn_session_locked',false);
    clearLockedIdentity();
    if(CVN.user&&CVN.user.uid) clearSessionCache(CVN.user.uid);
    await safeAuthSignOut();
    clearFirebaseWebStorage(true);
    setCleanBootFlag(false);
    await deleteFirebaseAuthIndexedDb(800);
    try{
      if('serviceWorker' in navigator){
        const regs=await Promise.race([navigator.serviceWorker.getRegistrations(),new Promise(r=>setTimeout(()=>r([]),1000))]);
        regs.forEach(r=>{ try{ r.update(); }catch{} });
      }
    }catch{}
    CVN._persistencePromise=null;
    await Promise.race([ensureAuthPersistence(true),new Promise(r=>setTimeout(r,1500))]);
    resetRtdbTransport();
    if(errEl) errEl.style.display='none';
    Utils.toast('Đã dọn bộ nhớ phiên cũ (giữ nguyên Sổ lưu & Cấu hình). Hãy đăng nhập lại!','success',4000);
  }finally{
    if(btn){ btn.disabled=false; btn.textContent='🧹 Dọn phiên cũ / Kết nối lại'; }
  }
};

Actions['login']=async function(){
  if(CVN._loginInProgress) return;
  const userEl=document.getElementById('loginUser'), passEl=document.getElementById('loginPass'),
        btn=document.getElementById('loginBtn'), errEl=document.getElementById('loginError');
  const username=(userEl.value||'').trim().toLowerCase(), password=(passEl.value||'').trim();
  errEl.style.display='none';
  if(!username||!password){ errEl.textContent='Vui lòng nhập đầy đủ Tên và Mật khẩu.'; errEl.style.display='block'; return; }
  if(!/^[a-z0-9_]{3,32}$/.test(username)){ errEl.textContent='Tên chỉ gồm a-z, 0-9, _ (3-32 ký tự).'; errEl.style.display='block'; return; }
  const remain=getLockRemaining(username);
  if(remain>0){ errEl.textContent=`Bị khóa tạm. Vui lòng đợi ${remain}s.`; errEl.style.display='block'; return; }
  btn.disabled=true; btn.textContent='ĐANG XÁC THỰC...'; CVN._loginInProgress=true;
  if(CVN._initPromise) await Promise.race([CVN._initPromise,new Promise(r=>setTimeout(r,1000))]);
  if((!CVN.auth||!CVN.db)&&!initFirebase()){ btn.disabled=false; btn.textContent='ĐĂNG NHẬP'; CVN._loginInProgress=false; errEl.textContent='Chưa khởi tạo được kết nối Firebase. Hãy tải lại trang.'; errEl.style.display='block'; return; }
  const opSeq=(CVN._authOpSeq=(CVN._authOpSeq||0)+1);
  let signedInCred=null;
  try{
    stopAllDbListeners();
    try{ CVN.db?.goOnline(); }catch{}
    if(CVN._pendingSignOutPromise) await Promise.race([CVN._pendingSignOutPromise,new Promise(r=>setTimeout(r,800))]);
    const email=toAuthEmail(username);
    if(CVN.auth.currentUser&&CVN.auth.currentUser.email!==email) await safeAuthSignOut();
    await Promise.race([ensureAuthPersistence(),new Promise(r=>setTimeout(r,800))]);
    try{
      signedInCred=await signInWithTimeout(email,password,15000);
    }catch(authErr){
      if(['auth/web-storage-unsupported','auth/internal-error','auth/signin-timeout'].includes(authErr?.code)&&window.firebase?.auth?.Auth?.Persistence){
        clearFirebaseWebStorage(true);
        CVN._persistencePromise=null;
        const P=firebase.auth.Auth.Persistence;
        try{ await Promise.race([CVN.auth.setPersistence(P.SESSION),new Promise(r=>setTimeout(r,1200))]); }catch{
          try{ await Promise.race([CVN.auth.setPersistence(P.NONE),new Promise(r=>setTimeout(r,1000))]); }catch{}
        }
        signedInCred=await signInWithTimeout(email,password,12000);
      } else throw authErr;
    }
    if(opSeq!==CVN._authOpSeq) return;
    const access=await readUserAccess(signedInCred.user.uid,signedInCred.user,12000);
    if(opSeq!==CVN._authOpSeq) return;
    if(!access){ await safeAuthSignOut(); throw { code:'auth/no-meta', message:'Tài khoản chưa được kích hoạt quyền trong user_access.' }; }
    if(access.status==='locked'){ await safeAuthSignOut(); throw { code:'auth/locked', message:'Tài khoản này đã bị khóa.' }; }
    const realName=access.username||access.user||username;
    clearLoginAttempts(username); await onLoginSuccess(realName,access.role||'member',signedInCred.user);
  }catch(err){
    if(signedInCred&&!CVN.user.uid) await safeAuthSignOut();
    if(err?.code==='auth/rtdb-timeout') resetRtdbTransport();
    if(['auth/user-not-found','auth/wrong-password','auth/invalid-credential','auth/invalid-login-credentials','auth/invalid-email'].includes(err.code)) recordLoginFailure(username);
    errEl.textContent={ 'auth/user-not-found':'Tài khoản không tồn tại.', 'auth/wrong-password':'Mật khẩu không đúng.', 'auth/invalid-credential':'Tên đăng nhập hoặc mật khẩu không đúng.', 'auth/invalid-login-credentials':'Tên đăng nhập hoặc mật khẩu không đúng.', 'auth/invalid-email':'Tên đăng nhập không hợp lệ.', 'auth/too-many-requests':'Quá nhiều yêu cầu. Thử lại sau.', 'auth/network-request-failed':'Lỗi mạng. Kiểm tra kết nối rồi thử lại.', 'auth/signin-timeout':'Xác thực bị nghẽn hoặc hết thời gian chờ. Hãy bấm "🧹 Dọn phiên cũ / Kết nối lại" rồi thử lại.', 'auth/rtdb-timeout':'Kết nối kiểm tra quyền bị nghẽn/chậm. Hãy bấm "🧹 Dọn phiên cũ / Kết nối lại" bên dưới rồi đăng nhập lại.', 'auth/web-storage-unsupported':'Trình duyệt đang chặn bộ nhớ phiên. Hãy bấm "🧹 Dọn phiên cũ / Kết nối lại" rồi thử lại.', 'auth/operation-not-allowed':'Phương thức đăng nhập Email/Password chưa được bật trên Firebase Authentication.', 'auth/no-meta':'Đăng nhập được nhưng tài khoản chưa có quyền trong hệ thống.', 'auth/locked':'Tài khoản này đã bị khóa.' }[err.code]||err.message||'Đăng nhập thất bại.';
    errEl.style.display='block';
  }finally{ btn.disabled=false; btn.textContent='ĐĂNG NHẬP'; CVN._loginInProgress=false; }
};
function initSessionServices(){
  try{ CVN.db?.goOnline(); }catch{}
  setResultDrawerOpen(false);
  startSyncingDatabase();
  startUserAccessWatcher();
  if(typeof startDonateWatcher==='function') startDonateWatcher();
  if(typeof loadAdminPanels==='function'&&(CVN.user.role==='admin'||CVN.user.role==='superadmin')) loadAdminPanels();
  if(typeof loadMemberLogs==='function'&&CVN.user.role==='member') loadMemberLogs();
  if(typeof loadMemberChangeRequests==='function'&&CVN.user.role==='member'&&CVN.user.name!=='xemchung') loadMemberChangeRequests();
  resetIdleTimer(true);
  CVN._reconcileDone=false;
  if(typeof recalcLocalNotifications==='function') recalcLocalNotifications('login'); else refreshDrawLamp();
  if(typeof syncDonateUI==='function') syncDonateUI();
}
async function onLoginSuccess(username,role,firebaseUser,opts={}){
  const restored=!!opts.restored;
  CVN.user={ name:username, role, uid:firebaseUser.uid, email:firebaseUser.email };
  setSessionFlag('cvn_explicit_logout',false); setSessionFlag('cvn_session_locked',false); setCleanBootFlag(false);
  if(typeof Hub!=='undefined') Hub._syncedGame='';
  if(typeof Ledger!=='undefined'&&Ledger._evalCache) Ledger._evalCache.clear();
  const loginOv=document.getElementById('loginOverlay');
  if(loginOv) loginOv.style.display='none';
  const lockOv=document.getElementById('lockOverlay');
  if(lockOv) lockOv.style.display='none';
  const hb=document.getElementById('headerButtonsGroup');
  if(hb) hb.style.display='flex';
  const passEl=document.getElementById('loginPass');
  if(passEl) passEl.value='';
  setLoginRestoreHint(false);
  applyRoleUI(role,username);
  CVN._sessionLogPromise = opts.deferLog ? Promise.resolve() : (restored ? resumeSessionLog() : startSessionLog());
  initSessionServices();
  if(typeof handlePostLoginVersionNotice==='function') handlePostLoginVersionNotice();
  if(!restored) Utils.toast(`Xin chào ${username}!`,'success',2500);
}
function stopUserAccessWatcher(){
  if(CVN._accessWatchRef){ CVN._accessWatchRef.off('value'); CVN._accessWatchRef=null; }
}
function startUserAccessWatcher(){
  stopUserAccessWatcher();
  if(!CVN.db||!CVN.user.uid) return;
  const ref=CVN.db.ref('user_access/'+CVN.user.uid);
  CVN._accessWatchRef=ref;
  ref.on('value',async snap=>{
    const val=snap.val();
    if(!val||val.status==='locked'){
      stopAllDbListeners();
      clearLastActive(); setSessionFlag('cvn_explicit_logout',true); setSessionFlag('cvn_session_locked',false);
      clearLockedIdentity();
      if(CVN.user.uid) clearSessionCache(CVN.user.uid);
      if(_idleTimer) clearTimeout(_idleTimer);
      CVN.user.name=''; CVN.user.role='guest';
      Utils.toast(!val?'Tài khoản đã bị thu hồi quyền truy cập.':'Tài khoản của bạn vừa bị khóa.','error',5000);
      try{ CVN.db?.goOffline(); }catch{}
      await safeAuthSignOut();
      await clearFirebaseTransientState({ includeAuthStore:true, timeoutMs:800 });
      setTimeout(()=>location.reload(),1400);
      return;
    }
    if(val.role&&val.role!==CVN.user.role){
      CVN.user.role=val.role;
      const uName=val.username||CVN.user.name;
      CVN.user.name=uName;
      CVN.sessionKey=null;
      applyRoleUI(val.role,uName);
      CVN._sessionLogPromise=startSessionLog();
      if(val.role==='member'&&CVN.currentView==='admin'&&typeof switchView==='function') switchView('matrix');
      if((val.role==='admin'||val.role==='superadmin')&&typeof loadAdminPanels==='function') loadAdminPanels();
      else if(val.role==='member'){
        if(typeof loadMemberLogs==='function') loadMemberLogs();
        if(typeof loadMemberChangeRequests==='function'&&uName!=='xemchung') loadMemberChangeRequests();
      }
      Utils.toast(`Quyền tài khoản đã được cập nhật: ${val.role}`,'info',3500);
    }
  });
}
function applyRoleUI(role,username){
  const els={
    exportCodeBtn:document.getElementById('btnExportCode'),
    adminDeleteBtn:document.getElementById('adminDeleteBtn'),
    adminUpdateBox:document.getElementById('adminUpdateBoard'),
    viewAdminBtn:document.getElementById('viewAdminBtn'),
    adminWrapper:document.getElementById('adminLayoutWrapper'),
    memberWrapper:document.getElementById('memberLayoutWrapper'),
    sharedPwdBox:document.getElementById('sharedPwdBoxWrapper'),
    clearLogsBtn:document.getElementById('btnClearAllLogs'),
    headerTitle:document.getElementById('headerTitle'),
    selfTitle:document.getElementById('selfProfileTitle'),
    btnDirect:document.getElementById('btnDirectChangeProfile'),
    btnReq:document.getElementById('btnRequestChangeProfile'),
    reqNewUserWrap:document.getElementById('reqNewUserWrap'),
    newAccRole:document.getElementById('newAccRole'),
    memberReqBox:document.getElementById('memberChangeRequestsBox')
  };
  if(els.exportCodeBtn) els.exportCodeBtn.classList.toggle('hidden',role!=='superadmin');
  if(els.viewAdminBtn) els.viewAdminBtn.classList.remove('hidden');
  const mobAdminBtn=document.getElementById('mobAdminBtn');
  if(mobAdminBtn){
    mobAdminBtn.classList.remove('hidden');
    mobAdminBtn.textContent=(role==='superadmin'||role==='admin')?'🛡️ Quản trị':'📋 Tài khoản';
  }
  if(els.newAccRole){
    const adminOpt=els.newAccRole.querySelector('option[value="admin"]');
    if(adminOpt) adminOpt.disabled=(role!=='superadmin');
    if(role!=='superadmin') els.newAccRole.value='member';
  }
  const donateOn=typeof isDonateEnabled==='function'?isDonateEnabled():true;
  if(role==='superadmin'){
    if(els.adminDeleteBtn) els.adminDeleteBtn.classList.remove('hidden');
    if(els.adminUpdateBox) els.adminUpdateBox.classList.remove('hidden');
    if(els.viewAdminBtn) els.viewAdminBtn.textContent='🛡️ QUẢN TRỊ';
    if(els.adminWrapper) els.adminWrapper.classList.remove('hidden');
    if(els.memberWrapper) els.memberWrapper.classList.add('hidden');
    if(els.headerTitle) els.headerTitle.textContent=`Xin chào: ${username}`;
    if(els.clearLogsBtn) els.clearLogsBtn.classList.remove('hidden');
    if(els.sharedPwdBox) els.sharedPwdBox.classList.remove('hidden');
    if(els.selfTitle) els.selfTitle.textContent='🔐 Tự đổi Tên / Mật khẩu Superadmin (Cập nhật trực tiếp)';
    if(els.reqNewUserWrap) els.reqNewUserWrap.classList.remove('hidden');
    if(els.btnDirect){ els.btnDirect.classList.remove('hidden'); els.btnDirect.textContent='⚡ CẬP NHẬT TÀI KHOẢN'; }
    if(els.btnReq) els.btnReq.classList.add('hidden');
    const donateBox=document.getElementById('adminDonateBox');
    if(donateBox) donateBox.classList.toggle('hidden',!donateOn);
    const donateQuickBar=document.getElementById('adminDonateQuickBar');
    if(donateQuickBar) donateQuickBar.classList.toggle('hidden',!(donateOn&&role==='superadmin'));
    if(donateOn&&typeof renderAdminDonatePanel==='function') renderAdminDonatePanel();
    return;
  }
  if(role==='admin'){
    if(els.adminDeleteBtn) els.adminDeleteBtn.classList.add('hidden');
    if(els.adminUpdateBox) els.adminUpdateBox.classList.remove('hidden');
    if(els.viewAdminBtn) els.viewAdminBtn.textContent='🛡️ QUẢN TRỊ';
    if(els.adminWrapper) els.adminWrapper.classList.remove('hidden');
    if(els.memberWrapper) els.memberWrapper.classList.add('hidden');
    if(els.headerTitle) els.headerTitle.textContent=`Xin chào: ${username}`;
    if(els.clearLogsBtn) els.clearLogsBtn.classList.add('hidden');
    if(els.sharedPwdBox) els.sharedPwdBox.classList.remove('hidden');
    if(els.selfTitle) els.selfTitle.textContent='🔐 Tự đổi Tên & Mật khẩu Admin (Trực tiếp)';
    if(els.reqNewUserWrap) els.reqNewUserWrap.classList.remove('hidden');
    if(els.btnDirect){ els.btnDirect.classList.remove('hidden'); els.btnDirect.textContent='⚡ ĐỔI TÊN & MẬT KHẨU'; }
    if(els.btnReq) els.btnReq.classList.add('hidden');
    const donateBox=document.getElementById('adminDonateBox');
    if(donateBox) donateBox.classList.add('hidden');
    const donateQuickBar=document.getElementById('adminDonateQuickBar');
    if(donateQuickBar) donateQuickBar.classList.add('hidden');
    return;
  }
  if(els.adminDeleteBtn) els.adminDeleteBtn.classList.add('hidden');
  if(els.adminUpdateBox) els.adminUpdateBox.classList.add('hidden');
  if(els.adminWrapper) els.adminWrapper.classList.add('hidden');
  if(els.memberWrapper) els.memberWrapper.classList.remove('hidden');
  if(username==='xemchung'){
    if(els.viewAdminBtn) els.viewAdminBtn.textContent='📋 LỊCH SỬ CỦA BẠN';
    if(els.sharedPwdBox) els.sharedPwdBox.classList.add('hidden');
    if(els.memberReqBox) els.memberReqBox.classList.add('hidden');
    if(els.headerTitle) els.headerTitle.textContent=`Xin chào: ${username}`;
  } else {
    if(els.viewAdminBtn) els.viewAdminBtn.textContent='📋 LỊCH SỬ & TÀI KHOẢN';
    if(els.sharedPwdBox) els.sharedPwdBox.classList.remove('hidden');
    if(els.memberReqBox) els.memberReqBox.classList.remove('hidden');
    if(els.selfTitle) els.selfTitle.textContent='🔐 Tự đổi Mật khẩu · Gửi yêu cầu đổi TÊN (Admin / Superadmin duyệt)';
    if(els.reqNewUserWrap) els.reqNewUserWrap.classList.remove('hidden');
    if(els.btnDirect){ els.btnDirect.classList.remove('hidden'); els.btnDirect.textContent='🔑 ĐỔI MẬT KHẨU NHANH'; }
    if(els.btnReq){ els.btnReq.classList.remove('hidden'); els.btnReq.textContent='📨 GỬI YÊU CẦU ĐỔI TÊN'; }
    if(els.headerTitle) els.headerTitle.textContent=`Xin chào: ${username}`;
  }
}
const sessionCacheKey=uid=>'cvn_last_session_'+(uid||'');
function clearSessionCache(uid){ try{ localStorage.removeItem(sessionCacheKey(uid)); }catch{} }
function readSessionCache(uid){ try{ const d=JSON.parse(localStorage.getItem(sessionCacheKey(uid))||'null'); return d&&d.key?d:null; }catch{ return null; } }
function writeSessionCache(uid,key){ try{ localStorage.setItem(sessionCacheKey(uid),JSON.stringify({ key, at:Date.now() })); }catch{} }
async function startSessionLog(){
  const timeStr=VNTime.dateTimeStr();
  const roleVN=CVN.user.role==='superadmin'?'Superadmin':CVN.user.role==='admin'?'Admin thường':'Thành viên';
  CVN.predictionCount=0; CVN.cachedLogSnapshot='Chưa kích hoạt Phân tích';
  try{
    const ref=CVN.db.ref('login_history').push();
    CVN.sessionKey=ref.key; CVN.viewingSessionKey=ref.key;
    await Promise.race([
      ref.set({ username:CVN.user.name, role:roleVN, time:timeStr, snapshot:'Chưa kích hoạt Phân tích', uid:CVN.user.uid, lvl:roleLevel() }),
      new Promise((_,rej)=>setTimeout(()=>rej(new Error('session_log_timeout')),3500))
    ]);
    writeSessionCache(CVN.user.uid,ref.key);
  }catch(err){ console.warn(err.message); }
}
/* F5/khôi phục phiên: KHÔNG tạo dòng nhật ký mới, dùng tiếp phiên gần nhất để giữ nhật ký phân tích */
async function resumeSessionLog(){
  CVN.predictionCount=0; CVN.cachedLogSnapshot='Chưa kích hoạt Phân tích';
  CVN.sessionKey=null; CVN.viewingSessionKey=null;
  if(!CVN.db||!CVN.user.uid) return;
  const timeout=ms=>new Promise(r=>setTimeout(()=>r(null),ms));
  try{
    let key=readSessionCache(CVN.user.uid)?.key||null;
    if(!key){
      const snap=await Promise.race([
        CVN.db.ref('login_history').orderByChild('username').equalTo(CVN.user.name).limitToLast(1).once('value'),
        timeout(4000)
      ]);
      if(snap) snap.forEach(c=>{ key=c.key; });
    }
    if(!key) return;
    const cur=await Promise.race([CVN.db.ref('login_history/'+key).once('value'),timeout(3500)]);
    /* cur=null: chưa kết luận được (mất mạng/bị khóa nên DB offline) → GIỮ cache để lần khôi phục sau dùng tiếp */
    if(!cur) return;
    const val=cur.val();
    if(!val||val.uid!==CVN.user.uid){ clearSessionCache(CVN.user.uid); return; }
    CVN.sessionKey=key; CVN.viewingSessionKey=key;
    const text=String(val.snapshot||'');
    CVN.cachedLogSnapshot=text||'Chưa kích hoạt Phân tích';
    let max=0; (text.match(/\[Lần\s+(\d+)/g)||[]).forEach(s=>{ const n=parseInt(s.replace(/\D+/g,''),10)||0; if(n>max) max=n; });
    CVN.predictionCount=max;
    writeSessionCache(CVN.user.uid,key);
  }catch(err){ console.warn('Không khôi phục được nhật ký phiên:',err?.message||err); }
}
Actions['lock-session']=function(){
  if(!CVN.user||!CVN.user.name) return;
  setSessionFlag('cvn_session_locked',true);
  saveLockedIdentity();
  document.getElementById('lockOverlay').style.display='flex';
  updateClock(true);
  document.getElementById('lockTitleText').innerHTML=`Xin chào [ ${escapeHtml(CVN.user.name)} ],<br>Phiên làm việc đang khóa`;
  document.getElementById('lockPassInput').value=''; document.getElementById('lockError').style.display='none';
  if(_idleTimer) clearTimeout(_idleTimer);
  try{ CVN.db?.goOffline(); }catch{}
  setTimeout(()=>document.getElementById('lockPassInput').focus(),100);
};
Actions['unlock']=async function(){
  const passEl=document.getElementById('lockPassInput'), errEl=document.getElementById('lockError');
  const pass=passEl.value.trim(); errEl.style.display='none'; if(!pass) return;
  const lockKey='lock_'+(CVN.user.name||'user');
  const remain=getLockRemaining(lockKey);
  if(remain>0){ errEl.textContent=`Nhập sai nhiều lần. Vui lòng đợi ${remain}s hoặc đăng nhập lại.`; errEl.style.display='block'; return; }
  const r=await verifyCurrentPassword(pass);
  if(r.success){
    clearLoginAttempts(lockKey);
    clearLockedIdentity();
    setSessionFlag('cvn_session_locked',false);
    document.getElementById('lockOverlay').style.display='none'; passEl.value='';
    try{ CVN.db?.goOnline(); }catch{}
    if(typeof initSessionServices==='function'&&!CVN._accessWatchRef) initSessionServices();
    if(!CVN.sessionKey&&CVN.user.uid) CVN._sessionLogPromise=resumeSessionLog();
    resetIdleTimer(true);
    Utils.toast('Đã mở khóa','success',2000);
  } else {
    recordLoginFailure(lockKey);
    const att=getLoginAttempts(lockKey);
    if((att.total||0)>=6){
      clearLoginAttempts(lockKey);
      Utils.toast('Mở khóa sai quá nhiều lần. Hệ thống yêu cầu đăng nhập lại để bảo mật.','error',5000);
      await Actions['switch-account']();
      return;
    }
    const remAfter=getLockRemaining(lockKey);
    errEl.textContent=remAfter>0?`${r.error||'Mật khẩu không đúng.'} Tạm khóa ${remAfter}s.`:(r.error||'Mật khẩu không đúng.');
    errEl.style.display='block'; passEl.select();
  }
};
Actions['logout']=async function(){
  if(!confirm('Đăng xuất khỏi hệ thống?')) return;
  if(_idleTimer) clearTimeout(_idleTimer);
  stopAllDbListeners(); clearLastActive(); setSessionFlag('cvn_explicit_logout',true); setSessionFlag('cvn_session_locked',false);
  clearLockedIdentity();
  if(CVN.user&&CVN.user.uid) clearSessionCache(CVN.user.uid);
  await safeAuthSignOut();
  clearFirebaseWebStorage(true);
  location.reload();
};
Actions['switch-account']=async function(){
  if(_idleTimer) clearTimeout(_idleTimer);
  stopAllDbListeners(); clearLastActive(); setSessionFlag('cvn_explicit_logout',true); setSessionFlag('cvn_session_locked',false);
  clearLockedIdentity();
  if(CVN.user&&CVN.user.uid) clearSessionCache(CVN.user.uid);
  await safeAuthSignOut();
  clearFirebaseWebStorage(true);
  location.reload();
};
Actions['toggle-login-pass']=function(el){
  const inp=el?.parentElement?.querySelector('input');
  if(!inp) return;
  const show=inp.type==='password';
  inp.type=show?'text':'password';
  el.textContent=show?'🙈':'👁️';
};
async function hardSignOutAndClear(keepLogoutFlag=false){
  if(CVN.user&&CVN.user.uid) clearSessionCache(CVN.user.uid);
  setLoginRestoreHint(false);
  stopAllDbListeners();
  if(_idleTimer) clearTimeout(_idleTimer);
  clearLastActive(); clearLockedIdentity();
  setSessionFlag('cvn_session_locked',false);
  if(!keepLogoutFlag) setSessionFlag('cvn_explicit_logout',false);
  CVN.user.name=''; CVN.user.role='guest'; CVN.user.uid=null; CVN.user.email='';
  CVN.sessionKey=null; CVN.viewingSessionKey=null;
  CVN.cachedLogSnapshot='Chưa kích hoạt Phân tích'; CVN.predictionCount=0;
  const lk=document.getElementById('lockOverlay'); if(lk) lk.style.display='none';
  const ov=document.getElementById('loginOverlay'); if(ov) ov.style.display='flex';
  const hb=document.getElementById('headerButtonsGroup'); if(hb) hb.style.display='none';
  try{ CVN.db?.goOffline(); }catch{}
  await safeAuthSignOut();
  /* Không xoá IndexedDB khi vẫn còn phiên SDK đang dùng (dễ xoá nhầm phiên đăng nhập kế tiếp);
     cờ cvn_explicit_logout chặn tự đăng nhập lại kể cả khi bộ nhớ Auth còn sót. */
  if(CVN.auth&&CVN.auth.currentUser) clearFirebaseWebStorage(true);
}
function setLoginRestoreHint(on){
  const el=document.getElementById('loginRestoreHint');
  if(el) el.classList.toggle('hidden',!on);
}
function startAuthObserver(){
  CVN.auth.onAuthStateChanged(async user=>{
    const opSeq=CVN._authOpSeq||0;
    if(!user){
      setLoginRestoreHint(false);
      const loginVis=document.getElementById('loginOverlay')?.style.display!=='none';
      const lockVis=document.getElementById('lockOverlay')?.style.display==='flex';
      if(!loginVis&&CVN.user.name&&!lockVis){
        stopAllDbListeners(); clearLastActive(); setSessionFlag('cvn_session_locked',false);
        Utils.toast('Phiên đăng nhập hết hạn.','warning',5000); setTimeout(()=>location.reload(),2000);
      }
      return;
    }
    if(CVN._loginInProgress) return;
    const loginOv=document.getElementById('loginOverlay');
    if(!loginOv||loginOv.style.display==='none') return;
    if(getSessionFlag('cvn_explicit_logout')){ await hardSignOutAndClear(true); return; }
    setLoginRestoreHint(true);
    const locked=getSessionFlag('cvn_session_locked');
    const lastActive=readLastActive();
    const idleExpired=!!lastActive&&Date.now()-parseInt(lastActive,10)>IDLE_TIMEOUT_MS;
    if(locked&&idleExpired){
      setSessionFlag('cvn_explicit_logout',true);
      await hardSignOutAndClear(true);
      Utils.toast('Phiên làm việc đã hết hạn do không hoạt động quá 60 phút. Vui lòng đăng nhập lại.','warning',6000);
      return;
    }
    if(locked){
      try{
        const access=await readUserAccess(user.uid,user,12000);
        if(CVN._loginInProgress||opSeq!==(CVN._authOpSeq||0)) return;
        if(!access||access.status==='locked'){
          setSessionFlag('cvn_explicit_logout',true); await hardSignOutAndClear(true);
          Utils.toast(access?'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị.':'Không tìm thấy quyền truy cập của tài khoản. Vui lòng đăng nhập lại.','warning',5000);
          return;
        }
        const username=access.username||access.user||fromAuthEmail(user.email);
        await onLoginSuccess(username,access.role||'member',user,{restored:true,deferLog:true});
        Actions['lock-session']();
        Utils.toast('Phiên làm việc đang khóa. Nhập mật khẩu để mở khóa.','info',3000);
      }catch(err){
        const cached=readLockedIdentity();
        if(cached&&cached.uid===user.uid&&cached.name){
          CVN.user={ name:cached.name, role:cached.role||'member', uid:user.uid, email:user.email };
          setLoginRestoreHint(false);
          const ov=document.getElementById('loginOverlay'); if(ov) ov.style.display='none';
          const hb=document.getElementById('headerButtonsGroup'); if(hb) hb.style.display='flex';
          applyRoleUI(CVN.user.role,CVN.user.name);
          Actions['lock-session']();
        } else {
          setSessionFlag('cvn_explicit_logout',true);
          await hardSignOutAndClear(true);
          Utils.toast('Không xác nhận được quyền truy cập. Vui lòng đăng nhập lại.','warning',5000);
        }
      }
      return;
    }
    if(idleExpired){
      setSessionFlag('cvn_explicit_logout',true);
      await hardSignOutAndClear(true);
      Utils.toast('Phiên làm việc đã hết hạn do không hoạt động quá 60 phút. Vui lòng đăng nhập lại.','warning',6000);
      return;
    }
    try{
      const access=await readUserAccess(user.uid,user,12000);
      if(CVN._loginInProgress||opSeq!==(CVN._authOpSeq||0)) return;
      if(!access||access.status==='locked'){
        setSessionFlag('cvn_explicit_logout',true); await hardSignOutAndClear(true);
        Utils.toast(access?'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị.':'Không tìm thấy quyền truy cập của tài khoản. Vui lòng đăng nhập lại.','warning',5000);
        return;
      }
      const username=access.username||access.user||fromAuthEmail(user.email);
      await onLoginSuccess(username,access.role||'member',user,{restored:true});
    }catch(err){ console.warn('Restore fail:',err?.message||err); setLoginRestoreHint(false); }
  });
  /* Chốt an toàn: nếu Firebase không bao giờ trả trạng thái đăng nhập, không để dòng nhắc bị kẹt */
  setTimeout(()=>setLoginRestoreHint(false),15000);
  window.addEventListener('storage',e=>{
    if(!e.key) return;
    if(e.key==='cvn_explicit_logout'&&e.newValue==='1'&&CVN.user&&CVN.user.name){ location.reload(); return; }
    if(e.key==='cvn_session_locked'){
      const lock=document.getElementById('lockOverlay');
      if(e.newValue==='1'&&CVN.user&&CVN.user.name&&lock&&lock.style.display!=='flex'){ Actions['lock-session'](); }
      else if(!e.newValue&&CVN.user&&CVN.user.name&&lock&&lock.style.display==='flex'){
        clearLockedIdentity(); lock.style.display='none';
        try{ CVN.db?.goOnline(); }catch{}
        if(typeof initSessionServices==='function'&&!CVN._accessWatchRef) initSessionServices();
        resetIdleTimer(true);
        Utils.toast('Phiên đã được mở khóa từ tab khác','info',2500);
      }
    }
  });
}
function readPendingUpdateNotice(){
  try{ const raw=localStorage.getItem(APP_PENDING_UPDATE_KEY); return raw?JSON.parse(raw):null; }catch{ return null; }
}
function hasExistingAppUserData(){
  try{
    const prefixes=['cvn_ledger_v1_','cvn_budget_v1_','cvn_ledger_bk_v1_','cvn_opt_state_v1_','cvn_algo_weights_','cvn_custom_presets_','cvn_embed_urls_','cvn_ui_prefs_','cvn_device_code_v1','cvn_donate_verified_','cvn_notifications_v1_','cvn_offline_data','cvn_last_active','firebase:authUser:'];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)||'';
      if(k===APP_VERSION_KEY) continue;
      if(prefixes.some(p=>k.startsWith(p))) return true;
    }
  }catch{}
  return false;
}
function isVersionCheckEnabled(){
  return APP_VERSION_ENABLED&&CVN._versionMode!=='off';
}
function shouldShowVersionDot(){
  if(!isVersionCheckEnabled()) return false;
  try{
    if(readPendingUpdateNotice()) return true;
    const seen=localStorage.getItem(APP_CHANGELOG_SEEN_KEY);
    return !!(seen&&seen!==APP_VERSION);
  }catch{ return false; }
}
function syncVersionLabels(){
  const enabled=isVersionCheckEnabled();
  const showDot=enabled&&shouldShowVersionDot();
  const verText=`V${APP_VERSION}`;
  const vLbl=document.getElementById('headerVersionLabel');
  if(vLbl) vLbl.textContent=verText;
  const vDot=document.getElementById('headerVersionDot');
  if(vDot) vDot.classList.toggle('hidden',!showDot);
  const vBtn=document.getElementById('versionInfoBtn');
  if(vBtn){
    vBtn.classList.toggle('hidden',!enabled);
    vBtn.title=`Phiên bản ${verText} — Bấm để xem thay đổi & kiểm tra cập nhật`;
  }
  const lLbl=document.getElementById('loginChangelogLabel');
  if(lLbl) lLbl.textContent=verText;
  const lDot=document.getElementById('loginVersionDot');
  if(lDot) lDot.classList.toggle('hidden',!showDot);
  const lBtn=document.getElementById('loginChangelogBtn');
  if(lBtn) lBtn.classList.toggle('hidden',!enabled);
  const lf=document.getElementById('loginVersionFooter');
  if(lf){
    lf.classList.toggle('hidden',!enabled);
    lf.textContent=`CVN ${verText} © 2026`;
  }
  if(!enabled){
    document.getElementById('loginUpdateBanner')?.classList.add('hidden');
    const ov=document.getElementById('changelogModalOverlay');
    if(ov){ ov.style.display='none'; ov.classList.remove('is-open'); }
    if(CVN.user?.name&&typeof recalcLocalNotifications==='function') recalcLocalNotifications('version-mode');
  }
}
function renderLoginUpdateBanner(){
  const box=document.getElementById('loginUpdateBanner');
  if(box) box.classList.add('hidden');
  syncVersionLabels();
}
function renderChangelogModalContent(){
  const body=document.getElementById('changelogModalBody');
  if(!body) return;
  const pending=readPendingUpdateNotice();
  const donateEnabled=isDonateEnabled();
  const keptData=donateEnabled?'Cài đặt giao diện và Mã máy Donate':'Cài đặt giao diện';
  let html=`<div class="changelog-safe-box">🛡️ <b>Cam kết an toàn dữ liệu:</b> Khi cập nhật phiên bản mới hoặc xác thực đăng nhập lại, toàn bộ <b>Sổ lưu, Ngân sách, Trọng số, Preset, Nhật ký, ${keptData}</b> trên thiết bị của bạn được giữ nguyên 100%.</div>`;
  const list=[...APP_CHANGELOG];
  if(pending&&Array.isArray(pending.highlights)&&pending.highlights.length&&pending.to===APP_VERSION){
    list[0]={ version:APP_VERSION, date:list[0]?.date||VNTime.dateStr(), title:pending.title||list[0]?.title||'Cập nhật hệ thống', highlights:pending.highlights };
  }
  html+=list.map((item,idx)=>`
    <div class="changelog-ver-card ${idx===0?'is-latest':''}">
      <div class="changelog-ver-head">
        <span class="changelog-ver-tag">V${escapeHtml(item.version)}${idx===0?' · HIỆN TẠI':''}</span>
        <span class="changelog-ver-date">📅 ${escapeHtml(item.date||'')}</span>
      </div>
      <div class="changelog-ver-title">${escapeHtml(item.title||'')}</div>
      <ul class="changelog-list">${(item.highlights||[]).filter(line=>donateEnabled||!/donate|ủng hộ/i.test(String(line))).map(line=>`<li>${escapeHtml(line)}</li>`).join('')}</ul>
    </div>
  `).join('');
  body.innerHTML=html;
}
function openChangelogModal(){
  if(!isVersionCheckEnabled()) return;
  renderChangelogModalContent();
  const ov=document.getElementById('changelogModalOverlay');
  if(ov) ov.style.display='flex';
}
function closeChangelogModal(){
  const ov=document.getElementById('changelogModalOverlay');
  if(ov) ov.style.display='none';
  try{
    localStorage.setItem(APP_CHANGELOG_SEEN_KEY,APP_VERSION);
    localStorage.removeItem(APP_PENDING_UPDATE_KEY);
  }catch{}
  renderLoginUpdateBanner();
}
Actions['open-changelog']=function(){ openChangelogModal(); };
Actions['close-changelog']=function(){ closeChangelogModal(); };
Actions['check-app-update']=async function(){
  if(!isVersionCheckEnabled()) return;
  if(location.protocol==='file:'){ Utils.toast('Đang chạy từ tệp cục bộ (file://). Hãy mở bản web/PWA để kiểm tra cập nhật trực tuyến.','info',4000); return; }
  Utils.toast(`Đang kiểm tra phiên bản mới (hiện tại V${APP_VERSION})...`,'info',2200);
  const res=await checkRemoteAppVersion(true);
  if(res&&res.status==='disabled') Utils.toast('Tự động kiểm tra cập nhật đang tạm tắt trong version.json.','info',3500);
  else if(res&&res.status==='latest') Utils.toast(`Bạn đang dùng phiên bản mới nhất V${APP_VERSION}.`,'success',3000);
  else if(res&&res.status==='offline') Utils.toast('Không kiểm tra được máy chủ lúc này. Kiểm tra lại kết nối mạng.','warning',3500);
};
function prepareBootVersionTransition(){
  if(!APP_VERSION_ENABLED){
    CVN._forceReauthOnBoot=false;
    syncVersionLabels();
    return false;
  }
  let forceReauth=false;
  try{
    const prevVer=localStorage.getItem(APP_VERSION_KEY);
    const swForce=localStorage.getItem(APP_FORCE_REAUTH_KEY)==='1';
    const hasLegacy=!prevVer&&hasExistingAppUserData();
    const isUpgrade=(!!prevVer&&prevVer!==APP_VERSION)||hasLegacy;
    if(swForce) forceReauth=true;
    if(isUpgrade||swForce){
      const existing=readPendingUpdateNotice()||{};
      const nextNotice={
        from:existing.from||prevVer||'phiên bản trước',
        to:APP_VERSION,
        title:existing.title||APP_CHANGELOG[0]?.title||'Cập nhật hệ thống',
        highlights:Array.isArray(existing.highlights)&&existing.highlights.length?existing.highlights:(APP_CHANGELOG[0]?.highlights||[]),
        at:Date.now(),
        requireReauth:forceReauth
      };
      localStorage.setItem(APP_PENDING_UPDATE_KEY,JSON.stringify(nextNotice));
    } else if(!prevVer&&!localStorage.getItem(APP_CHANGELOG_SEEN_KEY)){
      localStorage.setItem(APP_CHANGELOG_SEEN_KEY,APP_VERSION);
    }
    localStorage.setItem(APP_VERSION_KEY,APP_VERSION);
    localStorage.removeItem(APP_FORCE_REAUTH_KEY);
    localStorage.removeItem('cvn_sw_updated_pending');
  }catch{}
  CVN._forceReauthOnBoot=forceReauth;
  syncVersionLabels();
  renderLoginUpdateBanner();
  return forceReauth;
}
function handlePostLoginVersionNotice(){
  try{
    if(!isVersionCheckEnabled()) return;
    const pending=readPendingUpdateNotice();
    const seen=localStorage.getItem(APP_CHANGELOG_SEEN_KEY);
    if(pending||(seen&&seen!==APP_VERSION)){
      const fromText=pending?.from&&pending.from!==APP_VERSION?` (từ V${pending.from})`:'';
      if(typeof addNotification==='function'){
        addNotification('update',`🆕 Hệ thống vừa cập nhật V${APP_VERSION}`,`Đã kích hoạt bản mới${fromText}. Bấm Xem thay đổi để đọc nhật ký cập nhật.`,{ dedupKey:'app_update_'+APP_VERSION });
      }
      setTimeout(()=>{ if(CVN.user?.name) openChangelogModal(); },380);
    }
  }catch{}
}
async function purgeAppShellCachesOnly(){
  try{
    if('caches' in window){
      const keys=await caches.keys();
      await Promise.all(keys.filter(k=>k.indexOf('cvn-app-shell')===0||k.includes('-precache-')).map(k=>caches.delete(k)));
    }
  }catch{}
}
function parseAppVersion(v){
  return String(v||'').split(/[^0-9]+/).filter(Boolean).map(Number);
}
function isRemoteVersionNewer(remote,local){
  const a=parseAppVersion(remote), b=parseAppVersion(local);
  for(let i=0;i<Math.max(a.length,b.length);i++){
    const x=a[i]||0, y=b[i]||0;
    if(x!==y) return x>y;
  }
  return false;
}
let _lastVersionCheckAt=0;
async function checkRemoteAppVersion(manual=false){
  if(!APP_VERSION_ENABLED){
    CVN._versionMode='off';
    syncVersionLabels();
    return { status:'disabled', mode:'off', source:'local' };
  }
  if(location.protocol==='file:') return { status:'local' };
  const now=Date.now();
  if(!manual&&now-_lastVersionCheckAt<15000) return { status:'throttled' };
  _lastVersionCheckAt=now;
  try{
    const url=new URL('./version.json',location.href);
    url.searchParams.set('t',String(now));
    const resp=await fetch(url.href,{ cache:'no-store', credentials:'same-origin' });
    if(!resp.ok) return { status:'offline' };
    const remote=await resp.json();
    CVN._versionMode=String(remote?.mode||'on').toLowerCase()==='off'?'off':'on';
    syncVersionLabels();
    if(CVN._versionMode==='off') return { status:'disabled', mode:'off' };
    const remoteVer=String(remote?.version||'').trim();
    if(!remoteVer||remoteVer===APP_VERSION){
      try{ localStorage.removeItem('cvn_ver_reload_target'); localStorage.removeItem('cvn_ver_reload_at'); }catch{}
      return { status:'latest', version:APP_VERSION };
    }
    /* Chỉ tự làm mới khi server BÁO BẢN MỚI HƠN. Nếu version.json cũ hơn hoặc lệch
       định dạng, không reload để tránh vòng lặp tải lại mỗi 15-25 giây. */
    if(!isRemoteVersionNewer(remoteVer,APP_VERSION)) return { status:'ahead_local', version:APP_VERSION };
    try{
      const lastTarget=localStorage.getItem('cvn_ver_reload_target')||'';
      const lastAt=parseInt(localStorage.getItem('cvn_ver_reload_at')||'0',10)||0;
      if(!manual&&lastTarget===remoteVer&&now-lastAt<600000) return { status:'loop_guarded', version:remoteVer };
      localStorage.setItem('cvn_ver_reload_target',remoteVer);
      localStorage.setItem('cvn_ver_reload_at',String(now));
    }catch{}
    const needReauth=remote?.requireReauth===true;
    try{
      localStorage.setItem(APP_PENDING_UPDATE_KEY,JSON.stringify({
        from:APP_VERSION,
        to:remoteVer,
        title:String(remote?.title||'Bản cập nhật hệ thống mới'),
        highlights:Array.isArray(remote?.highlights)?remote.highlights:[],
        at:now,
        requireReauth:needReauth
      }));
      if(needReauth) localStorage.setItem(APP_FORCE_REAUTH_KEY,'1');
      else localStorage.removeItem(APP_FORCE_REAUTH_KEY);
    }catch{}
    Utils.toast(`Phát hiện phiên bản mới V${remoteVer}! Đang tự động làm mới trang (dữ liệu & phiên làm việc được giữ nguyên)...`,'info',3500);
    if(needReauth){
      try{ stopAllDbListeners(); clearLastActive(); setSessionFlag('cvn_explicit_logout',false); setSessionFlag('cvn_session_locked',false); }catch{}
      try{ await safeAuthSignOut(); }catch{}
      try{ clearFirebaseWebStorage(true); }catch{}
    }
    try{
      if('serviceWorker' in navigator){
        const regs=await Promise.race([navigator.serviceWorker.getRegistrations(),new Promise(r=>setTimeout(()=>r([]),800))]);
        regs.forEach(r=>{ try{ r.update(); }catch{} });
      }
    }catch{}
    await purgeAppShellCachesOnly();
    try{ sessionStorage.setItem('cvn_sw_reloading_at',String(Date.now())); }catch{}
    setTimeout(()=>location.reload(),350);
    return { status:'updating', version:remoteVer };
  }catch{
    return { status:'offline' };
  }
}
function startVersionUpdateMonitor(){
  if(!APP_VERSION_ENABLED||CVN._versionMonitorStarted) return;
  CVN._versionMonitorStarted=true;
  setTimeout(()=>checkRemoteAppVersion(false),1200);
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') checkRemoteAppVersion(false); });
  window.addEventListener('focus',()=>checkRemoteAppVersion(false));
  window.addEventListener('online',()=>checkRemoteAppVersion(false));
  window.addEventListener('cvn:sw-update-ready',()=>{
    if(!isVersionCheckEnabled()) return;
    Utils.toast('Đang nạp bản cập nhật mới — giữ nguyên phiên làm việc & dữ liệu...','info',3500);
  });
  setInterval(()=>checkRemoteAppVersion(false),300000);
}
CVN._initPromise=(async function initCore(){
  refreshDrawLamp();
  const mustReauth=prepareBootVersionTransition();
  let loadedUiPrefs=null;
  try{ const rawUi=localStorage.getItem(UI_PREFS_KEY); if(rawUi) loadedUiPrefs=JSON.parse(rawUi); }catch{}
  if(!loadedUiPrefs&&typeof DEFAULT_EXPORTED_CONFIG==='object'&&DEFAULT_EXPORTED_CONFIG&&DEFAULT_EXPORTED_CONFIG.uiPrefs){
    loadedUiPrefs=DEFAULT_EXPORTED_CONFIG.uiPrefs;
  }
  if(loadedUiPrefs){
    applyUiPrefs(loadedUiPrefs,false);
  } else {
    try{ CVN.showGapRow=localStorage.getItem('cvn_show_gap_row')!=='0'; }catch{}
    const gapBtn=document.getElementById('btnToggleGapRow');
    if(gapBtn){ gapBtn.classList.toggle('active',CVN.showGapRow); gapBtn.setAttribute('aria-pressed',String(CVN.showGapRow)); }
    applyThemeFromPickers(false);
  }
  syncThemeModeUI();
  syncModalBoundsToChart();
  if(typeof applyEmbedUrlsToDom==='function') applyEmbedUrlsToDom();
  if(typeof refreshPresetSelectOptions==='function') refreshPresetSelectOptions();
  renderLockInputs(); loadOfflineData();
  updateClock(); setInterval(updateClock,1000);
  Utils.makeDraggable('draggableModalBox','draggableModalTitle');
  Utils.makeDraggable('extractorModalBox','draggableExtractorTitle');
  syncDonateUI();
  setupCrosshair(); setupTooltips();
  if(mustReauth||hasCleanBootFlag()){
    setCleanBootFlag(false);
    setSessionFlag('cvn_explicit_logout',false); setSessionFlag('cvn_session_locked',false); clearLastActive();
    clearLockedIdentity();
    clearFirebaseWebStorage(true);
  }
  if(!initFirebase()) return;
  if(mustReauth){
    await safeAuthSignOut();
    clearFirebaseWebStorage(true);
    Utils.toast(`Hệ thống vừa nâng cấp lên V${APP_VERSION}. Vui lòng đăng nhập lại (dữ liệu cá nhân giữ nguyên 100%).`,'info',6000);
  }
  startAuthObserver();
  startVersionUpdateMonitor();
})();

/* ═══ 2.16 — BELOW-MATRIX TREND PANEL (HAWKES λ(t) & KDE GAP DISTRIBUTION) ═══ */
function calcHawkesCurve(appearances, alpha = 0.8, beta = 0.15, maxT = 100) {
  const curve = new Float64Array(maxT + 1);
  let maxVal = 0;
  for (let t = 0; t <= maxT; t++) {
    let lam = 0;
    for (let j = 0; j < appearances.length; j++) {
      const tj = appearances[j];
      if (tj >= t) lam += alpha * Math.exp(-beta * (tj - t));
    }
    curve[t] = lam;
    if (lam > maxVal) maxVal = lam;
  }
  return { currentLambda: curve[0] || 0, curve, maxVal };
}

function calcKdeGapDistribution(gapHistory, currentGap, bw = 2.0, maxG = 50) {
  const N = gapHistory.length;
  const curve = new Float64Array(maxG + 1);
  if (!N) return { currentKde: 0, curve, maxVal: 0, avgGap: 0, peakCount: 0 };
  const normConst = N * bw * Math.sqrt(2 * Math.PI);
  const twoBw2 = 2 * bw * bw;
  let maxVal = 0;
  for (let g = 0; g <= maxG; g++) {
    let sum = 0;
    for (let j = 0; j < N; j++) {
      const diff = g - gapHistory[j];
      sum += Math.exp(-(diff * diff) / twoBw2);
    }
    const dens = sum / normConst;
    curve[g] = dens;
    if (dens > maxVal) maxVal = dens;
  }
  let curSum = 0;
  for (let j = 0; j < N; j++) {
    const diff = currentGap - gapHistory[j];
    curSum += Math.exp(-(diff * diff) / twoBw2);
  }
  const currentKde = curSum / normConst;
  let avgGap = 0;
  for (let j = 0; j < N; j++) avgGap += gapHistory[j];
  avgGap /= N;
  let peakCount = 0;
  for (let g = 1; g < maxG; g++) {
    if (curve[g] > curve[g - 1] && curve[g] >= curve[g + 1] && curve[g] >= maxVal * 0.35) peakCount++;
  }
  if (curve[0] > curve[1] && curve[0] >= maxVal * 0.35) peakCount++;
  return { currentKde, curve, maxVal, avgGap, peakCount };
}

function classifyNumberRegime(gapHistory, currentGap, avgGap, currentLambda, baselineLambda) {
  if (!gapHistory.length) return { regime: 'DORMANT', label: 'DORMANT', detail: 'Chưa đủ dữ liệu lịch sử', cls: 'regime-dormant' };
  let variance = 0;
  for (let i = 0; i < gapHistory.length; i++) {
    const d = gapHistory[i] - avgGap;
    variance += d * d;
  }
  const stdGap = Math.sqrt(variance / gapHistory.length);
  const cv = avgGap > 0 ? stdGap / avgGap : 1;
  if (currentGap > Math.max(avgGap * 1.8, 12) && currentLambda < baselineLambda * 0.5) {
    return { regime: 'DORMANT', label: 'DORMANT', detail: 'Đỉnh dẹt, đang ngủ đông (vắng dài)', cls: 'regime-dormant' };
  }
  if (currentLambda >= baselineLambda * 1.35 || cv >= 0.85) {
    return { regime: 'BURST', label: 'BURST', detail: 'Chuỗi bùng nổ đa đỉnh (α cao)', cls: 'regime-burst' };
  }
  return { regime: 'REGULAR', label: 'REGULAR', detail: 'Nhịp 1 đỉnh nhọn đều đặn', cls: 'regime-regular' };
}

function computeNumberTrendMetrics(rows, numInt, poolType = 'main', gameType = CVN.currentType, opts = {}) {
  const appearances = [];
  for (let r = 0; r < rows.length; r++) {
    const meta = getRowMeta(rows[r]);
    if (poolType === 'spec') {
      if (meta.specInt === numInt) appearances.push(r);
    } else {
      if (meta.mainInts.includes(numInt) || (gameType === 'power' && meta.specInt === numInt)) appearances.push(r);
    }
  }
  const currentGap = appearances.length ? appearances[0] : rows.length;
  const gapHistory = [];
  for (let j = 0; j < appearances.length - 1; j++) {
    gapHistory.push(Math.max(0, appearances[j + 1] - appearances[j] - 1));
  }
  const isSpec12 = (poolType === 'spec' && gameType === 'lotto');
  const cfgObj = isSpec12 ? (W().spec12 || DEFAULT_WEIGHTS.spec12) : ((W().games && W().games[gameType]) || DEFAULT_WEIGHTS.games.lotto);
  const alpha = opts?.alpha ?? cfgObj.hawkesAlpha ?? (isSpec12 ? 0.9 : 0.8);
  const beta = opts?.beta ?? cfgObj.hawkesBeta ?? (isSpec12 ? 0.20 : 0.15);
  const bw = opts?.bw ?? cfgObj.kdeBandwidth ?? (isSpec12 ? 1.0 : 2.0);
  const maxT = opts?.maxT ?? (isSpec12 ? 60 : 100);
  const maxG = opts?.maxG ?? (isSpec12 ? 25 : 50);

  const hawkes = calcHawkesCurve(appearances, alpha, beta, maxT);
  const kde = calcKdeGapDistribution(gapHistory, currentGap, bw, maxG);
  const totalDraws = rows.length || 1;
  const pNum = isSpec12 ? (1 / 12) : ((gameType === 'power' ? 7 : (CVN.GAMES[gameType]?.size || 5)) / (CVN.GAMES[gameType]?.max || 35));
  const baselineLambda = (alpha * pNum) / Math.max(0.05, 1 - Math.exp(-beta));
  const clsInfo = classifyNumberRegime(gapHistory, currentGap, kde.avgGap, hawkes.currentLambda, baselineLambda);

  const darkSurf = isAnalyticsDarkSurface();
  let stateLabel = 'BÌNH THƯỜNG', stateColor = darkSurf ? 'var(--glow)' : '#0284c7';
  if (hawkes.currentLambda >= baselineLambda * 1.35) {
    stateLabel = 'ĐANG NÓNG (λ > baseline)'; stateColor = darkSurf ? 'var(--pink)' : '#db2777';
  } else if (hawkes.currentLambda <= baselineLambda * 0.55 || currentGap > kde.avgGap * 1.5) {
    stateLabel = 'LẠNH / TRỄ (λ < baseline)'; stateColor = darkSurf ? 'var(--yellow)' : '#d97706';
  }

  return {
    numInt, isSpec12, totalDraws, count: appearances.length,
    appearances, gapHistory, currentGap,
    hawkes, kde, maxT, maxG, alpha, beta, bw, baselineLambda,
    clsInfo, stateLabel, stateColor
  };
}

function drawHawkesCanvas(canvas, m) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const Wpx = Math.max(240, Math.round(rect.width || canvas.clientWidth || 320));
  const Hpx = Math.max(120, Math.round(rect.height || canvas.clientHeight || 150));
  canvas.width = Wpx * dpr; canvas.height = Hpx * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, Wpx, Hpx);

  const dark = isAnalyticsDarkSurface();
  const strokeCol = dark ? '#00f0ff' : '#0284c7';
  const fillTop = dark ? 'rgba(0, 240, 255, 0.34)' : 'rgba(2, 132, 199, 0.24)';
  const fillBot = dark ? 'rgba(0, 240, 255, 0.0)' : 'rgba(2, 132, 199, 0.02)';
  const baseCol = dark ? 'rgba(255,171,0,0.55)' : 'rgba(217,119,6,0.75)';
  const gridCol = dark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const axisCol = dark ? 'rgba(148,163,184,0.35)' : 'rgba(15,23,42,0.28)';
  const lblCol = dark ? '#94a3b8' : '#475569';

  const pad = { l: 34, r: 12, t: 14, b: 22 };
  const chartW = Math.max(40, Wpx - pad.l - pad.r);
  const chartH = Math.max(30, Hpx - pad.t - pad.b);
  const maxT = m.maxT, maxL = Math.max(0.001, m.hawkes.maxVal);

  ctx.strokeStyle = gridCol;
  ctx.lineWidth = 1;
  for (let g = 0; g <= 3; g++) {
    const y = pad.t + (chartH * g / 3);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + chartW, y); ctx.stroke();
  }
  ctx.strokeStyle = axisCol;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, pad.t + chartH); ctx.lineTo(pad.l + chartW, pad.t + chartH);
  ctx.stroke();

  if (m.baselineLambda > 0 && m.baselineLambda < maxL) {
    const baseY = pad.t + chartH - (m.baselineLambda / maxL) * chartH;
    ctx.save();
    ctx.strokeStyle = baseCol;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(pad.l, baseY); ctx.lineTo(pad.l + chartW, baseY); ctx.stroke();
    ctx.restore();
  }

  const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + chartH);
  grad.addColorStop(0, fillTop);
  grad.addColorStop(1, fillBot);
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + chartH);
  for (let t = 0; t <= maxT; t++) {
    const x = pad.l + (t / maxT) * chartW;
    const y = pad.t + chartH - (m.hawkes.curve[t] / maxL) * chartH;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(pad.l + chartW, pad.t + chartH);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 2;
  if (dark) { ctx.shadowColor = strokeCol; ctx.shadowBlur = 10; }
  ctx.beginPath();
  for (let t = 0; t <= maxT; t++) {
    const x = pad.l + (t / maxT) * chartW;
    const y = pad.t + chartH - (m.hawkes.curve[t] / maxL) * chartH;
    if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = lblCol;
  ctx.font = '10px Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(maxL.toFixed(2), pad.l - 4, pad.t + 7);
  ctx.fillText('0', pad.l - 4, pad.t + chartH);
  ctx.textAlign = 'left';
  ctx.fillText('t=0 (mới)', pad.l, Hpx - 6);
  ctx.textAlign = 'right';
  ctx.fillText(`-${maxT} kỳ`, pad.l + chartW, Hpx - 6);
}

function drawKdeCanvas(canvas, m) {
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const Wpx = Math.max(240, Math.round(rect.width || canvas.clientWidth || 320));
  const Hpx = Math.max(120, Math.round(rect.height || canvas.clientHeight || 150));
  canvas.width = Wpx * dpr; canvas.height = Hpx * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, Wpx, Hpx);

  const dark = isAnalyticsDarkSurface();
  const strokeCol = dark ? '#ff007f' : '#db2777';
  const fillTop = dark ? 'rgba(255, 0, 127, 0.28)' : 'rgba(219, 39, 119, 0.22)';
  const fillBot = dark ? 'rgba(255, 0, 127, 0.0)' : 'rgba(219, 39, 119, 0.02)';
  const gapCol = dark ? '#00ff41' : '#15803d';
  const gridCol = dark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const axisCol = dark ? 'rgba(148,163,184,0.35)' : 'rgba(15,23,42,0.28)';
  const lblCol = dark ? '#94a3b8' : '#475569';

  const pad = { l: 34, r: 12, t: 16, b: 22 };
  const chartW = Math.max(40, Wpx - pad.l - pad.r);
  const chartH = Math.max(30, Hpx - pad.t - pad.b);
  const maxG = m.maxG, maxK = Math.max(0.0001, m.kde.maxVal);

  ctx.strokeStyle = gridCol;
  ctx.lineWidth = 1;
  for (let g = 0; g <= 3; g++) {
    const y = pad.t + (chartH * g / 3);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + chartW, y); ctx.stroke();
  }
  ctx.strokeStyle = axisCol;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, pad.t + chartH); ctx.lineTo(pad.l + chartW, pad.t + chartH);
  ctx.stroke();

  const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + chartH);
  grad.addColorStop(0, fillTop);
  grad.addColorStop(1, fillBot);
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + chartH);
  for (let g = 0; g <= maxG; g++) {
    const x = pad.l + (g / maxG) * chartW;
    const y = pad.t + chartH - (m.kde.curve[g] / maxK) * chartH;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(pad.l + chartW, pad.t + chartH);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 2;
  if (dark) { ctx.shadowColor = strokeCol; ctx.shadowBlur = 8; }
  ctx.beginPath();
  for (let g = 0; g <= maxG; g++) {
    const x = pad.l + (g / maxG) * chartW;
    const y = pad.t + chartH - (m.kde.curve[g] / maxK) * chartH;
    if (g === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  const gPlot = Math.min(maxG, Math.max(0, m.currentGap));
  const gx = pad.l + (gPlot / maxG) * chartW;
  ctx.save();
  ctx.strokeStyle = gapCol;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(gx, pad.t);
  ctx.lineTo(gx, pad.t + chartH);
  ctx.stroke();
  ctx.fillStyle = gapCol;
  ctx.font = 'bold 10px Consolas, monospace';
  ctx.textAlign = gx > pad.l + chartW - 55 ? 'right' : 'left';
  ctx.fillText(`gap=${m.currentGap}`, gx > pad.l + chartW - 55 ? gx - 4 : gx + 4, pad.t + 10);
  ctx.restore();

  ctx.fillStyle = lblCol;
  ctx.font = '10px Consolas, monospace';
  ctx.textAlign = 'right';
  ctx.fillText(maxK.toFixed(3), pad.l - 4, pad.t + 7);
  ctx.fillText('0', pad.l - 4, pad.t + chartH);
  ctx.textAlign = 'left';
  ctx.fillText('gap=0', pad.l, Hpx - 6);
  ctx.textAlign = 'right';
  ctx.fillText(`gap=${maxG}`, pad.l + chartW, Hpx - 6);
}

function computeMatrixForecastHeatmap(rows, poolType = 'main', gameType = CVN.currentType) {
  const cfg = CVN.GAMES[gameType] || CVN.GAMES.lotto;
  const isSpecPool = (poolType === 'spec' && gameType === 'lotto');
  const maxN = isSpecPool ? (cfg.specMax || 12) : (cfg.max || 35);
  const cache = CVN._heatmapCache || (CVN._heatmapCache = new Map());
  const cacheKey = `${gameType}|${poolType}|${rows.length}|${rows[0]?.date || ''}|${CVN._dataVer || 1}|${CVN._weightsVer || 1}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const rawItems = [];
  let minH = Infinity, maxH = -Infinity;
  let minK = Infinity, maxK = -Infinity;

  for (let n = 1; n <= maxN; n++) {
    const m = computeNumberTrendMetrics(rows, n, poolType, gameType);
    const hawkesRatio = m.hawkes.currentLambda / Math.max(0.01, m.baselineLambda);
    const nextGap = Math.min(m.maxG, m.currentGap + 1);
    const kdeNow = m.kde.currentKde || 0;
    const kdeNext = m.kde.curve[nextGap] ?? kdeNow;
    const kdeForecast = 0.35 * kdeNow + 0.65 * kdeNext;

    if (hawkesRatio < minH) minH = hawkesRatio;
    if (hawkesRatio > maxH) maxH = hawkesRatio;
    if (kdeForecast < minK) minK = kdeForecast;
    if (kdeForecast > maxK) maxK = kdeForecast;

    rawItems.push({
      n,
      num: PAD2[n] || String(n).padStart(2, '0'),
      lambda: m.hawkes.currentLambda,
      baseline: m.baselineLambda,
      hawkesRatio,
      kdeNow,
      kdeNext,
      kdeForecast,
      currentGap: m.currentGap,
      avgGap: m.kde.avgGap,
      count: m.count,
      regime: m.clsInfo?.regime || 'REGULAR',
      regimeShort: m.clsInfo?.regime === 'BURST' ? 'B' : (m.clsInfo?.regime === 'DORMANT' ? 'D' : 'R')
    });
  }

  const spanH = Math.max(1e-6, maxH - minH);
  const spanK = Math.max(1e-6, maxK - minK);
  let minHyb = Infinity, maxHyb = -Infinity;
  for (let i = 0; i < rawItems.length; i++) {
    const it = rawItems[i];
    it.hNorm = (it.hawkesRatio - minH) / spanH;
    it.kNorm = (it.kdeForecast - minK) / spanK;
    it.hybRaw = 0.45 * it.hNorm + 0.45 * it.kNorm + 0.10 * Math.sqrt(Math.max(0, it.hNorm * it.kNorm));
    if (it.hybRaw < minHyb) minHyb = it.hybRaw;
    if (it.hybRaw > maxHyb) maxHyb = it.hybRaw;
  }
  const spanHyb = Math.max(1e-6, maxHyb - minHyb);
  const byNum = {};
  for (let i = 0; i < rawItems.length; i++) {
    const it = rawItems[i];
    it.hybridNorm = (it.hybRaw - minHyb) / spanHyb;
    byNum[it.n] = it;
  }

  const decRows = isSpecPool
    ? [{ id: 0, label: '01–06', nums: [1, 2, 3, 4, 5, 6] }, { id: 1, label: '07–12', nums: [7, 8, 9, 10, 11, 12] }]
    : Array.from({ length: Math.floor(maxN / 10) + 1 }, (_, d) => {
        const nums = [];
        for (let u = 0; u <= 9; u++) {
          const val = d * 10 + u;
          if (val >= 1 && val <= maxN) nums.push(val);
        }
        return { id: d, label: `${d}x`, nums };
      }).filter(r => r.nums.length > 0);

  const res = { maxN, isSpecPool, rawItems, byNum, decRows };
  if (cache.size > 16) cache.clear();
  cache.set(cacheKey, res);
  return res;
}

function _heatmapCellColors(val01) {
  const v = Utils.clamp(val01, 0, 1);
  if (!isAnalyticsDarkSurface()) {
    if (v >= 0.80) return { bg: `rgba(225, 29, 72, ${(0.14 + (v - 0.8) * 0.45).toFixed(2)})`, border: 'rgba(225, 29, 72, 0.55)', text: '#9f1239' };
    if (v >= 0.60) return { bg: `rgba(217, 119, 6, ${(0.14 + (v - 0.6) * 0.35).toFixed(2)})`, border: 'rgba(217, 119, 6, 0.50)', text: '#92400e' };
    if (v >= 0.35) return { bg: `rgba(2, 132, 199, ${(0.12 + (v - 0.35) * 0.30).toFixed(2)})`, border: 'rgba(2, 132, 199, 0.42)', text: '#075985' };
    return { bg: '#f1f5f9', border: '#cbd5e1', text: '#475569' };
  }
  if (v >= 0.80) {
    return { bg: `rgba(225, 29, 72, ${(0.58 + (v - 0.8) * 1.4).toFixed(2)})`, border: 'rgba(255, 77, 166, 0.85)', text: '#fff' };
  }
  if (v >= 0.60) {
    return { bg: `rgba(217, 119, 6, ${(0.42 + (v - 0.6) * 1.1).toFixed(2)})`, border: 'rgba(251, 191, 36, 0.65)', text: '#fffbeb' };
  }
  if (v >= 0.35) {
    return { bg: `rgba(14, 116, 144, ${(0.34 + (v - 0.35) * 0.85).toFixed(2)})`, border: 'rgba(0, 242, 254, 0.45)', text: '#e0f2fe' };
  }
  return { bg: `rgba(15, 23, 42, ${(0.72 + v * 0.25).toFixed(2)})`, border: 'rgba(51, 65, 85, 0.55)', text: '#94a3b8' };
}

function _getTrendActiveGame() {
  const tm = document.getElementById('toolsModalOverlay');
  if (tm && tm.style.display === 'flex' && typeof Hub !== 'undefined' && Hub.tab === 'trend' && CVN.GAMES[Hub.game]) {
    return Hub.game;
  }
  return CVN.currentType;
}

function renderMatrixForecastHeatmap() {
  const sec = document.getElementById('matrixForecastHeatmapSection');
  const body = document.getElementById('matrixHeatmapBody');
  const sumEl = document.getElementById('matrixHeatmapSummary');
  const gridEl = document.getElementById('matrixHeatmapGrid');
  const metaEl = document.getElementById('matrixHeatmapMeta');
  const togBtn = document.getElementById('matrixHeatmapToggleBtn');
  const lockBtn = document.getElementById('matrixHeatmapLockBtn');
  if (!sec || !body || !gridEl) return;

  if (!CVN.matrixHeatmap) CVN.matrixHeatmap = { mode: 'hybrid', collapsed: false };
  const mode = CVN.matrixHeatmap.mode || 'hybrid';
  const collapsed = Boolean(CVN.matrixHeatmap.collapsed);

  const lensTabs = document.getElementById('matrixHeatmapLensTabs');
  if (lensTabs) {
    lensTabs.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
  }
  body.classList.toggle('hidden', collapsed);
  if (togBtn) togBtn.textContent = collapsed ? '▸ Mở Heatmap' : '▾ Thu gọn';

  const type = _getTrendActiveGame(), cfg = CVN.GAMES[type] || CVN.GAMES.lotto, rows = CVN.online[type] || [];
  const poolType = (type === 'lotto' && CVN.matrixTrend?.pool === 'spec') ? 'spec' : 'main';
  const curSelNum = CVN.matrixTrend?.num || '01';
  const selBorder = isAnalyticsDarkSurface() ? '#00f2fe' : '#0284c7';

  if (lockBtn) {
    const st = CVN.tabStates[type] || {};
    const alreadyLocked = poolType === 'spec'
      ? (st.specLock === curSelNum)
      : (Array.isArray(st.mainLock) && st.mainLock.includes(curSelNum));
    lockBtn.textContent = alreadyLocked ? `✓ Đã khóa ${curSelNum}` : `🔒 Khóa số ${curSelNum}`;
    lockBtn.classList.toggle('is-locked', alreadyLocked);
  }

  if (!rows.length) {
    if (metaEl) metaEl.textContent = 'Chờ dữ liệu...';
    if (sumEl) sumEl.innerHTML = '<span style="color:var(--muted)">Đang chờ đồng bộ dữ liệu lịch sử để tính Heatmap Hawkes × KDE...</span>';
    gridEl.innerHTML = '';
    return;
  }

  if (collapsed) {
    if (metaEl) metaEl.textContent = mode === 'hawkes' ? 'Chế độ Hawkes λ' : (mode === 'kde' ? 'Chế độ KDE Gap+1' : 'Hawkes × KDE kỳ tới');
    return;
  }

  const hm = computeMatrixForecastHeatmap(rows, poolType, type);
  const getVal = it => (mode === 'hawkes' ? it.hNorm : (mode === 'kde' ? it.kNorm : it.hybridNorm));
  const ranked = hm.rawItems.slice().sort((a, b) => (getVal(b) - getVal(a)) || (a.n - b.n));
  const topCount = hm.isSpecPool ? 4 : Math.min(8, Math.max(5, cfg.size + 2));
  const topItems = ranked.slice(0, topCount);
  const hotSet = new Set(topItems.map(x => x.n));

  const decScores = hm.decRows.map(dr => {
    const vals = dr.nums.map(n => getVal(hm.byNum[n]));
    const avg = vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length);
    const hotCnt = dr.nums.filter(n => hotSet.has(n)).length;
    return { ...dr, avg, hotCnt };
  });
  const hottestDec = decScores.slice().sort((a, b) => b.avg - a.avg)[0];

  if (metaEl) {
    const modeName = mode === 'hawkes' ? 'Hawkes λ(t)' : (mode === 'kde' ? 'KDE Chu kỳ (g+1)' : 'Kết hợp Hawkes × KDE');
    metaEl.textContent = `${modeName} · Top ${topCount} vùng nóng`;
  }

  if (sumEl) {
    const chipsHtml = topItems.map(it => {
      const pct = Math.round(getVal(it) * 100);
      const isSel = it.num === curSelNum;
      return `<button type="button" class="matrix-hm-hot-chip ${isSel ? 'is-selected' : ''}" data-action="matrix-heatmap-pick" data-num="${it.num}" title="λ=${it.lambda.toFixed(2)} | KDE(g+1)=${it.kdeNext.toFixed(3)} | Gap=${it.currentGap}→${it.currentGap + 1} | ${it.regime}"><b>${it.num}</b><span>${pct}%</span></button>`;
    }).join('');
    const decSummary = hottestDec
      ? `<span class="matrix-hm-dec-lead">Vùng trội: <b style="color:var(--yellow)">${escapeHtml(hottestDec.label)}</b> (${Math.round(hottestDec.avg * 100)}% · ${hottestDec.hotCnt} số Top)</span>`
      : '';
    sumEl.innerHTML = `<div class="matrix-hm-hot-row"><span class="matrix-hm-sum-lbl">🔥 Vùng nóng kỳ tới:</span><div class="matrix-hm-hot-chips">${chipsHtml}</div>${decSummary}</div>`;
  }

  const st = CVN.tabStates[type] || {};
  const lockedSet = new Set(poolType === 'spec' ? (st.specLock ? [st.specLock] : []) : (st.mainLock || []).filter(Boolean));

  if (hm.isSpecPool) {
    const colsHtml = Array.from({ length: 6 }, (_, c) => `<div class="matrix-hm-col-hd">Cột ${c + 1}</div>`).join('');
    const rowsHtml = hm.decRows.map(dr => {
      const dStat = decScores.find(x => x.id === dr.id);
      const cells = dr.nums.map(n => {
        const it = hm.byNum[n];
        const v = getVal(it), pct = Math.round(v * 100);
        const pal = _heatmapCellColors(v);
        const isSel = it.num === curSelNum;
        const isHot = hotSet.has(n);
        const isLocked = lockedSet.has(it.num);
        return `<button type="button" class="matrix-hm-cell ${isSel ? 'is-selected' : ''} ${isHot ? 'is-hot' : ''} ${isLocked ? 'is-locked' : ''}" data-action="matrix-heatmap-pick" data-num="${it.num}" style="background:${pal.bg};border-color:${isSel ? selBorder : pal.border};color:${pal.text}" title="ĐB ${it.num}: Nhiệt ${pct}% | Hawkes λ=${it.lambda.toFixed(2)} (base ${it.baseline.toFixed(2)}) | KDE(g+1)=${it.kdeNext.toFixed(3)} | Gap=${it.currentGap}/${it.avgGap.toFixed(1)} | ${it.regime}">
          <span class="hm-c-num">${it.num}</span>
          <span class="hm-c-pct">${pct}%</span>
          <span class="hm-c-reg">${it.regimeShort}·g${it.currentGap}</span>
        </button>`;
      }).join('');
      return `<div class="matrix-hm-row-spec"><div class="matrix-hm-row-lbl">${escapeHtml(dr.label)}</div>${cells}<div class="matrix-hm-row-avg" title="Trung bình vùng ${escapeHtml(dr.label)}">${Math.round((dStat?.avg || 0) * 100)}%</div></div>`;
    }).join('');
    gridEl.innerHTML = `<div class="matrix-hm-table-spec"><div class="matrix-hm-row-spec matrix-hm-hdr-spec"><div class="matrix-hm-row-lbl">Vùng</div>${colsHtml}<div class="matrix-hm-col-hd">TB</div></div>${rowsHtml}</div>`;
  } else {
    const unitHdr = Array.from({ length: 10 }, (_, u) => `<div class="matrix-hm-col-hd">Đ${u}</div>`).join('');
    const rowsHtml = hm.decRows.map(dr => {
      const dStat = decScores.find(x => x.id === dr.id);
      const isTopDec = hottestDec && hottestDec.id === dr.id;
      const cells = Array.from({ length: 10 }, (_, u) => {
        const val = dr.id * 10 + u;
        if (val < 1 || val > hm.maxN) {
          return `<div class="matrix-hm-cell is-empty" aria-hidden="true"></div>`;
        }
        const it = hm.byNum[val];
        const v = getVal(it), pct = Math.round(v * 100);
        const pal = _heatmapCellColors(v);
        const isSel = it.num === curSelNum;
        const isHot = hotSet.has(val);
        const isLocked = lockedSet.has(it.num);
        return `<button type="button" class="matrix-hm-cell ${isSel ? 'is-selected' : ''} ${isHot ? 'is-hot' : ''} ${isLocked ? 'is-locked' : ''}" data-action="matrix-heatmap-pick" data-num="${it.num}" style="background:${pal.bg};border-color:${isSel ? selBorder : pal.border};color:${pal.text}" title="Số ${it.num}: Nhiệt ${pct}% | Hawkes λ=${it.lambda.toFixed(2)} (base ${it.baseline.toFixed(2)}) | KDE(g+1)=${it.kdeNext.toFixed(3)} | Gap=${it.currentGap}/${it.avgGap.toFixed(1)} | ${it.regime}">
          <span class="hm-c-num">${it.num}</span>
          <span class="hm-c-pct">${pct}%</span>
          <span class="hm-c-reg">${it.regimeShort}·g${it.currentGap}</span>
        </button>`;
      }).join('');
      return `<div class="matrix-hm-row ${isTopDec ? 'is-top-decade' : ''}"><div class="matrix-hm-row-lbl">${escapeHtml(dr.label)}</div>${cells}<div class="matrix-hm-row-avg ${isTopDec ? 'is-top' : ''}" title="Trung bình nhiệt hàng ${escapeHtml(dr.label)} (${dStat?.hotCnt || 0} số Top)">${Math.round((dStat?.avg || 0) * 100)}%</div></div>`;
    }).join('');
    gridEl.innerHTML = `<div class="matrix-hm-table"><div class="matrix-hm-row matrix-hm-hdr"><div class="matrix-hm-row-lbl">Hàng</div>${unitHdr}<div class="matrix-hm-col-hd">TB</div></div>${rowsHtml}</div>`;
  }
}

/* CHART 3 — Dòng chảy tiềm năng: quỹ đạo ước lượng hiện tại → +3 kỳ (chỉ tham khảo thống kê) */
function drawTrendMomentumCanvas(canvas, trend, selectedNums) {
  if (!canvas || !trend || !Array.isArray(trend.items) || !trend.items.length) return;
  if (CVN._trendMomentumRaf) { cancelAnimationFrame(CVN._trendMomentumRaf); CVN._trendMomentumRaf = 0; }
  const chosen = (Array.isArray(selectedNums) && selectedNums.length ? trend.items.filter(it => selectedNums.includes(it.num)) : trend.items.slice());
  const items = chosen.slice().sort((a, b) => (b.next3 - a.next3) || (b.delta - a.delta)).slice(0, 6);
  if (!items.length) return;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  const Wpx = Math.max(320, Math.round(rect.width || 900)), Hpx = 176;
  canvas.width = Wpx * dpr; canvas.height = Hpx * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dark = isAnalyticsDarkSurface();
  const pad = { l: 40, r: 54, t: 18, b: 24 };
  const labels = Array.isArray(trend.labels) ? trend.labels : [];
  const M = Math.max(...items.map(it => it.series.length));
  const curIdx = Number.isFinite(trend.curIdx) ? Math.min(trend.curIdx, M - 1) : M - 1;
  let lo = Infinity, hi = -Infinity;
  items.forEach(it => it.series.forEach(v => { if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }));
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi - lo < 1e-6) { lo = 0; hi = 1; }
  const span = hi - lo, padV = span * 0.16;
  lo = Math.max(0, lo - padV); hi = hi + padV;

  const chartW = Math.max(40, Wpx - pad.l - pad.r), chartH = Math.max(40, Hpx - pad.t - pad.b);
  const xAt = i => pad.l + (M <= 1 ? 0 : (i / (M - 1)) * chartW);
  const yAt = v => pad.t + chartH - ((v - lo) / (hi - lo || 1)) * chartH;
  const gridCol = dark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const axisCol = dark ? 'rgba(148,163,184,0.32)' : 'rgba(15,23,42,0.24)';
  const lblCol = dark ? '#94a3b8' : '#475569';
  const futCol = dark ? '#e2e8f0' : '#0f172a';
  const colors = (typeof TREND_COLORS !== 'undefined') ? TREND_COLORS : ['#00f2fe', '#00ff66', '#ff007f', '#ffab00', '#b366ff', '#ff7300'];
  const animate = !document.documentElement.classList.contains('perf');

  const render = ts => {
    const time = animate ? (ts || 0) : 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, Wpx, Hpx);
    ctx.font = '9px Consolas,monospace';

    for (let g = 0; g <= 3; g++) {
      const v = lo + (hi - lo) * (g / 3), y = yAt(v);
      ctx.strokeStyle = gridCol; ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(Wpx - pad.r, y); ctx.stroke();
      ctx.fillStyle = lblCol; ctx.textAlign = 'right'; ctx.fillText(v.toFixed(1) + '%', pad.l - 4, y + 3);
    }
    ctx.strokeStyle = axisCol; ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, pad.t + chartH); ctx.stroke();
    labels.forEach((lb, i) => {
      if (!lb) return;
      ctx.fillStyle = lb.future ? futCol : lblCol;
      ctx.textAlign = i === 0 ? 'left' : (i === M - 1 ? 'right' : 'center');
      ctx.fillText(String(lb.label || ''), xAt(i), Hpx - 8);
    });
    const sx = xAt(curIdx);
    ctx.strokeStyle = dark ? 'rgba(0,242,254,.4)' : 'rgba(2,132,199,.45)';
    ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(sx, pad.t); ctx.lineTo(sx, pad.t + chartH); ctx.stroke(); ctx.setLineDash([]);

    items.forEach((it, idx) => {
      const col = colors[idx % colors.length];
      const pts = it.series.map((v, i) => [xAt(i), yAt(v)]);
      /* quá khứ mờ */
      ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.globalAlpha = 0.35; ctx.beginPath();
      pts.slice(0, curIdx + 1).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.stroke();
      /* tương lai: nét chảy */
      ctx.globalAlpha = 0.95; ctx.lineWidth = 2.2;
      ctx.strokeStyle = col; ctx.setLineDash([6, 4]);
      ctx.lineDashOffset = animate ? -time * 0.04 : 0;
      ctx.beginPath();
      pts.slice(curIdx).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
      ctx.stroke();
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
      /* điểm sáng chạy dọc quỹ đạo tương lai */
      const fut = pts.slice(curIdx);
      if (fut.length > 1) {
        const u = animate ? ((time / 2600 + idx * 0.17) % 1) : 0.72;
        const seg = Math.min(fut.length - 2, Math.floor(u * (fut.length - 1)));
        const f = u * (fut.length - 1) - seg;
        const px = fut[seg][0] + (fut[seg + 1][0] - fut[seg][0]) * f;
        const py = fut[seg][1] + (fut[seg + 1][1] - fut[seg][1]) * f;
        for (let k = 3; k >= 1; k--) {
          ctx.globalAlpha = 0.06 * k; ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(px, py, 3 + k * 2.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1; ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(px, py, 3.1, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
      }
      /* endpoint + nhãn số */
      const end = pts[pts.length - 1];
      ctx.globalAlpha = 1; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(end[0], end[1], 3, 0, Math.PI * 2); ctx.fill();
      ctx.font = '800 10px Consolas,monospace'; ctx.textAlign = 'left';
      ctx.fillText(String(it.num), end[0] + 6, end[1] + 3);
      ctx.font = '9px Consolas,monospace';
    });
    ctx.globalAlpha = 1;
  };

  if (!animate) { render(0); return; }
  const frame = ts => {
    if (!canvas.isConnected || document.documentElement.classList.contains('perf')) { CVN._trendMomentumRaf = 0; if (canvas.isConnected) render(0); return; }
    render(ts);
    CVN._trendMomentumRaf = requestAnimationFrame(frame);
  };
  CVN._trendMomentumRaf = requestAnimationFrame(frame);
}

function renderMatrixTrendPanel(canvasOnly = false) {
  const panel = document.getElementById('matrixTrendPanel');
  if (!panel) return;
  const type = _getTrendActiveGame(), cfg = CVN.GAMES[type] || CVN.GAMES.lotto, rows = CVN.online[type] || [];
  if (!CVN.matrixTrend) CVN.matrixTrend = { pool: 'main', num: '01' };
  if (type !== 'lotto') CVN.matrixTrend.pool = 'main';
  const isSpecPool = (type === 'lotto' && CVN.matrixTrend.pool === 'spec');
  const maxN = isSpecPool ? (cfg.specMax || 12) : (cfg.max || 35);

  const poolTabs = document.getElementById('matrixTrendPoolTabs');
  if (poolTabs) {
    poolTabs.classList.toggle('hidden', type !== 'lotto');
    poolTabs.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.pool === CVN.matrixTrend.pool));
  }

  let curNum = parseInt(CVN.matrixTrend.num, 10) || 1;
  if (curNum < 1 || curNum > maxN) curNum = 1;
  const curStr = PAD2[curNum] || String(curNum).padStart(2, '0');
  CVN.matrixTrend.num = curStr;

  const sel = document.getElementById('matrixTrendNumSelect');
  if (sel && !canvasOnly) {
    const wantedCount = maxN;
    if (sel.options.length !== wantedCount || sel.dataset.pool !== (type + ':' + CVN.matrixTrend.pool)) {
      sel.innerHTML = Array.from({ length: maxN }, (_, i) => {
        const s = PAD2[i + 1];
        return `<option value="${s}">${isSpecPool ? 'ĐB ' : 'Số '}${s}</option>`;
      }).join('');
      sel.dataset.pool = type + ':' + CVN.matrixTrend.pool;
    }
    sel.value = curStr;
  }

  const rangeSpan = document.getElementById('matrixTrendRangeLabel');
  if (rangeSpan) rangeSpan.textContent = isSpecPool ? `ĐB 01–${PAD2[maxN]}` : `01–${PAD2[maxN]}`;

  if (!canvasOnly) renderMatrixForecastHeatmap();

  if (!rows.length) {
    const met = document.getElementById('matrixTrendMetrics');
    if (met) met.innerHTML = '<div class="matrix-metric-item" style="grid-column:1/-1;color:var(--muted)">Đang chờ dữ liệu lịch sử để vẽ xu hướng Hawkes &amp; KDE...</div>';
    return;
  }

  const metrics = computeNumberTrendMetrics(rows, curNum, CVN.matrixTrend.pool, type);
  drawHawkesCanvas(document.getElementById('matrixTrendHawkesCanvas'), metrics);
  drawKdeCanvas(document.getElementById('matrixTrendKdeCanvas'), metrics);

  if (!canvasOnly) {
    const hBadge = document.getElementById('matrixTrendHawkesBadge');
    if (hBadge) hBadge.textContent = `α=${metrics.alpha} · β=${metrics.beta}`;
    const kBadge = document.getElementById('matrixTrendKdeBadge');
    if (kBadge) kBadge.textContent = `bw=${metrics.bw} · gap=${metrics.currentGap}`;
    const metEl = document.getElementById('matrixTrendMetrics');
    if (metEl) {
      const darkSurf = isAnalyticsDarkSurface();
      const kdeTag = metrics.kde.currentKde >= Math.max(0.001, metrics.kde.maxVal * 0.65) ? 'cao' : (metrics.kde.currentKde >= metrics.kde.maxVal * 0.3 ? 'trung bình' : 'thấp');
      const hawkesTag = metrics.hawkes.currentLambda >= metrics.baselineLambda * 1.35 ? 'BURST cao' : (metrics.hawkes.currentLambda >= metrics.baselineLambda * 0.7 ? 'ổn định' : 'thấp');
      const lamCol = darkSurf ? '#00f0ff' : '#0284c7';
      const kdeCol = darkSurf ? '#ff4da6' : '#db2777';
      const gapCol = darkSurf ? 'var(--green)' : '#15803d';
      metEl.innerHTML = `
        <div class="matrix-metric-item"><small>Hawkes λ hiện tại</small><b style="color:${lamCol}">${metrics.hawkes.currentLambda.toFixed(2)} <span style="font-size:.58rem;color:var(--muted)">(${hawkesTag})</span></b></div>
        <div class="matrix-metric-item"><small>KDE tại gap hiện tại</small><b style="color:${kdeCol}">${metrics.kde.currentKde.toFixed(3)} <span style="font-size:.58rem;color:var(--muted)">(${kdeTag})</span></b></div>
        <div class="matrix-metric-item"><small>Gap hiện tại</small><b style="color:${gapCol}">${metrics.currentGap} kỳ</b></div>
        <div class="matrix-metric-item"><small>Gap trung bình</small><b>${metrics.kde.avgGap.toFixed(1)} kỳ</b></div>
        <div class="matrix-metric-item"><small>Số lần xuất hiện</small><b>${metrics.count} / ${metrics.totalDraws} kỳ</b></div>
        <div class="matrix-metric-item"><small>Phân loại</small><div><span class="regime-badge ${metrics.clsInfo.cls}">${metrics.clsInfo.label}</span></div></div>
        <div class="matrix-metric-item"><small>Trạng thái</small><b style="color:${metrics.stateColor}">${metrics.stateLabel}</b></div>
      `;
    }
  }
}

Actions['matrix-trend-pool'] = el => {
  if (!CVN.matrixTrend) CVN.matrixTrend = { pool: 'main', num: '01' };
  CVN.matrixTrend.pool = el.dataset.pool === 'spec' ? 'spec' : 'main';
  CVN.matrixTrend.num = '01';
  renderMatrixTrendPanel();
};

Actions['matrix-heatmap-mode'] = el => {
  if (!CVN.matrixHeatmap) CVN.matrixHeatmap = { mode: 'hybrid', collapsed: false };
  const m = el.dataset.mode;
  CVN.matrixHeatmap.mode = (m === 'hawkes' || m === 'kde') ? m : 'hybrid';
  CVN.matrixHeatmap.collapsed = false;
  renderMatrixForecastHeatmap();
};

Actions['matrix-heatmap-toggle'] = () => {
  if (!CVN.matrixHeatmap) CVN.matrixHeatmap = { mode: 'hybrid', collapsed: false };
  CVN.matrixHeatmap.collapsed = !CVN.matrixHeatmap.collapsed;
  renderMatrixForecastHeatmap();
};

Actions['matrix-heatmap-pick'] = el => {
  const num = el.dataset.num;
  if (!num) return;
  if (!CVN.matrixTrend) CVN.matrixTrend = { pool: 'main', num: '01' };
  CVN.matrixTrend.num = num;
  renderMatrixTrendPanel();
};

Actions['matrix-heatmap-lock-cur'] = () => {
  const type = _getTrendActiveGame(), cfg = CVN.GAMES[type] || CVN.GAMES.lotto;
  const st = CVN.tabStates[type];
  if (!st) return;
  const poolType = (type === 'lotto' && CVN.matrixTrend?.pool === 'spec') ? 'spec' : 'main';
  const curNum = CVN.matrixTrend?.num || '01';
  if (poolType === 'spec') {
    st.specLock = st.specLock === curNum ? '' : curNum;
    Utils.toast(st.specLock ? `Đã khóa ĐB ${curNum} (${cfg.name})` : `Đã bỏ khóa ĐB ${curNum}`, 'info', 2200);
  } else {
    const arr = (st.mainLock || []).slice();
    while (arr.length < cfg.size) arr.push('');
    const idx = arr.indexOf(curNum);
    if (idx >= 0) {
      arr[idx] = '';
      Utils.toast(`Đã bỏ khóa số ${curNum}`, 'info', 2200);
    } else {
      const emptyIdx = arr.findIndex(v => !v);
      if (emptyIdx === -1) {
        Utils.toast(`Đã khóa đủ ${cfg.size} số chính (${arr.join(', ')}) — bỏ bớt 1 ô trước khi thêm`, 'warning', 3200);
        return;
      }
      arr[emptyIdx] = curNum;
      Utils.toast(`Đã khóa số ${curNum} vào ô #${emptyIdx + 1} (${cfg.name})`, 'success', 2200);
    }
    st.mainLock = arr;
  }
  if (type === CVN.currentType) {
    renderLockInputs();
    saveTabState();
    renderMatrix();
  }
  renderMatrixForecastHeatmap();
};

document.addEventListener('change', e => {
  if (e.target && e.target.id === 'matrixTrendNumSelect') {
    if (!CVN.matrixTrend) CVN.matrixTrend = { pool: 'main', num: '01' };
    CVN.matrixTrend.num = e.target.value || '01';
    renderMatrixTrendPanel();
  }
});
