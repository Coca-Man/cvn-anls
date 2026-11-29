"use strict";
/* ==================================================================
   CVN SYSTEM — HUB, ADMIN, STATS, TREND, BACKTEST, WHEELING, LEDGER (V261129.1)
   ================================================================== */


/* ═══ 5.1 — DATA HELPERS & ACTIONS (UPLOAD / EXPORT / PUSH) ═══ */
const VN_WEEKDAYS=['CN','T2','T3','T4','T5','T6','T7'];
function normalizeDrawDateStr(raw){
  if(!raw) return { date:'', bareDate:'', sortKey:0 };
  let s=String(raw).replace(/^\uFEFF/,'').replace(/\s*\((?:535|645|655|lotto|mega|power)\)\s*$/i,'').trim();
  const timeTagM=s.match(/\b(\d{1,2}h(?:\d{2})?)\b/i);
  const timeTag=timeTagM?` (${timeTagM[1].toLowerCase()})`:'';
  const dm=s.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if(dm){
    const d=parseInt(dm[1],10), m=parseInt(dm[2],10), y=parseInt(dm[3],10);
    const dt=new Date(y,m-1,d);
    if(y>=2000&&y<=2100&&dt.getFullYear()===y&&dt.getMonth()===m-1&&dt.getDate()===d){
      const wd=VN_WEEKDAYS[dt.getDay()];
      const bare=`${PAD2[d]}/${PAD2[m]}/${y}`;
      return { date:`${wd}, ${bare}${timeTag}`.slice(0,40), bareDate:bare, sortKey:y*10000+m*100+d };
    }
    return { date:'', bareDate:'', sortKey:0 };
  }
  const ym=s.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if(ym){
    const y=parseInt(ym[1],10), m=parseInt(ym[2],10), d=parseInt(ym[3],10);
    const dt=new Date(y,m-1,d);
    if(y>=2000&&y<=2100&&dt.getFullYear()===y&&dt.getMonth()===m-1&&dt.getDate()===d){
      const wd=VN_WEEKDAYS[dt.getDay()];
      const bare=`${PAD2[d]}/${PAD2[m]}/${y}`;
      return { date:`${wd}, ${bare}${timeTag}`.slice(0,40), bareDate:bare, sortKey:y*10000+m*100+d };
    }
    return { date:'', bareDate:'', sortKey:0 };
  }
  const clean=s.replace(/\s+/g,' ').trim().slice(0,40);
  const sm=clean.match(/(\d{1,2})[\/\-](\d{1,2})/);
  return { date:clean, bareDate:sm?`${PAD2[parseInt(sm[1],10)||0]}/${PAD2[parseInt(sm[2],10)||0]}`:clean, sortKey:0 };
}
function extractExplicitGameTag(line){
  const s=String(line||'').toLowerCase();
  if(/\(\s*535\s*\)|\b5\s*\/\s*35\b|\blotto(?:\s*5\/?35)?\b/i.test(s)) return 'lotto';
  if(/\(\s*645\s*\)|\b6\s*\/\s*45\b|\bmega(?:\s*6\/?45)?\b/i.test(s)) return 'mega';
  if(/\(\s*655\s*\)|\b6\s*\/\s*55\b|\bpower(?:\s*6\/?55)?\b/i.test(s)) return 'power';
  return '';
}
function inferLineGameType(mainNums,hasSpecCol,specVal,explicitTag,fallbackType='lotto'){
  if(explicitTag&&CVN.GAMES[explicitTag]) return explicitTag;
  const maxN=mainNums.length?Math.max(...mainNums):0;
  if(mainNums.length===5&&maxN<=35&&(!hasSpecCol||(Number.isFinite(specVal)&&specVal>=1&&specVal<=12))) return 'lotto';
  if(mainNums.length===6&&(hasSpecCol||maxN>45)) return 'power';
  if(mainNums.length>=7&&mainNums.slice(0,6).every(v=>v>=1&&v<=55)) return 'power';
  if(mainNums.length===6&&!hasSpecCol&&maxN<=45) return 'mega';
  return CVN.GAMES[fallbackType]?fallbackType:'lotto';
}
function detectGameTypeFromLines(lines,fileName='',fallbackType=CVN.currentType){
  const fname=(fileName||'').toLowerCase();
  if(fname.includes('535')||fname.includes('lotto')) return 'lotto';
  if(fname.includes('645')||fname.includes('mega')) return 'mega';
  if(fname.includes('655')||fname.includes('power')) return 'power';
  const votes={ lotto:0, mega:0, power:0 };
  for(let i=0;i<Math.min(30,lines.length);i++){
    const line=lines[i];
    const tag=extractExplicitGameTag(line);
    if(tag){ votes[tag]+=5; continue; }
    const parts=line.split(/[|\t]+/).map(p=>p.trim()).filter(Boolean);
    if(parts.length<2) continue;
    const nums=(parts[1].match(/\d+/g)||[]).map(n=>parseInt(n,10));
    if(nums.length<5) continue;
    const hasSpecCol=!!(parts[2]&&/\d+/.test(parts[2]));
    const spM=hasSpecCol?parts[2].match(/\d+/):null;
    const spV=spM?parseInt(spM[0],10):null;
    const guessed=inferLineGameType(nums.slice(0,Math.min(6,nums.length)),hasSpecCol,spV,'',fallbackType);
    if(guessed&&votes[guessed]!==undefined) votes[guessed]++;
  }
  const best=Object.entries(votes).sort((a,b)=>b[1]-a[1])[0];
  return (best&&best[1]>0)?best[0]:'';
}
function parseStructuredDrawLine(rawLine,forcedType='',fallbackType=CVN.currentType){
  const clean=String(rawLine||'').trim();
  if(!clean) return null;
  const parts=clean.split(/[|\t]+/).map(p=>p.trim()).filter(Boolean);
  if(parts.length<2) return null;
  const explicitTag=extractExplicitGameTag(clean);
  const nums=(parts[1].match(/\d+/g)||[]).map(n=>parseInt(n,10));
  const hasSpecCol=!!(parts[2]&&/\d+/.test(parts[2]));
  const spColM=hasSpecCol?parts[2].match(/\d+/):null;
  const spColVal=spColM?parseInt(spColM[0],10):null;
  const lineType=forcedType||inferLineGameType(nums,hasSpecCol,spColVal,explicitTag,fallbackType);
  const cfg=CVN.GAMES[lineType];
  if(!cfg||nums.length<cfg.size) return null;
  const rawMain=nums.slice(0,cfg.size);
  if(new Set(rawMain).size!==cfg.size||!rawMain.every(v=>Number.isFinite(v)&&v>=1&&v<=cfg.max)) return null;
  let spec=null;
  if(cfg.hasSpec){
    if(spColVal!==null) spec=spColVal;
    else if(nums.length>cfg.size) spec=nums[cfg.size];
    if(spec!==null&&(!Number.isFinite(spec)||spec<1||spec>cfg.specMax)) return null;
  } else if(hasSpecCol){
    return null;
  }
  const normDate=normalizeDrawDateStr(parts[0]);
  if(!normDate.date||!normDate.sortKey) return null;
  const mainNums=rawMain.slice().sort((a,b)=>a-b).map(v=>pad2(v));
  const rowItem={ date:normDate.date, main:mainNums };
  if(cfg.hasSpec&&spec!==null) rowItem.spec=pad2(spec);
  return { lineType, rowItem, bareDate:normDate.bareDate, sortKey:normDate.sortKey };
}
function stableSortDrawsDesc(items){
  return items.map((item,idx)=>({ item, idx, sortKey:normalizeDrawDateStr(item.date).sortKey }))
    .sort((a,b)=>{
      if(a.sortKey>0&&b.sortKey>0&&a.sortKey!==b.sortKey) return b.sortKey-a.sortKey;
      return a.idx-b.idx;
    }).map(x=>x.item);
}
function drawUniqueSig(row,bareDate=''){
  const bd=bareDate||normalizeDrawDateStr(row?.date||'').bareDate;
  const m=Array.isArray(row?.main)?row.main.join(','):'';
  const sp=row?.spec?('|'+row.spec):'';
  return `${bd}#${m}${sp}`;
}

Actions['pick-files']=()=>document.getElementById('multiFileInput').click();

document.getElementById('multiFileInput')?.addEventListener('change',async function(e){
  const files=e.target.files;
  if(!files||files.length===0) return;
  if(!isSuperUser()&&CVN.user.role!=='admin'){ Utils.toast('Chỉ Admin / Superadmin mới có quyền tải tệp dữ liệu','warning'); e.target.value=''; return; }
  const loaded=[]; const failed=[]; let processed=0; const total=files.length;
  const finish=()=>{
    const msg=(loaded.length>0||failed.length>0)
      ? `Đã đồng bộ: ${loaded.join(', ')||'0 tệp'}${failed.length?` · LỖI: ${failed.join(', ')}`:''}`
      : 'Không có tệp hợp lệ (kiểm tra định dạng Ngày | Số | ĐB)';
    Utils.toast(msg, failed.length?'error':(loaded.length?'success':'warning'), failed.length?8000:4500);
  };
  for(const file of Array.from(files)){
    try{
      const text=await file.text();
      const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
      const type=detectGameTypeFromLines(lines,file.name,CVN.currentType);
      if(!type){ processed++; if(processed===total) finish(); continue; }
      const parsed=[]; const seenSigs=new Set(); let rejected=0;
      lines.forEach(line=>{
        const res=parseStructuredDrawLine(line,type,type);
        if(res){
          const sig=drawUniqueSig(res.rowItem,res.bareDate);
          if(!seenSigs.has(sig)){
            seenSigs.add(sig);
            parsed.push(res.rowItem);
          }
        } else rejected++;
      });
      const drawLimit=typeof getMaxDrawLimit==='function'?getMaxDrawLimit():350;
      const limited=stableSortDrawsDesc(parsed).slice(0,drawLimit);
      if(limited.length>0){
        const curLen=(CVN.online[type]||[]).length;
        let useMerge=false;
        if(curLen>=20&&limited.length<curLen&&limited.length<150){
          const wantMerge=confirm(`Tệp "${file.name}" (${type.toUpperCase()}) chỉ có ${limited.length} kỳ, ít hơn dữ liệu hiện tại (${curLen} kỳ).\n\n• Nhấn OK để GỘP bổ sung vào dữ liệu cũ (khuyên dùng).\n• Nhấn Hủy để hỏi ghi đè toàn bộ.`);
          if(wantMerge){
            useMerge=true;
          } else {
            const wantOverwrite=confirm(`⚠️ Xác nhận GHI ĐÈ TOÀN BỘ ${curLen} kỳ của ${type.toUpperCase()} chỉ bằng ${limited.length} kỳ từ tệp "${file.name}"?\n\nNhấn OK để GHI ĐÈ, hoặc Hủy để BỎ QUA tệp này.`);
            if(!wantOverwrite){ processed++; if(processed===total) finish(); continue; }
          }
        }
        if(useMerge){
          let addedCount=0, finalLen=0;
          const tx=await CVN.db.ref('vietlott_matrix_data/'+type).transaction(cur=>{
            const existing=Array.isArray(cur)?cur:(CVN.online[type]||[]);
            const existingSigs=new Set(existing.map(o=>drawUniqueSig(o)));
            const unique=[];
            for(const nr of limited){
              const sig=drawUniqueSig(nr);
              if(!existingSigs.has(sig)){ existingSigs.add(sig); unique.push(nr); }
            }
            addedCount=unique.length;
            /* Gộp không bao giờ cắt bớt lịch sử đang có: chỉ giới hạn phần dữ liệu mới. */
            const merged=stableSortDrawsDesc([...unique,...existing]).slice(0,Math.max(drawLimit,existing.length));
            finalLen=merged.length;
            return merged;
          });
          if(tx.committed){
            await logAdminAction('data_updated',type,`file=${file.name}; merged=+${addedCount}; total=${finalLen}`);
            loaded.push(`${type.toUpperCase()} (+${addedCount} mới / ${finalLen} kỳ`+(rejected>0?`, bỏ ${rejected}`:'')+')');
          } else {
            failed.push(`${type.toUpperCase()}: gộp thất bại (quyền Firebase/Rules hoặc mất kết nối)`);
          }
        } else {
          await CVN.db.ref('vietlott_matrix_data/'+type).set(limited);
          await logAdminAction('data_updated',type,`file=${file.name}; rows=${limited.length}`);
          loaded.push(`${type.toUpperCase()} (${limited.length} kỳ`+(rejected>0?`, bỏ ${rejected}`:'')+')');
        }
      }
    }catch(err){
      console.warn('Import fail:',file.name,err);
      failed.push(`${file.name}: ${err?.code==='PERMISSION_DENIED'?'bị Firebase Rules từ chối':(err?.message||err)}`);
    }
    finally{ processed++; if(processed===total) finish(); }
  }
  e.target.value='';
});

Actions['export-cloud']=function(){
  let count=0;
  const exp=(type,filename)=>{
    const data=CVN.online[type]; if(!data||data.length===0) return;
    const text=data.map(r=>{ let line=`${r.date} | ${r.main.join(' ')}`; if(r.spec) line+=` | ${r.spec}`; return line; }).join('\n');
    Utils.downloadTextFile(filename,text); count++;
  };
  exp('lotto','535.txt'); exp('mega','645.txt'); exp('power','655.txt');
  if(count>0) logAdminAction('data_exported',CVN.currentType,`Xuất ${count} file .txt`);
  Utils.toast(count>0?`Đã xuất ${count} tệp`:'Không có dữ liệu',count>0?'success':'warning');
};

Actions['clear-current']=async function(){
  const isSuper=isSuperUser();
  if(!isSuper){ Utils.toast('Chỉ Superadmin mới có quyền xóa dữ liệu đài!','warning'); return; }
  if(!confirm(`Xoá toàn bộ dữ liệu đài ${CVN.currentType.toUpperCase()} trên Firebase?`)) return;
  try{
    const targetGame=CVN.currentType;
    await CVN.db.ref('vietlott_matrix_data/'+targetGame).remove();
    await logAdminAction('data_cleared',targetGame,'Removed all draws on Firebase');
    Utils.toast('Đã xoá dữ liệu','success');
  }
  catch(err){ Utils.toast('Lỗi: '+err.message,'error'); }
};

Actions['push-board']=async function(){
  const text=document.getElementById('boardRawInput').value.trim();
  if(!text){ Utils.toast(`Đã làm mới đài ${CVN.currentType.toUpperCase()}`,'info'); startSyncingDatabase(); return; }
  const forcedType=(CVN._boardForcedSnapshot&&text===CVN._boardForcedSnapshot&&CVN.GAMES[CVN._boardForcedType])?CVN._boardForcedType:'';
  const rawLines=text.split(/\r?\n/);
  const buckets={ lotto:[], mega:[], power:[] }; let rejected=0;
  for(const rawLine of rawLines){
    const clean=rawLine.trim(); if(!clean) continue;
    const res=parseStructuredDrawLine(clean,forcedType,CVN.currentType);
    if(!res){ rejected++; continue; }
    buckets[res.lineType].push(res.rowItem);
  }
  const activeGames=Object.keys(buckets).filter(g=>buckets[g].length>0);
  if(activeGames.length===0){ Utils.toast(`Không có dữ liệu hợp lệ${rejected>0?` (bỏ ${rejected})`:''}`,'warning'); return; }
  try{
    const summaries=[];
    const drawLimit=typeof getMaxDrawLimit==='function'?getMaxDrawLimit():350;
    for(const g of activeGames){
      const parsedNew=buckets[g]; let addedCount=0, totalCount=0;
      const tx=await CVN.db.ref('vietlott_matrix_data/'+g).transaction(cur=>{
        const existing=Array.isArray(cur)?cur:(CVN.online[g]||[]);
        const existingSigs=new Set(existing.map(o=>drawUniqueSig(o)));
        const unique=[];
        for(const nr of parsedNew){
          const sig=drawUniqueSig(nr);
          if(!existingSigs.has(sig)){ existingSigs.add(sig); unique.push(nr); }
        }
        addedCount=unique.length;
        /* Gộp không bao giờ cắt bớt lịch sử đang có: chỉ giới hạn phần dữ liệu mới. */
        const keepLimit=Math.max(drawLimit,existing.length);
        const combined=stableSortDrawsDesc([...unique,...existing]);
        const sliced=combined.slice(0,keepLimit);
        totalCount=sliced.length;
        return sliced;
      });
      if(!tx.committed){ Utils.toast(`Giao dịch ${g.toUpperCase()} chưa xác nhận, thử lại.`,'warning'); return; }
      await logAdminAction('data_updated',g,`added=${addedCount}; total=${totalCount}`);
      summaries.push(`${g.toUpperCase()}: +${addedCount} (${totalCount} kỳ)`);
    }
    document.getElementById('boardRawInput').value='';
    CVN._boardForcedType=''; CVN._boardForcedSnapshot='';
    Utils.toast(`${summaries.join(' · ')}${rejected>0?` · bỏ ${rejected}`:''}`,'success',5000);
  }catch(err){ Utils.toast('Lỗi: '+err.message,'error'); }
};

/* ═══ 5.2 — EXTRACTOR ═══ */
function syncExtractorCurrentOption(){
  const sel=document.getElementById('extractorGameTypeSelect');
  if(!sel||!sel.options||!sel.options[0]) return;
  const gName=CVN.GAMES[CVN.currentType]?.name||CVN.currentType.toUpperCase();
  sel.options[0].textContent=`📌 Theo đài hiện tại (${gName})`;
}
Actions['open-extractor']=function(){
  if(typeof resetModalPositionToChart==='function') resetModalPositionToChart('extractorModalBox');
  document.getElementById('extractorModalOverlay').style.display='flex';
  const sel=document.getElementById('extractorGameTypeSelect');
  if(sel){ sel.value='auto'; syncExtractorCurrentOption(); }
  const rawTab=document.querySelector('.extractor-tab[data-tab="raw"]');
  if(rawTab) Actions['extractor-tab'](rawTab);
};
Actions['close-extractor']=()=>{ document.getElementById('extractorModalOverlay').style.display='none'; };
Actions['reset-extractor']=()=>{
  document.getElementById('extractorRawInput').value='';
  document.getElementById('extractorOutputResult').textContent='Chưa có dữ liệu...';
  CVN._lastExtractedType=''; CVN._lastExtractedText='';
  const et=document.getElementById('extractorEditText'); if(et) et.value='';
  renderExtractorCells(8,true);
};
Actions['process-extractor']=function(){
  const text=document.getElementById('extractorRawInput').value, out=document.getElementById('extractorOutputResult');
  if(!text.trim()){ out.textContent='Vui lòng dán dữ liệu!'; return; }
  const selVal=document.getElementById('extractorGameTypeSelect').value;
  const type=(selVal&&selVal!=='auto'&&CVN.GAMES[selVal])?selVal:CVN.currentType;
  const cfg=CVN.GAMES[type]||CVN.GAMES.lotto;
  const anchorRe=/(?:(?:(?:T[2-7]|CN|Thứ\s*(?:[2-7]|Hai|Ba|Tư|Tu|Năm|Nam|Sáu|Sau|Bảy|Bay)|Chủ\s*Nhật|Chu\s*Nhat)[,\s.\-]*)\s*)?(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})/gi;
  const anchors=[]; let m;
  while((m=anchorRe.exec(text))!==null){
    anchors.push({ index:m.index, end:anchorRe.lastIndex, full:m[0], dateToken:m[1] });
  }
  const results=[], seenSigs=new Set();
  for(let i=0;i<anchors.length;i++){
    const a=anchors[i], nextIdx=(i+1<anchors.length)?anchors[i+1].index:text.length;
    const norm=normalizeDrawDateStr(a.full);
    if(!norm.date||norm.sortKey===0) continue;
    let phanCon=text.slice(a.end,nextIdx)
      .replace(/[≈~].*$/,'')
      .split(/\d{1,3}(?:[.,]\d{3}){2,}/)[0]
      .replace(/\b\d{1,2}h(?:\d{2})?\b/gi,' ')
      .replace(/\b\d{1,2}:\d{2}\b/g,' ')
      .replace(/#\d+\b/g,' ')
      .trim();
    const rawNums=(phanCon.match(/\b\d{1,2}\b/g)||[]).map(n=>parseInt(n,10));
    const mainPool=[], seen=new Set(); let specNum=null;
    for(const v of rawNums){
      if(mainPool.length<cfg.size){
        if(v>=1&&v<=cfg.max&&!seen.has(v)){ seen.add(v); mainPool.push(v); }
      } else if(cfg.hasSpec&&specNum===null){
        if(v>=1&&v<=cfg.specMax&&(cfg.specSeparate||!seen.has(v))) specNum=v;
      }
      if(mainPool.length===cfg.size&&(!cfg.hasSpec||specNum!==null)) break;
    }
    if(mainPool.length!==cfg.size) continue;
    const mainSorted=mainPool.sort((a,b)=>a-b).map(v=>pad2(v));
    const specStr=(cfg.hasSpec&&specNum!==null)?pad2(specNum):null;
    const rowItem=specStr?{ date:norm.date, main:mainSorted, spec:specStr }:{ date:norm.date, main:mainSorted };
    const sig=drawUniqueSig(rowItem,norm.bareDate);
    if(seenSigs.has(sig)) continue;
    seenSigs.add(sig);
    results.push(rowItem);
  }
  const ordered=stableSortDrawsDesc(results);
  const formatted=ordered.length===0?'Không tìm thấy dữ liệu hợp lệ!':ordered.map(r=>r.spec?`${r.date} | ${r.main.join(' ')} | ${r.spec}`:`${r.date} | ${r.main.join(' ')}`).join('\n');
  out.textContent=formatted;
  CVN._lastExtractedType=ordered.length?type:'';
  CVN._lastExtractedText=ordered.length?formatted:'';
};
Actions['push-extracted']=function(){
  const out=document.getElementById('extractorOutputResult').textContent.trim();
  if(!out||out==='Chưa có dữ liệu...'||out.startsWith('Vui lòng')||out.startsWith('Không tìm thấy')||out.startsWith('⚠️')||out.startsWith('Chưa có dòng')){ Utils.toast('Chưa có kết quả hợp lệ','warning'); return; }
  const board=document.getElementById('boardRawInput');
  if(board) board.value=out;
  if(CVN._lastExtractedType&&out===CVN._lastExtractedText){
    CVN._boardForcedType=CVN._lastExtractedType;
    CVN._boardForcedSnapshot=out;
  } else {
    CVN._boardForcedType=''; CVN._boardForcedSnapshot='';
  }
  Utils.toast('Đang nạp dữ liệu vào ma trận…','info',1800);
  Actions['push-board']();
};
/* ── YC05: Web-data 3 tab (văn bản thô · bảng số · sửa dữ liệu) ── */
function extractorSelectedType(){
  const v=document.getElementById('extractorGameTypeSelect')?.value;
  return (v&&v!=='auto'&&CVN.GAMES[v])?v:CVN.currentType;
}
function extractorRowsToText(type){
  const rows=CVN.online[type]||[];
  return rows.map(r=>{
    const date=(typeof normalizeDrawDateStr==='function'?normalizeDrawDateStr(r.date).date:'')||r.date;
    return r.spec?`${date} | ${(r.main||[]).join(' ')} | ${r.spec}`:`${date} | ${(r.main||[]).join(' ')}`;
  }).join('\n');
}
function extractorCellsRowHtml(type){
  const cfg=CVN.GAMES[type];
  const wdOpts=['',...VN_WEEKDAYS].map(w=>`<option value="${w}">${w||'Tự'}</option>`).join('');
  const cellInput=`<input class="ext-num" inputmode="numeric" maxlength="2" aria-label="số">`;
  const mains=Array.from({length:cfg.size},()=>cellInput).join('');
  const specCell=cfg.hasSpec?`<td><input class="ext-num ext-spec" inputmode="numeric" maxlength="2" aria-label="số đặc biệt"></td>`:'<td></td>';
  return `<tr><td><select class="ext-wd">${wdOpts}</select></td><td><input class="ext-date-native" type="date" min="2000-01-01" max="2100-12-31" aria-label="Chọn ngày quay"></td><td><div class="ext-main">${mains}</div></td>${specCell}<td><button type="button" class="ext-row-del" data-action="extractor-cells-remove" aria-label="Xoá dòng">✕</button></td></tr>`;
}
function renderExtractorCells(rows=8, force=false){
  const body=document.getElementById('extractorCellsBody'); if(!body) return;
  const type=extractorSelectedType(), cfg=CVN.GAMES[type];
  const head=document.getElementById('extCellsSpecHead');
  if(head) head.textContent=cfg.specSeparate?'ĐB+1':(cfg.hasSpec?'ĐB':'');
  if(!force&&body.children.length&&Hub._extCellsType===type) return;
  Hub._extCellsType=type;
  body.innerHTML=Array.from({length:Math.max(4,rows)},()=>extractorCellsRowHtml(type)).join('');
}
function fillExtractorEdit(){
  const ta=document.getElementById('extractorEditText'); if(!ta) return;
  ta.value=extractorRowsToText(extractorSelectedType());
}
function extractorCollectCellRows(){
  const type=extractorSelectedType(), cfg=CVN.GAMES[type], out=[], errors=[];
  const trs=[...document.querySelectorAll('#extractorCellsBody tr')];
  trs.forEach((tr,i)=>{
    const dateRaw=tr.querySelector('.ext-date-native')?.value.trim()||'';
    const nums=[...tr.querySelectorAll('.ext-main input')].map(inp=>parseInt(inp.value,10)).filter(n=>Number.isInteger(n));
    const spRaw=tr.querySelector('.ext-spec')?.value.trim()||'';
    if(!dateRaw&&!nums.length&&!spRaw) return;
    if(!dateRaw){ errors.push(`Dòng ${i+1}: thiếu Ngày`); return; }
    const norm=normalizeDrawDateStr(dateRaw);
    if(!norm.date||!norm.sortKey){ errors.push(`Dòng ${i+1}: Ngày "${dateRaw}" không hợp lệ`); return; }
    const wd=tr.querySelector('.ext-wd')?.value||'';
    if(wd&&!norm.date.startsWith(wd+',')){ errors.push(`Dòng ${i+1}: ${norm.date.split(',')[0]} không khớp Thứ đã chọn (${wd})`); return; }
    if(nums.length!==cfg.size||new Set(nums).size!==cfg.size){ errors.push(`Dòng ${i+1}: cần đúng ${cfg.size} số chính (không trùng)`); return; }
    if(nums.some(n=>n<1||n>cfg.max)){ errors.push(`Dòng ${i+1}: số chính ngoài 01-${pad2(cfg.max)}`); return; }
    let spec=null;
    if(cfg.hasSpec&&spRaw){ spec=parseInt(spRaw,10); if(!(spec>=1&&spec<=cfg.specMax)){ errors.push(`Dòng ${i+1}: số ĐB ngoài 01-${pad2(cfg.specMax)}`); return; } }
    if(cfg.specSeparate&&spec===null){ errors.push(`Dòng ${i+1}: 535 cần số ĐB`); return; }
    const row={ date:norm.date, main:[...nums].sort((a,b)=>a-b).map(n=>pad2(n)) };
    if(spec!==null) row.spec=pad2(spec);
    out.push(row);
  });
  return { type, cfg, out, errors };
}
Actions['extractor-tab']=function(el){
  const tab=el?.dataset?.tab||'raw';
  document.querySelectorAll('.extractor-tab').forEach(b=>b.classList.toggle('is-active',b.dataset.tab===tab));
  const panes={ raw:document.getElementById('extractorPaneRaw'), cells:document.getElementById('extractorPaneCells'), edit:document.getElementById('extractorPaneEdit') };
  Object.entries(panes).forEach(([k,p])=>{ if(p) p.style.display=(k===tab)?'flex':'none'; });
  if(tab==='cells') renderExtractorCells();
  if(tab==='edit') fillExtractorEdit();
};
Actions['extractor-cells-add']=function(){
  const body=document.getElementById('extractorCellsBody'); if(!body) return;
  body.insertAdjacentHTML('beforeend',extractorCellsRowHtml(extractorSelectedType()));
};
Actions['extractor-cells-remove']=function(el){
  const tr=el?.closest('tr'); if(tr) tr.remove();
};
Actions['extractor-cells-apply']=function(){
  const outEl=document.getElementById('extractorOutputResult');
  const { type, out, errors }=extractorCollectCellRows();
  if(errors.length){ if(outEl) outEl.textContent='⚠️ '+errors.join('\n'); Utils.toast(errors[0],'error',4500); return; }
  if(!out.length){ if(outEl) outEl.textContent='Chưa có dòng hợp lệ.'; return; }
  const ordered=stableSortDrawsDesc(out);
  const formatted=ordered.map(r=>r.spec?`${r.date} | ${r.main.join(' ')} | ${r.spec}`:`${r.date} | ${r.main.join(' ')}`).join('\n');
  if(outEl) outEl.textContent=formatted;
  CVN._lastExtractedType=type;
  CVN._lastExtractedText=formatted;
  Utils.toast(`Đã duyệt ${ordered.length} kỳ ${CVN.GAMES[type]?.name||type.toUpperCase()} — bấm 📥 NẠP để đưa vào ma trận`,'success',3500);
};
Actions['extractor-edit-save']=async function(){
  const ta=document.getElementById('extractorEditText'); if(!ta) return;
  const type=extractorSelectedType();
  const lines=String(ta.value||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(!lines.length){ Utils.toast('Chưa có dữ liệu để lưu','warning'); return; }
  const parsed=[], bad=[], seen=new Set();
  lines.forEach((line,i)=>{
    const res=parseStructuredDrawLine(line,type,type);
    if(!res){ bad.push(i+1); return; }
    const sig=drawUniqueSig(res.rowItem,res.bareDate);
    if(seen.has(sig)) return;
    seen.add(sig);
    parsed.push(res.rowItem);
  });
  if(bad.length){ Utils.toast(`Có ${bad.length} dòng không hợp lệ (dòng ${bad.slice(0,5).join(', ')}${bad.length>5?'…':''})`,'error',5000); return; }
  const limited=stableSortDrawsDesc(parsed).slice(0, (typeof getMaxDrawLimit==='function'?getMaxDrawLimit():350));
  if(!limited.length){ Utils.toast('Không có dòng hợp lệ','warning'); return; }
  if(!confirm(`Ghi đè toàn bộ dữ liệu ${type.toUpperCase()} bằng ${limited.length} kỳ vừa sửa?\n\nDữ liệu cũ trên Firebase sẽ được thay thế.`)) return;
  if(!CVN.db){ Utils.toast('Chưa kết nối Firebase — không thể lưu','error'); return; }
  try{
    await CVN.db.ref('vietlott_matrix_data/'+type).set(limited);
    if(typeof logAdminAction==='function'){ try{ await logAdminAction('data_updated',type,`webdata_edit rows=${limited.length}`); }catch{} }
    CVN.online[type]=limited;
    if(typeof applyOnlineMatrixData==='function') applyOnlineMatrixData({ ...CVN.online, [type]:limited });
    ta.value=limited.map(r=>r.spec?`${r.date} | ${r.main.join(' ')} | ${r.spec}`:`${r.date} | ${r.main.join(' ')}`).join('\n');
    Utils.toast(`Đã lưu ${limited.length} kỳ ${type.toUpperCase()} — ma trận đã tải lại`,'success',4000);
  }catch(err){ Utils.toast('Lỗi khi lưu: '+(err?.message||err),'error',5000); }
};

/* ═══ 5.3 — ADMIN: ACCOUNTS & LOGS ═══ */
function resolveAccountUid(username){
  const acc=CVN.accounts[username];
  if(acc&&acc.uid) return acc.uid;
  const ua=CVN.userAccess||{};
  for(const uid of Object.keys(ua)){
    if(ua[uid]&&ua[uid].username===username) return uid;
  }
  return null;
}
let _renderAccRaf=0;
function scheduleRenderAccounts(){
  if(_renderAccRaf) return;
  const run=()=>{ _renderAccRaf=0; Actions['render-accounts']?.(); };
  /* Không dùng rAF khi tab đang ẩn: rAF bị treo nên danh sách tài khoản không vẽ ra
     cho tới khi người dùng quay lại tab (lỗi "vào trang quản trị phải F5 mới thấy"). */
  _renderAccRaf=(typeof document!=='undefined'&&document.hidden)
    ? setTimeout(run,16)
    : (typeof requestAnimationFrame==='function'?requestAnimationFrame(run):setTimeout(run,16));
}
function loadAdminPanels(){
  if(!CVN.db) return;
  if(CVN._adminUaRef) CVN._adminUaRef.off('value');
  const uaRef=CVN.db.ref('user_access'); CVN._adminUaRef=uaRef;
  uaRef.on('value',snap=>{ CVN.userAccess=snap.val()||{}; scheduleRenderAccounts(); });
  if(CVN._adminAccRef) CVN._adminAccRef.off('value');
  const accRef=CVN.db.ref('system_accounts'); CVN._adminAccRef=accRef;
  accRef.on('value',snap=>{ CVN.accounts=snap.val()||{}; scheduleRenderAccounts(); });
  /* Admin thường chỉ truy vấn được log lvl<=1 (rules chặn phần còn lại); Superadmin đọc tối đa 400 log gần nhất */
  if(CVN._adminLogRef) CVN._adminLogRef.off('value');
  const logBase=CVN.db.ref('login_history'), logRef=(isSuperUser()?logBase:logBase.orderByChild('lvl').endAt(1)).limitToLast(400);
  CVN._adminLogRef=logRef;
  logRef.on('value',snap=>{
    const logs=snap.val()||{}, arr=[]; for(const id in logs){ const item=logs[id]; item.id=id; arr.push(item); }
    arr.sort((a,b)=>a.id<b.id?1:-1);
    CVN.cachedAdminLogs=isSuperUser()?arr:arr.filter(l=>l.lvl!==2&&!(l.role&&(l.role.includes('Superadmin')||l.role.includes('Đại ca'))));
    renderAdminLogsPage(CVN.adminLogsPage);
  }, err=>Utils.toast('Lỗi tải nhật ký: '+err.message,'error'));
  if(CVN._adminAuditRef) CVN._adminAuditRef.off('value');
  const auditRef=CVN.db.ref('admin_audit').limitToLast(500);
  CVN._adminAuditRef=auditRef;
  auditRef.on('value',snap=>{
    const logs=[];
    snap.forEach(child=>{ const v=child.val(); if(v&&typeof v==='object') logs.push({ id:child.key, ...v }); });
    logs.sort((a,b)=>{
      const dt=(Number(b.createdAt)||0)-(Number(a.createdAt)||0);
      if(dt!==0) return dt;
      return b.id<a.id?-1:(b.id>a.id?1:0);
    });
    CVN.cachedAuditLogs=logs;
    renderAdminAudit(CVN.adminAuditPage||1);
  },err=>Utils.toast('Lỗi tải nhật ký quản trị: '+err.message,'error'));
  Actions['load-change-requests']();
  const donateOn=typeof isDonateEnabled==='function'?isDonateEnabled():true;
  const donateBox=document.getElementById('adminDonateBox');
  if(donateBox) donateBox.classList.toggle('hidden',!(donateOn&&isSuperUser()));
  if(donateOn&&isSuperUser()&&typeof loadAdminDonatePanel==='function') loadAdminDonatePanel();
}
const LEGACY_AUDIT_FALLBACK={
  password_changed:'profile_renamed',
  history_chunk_deleted:'log_deleted',
  data_exported:'data_updated',
  algo_updated:'data_updated',
  algo_reset:'data_updated',
  preset_applied:'data_updated',
  preset_saved:'data_updated',
  preset_deleted:'data_updated',
  weights_imported:'data_updated',
  weights_exported:'data_updated',
  backup_exported:'data_updated',
  backup_restored:'data_updated',
  code_exported:'data_updated',
  embeds_updated:'data_updated',
  accounts_exported:'account_status',
  logs_exported:'log_deleted',
  donate_approved:'rename_approved',
  donate_rejected:'rename_rejected',
  donate_revoked:'rename_rejected',
  donate_deleted:'log_deleted'
};
async function logAdminAction(action, target, details=''){
  if(!CVN.db||!CVN.user||!['admin','superadmin'].includes(CVN.user.role)) return;
  const now=Date.now();
  const cleanTarget=String(target||'').slice(0,64);
  const cleanDetails=String(details||'').slice(0,240);
  const entry={
    actorUid:CVN.user.uid,
    username:CVN.user.name,
    role:CVN.user.role,
    action,
    target:cleanTarget,
    details:cleanDetails,
    createdAt:now
  };
  let pushedKey=null;
  try{
    const ref=await CVN.db.ref('admin_audit').push(entry);
    pushedKey=ref?.key||null;
  }catch(err){
    const fbAction=LEGACY_AUDIT_FALLBACK[action];
    if(fbAction){
      try{
        const fbEntry={ ...entry, action:fbAction, details:(`[${action}] ${cleanDetails}`).trim().slice(0,240) };
        const ref2=await CVN.db.ref('admin_audit').push(fbEntry);
        pushedKey=ref2?.key||null;
        entry.action=fbAction; entry.details=fbEntry.details;
      }catch(err2){ console.warn('Không ghi được nhật ký quản trị (fallback):',err2); return; }
    } else {
      console.warn('Không ghi được nhật ký quản trị:',err);
      return;
    }
  }
  if(pushedKey){
    const cur=CVN.cachedAuditLogs||[];
    if(!cur.some(x=>x.id===pushedKey)){
      CVN.cachedAuditLogs=[{ id:pushedKey, ...entry }, ...cur].slice(0,500);
      if(typeof renderAdminAudit==='function') renderAdminAudit(1);
    }
  }
}
function loadMemberLogs(){
  if(!CVN.db) return;
  if(CVN._memberLogRef) CVN._memberLogRef.off('value');
  const ref=CVN.db.ref('login_history').orderByChild('username').equalTo(CVN.user.name).limitToLast(200);
  CVN._memberLogRef=ref;
  ref.on('value',snap=>{
    const logs=snap.val()||{}, arr=[]; for(const id in logs){ const item=logs[id]; item.id=id; arr.unshift(item); }
    CVN.cachedMemberLogs=arr; renderMemberLogsPage(CVN.memberLogsPage);
  }, err=>Utils.toast('Lỗi tải lịch sử: '+err.message,'error'));
}
const ADMIN_AUDIT_LABELS={
  account_created:'Cấp tài khoản', account_status:'Khóa/Mở TK', account_role:'Đổi vai trò', account_deleted:'Xóa tài khoản',
  rename_approved:'Duyệt đổi tên', rename_rejected:'Từ chối đổi tên', profile_renamed:'Đổi tên TK', password_changed:'Đổi mật khẩu',
  data_updated:'Cập nhật KQ', data_cleared:'Xóa dữ liệu đài', data_exported:'Xuất .TXT',
  logs_cleared:'Xóa hết nhật ký', log_deleted:'Xóa dòng nhật ký', history_chunk_deleted:'Xóa mục dự đoán',
  algo_updated:'Lưu thuật toán', algo_reset:'Mặc định thuật toán', preset_applied:'Áp dụng Preset',
  preset_saved:'Lưu Preset', preset_deleted:'Xóa Preset', weights_imported:'Nhập JSON cấu hình', weights_exported:'Xuất JSON cấu hình',
  backup_exported:'Sao lưu JSON', backup_restored:'Khôi phục JSON', code_exported:'Xuất Code HTML',
  embeds_updated:'Cập nhật nhúng', accounts_exported:'Xuất DS tài khoản', logs_exported:'Xuất nhật ký',
  donate_approved:'Duyệt Donate', donate_rejected:'Từ chối Donate', donate_revoked:'Thu hồi Donate', donate_deleted:'Xóa yêu cầu Donate'
};
function isDonateAuditEntry(log){
  const action=String(log?.action||'');
  const details=String(log?.details||'');
  return action.startsWith('donate_')||/\[donate_[^\]]+\]/.test(details);
}
function getVisibleAdminAuditLogs(){
  const logs=CVN.cachedAuditLogs||[];
  return typeof isDonateEnabled==='function'&&!isDonateEnabled()?logs.filter(log=>!isDonateAuditEntry(log)):logs;
}
function renderAdminAudit(page=CVN.adminAuditPage||1){
  const target=document.getElementById('adminAuditListArea');
  if(!target) return;
  const logs=getVisibleAdminAuditLogs(), perPage=CVN.AUDIT_PER_PAGE||15;
  const totalPages=Math.max(1,Math.ceil(logs.length/perPage));
  const p=Utils.clamp(page,1,totalPages);
  CVN.adminAuditPage=p;
  const start=(p-1)*perPage, items=logs.slice(start,start+perPage);
  let html='<div style="flex:1;overflow:auto;min-height:0"><table class="admin-table"><thead><tr><th>STT</th><th>Thời gian</th><th>Người thực hiện</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead><tbody>';
  if(!items.length){
    html+='<tr><td colspan="6" style="padding:12px;color:var(--muted)">Chưa có thao tác quản trị được ghi nhận.</td></tr>';
  } else {
    html+=items.map((log,index)=>{
      const stt=start+index+1;
      const when=log.createdAt?new Date(log.createdAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'-';
      const actRaw=String(log.action||'');
      const actLabel=ADMIN_AUDIT_LABELS[actRaw]||actRaw;
      return `<tr><td style="color:var(--yellow);font-weight:700">${stt}</td><td style="white-space:nowrap">${escapeHtml(when)}</td><td style="color:var(--glow);font-weight:700">${escapeHtml(log.username||'')}</td><td title="${escapeAttr(actRaw)}" style="color:var(--green);font-weight:700;white-space:nowrap">${escapeHtml(actLabel)}</td><td>${escapeHtml(log.target||'')}</td><td style="text-align:left">${escapeHtml(log.details||'')}</td></tr>`;
    }).join('');
  }
  html+='</tbody></table></div>';
  html+=`<div style="flex-shrink:0;padding-top:4px;border-top:1px solid #232330"><div style="text-align:center;font-size:.62rem;color:var(--muted);padding:4px 0">Trang <b style="color:var(--glow)">${p}</b>/<b>${totalPages}</b> · Tổng <b style="color:var(--yellow)">${logs.length}</b></div>`;
  if(totalPages>1){
    html+='<div class="pagination-bar" style="margin-top:2px;margin-bottom:0">';
    html+=pageBtn(p===1?null:p-1,'‹','admin-audit-page');
    const maxBtns=7; let s=Math.max(1,p-3), e=Math.min(totalPages,s+maxBtns-1); s=Math.max(1,e-maxBtns+1);
    if(s>1) html+='<span style="color:var(--muted);padding:0 3px">…</span>';
    for(let i=s;i<=e;i++) html+=`<button class="page-btn ${i===p?'active':''}" data-action="admin-audit-page" data-page="${i}">${i}</button>`;
    if(e<totalPages) html+='<span style="color:var(--muted);padding:0 3px">…</span>';
    html+=pageBtn(p===totalPages?null:p+1,'›','admin-audit-page');
    html+='</div>';
  }
  html+='</div>';
  target.innerHTML=html;
}
Actions['admin-audit-page']=el=>renderAdminAudit(parseInt(el.dataset.page,10)||1);
Actions['refresh-admin-audit']=async function(){
  if(!CVN.db||!['admin','superadmin'].includes(CVN.user.role)) return;
  try{
    const snap=await CVN.db.ref('admin_audit').limitToLast(500).once('value');
    const logs=[];
    snap.forEach(child=>{ const v=child.val(); if(v&&typeof v==='object') logs.push({ id:child.key, ...v }); });
    logs.sort((a,b)=>{ const dt=(Number(b.createdAt)||0)-(Number(a.createdAt)||0); return dt!==0?dt:(b.id<a.id?-1:(b.id>a.id?1:0)); });
    CVN.cachedAuditLogs=logs;
    renderAdminAudit(1);
    Utils.toast(`Đã tải lại ${getVisibleAdminAuditLogs().length} nhật ký quản trị`,'info',2000);
  }catch(err){ Utils.toast('Lỗi tải lại: '+err.message,'error'); }
};
Actions['export-admin-audit']=function(){
  const logs=getVisibleAdminAuditLogs();
  if(!logs.length){ Utils.toast('Chưa có dữ liệu trong bộ nhớ — hãy mở mục Nhật ký quản trị để tải xong rồi xuất lại','warning',3500); return; }
  const quote=value=>Utils.csvCell(value);
  const lines=['Thời gian,Người thực hiện,Vai trò,Thao tác,Đối tượng,Chi tiết'];
  logs.forEach(log=>lines.push([new Date(log.createdAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}),log.username,log.role,log.action,log.target,log.details].map(quote).join(',')));
  Utils.downloadTextFile(`nhat_ky_quan_tri_${new Date().toISOString().slice(0,10)}.csv`,'\uFEFF'+lines.join('\n'));
  Utils.toast('Đã xuất nhật ký quản trị','success');
};
function getMergedAccounts(){
  const merged={};
  Object.keys(CVN.accounts||{}).forEach(k=>{ merged[k]={ ...CVN.accounts[k] }; });
  Object.keys(CVN.userAccess||{}).forEach(uid=>{
    const u=CVN.userAccess[uid];
    if(u&&u.username&&!merged[u.username]) merged[u.username]={ uid, role:u.role||'member', status:u.status||'active' };
    else if(u&&u.username&&merged[u.username]&&!merged[u.username].uid) merged[u.username].uid=uid;
  });
  return merged;
}
Actions['render-accounts']=function(){
  const search=(document.getElementById('searchAccInput')?.value||'').toLowerCase().trim();
  const isSuper=isSuperUser(), isAdmin=CVN.user.role==='admin';
  const merged=getMergedAccounts();
  const sorted=Object.keys(merged).sort((a,b)=>{ const sa=(merged[a]?.role==='superadmin')?0:1, sb=(merged[b]?.role==='superadmin')?0:1; return sa-sb||a.localeCompare(b); });
  const allKeys=Object.keys(merged);
  const activeCnt=allKeys.filter(k=>(merged[k].status||'active')==='active').length;
  const lockedCnt=allKeys.length-activeCnt;
  let html=`<div class="admin-stat-strip"><span class="admin-stat-chip">Tổng tài khoản:<b>${allKeys.length}</b></span><span class="admin-stat-chip">Hoạt động:<b style="color:var(--green)">${activeCnt}</b></span><span class="admin-stat-chip">Đang khóa:<b style="color:var(--orange)">${lockedCnt}</b></span></div><table class="admin-table"><tr><th style="width:5%">STT</th><th style="width:25%">Tài khoản</th><th style="width:18%">Vai trò</th><th style="width:18%">Trạng thái</th><th style="width:34%">Hành động</th></tr>`;
  let stt=1;
  for(const acc of sorted){
    const data=merged[acc], role=data.role||'member', status=data.status||'active', isTargetSuper=role==='superadmin', isSelf=acc===CVN.user.name;
    if(isTargetSuper&&!isSuper) continue;
    if(search&&!acc.includes(search)&&!role.toLowerCase().includes(search)) continue;
    let lockBtn='';
    if(!isTargetSuper){
      const canLock=isSuper||(isAdmin&&role==='member'&&!isSelf), lockText=status==='locked'?'🔓 Mở':'🔒 Khóa', cls=status==='locked'?'btn-lock-action locked':'btn-lock-action';
      lockBtn=canLock ? `<button class="${cls}" data-action="toggle-lock" data-user="${escapeAttr(acc)}">${lockText}</button>` : `<button class="${cls}" disabled style="opacity:.35;cursor:not-allowed">${lockText}</button>`;
    }
    const canEditRole=isSuper&&!isTargetSuper, roleOpts=isTargetSuper ? `<option selected disabled>👑 Superadmin</option>` : `<option value="member" ${role==='member'?'selected':''}>Thành viên</option><option value="admin" ${role==='admin'?'selected':''}>Admin</option>`;
    const saveBtn=canEditRole?`<button class="btn-table-action" style="background:#007bff" data-action="update-role" data-user="${escapeAttr(acc)}">Lưu</button>`:'';
    const canDelete=!isTargetSuper&&!isSelf&&(isSuper||(isAdmin&&role==='member'));
    const delBtn=canDelete?`<button class="btn-table-action" style="background:var(--pink)" data-action="delete-account" data-user="${escapeAttr(acc)}">Xóa</button>`:'';
    html+=`<tr><td style="color:var(--yellow);font-weight:700">${stt++}</td><td><input class="admin-input admin-input-user" value="${escapeAttr(acc)}" disabled></td><td><select id="role_${escapeAttr(acc)}" class="admin-select-role" ${!canEditRole?'disabled':''}>${roleOpts}</select></td><td style="color:${status==='locked'?'var(--orange)':'var(--green)'};font-weight:700">${status==='locked'?'🔒 Khóa':'✓ Hoạt động'}</td><td><div class="admin-actions-flex-cell" style="justify-content:flex-start;padding-left:2px">${lockBtn}${saveBtn}${delBtn}</div></td></tr>`;
  }
  html+='</table>';
  const target=document.getElementById('accountsListArea'); if(target) target.innerHTML=html;
};
Actions['create-account']=async function(){
  const u=document.getElementById('newAccUser').value.trim().toLowerCase(), p=document.getElementById('newAccPass').value.trim(), r=document.getElementById('newAccRole').value;
  const isSuper=isSuperUser();
  if(!u||!p){ Utils.toast('Nhập đủ tên + mật khẩu','error'); return; }
  if(!/^[a-z0-9_]{3,32}$/.test(u)){ Utils.toast('Tên chỉ a-z, 0-9, _ (3-32)','error'); return; }
  if(p.length<6){ Utils.toast('Mật khẩu ≥ 6 ký tự','error'); return; }
  if(u===RESERVED_NAME){ Utils.toast('Không thể tạo trùng Superadmin','error'); return; }
  if(r==='superadmin'){ Utils.toast('Không thể cấp quyền Superadmin','warning'); return; }
  if(!isSuper&&r!=='member'){ Utils.toast('Admin thường chỉ được tạo tài khoản Thành viên','warning'); return; }
  if(Object.values(CVN.userAccess||{}).some(v=>v&&v.username===u)){ Utils.toast('Tên đã tồn tại trong user_access','error'); return; }
  try{ const snap=await CVN.db.ref('system_accounts/'+u).once('value'); if(snap.exists()){ Utils.toast('Tên đã tồn tại','error'); return; } }
  catch(err){ Utils.toast('Lỗi DB: '+err.message,'error'); return; }
  const secName='cvn-sec-'+Date.now(); let secApp=null, secCred=null;
  try{
    secApp=firebase.initializeApp(CVN.firebaseConfig,secName); const secAuth=secApp.auth();
    secCred=await secAuth.createUserWithEmailAndPassword(toAuthEmail(u),p);
    const newUid=secCred.user.uid;
    try{
      await CVN.db.ref('user_access/'+newUid).set({ username:u, role:r, status:'active' });
      await CVN.db.ref('system_accounts/'+u).set({ uid:newUid, role:r, status:'active' });
    }catch(dbErr){
      await CVN.db.ref('user_access/'+newUid).remove().catch(()=>{});
      await CVN.db.ref('system_accounts/'+u).remove().catch(()=>{});
      if(secCred?.user) await secCred.user.delete().catch(()=>{});
      throw dbErr;
    }finally{
      await secAuth.signOut().catch(()=>{});
    }
    await logAdminAction('account_created',u,`role=${r}; uid=${newUid}`);
    document.getElementById('newAccUser').value=''; document.getElementById('newAccPass').value=''; Utils.toast(`Đã cấp tài khoản [${u}] (${r})`,'success');
  }catch(err){ Utils.toast({ 'auth/email-already-in-use':'Tên đã tồn tại trên hệ thống Auth.', 'auth/weak-password':'Mật khẩu yếu (tối thiểu 6 ký tự).' }[err.code]||('Lỗi: '+err.message),'error',6000); }
  finally{ if(secApp){ try{ await secApp.delete(); }catch{} } }
};
Actions['toggle-lock']=async function(el){
  const user=el.dataset.user;
  if(user===CVN.user.name){ Utils.toast('Không thể thao tác với tài khoản này','error'); return; }
  const data=CVN.accounts[user]||{}, targetUid=resolveAccountUid(user);
  const role=data.role||(targetUid&&CVN.userAccess[targetUid]?.role)||'member';
  const curStatus=data.status||(targetUid&&CVN.userAccess[targetUid]?.status)||'active';
  const isSuper=isSuperUser();
  if(role==='superadmin'){ Utils.toast('Không thể thao tác với tài khoản Superadmin','error'); return; }
  if(!isSuper&&role!=='member'){ Utils.toast('Admin thường chỉ được khóa Thành viên','warning'); return; }
  const newStatus=curStatus==='active'?'locked':'active', act=newStatus==='locked'?'KHÓA':'MỞ KHÓA';
  if(!confirm(`${act} tài khoản [${user}]?`)) return;
  try{
    const tasks=[];
    if(targetUid) tasks.push(CVN.db.ref(`user_access/${targetUid}/status`).set(newStatus));
    if(CVN.accounts[user]) tasks.push(CVN.db.ref(`system_accounts/${user}/status`).set(newStatus));
    await Promise.all(tasks);
    await logAdminAction('account_status',user,`${curStatus} → ${newStatus}`);
    Utils.toast(`Đã ${act.toLowerCase()} [${user}]`,'success');
  }catch(err){ Utils.toast('Lỗi: '+err.message,'error'); }
};
Actions['update-role']=async function(el){
  const isSuper=isSuperUser();
  if(!isSuper){ Utils.toast('Chỉ Superadmin mới có quyền đổi vai trò!','warning'); return; }
  const user=el.dataset.user, roleEl=document.getElementById(`role_${user}`); if(!roleEl) return;
  const newRole=roleEl.value; if(newRole==='superadmin'){ Utils.toast('Không thể cấp quyền Superadmin','warning'); return; }
  const data=CVN.accounts[user]||{}, targetUid=resolveAccountUid(user);
  const oldRole=data.role||(targetUid&&CVN.userAccess[targetUid]?.role)||'member';
  try{
    const tasks=[];
    if(targetUid) tasks.push(CVN.db.ref(`user_access/${targetUid}/role`).set(newRole));
    if(CVN.accounts[user]) tasks.push(CVN.db.ref(`system_accounts/${user}/role`).set(newRole));
    await Promise.all(tasks);
    await logAdminAction('account_role',user,`${oldRole} → ${newRole}`);
    Utils.toast(`Đã đổi [${user}] → ${newRole}`,'success');
  }catch(err){ Utils.toast('Lỗi: '+err.message,'error'); }
};
Actions['delete-account']=async function(el){
  const user=el.dataset.user;
  if(user===CVN.user.name){ Utils.toast('Không thể xóa tài khoản này','error'); return; }
  const data=CVN.accounts[user]||{}, targetUid=resolveAccountUid(user);
  const role=data.role||(targetUid&&CVN.userAccess[targetUid]?.role)||'member';
  const isSuper=isSuperUser();
  if(role==='superadmin'){ Utils.toast('Không thể xóa tài khoản Superadmin','error'); return; }
  if(!isSuper&&role!=='member'){ Utils.toast('Admin thường chỉ được xoá Thành viên','warning'); return; }
  if(!confirm(`Xoá tài khoản [${user}] khỏi hệ thống?\n\n⚠️ Quyền truy cập trên DB sẽ bị thu hồi vĩnh viễn.`)) return;
  try{
    const tasks=[];
    if(CVN.accounts[user]) tasks.push(CVN.db.ref('system_accounts/'+user).remove());
    if(targetUid) tasks.push(CVN.db.ref('user_access/'+targetUid).remove());
    await Promise.all(tasks);
    await logAdminAction('account_deleted',user,`uid=${targetUid||'unknown'}; role=${role}`);
    Utils.toast(`Đã xoá [${user}]`,'success');
  }catch(err){ Utils.toast('Lỗi: '+err.message,'error'); }
};
Actions['export-accounts']=function(){
  const isSuper=isSuperUser(), merged=getMergedAccounts(), sorted=Object.keys(merged).sort((a,b)=>{ const sa=(merged[a]?.role==='superadmin')?0:1, sb=(merged[b]?.role==='superadmin')?0:1; return sa-sb||a.localeCompare(b); });
  let csv='\uFEFFSTT,Tên tài khoản,Vai trò,Trạng thái\n', stt=1;
  for(const acc of sorted){
    const data=merged[acc], role=data.role||'member'; if(role==='superadmin'&&!isSuper) continue;
    const roleLabel=role==='superadmin'?'Superadmin':role==='admin'?'Admin':'Thành viên';
    const statusLabel=data.status==='locked'?'Bị khóa':'Hoạt động';
    csv+=[stt++,acc,roleLabel,statusLabel].map(Utils.csvCell).join(',')+'\n';
  }
  Utils.downloadTextFile('Danh_Sach_Tai_Khoan.csv',csv); logAdminAction('accounts_exported','system_accounts',`rows=${stt-1}`); Utils.toast('Đã xuất danh sách','success');
};

/* ═══ 5.4 — LOG PAGINATION ═══ */
function renderAdminLogsPage(page){
  CVN.adminLogsPage=page; const logs=CVN.cachedAdminLogs, perPage=CVN.LOGS_PER_PAGE, totalPages=Math.max(1,Math.ceil(logs.length/perPage)), p=Utils.clamp(page,1,totalPages), start=(p-1)*perPage, items=logs.slice(start,start+perPage);
  let html=`<div style="flex:1;overflow-y:auto;min-height:0"><table class="admin-table"><tr><th style="width:10%">STT</th><th style="width:22%">Tên định danh</th><th style="width:20%">Vai trò</th><th style="width:28%">Mốc thời gian</th><th style="width:20%">Dữ liệu</th></tr>`;
  if(items.length===0) html+=`<tr><td colspan="5" style="padding:15px;color:var(--muted)">Trống nhật ký...</td></tr>`;
  else items.forEach((log,idx)=>{ const stt=start+idx+1, roleDisp=(log.role==='Đại ca tối cao'||log.role==='Đại ca')?'Superadmin':escapeHtml(log.role||''); html+=`<tr><td style="color:var(--yellow);font-weight:700">${stt}</td><td style="color:var(--glow);font-weight:700">${escapeHtml(log.username)}</td><td style="white-space:nowrap">${roleDisp}</td><td style="color:var(--yellow)">${escapeHtml(log.time)}</td><td><a href="#" style="color:var(--green);font-weight:700;text-decoration:none" data-action="view-log" data-key="${escapeAttr(log.id)}">Lịch sử</a></td></tr>`; });
  html+='</table></div>';
  html+=`<div style="flex-shrink:0;padding-top:4px;border-top:1px solid #232330"><div style="text-align:center;font-size:.62rem;color:var(--muted);padding:4px 0">Trang <b style="color:var(--glow)">${p}</b>/<b>${totalPages}</b> · Tổng <b style="color:var(--yellow)">${logs.length}</b></div>`;
  if(totalPages>1){
    html+='<div class="pagination-bar" style="margin-top:2px;margin-bottom:0">';
    html+=pageBtn(p===1?null:p-1,'‹');
    const maxBtns=7; let s=Math.max(1,p-3), e=Math.min(totalPages,s+maxBtns-1); s=Math.max(1,e-maxBtns+1);
    if(s>1) html+='<span style="color:var(--muted);padding:0 3px">…</span>';
    for(let i=s;i<=e;i++) html+=`<button class="page-btn ${i===p?'active':''}" data-action="admin-logs-page" data-page="${i}">${i}</button>`;
    if(e<totalPages) html+='<span style="color:var(--muted);padding:0 3px">…</span>';
    html+=pageBtn(p===totalPages?null:p+1,'›'); html+='</div>';
  }
  html+='</div>';
  const target=document.getElementById('logsListArea'); if(target) target.innerHTML=html;
}
function renderMemberLogsPage(page){
  CVN.memberLogsPage=page; const logs=CVN.cachedMemberLogs, perPage=CVN.LOGS_PER_PAGE, totalPages=Math.max(1,Math.ceil(logs.length/perPage)), p=Utils.clamp(page,1,totalPages), start=(p-1)*perPage, items=logs.slice(start,start+perPage);
  let html=`<div style="flex:1;overflow-y:auto;min-height:0"><table class="admin-table"><tr><th style="width:12%">STT</th><th>Mốc thời gian</th><th>Bộ số phân tích</th></tr>`;
  if(items.length===0) html+=`<tr><td colspan="3" style="padding:15px;color:var(--muted)">Trống lịch sử...</td></tr>`;
  else items.forEach((log,idx)=>{ const stt=start+idx+1; html+=`<tr><td style="color:var(--yellow);font-weight:700">${stt}</td><td style="color:var(--yellow);font-weight:700;padding:3px 4px">${escapeHtml(log.time)}</td><td><a href="#" style="color:var(--glow);font-weight:700;text-decoration:none" data-action="view-log" data-key="${escapeAttr(log.id)}">Xem bộ số</a></td></tr>`; });
  html+='</table></div>';
  html+=`<div style="flex-shrink:0;padding-top:4px;border-top:1px solid #232330"><div style="text-align:center;font-size:.62rem;color:var(--muted);padding:4px 0">Trang <b style="color:var(--glow)">${p}</b>/<b>${totalPages}</b> · Tổng <b style="color:var(--yellow)">${logs.length}</b></div>`;
  if(totalPages>1){
    html+='<div class="pagination-bar" style="margin-top:2px;margin-bottom:0">'; html+=pageBtn(p===1?null:p-1,'‹','member-logs-page');
    const maxBtns=7; let s=Math.max(1,p-3), e=Math.min(totalPages,s+maxBtns-1); s=Math.max(1,e-maxBtns+1);
    if(s>1) html+='<span style="color:var(--muted);padding:0 3px">…</span>';
    for(let i=s;i<=e;i++) html+=`<button class="page-btn ${i===p?'active':''}" data-action="member-logs-page" data-page="${i}">${i}</button>`;
    if(e<totalPages) html+='<span style="color:var(--muted);padding:0 3px">…</span>';
    html+=pageBtn(p===totalPages?null:p+1,'›','member-logs-page'); html+='</div>';
  }
  html+='</div>';
  const target=document.getElementById('memberSelfLogsArea'); if(target) target.innerHTML=html;
}
function pageBtn(target,label,action='admin-logs-page'){ return target===null ? `<button class="page-btn" disabled style="opacity:.35;cursor:not-allowed">${label}</button>` : `<button class="page-btn" data-action="${action}" data-page="${target}">${label}</button>`; }
Actions['admin-logs-page']=el=>renderAdminLogsPage(parseInt(el.dataset.page));
Actions['member-logs-page']=el=>renderMemberLogsPage(parseInt(el.dataset.page));

Actions['export-logs']=function(){
  const logs=CVN.cachedAdminLogs; if(!logs||logs.length===0){ Utils.toast('Chưa có dữ liệu trong bộ nhớ — hãy mở mục Nhật ký để tải xong rồi xuất lại','warning',3500); return; }
  const q=v=>Utils.csvCell(v);
  let csv='\uFEFFSTT,Tên định danh,Vai trò,Mốc thời gian,Tóm tắt\n';
  logs.forEach((log,idx)=>{ const roleDisp=(log.role==='Đại ca tối cao'||log.role==='Đại ca')?'Superadmin':(log.role||''), snapShort=log.snapshot?log.snapshot.replace(/[\r\n]+/g,' ').substring(0,100)+'...':'Chưa kích hoạt'; csv+=[idx+1,log.username,roleDisp,log.time,snapShort].map(q).join(',')+'\n'; });
  Utils.downloadTextFile('Nhat_Ky_Dang_Nhap.csv',csv); logAdminAction('logs_exported','login_history',`rows=${logs.length}`); Utils.toast('Đã xuất nhật ký','success');
};
Actions['clear-all-logs']=async function(){
  if(!isSuperUser()){ Utils.toast('Chỉ Superadmin mới xoá được nhật ký','warning'); return; }
  if(!confirm('Xoá TOÀN BỘ nhật ký đăng nhập?\n(không thể hoàn tác)')) return;
  try{
    await CVN.db.ref('login_history').remove();
    await logAdminAction('logs_cleared','login_history','Cleared all login history logs');
    CVN.sessionKey=null; CVN.viewingSessionKey=null; CVN.predictionCount=0; CVN.cachedLogSnapshot='Chưa kích hoạt Phân tích';
    Utils.toast('Đã xoá toàn bộ nhật ký','success');
  }
  catch(err){ Utils.toast('Lỗi: '+err.message,'error'); }
};

/* ═══ 5.5 — CHANGE REQUESTS & PROFILE (RBAC & FIREBASE RULES) ═══ */
Actions['direct-change-profile'] = async function() {
  if(CVN.user.name === 'xemchung') { Utils.toast('Tài khoản dùng chung không được đổi.', 'error'); return; }
  const isSuper = isSuperUser();
  const isAdmin = CVN.user.role === 'admin';
  const oldUser = document.getElementById('reqOldUser').value.trim().toLowerCase();
  const oldPass = document.getElementById('reqOldPass').value.trim();
  const rawNewUser = document.getElementById('reqNewUser').value.trim().toLowerCase();
  const newPass = document.getElementById('reqNewPass').value.trim();

  if(oldUser !== CVN.user.name) { Utils.toast('Tên đăng nhập hiện tại không khớp.', 'error'); return; }
  if(!oldPass) { Utils.toast('Vui lòng nhập mật khẩu hiện tại.', 'error'); return; }

  if(!isSuper && !isAdmin && rawNewUser && rawNewUser !== oldUser) {
    Utils.toast('Thành viên muốn đổi Tên đăng nhập vui lòng bấm "GỬI YÊU CẦU ĐỔI TÊN". Tại đây bạn có thể đổi Mật khẩu trực tiếp.', 'warning', 5000);
    return;
  }
  const targetUser = (isSuper || isAdmin) ? (rawNewUser || oldUser) : oldUser;
  const finalPass = newPass || oldPass;
  if(targetUser === oldUser && !newPass) { Utils.toast('Không có thông tin mới nào để cập nhật.', 'warning'); return; }
  if(!/^[a-z0-9_]{3,32}$/.test(targetUser)) { Utils.toast('Tên mới chỉ gồm a-z, 0-9, _ (3-32 ký tự).', 'error'); return; }
  if(targetUser !== oldUser && targetUser === RESERVED_NAME) { Utils.toast('Không thể đổi thành tên Superadmin.', 'error'); return; }
  if(newPass && newPass.length < 6) { Utils.toast('Mật khẩu mới phải từ 6 ký tự trở lên.', 'warning'); return; }

  const verify = await verifyCurrentPassword(oldPass);
  if(!verify.success) { Utils.toast(verify.error || 'Mật khẩu hiện tại không đúng.', 'error'); return; }

  try {
    if(targetUser === oldUser) {
      await CVN.auth.currentUser.updatePassword(finalPass);
      await logAdminAction('password_changed',oldUser,'Đổi mật khẩu trực tiếp');
      document.getElementById('reqOldPass').value = '';
      document.getElementById('reqNewPass').value = '';
      Utils.toast('Đã đổi mật khẩu thành công!', 'success', 4000);
      return;
    }
    const existSnap = await CVN.db.ref('system_accounts/' + targetUser).once('value');
    if(existSnap.exists()) { Utils.toast(`Tên [${targetUser}] đã tồn tại!`, 'error'); return; }
    if(!confirm(`Xác nhận đổi tên đăng nhập từ [${oldUser}] sang [${targetUser}]?\nHệ thống sẽ cập nhật trực tiếp mà không làm thay đổi UID.`)) return;

    // Thu thập danh sách log của chính tài khoản trước khi đổi username trong user_access
    const historySnap = await CVN.db.ref('login_history').orderByChild('username').equalTo(oldUser).once('value');
    const histKeys = [];
    historySnap.forEach(child => { if(child.val()?.uid === CVN.user.uid) histKeys.push(child.key); });

    await CVN.auth.currentUser.updateEmail(toAuthEmail(targetUser));
    if(newPass) await CVN.auth.currentUser.updatePassword(finalPass);

    try{
      await CVN.db.ref('user_access/' + CVN.user.uid + '/username').set(targetUser);
      await CVN.db.ref('system_accounts/' + targetUser).set({ uid: CVN.user.uid, role: CVN.user.role, status: 'active' });
      await CVN.db.ref('system_accounts/' + oldUser).remove().catch(() => {});
    }catch(dbErr){
      await CVN.auth.currentUser.updateEmail(toAuthEmail(oldUser)).catch(() => {});
      throw dbErr;
    }

    if(histKeys.length > 0) {
      await Promise.allSettled(histKeys.map(k => CVN.db.ref(`login_history/${k}/username`).set(targetUser)));
    }

    CVN.user.name = targetUser;
    CVN.user.email = toAuthEmail(targetUser);
    await logAdminAction('profile_renamed',oldUser,`new=${targetUser}`);
    applyRoleUI(CVN.user.role, targetUser);
    document.getElementById('reqOldUser').value = '';
    document.getElementById('reqOldPass').value = '';
    document.getElementById('reqNewUser').value = '';
    document.getElementById('reqNewPass').value = '';
    Utils.toast(`Đã cập nhật tài khoản thành [${targetUser}]!`, 'success', 5000);
  } catch(err) {
    const msg = err.code === 'auth/email-already-in-use'
      ? `Tên [${targetUser}] đã tồn tại trên Firebase Auth.`
      : (err.code === 'auth/operation-not-allowed' ? 'Firebase Auth chưa bật tính năng đổi Email hoặc Email/Password chưa được kích hoạt.' : err.message);
    Utils.toast('Lỗi cập nhật tài khoản: ' + msg, 'error', 6000);
  }
};

Actions['request-change-profile'] = async function() {
  if(CVN.user.name === 'xemchung') { Utils.toast('Tài khoản dùng chung không được đổi.', 'error'); return; }
  const oldUser = document.getElementById('reqOldUser').value.trim().toLowerCase();
  const oldPass = document.getElementById('reqOldPass').value.trim();
  const newUser = document.getElementById('reqNewUser').value.trim().toLowerCase();
  if(oldUser !== CVN.user.name) { Utils.toast('Tên hiện tại không khớp.', 'error'); return; }
  if(!oldPass) { Utils.toast('Vui lòng nhập mật khẩu hiện tại.', 'error'); return; }
  if(!newUser || newUser === oldUser) { Utils.toast('Yêu cầu này chỉ dành cho đổi TÊN đăng nhập. Muốn đổi mật khẩu hãy bấm "ĐỔI MẬT KHẨU NHANH".', 'warning', 6500); return; }
  if(!/^[a-z0-9_]{3,32}$/.test(newUser) || newUser === RESERVED_NAME) { Utils.toast('Tên mới chỉ gồm a-z, 0-9, _ (3-32 ký tự) và không trùng Superadmin.', 'error'); return; }
  const verify = await verifyCurrentPassword(oldPass);
  if(!verify.success) { Utils.toast(verify.error || 'Mật khẩu hiện tại không đúng.', 'error'); return; }
  try {
    await CVN.db.ref('change_requests').push({
      uid: CVN.user.uid,
      username: CVN.user.name,
      requestedUsername: newUser,
      type: 'username',
      status: 'pending',
      createdAt: Date.now()
    });
    Utils.toast('Đã gửi yêu cầu đổi tên lên Admin / Superadmin!', 'success', 5000);
    document.getElementById('reqOldPass').value = '';
    document.getElementById('reqNewUser').value = '';
    document.getElementById('reqNewPass').value = '';
  } catch(err) { Utils.toast('Lỗi gửi yêu cầu: ' + err.message, 'error'); }
};

function loadMemberChangeRequests() {
  if(!CVN.db || !CVN.user.uid || CVN.user.name === 'xemchung') return;
  const container = document.getElementById('memberChangeRequestsArea');
  if(!container) return;
  if(CVN._memberReqRef) CVN._memberReqRef.off('value');
  const ref = CVN.db.ref('change_requests').orderByChild('uid').equalTo(CVN.user.uid);
  CVN._memberReqRef = ref;
  ref.on('value', snap => {
    const reqs = snap.val() || {};
    const list = Object.keys(reqs).map(k => ({ id: k, ...reqs[k] })).sort((a,b) => (b.createdAt||0) - (a.createdAt||0));
    if(list.length === 0) {
      container.innerHTML = '<div style="color:var(--muted);font-size:.7rem;text-align:center">Chưa có yêu cầu đổi tên nào.</div>';
      return;
    }
    const statusMap = {
      pending: { text: '⏳ Chờ duyệt', color: 'var(--yellow)' },
      approved: { text: '✅ Đã duyệt — Sẵn sàng đổi', color: 'var(--green)' },
      rejected: { text: '❌ Đã từ chối', color: 'var(--pink)' },
      completed: { text: '🎉 Đã hoàn tất', color: 'var(--glow)' }
    };
    let html = '';
    list.forEach(r => {
      const st = statusMap[r.status] || { text: r.status || '—', color: 'var(--muted)' };
      const tStr = r.createdAt ? new Date(r.createdAt).toLocaleString('vi-VN', { timeZone:'Asia/Ho_Chi_Minh' }) : '';
      let actionHtml = '';
      if(r.status === 'approved') {
        actionHtml = `<div style="display:flex;gap:4px;align-items:center;margin-top:6px;flex-wrap:wrap">
          <input type="password" id="completePwd_${escapeAttr(r.id)}" class="admin-input" placeholder="Nhập mật khẩu hiện tại" style="flex:1;min-width:140px;height:24px;font-size:.66rem">
          <button class="btn-grant-action" style="height:24px;font-size:.62rem;padding:0 8px" data-action="complete-change" data-id="${escapeAttr(r.id)}" data-old="${escapeAttr(r.username)}" data-new="${escapeAttr(r.requestedUsername)}">⚡ HOÀN TẤT ĐỔI TÊN</button>
        </div>`;
      }
      html += `<div style="background:var(--bg-input);padding:6px 8px;border-radius:4px;margin-bottom:5px;border:1px solid var(--border);font-size:.7rem">
        <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap">
          <span><b>${escapeHtml(r.username)}</b> ➔ <b style="color:var(--glow)">${escapeHtml(r.requestedUsername)}</b></span>
          <span style="color:${st.color};font-weight:700">${st.text}</span>
        </div>
        <div style="color:var(--muted);font-size:.6rem;margin-top:2px">${escapeHtml(tStr)}${r.reviewedBy?` · Duyệt bởi: ${escapeHtml(r.reviewedBy)}`:''}</div>
        ${actionHtml}
      </div>`;
    });
    container.innerHTML = html;
  }, err => { container.innerHTML = `<div style="color:var(--pink);font-size:.68rem">Lỗi tải yêu cầu: ${escapeHtml(err.message)}</div>`; });
}

Actions['complete-change'] = async function(el) {
  const { id, old: oldUser, new: newUser } = el.dataset;
  const pwdEl = document.getElementById('completePwd_' + id);
  const pwd = pwdEl ? pwdEl.value.trim() : '';
  if(!pwd) { Utils.toast('Vui lòng nhập mật khẩu hiện tại để hoàn tất đổi tên.', 'warning'); return; }
  if(!/^[a-z0-9_]{3,32}$/.test(newUser) || newUser === RESERVED_NAME) { Utils.toast('Tên mới không hợp lệ.', 'error'); return; }
  const verify = await verifyCurrentPassword(pwd);
  if(!verify.success) { Utils.toast(verify.error || 'Mật khẩu hiện tại không đúng.', 'error'); return; }

  const btn = el, orig = btn.innerHTML; btn.disabled = true; btn.innerHTML = 'Đang xử lý...';
  const prevEmail = CVN.auth.currentUser?.email || toAuthEmail(oldUser);
  let emailUpdated = false, accessUpdated = false, newSysCreated = false;
  try {
    const [appSnap, existSnap] = await Promise.all([
      CVN.db.ref('rename_approvals/' + CVN.user.uid).once('value'),
      CVN.db.ref('system_accounts/' + newUser).once('value')
    ]);
    if(!appSnap.exists() || appSnap.val()?.username !== newUser) throw new Error('Không tìm thấy phê duyệt đổi tên hợp lệ từ Quản trị.');
    if(existSnap.exists()) throw new Error(`Tên [${newUser}] đã tồn tại trên hệ thống!`);

    const histSnap = await CVN.db.ref('login_history').orderByChild('username').equalTo(oldUser).once('value');
    const histKeys = [];
    histSnap.forEach(c => { if(c.val()?.uid === CVN.user.uid) histKeys.push(c.key); });

    await CVN.auth.currentUser.updateEmail(toAuthEmail(newUser));
    emailUpdated = true;
    await CVN.db.ref('user_access/' + CVN.user.uid + '/username').set(newUser);
    accessUpdated = true;
    await CVN.db.ref('system_accounts/' + newUser).set({ uid: CVN.user.uid, role: CVN.user.role || 'member', status: 'active' });
    newSysCreated = true;
    await CVN.db.ref('system_accounts/' + oldUser).remove().catch(() => {});
    if(histKeys.length > 0) {
      await Promise.allSettled(histKeys.map(k => CVN.db.ref(`login_history/${k}/username`).set(newUser)));
    }
    await CVN.db.ref('change_requests/' + id).update({ status: 'completed', completedAt: Date.now() });
    await CVN.db.ref('rename_approvals/' + CVN.user.uid).remove().catch(() => {});

    CVN.user.name = newUser;
    CVN.user.email = toAuthEmail(newUser);
    applyRoleUI(CVN.user.role, newUser);
    if(typeof recalcLocalNotifications === 'function') recalcLocalNotifications('rename');
    if(typeof loadMemberLogs === 'function') loadMemberLogs();
    Utils.toast(`Hoàn tất! Tài khoản của bạn hiện là [${newUser}].`, 'success', 6000);
  } catch(err) {
    if(newSysCreated) await CVN.db.ref('system_accounts/' + newUser).remove().catch(() => {});
    if(accessUpdated) await CVN.db.ref('user_access/' + CVN.user.uid + '/username').set(oldUser).catch(() => {});
    if(emailUpdated) await CVN.auth.currentUser?.updateEmail(prevEmail).catch(() => {});
    const msg = err.code === 'auth/email-already-in-use'
      ? `Tên [${newUser}] đã tồn tại trên hệ thống Auth.`
      : err.code === 'auth/operation-not-allowed'
        ? 'Firebase Auth đang yêu cầu xác minh email mới (tắt Email enumeration / bật updateEmail hoặc dùng Admin cấp lại).'
        : err.message;
    Utils.toast('Lỗi hoàn tất đổi tên (đã hoàn tác trạng thái cũ): ' + msg, 'error', 6500);
  } finally {
    btn.disabled = false; btn.innerHTML = orig;
  }
};

Actions['load-change-requests'] = function() {
  const isSuper = isSuperUser();
  const isAdmin = CVN.user.role === 'admin';
  const container = document.getElementById('changeRequestsArea');
  if(!isSuper && !isAdmin) {
    if(container) container.innerHTML = '<div style="color:var(--muted);font-size:.7rem;text-align:center;padding:8px">Chỉ Admin / Superadmin mới có quyền xem &amp; phê duyệt yêu cầu đổi tên.</div>';
    return;
  }
  if(CVN._adminReqRef) CVN._adminReqRef.off('value');
  const ref = CVN.db.ref('change_requests').orderByChild('createdAt').limitToLast(100);
  CVN._adminReqRef = ref;
  ref.on('value', snap => {
    const reqs = snap.val() || {};
    const list = Object.keys(reqs).map(k => ({ id: k, ...reqs[k] })).sort((a,b) => {
      if(a.status === 'pending' && b.status !== 'pending') return -1;
      if(a.status !== 'pending' && b.status === 'pending') return 1;
      return (b.createdAt||0) - (a.createdAt||0);
    });
    if(!container) return;
    if(list.length === 0) { container.innerHTML = '<div style="color:var(--muted);font-size:.7rem;text-align:center">Không có yêu cầu nào.</div>'; return; }
    const statusMap = {
      pending: { text: '⏳ Chờ duyệt', color: 'var(--yellow)' },
      approved: { text: '✅ Đã duyệt (chờ user hoàn tất)', color: 'var(--green)' },
      rejected: { text: '❌ Đã từ chối', color: 'var(--pink)' },
      completed: { text: '🎉 Đã hoàn tất', color: 'var(--glow)' }
    };
    let html = '';
    list.forEach(r => {
      const st = statusMap[r.status] || { text: r.status || '—', color: 'var(--muted)' };
      const tStr = r.createdAt ? new Date(r.createdAt).toLocaleString('vi-VN', { timeZone:'Asia/Ho_Chi_Minh' }) : '';
      const isSelfReq = r.uid === CVN.user.uid;
      let btns = '';
      if(r.status === 'pending') {
        if(isSelfReq) {
          btns = `<span style="color:var(--muted);font-size:.6rem">Không thể tự duyệt yêu cầu của chính mình</span>`;
        } else {
          btns = `<button class="btn-grant-action" style="height:22px;font-size:.62rem;margin-right:4px" data-action="approve-change" data-uid="${escapeAttr(r.uid)}" data-id="${escapeAttr(r.id)}" data-old="${escapeAttr(r.username)}" data-new="${escapeAttr(r.requestedUsername)}">Duyệt</button>
          <button class="btn-clear-premium" style="height:22px;font-size:.62rem" data-action="reject-change" data-id="${escapeAttr(r.id)}" data-old="${escapeAttr(r.username)}">Từ chối</button>`;
        }
      }
      html += `<div style="background:var(--bg-input);padding:6px;border-radius:4px;margin-bottom:4px;border:1px solid var(--border);font-size:.7rem">
        <div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap">
          <span><b>Đổi tên:</b> ${escapeHtml(r.username)} ➔ <b style="color:var(--glow)">${escapeHtml(r.requestedUsername)}</b></span>
          <span style="color:${st.color};font-weight:700;font-size:.64rem">${st.text}</span>
        </div>
        <div style="color:var(--muted);font-size:.6rem;margin:3px 0">${escapeHtml(tStr)}${r.reviewedBy?` · Duyệt bởi: ${escapeHtml(r.reviewedBy)}`:''}</div>
        ${btns}
      </div>`;
    });
    container.innerHTML = html;
  });
};
Actions['approve-change'] = async function(el) {
  const isSuper = isSuperUser();
  const isAdmin = CVN.user.role === 'admin';
  if(!isSuper && !isAdmin) { Utils.toast('Chỉ Admin / Superadmin mới có quyền duyệt!', 'warning'); return; }
  const { id, old: oldUser, new: newUser, uid: targetUid } = el.dataset;
  if(!/^[a-z0-9_]{3,32}$/.test(newUser) || newUser === RESERVED_NAME) { Utils.toast('Tên mới không hợp lệ.', 'error'); return; }
  if(!targetUid) { Utils.toast('Thiếu uid người yêu cầu.', 'error'); return; }
  if(!confirm(`Phê duyệt đổi tên [${oldUser}] ➔ [${newUser}]?\n\nNgười dùng sẽ tự xác nhận mật khẩu để hoàn tất đổi tên.`)) return;
  const btn = el, originalText = btn.innerHTML; btn.disabled = true; btn.innerHTML = 'Đang duyệt...';
  try {
    if((await CVN.db.ref('system_accounts/' + newUser).once('value')).exists()) throw new Error(`Tên [${newUser}] đã tồn tại.`);
    await CVN.db.ref('rename_approvals/' + targetUid).set({ username: newUser, approvedBy: CVN.user.name, approvedAt: Date.now() });
    await CVN.db.ref('change_requests/' + id).update({
      status: 'approved',
      reviewedBy: CVN.user.name,
      reviewedAt: Date.now()
    });
    await logAdminAction('rename_approved',oldUser,`requested=${newUser}; uid=${targetUid}`);
    Utils.toast(`Đã duyệt yêu cầu [${oldUser}] ➔ [${newUser}]. Người dùng có thể bấm Hoàn tất!`, 'success', 6000);
  } catch(err) { Utils.toast('Lỗi: ' + err.message, 'error', 6000); }
  finally { btn.disabled = false; btn.innerHTML = originalText; }
};
Actions['reject-change'] = async function(el) {
  const isSuper = isSuperUser();
  const isAdmin = CVN.user.role === 'admin';
  if(!isSuper && !isAdmin) { Utils.toast('Chỉ Admin / Superadmin mới có quyền từ chối!', 'warning'); return; }
  if(!confirm('Từ chối yêu cầu này?')) return;
  try {
    await CVN.db.ref('change_requests/' + el.dataset.id).update({
      status: 'rejected',
      reviewedBy: CVN.user.name,
      reviewedAt: Date.now()
    });
    await logAdminAction('rename_rejected',el.dataset.old||'request',`requestId=${el.dataset.id}`);
    Utils.toast('Đã từ chối yêu cầu', 'info');
  } catch(err) { Utils.toast('Lỗi: ' + err.message, 'error'); }
};

/* ═══ 5.5B — DONATE ADMIN MANAGEMENT (SUPERADMIN ONLY APPROVAL) ═══ */
function getMergedDonateAdminEntries(){
  if(typeof isDonateEnabled==='function'&&!isDonateEnabled()) return [];
  const reqs=Array.isArray(CVN.donateAdminReqs)?CVN.donateAdminReqs:[];
  const devMap=CVN.donateAdminDevices&&typeof CVN.donateAdminDevices==='object'?CVN.donateAdminDevices:{};
  const seenReqIds=new Set(reqs.map(r=>r.id));
  const synthetic=[];
  Object.keys(devMap).forEach(code=>{
    const d=devMap[code];
    if(!d||typeof d!=='object') return;
    const linkedId=d.requestId||d.latestRequestId;
    if(linkedId&&seenReqIds.has(linkedId)) return;
    if(reqs.some(r=>r.deviceCode===code&&r.status===d.status)) return;
    synthetic.push({
      id:'dev_'+code,
      _syntheticDeviceOnly:true,
      requestType:d.requestType||'donate',
      deviceCode:code,
      oldDeviceCode:d.oldDeviceCode||d.transferredFromDeviceCode||'',
      donorName:d.donorName||'',
      amount:Number(d.amount)||0,
      note:d.note||'',
      accountUsername:d.accountUsername||'',
      uid:d.uid||'',
      status:d.status||'pending',
      createdAt:d.requestedAt||d.approvedAt||d.updatedAt||0,
      reviewedAt:d.approvedAt||d.rejectedAt||0,
      reviewedBy:d.approvedBy||d.rejectedBy||'',
      rejectReason:d.rejectReason||''
    });
  });
  return [...reqs,...synthetic].sort((a,b)=>{
    const ap=a.status==='pending'?0:1, bp=b.status==='pending'?0:1;
    if(ap!==bp) return ap-bp;
    return (Number(b.createdAt||b.reviewedAt)||0)-(Number(a.createdAt||a.reviewedAt)||0);
  });
}
let _donateRenderTimer=null;
function scheduleRenderAdminDonate(){
  if(typeof isDonateEnabled==='function'&&!isDonateEnabled()) return;
  if(_donateRenderTimer) return;
  _donateRenderTimer=setTimeout(()=>{ _donateRenderTimer=null; renderAdminDonatePanel(); },150);
}
function stopDonateAdminPanel(){
  if(_donateRenderTimer){ clearTimeout(_donateRenderTimer); _donateRenderTimer=null; }
  if(CVN._adminDonateReqRef){ try{ CVN._adminDonateReqRef.off('value'); }catch{} CVN._adminDonateReqRef=null; }
  if(CVN._adminDonateDevRef){ try{ CVN._adminDonateDevRef.off('value'); }catch{} CVN._adminDonateDevRef=null; }
}
function loadAdminDonatePanel(){
  const area=document.getElementById('adminDonateArea');
  if(typeof isDonateEnabled==='function'&&!isDonateEnabled()){ stopDonateAdminPanel(); return; }
  if(!CVN.db||!isSuperUser()) return;
  const quickBar=document.getElementById('adminDonateQuickBar');
  if(quickBar) quickBar.classList.toggle('hidden',!isSuperUser());

  const searchInp=document.getElementById('adminDonateSearchInput');
  if(searchInp&&!searchInp._boundDonateSearch){
    searchInp._boundDonateSearch=true;
    searchInp.addEventListener('input',()=>scheduleRenderAdminDonate());
  }

  if(CVN._adminDonateReqRef) try{ CVN._adminDonateReqRef.off('value'); }catch{}
  const reqRef=CVN.db.ref('donate_requests').orderByChild('createdAt').limitToLast(300);
  CVN._adminDonateReqRef=reqRef;
  reqRef.on('value',snap=>{
    const list=[];
    snap.forEach(c=>{ const v=c.val(); if(v&&typeof v==='object') list.push({ id:c.key, ...v }); });
    CVN.donateAdminReqs=list;
    scheduleRenderAdminDonate();
  },err=>{
    if(area) area.innerHTML=`<div style="color:var(--pink);font-size:.7rem;padding:10px">Lỗi tải danh sách Donate: ${escapeHtml(err.message)}</div>`;
  });

  if(CVN._adminDonateDevRef) try{ CVN._adminDonateDevRef.off('value'); }catch{}
  const devRef=CVN.db.ref('donate_devices');
  CVN._adminDonateDevRef=devRef;
  devRef.on('value',snap=>{
    CVN.donateAdminDevices=snap.val()||{};
    scheduleRenderAdminDonate();
  },()=>{});
}
function renderAdminDonatePanel(){
  const area=document.getElementById('adminDonateArea');
  const sumEl=document.getElementById('adminDonateSummary');
  if(!area) return;
  if(typeof isDonateEnabled==='function'&&!isDonateEnabled()){
    area.innerHTML='';
    if(sumEl) sumEl.innerHTML='';
    return;
  }
  const isSuper=isSuperUser();
  const filter=CVN.donateAdminFilter||'all';
  const search=(document.getElementById('adminDonateSearchInput')?.value||'').trim().toLowerCase();
  const entries=getMergedDonateAdminEntries();
  const devMap=CVN.donateAdminDevices||{};

  document.querySelectorAll('#adminDonateFilterBtns [data-action="filter-donate-admin"]').forEach(b=>{
    b.classList.toggle('active',b.dataset.status===filter);
  });

  const pendingCnt=entries.filter(e=>e.status==='pending').length;
  const approvedDevices=Object.values(devMap).filter(d=>d&&d.status==='approved');
  const approvedCnt=entries.filter(e=>e.status==='approved').length;
  const supportCnt=entries.filter(e=>e.requestType==='support_transfer').length;
  const totalApprovedAmount=entries.filter(e=>e.status==='approved').reduce((acc,e)=>acc+(Number(e.amount)||0),0);

  if(sumEl){
    sumEl.innerHTML=`
      <span class="admin-stat-chip">Tổng yêu cầu:<b>${entries.length}</b></span>
      <span class="admin-stat-chip">Chờ duyệt:<b style="color:var(--yellow)">${pendingCnt}</b></span>
      <span class="admin-stat-chip">Đã donate:<b style="color:var(--green)">${approvedCnt}</b> (<b>${approvedDevices.length}</b> máy)</span>
      <span class="admin-stat-chip">Hỗ trợ đổi máy:<b style="color:var(--glow)">${supportCnt}</b></span>
      <span class="admin-stat-chip">Tổng tiền duyệt:<b style="color:var(--yellow);font-family:var(--font-mono)">${escapeHtml(formatVndAmount(totalApprovedAmount))}</b></span>
    `;
  }

  const filtered=entries.filter(item=>{
    if(filter==='pending'&&item.status!=='pending') return false;
    if(filter==='approved'&&item.status!=='approved') return false;
    if(filter==='support'&&item.requestType!=='support_transfer') return false;
    if(filter==='rejected'&&!['rejected','revoked'].includes(item.status)) return false;
    if(search){
      const hay=[item.deviceCode,item.oldDeviceCode,item.donorName,item.accountUsername,item.note,item.reviewedBy].filter(Boolean).join(' ').toLowerCase();
      if(!hay.includes(search)) return false;
    }
    return true;
  });

  if(!filtered.length){
    area.innerHTML=`<div style="color:var(--muted);font-size:.7rem;text-align:center;padding:14px">${entries.length?'Không có mục nào khớp bộ lọc / từ khóa hiện tại.':'Chưa có yêu cầu xác nhận Donate nào trên Firebase.'}</div>`;
    return;
  }

  const statusMeta={
    pending:{ text:'⏳ Chờ Superadmin duyệt', color:'var(--yellow)' },
    approved:{ text:'✅ Đã donate (Đã xác nhận)', color:'var(--green)' },
    rejected:{ text:'❌ Đã từ chối', color:'var(--pink)' },
    revoked:{ text:'↩️ Đã thu hồi', color:'var(--orange)' }
  };

  area.innerHTML=filtered.map(item=>{
    const st=statusMeta[item.status]||{ text:item.status||'—', color:'var(--muted)' };
    const isSupport=item.requestType==='support_transfer';
    const typeLabel=isSupport?'🔄 Hỗ trợ đổi máy':'💖 Xác nhận Donate';
    const timeStr=item.createdAt?new Date(item.createdAt).toLocaleString('vi-VN',{ timeZone:'Asia/Ho_Chi_Minh' }):'—';
    const revStr=item.reviewedAt?new Date(item.reviewedAt).toLocaleString('vi-VN',{ timeZone:'Asia/Ho_Chi_Minh' }):'';

    let oldMatchHtml='';
    if(isSupport&&item.oldDeviceCode){
      const oldDev=devMap[item.oldDeviceCode];
      if(oldDev&&oldDev.status==='approved'){
        oldMatchHtml=`<div style="font-size:.61rem;color:var(--green);background:rgba(0,255,102,.08);border:1px solid rgba(0,255,102,.35);border-radius:4px;padding:3px 6px">✓ Đối soát nhanh: Mã cũ <code class="admin-donate-mono">${escapeHtml(item.oldDeviceCode)}</code> đã từng được duyệt (${escapeHtml(oldDev.donorName||'—')} · ${escapeHtml(formatVndAmount(oldDev.amount))})</div>`;
      } else {
        oldMatchHtml=`<div style="font-size:.61rem;color:var(--yellow);background:rgba(255,171,0,.08);border:1px solid rgba(255,171,0,.35);border-radius:4px;padding:3px 6px">⚠️ Đối soát: Mã cũ <code class="admin-donate-mono">${escapeHtml(item.oldDeviceCode)}</code> chưa thấy trạng thái Đã duyệt trong donate_devices — cần kiểm tra kỹ tên/lịch sử CK.</div>`;
      }
    }

    let actionBtns='';
    if(isSuper){
      if(item.status==='pending'){
        actionBtns=`<div class="admin-donate-actions">
          <button type="button" class="btn-grant-action" style="height:22px;font-size:.61rem;padding:0 9px" data-action="approve-donate" data-id="${escapeAttr(item.id)}" data-device="${escapeAttr(item.deviceCode||'')}">✓ Duyệt &amp; Kích hoạt Donate</button>
          <button type="button" class="btn-clear-premium" style="height:22px;font-size:.61rem;padding:0 8px" data-action="toggle-reject-donate" data-id="${escapeAttr(item.id)}">✕ Từ chối</button>
          <button type="button" class="btn-table-action" style="background:#2b2b3d;height:22px;font-size:.6rem" data-action="delete-donate" data-id="${escapeAttr(item.id)}" data-device="${escapeAttr(item.deviceCode||'')}">🗑️ Xóa</button>
        </div>
        <div class="admin-donate-reject-wrap" id="rejectDonateWrap_${escapeAttr(item.id)}">
          <input type="text" id="rejectDonateReason_${escapeAttr(item.id)}" class="admin-input" placeholder="Nhập lý do từ chối (tuỳ chọn)..." style="flex:1;min-width:160px;height:22px;text-align:left;font-size:.62rem">
          <button type="button" class="btn-table-action" style="background:var(--pink);height:22px;font-size:.6rem" data-action="reject-donate" data-id="${escapeAttr(item.id)}" data-device="${escapeAttr(item.deviceCode||'')}">Xác nhận từ chối</button>
        </div>`;
      } else if(item.status==='approved'){
        actionBtns=`<div class="admin-donate-actions">
          <button type="button" class="btn-table-action" style="background:var(--orange);color:#000;height:21px;font-size:.59rem" data-action="revoke-donate" data-id="${escapeAttr(item.id)}" data-device="${escapeAttr(item.deviceCode||'')}">↩️ Thu hồi</button>
          <button type="button" class="btn-table-action" style="background:#2b2b3d;height:21px;font-size:.59rem" data-action="delete-donate" data-id="${escapeAttr(item.id)}" data-device="${escapeAttr(item.deviceCode||'')}">🗑️ Xóa</button>
        </div>`;
      } else {
        actionBtns=`<div class="admin-donate-actions">
          <button type="button" class="btn-grant-action" style="height:21px;font-size:.59rem;padding:0 8px" data-action="approve-donate" data-id="${escapeAttr(item.id)}" data-device="${escapeAttr(item.deviceCode||'')}">✓ Duyệt lại</button>
          <button type="button" class="btn-table-action" style="background:#2b2b3d;height:21px;font-size:.59rem" data-action="delete-donate" data-id="${escapeAttr(item.id)}" data-device="${escapeAttr(item.deviceCode||'')}">🗑️ Xóa</button>
        </div>`;
      }
    } else {
      actionBtns=`<div style="font-size:.58rem;color:var(--muted)">🔒 Chỉ Superadmin mới có quyền duyệt hoặc thu hồi Donate.</div>`;
    }

    return `<div class="admin-donate-card is-${escapeAttr(item.status||'pending')}">
      <div class="admin-donate-card-top">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span style="font-weight:900;color:${isSupport?'var(--glow)':'var(--yellow)'}">${typeLabel}</span>
          <span>Mã máy: <code class="admin-donate-mono">${escapeHtml(item.deviceCode||'—')}</code></span>
          ${item.oldDeviceCode?`<span>← Mã cũ: <code class="admin-donate-mono" style="color:var(--yellow)">${escapeHtml(item.oldDeviceCode)}</code></span>`:''}
        </div>
        <span style="font-weight:900;color:${st.color};font-size:.64rem">${st.text}</span>
      </div>
      <div class="admin-donate-meta">
        <span>👤 Tên: <b style="color:var(--text)">${escapeHtml(item.donorName||'—')}</b></span>
        <span>💰 Số tiền: <b style="color:var(--green);font-family:var(--font-mono)">${escapeHtml(item.amount?formatVndAmount(item.amount):(isSupport?'Đối soát đổi máy':'—'))}</b></span>
        <span>🔑 TK gửi: <b style="color:var(--glow)">${escapeHtml(item.accountUsername||'—')}</b></span>
        <span>🕒 ${escapeHtml(timeStr)}</span>
        ${item.userAgentSummary?`<span>💻 ${escapeHtml(item.userAgentSummary)}</span>`:''}
      </div>
      ${item.note?`<div style="font-size:.62rem;color:var(--muted)">📝 Ghi chú: ${escapeHtml(item.note)}</div>`:''}
      ${oldMatchHtml}
      ${item.reviewedBy?`<div style="font-size:.59rem;color:var(--muted)">Xử lý bởi: <b style="color:var(--text)">${escapeHtml(item.reviewedBy)}</b>${revStr?` lúc ${escapeHtml(revStr)}`:''}${item.rejectReason?` · Lý do: ${escapeHtml(item.rejectReason)}`:''}</div>`:''}
      ${actionBtns}
    </div>`;
  }).join('');
}
Actions['filter-donate-admin']=function(el){
  if(!isDonateEnabled()) return;
  CVN.donateAdminFilter=el?.dataset?.status||'all';
  renderAdminDonatePanel();
};
Actions['refresh-donate-admin']=function(){
  if(!isDonateEnabled()) return;
  if(!isSuperUser()){ Utils.toast('Chỉ Superadmin mới có quyền xem/quản lý Donate!','warning'); return; }
  loadAdminDonatePanel();
  Utils.toast('Đã làm mới danh sách Donate','info',1800);
};
Actions['toggle-reject-donate']=function(el){
  if(!isDonateEnabled()) return;
  const wrap=document.getElementById('rejectDonateWrap_'+(el?.dataset?.id||''));
  if(wrap) wrap.classList.toggle('is-open');
};
Actions['approve-donate']=async function(el){
  if(!isDonateEnabled()) return;
  if(!isSuperUser()){ Utils.toast('Chỉ Superadmin mới có quyền xác nhận Donate!','warning'); return; }
  const id=el?.dataset?.id||'';
  const entry=getMergedDonateAdminEntries().find(x=>x.id===id);
  const deviceCode=sanitizeDeviceCode(entry?.deviceCode||el?.dataset?.device||'');
  if(!deviceCode){ Utils.toast('Thiếu mã thiết bị hợp lệ.','error'); return; }
  const now=Date.now();
  const devMap=CVN.donateAdminDevices||{};
  const oldDev=entry?.oldDeviceCode?devMap[entry.oldDeviceCode]:null;
  const donorName=entry?.donorName||oldDev?.donorName||'Nhà hảo tâm';
  const amount=Number(entry?.amount)||Number(oldDev?.amount)||0;

  try{
    if(entry&&!entry._syntheticDeviceOnly){
      await CVN.db.ref('donate_requests/'+id).update({
        status:'approved',
        amount,
        donorName,
        reviewedBy:CVN.user.name,
        reviewedAt:now,
        rejectReason:null
      });
    }
    const existingDev=devMap[deviceCode]||{};
    await CVN.db.ref('donate_devices/'+deviceCode).set({
      ...existingDev,
      deviceCode,
      status:'approved',
      pendingStatus:null,
      donorName,
      amount,
      note:entry?.note||existingDev.note||'',
      accountUsername:entry?.accountUsername||existingDev.accountUsername||'',
      uid:entry?.uid||existingDev.uid||'',
      directApproved:(existingDev.directApproved===true&&!entry?.uid)?true:null,
      requestId:entry&&!entry._syntheticDeviceOnly?id:(existingDev.requestId||''),
      requestType:entry?.requestType||existingDev.requestType||'donate',
      transferredFromDeviceCode:entry?.oldDeviceCode||existingDev.transferredFromDeviceCode||'',
      approvedBy:CVN.user.name,
      approvedAt:now,
      rejectedBy:null,
      rejectedAt:null,
      rejectReason:null,
      updatedAt:now
    });
    await logAdminAction('donate_approved',deviceCode,`${donorName} · ${formatVndAmount(amount)}${entry?.oldDeviceCode?` · from=${entry.oldDeviceCode}`:''}`);
    Utils.toast(`Đã xác nhận Donate cho mã máy ${deviceCode}`,'success',4000);
  }catch(err){
    Utils.toast('Lỗi duyệt Donate: '+err.message,'error',5000);
  }
};
Actions['reject-donate']=async function(el){
  if(!isDonateEnabled()) return;
  if(!isSuperUser()){ Utils.toast('Chỉ Superadmin mới có quyền từ chối Donate!','warning'); return; }
  const id=el?.dataset?.id||'';
  const entry=getMergedDonateAdminEntries().find(x=>x.id===id);
  const deviceCode=sanitizeDeviceCode(entry?.deviceCode||el?.dataset?.device||'');
  const reason=(document.getElementById('rejectDonateReason_'+id)?.value||'').trim().slice(0,160);
  const now=Date.now();
  try{
    if(entry&&!entry._syntheticDeviceOnly){
      await CVN.db.ref('donate_requests/'+id).update({
        status:'rejected',
        reviewedBy:CVN.user.name,
        reviewedAt:now,
        rejectReason:reason||'Thông tin chuyển khoản chưa khớp'
      });
    }
    if(deviceCode){
      const curDev=CVN.donateAdminDevices?.[deviceCode];
      if(curDev&&curDev.status==='approved'){
        await CVN.db.ref('donate_devices/'+deviceCode).update({ pendingStatus:null, updatedAt:now });
      } else {
        await CVN.db.ref('donate_devices/'+deviceCode).update({
          deviceCode,
          status:'rejected',
          pendingStatus:null,
          rejectedBy:CVN.user.name,
          rejectedAt:now,
          rejectReason:reason||'Thông tin chuyển khoản chưa khớp',
          updatedAt:now
        });
      }
    }
    await logAdminAction('donate_rejected',deviceCode||id,reason||'Từ chối xác nhận');
    Utils.toast('Đã từ chối yêu cầu Donate','info',3000);
  }catch(err){
    Utils.toast('Lỗi từ chối: '+err.message,'error',5000);
  }
};
Actions['revoke-donate']=async function(el){
  if(!isDonateEnabled()) return;
  if(!isSuperUser()){ Utils.toast('Chỉ Superadmin mới có quyền thu hồi!','warning'); return; }
  const id=el?.dataset?.id||'';
  const entry=getMergedDonateAdminEntries().find(x=>x.id===id);
  const deviceCode=sanitizeDeviceCode(entry?.deviceCode||el?.dataset?.device||'');
  if(!confirm(`Thu hồi trạng thái Đã donate của thiết bị [${deviceCode}]?`)) return;
  const now=Date.now();
  try{
    if(entry&&!entry._syntheticDeviceOnly){
      await CVN.db.ref('donate_requests/'+id).update({
        status:'revoked',
        reviewedBy:CVN.user.name,
        reviewedAt:now,
        rejectReason:'Superadmin đã thu hồi xác nhận'
      });
    }
    if(deviceCode){
      await CVN.db.ref('donate_devices/'+deviceCode).update({
        deviceCode,
        status:'revoked',
        pendingStatus:null,
        rejectedBy:CVN.user.name,
        rejectedAt:now,
        rejectReason:'Superadmin đã thu hồi xác nhận',
        updatedAt:now
      });
    }
    await logAdminAction('donate_revoked',deviceCode||id,'Thu hồi trạng thái đã donate');
    Utils.toast(`Đã thu hồi xác nhận cho ${deviceCode}`,'warning',3500);
  }catch(err){
    Utils.toast('Lỗi thu hồi: '+err.message,'error',5000);
  }
};
Actions['delete-donate']=async function(el){
  if(!isDonateEnabled()) return;
  if(!isSuperUser()){ Utils.toast('Chỉ Superadmin mới có quyền xóa mục Donate!','warning'); return; }
  const id=el?.dataset?.id||'';
  const entry=getMergedDonateAdminEntries().find(x=>x.id===id);
  const deviceCode=sanitizeDeviceCode(entry?.deviceCode||el?.dataset?.device||'');
  if(!confirm(`Xóa bản ghi Donate (${deviceCode||id}) khỏi Firebase?`)) return;
  try{
    if(entry&&!entry._syntheticDeviceOnly){
      await CVN.db.ref('donate_requests/'+id).remove();
    }
    if(deviceCode){
      const curDev=CVN.donateAdminDevices?.[deviceCode];
      if(curDev&&(entry?._syntheticDeviceOnly||curDev.requestId===id||curDev.latestRequestId===id)){
        await CVN.db.ref('donate_devices/'+deviceCode).remove();
      }
    }
    await logAdminAction('donate_deleted',deviceCode||id,'Xóa bản ghi donate');
    Utils.toast('Đã xóa bản ghi Donate','success',2500);
  }catch(err){
    Utils.toast('Lỗi xóa: '+err.message,'error',5000);
  }
};
Actions['quick-approve-donate']=async function(){
  if(!isDonateEnabled()) return;
  if(!isSuperUser()){ Utils.toast('Chỉ Superadmin mới có quyền xác nhận trực tiếp!','warning'); return; }
  const codeInp=document.getElementById('adminQuickDeviceCode');
  const nameInp=document.getElementById('adminQuickDonorName');
  const amtInp=document.getElementById('adminQuickAmount');
  const deviceCode=sanitizeDeviceCode(codeInp?.value||'');
  const donorName=(nameInp?.value||'').trim().slice(0,60)||'Nhà hảo tâm';
  const amount=Math.round(Number(amtInp?.value||0));
  if(!deviceCode){ Utils.toast('Mã thiết bị không hợp lệ (VD: CVN-XXXXXX-XX).','warning'); codeInp?.focus(); return; }
  if(!Number.isFinite(amount)||amount<0){ Utils.toast('Số tiền không hợp lệ.','warning'); amtInp?.focus(); return; }
  const now=Date.now();
  try{
    const reqRef=CVN.db.ref('donate_requests').push();
    await reqRef.set({
      requestType:'donate',
      deviceCode,
      donorName,
      amount,
      note:'Xác nhận trực tiếp từ Superadmin',
      accountUsername:CVN.user.name,
      uid:CVN.user.uid,
      status:'approved',
      createdAt:now,
      reviewedBy:CVN.user.name,
      reviewedAt:now
    });
    const existingQuickDev=CVN.donateAdminDevices?.[deviceCode]||{};
    await CVN.db.ref('donate_devices/'+deviceCode).set({
      deviceCode,
      status:'approved',
      donorName,
      amount,
      note:'Xác nhận trực tiếp từ Superadmin',
      accountUsername:CVN.user.name,
      uid:existingQuickDev.uid||'',
      directApproved:true,
      requestId:reqRef.key,
      approvedBy:CVN.user.name,
      approvedAt:now,
      updatedAt:now
    });
    await logAdminAction('donate_approved',deviceCode,`Duyệt nhanh: ${donorName} · ${formatVndAmount(amount)}`);
    if(codeInp) codeInp.value='';
    if(nameInp) nameInp.value='';
    if(amtInp) amtInp.value='';
    Utils.toast(`Đã kích hoạt Donate cho mã thiết bị ${deviceCode}`,'success',4000);
  }catch(err){
    Utils.toast('Lỗi xác nhận nhanh: '+err.message,'error',5000);
  }
};
Actions['export-donate-csv']=function(){
  if(!isDonateEnabled()) return;
  if(!isSuperUser()){ Utils.toast('Chỉ Superadmin mới có quyền xuất dữ liệu Donate!','warning'); return; }
  const entries=getMergedDonateAdminEntries();
  if(!entries.length){ Utils.toast('Danh sách Donate đang trống','warning'); return; }
  const q=v=>Utils.csvCell(v);
  const lines=['Loại,Trạng thái,Mã thiết bị,Mã thiết bị cũ,Tên người gửi,Số tiền,Tài khoản,Ghi chú,Thời gian gửi,Người duyệt,Thời gian duyệt'];
  entries.forEach(e=>{
    const tSend=e.createdAt?new Date(e.createdAt).toLocaleString('vi-VN',{ timeZone:'Asia/Ho_Chi_Minh' }):'';
    const tRev=e.reviewedAt?new Date(e.reviewedAt).toLocaleString('vi-VN',{ timeZone:'Asia/Ho_Chi_Minh' }):'';
    lines.push([
      e.requestType==='support_transfer'?'Hỗ trợ đổi máy':'Donate',
      e.status||'',
      e.deviceCode||'',
      e.oldDeviceCode||'',
      e.donorName||'',
      e.amount||0,
      e.accountUsername||'',
      e.note||'',
      tSend,
      e.reviewedBy||'',
      tRev
    ].map(q).join(','));
  });
  Utils.downloadTextFile(`Danh_Sach_Donate_${new Date().toISOString().slice(0,10)}.csv`,'\uFEFF'+lines.join('\n'));
  Utils.toast('Đã xuất danh sách Donate CSV','success');
};


/* ═══ 5.6 — EXPORT CODE (MODULAR HTML + CONFIG.JS INJECTION) ═══ */
function reconstructCleanHTML(){
  const clone=document.documentElement.cloneNode(true);
  clone.classList.remove('perf');
  clone.removeAttribute('data-theme');
  const metaTheme=clone.querySelector('meta[name="theme-color"]'); if(metaTheme) metaTheme.setAttribute('content','#07070a');
  ['--custom-main','--custom-spec','--custom-text','--custom-bg-matrix','--custom-hover'].forEach(k=>clone.style.removeProperty(k));
  const defaultColors={ pickerMatrixBg:'#07070a', pickerMainColor:'#005229', pickerSpecColor:'#cc5c00', pickerTextColor:'#ffffff', pickerHoverColor:'#00f2fe' };
  Object.entries(defaultColors).forEach(([id,val])=>{ const el=clone.querySelector('#'+id); if(el) el.setAttribute('value',val); });
  const clearInner=id=>{ const el=clone.querySelector('#'+id); if(el) el.innerHTML=''; };
  const setHidden=(id,hidden)=>{ const el=clone.querySelector('#'+id); if(el) el.classList.toggle('hidden',hidden); };
  const setDisplay=(id,val)=>{ const el=clone.querySelector('#'+id); if(el) el.style.display=val; };
  setDisplay('loginOverlay','flex'); setDisplay('lockOverlay','none'); setDisplay('headerButtonsGroup','none');
  setHidden('btnExportCode',true); setHidden('pwaInstallBtn',true); setHidden('adminDeleteBtn',true); setHidden('adminUpdateBoard',true); setHidden('viewAdminBtn',true); setHidden('sharedPwdBoxWrapper',true); setHidden('memberChangeRequestsBox',true); setHidden('memberLayoutWrapper',true); setHidden('adminLayoutWrapper',false); setHidden('btnClearAllLogs',true); setHidden('loginUpdateBanner',true); setHidden('adminDonateBox',true);
  setHidden('drawLamp',true); setHidden('drawLampBadge',true); setHidden('notificationList',true);
  setHidden('matrixView',false); setHidden('iframeView',true); setHidden('adminView',true);
  ['extractorModalOverlay','composeModal','boundPickerModal','toolsModalOverlay','donateModalOverlay','changelogModalOverlay','pwaIosModal','offlineBanner'].forEach(id=>setDisplay(id,'none'));
  const dOv=clone.querySelector('#donateModalOverlay'); if(dOv) dOv.classList.remove('is-open');
  const dTy=clone.querySelector('#donateThankYouCard'); if(dTy) dTy.classList.remove('is-visible');
  ['btnDonateQuick','loginDonateBtn','btnDonateAboveCompose'].forEach(id=>{
    const btn=clone.querySelector('#'+id);
    if(btn){ btn.classList.remove('is-donated','is-pending'); btn.textContent='💖 Donate'; }
  });
  const dQuickBar=clone.querySelector('#adminDonateQuickBar'); if(dQuickBar) dQuickBar.classList.add('hidden');
  ['loginError','lockError'].forEach(id=>setDisplay(id,'none'));
  ['matrixTable','toastContainer','cvn-tooltip-portal','predictContainer','accountsListArea','logsListArea','adminAuditListArea','memberSelfLogsArea','memberChangeRequestsArea','changeRequestsArea','adminDonateArea','adminDonateSummary','modalTextContent','modalPaginationContainer','extractorOutputResult','toolsModalBody','changelogModalBody','mainLockGroup','specLockGroup','rangeLockGroup','boundLockGroup','notificationList'].forEach(clearInner);
  const lt=clone.querySelector('#lockTitleText'); if(lt) lt.textContent='Phiên làm việc đang khóa';
  const mt=clone.querySelector('#matrixTable'); if(mt){ mt.classList.remove('matrix-zoom-sm','matrix-zoom-lg'); mt.style.minWidth=''; }
  const zbtn=clone.querySelector('#btnMatrixZoom'); if(zbtn){ zbtn.textContent='📐 Ô: Vừa'; zbtn.classList.remove('active'); }
  ['loginUser','loginPass','lockPassInput','boardRawInput','extractorRawInput','newAccUser','newAccPass','reqOldUser','reqOldPass','reqNewUser','reqNewPass','searchAccInput','convFreq30LockInput','sumBound5KLockInput','donateDonorName','donateAmountInput','donateNoteInput','donateNewDeviceReadonly','donateOldDeviceInput','donateSupportNameInput','donateSupportNoteInput','adminDonateSearchInput','adminQuickDeviceCode','adminQuickDonorName','adminQuickAmount'].forEach(id=>{ const el=clone.querySelector('#'+id); if(el) el.value=''; });
  const bt=clone.querySelector('#boundTopInput'); if(bt) bt.setAttribute('value','01');
  const bb=clone.querySelector('#boundBottomInput'); if(bb) bb.setAttribute('value','10');
  const lb=clone.querySelector('#loginBtn'); if(lb){ lb.disabled=false; lb.textContent='ĐĂNG NHẬP'; }
  const ht=clone.querySelector('#headerTitle'); if(ht) ht.textContent='System by CVN';
  const verText='V'+APP_VERSION;
  const hvl=clone.querySelector('#headerVersionLabel'); if(hvl) hvl.textContent=verText;
  const lcl=clone.querySelector('#loginChangelogLabel'); if(lcl) lcl.textContent=verText;
  const lf=clone.querySelector('#loginVersionFooter'); if(lf) lf.textContent='CVN '+verText+' © 2026';
  setHidden('headerVersionDot',true); setHidden('loginVersionDot',true);
  clone.querySelectorAll('.matrix-controls-row').forEach(r=>r.classList.remove('donate-disabled'));
  clone.querySelectorAll('#gameTabs .tab-btn').forEach((b,i)=>b.classList.toggle('active',i===0));
  const algoGrp=clone.querySelector('#algoCustomPresetsGroup'); if(algoGrp){ algoGrp.innerHTML=''; algoGrp.style.display='none'; }
  const fltGrp=clone.querySelector('#feasibleCustomPresetsGroup'); if(fltGrp){ fltGrp.innerHTML=''; fltGrp.style.display='none'; }
  const algoSel=clone.querySelector('#algoSelect'); if(algoSel) algoSel.value=DEFAULT_PREDICTION_ALGO;
  const sizeSel=clone.querySelector('#predictSizeSelect'); if(sizeSel) sizeSel.value='1';
  const linesSel=clone.querySelector('#predictLinesSelect'); if(linesSel) linesSel.value='6';
  const drawerEl=clone.querySelector('#sidebarResultDrawer'); if(drawerEl) drawerEl.classList.remove('is-open');
  const ifrCont=clone.querySelector('#sidebarResultIframeContainer'); if(ifrCont) ifrCont.classList.remove('zoomed-state');
  const zTrigger=clone.querySelector('#iframeZoomTriggerBtn'); if(zTrigger){ zTrigger.textContent='⛶'; zTrigger.style.background='var(--pink)'; zTrigger.setAttribute('aria-expanded','false'); }
  clone.querySelector('body')?.classList?.remove('iframe-zoomed');
  const drawerBtn=clone.querySelector('#sidebarResultToggleBtn'); if(drawerBtn) drawerBtn.setAttribute('aria-expanded','false');
  const drawerArrow=clone.querySelector('#sidebarResultToggleArrow'); if(drawerArrow) drawerArrow.textContent='▴ Mở';
  const gapBtn=clone.querySelector('#btnToggleGapRow'); if(gapBtn){ gapBtn.classList.add('active'); gapBtn.setAttribute('aria-pressed','true'); }
  const heatBtn=clone.querySelector('#btnToggleHeatHead'); if(heatBtn){ heatBtn.classList.add('active'); heatBtn.setAttribute('aria-pressed','true'); }
  const perfBtn=clone.querySelector('#perfBtn'); if(perfBtn) perfBtn.textContent='✨ HIỆU ỨNG';
  clone.querySelector('#viewMatrixBtn')?.classList.add('active'); clone.querySelector('#viewIframeBtn')?.classList.remove('active'); clone.querySelector('#viewAdminBtn')?.classList.remove('active');
  ['statusLotto','statusMega','statusPower'].forEach(id=>{ const el=clone.querySelector('#'+id); if(el) el.classList.remove('active'); });
  const gsb=clone.querySelector('#globalStatusBox'); if(gsb) gsb.style.borderColor='';
  const curEmbeds=typeof loadEmbedUrls==='function'?loadEmbedUrls():DEFAULT_EMBED_URLS;
  const sideIfr=clone.querySelector('#sidebarResultIframe');
  if(sideIfr){
    sideIfr.setAttribute('data-src-lotto',curEmbeds.lotto||DEFAULT_EMBED_URLS.lotto);
    sideIfr.setAttribute('data-src-mega',curEmbeds.mega||DEFAULT_EMBED_URLS.mega);
    sideIfr.setAttribute('data-src-power',curEmbeds.power||DEFAULT_EMBED_URLS.power);
    sideIfr.setAttribute('src','about:blank');
  }
  const mainIfr=clone.querySelector('#resultIframe');
  if(mainIfr){
    mainIfr.setAttribute('data-src',curEmbeds.overview||DEFAULT_EMBED_URLS.overview);
    mainIfr.setAttribute('src','about:blank');
  }
  clone.querySelector('#crosshairH')?.remove(); clone.querySelector('#crosshairV')?.remove();
  const tr=clone.querySelector('#statTotalRows'); if(tr) tr.textContent='0';
  const ld=clone.querySelector('#statLatestDate'); if(ld) ld.textContent='--/--';
  const mp=clone.querySelector('#statTestMatchPill'); if(mp) mp.style.display='none';
  const ip=clone.querySelector('#statInspectPill'); if(ip) ip.style.display='none';
  setHidden('sidebarPoolBadge',true); clearInner('sidebarPoolBadge');
  const fIcon=clone.querySelector('#feasibleStatusIcon'); if(fIcon) fIcon.textContent='⚠️';
  const fTxt=clone.querySelector('#feasibleStatusText'); if(fTxt){ fTxt.style.color='var(--muted)'; fTxt.textContent='Chưa lọc — Bấm ⚡ LỌC để bắt đầu'; }
  const fBar=clone.querySelector('#feasibleStatusBar'); if(fBar) fBar.style.borderColor='var(--border)';
  setHidden('feasibleActionButtons',true);
  const mq=clone.querySelector('#mobileQuickNav');
  if(mq){
    mq.classList.remove('journal-open','tools-open','filter-open');
    mq.querySelectorAll('button').forEach(b=>{ b.classList.remove('active'); if(b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed','false'); });
  }
  clone.querySelectorAll('script[src*="/@vite/client"],script[src*="/assets/"],script[id="vite-plugin-pwa:register-dev-sw"],script[src*="/@vite-plugin-pwa/"],script[data-cvn-export-stamp]').forEach(s=>s.remove());
  return '<!DOCTYPE html>\n'+clone.outerHTML;
}
function forceLocalStorageSync(){
  try{
    const toolsOv=document.getElementById('toolsModalOverlay');
    if(toolsOv&&toolsOv.style.display==='flex'){
      if(document.getElementById('algoSettingsBody')&&typeof readAlgoFormWeights==='function'){
        try{ const liveW=readAlgoFormWeights(); if(liveW) CVN.weights=liveW; }catch{}
      }
      if(document.getElementById('embedUrlLotto')&&typeof sanitizeEmbedUrl==='function'){
        const curU=loadEmbedUrls(), nextU={ ...curU };
        let allOk=true;
        [['lotto','embedUrlLotto'],['mega','embedUrlMega'],['power','embedUrlPower'],['overview','embedUrlOverview']].forEach(([k,id])=>{
          const el=document.getElementById(id); if(!el) return;
          const clean=sanitizeEmbedUrl(el.value||'',DEFAULT_EMBED_URLS[k]);
          if(clean) nextU[k]=clean; else allOk=false;
        });
        if(allOk){ saveEmbedUrls(nextU); applyEmbedUrlsToDom(nextU); }
      }
    }
    localStorage.setItem(WEIGHTS_KEY,JSON.stringify(CVN.weights));
    if(typeof saveCustomPresets==='function'&&typeof loadCustomPresets==='function') saveCustomPresets(loadCustomPresets());
    if(typeof saveEmbedUrls==='function'&&typeof loadEmbedUrls==='function') saveEmbedUrls(loadEmbedUrls());
    if(typeof saveUiPrefs==='function') saveUiPrefs();
  }catch(e){}
}
function replaceConstObjectBlock(source, varName, newBlock){
  const declRe = new RegExp('const\\s+' + varName + '\\s*=\\s*\\{');
  const m = declRe.exec(source);
  if(!m) return null;
  let i = m.index + m[0].length - 1, depth = 0, quote = null, esc = false;
  for(; i < source.length; i++){
    const ch = source[i];
    if(quote){
      if(esc){ esc = false; continue; }
      if(ch === '\\'){ esc = true; continue; }
      if(ch === quote) quote = null;
      continue;
    }
    if(ch === '"' || ch === "'" || ch === '`'){ quote = ch; continue; }
    if(ch === '/' && source[i+1] === '/'){ const nl = source.indexOf('\n', i+2); i = nl >= 0 ? nl : source.length; continue; }
    if(ch === '/' && source[i+1] === '*'){ const end = source.indexOf('*/', i+2); i = end >= 0 ? end + 1 : source.length; continue; }
    if(ch === '{') depth++;
    else if(ch === '}'){
      depth--;
      if(depth === 0){
        let endIdx = i + 1;
        while(endIdx < source.length && /\s/.test(source[endIdx])) endIdx++;
        if(source[endIdx] === ';') endIdx++;
        return source.slice(0, m.index) + newBlock + source.slice(endIdx);
      }
    }
  }
  return null;
}
function syncExportIframeAttr(tagHtml, attrName, value){
  const safe=escapeAttr(value||'');
  const re=new RegExp('(\\s'+attrName+'=)(["\'])[^"\']*\\2','i');
  if(re.test(tagHtml)) return tagHtml.replace(re,(_,p,q)=>p+q+safe+q);
  return tagHtml.replace(/>$/,' '+attrName+'="'+safe+'">');
}
function buildExportedConfigSnapshot(){
  const embedUrls=typeof loadEmbedUrls==='function'?loadEmbedUrls():{ ...DEFAULT_EMBED_URLS };
  return {
    weights:CVN.weights,
    customPresets:typeof loadCustomPresets==='function'?loadCustomPresets():{},
    embedUrls,
    uiPrefs:typeof collectUiPrefs==='function'?collectUiPrefs():null
  };
}
function safeJsonStringify(obj,space){
  return JSON.stringify(obj,space)
    .replace(/</g,'\\u003c')
    .replace(/>/g,'\\u003e')
    .replace(/&/g,'\\u0026')
    .replace(/\u2028/g,'\\u2028')
    .replace(/\u2029/g,'\\u2029');
}
function injectConfigIntoSource(configSource){
  if(!configSource) return null;
  const exportedCfg=buildExportedConfigSnapshot();
  const newBlock='const DEFAULT_WEIGHTS = '+safeJsonStringify(CVN.weights,null,2)+';';
  const cfgBlock='const DEFAULT_EXPORTED_CONFIG = '+safeJsonStringify(exportedCfg,null,2)+';';
  let out=replaceConstObjectBlock(configSource,'DEFAULT_WEIGHTS',newBlock)||configSource;
  const out2=replaceConstObjectBlock(out,'DEFAULT_EXPORTED_CONFIG',cfgBlock);
  return out2||out;
}
function injectWeightsIntoSource(htmlSource){
  if(!htmlSource) return null;
  const exportedCfg=buildExportedConfigSnapshot();
  const embedUrls=exportedCfg.embedUrls;
  const newBlock='const DEFAULT_WEIGHTS = '+safeJsonStringify(CVN.weights,null,2)+';';
  const cfgBlock='const DEFAULT_EXPORTED_CONFIG = '+safeJsonStringify(exportedCfg,null,2)+';';
  let out = htmlSource
    .replace(/\s*<script[^>]*src=["'][^"']*\/@vite\/client[^"']*["'][^>]*><\/script>/gi, '')
    .replace(/\s*<script[^>]*src=["'][^"']*\/assets\/[^"']*["'][^>]*><\/script>/gi, '')
    .replace(/\s*<script[^>]*id=["']vite-plugin-pwa:register-dev-sw["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\s*<script[^>]*src=["'][^"']*\/@vite-plugin-pwa\/[^"']*["'][^>]*><\/script>/gi, '')
    .replace(/\s*<script[^>]*data-cvn-export-stamp=["'][^"']*["'][^>]*>[\s\S]*?<\/script>/gi, '');
  const replaced = replaceConstObjectBlock(out, 'DEFAULT_WEIGHTS', newBlock);
  if(replaced){ out = replaced; }
  const replacedCfg = replaceConstObjectBlock(out, 'DEFAULT_EXPORTED_CONFIG', cfgBlock);
  if(replacedCfg){ out = replacedCfg; }
  out = out.replace(/<iframe\b[^>]*id=(["'])sidebarResultIframe\1[^>]*>/i, tag => {
    let t = syncExportIframeAttr(tag, 'data-src-lotto', embedUrls.lotto);
    t = syncExportIframeAttr(t, 'data-src-mega', embedUrls.mega);
    t = syncExportIframeAttr(t, 'data-src-power', embedUrls.power);
    t = syncExportIframeAttr(t, 'src', 'about:blank');
    return t;
  });
  out = out.replace(/<iframe\b[^>]*id=(["'])resultIframe\1[^>]*>/i, tag => {
    let t = syncExportIframeAttr(tag, 'data-src', embedUrls.overview);
    t = syncExportIframeAttr(t, 'src', 'about:blank');
    return t;
  });
  const stamp = new Date().toISOString();
  const markerScript = '\n<scr'+'ipt data-cvn-export-stamp="'+stamp+'">\n(function(){\n  var MARKER=\'cvn_export_marker_v5\';\n  var STAMP='+JSON.stringify(stamp)+';\n  var CFG='+safeJsonStringify(exportedCfg)+';\n  try {\n    if(localStorage.getItem(MARKER) !== STAMP){\n      if(CFG.weights && localStorage.getItem(\''+WEIGHTS_KEY+'\')===null) localStorage.setItem(\''+WEIGHTS_KEY+'\', JSON.stringify(CFG.weights));\n      if(CFG.customPresets && typeof CFG.customPresets===\'object\' && localStorage.getItem(\''+CUSTOM_PRESETS_KEY+'\')===null) localStorage.setItem(\''+CUSTOM_PRESETS_KEY+'\', JSON.stringify(CFG.customPresets));\n      if(CFG.embedUrls && typeof CFG.embedUrls===\'object\' && localStorage.getItem(\''+EMBED_URLS_KEY+'\')===null) localStorage.setItem(\''+EMBED_URLS_KEY+'\', JSON.stringify(CFG.embedUrls));\n      if(CFG.uiPrefs && typeof CFG.uiPrefs===\'object\' && localStorage.getItem(\''+UI_PREFS_KEY+'\')===null){\n        localStorage.setItem(\''+UI_PREFS_KEY+'\', JSON.stringify(CFG.uiPrefs));\n        if(localStorage.getItem(\'cvn_show_gap_row\')===null) localStorage.setItem(\'cvn_show_gap_row\', CFG.uiPrefs.showGapRow===false?\'0\':\'1\');\n        if(localStorage.getItem(\'cvn_matrix_zoom\')===null) localStorage.setItem(\'cvn_matrix_zoom\', CFG.uiPrefs.matrixZoom||\'md\');\n        if(localStorage.getItem(\'cvn_perf_mode\')===null) localStorage.setItem(\'cvn_perf_mode\', CFG.uiPrefs.perfMode?\'1\':\'0\');\n      }\n      localStorage.setItem(MARKER, STAMP);\n    }\n  } catch(e){}\n})();\n</scr'+'ipt>';
  out = out.replace('</head>', () => markerScript + '\n</head>');
  return out;
}
Actions['export-code']=async function(){
  if(!isSuperUser()){ Utils.toast('Chỉ Superadmin mới có quyền xuất mã nguồn!','warning'); return; }
  Utils.toast('Đang xuất index.html và 3 file cấu hình trong js/...','info',2500); forceLocalStorageSync();
  let htmlSource=null, cfgSource=null, donateSource=null, versionSource=null;
  if(location.protocol!=='file:'){
    try{
      const [hResp,cResp,dResp,vResp]=await Promise.all([
        fetch(location.href,{cache:'no-store'}),
        fetch('./js/config.js',{cache:'no-store'}),
        fetch('./js/donate.js',{cache:'no-store'}),
        fetch('./js/version.js',{cache:'no-store'})
      ]);
      if(hResp.ok) htmlSource=await hResp.text();
      if(cResp.ok){
        const txt=await cResp.text();
        if(txt.includes('const DEFAULT_WEIGHTS')) cfgSource=injectConfigIntoSource(txt);
      }
      if(dResp.ok){
        const txt=await dResp.text();
        if(txt.includes('CVN_DONATE_CONFIG')) donateSource=txt;
      }
      if(vResp.ok){
        const txt=await vResp.text();
        if(txt.includes('CVN_VERSION_CONFIG')) versionSource=txt;
      }
    }catch(err){}
  }
  if(!htmlSource){ try{ htmlSource=reconstructCleanHTML(); }catch(err){ Utils.toast('Không dựng được HTML từ DOM: '+err.message,'error',6000); return; } }
  const finalHTML=injectWeightsIntoSource(htmlSource); if(!finalHTML){ Utils.toast('Không tạo được HTML cuối cùng','error',6000); return; }
  const exported=[['index.html',finalHTML,'text/html;charset=utf-8']];
  if(cfgSource) exported.push(['config.js',cfgSource,'application/javascript;charset=utf-8']);
  if(donateSource) exported.push(['donate.js',donateSource,'application/javascript;charset=utf-8']);
  if(versionSource) exported.push(['version.js',versionSource,'application/javascript;charset=utf-8']);
  await logAdminAction('code_exported','index.html',`files=${exported.length}; size=${finalHTML.length} bytes${cfgSource?'; config.js='+cfgSource.length:''}`);
  exported.forEach(([name,content,type])=>Utils.downloadTextFile(name,content,type));
  const complete=exported.length===4;
  const missing=['config.js','donate.js','version.js'].filter(name=>!exported.some(([n])=>n===name));
  Utils.toast(complete
    ?'Đã xuất 4 file: index.html + config.js + donate.js + version.js. Giữ đúng thư mục js/; nếu trình duyệt chặn tải nhiều file, hãy cho phép rồi xuất lại.'
    :`Đã xuất ${exported.length}/4 file. Thiếu: ${missing.join(', ')} — hãy xuất lại khi mạng ổn định.`,complete?'success':'warning',7500);
};


/* ═══ 5.6B — HUB CÔNG CỤ (KIỂM CHỨNG · THỐNG KÊ · TỐI ƯU TỔ HỢP · SỔ LƯU · TRANG NHÚNG) ═══ */
const Odds = {
  comb(n,k){ if(k<0||k>n) return 0; let r=1; for(let i=1;i<=k;i++) r=r*(n-k+i)/i; return Math.round(r); },
  fmt(n){ return Number(n).toLocaleString('vi-VN'); },
  info(type){
    const c=CVN.GAMES[type], main=this.comb(c.max,c.size), lines=[];
    if(type==='lotto'){ lines.push(['Đủ 5 số chính',main]); lines.push(['Đủ 5 số chính + số ĐB (Jackpot)',main*c.specMax]); }
    else lines.push([`Đủ ${c.size} số (Jackpot)`,main]);
    return { main, lines };
  },
  jackpotOdds(type){ const o=this.info(type); return this.fmt(o.lines[o.lines.length-1][1]); },
  hitsExpected(type){ const c=CVN.GAMES[type]; return c.size*c.size/c.max; },
  hitsVariance(type){ const c=CVN.GAMES[type], n=c.size, K=c.size, N=c.max; return n*(K/N)*(1-K/N)*(N-n)/(N-1); },
  probAtLeast(type,k){
    const c=CVN.GAMES[type]; let p=0;
    for(let x=k;x<=c.size;x++) p+=this.comb(c.size,x)*this.comb(c.max-c.size,c.size-x)/this.comb(c.max,c.size);
    return p;
  }
};
function normCdf(z){
  const t=1/(1+0.2316419*Math.abs(z)), d=0.3989423*Math.exp(-z*z/2);
  const p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));
  return z>0?1-p:p;
}
function chiSquareUniformity(rows,cfg){
  const cnt=Array(cfg.max+1).fill(0); let total=0;
  rows.forEach(r=>(r.main||[]).forEach(n=>{ const v=parseInt(n,10); if(v>=1&&v<=cfg.max){ cnt[v]++; total++; } }));
  if(total===0) return null;
  const E=total/cfg.max; let chi=0;
  for(let i=1;i<=cfg.max;i++) chi+=Math.pow(cnt[i]-E,2)/E;
  const df=cfg.max-1;
  const z=(Math.pow(chi/df,1/3)-(1-2/(9*df)))/Math.sqrt(2/(9*df));
  return { chi, df, p:1-normCdf(z), total, draws:rows.length };
}
/* Ngẫu nhiên mật mã, không thiên lệch (rejection sampling + buffer pool hiệu năng cao) */
const _rngBuf=new Uint32Array(1024); let _rngPos=1024;
function secureRandInt(n){
  if(n<=1) return 0;
  const lim=Math.floor(4294967296/n)*n; let x;
  do{
    if(_rngPos>=1024){ crypto.getRandomValues(_rngBuf); _rngPos=0; }
    x=_rngBuf[_rngPos++];
  }while(x>=lim);
  return x%n;
}
function randomSet(N,K){ const s=new Set(); while(s.size<K) s.add(1+secureRandInt(N)); return [...s].sort((a,b)=>a-b); }

/* ─── THỐNG KÊ DỮ LIỆU CHI TIẾT & QUY ĐỔI HÀNG CHỤC ─── */
function computeStats(type,winLimit='all'){
  const cfg=CVN.GAMES[type],view=buildDescriptiveView(CVN.online[type]||[],type,winLimit),rows=view.rows,T=view.win,N=cfg.max,K=cfg.size;
  const draws=rows.map(row=>getRowMeta(row).mainInts.slice(0,K)),poolDraws=rows.map(row=>{
    const meta=getRowMeta(row),nums=[...meta.mainInts.slice(0,K)];
    if(type==='power'&&Number.isFinite(meta.specInt)) nums.push(meta.specInt);
    return Array.from(new Set(nums.filter(n=>n>=1&&n<=N)));
  });
  const freq=Array.from(view.main.counts),freq30=Array.from(view.main.recent),freq5=new Int32Array(N+1);
  for(let r=0;r<Math.min(5,T);r++) for(const n of poolDraws[r]) freq5[n]++;
  const gaps=view.main.items.map(x=>({n:x.n,num:x.num,gap:x.gap,avgGap:x.avgGap,maxGap:x.maxGap,freq:x.count,freq5:freq5[x.n],freq30:freq30[x.n],
    recentCount:x.recentCount,priorCount:x.priorCount,recentRate:x.recentRate,priorRate:x.priorRate,deltaPp:x.deltaPp,ebProb:x.ebProb,ebZ:x.ebZ,ciLo:x.ciLo,ciHi:x.ciHi}));
  const sums=draws.map(d=>d.reduce((a,b)=>a+b,0)),sorted=[...sums].sort((a,b)=>a-b);
  const pct=q=>sorted.length?sorted[Math.min(sorted.length-1,Math.floor(q*sorted.length))]:0;
  const dist=fn=>{const o={};for(const d of draws){const k=fn(d);o[k]=(o[k]||0)+1;}return o;};
  const consecFn=d=>{let c=0;for(let i=1;i<d.length;i++)if(d[i]-d[i-1]===1)c++;return c;};
  const decCount=cfg.decades||Math.ceil((N+1)/10),decFreqAll=new Array(decCount).fill(0),decFreq30=new Array(decCount).fill(0),decZeroDraw=new Array(decCount).fill(0);
  const convAllMap={},conv30Map={},convLastSeen={};
  for(let i=0;i<T;i++){
    const d=draws[i],decHit=new Int32Array(decCount);
    for(const n of d){const g=getDecade(n,N);decFreqAll[g]++;if(i<30)decFreq30[g]++;decHit[g]++;}
    for(let g=0;g<decCount;g++)if(decHit[g]===0)decZeroDraw[g]++;
    const pat=getRowMeta(rows[i]).convPat;convAllMap[pat]=(convAllMap[pat]||0)+1;if(i<30)conv30Map[pat]=(conv30Map[pat]||0)+1;
    if(convLastSeen[pat]===undefined)convLastSeen[pat]=i;
  }
  const topConvPatterns=Object.keys(convAllMap).map(pat=>({pat,countAll:convAllMap[pat],count30:conv30Map[pat]||0,gap:convLastSeen[pat]??T})).sort((a,b)=>(b.count30-a.count30)||(b.countAll-a.countAll)||a.gap-b.gap);
  const zeroConv30Patterns=topConvPatterns.filter(x=>x.count30===0).slice(0,18);
  const sum5kHistVals=[];
  for(let i=0;i+5<T;i++){
    const win5=new Int32Array(N+1);
    for(let k=i+1;k<=i+5;k++)for(const n of poolDraws[k])win5[n]++;
    sum5kHistVals.push(draws[i].reduce((sum,n)=>sum+win5[n],0));
  }
  const repeatPrevDist={};
  for(let i=0;i+1<T;i++){const prev=new Set(draws[i+1]);const rep=draws[i].filter(n=>prev.has(n)).length;repeatPrevDist[rep]=(repeatPrevDist[rep]||0)+1;}
  const pairMap={};
  for(const d of poolDraws){const sorted=[...d].sort((a,b)=>a-b);for(let a=0;a<sorted.length;a++)for(let b=a+1;b<sorted.length;b++){const key=pad2(sorted[a])+' - '+pad2(sorted[b]);pairMap[key]=(pairMap[key]||0)+1;}}
  const topPairs=Object.entries(pairMap).sort((a,b)=>(b[1]-a[1])||a[0].localeCompare(b[0])).slice(0,20);
  const specStats=view.special?{sMax:cfg.specMax,sFreq:Array.from(view.special.counts),sGap:view.special.items.map(x=>x.gap),items:view.special.items}:view.powerPosition?{sMax:N,sFreq:Array.from(view.powerPosition.counts),sGap:view.powerPosition.items.map(x=>x.gap),items:view.powerPosition.items}:null;
  const mid=Math.floor(N/2);let totalOdd=0,totalLow=0,totalBalls=0;
  for(const d of draws)for(const n of d){totalBalls++;if(n%2)totalOdd++;if(n<=mid)totalLow++;}
  const tailCounts=new Array(10).fill(0),tail30=new Array(10).fill(0);
  for(let i=0;i<T;i++)for(const n of poolDraws[i]){tailCounts[n%10]++;if(i<30)tail30[n%10]++;}
  return {view,cfg,N,K,T,p:view.main.expected,freq,freq5,freq30,gaps,sums,pct,mean:view.structure.avgSum,minSum:sorted[0]||0,maxSum:sorted[sorted.length-1]||0,
    odd:dist(d=>d.filter(n=>n%2).length),low:dist(d=>d.filter(n=>n<=mid).length),consec:dist(consecFn),
    maxTail:dist(d=>Math.max(...Object.values(d.reduce((a,n)=>(a[n%10]=(a[n%10]||0)+1,a),{})))),
    maxDec:dist(d=>Math.max(...Object.values(d.reduce((a,n)=>(a[getDecade(n,N)]=(a[getDecade(n,N)]||0)+1,a),{})))),
    decCount,decFreqAll,decFreq30,decZeroDraw,convAllMap,conv30Map,topConvPatterns,zeroConv30Patterns,
    sum5kHistVals,sum5kMean:sum5kHistVals.length?sum5kHistVals.reduce((a,b)=>a+b,0)/sum5kHistVals.length:0,repeatPrevDist,
    topPairs,specStats,totalOdd,totalLow,totalBalls,recentRows:rows.slice(0,view.recentN),recentSum5k:sum5kHistVals.slice(0,view.recentN),tailCounts,tail30};
}

/* Hồ sơ cấu trúc "điển hình": giữ các giá trị chiếm ≥4% lịch sử */
function structureProfile(type){
  const cfg=CVN.GAMES[type], N=cfg.max, K=cfg.size, ideal=(N+1)/2*K, st=computeStats(type);
  const keep=(o,min)=>{ const set=new Set(); Object.keys(o).forEach(k=>{ if(o[k]/st.T>=min) set.add(parseInt(k,10)); }); return set; };
  if(st.T<60) return { sumLo:Math.round(ideal*0.65), sumHi:Math.round(ideal*1.35), odd:null, low:null, consec:null, st };
  return { sumLo:st.pct(0.05), sumHi:st.pct(0.95), odd:keep(st.odd,0.04), low:keep(st.low,0.04), consec:keep(st.consec,0.04), st };
}
const _optTailScratch=new Int32Array(10), _optDecScratch=new Int32Array(8);
function structOk(set,prof,N){
  const len=set.length, mid=N>>1;
  let s=0, oddC=0, lowC=0, cons=0;
  _optTailScratch.fill(0);
  _optDecScratch.fill(0);
  for(let i=0;i<len;i++){
    const n=set[i];
    s+=n;
    if(n&1) oddC++;
    if(n<=mid) lowC++;
    if(i>0&&n-set[i-1]===1) cons++;
    const t=n%10, g=getDecade(n,N);
    if(++_optTailScratch[t]>3) return false;
    if(++_optDecScratch[g]>3) return false;
  }
  if(s<prof.sumLo||s>prof.sumHi) return false;
  if(prof.odd&&!prof.odd.has(oddC)) return false;
  if(prof.low&&!prof.low.has(lowC)) return false;
  if(prof.consec&&!prof.consec.has(cons)) return false;
  return true;
}
/* Chỉ số "phổ biến": heuristic theo thói quen chọn số phổ thông (càng cao càng nhiều người chọn trùng) */
function popScore(arr,N){
  const K=arr.length; let s=0;
  s+=arr.filter(n=>n<=31).length/K*(N<=35?0.3:1.0);
  s+=arr.filter(n=>n<=12).length/K*0.5;
  let cons=0; for(let i=1;i<K;i++) if(arr[i]-arr[i-1]===1) cons++; s+=cons*0.45;
  const d=arr[1]-arr[0]; if(arr.every((v,i)=>i===0||v-arr[i-1]===d)) s+=2.5;
  if(arr.every(n=>n%5===0)||arr.every(n=>n%2===arr[0]%2)) s+=1.0;
  if(new Set(arr.map(n=>n%10)).size<=2) s+=0.8;
  return s;
}
function popPercentile(type,score){
  const cfg=CVN.GAMES[type], key='_pop_'+type;
  if(!CVN[key]){ const a=[]; for(let i=0;i<1500;i++) a.push(popScore(randomSet(cfg.max,cfg.size),cfg.max)); CVN[key]=a.sort((x,y)=>x-y); }
  const a=CVN[key]; let lo=0,hi=a.length; while(lo<hi){ const m=(lo+hi)>>1; if(a[m]<=score) lo=m+1; else hi=m; }
  return Math.round((a.length-lo)/a.length*100); /* % dãy ngẫu nhiên có chỉ số CAO hơn dãy này */
}

/* ─── OPT STORE (lưu trạng thái Tối ưu tổ hợp Bao & Đơn theo tài khoản & đài) ─── */
const OptStore={
  key(){
    const k='cvn_opt_state_v1_'+storageAccountId();
    if(CVN.user.uid&&CVN.user.name) migrateLegacyUserStorage(k,'cvn_opt_state_v1_'+CVN.user.name);
    return k;
  },
  loadAll(){
    try{
      const raw=localStorage.getItem(this.key());
      if(!raw) return { bao:{}, single:{} };
      const parsed=JSON.parse(raw);
      return { bao:(parsed&&parsed.bao&&typeof parsed.bao==='object')?parsed.bao:{}, single:(parsed&&parsed.single&&typeof parsed.single==='object')?parsed.single:{} };
    }catch{ return { bao:{}, single:{} }; }
  },
  sanitize(kind,data){
    if(!data||!Array.isArray(data.tickets)||!data.tickets.length) return null;
    const cfg=CVN.GAMES[data.type]; if(!cfg) return null;
    const tickets=data.tickets.map(t=>{
      const nums=normalizeMainNumbers(t.main||t.mainStrs||[],cfg.max,cfg.size);
      const mStrs=nums.map(n=>pad2(n));
      const spN=cfg.specSeparate?normalizeSpecNumber(t.spec??t.specStr,cfg.specMax):null;
      const spStr=spN?pad2(spN):null;
      return { ...t, main:nums, mainStrs:mStrs, spec:spN, specStr:spStr };
    }).filter(t=>t.main.length===cfg.size&&(!cfg.specSeparate||t.spec));
    if(!tickets.length) return null;
    if(kind==='bao'){
      const main=normalizeMainNumbers(data.main||data.mainStrs||[],cfg.max);
      const mainStrs=main.map(n=>pad2(n));
      const spN=cfg.specSeparate?normalizeSpecNumber(data.spec??data.specStr,cfg.specMax):null;
      return { ...data, kind:'bao', main, mainStrs, spec:spN, specStr:spN?pad2(spN):null, tickets };
    }
    return { ...data, kind:'single', tickets };
  },
  get(kind,game){
    const bucket=kind==='bao'?'bao':'single';
    const all=this.loadAll();
    return this.sanitize(bucket,all[bucket]?.[game]||null);
  },
  set(kind,game,data){
    if(!game) return;
    const bucket=kind==='bao'?'bao':'single';
    const all=this.loadAll();
    if(!all[bucket]||typeof all[bucket]!=='object') all[bucket]={};
    if(!data) delete all[bucket][game];
    else all[bucket][game]=this.sanitize(bucket,data);
    try{
      if(!Object.keys(all.bao).length&&!Object.keys(all.single).length) localStorage.removeItem(this.key());
      else localStorage.setItem(this.key(),JSON.stringify(all));
    }catch{}
  },
  clear(kind,game){ this.set(kind,game,null); },
  syncHub(game, force=false){
    if(!force&&Hub._syncedGame===game) return;
    Hub._syncedGame=game;
    Hub._bao=this.get('bao',game);
    Hub._opt=this.get('single',game);
  }
};

/* ─── EMBED URLS STORE (Cấu hình trang nhúng trong Tiện ích) ─── */
const EMBED_URLS_KEY='cvn_embed_urls_v1';
const DEFAULT_EMBED_URLS={
  lotto:'https://www.minhchinh.com/truc-tiep-xo-so-tu-chon-lotto-535.html',
  mega:'https://www.minhchinh.com/truc-tiep-xo-so-tu-chon-mega-645.html',
  power:'https://www.minhchinh.com/truc-tiep-xo-so-tu-chon-power-655.html',
  overview:'https://www.minhchinh.com/xo-so-dien-toan.html'
};
function sanitizeEmbedUrl(raw,fallback=''){
  const s=String(raw||'').trim();
  if(!s) return fallback;
  try{
    const u=new URL(s);
    if(u.protocol!=='https:') return null;
    if(typeof location!=='undefined'&&location.protocol&&location.protocol.startsWith('http')&&u.origin===location.origin){
      const _np=p=>String(p||'/').replace(/\/index\.html?$/i,'/').replace(/\/+$/,'')||'/';
      if(_np(u.pathname)===_np(location.pathname)) return null;
    }
    const host=String(u.hostname||'').toLowerCase().replace(/^\[|\]$/g,'');
    if(!host||!host.includes('.')||host==='localhost'||host.endsWith('.local')||host==='::1') return null;
    if(/^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return null;
    if(/^(fc|fd|fe80:)/i.test(host)) return null;
    return u.href;
  }catch{}
  return null;
}
function getExportedEmbedDefaults(){
  const base={ ...DEFAULT_EMBED_URLS };
  try{
    const ext=(typeof DEFAULT_EXPORTED_CONFIG==='object'&&DEFAULT_EXPORTED_CONFIG&&DEFAULT_EXPORTED_CONFIG.embedUrls&&typeof DEFAULT_EXPORTED_CONFIG.embedUrls==='object')?DEFAULT_EXPORTED_CONFIG.embedUrls:null;
    if(!ext) return base;
    return {
      lotto:sanitizeEmbedUrl(ext.lotto,base.lotto)||base.lotto,
      mega:sanitizeEmbedUrl(ext.mega,base.mega)||base.mega,
      power:sanitizeEmbedUrl(ext.power,base.power)||base.power,
      overview:sanitizeEmbedUrl(ext.overview,base.overview)||base.overview
    };
  }catch{ return base; }
}
function loadEmbedUrls(){
  const def=getExportedEmbedDefaults();
  try{
    const raw=localStorage.getItem(EMBED_URLS_KEY);
    if(!raw) return def;
    const p=JSON.parse(raw);
    return {
      lotto:sanitizeEmbedUrl(p?.lotto,def.lotto)||def.lotto,
      mega:sanitizeEmbedUrl(p?.mega,def.mega)||def.mega,
      power:sanitizeEmbedUrl(p?.power,def.power)||def.power,
      overview:sanitizeEmbedUrl(p?.overview,def.overview)||def.overview
    };
  }catch{ return def; }
}
function saveEmbedUrls(urls){
  try{ localStorage.setItem(EMBED_URLS_KEY,JSON.stringify(urls)); return true; }
  catch{ return false; }
}
function applyEmbedUrlsToDom(urls=null){
  const u=urls||loadEmbedUrls();
  const side=document.getElementById('sidebarResultIframe');
  if(side){
    side.dataset.srcLotto=u.lotto;
    side.dataset.srcMega=u.mega;
    side.dataset.srcPower=u.power;
    const curKey='src'+CVN.currentType.charAt(0).toUpperCase()+CVN.currentType.slice(1);
    const activeUrl=u[CVN.currentType]||side.dataset[curKey];
    if(side.getAttribute('src')!=='about:blank'&&activeUrl&&side.src!==activeUrl) side.src=activeUrl;
  }
  const main=document.getElementById('resultIframe');
  if(main){
    main.dataset.src=u.overview;
    if(main.getAttribute('src')!=='about:blank'&&main.src!==u.overview) main.src=u.overview;
  }
}
function renderEmbedsTab(){
  const pane=document.getElementById('hubPane'); if(!pane) return;
  const u=loadEmbedUrls();
  pane.innerHTML=`
    <div class="tl-note" style="border-color:var(--glow)">Tùy chỉnh địa chỉ các trang web hiển thị trong khung <b>KQ trực tiếp (Sidebar)</b> và chế độ xem <b>Trang KQ chính</b>. Chỉ chấp nhận URL công khai <b>https://</b> (không nhận localhost/nội bộ); bỏ trống sẽ dùng URL mặc định ban đầu. Lưu ý: một số trang bên ngoài có thể chặn hiển thị trong iframe do chính sách <i>X-Frame-Options / CSP</i> của trang đó.</div>
    <div class="opt-panel-card">
      <div class="opt-panel-head"><div class="tl-sec">URL trang nhúng theo từng khung hiển thị</div><span class="opt-badge-muted">Lưu cục bộ trên trình duyệt này</span></div>
      <div style="display:grid;grid-template-columns:1fr;gap:8px;margin-top:6px">
        <label class="tl-lbl">1. Khung KQ trực tiếp — Lotto 5/35 (Sidebar)<input type="url" id="embedUrlLotto" class="tl-input" value="${escapeAttr(u.lotto)}" placeholder="${escapeAttr(DEFAULT_EMBED_URLS.lotto)}"></label>
        <label class="tl-lbl">2. Khung KQ trực tiếp — Mega 6/45 (Sidebar)<input type="url" id="embedUrlMega" class="tl-input" value="${escapeAttr(u.mega)}" placeholder="${escapeAttr(DEFAULT_EMBED_URLS.mega)}"></label>
        <label class="tl-lbl">3. Khung KQ trực tiếp — Power 6/55 (Sidebar)<input type="url" id="embedUrlPower" class="tl-input" value="${escapeAttr(u.power)}" placeholder="${escapeAttr(DEFAULT_EMBED_URLS.power)}"></label>
        <label class="tl-lbl">4. Trang tổng hợp kết quả Điện toán (Nút Trang KQ)<input type="url" id="embedUrlOverview" class="tl-input" value="${escapeAttr(u.overview)}" placeholder="${escapeAttr(DEFAULT_EMBED_URLS.overview)}"></label>
      </div>
      <div class="opt-actions-bar" style="margin-top:10px">
        <button type="button" class="btn-export-premium" data-action="embed-save" style="height:26px;padding:0 12px;font-size:.66rem;border-color:var(--green);color:var(--green)">💾 LƯU &amp; ÁP DỤNG</button>
        <button type="button" class="btn-export-premium" data-action="embed-reset" style="height:26px;padding:0 12px;font-size:.66rem;border-color:var(--orange);color:var(--orange)">↺ Khôi phục mặc định</button>
      </div>
    </div>`;
}
Actions['embed-save']=()=>{
  const next={};
  const fields=[['lotto','embedUrlLotto','Lotto 5/35'],['mega','embedUrlMega','Mega 6/45'],['power','embedUrlPower','Power 6/55'],['overview','embedUrlOverview','Trang KQ tổng hợp']];
  for(const [k,id,label] of fields){
    const raw=document.getElementById(id)?.value||'';
    const clean=sanitizeEmbedUrl(raw,DEFAULT_EMBED_URLS[k]);
    if(!clean){ Utils.toast(`URL mục "${label}" không hợp lệ (chỉ chấp nhận https:// tên miền công khai)`,'error',4500); return; }
    next[k]=clean;
  }
  const savedOk=saveEmbedUrls(next);
  applyEmbedUrlsToDom(next);
  renderEmbedsTab();
  logAdminAction('embeds_updated','embed_urls','Cập nhật URL trang nhúng');
  Utils.toast(savedOk?'Đã lưu & cập nhật địa chỉ trang nhúng':'Đã áp dụng tạm thời (trình duyệt đang chặn localStorage)',savedOk?'success':'warning');
};
Actions['embed-reset']=()=>{
  const def={ ...DEFAULT_EMBED_URLS };
  saveEmbedUrls(def);
  applyEmbedUrlsToDom(def);
  renderEmbedsTab();
  logAdminAction('embeds_updated','embed_urls','Khôi phục URL trang nhúng mặc định');
  Utils.toast('Đã khôi phục URL trang nhúng mặc định','info');
};

/* ─── HUB ─── */
const Hub={ tab:'filter', trendSubTab:'loto35', game:'lotto', statsWin:'all', trendMode:'top_up', trendWin:'auto', trendSelected:null, trendFocus:null, btPeriod:300, btTickets:1, btLines:6, btMode:'layers', lgFilterGame:'all', lgFilterStatus:'all', lgFilterMonth:'all', lgFilterQuery:'', lgGroupMode:'game-month', lgCollapsed:{}, _syncedGame:'', _ledgerRenderedMap:null, _ledgerSource:'', _ledgerSourceSig:'', reportWin:'all', tabs:[['filter','🔍 Lọc số EB'],['verify','🧪 Kiểm chứng'],['settings','⚙️ Cài đặt'],['stats','📊 Thống kê'],['trend','📈 Xu hướng'],['opt','🎯 Tối ưu tổ hợp'],['ledger','🎟️ Sổ lưu'],['embeds','🌐 Trang nhúng'],['ui','🎨 Giao diện'],['restore','♻️ Khôi phục'],['report','🧾 Xuất báo cáo']], _prefill:null, _pendingBaoMeta:null };
function renderUiTab(){
  const pane=document.getElementById('hubPane');
  if(!pane) return;
  const mode=getThemeMode();
  const pickerVal=(id,def)=>document.getElementById(id)?.value||def;
  const defs=(typeof THEME_PICKER_DEFAULTS!=='undefined'&&THEME_PICKER_DEFAULTS[mode])||DEFAULT_UI_PREFS.colors;
  const rowVal=(prop,kind)=>{ const v=document.documentElement.style.getPropertyValue(prop).trim(); return /^#[0-9a-f]{6}$/i.test(v)?v:getRowColorDefault(kind); };
  const heat=getHeatPalette();
  const zoom=typeof getMatrixZoomMode==='function'?getMatrixZoomMode():'md';
  const screenScale=typeof getScreenScale==='function'?getScreenScale():'auto';
  const perf=document.documentElement.classList.contains('perf');
  const gapOn=CVN.showGapRow!==false, heatOn=CVN.showHeatHead!==false;
  let hasPreset=false; try{ hasPreset=!!localStorage.getItem('cvn_ui_preset_v1'); }catch{}
  const colorField=(kind,label,val)=>`<label class="ui-color-field"><input type="color" data-ui-color="${kind}" value="${val}"><span>${escapeHtml(label)}</span></label>`;
  const heatBtns=Object.entries(HEAT_PALETTES).map(([k,p])=>{
    const mid=`rgb(${p.mid[0]},${p.mid[1]},${p.mid[2]})`;
    return `<button type="button" class="ui-seg-btn ${heat===k?'is-active':''}" data-action="set-heat-palette" data-palette="${k}" aria-pressed="${heat===k}"><i class="heat-dot" style="background:${mid}"></i>${p.label}</button>`;
  }).join('');
  const zoomBtns=[['sm','🔎 Nhỏ'],['md','🔍 Vừa'],['lg','🔭 Lớn']].map(([z,l])=>`<button type="button" class="ui-seg-btn ${zoom===z?'is-active':''}" data-action="set-matrix-zoom" data-zoom="${z}" aria-pressed="${zoom===z}">${l}</button>`).join('');
  pane.innerHTML=`<div class="tl-sec" data-tooltip-id="uiThemeMode" style="margin-top:4px">Chế độ hiển thị</div>
    <div class="theme-mode-grid">
      <button type="button" class="theme-mode-card ${mode==='dark'?'is-active':''}" data-action="set-theme-mode" data-theme-mode="dark" aria-pressed="${mode==='dark'}">
        <span class="theme-mode-head"><b>🌙 Chế độ Tối</b><span class="theme-mode-swatches"><i style="background:#08080c"></i><i style="background:#121521"></i><i style="background:#00f2fe"></i></span></span>
        <span class="theme-mode-desc">Nền tối sâu, dịu mắt khi phân tích ban đêm.</span>
      </button>
      <button type="button" class="theme-mode-card ${mode==='hybrid'?'is-active':''}" data-action="set-theme-mode" data-theme-mode="hybrid" aria-pressed="${mode==='hybrid'}">
        <span class="theme-mode-head"><b>🌗 Hòa trộn</b><span class="theme-mode-swatches"><i style="background:#f1f5f9"></i><i style="background:#07070a"></i><i style="background:#0284c7"></i></span></span>
        <span class="theme-mode-desc">Khung điều khiển sáng, vùng ma trận và biểu đồ giữ nền tối.</span>
      </button>
      <button type="button" class="theme-mode-card ${mode==='light'?'is-active':''}" data-action="set-theme-mode" data-theme-mode="light" aria-pressed="${mode==='light'}">
        <span class="theme-mode-head"><b>☀️ Chế độ Sáng</b><span class="theme-mode-swatches"><i style="background:#f1f5f9"></i><i style="background:#ffffff"></i><i style="background:#15803d"></i></span></span>
        <span class="theme-mode-desc">Nền sáng toàn hệ thống, chữ đậm dễ đọc ban ngày.</span>
      </button>
    </div>
    <div class="ui-pref-section">
      <div class="ui-pref-card">
        <div class="ui-pref-title">🎨 Màu biểu đồ <small>bấm ô màu để đổi — áp dụng ngay</small></div>
        <div class="ui-color-grid">
          ${colorField('matrixBg','Nền ma trận',pickerVal('pickerMatrixBg',defs.matrixBg))}
          ${colorField('mainColor','Số chính',pickerVal('pickerMainColor',defs.mainColor))}
          ${colorField('specColor','Số đặc biệt',pickerVal('pickerSpecColor',defs.specColor))}
          ${colorField('textColor','Chữ trong ô',pickerVal('pickerTextColor',defs.textColor))}
          ${colorField('hoverColor','Đường soi',pickerVal('pickerHoverColor',defs.hoverColor))}
          ${colorField('countColor','Hàng tần suất',rowVal('--row-count-color','count'))}
          ${colorField('testColor','Hàng thử nghiệm',rowVal('--row-test-color','test'))}
          ${colorField('gapColor','Hàng kỳ vắng',rowVal('--row-gap-color','gap'))}
        </div>
        <div class="ui-pref-actions">
          <button type="button" class="ui-seg-btn" data-action="reset-colors">🔄 Mặc định theo chế độ</button>
          <span class="ui-saved-note">Số chính/ĐB mặc định trắng ở nền tối, đen ở nền sáng.</span>
        </div>
      </div>
      <div class="ui-pref-card">
        <div class="ui-pref-title">🌡️ Màu nhiệt cột <small>bảng màu tiêu đề số</small></div>
        <div class="ui-seg-row">${heatBtns}</div>
      </div>
      <div class="ui-pref-card">
        <div class="ui-pref-title">📐 Kích thước biểu đồ &amp; hiển thị</div>
        <div class="ui-seg-row">${zoomBtns}</div>
        <div class="ui-seg-row" style="margin-top:6px">
          <button type="button" class="ui-seg-btn ${gapOn?'is-active':''}" data-action="ui-toggle-gap" aria-pressed="${gapOn}">⏳ Hàng Gap: ${gapOn?'BẬT':'TẮT'}</button>
          <button type="button" class="ui-seg-btn ${heatOn?'is-active':''}" data-action="ui-toggle-heat" aria-pressed="${heatOn}">🌡️ Nhiệt cột: ${heatOn?'BẬT':'TẮT'}</button>
          <button type="button" class="ui-seg-btn ${perf?'is-active':''}" data-action="ui-toggle-perf" aria-pressed="${perf}" title="Mặc định TẮT = hiệu ứng đầy đủ (chữ chạy, bóng chạy, chuyển động). Chỉ bật khi máy yếu / thấy giật.">${perf?'🐢 Tiết kiệm hiệu ứng':'✨ Hiệu ứng đầy đủ'}</button>
        </div>
        <div class="ui-seg-row" style="margin-top:6px">
          ${[['auto','🖥️ Tự động'],['hd','HD'],['fhd','Full HD'],['4k','4K']].map(([s,l])=>`<button type="button" class="ui-seg-btn ${screenScale===s?'is-active':''}" data-action="set-screen-scale" data-screen="${s}" aria-pressed="${screenScale===s}">${l}</button>`).join('')}
        </div>
        <div class="ui-saved-note" style="margin-top:4px">Tối ưu màn hình: HD thu nhỏ nhẹ, Full HD chuẩn, 4K phóng to chữ để đọc thoải mái trên TV/màn hình lớn.</div>
      </div>
      <div class="ui-pref-card">
        <div class="ui-pref-title">💾 Preset giao diện <small>lưu toàn bộ lựa chọn ở trên</small></div>
        <div class="ui-pref-actions">
          <button type="button" class="ui-seg-btn is-active" data-action="ui-save-preset">💾 Lưu preset</button>
          <button type="button" class="ui-seg-btn" data-action="ui-load-preset" ${hasPreset?'':'disabled style="opacity:.45;cursor:not-allowed"'}>📂 Nạp preset</button>
          <span class="ui-saved-note">${hasPreset?'Đã có preset đã lưu trên trình duyệt này.':'Chưa có preset — bấm Lưu preset để tạo.'}</span>
        </div>
      </div>
    </div>`;
  syncThemeModeUI();
}
document.addEventListener('input',e=>{
  const inp=e.target.closest?.('[data-ui-color]');
  if(!inp) return;
  const kind=inp.dataset.uiColor, val=inp.value;
  const map={matrixBg:'pickerMatrixBg',mainColor:'pickerMainColor',specColor:'pickerSpecColor',textColor:'pickerTextColor',hoverColor:'pickerHoverColor'};
  if(map[kind]){
    const el=document.getElementById(map[kind]); if(el) el.value=val;
    applyThemeFromPickers(true);
    _matrixBaseKey=''; if(typeof renderMatrix==='function') renderMatrix();
  } else {
    const prop=kind==='countColor'?'--row-count-color':(kind==='testColor'?'--row-test-color':'--row-gap-color');
    document.documentElement.style.setProperty(prop,val);
    saveUiPrefs();
  }
});
Actions['ui-toggle-gap']=function(){
  const ref=document.getElementById('btnToggleGapRow');
  CVN.showGapRow=!(CVN.showGapRow!==false);
  if(ref){ ref.classList.toggle('active',CVN.showGapRow); ref.setAttribute('aria-pressed',String(CVN.showGapRow)); }
  saveUiPrefs();
  const table=document.getElementById('matrixTable');
  if(!CVN.showGapRow){ table?.querySelector('tr.gap-row')?.remove(); }
  renderMatrix();
  renderUiTab();
};
Actions['ui-toggle-heat']=function(){
  const ref=document.getElementById('btnToggleHeatHead');
  CVN.showHeatHead=!(CVN.showHeatHead!==false);
  if(ref){ ref.classList.toggle('active',CVN.showHeatHead); ref.setAttribute('aria-pressed',String(CVN.showHeatHead)); }
  saveUiPrefs();
  renderMatrix();
  renderUiTab();
};
Actions['ui-toggle-perf']=function(){
  Actions['toggle-perf']?.();
  saveUiPrefs();
  renderUiTab();
};
Actions['set-screen-scale']=function(el){
  const s=el?.dataset?.screen||'auto';
  applyScreenScale(s,{ persist:true });
  renderUiTab();
  const names={ auto:'Tự động theo thiết bị', hd:'HD (1366×768)', fhd:'Full HD (1920×1080)', '4k':'4K (3840×2160)' };
  Utils.toast(`Đã tối ưu màn hình: ${names[s]||s}`,'success',2000);
};

/* ── TAB: KHÔI PHỤC — xoá/khôi phục từng nhóm cài đặt đã lưu ── */
function renderRestoreTab(){
  const pane=document.getElementById('hubPane'); if(!pane) return;
  const acc=escapeHtml(CVN.user?.name||CVN.user?.uid||'khách');
  const card=(icon,title,desc,label,action,tone='')=>`<div class="ui-pref-card">
    <div class="ui-pref-title">${icon} ${title}</div>
    <div style="font-size:.62rem;color:var(--muted);line-height:1.5;margin:4px 0 6px">${desc}</div>
    <div class="ui-pref-actions"><button type="button" class="ui-seg-btn ${tone}" data-action="${action}">${label}</button></div>
  </div>`;
  pane.innerHTML=`<div class="tl-note" style="margin-bottom:6px">♻️ <b>Khôi phục & Xoá cài đặt</b> — áp dụng cho tài khoản <b>${acc}</b> trên trình duyệt này. Mỗi nhóm xoá độc lập, có xác nhận trước khi thực hiện.</div>
    <div class="ui-pref-section">
      ${card('🎟️','Sổ lưu & Ngân sách','Xoá toàn bộ vé đã lưu, kết quả đối chiếu và giới hạn ngân sách tháng.','🗑️ Xoá sổ lưu & ngân sách','restore-ledger','')}
      ${card('⚙️','Trọng số thuật toán','Đưa toàn bộ tham số mô hình phủ EB về mặc định nhà phát triển.','🔄 Khôi phục mặc định','restore-weights','')}
      ${card('🧩','Preset tùy chỉnh','Xoá tất cả preset đã lưu (preset hệ thống vẫn giữ nguyên).','🗑️ Xoá preset tùy chỉnh','restore-presets','')}
      ${card('🔒','Khoá số & Dự đoán','Xoá các ô Khóa số, Hàng chục, Biên 5K, QĐ 30K của đài hiện tại và toàn bộ dãy dự đoán.','🗑️ Xoá khoá & dự đoán','restore-locks','')}
      ${card('🔍','Kết quả lọc EB','Xoá kết quả dàn phủ EB đã tính cho cả 3 đài (không ảnh hưởng trọng số).','🗑️ Xoá kết quả lọc','restore-filter','')}
      ${card('🎨','Giao diện & Hiệu ứng','Về chế độ Tối, bảng màu mặc định, hiệu ứng đầy đủ và cỡ ô Vừa.','🔄 Khôi phục giao diện','restore-ui','')}
      ${card('🔔','Thông báo','Xoá lịch sử thông báo, trạng thái đã đọc và nhắc nhở của tài khoản.','🗑️ Xoá thông báo','restore-notifs','')}
      ${card('🌐','Trang nhúng','Khôi phục địa chỉ iframe kết quả mặc định.','🔄 Khôi phục URL mặc định','restore-embeds','')}
      ${card('💾','Sao lưu / Khôi phục file','Xuất bản sao đầy đủ hoặc nạp lại từ file JSON (giữ đăng nhập).','📤 Xuất bản sao','backup-all','')}
      ${card('⚠️','Xoá toàn bộ cấu hình (giữ đăng nhập)','Xoá trọng số, preset, giao diện, sổ lưu, khoá, thông báo của tài khoản này rồi tải lại ứng dụng. Không thể hoàn tác.','🧨 Xoá toàn bộ cấu hình','restore-all-local','is-danger')}
    </div>`;
}
/* ─── TAB: XUẤT BÁO CÁO (3 đài · gợi ý số · thống kê · xu hướng) ─── */
function buildReportData(winLimit){
  const games=[];
  for(const g of ['lotto','mega','power']){
    const cfg=CVN.GAMES[g],rows=CVN.online[g]||[];
    if(rows.length<6){games.push({key:g,cfg,empty:true,count:rows.length});continue;}
    const st=computeStats(g,winLimit),latest=getRowMeta(rows[0]),T=st.T;
    const freqTop=[...st.gaps].sort((a,b)=>b.freq-a.freq||a.gap-b.gap).slice(0,10);
    const freqLow=[...st.gaps].sort((a,b)=>a.freq-b.freq||b.gap-a.gap).slice(0,10);
    const gapTop=[...st.gaps].sort((a,b)=>b.gap-a.gap||((b.avgGap??0)-(a.avgGap??0))).slice(0,8);
    const movers=st.view.compareOk?st.gaps:[];
    const deltaPos=[...movers].sort((a,b)=>b.deltaPp-a.deltaPp).slice(0,8);
    const deltaNeg=[...movers].sort((a,b)=>a.deltaPp-b.deltaPp).slice(0,8);
    const topCount=o=>Object.entries(o||{}).map(([k,v])=>[parseInt(k,10),v]).sort((a,b)=>b[1]-a[1]).slice(0,3);
    const fb=CVN.feasible?.[g]||{};
    const feasMain=(fb.calculatedMain||[]).slice(),feasSpec=(fb.calculatedSpec||[]).slice();
    const selMain=(fb.selectedMain||[]).slice(),selSpec=(fb.selectedSpec||[]).slice();
    const preds=(g===CVN.currentType?CVN.predictions:[]).filter(p=>p&&Array.isArray(p.main)&&p.main.length).slice(0,12).map(p=>({main:p.main.slice(),spec:p.spec}));
    let specTop=[];
    if(st.specStats){
      specTop=st.specStats.items.filter(x=>x.count>0).sort((a,b)=>b.count-a.count||a.gap-b.gap).slice(0,8).map(x=>({n:x.n,freq:x.count,gap:x.gap}));
    }
    games.push({
      key:g,cfg,empty:false,T,compareOk:st.view.compareOk,compareN:st.view.compareN,expected:st.p,
      latest:{date:rows[0].date||latest.date||'',main:latest.mainInts.slice(),spec:Number.isFinite(latest.specInt)?latest.specInt:null},
      oldestDate:rows[T-1]?.date||'',
      sum:{mean:st.mean,median:st.pct(.5),min:st.minSum,max:st.maxSum},
      odd:topCount(st.odd),low:topCount(st.low),freqTop,freqLow,gapTop,deltaPos,deltaNeg,
      pairs:(st.topPairs||[]).slice(0,6),specTop,feasMain,feasSpec,selMain,selSpec,preds,
      note:{calc:feasMain.length>0}
    });
  }
  const now=new Date();
  return {genAt:now,genText:now.toLocaleString('vi-VN'),version:(typeof APP_VERSION!=='undefined'?APP_VERSION:''),user:CVN.user?.name||'khách',winLabel:winLimit==='all'?'toàn bộ':winLimit+' kỳ',games};
}
function reportNumList(arr, per){
  const p=per||12, out=[];
  for(let i=0;i<arr.length;i+=p) out.push(arr.slice(i,i+p).map(n=>pad2(n)).join(' '));
  return out;
}
function reportToText(d){
  const L=[];
  L.push('CVN SYSTEM — BÁO CÁO PHÂN TÍCH TỔNG HỢP');
  L.push(`Tạo lúc: ${d.genText} · Tài khoản: ${d.user} · Phiên bản: V${d.version} · Dữ liệu: ${d.winLabel}`);
  L.push('Báo cáo mô tả dữ liệu đã quay và dàn phủ EB hiện tại, không đảm bảo trúng thưởng. Không dùng cho mục đích trái pháp luật.');
  d.games.forEach(g=>{
    L.push('');L.push('='.repeat(62));L.push(`ĐÀI ${g.cfg.name.toUpperCase()}`);L.push('='.repeat(62));
    if(g.empty){L.push(`(Chưa đủ dữ liệu — hiện có ${g.count} kỳ)`);return;}
    const sp=g.latest.spec!==null?` | ${g.cfg.specSeparate?'ĐB':'Power'} ${pad2(g.latest.spec)}`:'';
    L.push(`■ DỮ LIỆU: ${g.T} kỳ · ${g.oldestDate||'?'} → ${g.latest.date||'?'} · Kỳ mới nhất: ${g.latest.main.map(n=>pad2(n)).join(' ')}${sp}`);
    L.push('');L.push('■ DÀN PHỦ EB HIỆN TẠI');
    if(g.feasMain.length){
      L.push(`   Dàn lọc ${g.feasMain.length}/${g.cfg.max} số:`);reportNumList(g.feasMain).forEach(l=>L.push('     '+l));
      if(g.feasSpec.length)L.push(`   ${g.cfg.specSeparate?'Số ĐB':'Số Power'} gợi ý: ${g.feasSpec.map(n=>pad2(n)).join(' ')}`);
      if(g.selMain.length)L.push(`   Đang chọn (${g.selMain.length}): ${g.selMain.map(n=>pad2(n)).join(' ')}`);
    }else L.push('   (Chưa bấm LỌC EB cho đài này trong phiên hiện tại)');
    if(g.preds.length){
      L.push(`   Bộ dự đoán trên màn hình (${g.preds.length} dãy):`);
      g.preds.forEach((p,i)=>{const sp2=p.spec&&g.cfg.specSeparate?` | ${pad2(p.spec)}`:'';L.push(`     ${String.fromCharCode(65+(i%6))}: ${p.main.map(n=>pad2(n)).join(' ')}${sp2}`);});
    }
    L.push('');L.push(`■ THỐNG KÊ MÔ TẢ (${g.T} kỳ)`);
    L.push(`   Tổng dãy ${g.cfg.size} số chính: TB ${g.sum.mean.toFixed(2)} · trung vị ${g.sum.median} · thấp nhất ${g.sum.min} · cao nhất ${g.sum.max}`);
    L.push(`   Kỳ vọng mỗi số/kỳ: ${(g.expected*100).toFixed(2)}% (${(g.T*g.expected).toFixed(1)} lần trong mẫu)`);
    L.push(`   Chẳn/lẻ (số lẻ trong dãy): ${g.odd.map(([k,v])=>`${k} số: ${v} kỳ`).join(' · ')}`);
    L.push(`   Cao/thấp (số ≤ giữa dải): ${g.low.map(([k,v])=>`${k} số: ${v} kỳ`).join(' · ')}`);
    L.push(`   Top tần suất: ${g.freqTop.map(x=>`${pad2(x.n)}(${x.freq})`).join(' · ')}`);
    L.push(`   Tần suất thấp: ${g.freqLow.map(x=>`${pad2(x.n)}(${x.freq})`).join(' · ')}`);
    L.push(`   Gap hiện tại dài: ${g.gapTop.map(x=>`${pad2(x.n)}(${x.gap} kỳ)`).join(' · ')}`);
    L.push(`   Cặp đi cùng: ${g.pairs.map(([p,c])=>`${p} (${c})`).join(' · ')||'(chưa đủ dữ liệu)'}`);
    if(g.specTop.length)L.push(`   ${g.cfg.specSeparate?'Số ĐB':'Số Power theo vị trí'} về nhiều: ${g.specTop.map(x=>`${pad2(x.n)}(${x.freq})`).join(' · ')}`);
    L.push('');
    if(g.compareOk){
      L.push(`■ SO SÁNH HAI ĐOẠN (${g.compareN} kỳ gần nhất vs ${g.compareN} kỳ liền trước)`);
      L.push(`   Chênh dương lớn nhất: ${g.deltaPos.map(x=>`${pad2(x.n)}(${x.deltaPp>=0?'+':''}${x.deltaPp.toFixed(1)} pp)`).join(' · ')}`);
      L.push(`   Chênh âm lớn nhất: ${g.deltaNeg.map(x=>`${pad2(x.n)}(${x.deltaPp.toFixed(1)} pp)`).join(' · ')}`);
    }else L.push('■ SO SÁNH HAI ĐOẠN: bỏ qua vì chưa đủ 10 kỳ.');
    L.push('   Gap dài không có nghĩa số “đến hạn”; chênh lệch giữa hai đoạn không phải dự báo.');
  });
  L.push('');L.push('— Hết báo cáo · CVN System —');return L.join('\n');
}
function reportToHtml(d){
  const esc=s=>escapeHtml(String(s));
  const chips=(arr,fn)=>arr.length?`<span class="rep-chips">${arr.map(x=>`<span class="rep-chip">${esc(fn(x))}</span>`).join('')}</span>`:'<i>(không có)</i>';
  const sec=(title,body)=>`<h3>${esc(title)}</h3>${body}`;
  const gamesHtml=d.games.map(g=>{
    if(g.empty) return `<section class="rep-game"><h2>Đài ${esc(g.cfg.name)}</h2><p>Chưa đủ dữ liệu — hiện có ${g.count} kỳ.</p></section>`;
    const sp=g.latest.spec!==null?` · ${g.cfg.specSeparate?'ĐB':'Power'} ${pad2(g.latest.spec)}`:'';
    const predRows=g.preds.map((p,i)=>{
      const sp2=(p.spec&&g.cfg.specSeparate)?` | ${pad2(p.spec)}`:'';
      return `<tr><td>${String.fromCharCode(65+(i%6))}</td><td class="rep-mono">${esc(p.main.map(n=>pad2(n)).join(' ')+sp2)}</td></tr>`;
    }).join('');
    return `<section class="rep-game">
      <h2>Đài ${esc(g.cfg.name)} <small>${g.T} kỳ</small></h2>
      ${sec('Dữ liệu',`<p>${esc(g.oldestDate||'?')} → <b>${esc(g.latest.date||'?')}</b> · Kỳ mới nhất: <span class="rep-mono">${esc(g.latest.main.map(n=>pad2(n)).join(' ')+sp)}</span></p>`)}
      ${sec('Gợi ý số (dàn phủ EB hiện tại)', g.feasMain.length
        ? `<p><b>Dàn phủ ${g.feasMain.length}/${g.cfg.max} số:</b> ${chips(g.feasMain,n=>pad2(n))}</p>${g.feasSpec.length?`<p><b>${g.cfg.specSeparate?'Số ĐB':'Số Power'} gợi ý:</b> ${chips(g.feasSpec,n=>pad2(n))}</p>`:''}${g.selMain.length?`<p><b>Đang chọn (${g.selMain.length}):</b> ${chips(g.selMain,n=>pad2(n))}</p>`:''}`
        : '<p><i>Chưa bấm LỌC EB cho đài này trong phiên hiện tại.</i></p>')}
      ${predRows?sec(`Bộ dự đoán trên màn hình (${g.preds.length} dãy)`,`<table class="rep-table"><tr><th>Dãy</th><th>Bộ số</th></tr>${predRows}</table>`):''}
      ${sec('Thống kê',`<table class="rep-table rep-kv">
        <tr><td>Tổng dãy</td><td>TB ${g.sum.mean.toFixed(2)} · trung vị ${g.sum.median} · min ${g.sum.min} · max ${g.sum.max}</td></tr>
        <tr><td>Chẳn/lẻ</td><td>${esc(g.odd.map(([k,v])=>`${k} số: ${v} kỳ`).join(' · '))}</td></tr>
        <tr><td>Cao/thấp</td><td>${esc(g.low.map(([k,v])=>`${k} số: ${v} kỳ`).join(' · '))}</td></tr>
        <tr><td>Top tần suất</td><td>${chips(g.freqTop,x=>`${pad2(x.n)} (${x.freq})`)}</td></tr>
        <tr><td>Tần suất thấp</td><td>${chips(g.freqLow,x=>`${pad2(x.n)} (${x.freq})`)}</td></tr>
        <tr><td>Gap hiện tại dài</td><td>${chips(g.gapTop,x=>`${pad2(x.n)} · gap ${x.gap}`)}</td></tr>
        <tr><td>Cặp đi cùng</td><td>${chips(g.pairs,x=>`${x[0]} (${x[1]})`)}</td></tr>
        ${g.specTop.length?`<tr><td>${g.cfg.specSeparate?'Số ĐB':'Số Power theo vị trí'} về nhiều</td><td>${chips(g.specTop,x=>`${pad2(x.n)} (${x.freq})`)}</td></tr>`:''}
      </table>`)}
      ${sec(`So sánh ${g.compareOk?g.compareN+' kỳ gần nhất vs '+g.compareN+' kỳ liền trước':'hai đoạn'}`,g.compareOk
        ? `<p><b>Chênh dương lớn nhất:</b> ${chips(g.deltaPos,x=>`${pad2(x.n)} ${x.deltaPp>=0?'+':''}${x.deltaPp.toFixed(1)} pp`)}</p><p><b>Chênh âm lớn nhất:</b> ${chips(g.deltaNeg,x=>`${pad2(x.n)} ${x.deltaPp.toFixed(1)} pp`)}</p>`
        : '<p>Chưa đủ 10 kỳ để so sánh hai nhóm bằng nhau.</p>')}
    </section>`;
  }).join('');
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Báo cáo CVN ${esc(d.genText)}</title>
<style>
body{font-family:system-ui,Segoe UI,Roboto,sans-serif;max-width:960px;margin:24px auto;padding:0 16px;color:#1f2937;background:#fff;line-height:1.55}
h1{font-size:1.35rem;margin:0 0 4px;color:#0f766e}h2{font-size:1.05rem;margin:22px 0 8px;padding-bottom:4px;border-bottom:2px solid #0f766e;color:#0f766e}
h2 small{color:#6b7280;font-weight:400;font-size:.75rem}h3{font-size:.86rem;margin:12px 0 5px;color:#111827}
.meta{color:#4b5563;font-size:.78rem}.law{color:#92400e;background:#fffbeb;border:1px solid #fcd34d;padding:6px 10px;border-radius:6px;font-size:.75rem;margin:8px 0 4px}
.rep-game{margin-top:14px}.rep-mono{font-family:ui-monospace,Consolas,monospace;letter-spacing:.02em}
.rep-chips{display:inline-flex;flex-wrap:wrap;gap:4px}.rep-chip{display:inline-block;padding:1px 7px;border:1px solid #cbd5e1;border-radius:99px;font-size:.73rem;font-family:ui-monospace,Consolas,monospace;background:#f8fafc}
.rep-table{border-collapse:collapse;width:100%;font-size:.78rem;margin:4px 0}.rep-table th,.rep-table td{border:1px solid #d1d5db;padding:4px 7px;text-align:left}
.rep-table th{background:#f1f5f9}.rep-kv td:first-child{width:150px;font-weight:600;background:#f8fafc}
footer{margin-top:26px;padding-top:8px;border-top:1px solid #e5e7eb;color:#6b7280;font-size:.72rem}
@media print{body{margin:0}.rep-game{break-inside:avoid}}
</style></head><body>
<h1>CVN SYSTEM — Báo cáo phân tích tổng hợp</h1>
<div class="meta">Tạo lúc: ${esc(d.genText)} · Tài khoản: ${esc(d.user)} · Phiên bản: V${esc(d.version)} · Dữ liệu: ${esc(d.winLabel)}</div>
<div class="law">Báo cáo phục vụ phân tích thống kê/xác suất, không đảm bảo trúng thưởng. Không dùng cho mục đích trái pháp luật.</div>
${gamesHtml}
<footer>— Hết báo cáo · CVN System V${esc(d.version)} —</footer>
</body></html>`;
}
function renderReportTab(){
  const pane=document.getElementById('hubPane'); if(!pane) return;
  const win=Hub.reportWin||'all';
  const opt=(v,l)=>`<option value="${v}"${String(win)===String(v)?' selected':''}>${l}</option>`;
  pane.innerHTML=`<div class="tl-note" style="margin-bottom:6px">🧾 <b>Xuất báo cáo</b> — tổng hợp cả 3 đài: dữ liệu, dàn phủ EB, bộ dự đoán hiện tại, thống kê mô tả và so sánh hai đoạn bằng nhau. Báo cáo HTML có thể mở &amp; in thành PDF.</div>
  <div class="algo-row" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
    <span style="font-size:.72rem;color:var(--muted);font-weight:700">Khoảng dữ liệu:</span>
    <select id="reportWin" class="count-select">${opt('all','Toàn bộ')}${opt('300','300 kỳ')}${opt('100','100 kỳ')}${opt('50','50 kỳ')}</select>
    <button type="button" class="btn-export-premium" data-action="report-preview" style="height:26px;padding:0 12px;font-size:.68rem;border-color:var(--glow);color:var(--glow)">👁️ Xem trước</button>
    <button type="button" class="btn-export-premium" data-action="report-download-txt" style="height:26px;padding:0 12px;font-size:.68rem;border-color:var(--green);color:var(--green)">📄 Tải .txt</button>
    <button type="button" class="btn-export-premium" data-action="report-download-html" style="height:26px;padding:0 12px;font-size:.68rem;border-color:var(--yellow);color:var(--yellow)">🌐 Tải .html</button>
  </div>
  <div id="reportPreviewOut" style="margin-top:6px"></div>`;
}
function readReportWin(){
  const v=document.getElementById('reportWin')?.value||Hub.reportWin||'all';
  Hub.reportWin=v;
  return v==='all'?'all':(parseInt(v,10)||'all');
}
function reportFileName(ext){
  const dt=new Date(), p=n=>String(n).padStart(2,'0');
  return `cvn_baocao_${dt.getFullYear()}${p(dt.getMonth()+1)}${p(dt.getDate())}_${p(dt.getHours())}${p(dt.getMinutes())}.${ext}`;
}
Actions['report-preview']=function(){
  const out=document.getElementById('reportPreviewOut'); if(!out) return;
  const d=buildReportData(readReportWin());
  out.innerHTML=`<pre style="max-height:52vh;overflow:auto;background:var(--bg-input);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:10px;font-size:.68rem;line-height:1.5;white-space:pre-wrap;word-break:break-word">${escapeHtml(reportToText(d))}</pre>`;
  Utils.toast('Đã tạo bản xem trước báo cáo','success',2200);
};
Actions['report-download-txt']=function(){
  const d=buildReportData(readReportWin());
  Utils.downloadTextFile(reportFileName('txt'),reportToText(d),'text/plain;charset=utf-8');
  Utils.toast('Đã tải báo cáo .txt','success',2600);
};
Actions['report-download-html']=function(){
  const d=buildReportData(readReportWin());
  Utils.downloadTextFile(reportFileName('html'),reportToHtml(d),'text/html;charset=utf-8');
  Utils.toast('Đã tải báo cáo .html (mở bằng trình duyệt để in PDF)','success',3200);
};
function _restoreConfirm(msg){ return confirm(msg); }
Actions['restore-ledger']=function(){
  if(!_restoreConfirm('Xoá toàn bộ sổ lưu, kết quả đối chiếu và ngân sách của tài khoản hiện tại?')) return;
  Ledger.save([]); Ledger.setBudget(0); Ledger.markBackup(0);
  try{ localStorage.removeItem(Ledger.bkkey()); }catch{}
  if(Hub.tab==='ledger') renderLedgerTab(); else renderRestoreTab();
  Utils.toast('Đã xoá sổ lưu & ngân sách','success');
};
Actions['restore-weights']=function(){
  if(!_restoreConfirm('Khôi phục trọng số thuật toán về mặc định? Preset tùy chỉnh vẫn được giữ.')) return;
  CVN.weights=JSON.parse(JSON.stringify(DEFAULT_WEIGHTS)); CVN._selectedCustomPreset='';
  saveWeights(CVN.weights); invalidateFeasibleScoreCache();
  refreshPresetSelectOptions();
  const algoSel=document.getElementById('algoSelect'); if(algoSel) algoSel.value=DEFAULT_PREDICTION_ALGO;
  const filterSel=document.getElementById('feasiblePresetSelect'); if(filterSel) filterSel.value='custom';
  saveTabState();
  _matrixBaseKey=''; renderMatrix(); if(typeof renderPredictionBox==='function') renderPredictionBox();
  Utils.toast('Đã khôi phục trọng số mặc định','success');
};
Actions['restore-presets']=function(){
  if(!_restoreConfirm('Xoá tất cả preset tùy chỉnh đã lưu trên trình duyệt này?')) return;
  try{ localStorage.removeItem(CUSTOM_PRESETS_KEY); }catch{}
  CVN._selectedCustomPreset=''; refreshPresetSelectOptions();
  const algoSel=document.getElementById('algoSelect');
  if(algoSel&&algoSel.value.startsWith('algo1_custom:')) algoSel.value=DEFAULT_PREDICTION_ALGO;
  saveTabState(); Utils.toast('Đã xoá preset tùy chỉnh','success');
};
Actions['restore-locks']=function(){
  if(!_restoreConfirm('Xoá toàn bộ ô Khóa số/đuôi/hàng chục/biên 5K/QĐ 30K của đài hiện tại và các dãy dự đoán?')) return;
  Actions['clear-all-locks']?.(); Actions['reset-preds']?.();
  Utils.toast('Đã xoá khoá & dự đoán của đài hiện tại','success');
};
Actions['restore-filter']=function(){
  if(!_restoreConfirm('Xoá kết quả lọc EB của cả 3 đài?')) return;
  ['lotto','mega','power'].forEach(g=>{ CVN.feasible[g]=freshFeasible(); });
  invalidateFeasibleScoreCache(); CVN.filterCache?.clear();
  Utils.toast('Đã xoá kết quả lọc EB','success');
};
Actions['restore-ui']=function(){
  if(!_restoreConfirm('Khôi phục giao diện mặc định (Tối · bảng màu gốc · hiệu ứng đầy đủ · ô Vừa) và xoá preset giao diện?')) return;
  [UI_PREFS_KEY,'cvn_show_gap_row','cvn_matrix_zoom','cvn_perf_mode',UI_PRESET_KEY].forEach(k=>{ try{ localStorage.removeItem(k); }catch{} });
  CVN.showGapRow=true; CVN.showHeatHead=true; CVN.heatPalette='warm';
  document.documentElement.classList.remove('perf');
  applyThemeMode('dark',{ applyDefaults:true, persist:false, rerender:false });
  saveUiPrefs(); applyMatrixZoomBtn(); _matrixBaseKey=''; renderMatrix();
  const pb=document.getElementById('perfBtn'); if(pb) pb.textContent='✨ HIỆU ỨNG';
  renderRestoreTab(); Utils.toast('Đã khôi phục giao diện mặc định','success');
};
Actions['restore-notifs']=function(){
  if(!_restoreConfirm('Xoá toàn bộ lịch sử thông báo và trạng thái đã đọc của tài khoản?')) return;
  [notificationKey(),notificationMetaKey(),notificationSeenKey(),notificationDismissKey()].forEach(k=>{ try{ localStorage.removeItem(k); }catch{} });
  if(typeof refreshDrawLamp==='function') refreshDrawLamp(null,null,[]);
  Utils.toast('Đã xoá thông báo','success');
};
Actions['restore-embeds']=function(){
  if(!_restoreConfirm('Khôi phục địa chỉ trang nhúng mặc định?')) return;
  Actions['embed-reset']?.();
};
Actions['restore-all-local']=function(){
  if(!_restoreConfirm('XOÁ TOÀN BỘ cấu hình & dữ liệu cục bộ của tài khoản này (trừ đăng nhập)? Thao tác không thể hoàn tác.')) return;
  const keys=[WEIGHTS_KEY,LEGACY_WEIGHTS_KEY,CUSTOM_PRESETS_KEY,EMBED_URLS_KEY,UI_PREFS_KEY,UI_PRESET_KEY,
    'cvn_show_gap_row','cvn_matrix_zoom','cvn_perf_mode','cvn_heat_palette',
    Ledger.key(),Ledger.bkey(),Ledger.bkkey(),notificationKey(),notificationMetaKey(),notificationSeenKey(),notificationDismissKey()];
  keys.forEach(k=>{ try{ localStorage.removeItem(k); }catch{} });
  try{
    for(let i=localStorage.length-1;i>=0;i--){
      const k=localStorage.key(i)||'';
      if(k.startsWith('cvn_opt_state_v1_')||k.startsWith('cvn_notifications_v1_')||k.startsWith('cvn_ledger_v1_')||k.startsWith('cvn_budget_v1_')||k.startsWith('cvn_ledger_bk_v1_')) localStorage.removeItem(k);
    }
  }catch{}
  Utils.toast('Đã xoá toàn bộ cấu hình — đang tải lại…','info',1500);
  setTimeout(()=>location.reload(),700);
};
Actions['open-readme']=function(){
  const full=!!(CVN.user&&(CVN.user.role==='admin'||CVN.user.role==='superadmin'));
  window.open(full?'Readme_Full.html':'Readme.html','_blank','noopener');
};
function setMobileToolsButton(open){
  const nav=document.getElementById('mobileQuickNav'), button=nav?.querySelector('[data-action="mobile-tools"]');
  nav?.classList.toggle('tools-open',open);
  if(button){ button.setAttribute('aria-pressed',String(open)); button.classList.toggle('active',open); }
}
function openHub(tab){
  closeOtherModals('tools');
  Hub.tab=tab||Hub.tab; if(!Hub.game||!CVN.GAMES[Hub.game]) Hub.game=CVN.currentType;
  if(!Hub._opened){ Hub.game=CVN.currentType; Hub._opened=true; }
  if(Hub.tab==='filter') Hub.game=CVN.currentType;
  if(typeof resetModalPositionToChart==='function') resetModalPositionToChart('toolsModalBox');
  document.getElementById('toolsModalTitleText').textContent='🧰 TIỆN ÍCH PHÂN TÍCH & CÀI ĐẶT';
  document.getElementById('toolsModalOverlay').style.display='flex';
  renderHub();
}
function renderHub(){
  const body=document.getElementById('toolsModalBody'); if(!body) return;
  if(Hub.tab==='filter') Hub.game=CVN.currentType;
  OptStore.syncHub(Hub.game);
  if(typeof setMobileFilterButton==='function') setMobileFilterButton(Hub.tab==='filter');
  setMobileToolsButton(Hub.tab!=='filter');
  const bar=Hub.tabs.map(([k,l])=>`<button class="hub-tab${k===Hub.tab?' on':''}" data-action="hub-tab" data-tab="${k}">${l}</button>`).join('');
  const gsel=['lotto','mega','power'].map(g=>`<option value="${g}"${g===Hub.game?' selected':''}>${escapeHtml(CVN.GAMES[g].name)}</option>`).join('');
  const hideGameSel=(Hub.tab==='settings'||Hub.tab==='ledger'||Hub.tab==='embeds'||Hub.tab==='ui'||Hub.tab==='restore'||Hub.tab==='report')?' style="display:none"':'';
  body.innerHTML=`<div class="hub-bar">${bar}<span class="hub-spacer"></span><select id="hubGame" class="count-select"${hideGameSel} title="Đài áp dụng cho Lọc số / Kiểm chứng / Thống kê / Xu hướng / Tối ưu tổ hợp">${gsel}</select></div><div class="hub-pane" id="hubPane"></div>`;
  const paneFn=({ filter:renderFilterHubTab, verify:renderVerify, settings:renderAlgoSettings, stats:renderStats, trend:renderTrend, opt:renderOpt, ledger:renderLedgerTab, embeds:renderEmbedsTab, ui:renderUiTab, restore:renderRestoreTab, report:renderReportTab })[Hub.tab];
  if(typeof paneFn==='function') paneFn();
}
Actions['hub-tab']=el=>{ Hub.tab=el.dataset.tab; renderHub(); };
Actions['open-tools']=()=>openHub(Hub.tab==='filter'?'verify':(Hub.tab||'verify'));
Actions['mobile-tools']=()=>{
  const overlay=document.getElementById('toolsModalOverlay');
  if(overlay?.style.display==='flex'&&Hub.tab!=='filter'){ Actions['close-tools'](); return; }
  openHub(Hub.tab==='filter'?'verify':(Hub.tab||'verify'));
};
Actions['close-tools']=()=>{ if(CVN._btRunning) CVN._btCancelled=true; document.getElementById('toolsModalOverlay').style.display='none'; setMobileToolsButton(false); if(typeof setMobileFilterButton==='function') setMobileFilterButton(false); };
Actions['mob-admin']=()=>{
  closeOtherModals();
  const btn=document.getElementById('viewAdminBtn');
  if(btn&&!btn.classList.contains('hidden')) btn.click();
  else Utils.toast('Chỉ Admin/Superadmin mới có bảng Quản trị','warning',2200);
};
Actions['mob-jump']=el=>{
  closeOtherModals();
  const key=el.dataset.target==='main'?'main':'sidebar';
  if(key==='main'&&CVN.currentView==='admin') switchView('matrix');
  setMobileNavActive(key);
  const tgt=key==='main'?document.querySelector('.main-content'):document.querySelector('.sidebar');
  if(tgt) tgt.scrollIntoView({ behavior:'smooth', block:'start' });
};
function syncBacktestComboInfo(){
  const t=parseInt(document.getElementById('btTickets')?.value,10)||Hub.btTickets||1;
  const l=parseInt(document.getElementById('btLines')?.value,10)||Hub.btLines||6;
  const info=document.getElementById('btComboInfo');
  if(info) info.textContent=`(${t*l} dãy/kỳ)`;
}


function chiSquareSpecUniformity(rows,cfg){
  if(!cfg.hasSpec) return null;
  const sMax=cfg.specSeparate?cfg.specMax:cfg.max;
  const cnt=Array(sMax+1).fill(0); let total=0;
  rows.forEach(r=>{ const v=parseInt(r.spec,10); if(v>=1&&v<=sMax){ cnt[v]++; total++; } });
  if(total<12) return null;
  const E=total/sMax; let chi=0;
  for(let i=1;i<=sMax;i++) chi+=Math.pow(cnt[i]-E,2)/E;
  const df=sMax-1;
  const z=(Math.pow(chi/df,1/3)-(1-2/(9*df)))/Math.sqrt(2/(9*df));
  return { chi, df, p:1-normCdf(z), total, sMax };
}
function checkDrawIndependence(rows,type,cfg){
  if(!rows||rows.length<20) return null;
  const T=rows.length, N=cfg.max, K=cfg.size, expRep=Odds.hitsExpected(type);
  let repSum=0, repN=0, oddCnt=0, totalBalls=0, lowCnt=0, mid=Math.floor(N/2);
  for(let i=0;i<T;i++){
    const m=(rows[i].main||[]).map(x=>parseInt(x,10)).filter(v=>v>=1&&v<=N);
    m.forEach(v=>{ totalBalls++; if(v%2) oddCnt++; if(v<=mid) lowCnt++; });
    if(i<T-1){
      const prev=new Set((rows[i+1].main||[]).map(x=>parseInt(x,10)));
      repSum+=m.filter(v=>prev.has(v)).length; repN++;
    }
  }
  const repMean=repN?repSum/repN:0;
  const repSe=Math.sqrt(Odds.hitsVariance(type)/Math.max(1,repN));
  const repZ=(repMean-expRep)/(repSe||1);
  const oddPct=totalBalls?oddCnt/totalBalls:0.5, lowPct=totalBalls?lowCnt/totalBalls:0.5;
  const oddZ=(oddPct-0.5)/Math.sqrt(0.25/Math.max(1,totalBalls));
  return { repMean, expRep, repZ, oddPct:oddPct*100, lowPct:lowPct*100, oddZ, repN };
}

function renderVerify(){
  const type=Hub.game, cfg=CVN.GAMES[type], rows=CVN.online[type]||[];
  const g=W().global, gc=(W().games&&W().games[type])||DEFAULT_WEIGHTS.games[type];
  let oddsRows='';
  ['lotto','mega','power'].forEach(t=>{
    const c=CVN.GAMES[t], o=Odds.info(t);
    o.lines.forEach(([label,n],i)=>{ oddsRows+=`<tr><td style="font-weight:700;color:var(--glow)">${i===0?escapeHtml(c.name):''}</td><td style="text-align:left">${escapeHtml(label)}</td><td style="color:var(--yellow);font-family:var(--font-mono)">1 / ${Odds.fmt(n)}</td></tr>`; });
  });
  const p2=Odds.probAtLeast(type,2), p3=Odds.probAtLeast(type,3);
  const chi=chiSquareUniformity(rows,cfg), chiSp=chiSquareSpecUniformity(rows,cfg), ind=checkDrawIndependence(rows,type,cfg);
  let chiHtml='<div class="tl-note">Chưa có dữ liệu đài này.</div>';
  if(chi){
    const ok=chi.p>0.05;
    chiHtml=`<div class="tl-note">
      • <b>Số chính (01-${padZero(cfg.max)}):</b> ${chi.draws} kỳ · χ² = <b>${chi.chi.toFixed(1)}</b> (df=${chi.df}) · p ≈ <b style="color:${ok?'var(--green)':'var(--orange)'}">${chi.p.toFixed(3)}</b> — ${ok?'✅ Đều (không lệch phân phối chuẩn ngẫu nhiên).':'⚠️ Có độ lệch mẫu (p&lt;0,05).'}`;
    if(chiSp){
      const okS=chiSp.p>0.05;
      chiHtml+=`<br>• <b>Số ${cfg.specSeparate?'Đặc Biệt':'Power'} (01-${padZero(chiSp.sMax)}):</b> ${chiSp.total} kỳ · χ² = <b>${chiSp.chi.toFixed(1)}</b> (df=${chiSp.df}) · p ≈ <b style="color:${okS?'var(--green)':'var(--orange)'}">${chiSp.p.toFixed(3)}</b> — ${okS?'✅ Đều.':'⚠️ Lệch mẫu.'}`;
    }
    if(ind){
      const okInd=Math.abs(ind.repZ)<2.5;
      chiHtml+=`<br>• <b>Độc lập kỳ liền kề (${ind.repN} cặp kỳ):</b> TB lặp kỳ trước = <b>${ind.repMean.toFixed(3)}</b> (kỳ vọng <b>${ind.expRep.toFixed(3)}</b> · z=${ind.repZ>=0?'+':''}${ind.repZ.toFixed(2)}) · Lẻ <b>${ind.oddPct.toFixed(1)}%</b> · Thấp <b>${ind.lowPct.toFixed(1)}%</b> — ${okInd?'✅ Không có dấu hiệu tự tương quan bất thường.':'⚠️ Lặp kỳ trước lệch nhẹ so với lý thuyết.'}`;
    }
    chiHtml+='</div>';
  }
  const btMode=Hub.btMode==='presets'?'presets':'layers';
  const evalG=btMode==='presets'?DEFAULT_WEIGHTS.global:g;
  const evalGC=btMode==='presets'?DEFAULT_WEIGHTS.games[type]:gc;
  const evalSeed=btMode==='presets'?BT_EVAL_SEED:(Number(g.seed)||BT_EVAL_SEED);
  const convT=normalizeConv30Range(evalG.convFreq30Target?.[type]), sb=evalG.sumBound5K?.[type]||{min:0,max:99}, ts=evalG.ticketSum?.[type]||{min:15,max:300};
  const cfgChipHtml=`<div class="admin-stat-strip" style="margin:4px 0">
    <span class="admin-stat-chip">Dàn phủ EB:<b>${btMode==='presets'?'Theo từng hồ sơ':`${evalGC.poolSize??16} số · win ${evalGC.ebWindow??350} · θ ${evalGC.ebShrink??8}`}</b></span>
    <span class="admin-stat-chip">Mục tiêu phủ:<b>${Math.round((evalG.coverageTarget??0.92)*100)}%</b></span>
    <span class="admin-stat-chip">Chặn dồn top:<b>${btMode==='presets'?'Tắt (so sánh)':(evalG.topCap?evalG.topCap:'Tự động')}</b></span>
    <span class="admin-stat-chip">QĐ 30K:<b>${convT?`${convT.min}-${convT.max}`:'Không giới hạn'}</b></span>
    <span class="admin-stat-chip">Tổng 5K:<b>${sb.min}-${sb.max}</b></span>
    <span class="admin-stat-chip">Tổng dãy:<b>${ts.min}-${ts.max}</b></span>
    <span class="admin-stat-chip">2-opt:<b>${evalG.twoOptEnable?'Bật':'Tắt'}</b></span>
    <span class="admin-stat-chip">Ngân sách KT:<b>${BT_EVAL_LIMITS.bestOfN}×${BT_EVAL_LIMITS.bestOfNAttempts} · retry ${BT_EVAL_LIMITS.maxAttempts}</b></span>
    <span class="admin-stat-chip">Seed:<b>${evalSeed}</b></span>
  </div>`;
  const btTickets=Utils.clamp(parseInt(Hub.btTickets,10)||1,1,6);
  const btLines=Utils.clamp(parseInt(Hub.btLines,10)||6,1,6);
  const btPeriod=parseInt(Hub.btPeriod,10)||300;
  const btRowsPerDraw=btTickets*btLines;
  const ticketOpts=[1,2,3,4,5,6].map(n=>`<option value="${n}"${n===btTickets?' selected':''}>${n} bộ</option>`).join('');
  const lineOpts=[1,2,3,4,5,6].map(n=>`<option value="${n}"${n===btLines?' selected':''}>${n} dãy/bộ</option>`).join('');
  const periodOpts=[50,100,200,300].map(n=>`<option value="${n}"${n===btPeriod?' selected':''}>${n}</option>`).join('');
  document.getElementById('hubPane').innerHTML=`
    <div class="tl-sec">1. Xác suất trùng khớp thực tế (mỗi dãy, mỗi kỳ)</div>
    <div class="table-scroll"><table class="tl-table"><tr><th>Đài</th><th>Điều kiện</th><th>Xác suất</th></tr>${oddsRows}</table></div>
    <div class="tl-note">Mỗi kỳ quay độc lập: mọi bộ số có xác suất bằng nhau, bất kể số đó "lâu chưa ra" hay "đang nóng". Với ${escapeHtml(cfg.name)}, xác suất một dãy trùng khớp <b>≥2 số</b> khoảng <b style="color:var(--glow)">${(p2*100).toFixed(2)}%</b> và <b>≥3 số</b> chỉ khoảng <b style="color:var(--yellow)">${(p3*100).toFixed(2)}%</b> mỗi kỳ.</div>
    <div class="tl-sec">2. Kiểm định độ đều &amp; tính độc lập (Chi-square &amp; Tự tương quan)</div>${chiHtml}
    <div class="tl-sec">3. Backtest "đi tới" (walk-forward) — Mô hình phủ EB &amp; Đối kháng hồ sơ phủ</div>
    <div class="tl-note">Mỗi bước chỉ dùng dữ liệu <b>trước</b> kỳ quay thật để sinh <b>Số bộ × Dãy/bộ</b> dãy ${cfg.size} số; không áp dụng khoá tay, biên vị trí hay dàn đã chọn thủ công. ${btMode==='presets'?'<b>Đối kháng hồ sơ</b> chỉ so sánh thông số EB của từng preset dưới cùng cấu hình chuẩn, cùng ngân sách tìm kiếm và seed ghép cặp; cài đặt bộ sinh vé hiện tại và phần cấu hình chung trong preset đã lưu không ảnh hưởng kết quả.':'<b>Mô hình EB</b> dùng cấu hình Cài đặt hiện tại nhưng cùng ngân sách tìm kiếm kiểm chứng; seed cố định giúp lặp lại kết quả.'} Với Lotto, số Đặc Biệt 01–12 được mô phỏng theo cơ chế lấy mẫu EB của vé thật.</div>
    ${cfgChipHtml}
    <div style="display:flex;gap:6px;align-items:center;margin:6px 0;flex-wrap:wrap">
      <span style="font-size:.7rem;color:var(--muted);font-weight:700">Chế độ:</span>
      <select id="btMode" class="count-select" title="Chọn đánh giá mô hình EB hay Đối kháng hồ sơ phủ">
        <option value="layers" ${btMode==='layers'?'selected':''}>📊 Mô hình EB &amp; dàn tổng hợp</option>
        <option value="presets" ${btMode==='presets'?'selected':''}>⚔️ Đối kháng hồ sơ phủ (+ 📦 preset đã lưu)</option>
      </select>
      <span style="font-size:.7rem;color:var(--muted);font-weight:700">Số kỳ:</span>
      <select id="btPeriod" class="count-select">${periodOpts}</select>
      <span style="font-size:.7rem;color:var(--muted);font-weight:700">Số bộ:</span>
      <select id="btTickets" class="count-select">${ticketOpts}</select>
      <span style="font-size:.7rem;color:var(--muted);font-weight:700">Dãy/bộ:</span>
      <select id="btLines" class="count-select" title="Số dãy trên mỗi bộ (mặc định 6 dãy A–F như màn hình chính)">${lineOpts}</select>
      <span id="btComboInfo" style="font-size:.68rem;color:var(--glow);font-weight:700">(${btRowsPerDraw} dãy/kỳ)</span>
      <button class="btn-export-premium" id="btRunBtn" data-action="run-backtest" style="height:24px;padding:0 10px;font-size:.65rem;border-color:var(--green);color:var(--green)">▶ ĐÀI NÀY</button>
      <button class="btn-export-premium" id="btRunAllBtn" data-action="run-backtest-all" style="height:24px;padding:0 10px;font-size:.65rem;border-color:var(--yellow);color:var(--yellow)">▶▶ CẢ 3 ĐÀI</button>
      <button type="button" class="prediction-cancel hidden" id="btCancelBtn" data-action="cancel-backtest">⏹ Dừng</button>
      <span id="btProgress" style="font-size:.66rem;color:var(--muted)"></span>
    </div>
    <div id="btResult"></div>`;
}
const BT_EVAL_LIMITS=Object.freeze({bestOfN:12,bestOfNAttempts:40,maxAttempts:400,twoOptIterations:20});
const BT_EVAL_SEED=261129;
function btProfileWeights(source){
  const src=source||DEFAULT_WEIGHTS;
  return normalizeImportedWeights(src);
}
function btSeedFor(masterSeed,drawIndex,strategyIndex){
  let h=(Number(masterSeed)||BT_EVAL_SEED)>>>0;
  h=Math.imul(h^(drawIndex+1),2654435761)>>>0;
  h=Math.imul(h^(strategyIndex+1),2246822519)>>>0;
  return h||1;
}
async function btCore(type,total,tickets=1,linesPerTicket=6,prog,mode='layers'){
  const cfg=CVN.GAMES[type], rows=stableSortDrawsDesc(CVN.online[type]||[]), steps=Math.min(total,rows.length-30);
  if(steps<10) return null;
  const effTickets=Utils.clamp(parseInt(tickets,10)||1,1,6);
  const effLines=Utils.clamp(parseInt(linesPerTicket,10)||6,1,6);
  const M=effTickets*effLines;
  const curW=W(), standardW=btProfileWeights(DEFAULT_WEIGHTS);
  const masterSeed=mode==='presets'?BT_EVAL_SEED:(Number(curW.global.seed)||BT_EVAL_SEED);
  const divPenLayer=Utils.clamp(curW.global.diversityPenalty??0.45,0,0.85);

  const btBuildMainFilter=(historyMain,effW,shared)=>{
    const gCfg=(effW.games&&effW.games[type])||DEFAULT_WEIGHTS.games[type];
    const eb=computeEbModelFromDraws(extractDrawInts(historyMain,cfg.max,'main'),cfg.max,gCfg,cfg.size,getGameExpectedPresence(type,'main',cfg.max));
    const recentSet=effW.global.acceptLastDraw===false?shared.recentMainSet:null;
    const rawList=Array.from({length:cfg.max},(_,i)=>PAD2[i+1]);
    const canExclude=Boolean(recentSet&&recentSet.size>0&&(rawList.length-recentSet.size)>=cfg.size);
    const eligible=new Set(canExclude?rawList.filter(k=>!recentSet.has(k)):rawList);
    const order=rawList.slice().sort((a,b)=>(eb.rawScores[b]-eb.rawScores[a])||(parseInt(a,10)-parseInt(b,10)));
    const calculatedNums=selectCoveragePool(eb.pool,order,eb.poolSize,eligible,gCfg);
    return {
      scores:eb.scores, calculatedNums,
      freq5Map:shared.freq5Map,
      ebWindow:eb.window
    };
  };

  const pickScoreDiverseRows=(scoresObj,count)=>{
    const keys=Object.keys(scoresObj).sort((a,b)=>(scoresObj[b]-scoresObj[a])||(parseInt(a,10)-parseInt(b,10)));
    const out=[];
    if(count<=0) return {rows:out,tiers:{}};
    const first=keys.slice(0,cfg.size);
    out.push(first);
    if(count===1) return {rows:out,tiers:{'score-diverse':1}};
    const seenSigs=new Set([first.slice().sort().join(',')]);
    const used={}; first.forEach(n=>{ used[n]=1; });
    const candCount=Math.min(keys.length,Math.max(cfg.size*3,Math.ceil(keys.length*0.65)));
    const candPool=keys.slice(0,candCount);
    for(let r=1;r<count;r++){
      let picked=null;
      for(let att=0;att<12;att++){
        const pool=candPool.slice(), row=[];
        while(row.length<cfg.size&&pool.length>0){
          let totalW=0;
          const wts=new Float64Array(pool.length);
          for(let j=0;j<pool.length;j++){
            const k=pool[j], base=Math.max(0.01,scoresObj[k]||0.01);
            const wt=base*Math.pow(1-divPenLayer,used[k]||0);
            wts[j]=wt; totalW+=wt;
          }
          let roll=seededRandom()*totalW, idx=pool.length-1;
          for(let j=0;j<pool.length;j++){ roll-=wts[j]; if(roll<=0){ idx=j; break; } }
          row.push(pool[idx]); pool.splice(idx,1);
        }
        row.sort((a,b)=>parseInt(a,10)-parseInt(b,10));
        const sig=row.join(',');
        if(!seenSigs.has(sig)||att===11){ picked=row; seenSigs.add(sig); break; }
      }
      if(!picked){ picked=pickSeededRandomSet(); }
      picked.forEach(n=>{ used[n]=(used[n]||0)+1; });
      out.push(picked);
    }
    return {rows:out,tiers:{'score-diverse':out.length},attempted:count};
  };

  const pickSeededRandomSet=()=>{
    const remaining=Array.from({length:cfg.max},(_,i)=>PAD2[i+1]), row=[];
    while(row.length<cfg.size&&remaining.length){
      const idx=Math.floor(seededRandom()*remaining.length);
      row.push(remaining.splice(idx,1)[0]);
    }
    return row.sort((a,b)=>parseInt(a,10)-parseInt(b,10));
  };

  const btPickCVN=(historyMain,filterRes,effW,presetTag='',shared)=>{
    const basePool=filterRes.calculatedNums.length>=cfg.size?filterRes.calculatedNums:[];
    const gw=effW.global, sb=gw.sumBound5K?.[type];
    const convFreqBounds=normalizeConv30Range(gw.convFreq30Target?.[type]);
    const sum5kBounds=(sb&&Number.isFinite(sb.min)&&Number.isFinite(sb.max))?{min:sb.min,max:sb.max}:null;
    const ticketSumBounds=gw.ticketSum?.[type]||null;
    const userCap=Math.max(0,parseInt(gw.topCap,10)||0);
    const topCap=mode==='presets'?0:(userCap||(basePool.length?Math.max(1,Math.ceil((M*cfg.size)/basePool.length)):0));
    const recentMainSet=gw.acceptLastDraw===false?shared.recentMainSet:null;
    const existing=[], out=[], tiers={};
    let attempted=0;
    for(let r=0;r<M;r++){
      attempted++;
      const ctx={ maxRange:cfg.max, mainSize:cfg.size, numScores:filterRes.scores, freq5Map:filterRes.freq5Map, conv30Map:shared.conv30Map };
      const res=solvePredictions(ctx,'algo1',[],[],[],existing,basePool,{
        convFreqBounds, sum5kBounds, ticketSumBounds, gameType:type, ignoreDeletedHistory:true,
        effWeights:effW, presetTag, recentMainSet, overrideLimits:BT_EVAL_LIMITS,
        topCap, coverTarget:Number(gw.coverageTarget)||0
      });
      const tier=res?.tier||'none'; tiers[tier]=(tiers[tier]||0)+1;
      if(!res?.set) break;
      out.push(res.set); existing.push({main:res.set});
    }
    return {rows:out,tiers,attempted};
  };

  const pickRandomRows=(count,effW,shared)=>{
    const gw=effW.global, sb=gw.sumBound5K?.[type], pureRandom=gw.pureRandom===true;
    const sum5kBounds=(sb&&Number.isFinite(sb.min)&&Number.isFinite(sb.max))?{min:sb.min,max:sb.max}:null;
    const convFreqBounds=normalizeConv30Range(gw.convFreq30Target?.[type]);
    const ticketSumBounds=gw.ticketSum?.[type]||null;
    const fullPool=Array.from({length:cfg.max},(_,i)=>PAD2[i+1]);
    const numScores=Object.fromEntries(fullPool.map(n=>[n,1]));
    const topCap=pureRandom?0:(Math.max(0,parseInt(gw.topCap,10)||0)||Math.max(1,Math.ceil((count*cfg.size)/fullPool.length)));
    const existing=[], out=[], tiers={};
    for(let r=0;r<count;r++){
      const res=solvePredictions({maxRange:cfg.max,mainSize:cfg.size,numScores,freq5Map:shared.freq5Map,conv30Map:shared.conv30Map},'algo4',[],[],[],existing,fullPool,{
        convFreqBounds,sum5kBounds,ticketSumBounds,gameType:type,ignoreDeletedHistory:true,effWeights:effW,
        presetTag:'',recentMainSet:shared.recentMainSet,overrideLimits:BT_EVAL_LIMITS,topCap,
        coverTarget:Number(gw.coverageTarget)||0,pureRandom
      });
      const tier=res?.tier||'none'; tiers[tier]=(tiers[tier]||0)+1;
      if(!res?.set) break;
      out.push(res.set); existing.push({main:res.set});
    }
    return {rows:out,tiers,attempted:count};
  };

  const strategies=(mode==='presets')
    ? [
        ...Object.keys(ALGO_PRESETS).map(tag=>({
          key:tag,
          name:ALGO_PRESETS[tag].label,
          weights:buildPresetWeights(tag,standardW),
          pick:(historyMain,fRes,effW,shared)=>btPickCVN(historyMain,fRes,effW,tag,shared)
        })),
        { key:'rnd', name:'🎲 Ngẫu nhiên (đối chứng)', weights:standardW, pick:(historyMain,fRes,effW,shared)=>pickRandomRows(M,effW,shared) }
      ]
    : [
        { key:'cvn', name:'⚡ Mô hình phủ EB (theo Cài đặt)', weights:curW, pick:(historyMain,fRes,effW,shared)=>btPickCVN(historyMain,fRes,effW,'',shared) },
        { key:'l4', name:'🎯 EB xếp hạng toàn dải (đối chứng dàn phủ)', weights:curW, pick:(historyMain,fRes)=>pickScoreDiverseRows(fRes.scores,M) },
        { key:'rnd', name:'🎲 Ngẫu nhiên (đối chứng)', weights:curW, pick:(historyMain,fRes,effW,shared)=>pickRandomRows(M,effW,shared) }
      ];

  if(mode==='presets'){
    const savedMap=loadCustomPresets();
    Object.keys(savedMap).slice(-5).reverse().forEach(name=>{
      const cw=savedMap[name];
      if(!cw||typeof cw!=='object') return;
      let weights;
      try{
        const profile=btProfileWeights(cw);
        weights={...standardW,games:profile.games,special:profile.special};
      }catch{ return; }
      strategies.push({
        key:'saved:'+name,
        name:'📦 '+name,
        weights,
        pick:(historyMain,fRes,effW,shared)=>btPickCVN(historyMain,fRes,effW,'saved:'+name,shared)
      });
    });
  }

  const bestHist=strategies.map(()=>Array(cfg.size+1).fill(0));
  const rowHist=strategies.map(()=>Array(cfg.size+1).fill(0));
  const rowHitsSum=new Float64Array(strategies.length);
  const evaluatedRows=new Int32Array(strategies.length);
  const evaluatedDraws=new Int32Array(strategies.length);
  const attemptedDraws=new Int32Array(strategies.length);
  const attemptedRows=new Int32Array(strategies.length);
  const failedDraws=new Int32Array(strategies.length);
  const drawMeanSqSum=new Float64Array(strategies.length);
  const drawMeanSum=new Float64Array(strategies.length);
  const drawGe2=new Int32Array(strategies.length);
  const drawGe3=new Int32Array(strategies.length);
  const specHits=new Int32Array(strategies.length);
  const specEvaluated=new Int32Array(strategies.length);
  const jp2Hits=new Int32Array(strategies.length);
  const tierTotals=strategies.map(()=>({}));
  const emptyDeleted=new Set();
  let lastYield=performance.now(), completedSteps=0;
  for(let i=0;i<steps;i++){
    if(CVN._btCancelled) break;
    const history=rows.slice(i+1), historyMain=getRowsForPool(history,'main',type);
    const drawMeta=getRowMeta(rows[i]), draw=drawMeta.mainSet;
    const actualSpec=(cfg.specSeparate&&Number.isFinite(drawMeta.specInt))?PAD2[drawMeta.specInt]:null;
    const powerSpec=(type==='power'&&Number.isFinite(drawMeta.specInt))?PAD2[drawMeta.specInt]:null;
    const sharedMain={
      freq5Map:computeFreq5Map(historyMain,cfg.max,'main',type),
      conv30Map:buildConv30FreqMap(history),
      recentMainSet:getRecentDrawSet(historyMain,cfg.max,'main',type)
    };
    const recentSpecSet=getRecentDrawSet(history,cfg.specMax,'spec',type);
    const filterCache=new Map(), specCache=new Map();
    for(let si=0;si<strategies.length;si++){
      const st=strategies[si], effW=st.weights;
      attemptedDraws[si]++;
      initRngSeed(btSeedFor(masterSeed,i,si));
      let fRes=null, picked={rows:[],tiers:{},attempted:0};
      try{
        if(st.key!=='rnd'){
          const filterKey=JSON.stringify({game:effW.games?.[type],accept:effW.global.acceptLastDraw===false});
          if(!filterCache.has(filterKey)) filterCache.set(filterKey,btBuildMainFilter(historyMain,effW,sharedMain));
          fRes=filterCache.get(filterKey);
        }
        picked=st.pick(historyMain,fRes,effW,sharedMain)||{rows:[],tiers:{},attempted:0};
      }catch(e){ console.warn('Backtest lỗi',st.name,e); }
      Object.entries(picked.tiers||{}).forEach(([k,v])=>{ tierTotals[si][k]=(tierTotals[si][k]||0)+v; });
      const validRows=(picked.rows||[]).filter(row=>Array.isArray(row)&&row.length===cfg.size&&new Set(row).size===cfg.size&&row.every(n=>{ const v=parseInt(n,10); return Number.isFinite(v)&&v>=1&&v<=cfg.max; }));
      attemptedRows[si]+=Number.isFinite(picked.attempted)?picked.attempted:validRows.length;
      let dSum=0, bestH=0;
      for(const pick of validRows){
        let hits=0;
        for(const n of pick) if(draw.has(n)) hits++;
        dSum+=hits; bestH=Math.max(bestH,hits);
        rowHist[si][Math.min(cfg.size,hits)]++;
        if(powerSpec&&hits===5&&pick.includes(powerSpec)) jp2Hits[si]++;
      }
      evaluatedRows[si]+=validRows.length;
      rowHitsSum[si]+=dSum;
      if(validRows.length===M){
        evaluatedDraws[si]++;
        const dMean=dSum/M;
        drawMeanSum[si]+=dMean;
        drawMeanSqSum[si]+=dMean*dMean;
        bestHist[si][Math.min(cfg.size,bestH)]++;
        if(bestH>=2) drawGe2[si]++;
        if(bestH>=3) drawGe3[si]++;
      }else failedDraws[si]++;
      if(actualSpec&&validRows.length){
        let specScores=null, specPool=[];
        if(st.key!=='rnd'){
          const specKey=JSON.stringify({special:effW.special||DEFAULT_WEIGHTS.special,accept:effW.global.acceptLastDraw===false});
          if(!specCache.has(specKey)){
            const specEb=computeEbModelFromDraws(extractDrawInts(history,cfg.specMax,'spec'),cfg.specMax,effW.special||DEFAULT_WEIGHTS.special,1,getGameExpectedPresence(type,'spec',cfg.specMax));
            const recentSpec=effW.global.acceptLastDraw===false?recentSpecSet:null;
            const specAll=Array.from({length:cfg.specMax},(_,i)=>PAD2[i+1]);
            const specEligible=new Set(recentSpec&&recentSpec.size<cfg.specMax?specAll.filter(n=>!recentSpec.has(n)):specAll);
            const specOrder=specAll.slice().sort((a,b)=>(specEb.rawScores[b]-specEb.rawScores[a])||(parseInt(a,10)-parseInt(b,10)));
            const specPool=selectCoveragePool(specEb.pool,specOrder,specEb.poolSize,specEligible,effW.special||DEFAULT_WEIGHTS.special);
            specCache.set(specKey,{scores:specEb.scores,pool:specPool.length?specPool:specEb.pool});
          }
          const specModel=specCache.get(specKey);
          specScores=specModel.scores;
          specPool=specModel.pool;
        }
        const specCounts=Array.from({length:effTickets},()=>({}));
        for(let ri=0;ri<validRows.length;ri++){
          const row=validRows[ri], specCount=specCounts[Math.floor(ri/effLines)]||{};
          const pickedSpec=pickPredictionSpecNumber({
            cfg, algo:st.key==='rnd'?'algo4':'algo1', specLock:'', selectedSpec:[], specScores, specPool,
            mainSig:row.join(','), specCount, delFull:emptyDeleted, gameType:type,
            recentSpecSet, acceptLastDraw:effW.global.acceptLastDraw!==false,
            repeatCap:effW.global.maxSpecRepeat,
            pureRandom:st.key==='rnd'&&effW.global.pureRandom===true, weights:effW
          });
          if(!pickedSpec) continue;
          specEvaluated[si]++;
          if(pickedSpec===actualSpec) specHits[si]++;
        }
      }
      if(performance.now()-lastYield>=16){
        if(prog) prog(completedSteps,steps);
        await new Promise(r=>setTimeout(r,0));
        lastYield=performance.now();
        if(CVN._btCancelled) break;
      }
    }
    completedSteps=i+1;
    const now=performance.now();
    if(now-lastYield>=16){
      if(prog) prog(completedSteps,steps);
      await new Promise(r=>setTimeout(r,0));
      lastYield=performance.now();
      if(CVN._btCancelled) break;
    }
  }
  if(completedSteps<10) return null;
  if(prog) prog(completedSteps,steps);
  const exp=Odds.hitsExpected(type), theoVar=Odds.hitsVariance(type)/M;
  const p2=Odds.probAtLeast(type,2), p3=Odds.probAtLeast(type,3);
  const pSpec=cfg.specSeparate?(1/cfg.specMax):0;
  return {
    type, mode, steps:completedSteps, cancelled:!!CVN._btCancelled,
    tickets:effTickets, linesPerTicket:effLines, rowsPerDraw:M, exp,
    evaluationSeed:masterSeed, evaluationLimits:BT_EVAL_LIMITS, isolatedPresets:mode==='presets',
    strategies:strategies.map((s,si)=>{
      const nRows=evaluatedRows[si], nDraws=evaluatedDraws[si], nSpec=specEvaluated[si];
      const mean=nRows?rowHitsSum[si]/nRows:0;
      const drawMean=nDraws?drawMeanSum[si]/nDraws:mean;
      const empDrawVar=nDraws?Math.max(0,(drawMeanSqSum[si]/nDraws)-(drawMean*drawMean)):0;
      const se=nDraws?Math.sqrt(Math.max(theoVar,empDrawVar)/nDraws):0;
      const specExp=nSpec*pSpec, specSd=nSpec?Math.sqrt(nSpec*pSpec*(1-pSpec)):0;
      const fallbackRows=Object.entries(tierTotals[si]).reduce((sum,[k,v])=>sum+(['no-bound','locks-only','random-fallback','none'].includes(k)?v:0),0);
      const adjustedRows=Object.entries(tierTotals[si]).reduce((sum,[k,v])=>sum+(['pool-expanded','relaxed-overlap'].includes(k)?v:0),0);
      const rowsAttempted=attemptedRows[si];
      return {
        key:s.key, name:s.name, h:bestHist[si], rowH:rowHist[si], mean, drawMean,
        z:nDraws?((drawMean-exp)/se):0, drawsEvaluated:nDraws, rowsEvaluated:nRows,
        drawsAttempted:attemptedDraws[si], rowsAttempted,
        failedDraws:failedDraws[si], fallbackRows, adjustedRows, fallbackRate:rowsAttempted?fallbackRows/rowsAttempted:0, tiers:tierTotals[si],
        ge2:drawGe2[si], ge3:drawGe3[si],
        ge2Exp:nDraws*(1-Math.pow(1-p2,M)), ge3Exp:nDraws*(1-Math.pow(1-p3,M)),
        specHit:specHits[si], specTotal:nSpec, specExp,
        specZ:nSpec?((specHits[si]-specExp)/(specSd||1)):0,
        jp2Hits:jp2Hits[si]
      };
    })
  };
}
const BT_Z=2.5;
function btVerdict(s){
  if(s.key==='rnd') return '<span style="color:var(--muted)">đối chứng (dao động may rủi)</span>';
  if(s.drawsEvaluated<10) return '<span style="color:var(--orange)">chưa đủ kỳ đánh giá hợp lệ</span>';
  if(Math.abs(s.z)<BT_Z) return '<span style="color:var(--muted)">không khác ngẫu nhiên</span>';
  return s.z>0?'<span style="color:var(--yellow)">cao hơn — cần lặp lại ở đài khác</span>':'<span style="color:var(--pink)">thấp hơn ngẫu nhiên</span>';
}
Actions['apply-bt-preset']=function(el){
  const game=el.dataset.game||Hub.game||'lotto', preset=el.dataset.preset;
  if(!preset||!CVN.GAMES[game]) return;
  const isSaved=preset.startsWith('saved:');
  let targetAlgo, source, label;
  if(isSaved){
    const name=preset.slice(6);
    const cw=loadCustomPresets()[name];
    if(!cw||typeof cw!=='object'){ Utils.toast('Preset đã lưu không còn tồn tại','warning'); return; }
    try{ source=normalizeImportedWeights(cw); }catch{ Utils.toast('Preset đã lưu không đúng định dạng','warning'); return; }
    targetAlgo='algo1_custom:'+name;
    label='📦 '+name;
  }else{
    if(!ALGO_PRESETS[preset]) return;
    targetAlgo='algo1_'+preset;
    source=buildPresetWeights(preset);
    label=ALGO_PRESETS[preset].label;
  }
  const next=JSON.parse(JSON.stringify(CVN.weights||DEFAULT_WEIGHTS));
  next.games[game]={...(next.games[game]||DEFAULT_WEIGHTS.games[game]),...source.games[game]};
  if(game==='lotto') next.special={...(next.special||DEFAULT_WEIGHTS.special),...(source.special||DEFAULT_WEIGHTS.special)};
  if(isSaved) next.global={...(next.global||DEFAULT_WEIGHTS.global),...source.global};
  if(CVN.tabStates[game]) CVN.tabStates[game].algo=targetAlgo;
  CVN.weights=next;
  if(CVN.currentType===game){
    CVN._selectedCustomPreset=isSaved?preset.slice(6):'';
    const sel=document.getElementById('algoSelect'); if(sel) sel.value=targetAlgo;
    const filterSel=document.getElementById('feasiblePresetSelect'); if(filterSel) filterSel.value=isSaved?'saved:'+preset.slice(6):preset;
    if(typeof updateSidebarPoolBadge==='function') updateSidebarPoolBadge();
    if(typeof saveTabState==='function') saveTabState();
  }
  saveWeights(next); invalidateFeasibleScoreCache();
  if(Hub.tab==='settings'){
    CVN.algoGame=game;
    if(typeof renderAlgoSettings==='function') renderAlgoSettings();
  }
  Utils.toast(`Đã áp dụng ${label} cho ${CVN.GAMES[game].name}`,'success',3500);
};
function btTable(r,cfg){
  const modelStrats=r.strategies.filter(s=>s.key!=='rnd');
  const cleanStrats=modelStrats.filter(s=>s.drawsEvaluated>=10&&s.failedDraws===0&&(s.fallbackRate||0)<=0.05);
  const btScore=s=>s.drawsEvaluated?s.z+((s.ge2-s.ge2Exp)/s.drawsEvaluated)*3+((s.ge3-s.ge3Exp)/s.drawsEvaluated)*5-(s.fallbackRate||0)*2-(s.drawsAttempted?s.failedDraws/s.drawsAttempted:0):-Infinity;
  const ranked=(cleanStrats.length?cleanStrats:modelStrats).slice().sort((a,b)=>btScore(b)-btScore(a));
  const bestStrat=ranked[0]||null;
  const bestSignificant=!!bestStrat&&cleanStrats.includes(bestStrat)&&bestStrat.z>=BT_Z;
  const scoreTag=bestStrat?` · <span style="color:${bestSignificant?'var(--green)':'var(--muted)'}">${bestSignificant?'Mạnh nhất':'Tạm dẫn (chưa vượt ngưỡng)'}: ${bestStrat.name} (z=${bestStrat.z>=0?'+':''}${bestStrat.z.toFixed(2)} · TB ${bestStrat.mean.toFixed(3)} · điểm ${btScore(bestStrat).toFixed(2)})</span>`:'';
  const comboLabel=`${r.tickets} bộ × ${r.linesPerTicket} dãy (${r.rowsPerDraw} dãy/kỳ)`;
  const modeLabel=r.mode==='presets'?'⚔️ Đối kháng hồ sơ phủ · cấu hình chuẩn':'📊 Mô hình phủ EB';
  const evalTag=` · <span style="color:var(--muted)">seed ${r.evaluationSeed||BT_EVAL_SEED} · KT ${BT_EVAL_LIMITS.bestOfN}×${BT_EVAL_LIMITS.bestOfNAttempts}</span>`;
  const stopTag=r.cancelled?' <span style="color:var(--orange)">(đã dừng sớm)</span>':'';
  const maxK=cfg.size||6;
  const tierLabels=maxK>=6?'3 / 4 / 5 / 6':'3 / 4 / 5';
  const bestLabels=maxK>=6?'0 / 1 / 2 / 3 / 4 / 5 / 6':'0 / 1 / 2 / 3 / 4 / 5';
  const hasSpecCol=cfg.specSeparate&&r.strategies.some(s=>s.specTotal>0);
  const hasJp2Col=(r.type==='power');
  const applyPresetBtn=(r.mode==='presets'&&bestStrat&&cleanStrats.includes(bestStrat)&&(ALGO_PRESETS[bestStrat.key]||bestStrat.key.startsWith('saved:')))?`<button type="button" class="bt-apply-btn" data-action="apply-bt-preset" data-game="${escapeAttr(r.type)}" data-preset="${escapeAttr(bestStrat.key)}" title="Chuyển ngay thuật toán của ${escapeAttr(cfg.name)} sang ${escapeAttr(bestStrat.name)}">⚡ Áp dụng preset ${bestSignificant?'mạnh nhất':'tạm dẫn'}</button>`:'';
  const fmtHit=(v,k)=>{
    const n=v||0;
    if(n>0&&k>=4){
      const col=k>=6?'var(--pink)':(k===5?'var(--yellow)':'var(--green)');
      return `<b style="color:${col};text-shadow:0 0 6px rgba(0,255,102,.25)">${n}</b>`;
    }
    return String(n);
  };
  let h=`<div class="tl-sec" style="margin-top:8px">${escapeHtml(cfg.name)} · ${modeLabel} · ${r.steps} kỳ · <span style="color:var(--glow)">${comboLabel}</span>${evalTag}${stopTag}${scoreTag}${applyPresetBtn}</div><div class="table-scroll"><table class="tl-table"><tr><th>Chiến lược</th><th>TB trúng/dãy</th><th>Kỳ vọng</th><th>z</th><th>Kỳ có ≥2 số (thực / kv)</th><th>Kỳ có ≥3 số (thực / kv)</th><th>Dãy trúng (${tierLabels})</th><th>Best/kỳ (${bestLabels})</th>${hasSpecCol?'<th>Số ĐB sinh vé (trúng / mẫu · kv)</th>':''}${hasJp2Col?'<th>JP2 (5+P)</th>':''}<th>Kết luận</th></tr>`;
  r.strategies.forEach(s=>{
    const distParts=[0,1,2,3,4,5]; if(maxK>=6) distParts.push(6);
    const distStr=distParts.map(k=>fmtHit(s.h[k],k)).join(' / ');
    const rowParts=[3,4,5]; if(maxK>=6) rowParts.push(6);
    const rowTierStr=rowParts.map(k=>fmtHit(s.rowH?.[k],k)).join(' / ');
    const bestBadge=(bestSignificant&&bestStrat.key===s.key)?'<span class="bt-best-badge">🏆 Mạnh nhất</span>':'';
    const issueTag=s.failedDraws?`<div style="font-size:.56rem;color:var(--orange);font-weight:600">${s.failedDraws}/${s.drawsAttempted||r.steps} kỳ thiếu dãy hợp lệ</div>`:'';
    const fallbackTag=s.fallbackRows?`<div style="font-size:.56rem;color:var(--pink);font-weight:600">${s.fallbackRows}/${s.rowsAttempted||(r.steps*r.rowsPerDraw)} dãy fallback cứng (${(100*(s.fallbackRate||0)).toFixed(1)}%)</div>`:'';
    const adjustedTag=s.adjustedRows?`<div style="font-size:.56rem;color:var(--muted);font-weight:600">${s.adjustedRows} dãy mở rộng dàn / nới trùng</div>`:'';
    const specCell=hasSpecCol?`<td style="font-family:var(--font-mono);font-size:.61rem;white-space:nowrap"><b>${s.specHit}/${s.specTotal}</b> · kv ${s.specExp.toFixed(1)} <span style="color:${Math.abs(s.specZ)>=2?'var(--yellow)':'var(--muted)'}">(z=${s.specZ>=0?'+':''}${s.specZ.toFixed(1)})</span></td>`:'';
    const jp2Cell=hasJp2Col?`<td style="font-family:var(--font-mono);font-size:.62rem;color:${s.jp2Hits>0?'var(--pink)':'var(--muted)'};font-weight:${s.jp2Hits>0?'900':'400'}">${s.jp2Hits||0}</td>`:'';
    const meanText=s.rowsEvaluated?s.mean.toFixed(3):'—', zText=s.drawsEvaluated?`${s.z>=0?'+':''}${s.z.toFixed(2)}`:'—';
    h+=`<tr><td style="text-align:left;font-weight:700">${s.name}${bestBadge}${issueTag}${fallbackTag}${adjustedTag}</td><td>${meanText}</td><td>${r.exp.toFixed(3)}</td><td><b>${zText}</b></td><td>${s.ge2} / ${s.ge2Exp.toFixed(1)}</td><td>${s.ge3} / ${s.ge3Exp.toFixed(1)}</td><td style="font-family:var(--font-mono);font-size:.62rem;color:var(--text);white-space:nowrap">${rowTierStr}</td><td style="font-family:var(--font-mono);font-size:.6rem;color:var(--muted);white-space:nowrap">${distStr}</td>${specCell}${jp2Cell}<td style="text-align:left">${btVerdict(s)}</td></tr>`;
  });
  return h+'</table></div>';
}
const BT_NOTE='<div class="tl-note" style="border-color:var(--yellow)">📌 <b>z</b> so sánh TB trùng khớp/kỳ của các kỳ đủ dãy hợp lệ với kỳ vọng ngẫu nhiên. <b>Điểm tổng hợp</b> = z + 3×chênh lệch tỷ lệ kỳ có ≥2 số + 5×chênh lệch tỷ lệ kỳ có ≥3 số − 2×tỷ lệ fallback − tỷ lệ kỳ thiếu dãy; chỉ xếp hạng các hồ sơ không thiếu dãy và fallback ≤5% nếu có đủ lựa chọn, và chỉ gắn 🏆 khi z ≥ 2.5. <b>Đối kháng hồ sơ</b> dùng cùng cấu hình chuẩn, tắt chặn dồn top và không kế thừa cài đặt sinh vé; seed được ghép theo kỳ/chiến lược để kết quả lặp lại và không phụ thuộc thứ tự chạy. Mọi chế độ dùng ngân sách kiểm chứng 12×40, retry 400, 2-opt 20 vòng. <b>Dãy trùng</b> đếm từng dãy; <b>Best/kỳ</b> đếm mức trùng cao nhất. Số ĐB Lotto được lấy mẫu EB, z xấp xỉ vì có giới hạn lặp. <b>Fallback cứng</b> là bỏ ràng buộc hoặc lấy mẫu ngẫu nhiên; <b>mở rộng dàn / nới trùng</b> chỉ điều chỉnh độ phủ. Thử lại thành công với đúng ràng buộc không tính fallback. Kết quả mô tả quá khứ, không cam kết hiệu suất tương lai.</div>';
Actions['cancel-backtest']=function(){
  CVN._btCancelled=true;
  const prog=document.getElementById('btProgress');
  if(prog) prog.textContent='Đang dừng...';
};
Actions['run-backtest']=async function(){
  if(CVN._btRunning) return; const type=Hub.game, cfg=CVN.GAMES[type];
  const out=document.getElementById('btResult'), prog=document.getElementById('btProgress'), cancelBtn=document.getElementById('btCancelBtn');
  if((CVN.online[type]||[]).length<40){ out.innerHTML='<div class="tl-note" style="color:var(--orange)">Cần ít nhất 40 kỳ dữ liệu để backtest.</div>'; return; }
  const total=parseInt(document.getElementById('btPeriod')?.value,10)||300;
  const tickets=parseInt(document.getElementById('btTickets')?.value,10)||1;
  const lines=parseInt(document.getElementById('btLines')?.value,10)||6;
  const mode=document.getElementById('btMode')?.value==='presets'?'presets':'layers';
  Hub.btMode=mode;
  CVN._btRunning=true; CVN._btCancelled=false;
  document.querySelectorAll('#btRunBtn,#btRunAllBtn').forEach(b=>b.disabled=true);
  if(cancelBtn) cancelBtn.classList.remove('hidden');
  out.innerHTML='';
  try{
    const r=await btCore(type,total,tickets,lines,(i,n)=>{ if(prog&&prog.isConnected) prog.textContent=`${mode==='presets'?'⚔️ Đối kháng':'📊 Mô hình EB'} ${i}/${n} (${tickets} bộ × ${lines} dãy)...`; },mode);
    if(out&&out.isConnected){
      out.innerHTML=r?(btTable(r,cfg)+BT_NOTE):'<div class="tl-note" style="color:var(--orange)">Đã dừng sớm trước khi đủ 10 kỳ thống kê.</div>';
    }
    if(prog&&prog.isConnected) prog.textContent=CVN._btCancelled?'Đã dừng.':'Xong.';
  }catch(err){ if(out&&out.isConnected) out.innerHTML=`<div class="tl-note" style="color:var(--pink)">Lỗi backtest: ${escapeHtml(err.message)}</div>`; }
  finally{
    CVN._btRunning=false;
    document.querySelectorAll('#btRunBtn,#btRunAllBtn').forEach(b=>b.disabled=false);
    document.getElementById('btCancelBtn')?.classList.add('hidden');
  }
};
Actions['run-backtest-all']=async function(){
  if(CVN._btRunning) return;
  const out=document.getElementById('btResult'), prog=document.getElementById('btProgress'), cancelBtn=document.getElementById('btCancelBtn');
  const total=parseInt(document.getElementById('btPeriod')?.value,10)||300;
  const tickets=parseInt(document.getElementById('btTickets')?.value,10)||1;
  const lines=parseInt(document.getElementById('btLines')?.value,10)||6;
  const mode=document.getElementById('btMode')?.value==='presets'?'presets':'layers';
  Hub.btMode=mode;
  CVN._btRunning=true; CVN._btCancelled=false;
  document.querySelectorAll('#btRunBtn,#btRunAllBtn').forEach(b=>b.disabled=true);
  if(cancelBtn) cancelBtn.classList.remove('hidden');
  out.innerHTML='';
  try{
    const results=[]; let html='';
    for(const g of ['lotto','mega','power']){
      if(CVN._btCancelled) break;
      const r=await btCore(g,total,tickets,lines,(i,n)=>{ if(prog&&prog.isConnected) prog.textContent=`${CVN.GAMES[g].name}: ${i}/${n} (${tickets}×${lines})...`; },mode);
      if(r){ results.push(r); html+=btTable(r,CVN.GAMES[g]); }
    }
    if(results.length&&out&&out.isConnected){
      const baseKeys=mode==='presets'?['balanced','wide','stable','stratified']:['cvn','l4'];
      const savedKeys=(results[0]?.strategies||[]).filter(s=>s.key.startsWith('saved:')).map(s=>s.key);
      const keys=[...baseKeys,'rnd',...savedKeys];
      const nm={ cvn:'⚡ Mô hình phủ EB (theo Cài đặt)', l4:'🎯 EB xếp hạng toàn dải', balanced:'⚖️ EB · Cân bằng', wide:'🌐 EB · Phủ rộng', stable:'🛡️ EB · Ổn định', stratified:'🎯 EB · Hoà trộn', rnd:'🎲 Đối chứng' };
      const label=k=>nm[k]||('📦 '+k.slice(6)+' (preset đã lưu)');
      const agg=keys.map(k=>{
        const ss=results.map(r=>r.strategies.find(s=>s.key===k)).filter(Boolean);
        if(!ss.length) return null;
        const z=ss.reduce((a,s)=>a+s.z,0)/Math.sqrt(ss.length);
        const clean=ss.every(s=>s.failedDraws===0&&(s.fallbackRate||0)<=0.05);
        const quality=z-2*ss.reduce((a,s)=>a+(s.fallbackRate||0),0)/ss.length-ss.reduce((a,s)=>a+(s.drawsAttempted?s.failedDraws/s.drawsAttempted:0),0)/ss.length;
        return { k, z, clean, quality };
      }).filter(Boolean);
      const bestAgg=agg.filter(a=>a.k!=='rnd'&&a.clean).reduce((b,c)=>(!b||c.quality>b.quality)?c:b,null);
      html=`<div class="tl-note" style="border-color:var(--green)"><b>Kết luận tổng hợp (${mode==='presets'?'⚔️ Đối kháng hồ sơ phủ':'📊 Mô hình EB'}, Stouffer + chất lượng, ${results.length} đài · ${tickets} bộ × ${lines} dãy/bộ):</b><br>${agg.map(a=>`${label(a.k)}${bestAgg&&bestAgg.k===a.k?' <span class="bt-best-badge">🏆 Mạnh nhất</span>':''}: z = <b>${a.z>=0?'+':''}${a.z.toFixed(2)}</b> → ${a.k==='rnd'?'đối chứng':(Math.abs(a.z)<BT_Z?'<span style="color:var(--muted)">không khác ngẫu nhiên</span>':(a.z>0?'<span style="color:var(--yellow)">cao hơn ngẫu nhiên</span>':'<span style="color:var(--pink)">thấp hơn ngẫu nhiên</span>'))}`).join('<br>')}</div>`+html;
      out.innerHTML=html+BT_NOTE;
    } else if(out&&out.isConnected){
      out.innerHTML='<div class="tl-note" style="color:var(--orange)">Chưa có đủ dữ liệu (≥40 kỳ) hoặc đã dừng sớm.</div>';
    }
    if(prog&&prog.isConnected) prog.textContent=CVN._btCancelled?'Đã dừng.':'Xong.';
  }catch(err){ if(out&&out.isConnected) out.innerHTML=`<div class="tl-note" style="color:var(--pink)">Lỗi backtest: ${escapeHtml(err.message)}</div>`; }
  finally{
    CVN._btRunning=false;
    document.querySelectorAll('#btRunBtn,#btRunAllBtn').forEach(b=>b.disabled=false);
    document.getElementById('btCancelBtn')?.classList.add('hidden');
  }
};


/* ── TAB 2: THỐNG KÊ MÔ TẢ ── */
function svgFreq(st){
  /* Thẻ Thống kê ở chế độ Hòa trộn có nền sáng, nên biểu đồ cũng phải nền sáng
     (trước đây dùng isAnalyticsDarkSurface → khối đen giữa thẻ trắng). */
  const darkSvg=(typeof getThemeMode==='function'?getThemeMode():'dark')==='dark';
  const bgSvg=darkSvg?'#0e0e16':'#f8fafc', bandCol=darkSvg?'rgba(0,242,254,.08)':'rgba(2,132,199,.10)', hotCol=darkSvg?'#ff7300':'#ea580c', coldCol=darkSvg?'#ff007f':'#db2777', baseCol=darkSvg?'#00b8c4':'#0284c7', lblCol=darkSvg?'#8a8a9e':'#475569', meanCol=darkSvg?'#ffab00':'#b45309';
  const W=640,H=150,padL=26,padB=16,padT=8,n=st.N, bw=(W-padL-4)/n, exp=st.T*st.p, sd=Math.sqrt(Math.max(1e-6,st.T*st.p*(1-st.p)));
  const maxV=Math.max(exp+3.2*sd,...st.freq.slice(1)), y=v=>padT+(H-padT-padB)*(1-v/maxV);
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Tần suất xuất hiện từng số" style="display:block;background:${bgSvg};border:1px solid var(--border);border-radius:4px">`;
  s+=`<rect x="${padL}" y="${y(exp+2*sd)}" width="${W-padL-4}" height="${Math.max(1,y(exp-2*sd)-y(exp+2*sd))}" fill="${bandCol}"/>`;
  for(let i=1;i<=n;i++){
    const v=st.freq[i], z=(v-exp)/sd, x=padL+(i-1)*bw, col=z>2?hotCol:(z<-2?coldCol:baseCol);
    s+=`<rect x="${x+0.5}" y="${y(v)}" width="${Math.max(1,bw-1)}" height="${H-padB-y(v)}" fill="${col}"><title>Số ${padZero(i)}: ${v} lần (kỳ vọng ${exp.toFixed(1)}, z=${z>=0?'+':''}${z.toFixed(1)})</title></rect>`;
    if(n<=45||i%5===0||i===1) s+=`<text x="${x+bw/2}" y="${H-4}" font-size="${n<=35?9:8}" fill="${lblCol}" text-anchor="middle">${i}</text>`;
  }
  s+=`<line x1="${padL}" x2="${W-4}" y1="${y(exp)}" y2="${y(exp)}" stroke="${meanCol}" stroke-dasharray="4 3" stroke-width="1"/><text x="2" y="${y(exp)+3}" font-size="9" fill="${meanCol}">${exp.toFixed(0)}</text></svg>`;
  return s;
}
function svgHist(values,lo,hi){
  const darkSvg=(typeof getThemeMode==='function'?getThemeMode():'dark')==='dark';
  const bgSvg=darkSvg?'#0e0e16':'#f8fafc', inCol=darkSvg?'#00b8c4':'#0284c7', outCol=darkSvg?'#3a3a52':'#cbd5e1', lblCol=darkSvg?'#8a8a9e':'#475569';
  const W=640,H=120,padB=16,bins=24,mn=Math.min(...values),mx=Math.max(...values),bw=(mx-mn+1)/bins, cnt=Array(bins).fill(0);
  values.forEach(v=>{ cnt[Math.min(bins-1,Math.floor((v-mn)/bw))]++; });
  const m=Math.max(...cnt), bx=(W-8)/bins; let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Phân bố tổng dãy" style="display:block;background:${bgSvg};border:1px solid var(--border);border-radius:4px">`;
  cnt.forEach((c,i)=>{ const a=mn+i*bw, b=a+bw, inside=b>=lo&&a<=hi, h=(H-padB-6)*c/m; s+=`<rect x="${4+i*bx+0.5}" y="${H-padB-h}" width="${bx-1}" height="${h}" fill="${inside?inCol:outCol}"><title>Tổng ${Math.round(a)}–${Math.round(b)}: ${c} kỳ</title></rect>`; if(i%3===0) s+=`<text x="${4+i*bx}" y="${H-4}" font-size="9" fill="${lblCol}">${Math.round(a)}</text>`; });
  return s+'</svg>';
}
const STAT_DIST_COLORS=['#00f2fe','#00ff66','#ffab00','#ff007f','#b366ff','#38bdf8','#f43f5e','#a3e635','#fb923c','#94a3b8'];
function distVisualRow(label,o,hint){
  const keys=Object.keys(o||{}).map(Number).sort((a,b)=>a-b);
  if(!keys.length) return '';
  const total=keys.reduce((s,k)=>s+(o[k]||0),0)||1;
  const modeK=keys.reduce((a,b)=>((o[b]||0)>(o[a]||0)?b:a),keys[0]);
  const segs=keys.map((k,i)=>{ const pct=100*(o[k]||0)/total; return `<span class="stat-dist-seg" style="width:${pct.toFixed(2)}%;background:${STAT_DIST_COLORS[i%STAT_DIST_COLORS.length]}" title="${k}: ${o[k]} kỳ (${pct.toFixed(1)}%)"></span>`; }).join('');
  const leg=keys.map((k,i)=>`<span class="stat-dist-leg"><i style="background:${STAT_DIST_COLORS[i%STAT_DIST_COLORS.length]}"></i>${k}: <b>${(100*(o[k]||0)/total).toFixed(1)}%</b></span>`).join('');
  return `<tr><td class="sd-label">${label}${hint?`<small>${hint}</small>`:''}</td><td><div class="stat-dist-bar">${segs}</div><div class="stat-dist-legend">${leg}</div></td><td class="sd-mode"><b>${modeK}</b><small>${(100*(o[modeK]||0)/total).toFixed(0)}%</small></td></tr>`;
}
function pairRowsHtml(st){
  if(!st.topPairs?.length)return '<tr><td colspan="5" style="color:var(--muted)">Chưa đủ dữ liệu</td></tr>';
  const maxCnt=st.topPairs[0][1]||1;
  return st.topPairs.map(([pair,cnt],i)=>{
    const pct=cnt/Math.max(1,st.T)*100,barW=Math.max(4,100*cnt/maxCnt);
    return `<tr><td class="pr-rank">${i+1}</td><td class="pr-pair">${pair}</td><td class="pr-cnt">${cnt}</td><td class="pr-pct">${pct.toFixed(1)}%</td><td><div class="pair-bar"><i style="width:${barW.toFixed(1)}%"></i></div></td></tr>`;
  }).join('');
}
function renderStats(){
  const type=Hub.game,win=Hub.statsWin||'all',st=computeStats(type,win),cfg=st.cfg,view=st.view;
  const pane=document.getElementById('hubPane');if(!pane)return;
  if(st.T<6){pane.innerHTML='<div class="tl-note">Cần ít nhất 6 kỳ dữ liệu để xem thống kê.</div>';return;}
  const byFreq=[...st.gaps].sort((a,b)=>(b.recentCount-a.recentCount)||(b.freq-a.freq)||(a.n-b.n));
  const byGap=[...st.gaps].sort((a,b)=>(b.gap-a.gap)||((b.avgGap??0)-(a.avgGap??0))||(a.n-b.n));
  const byDelta=st.gaps.filter(x=>x.deltaPp!==null).sort((a,b)=>Math.abs(b.deltaPp)-Math.abs(a.deltaPp)||(a.n-b.n));
  const exp=st.T*st.p,sd=Math.sqrt(Math.max(1e-6,st.T*st.p*(1-st.p))),out2=st.freq.slice(1).filter(v=>Math.abs(v-exp)>2*sd).length;
  const oddBase=type==='lotto'?18/35:type==='mega'?23/45:28/55,lowBase=type==='lotto'?17/35:type==='mega'?22/45:27/55;
  const oddPct=st.totalBalls?st.totalOdd/st.totalBalls*100:oddBase*100,lowPct=st.totalBalls?st.totalLow/st.totalBalls*100:lowBase*100;
  const winSel=`<select id="statsWindow" class="count-select" title="Phạm vi dữ liệu cho toàn bộ thống kê"><option value="all" ${win==='all'?'selected':''}>Tất cả (${view.totalDraws} kỳ)</option>${[30,50,100,200,350].map(n=>`<option value="${n}" ${String(win)===String(n)?'selected':''}>${n} kỳ gần nhất</option>`).join('')}</select>`;
  let decRows='';
  for(let g=0;g<st.decCount;g++){
    const minD=Math.max(1,g*10),maxD=Math.min(st.N,g*10+9),cnt30=st.decFreq30[g],balls30=st.tail30.reduce((a,b)=>a+b,0);
    decRows+=`<tr><td><b style="color:var(--glow)">${g}x</b> <span style="color:var(--muted);font-size:.58rem">(${padZero(minD)}–${padZero(maxD)})</span></td><td><b>${st.decFreqAll[g]}</b></td><td>${(st.decFreqAll[g]/st.T).toFixed(2)}</td><td><b>${cnt30}</b> <span style="color:var(--muted)">(${balls30?(cnt30/balls30*100).toFixed(1):'0.0'}%)</span></td><td>${(st.decZeroDraw[g]/st.T*100).toFixed(0)}%</td></tr>`;
  }
  const topConvHtml=st.topConvPatterns.slice(0,12).map((it,idx)=>`<tr><td>${idx+1}</td><td style="font-family:var(--font-mono);color:var(--glow)">[ ${escapeHtml(it.pat)} ]</td><td><b>${it.count30}</b></td><td>${it.countAll} <span style="color:var(--muted)">(${(it.countAll/st.T*100).toFixed(1)}%)</span></td><td>${it.gap===0?'Kỳ mới nhất':it.gap+' kỳ'}</td></tr>`).join('');
  const recentRows=st.recentRows.map((r,idx)=>{
    const nums=(r.main||[]).map(n=>parseInt(n,10)).filter(Number.isFinite),pat=getConvertedPattern(r.main||[]),sum=nums.reduce((a,b)=>a+b,0),odd=nums.filter(n=>n%2).length,low=nums.filter(n=>n<=Math.floor(st.N/2)).length;
    const tails=nums.map(n=>n%10),maxTail=tails.length?Math.max(...Object.values(tails.reduce((m,t)=>(m[t]=(m[t]||0)+1,m),{}))):0;
    const sorted=[...nums].sort((a,b)=>a-b),consec=sorted.reduce((a,n,i)=>a+(i>0&&n-sorted[i-1]===1?1:0),0),s5=st.recentSum5k[idx];
    return `<tr><td style="white-space:nowrap;color:var(--yellow)">${escapeHtml(r.date||'Kỳ '+(idx+1))}</td><td style="white-space:nowrap;font-family:var(--font-mono)">${escapeHtml((r.main||[]).join(' '))}${r.spec?` <b style="color:var(--orange)">| ${escapeHtml(r.spec)}</b>`:''}</td><td style="font-family:var(--font-mono)">[ ${escapeHtml(pat)} ]</td><td>${st.conv30Map[pat]||0}</td><td>${sum}</td><td>${s5??'—'}</td><td>${odd}L–${nums.length-odd}C</td><td>${low}T–${nums.length-low}C</td><td>${maxTail}</td><td>${consec}</td></tr>`;
  }).join('');
  const tailTotal=st.tailCounts.reduce((a,b)=>a+b,0)||1,tail30Total=st.tail30.reduce((a,b)=>a+b,0)||1;
  const tailRows=st.tailCounts.map((c,d)=>{const pct=c/tailTotal*100,recentPct=st.tail30[d]/tail30Total*100,delta=recentPct-pct;return `<tr><td><b style="color:var(--glow)">${d}</b></td><td>${c}</td><td>${pct.toFixed(1)}%</td><td>${st.tail30[d]} <span style="color:var(--muted)">(${recentPct.toFixed(1)}%)</span></td><td style="color:${delta>0?'var(--green)':delta<0?'var(--pink)':'var(--muted)'}">${delta>=0?'+':''}${delta.toFixed(1)} pp</td></tr>`;}).join('');
  let specHtml='';
  if(st.specStats){
    const items=[...st.specStats.items].sort((a,b)=>b.count-a.count||a.gap-b.gap),longest=[...st.specStats.items].sort((a,b)=>b.gap-a.gap).slice(0,6);
    specHtml=`<div class="tl-sec">${cfg.specSeparate?'Số đặc biệt Lotto 01–12':'Số Power theo vị trí (01–55)'}</div><div class="tl-note">${cfg.specSeparate?'Lồng ĐB riêng, kỳ vọng 1/12 ≈ 8,33% mỗi số.':'Bảng này chỉ đếm số ở vị trí Power, kỳ vọng 1/55 ≈ 1,82%. Tần suất cùng lồng đã gộp ở bảng số chính và không đếm trùng hai lần.'}</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px"><div class="stats-visual-card"><h6>Xuất hiện nhiều trong ${st.T} kỳ</h6><p>${items.slice(0,8).map(x=>`<span class="hub-chip">${pad2(x.n)} (${x.count})</span>`).join(' ')}</p></div><div class="stats-visual-card"><h6>Gap hiện tại dài</h6><p>${longest.map(x=>`<span class="hub-chip">${pad2(x.n)} (${x.gap} kỳ)</span>`).join(' ')}</p></div></div>`;
  }
  pane.innerHTML=`
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px"><div class="tl-sec" style="margin:0">📊 Thống kê mô tả · ${escapeHtml(cfg.name)}</div>${winSel}</div>
    <div class="stats-kpi-strip"><div class="stats-kpi-card"><small>Kỳ dữ liệu</small><b>${st.T}</b></div><div class="stats-kpi-card"><small>Kỳ vọng mỗi số</small><b>${exp.toFixed(1)} lần</b></div><div class="stats-kpi-card ok"><small>Nhiều nhất trong ${view.recentN}K</small><b>${byFreq[0]?pad2(byFreq[0].n)+' · '+byFreq[0].recentCount:'—'}</b></div><div class="stats-kpi-card warn"><small>Gap hiện tại dài nhất</small><b>${byGap[0]?pad2(byGap[0].n)+' · '+byGap[0].gap:'—'}</b></div><div class="stats-kpi-card"><small>TB tổng ${cfg.size} số chính</small><b>${st.mean.toFixed(1)}</b></div><div class="stats-kpi-card"><small>Ngoài ±2σ</small><b>${out2}/${st.N}</b></div></div>
    <div class="tl-note">Mọi con số dưới đây mô tả dữ liệu đã quay. <b>Gap hiện tại</b> là số kỳ kể từ lần ra gần nhất (kỳ mới nhất = 0); <b>khoảng cách TB</b> chỉ tính các lần ra đã hoàn thành. Không có số nào “đến hạn”.</div>
    <div class="hub-section-title">Nhìn nhanh</div><div class="insight-strip"><div class="insight-card"><h6>Tần suất gần đây</h6><p>${view.recentN} kỳ gần nhất: ${byFreq.slice(0,5).map(x=>`<b>${pad2(x.n)}</b> ${x.recentCount} lần`).join(' · ')}.</p></div><div class="insight-card"><h6>Cấu trúc quan sát / nền</h6><p>Lẻ ${oddPct.toFixed(1)}% / nền ${(oddBase*100).toFixed(1)}%; thấp ${lowPct.toFixed(1)}% / nền ${(lowBase*100).toFixed(1)}%. Đây là tỷ lệ từng quả bóng, không phải tỷ lệ kỳ.</p></div><div class="insight-card"><h6>Dao động tần suất</h6><p>${out2}/${st.N} số nằm ngoài ±2σ so với ${exp.toFixed(1)} lần kỳ vọng. Với ${st.N} số, khoảng ${(st.N*0.0455).toFixed(1)} số có thể lệch do ngẫu nhiên.</p></div></div>
    <div class="tl-sec">1. Tần suất &amp; khoảng vắng</div>${svgFreq(st)}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px"><div class="stats-visual-card"><h6>Top tần suất toàn kỳ</h6><table class="tl-table tl-compact"><tr><th>Số</th><th>Tổng</th><th>${view.recentN}K</th><th>Gap</th><th>Khoảng TB</th></tr>${[...st.gaps].sort((a,b)=>b.freq-a.freq||a.n-b.n).slice(0,12).map(x=>`<tr><td><b>${pad2(x.n)}</b></td><td>${x.freq}</td><td>${x.freq30}</td><td>${x.gap}</td><td>${x.avgGap===null?'—':x.avgGap.toFixed(1)}</td></tr>`).join('')}</table></div><div class="stats-visual-card"><h6>Gap hiện tại dài</h6><table class="tl-table tl-compact"><tr><th>Số</th><th>Gap</th><th>Khoảng TB</th><th>Khoảng dài nhất</th><th>Số lần ra</th></tr>${byGap.slice(0,12).map(x=>`<tr><td><b>${pad2(x.n)}</b></td><td>${x.gap}</td><td>${x.avgGap===null?'—':x.avgGap.toFixed(1)}</td><td>${x.maxGap??'—'}</td><td>${x.freq}</td></tr>`).join('')}</table></div></div>
    ${view.compareOk?`<div class="tl-sec">${view.compareN} kỳ gần nhất vs ${view.compareN} kỳ liền trước</div><div class="table-scroll"><table class="tl-table"><tr><th>Số</th><th>Gần nhất (${view.compareN}K)</th><th>Liền trước (${view.compareN}K)</th><th>Chênh lệch</th></tr>${byDelta.slice(0,10).map(x=>`<tr><td><b>${pad2(x.n)}</b></td><td>${x.recentCount} · ${(x.recentRate*100).toFixed(1)}%</td><td>${x.priorCount} · ${(x.priorRate*100).toFixed(1)}%</td><td style="color:${x.deltaPp>0?'var(--green)':x.deltaPp<0?'var(--pink)':'var(--muted)'}">${x.deltaPp>=0?'+':''}${x.deltaPp.toFixed(1)} pp</td></tr>`).join('')}</table></div><div class="tl-note">Hai nhóm bằng số kỳ và không chồng lấn. Chênh lệch là mô tả ngắn hạn, không phải bằng chứng dự báo.</div>`:'<div class="tl-note">Cần ít nhất 10 kỳ để so sánh hai nhóm bằng nhau.</div>'}
    ${specHtml}
    <div class="tl-sec">2. Hàng chục &amp; mẫu quy đổi</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:8px"><div class="stats-visual-card"><h6>Tần suất hàng chục</h6><table class="tl-table tl-compact"><tr><th>Hàng chục</th><th>Tổng</th><th>TB/kỳ</th><th>${view.recentN}K</th><th>% vắng</th></tr>${decRows}</table></div><div class="stats-visual-card"><h6>Mẫu quy đổi phổ biến</h6><table class="tl-table tl-compact"><tr><th>#</th><th>Mẫu</th><th>${view.recentN}K</th><th>Tổng</th><th>Lần cuối</th></tr>${topConvHtml}</table></div></div>
    <div class="tl-sec">${st.recentRows.length} kỳ gần nhất trong phạm vi đang chọn</div><div class="table-scroll" style="max-height:360px;overflow:auto"><table class="tl-table tl-compact"><tr><th>Ngày</th><th>Kết quả</th><th>QĐ</th><th>QĐ ${view.recentN}K</th><th>Tổng</th><th>Tổng 5K</th><th>Lẻ/Chẵn</th><th>Thấp/Cao</th><th>Đuôi×</th><th>LK</th></tr>${recentRows}</table></div>
    <div class="tl-sec">3. Đuôi số &amp; cấu trúc</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px"><div class="stats-visual-card"><h6>Đuôi 0–9${type==='power'?' · lồng gộp 7 số':''}</h6><table class="tl-table tl-compact"><tr><th>Đuôi</th><th>Tổng</th><th>Tỷ lệ</th><th>${view.recentN}K</th><th>Chênh</th></tr>${tailRows}</table><div class="tl-note">${type==='power'?'Đuôi số đếm cả 6 số chính và số Power, mỗi số tối đa một lần/kỳ.':'Đuôi số đếm trong lồng số chính.'} Tỷ lệ nền xấp xỉ 10% tùy lồng; không phải chính xác 10%.</div></div><div class="stats-visual-card"><h6>Phân bố cấu trúc ${st.T} kỳ</h6><table class="stats-dist-table"><tbody>${distVisualRow('Số lẻ / kỳ',st.odd,'Số lẻ trong dãy')}${distVisualRow('Số thấp / kỳ',st.low,`Số ≤ ${Math.floor(st.N/2)}`)}${distVisualRow('Cặp liền kề',st.consec,'Số cặp liền nhau')}${distVisualRow('Đuôi trùng nhiều nhất',st.maxTail,'Cùng đuôi')}${distVisualRow('Chục trùng nhiều nhất',st.maxDec,'Cùng hàng chục')}${distVisualRow('Lặp kỳ trước',st.repeatPrevDist,'Số trùng kỳ liền trước')}</tbody></table></div></div>
    <div class="tl-sec">4. Tổng dãy &amp; cặp quan sát</div>${svgHist(st.sums,st.pct(.05),st.pct(.95))}<div class="tl-note">Tổng ${cfg.size} số chính: Min ${st.minSum} · P5 ${st.pct(.05)} · P50 ${st.pct(.5)} · P95 ${st.pct(.95)} · Max ${st.maxSum}. Tổng biên 5K có ${st.sum5kHistVals.length} kỳ đối chiếu, TB ${st.sum5kMean.toFixed(1)}.</div><div class="stats-visual-card"><h6>Top cặp đồng xuất hiện</h6><table class="stats-pair-table"><thead><tr><th>#</th><th>Cặp</th><th>Kỳ</th><th>Tỷ lệ</th><th>Cường độ</th></tr></thead><tbody>${pairRowsHtml(st)}</tbody></table><div class="tl-note">Chỉ đếm số lần đi cùng; không tự kết luận tương quan hay khả năng ra kỳ sau.</div></div>`;
}

/* ── TAB 3B: PHÂN TÍCH XU HƯỚNG (EB + SO SÁNH) ── */
const TREND_COLORS_DARK=['#00f2fe','#00ff66','#ff007f','#ffab00','#b366ff','#ff7300','#38bdf8','#f43f5e'];
const TREND_COLORS_LIGHT=['#0369a1','#15803d','#be123c','#92400e','#6d28d9','#c2410c','#0f766e','#9f1239'];
const getTrendColors=()=>typeof isAnalyticsDarkSurface==='function'&&!isAnalyticsDarkSurface()?TREND_COLORS_LIGHT:TREND_COLORS_DARK;

function computeEbTrend(type,winOpt='auto'){
  const cfg=CVN.GAMES[type], rawRows=CVN.online[type]||[];
  if(rawRows.length<6) return { empty:true, cfg, N:cfg.max };
  const view=buildDescriptiveView(rawRows,type,winOpt,{series:true});
  const baseProb=view.main.expected*100,compareOk=view.compareOk,compareN=view.compareN;
  const pointCount=Math.min(14,view.win);
  const indices=Array.from({length:pointCount},(_,i)=>pointCount>1?Math.round(i/(pointCount-1)*(view.win-1)):0);
  const labels=indices.map(i=>({label:i===view.win-1?'Hiện tại':`-${view.win-1-i} kỳ`,date:view.rows[i]?.date}));
  const items=view.main.items.map(x=>{
    const full=view.rollingSeries[x.num]||[],series=indices.map(i=>full[i]??x.recentRate*100);
    const delta=compareOk?x.deltaPp:null;
    return {
      num:x.num,n:x.n,series,cur:x.recentRate*100,prev:compareOk?x.priorRate*100:null,delta,
      obs:x.count,obsPct:x.rate*100,expCount:x.expected,zFreq:x.ebZ,
      ebP:x.ebProb*100,zEb:x.ebZ,ebLift:x.ebLift,ebScore:x.ebScore,
      gap:x.gap,avgGap:x.avgGap,recentCount:x.recentCount,priorCount:x.priorCount
    };
  });
  return {
    empty:false,cfg,N:cfg.max,baseProb,win:view.win,totalDraws:view.totalDraws,
    rollingWin:Math.min(30,view.win),compareOk,compareN,recentN:view.recentN,
    ebShrink:view.main.shrink,orderLabel:`Tần suất trượt ${Math.min(30,view.win)}K · EB ${view.main.ebWin}K`,
    labels,curIdx:labels.length-1,items
  };
}

function svgTrendChart(trend,selectedNums,focusNum){
  const labels=trend.labels, M=labels.length;
  const active=trend.items.filter(it=>selectedNums.includes(it.num));
  if(!active.length) return '<div class="tl-note" style="text-align:center">Chọn ít nhất 1 số để hiển thị biểu đồ đường.</div>';
  const darkSvg=typeof isAnalyticsDarkSurface==='function'?isAnalyticsDarkSurface():true;
  const trendColors=getTrendColors();
  const gridStroke=darkSvg?'#1b2234':'#e2e8f0', txtMuted=darkSvg?'#94a3b8':'#475569', txtPast=darkSvg?'#94a3b8':'#475569', meanCol=darkSvg?'#ffab00':'#92400e';
  const allVals=[trend.baseProb];
  active.forEach(it=>it.series.forEach(v=>allVals.push(v)));
  const rawMax=Math.max(...allVals),yMax=Math.max(20,Math.ceil((rawMax+2)/5)*5),yMin=0,span=yMax-yMin;
  const W=680,H=240,L=40,R=20,T=16,B=28,iw=W-L-R,ih=H-T-B;
  const xAt=i=>L+(M>1?(i/(M-1))*iw:iw/2), yAt=v=>T+ih-((v-yMin)/span)*ih;
  let grid='';
  for(let g=0;g<=4;g++){
    const v=yMin+(span*g/4),y=yAt(v);
    grid+=`<line x1="${L}" y1="${y.toFixed(1)}" x2="${W-R}" y2="${y.toFixed(1)}" stroke="${gridStroke}" stroke-width="1"/>`;
    grid+=`<text x="${L-5}" y="${(y+3).toFixed(1)}" text-anchor="end" font-size="9" fill="${txtMuted}" font-family="Consolas,monospace">${v.toFixed(1)}%</text>`;
  }
  const baseY=yAt(trend.baseProb);
  grid+=`<line x1="${L}" y1="${baseY.toFixed(1)}" x2="${W-R}" y2="${baseY.toFixed(1)}" stroke="${meanCol}" stroke-width="1" stroke-dasharray="4 3" opacity=".75"/>`;
  grid+=`<text x="${W-R-2}" y="${(baseY-3).toFixed(1)}" text-anchor="end" font-size="8.5" fill="${meanCol}">TB đều ${trend.baseProb.toFixed(1)}%</text>`;
  labels.forEach((lb,i)=>{
    const x=xAt(i);
    grid+=`<text x="${x.toFixed(1)}" y="${H-9}" text-anchor="middle" font-size="9" font-weight="${i===M-1?'700':'500'}" fill="${txtPast}">${escapeHtml(lb.label)}</text>`;
  });
  let paths='',dots='';
  active.forEach((it,idx)=>{
    const col=trendColors[idx%trendColors.length],isFocus=!focusNum||focusNum===it.num,op=isFocus?1:0.22,sw=focusNum===it.num?2.8:1.8;
    const pts=it.series.map((v,i)=>`${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`);
    if(pts.length>1) paths+=`<polyline fill="none" stroke="${col}" stroke-width="${sw}" opacity="${op}" points="${pts.join(' ')}"/>`;
    it.series.forEach((v,i)=>{
      const cx=xAt(i).toFixed(1),cy=yAt(v).toFixed(1),r=focusNum===it.num?4:2.8;
      dots+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}" stroke="${col}" stroke-width="1.8" opacity="${op}" data-action="trend-focus" data-num="${it.num}" style="cursor:pointer"><title>Số ${it.num} · ${labels[i].label}: tỷ lệ trượt ${trend.rollingWin}K = ${v.toFixed(2)}% · EB p̂ hiện tại = ${it.ebP.toFixed(2)}%</title></circle>`;
    });
    const lastY=yAt(it.series[M-1]);
    dots+=`<text x="${(W-R+2).toFixed(1)}" y="${(lastY+3).toFixed(1)}" font-size="9" font-weight="800" fill="${col}" opacity="${op}" font-family="Consolas,monospace">${it.num}</text>`;
  });
  const legend=active.map((it,idx)=>{
    const col=trendColors[idx%trendColors.length],on=focusNum===it.num;
    const deltaText=it.delta===null?'chưa so sánh':`${it.delta>=0?'▲':'▼'}${it.delta>=0?'+':''}${it.delta.toFixed(1)} pp`;
    const dCol=it.delta===null?'var(--muted)':it.delta>0?'var(--green)':it.delta<0?'var(--pink)':'var(--muted)';
    return `<button type="button" class="trend-leg-pill" data-action="trend-focus" data-num="${it.num}" style="${on?`border-color:${col};background:rgba(0,242,254,.12)`:''}"><span class="trend-leg-dot" style="background:${col}"></span><b>${it.num}</b><span style="color:${dCol}">${deltaText}</span></button>`;
  }).join('');
  const focusItem=active.find(it=>it.num===focusNum)||active[0];
  const dSign=focusItem.delta!==null&&focusItem.delta>=0?'+':'',dColor=focusItem.delta===null?'var(--muted)':focusItem.delta>0?'var(--green)':focusItem.delta<0?'var(--pink)':'var(--muted)';
  const deltaCallout=focusItem.delta===null?'Chưa đủ dữ liệu so sánh hai đoạn':`Δ ${trend.compareN}K vs ${trend.compareN}K liền trước: <b style="color:${dColor}">${dSign}${focusItem.delta.toFixed(2)} pp</b>`;
  const callout=`<div class="trend-callout"><span>Số <b style="color:var(--glow);font-family:var(--font-mono)">${focusItem.num}</b>: tỷ lệ ${trend.rollingWin}K hiện tại <b>${focusItem.cur.toFixed(1)}%</b> · ${deltaCallout}</span><span>EB ${trend.win}K: p̂=<b style="color:var(--yellow)">${focusItem.ebP.toFixed(2)}%</b> · Gap: <b>${focusItem.gap}</b></span></div>`;
  return `<div class="trend-chart-wrap"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">${grid}${paths}${dots}</svg><div class="trend-legend">${legend}</div>${callout}</div>`;
}

function buildTrendSubtabsHtml(active){
  const tabs=[['loto35','📈 Xu hướng & độ trễ'],['compare','⚖️ So sánh dữ liệu']];
  return `<div class="trend-subtabs">${tabs.map(([k,lbl])=>`<button type="button" class="trend-subtab-btn${active===k?' on':''}" data-action="trend-subtab" data-subtab="${k}">${lbl}</button>`).join('')}</div>`;
}

function buildHubMatrixTrendBoxHtml(cfg,gameType){
  const poolHidden=gameType==='lotto'?'':' hidden';
  return `<div id="matrixTrendPanel" class="matrix-trend-panel" style="margin-top:8px">
    <div class="matrix-trend-head">
      <div class="matrix-trend-title">
        <span>📊 BIỂU ĐỒ THỐNG KÊ · CHỌN SỐ</span>
        <select id="matrixTrendNumSelect" class="matrix-trend-select" title="Chọn số để soi tần suất EB (khoảng tin cậy) và phân phối gap"></select>
        <span id="matrixTrendRangeLabel" style="font-size:.63rem;color:var(--muted);font-weight:700">01–${padZero(cfg.max)}</span>
      </div>
      <div id="matrixTrendPoolTabs" class="matrix-trend-pool-tabs${poolHidden}">
        <button type="button" class="matrix-trend-pool-btn active" data-action="matrix-trend-pool" data-pool="main">Bóng chính</button>
        <button type="button" class="matrix-trend-pool-btn" data-action="matrix-trend-pool" data-pool="spec">ĐB 12 số</button>
      </div>
    </div>
    <div class="matrix-trend-canvases">
      <div class="matrix-trend-card">
        <div class="matrix-trend-card-head">
          <span style="color:var(--glow)" data-tooltip-id="trendEbInfo">TẦN SUẤT TRƯỢT THÔ + CI 95%</span>
          <span id="matrixTrendEbBadge" style="font-family:var(--font-mono);font-size:.6rem;color:var(--muted)">cửa sổ=350 · θ=8</span>
        </div>
        <canvas id="matrixTrendEbCanvas" class="matrix-trend-canvas" width="480" height="150"></canvas>
      </div>
      <div class="matrix-trend-card">
        <div class="matrix-trend-card-head">
          <span data-tooltip-id="trendGapInfo">PHÂN PHỐI GAP ĐÃ HOÀN THÀNH</span>
          <span id="matrixTrendGapBadge" style="font-family:var(--font-mono);font-size:.6rem;color:var(--muted)">p̂=… · p₀=…</span>
        </div>
        <canvas id="matrixTrendGapCanvas" class="matrix-trend-canvas" width="480" height="150"></canvas>
      </div>
      <div class="matrix-trend-card" style="grid-column:1/-1">
        <div class="matrix-trend-card-head">
          <span id="matrixTrendRollingLabel" data-tooltip-id="trendRollingInfo">EB TRƯỢT ĐA CỬA SỔ</span>
          <span style="font-size:.6rem;color:var(--muted)">Ước lượng tại cùng thời điểm, chỉ dùng dữ liệu đã có</span>
        </div>
        <canvas id="matrixTrendRollingCanvas" class="matrix-trend-canvas" width="960" height="176" style="height:176px"></canvas>
        <div class="tl-note" style="margin:4px 0 0;font-size:.6rem">Đường EB so sánh độ ổn định giữa các cửa sổ. Cửa sổ dài hơn được giới hạn bởi dữ liệu khả dụng; đây là phân tích mô tả, không phải dự báo kết quả.</div>
      </div>
    </div>
    <div id="matrixTrendMetrics" class="matrix-trend-metrics"></div>
  </div>`;
}

function renderTrend(){
  const pane=document.getElementById('hubPane'); if(!pane) return;
  const sub=Hub.trendSubTab==='compare'?'compare':'loto35';
  Hub.trendSubTab=sub;
  if(sub==='compare'){ renderCompareLobesPanel(pane); return; }
  const type=Hub.game, trend=computeEbTrend(type,Hub.trendWin||'auto');
  if(trend.empty){ pane.innerHTML=buildTrendSubtabsHtml(sub)+`<div class="tl-note" style="border-color:var(--pink);color:var(--pink)">Cần ít nhất 6 kỳ dữ liệu của <b>${escapeHtml(trend.cfg.name)}</b> để xem xu hướng.</div>`; return; }
  const expCount=trend.win*trend.baseProb/100;
  const byDeltaUp=[...trend.items].sort((a,b)=>(b.delta??-Infinity)-(a.delta??-Infinity)||(b.ebP-a.ebP));
  const byDeltaDown=[...trend.items].sort((a,b)=>(a.delta??Infinity)-(b.delta??Infinity)||(a.ebP-b.ebP));
  const byEb=[...trend.items].sort((a,b)=>(b.ebP-a.ebP)||(b.obsPct-a.obsPct)||(a.n-b.n));
  const byObs=[...trend.items].sort((a,b)=>(b.obsPct-a.obsPct)||(a.n-b.n));
  if(!['custom','top_eb','top_down','top_obs','top_up'].includes(Hub.trendMode)) Hub.trendMode='top_obs';
  let selected=[];
  if(Hub.trendMode==='custom'&&Array.isArray(Hub.trendSelected)&&Hub.trendSelected.length){
    selected=Hub.trendSelected.filter(n=>parseInt(n,10)>=1&&parseInt(n,10)<=trend.N).slice(0,8);
  }else if(Hub.trendMode==='top_eb') selected=byEb.slice(0,6).map(x=>x.num);
  else if(Hub.trendMode==='top_down'&&trend.compareOk) selected=byDeltaDown.slice(0,6).map(x=>x.num);
  else if(Hub.trendMode==='top_up'&&trend.compareOk) selected=byDeltaUp.slice(0,6).map(x=>x.num);
  else{Hub.trendMode='top_obs';selected=byObs.slice(0,6).map(x=>x.num);}
  Hub.trendSelected=[...selected];
  if(Hub.trendFocus&&!selected.includes(Hub.trendFocus)) Hub.trendFocus=selected[0];
  const modes=[['top_obs','Top tần suất'],['top_eb','Top EB p̂']];
  if(trend.compareOk) modes.unshift(['top_up','Chênh + lớn nhất'],['top_down','Chênh − lớn nhất']);
  modes.push(['custom','Tự chọn số']);
  const modeBtns=modes.map(([k,l])=>`<button type="button" class="flt-chip${Hub.trendMode===k?' on':''}" data-action="trend-mode" data-mode="${k}">${l}</button>`).join('');
  const winSel=`<select id="trendWindow" class="count-select" title="Dải dữ liệu áp dụng cho mọi biểu đồ xu hướng">
    <option value="auto" ${Hub.trendWin==='auto'?'selected':''}>Theo cài đặt (${trend.win} kỳ)</option>
    ${[30,50,70,100,200,350].map(n=>`<option value="${n}" ${String(Hub.trendWin)===String(n)?'selected':''}>${n} kỳ</option>`).join('')}
    <option value="all" ${Hub.trendWin==='all'?'selected':''}>Tất cả (${trend.totalDraws} kỳ)</option>
  </select>`;
  const trendColors=getTrendColors();
  const colorMap={}; selected.forEach((n,i)=>{colorMap[n]=trendColors[i%trendColors.length];});
  const chipsHtml=trend.items.map(it=>{
    const col=colorMap[it.num],dt=it.delta===null?'chưa so sánh':`${it.delta>=0?'+':''}${it.delta.toFixed(2)} pp`;
    return `<button type="button" class="trend-num-chip${col?' on':''}" data-action="trend-toggle-num" data-num="${it.num}" style="${col?`background:${col}`:''}" title="Số ${it.num}: tỷ lệ ${trend.rollingWin}K=${it.cur.toFixed(1)}% · EB p̂=${it.ebP.toFixed(2)}% · Δ=${dt}">${it.num}</button>`;
  }).join('');
  const selectedItems=trend.items.filter(it=>selected.includes(it.num)).sort((a,b)=>selected.indexOf(a.num)-selected.indexOf(b.num));
  const selectedRows=selectedItems.map(it=>{
    const dc=it.delta===null?'var(--muted)':it.delta>0?'var(--green)':it.delta<0?'var(--pink)':'var(--muted)';
    return `<tr><td><button type="button" class="hb" style="border:none;cursor:pointer;${colorMap[it.num]?`box-shadow:0 0 0 2px ${colorMap[it.num]}`:''}" data-action="trend-focus" data-num="${it.num}">${it.num}</button></td>
      <td><b>${it.obs}</b>/${trend.win} <span style="color:var(--muted)">(${it.obsPct.toFixed(1)}%)</span></td>
      <td>${it.cur.toFixed(1)}%</td><td><b>${it.ebP.toFixed(2)}%</b></td>
      <td style="color:${dc};font-family:var(--font-mono)">${it.delta===null?'—':`${it.delta>=0?'+':''}${it.delta.toFixed(2)} pp`}</td><td>${it.gap}</td></tr>`;
  }).join('');
  const kpiStripHtml=`<div class="trend-kpi-strip">
    <div class="matrix-metric-item"><small>Đài &amp; mẫu dữ liệu</small><b>${escapeHtml(trend.cfg.name)} · ${trend.win}K</b></div>
    <div class="matrix-metric-item"><small>TB đều / kỳ</small><b style="color:var(--yellow)">${trend.baseProb.toFixed(2)}%</b></div>
    <div class="matrix-metric-item"><small>EB p̂ cao nhất</small><b style="color:var(--green)">${byEb[0]?`${byEb[0].num} (${byEb[0].ebP.toFixed(2)}%)`:'—'}</b></div>
    <div class="matrix-metric-item"><small>So sánh hai đoạn</small><b>${trend.compareOk?trend.compareN+'K vs '+trend.compareN+'K':'Chưa đủ mẫu'}</b></div>
  </div>`;
  const guideHtml=`<details class="tl-guide-box"><summary>Hướng dẫn đọc nhanh</summary><div style="margin-top:6px;display:grid;gap:4px">
    <div>• <b>Tần suất trượt:</b> tỷ lệ quan sát trong ${trend.rollingWin} kỳ gần nhất; EB p̂ có suy giảm thời gian và độ co về mức nền.</div>
    <div>• <b>Gap:</b> số kỳ kể từ lần ra gần nhất; kỳ mới nhất = 0. Gap dài không khiến số “đến hạn”.</div>
    <div>• <b>Biểu đồ:</b> chạy từ cũ nhất sang <b>Hiện tại</b>, trục tỷ lệ bắt đầu từ 0 để tránh phóng đại biến động.</div>
    ${trend.compareOk?`<div>• <b>Δ:</b> tỷ lệ ${trend.compareN} kỳ gần nhất trừ tỷ lệ ${trend.compareN} kỳ liền trước, hai nhóm bằng nhau và không chồng lấn.</div>`:'<div>• Cần ít nhất 10 kỳ để so sánh hai nhóm bằng nhau.</div>'}
  </div></details>`;
  const insightHtml=trend.compareOk?`<div class="hub-section-title">Góc nhìn nhanh — dữ liệu mô tả</div><div class="insight-strip">
    <div class="insight-card ok"><h6>Chênh dương lớn nhất</h6><p>${byDeltaUp.slice(0,3).map(it=>`${pad2(it.num)} (${it.delta>=0?'+':''}${it.delta.toFixed(2)} pp)`).join(' · ')}. Chỉ là chênh lệch quan sát giữa hai đoạn.</p></div>
    <div class="insight-card hot"><h6>Chênh âm lớn nhất</h6><p>${byDeltaDown.slice(0,3).map(it=>`${pad2(it.num)} (${it.delta.toFixed(2)} pp)`).join(' · ')}. Không suy ra khả năng ra của kỳ tiếp theo.</p></div>
  </div>`:'';
  CVN.matrixTrend={...(CVN.matrixTrend||{}),viewWin:trend.win};
  pane.innerHTML=`${buildTrendSubtabsHtml(sub)}${kpiStripHtml}${guideHtml}${insightHtml}
    ${buildHubMatrixTrendBoxHtml(trend.cfg,type)}
    <div class="trend-controls" style="margin-top:10px"><div class="flt-chips" style="margin:0">${modeBtns}</div>${winSel}</div>
    <div class="tl-sec">Tần suất trượt ${trend.rollingWin}K theo lịch sử · ${escapeHtml(trend.orderLabel)}</div>
    ${svgTrendChart(trend,selected,Hub.trendFocus)}
    <div class="tl-sec" style="margin-top:4px">Chọn số hiển thị trên biểu đồ (tối đa 8 số)</div><div class="trend-num-grid">${chipsHtml}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">
      <button type="button" class="btn-export-premium" data-action="trend-test-top" style="height:24px;padding:0 10px;font-size:.64rem;border-color:var(--yellow);color:var(--yellow)">Đưa ${selected.length} số đang xem vào THỬ NGHIỆM</button>
      <button type="button" class="btn-export-premium" data-action="trend-to-locks" style="height:24px;padding:0 10px;font-size:.64rem;border-color:var(--glow);color:var(--glow)">Nạp vào Khoá / Dàn lọc</button>
      <button type="button" class="btn-export-premium" data-action="trend-copy-top" style="height:24px;padding:0 10px;font-size:.64rem">Sao chép ${selected.length} số</button>
    </div>
    <div class="tl-sec">Số liệu các số đang chọn · ${trend.win} kỳ (kỳ vọng ${expCount.toFixed(1)} lần)</div>
    <div class="table-scroll"><table class="tl-table"><tr><th>Số</th><th>Quan sát (${trend.win}K)</th><th>Trượt ${trend.rollingWin}K</th><th>EB p̂</th><th>Δ hai đoạn</th><th>Gap</th></tr>${selectedRows}</table></div>`;
  if(typeof renderMatrixTrendPanel==='function') requestAnimationFrame(()=>renderMatrixTrendPanel());
}

function renderCompareLobesPanel(pane){
  const sub='compare',type=Hub.game,cfg=CVN.GAMES[type]||CVN.GAMES.lotto,rows=CVN.online[type]||[];
  if(!rows.length){pane.innerHTML=buildTrendSubtabsHtml(sub)+'<div class="tl-note">Chưa có dữ liệu để so sánh.</div>';return;}
  const R=Math.min(30,Math.floor(rows.length/2));
  if(R<5){pane.innerHTML=buildTrendSubtabsHtml(sub)+'<div class="tl-note">Cần ít nhất 10 kỳ để so sánh hai đoạn bằng nhau.</div>';return;}
  const recent=buildDescriptiveView(rows.slice(0,R),type,'all'),prior=buildDescriptiveView(rows.slice(R,R*2),type,'all');
  const isLotto=type==='lotto',isPower=type==='power';
  const rMap=new Map(recent.main.items.map(x=>[x.n,x])),pMap=new Map(prior.main.items.map(x=>[x.n,x]));
  const rsMap=new Map((recent.special?.items||[]).map(x=>[x.n,x])),psMap=new Map((prior.special?.items||[]).map(x=>[x.n,x]));
  const gap=x=>x?`${x.gap} kỳ`:'—';
  const avg=x=>Number.isFinite(x?.avgGap)?x.avgGap.toFixed(1):'—';
  const items=[];
  for(let n=1;n<=cfg.max;n++){
    const r=rMap.get(n),p=pMap.get(n),delta=(r.rate-p.rate)*100;
    const sr=isLotto?rsMap.get(n):null,sp=isLotto?psMap.get(n):null,sd=isLotto&&sr&&sp?(sr.rate-sp.rate)*100:null;
    items.push({n,r,p,sr,sp,delta,sd});
  }
  items.sort((a,b)=>Math.max(Math.abs(b.delta),Math.abs(b.sd??0))-Math.max(Math.abs(a.delta),Math.abs(a.sd??0))||(a.n-b.n));
  const top=items[0],base=recent.main.expected*100;
  const avgRecent=recent.main.items.reduce((s,x)=>s+x.rate,0)/cfg.max,avgPrior=prior.main.items.reduce((s,x)=>s+x.rate,0)/cfg.max;
  const covRecent=recent.main.items.filter(x=>x.count>0).length,covPrior=prior.main.items.filter(x=>x.count>0).length;
  const deltaColor=v=>v===null?'var(--muted)':v>0?'var(--green)':v<0?'var(--pink)':'var(--muted)';
  const rowsHtml=items.map(it=>{
    const specHtml=isLotto?(it.n<=cfg.specMax
      ?`<td>${it.sr.count}/${R}</td><td>${(it.sr.rate*100).toFixed(1)}%</td><td>${gap(it.sr)}</td><td>${it.sp.count}/${R}</td><td>${(it.sp.rate*100).toFixed(1)}%</td><td>${gap(it.sp)}</td><td style="color:${deltaColor(it.sd)}">${it.sd>=0?'+':''}${it.sd.toFixed(1)} pp</td>`
      :`<td colspan="7" style="text-align:center;color:var(--muted)">Ngoài lồng ĐB 01–12</td>`):'';
    return `<tr><td><button type="button" class="hb" style="border:none;cursor:pointer" data-action="compare-focus-num" data-num="${it.n}">${pad2(it.n)}</button></td>
      <td>${it.r.count}/${R}</td><td>${(it.r.rate*100).toFixed(1)}%</td><td>${gap(it.r)}</td>
      <td>${it.p.count}/${R}</td><td>${(it.p.rate*100).toFixed(1)}%</td><td>${gap(it.p)}</td>
      <td style="color:${deltaColor(it.delta)};font-weight:800">${it.delta>=0?'+':''}${it.delta.toFixed(1)} pp</td>${specHtml}</tr>`;
  }).join('');
  const specKpi=isLotto?`<div class="matrix-metric-item"><small>TB mỗi số ĐB / kỳ</small><b>${((recent.special.items.reduce((s,x)=>s+x.rate,0)/cfg.specMax)*100).toFixed(2)}%</b></div>`:'';
  pane.innerHTML=`${buildTrendSubtabsHtml(sub)}
    <div class="hub-section-title">⚖️ SO SÁNH HAI ĐOẠN · ${escapeHtml(cfg.name)}</div>
    <div class="tl-note"><b>Gần nhất:</b> ${R} kỳ mới nhất · <b>Liền trước:</b> ${R} kỳ ngay trước đó. Hai nhóm bằng số kỳ, không chồng lấn. Gap là khoảng vắng tính riêng trong từng đoạn; khoảng cách TB đã hoàn thành không bao gồm gap hiện tại.</div>
    <div class="trend-kpi-strip"><div class="matrix-metric-item"><small>Mẫu mỗi đoạn</small><b>${R}K / ${R}K</b></div><div class="matrix-metric-item"><small>TB mỗi số / kỳ · gần</small><b style="color:var(--glow)">${(avgRecent*100).toFixed(2)}%</b></div><div class="matrix-metric-item"><small>TB mỗi số / kỳ · trước</small><b style="color:var(--pink)">${(avgPrior*100).toFixed(2)}%</b></div><div class="matrix-metric-item"><small>Số đã xuất hiện · gần/trước</small><b>${covRecent} · ${covPrior}</b></div>${specKpi}</div>
    <div class="insight-strip"><div class="insight-card"><h6>Chênh lệch lớn nhất</h6><p>Số <b>${pad2(top.n)}</b>: ${(top.r.rate*100).toFixed(1)}% so với ${(top.p.rate*100).toFixed(1)}%, chênh ${top.delta>=0?'+':''}${top.delta.toFixed(1)} pp. Đây là mô tả, không phải dự báo.</p></div><div class="insight-card warn"><h6>Mức nền đúng lồng</h6><p>${isPower?'Power dùng mức có mặt đúng 12,53% cho 6 số chính + số Power, không dùng 7/55.':isLotto?'Số chính có nền 6/35 ≈ 17,14%; ĐB có nền 1/12 ≈ 8,33%.':'Số chính có nền 6/45 ≈ 13,33%.'} Gap dài không có nghĩa số “đến hạn”.</p></div></div>
    <div class="tl-sec">Bảng so sánh · xếp theo chênh lệch tuyệt đối lớn nhất</div>
    <div class="table-scroll"><table class="tl-table tl-compact"><tr><th>Số</th><th>Gần: lần</th><th>Gần: %</th><th>Gap gần</th><th>Trước: lần</th><th>Trước: %</th><th>Gap trước</th><th>Δ chính</th>${isLotto?'<th>Gần ĐB</th><th>Gần ĐB %</th><th>Gap ĐB gần</th><th>Trước ĐB</th><th>Trước ĐB %</th><th>Gap ĐB trước</th><th>Δ ĐB</th>':''}</tr>${rowsHtml}</table></div>
    <div class="tl-note">Kỳ vọng mỗi số chính/kỳ trong mẫu này: ${base.toFixed(2)}%. Không có kiểm định ý nghĩa thống kê trong bảng này.</div>`;
}

Actions['trend-subtab']=el=>{ Hub.trendSubTab=el.dataset.subtab==='compare'?'compare':'loto35'; renderTrend(); };
Actions['compare-focus-num']=el=>{
  const n=el.dataset.num; if(!n) return;
  Hub.trendSubTab='loto35'; Hub.trendMode='custom'; Hub.trendSelected=[n]; Hub.trendFocus=n; renderTrend();
};
Actions['trend-mode']=el=>{ Hub.trendMode=el.dataset.mode||'top_up'; Hub.trendFocus=null; renderTrend(); };
Actions['trend-focus']=el=>{ Hub.trendFocus=(Hub.trendFocus===el.dataset.num)?null:el.dataset.num; renderTrend(); };
Actions['trend-toggle-num']=el=>{
  const n=el.dataset.num; if(!n) return;
  const list=[...(Hub.trendSelected||[])], idx=list.indexOf(n);
  if(idx>-1){ if(list.length<=1){ Utils.toast('Cần giữ ít nhất 1 số trên biểu đồ','warning'); return; } list.splice(idx,1); }
  else { if(list.length>=8) list.shift(); list.push(n); }
  Hub.trendMode='custom'; Hub.trendSelected=list; Hub.trendFocus=n; renderTrend();
};
Actions['trend-test-top']=()=>{
  const nums=(Hub.trendSelected||[]).slice(0,8);
  if(!nums.length){ Utils.toast('Chưa có số xu hướng','warning'); return; }
  if(CVN.currentType!==Hub.game) switchGame(Hub.game);
  CVN.activeTestIndex=-1; CVN.matchInspectIndex=-1;
  CVN.testSets[CVN.currentType]={ main:[...nums], spec:null, activeTestIndex:-1 };
  renderMatrix(); renderPredictionBox();
  Utils.toast(`Đã đưa ${nums.length} số xu hướng vào hàng THỬ NGHIỆM trên ma trận`,'success');
};
Actions['trend-to-locks']=()=>{
  const nums=(Hub.trendSelected||[]).slice(0,8).map(n=>padZero(parseInt(n,10))).sort((a,b)=>parseInt(a,10)-parseInt(b,10));
  if(!nums.length){ Utils.toast('Chưa có số xu hướng','warning'); return; }
  if(CVN.currentType!==Hub.game) switchGame(Hub.game);
  const cfg=CVN.GAMES[CVN.currentType], fbt=CVN.feasible[CVN.currentType];
  const mainInps=document.querySelectorAll('.lock-main-val');
  mainInps.forEach(i=>i.value='');
  if(nums.length<=cfg.size){
    nums.forEach((n,i)=>{ if(mainInps[i]) mainInps[i].value=n; });
    fbt.selectedMain=[];
    Utils.toast(`Đã nạp ${nums.length}/${cfg.size} số xu hướng vào ô Khoá số`,'success',3000);
  } else {
    fbt.selectedMain=[...nums];
    Utils.toast(`Đã kích hoạt Dàn lọc xu hướng (${nums.length} số) — bấm "Tạo bộ số" để sinh bộ số từ dàn này`,'success',3500);
  }
  highlightFilledLocks(); saveTabState(); renderMatrix();
  if(typeof updateSidebarPoolBadge==='function') updateSidebarPoolBadge();
  Actions['close-tools']();
};
Actions['trend-copy-top']=async ()=>{
  const nums=Hub.trendSelected||[];
  await Utils.copyText(nums.join(' '),`Đã sao chép ${nums.length} số xu hướng`);
};
document.addEventListener('change',e=>{
  if(e.target&&e.target.id==='optBaoKind'){
    Actions['opt-bao-kind-change'](e.target);
  }
  if(e.target&&e.target.id==='extractorGameTypeSelect'){
    if(typeof syncExtractorCurrentOption==='function') syncExtractorCurrentOption();
    if(document.getElementById('extractorPaneCells')?.style.display!=='none') renderExtractorCells(8,true);
    if(document.getElementById('extractorPaneEdit')?.style.display!=='none') fillExtractorEdit();
  }
});


function getOptDrawMeta(type,kind){
  const cfg=CVN.GAMES[type]||CVN.GAMES.lotto, def=VNTime.defaultDrawMeta(type);
  const saved=CVN.composeMeta?.[type]||def;
  const dateInp=document.getElementById(`optMetaDate_${kind}`)?.value||'';
  const slotInp=document.getElementById(`optMetaSlot_${kind}`)?.value||'';
  const iso=dateInp||VNTime.displayToIso(saved.date)||def.iso;
  const date=VNTime.isoToDisplay(iso)||saved.date||def.date;
  const drawTime=VNTime.normalizeSlotForGame(type,slotInp||saved.slot||def.slot);
  const slot=type==='lotto'?(drawTime.includes('13h')?'13h':'21h'):'';
  return { iso, date, slot, drawTime, cfg };
}
function renderOpt(){
  const type=Hub.game, cfg=CVN.GAMES[type];
  const mainPrefix=cfg.specSeparate?'BC':'B';
  const mainBaoMax=cfg.specSeparate?9:11;
  const baoSizes=cfg.specSeparate?[6,7,8,9]:[7,8,9,10,11];
  const defaultBao=cfg.specSeparate?7:8;
  const baoOpts=baoSizes.map(b=>{
    const c=combCountSmall(b,cfg.size);
    return `<option value="${b}"${b===defaultBao?' selected':''}>${mainPrefix}${b} · Bao ${b} (${c} bộ đơn · ${_vnd(c*10000)})</option>`;
  }).join('');
  const specBaoSizes=cfg.specSeparate?Array.from({length:cfg.specMax-3},(_,i)=>i+4):[];
  const specOpts=specBaoSizes.map(b=>`<option value="${b}"${b===4?' selected':''}>BD${b} · Bao ${b} số ĐB (${b} bộ đơn · ${_vnd(b*10000)})</option>`).join('');
  const baoKindOpts=cfg.specSeparate
    ? `<option value="main" selected>Bao số chính (BC — tối đa ${mainBaoMax})</option><option value="spec">Bao số đặc biệt (BD — tối đa ${cfg.specMax})</option>`
    : `<option value="main" selected>Bao chuẩn (B — tối đa ${mainBaoMax})</option>`;
  document.getElementById('hubPane').innerHTML=`
    <div class="tl-note" style="border-color:var(--orange)"><b>Lưu ý:</b> công cụ này <u>không</u> tăng xác suất thống kê — mọi dãy đều có xác suất lý thuyết như nhau (1/${Odds.jackpotOdds(type)}). Mục tiêu tối ưu là <b>tránh các dãy trùng lặp thói quen phổ thông</b> để giảm tỷ lệ trùng đám đông nếu trùng giải lớn. Cả hai công cụ bên dưới đều <b>quy đổi thành cấu trúc bộ đơn chuẩn</b> để lưu đồng nhất vào <b>Nhật ký</b> và <b>Sổ lưu</b>.</div>
    <div class="opt-panel-card">
      <div class="opt-panel-head">
        <div class="tl-sec">1. Tạo dàn Tổ hợp Bao (${mainPrefix}${baoSizes[0]}–${mainPrefix}${mainBaoMax}${cfg.specSeparate?' · BD4–BD'+cfg.specMax:''})</div>
        <span class="opt-badge-muted">Tự động quy đổi sang C(B,${cfg.size}) bộ đơn</span>
      </div>
      <div class="opt-grid-2 opt-grid-bao">
        <label class="tl-lbl" id="optBaoSizeWrap">Cỡ Bao chính<select id="optBaoSize" class="tl-input">${baoOpts}</select></label>
        <label class="tl-lbl" id="optBaoSpecWrap" style="display:none">Cỡ Bao đặc biệt<select id="optBaoSpecSize" class="tl-input">${specOpts}</select></label>
        <label class="tl-lbl">Loại Bao<select id="optBaoKind" class="tl-input">${baoKindOpts}</select></label>
        <label class="tl-lbl" data-tooltip-id="optMethod">Chiến lược chọn số<select id="optBaoSource" class="tl-input"><option value="eb" selected>⚡ Dàn phủ EB + Tối ưu dàn Bao</option><option value="antipop">🎯 Ít trùng đám đông (Tối ưu tổ hợp con)</option></select></label>
      </div>
      <div class="opt-bao-hint" id="optBaoHint" style="font-size:.62rem;color:var(--muted);margin:4px 0 2px">Bao chính: chọn ${baoSizes[0]}–${mainBaoMax} số, ghép thành C(B,${cfg.size}) bộ đơn${cfg.specSeparate?' và đúng 1 số đặc biệt.':'.'}</div>
      <div class="opt-actions-bar">
        <button class="btn-export-premium" data-action="opt-bao-generate" style="height:26px;padding:0 12px;font-size:.68rem;border-color:var(--glow);color:var(--glow)">🎟️ TẠO DÀN BAO — ${escapeHtml(cfg.name)}</button>
      </div>
      <div id="optBaoOut"></div>
    </div>
    <div class="opt-panel-card">
      <div class="opt-panel-head">
        <div class="tl-sec">2. Tạo bộ số đơn</div>
        <span class="opt-badge-muted">Tùy chọn ít dùng · Cấu trúc đồng nhất</span>
      </div>
      <div class="opt-grid-2">
        <label class="tl-lbl">Số dãy<select id="optCount" class="tl-input">${[1,2,3,4,5,6,8,10].map(n=>`<option value="${n}"${n===5?' selected':''}>${n}</option>`).join('')}</select></label>
        <label class="tl-lbl">Tối đa trùng giữa các dãy<select id="optOverlap" class="tl-input">${[0,1,2,3].map(n=>`<option value="${n}"${n===2?' selected':''}>${n} số</option>`).join('')}</select></label>
        <label class="tl-lbl">Chống số phổ biến<select id="optPop" class="tl-input"><option value="1" selected>Bật</option><option value="0">Tắt</option></select></label>
        <label class="tl-lbl">Lọc cấu trúc theo lịch sử<select id="optStruct" class="tl-input"><option value="1" selected>Bật (trung tính)</option><option value="0">Tắt</option></select></label>
      </div>
      <div class="opt-actions-bar">
        <button class="btn-export-premium" data-action="opt-generate" style="height:26px;padding:0 12px;font-size:.68rem;border-color:var(--green);color:var(--green)">🎯 TẠO BỘ ĐƠN — ${escapeHtml(cfg.name)}</button>
      </div>
      <div id="optOut"></div>
    </div>`;
  const savedBao=(Hub._bao&&Hub._bao.type===type)?Hub._bao:null;
  if(savedBao&&savedBao.baoMode==='spec'&&cfg.specSeparate){
    const kEl=document.getElementById('optBaoKind');
    if(kEl){ kEl.value='spec'; Actions['opt-bao-kind-change'](kEl); }
    const sEl=document.getElementById('optBaoSpecSize');
    if(sEl&&savedBao.baoSize) sEl.value=String(Math.max(4,Math.min(cfg.specMax,savedBao.baoSize)));
    document.getElementById('optBaoOut').innerHTML=renderOptUnifiedResult('bao',savedBao);
  } else if(savedBao){
    const bEl=document.getElementById('optBaoSize');
    if(bEl&&savedBao.baoSize) bEl.value=String(savedBao.baoSize);
    document.getElementById('optBaoOut').innerHTML=renderOptUnifiedResult('bao',savedBao);
  }
  if(Hub._opt&&Hub._opt.type===type) document.getElementById('optOut').innerHTML=renderOptUnifiedResult('single',Hub._opt);
}
function genTickets(type,count,opts){
  const cfg=CVN.GAMES[type], N=cfg.max, K=cfg.size, prof=structureProfile(type), chosen=[];
  const fbt=CVN.feasible[type];
  let ebScores=fbt?.scores;
  if((!ebScores||Object.keys(ebScores).length===0)&&typeof runFourLayerFilter==='function'){
    const rows=CVN.online[type]||[];
    if(rows.length){
      const res=runFourLayerFilter(getRowsForPool(rows.slice(0,100),'main',type),N,'main',type,W(),fbt?.presetTag||'');
      ebScores=res?.scores||ebScores;
    }
  }
  const ovStamp=new Int32Array(N+1);
  let relaxed=false, stampVal=0;
  const maxOverlapOf=(s)=>{
    let best=0;
    for(let ci=0;ci<chosen.length;ci++){
      const cm=chosen[ci].main, st=++stampVal;
      for(let a=0;a<cm.length;a++) ovStamp[cm[a]]=st;
      let ov=0;
      for(let j=0;j<K;j++) if(ovStamp[s[j]]===st) ov++;
      if(ov>best) best=ov;
    }
    return best;
  };
  for(let t=0;t<count;t++){
    let maxOv=opts.maxOverlap, pick=null;
    for(let relax=0;relax<=K&&!pick;relax++){
      const cand=[];
      for(let i=0;i<3200&&cand.length<72;i++){
        const s=randomSet(N,K);
        if(opts.struct&&!structOk(s,prof,N)) continue;
        if(chosen.length&&maxOverlapOf(s)>maxOv) continue;
        let l4=0;
        if(ebScores){
          for(let j=0;j<s.length;j++){
            const n=s[j];
            l4+=(Number(ebScores[padZero(n)]??ebScores[n])||0);
          }
        }
        cand.push({ main:s, pop:popScore(s,N), l4:l4/K });
      }
      if(cand.length){
        cand.sort((a,b)=>{
          const popDelta=opts.pop?(a.pop-b.pop):0;
          if(opts.pop&&Math.abs(popDelta)>1e-9) return popDelta;
          return (b.l4-a.l4)||(a.pop-b.pop);
        });
        pick=cand[secureRandInt(Math.min(opts.pop?3:6,cand.length))];
      } else { maxOv++; relaxed=true; }
    }
    if(!pick) break;
    if(cfg.specSeparate){
      const use=new Int32Array(cfg.specMax+1);
      chosen.forEach(c=>{ if(c.spec>=1&&c.spec<=cfg.specMax) use[c.spec]++; });
      let best=[], bv=1e9;
      for(let v=1;v<=cfg.specMax;v++){ const u=use[v]; if(u<bv){ bv=u; best=[v]; } else if(u===bv) best.push(v); }
      pick.spec=best[secureRandInt(best.length)];
    }
    chosen.push(pick);
  }
  return { tickets:chosen, relaxed };
}
function expandCombinations(arr,k){
  const n=arr.length, res=[];
  if(k<=0||k>n) return res;
  const idx=new Int32Array(k);
  for(let i=0;i<k;i++) idx[i]=i;
  while(true){
    const combo=new Array(k);
    for(let i=0;i<k;i++) combo[i]=arr[idx[i]];
    res.push(combo);
    let i=k-1;
    while(i>=0&&idx[i]===n-k+i) i--;
    if(i<0) break;
    idx[i]++;
    for(let j=i+1;j<k;j++) idx[j]=idx[j-1]+1;
  }
  return res;
}
function computeMainHistOverlap(mainInts,rows,N){
  const flags=new Uint8Array(N+1);
  for(let i=0;i<mainInts.length;i++){ const v=mainInts[i]; if(v>=1&&v<=N) flags[v]=1; }
  let histMax=0, histGe3=0, histGe4=0;
  for(let i=0;i<(rows||[]).length;i++){
    const mInts=getRowMeta(rows[i]).mainInts;
    let h=0;
    for(let j=0;j<mInts.length;j++){ const v=mInts[j]; if(v>=1&&v<=N&&flags[v]) h++; }
    if(h>histMax) histMax=h;
    if(h>=3) histGe3++;
    if(h>=4) histGe4++;
  }
  return { histMax, histGe3, histGe4 };
}
function scoreBaoCandidateFast(arr,N,decCount,l4Scores=null){
  const B=arr.length, mid=N>>1;
  let lowCnt=0, oddCnt=0, cons=0, birthdayCnt=0, monthCnt=0, l4Sum=0;
  const decMask=new Int32Array(decCount), tailSeen=new Uint8Array(10);
  let uniqDec=0, uniqTail=0;
  for(let i=0;i<B;i++){
    const v=arr[i];
    if(v<=mid) lowCnt++;
    if(v&1) oddCnt++;
    if(v<=31) birthdayCnt++;
    if(v<=12) monthCnt++;
    if(i>0&&v-arr[i-1]===1) cons++;
    const g=getDecade(v,N);
    if(decMask[g]===0) uniqDec++;
    decMask[g]++;
    const t=v%10;
    if(tailSeen[t]===0){ tailSeen[t]=1; uniqTail++; }
    if(l4Scores) l4Sum+=(Number(l4Scores[v]??l4Scores[padZero(v)])||0);
  }
  let maxDec=0;
  for(let g=0;g<decCount;g++) if(decMask[g]>maxDec) maxDec=decMask[g];
  const idealHalf=B/2;
  const balancePen=Math.abs(oddCnt-idealHalf)*0.55+Math.abs(lowCnt-idealHalf)*0.45+Math.max(0,maxDec-3)*1.1;
  const popPen=(birthdayCnt/B)*(N<=35?0.45:1.25)+(monthCnt/B)*0.6+cons*0.42-uniqDec*0.55-uniqTail*0.25;
  return { l4Sum, costPen:balancePen+popPen };
}
function generateBaoSet(type,baoSize,sourceMode,baoMode='main'){
  const cfg=CVN.GAMES[type], N=cfg.max, K=cfg.size, rows=CVN.online[type]||[];
  if(type==='lotto'&&baoMode==='spec'){
    /* BD — Bao số đặc biệt: giữ đúng 5 số chính, mở rộng 4–12 số ĐB (mỗi số ĐB = 1 bộ đơn) */
    const nSpec=Math.max(4,Math.min(cfg.specMax,parseInt(baoSize,10)||4));
    const base=generateBaoSet(type,cfg.size,sourceMode,'main');
    const main=base.mainStrs.map(n=>parseInt(n,10)).filter(n=>n>=1&&n<=N);
    if(main.length!==cfg.size){
      for(let n=1;n<=N&&main.length<cfg.size;n++) if(!main.includes(n)) main.push(n);
    }
    const mainStrs=main.sort((a,b)=>a-b).map(n=>pad2(n));
    let specScores=CVN.feasible[type]?.specScores;
    if((!specScores||!Object.keys(specScores).length)&&rows.length&&typeof runFourLayerFilter==='function'){
      const sr=runFourLayerFilter(rows.slice(0,100),cfg.specMax,'spec',type,W(),CVN.feasible[type]?.presetTag||'');
      specScores=sr?.scores||{};
    }
    const lockedSp=parseInt(CVN.tabStates[type]?.specLock||'',10);
    const pool=[];
    for(let v=1;v<=cfg.specMax;v++) if(v!==lockedSp) pool.push(v);
    if((sourceMode==='eb'||sourceMode==='4layers')){
      pool.sort((a,b)=>(specScores?.[pad2(b)]??specScores?.[b]??0)-(specScores?.[pad2(a)]??specScores?.[a]??0)||(a-b));
    } else {
      for(let i=pool.length-1;i>0;i--){ const j=secureRandInt(i+1); const t=pool[i]; pool[i]=pool[j]; pool[j]=t; }
    }
    const specs=[];
    if(Number.isInteger(lockedSp)&&lockedSp>=1&&lockedSp<=cfg.specMax) specs.push(lockedSp);
    for(const v of pool){ if(specs.length>=nSpec) break; if(!specs.includes(v)) specs.push(v); }
    specs.sort((a,b)=>a-b);
    const sum=main.reduce((a,b)=>a+b,0);
    const tickets=specs.map(spec=>({
      main:[...main], mainStrs,
      spec, specStr:pad2(spec),
      sum,
      pop:popScore(main,N), popPct:popPercentile(type,popScore(main,N))
    }));
    return {
      kind:'bao', type, baoSize:nSpec, baoMode:'spec', sourceMode,
      combos:tickets.length, cost:tickets.length*10000,
      main, mainStrs, spec:null, specStr:null, specList:specs.map(v=>pad2(v)),
      tickets, coveredCount:main.length, avgPopPct:tickets.length?popPercentile(type,popScore(main,N)):0,
      histMax:0, histGe3:0, histGe4:0, journalSaved:false
    };
  }
  const decCount=cfg.decades||Math.ceil((N+1)/10);
  const locks=[...new Set((CVN.tabStates[type]?.mainLock||[]).map(x=>parseInt(x,10)).filter(n=>n>=1&&n<=N))].slice(0,baoSize);
  const lockSet=new Set(locks);
  let spec=null, bestArr=null;

  if((sourceMode==='eb'||sourceMode==='4layers')){
    const fbt=CVN.feasible[type];
    let scores=fbt?.scores;
    if(!scores||!Object.keys(scores).length){
      const rowsForMain=getRowsForPool(rows,'main',type).slice(0,100);
      if(rowsForMain.length) scores=runFourLayerFilter(rowsForMain,N,'main',type,W(),fbt?.presetTag||'').scores;
    }
    const selMain=(fbt?.selectedMain||[]).map(x=>parseInt(x,10)).filter(n=>n>=1&&n<=N&&!lockSet.has(n));
    const rankedAll=scores?Object.keys(scores).map(x=>parseInt(x,10)).filter(n=>n>=1&&n<=N&&!lockSet.has(n)).sort((a,b)=>(scores[padZero(b)]??scores[b]??0)-(scores[padZero(a)]??scores[a]??0)||(a-b)):[];
    const basePool=[...new Set([...selMain,...rankedAll])];
    for(let n=1;n<=N&&basePool.length<N;n++) if(!lockSet.has(n)&&!basePool.includes(n)) basePool.push(n);
    const need=Math.max(0,baoSize-locks.length);
    const flexPool=basePool.slice(0,Math.min(basePool.length,Math.max(need,need+7)));
    let maxL4=0;
    for(let i=0;i<need&&i<flexPool.length;i++) maxL4+=(Number(scores?.[flexPool[i]]??scores?.[padZero(flexPool[i])])||0);
    const cands=[], seenCand=new Set();
    const pushCand=(arr)=>{ const sig=arr.join(','); if(!seenCand.has(sig)){ seenCand.add(sig); cands.push(arr); } };
    if(need===0){
      pushCand([...locks].sort((a,b)=>a-b));
    } else {
      pushCand([...locks,...flexPool.slice(0,need)].sort((a,b)=>a-b));
      const idxBuf=new Int32Array(flexPool.length);
      for(let i=0;i<flexPool.length;i++) idxBuf[i]=i;
      const trials=flexPool.length>need?48:1;
      for(let t=0;t<trials;t++){
        const picked=[...locks];
        for(let j=0;j<need;j++){
          const span=Math.min(flexPool.length-j,j<Math.floor(need/2)?Math.max(3,need-j):flexPool.length-j);
          const pickIdx=j+secureRandInt(span);
          const tmp=idxBuf[j]; idxBuf[j]=idxBuf[pickIdx]; idxBuf[pickIdx]=tmp;
          picked.push(flexPool[idxBuf[j]]);
        }
        picked.sort((a,b)=>a-b);
        pushCand(picked);
      }
    }
    const scoredCands=cands.map(arr=>{
      const st=scoreBaoCandidateFast(arr,N,decCount,scores);
      const l4Norm=maxL4>0?(st.l4Sum/maxL4):1;
      const preScore=(l4Norm*10)-st.costPen*0.35;
      return { arr, preScore };
    }).sort((a,b)=>b.preScore-a.preScore);
    const topFinalists=scoredCands.slice(0,Math.min(6,scoredCands.length));
    let bestFinalScore=-1e9;
    for(const f of topFinalists){
      const subCombos=expandCombinations(f.arr,K);
      let subPopSum=0;
      for(let i=0;i<subCombos.length;i++) subPopSum+=popScore(subCombos[i],N);
      const avgSubPop=subCombos.length?(subPopSum/subCombos.length):0;
      const finalScore=f.preScore-avgSubPop*0.65;
      if(finalScore>bestFinalScore){ bestFinalScore=finalScore; bestArr=f.arr; }
    }
  } else {
    const avail=[];
    for(let n=1;n<=N;n++) if(!lockSet.has(n)) avail.push(n);
    const need=Math.max(0,baoSize-locks.length), availArr=Int32Array.from(avail);
    const pool=[];
    for(let att=0;att<420;att++){
      const cur=[...locks];
      for(let j=0;j<need&&j<availArr.length;j++){
        const r=j+secureRandInt(availArr.length-j);
        const tmp=availArr[j]; availArr[j]=availArr[r]; availArr[r]=tmp;
        cur.push(availArr[j]);
      }
      cur.sort((a,b)=>a-b);
      const st=scoreBaoCandidateFast(cur,N,decCount,null);
      pool.push({ arr:cur, score:st.costPen });
    }
    pool.sort((a,b)=>a.score-b.score);
    const finalists=pool.slice(0,Math.min(8,pool.length));
    let bestMetric=1e9;
    for(const f of finalists){
      const subCombos=expandCombinations(f.arr,K);
      let sumP=0, maxP=0;
      for(let i=0;i<subCombos.length;i++){
        const p=popScore(subCombos[i],N);
        sumP+=p; if(p>maxP) maxP=p;
      }
      const avgP=subCombos.length?(sumP/subCombos.length):0;
      const metric=avgP*0.75+maxP*0.25+f.score*0.25;
      if(metric<bestMetric){ bestMetric=metric; bestArr=f.arr; }
    }
  }

  if(cfg.specSeparate){
    const lkSp=parseInt(CVN.tabStates[type]?.specLock||'',10);
    if(lkSp>=1&&lkSp<=cfg.specMax) spec=lkSp;
    else {
      const fbt=CVN.feasible[type];
      let specScores=fbt?.specScores;
      if((!specScores||!Object.keys(specScores).length)&&rows.length){
        specScores=runFourLayerFilter(rows.slice(0,100),cfg.specMax,'spec',type,W(),fbt?.presetTag||'').scores;
      }
      const selected=(fbt?.selectedSpec||[]).map(v=>parseInt(v,10)).filter(v=>v>=1&&v<=cfg.specMax);
      const pool=selected.length?selected:(fbt?.calculatedSpec||[]).map(v=>parseInt(v,10)).filter(v=>v>=1&&v<=cfg.specMax);
      if(pool.length) spec=parseInt(pickWeighted(pool.map(pad2),specScores||{}),10);
      else if(specScores&&Object.keys(specScores).length){
        spec=parseInt(pickWeighted(
          Array.from({length:cfg.specMax},(_,i)=>PAD2[i+1]),
          specScores
        ),10);
      }
    }
  }

  const pickedSet=new Set((bestArr||locks).filter(n=>Number.isInteger(n)&&n>=1&&n<=N));
  while(pickedSet.size<baoSize) pickedSet.add(1+secureRandInt(N));
  const main=[...pickedSet].sort((a,b)=>a-b).slice(0,baoSize);
  const mainStrs=main.map(n=>pad2(n));
  if(cfg.specSeparate&&(!Number.isInteger(spec)||spec<1||spec>cfg.specMax)) spec=1+secureRandInt(cfg.specMax);
  const specN=(cfg.specSeparate&&Number.isInteger(spec)&&spec>=1&&spec<=cfg.specMax)?spec:null;
  const specStr=specN?pad2(specN):null;

  const { histMax, histGe3, histGe4 }=computeMainHistOverlap(main,rows,N);
  const expandedCombos=expandCombinations(main,K);
  let popPctSum=0;
  const tickets=expandedCombos.map(c=>{
    const mStrs=c.map(n=>pad2(n)), sum=c.reduce((a,b)=>a+b,0);
    const pop=popScore(c,N), popPct=popPercentile(type,pop);
    popPctSum+=popPct;
    return { main:c, mainStrs:mStrs, spec:specN, specStr, sum, pop, popPct };
  });
  const avgPopPct=tickets.length?Math.round(popPctSum/tickets.length):0;
  return {
    kind:'bao', type, baoSize, baoMode:'main', sourceMode,
    combos:tickets.length, cost:tickets.length*10000,
    main, mainStrs, spec:specN, specStr,
    tickets, coveredCount:main.length, avgPopPct,
    histMax, histGe3, histGe4, journalSaved:false
  };
}
const _ballHtml=n=>`<span class="hb">${pad2(n)}</span>`;
function optFormatTicketsText(data){
  if(!data||!Array.isArray(data.tickets)) return '';
  const cfg=CVN.GAMES[data.type]||CVN.GAMES.lotto;
  return data.tickets.map(t=>{
    const m=t.mainStrs||(t.main||[]).map(n=>pad2(n));
    const sp=cfg.specSeparate?(t.specStr||(t.spec?pad2(t.spec):null)):null;
    return sp?`${m.join(' ')} | ${sp}`:m.join(' ');
  }).join('\n');
}
function optBuildSmsData(kind,data){
  if(!data) return { messages:[], joined:'' };
  if(kind==='bao'){
    const specList=(data.specList&&data.specList.length)?data.specList:[...new Set((data.tickets||[]).map(t=>t.spec).filter(Boolean))].sort((a,b)=>a-b);
    return buildVietlottSmsMessages(data.type,'bao',{ baoSize:data.baoSize, baoMode:data.baoMode||'main', main:data.mainStrs||data.main, spec:data.specStr||data.spec, specList });
  }
  return buildVietlottSmsMessages(data.type,'single',data.tickets||[]);
}
function buildOptTicketRowHtml(t,i,cfg){
  const pp=t.popPct, sum=t.sum;
  const spHtml=(cfg.specSeparate&&t.spec)?` <b style="color:var(--orange)">|</b> <span class="hb hb-spec">${pad2(t.spec)}</span>`:'';
  return `<div class="opt-row"><span class="opt-i">${i+1}</span><span>${t.main.map(_ballHtml).join('')}${spHtml}</span><span class="opt-meta">Tổng ${sum} · ít phổ biến hơn <b style="color:${pp>=60?'var(--green)':(pp>=30?'var(--yellow)':'var(--pink)')}">${pp}%</b> dãy ngẫu nhiên</span></div>`;
}
function renderOptUnifiedResult(kind,data){
  if(!data||!Array.isArray(data.tickets)||!data.tickets.length) return '';
  const cfg=CVN.GAMES[data.type], isBao=(kind==='bao');
  const mainPrefix=cfg.specSeparate?'BC':'B';
  const baoLabelShort=isBao?(data.baoMode==='spec'?`BD${data.baoSize}`:`${mainPrefix}${data.baoSize}`):'';
  const rowsCount=CVN.online[data.type]?.length||0;
  const summaryLeft=isBao
    ? `<span><b>${baoLabelShort}${data.baoMode==='spec'?' · Bao số ĐB':''}</b> → quy đổi <b style="color:var(--glow)">${data.combos} bộ đơn</b> (${data.baoMode==='spec'?data.baoSize+' số ĐB':cfg.size+' số chính'}) · Phủ <b>${data.coveredCount}/${cfg.max}</b> số · Định mức <b>${_vnd(data.cost)}</b></span>`
    : `<span><b>${data.tickets.length} bộ đơn</b> (${cfg.size} số) · Phủ <b style="color:var(--green)">${data.coveredCount}/${cfg.max}</b> số · Định mức <b>${_vnd(data.cost)}</b></span>`;
  const summaryRight=isBao
    ? `<span>Ít phổ biến TB: <b style="color:${data.avgPopPct>=60?'var(--green)':(data.avgPopPct>=30?'var(--yellow)':'var(--pink)')}">${data.avgPopPct}%</b> · LS ${rowsCount}K: ≥3: <b style="color:var(--green)">${data.histGe3}</b> · Max: <b style="color:var(--pink)">${data.histMax}</b></span>`
    : `<span>Ít phổ biến TB: <b style="color:${data.avgPopPct>=60?'var(--green)':(data.avgPopPct>=30?'var(--yellow)':'var(--pink)')}">${data.avgPopPct}%</b></span>`;

  let baoHeaderHtml='';
  if(isBao){
    const isSpec=data.baoMode==='spec';
    const specList=isSpec
      ? ((data.specList&&data.specList.length)?data.specList:[...new Set((data.tickets||[]).map(t=>t.spec).filter(Boolean))].sort((a,b)=>a-b))
      : [];
    const spBao=isSpec
      ? `<b style="color:var(--orange)">-</b> ${specList.map(s=>`<span class="hb hb-spec">${escapeHtml(String(s)).padStart(2,'0')}</span>`).join('')}`
      : (cfg.specSeparate&&data.spec)?`<b style="color:var(--orange)">-</b><span class="hb hb-spec">${pad2(data.spec)}</span>`:'';
    const baoLabel=isSpec
      ? `Dàn BD${data.baoSize} (Bao số ĐB)`
      : `Dàn ${mainPrefix}${data.baoSize}`;
    baoHeaderHtml=`<div class="opt-bao-bar">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <span style="font-size:.66rem;font-weight:900;color:var(--glow)">${escapeHtml(baoLabel)}:</span>
        <span>${(data.main||[]).map(_ballHtml).join('')}${spBao}</span>
      </div>
      <button type="button" class="action-inline-btn" data-action="opt-bao-test" style="border-color:var(--glow);color:var(--glow)" title="Đưa dàn số Bao lên hàng THỬ NGHIỆM trên Ma trận">🧪 Thử Bao</button>
    </div>`;
  }

  const smsData=optBuildSmsData(kind,data);
  const smsTitle=isBao
    ? `💬 Mẫu chuẩn ${data.baoMode==='spec'?'BD'+data.baoSize:mainPrefix+data.baoSize} (${escapeHtml(cfg.name)})`
    : `💬 Mẫu chuẩn (${smsData.messages.length} mẫu · tối đa 6 dãy/mẫu)`;
  const smsBoxHtml=smsData.joined
    ? `<div class="opt-sms-box"><div class="opt-sms-head"><span>${smsTitle}</span><button type="button" class="btn-copy-sms" data-action="opt-unified-copy" data-kind="${kind}">📋 Copy mẫu</button></div><div class="opt-sms-code">${escapeHtml(smsData.joined)}</div></div>`
    : '';

  const visibleLimit=isBao?0:data.tickets.length;
  const visibleHtml=visibleLimit>0?data.tickets.slice(0,visibleLimit).map((t,i)=>buildOptTicketRowHtml(t,i,cfg)).join(''):'';
  let hiddenHtml='';
  if(data.tickets.length>visibleLimit){
    const rest=data.tickets.length-visibleLimit;
    const toggleLabel=isBao
      ? `▸ Xổ chi tiết ${data.combos} bộ đơn quy đổi từ Bao ${data.baoSize}`
      : `▸ Xem thêm ${rest} bộ đơn (tổng ${data.tickets.length} bộ)…`;
    hiddenHtml=buildCollapsibleLinesDetailsHtml({
      summaryText:toggleLabel,
      hintText:'Bấm để mở chi tiết',
      extraAttrs:` data-lazy-opt="${escapeAttr(kind)}"`,
      bodyHtml:'<div class="lg-lazy-body"></div>'
    });
  }

  const relaxNote=data.relaxed?'<div class="tl-note" style="color:var(--orange)">Ràng buộc "trùng tối đa" đã được nới ra để tạo đủ số dãy.</div>':'';
  const meta=getOptDrawMeta(data.type,kind);
  const slotSelHtml=data.type==='lotto'
    ? `<select id="optMetaSlot_${kind}" class="tl-input" style="width:94px;height:26px" aria-label="Ca quay"><option value="13h00" ${meta.drawTime==='13h00'?'selected':''}>Ca 13h00</option><option value="21h00" ${meta.drawTime==='21h00'?'selected':''}>Ca 21h00</option></select>`
    : `<select id="optMetaSlot_${kind}" class="tl-input" style="width:82px;height:26px" disabled aria-label="Giờ quay"><option value="18h15" selected>18h15</option></select>`;

  const journalSavedTag=data.journalSaved?'✓ Đã lưu Nhật ký':'📝 Lưu Nhật ký';
  const copyRawBtn=isBao?'':`<button type="button" class="btn-export-premium" data-action="opt-unified-copy-raw" data-kind="${kind}" style="height:25px;padding:0 10px;font-size:.63rem">📄 Copy dòng số</button>`;
  return `<div class="opt-summary-strip">${summaryLeft}${summaryRight}</div>
    ${baoHeaderHtml}
    ${smsBoxHtml}
    ${visibleHtml}
    ${hiddenHtml}
    ${relaxNote}
    <div class="opt-meta-bar">
      <span style="font-size:.62rem;color:var(--muted);font-weight:700">Kỳ áp dụng:</span>
      <input type="date" id="optMetaDate_${kind}" class="tl-input" value="${escapeAttr(meta.iso)}" style="width:130px;height:26px" aria-label="Ngày kỳ quay">
      ${slotSelHtml}
    </div>
    <div class="opt-actions-bar">
      <button type="button" class="btn-export-premium" data-action="opt-unified-copy" data-kind="${kind}" style="height:25px;padding:0 11px;font-size:.64rem;border-color:var(--glow);color:var(--glow)">📋 Sao chép mẫu</button>
      ${copyRawBtn}
      <button type="button" class="btn-export-premium" data-action="opt-unified-journal" data-kind="${kind}" style="height:25px;padding:0 11px;font-size:.64rem;border-color:var(--yellow);color:var(--yellow)">${journalSavedTag}</button>
      <button type="button" class="btn-export-premium" data-action="opt-unified-ledger" data-kind="${kind}" style="height:25px;padding:0 11px;font-size:.64rem;border-color:var(--green);color:var(--green)">🎟️ Lưu Sổ</button>
      <button type="button" class="btn-opt-del" data-action="opt-unified-clear" data-kind="${kind}" title="Xoá hoàn toàn bộ số này khỏi Tối ưu tổ hợp">🗑️ Xoá</button>
    </div>`;
}
function getOptDataByKind(kind){ return kind==='bao'?Hub._bao:Hub._opt; }
Actions['opt-bao-generate']=function(){
  const type=Hub.game, cfg=CVN.GAMES[type];
  const baoMode=(cfg.specSeparate?(document.getElementById('optBaoKind')?.value||'main'):'main');
  const mainSize=parseInt(document.getElementById('optBaoSize')?.value,10)||(cfg.specSeparate?7:8);
  const specSize=parseInt(document.getElementById('optBaoSpecSize')?.value,10)||4;
  const baoSize=baoMode==='spec'?specSize:mainSize;
  const src=document.getElementById('optBaoSource')?.value||'eb';
  const bao=generateBaoSet(type,baoSize,src,baoMode);
  Hub._bao=bao;
  OptStore.set('bao',type,bao);
  const out=document.getElementById('optBaoOut');
  if(out) out.innerHTML=renderOptUnifiedResult('bao',bao);
};
Actions['opt-bao-kind-change']=function(el){
  const type=Hub.game, cfg=CVN.GAMES[type];
  if(!cfg.specSeparate) return;
  const isSpec=(el?.value||document.getElementById('optBaoKind')?.value)==='spec';
  const mainWrap=document.getElementById('optBaoSizeWrap'), specWrap=document.getElementById('optBaoSpecWrap'), hint=document.getElementById('optBaoHint');
  if(mainWrap) mainWrap.style.display=isSpec?'none':'';
  if(specWrap) specWrap.style.display=isSpec?'':'none';
  if(hint) hint.textContent=isSpec
    ? `Bao đặc biệt: khoá đúng ${cfg.size} số chính, rồi chọn 4–${cfg.specMax} số đặc biệt (BD4–BD${cfg.specMax}) — mỗi số ĐB là 1 bộ đơn.`
    : `Bao chính: chọn 6–9 số, ghép thành C(B,${cfg.size}) bộ đơn và đúng 1 số đặc biệt.`;
};
Actions['opt-generate']=function(){
  const type=Hub.game;
  const opts={ maxOverlap:parseInt(document.getElementById('optOverlap').value,10), pop:document.getElementById('optPop').value==='1', struct:document.getElementById('optStruct').value==='1' };
  const res=genTickets(type,parseInt(document.getElementById('optCount').value,10)||5,opts);
  const covered=new Set(); let popPctSum=0;
  const tickets=res.tickets.map(t=>{
    t.main.forEach(n=>covered.add(n));
    const popPct=popPercentile(type,t.pop);
    popPctSum+=popPct;
    return {
      main:t.main, mainStrs:t.main.map(n=>pad2(n)),
      spec:t.spec||null, specStr:t.spec?pad2(t.spec):null,
      sum:t.main.reduce((a,b)=>a+b,0), pop:t.pop, popPct
    };
  });
  const data={
    kind:'single', type, tickets, coveredCount:covered.size,
    cost:tickets.length*10000,
    avgPopPct:tickets.length?Math.round(popPctSum/tickets.length):0,
    relaxed:res.relaxed, journalSaved:false
  };
  Hub._opt=data;
  OptStore.set('single',type,data);
  const out=document.getElementById('optOut');
  if(out) out.innerHTML=renderOptUnifiedResult('single',data);
};
async function copyOptUnified(kind,rawOnly=false){
  const data=getOptDataByKind(kind); if(!data) return;
  if(rawOnly){
    const text=optFormatTicketsText(data);
    if(!text) return;
    const msg=kind==='bao'
      ?`Đã sao chép ${data.tickets.length} dãy quy đổi từ Bao ${data.baoSize}`
      :`Đã sao chép ${data.tickets.length} dòng số đơn`;
    await Utils.copyText(text,msg);
    return;
  }
  const sms=optBuildSmsData(kind,data);
  if(!sms.joined) return;
  const msg=kind==='bao'
    ?`Đã sao chép mẫu chuẩn Bao ${data.baoSize}`
    :`Đã sao chép ${sms.messages.length} mẫu chuẩn (${data.tickets.length} bộ đơn)`;
  await Utils.copyText(sms.joined,msg);
}
async function saveOptToJournal(kind){
  const data=getOptDataByKind(kind); if(!data||!data.tickets?.length) return;
  if(data.journalSaved){
    Utils.toast('Bộ số này đã được lưu vào Nhật ký rồi! Tạo bộ mới nếu muốn lưu thêm.','info',3000);
    return;
  }
  const meta=getOptDrawMeta(data.type,kind);
  CVN.composeMeta[data.type]={ iso:meta.iso, date:meta.date, slot:meta.drawTime };
  const lines=data.tickets.map(t=>({ main:t.mainStrs, spec:t.specStr||null }));
  const baoTag=kind==='bao'?(data.baoMode==='spec'?`BD${data.baoSize}`:`${(CVN.GAMES[data.type]?.specSeparate?'BC':'B')}${data.baoSize}`):'';
  const trigger=kind==='bao'?`Tối ưu tổ hợp · ${baoTag} (${data.combos} bộ đơn)`:`Tối ưu tổ hợp · ${data.tickets.length} bộ đơn`;
  const baoMeta=kind==='bao'?{ baoSize:data.baoSize, baoMode:data.baoMode||'main', main:data.mainStrs, spec:data.specStr||null, specList:data.specList||[] }:null;
  await pushPredictionsToLog(trigger,{ purchaseDate:meta.date, purchaseSlot:meta.drawTime, game:data.type, lines, baoMeta });
  data.journalSaved=true;
  OptStore.set(kind,data.type,data);
  if(typeof addNotification==='function'){
    addNotification('journal',`Đã lưu Nhật ký (${CVN.GAMES[data.type]?.name||data.type})`,`${trigger} · Kỳ ${meta.date} · ${meta.drawTime}`,{ game:data.type, date:meta.date, slot:meta.drawTime });
  }
  const outEl=document.getElementById(kind==='bao'?'optBaoOut':'optOut');
  if(outEl) outEl.innerHTML=renderOptUnifiedResult(kind,data);
  Utils.toast(`Đã lưu ${lines.length} bộ đơn vào Nhật ký (${meta.date} · ${meta.drawTime})`,'success',3500);
}
function saveOptToLedger(kind){
  const data=getOptDataByKind(kind); if(!data||!data.tickets?.length) return;
  const meta=getOptDrawMeta(data.type,kind);
  const weekday=VNTime.weekdayFromDisplay(meta.date);
  if(data.type==='mega'&&!(CVN.DRAW_SCHEDULE.mega.days||[0,3,5]).includes(weekday)){
    Utils.toast('Mega 6/45 chỉ quay thứ 4, thứ 6 và Chủ nhật — hãy chọn đúng ngày kỳ quay!','warning',4500);
    return;
  }
  if(data.type==='power'&&!(CVN.DRAW_SCHEDULE.power.days||[2,4,6]).includes(weekday)){
    Utils.toast('Power 6/55 chỉ quay thứ 3, thứ 5 và thứ 7 — hãy chọn đúng ngày kỳ quay!','warning',4500);
    return;
  }
  CVN.composeMeta[data.type]={ iso:meta.iso, date:meta.date, slot:meta.drawTime };
  const text=optFormatTicketsText(data);
  const note=kind==='bao'?`Bao ${data.baoSize} quy đổi (${data.combos} bộ đơn)`:`Tối ưu tổ hợp (${data.tickets.length} bộ đơn)`;
  const baoMeta=kind==='bao'?{ baoSize:data.baoSize, baoMode:data.baoMode||'main', main:data.mainStrs, spec:data.specStr||null, specList:data.specList||[] }:null;
  Hub._prefill={ game:data.type, text, note, date:meta.date, slot:meta.slot, drawTime:meta.drawTime, baoMeta, source:'opt' };
  Hub.tab='ledger';
  renderHub();
  Utils.toast(`Đã nạp ${data.tickets.length} bộ đơn vào Sổ lưu (${meta.date}${meta.slot?' · '+meta.slot:' · '+meta.drawTime})! Bấm "Lưu Sổ" để ghi nhận.`,'success',4200);
}
Actions['opt-unified-copy']=el=>copyOptUnified(el.dataset.kind==='bao'?'bao':'single',false);
Actions['opt-unified-copy-raw']=el=>copyOptUnified(el.dataset.kind==='bao'?'bao':'single',true);
Actions['opt-unified-journal']=el=>saveOptToJournal(el.dataset.kind==='bao'?'bao':'single');
Actions['opt-unified-ledger']=el=>saveOptToLedger(el.dataset.kind==='bao'?'bao':'single');
Actions['opt-unified-clear']=el=>{
  const kind=el.dataset.kind==='bao'?'bao':'single';
  const cur=getOptDataByKind(kind), targetType=cur?.type||Hub.game;
  if(kind==='bao') Hub._bao=null; else Hub._opt=null;
  OptStore.clear(kind,targetType);
  const outEl=document.getElementById(kind==='bao'?'optBaoOut':'optOut');
  if(outEl) outEl.innerHTML='';
  Utils.toast(kind==='bao'?'Đã xoá dàn Bao khỏi Tối ưu tổ hợp':'Đã xoá bộ số đơn khỏi Tối ưu tổ hợp','info',2400);
};
Actions['opt-bao-copy']=()=>copyOptUnified('bao',false);
Actions['opt-bao-to-ledger']=()=>saveOptToLedger('bao');
Actions['opt-copy']=()=>copyOptUnified('single',false);
Actions['opt-to-ledger']=()=>saveOptToLedger('single');
Actions['opt-bao-test']=function(){
  const b=Hub._bao; if(!b) return;
  if(CVN.currentType!==b.type) switchGame(b.type);
  CVN.activeTestIndex=-1; CVN.matchInspectIndex=-1;
  CVN.testSets[b.type]={ main:[...b.mainStrs], spec:b.spec?pad2(b.spec):((b.specList&&b.specList[0])||null), activeTestIndex:-1 };
  renderMatrix(); renderPredictionBox();
  const baoTag=b.baoMode==='spec'?`BD${b.baoSize}`:`${(CVN.GAMES[b.type]?.specSeparate?'BC':'B')}${b.baoSize}`;
  Utils.toast(`Đã đưa dàn ${baoTag} lên hàng THỬ NGHIỆM${b.baoMode==='spec'&&b.specList&&b.specList.length?' (thử với số ĐB '+b.specList[0]+')':''}`,'success');
};
function optText(){ return optFormatTicketsText(Hub._opt); }

/* ── TAB 4: SỔ LƯU & ĐỐI CHIẾU KẾT QUẢ (lưu cục bộ theo tài khoản) ── */
const Ledger={
  key(){
    const k='cvn_ledger_v1_'+storageAccountId();
    if(CVN.user.uid&&CVN.user.name) migrateLegacyUserStorage(k,'cvn_ledger_v1_'+CVN.user.name);
    return k;
  },
  bkey(){
    const k='cvn_budget_v1_'+storageAccountId();
    if(CVN.user.uid&&CVN.user.name) migrateLegacyUserStorage(k,'cvn_budget_v1_'+CVN.user.name);
    return k;
  },
  bkkey(){
    const k='cvn_ledger_bk_v1_'+storageAccountId();
    if(CVN.user.uid&&CVN.user.name) migrateLegacyUserStorage(k,'cvn_ledger_bk_v1_'+CVN.user.name);
    return k;
  },
  getLastBackupCount(){ try{ return parseInt(localStorage.getItem(this.bkkey()),10)||0; }catch{ return 0; } },
  markBackup(n){ try{ localStorage.setItem(this.bkkey(),String(Math.max(0,n||0))); }catch{} },
  _cacheKey:'', _cacheRaw:null, _cacheArr:null, _evalCache:new Map(),
  load(){
    try{
      const k=this.key(), raw=localStorage.getItem(k);
      if(!raw){ this._cacheKey=k; this._cacheRaw=raw; this._cacheArr=[]; return []; }
      if(k===this._cacheKey&&raw===this._cacheRaw&&Array.isArray(this._cacheArr)){
        return this._cacheArr.map(e=>({ ...e }));
      }
      const a=JSON.parse(raw);
      if(!Array.isArray(a)) return [];
      this._cacheKey=k; this._cacheRaw=raw; this._cacheArr=a;
      return a.map(e=>({ ...e }));
    }catch{ return []; }
  },
  save(a,source='ledger'){
    try{
      const k=this.key(), str=JSON.stringify(a);
      localStorage.setItem(k,str);
      this._cacheKey=k; this._cacheRaw=str; this._cacheArr=Array.isArray(a)?a.map(e=>({ ...e })):[];
      if(this._evalCache) this._evalCache.clear();
      if(typeof recalcLocalNotifications==='function') recalcLocalNotifications(source);
      return true;
    }catch{ Utils.toast('Không lưu được sổ lưu (bộ nhớ đầy hoặc bị chặn)','error'); return false; }
  },
  getBudget(){ try{ const v=parseInt(localStorage.getItem(this.bkey()),10); return Number.isFinite(v)&&v>0?v:0; }catch{ return 0; } },
  setBudget(v){ try{ if(v>0) localStorage.setItem(this.bkey(),String(v)); else localStorage.removeItem(this.bkey()); }catch{} },
  extractDate(s){ const m=String(s||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m?`${pad2(m[1])}/${pad2(m[2])}/${m[3]}`:''; },
  todayStr(){ return VNTime.dateStr(); },
  parseLines(text,type){
    const cfg=CVN.GAMES[type], lines=[], errors=[];
    let baoMeta=null;
    const rawStr=String(text||'').trim();
    const baoMatch=rawStr.match(/^(?:(?:535|645|655)\s*K\d+\s+)?(BC|BD|B)(\d{1,2})\s+S\s+(.+)$/i);
    if(baoMatch){
      const baoMode=baoMatch[1].toUpperCase()==='BD'?'spec':'main';
      const baoSize=parseInt(baoMatch[2],10);
      const rawBody=baoMatch[3].trim();
      let body=rawBody, right='';
      if(rawBody.includes('|')){
        const p=rawBody.split('|'); body=p[0]||''; right=p.slice(1).join(' ');
      } else if(rawBody.includes('-')){
        const idx=rawBody.lastIndexOf('-');
        body=rawBody.slice(0,idx); right=rawBody.slice(idx+1);
      }
      const mainNums=(body.match(/\d+/g)||[]).map(n=>parseInt(n,10));
      const rightNums=(right.match(/\d+/g)||[]).map(n=>parseInt(n,10));
      if(baoMode==='spec'){
        if(!cfg.specSeparate){ errors.push('Bao đặc biệt (BD) chỉ áp dụng cho 535'); return { lines:[], errors, baoMeta:null }; }
        if(baoSize<4||baoSize>cfg.specMax){ errors.push(`Bộ BD${baoSize} không hợp lệ (BD4–BD${cfg.specMax})`); return { lines:[], errors, baoMeta:null }; }
        if(!rightNums.length){ errors.push(`Bộ BD${baoSize} cần danh sách số ĐB sau dấu "-"`); return { lines:[], errors, baoMeta:null }; }
        if(rightNums.length!==baoSize){ errors.push(`Bộ BD${baoSize} cần đúng ${baoSize} số ĐB (đang có ${rightNums.length})`); return { lines:[], errors, baoMeta:null }; }
        if(new Set(rightNums).size!==rightNums.length){ errors.push(`Bộ BD${baoSize} có số ĐB trùng`); return { lines:[], errors, baoMeta:null }; }
        if(rightNums.some(n=>n<1||n>cfg.specMax)){ errors.push(`Số ĐB ngoài 01-${pad2(cfg.specMax)}`); return { lines:[], errors, baoMeta:null }; }
        if(mainNums.length!==cfg.size){ errors.push(`Bộ BD${baoSize} cần đúng ${cfg.size} số chính (đang có ${mainNums.length})`); return { lines:[], errors, baoMeta:null }; }
        if(new Set(mainNums).size!==mainNums.length){ errors.push(`Bộ BD${baoSize} có số chính trùng`); return { lines:[], errors, baoMeta:null }; }
        if(mainNums.some(n=>n<1||n>cfg.max)){ errors.push(`Bộ Bao có số ngoài 01-${pad2(cfg.max)}`); return { lines:[], errors, baoMeta:null }; }
        const sortedMain=[...mainNums].sort((a,b)=>a-b);
        const specList=[...new Set(rightNums)].sort((a,b)=>a-b).map(n=>pad2(n));
        specList.forEach(sp=>lines.push({ main:sortedMain.map(n=>pad2(n)), spec:sp }));
        baoMeta={ baoSize, baoMode:'spec', main:sortedMain.map(n=>pad2(n)), spec:null, specList };
        return { lines, errors, baoMeta };
      }
      let spec=null;
      if(cfg.specSeparate){
        if(rightNums.length) spec=rightNums[0];
        else if(mainNums.length===baoSize+1) spec=mainNums.pop();
      }
      const maxBao=cfg.specSeparate?9:11;
      if(baoSize<cfg.size+1||baoSize>maxBao){ errors.push(`Cỡ Bao không hợp lệ (${cfg.specSeparate?'BC':'B'}${cfg.size+1}–${cfg.specSeparate?'BC':'B'}${maxBao})`); return { lines:[], errors, baoMeta:null }; }
      if(mainNums.length!==baoSize){ errors.push(`Bộ Bao ${baoSize} cần đúng ${baoSize} số chính`); return { lines:[], errors, baoMeta:null }; }
      if(new Set(mainNums).size!==mainNums.length){ errors.push(`Bộ Bao ${baoSize} có số trùng`); return { lines:[], errors, baoMeta:null }; }
      if(mainNums.some(n=>n<1||n>cfg.max)){ errors.push(`Bộ Bao có số ngoài 01-${pad2(cfg.max)}`); return { lines:[], errors, baoMeta:null }; }
      if(cfg.specSeparate&&(!Number.isInteger(spec)||spec<1||spec>cfg.specMax)){ errors.push(`Bộ Bao Lotto cần đúng 1 số ĐB (01-${pad2(cfg.specMax)})`); return { lines:[], errors, baoMeta:null }; }
      const sortedMain=[...mainNums].sort((a,b)=>a-b);
      const specStr=spec!==null?pad2(spec):null;
      const combos=expandCombinations(sortedMain,cfg.size);
      combos.forEach(c=>lines.push({ main:c.map(n=>pad2(n)), spec:specStr }));
      baoMeta={ baoSize, baoMode:'main', main:sortedMain.map(n=>pad2(n)), spec:specStr };
      return { lines, errors, baoMeta };
    }
    const chunks=rawStr.replace(/\b(535|645|655)\s*K\d+/gi,'\n').split(/\n|(?:^|\s)S\s+(?=\d)/i);
    chunks.forEach(raw=>{
      const line=raw.trim(); if(!line) return;
      let left=line, right='';
      if(line.includes('|')){
        const p=line.split('|'); left=p[0]||''; right=p.slice(1).join(' ');
      } else if(cfg.specSeparate&&/-(\d{1,2})\s*$/.test(line)){
        const idx=line.lastIndexOf('-');
        const candLeft=line.slice(0,idx), candRight=line.slice(idx+1);
        const candNums=(candLeft.match(/\d+/g)||[]);
        if(candNums.length>=cfg.size){ left=candLeft; right=candRight; }
      }
      left=left.replace(/-/g,' ');
      let mainNums=(left.match(/\d+/g)||[]).map(n=>parseInt(n,10)), spec=null;
      if(cfg.specSeparate){
        if(right){ const sp=right.match(/\d+/); if(sp) spec=parseInt(sp[0],10); }
        else if(mainNums.length===cfg.size+1){ spec=mainNums.pop(); }
      }
      if(mainNums.length!==cfg.size){ errors.push(`Dòng "${line}" cần đúng ${cfg.size} số`); return; }
      if(new Set(mainNums).size!==mainNums.length){ errors.push(`Dòng "${line}" có số trùng`); return; }
      if(mainNums.some(n=>n<1||n>cfg.max)){ errors.push(`Dòng "${line}" có số ngoài 01-${pad2(cfg.max)}`); return; }
      if(spec!==null&&(spec<1||spec>cfg.specMax)){ errors.push(`Dòng "${line}" có số ĐB ngoài 01-${pad2(cfg.specMax)}`); return; }
      lines.push({ main:mainNums.sort((a,b)=>a-b).map(n=>pad2(n)), spec:spec!==null?pad2(spec):null });
    });
    return { lines, errors, baoMeta:null };
  },
  monthSpent(entries){
    const vp=VNTime.parts(), mm=vp.month, yy=vp.year;
    return entries.reduce((sum,e)=>{
      let monthMatch=false;
      if(Number.isFinite(e.created)){ const ep=VNTime.parts(new Date(e.created)); monthMatch=ep.year===yy&&ep.month===mm; }
      else { const p=(this.extractDate(e.date)||e.date||'').split('/'); monthMatch=parseInt(p[1],10)===mm&&parseInt(p[2],10)===yy; }
      return sum+(monthMatch?(Number(e.cost)||10000)*(e.lines?.length||0):0);
    },0);
  },
  todayStats(entries){
    const today=this.todayStr();
    const purchased=(entries||[]).filter(e=>{
      if(Number.isFinite(e.created)) return VNTime.dateStr(new Date(e.created))===today;
      return (this.extractDate(e.date)||e.date)===today;
    });
    const winners=(entries||[]).filter(e=>(this.extractDate(e.date)||e.date)===today&&(
      (e.prize||0)>0
      || (e.resultCheck?.hasWin===true)
      || (e.resultCheck?.lineHits||[]).some(h=>h.main>=3||h.bonus)
    ));
    return { purchased:purchased.length, winners:winners.length };
  }
};
const _ledgerSlotCache=new Map();
function ledgerFilterRowsBySlot(rows,entry){
  const gameKey=entry?.game||'lotto';
  const entryDate=Ledger.extractDate(entry?.date)||String(entry?.date||'').trim();
  const slot=(gameKey==='lotto'&&(entry?.slot==='13h'||entry?.slot==='21h'))?entry.slot:'';
  const useOnlineCache=(rows&&rows===CVN.online?.[gameKey]);
  const cKey=useOnlineCache?`${CVN._dataVer||1}|${gameKey}|${entryDate}|${slot}`:'';
  if(useOnlineCache&&_ledgerSlotCache.has(cKey)) return _ledgerSlotCache.get(cKey);
  const res=getDrawsForDate(gameKey,entryDate,slot,rows||[]);
  if(useOnlineCache){
    if(_ledgerSlotCache.size>=300) _ledgerSlotCache.clear();
    _ledgerSlotCache.set(cKey,res);
  }
  return res;
}
function estimateLineFixedPrize(game,mainHits,bonus,costPerLine){
  const mult=Math.max(1,Math.round((Number(costPerLine)||10000)/10000));
  if(game==='lotto'){
    if(mainHits===5&&bonus) return { label:'Độc đắc (biến động)', fixedAmount:0, isJackpot:true };
    if(mainHits===5) return { label:'Giải Nhất', fixedAmount:10000000*mult, isJackpot:false };
    if(mainHits===4&&bonus) return { label:'Giải Nhì', fixedAmount:5000000*mult, isJackpot:false };
    if(mainHits===4) return { label:'Giải Ba', fixedAmount:500000*mult, isJackpot:false };
    if(mainHits===3&&bonus) return { label:'Giải Tư', fixedAmount:100000*mult, isJackpot:false };
    if(mainHits===3) return { label:'Giải Năm', fixedAmount:30000*mult, isJackpot:false };
    if(bonus) return { label:'Giải KK', fixedAmount:10000*mult, isJackpot:false };
    return null;
  }
  if(game==='mega'){
    if(mainHits===6) return { label:'Jackpot (biến động)', fixedAmount:0, isJackpot:true };
    if(mainHits===5) return { label:'Giải Nhất', fixedAmount:10000000*mult, isJackpot:false };
    if(mainHits===4) return { label:'Giải Nhì', fixedAmount:300000*mult, isJackpot:false };
    if(mainHits===3) return { label:'Giải Ba', fixedAmount:30000*mult, isJackpot:false };
    return null;
  }
  if(game==='power'){
    if(mainHits===6) return { label:'Jackpot 1 (biến động)', fixedAmount:0, isJackpot:true };
    if(mainHits===5&&bonus) return { label:'Jackpot 2 (biến động)', fixedAmount:0, isJackpot:true };
    if(mainHits===5) return { label:'Giải Nhất', fixedAmount:40000000*mult, isJackpot:false };
    if(mainHits===4) return { label:'Giải Nhì', fixedAmount:500000*mult, isJackpot:false };
    if(mainHits===3) return { label:'Giải Ba', fixedAmount:50000*mult, isJackpot:false };
    return null;
  }
  return null;
}
function ledgerDrawSignature(row){
  if(!row||!Array.isArray(row.main)) return '';
  const main=row.main.map(n=>pad2(parseInt(n,10))).sort((a,b)=>parseInt(a,10)-parseInt(b,10));
  return `${String(row.date||'').trim()}:${main.join(',')}:${row.spec?pad2(parseInt(row.spec,10)):''}`;
}
function ledgerHits(entry,row){
  const cfg=CVN.GAMES[entry.game]||CVN.GAMES.lotto, meta=getRowMeta(row), draw=meta.mainSet;
  const rowSpec=Number.isFinite(meta.specInt)?pad2(meta.specInt):'';
  return (entry.lines||[]).map(line=>({
    main:(line.main||[]).filter(n=>draw.has(pad2(parseInt(n,10)))).length,
    bonus:cfg.specSeparate?!!(line.spec&&rowSpec&&pad2(parseInt(line.spec,10))===rowSpec):(entry.game==='power'&&!!rowSpec&&(line.main||[]).some(n=>pad2(parseInt(n,10))===rowSpec))
  }));
}
function appendJournalRecordBlock(block){
  if(!block||!CVN.db||!CVN.user.uid||!CVN.sessionKey) return;
  CVN.db.ref(`login_history/${CVN.sessionKey}/snapshot`).transaction(current=>upsertJournalText(current,block)).then(res=>{
    if(res?.committed&&res.snapshot) CVN.cachedLogSnapshot=res.snapshot.val()||'';
    if(typeof recalcLocalNotifications==='function') recalcLocalNotifications('journal');
  }).catch?.(err=>console.warn('Journal block append failed:',err));
}
function reconcileLedgerResults(next,previous={},opts={}){
  const entries=Ledger.load(); if(!entries.length) return;
  const immediate=!!opts.immediate;
  let changed=false; const notices=[];
  for(const entry of entries){
    const matchedRows=ledgerFilterRowsBySlot(next[entry.game],entry);
    if(!matchedRows.length) continue;
    const signature=matchedRows.map(ledgerDrawSignature).join('||');
    if(entry.resultCheck?.signature===signature) continue;
    const oldRows=ledgerFilterRowsBySlot((previous||{})[entry.game],entry);
    const oldSignature=oldRows.map(ledgerDrawSignature).join('||');
    const wasInitialized=immediate||((previous||{})[entry.game]||[]).length>0;
    const isNewDraw=wasInitialized&&oldSignature!==signature;
    const allHits=matchedRows.map(r=>ledgerHits(entry,r));
    const bestHits=(entry.lines||[]).map((_,li)=>{
      let best=allHits[0][li]||{ main:0, bonus:false };
      for(let di=1;di<allHits.length;di++){
        const cur=allHits[di][li];
        if(cur&&(cur.main>best.main||(cur.main===best.main&&cur.bonus&&!best.bonus))) best=cur;
      }
      return best;
    });
    let estimatedFixedSum=0, jackpotCount=0;
    bestHits.forEach(h=>{
      const prize=estimateLineFixedPrize(entry.game,h.main,h.bonus,entry.cost||10000);
      if(prize?.isJackpot) jackpotCount++;
      else if(prize?.fixedAmount>0) estimatedFixedSum+=prize.fixedAmount;
    });
    entry.resultCheck={ signature, checkedAt:Date.now(), drawCount:matchedRows.length, lineHits:bestHits,
      estimatedFixedSum, jackpotCount, hasWin:(estimatedFixedSum>0||jackpotCount>0) };
    changed=true;
    if(isNewDraw){
      const winners=bestHits.map((h,i)=>({ ...h,index:i+1 })).filter(h=>h.main>=3||h.bonus);
      notices.push(`${CVN.GAMES[entry.game]?.name||entry.game} ${entry.date}${entry.slot?' '+entry.slot:''}${matchedRows.length>1?` (${matchedRows.length} kỳ)`:''}: ${winners.length?`trùng ${winners.map(h=>`dãy ${h.index} (${h.main} số${h.bonus?'+ĐB/Power':''})`).join(', ')}`:'chưa có dãy trùng giải'}`);
      if(winners.length){
        const winMessage=`${CVN.GAMES[entry.game]?.name||entry.game} ${entry.date}${entry.slot?' '+entry.slot:''}: ${winners.map(h=>`dãy ${h.index} (${h.main} số${h.bonus?'+ĐB/Power':''})`).join(', ')}`;
        addNotification('win','Kết quả trúng',winMessage,{game:entry.game,date:entry.date,slot:entry.slot,dedupKey:`win_${entry.id}_${signature}`});
        const winBlock=`[Kết quả trúng - Lúc ${VNTime.timeStr()}] (Đài: ${entry.game.toUpperCase()} | Ngày kỳ: ${entry.date}${entry.slot?' | Khung giờ: '+entry.slot:''})\n   + ${winMessage}`;
        appendJournalRecordBlock(winBlock);
      }
    }
  }
  if(changed){
    Ledger.save(entries,'reconcile');
    if(typeof recalcLocalNotifications!=='function'&&typeof refreshDrawLamp==='function') refreshDrawLamp();
  }
  if(notices.length) Utils.toast(`Đã đối chiếu sổ lưu theo kết quả mới:\n${notices.join('\n')}`,'info',8000);
  if(changed&&document.getElementById('ledgerList')) renderLedgerList();
}
function validateBackup(data){
  if(!data||data.format!=='cvn-full-backup'||(data.version!==1&&data.version!==2)) throw new Error('Không đúng file sao lưu CVN');
  const weights=normalizeImportedWeights(data.weights), games=['lotto','mega','power'];
  if(!data.tabStates||!data.ledger||!Array.isArray(data.ledger.entries)||!Number.isFinite(Number(data.ledger.budget))) throw new Error('Thiếu dữ liệu cài đặt hoặc sổ lưu');
  const tabStates={};
  for(const game of games){
    const src=data.tabStates[game];
    if(!src||!Array.isArray(src.mainLock)||!Array.isArray(src.rangeLock)||!Array.isArray(src.boundLock)) throw new Error(`Dữ liệu khoá ${game} không hợp lệ`);
    const lines=String(Utils.clamp(parseInt(src.lines||'6',10)||6,1,6));
    const activeLines=Utils.clamp(parseInt(src.activeLines||lines||'6',10)||6,1,6);
    tabStates[game]={ ...CVN.tabStates[game], ...src, lines, activeLines, mainLock:src.mainLock.map(String), rangeLock:src.rangeLock.map(String), boundLock:src.boundLock.map(String), preds:Array.isArray(src.preds)?src.preds:[] };
  }
  const cleanEntries=[];
  for(const e of data.ledger.entries){
    const extDate=e?Ledger.extractDate(e.date):'';
    if(!e||!games.includes(e.game)||!extDate||!Array.isArray(e.lines)||!e.lines.length) throw new Error('Có bộ số không hợp lệ trong file sao lưu');
    const cfg=CVN.GAMES[e.game];
    const cleanLines=e.lines.map(l=>{
      if(!l||!Array.isArray(l.main)) throw new Error('Có dòng số không hợp lệ trong file sao lưu');
      const main=normalizeMainNumbers(l.main,cfg.max,cfg.size);
      if(main.length!==cfg.size) throw new Error('Có dòng số sai kích thước trong file sao lưu');
      const spec=(cfg.specSeparate&&l.spec!==undefined&&l.spec!==null&&l.spec!=='')?normalizeSpecNumber(l.spec,cfg.specMax):null;
      return { main, spec };
    });
    const normSlot=e.game==='lotto'?(String(e.slot||'').includes('13')?'13h':(String(e.slot||'').includes('21')?'21h':'')):'';
    const drawTime=e.game==='lotto'?(normSlot==='13h'?'13h00':(normSlot==='21h'?'21h00':VNTime.normalizeSlotForGame('lotto',e.drawTime||e.slot))):'18h15';
    const costNum=Math.max(0,Math.floor(Number(e.cost)||10000));
    const prizeNum=Math.max(0,Math.floor(Number(e.prize)||0));
    const cleanId=typeof e.id==='string'&&e.id.trim()?e.id.trim().slice(0,48):(Date.now().toString(36)+Math.random().toString(36).slice(2,6));
    let cleanBao=null;
    if(e.baoMeta&&typeof e.baoMeta==='object'&&Array.isArray(e.baoMeta.main)){
      const bmMain=normalizeMainNumbers(e.baoMeta.main,cfg.max);
      const isSpecBao=e.baoMeta.baoMode==='spec'&&cfg.specSeparate&&Array.isArray(e.baoMeta.specList);
      if(isSpecBao&&bmMain.length===cfg.size){
        const bmSpecs=[...new Set(e.baoMeta.specList.map(n=>normalizeSpecNumber(n,cfg.specMax)).filter(Boolean))].sort((a,b)=>a-b);
        if(bmSpecs.length>=4){
          cleanBao={ baoMode:'spec', baoSize:Math.min(cfg.specMax,bmSpecs.length), main:bmMain.map(n=>pad2(n)), spec:null, specList:bmSpecs.map(n=>pad2(n)) };
        }
      } else if(bmMain.length>=cfg.size){
        cleanBao={
          baoMode:'main',
          baoSize:Math.max(cfg.size+1,Math.min(cfg.specSeparate?9:11,parseInt(e.baoMeta.baoSize,10)||bmMain.length)),
          main:bmMain.map(n=>pad2(n)),
          spec:(cfg.specSeparate&&e.baoMeta.spec)?pad2(normalizeSpecNumber(e.baoMeta.spec,cfg.specMax)||1):null
        };
      }
    }
    cleanEntries.push({
      id:cleanId,
      game:e.game,
      slot:normSlot,
      drawTime,
      date:extDate,
      cost:Number.isFinite(costNum)?costNum:10000,
      lines:cleanLines,
      prize:Number.isFinite(prizeNum)?prizeNum:0,
      note:String(e.note||'').slice(0,120),
      baoMeta:cleanBao,
      created:Number(e.created)||Date.now()
    });
  }
  const customPresets={};
  if(data.customPresets&&typeof data.customPresets==='object'){
    Object.entries(data.customPresets).forEach(([k,v])=>{ try{ customPresets[String(k).slice(0,36)]=normalizeImportedWeights(v); }catch{} });
  }
  return { weights,tabStates,entries:cleanEntries,budget:Math.max(0,Math.floor(Number(data.ledger.budget))),customPresets,embedUrls:data.embedUrls||null,uiPrefs:data.uiPrefs||null,composeMeta:data.composeMeta||null };
}
const _vnd=n=>Odds.fmt(Math.round(n))+'đ';
function buildLedgerSlotOptionsHtml(gameKey,selectedSlot=''){
  if(gameKey==='lotto'){
    const s=String(selectedSlot||'').includes('13h')?'13h':(String(selectedSlot||'').includes('21h')?'21h':'');
    return `<option value="" ${s===''?'selected':''}>Chọn ca Lotto</option><option value="13h" ${s==='13h'?'selected':''}>Ca 13h00</option><option value="21h" ${s==='21h'?'selected':''}>Ca 21h00</option>`;
  }
  return `<option value="18h15" selected>18h15</option>`;
}
function syncLedgerGameInputs(gameKey,syncDateFromMeta=false){
  const sl=document.getElementById('lgSlot');
  if(sl){
    const isL=gameKey==='lotto';
    const def=VNTime.defaultDrawMeta(gameKey);
    const saved=CVN.composeMeta?.[gameKey];
    const targetSlot=saved?.slot||def.slot;
    sl.innerHTML=buildLedgerSlotOptionsHtml(gameKey,isL?targetSlot:'18h15');
    sl.disabled=!isL;
  }
  if(syncDateFromMeta){
    const dt=document.getElementById('lgDate');
    if(dt){
      const saved=CVN.composeMeta?.[gameKey]||VNTime.defaultDrawMeta(gameKey);
      dt.value=saved.date||VNTime.defaultDrawMeta(gameKey).date;
    }
  }
}
function renderLedgerTab(){
  const pre=Hub._prefill, cur=pre?pre.game:Hub.game, budget=Ledger.getBudget();
  const def=VNTime.defaultDrawMeta(cur), saved=CVN.composeMeta?.[cur];
  const initDate=pre?.date||saved?.date||def.date;
  const initSlot=pre?.slot||(cur==='lotto'?(saved?.slot?.includes('13h')?'13h':(saved?.slot?.includes('21h')?'21h':(def.slot.includes('13h')?'13h':'21h'))):'18h15');
  Hub._pendingBaoMeta=pre?.baoMeta||null;
  Hub._ledgerSource=pre?.source||'';
  Hub._ledgerSourceSig=pre?.sourceChunkSig||'';
  const baoPreTag=Hub._pendingBaoMeta?(()=>{
    const bm=Hub._pendingBaoMeta, cfgB=CVN.GAMES[cur]||CVN.GAMES.lotto;
    const tag=bm.baoMode==='spec'?`BD${bm.baoSize}`:`${cfgB.specSeparate?'BC':'B'}${bm.baoSize}`;
    const right=bm.baoMode==='spec'?`-${(bm.specList||[]).join(' ')}`:(cfgB.specSeparate&&bm.spec?`-${bm.spec}`:'');
    return `<div class="tl-note" style="border-color:var(--glow);margin:0 0 6px;padding:5px 8px">🎯 Đang nạp <b>${tag}</b> (${bm.baoMode==='spec'?'Bao số ĐB':'Bao chính'}): <span style="color:var(--glow);font-family:var(--font-mono)">${bm.main.join(' ')}${right}</span> — bấm <b>💾 LƯU SỔ</b> để ghi nhận.</div>`;
  })():'';
  document.getElementById('hubPane').innerHTML=`
    <div class="tl-note" style="border-color:var(--orange)">⚠️ Dữ liệu chỉ phục vụ theo dõi thống kê cá nhân. Hãy đặt giới hạn hợp lý mỗi tháng. Sổ lưu dữ liệu <b>trong trình duyệt này</b> theo UID tài khoản, tự đồng bộ thông báo &amp; nhật ký khi cần.</div>
    <div class="tl-sec">Ngân sách</div>
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;flex-wrap:wrap">
      <span style="font-size:.7rem;color:var(--muted);font-weight:700">Giới hạn chi/tháng (đ):</span>
      <input id="lgBudget" class="tl-input" style="width:110px" inputmode="numeric" value="${budget||''}" placeholder="VD: 200000">
      <button class="btn-export-premium" data-action="ledger-save-budget" style="height:22px;padding:0 8px;font-size:.62rem">LƯU</button>
    </div>
    <div class="tl-sec">Ghi nhận bộ số</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-bottom:6px">
      <label class="tl-lbl">Đài<select id="lgGame" class="tl-input"><option value="lotto" ${cur==='lotto'?'selected':''}>Lotto 5/35</option><option value="mega" ${cur==='mega'?'selected':''}>Mega 6/45</option><option value="power" ${cur==='power'?'selected':''}>Power 6/55</option></select></label>
      <label class="tl-lbl">Khung giờ quay<select id="lgSlot" class="tl-input" title="Chọn đúng ca quay để đối chiếu kết quả" ${cur!=='lotto'?'disabled':''}>${buildLedgerSlotOptionsHtml(cur,initSlot)}</select></label>
      <label class="tl-lbl">Ngày kỳ quay (dd/mm/yyyy)<input id="lgDate" class="tl-input" value="${escapeAttr(initDate)}"></label>
      <label class="tl-lbl">Mệnh giá tham chiếu (đ)<input id="lgCost" class="tl-input" inputmode="numeric" value="10000"></label>
    </div>
    ${baoPreTag}
    <label class="tl-lbl">Các dãy số (mỗi dòng 1 dãy; hỗ trợ dán mẫu chuẩn Bộ Đơn hoặc Bộ Bao như "645 K1 B7 S ...", "535 K1 BC7 S ...-08", "535 K1 BD4 S ...-02 05 09 12")
      <textarea id="lgLines" class="tl-input" style="height:70px;resize:vertical;font-family:var(--font-mono)" placeholder="05 12 24 31 35 | 07&#10;hoặc: 645 K1 B7 S 02 09 15 22 31 38 44">${pre?escapeHtml(pre.text):''}</textarea></label>
    <label class="tl-lbl" style="margin-top:4px">Ghi chú<input id="lgNote" class="tl-input" placeholder="Không bắt buộc" value="${escapeAttr(pre?.note||'')}"></label>
    <div style="display:flex;gap:6px;margin:6px 0 8px;flex-wrap:wrap">
      <button class="btn-export-premium" data-action="ledger-save" style="height:24px;padding:0 10px;font-size:.65rem;border-color:var(--green);color:var(--green)">💾 LƯU SỔ</button>
      <button class="btn-export-premium" data-action="ledger-fill-preds" style="height:24px;padding:0 10px;font-size:.65rem">⬇ Lấy từ dãy đã phân tích</button>
      <button class="btn-export-premium" data-action="ledger-export-csv" style="height:24px;padding:0 10px;font-size:.65rem;border-color:var(--green);color:var(--green)">📊 Xuất CSV</button>
      <button class="btn-export-premium" data-action="ledger-export" style="height:24px;padding:0 10px;font-size:.65rem;border-color:var(--yellow);color:var(--yellow)">📤 Xuất JSON</button>
      <button class="btn-export-premium" data-action="backup-all" style="height:24px;padding:0 10px;font-size:.65rem;border-color:var(--glow);color:var(--glow)">🗄️ Sao lưu toàn bộ</button>
      <button class="btn-export-premium" data-action="restore-all" style="height:24px;padding:0 10px;font-size:.65rem">📥 Khôi phục</button>
    </div>
    <div id="ledgerList"></div>`;
  Hub._prefill=null; renderLedgerList();
  if(typeof recalcLocalNotifications==='function') recalcLocalNotifications('ledger-open');
}
Actions['ledger-save-budget']=function(){
  const v=parseInt((document.getElementById('lgBudget').value||'').replace(/\D/g,''),10)||0;
  Ledger.setBudget(v); Utils.toast(v?`Đã đặt giới hạn ${_vnd(v)}/tháng`:'Đã bỏ giới hạn ngân sách','success'); renderLedgerList();
};
Actions['ledger-fill-preds']=function(){
  const gameKey=CVN.currentType, cfg=CVN.GAMES[gameKey], valid=CVN.predictions.filter(p=>p&&p.main);
  if(!valid.length){ Utils.toast('Chưa có dãy nào ở đài đang chọn — bấm "Tạo bộ số" trước','warning'); return; }
  Hub._pendingBaoMeta=null; Hub._ledgerSource=''; Hub._ledgerSourceSig='';
  const lg=document.getElementById('lgGame');
  if(lg) lg.value=gameKey;
  syncLedgerGameInputs(gameKey,true);
  document.getElementById('lgLines').value=valid.map(p=>(cfg.specSeparate&&p.spec)?`${p.main.map(n=>pad2(n)).join(' ')} | ${pad2(p.spec)}`:p.main.map(n=>pad2(n)).join(' ')).join('\n');
  const noteEl=document.getElementById('lgNote');
  if(noteEl&&!noteEl.value.trim()) noteEl.value='Từ dàn phân tích';
};
Actions['ledger-save']=function(){
  const type=document.getElementById('lgGame').value, date=Ledger.extractDate(document.getElementById('lgDate').value);
  const slot=type==='lotto'?(document.getElementById('lgSlot')?.value||''):'';
  if(type==='lotto'&&(slot!=='13h'&&slot!=='21h')){
    Utils.toast('Lotto bắt buộc chọn ca 13h00 hoặc 21h00','warning',4000);
    return;
  }
  const drawTime=(type==='lotto'?(slot==='13h'?'13h00':'21h00'):'18h15');
  const cost=parseInt((document.getElementById('lgCost').value||'').replace(/\D/g,''),10)||10000;
  if(!date){ Utils.toast('Nhập ngày kỳ quay dạng dd/mm/yyyy','warning'); return; }
  const weekday=VNTime.weekdayFromDisplay(date);
  if(type==='mega'&&!(CVN.DRAW_SCHEDULE.mega.days||[0,3,5]).includes(weekday)){
    Utils.toast('Mega 6/45 chỉ quay thứ 4, thứ 6 và Chủ nhật','warning',5000);
    return;
  }
  if(type==='power'&&!(CVN.DRAW_SCHEDULE.power.days||[2,4,6]).includes(weekday)){
    Utils.toast('Power 6/55 chỉ quay thứ 3, thứ 5 và thứ 7','warning',5000);
    return;
  }
  const cfg=CVN.GAMES[type];
  const { lines, errors, baoMeta }=Ledger.parseLines(document.getElementById('lgLines').value,type);
  if(errors.length){ Utils.toast(errors[0],'error',5000); return; }
  if(!lines.length){ Utils.toast('Chưa có dãy số hợp lệ','warning'); return; }
  let finalBaoMeta=baoMeta;
  if(!finalBaoMeta&&Hub._pendingBaoMeta){
    const bm=Hub._pendingBaoMeta;
    const expect=bm.baoMode==='spec'?(parseInt(bm.baoSize,10)||(bm.specList||[]).length):combCountSmall(bm.baoSize,cfg.size);
    if(lines.length===expect) finalBaoMeta=bm;
  }
  const noteVal=document.getElementById('lgNote').value.trim().slice(0,120)||(finalBaoMeta?`Bao ${finalBaoMeta.baoSize} quy đổi (${lines.length} bộ đơn)`:'');
  const all=Ledger.load();
  const newEntry={ id:Date.now().toString(36)+Math.random().toString(36).slice(2,6), game:type, slot, drawTime, date, cost, lines, prize:0, note:noteVal, baoMeta:finalBaoMeta||null, created:Date.now() };
  all.unshift(newEntry);
  if(!Ledger.save(all,'ledger-save')) return;
  const fromHistory=(Hub._ledgerSource==='history');
  const srcSig=Hub._ledgerSourceSig||'';
  Hub._pendingBaoMeta=null; Hub._ledgerSource=''; Hub._ledgerSourceSig='';
  if(CVN.composeMeta) CVN.composeMeta[type]={ iso:VNTime.displayToIso(date), date, slot:drawTime };
  addNotification('purchase','Đã ghi nhận bộ số',`${type.toUpperCase()} · ${date}${slot?' · '+slot:' · '+drawTime} · ${lines.length} dãy`,{game:type,date,slot,drawTime,lines:lines.length});
  const slotNorm=type==='lotto'?(String(drawTime).includes('13h')?'13h':'21h'):'18h15';
  const rowsSig=lines.map(l=>`${(l.main||[]).map(x=>pad2(x)).join(',')}:${l.spec?pad2(l.spec):''}`).sort().join(';');
  const baoSig=finalBaoMeta?`${finalBaoMeta.baoMode==='spec'?'BD':'B'}${finalBaoMeta.baoSize}:${finalBaoMeta.main.join(',')}:${finalBaoMeta.baoMode==='spec'?(finalBaoMeta.specList||[]).join(','):(finalBaoMeta.spec||'')}`:'';
  const newSigFull=`${type}|${date}|${slotNorm}|${baoSig}|${rowsSig}`;
  const newSigNoBao=`${type}|${date}|${slotNorm}||${rowsSig}`;
  const existingChunks=String(CVN.cachedLogSnapshot||'').split(/\n\n(?=\[(?:Lần|Kết quả|Sổ vé|Sổ lưu))/g).filter(b=>b.trim()).map(parseJournalChunk);
  const alreadyInJournal=fromHistory||existingChunks.some(ch=>{
    if(!ch||ch.kind==='win'||!ch.rows.length) return false;
    const chFull=canonicalJournalSig(ch);
    if(srcSig&&chFull===srcSig) return true;
    const chRows=ch.rows.map(r=>`${r.main.join(',')}:${r.spec||''}`).sort().join(';');
    const chSlot=ch.gameKey==='lotto'?(String(ch.slot||'').includes('13h')?'13h':'21h'):'18h15';
    const chNoBao=`${ch.gameKey}|${ch.date}|${chSlot}||${chRows}`;
    return chFull===newSigFull||chNoBao===newSigNoBao;
  });
  if(!alreadyInJournal){
    const logLines=lines.map((l,i)=>`   + Tuyến ${Math.floor(i/6)+1}-${String.fromCharCode(65+(i%6))}: [ ${l.main.join(' ')}${cfg.specSeparate&&l.spec?' | '+l.spec:''} ]`);
    const baoTag=finalBaoMeta?(finalBaoMeta.baoMode==='spec'?'BD':'B')+finalBaoMeta.baoSize:'';
    const baoRight=finalBaoMeta?(finalBaoMeta.baoMode==='spec'?` - ${(finalBaoMeta.specList||[]).join(' ')}`:(cfg.specSeparate&&finalBaoMeta.spec?`-${finalBaoMeta.spec}`:'')):'';
    const baoLine=finalBaoMeta?`\n[${baoTag}: ${finalBaoMeta.main.join(' ')}${baoRight}]`:'';
    appendJournalRecordBlock(`[Sổ lưu - Lúc ${VNTime.timeStr()} · Đã ghi ${lines.length} dãy] (Đài: ${type.toUpperCase()} | Ngày kỳ: ${date} | Khung giờ: ${drawTime}${noteVal?' | '+noteVal:''})${baoLine}\n${logLines.join('\n')}`);
  }
  reconcileLedgerResults(CVN.online,{},{ immediate:true });
  if(typeof recalcLocalNotifications==='function') recalcLocalNotifications('ledger-save'); else refreshDrawLamp();
  document.getElementById('lgLines').value=''; document.getElementById('lgNote').value='';
  Utils.toast(`Đã lưu ${lines.length} dãy vào Sổ lưu`,'success');
  const b=Ledger.getBudget(); if(b>0&&Ledger.monthSpent(all)>b) Utils.toast(`Tổng định mức tháng này ${_vnd(Ledger.monthSpent(all))} đã VƯỢT giới hạn ${_vnd(b)}`,'warning',6000);
  renderLedgerList();
  if(document.getElementById('composeModal')?.style.display==='flex'&&!CVN._rebuyMeta&&Array.isArray(CVN.historyChunks)){
    renderHistoryPage(CVN.historyPage||1);
  }
};
Actions['ledger-fill-prize']=function(el){
  const id=el.dataset.id, amt=parseInt(el.dataset.amount,10)||0;
  if(!id||amt<=0) return;
  const all=Ledger.load(), it=all.find(x=>x.id===id); if(!it) return;
  it.prize=amt; Ledger.save(all,'ledger-prize'); renderLedgerList();
  Utils.toast(`Đã điền ước tính ${_vnd(amt)}`,'success',2000);
};
Actions['ledger-del']=function(el){
  if(!confirm('Xoá bộ số này khỏi sổ lưu?')) return;
  Ledger.save(Ledger.load().filter(e=>e.id!==el.dataset.id),'ledger-delete'); renderLedgerList();
};
Actions['ledger-export']=function(){
  const all=Ledger.load(); if(!all.length){ Utils.toast('Sổ lưu trống','warning'); return; }
  Ledger.markBackup(all.length);
  Utils.downloadTextFile(`so_luu_${VNTime.isoStr()}.json`,JSON.stringify(all,null,2)); Utils.toast('Đã xuất sổ lưu JSON','success'); renderLedgerList();
};
Actions['ledger-export-csv']=function(){
  const all=Ledger.load(); if(!all.length){ Utils.toast('Sổ lưu trống','warning'); return; }
  const q=s=>Utils.csvCell(s);
  const hdr=['Ngày','Giờ quay','Ca quay','Đài','Số dãy','Các bộ số','Tổng định mức (VND)','Giá trị tham chiếu (VND)','Ghi chú'].map(q).join(',');
  const rows=all.map(e=>{
    const gName=CVN.GAMES[e.game]?.name||e.game;
    const nums=(e.lines||[]).map(l=>`${(l.main||[]).join(' ')}${l.spec?' | '+l.spec:''}`).join(' ; ');
    const drawTime=e.drawTime||(e.slot==='13h'||e.slot==='21h'?e.slot:(e.game==='mega'||e.game==='power'?'18h15':''));
    return [e.date,drawTime||'-',e.slot||'-',gName,(e.lines||[]).length,nums,(e.cost||0)*(e.lines||[]).length,e.prize||0,e.note||''].map(q).join(',');
  });
  Utils.downloadTextFile(`so_luu_${VNTime.isoStr()}.csv`,'\uFEFF'+[hdr,...rows].join('\n'),'text/csv;charset=utf-8');
  Utils.toast(`Đã xuất ${all.length} bộ số ra file CSV`,'success');
};
Actions['backup-all']=function(){
  saveTabState();
  const entries=Ledger.load();
  const backup={
    format:'cvn-full-backup',
    version:2,
    exportedAt:new Date().toISOString(),
    weights:CVN.weights,
    customPresets:loadCustomPresets(),
    embedUrls:typeof loadEmbedUrls==='function'?loadEmbedUrls():null,
    uiPrefs:typeof collectUiPrefs==='function'?collectUiPrefs():null,
    composeMeta:CVN.composeMeta,
    tabStates:CVN.tabStates,
    feasible:CVN.feasible,
    ledger:{ entries,budget:Ledger.getBudget() }
  };
  Ledger.markBackup(entries.length);
  Utils.downloadTextFile(`cvn_sao_luu_${VNTime.isoStr()}.json`,JSON.stringify(backup,null,2));
  logAdminAction('backup_exported','cvn_full_backup.json',`version=2; entries=${entries.length}`);
  Utils.toast('Đã xuất bản sao đầy đủ (cài đặt, preset, giao diện, khoá & sổ lưu)','success');
  if(document.getElementById('ledgerList')) renderLedgerList();
};
Actions['restore-all']=function(){
  const input=document.createElement('input'); input.type='file'; input.accept='.json,application/json';
  input.onchange=async e=>{
    const file=e.target.files[0]; if(!file) return;
    try{
      const data=JSON.parse(await file.text()), restored=validateBackup(data);
      if(!confirm(`Khôi phục [${file.name}] sẽ thay cài đặt, preset, giao diện, khoá, bộ lọc, sổ lưu và ngân sách của tài khoản hiện tại. Tiếp tục?`)) return;
      const keys=[WEIGHTS_KEY,Ledger.key(),Ledger.bkey(),CUSTOM_PRESETS_KEY,EMBED_URLS_KEY,UI_PREFS_KEY], before=keys.map(k=>localStorage.getItem(k));
      try{
        localStorage.setItem(WEIGHTS_KEY,JSON.stringify(restored.weights));
        localStorage.setItem(Ledger.key(),JSON.stringify(restored.entries));
        if(restored.budget) localStorage.setItem(Ledger.bkey(),String(restored.budget)); else localStorage.removeItem(Ledger.bkey());
        if(data.customPresets) saveCustomPresets(restored.customPresets);
        if(restored.embedUrls&&typeof saveEmbedUrls==='function'){
          const defU={ ...DEFAULT_EMBED_URLS };
          const cleanU={
            lotto:sanitizeEmbedUrl(restored.embedUrls.lotto,defU.lotto)||defU.lotto,
            mega:sanitizeEmbedUrl(restored.embedUrls.mega,defU.mega)||defU.mega,
            power:sanitizeEmbedUrl(restored.embedUrls.power,defU.power)||defU.power,
            overview:sanitizeEmbedUrl(restored.embedUrls.overview,defU.overview)||defU.overview
          };
          saveEmbedUrls(cleanU);
          if(typeof applyEmbedUrlsToDom==='function') applyEmbedUrlsToDom(cleanU);
        }
        if(restored.uiPrefs&&typeof saveUiPrefs==='function') saveUiPrefs(restored.uiPrefs);
      }catch(err){ keys.forEach((k,i)=>{ try{ if(before[i]===null)localStorage.removeItem(k); else localStorage.setItem(k,before[i]); }catch{} }); throw err; }
      CVN.weights=restored.weights; CVN.tabStates=restored.tabStates;
      if(restored.composeMeta&&typeof restored.composeMeta==='object') CVN.composeMeta=restored.composeMeta;
      if(restored.uiPrefs&&typeof applyUiPrefs==='function') applyUiPrefs(restored.uiPrefs,false);
      if(data.feasible&&typeof data.feasible==='object') ['lotto','mega','power'].forEach(g=>{ if(data.feasible[g]) CVN.feasible[g]={ ...freshFeasible(), ...data.feasible[g] }; });
      if(typeof refreshPresetSelectOptions==='function') refreshPresetSelectOptions();
      invalidateFeasibleScoreCache(); CVN.filterCache?.clear(); Ledger._cacheRaw=null; if(Ledger._evalCache) Ledger._evalCache.clear(); Hub._syncedGame=''; renderLockInputs(); highlightFilledLocks(); renderMatrix(); renderPredictionBox();
      reconcileLedgerResults(CVN.online,{},{ immediate:true });
      renderLedgerTab();
      await logAdminAction('backup_restored',file.name,`version=${data.version}; entries=${restored.entries.length}`);
      Utils.toast('Đã khôi phục bản sao đầy đủ','success',5000);
    }catch(err){ Utils.toast('Không thể khôi phục: '+err.message,'error',6000); }
  };
  input.click();
};
function ledgerMonthKey(e){
  const ext=Ledger.extractDate?Ledger.extractDate(e?.date):String(e?.date||'');
  const p=(ext||'').split('/');
  if(p.length===3&&p[1]&&p[2]) return `${pad2(parseInt(p[1],10))}/${p[2]}`;
  if(Number.isFinite(e?.created)){ const vp=VNTime.parts(new Date(e.created)); return `${vp.mm}/${vp.yyyy}`; }
  return 'Khác';
}
function monthKeySortVal(mKey){
  const p=String(mKey||'').split('/');
  return p.length===2?(parseInt(p[1],10)*100+parseInt(p[0],10)):0;
}
function entryDateSortVal(e){
  const ext=Ledger.extractDate?Ledger.extractDate(e?.date):String(e?.date||'');
  const p=(ext||'').split('/');
  if(p.length===3) return parseInt(p[2],10)*10000+parseInt(p[1],10)*100+parseInt(p[0],10);
  return 0;
}
function buildLedgerSingleLineHtml(l,e,cfg,matchedRows,rowMetas){
  let res='<span style="color:var(--muted)">chưa có kết quả</span>', bestP=null, isHighlight=false;
  if(matchedRows.length===1){
    const row=matchedRows[0], meta=rowMetas[0], ds=meta.mainSet;
    const rowSpec=Number.isFinite(meta.specInt)?pad2(meta.specInt):'';
    let hm=0; for(let i=0;i<l.main.length;i++) if(ds.has(l.main[i])) hm++;
    const bHit=cfg.specSeparate?!!(l.spec&&rowSpec&&rowSpec===l.spec):(e.game==='power'&&!!rowSpec&&l.main.includes(rowSpec));
    bestP=estimateLineFixedPrize(e.game,hm,bHit,e.cost);
    if(bestP||hm>=3||bHit) isHighlight=true;
    let sp='';
    if(cfg.specSeparate&&l.spec) sp=bHit?' + <b style="color:var(--orange)">ĐB</b>':'';
    else if(e.game==='power'&&bHit) sp=' + <b style="color:var(--orange)">số Power</b>';
    const pTag=bestP?` <span style="color:${bestP.isJackpot?'var(--pink)':'var(--yellow)'};font-size:.6rem">[${bestP.label}${bestP.fixedAmount>0?' ~'+_vnd(bestP.fixedAmount):''}]</span>`:'';
    res=`<b style="color:${(hm>=3||bHit)?'var(--green)':'var(--muted)'}">${hm}/${cfg.size} số</b>${sp}${pTag}`;
  } else if(matchedRows.length>1){
    const parts=matchedRows.map((row,di)=>{
      const meta=rowMetas[di], ds=meta.mainSet;
      const rowSpec=Number.isFinite(meta.specInt)?pad2(meta.specInt):'';
      let hm=0; for(let i=0;i<l.main.length;i++) if(ds.has(l.main[i])) hm++;
      const bHit=cfg.specSeparate?!!(l.spec&&rowSpec&&rowSpec===l.spec):(e.game==='power'&&!!rowSpec&&l.main.includes(rowSpec));
      const pInfo=estimateLineFixedPrize(e.game,hm,bHit,e.cost);
      if(pInfo||hm>=3||bHit) isHighlight=true;
      if(pInfo&&(!bestP||pInfo.isJackpot||pInfo.fixedAmount>(bestP.fixedAmount||0))) bestP=pInfo;
      let sp='';
      if(cfg.specSeparate&&l.spec) sp=bHit?'+ĐB':'';
      else if(e.game==='power'&&bHit) sp='+Power';
      const lbl=escapeHtml(row.date.includes('13h')?'13h':(row.date.includes('21h')?'21h':(e.game==='lotto'?(di===0?'21h':'13h'):`K${di+1}`)));
      return `<span style="color:${(hm>=3||bHit)?'var(--green)':'var(--muted)'}">${lbl}: <b>${hm}/${cfg.size}</b>${sp?`<b style="color:var(--orange)">${sp}</b>`:''}</span>`;
    });
    const pTag=bestP?` <span style="color:${bestP.isJackpot?'var(--pink)':'var(--yellow)'};font-size:.6rem">[${bestP.label}]</span>`:'';
    res=parts.join(' · ')+pTag;
  }
  return { isHighlight, rowHtml:`<div class="history-ticket-line"><span class="history-line-data">${escapeHtml(l.main.join(' '))}${l.spec?' | '+escapeHtml(l.spec):''}</span><span>${res}</span></div>` };
}
function summarizeLedgerEntry(e,onlineData=CVN.online){
  const cfg=CVN.GAMES[e.game]||CVN.GAMES.lotto;
  const useCache=(onlineData===CVN.online);
  const allLines=e.lines||[];
  const cKey=useCache?`${CVN._dataVer||1}|${e.id}|${e.game}|${e.date}|${e.slot||''}|${e.cost||10000}|${e.prize||0}|${allLines.length}|${e.baoMeta?(e.baoMeta.baoMode||'main')+e.baoMeta.baoSize+':'+e.baoMeta.main.join(',')+':'+(e.baoMeta.spec||(e.baoMeta.specList||[]).join(',')):''}|${e.resultCheck?.signature||''}|${e.note||''}`:'';
  if(useCache&&Ledger._evalCache.has(cKey)) return Ledger._evalCache.get(cKey);

  const matchedRows=ledgerFilterRowsBySlot((onlineData||{})[e.game]||[],e);
  let hasWin=false, estFixedSum=0, hasJackpotEst=false;
  const isBaoEntry=!!(e.baoMeta&&Array.isArray(e.baoMeta.main)&&e.baoMeta.main.length>=cfg.size);
  const rc=e.resultCheck;
  const canReuseRc=matchedRows.length>0&&rc&&typeof rc.signature==='string'&&rc.signature===matchedRows.map(ledgerDrawSignature).join('||');
  if(canReuseRc){
    estFixedSum=Number(rc.estimatedFixedSum)||0;
    hasJackpotEst=(Number(rc.jackpotCount)||0)>0;
    hasWin=!!(rc.hasWin||estFixedSum>0||hasJackpotEst);
  } else if(matchedRows.length>0){
    const rowMetas=matchedRows.map(r=>{ const m=getRowMeta(r); return { mainSet:m.mainSet, specStr:Number.isFinite(m.specInt)?pad2(m.specInt):'' }; });
    for(let li=0;li<allLines.length;li++){
      const l=allLines[li], lm=l.main||[];
      let bestP=null;
      for(let di=0;di<rowMetas.length;di++){
        const rm=rowMetas[di], ds=rm.mainSet, rSp=rm.specStr;
        let hm=0; for(let k=0;k<lm.length;k++) if(ds.has(lm[k])) hm++;
        const bHit=cfg.specSeparate?!!(l.spec&&rSp&&rSp===l.spec):(e.game==='power'&&!!rSp&&lm.includes(rSp));
        const pInfo=estimateLineFixedPrize(e.game,hm,bHit,e.cost);
        if(pInfo&&(!bestP||pInfo.isJackpot||pInfo.fixedAmount>(bestP.fixedAmount||0))) bestP=pInfo;
      }
      if(bestP){ hasWin=true; if(bestP.isJackpot) hasJackpotEst=true; else estFixedSum+=bestP.fixedAmount; }
    }
  }
  const manualPrize=Number(e.prize)||0;
  const isWin=manualPrize>0||hasWin||rc?.hasWin===true;
  const hasDrawResult=matchedRows.length>0||!!rc;
  const status=isWin?'win':(hasDrawResult?'loss':'pending');
  const spent=(Number(e.cost)||10000)*(allLines.length);
  const won=manualPrize>0?manualPrize:estFixedSum;
  const monthKey=ledgerMonthKey(e);
  const dateSortVal=entryDateSortVal(e);
  const searchChunks=[cfg.name,e.game,e.date,e.slot||'',e.note||''];
  if(isBaoEntry) searchChunks.push('bao '+e.baoMeta.baoSize, e.baoMeta.main.join(' '), e.baoMeta.spec||'', (e.baoMeta.specList||[]).join(' '));
  for(let i=0;i<allLines.length;i++){
    const l=allLines[i];
    searchChunks.push((l.main||[]).join(' ')+(l.spec?' '+l.spec:''));
  }
  const searchText=searchChunks.join(' ').toLowerCase();
  const res={ entry:e, cfg, matchedRows, isBaoEntry, hasWin:isWin, estFixedSum, hasJackpotEst, status, spent, won, monthKey, dateSortVal, searchText };
  if(useCache){
    if(Ledger._evalCache.size>=500) Ledger._evalCache.clear();
    Ledger._evalCache.set(cKey,res);
  }
  return res;
}
function getLedgerSplitLines(item){
  const e=item.entry, cfg=item.cfg, matchedRows=item.matchedRows, allLines=e.lines||[];
  const rowMetas=matchedRows.map(getRowMeta);
  const useCollapse=item.isBaoEntry||allLines.length>12;
  const visRows=[], hidIdx=[];
  for(let li=0;li<allLines.length;li++){
    if(item.isBaoEntry){ hidIdx.push(li); continue; }
    const built=buildLedgerSingleLineHtml(allLines[li],e,cfg,matchedRows,rowMetas);
    if(!useCollapse||built.isHighlight||visRows.length<10) visRows.push(built.rowHtml);
    else hidIdx.push(li);
  }
  return { visRows, hidIdx, rowMetas };
}
function buildLedgerHiddenLinesHtml(item){
  const e=item.entry, cfg=item.cfg, matchedRows=item.matchedRows, allLines=e.lines||[];
  const rowMetas=matchedRows.map(getRowMeta);
  if(item.isBaoEntry){
    return allLines.map(l=>buildLedgerSingleLineHtml(l,e,cfg,matchedRows,rowMetas).rowHtml).join('');
  }
  const { hidIdx }=getLedgerSplitLines(item);
  return hidIdx.map(li=>buildLedgerSingleLineHtml(allLines[li],e,cfg,matchedRows,rowMetas).rowHtml).join('');
}
function buildLedgerLinesHtml(item){
  const e=item.entry, allLines=e.lines||[];
  let lineHtml='';
  if(item.isBaoEntry){
    const bm=e.baoMeta;
    lineHtml+=buildBaoSummaryBarHtml({
      baoSize:bm.baoSize, main:bm.main, spec:bm.spec, specList:bm.baoMode==='spec'?(bm.specList||[]):null, gameKey:e.game,
      rightHtml:`<span style="font-size:.58rem;color:var(--muted);font-weight:700">${allLines.length} bộ đơn</span>`,
      labelStyle:'font-size:.62rem;font-weight:900;color:var(--glow)'
    });
    lineHtml+=buildCollapsibleLinesDetailsHtml({
      summaryText:`▸ Xổ chi tiết ${allLines.length} bộ đơn quy đổi từ ${bm.baoMode==='spec'?'BD'+bm.baoSize:'Bao '+bm.baoSize}${item.hasWin?' (Có dãy trùng khớp!)':''}`,
      extraAttrs:` data-lazy-ledger="${escapeAttr(e.id)}"`,
      bodyHtml:'<div class="lg-lazy-body"></div>'
    });
    return lineHtml;
  }
  const { visRows, hidIdx }=getLedgerSplitLines(item);
  lineHtml+=visRows.join('');
  if(hidIdx.length){
    lineHtml+=buildCollapsibleLinesDetailsHtml({
      summaryText:`▸ Xem thêm ${hidIdx.length} dãy quy đổi (tổng ${allLines.length} dãy)…`,
      extraAttrs:` data-lazy-ledger="${escapeAttr(e.id)}"`,
      bodyHtml:'<div class="lg-lazy-body"></div>'
    });
  }
  return lineHtml;
}
function evaluateLedgerEntry(e,onlineData=CVN.online){
  const item=summarizeLedgerEntry(e,onlineData);
  return { ...item, lineHtml:buildLedgerLinesHtml(item) };
}
function computeLedgerPieStats(evaluated){
  const games=['lotto','mega','power'], out={};
  games.forEach(g=>{ out[g]={ game:g, name:CVN.GAMES[g]?.name||g, total:0, win:0, loss:0, pending:0, settled:0, winRate:0, lossRate:0, spent:0, won:0 }; });
  (evaluated||[]).forEach(item=>{
    const st=out[item.entry.game]; if(!st) return;
    st.total++;
    st[item.status]++;
    st.spent+=item.spent;
    st.won+=item.won;
  });
  games.forEach(g=>{
    const st=out[g];
    st.settled=st.win+st.loss;
    if(st.settled>0){
      st.winRate=(st.win/st.settled)*100;
      st.lossRate=(st.loss/st.settled)*100;
    }
  });
  return out;
}
function buildMiniPieSvg(win,loss,pending){
  const settled=win+loss, r=22, c=2*Math.PI*r;
  if(settled===0){
    const strokeCol=pending>0?'#ffab00':'#334155';
    const dash=pending>0?'stroke-dasharray="4 3"':'';
    const centerTxt=pending>0?'Chờ':'0%';
    return `<svg width="60" height="60" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="${r}" fill="none" stroke="${strokeCol}" stroke-width="8" ${dash} opacity=".7"/>
      <text class="lg-pie-center" x="32" y="35" text-anchor="middle" font-size="11" font-weight="800" font-family="monospace">${centerTxt}</text>
    </svg>`;
  }
  const winLen=(win/settled)*c, lossLen=(loss/settled)*c, winPct=Math.round((win/settled)*100);
  return `<svg width="60" height="60" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="${r}" fill="none" stroke="#1e2638" stroke-width="8"/>
    ${loss>0?`<circle cx="32" cy="32" r="${r}" fill="none" stroke="#ff007f" stroke-width="8" stroke-dasharray="${lossLen.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="-${winLen.toFixed(2)}" transform="rotate(-90 32 32)"/>`:''}
    ${win>0?`<circle cx="32" cy="32" r="${r}" fill="none" stroke="#00ff66" stroke-width="8" stroke-dasharray="${winLen.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="0" transform="rotate(-90 32 32)"/>`:''}
    <text class="lg-pie-center" x="32" y="35" text-anchor="middle" font-size="11.5" font-weight="900" font-family="monospace">${winPct}%</text>
  </svg>`;
}
Actions['lg-toggle-group']=function(el){
  const key=el.dataset.gkey; if(!key) return;
  Hub.lgCollapsed=Hub.lgCollapsed||{};
  Hub.lgCollapsed[key]=!Hub.lgCollapsed[key];
  renderLedgerList(true);
};
Actions['lg-pie-filter']=function(el){
  const g=el.dataset.game||'all';
  Hub.lgFilterGame=(Hub.lgFilterGame===g)?'all':g;
  renderLedgerList(true);
};
Actions['lg-clear-filters']=function(){
  Hub.lgFilterGame='all'; Hub.lgFilterStatus='all'; Hub.lgFilterMonth='all'; Hub.lgFilterQuery='';
  const qEl=document.getElementById('lgFilterSearch'); if(qEl) qEl.value='';
  renderLedgerList(true);
};
function renderLedgerEntryCard(item){
  const e=item.entry, cfg=item.cfg, matchedRows=item.matchedRows;
  const lineHtml=item.lineHtml??buildLedgerLinesHtml(item);
  const slotTag=e.slot?` · <b style="color:var(--glow)">${escapeHtml(e.slot)}</b>`:'';
  const multiBadge=matchedRows.length>1?` <span style="color:var(--glow)">(${matchedRows.length} kỳ trong ngày)</span>`:'';
  const statusPill=item.status==='win'?'<span class="lg-status-pill win">🏆 Trùng khớp</span>':(item.status==='loss'?'<span class="lg-status-pill loss">❌ Chưa trùng</span>':'<span class="lg-status-pill pending">⏳ Chờ KQ</span>');
  const estHtml=item.estFixedSum>0?`<span class="lg-prize-est">Ước tính cố định: ${_vnd(item.estFixedSum)}${item.hasJackpotEst?'+JP':''}</span>${(e.prize||0)===0?`<button type="button" class="action-inline-btn" data-action="ledger-fill-prize" data-id="${escapeAttr(e.id)}" data-amount="${item.estFixedSum}" style="border-color:var(--green);color:var(--green)" title="Điền nhanh giá trị tham chiếu vào ô Tham chiếu">⚡ Điền</button>`:''}`:(item.hasJackpotEst?'<span class="lg-prize-est" style="border-color:var(--pink);color:var(--pink)">🏆 Dãy chạm giải Đặc Biệt/Jackpot</span>':'');
  return `<div class="history-chunk-box"><div class="history-chunk-title" style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap"><span>${escapeHtml(cfg.name)} · kỳ ${escapeHtml(e.date)}${slotTag}${multiBadge}${statusPill}${e.note?' · '+escapeHtml(e.note):''}</span><button class="action-inline-btn btn-del" data-action="ledger-del" data-id="${escapeAttr(e.id)}">Xoá</button></div>${lineHtml}<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:.68rem;color:var(--muted)">Định mức: <b style="color:var(--pink)">${_vnd(item.spent)}</b> · Giá trị tham chiếu (đ): <input class="tl-input lg-prize" data-id="${escapeAttr(e.id)}" inputmode="numeric" style="width:96px" value="${e.prize||''}" placeholder="0">${estHtml}</div></div>`;
}
function summarizeLedgerGroup(items){
  let total=0, win=0, loss=0, pending=0, spent=0, won=0;
  for(let i=0;i<items.length;i++){
    const it=items[i];
    total++;
    if(it.status==='win') win++; else if(it.status==='loss') loss++; else pending++;
    spent+=it.spent; won+=it.won;
  }
  return { total, win, loss, pending, spent, won, net:won-spent };
}
function renderLedgerList(preserveControls=false){
  const box=document.getElementById('ledgerList'); if(!box) return;
  const all=Ledger.load(), budget=Ledger.getBudget();
  if(!all.length){ Hub._ledgerRenderedMap=null; box.innerHTML='<div class="tl-note" style="text-align:center">Sổ lưu trống.</div>'; return; }

  const evaluatedAll=all.map(e=>summarizeLedgerEntry(e,CVN.online));
  const renderedMap=new Map();
  evaluatedAll.forEach(it=>{ renderedMap.set(it.entry.id,it); });
  Hub._ledgerRenderedMap=renderedMap;

  const months=[...new Set(evaluatedAll.map(it=>it.monthKey).filter(m=>m&&m!=='Khác'))].sort((a,b)=>monthKeySortVal(b)-monthKeySortVal(a));
  if(evaluatedAll.some(it=>it.monthKey==='Khác')) months.push('Khác');
  const fg=Hub.lgFilterGame||'all', fs=Hub.lgFilterStatus||'all', fm=(months.includes(Hub.lgFilterMonth)?Hub.lgFilterMonth:'all'), gm=Hub.lgGroupMode||'game-month';
  const fqRaw=String(Hub.lgFilterQuery||'').trim(), fqTokens=fqRaw?fqRaw.toLowerCase().split(/\s+/).filter(Boolean):[];
  Hub.lgFilterMonth=fm; Hub.lgGroupMode=gm;

  let topEl=document.getElementById('ledgerTopSummary');
  let filterBarEl=document.getElementById('ledgerFilterBar');
  let resultsEl=document.getElementById('ledgerResultsContainer');
  if(!topEl||!filterBarEl||!resultsEl){
    box.innerHTML=`<div id="ledgerTopSummary"></div><div id="ledgerFilterBar" class="lg-filter-bar"><span style="font-size:.64rem;color:var(--muted);font-weight:700">Lọc &amp; Nhóm:</span><select id="lgFilterGame" class="count-select"><option value="all">Tất cả đài</option><option value="lotto">Lotto 5/35</option><option value="mega">Mega 6/45</option><option value="power">Power 6/55</option></select><select id="lgFilterStatus" class="count-select"><option value="all">Mọi trạng thái</option><option value="win">🏆 Trùng khớp giải</option><option value="loss">❌ Chưa trùng</option><option value="pending">⏳ Chưa có kết quả</option></select><select id="lgFilterMonth" class="count-select"></select><select id="lgGroupMode" class="count-select"><option value="game-month">📂 Nhóm: Đài → Tháng</option><option value="month-game">📅 Nhóm: Tháng → Đài</option><option value="flat">📃 Không nhóm</option></select><input type="search" id="lgFilterSearch" class="lg-filter-search" placeholder="🔍 Tìm số, ngày, ghi chú..." value="${escapeAttr(fqRaw)}"><span id="lgFilterCount" style="font-size:.6rem;color:var(--muted);font-variant-numeric:tabular-nums"></span><button type="button" id="lgClearFilterBtn" class="action-inline-btn hidden" data-action="lg-clear-filters">✕ Bỏ lọc</button></div><div id="ledgerResultsContainer"></div><div class="tl-note">Ước tính cố định tính theo mệnh giá 10.000đ/dãy (tỷ lệ tương ứng nếu mệnh giá cao hơn) làm tham chiếu. Các kỳ giải Độc đắc / Jackpot cần nhập giá trị thực tế theo Điện toán.</div>`;
    topEl=document.getElementById('ledgerTopSummary');
    filterBarEl=document.getElementById('ledgerFilterBar');
    resultsEl=document.getElementById('ledgerResultsContainer');
  }

  let spent=0, won=0;
  for(let i=0;i<evaluatedAll.length;i++){ spent+=evaluatedAll[i].spent; won+=evaluatedAll[i].won; }
  const net=won-spent, roi=spent>0?(net/spent*100):0, month=Ledger.monthSpent(all), unsavedBk=all.length-Ledger.getLastBackupCount();
  const gameColors={ lotto:'#00f2fe', mega:'#ff007f', power:'#ff8c00' };
  const summarySig=`${CVN._dataVer||1}|${all.length}|${spent}|${won}|${month}|${budget}|${unsavedBk}|${fm}`;
  if(topEl.dataset.sig!==summarySig||!preserveControls){
    topEl.dataset.sig=summarySig;
    let topHtml=`<div class="admin-stat-strip"><span class="admin-stat-chip">Tổng định mức:<b style="color:var(--pink)">${_vnd(spent)}</b></span><span class="admin-stat-chip">Giá trị tham chiếu:<b style="color:var(--green)">${_vnd(won)}</b></span><span class="admin-stat-chip">Chênh lệch:<b style="color:${net>=0?'var(--green)':'var(--pink)'}">${net>=0?'+':'-'}${_vnd(Math.abs(net))} (${roi.toFixed(1)}%)</b></span><span class="admin-stat-chip">Định mức tháng này:<b>${_vnd(month)}${budget?` / ${_vnd(budget)}`:''}</b></span></div>`;
    if(budget&&month>budget) topHtml+=`<div class="tl-note" style="border-color:var(--pink);color:var(--pink)">🛑 Đã vượt giới hạn tháng này. Nên tạm dừng bổ sung.</div>`;
    if(unsavedBk>=5) topHtml+=`<div class="tl-note" style="border-color:var(--glow);display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap"><span>💾 Bạn đã thêm <b>${unsavedBk}</b> bộ số mới chưa sao lưu (Sổ lưu chỉ lưu trên trình duyệt này).</span><button type="button" class="btn-export-premium" data-action="backup-all" style="height:22px;padding:0 8px;font-size:.6rem;border-color:var(--glow);color:var(--glow)">🗄️ Sao lưu ngay</button></div>`;
    const pieSource=fm==='all'?evaluatedAll:evaluatedAll.filter(it=>it.monthKey===fm);
    const pieStats=computeLedgerPieStats(pieSource);
    const pieCardsHtml=['lotto','mega','power'].map(g=>{
      const st=pieStats[g], col=gameColors[g];
      const ratioTxt=st.settled>0?`Trùng khớp <b>${st.winRate.toFixed(0)}%</b> · Chưa trùng <b>${st.lossRate.toFixed(0)}%</b>`:(st.pending>0?'Đang chờ kết quả':'Chưa có bộ số');
      return `<button type="button" class="lg-pie-card${fg===g?' active':''}" data-action="lg-pie-filter" data-game="${g}">
        <div class="lg-pie-ring">${buildMiniPieSvg(st.win,st.loss,st.pending)}</div>
        <div class="lg-pie-meta">
          <div class="lg-pie-title"><span style="color:${col}">${escapeHtml(st.name)}</span><span style="color:var(--muted);font-size:.6rem">${st.total} bộ</span></div>
          <div class="lg-pie-counts">${ratioTxt}</div>
          <div class="lg-pie-legend">
            <span><i class="lg-dot" style="background:#00ff66"></i>Trùng khớp: <b style="color:var(--text)">${st.win}</b></span>
            <span><i class="lg-dot" style="background:#ff007f"></i>Chưa trùng: <b style="color:var(--text)">${st.loss}</b></span>
            ${st.pending>0?`<span><i class="lg-dot" style="background:#ffab00"></i>Chờ KQ: <b style="color:var(--text)">${st.pending}</b></span>`:''}
          </div>
          <div style="font-size:.55rem;color:var(--muted);margin-top:2px;font-variant-numeric:tabular-nums">Định mức ${_vnd(st.spent)} · Tham chiếu <b style="color:var(--green)">${_vnd(st.won)}</b></div>
        </div>
      </button>`;
    }).join('');
    topHtml+=`<div class="lg-pie-section"><div class="lg-pie-sec-head"><span>🥧 Tỷ lệ Trùng khớp / Chưa trùng theo Đài ${fm==='all'?'(Toàn bộ Sổ lưu)':`(Tháng ${escapeHtml(fm)})`}</span><span style="font-size:.58rem;color:var(--muted);font-weight:700">Bấm vào đài để lọc nhanh</span></div><div class="lg-pie-grid">${pieCardsHtml}</div></div>`;
    topEl.innerHTML=topHtml;
  } else {
    topEl.querySelectorAll('.lg-pie-card').forEach(btn=>btn.classList.toggle('active',btn.dataset.game===fg));
  }

  const fgEl=document.getElementById('lgFilterGame'), fsEl=document.getElementById('lgFilterStatus'), fmEl=document.getElementById('lgFilterMonth'), gmEl=document.getElementById('lgGroupMode'), qEl=document.getElementById('lgFilterSearch');
  const mSig=months.join(',');
  if(fmEl&&fmEl.dataset.mSig!==mSig){
    fmEl.dataset.mSig=mSig;
    fmEl.innerHTML=['<option value="all">Tất cả tháng</option>',...months.map(m=>`<option value="${escapeAttr(m)}">${m==='Khác'?'Khác':'Tháng '+escapeHtml(m)}</option>`)].join('');
  }
  if(fgEl&&fgEl.value!==fg) fgEl.value=fg;
  if(fsEl&&fsEl.value!==fs) fsEl.value=fs;
  if(fmEl&&fmEl.value!==fm) fmEl.value=fm;
  if(gmEl&&gmEl.value!==gm) gmEl.value=gm;
  if(qEl&&document.activeElement!==qEl&&qEl.value!==fqRaw) qEl.value=fqRaw;

  const filtered=evaluatedAll.filter(it=>{
    if(fg!=='all'&&it.entry.game!==fg) return false;
    if(fm!=='all'&&it.monthKey!==fm) return false;
    if(fs!=='all'&&it.status!==fs) return false;
    if(fqTokens.length){
      for(let k=0;k<fqTokens.length;k++) if(!it.searchText.includes(fqTokens[k])) return false;
    }
    return true;
  }).sort((a,b)=>(b.dateSortVal-a.dateSortVal)||((b.entry.created||0)-(a.entry.created||0)));

  const hasFilter=(fg!=='all'||fs!=='all'||fm!=='all'||fqTokens.length>0);
  const cntEl=document.getElementById('lgFilterCount');
  if(cntEl) cntEl.innerHTML=`Hiển thị <b style="color:var(--glow)">${filtered.length}</b>/${evaluatedAll.length} vé`;
  document.getElementById('lgClearFilterBtn')?.classList.toggle('hidden',!hasFilter);

  let html='';
  if(!filtered.length){
    html='<div class="tl-note" style="text-align:center">Không có bộ số nào khớp bộ lọc hiện tại.</div>';
  } else if(gm==='flat'){
    html=filtered.map(renderLedgerEntryCard).join('');
  } else if(gm==='game-month'){
    ['lotto','mega','power'].forEach(g=>{
      const gItems=filtered.filter(it=>it.entry.game===g);
      if(!gItems.length) return;
      const gSum=summarizeLedgerGroup(gItems), gKey=`g:${g}`, gClosed=!!(Hub.lgCollapsed&&Hub.lgCollapsed[gKey]);
      const gName=CVN.GAMES[g]?.name||g, col=gameColors[g];
      let monthsHtml='';
      if(!gClosed){
        const byMonth=new Map();
        gItems.forEach(it=>{ if(!byMonth.has(it.monthKey)) byMonth.set(it.monthKey,[]); byMonth.get(it.monthKey).push(it); });
        const mKeys=[...byMonth.keys()].sort((a,b)=>monthKeySortVal(b)-monthKeySortVal(a));
        monthsHtml=mKeys.map(mk=>{
          const mItems=byMonth.get(mk), mSum=summarizeLedgerGroup(mItems), mKey=`gm:${g}:${mk}`, mClosed=!!(Hub.lgCollapsed&&Hub.lgCollapsed[mKey]);
          return `<div class="lg-month-card">
            <button type="button" class="lg-month-hdr" data-action="lg-toggle-group" data-gkey="${escapeAttr(mKey)}" aria-expanded="${!mClosed}">
              <span>${mClosed?'▸':'▾'} 📅 ${mk==='Khác'?'Khác':'Tháng '+escapeHtml(mk)} · <b style="color:var(--glow)">${mSum.total} bộ</b> (<span style="color:var(--green)">${mSum.win} trùng khớp</span> · <span style="color:var(--pink)">${mSum.loss} chưa trùng</span>${mSum.pending?` · <span style="color:var(--yellow)">${mSum.pending} chờ KQ</span>`:''})</span>
              <span>Định mức <b style="color:var(--pink)">${_vnd(mSum.spent)}</b> · Tham chiếu <b style="color:var(--green)">${_vnd(mSum.won)}</b></span>
            </button>
            ${mClosed?'':`<div class="lg-month-body">${mItems.map(renderLedgerEntryCard).join('')}</div>`}
          </div>`;
        }).join('');
      }
      html+=`<div class="lg-group-card">
        <button type="button" class="lg-group-hdr" data-action="lg-toggle-group" data-gkey="${escapeAttr(gKey)}" aria-expanded="${!gClosed}">
          <span class="lg-group-left">${gClosed?'▸':'▾'} <span style="color:${col}">${escapeHtml(gName)}</span><span class="lg-status-pill" style="background:var(--bg-input);border:1px solid var(--border);color:var(--text)">${gSum.total} bộ</span><span class="lg-status-pill win">${gSum.win} trùng khớp</span><span class="lg-status-pill loss">${gSum.loss} chưa trùng</span></span>
          <span class="lg-group-right"><span>Định mức: <b style="color:var(--pink)">${_vnd(gSum.spent)}</b></span><span>Tham chiếu: <b style="color:var(--green)">${_vnd(gSum.won)}</b></span><span>Chênh lệch: <b style="color:${gSum.net>=0?'var(--green)':'var(--pink)'}">${gSum.net>=0?'+':'-'}${_vnd(Math.abs(gSum.net))}</b></span></span>
        </button>
        ${gClosed?'':`<div class="lg-group-body">${monthsHtml}</div>`}
      </div>`;
    });
  } else {
    const byMonth=new Map();
    filtered.forEach(it=>{ if(!byMonth.has(it.monthKey)) byMonth.set(it.monthKey,[]); byMonth.get(it.monthKey).push(it); });
    const mKeys=[...byMonth.keys()].sort((a,b)=>monthKeySortVal(b)-monthKeySortVal(a));
    mKeys.forEach(mk=>{
      const mItems=byMonth.get(mk), mSum=summarizeLedgerGroup(mItems), mKey=`m:${mk}`, mClosed=!!(Hub.lgCollapsed&&Hub.lgCollapsed[mKey]);
      let gamesHtml='';
      if(!mClosed){
        gamesHtml=['lotto','mega','power'].map(g=>{
          const gItems=mItems.filter(it=>it.entry.game===g);
          if(!gItems.length) return '';
          const gSum=summarizeLedgerGroup(gItems), subKey=`mg:${mk}:${g}`, subClosed=!!(Hub.lgCollapsed&&Hub.lgCollapsed[subKey]);
          return `<div class="lg-month-card">
            <button type="button" class="lg-month-hdr" data-action="lg-toggle-group" data-gkey="${escapeAttr(subKey)}" aria-expanded="${!subClosed}">
              <span>${subClosed?'▸':'▾'} <b style="color:${gameColors[g]}">${escapeHtml(CVN.GAMES[g]?.name||g)}</b> · ${gSum.total} bộ (<span style="color:var(--green)">${gSum.win} trùng khớp</span> · <span style="color:var(--pink)">${gSum.loss} chưa trùng</span>)</span>
              <span>Định mức <b style="color:var(--pink)">${_vnd(gSum.spent)}</b> · Tham chiếu <b style="color:var(--green)">${_vnd(gSum.won)}</b></span>
            </button>
            ${subClosed?'':`<div class="lg-month-body">${gItems.map(renderLedgerEntryCard).join('')}</div>`}
          </div>`;
        }).join('');
      }
      html+=`<div class="lg-group-card">
        <button type="button" class="lg-group-hdr" data-action="lg-toggle-group" data-gkey="${escapeAttr(mKey)}" aria-expanded="${!mClosed}">
          <span class="lg-group-left">${mClosed?'▸':'▾'} 📅 ${mk==='Khác'?'Khác':'Tháng '+escapeHtml(mk)}<span class="lg-status-pill" style="background:var(--bg-input);border:1px solid var(--border);color:var(--text)">${mSum.total} bộ</span><span class="lg-status-pill win">${mSum.win} trùng khớp</span><span class="lg-status-pill loss">${mSum.loss} chưa trùng</span></span>
          <span class="lg-group-right"><span>Định mức: <b style="color:var(--pink)">${_vnd(mSum.spent)}</b></span><span>Tham chiếu: <b style="color:var(--green)">${_vnd(mSum.won)}</b></span></span>
        </button>
        ${mClosed?'':`<div class="lg-group-body">${gamesHtml}</div>`}
      </div>`;
    });
  }
  resultsEl.innerHTML=html;
}
document.addEventListener('toggle',e=>{
  const d=e.target;
  if(!d||d.tagName!=='DETAILS'||!d.open) return;
  const lazyBody=d.querySelector(':scope > .lg-lazy-body');
  if(!lazyBody||lazyBody.dataset.rendered==='1') return;
  const optKind=d.dataset.lazyOpt;
  if(optKind){
    const data=getOptDataByKind(optKind);
    if(data&&Array.isArray(data.tickets)){
      const cfg=CVN.GAMES[data.type]||CVN.GAMES.lotto, isBao=(optKind==='bao');
      const startIdx=isBao?0:data.tickets.length;
      const rowsHtml=data.tickets.slice(startIdx).map((t,i)=>buildOptTicketRowHtml(t,i+startIdx,cfg)).join('');
      lazyBody.innerHTML=`<div style="display:flex;justify-content:flex-end;margin-bottom:5px"><button type="button" class="action-inline-btn" data-action="opt-unified-copy-raw" data-kind="${escapeAttr(optKind)}" style="border-color:var(--glow);color:var(--glow)">📄 Copy ${data.tickets.length} dãy quy đổi</button></div><div>${rowsHtml}</div>`;
    }
    lazyBody.dataset.rendered='1';
    return;
  }
  const ledgerId=d.dataset.lazyLedger;
  if(ledgerId){
    const item=Hub._ledgerRenderedMap?.get(ledgerId);
    if(item) lazyBody.innerHTML=buildLedgerHiddenLinesHtml(item);
    lazyBody.dataset.rendered='1';
  }
},true);
(function initV9(){ Utils.makeDraggable('toolsModalBox','toolsModalTitle'); })();

/* ═══ HIỆU NĂNG: Tiết kiệm hiệu ứng (mặc định TẮT — máy mạnh giữ hiệu ứng đầy đủ) ═══ */
(function initPerf(){
  const KEY='cvn_perf_mode';
  let v=null; try{ v=localStorage.getItem(KEY); }catch{}
  const on=v==='1';
  document.documentElement.classList.toggle('perf',on);
  Actions['toggle-perf']=function(){
    const now=!document.documentElement.classList.contains('perf');
    document.documentElement.classList.toggle('perf',now);
    try{ localStorage.setItem(KEY,now?'1':'0'); }catch{}
    if(typeof saveUiPrefs==='function') saveUiPrefs();
    const b=document.getElementById('perfBtn'); if(b) b.textContent=now?'🐢 TIẾT KIỆM':'✨ HIỆU ỨNG';
    Utils.toast(now?'Đã bật Tiết kiệm hiệu ứng: giảm chuyển động trang trí':'Đã bật hiệu ứng đầy đủ: chữ chạy, bóng chạy và chuyển động hoạt động lại','info',2500);
  };
  const b=document.getElementById('perfBtn'); if(b) b.textContent=on?'🐢 TIẾT KIỆM':'✨ HIỆU ỨNG';
})();

/* ═══ BẢO MẬT BỔ SUNG: khóa phiên khi rời tab lâu ═══ */
(function initVisibilityLock(){
  let hiddenAt=0;
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){ hiddenAt=Date.now(); return; }
    const lock=document.getElementById('lockOverlay');
    if(hiddenAt&&CVN.user.name&&lock&&lock.style.display!=='flex'&&Date.now()-hiddenAt>IDLE_TIMEOUT_MS){ Actions['lock-session'](); Utils.toast('Phiên đã khóa vì rời tab quá 60 phút.','warning',5000); }
    hiddenAt=0;
  });
})();

/* ═══ 5.7 — FINAL BOOTSTRAP ═══ */
(function finalInit(){
  document.getElementById('btnExportCode')?.classList.add('hidden');
  document.getElementById('adminDeleteBtn')?.classList.add('hidden'); document.getElementById('adminUpdateBoard')?.classList.add('hidden'); document.getElementById('viewAdminBtn')?.classList.add('hidden');
  document.getElementById('mobAdminBtn')?.classList.add('hidden');
  /* Nếu phiên đã được khôi phục trước khi file này chạy xong, áp lại quyền để nút Quản trị/Lịch sử không bị ẩn nhầm */
  if(typeof CVN!=='undefined'&&CVN.user&&CVN.user.name&&CVN.user.role&&CVN.user.role!=='guest'&&typeof applyRoleUI==='function'){
    applyRoleUI(CVN.user.role,CVN.user.name);
    const hb=document.getElementById('headerButtonsGroup'); if(hb) hb.style.display='flex';
    const ov=document.getElementById('loginOverlay'); if(ov) ov.style.display='none';
  }
  if(typeof syncDonateUI==='function') syncDonateUI();
  if(typeof syncVersionLabels==='function') syncVersionLabels();
  if(typeof renderMatrix!=='function') console.error('[CVN] Part 3 chưa load — renderMatrix');
  if(typeof startSyncingDatabase!=='function') console.error('[CVN] Part 2 chưa load — startSyncingDatabase');
  if(typeof renderAlgoSettings!=='function') console.error('[CVN] Part 4 chưa load — renderAlgoSettings');
  if(typeof applyEmbedUrlsToDom==='function') applyEmbedUrlsToDom();
  if(typeof refreshPresetSelectOptions==='function') refreshPresetSelectOptions();
  if(typeof syncMatrixFont==='function') syncMatrixFont();
  initPWAUX();
})();

function initPWAUX(){
  const btn=document.getElementById('pwaInstallBtn');
  const loginBtn=document.getElementById('loginPwaInstallBtn');
  const offBar=document.getElementById('offlineBanner');
  const iosModal=document.getElementById('pwaIosModal');
  const isStandalone=()=>window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
  const isIos=/iPad|iPhone|iPod/.test(navigator.userAgent||'')&&!window.MSStream;
  const isInIframe=()=>{ try{ return window.self!==window.top; }catch{ return true; } };
  let deferredPrompt=window._cvnDeferredPwaPrompt||null;
  const syncOffline=()=>{ if(offBar) offBar.style.display=navigator.onLine?'none':'flex'; };
  window.addEventListener('online',syncOffline);
  window.addEventListener('offline',syncOffline);
  syncOffline();

  const syncButtons=()=>{
    const standalone=isStandalone();
    const ready=!!(deferredPrompt||window._cvnDeferredPwaPrompt);
    if(ready&&!deferredPrompt) deferredPrompt=window._cvnDeferredPwaPrompt;
    [btn,loginBtn].forEach(el=>{
      if(!el) return;
      if(standalone){ el.classList.add('hidden'); return; }
      el.classList.remove('hidden');
      el.textContent='📲 APP';
      el.classList.toggle('is-ready',ready);
    });
  };
  window._cvnSyncPwaButtons=syncButtons;
  syncButtons();

  window.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();
    deferredPrompt=e;
    window._cvnDeferredPwaPrompt=e;
    syncButtons();
  });
  window.addEventListener('appinstalled',()=>{
    deferredPrompt=null;
    window._cvnDeferredPwaPrompt=null;
    syncButtons();
    if(btn) btn.classList.add('hidden');
    if(loginBtn) loginBtn.classList.add('hidden');
    Utils.toast('Đã cài CVN System thành ứng dụng!','success',3000);
  });
  Actions['pwa-install']=async ()=>{
    const activePrompt=deferredPrompt||window._cvnDeferredPwaPrompt;
    if(activePrompt){
      activePrompt.prompt();
      try{
        const res=await activePrompt.userChoice;
        if(res?.outcome==='accepted'){
          if(btn) btn.classList.add('hidden');
          if(loginBtn) loginBtn.classList.add('hidden');
        }
      }catch{}
      deferredPrompt=null;
      window._cvnDeferredPwaPrompt=null;
      syncButtons();
    } else if(isIos&&iosModal){
      iosModal.style.display='flex';
    } else if(isInIframe()){
      Utils.toast('Đang mở trong khung xem trước nên trình duyệt chặn cài App. Hãy mở link trang web ở tab Chrome/Edge riêng để hiện nút Cài đặt!','warning',6000);
    } else {
      Utils.toast('PC Chrome/Edge: bấm biểu tượng (⊕) ở góc phải thanh địa chỉ hoặc ⋮ → Truyền, lưu & chia sẻ → Cài đặt trang. Android Chrome: bấm ⋮ → Thêm vào màn hình chính / Cài đặt ứng dụng.','info',6500);
    }
  };
  Actions['close-ios-install']=()=>{ if(iosModal) iosModal.style.display='none'; };
}