"use strict";
/* ==================================================================
   CVN SYSTEM — SETTINGS (8F / 9F / PSO) · FILTER UI · CONVERSION · COMPOSE & HISTORY (V261127.2)
   ================================================================== */

/* ═══ 4.2 — ALGO SETTINGS UI (TRONG HUB TIỆN ÍCH) ═══ */
function _algoField(id, label, val, opts = {}) {
  const { step = "0.05", min = null, max = null, tooltipId = "" } = opts;
  const minAttr = min !== null ? `min="${min}"` : "", maxAttr = max !== null ? `max="${max}"` : "";
  const ttId = tooltipId || id;
  const defBadge = `<span class="def-badge">(${val})</span>`;
  return `<div class="algo-field" data-tooltip-id="${escapeAttr(ttId)}"><label>${escapeHtml(label)}${defBadge}</label><input type="number" step="${step}" ${minAttr} ${maxAttr} id="${id}" value="${val}"></div>`;
}

function _algoSliderField(id, label, val, min = -5, max = 5, step = 0.1, tooltipId = "", isDisabledFeat = false) {
  const ttId = tooltipId || id;
  const numVal = Number.isFinite(Number(val)) ? Number(val) : 0;
  const offTag = isDisabledFeat ? ' <span class="algo-feat-off-tag">(Tắt ở Chung)</span>' : "";
  return `<div class="algo-slider-row ${isDisabledFeat ? "is-feat-off" : ""}" data-tooltip-id="${escapeAttr(ttId)}">
    <label for="${id}">${escapeHtml(label)}${offTag}</label>
    <input type="range" id="${id}_range" data-sync-target="${id}" min="${min}" max="${max}" step="${step}" value="${numVal}">
    <input type="number" id="${id}" data-sync-range="${id}_range" min="${min}" max="${max}" step="0.05" value="${numVal}">
  </div>`;
}

function renderAlgoSettings() {
  const pane = document.getElementById("hubPane"); if (!pane) return;
  if (CVN.algoTab !== "chung" && CVN.algoTab !== "nangcao") CVN.algoTab = "chung";
  if (!["lotto", "mega", "power"].includes(CVN.algoGame)) CVN.algoGame = "lotto";
  const w = CVN.weights, g = w.global, game = CVN.algoGame;
  const gc = w.games[game] || DEFAULT_WEIGHTS.games.lotto;
  const s12 = w.spec12 || DEFAULT_WEIGHTS.spec12;
  const gameLabels = { lotto: "535 (Lotto 5/35)", mega: "645 (Mega 6/45)", power: "655 (Power 6/55)" };
  const customMap = loadCustomPresets(), customNames = Object.keys(customMap).sort((a, b) => a.localeCompare(b, "vi"));
  const selCustom = (CVN._selectedCustomPreset && customMap[CVN._selectedCustomPreset]) ? CVN._selectedCustomPreset : "";

  const presetStyles = {
    balanced: "",
    near: "border-color:var(--green);color:var(--green)",
    far: "border-color:var(--pink);color:var(--pink)",
    blend: "border-color:var(--yellow);color:var(--yellow)",
    markov: "border-color:var(--glow);color:var(--glow)"
  };
  const presetBtns = Object.entries(ALGO_PRESETS).map(([k, info]) => `<button type="button" class="btn-mini-pill" style="${presetStyles[k] || ""}" data-action="apply-preset" data-preset="${k}" title="${escapeAttr(info.desc)}">${escapeHtml(info.label)}</button>`).join("");
  const customOpts = customNames.length
    ? [`<option value="">-- Chọn preset tùy chỉnh (${customNames.length}) --</option>`, ...customNames.map(n => `<option value="${escapeAttr(n)}" ${n === selCustom ? "selected" : ""}>${escapeHtml(n)}</option>`)].join("")
    : "<option value=\"\">-- Chưa có preset tùy chỉnh --</option>";

  const presetBar = `<div class="preset-box" id="algoSettingsBody">
    <div class="preset-row">
      <span style="font-size:.62rem;font-weight:900;color:var(--glow);margin-right:2px">⚡ 5 PRESET CHÍNH (8F):</span>
      ${presetBtns}
    </div>
    <div class="preset-row">
      <span style="font-size:.62rem;font-weight:900;color:var(--yellow);margin-right:2px">🧩 TÙY CHỈNH:</span>
      <input type="text" id="customPresetName" class="preset-custom-input" value="${escapeAttr(selCustom)}" placeholder="Nhập tên preset để lưu..." maxlength="36">
      <button type="button" class="btn-mini-pill" style="border-color:var(--green);color:var(--green)" data-action="save-custom-preset" title="Lưu bộ thông số đang nhập thành preset tùy chỉnh (dùng cho cả PSO &amp; đối kháng)">💾 Lưu preset hiện tại</button>
      <select id="customPresetSelect" class="preset-custom-select" title="Chọn preset tùy chỉnh đã lưu">${customOpts}</select>
      <button type="button" class="btn-mini-pill" style="border-color:var(--glow);color:var(--glow)" data-action="load-custom-preset" title="Nạp preset đã chọn vào bảng thông số 8F">📂 Nạp vào bảng</button>
      <button type="button" class="btn-mini-pill" style="border-color:var(--pink);color:var(--pink)" data-action="del-custom-preset" title="Xóa preset đã chọn">🗑️</button>
    </div>
  </div>`;

  const subTabs = `<div class="tabs" style="margin-bottom:8px">
    <button type="button" class="tab-btn algo-main-tab ${CVN.algoTab === "chung" ? "active" : ""}" data-algo-tab="chung">🌍 Cài đặt Chung &amp; Ràng buộc</button>
    <button type="button" class="tab-btn algo-main-tab ${CVN.algoTab === "nangcao" ? "active" : ""}" data-algo-tab="nangcao">🔬 Thuật toán 8F · PSO · Lồng 12 số</button>
  </div>`;

  let bodyHtml = "";
  if (CVN.algoTab === "chung") {
    const gameCards = ["lotto", "mega", "power"].map(t => {
      const c = CVN.GAMES[t], convRange = normalizeConv30Range(g.convFreq30Target?.[t]);
      const s5k = g.sumBound5K?.[t] || DEFAULT_WEIGHTS.global.sumBound5K[t], tSum = g.ticketSum?.[t] || DEFAULT_WEIGHTS.global.ticketSum[t];
      const col = t === "lotto" ? "var(--pink)" : t === "mega" ? "var(--orange)" : "var(--glow)";
      return `<div class="settings-game-card">
        <h4 style="color:${col}"><span>🎯 ${escapeHtml(c.name)}</span><span style="font-size:.55rem;color:var(--muted)">${t === "lotto" ? "535" : t === "mega" ? "645" : "655"}</span></h4>
        <div class="algo-field" data-tooltip-id="chung_convFreq30" style="margin-bottom:5px">
          <label>QĐ 30 kỳ (Từ–Đến)</label>
          <div class="settings-range-pair">
            <input type="number" step="1" min="0" max="6" id="g_convFreq30Min_${t}" value="${convRange?.min ?? ""}" placeholder="-">
            <span style="color:var(--muted);font-size:.65rem">→</span>
            <input type="number" step="1" min="0" max="6" id="g_convFreq30Max_${t}" value="${convRange?.max ?? ""}" placeholder="-">
          </div>
        </div>
        <div class="algo-field" data-tooltip-id="chung_sumBound5K" style="margin-bottom:5px">
          <label>Tổng biên 5K (Từ–Đến)</label>
          <div class="settings-range-pair">
            <input type="number" step="1" min="0" max="30" id="g_sum5kMin_${t}" value="${s5k.min}">
            <span style="color:var(--muted);font-size:.65rem">→</span>
            <input type="number" step="1" min="0" max="30" id="g_sum5kMax_${t}" value="${s5k.max}">
          </div>
        </div>
        <div class="algo-field" data-tooltip-id="chung_ticketSum">
          <label>Tổng dãy (Từ–Đến)</label>
          <div class="settings-range-pair">
            <input type="number" step="1" min="15" max="320" id="g_tSumMin_${t}" value="${tSum.min}">
            <span style="color:var(--muted);font-size:.65rem">→</span>
            <input type="number" step="1" min="15" max="320" id="g_tSumMax_${t}" value="${tSum.max}">
          </div>
        </div>
      </div>`;
    }).join("");

    const acceptRecent = g.acceptLastDraw !== false;
    const acceptConsecutive = g.allowConsecutive !== false;
    const acceptSameTail = g.allowSameTail !== false;
    const allowSkew = g.allowSkew === true;
    const extendData = g.extendData === true;
    const extMax = Math.max(350, Math.min(3000, parseInt(g.extendedMaxDraws, 10) || 500));
    const ef = normalizeEnabledFeatures(g.enabledFeatures);
    const featMeta = [
      ["f1", "F1 · Ngắn (15K)", "Tần suất 15 kỳ gần nhất"],
      ["f2", "F2 · Trung (50K)", "Tần suất 50 kỳ gần nhất"],
      ["f3", "F3 · Dài (100K)", "Baseline 100 kỳ dài hạn"],
      ["f4", "F4 · KDE Gap", "Mật độ xác suất khoảng vắng"],
      ["f5", "F5 · Hawkes λ", "Cường độ tự kích thích Burst"],
      ["f6", "F6 · Markov 1", "Lặp trực tiếp từ kỳ trước"],
      ["f7", "F7 · Markov 2", "Chuỗi lặp 2 kỳ liên tiếp"],
      ["f8", "F8 · Co-oc", "Đồng xuất hiện với kỳ trước"]
    ];
    const activeFeatCnt = featMeta.filter(([fk]) => ef[fk]).length;
    const featCards = featMeta.map(([fk, lbl, hint]) => {
      const on = ef[fk] !== false;
      return `<label class="settings-feat-switch ${on ? "is-on" : "is-off"}" title="${escapeAttr(hint)}">
        <input type="checkbox" class="settings-feat-cb" id="g_feat_${fk}" data-feat-key="${fk}" ${on ? "checked" : ""}>
        <span class="sfs-body"><b>${escapeHtml(lbl)}</b><small>${escapeHtml(hint)}</small></span>
        <span class="sfs-state">${on ? "BẬT" : "TẮT"}</span>
      </label>`;
    }).join("");

    bodyHtml = `
      <div class="tl-note" style="border-color:var(--glow);margin-bottom:6px">📌 Bộ sinh vé 8F + <b>2-opt Local Search</b> tuân thủ nghiêm ngặt toàn bộ <b>Khóa số chính, Số ĐB, Hàng chục, Biên 5K, QĐ 30K, Tổng 5K</b> và các giới hạn cấu trúc bên dưới.</div>
      <div class="tl-sec" style="margin-top:4px">1. Ràng buộc theo 3 loại xổ số (Áp dụng cho Thuật toán CVN 8F)</div>
      <div class="settings-game-grid">${gameCards}</div>
      <div class="tl-sec">2. Tỷ lệ cấu trúc &amp; Thông số bộ sinh vé</div>
      <div class="algo-grid-3">
        ${_algoField("g_maxSameParity", "Tỷ lệ Chẵn/Lẻ tối đa", g.maxSameParity, { step: "1", min: 3, max: 6 })}
        ${_algoField("g_maxSameTail", "Cùng đuôi tối đa", g.maxSameTail, { step: "1", min: 2, max: 6 })}
        ${_algoField("g_maxSameDecade", "Cùng hàng chục tối đa", g.maxSameDecade, { step: "1", min: 2, max: 6 })}
        ${_algoField("g_maxOverlap", "Trùng tối đa giữa dãy", g.maxOverlap, { step: "1", min: 1, max: 6 })}
        ${_algoField("g_diversityPenalty", "Phạt lặp giữa dãy", g.diversityPenalty, { step: "0.05", min: 0, max: 1 })}
        ${_algoField("g_coverageTarget", "Mục tiêu phủ số", g.coverageTarget, { step: "0.05", min: 0, max: 1 })}
        ${_algoField("g_topCap", "Chặn dồn top (0 = tắt)", g.topCap ?? 0, { step: "1", min: 0, max: 6 })}
        ${_algoField("g_bestOfN", "Best-of-N ứng viên", g.bestOfN, { step: "1", min: 1, max: 100 })}
        ${_algoField("g_bestOfNAttempts", "Attempts / ứng viên", g.bestOfNAttempts, { step: "5", min: 10, max: 300 })}
        ${_algoField("g_maxAttempts", "Max Attempts (Fallback)", g.maxAttempts, { step: "50", min: 100, max: 5000 })}
        ${_algoField("g_maxSpecRepeat", "Max Số ĐB lặp", g.maxSpecRepeat, { step: "1", min: 1, max: 6 })}
        <div class="algo-field" data-tooltip-id="g_twoOptEnable"><label>2-opt Local Search</label><select id="g_twoOptEnable"><option value="true" ${g.twoOptEnable ? "selected" : ""}>Bật</option><option value="false" ${!g.twoOptEnable ? "selected" : ""}>Tắt</option></select></div>
        ${_algoField("g_twoOptIterations", "2-opt Iterations", g.twoOptIterations, { step: "1", min: 0, max: 150 })}
        ${_algoField("g_seed", "Seed (0 = Ngẫu nhiên)", g.seed, { step: "1", min: 0 })}
      </div>
      <div class="tl-sec">3. Bật / Tắt Đặc trưng (F1–F8) &amp; Quy tắc "Nhận / Loại" (mặc định = Nhận)</div>
      <div class="settings-switch-box">
        <div class="settings-recent-grid">
          <label class="settings-recent-toggle ${acceptRecent ? "is-on" : "is-off"}" data-tooltip-id="g_acceptLastDraw" title="Bật: cho phép số vừa ra ở kỳ liền trước tiếp tục xuất hiện. Tắt: loại các số vừa ra khỏi kết quả">
            <input type="checkbox" id="g_acceptLastDraw" ${acceptRecent ? "checked" : ""}>
            <div class="srt-info">
              <div class="srt-title">Nhận số kỳ trước</div>
              <div class="srt-desc">${acceptRecent ? "Cho phép số vừa ra tái xuất hiện" : "ĐANG LOẠI số vừa ra"}</div>
            </div>
            <span class="srt-badge" id="g_acceptLastDrawBadge">${acceptRecent ? "BẬT" : "TẮT"}</span>
          </label>
          <label class="settings-recent-toggle ${acceptConsecutive ? "is-on" : "is-off"}" data-tooltip-id="g_allowConsecutive" title="Bật: cho phép dãy có cặp số liền kề (vd 10 · 11). Tắt: loại dãy có số liên tiếp">
            <input type="checkbox" id="g_allowConsecutive" ${acceptConsecutive ? "checked" : ""}>
            <div class="srt-info">
              <div class="srt-title">Nhận số liên tiếp</div>
              <div class="srt-desc">${acceptConsecutive ? "Cho phép cặp 10 · 11 trong dãy" : "ĐANG LOẠI cặp 10 · 11"}</div>
            </div>
            <span class="srt-badge" id="g_allowConsecutiveBadge">${acceptConsecutive ? "BẬT" : "TẮT"}</span>
          </label>
          <label class="settings-recent-toggle ${acceptSameTail ? "is-on" : "is-off"}" data-tooltip-id="g_allowSameTail" title="Bật: cho phép dãy có 2–3 số trùng đuôi (vd 1 · 11 · 21). Tắt: loại dãy trùng đuôi">
            <input type="checkbox" id="g_allowSameTail" ${acceptSameTail ? "checked" : ""}>
            <div class="srt-info">
              <div class="srt-title">Nhận trùng đuôi</div>
              <div class="srt-desc">${acceptSameTail ? "Cho phép 2–3 số trùng đuôi" : "ĐANG LOẠI dãy trùng đuôi"}</div>
            </div>
            <span class="srt-badge" id="g_allowSameTailBadge">${acceptSameTail ? "BẬT" : "TẮT"}</span>
          </label>
          <label class="settings-recent-toggle ${allowSkew ? "is-on" : "is-off"}" data-tooltip-id="g_allowSkew" title="Bật: ưu tiên dãy lệch cao / lệch thấp. Tắt: thuật toán mặc định với dãy cân bằng">
            <input type="checkbox" id="g_allowSkew" ${allowSkew ? "checked" : ""}>
            <div class="srt-info">
              <div class="srt-title">Lệch số</div>
              <div class="srt-desc">${allowSkew ? "Ưu tiên dãy lệch cao / lệch thấp" : "Đang tắt: dãy cân bằng"}</div>
            </div>
            <span class="srt-badge" id="g_allowSkewBadge">${allowSkew ? "BẬT" : "TẮT"}</span>
          </label>
          <div class="settings-recent-cell">
            <label class="settings-recent-toggle ${extendData ? "is-on" : "is-off"}" data-tooltip-id="g_extendData" title="Mở rộng dữ liệu: giữ nhiều kỳ hơn khi đồng bộ (mặc định tắt = chỉ 350 kỳ)">
              <input type="checkbox" id="g_extendData" ${extendData ? "checked" : ""}>
              <div class="srt-info">
                <div class="srt-title">Mở rộng dữ liệu</div>
                <div class="srt-desc" id="g_extendDataDesc">${extendData ? `Giữ tới ${extMax} kỳ` : "Chỉ giữ 350 kỳ khi đồng bộ"}</div>
              </div>
              <span class="srt-badge" id="g_extendDataBadge">${extendData ? "BẬT" : "TẮT"}</span>
            </label>
            <div class="extend-data-box ${extendData ? "is-open" : ""}" id="g_extendDataBox">
              <input type="number" id="g_extendedMaxDraws" min="350" max="3000" step="50" value="${extMax}" title="Số kỳ kết quả tối đa được giữ (350–3000)">
              <span>kỳ kết quả</span>
            </div>
          </div>
        </div>
        <div class="settings-feat-head" data-tooltip-id="g_enabledFeatures">
          <span>⚙️ Công tắc bật / tắt từng đặc trưng 8F (<b id="g_activeFeatCount">${activeFeatCnt}/8</b> đang bật) <span class="tooltip-icon">?</span></span>
          <div style="display:flex;gap:4px;flex-wrap:wrap">
            <button type="button" class="btn-mini-pill" data-action="feat-enable-all" title="Bật lại toàn bộ 8 đặc trưng F1–F8">✓ Bật cả 8F</button>
          </div>
        </div>
        <div class="settings-feat-grid">${featCards}</div>
      </div>
      `;
  } else {
    const gameTabs = `<div class="tabs" style="margin-bottom:8px">
      ${["lotto", "mega", "power"].map(t => `<button type="button" class="tab-btn algo-game-tab ${game === t ? "active" : ""}" data-algo-game="${t}">${escapeHtml(gameLabels[t])}</button>`).join("")}
    </div>`;
    const rows = CVN.online[game] || [];
    const maxPeriodIdx = Math.max(0, Math.min(50, rows.length - 36));
    const psoPeriodOpts = rows.length >= 35
      ? Array.from({ length: maxPeriodIdx + 1 }, (_, i) => {
          const r = rows[i];
          const label = i === 0 ? `Kỳ mới nhất (${r?.date || "#"})` : `Kỳ -${i} (${r?.date || "#"})`;
          return `<option value="${i}">${escapeHtml(label)}</option>`;
        }).join("")
      : "<option value=\"0\">Cần ≥35 kỳ dữ liệu</option>";

    const psoState = CVN._psoLastResult && CVN._psoLastResult.gameType === game ? CVN._psoLastResult : null;
    if (CVN._psoVizOpen === undefined) CVN._psoVizOpen = Boolean(psoState?.trace || (CVN._psoJob && CVN._psoJob.running));
    const showViz = Boolean(CVN._psoVizOpen || psoState?.trace || (CVN._psoJob && CVN._psoJob.running));
    const psoStatusHtml = psoState
      ? `<span>Kết quả gần nhất: <b style="color:${psoState.hits >= (psoState.totalTargets||5) ? "var(--green)" : "var(--yellow)"}">${psoState.hits}/${psoState.totalTargets||5} số Top 10</b> · ${Odds.fmt(psoState.evals)} evals · Resets: ${psoState.resets} · LS: ${psoState.lsCalls}</span><span>Mục tiêu [${psoState.targetNums.join(" ")}]</span>`
      : `<span>Sẵn sàng tối ưu w₁..w₈ ∈ [-5, +5] để ép ${CVN.GAMES[game].size} số mục tiêu vào Top 10.</span>`;
    const savedPresetMap = (typeof loadCustomPresets === "function") ? loadCustomPresets() : {};
    const savedPresetNames = Object.keys(savedPresetMap).sort();
    const builtinPresetOpts = Object.keys(ALGO_PRESETS).map(k => `<option value="builtin:${k}">⚡ ${escapeHtml(ALGO_PRESETS[k].label)}</option>`).join("");
    const customPresetOpts = savedPresetNames.length
      ? savedPresetNames.map(n => `<option value="saved:${escapeAttr(n)}">📦 ${escapeHtml(n)}</option>`).join("")
      : `<option value="" disabled>— Chưa có preset tùy chỉnh —</option>`;
    const savedPresetOpts = `${builtinPresetOpts}<optgroup label="Preset tùy chỉnh đã lưu">${customPresetOpts}</optgroup>`;

    const efAdv = normalizeEnabledFeatures(g.enabledFeatures);
    bodyHtml = `${gameTabs}
      <details class="algo-group" open><summary>🔹 1. Tham số Trích xuất 8 Đặc trưng (F1–F8 · ${escapeHtml(CVN.GAMES[game].name)})</summary>
        <div class="algo-grid-3">
          ${_algoField("shortWin", "F1 · Cửa sổ ngắn hạn", gc.shortWin, { step: "1", min: 3, max: 60 })}
          ${_algoField("medWin", "F2 · Cửa sổ trung hạn", gc.medWin, { step: "1", min: 10, max: 150 })}
          ${_algoField("longWin", "F3 · Cửa sổ dài hạn", gc.longWin, { step: "5", min: 20, max: 350 })}
          ${_algoField("kdeBandwidth", "F4 · KDE Bandwidth", gc.kdeBandwidth, { step: "0.1", min: 0.3, max: 8.0 })}
          ${_algoField("hawkesAlpha", "F5 · Hawkes α (kích thích)", gc.hawkesAlpha, { step: "0.05", min: 0.05, max: 3.0 })}
          ${_algoField("hawkesBeta", "F5 · Hawkes β (tắt dần)", gc.hawkesBeta, { step: "0.01", min: 0.02, max: 1.0 })}
          ${_algoField("minThreshold", "Ngưỡng lọc tối thiểu", gc.minThreshold, { step: "0.02", min: 0.05, max: 0.9 })}
        </div>
      </details>
      <details class="algo-group" open><summary>🔹 2. Trọng số Ensemble w₁..w₈ ∈ [-5, +5] <span style="font-weight:400;color:var(--muted)">(Số âm = đảo ngược logic để ép số lạnh)</span></summary>
        ${_algoSliderField("w1", "w₁ · F1_FREQ_S (ngắn hạn)", gc.w1, -5, 5, 0.1, "w1", !efAdv.f1)}
        ${_algoSliderField("w2", "w₂ · F2_FREQ_M (trung hạn)", gc.w2, -5, 5, 0.1, "w2", !efAdv.f2)}
        ${_algoSliderField("w3", "w₃ · F3_FREQ_L (dài hạn)", gc.w3, -5, 5, 0.1, "w3", !efAdv.f3)}
        ${_algoSliderField("w4", "w₄ · F4_KDE_GAP (mật độ gap)", gc.w4, -5, 5, 0.1, "w4", !efAdv.f4)}
        ${_algoSliderField("w5", "w₅ · F5_HAWKES λ(t)", gc.w5, -5, 5, 0.1, "w5", !efAdv.f5)}
        ${_algoSliderField("w6", "w₆ · F6_MARKOV_1", gc.w6, -5, 5, 0.1, "w6", !efAdv.f6)}
        ${_algoSliderField("w7", "w₇ · F7_MARKOV_2", gc.w7, -5, 5, 0.1, "w7", !efAdv.f7)}
        ${_algoSliderField("w8", "w₈ · F8_COOC_LAST", gc.w8, -5, 5, 0.1, "w8", !efAdv.f8)}
      </details>
      <div class="pso-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">
          <b style="font-size:.7rem;color:var(--glow)">🧬 PSO + LOCAL SEARCH — Ép ${CVN.GAMES[game].size} SỐ VÀO TOP 10</b>
          <span style="font-size:.6rem;color:var(--muted)">Đạt ${CVN.GAMES[game].size - 1}/${CVN.GAMES[game].size} tự bật Local Search; chưa đủ tự reset swarm</span>
        </div>
        <div class="pso-step-label">1 · Cấu hình chạy</div>
        <div class="pso-controls-grid">
          <div class="algo-field"><label>Kỳ mục tiêu (Backtest)</label><select id="psoPeriodSelect">${psoPeriodOpts}</select></div>
          <div class="algo-field" data-tooltip-id="pso_swarm"><label>Swarm Size</label><select id="psoSwarmSelect"><option value="100">100 particles</option><option value="120">120 particles</option><option value="150" selected>150 particles</option><option value="180">180 particles</option><option value="200">200 particles</option></select></div>
          <div class="algo-field" data-tooltip-id="pso_evals"><label>Budget / chu kỳ</label><select id="psoBudgetSelect"><option value="2000000" selected>2.000.000 lần</option><option value="3000000">3.000.000 lần</option><option value="5000000">5.000.000 lần</option></select></div>
          <div class="algo-field"><label>Reset vô hạn (&lt;${CVN.GAMES[game].size}/${CVN.GAMES[game].size})</label><select id="psoInfiniteReset"><option value="true" selected>Bật (dừng khi đủ ${CVN.GAMES[game].size}/${CVN.GAMES[game].size} hoặc Stop)</option><option value="false">Tắt (1 chu kỳ)</option></select></div>
        </div>
        <div class="pso-step-label">2 · Nạp preset 8F đã lưu để kiểm định (tùy chọn)</div>
        <div class="pso-step-actions">
          <select id="psoSavedPresetSelect" class="count-select" style="min-width:170px" title="Preset tùy chỉnh 8F đã lưu trong trình duyệt">${savedPresetOpts}</select>
          <button type="button" class="btn-export-premium" data-action="pso-load-saved" style="height:24px;padding:0 9px;font-size:.62rem;border-color:var(--glow);color:var(--glow)">📥 Nạp vào PSO</button>
          <button type="button" class="btn-export-premium" data-action="pso-preset-backtest" style="height:24px;padding:0 9px;font-size:.62rem;border-color:var(--yellow);color:var(--yellow)" title="Chạy thử preset đang chọn trên ~60 kỳ gần nhất (chỉ dùng dữ liệu cũ hơn) để xem có đáng chạy PSO lại không">🔁 Backtest preset</button>
          <span style="font-size:.58rem;color:var(--muted)">Chọn preset hệ thống hoặc tùy chỉnh → bấm <b>Backtest preset</b> để chấm thử, hoặc <b>Nạp vào PSO</b> rồi Chạy; chỉ Áp dụng khi kết quả đạt mục tiêu.</span>
        </div>
        <div class="pso-step-label">3 · Chạy tối ưu</div>
        <div class="pso-step-actions">
          <button type="button" class="btn-export-premium" id="psoStartBtn" data-action="pso-start" style="height:26px;padding:0 12px;font-size:.66rem;border-color:var(--green);color:var(--green)">▶ Chạy PSO + Local Search</button>
          <button type="button" class="btn-clear-premium hidden" id="psoStopBtn" data-action="pso-stop" style="height:26px;padding:0 10px;font-size:.66rem">⏹ Dừng</button>
          <button type="button" class="btn-export-premium" id="psoVizToggleBtn" data-action="pso-toggle-viz" style="height:26px;padding:0 10px;font-size:.64rem;margin-left:auto;border-color:var(--line);color:var(--muted)">${showViz ? "▾ Ẩn trực quan" : "▸ Xem trực quan từng bước"}</button>
        </div>
        <div class="pso-step-label">4 · Kết quả &amp; lưu</div>
        <div class="pso-step-actions">
          <button type="button" class="btn-export-premium ${psoState ? "" : "hidden"}" id="psoApplyBtn" data-action="pso-apply" style="height:26px;padding:0 12px;font-size:.66rem;border-color:var(--yellow);color:var(--yellow)" title="Ghi trọng số vào cài đặt đài đang chọn và lưu thành preset tùy chỉnh">💾 Áp dụng kết quả &amp; lưu preset</button>
          <button type="button" class="btn-clear-premium" id="psoResetBtn" data-action="pso-reset" style="height:26px;padding:0 10px;font-size:.64rem" title="Chỉ xóa kết quả PSO đang hiển thị (không xóa preset &amp; lịch sử)">🧹 Xóa kết quả trên màn hình</button>
          <span style="font-size:.58rem;color:var(--muted)">Mỗi lần chạy tự lưu 1 dòng lịch sử bên dưới.</span>
        </div>
        <div class="pso-progress-track"><div class="pso-progress-fill" id="psoProgressBar" style="width:${psoState ? 100 : 0}%"></div></div>
        <div class="pso-status-line" id="psoStatusLine">${psoStatusHtml}</div>
        <div id="psoRunsArea">${psoRunsTableHtml(game)}</div>
        <div id="psoBacktestOut" class="pso-backtest-out hidden"></div>
        <div id="psoVisualizerPanel" class="pso-viz-panel ${showViz ? "" : "hidden"}">
          <div id="psoPipelineStrip" class="pso-pipeline"></div>
          <div class="pso-viz-grid">
            <div class="pso-viz-card">
              <div class="pso-viz-card-head">
                <span style="color:var(--glow)">1. QUỸ ĐẠO HỘI TỤ FITNESS &amp; LOCAL SEARCH</span>
                <span id="psoConvMeta" class="pso-viz-meta">gBest vs Avg Swarm</span>
              </div>
              <canvas id="psoConvCanvas" class="pso-canvas" width="460" height="156"></canvas>
            </div>
            <div class="pso-viz-card">
              <div class="pso-viz-card-head">
                <span style="color:#f472b6">2. PHÂN BỐ HẠT 2D &amp; TRỌNG SỐ w₁..w₈</span>
                <span id="psoSwarmMeta" class="pso-viz-meta">Định hướng về gBest</span>
              </div>
              <canvas id="psoSwarmCanvas" class="pso-canvas" width="460" height="156"></canvas>
            </div>
          </div>
          <div id="psoTop10Board" class="pso-top10-board"></div>
          <div id="psoStepTimeline" class="pso-timeline-grid"></div>
        </div>
      </div>
      <details class="algo-group"><summary>🎯 3. Kiến trúc riêng Lồng 12 Số (9F · Markov B3 · Pair Lift · L2 = 0.01 · w ∈ [-3, +3])</summary>
        <div class="algo-grid-3" style="margin-bottom:6px">
          ${_algoField("s12_shortWin", "12S · Ngắn hạn F1", s12.shortWin, { step: "1", min: 3, max: 40, tooltipId: "shortWin" })}
          ${_algoField("s12_medWin", "12S · Trung hạn F2", s12.medWin, { step: "1", min: 10, max: 100, tooltipId: "medWin" })}
          ${_algoField("s12_longWin", "12S · Dài hạn F3", s12.longWin, { step: "5", min: 20, max: 300, tooltipId: "longWin" })}
          ${_algoField("s12_kdeBandwidth", "12S · KDE bw (1.0)", s12.kdeBandwidth, { step: "0.1", min: 0.2, max: 5.0, tooltipId: "kdeBandwidth" })}
          ${_algoField("s12_hawkesAlpha", "12S · Hawkes α (0.9)", s12.hawkesAlpha, { step: "0.05", min: 0.05, max: 3.0, tooltipId: "hawkesAlpha" })}
          ${_algoField("s12_hawkesBeta", "12S · Hawkes β (0.20)", s12.hawkesBeta, { step: "0.02", min: 0.02, max: 1.0, tooltipId: "hawkesBeta" })}
          ${_algoField("s12_l2Reg", "12S · L2 Regularization", s12.l2Reg, { step: "0.005", min: 0, max: 0.5, tooltipId: "spec12_l2Reg" })}
          ${_algoField("s12_minThreshold", "12S · Ngưỡng lọc", s12.minThreshold, { step: "0.02", min: 0.05, max: 0.9, tooltipId: "minThreshold" })}
        </div>
        ${_algoSliderField("s12_w1", "w₁ · F1_FREQ_S (ngắn hạn)", s12.w1, -3, 3, 0.1, "w1")}
        ${_algoSliderField("s12_w2", "w₂ · F2_FREQ_M (trung hạn)", s12.w2, -3, 3, 0.1, "w2")}
        ${_algoSliderField("s12_w3", "w₃ · F3_FREQ_L (dài hạn)", s12.w3, -3, 3, 0.1, "w3")}
        ${_algoSliderField("s12_w4", "w₄ · F4_KDE_GAP (mật độ gap)", s12.w4, -3, 3, 0.1, "w4")}
        ${_algoSliderField("s12_w5", "w₅ · F5_HAWKES (cường độ burst)", s12.w5, -3, 3, 0.1, "w5")}
        ${_algoSliderField("s12_w6", "w₆ · F6_MARKOV_1", s12.w6, -3, 3, 0.1, "w6")}
        ${_algoSliderField("s12_w7", "w₇ · F7_MARKOV_2", s12.w7, -3, 3, 0.1, "w7")}
        ${_algoSliderField("s12_w8", "w₈ · F8_MARKOV_3 (12³)", s12.w8, -3, 3, 0.1, "w6")}
        ${_algoSliderField("s12_w9", "w₉ · F9_PAIR_LIFT", s12.w9, -3, 3, 0.1, "w8")}
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px">
          <button type="button" class="btn-export-premium" data-action="open-l12-pso" style="height:24px;padding:0 10px;font-size:.63rem;border-color:var(--green);color:var(--green)">🧬 PSO 12 số &amp; Preset (CV 80/20)</button>
          <span style="font-size:.6rem;color:var(--muted)">Mở bảng Preset 12: tạo bằng PSO + kiểm chứng 20% kỳ ẩn, tích ô để Áp dụng / Xóa, kèm nút Reset.</span>
        </div>
      </details>`;
  }

  const footerBar = `<div class="settings-footer-bar">
    <span style="font-size:.58rem;color:var(--muted);margin-right:auto">⚡ Ô số/thanh trượt tự áp dụng sau ~0.8 giây (không cần bấm Lưu)</span>
    <button type="button" class="btn-export-premium settings-footer-btn" data-action="import-weights" style="border-color:var(--glow);color:var(--glow)">📥 IMPORT JSON</button>
    <button type="button" class="btn-export-premium settings-footer-btn" data-action="export-weights" style="border-color:var(--yellow);color:var(--yellow)">📤 XUẤT JSON</button>
    <button type="button" class="btn-clear-premium settings-footer-btn" data-action="reset-algo">🔄 MẶC ĐỊNH</button>
    <button type="button" class="btn-grant-action settings-footer-btn" data-action="save-algo">💾 LƯU CÀI ĐẶT</button>
  </div>`;

  pane.innerHTML = presetBar + subTabs + bodyHtml + footerBar;
  if (typeof syncThemeModeUI === "function") syncThemeModeUI();
  const psoStateAfter = CVN._psoLastResult && CVN._psoLastResult.gameType === game ? CVN._psoLastResult : null;
  if (CVN.algoTab !== "chung" && (CVN._psoVizOpen || psoStateAfter?.trace || (CVN._psoJob && CVN._psoJob.running))) {
    requestAnimationFrame(() => {
      if (psoStateAfter?.trace) renderPsoVisualizer(psoStateAfter.trace);
      else renderPsoVisualizerEmpty();
    });
  }
}

document.addEventListener("input", e => {
  const t = e.target; if (!t) return;
  let liveEl = t;
  if (t.dataset && t.dataset.syncTarget) {
    const numEl = document.getElementById(t.dataset.syncTarget);
    if (numEl) numEl.value = t.value;
    liveEl = numEl || t;
  } else if (t.dataset && t.dataset.syncRange) {
    const rEl = document.getElementById(t.dataset.syncRange);
    if (rEl && Number.isFinite(parseFloat(t.value))) rEl.value = t.value;
  }
  if (typeof isAlgoNumberInput === "function" && isAlgoNumberInput(liveEl)) {
    if (_algoLiveTimer) clearTimeout(_algoLiveTimer);
    _algoLiveTimer = setTimeout(applyAlgoSettingsLive, 800);
  }
});

document.addEventListener("change", e => {
  const t = e.target; if (!t) return;
  if (t.id === "g_acceptLastDraw" || t.id === "g_allowConsecutive" || t.id === "g_allowSameTail" || t.id === "g_allowSkew") {
    const isConsec=t.id==="g_allowConsecutive", isTail=t.id==="g_allowSameTail", isSkew=t.id==="g_allowSkew";
    const key=isConsec?"allowConsecutive":(isTail?"allowSameTail":(isSkew?"allowSkew":"acceptLastDraw"));
    const on = !!t.checked;
    /* Bật = cho phép (nhận) đặc điểm; Tắt = loại trừ */
    CVN.weights.global[key] = on;
    saveWeights(CVN.weights); invalidateFeasibleScoreCache();
    if (t.id === "g_acceptLastDraw") refilterFeasibleSilently();
    const wrap = t.closest(".settings-recent-toggle");
    if (wrap) {
      wrap.classList.toggle("is-on", on);
      wrap.classList.toggle("is-off", !on);
      const desc = wrap.querySelector(".srt-desc");
      if(desc){
        desc.innerHTML=isConsec?(on?"Cho phép cặp 10 · 11 trong dãy":"ĐANG LOẠI cặp 10 · 11"):(isTail?(on?"Cho phép 2–3 số trùng đuôi":"ĐANG LOẠI dãy trùng đuôi"):(isSkew?(on?"Ưu tiên dãy lệch cao / lệch thấp":"Đang tắt: dãy cân bằng"):(on?"Cho phép số vừa ra tái xuất hiện":"ĐANG LOẠI số vừa ra")));
      }
      const bdg=document.getElementById(t.id+"Badge");
      if(bdg) bdg.textContent=on?"BẬT":"TẮT";
    }
    const msg=isConsec?(on?"Đã bật Nhận số liên tiếp: cho phép cặp liền kề":"Đã tắt: loại dãy có số liên tiếp"):(isTail?(on?"Đã bật Nhận trùng đuôi: cho phép 2–3 số trùng đuôi":"Đã tắt: loại dãy trùng đuôi"):(isSkew?(on?"Đã bật Lệch số: dãy xen kẽ lệch cao / lệch thấp":"Đã tắt Lệch số: dãy trở lại cân bằng"):(on?"Đã bật Nhận số kỳ trước: số vừa ra được tái xuất hiện":"Đã tắt: loại số mới ra kỳ trước")));
    Utils.toast(msg,"info",2200);
  } else if (t.id === "g_extendData") {
    const on = !!t.checked;
    CVN.weights.global.extendData = on;
    saveWeights(CVN.weights); invalidateFeasibleScoreCache();
    const wrap = t.closest(".settings-recent-toggle");
    if (wrap) { wrap.classList.toggle("is-on", on); wrap.classList.toggle("is-off", !on); }
    const bdg = document.getElementById("g_extendDataBadge"); if (bdg) bdg.textContent = on ? "BẬT" : "TẮT";
    const box = document.getElementById("g_extendDataBox"); if (box) box.classList.toggle("is-open", on);
    const lim = Math.max(350, Math.min(3000, parseInt(CVN.weights.global.extendedMaxDraws, 10) || 500));
    const desc = document.getElementById("g_extendDataDesc"); if (desc) desc.textContent = on ? `Giữ tới ${lim} kỳ` : "Chỉ giữ 350 kỳ khi đồng bộ";
    if (typeof validateBounds === "function") validateBounds();
    Utils.toast(on ? `Đã bật Mở rộng dữ liệu — giữ tới ${lim} kỳ khi đồng bộ` : "Đã tắt Mở rộng dữ liệu — chỉ giữ 350 kỳ khi đồng bộ", "info", 2400);
  } else if (t.id === "g_extendedMaxDraws") {
    let v = parseInt(t.value, 10);
    if (!Number.isFinite(v)) v = 500;
    v = Utils.clamp(v, 350, 3000);
    t.value = v;
    CVN.weights.global.extendedMaxDraws = v;
    saveWeights(CVN.weights);
    const desc = document.getElementById("g_extendDataDesc");
    if (desc && CVN.weights.global.extendData === true) desc.textContent = `Giữ tới ${v} kỳ`;
    if (typeof validateBounds === "function") validateBounds();
    Utils.toast(`Giới hạn dữ liệu: giữ tối đa ${v} kỳ thành tích`, "info", 2000);
  } else if (t.classList && t.classList.contains("settings-feat-cb")) {
    const cbs = [...document.querySelectorAll(".settings-feat-cb")];
    const onCount = cbs.filter(c => c.checked).length;
    if (onCount === 0) {
      t.checked = true;
      Utils.toast("Phải giữ ít nhất 1 đặc trưng (F1–F8) đang bật", "warning", 2200);
      return;
    }
    const ef = normalizeEnabledFeatures(CVN.weights.global.enabledFeatures);
    cbs.forEach(c => {
      const fk = c.dataset.featKey;
      if (fk) ef[fk] = !!c.checked;
      const card = c.closest(".settings-feat-switch");
      if (card) {
        card.classList.toggle("is-on", c.checked);
        card.classList.toggle("is-off", !c.checked);
        const st = card.querySelector(".sfs-state");
        if (st) st.textContent = c.checked ? "BẬT" : "TẮT";
      }
    });
    CVN.weights.global.enabledFeatures = ef;
    saveWeights(CVN.weights); invalidateFeasibleScoreCache();
    refilterFeasibleSilently();
    const cntEl = document.getElementById("g_activeFeatCount");
    if (cntEl) cntEl.textContent = `${onCount}/8`;
  } else if (t.id === "feasiblePresetSelect") {
    /* Đồng bộ nhánh preset với ô thuật toán để LỌC, ma trận và dự đoán dùng cùng một bộ trọng số */
    const v = t.value || "custom";
    const algoSel = document.getElementById("algoSelect");
    if (algoSel) {
      const target = v === "custom" ? "algo1" : (v.startsWith("saved:") ? "algo1_custom:" + v.slice(6) : "algo1_" + v);
      if ([...algoSel.options].some(o => o.value === target)) algoSel.value = target;
      if (typeof saveTabState === "function") saveTabState();
    }
    const fbt = CVN.feasible?.[CVN.currentType];
    if (fbt && fbt.calculatedMain?.length) Actions["calc-feasible"]?.();
    else Utils.toast("Đã chọn nhánh trọng số — bấm ⚡ LỌC để áp dụng", "info", 2000);
  } else if (t.id === "feasiblePeriodSelect") {
    if (!CVN.filterUI) CVN.filterUI = {};
    CVN.filterUI.period = t.value || "30";
    refilterFeasibleSilently();
  } else if (t.id === "fltAllowHiddenCb") {
    setAllowHiddenSelect(!!t.checked);
  } else if (t.id === "g_twoOptEnable") {
    /* Select 2-opt trước đây không được lưu tức thời (chỉ ăn khi bấm 💾) */
    applyAlgoSettingsLive();
    Utils.toast(t.value === "true" ? "Đã bật 2-opt Local Search" : "Đã tắt 2-opt Local Search", "info", 1800);
  } else if (typeof isAlgoNumberInput === "function" && isAlgoNumberInput(t)) {
    applyAlgoSettingsLive();
  }
});

Actions["feat-enable-all"] = function () {
  CVN.weights.global.enabledFeatures = { f1: true, f2: true, f3: true, f4: true, f5: true, f6: true, f7: true, f8: true };
  saveWeights(CVN.weights); invalidateFeasibleScoreCache();
  refilterFeasibleSilently();
  document.querySelectorAll(".settings-feat-cb").forEach(c => {
    c.checked = true;
    const card = c.closest(".settings-feat-switch");
    if (card) {
      card.classList.add("is-on"); card.classList.remove("is-off");
      const st = card.querySelector(".sfs-state"); if (st) st.textContent = "BẬT";
    }
  });
  const cntEl = document.getElementById("g_activeFeatCount");
  if (cntEl) cntEl.textContent = "8/8";
  Utils.toast("Đã bật lại toàn bộ 8 đặc trưng (F1–F8)", "success", 1800);
};
Actions["open-algo-settings"] = function () { openHub("settings"); };
Actions["algo-tab"] = el => { CVN.algoTab = el.dataset.algoTab; if (Hub.tab === "settings") renderAlgoSettings(); else openHub("settings"); };
Actions["algo-game"] = el => { CVN.algoGame = el.dataset.algoGame; if (Hub.tab === "settings") renderAlgoSettings(); };

function readAlgoFormWeights() {
  const gv = (id, fallback) => { const v = parseFloat(document.getElementById(id)?.value); return Number.isFinite(v) ? v : fallback; };
  const w = JSON.parse(JSON.stringify(CVN.weights)), tab = CVN.algoTab, game = CVN.algoGame;
  if (tab === "chung") {
    const g = w.global;
    const convRanges = {};
    for (const t of ["lotto", "mega", "power"]) {
      const elMin = document.getElementById(`g_convFreq30Min_${t}`);
      const elMax = document.getElementById(`g_convFreq30Max_${t}`);
      if (!elMin && !elMax) { convRanges[t] = normalizeConv30Range(g.convFreq30Target?.[t]); continue; }
      const rawMin = elMin?.value.trim() || "", rawMax = elMax?.value.trim() || "";
      const min = rawMin === "" ? null : Number(rawMin), max = rawMax === "" ? null : Number(rawMax);
      if ([min, max].filter(v => v !== null).some(v => !Number.isInteger(v) || v < 0 || v > 6)) {
        Utils.toast(`QĐ 30K của ${CVN.GAMES[t].name} phải nằm trong 0–6`, "warning");
        return null;
      }
      if (min !== null || max !== null) {
        const a = min ?? max, b = max ?? min;
        convRanges[t] = { min: Math.min(a, b), max: Math.max(a, b) };
      } else convRanges[t] = null;
    }
    ["lotto", "mega", "power"].forEach(t => {
      g.convFreq30Target[t] = convRanges[t];
      const sMin = Math.max(0, Math.round(gv(`g_sum5kMin_${t}`, g.sumBound5K[t].min)));
      const sMax = Math.max(sMin, Math.round(gv(`g_sum5kMax_${t}`, g.sumBound5K[t].max)));
      g.sumBound5K[t] = { min: sMin, max: sMax };
      const tMin = Math.max(15, Math.round(gv(`g_tSumMin_${t}`, g.ticketSum[t].min)));
      const tMax = Math.max(tMin, Math.round(gv(`g_tSumMax_${t}`, g.ticketSum[t].max)));
      g.ticketSum[t] = { min: tMin, max: tMax };
    });
    g.maxSameParity = Math.round(gv("g_maxSameParity", g.maxSameParity));
    g.maxSameTail = Math.round(gv("g_maxSameTail", g.maxSameTail));
    g.maxSameDecade = Math.round(gv("g_maxSameDecade", g.maxSameDecade));
    g.maxOverlap = Math.round(gv("g_maxOverlap", g.maxOverlap));
    g.diversityPenalty = gv("g_diversityPenalty", g.diversityPenalty);
    g.coverageTarget = gv("g_coverageTarget", g.coverageTarget);
    g.topCap = Math.max(0, Math.min(6, Math.round(gv("g_topCap", g.topCap ?? 0))));
    g.bestOfN = Math.max(1, Math.round(gv("g_bestOfN", g.bestOfN)));
    g.bestOfNAttempts = Math.max(10, Math.round(gv("g_bestOfNAttempts", g.bestOfNAttempts)));
    g.maxAttempts = Math.max(100, Math.round(gv("g_maxAttempts", g.maxAttempts)));
    g.maxSpecRepeat = Math.max(1, Math.round(gv("g_maxSpecRepeat", g.maxSpecRepeat)));
    const twoOptEl = document.getElementById("g_twoOptEnable");
    if (twoOptEl) g.twoOptEnable = twoOptEl.value === "true";
    g.twoOptIterations = Math.max(0, Math.round(gv("g_twoOptIterations", g.twoOptIterations)));
    g.seed = Math.max(0, Math.round(gv("g_seed", g.seed)));
    const recEl = document.getElementById("g_acceptLastDraw");
    if (recEl) g.acceptLastDraw = !!recEl.checked;
    const consEl = document.getElementById("g_allowConsecutive");
    if(consEl) g.allowConsecutive = !!consEl.checked;
    const tailEl = document.getElementById("g_allowSameTail");
    if(tailEl) g.allowSameTail = !!tailEl.checked;
    const skewEl = document.getElementById("g_allowSkew");
    if(skewEl) g.allowSkew = !!skewEl.checked;
    const extEl = document.getElementById("g_extendData");
    if (extEl) g.extendData = !!extEl.checked;
    const extMaxEl = document.getElementById("g_extendedMaxDraws");
    if (extMaxEl) g.extendedMaxDraws = Math.max(350, Math.min(3000, parseInt(extMaxEl.value, 10) || 500));
    const featCbs = [...document.querySelectorAll(".settings-feat-cb")];
    if (featCbs.length) {
      const nextEf = normalizeEnabledFeatures(g.enabledFeatures);
      let anyFeat = false;
      featCbs.forEach(cb => {
        const fk = cb.dataset.featKey;
        if (fk) { nextEf[fk] = !!cb.checked; if (cb.checked) anyFeat = true; }
      });
      if (!anyFeat) {
        Utils.toast("Phải bật ít nhất 1 đặc trưng (F1–F8)", "warning");
        return null;
      }
      g.enabledFeatures = nextEf;
    }
  } else {
    w.games[game] = _migrateGameWeights({
      shortWin: gv("shortWin", w.games[game].shortWin),
      medWin: gv("medWin", w.games[game].medWin),
      longWin: gv("longWin", w.games[game].longWin),
      kdeBandwidth: gv("kdeBandwidth", w.games[game].kdeBandwidth),
      hawkesAlpha: gv("hawkesAlpha", w.games[game].hawkesAlpha),
      hawkesBeta: gv("hawkesBeta", w.games[game].hawkesBeta),
      w1: gv("w1", w.games[game].w1),
      w2: gv("w2", w.games[game].w2),
      w3: gv("w3", w.games[game].w3),
      w4: gv("w4", w.games[game].w4),
      w5: gv("w5", w.games[game].w5),
      w6: gv("w6", w.games[game].w6),
      w7: gv("w7", w.games[game].w7),
      w8: gv("w8", w.games[game].w8),
      minThreshold: gv("minThreshold", w.games[game].minThreshold)
    }, DEFAULT_WEIGHTS.games[game]);

    if (document.getElementById("s12_shortWin")) {
      const def12 = DEFAULT_WEIGHTS.spec12;
      const cur12 = w.spec12 || def12;
      w.spec12 = _migrateSpec12Weights({
        shortWin: gv("s12_shortWin", cur12.shortWin),
        medWin: gv("s12_medWin", cur12.medWin),
        longWin: gv("s12_longWin", cur12.longWin),
        kdeBandwidth: gv("s12_kdeBandwidth", cur12.kdeBandwidth),
        hawkesAlpha: gv("s12_hawkesAlpha", cur12.hawkesAlpha),
        hawkesBeta: gv("s12_hawkesBeta", cur12.hawkesBeta),
        l2Reg: gv("s12_l2Reg", cur12.l2Reg),
        w1: gv("s12_w1", cur12.w1),
        w2: gv("s12_w2", cur12.w2),
        w3: gv("s12_w3", cur12.w3),
        w4: gv("s12_w4", cur12.w4),
        w5: gv("s12_w5", cur12.w5),
        w6: gv("s12_w6", cur12.w6),
        w7: gv("s12_w7", cur12.w7),
        w8: gv("s12_w8", cur12.w8),
        w9: gv("s12_w9", cur12.w9),
        minThreshold: gv("s12_minThreshold", cur12.minThreshold)
      }, def12);
    }
  }
  return w;
}

function drawPsoConvergenceCanvas(canvas, trace) {
  if (!canvas || !trace) return;
  const hist = trace.convHistory || [];
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const Wpx = Math.max(250, Math.round(rect.width || canvas.clientWidth || 360));
  const Hpx = Math.max(130, Math.round(rect.height || canvas.clientHeight || 156));
  canvas.width = Wpx * dpr; canvas.height = Hpx * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, Wpx, Hpx);

  const pad = { l: 38, r: 12, t: 16, b: 22 };
  const cw = Math.max(40, Wpx - pad.l - pad.r);
  const ch = Math.max(30, Hpx - pad.t - pad.b);

  const darkPlot = typeof isAnalyticsDarkSurface === "function" ? isAnalyticsDarkSurface() : true;
  const axisCol = darkPlot ? "#94a3b8" : "#475569";
  const gridCol = darkPlot ? "rgba(148,163,184,0.12)" : "rgba(100,116,139,0.22)";
  const avgLineCol = darkPlot ? "rgba(148,163,184,0.55)" : "rgba(100,116,139,0.72)";
  const lineCol = darkPlot ? "#00f2fe" : "#0284c7";
  const pinkCol = darkPlot ? "#ff4da6" : "#db2777";
  const amberCol = darkPlot ? "#ffab00" : "#b45309";
  const greenCol = darkPlot ? "#00ff66" : "#059669";

  if (hist.length < 1) {
    ctx.fillStyle = axisCol;
    ctx.font = "11px sans-serif";
    ctx.fillText("Chưa có dữ liệu hội tụ — bấm Chạy PSO để theo dõi.", pad.l, pad.t + ch / 2);
    return;
  }

  let minF = Infinity, maxF = -Infinity;
  for (let i = 0; i < hist.length; i++) {
    minF = Math.min(minF, hist[i].fit, hist[i].avgFit ?? hist[i].fit);
    maxF = Math.max(maxF, hist[i].fit, hist[i].avgFit ?? hist[i].fit);
  }
  if (!Number.isFinite(minF)) { minF = 0; maxF = 500; }
  const fMin = Math.floor(Math.min(minF, 0) / 50) * 50;
  const fMax = Math.max(fMin + 100, Math.ceil((maxF + 20) / 50) * 50);
  const maxEv = Math.max(hist[hist.length - 1].evals, 1);

  const xOf = ev => pad.l + (ev / maxEv) * cw;
  const yOf = f => pad.t + ch - ((f - fMin) / Math.max(1, fMax - fMin)) * ch;

  // Grid & hit threshold guides (100..500)
  ctx.strokeStyle = gridCol;
  ctx.lineWidth = 1;
  for (let g = 0; g <= 4; g++) {
    const y = pad.t + (ch * g) / 4;
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + cw, y); ctx.stroke();
  }
  ctx.strokeStyle = darkPlot ? "rgba(148,163,184,0.35)" : "rgba(100,116,139,0.45)";
  ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, pad.t + ch); ctx.lineTo(pad.l + cw, pad.t + ch); ctx.stroke();

  // Avg swarm fitness curve
  if (hist.length > 1) {
    ctx.save();
    ctx.strokeStyle = avgLineCol;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    for (let i = 0; i < hist.length; i++) {
      const x = xOf(hist[i].evals), y = yOf(hist[i].avgFit ?? hist[i].fit);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // gBest fitness area fill & line
  const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ch);
  grad.addColorStop(0, darkPlot ? "rgba(0, 242, 254, 0.28)" : "rgba(2, 132, 199, 0.22)");
  grad.addColorStop(1, darkPlot ? "rgba(0, 242, 254, 0.0)" : "rgba(2, 132, 199, 0.0)");
  ctx.beginPath();
  ctx.moveTo(xOf(hist[0].evals), pad.t + ch);
  for (let i = 0; i < hist.length; i++) ctx.lineTo(xOf(hist[i].evals), yOf(hist[i].fit));
  ctx.lineTo(xOf(hist[hist.length - 1].evals), pad.t + ch);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < hist.length; i++) {
    const x = xOf(hist[i].evals), y = yOf(hist[i].fit);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // Milestones: Local Search markers (pink) & Swarm Reset dashed lines (amber)
  for (let i = 0; i < hist.length; i++) {
    const pt = hist[i];
    const x = xOf(pt.evals), y = yOf(pt.fit);
    if (pt.phase === "reset") {
      ctx.save();
      ctx.strokeStyle = darkPlot ? "rgba(255,171,0,0.55)" : "rgba(180,83,9,0.5)";
      ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ch); ctx.stroke();
      ctx.restore();
    } else if (pt.phase === "ls") {
      ctx.fillStyle = pinkCol;
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = darkPlot ? "#fff" : "#0f172a"; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  // Latest point badge
  const last = hist[hist.length - 1];
  const lx = xOf(last.evals), ly = yOf(last.fit);
  ctx.fillStyle = last.hits >= 5 ? greenCol : amberCol;
  ctx.beginPath(); ctx.arc(lx, ly, 4.5, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = axisCol;
  ctx.font = "10px Consolas, monospace";
  ctx.textAlign = "right";
  ctx.fillText(String(fMax), pad.l - 4, pad.t + 8);
  ctx.fillText(String(fMin), pad.l - 4, pad.t + ch);
  ctx.textAlign = "left";
  ctx.fillText("eval=0", pad.l, Hpx - 6);
  ctx.textAlign = "right";
  ctx.fillText(`${Odds.fmt(last.evals)} evals`, pad.l + cw, Hpx - 6);

  // Legend
  ctx.textAlign = "left";
  ctx.fillStyle = lineCol; ctx.fillText("— gBest", pad.l + 6, pad.t + 10);
  ctx.fillStyle = axisCol; ctx.fillText("-- Avg", pad.l + 58, pad.t + 10);
  ctx.fillStyle = pinkCol; ctx.fillText("● LocalSearch", pad.l + 104, pad.t + 10);
}

function drawPsoSwarmCanvas(canvas, trace) {
  if (!canvas || !trace) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const Wpx = Math.max(250, Math.round(rect.width || canvas.clientWidth || 360));
  const Hpx = Math.max(130, Math.round(rect.height || canvas.clientHeight || 156));
  canvas.width = Wpx * dpr; canvas.height = Hpx * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, Wpx, Hpx);

  const darkPlot = typeof isAnalyticsDarkSurface === "function" ? isAnalyticsDarkSurface() : true;
  const axisCol = darkPlot ? "#94a3b8" : "#475569";
  const boxFill = darkPlot ? "rgba(15, 23, 42, 0.55)" : "rgba(241, 245, 249, 0.92)";
  const boxStroke = darkPlot ? "rgba(148,163,184,0.28)" : "rgba(100,116,139,0.36)";
  const ptCol = darkPlot ? "rgba(0, 242, 254, 0.55)" : "rgba(2, 132, 199, 0.68)";
  const gBestFill = darkPlot ? "#00ff66" : "#059669";
  const trackBg = darkPlot ? "rgba(30,41,59,0.5)" : "rgba(203,213,225,0.65)";
  const posBar = darkPlot ? "#00f2fe" : "#0284c7";
  const negBar = darkPlot ? "#ff4da6" : "#db2777";
  const posTxt = darkPlot ? "#7df9ff" : "#0369a1";
  const negTxt = darkPlot ? "#ff80bf" : "#be185d";

  // Left half: 2D particle scatter [-5, 5] x [-5, 5]; Right half: w1..w8 bar vector [-5, +5]
  const splitX = Math.round(Wpx * 0.46);
  const pad = { l: 24, r: 8, t: 16, b: 20 };
  const boxSize = Math.max(70, Math.min(splitX - pad.l - pad.r, Hpx - pad.t - pad.b));
  const ox = pad.l + Math.max(0, Math.floor((splitX - pad.l - pad.r - boxSize) / 2));
  const oy = pad.t + Math.max(0, Math.floor((Hpx - pad.t - pad.b - boxSize) / 2));

  // Search box [-5, +5]
  ctx.fillStyle = boxFill;
  ctx.fillRect(ox, oy, boxSize, boxSize);
  ctx.strokeStyle = boxStroke;
  ctx.lineWidth = 1;
  ctx.strokeRect(ox, oy, boxSize, boxSize);
  // Zero crosshairs
  const cx0 = ox + boxSize / 2, cy0 = oy + boxSize / 2;
  ctx.beginPath();
  ctx.moveTo(ox, cy0); ctx.lineTo(ox + boxSize, cy0);
  ctx.moveTo(cx0, oy); ctx.lineTo(cx0, oy + boxSize);
  ctx.stroke();

  const mapPt = v => ((Utils.clamp(v, -5, 5) + 5) / 10);
  const pts = trace.particles || [];
  for (let i = 0; i < pts.length; i++) {
    const px = ox + mapPt(pts[i].x) * boxSize;
    const py = oy + (1 - mapPt(pts[i].y)) * boxSize;
    ctx.fillStyle = ptCol;
    ctx.beginPath(); ctx.arc(px, py, 2.3, 0, Math.PI * 2); ctx.fill();
  }
  if (trace.gBestPt) {
    const gx = ox + mapPt(trace.gBestPt.x) * boxSize;
    const gy = oy + (1 - mapPt(trace.gBestPt.y)) * boxSize;
    ctx.fillStyle = gBestFill;
    ctx.beginPath(); ctx.arc(gx, gy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = darkPlot ? "#fff" : "#0f172a"; ctx.lineWidth = 1.4; ctx.stroke();
  }

  ctx.fillStyle = axisCol;
  ctx.font = "9px Consolas, monospace";
  ctx.textAlign = "center";
  ctx.fillText(trace.axisLabels?.[0] || "wA", ox + boxSize / 2, oy + boxSize + 12);
  ctx.textAlign = "left";
  ctx.fillText(trace.axisLabels?.[1] || "wB", ox, oy - 4);

  // Right half: Diverging bars w1..w8 [-5, +5]
  const weights = trace.weights || [];
  const barAreaX = splitX + 12;
  const barAreaW = Math.max(70, Wpx - barAreaX - 10);
  const labelW = 26, valW = 36;
  const trackW = Math.max(30, barAreaW - labelW - valW);
  const zeroX = barAreaX + labelW + trackW / 2;
  const rowH = (Hpx - 18) / Math.max(1, weights.length);

  ctx.strokeStyle = darkPlot ? "rgba(148,163,184,0.35)" : "rgba(100,116,139,0.45)";
  ctx.beginPath(); ctx.moveTo(zeroX, 8); ctx.lineTo(zeroX, Hpx - 10); ctx.stroke();

  const wNames = ["w₁", "w₂", "w₃", "w₄", "w₅", "w₆", "w₇", "w₈"];
  for (let d = 0; d < weights.length; d++) {
    const val = weights[d] || 0;
    const ry = 10 + d * rowH;
    const bh = Math.max(5, Math.min(10, rowH - 4));
    const by = ry + (rowH - bh) / 2;
    const len = (Math.abs(val) / 5) * (trackW / 2);

    ctx.fillStyle = axisCol;
    ctx.font = "10px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.fillText(wNames[d] || `w${d + 1}`, barAreaX, ry + rowH * 0.72);

    ctx.fillStyle = trackBg;
    ctx.fillRect(barAreaX + labelW, by, trackW, bh);

    ctx.fillStyle = val >= 0 ? posBar : negBar;
    ctx.fillRect(val >= 0 ? zeroX : zeroX - len, by, Math.max(1, len), bh);

    ctx.fillStyle = val >= 0 ? posTxt : negTxt;
    ctx.textAlign = "right";
    ctx.fillText((val >= 0 ? "+" : "") + val.toFixed(2), barAreaX + barAreaW, ry + rowH * 0.72);
  }
}

function renderPsoVisualizerEmpty() {
  const pipe = document.getElementById("psoPipelineStrip");
  const topEl = document.getElementById("psoTop10Board");
  const timeEl = document.getElementById("psoStepTimeline");
  if (pipe) {
    pipe.innerHTML = [
      ["1. Khởi tạo bầy", "100–200 hạt 8D"],
      ["2. Bay PSO", "Hội tụ pBest & gBest"],
      ["3. Local Search", "Tự bật ở 4/5 (±1.0→0.1)"],
      ["4. Top 10 Mục tiêu", "Ép 5/5 số kỳ mẫu"]
    ].map(([t, s], idx) => `<div class="pso-stage-step">${idx > 0 ? '<span class="pso-stage-arrow">→</span>' : ""}<div class="pso-stage-pill"><b>${t}</b><small>${s}</small></div></div>`).join("");
  }
  if (topEl) topEl.innerHTML = `<div class="pso-empty-note">Bấm <b>▶ Chạy PSO + Local Search</b> để xem trực tiếp các hạt hội tụ 8 trọng số w₁..w₈, từng bước leo đồi Local Search khi đạt 4/5 và bảng xếp hạng Top 10 mục tiêu.</div>`;
  if (timeEl) timeEl.innerHTML = "";
}

function renderPsoVisualizer(trace) {
  if (!trace) return;
  const panel = document.getElementById("psoVisualizerPanel");
  if (!panel || panel.classList.contains("hidden")) return;

  const pipe = document.getElementById("psoPipelineStrip");
  if (pipe) {
    const curStage = trace.done ? "done" : (trace.stage || "pso");
    const stages = [
      { key: "init", title: "1. Khởi tạo Swarm", sub: `${trace.particles?.length ? "Đã gieo" : "Gieo"} hạt [-5,+5]`, active: curStage === "init", passed: curStage !== "init" },
      { key: "pso", title: "2. Di chuyển PSO", sub: `Vòng #${trace.iter || 0} · ${Odds.fmt(trace.evals || 0)} evals`, active: curStage === "pso", passed: curStage === "local_search" || curStage === "done" },
      { key: "local_search", title: "3. Local Search (4/5)", sub: `${trace.lsCalls || 0} lần kích hoạt`, active: curStage === "local_search", passed: (trace.lsCalls || 0) > 0 && curStage === "done" },
      { key: "done", title: "4. Top 10 Mục tiêu", sub: `Đạt ${trace.bestHits || 0}/5 số`, active: curStage === "done", passed: (trace.bestHits || 0) >= 5 }
    ];
    pipe.innerHTML = stages.map((st, idx) => `
      <div class="pso-stage-step">
        ${idx > 0 ? '<span class="pso-stage-arrow">→</span>' : ""}
        <div class="pso-stage-pill ${st.active ? "is-active" : ""} ${st.passed ? "is-passed" : ""}">
          <b>${st.title}</b>
          <small>${escapeHtml(st.sub)}</small>
        </div>
      </div>`).join("");
  }

  const convMeta = document.getElementById("psoConvMeta");
  if (convMeta) convMeta.textContent = `Fit=${Number(trace.bestFit || 0).toFixed(1)} · Avg=${Number(trace.avgFit || 0).toFixed(1)}`;
  const swarmMeta = document.getElementById("psoSwarmMeta");
  if (swarmMeta) swarmMeta.textContent = `Trục ${trace.axisLabels?.[0] || "w₄"} × ${trace.axisLabels?.[1] || "w₅"}`;

  drawPsoConvergenceCanvas(document.getElementById("psoConvCanvas"), trace);
  drawPsoSwarmCanvas(document.getElementById("psoSwarmCanvas"), trace);

  const topEl = document.getElementById("psoTop10Board");
  if (topEl && trace.top10) {
    const items = trace.top10.topKItems || [];
    const targetRanks = trace.top10.targetRanks || [];
    const ballsHtml = items.map(it => `<span class="pso-rank-ball ${it.hit ? "is-hit" : ""}" title="Hạng #${it.rank} · Điểm: ${it.score}"><em>#${it.rank}</em><b>${escapeHtml(it.num)}</b></span>`).join("");
    const misses = targetRanks.filter(t => !t.hit).map(t => `<span class="pso-miss-tag" title="Điểm: ${t.score.toFixed(2)}">${escapeHtml(t.num)} (hạng #${t.rank})</span>`).join(" ");
    topEl.innerHTML = `
      <div class="pso-top10-head">
        <span>🎯 TOP 10 SỐ THEO BỘ TRỌNG SỐ HIỆN TẠI (<b style="color:${(trace.bestHits || 0) >= 5 ? "var(--green)" : "var(--yellow)"}">${trace.bestHits || 0}/5 trúng mục tiêu</b>)</span>
        ${misses ? `<span style="color:#fbbf24;font-size:.6rem">Chưa lọt Top 10: ${misses}</span>` : `<span style="color:var(--green);font-size:.6rem">✓ Cả 5 số mục tiêu đã nằm trong Top 10</span>`}
      </div>
      <div class="pso-top10-strip">${ballsHtml}</div>`;
  }

  const timeEl = document.getElementById("psoStepTimeline");
  if (timeEl) {
    const logs = (trace.stepLogs || []).slice(-10).reverse();
    const lsSteps = (trace.lastLsSteps || []).slice(0, 10);
    const logsHtml = logs.length
      ? logs.map(l => `<div class="pso-log-row pso-phase-${escapeAttr(l.phase)}"><span class="pso-log-tag">${l.phase === "ls" ? "LOCAL SEARCH" : l.phase === "reset" ? "RESET" : l.phase === "init" ? "KHỞI TẠO" : l.phase === "done" ? "KẾT QUẢ" : "PSO"}</span><div class="pso-log-body"><b>${escapeHtml(l.msg)}</b><small>${escapeHtml(l.detail)} · ${Odds.fmt(l.evals)} evals</small></div></div>`).join("")
      : `<div class="pso-empty-note">Đang ghi nhận các mốc tối ưu...</div>`;
    const wTotal = trace.totalTargets || 5;
    const lsHtml = lsSteps.length
      ? lsSteps.map(s => `<div class="pso-ls-row"><span>Bước ±${s.stepSize}</span><b>${escapeHtml(s.label)}</b><span>${s.oldVal >= 0 ? "+" : ""}${s.oldVal} → <b style="color:var(--glow)">${s.newVal >= 0 ? "+" : ""}${s.newVal}</b></span><span style="color:${s.hitsAfter > s.hitsBefore ? "var(--green)" : "var(--muted)"}">Fit ${s.fitBefore}→${s.fitAfter} (${s.hitsAfter}/${wTotal})</span></div>`).join("")
      : `<div class="pso-empty-note">Local Search tự động chạy tìm từng bước ±1.0 → ±0.5 → ±0.25 → ±0.1 trên 8 chiều trọng số ngay khi bầy PSO chạm mốc ${wTotal - 1}/${wTotal} số.</div>`;

    timeEl.innerHTML = `
      <div class="pso-tl-col">
        <div class="pso-tl-title">📜 NHẬT KÝ CÁC BƯỚC TỐI ƯU (MỚI NHẤT LÊN ĐẦU)</div>
        <div class="pso-tl-list">${logsHtml}</div>
      </div>
      <div class="pso-tl-col">
        <div class="pso-tl-title">🧭 CHI TIẾT BƯỚC DÒ LOCAL SEARCH (COORDINATE DESCENT)</div>
        <div class="pso-tl-list">${lsHtml}</div>
      </div>`;
  }
}

function psoRunsTableHtml(game) {
  const runs = (typeof loadPsoMainRuns === 'function' ? loadPsoMainRuns() : []).filter(r => r.gameType === game);
  const rows = runs.length ? runs.map(r => {
    const when = new Date(r.createdAt || 0).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    const total = r.totalTargets || 5;
    return `<tr><td><input type="checkbox" class="pso-run-check" data-run-id="${escapeAttr(r.id)}"></td><td style="white-space:nowrap;font-size:.58rem">${escapeHtml(when)}</td><td style="font-family:var(--font-mono);font-size:.6rem">${escapeHtml(r.targetDate || '—')}<br><span style="color:var(--muted)">${escapeHtml((r.targetNums || []).join(' '))}</span></td><td><b style="color:${r.hits >= total ? 'var(--green)' : 'var(--yellow)'}">${r.hits}/${total}</b></td><td style="font-size:.58rem">${Odds.fmt(r.evals || 0)}</td><td style="white-space:nowrap"><button type="button" class="action-inline-btn" data-action="pso-run-backtest" data-id="${escapeAttr(r.id)}" title="Chạy lại đúng bộ trọng số này trên ~60 kỳ gần nhất, ẩn kỳ đang chấm">🔁 Backtest</button> <button type="button" class="action-inline-btn" data-action="pso-run-apply" data-id="${escapeAttr(r.id)}">📥 Áp dụng</button> <button type="button" class="action-inline-btn btn-del" data-action="pso-run-del" data-id="${escapeAttr(r.id)}" title="Xóa dòng lịch sử">✕</button></td></tr>`;
  }).join('') : `<tr><td colspan="6" style="color:var(--muted);padding:8px">Chưa có lần chạy PSO nào cho ${escapeHtml(CVN.GAMES[game]?.name || game)}. Mỗi lần chạy xong sẽ tự lưu 1 dòng tại đây.</td></tr>`;
  return `<div class="tl-sec" style="margin-top:6px">📜 Lịch sử PSO đã chạy — ${escapeHtml(CVN.GAMES[game]?.name || game)} <span style="font-weight:400;color:var(--muted)">(tối đa 20 dòng · Backtest để kiểm chứng lại bộ trọng số đã lưu)</span></div>
  <div class="table-scroll" style="max-height:160px"><table class="tl-table tl-compact">
    <tr><th></th><th>Thời gian</th><th>Kỳ mục tiêu</th><th>Hit</th><th>Evals</th><th>Thao tác</th></tr>${rows}</table></div>
  <div class="ui-pref-actions" style="margin-top:4px">
    <button type="button" class="btn-export-premium" data-action="pso-runs-apply-selected" style="height:22px;padding:0 8px;font-size:.6rem;border-color:var(--green);color:var(--green)">✅ Áp dụng mục đã tích</button>
    <button type="button" class="btn-clear-premium" data-action="pso-runs-del-selected" style="height:22px;padding:0 8px;font-size:.6rem">🗑️ Xóa mục đã tích</button>
    <button type="button" class="btn-clear-premium" data-action="pso-runs-clear" style="height:22px;padding:0 8px;font-size:.6rem">🧹 Xóa lịch sử</button>
  </div>`;
}
function refreshPsoRunsArea() {
  const area = document.getElementById('psoRunsArea');
  if (!area) return;
  const game = CVN.algoGame || CVN.currentType || 'lotto';
  area.innerHTML = psoRunsTableHtml(game);
}
Actions["pso-toggle-viz"] = function () {
  CVN._psoVizOpen = !CVN._psoVizOpen;
  const panel = document.getElementById("psoVisualizerPanel");
  const btn = document.getElementById("psoVizToggleBtn");
  if (panel) panel.classList.toggle("hidden", !CVN._psoVizOpen);
  if (btn) btn.textContent = CVN._psoVizOpen ? "▾ Ẩn trực quan" : "▸ Xem trực quan từng bước";
  if (CVN._psoVizOpen) {
    const game = CVN.algoGame || CVN.currentType || "lotto";
    const psoState = CVN._psoLastResult && CVN._psoLastResult.gameType === game ? CVN._psoLastResult : null;
    requestAnimationFrame(() => {
      if (psoState?.trace) renderPsoVisualizer(psoState.trace);
      else renderPsoVisualizerEmpty();
    });
  }
};

Actions["pso-start"] = async function () {
  if (CVN._psoJob && CVN._psoJob.running) return;
  const gameType = CVN.algoGame || CVN.currentType || "lotto";
  const periodIdx = parseInt(document.getElementById("psoPeriodSelect")?.value, 10) || 0;
  const swarmSize = parseInt(document.getElementById("psoSwarmSelect")?.value, 10) || 150;
  const maxEvals = parseInt(document.getElementById("psoBudgetSelect")?.value, 10) || 2000000;
  const infiniteReset = document.getElementById("psoInfiniteReset")?.value !== "false";
  const cfgSize = CVN.GAMES[gameType]?.size || 5;
  const initWeights = [1,2,3,4,5,6,7,8].map(i => {
    const v = parseFloat(document.getElementById("w" + i)?.value);
    return Number.isFinite(v) ? v : 0;
  });

  CVN._psoVizOpen = true;
  const panel = document.getElementById("psoVisualizerPanel");
  const vizBtn = document.getElementById("psoVizToggleBtn");
  if (panel) panel.classList.remove("hidden");
  if (vizBtn) vizBtn.textContent = "▾ Ẩn trực quan";

  const startBtn = document.getElementById("psoStartBtn");
  const stopBtn = document.getElementById("psoStopBtn");
  const applyBtn = document.getElementById("psoApplyBtn");
  const bar = document.getElementById("psoProgressBar");
  const status = document.getElementById("psoStatusLine");
  if (startBtn) startBtn.disabled = true;
  if (stopBtn) stopBtn.classList.remove("hidden");
  if (applyBtn) applyBtn.classList.add("hidden");

  try {
    const res = await runPsoOptimizer({
      gameType, periodIdx, swarmSize, maxEvals, infiniteReset, initWeights,
      onProgress: info => {
        if (!status || !status.isConnected) return;
        const total = info.totalTargets || cfgSize;
        const pct = Math.min(100, Math.round(((info.evals % info.maxEvals) / info.maxEvals) * 100));
        if (bar) bar.style.width = (info.bestHits >= total ? 100 : pct) + "%";
        status.innerHTML = `<span>Evals: <b>${Odds.fmt(info.evals)}</b> · Resets: <b>${info.resets}</b> · LocalSearch (${total - 1}/${total}): <b>${info.lsCalls}</b></span><span>Best Top-10: <b style="color:${info.bestHits >= total ? "var(--green)" : "var(--yellow)"}">${info.bestHits}/${total}</b></span>`;
        if (CVN._psoVizOpen) renderPsoVisualizer(info);
      }
    });
    CVN._psoLastResult = res;
    if (res && res.weights && res.weights.length === 8) {
      res.weights.forEach((val, idx) => {
        const k = "w" + (idx + 1);
        const inp = document.getElementById(k), rng = document.getElementById(k + "_range");
        if (inp) inp.value = val;
        if (rng) rng.value = val;
      });
    }
    if (!res.cancelled) {
      try {
        const runs = loadPsoMainRuns();
        runs.unshift({
          id: 'pm_' + Date.now().toString(36),
          createdAt: Date.now(),
          gameType: res.gameType,
          periodIdx: res.periodIdx,
          targetDate: res.targetDate,
          targetNums: res.targetNums,
          hits: res.hits,
          totalTargets: res.totalTargets,
          weights: res.weights,
          evals: res.evals,
          resets: res.resets,
          lsCalls: res.lsCalls
        });
        savePsoMainRuns(runs.slice(0, 20));
        refreshPsoRunsArea();
      } catch (e) { console.warn('Không lưu được lịch sử PSO', e); }
    }
    if (status && status.isConnected) {
      const total = res.totalTargets || cfgSize;
      status.innerHTML = `<span>${res.cancelled ? "⏹ Đã dừng" : "✅ Hoàn tất"}: <b style="color:${res.hits >= total ? "var(--green)" : "var(--yellow)"}">${res.hits}/${total} vào Top 10</b> · ${Odds.fmt(res.evals)} evals (Resets: ${res.resets}, LS: ${res.lsCalls})</span><span>Mục tiêu [${res.targetNums.join(" ")}]</span>`;
    }
    if (bar) bar.style.width = "100%";
    if (applyBtn) applyBtn.classList.remove("hidden");
    if (CVN._psoVizOpen && res?.trace) renderPsoVisualizer(res.trace);
    const total = res.totalTargets || cfgSize;
    Utils.toast(`PSO xong: ${res.hits}/${total} số vào Top 10 — đã tự lưu 1 dòng lịch sử; bấm "Áp dụng & Lưu Preset" nếu ưng ý!`, res.hits >= total ? "success" : "info", 5000);
  } catch (err) {
    Utils.toast("Lỗi PSO: " + err.message, "error", 4500);
  } finally {
    if (startBtn) startBtn.disabled = false;
    if (stopBtn) stopBtn.classList.add("hidden");
  }
};
Actions["pso-stop"] = function () {
  if (CVN._psoJob) CVN._psoJob.cancelled = true;
};
const RESERVED_PRESET_IDS = new Set(["balanced", "near", "far", "blend", "markov", "custom", "default", "algo1", "algo4"]);
function sanitizeCustomPresetName(rawName) {
  const clean = String(rawName || "").replace(/[\r\n\t]/g, " ").trim().slice(0, 36);
  if (!clean) return { ok: false, reason: "Vui lòng nhập tên preset tùy chỉnh" };
  if (RESERVED_PRESET_IDS.has(clean.toLowerCase())) {
    return { ok: false, reason: `Tên [${clean}] trùng với preset hệ thống, vui lòng đặt tên khác` };
  }
  return { ok: true, name: clean };
}
function applyPsoResultAsPreset(res, nameRaw) {
  if (!res || !Array.isArray(res.weights) || res.weights.length !== 8) {
    Utils.toast("Dữ liệu PSO không hợp lệ", "warning"); return false;
  }
  const nextW = readAlgoFormWeights();
  if (!nextW) return false;
  const gameType = res.gameType || CVN.algoGame || CVN.currentType;
  const gCfg = nextW.games[gameType];
  if (!gCfg) { Utils.toast("Không tìm thấy cấu hình đài " + gameType, "error"); return false; }
  res.weights.forEach((v, i) => { gCfg["w" + (i + 1)] = v; });
  const total = res.totalTargets || 5;
  const stamp = new Date(res.createdAt || Date.now()).toTimeString().slice(0, 5).replace(':', '');
  const defName = `PSO_${String(gameType).toUpperCase()}_${res.hits}of${total}_${stamp}`;
  const chk = sanitizeCustomPresetName(nameRaw || defName);
  if (!chk.ok) { Utils.toast(chk.reason, "warning"); return false; }
  const map = loadCustomPresets();
  map[chk.name] = nextW;
  if (!saveCustomPresets(map)) { Utils.toast("Không lưu được vào bộ nhớ trình duyệt", "error"); return false; }
  CVN.weights = nextW; CVN._selectedCustomPreset = chk.name;
  saveWeights(nextW); invalidateFeasibleScoreCache(); refilterFeasibleSilently();
  if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions();
  const algoSel = document.getElementById("algoSelect");
  if (algoSel) {
    const opt = "algo1_custom:" + chk.name;
    if ([...algoSel.options].some(o => o.value === opt)) algoSel.value = opt;
    if (typeof saveTabState === "function") saveTabState();
  }
  renderAlgoSettings();
  logAdminAction("pso_preset_saved", chk.name, `hits=${res.hits}/${total} evals=${res.evals || 0}`);
  Utils.toast(`Đã áp dụng trọng số PSO & lưu Preset [${chk.name}]`, "success", 4000);
  return true;
}
Actions["pso-apply"] = function () {
  const res = CVN._psoLastResult;
  if (!res || !Array.isArray(res.weights)) { Utils.toast("Chưa có kết quả PSO nào", "warning"); return; }
  const nameInp = document.getElementById("customPresetName");
  applyPsoResultAsPreset(res, nameInp && nameInp.value.trim());
};
Actions["pso-reset"] = function () {
  if (CVN._psoJob && CVN._psoJob.running) { Utils.toast("PSO đang chạy — bấm Dừng trước khi reset", "warning"); return; }
  CVN._psoLastResult = null;
  renderAlgoSettings();
  Utils.toast("Đã làm sạch kết quả PSO trên màn hình (preset & lịch sử vẫn giữ nguyên)", "info", 2600);
};
function _resolvePsoPresetWeights(raw, gameType) {
  let wobj = null, label = "";
  if (raw.startsWith("builtin:")) {
    const key = raw.slice(8);
    if (typeof buildPresetWeights === "function" && ALGO_PRESETS[key]) {
      const cw = buildPresetWeights(key);
      wobj = (cw.games && cw.games[gameType]) || null;
      label = ALGO_PRESETS[key].label;
    }
  } else if (raw.startsWith("saved:")) {
    const name = raw.slice(6);
    const preset = loadCustomPresets()[name];
    wobj = (preset && preset.games && preset.games[gameType]) || null;
    label = name;
  }
  if (!wobj) return null;
  const weights = [];
  for (let i = 1; i <= 8; i++) {
    const v = Number(wobj["w" + i]);
    if (!Number.isFinite(v)) return null;
    weights.push(v);
  }
  return { weights, label };
}
async function _psoBacktestWeights(weightsArr, type, title) {
  const cfg = CVN.GAMES[type];
  const rows = (CVN.online && CVN.online[type]) || [];
  const out = document.getElementById("psoBacktestOut");
  if (out) {
    out.classList.remove("hidden");
    out.innerHTML = `<div class="tl-note" style="border-color:var(--glow)">⏳ Đang backtest ${escapeHtml(title)} trên ~60 kỳ gần nhất (mỗi kỳ chỉ dùng dữ liệu cũ hơn)...</div>`;
  }
  await new Promise(r => setTimeout(r, 30));
  let done = 0;
  try {
    const cw = JSON.parse(JSON.stringify(W()));
    cw.games = cw.games || {};
    cw.games[type] = { ...(cw.games[type] || DEFAULT_WEIGHTS.games.lotto) };
    (weightsArr || []).forEach((v, i) => { if (i < 8 && Number.isFinite(Number(v))) cw.games[type]["w" + (i + 1)] = Number(v); });
    const mainRows = getRowsForPool(rows, "main", type);
    const N = Math.min(60, Math.max(0, rows.length - 30));
    let sum = 0, max = 0, ge2 = 0, ge3 = 0, full = 0;
    const dist = Array(cfg.size + 1).fill(0);
    for (let i = 0; i < N; i++) {
      const win = mainRows.slice(i + 1, i + 121);
      if (win.length < 30) break;
      const fRes = runFourLayerFilter(win, cfg.max, "main", type, cw, "pso_bt");
      const top10 = Object.keys(fRes.scores)
        .sort((a, b) => (fRes.scores[b] - fRes.scores[a]) || (parseInt(a, 10) - parseInt(b, 10)))
        .slice(0, 10);
      const actual = getRowMeta(rows[i]).mainSet;
      let h = 0;
      top10.forEach(k => { if (actual.has(k)) h++; });
      sum += h; done++;
      if (h <= cfg.size) dist[h] = (dist[h] || 0) + 1;
      if (h > max) max = h;
      if (h >= 2) ge2++;
      if (h >= 3) ge3++;
      if (h >= cfg.size) full++;
      if (i % 10 === 9) await new Promise(r => setTimeout(r, 0));
    }
    if (!done) {
      if (out) out.innerHTML = `<div class="tl-note" style="border-color:var(--orange)">Không đủ dữ liệu để backtest (cần ≥ 40 kỳ).</div>`;
      return false;
    }
    const avg = sum / done;
    const exp = cfg.size * 10 / cfg.max;
    const distHtml = dist.map((cnt, h) => cnt
      ? `<span class="hub-chip" style="border-color:${h >= 2 ? "var(--green)" : "var(--line)"}">${h} số: ${cnt} kỳ</span>`
      : "").join(" ");
    if (out) out.innerHTML = `<div class="tl-note" style="border-color:var(--glow)">
      <b>🔁 Backtest bộ trọng số PSO</b> — ${escapeHtml(title)} · ${escapeHtml(cfg.name)}<br>
      Chấm Top 10 số của <b>${done} kỳ gần nhất</b>, mỗi kỳ ẩn kỳ đang chấm: TB <b style="color:var(--green)">${avg.toFixed(2)}/10 số</b> · cao nhất <b>${max}/10</b> · kỳ đạt ≥2 số: <b>${(100 * ge2 / done).toFixed(0)}%</b> · ≥3 số: <b>${(100 * ge3 / done).toFixed(0)}%</b> · đủ ${cfg.size}/${cfg.size} số chính: <b>${full} kỳ</b>.<br>
      <span style="color:var(--muted)">Mức ngẫu nhiên kỳ vọng ≈ ${exp.toFixed(2)}/10 số. Đây là thống kê mô tả quá khứ, không đảm bảo kỳ tới.</span><br>${distHtml}
    </div>`;
    Utils.toast(`Backtest xong: TB ${avg.toFixed(2)}/10 số (ngẫu nhiên ≈ ${exp.toFixed(2)})`, avg >= exp * 1.15 ? "success" : "info", 4200);
    return true;
  } catch (err) {
    if (out) out.innerHTML = `<div class="tl-note" style="border-color:var(--pink)">Lỗi backtest: ${escapeHtml(err.message)}</div>`;
    return false;
  }
}
Actions["pso-load-saved"] = function () {
  const raw = document.getElementById("psoSavedPresetSelect")?.value || "";
  const gameType = CVN.algoGame || CVN.currentType || "lotto";
  const sel = _resolvePsoPresetWeights(raw, gameType);
  if (!sel) {
    Utils.toast(`Không tìm thấy cấu hình 8F hợp lệ cho ${CVN.GAMES[gameType]?.name || gameType}`, "warning");
    return;
  }
  sel.weights.forEach((v, i) => {
    const inp = document.getElementById("w" + (i + 1)), rng = document.getElementById("w" + (i + 1) + "_range");
    if (inp) inp.value = v;
    if (rng) rng.value = v;
  });
  Utils.toast(`Đã nạp preset [${sel.label}] vào PSO — bấm "Chạy PSO" để chấm điểm trước khi Áp dụng`, "success", 4200);
};
Actions["pso-preset-backtest"] = function () {
  const raw = document.getElementById("psoSavedPresetSelect")?.value || "";
  const gameType = CVN.algoGame || CVN.currentType || "lotto";
  const sel = _resolvePsoPresetWeights(raw, gameType);
  if (!sel) {
    Utils.toast(`Không tìm thấy cấu hình 8F hợp lệ cho ${CVN.GAMES[gameType]?.name || gameType}`, "warning");
    return;
  }
  return _psoBacktestWeights(sel.weights, gameType, `Preset [${sel.label}]`);
};
Actions["pso-run-apply"] = function (el) {
  const id = el?.dataset?.id || "";
  const run = loadPsoMainRuns().find(r => r.id === id);
  if (!run) { Utils.toast("Không tìm thấy dòng lịch sử PSO", "warning"); return; }
  applyPsoResultAsPreset(run, "");
};
Actions["pso-run-backtest"] = function (el) {
  const id = el?.dataset?.id || "";
  const run = loadPsoMainRuns().find(r => r.id === id);
  if (!run) { Utils.toast("Không tìm thấy dòng lịch sử PSO", "warning"); return; }
  const type = CVN.GAMES[run.gameType] ? run.gameType : "lotto";
  const when = new Date(run.createdAt || 0).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  return _psoBacktestWeights(run.weights, type, `${when}`);
};
Actions["pso-run-del"] = function (el) {
  const id = el?.dataset?.id || "";
  savePsoMainRuns(loadPsoMainRuns().filter(r => r.id !== id));
  refreshPsoRunsArea();
  Utils.toast("Đã xóa dòng lịch sử PSO", "info", 1800);
};
function _psoCheckedRunIds() {
  return [...document.querySelectorAll("#psoRunsArea .pso-run-check:checked")].map(c => c.dataset.runId).filter(Boolean);
}
Actions["pso-runs-apply-selected"] = function () {
  const ids = _psoCheckedRunIds();
  if (!ids.length) { Utils.toast("Hãy tích ít nhất 1 dòng lịch sử PSO", "warning"); return; }
  applyPsoResultAsPreset(loadPsoMainRuns().find(r => r.id === ids[0]), "");
};
Actions["pso-runs-del-selected"] = function () {
  const ids = new Set(_psoCheckedRunIds());
  if (!ids.size) { Utils.toast("Hãy tích ít nhất 1 dòng để xóa", "warning"); return; }
  savePsoMainRuns(loadPsoMainRuns().filter(r => !ids.has(r.id)));
  refreshPsoRunsArea();
  Utils.toast(`Đã xóa ${ids.size} dòng lịch sử PSO`, "info", 1800);
};
Actions["pso-runs-clear"] = function () {
  if (!confirm("Xóa toàn bộ lịch sử PSO đã lưu trên trình duyệt này?")) return;
  savePsoMainRuns([]);
  refreshPsoRunsArea();
  Utils.toast("Đã xóa lịch sử PSO", "success", 1800);
};

Actions["save-algo"] = function () {
  const nextW = readAlgoFormWeights(); if (!nextW) return;
  CVN.weights = nextW; saveWeights(nextW); invalidateFeasibleScoreCache(); refilterFeasibleSilently(); renderAlgoSettings();
  const scope = CVN.algoTab === "chung" ? "Chung" : "8F & Lồng 12 - " + CVN.GAMES[CVN.algoGame].name;
  logAdminAction("algo_updated", scope, "Lưu thông số thuật toán 8F");
  Utils.toast(`Đã lưu cấu hình [${scope}]`, "success");
};
/* Áp dụng tức thời khi chỉnh ô số trong tab thuật toán — trước đây phải bấm 💾 mới có hiệu lực */
let _algoLiveTimer = null;
function isAlgoNumberInput(el) {
  if (!el || el.type !== "number" || !el.closest || !el.closest("#hubPane")) return false;
  return /^(?:g_|s12_|w\d+$|shortWin$|medWin$|longWin$|kdeBandwidth$|hawkesAlpha$|hawkesBeta$|minThreshold$)/.test(el.id || "");
}
function refilterFeasibleSilently() {
  if (!document.getElementById("feasiblePeriodSelect")) return;
  if (!CVN.feasible[CVN.currentType]?.calculatedMain?.length) return;
  try { Actions["calc-feasible"](null, { silent: true }); } catch (err) { console.warn("Silent refilter failed", err); }
}
function applyAlgoSettingsLive() {
  if (_algoLiveTimer) { clearTimeout(_algoLiveTimer); _algoLiveTimer = null; }
  const nextW = readAlgoFormWeights(); if (!nextW) return;
  CVN.weights = nextW; saveWeights(nextW); invalidateFeasibleScoreCache();
  /* Lọc lại ngầm: không toast, không reset số đang soi để kéo slider không bị nhảy lựa chọn */
  refilterFeasibleSilently();
}
function invalidateFeasibleScoreCache() {
  CVN._weightsVer = (CVN._weightsVer || 1) + 1;
  if (CVN.filterCache && typeof CVN.filterCache.clear === "function") CVN.filterCache.clear();
  if (CVN._statsCache && typeof CVN._statsCache.clear === "function") CVN._statsCache.clear();
  if (CVN._heatmapCache && typeof CVN._heatmapCache.clear === "function") CVN._heatmapCache.clear();
  if (CVN._histMatchCache && typeof CVN._histMatchCache.clear === "function") CVN._histMatchCache.clear();
  if (typeof updateSidebarPoolBadge === "function") updateSidebarPoolBadge();
}
/* Kết quả lọc cũ chỉ bị coi là "cũ" khi bộ trọng số hiện tại khác bộ đã dùng — engine so mainSig/specSig
   trước khi tái sử dụng, nên không cần xoá kết quả mỗi lần đổi cài đặt. */
function feasibleResultsStale(fbt, type) {
  if (!fbt || !fbt.calculatedMain || fbt.calculatedMain.length === 0) return false;
  if ((fbt.dataVer || 0) !== (CVN._dataVer || 1)) return true;
  const cfg = CVN.GAMES[type], psel = document.getElementById("feasiblePresetSelect");
  const period = parseInt(CVN.filterUI?.period || document.getElementById("feasiblePeriodSelect")?.value, 10) || 30;
  if (fbt.scannedPeriod !== Math.min(period, (CVN.online[type] || []).length)) return true;
  const resolved = resolveWeightsForTag(psel?.value || fbt.presetTag || "custom");
  if ((fbt.presetTag || "") !== resolved.tag) return true;
  if (fbt.mainSig !== filterWeightsSignature(resolved.weights, type, "main")) return true;
  if (cfg.hasSpec && cfg.specSeparate && fbt.specSig !== filterWeightsSignature(resolved.weights, type, "spec")) return true;
  return false;
}
Actions["reset-algo"] = function () {
  if (!confirm("Khôi phục toàn bộ cài đặt thuật toán 8F & 12 số về mặc định?")) return;
  CVN.weights = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS)); CVN._selectedCustomPreset = "";
  /* Gỡ mọi nhãn preset cũ ở ô thuật toán / ô lọc, nếu không dự đoán vẫn nạp preset cũ đè lên mặc định. */
  const _algoSel = document.getElementById("algoSelect"); if (_algoSel) _algoSel.value = "algo1";
  const _fltSel = document.getElementById("feasiblePresetSelect"); if (_fltSel) _fltSel.value = "custom";
  saveWeights(CVN.weights); invalidateFeasibleScoreCache(); refilterFeasibleSilently();
  if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions();
  if (typeof saveTabState === "function") saveTabState();
  renderAlgoSettings();
  logAdminAction("algo_reset", "DEFAULT_WEIGHTS", "Khôi phục cài đặt thuật toán mặc định");
  Utils.toast("Đã khôi phục cấu hình mặc định", "info");
};
Actions["apply-preset"] = function (el) {
  const mode = el.dataset.preset;
  const w = withGlobalRuntimeFlags(buildPresetWeights(mode), CVN.weights);
  CVN.weights = w; CVN._selectedCustomPreset = "";
  /* Đồng bộ ô chọn thuật toán & ô lọc để dự đoán dùng đúng preset vừa áp dụng. */
  const _algoSel = document.getElementById("algoSelect"); if (_algoSel) _algoSel.value = "algo1";
  const _fltSel = document.getElementById("feasiblePresetSelect"); if (_fltSel) _fltSel.value = "custom";
  saveWeights(w); invalidateFeasibleScoreCache(); refilterFeasibleSilently();
  if (typeof saveTabState === "function") saveTabState();
  renderAlgoSettings();
  logAdminAction("preset_applied", mode, ALGO_PRESETS[mode]?.label || mode);
  Utils.toast(`Đã áp dụng Preset: ${ALGO_PRESETS[mode]?.label || mode}`, "success");
};
Actions["save-custom-preset"] = function () {
  const chk = sanitizeCustomPresetName(document.getElementById("customPresetName")?.value || "");
  if (!chk.ok) { Utils.toast(chk.reason, "warning"); return; }
  const name = chk.name;
  const nextW = readAlgoFormWeights(); if (!nextW) return;
  const map = loadCustomPresets();
  const isOverwrite = !!map[name];
  if (isOverwrite && !confirm(`Ghi đè preset tùy chỉnh [${name}]?`)) return;
  map[name] = nextW;
  if (!saveCustomPresets(map)) { Utils.toast("Không lưu được vào bộ nhớ trình duyệt", "error"); return; }
  CVN.weights = nextW; CVN._selectedCustomPreset = name;
  saveWeights(nextW); invalidateFeasibleScoreCache(); refilterFeasibleSilently(); if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions(); renderAlgoSettings();
  logAdminAction("preset_saved", name, isOverwrite ? "Cập nhật preset tùy chỉnh" : "Tạo mới preset tùy chỉnh");
  Utils.toast(`${isOverwrite ? "Đã cập nhật" : "Đã lưu"} preset [${name}]`, "success");
};
Actions["load-custom-preset"] = function () {
  const name = document.getElementById("customPresetSelect")?.value || "";
  if (!name) { Utils.toast("Hãy chọn một preset tùy chỉnh để nạp", "warning"); return; }
  const map = loadCustomPresets();
  if (!map[name]) { Utils.toast(`Không tìm thấy preset [${name}]`, "error"); return; }
  try {
    const merged = normalizeImportedWeights(map[name]);
    CVN.weights = merged; CVN._selectedCustomPreset = name;
    saveWeights(merged); invalidateFeasibleScoreCache(); refilterFeasibleSilently(); renderAlgoSettings();
    Utils.toast(`Đã nạp preset [${name}]`, "success");
  } catch (err) { Utils.toast("Preset không hợp lệ: " + err.message, "error"); }
};
Actions["del-custom-preset"] = function () {
  const name = document.getElementById("customPresetSelect")?.value || "";
  if (!name) { Utils.toast("Hãy chọn preset cần xóa", "warning"); return; }
  const map = loadCustomPresets();
  if (!map[name]) return;
  if (!confirm(`Xóa preset tùy chỉnh [${name}]?`)) return;
  delete map[name];
  saveCustomPresets(map);
  if (CVN._selectedCustomPreset === name) CVN._selectedCustomPreset = "";
  const customAlgoVal = "algo1_custom:" + name;
  ["lotto", "mega", "power"].forEach(g => {
    if (CVN.tabStates[g] && CVN.tabStates[g].algo === customAlgoVal) {
      CVN.tabStates[g].algo = "algo1";
    }
  });
  const algoSel = document.getElementById("algoSelect");
  if (algoSel && algoSel.value === customAlgoVal) algoSel.value = "algo1";
  invalidateFeasibleScoreCache();
  if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions();
  renderAlgoSettings();
  logAdminAction("preset_deleted", name, "Xóa preset tùy chỉnh");
  Utils.toast(`Đã xóa preset [${name}]`, "info");
};
Actions["export-weights"] = function () {
  const payload = {
    format: "cvn-algo-config",
    version: 2,
    exportedAt: new Date().toISOString(),
    weights: CVN.weights,
    customPresets: loadCustomPresets(),
    embedUrls: typeof loadEmbedUrls === "function" ? loadEmbedUrls() : undefined,
    uiPrefs: typeof collectUiPrefs === "function" ? collectUiPrefs() : undefined
  };
  Utils.downloadTextFile(`cvn_config_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2));
  logAdminAction("weights_exported", "cvn_config.json", "Xuất gói cấu hình JSON v2");
  Utils.toast("Đã xuất JSON đầy đủ cấu hình, preset & tuỳ chỉnh giao diện", "success");
};
Actions["import-weights"] = function () {
  const input = document.createElement("input"); input.type = "file"; input.accept = ".json,application/json";
  input.onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const isBundle = parsed && parsed.format === "cvn-algo-config" && parsed.weights;
      const merged = normalizeImportedWeights(isBundle ? parsed.weights : parsed);
      if (!confirm(`Ghi đè cấu hình từ [${file.name}]?`)) return;
      CVN.weights = merged; saveWeights(merged);
      if (isBundle && parsed.customPresets && typeof parsed.customPresets === "object") {
        const nextPresets = {};
        Object.entries(parsed.customPresets).forEach(([k, v]) => { try { nextPresets[String(k).slice(0, 36)] = normalizeImportedWeights(v); } catch {} });
        saveCustomPresets(nextPresets);
      }
      if (isBundle && parsed.embedUrls && typeof saveEmbedUrls === "function") {
        const defU = { ...DEFAULT_EMBED_URLS };
        const cleanU = {
          lotto: sanitizeEmbedUrl(parsed.embedUrls.lotto, defU.lotto) || defU.lotto,
          mega: sanitizeEmbedUrl(parsed.embedUrls.mega, defU.mega) || defU.mega,
          power: sanitizeEmbedUrl(parsed.embedUrls.power, defU.power) || defU.power,
          overview: sanitizeEmbedUrl(parsed.embedUrls.overview, defU.overview) || defU.overview
        };
        saveEmbedUrls(cleanU);
        if (typeof applyEmbedUrlsToDom === "function") applyEmbedUrlsToDom(cleanU);
      }
      if (isBundle && parsed.uiPrefs && typeof applyUiPrefs === "function") {
        applyUiPrefs(parsed.uiPrefs, true);
        if (typeof saveUiPrefs === "function") saveUiPrefs(parsed.uiPrefs);
      }
      invalidateFeasibleScoreCache();
      if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions();
      renderAlgoSettings();
      logAdminAction("weights_imported", file.name, isBundle ? "Nạp gói cấu hình JSON v2" : "Nạp trọng số JSON");
      Utils.toast(isBundle ? "Đã nạp toàn bộ cấu hình, preset & tuỳ chỉnh từ JSON" : "Đã nạp cấu hình thuật toán", "success", 4500);
    } catch (err) { Utils.toast("Lỗi đọc JSON: " + err.message, "error", 5000); }
  };
  input.click();
};

/* ═══ 4.3 — FILTER UI (THUẬT TOÁN 8 ĐẶC TRƯNG F1–F8 CHI TIẾT) ═══ */
CVN.filterUI = { view: "balls", filter: "pass", sort: "l4", dir: -1, decade: "all", query: "", inspectNum: null, inspectSpec: false, followupPick: null, period: "30", ballsShowAll: false, allowHiddenSelect: false };

function setMobileNavActive(key) {
  const nav = document.getElementById("mobileQuickNav"); if (!nav) return;
  nav.querySelectorAll("button").forEach(b => {
    const act = b.dataset.action;
    let isOn = false;
    if (key === "filter") isOn = (act === "toggle-filter" || act === "open-filter");
    else if (key === "tools") isOn = (act === "mobile-tools");
    else if (key === "history") isOn = (act === "open-history");
    else if (key === "sidebar" || key === "main") isOn = (act === "mob-jump" && b.dataset.target === key);
    b.classList.toggle("active", isOn);
    if (b.hasAttribute("aria-pressed")) b.setAttribute("aria-pressed", String(isOn));
  });
}
function setMobileFilterButton(open) {
  const nav = document.getElementById("mobileQuickNav"), button = nav?.querySelector("[data-action=\"toggle-filter\"],[data-action=\"open-filter\"]");
  nav?.classList.toggle("filter-open", open);
  if (button) { button.setAttribute("aria-pressed", String(open)); button.classList.toggle("active", open); }
}
function closeOtherModals(except) {
  if (except !== "compose") {
    const cm = document.getElementById("composeModal");
    if (cm && cm.style.display === "flex") { cm.style.display = "none"; setMobileHistoryButton(false); }
  }
  if (except !== "tools") {
    const tm = document.getElementById("toolsModalOverlay");
    if (tm && tm.style.display === "flex") { tm.style.display = "none"; setMobileToolsButton(false); setMobileFilterButton(false); }
  }
  if (except !== "extractor") {
    const ex = document.getElementById("extractorModalOverlay");
    if (ex && ex.style.display === "flex") ex.style.display = "none";
  }
  if (except !== "donate") closeDonateModal();
}
function renderFilterHubTab() {
  const pane = document.getElementById("hubPane"); if (!pane) return;
  const type = CVN.currentType, cfg = CVN.GAMES[type], rows = CVN.online[type] || [];
  if (!CVN.filterUI) CVN.filterUI = {};
  CVN.filterUI.period = "30";
  const periodVal = String(CVN.filterUI.period);
  const maxLimit = typeof getMaxDrawLimit === "function" ? getMaxDrawLimit() : 350;
  const periodVals = [10, 30, 50, 100, 200, 350, 500, 1000, 2000, 3000].filter(v => v <= maxLimit);
  const periodNum = parseInt(periodVal, 10) || 30;
  if (!periodVals.includes(periodNum)) periodVals.push(periodNum);
  periodVals.sort((a, b) => a - b);
  const periodOpts = periodVals.map(v => `<option value="${v}"${String(v) === periodVal ? " selected" : ""}>${v} kỳ</option>`).join("");

  pane.innerHTML = `<div class="flt-split-grid">
    <section class="flt-col-left">
      <div class="flt-col-head">
        <span style="color:var(--glow);font-weight:900;font-size:.76rem">1. Phân tích số khả thi 8F (${escapeHtml(cfg.name)})</span>
        <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap">
          <select id="feasiblePeriodSelect" class="count-select" data-tooltip-id="fltPeriod" title="Số kỳ lịch sử quét lọc">${periodOpts}</select>
          <select id="feasiblePresetSelect" class="count-select" data-tooltip-id="fltPreset" title="Chọn nhánh trọng số lọc 8F" style="max-width:165px">
            <option value="custom">Theo Cài đặt</option>
            <option value="balanced">⚖️ Cân bằng (8F)</option>
            <option value="near">🔥 Gần &amp; Hawkes</option>
            <option value="far">❄️ Xa &amp; KDE</option>
            <option value="blend">🌀 Hòa trộn 3 Cực</option>
            <option value="markov">🔗 Markov &amp; Co-oc</option>
            <optgroup id="feasibleCustomPresetsGroup" label="Preset tùy chỉnh" style="display:none"></optgroup>
          </select>
        </div>
      </div>
      <div class="flt-toolbar-actions">
        <button type="button" class="btn-export-premium" data-action="calc-feasible" style="height:24px;padding:0 10px;font-size:.66rem;border-color:var(--green);color:var(--green)">⚡ LỌC</button>
        <button type="button" class="btn-clear-premium" data-action="reset-filter" style="height:24px;padding:0 8px;font-size:.64rem">🔄 RESET</button>
        <div id="feasibleActionButtons" class="flt-sub-actions hidden">
          <button type="button" class="btn-mini-pill" data-action="select-top-feasible" data-top="6" title="Chọn nhanh 6 số điểm 8F cao nhất">🏆 Top 6</button>
          <button type="button" class="btn-mini-pill" data-action="select-top-feasible" data-top="10" title="Chọn nhanh 10 số điểm 8F cao nhất">🏆 Top 10</button>
          <button type="button" class="btn-mini-pill" data-action="select-top-feasible" data-top="15" title="Chọn nhanh 15 số điểm 8F cao nhất">🏆 Top 15</button>
          <button type="button" class="btn-mini-pill" data-action="select-top-feasible" data-top="18" title="Chọn nhanh 18 số điểm 8F cao nhất">🏆 Top 18</button>
          <button type="button" class="btn-mini-pill" data-action="select-balanced-decades" title="Chọn rải đều mỗi hàng chục">⚖️ Rải chục</button>
          <button type="button" class="btn-mini-pill" data-action="select-all-feasible" title="Chọn tất cả số đạt ngưỡng">✓ Chọn hết</button>
          <button type="button" class="btn-mini-pill" data-action="deselect-all-feasible" title="Bỏ chọn hết">✕ Bỏ hết</button>
          <button type="button" class="btn-mini-pill" data-action="test-feasible-matrix" style="border-color:var(--yellow);color:var(--yellow)" title="Đưa vào hàng Thử nghiệm trên ma trận">🧪 Thử</button>
          <button type="button" class="btn-grant-action" data-action="apply-feasible" style="height:22px;padding:0 9px;font-size:.63rem">✓ NẠP VÀO KHÓA</button>
        </div>
      </div>
      <div id="feasibleStatusBar" class="feasible-status-bar">
        <span id="feasibleStatusIcon">⚠️</span>
        <span id="feasibleStatusText">Chưa lọc — Bấm ⚡ LỌC</span>
      </div>
      <div id="fltLeftScroll" class="flt-left-scroll">
        <div id="feasibleContentArea"></div>
      </div>
    </section>
    <section class="flt-col-right">
      <div class="flt-col-head">
        <span style="color:var(--yellow);font-weight:900;font-size:.76rem">2. Bảng quy đổi hàng chục &amp; Tần suất</span>
        <span style="font-size:.64rem;color:var(--muted);font-weight:700"><b id="conversionModalTypeTitle" style="color:var(--glow)">${escapeHtml(cfg.name)}</b> · Biên <b id="conversionModalTopText" style="color:var(--text)">01</b>–<b id="conversionModalBottomText" style="color:var(--text)">10</b></span>
      </div>
      <div id="conversionTableContainer" class="flt-right-scroll"></div>
    </section>
  </div>`;

  if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions();
  const psel = document.getElementById("feasiblePresetSelect");
  if (psel) {
    const curAlgo = document.getElementById("algoSelect")?.value || "algo1";
    const cName = getCustomPresetNameFromAlgo(curAlgo);
    if (cName && loadCustomPresets()[cName]) psel.value = "saved:" + cName;
    else {
      const pm = getAlgoPresetMode(curAlgo);
      psel.value = pm || "custom";
    }
  }
  const area = document.getElementById("feasibleContentArea");
  if (!rows.length) {
    if (area) area.innerHTML = "<div style=\"color:var(--muted);font-size:.72rem;text-align:center;padding:14px\">Chưa có dữ liệu kỳ quay cho đài này.</div>";
  } else if (CVN.feasible[type].calculatedMain.length > 0) {
    if (feasibleResultsStale(CVN.feasible[type], type)) Actions["calc-feasible"]();
    else renderFeasibleNumbersUI();
  } else if (area) {
    area.innerHTML = "<div style=\"color:var(--muted);font-size:.72rem;text-align:center;padding:14px\">Chưa lọc — Chọn số kỳ / nhánh rồi bấm <b>⚡ LỌC</b> để phân tích chi tiết 8 đặc trưng</div>";
  }
  updateFeasibleStatusBar();
  renderConversionTable();
  setMobileFilterButton(true);
}
Actions["open-filter"] = function () {
  const rows = CVN.online[CVN.currentType] || [];
  if (rows.length === 0) { Utils.toast("Dữ liệu đài trống", "warning"); return; }
  Hub.game = CVN.currentType;
  openHub("filter");
};
Actions["toggle-filter"] = function () {
  const overlay = document.getElementById("toolsModalOverlay");
  if (overlay?.style.display === "flex" && Hub.tab === "filter") {
    Actions["close-tools"]();
    return;
  }
  Actions["open-filter"]();
};
Actions["close-filter"] = () => {
  if (Actions["close-tools"]) Actions["close-tools"]();
};
Actions["calc-feasible"] = function (el, opts) {
  const silent = !!(opts && opts.silent);
  const rows = CVN.online[CVN.currentType] || []; if (rows.length === 0) { if (!silent) Utils.toast("Chưa có dữ liệu", "warning"); return; }
  const period = parseInt(document.getElementById("feasiblePeriodSelect")?.value, 10) || 30, targetRows = rows.slice(0, period), cfg = CVN.GAMES[CVN.currentType];
  const presetVal = document.getElementById("feasiblePresetSelect")?.value || "custom";
  const resolved = resolveWeightsForTag(presetVal);
  const effW = resolved.weights, pTag = resolved.tag;
  const mainRes = runFourLayerFilter(getRowsForPool(targetRows, "main", CVN.currentType), cfg.max, "main", CVN.currentType, effW, pTag);
  const specRes = (cfg.hasSpec && cfg.specSeparate) ? runFourLayerFilter(targetRows, cfg.specMax, "spec", CVN.currentType, effW, pTag) : null;
  const fbt = CVN.feasible[CVN.currentType];
  const allowHidden = !!CVN.filterUI.allowHiddenSelect;
  fbt.calculatedMain = mainRes.calculatedNums; fbt.calculatedSpec = specRes ? specRes.calculatedNums : [];
  fbt.selectedMain = fbt.selectedMain.filter(n => mainRes.details && mainRes.details[n] && (allowHidden || mainRes.calculatedNums.includes(n)));
  fbt.selectedSpec = fbt.selectedSpec.filter(n => specRes && specRes.details && specRes.details[n] && (allowHidden || specRes.calculatedNums.includes(n)));
  fbt.scores = mainRes.scores; fbt.details = mainRes.details; fbt.poleMap = mainRes.poleMap || {};
  fbt.specScores = specRes ? specRes.scores : {}; fbt.specDetails = specRes ? specRes.details : {};
  fbt.layerSummaries = mainRes.layerSummaries || null;
  fbt.scannedPeriod = targetRows.length;
  fbt.presetLabel = resolved.label;
  fbt.presetTag = pTag;
  fbt.weightsVer = CVN._weightsVer || 1;
  fbt.dataVer = CVN._dataVer || 1;
  fbt.mainSig = filterWeightsSignature(effW, CVN.currentType, "main");
  fbt.specSig = (cfg.hasSpec && cfg.specSeparate) ? filterWeightsSignature(effW, CVN.currentType, "spec") : "";
  if (silent) {
    if (!CVN.filterUI.inspectNum || !mainRes.details || !mainRes.details[CVN.filterUI.inspectNum]) CVN.filterUI.inspectNum = mainRes.calculatedNums[0] || null;
  } else {
    CVN.filterUI.inspectNum = mainRes.calculatedNums[0] || null; CVN.filterUI.inspectSpec = false; CVN.filterUI.followupPick = null;
  }
  renderFeasibleNumbersUI(); updateFeasibleStatusBar();
  if (silent) return;
  const branchHint = pTag ? " · nhánh preset (chọn 'Theo Cài đặt' để lọc theo thông số vừa chỉnh)" : "";
  Utils.toast(`Đã lọc 8F (${fbt.presetLabel}): ${mainRes.calculatedNums.length}/${cfg.max} số đạt ngưỡng (${targetRows.length} kỳ)${branchHint}`, "success", 3400);
};
Actions["reset-filter"] = function () {
  if (!confirm(`Huỷ kết quả lọc đài ${CVN.currentType.toUpperCase()}?`)) return;
  CVN.feasible[CVN.currentType] = freshFeasible();
  CVN.filterUI.inspectNum = null; CVN.filterUI.decade = "all"; CVN.filterUI.query = ""; CVN.filterUI.ballsShowAll = false; CVN.filterUI.followupPick = null; CVN.filterUI.allowHiddenSelect = false;
  document.getElementById("feasibleContentArea").innerHTML = "<div style=\"color:var(--muted);font-size:.72rem;text-align:center;padding:12px\">Đã RESET — Bấm <b>⚡ LỌC</b> để bắt đầu</div>";
  updateFeasibleStatusBar();
  Utils.toast("Đã RESET bộ lọc", "success");
};
Actions["select-top-feasible"] = function (el) {
  const topN = parseInt(el.dataset.top, 10) || 6;
  const fbt = CVN.feasible[CVN.currentType], cfg = CVN.GAMES[CVN.currentType];
  if (!fbt.calculatedMain.length) { Utils.toast("Bấm ⚡ LỌC trước", "warning"); return; }
  fbt.selectedMain = fbt.calculatedMain.slice(0, topN);
  if (cfg.specSeparate && fbt.calculatedSpec.length > 0) fbt.selectedSpec = [fbt.calculatedSpec[0]];
  CVN.filterUI.inspectNum = fbt.selectedMain[0] || null; CVN.filterUI.inspectSpec = false;
  renderFeasibleNumbersUI(); updateFeasibleStatusBar();
};
Actions["select-balanced-decades"] = function () {
  const fbt = CVN.feasible[CVN.currentType], cfg = CVN.GAMES[CVN.currentType];
  if (!fbt.calculatedMain.length) { Utils.toast("Bấm ⚡ LỌC trước", "warning"); return; }
  const groups = {};
  fbt.calculatedMain.forEach(n => { const d = getDecade(n); (groups[d] = groups[d] || []).push(n); });
  const decKeys = Object.keys(groups).sort((a, b) => Number(a) - Number(b));
  const targetTotal = Math.min(fbt.calculatedMain.length, Math.max(cfg.size * 2, 12));
  const picked = [], used = new Set();
  let round = 0;
  while (picked.length < targetTotal) {
    let added = false;
    for (const dk of decKeys) {
      const candidate = groups[dk][round];
      if (candidate && !used.has(candidate)) { picked.push(candidate); used.add(candidate); added = true; if (picked.length >= targetTotal) break; }
    }
    if (!added) break;
    round++;
  }
  fbt.selectedMain = picked;
  if (cfg.specSeparate && fbt.calculatedSpec.length > 0) fbt.selectedSpec = [fbt.calculatedSpec[0]];
  CVN.filterUI.inspectNum = picked[0] || null; CVN.filterUI.inspectSpec = false;
  renderFeasibleNumbersUI(); updateFeasibleStatusBar();
  Utils.toast(`Đã chọn ${picked.length} số 8F cao nhất rải đều ${decKeys.length} hàng chục`, "info", 2500);
};
Actions["apply-feasible"] = function () {
  const cfg = CVN.GAMES[CVN.currentType], fbt = CVN.feasible[CVN.currentType], selMain = fbt.selectedMain, selSpec = fbt.selectedSpec;
  if (selMain.length === 0 && selSpec.length === 0) { Utils.toast("Chưa chọn số", "warning"); return; }
  if (cfg.specSeparate && selMain.length === 0 && selSpec.length > 0) {
    if (!confirm("Bạn chỉ chọn số ĐB mà không có số chính. Vẫn nạp?")) return;
  }
  const psVal = document.getElementById("feasiblePresetSelect")?.value || "custom";
  const algoSel = document.getElementById("algoSelect");
  let syncedMsg = "";
  if (algoSel) {
    if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions();
    let targetAlgo = "algo1", targetLabel = "Theo Cài đặt";
    if (psVal.startsWith("saved:")) {
      const cn = psVal.slice(6);
      if (loadCustomPresets()[cn]) { targetAlgo = "algo1_custom:" + cn; targetLabel = cn; }
    } else if (psVal !== "custom" && ALGO_PRESETS[psVal]) {
      targetAlgo = "algo1_" + psVal; targetLabel = ALGO_PRESETS[psVal].label;
    }
    if (algoSel.value !== targetAlgo) {
      algoSel.value = targetAlgo;
      syncedMsg = ` · Đã đồng bộ nhánh [${targetLabel}]`;
    }
  }
  if (selMain.length > cfg.size) {
    const mainInps = document.querySelectorAll(".lock-main-val");
    mainInps.forEach(i => { i.value = ""; });
    if (cfg.specSeparate) {
      const sp = document.querySelector(".lock-spec-val");
      if (sp) sp.value = selSpec.length === 1 ? selSpec[0] : "";
    }
    highlightFilledLocks(); saveTabState(); renderMatrix();
    if (typeof updateSidebarPoolBadge === "function") updateSidebarPoolBadge();
    if (Actions["close-tools"]) Actions["close-tools"]();
    Utils.toast(`Đã kích hoạt Dàn lọc ${selMain.length} số (8F)${syncedMsg} — Bấm "Tạo bộ số" để sinh bộ số!`, "success", 4500);
    return;
  }
  if (cfg.specSeparate && selSpec.length > 1) { Utils.toast(`Chọn ${selSpec.length} số ĐB (chỉ cần 1) hoặc giữ nhiều số ĐB để làm pool`, "warning"); return; }
  const mainInps = document.querySelectorAll(".lock-main-val");
  mainInps.forEach(i => { i.value = ""; });
  selMain.slice(0, mainInps.length).forEach((num, i) => { if (mainInps[i]) mainInps[i].value = num; });
  if (cfg.specSeparate) {
    const sp = document.querySelector(".lock-spec-val");
    if (sp) sp.value = selSpec.length > 0 ? selSpec[0] : "";
  }
  highlightFilledLocks(); saveTabState(); renderMatrix();
  if (typeof updateSidebarPoolBadge === "function") updateSidebarPoolBadge();
  if (Actions["close-tools"]) Actions["close-tools"]();
  Utils.toast(`Đã NẠP ${selMain.length}/${cfg.size} số chính vào ô Khóa${syncedMsg}`, "success");
};
Actions["test-feasible-matrix"] = function () {
  const type = CVN.currentType, cfg = CVN.GAMES[type], fbt = CVN.feasible[type];
  if (!fbt.calculatedMain.length) { Utils.toast("Bấm ⚡ LỌC trước để có dữ liệu thử nghiệm", "warning"); return; }
  const srcMain = fbt.selectedMain.length ? fbt.selectedMain : fbt.calculatedMain;
  const pickMain = srcMain.slice(0, cfg.size).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  const pickSpec = cfg.specSeparate ? (fbt.selectedSpec[0] || fbt.calculatedSpec[0] || null) : null;
  CVN.activeTestIndex = -1;
  CVN.testSets[type] = { main: pickMain, spec: pickSpec, activeTestIndex: -1 };
  renderMatrix(); if (typeof renderPredictionBox === "function") renderPredictionBox();
  Utils.toast(`Đã đưa ${pickMain.join(" ")}${pickSpec ? " | " + pickSpec : ""} vào hàng THỬ NGHIỆM trên ma trận`, "success", 3200);
};
Actions["select-all-feasible"] = function () { const fbt = CVN.feasible[CVN.currentType]; fbt.selectedMain = [...fbt.calculatedMain]; fbt.selectedSpec = [...fbt.calculatedSpec]; renderFeasibleNumbersUI(); updateFeasibleStatusBar(); };
Actions["deselect-all-feasible"] = function () { const fbt = CVN.feasible[CVN.currentType]; fbt.selectedMain = []; fbt.selectedSpec = []; renderFeasibleNumbersUI(); updateFeasibleStatusBar(); };
Actions["flt-view"] = el => { CVN.filterUI.view = el.dataset.viewMode || "balls"; renderFeasibleNumbersUI(); };
Actions["flt-balls-all"] = () => { CVN.filterUI.ballsShowAll = !CVN.filterUI.ballsShowAll; renderFeasibleNumbersUI(); };
function setAllowHiddenSelect(on) {
  const ui = CVN.filterUI, fbt = CVN.feasible[CVN.currentType];
  ui.allowHiddenSelect = !!on;
  if (on) ui.ballsShowAll = true;
  if (!on && fbt) {
    fbt.selectedMain = fbt.selectedMain.filter(n => fbt.calculatedMain.includes(n));
    fbt.selectedSpec = fbt.selectedSpec.filter(n => (fbt.calculatedSpec || []).includes(n));
  }
  renderFeasibleNumbersUI(); updateFeasibleStatusBar();
  Utils.toast(on ? "Đã bật: được chọn cả số ẩn / dưới ngưỡng" : "Đã tắt: chỉ chọn được số đạt ngưỡng", "info", 2200);
}
Actions["flt-allow-hidden"] = el => setAllowHiddenSelect(el && typeof el.checked === "boolean" ? el.checked : !CVN.filterUI.allowHiddenSelect);
Actions["flt-filter"] = el => { CVN.filterUI.filter = el.dataset.flt || "pass"; renderFeasibleNumbersUI(); };
Actions["flt-dec"] = el => { const d = el.dataset.dec; CVN.filterUI.decade = (CVN.filterUI.decade === d) ? "all" : d; renderFeasibleNumbersUI(); };
Actions["flt-sort"] = el => {
  const key = el.dataset.sort; if (!key) return;
  if (CVN.filterUI.sort === key) CVN.filterUI.dir *= -1;
  else { CVN.filterUI.sort = key; CVN.filterUI.dir = (key === "num" || key === "gap") ? 1 : -1; }
  renderFeasibleNumbersUI();
};
Actions["flt-toggle-one"] = el => {
  const n = el.dataset.num, sp = el.dataset.spec === "1";
  if (n) toggleFeasibleBall(n, sp);
};
Actions["flt-inspect-only"] = el => {
  const n = el.dataset.num, sp = el.dataset.spec === "1";
  if (!n) return;
  CVN.filterUI.inspectNum = n; CVN.filterUI.inspectSpec = sp;
  CVN.filterUI.followupPick = null;
  renderFeasibleNumbersUI();
};
Actions["flt-followup-pair"] = el => {
  const targetNum = el.dataset.num;
  const baseNum = el.dataset.base || CVN.filterUI.inspectNum;
  if (!targetNum) return;
  CVN.filterUI.followupPick = { base: baseNum, target: targetNum };
  const box = document.getElementById("fltFollowupPairsBox");
  if (box) box.innerHTML = buildFollowupCoocBoxHtml(baseNum, targetNum);
  document.querySelectorAll(".flt-followup-chip").forEach(btn => btn.classList.toggle("active", btn.dataset.num === targetNum));
};
Actions["flt-fill-conv"] = el => {
  const arr = (el.dataset.pat || "").trim().split(/\s+/), cfg = CVN.GAMES[CVN.currentType];
  const inputs = [...document.querySelectorAll(".conv-custom-input")];
  inputs.forEach((inp, i) => { inp.value = arr[i] !== undefined ? arr[i] : "0"; });
  recalcConversionSearch(cfg.size);
  Utils.toast(`Đã nạp mẫu [${arr.join(" ")}] vào ô tra cứu`, "info", 1600);
};
function toggleFeasibleBall(num, isSpec) {
  const fbt = CVN.feasible[CVN.currentType], ui = CVN.filterUI, key = String(num);
  const passList = isSpec ? (fbt.calculatedSpec || []) : (fbt.calculatedMain || []);
  const details = isSpec ? (fbt.specDetails || {}) : (fbt.details || {});
  const arr = isSpec ? fbt.selectedSpec : fbt.selectedMain, idx = arr.indexOf(key);
  if (idx > -1) arr.splice(idx, 1);
  else {
    if (!details[key]) { Utils.toast(`Số ${key} chưa có trong lần lọc này — bấm ⚡ LỌC lại`, "warning", 2400); return; }
    if (!passList.includes(key) && !ui.allowHiddenSelect) {
      Utils.toast(`Số ${key} đang ẩn (dưới ngưỡng / bị loại) — tích ô "Cho phép chọn số ẩn" để chọn`, "warning", 2800);
      return;
    }
    arr.push(key);
  }
  CVN.filterUI.inspectNum = key; CVN.filterUI.inspectSpec = !!isSpec; CVN.filterUI.followupPick = null;
  renderFeasibleNumbersUI(); updateFeasibleStatusBar();
}

function buildFollowupCoocBoxHtml(baseNum, targetNum) {
  const type = CVN.currentType, cfg = CVN.GAMES[type], allRows = CVN.online[type] || [];
  const tVal = parseInt(targetNum, 10);
  if (!Number.isFinite(tVal) || !allRows.length) return "";
  const cooc = new Int32Array(cfg.max + 1);
  let totalApp = 0;
  for (let r = 0; r < allRows.length; r++) {
    const meta = getRowMeta(allRows[r]);
    const pool = type === "power" && Number.isFinite(meta.specInt) ? [...meta.mainInts, meta.specInt] : meta.mainInts;
    if (!pool.includes(tVal)) continue;
    totalApp++;
    for (let j = 0; j < pool.length; j++) {
      const v = pool[j];
      if (v >= 1 && v <= cfg.max && v !== tVal) cooc[v]++;
    }
  }
  const pairs = [];
  for (let n = 1; n <= cfg.max; n++) {
    if (cooc[n] > 0) pairs.push({ n: pad2(n), c: cooc[n] });
  }
  pairs.sort((a, b) => (b.c - a.c) || (parseInt(a.n, 10) - parseInt(b.n, 10)));
  const top = pairs.slice(0, 12);
  const chips = top.length
    ? top.map(it => `<button type="button" class="flt-followup-chip" data-action="flt-inspect-only" data-num="${it.n}" data-spec="0" title="Bấm để soi chi tiết số ${it.n} (cùng ra ${it.c}/${totalApp} kỳ với ${escapeHtml(targetNum)})"><b>${escapeHtml(targetNum)}–${it.n}</b><span>×${it.c}</span></button>`).join("")
    : "<span style=\"color:var(--muted);font-size:.6rem\">Chưa có cặp đi cùng thống kê được.</span>";
  return `<div class="flt-cooc-head">
    <span>🤝 Các cặp hay đi cùng số <b style="color:var(--yellow)">${escapeHtml(targetNum)}</b> (sau kỳ có ${escapeHtml(baseNum)} · ${totalApp} kỳ mẫu)</span>
    <button type="button" class="action-inline-btn" data-action="flt-inspect-only" data-num="${escapeAttr(targetNum)}" data-spec="0" style="border-color:var(--glow);color:var(--glow)">🔎 Soi số ${escapeHtml(targetNum)}</button>
  </div>
  <div class="flt-cooc-chips">${chips}</div>`;
}

function buildFollowupHtml(num, isSpec, cfg) {
  if (isSpec) return "";
  const type = CVN.currentType, allRows = CVN.online[type] || [];
  if (allRows.length < 2) return "";
  const targetVal = parseInt(num, 10);
  if (!Number.isFinite(targetVal)) return "";
  const freq = new Int32Array(cfg.max + 1);
  let matchedDraws = 0;
  for (let r = 1; r < allRows.length; r++) {
    const meta = getRowMeta(allRows[r]);
    let hasNum = meta.mainInts.includes(targetVal);
    if (!hasNum && type === "power" && meta.specInt === targetVal) hasNum = true;
    if (!hasNum) continue;
    matchedDraws++;
    const nextMeta = getRowMeta(allRows[r - 1]);
    const seen = new Set();
    for (let j = 0; j < nextMeta.mainInts.length; j++) {
      const nv = nextMeta.mainInts[j];
      if (nv >= 1 && nv <= cfg.max && !seen.has(nv)) { seen.add(nv); freq[nv]++; }
    }
  }
  const ranked = [];
  for (let n = 1; n <= cfg.max; n++) { if (freq[n] > 0) ranked.push({ n: pad2(n), c: freq[n] }); }
  ranked.sort((a, b) => (b.c - a.c) || (parseInt(a.n, 10) - parseInt(b.n, 10)));
  const topList = ranked.slice(0, 15);
  const picked = (CVN.filterUI.followupPick && CVN.filterUI.followupPick.base === num) ? CVN.filterUI.followupPick.target : null;
  const chips = topList.length
    ? topList.map(it => `<button type="button" class="flt-followup-chip ${picked === it.n ? "active" : ""}" data-action="flt-followup-pair" data-num="${it.n}" data-base="${escapeAttr(num)}" title="Số ${it.n} ra ${it.c}/${matchedDraws} lần ở kỳ kế tiếp sau số ${escapeHtml(num)} — Bấm để xem các cặp đi cùng với ${it.n}"><b>${it.n}</b><span>×${it.c}</span></button>`).join("")
    : "<span style=\"color:var(--muted);font-size:.6rem\">Chưa có dữ liệu kỳ kế tiếp cho số này.</span>";
  const pairBoxHtml = picked
    ? buildFollowupCoocBoxHtml(num, picked)
    : `<div style="font-size:.6rem;color:var(--muted)">💡 Bấm vào một bóng kỳ kế tiếp phía trên để xem <b>các cặp số hay đi cùng nhau</b> ngay tại đây.</div>`;
  return `<div class="flt-followup-wrap" data-tooltip-id="fltFollowup">
    <div class="flt-followup-title"><span>🔀 Bóng kỳ kế tiếp hay ra sau số ${escapeHtml(num)} <span class="tooltip-icon">?</span></span><span style="color:var(--muted);font-weight:700">${matchedDraws} kỳ đối chiếu</span></div>
    <div class="flt-followup-list">${chips}</div>
    <div id="fltFollowupPairsBox" class="flt-cooc-box">${pairBoxHtml}</div>
  </div>`;
}

function buildFeasibleInspectCard(fbt, cfg) {
  const ui = CVN.filterUI;
  let num = ui.inspectNum, isSpec = ui.inspectSpec;
  if (!num || (!isSpec && !fbt.details[num]) || (isSpec && !fbt.specDetails[num])) {
    num = fbt.selectedMain[0] || fbt.calculatedMain[0] || null; isSpec = false;
    ui.inspectNum = num; ui.inspectSpec = false;
  }
  if (!num) return "";
  const det = isSpec ? (fbt.specDetails[num] || {}) : (fbt.details[num] || {});
  const sc = isSpec ? (fbt.specScores[num] || 0) : (fbt.scores[num] || 0);
  const rankPool = isSpec
    ? Object.keys(fbt.specScores).sort((a, b) => (fbt.specScores[b] || 0) - (fbt.specScores[a] || 0))
    : Object.keys(fbt.scores).sort((a, b) => (fbt.scores[b] || 0) - (fbt.scores[a] || 0));
  const rank = rankPool.indexOf(num) + 1, maxSc = Math.max(0.001, sc, ...rankPool.slice(0, 1).map(k => isSpec ? (fbt.specScores[k] || 0) : (fbt.scores[k] || 0)));
  const isSel = isSpec ? fbt.selectedSpec.includes(num) : fbt.selectedMain.includes(num);
  const freqAvg = Math.min(100, Math.round((((det.f1 || 0) + (det.f2 || 0) + (det.f3 || 0)) / 3) * 100));
  const kdePct = Math.min(100, Math.round((det.f4 || 0) * 100));
  const hawkPct = Math.min(100, Math.round((det.f5 || 0) * 100));
  const mkvPct = Math.min(100, Math.round((((det.f6 || 0) + (det.f7 || 0)) / 2) * 100));
  const coocPct = Math.min(100, Math.round((det.f8 || 0) * 100));
  const totPct = Math.min(100, Math.round((sc / maxSc) * 100));
  const reg = det.regime || "REGULAR";
  const regCls = reg === "BURST" ? "regime-burst" : (reg === "DORMANT" ? "regime-dormant" : "regime-regular");
  const statusBadge = det.removed
    ? `<span style="color:var(--pink);font-weight:800">${det.excludedRecent ? "Loại: số ra kỳ trước" : "Dưới ngưỡng 8F"}${isSel ? " · đã chọn thủ công" : ""}</span>`
    : "<span style=\"color:var(--green);font-weight:800\">✓ Đạt ngưỡng</span>";
  const consecNote = (det.consec >= 2) ? `<span style="color:var(--orange)"> · 🔥 Chuỗi ${det.consec} kỳ liên tiếp</span>` : "";

  return `<div class="flt-inspect-card" id="feasibleInspectCard">
    <div class="flt-inspect-head">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <span class="hb ${isSpec ? "hb-spec" : ""}" style="margin:0">${escapeHtml(num)}</span>
        <b style="color:var(--text);font-size:.72rem">${isSpec ? "Số ĐB (9F)" : "Số chính (8F)"} · Hạng <span style="color:var(--yellow)">#${rank}/${rankPool.length}</span></b>
        <span class="regime-badge ${regCls}" title="${escapeAttr(det.regimeDetail || "")}">${escapeHtml(reg)}</span>
        <span style="font-size:.63rem">${statusBadge}${consecNote}</span>
      </div>
      <button type="button" class="action-inline-btn ${isSel ? "btn-del" : "btn-try"}" data-action="flt-toggle-one" data-num="${escapeAttr(num)}" data-spec="${isSpec ? "1" : "0"}">${isSel ? "✕ Bỏ chọn" : "✓ Chọn số này"}</button>
    </div>
    <div class="flt-inspect-grid">
      <div class="flt-stat-box"><small>Điểm 8F (Chuẩn)</small><b style="color:var(--glow)">${sc.toFixed(3)}</b></div>
      <div class="flt-stat-box"><small>Hawkes λ(t)</small><b style="color:var(--pink)">${(det.hawkes || 0).toFixed(2)}</b></div>
      <div class="flt-stat-box"><small>KDE Gap</small><b style="color:var(--yellow)">${(det.kde || 0).toFixed(3)}</b></div>
      <div class="flt-stat-box"><small>Gap / TB</small><b style="color:${(det.gap || 0) >= 10 ? "var(--orange)" : "var(--text)"}">${det.gap ?? 0} / ${(det.avgGap || 0).toFixed(1)}</b></div>
    </div>
    <div class="flt-bar-row"><span style="color:var(--glow)">F1–F3 Tần suất</span><div class="flt-bar-track"><div class="flt-bar-fill" style="width:${freqAvg}%;background:#38bdf8"></div></div><span style="text-align:right;font-family:var(--font-mono)">${(((det.f1 || 0) + (det.f2 || 0) + (det.f3 || 0)) / 3).toFixed(2)}</span></div>
    <div class="flt-bar-row"><span style="color:var(--yellow)">F4 KDE Gap</span><div class="flt-bar-track"><div class="flt-bar-fill" style="width:${kdePct}%;background:#facc15"></div></div><span style="text-align:right;font-family:var(--font-mono)">${(det.f4 || 0).toFixed(2)}</span></div>
    <div class="flt-bar-row"><span style="color:var(--pink)">F5 Hawkes λ</span><div class="flt-bar-track"><div class="flt-bar-fill" style="width:${hawkPct}%;background:#ff007f"></div></div><span style="text-align:right;font-family:var(--font-mono)">${(det.f5 || 0).toFixed(2)}</span></div>
    <div class="flt-bar-row"><span style="color:var(--purple)">F6–F7 Markov</span><div class="flt-bar-track"><div class="flt-bar-fill" style="width:${mkvPct}%;background:#a855f7"></div></div><span style="text-align:right;font-family:var(--font-mono)">${(((det.f6 || 0) + (det.f7 || 0)) / 2).toFixed(2)}</span></div>
    <div class="flt-bar-row"><span style="color:var(--green)">F8 Co-oc (Kỳ trước)</span><div class="flt-bar-track"><div class="flt-bar-fill" style="width:${coocPct}%;background:#10b981"></div></div><span style="text-align:right;font-family:var(--font-mono)">${(det.f8 || 0).toFixed(2)}</span></div>
    <div class="flt-bar-row" style="margin-bottom:0"><span style="color:var(--green);font-weight:800">Ensemble 8F</span><div class="flt-bar-track"><div class="flt-bar-fill" style="width:${totPct}%;background:linear-gradient(90deg,#00f2fe,#00ff66)"></div></div><span style="text-align:right;font-family:var(--font-mono);color:var(--green);font-weight:800">${sc.toFixed(3)}</span></div>
    ${buildFollowupHtml(num, isSpec, cfg)}
  </div>`;
}

function getFilteredTableItems(fbt, ui, allMain, avgGap) {
  const rankMap = new Map();
  fbt.calculatedMain.forEach((n, idx) => rankMap.set(n, idx + 1));
  let items = allMain.map(n => {
    const d = fbt.details[n] || {};
    return {
      n, l4: fbt.scores[n] || 0, kde: d.kde || 0, hawkes: d.hawkes || 0,
      markov: ((d.f6 || 0) + (d.f7 || 0)) / 2, cooc: d.f8 || 0,
      gap: d.gap ?? 0, freq: d.freq ?? 0, freq5: d.freq5 ?? 0,
      consec: d.consec ?? 0, regime: d.regime || "REGULAR",
      removed: !!d.removed, excludedRecent: !!d.excludedRecent, rank: rankMap.get(n) || 0
    };
  });
  if (ui.decade !== "all") items = items.filter(it => String(getDecade(it.n)) === ui.decade);
  if (ui.filter === "pass") items = items.filter(it => !it.removed);
  else if (ui.filter === "hot") items = items.filter(it => it.freq5 >= 2 || it.regime === "BURST");
  else if (ui.filter === "cold") items = items.filter(it => it.gap >= Math.ceil(avgGap) || it.regime === "DORMANT");
  else if (ui.filter === "selected") items = items.filter(it => fbt.selectedMain.includes(it.n));
  if (ui.query) {
    const q = ui.query.replace(/\D/g, "");
    if (q) items = items.filter(it => it.n.includes(q) || String(parseInt(it.n, 10)) === q);
  }
  const sk = ui.sort || "l4", dir = ui.dir || -1;
  items.sort((a, b) => {
    const va = sk === "num" ? parseInt(a.n, 10) : (a[sk] ?? 0), vb = sk === "num" ? parseInt(b.n, 10) : (b[sk] ?? 0);
    return (va - vb) * dir || (parseInt(a.n, 10) - parseInt(b.n, 10));
  });
  return items;
}
function renderFeasibleTableRowsHtml(items, fbt, avgGap) {
  if (items.length === 0) return "<tr><td colspan=\"10\" style=\"color:var(--muted);padding:12px\">Không có số nào khớp điều kiện lọc</td></tr>";
  const selSet = new Set(fbt.selectedMain);
  const maxL4 = Math.max(0.001, ...items.map(x => x.l4));
  let html = "";
  items.forEach(it => {
    const sel = selSet.has(it.n);
    const cls = (sel ? "flt-row-sel " : "") + (it.removed ? "flt-row-dim" : "");
    const stTxt = sel ? "<b style=\"color:var(--glow)\">✓ Chọn</b>" : (it.removed ? `<span style="color:var(--pink)">${it.excludedRecent ? "Loại (kỳ trước)" : "Dưới ngưỡng"}</span>` : `<span style="color:var(--green)">#${it.rank}</span>`);
    const barW = Math.min(100, Math.round((it.l4 / maxL4) * 100));
    const regCol = it.regime === "BURST" ? "var(--pink)" : (it.regime === "DORMANT" ? "var(--yellow)" : "var(--green)");
    html += `<tr class="flt-row-item ${cls}" data-num="${it.n}" data-spec="0" style="cursor:pointer">
      <td><span class="hb" style="min-width:24px;height:20px;font-size:.66rem;margin:0">${escapeHtml(it.n)}</span></td>
      <td style="color:var(--glow);font-weight:900;font-family:var(--font-mono)">${it.l4.toFixed(3)}<div class="flt-mini-bar"><span style="width:${barW}%"></span></div></td>
      <td style="font-family:var(--font-mono)">${it.kde.toFixed(3)}</td>
      <td style="font-family:var(--font-mono);color:var(--pink)">${it.hawkes.toFixed(2)}</td>
      <td style="font-family:var(--font-mono)">${it.markov.toFixed(2)}</td>
      <td style="font-family:var(--font-mono)">${it.cooc.toFixed(2)}</td>
      <td style="color:${it.gap >= Math.ceil(avgGap) ? "var(--orange)" : "var(--text)"};font-weight:700">${it.gap}</td>
      <td style="color:${it.freq5 >= 2 ? "var(--yellow)" : "var(--muted)"};font-weight:700">${it.freq5}${it.consec >= 2 ? "🔥" : ""}</td>
      <td style="color:${regCol};font-size:.58rem;font-weight:800">${it.regime}</td>
      <td>${stTxt}</td>
    </tr>`;
  });
  return html;
}
function renderFeasibleNumbersUI() {
  const fbt = CVN.feasible[CVN.currentType], cfg = CVN.GAMES[CVN.currentType], container = document.getElementById("feasibleContentArea"); if (!container) return;
  const scrollArea = document.getElementById("fltLeftScroll");
  const prevOuterScroll = scrollArea ? scrollArea.scrollTop : 0;
  const prevTableScroll = document.getElementById("fltTableScroll")?.scrollTop || 0;
  const ui = CVN.filterUI, allMain = Object.keys(fbt.details || {});
  if (!fbt.calculatedMain.length && !allMain.length) {
    container.innerHTML = "<div style=\"color:var(--muted);font-size:.72rem;text-align:center;padding:10px\">Chưa lọc — Bấm ⚡ LỌC</div>";
    return;
  }

  const decMap = {};
  fbt.calculatedMain.forEach(n => { const d = getDecade(n); decMap[d] = (decMap[d] || 0) + 1; });
  const decChipsHtml = Array.from({ length: cfg.decades }, (_, d) => {
    const cnt = decMap[d] || 0, on = ui.decade === String(d) ? "on" : "";
    return `<button type="button" class="flt-dec-chip ${on}" data-action="flt-dec" data-dec="${d}" title="Lọc nhanh các số thuộc đầu ${d}x">${d}x: <b>${cnt}</b></button>`;
  }).join("");

  const sortedGap = [...allMain].sort((a, b) => (fbt.details[b]?.gap || 0) - (fbt.details[a]?.gap || 0));
  const sortedHawk = [...allMain].sort((a, b) => (fbt.details[b]?.hawkes || 0) - (fbt.details[a]?.hawkes || 0));
  const s = fbt.layerSummaries || { evenRatio: 0.5, lowRatio: 0.5, avgValRecent: 0 };
  const evPct = Math.round((s.evenRatio || 0.5) * 100), loPct = Math.round((s.lowRatio || 0.5) * 100);
  const poleInfo = s.poleCounts
    ? `<div class="flt-kpi"><small>Phân cực 3 nhóm</small><b style="color:var(--text)">🔥${s.poleCounts.hot || 0} · ⚖️${s.poleCounts.neutral || 0} · ❄️${s.poleCounts.cold || 0}</b></div>`
    : `<div class="flt-kpi"><small>🔥 Burst λ cao</small><b style="color:var(--pink)">${sortedHawk.slice(0, 3).join(" · ") || "-"}</b></div>`;
  const sumBanner = `<div class="flt-kpis">
    <div class="flt-kpi"><small>Chẵn / Lẻ 30K</small><b style="color:var(--glow)">${evPct}% / ${100 - evPct}%</b></div>
    <div class="flt-kpi"><small>Thấp / Cao</small><b style="color:var(--yellow)">${loPct}% / ${100 - loPct}%</b></div>
    <div class="flt-kpi"><small>Hawkes λ TB</small><b style="color:var(--pink)">${(s.hawkesAvg || 0).toFixed(2)}</b></div>
    <div class="flt-kpi"><small>Đạt ngưỡng 8F</small><b style="color:var(--green)">${fbt.calculatedMain.length}/${cfg.max}</b></div>
    ${poleInfo}
    <div class="flt-kpi"><small>❄️ Gan cao</small><b style="color:var(--orange)">${sortedGap.slice(0, 2).map(n => `${n}(${fbt.details[n].gap})`).join(" ") || "-"}</b></div>
  </div>`;

  const modeBar = `<div class="flt-mode-bar">
    <div class="flt-tabs">
      <button type="button" class="flt-tab-btn ${ui.view === "balls" ? "on" : ""}" data-action="flt-view" data-view-mode="balls">🎱 Thẻ bóng</button>
      <button type="button" class="flt-tab-btn ${ui.view === "table" ? "on" : ""}" data-action="flt-view" data-view-mode="table">📋 Bảng chi tiết 8F</button>
      ${feasibleResultsStale(fbt, CVN.currentType) ? `<button type="button" class="flt-chip" data-action="calc-feasible" style="border-color:var(--orange);color:var(--orange)" title="Bộ trọng số hiện tại khác lần lọc trước — bấm để lọc lại">⚠ Cấu hình đã đổi — lọc lại</button>` : ""}
    </div>
    <div class="flt-decade-strip" style="margin:0">
      <button type="button" class="flt-dec-chip ${ui.decade === "all" ? "on" : ""}" data-action="flt-dec" data-dec="all">Tất cả chục</button>
      ${decChipsHtml}
    </div>
  </div>`;

  let bodyHtml = "";
  if (ui.view === "balls") {
    const rankedAll = allMain.slice().sort((a, b) => (fbt.scores[b] || 0) - (fbt.scores[a] || 0) || (parseInt(a, 10) - parseInt(b, 10)));
    const hiddenSelectedMain = fbt.selectedMain.filter(n => !fbt.calculatedMain.includes(n));
    const basePoolList = ui.ballsShowAll ? rankedAll : [...fbt.calculatedMain, ...hiddenSelectedMain];
    const list = ui.decade === "all" ? basePoolList : basePoolList.filter(n => String(getDecade(n)) === ui.decade);
    const rankMap = new Map(); rankedAll.forEach((n, idx) => rankMap.set(n, idx + 1));
    bodyHtml += `<div style="margin-bottom:8px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:4px">
        <span style="font-size:.68rem;color:var(--green);font-weight:700">${ui.ballsShowAll ? "Toàn bộ dãy số" : "Tập số chính khả thi (8F)"} (${list.length}/${ui.ballsShowAll ? rankedAll.length : fbt.calculatedMain.length} số · Quét ${fbt.scannedPeriod} kỳ):</span>
        <span style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap">
          <label class="flt-chip ${ui.allowHiddenSelect ? "on" : ""}" style="cursor:pointer;display:inline-flex;align-items:center;gap:5px" title="Cho phép chọn cả số ẩn / dưới ngưỡng / bị loại kỳ trước">
            <input type="checkbox" id="fltAllowHiddenCb" ${ui.allowHiddenSelect ? "checked" : ""} style="width:13px;height:13px;margin:0;accent-color:var(--orange)">
            <span>Cho phép chọn số ẩn</span>
          </label>
          <button type="button" class="flt-chip ${ui.ballsShowAll ? "on" : ""}" data-action="flt-balls-all" title="Bật/tắt hiển thị cả các số dưới ngưỡng">${ui.ballsShowAll ? "👁️ Đang hiện cả số bị loại" : "👁️ Hiện thêm số bị loại"}</button>
        </span>
      </div>
      <div class="flt-ball-grid">`;
    if (list.length === 0) bodyHtml += "<span style=\"color:var(--muted);font-size:.72rem\">Không có số phù hợp bộ lọc</span>";
    else list.forEach(n => {
      const det = fbt.details[n] || {}, sc = fbt.scores[n] || 0, sel = fbt.selectedMain.includes(n) ? "selected" : "";
      const rankIdx = rankMap.get(n) || 0;
      const isInsp = (!ui.inspectSpec && ui.inspectNum === n) ? "inspected" : "";
      const topCls = (!det.removed && rankIdx <= cfg.size) ? "fball-top" : "";
      const failCls = det.removed ? "fball-fail" : "";
      const reason = det.excludedRecent ? " (Loại: số ra kỳ trước)" : (det.removed ? " (Dưới ngưỡng)" : "");
      const tip = `#${rankIdx}${reason} | 8F:${sc.toFixed(3)} | KDE:${(det.kde || 0).toFixed(3)} | Hawkes λ:${(det.hawkes || 0).toFixed(2)} | ${det.regime || "REGULAR"} | Gap:${det.gap ?? 0}`;
      bodyHtml += `<span class="feasible-num-ball ${sel} ${isInsp} ${topCls} ${failCls}" data-num="${n}" data-spec="0" title="${escapeAttr(tip)}"><span>${escapeHtml(n)}</span><span class="fball-rank">#${rankIdx}</span></span>`;
    });
    bodyHtml += "</div></div>";
    if (cfg.hasSpec && cfg.specSeparate) {
      const specPass = new Set(fbt.calculatedSpec);
      const specAll = Object.keys(fbt.specDetails || {}).sort((a, b) => (fbt.specScores[b] || 0) - (fbt.specScores[a] || 0) || (parseInt(a, 10) - parseInt(b, 10)));
      const hiddenSelectedSpec = fbt.selectedSpec.filter(n => !specPass.has(n));
      const specList = (ui.allowHiddenSelect || ui.ballsShowAll) ? specAll : [...fbt.calculatedSpec, ...hiddenSelectedSpec];
      bodyHtml += `<div style="margin-bottom:4px"><div style="font-size:.68rem;color:var(--orange);font-weight:700;margin-bottom:4px">Tập số ĐB khả thi — Lồng 12 số (9F: ${fbt.calculatedSpec.length}/${cfg.specMax} số):</div><div class="flt-ball-grid">`;
      if (specList.length === 0) bodyHtml += "<span style=\"color:var(--muted);font-size:.72rem\">Không có số</span>";
      else specList.forEach(n => {
        const det = fbt.specDetails[n] || {}, sc = fbt.specScores[n] || 0, sel = fbt.selectedSpec.includes(n) ? "selected" : "";
        const isInsp = (ui.inspectSpec && ui.inspectNum === n) ? "inspected" : "";
        const ri = specAll.indexOf(n);
        const hidden = !specPass.has(n), failCls = hidden ? "fball-fail" : "";
        const reason = det.excludedRecent ? " (Loại: số ra kỳ trước)" : (hidden ? " (Dưới ngưỡng)" : "");
        const tip = `ĐB #${ri + 1}${reason} | 9F:${sc.toFixed(3)} | KDE:${(det.kde || 0).toFixed(3)} | Hawkes:${(det.hawkes || 0).toFixed(2)} | ${det.regime || "REGULAR"} | Gap:${det.gap ?? 0}`;
        bodyHtml += `<span class="feasible-num-ball spec ${sel} ${isInsp} ${failCls}" data-num="${n}" data-spec="1" title="${escapeAttr(tip)}"><span>${escapeHtml(n)}</span><span class="fball-rank">#${ri + 1}</span></span>`;
      });
      bodyHtml += "</div></div>";
    }
    bodyHtml += buildFeasibleInspectCard(fbt, cfg);
  } else {
    const avgGap = allMain.length ? (allMain.reduce((a, n) => a + (fbt.details[n]?.gap || 0), 0) / allMain.length) : 8;
    const items = getFilteredTableItems(fbt, ui, allMain, avgGap);
    const arrow = k => ui.sort === k ? (ui.dir === -1 ? " ▼" : " ▲") : "";
    const filterChips = [
      ["pass", `Đạt ngưỡng (${fbt.calculatedMain.length})`],
      ["all", `Tất cả (${allMain.length})`],
      ["hot", "🔥 Nóng / BURST"],
      ["cold", `❄️ Gan / DORMANT`],
      ["selected", `✓ Đã chọn (${fbt.selectedMain.length})`]
    ].map(([k, lbl]) => `<button type="button" class="flt-chip ${ui.filter === k ? "on" : ""}" data-action="flt-filter" data-flt="${k}">${lbl}</button>`).join("");

    bodyHtml += `<div class="flt-chips">${filterChips}<input type="text" id="fltSearchInput" class="flt-search-input" inputmode="numeric" maxlength="2" placeholder="Tìm số..." value="${escapeAttr(ui.query || "")}"></div>`;
    bodyHtml += `<div class="table-scroll" id="fltTableScroll" style="max-height:250px;overflow-y:auto"><table class="tl-table flt-table">
      <thead><tr>
        <th data-action="flt-sort" data-sort="num">Số${arrow("num")}</th>
        <th data-action="flt-sort" data-sort="l4">8F${arrow("l4")}</th>
        <th data-action="flt-sort" data-sort="kde">KDE${arrow("kde")}</th>
        <th data-action="flt-sort" data-sort="hawkes">Hawkes${arrow("hawkes")}</th>
        <th data-action="flt-sort" data-sort="markov">Markov${arrow("markov")}</th>
        <th data-action="flt-sort" data-sort="cooc">Co-oc${arrow("cooc")}</th>
        <th data-action="flt-sort" data-sort="gap">Gap${arrow("gap")}</th>
        <th data-action="flt-sort" data-sort="freq5">5K${arrow("freq5")}</th>
        <th>Loại</th>
        <th>Trạng thái</th>
      </tr></thead><tbody id="fltTableBody">${renderFeasibleTableRowsHtml(items, fbt, avgGap)}</tbody></table></div>`;
    bodyHtml += buildFeasibleInspectCard(fbt, cfg);
  }
  container.innerHTML = sumBanner + modeBar + bodyHtml;
  if (scrollArea) scrollArea.scrollTop = prevOuterScroll;
  const tblScroll = document.getElementById("fltTableScroll");
  if (tblScroll) tblScroll.scrollTop = prevTableScroll;
}
function updateSidebarPoolBadge() {
  const badge = document.getElementById("sidebarPoolBadge"); if (!badge) return;
  const cfg = CVN.GAMES[CVN.currentType], fbt = CVN.feasible[CVN.currentType];
  const selMain = fbt?.selectedMain || [], selSpec = fbt?.selectedSpec || [], calcMain = fbt?.calculatedMain || [];
  const curAlgo = document.getElementById("algoSelect")?.value || "algo1";
  const pm = getAlgoPresetMode(curAlgo), cn = getCustomPresetNameFromAlgo(curAlgo);
  const branchTag = cn ? ` · ${cn}` : (pm && ALGO_PRESETS[pm] ? ` · ${ALGO_PRESETS[pm].label}` : (fbt?.presetLabel && fbt.presetLabel !== "Theo Cài đặt" ? ` · ${fbt.presetLabel}` : ""));
  if (selMain.length >= cfg.size) {
    badge.className = "sidebar-pool-badge";
    badge.innerHTML = `<span>🎯 Đang dùng Dàn lọc thủ công <b>${selMain.length}</b> số${cfg.specSeparate && selSpec.length ? ` (+${selSpec.length} ĐB)` : ""}${escapeHtml(branchTag)}</span><button type="button" class="sidebar-pool-clear" data-action="clear-pool-mode" title="Bỏ dàn chọn tay">✕ Bỏ dàn</button>`;
  } else if (calcMain.length >= cfg.size) {
    badge.className = "sidebar-pool-badge";
    badge.innerHTML = `<span>⚡ Dàn lọc 8F khả thi: <b>${calcMain.length}/${cfg.max}</b> số${escapeHtml(branchTag)}</span><button type="button" class="sidebar-pool-clear" data-action="open-filter" title="Mở bảng Lọc số 8F">👁️ Xem</button>`;
  } else {
    badge.className = "hidden"; badge.innerHTML = "";
  }
}
Actions["clear-pool-mode"] = function () {
  const fbt = CVN.feasible[CVN.currentType];
  if (fbt) { fbt.selectedMain = []; fbt.selectedSpec = []; }
  updateFeasibleStatusBar();
  if (document.getElementById("toolsModalOverlay")?.style.display === "flex" && typeof Hub !== "undefined" && Hub.tab === "filter") renderFeasibleNumbersUI();
  Utils.toast("Đã tắt dàn chọn tay 8F — quay về dàn mặc định", "info", 2000);
};
function updateFeasibleStatusBar() {
  const cfg = CVN.GAMES[CVN.currentType], fbt = CVN.feasible[CVN.currentType], icon = document.getElementById("feasibleStatusIcon"), text = document.getElementById("feasibleStatusText"), bar = document.getElementById("feasibleStatusBar"), btns = document.getElementById("feasibleActionButtons");
  if (typeof updateSidebarPoolBadge === "function") updateSidebarPoolBadge();
  if (!icon) return;
  const calcCount = fbt.calculatedMain.length, selCount = fbt.selectedMain.length, specCount = fbt.selectedSpec.length;
  if (btns) { btns.classList.toggle("hidden", calcCount === 0); btns.style.display = calcCount > 0 ? "flex" : "none"; }
  if (calcCount === 0) { icon.textContent = "⚠️"; icon.style.color = "var(--orange)"; text.textContent = "Chưa lọc — Bấm ⚡ LỌC"; text.style.color = "var(--muted)"; bar.style.borderColor = "var(--line)"; bar.style.background = "var(--bg-input)"; return; }
  const isPoolMode = selCount >= cfg.size, specOver = cfg.specSeparate && specCount > 1, hasWarn = specOver, parts = [];
  if (isPoolMode) parts.push(`CHẾ ĐỘ DÀN LỌC (${selCount} số)`); if (specOver) parts.push(`ĐB POOL (${specCount} số)`);
  const hiddenSel = fbt.selectedMain.filter(n => !fbt.calculatedMain.includes(n)).length;
  const warn = parts.length ? " 🎯 " + parts.join(" • ") : "", specInfo = (cfg.specSeparate && specCount > 0) ? ` | ĐB: ${specCount}` : "";
  const hiddenInfo = hiddenSel > 0 ? ` (gồm ${hiddenSel} số ẩn)` : "";
  const tag = fbt.presetLabel ? ` [${fbt.presetLabel}]` : "";
  if (selCount === 0 && specCount === 0) { icon.textContent = "✓"; icon.style.color = "var(--green)"; text.textContent = `Đã lọc 8F${tag}: ${calcCount} số | Chưa chọn`; text.style.color = "var(--green)"; bar.style.borderColor = "var(--green)"; bar.style.background = "rgba(0,255,102,.05)"; }
  else { icon.textContent = hasWarn ? "⚠️" : "✓"; icon.style.color = hasWarn ? "var(--pink)" : "var(--green)"; text.textContent = `Đã lọc 8F${tag}: ${calcCount} số | Đã chọn: ${selCount} chính${hiddenInfo}${specInfo}${warn}`; text.style.color = hasWarn ? "var(--pink)" : "var(--glow)"; bar.style.borderColor = hasWarn ? "var(--pink)" : "var(--glow)"; bar.style.background = hasWarn ? "rgba(255,0,127,.05)" : "rgba(0,242,254,.05)"; }
}

function renderConversionTable() {
  const cfg = CVN.GAMES[CVN.currentType], rows = CVN.online[CVN.currentType] || [], bounds = validateBounds(), subset = rows.slice(bounds.top - 1, bounds.bottom);
  document.getElementById("conversionModalTypeTitle").textContent = cfg.name;
  document.getElementById("conversionModalTopText").textContent = pad2(bounds.top);
  document.getElementById("conversionModalBottomText").textContent = pad2(bounds.bottom);
  /* 655 (Power) chỉ hiển thị 6 số chính ở cột "Kết quả xổ" theo yêu cầu */
  const records = subset.map(r => ({ date: r.date, resultStr: (r.spec && CVN.currentType !== "power") ? `${r.main.join(" ")} | ${r.spec}` : r.main.join(" "), convertedStr: getConvertedPattern(r.main) }));
  const freqMap = {}; records.forEach(r => { freqMap[r.convertedStr] = (freqMap[r.convertedStr] || 0) + 1; });

  // Yêu cầu 07: Top 5 giá trị trùng biên theo xu hướng (kết hợp tần suất trong biên + xung lực 30 kỳ gần nhất theo hàm mũ)
  const trendMap = {};
  const recentN = Math.min(40, rows.length);
  for (let i = 0; i < recentN; i++) {
    const p = getConvertedPattern(rows[i].main || []);
    if (!p) continue;
    const decayW = Math.exp(-0.08 * i);
    trendMap[p] = (trendMap[p] || 0) + decayW;
  }
  const boundKeys = Object.keys(freqMap);
  const trendTop5 = (boundKeys.length ? boundKeys : Object.keys(trendMap))
    .map(p => {
      const inBound = freqMap[p] || 0;
      const momentum = trendMap[p] || 0;
      return { pat: p, inBound, score: inBound * 1.4 + momentum };
    })
    .sort((a, b) => (b.score - a.score) || (b.inBound - a.inBound))
    .slice(0, 5);

  const convStats = (typeof computeStats === "function" && rows.length) ? computeStats(CVN.currentType, "all") : null;
  const topList = []; const seenTop = new Set();
  Object.entries(freqMap).sort((a, b) => b[1] - a[1]).forEach(([p, c]) => { if (topList.length < 10 && !seenTop.has(p)) { seenTop.add(p); topList.push({ pat: p, count: c, scope: "biên" }); } });
  if (topList.length < 10 && convStats?.topConvPatterns) {
    convStats.topConvPatterns.forEach(it => { if (topList.length < 10 && !seenTop.has(it.pat)) { seenTop.add(it.pat); topList.push({ pat: it.pat, count: freqMap[it.pat] || 0, all: it.countAll, scope: "ls" }); } });
  }
  const zeroList = (convStats?.zeroConv30Patterns || []).slice(0, 10);

  const trendChips = trendTop5.length
    ? `<div class="conv-trend-chips"><span style="color:var(--green);font-weight:900">📈 Top 5 trùng biên theo xu hướng:</span>${trendTop5.map((it, idx) => `<button type="button" class="conv-pat-chip" style="border-color:rgba(16,185,129,.5);color:var(--green)" data-action="flt-fill-conv" data-pat="${escapeAttr(it.pat)}" title="Hạng #${idx + 1} xu hướng · Trùng biên: ${it.inBound} · Điểm xu hướng: ${it.score.toFixed(2)}"><b>#${idx + 1}</b> [${escapeHtml(it.pat)}] → <b>${it.inBound}</b></button>`).join("")}</div>`
    : "";
  const topChips = topList.length ? `<div class="conv-top-chips"><span style="color:var(--glow);font-weight:700">10 dạng phổ biến (điền nhanh):</span>${topList.map(it => `<button type="button" class="conv-pat-chip" data-action="flt-fill-conv" data-pat="${escapeAttr(it.pat)}" title="${it.scope === "ls" ? "Phổ biến toàn lịch sử (" + it.all + " lần)" : "Xuất hiện " + it.count + " lần trong biên"}">[${escapeHtml(it.pat)}] ×${it.scope === "ls" ? (it.count + " (LS:" + it.all + ")") : it.count}</button>`).join("")}</div>` : "";
  const zeroChips = zeroList.length ? `<div class="conv-top-chips"><span style="color:var(--orange);font-weight:700">10 dạng 0 gần đây 30K (điền nhanh):</span>${zeroList.map(it => `<button type="button" class="conv-pat-chip" style="border-color:rgba(255,171,0,.4);color:var(--yellow)" data-action="flt-fill-conv" data-pat="${escapeAttr(it.pat)}" title="Tần suất 30K = 0 · Lịch sử: ${it.countAll} lần">[${escapeHtml(it.pat)}] ×0</button>`).join("")}</div>` : "";

  let inputs = `<div class="conv-search-bar" data-tooltip-id="convSearchInputs"><span class="conv-search-label">Tra cứu <span class="tooltip-icon">?</span>:</span>`;
  for (let i = 0; i < cfg.size; i++) inputs += `<input type="text" maxlength="2" inputmode="numeric" class="conv-custom-input" data-idx="${i}" value="0" title="Nhập số 0-6 (tự nhảy sang ô tiếp theo)">`;
  inputs += `<span class="conv-match-label">➔ Trùng:</span><input type="text" id="convResultFreqOutput" readonly value="0" class="conv-freq-output" title="Số kỳ trong biên đang chọn trùng mẫu quy đổi">`;
  inputs += `</div>`;
  let html = inputs + trendChips + topChips + zeroChips + "<div class=\"table-scroll conv-scroll-area\"><table class=\"conversion-table\" id=\"convRecordsTable\"><thead><tr><th>Ngày / Kỳ</th><th>Kết quả xổ</th><th>Dãy quy đổi</th><th>Tần suất</th></tr></thead><tbody>";
  records.forEach(rec => { const mc = freqMap[rec.convertedStr] || 1; html += `<tr data-conv="${escapeAttr(rec.convertedStr)}"><td class="conv-date-cell">${escapeHtml(rec.date)}</td><td class="conv-result-cell">${escapeHtml(rec.resultStr)}</td><td><button type="button" class="conv-pat-chip" data-action="flt-fill-conv" data-pat="${escapeAttr(rec.convertedStr)}" title="Chạm để điền mẫu này vào ô Tra cứu">[${escapeHtml(rec.convertedStr)}]</button></td><td class="conv-freq-cell">${mc}</td></tr>`; });
  html += "</tbody></table></div>";
  const conversionContainer=document.getElementById("conversionTableContainer");
  if(conversionContainer){
    conversionContainer.dataset.game=CVN.currentType;
    conversionContainer.innerHTML=html;
  }
  window._convRecords=records;
  recalcConversionSearch(cfg.size);
}
function recalcConversionSearch(size) {
  const inputs = [...document.querySelectorAll(".conv-custom-input")], arr = inputs.slice(0, size).map(i => parseInt(i.value) || 0).sort((a, b) => a - b), key = arr.join(" "), records = window._convRecords || [], freq = records.filter(it => it.convertedStr === key).length, out = document.getElementById("convResultFreqOutput");
  if (out) out.value = freq;
  document.querySelectorAll("#convRecordsTable tbody tr").forEach(tr => tr.classList.toggle("conv-row-match", tr.dataset.conv === key));
}

/* ═══ 4.4 — COMPOSE FORMAT & HISTORY ═══ */
function parseJournalChunk(block){
  const text=String(block||'').trim();
  const lines=text.split('\n');
  const title=lines[0]||'';
  let kind='other';
  if(/^\[Kết quả/i.test(title)) kind='win';
  else if(/^\[Sổ (?:vé|lưu)/i.test(title)) kind='sove';
  else if(/^\[Lần/i.test(title)) kind='lan';
  let gameKey='lotto';
  if(/MEGA/i.test(title)) gameKey='mega';
  else if(/POWER/i.test(title)) gameKey='power';
  const dm=title.match(/Ngày mua\/kỳ:\s*(\d{1,2}\/\d{1,2}\/\d{4})/i)||title.match(/Ngày kỳ:\s*(\d{1,2}\/\d{1,2}\/\d{4})/i)||title.match(/Ngày:\s*(\d{1,2}\/\d{1,2}\/\d{4})/i);
  const date=dm?Ledger.extractDate(dm[1]):'';
  const sm=title.match(/Khung giờ:\s*(\d{1,2}h(?:\d{2})?)/i);
  const tm=title.match(/Lúc\s*(\d{1,2}):(\d{2})/);
  const guessedSlot=(tm&&(parseInt(tm[1],10)*60+parseInt(tm[2],10))<(13*60+5))?'13h00':'21h00';
  const slot=VNTime.normalizeSlotForGame(gameKey,sm?sm[1]:(gameKey==='lotto'?guessedSlot:'18h15'));
  let baoMeta=null;
  const rows=[];
  for(let i=1;i<lines.length;i++){
    const raw=lines[i].trim(); if(!raw) continue;
    const baoM=raw.match(/^\[Bao\s*(\d+)\s*:\s*([^\]]+)\]/i);
    if(baoM){
      const parsedB=parseHistoryLineNumbers(baoM[2]);
      const baoSize=parseInt(baoM[1],10)||parsedB.main.length;
      if(parsedB.main.length>=5) baoMeta={ baoSize, main:parsedB.main, spec:parsedB.spec||null };
      continue;
    }
    if(!raw.startsWith('+')) continue;
    const colon=raw.indexOf(':'); if(colon<0) continue;
    const label=raw.substring(0,colon).replace('+','').trim();
    const core=raw.substring(colon+1).replace('[','').replace(']','').trim();
    const parsed=parseHistoryLineNumbers(core);
    if(parsed.main.length) rows.push({ label, main:parsed.main, spec:parsed.spec||null, raw:parsed.spec?`${parsed.main.join(' ')} | ${parsed.spec}`:parsed.main.join(' ') });
  }
  const actM=title.match(/từ Hành động:\s*([^\]]+)\]/i);
  return { kind, text, lines, title, gameKey, date, slot, baoMeta, rows, actionLabel:actM?actM[1].trim():'' };
}
function canonicalJournalSig(parsed){
  if(!parsed||parsed.kind==='win'||!parsed.rows.length) return '';
  const slotNorm=parsed.gameKey==='lotto'?(String(parsed.slot||'').includes('13h')?'13h':'21h'):'18h15';
  const baoSig=parsed.baoMeta?`B${parsed.baoMeta.baoSize}:${parsed.baoMeta.main.join(',')}:${parsed.baoMeta.spec||''}`:'';
  const rowsSig=parsed.rows.map(r=>`${r.main.join(',')}:${r.spec||''}`).sort().join(';');
  return `${parsed.gameKey}|${parsed.date}|${slotNorm}|${baoSig}|${rowsSig}`;
}
function mergeDuplicateChunks(prevBlock, nextBlock){
  const p=parseJournalChunk(prevBlock), n=parseJournalChunk(nextBlock);
  const keepNext=(p.kind!=='lan'&&n.kind==='lan')||(n.kind===p.kind&&((!p.baoMeta&&!!n.baoMeta)||(!!n.baoMeta===!!p.baoMeta&&nextBlock.length>=prevBlock.length)));
  return keepNext?nextBlock:prevBlock;
}
function upsertJournalText(oldText, newBlock){
  const cleanOld=String(oldText||'').trim();
  const cleanNew=String(newBlock||'').trim();
  if(!cleanNew) return cleanOld;
  if(!cleanOld||cleanOld==='Chưa kích hoạt Phân tích') return cleanNew.slice(0,190000);
  const chunks=cleanOld.split(/\n\n(?=\[(?:Lần|Kết quả|Sổ vé|Sổ lưu))/g).filter(b=>b.trim());
  const np=parseJournalChunk(cleanNew);
  const nSig=canonicalJournalSig(np);
  if(nSig){
    const hitIdx=chunks.findIndex(ch=>canonicalJournalSig(parseJournalChunk(ch))===nSig);
    if(hitIdx>=0){
      chunks[hitIdx]=mergeDuplicateChunks(chunks[hitIdx],cleanNew);
      return chunks.join('\n\n').slice(-190000);
    }
  } else if(chunks.some(ch=>ch.trim()===cleanNew)){
    return cleanOld;
  }
  chunks.push(cleanNew);
  while(chunks.length>1&&chunks.join('\n\n').length>190000) chunks.shift();
  return chunks.join('\n\n').slice(-190000);
}
function deduplicateJournalChunks(chunks){
  const list=[], sigIndex=new Map();
  let changed=false;
  for(const raw of (chunks||[])){
    const b=String(raw||'').trim(); if(!b) continue;
    const p=parseJournalChunk(b), sig=canonicalJournalSig(p);
    if(sig&&sigIndex.has(sig)){
      const idx=sigIndex.get(sig);
      list[idx]=mergeDuplicateChunks(list[idx],b);
      changed=true;
    } else {
      if(sig) sigIndex.set(sig,list.length);
      list.push(b);
    }
  }
  return { chunks:list, changed };
}
function buildLedgerEntrySigSet(ledgerEntries=null){
  const entries=ledgerEntries||Ledger.load();
  const sigSet=new Set();
  for(let i=0;i<entries.length;i++){
    const e=entries[i]; if(!e||!Array.isArray(e.lines)||!e.lines.length) continue;
    const eDate=Ledger.extractDate(e.date)||'';
    const eSlot=e.game==='lotto'?(e.slot==='13h'||e.slot==='21h'?e.slot:''):'';
    const rowsSig=e.lines.map(l=>`${(l.main||[]).map(x=>pad2(x)).join(',')}:${l.spec?pad2(l.spec):''}`).sort().join(';');
    sigSet.add(`${e.game}|${eDate}|${eSlot}|${rowsSig}`);
    if(eDate) sigSet.add(`${e.game}||${eSlot}|${rowsSig}`);
    if(e.game==='lotto'&&eSlot){
      sigSet.add(`${e.game}|${eDate}||${rowsSig}`);
      if(eDate) sigSet.add(`${e.game}|||${rowsSig}`);
    }
  }
  return sigSet;
}
function isJournalChunkInLedger(parsed, ledgerOrSigSet=null){
  if(!parsed||!parsed.rows.length) return false;
  const sigSet=(ledgerOrSigSet instanceof Set)?ledgerOrSigSet:buildLedgerEntrySigSet(ledgerOrSigSet);
  if(!sigSet.size) return false;
  const slotNorm=parsed.gameKey==='lotto'?(String(parsed.slot||'').includes('13h')?'13h':'21h'):'';
  const rowsSig=parsed.rows.map(r=>`${r.main.join(',')}:${r.spec||''}`).sort().join(';');
  return sigSet.has(`${parsed.gameKey}|${parsed.date||''}|${slotNorm}|${rowsSig}`);
}

async function pushPredictionsToLog(triggerName, purchaseMeta=null){
  if(typeof purchaseMeta==='string') purchaseMeta={ purchaseDate:purchaseMeta };
  if(!CVN.db||!CVN.user.uid) return;
  if(!CVN.sessionKey&&CVN._sessionLogPromise){ try{ await CVN._sessionLogPromise; }catch{} }
  let key=CVN.sessionKey;
  if(!key){
    const roleVN=CVN.user.role==='superadmin'?'Superadmin':CVN.user.role==='admin'?'Admin thường':'Thành viên';
    const ref=CVN.db.ref('login_history').push();
    await ref.set({ username:CVN.user.name, role:roleVN, time:VNTime.dateTimeStr(), snapshot:'Chưa kích hoạt Phân tích', uid:CVN.user.uid, lvl:roleLevel() });
    CVN.sessionKey=ref.key; key=ref.key;
    if(typeof writeSessionCache==='function') writeSessionCache(CVN.user.uid,ref.key);
  }
  const meta=purchaseMeta||{};
  const logGame=(meta.game&&CVN.GAMES[meta.game])?meta.game:CVN.currentType;
  const sourceList=Array.isArray(meta.lines)&&meta.lines.length?meta.lines:CVN.predictions;
  const valid=sourceList.filter(p=>p&&Array.isArray(p.main)&&p.main.length); if(valid.length===0) return;
  const def=VNTime.defaultDrawMeta(logGame);
  const purchaseDate=Ledger.extractDate(meta.purchaseDate)||def.date;
  const purchaseSlot=VNTime.normalizeSlotForGame(logGame,meta.purchaseSlot);
  if(CVN.composeMeta) CVN.composeMeta[logGame]={ iso:VNTime.displayToIso(purchaseDate), date:purchaseDate, slot:purchaseSlot };
  CVN.predictionCount++;
  const specSep=CVN.GAMES[logGame].specSeparate;
  const lpt=Math.max(1,Math.min(6,parseInt(meta.linesPerTicket,10)||(typeof getRenderTicketLines==='function'?getRenderTicketLines():6)));
  const lines=valid.map((p,i)=>{
    const label=String.fromCharCode(65+(i%lpt)), ticket=Math.floor(i/lpt)+1;
    const mainStrs=p.main.map(n=>pad2(n));
    const spStr=(p.spec&&specSep)?pad2(p.spec):null;
    const data=spStr?`${mainStrs.join(' ')} | ${spStr}`:mainStrs.join(' ');
    return `   + Tuyến ${ticket}-${label}: [ ${data} ]`;
  });
  let baoLine='';
  if(meta.baoMeta&&Array.isArray(meta.baoMeta.main)&&meta.baoMeta.main.length>=5){
    const bMain=meta.baoMeta.main.map(n=>pad2(n)).join(' ');
    const bSp=(specSep&&meta.baoMeta.spec)?` | ${pad2(meta.baoMeta.spec)}`:'';
    baoLine=`\n[Bao ${meta.baoMeta.baoSize||meta.baoMeta.main.length}: ${bMain}${bSp}]`;
  }
  const nowVnTime=VNTime.timeStr();
  const newBlock=`[Lần ${CVN.predictionCount} - Lúc ${nowVnTime} từ Hành động: ${triggerName}] (Đài: ${logGame.toUpperCase()} | Ngày kỳ: ${purchaseDate}${purchaseSlot?' | Khung giờ: '+purchaseSlot:''})${baoLine}\n${lines.join('\n')}`;
  try{
    await CVN.db.ref(`login_history/${key}/snapshot`).transaction(current=>upsertJournalText(current,newBlock));
    if(key===CVN.sessionKey) CVN.cachedLogSnapshot=(await CVN.db.ref(`login_history/${key}/snapshot`).once('value')).val()||'';
    if(typeof recalcLocalNotifications==='function') recalcLocalNotifications('journal');
  }catch(err){ console.warn('Log fail:',err.message); }
}

function getComposeSelectedMeta(gameKey){
  const def=VNTime.defaultDrawMeta(gameKey);
  const dateInp=document.getElementById('smsPurchaseDate')?.value||'';
  const slotInp=document.getElementById('smsPurchaseSlot')?.value||'';
  const stored=CVN.composeMeta?.[gameKey];
  const purchaseDate=VNTime.isoToDisplay(dateInp)||stored?.date||def.date;
  const purchaseSlot=VNTime.normalizeSlotForGame(gameKey,slotInp||stored?.slot||def.slot);
  return { purchaseDate, purchaseSlot, iso:VNTime.displayToIso(purchaseDate) };
}
Actions['open-compose']=function(){
  const valid=CVN.predictions.filter(p=>p!==null); if(valid.length===0){ Utils.toast('Phân tích trước khi xuất mẫu','warning'); return; }
  CVN._rebuyMeta=null;
  const gameKey=CVN.currentType, container=document.getElementById('modalTextContent');
  container.innerHTML=''; document.getElementById('modalTitleText').textContent='Cấu trúc mẫu dãy Điện toán'; document.getElementById('modalPaginationContainer').innerHTML=''; document.getElementById('modalTopActionContainer').innerHTML=`<button class="modal-close" data-action="close-compose">✕</button>`;
  const def=VNTime.defaultDrawMeta(gameKey);
  const saved=CVN.composeMeta?.[gameKey]||def;
  const initDate=Ledger.extractDate(saved.date)||def.date;
  const initIso=VNTime.displayToIso(initDate)||def.iso;
  const initSlot=VNTime.normalizeSlotForGame(gameKey,saved.slot||def.slot);
  CVN.composeMeta[gameKey]={ iso:initIso, date:initDate, slot:initSlot };
  const schedule=CVN.DRAW_SCHEDULE[gameKey];
  const slotOptions=schedule.slotMode
    ?schedule.timeOptions.map(time=>`<option value="${time}" ${time===initSlot?'selected':''}>${time==='13h00'?'Ca 13h00':'Ca 21h00'}</option>`).join('')
    :schedule.timeOptions.map(time=>`<option value="${time}" selected>${time}</option>`).join('');
  container.insertAdjacentHTML('afterbegin',`<div id="smsPurchaseMeta" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px"><input type="date" id="smsPurchaseDate" class="tl-input" value="${initIso}" title="Ngày kỳ (giờ VN)" aria-label="Ngày kỳ" style="width:136px;height:30px"><select id="smsPurchaseSlot" class="tl-input" title="Khung giờ quay" aria-label="Khung giờ" style="width:110px;height:30px">${slotOptions}</select><span style="font-size:.62rem;color:var(--muted)">Giờ VN hiện tại: <b style="color:var(--glow)">${VNTime.timeStr().slice(0,5)} ${VNTime.dateStr()}</b></span></div>`);
  const lpt=typeof getRenderTicketLines==='function'?getRenderTicketLines():6;
  const built=buildVietlottSmsMessages(gameKey,'single',valid,lpt);
  const allSms=built.messages;
  allSms.forEach((full,t)=>{
    const bn=t+1, div=document.createElement('div');
    div.className='sms-block'; div.innerHTML=`<div class="sms-header"><span>🎟️ MẪU BỘ SỐ ${bn}</span><button class="btn-copy-sms" data-action="copy-sms" data-target="sms_block_${bn}">SAO CHÉP MẪU ${bn}</button></div><div class="sms-text" id="sms_block_${bn}">${escapeHtml(full)}</div>`;
    container.appendChild(div);
  });
  const copyAllBtn=allSms.length>=2?`<button class="btn-copy-sms" style="margin-right:4px;padding:5px 10px;font-size:.66rem" data-action="copy-all-sms">📋 SAO CHÉP TẤT CẢ (${allSms.length} MẪU)</button>`:'';
  const saveLedgerBtn=`<button class="btn-copy-sms btn-compose-ledger" style="margin-right:auto;padding:5px 10px;font-size:.66rem" data-action="compose-to-ledger">🎟️ LƯU VÀO SỔ</button>`;
  document.getElementById('modalBottomActionsContainer').innerHTML=`${copyAllBtn}${saveLedgerBtn}<button class="modal-btn-cancel" data-action="close-compose">Đóng hộp thoại</button>`;
  if(typeof resetModalPositionToChart==='function') resetModalPositionToChart('draggableModalBox');
  document.getElementById('composeModal').style.display='flex';
};
Actions['compose-to-ledger']=function(){
  const valid=CVN.predictions.filter(p=>p!==null);
  if(!valid.length){ Utils.toast('Chưa có dãy nào để lưu','warning'); return; }
  const gameKey=CVN.currentType, cfg=CVN.GAMES[gameKey];
  const { purchaseDate, purchaseSlot, iso }=getComposeSelectedMeta(gameKey);
  CVN.composeMeta[gameKey]={ iso, date:purchaseDate, slot:purchaseSlot };
  const lines=valid.map(p=>{
    const m=p.main.map(n=>pad2(n)).join(' ');
    return (cfg.specSeparate&&p.spec)?`${m} | ${pad2(p.spec)}`:m;
  }).join('\n');
  const slotVal=gameKey==='lotto'?(purchaseSlot.includes('13h')?'13h':'21h'):'';
  Hub._prefill={ game:gameKey, text:lines, date:purchaseDate, slot:slotVal, drawTime:purchaseSlot, note:'Từ Xuất mẫu', source:'compose' };
  Actions['close-compose']();
  openHub('ledger');
  Utils.toast(`Đã nạp ${valid.length} dãy số vào Sổ lưu ngày ${purchaseDate}${slotVal?' ('+slotVal+')':''}! Bấm "Lưu Sổ" để ghi nhận.`,'success',4500);
};
function setMobileHistoryButton(open){
  const nav=document.getElementById('mobileQuickNav'), button=nav?.querySelector('[data-action="open-history"]');
  nav?.classList.toggle('journal-open',open);
  if(button){ button.setAttribute('aria-pressed',String(open)); button.classList.toggle('active',open); }
}
Actions['open-history']=async function(){
  const modal=document.getElementById('composeModal');
  if(modal?.style.display==='flex'){ Actions['close-compose'](); return; }
  closeOtherModals('compose');
  if(!CVN.sessionKey&&CVN._sessionLogPromise){ try{ await CVN._sessionLogPromise; }catch{} }
  if(CVN.sessionKey) await viewLogSnapshot(CVN.sessionKey);
  else openHistoryModal(CVN.cachedLogSnapshot||'');
};
Actions['close-compose']=()=>{ CVN._rebuyMeta=null; document.getElementById('composeModal').style.display='none'; setMobileHistoryButton(false); };
Actions['copy-sms']=async function(el){
  const target=document.getElementById(el.dataset.target); if(!target) return;
  const targetId=String(el.dataset.target||'');
  const isRebuy=(targetId.startsWith('rebuy_')||targetId==='rebuyBaoSms')&&CVN._rebuyMeta;
  if(await Utils.copyText(target.textContent,isRebuy?'Đã sao chép mẫu tái lập':'Đã sao chép mẫu dãy số')){
    if(isRebuy){
      const rm=CVN._rebuyMeta;
      addNotification('copy','Đã sao chép mẫu tái lập',`${CVN.GAMES[rm.game]?.name||rm.game} · ${rm.purchaseDate}${rm.purchaseSlot?' · '+rm.purchaseSlot:''}`,{ purchaseDate:rm.purchaseDate, purchaseSlot:rm.purchaseSlot, game:rm.game });
    } else {
      const gameKey=CVN.currentType;
      const { purchaseDate, purchaseSlot, iso }=getComposeSelectedMeta(gameKey);
      CVN.composeMeta[gameKey]={ iso, date:purchaseDate, slot:purchaseSlot };
      const bnM=targetId.match(/^sms_block_(\d+)$/);
      const validAll=CVN.predictions.filter(p=>p!==null);
      const tIdx=bnM?(parseInt(bnM[1],10)-1):0;
      const lpt=typeof getRenderTicketLines==='function'?getRenderTicketLines():6;
      const scopedLines=validAll.slice(tIdx*lpt,tIdx*lpt+lpt);
      pushPredictionsToLog(bnM?`Sao chép mẫu Bộ ${tIdx+1}`:'Sao chép mẫu chuẩn',{ purchaseDate, purchaseSlot, game:gameKey, lines:scopedLines.length?scopedLines:validAll, linesPerTicket:lpt });
      addNotification('copy','Đã sao chép mẫu',`${CVN.GAMES[gameKey]?.name||gameKey} · ${purchaseDate} · ${purchaseSlot}`,{ purchaseDate, purchaseSlot, game:gameKey });
    }
  }
};
Actions['copy-all-sms']=async function(){
  const blocks=[...document.querySelectorAll('#modalTextContent .sms-text')].map(e=>e.textContent.trim()).filter(Boolean);
  if(!blocks.length) return;
  const isRebuy=!!CVN._rebuyMeta;
  if(await Utils.copyText(blocks.join('\n'),`Đã sao chép toàn bộ ${blocks.length} mẫu chuẩn`)){
    if(isRebuy){
      const rm=CVN._rebuyMeta;
      addNotification('copy','Đã sao chép toàn bộ mẫu tái lập',`${CVN.GAMES[rm.game]?.name||rm.game} · ${rm.purchaseDate}${rm.purchaseSlot?' · '+rm.purchaseSlot:''}`,{ purchaseDate:rm.purchaseDate, purchaseSlot:rm.purchaseSlot, game:rm.game });
      return;
    }
    const gameKey=CVN.currentType;
    const { purchaseDate, purchaseSlot, iso }=getComposeSelectedMeta(gameKey);
    CVN.composeMeta[gameKey]={ iso, date:purchaseDate, slot:purchaseSlot };
    const validAll=CVN.predictions.filter(p=>p!==null);
    pushPredictionsToLog('Sao chép tất cả mẫu',{ purchaseDate, purchaseSlot, game:gameKey, lines:validAll, linesPerTicket:typeof getRenderTicketLines==='function'?getRenderTicketLines():6 });
    addNotification('copy','Đã sao chép mẫu',`${CVN.GAMES[gameKey]?.name||gameKey} · Sao chép tất cả dãy · ${purchaseDate} · ${purchaseSlot}`,{ purchaseDate, purchaseSlot, game:gameKey });
  }
};

async function viewLogSnapshot(sessionKey){
  CVN.viewingSessionKey=sessionKey;
  try{
    const ref=CVN.db.ref(`login_history/${sessionKey}`);
    const snap=typeof readOnceWithTimeout==='function'?await readOnceWithTimeout(ref,8000):await ref.once('value');
    const data=snap.val()||{}, text=data.snapshot||'Chưa kích hoạt Phân tích';
    if(sessionKey===CVN.sessionKey) CVN.cachedLogSnapshot=text;
    openHistoryModal(text,data.time||'');
  }
  catch(err){
    Utils.toast('Lỗi tải nhật ký: '+(err?.message||err),'error');
    /* Mạng chậm/mất kết nối: vẫn mở nhật ký đang lưu trên máy của chính phiên hiện tại */
    if(sessionKey===CVN.sessionKey) openHistoryModal(CVN.cachedLogSnapshot||'','');
  }
}
Actions['view-log']=el=>viewLogSnapshot(el.dataset.key);

function parseHistoryLineNumbers(core){
  const clean=String(core||'').replace(/\\vert\{\}/g,'|').trim();
  let mainPart=clean, specPart='';
  if(clean.includes('|')){
    const pts=clean.split('|'); mainPart=pts[0]||''; specPart=pts[1]||'';
  } else if(/-(\d{1,2})\s*$/.test(clean)){
    const idx=clean.lastIndexOf('-');
    mainPart=clean.slice(0,idx); specPart=clean.slice(idx+1);
  }
  const main=(mainPart.match(/\d+/g)||[]).map(n=>pad2(parseInt(n,10)));
  const spM=specPart.match(/\d+/);
  const spec=spM?pad2(parseInt(spM[0],10)):null;
  return { main, spec };
}
function inferLottoSlot(row,index,rows){
  const text=String(row?.date||'').toLowerCase();
  if(text.includes('13h')) return '13h';
  if(text.includes('21h')) return '21h';
  if(rows.length>=2) return index===0?'21h':'13h';
  if(rows.length===1) return '13h';
  return '';
}
function sortLottoDrawsDesc(byDate){
  if(!Array.isArray(byDate)||byDate.length<2) return byDate||[];
  return [...byDate].sort((a,b)=>{
    const sa=String(a.date||'').toLowerCase(), sb=String(b.date||'').toLowerCase();
    const wa=sa.includes('21h')?2:(sa.includes('13h')?1:0);
    const wb=sb.includes('21h')?2:(sb.includes('13h')?1:0);
    return wb-wa;
  });
}
function getDrawsForDate(gameKey,targetDate,slot='',rows=null){
  const list=rows||CVN.online[gameKey]||[];
  if(!list.length||!targetDate) return [];
  let byDate=list.filter(r=>(Ledger.extractDate(r.date)||String(r.date||'').trim())===targetDate);
  if(gameKey==='lotto'&&byDate.length>=2) byDate=sortLottoDrawsDesc(byDate);
  if(slot&&gameKey==='lotto'&&(slot==='13h'||slot==='21h')){
    const matched=byDate.filter((row,index)=>inferLottoSlot(row,index,byDate)===slot);
    return matched.length?[matched[0]]:[];
  }
  return byDate;
}
function getHistoryTargetDraws(gameKey,mode,logDate,slot=''){
  const rows=CVN.online[gameKey]||[];
  if(!rows.length) return { draws:[], dateLabel:logDate||'' };
  if(mode==='latest') return { draws:[rows[0]], dateLabel:Ledger.extractDate(rows[0].date) };
  const targetDate=(mode&&mode.startsWith('date:'))?mode.slice(5):(logDate||VNTime.dateStr());
  const draws=getDrawsForDate(gameKey,targetDate,slot,rows);
  const dateLabel=(slot&&gameKey==='lotto')?`${targetDate} · ${slot}`:targetDate;
  return { draws, dateLabel };
}
function buildBaoSummaryBarHtml({ baoSize, main, spec, specList=null, gameKey, mainHitSet=null, bestRowSpec='', specHit=false, rightHtml='', labelStyle='' }){
  const mHtml=(main||[]).map(n=>{
    const s=pad2(n);
    const cls=mainHitSet?(mainHitSet.has(s)?' hit-main':(gameKey==='power'&&bestRowSpec===s?' hit-spec':'')):'';
    return `<span class="hist-ball${cls}">${escapeHtml(s)}</span>`;
  }).join('');
  const cfg=CVN.GAMES[gameKey]||CVN.GAMES.lotto;
  const isSpecBao=Array.isArray(specList)&&specList.length>0;
  const spCls=mainHitSet&&specHit?' hit-spec':' hit-spec';
  let spHtml='';
  if(isSpecBao){
    spHtml=`<span class="hist-ball spec-sep">-</span>`+specList.map(n=>`<span class="hist-ball${spCls}">${escapeHtml(pad2(n))}</span>`).join('');
  } else {
    const spStr=spec?pad2(spec):'';
    spHtml=spStr?`<span class="hist-ball spec-sep">|</span><span class="hist-ball${spCls}">${escapeHtml(spStr)}</span>`:'';
  }
  const lblSt=labelStyle||'font-size:.63rem;font-weight:900;color:var(--glow)';
  const baoLbl=isSpecBao?`Dàn BD${baoSize}:`:`Dàn ${cfg.specSeparate?'BC':'B'}${baoSize}:`;
  return `<div class="history-bao-bar"><div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap"><span style="${lblSt}">${baoLbl}</span><span class="history-line-data">${mHtml}${spHtml}</span></div>${rightHtml}</div>`;
}
function buildCollapsibleLinesDetailsHtml({ summaryText, hintText='Bấm để xổ / thu gọn', extraAttrs='', bodyHtml='' }){
  return `<details class="lg-more-lines"${extraAttrs}><summary><span>${summaryText}</span><span style="font-size:.56rem;color:var(--muted)">${hintText}</span></summary>${bodyHtml}</details>`;
}
function evalHistoryLineAgainstDraws(lineObj,gameKey,draws){
  const cfg=CVN.GAMES[gameKey]||CVN.GAMES.lotto;
  if(!draws||!draws.length) return { hasResult:false, mainHitSet:new Set(), specHit:false, bestPrize:null, bestMain:0, bestBonus:false, slotSummaries:[] };
  let bestPrize=null, bestIdx=0, bestMain=-1, bestBonus=false;
  const slotSummaries=[];
  draws.forEach((row,idx)=>{
    const ds=new Set((row.main||[]).map(n=>pad2(parseInt(n,10))));
    const rowSpec=(row.spec!==undefined&&row.spec!==null&&String(row.spec).trim()!=='')?pad2(parseInt(row.spec,10)):'';
    const hm=lineObj.main.filter(n=>ds.has(n)).length;
    const bHit=cfg.specSeparate?!!(lineObj.spec&&rowSpec&&lineObj.spec===rowSpec):(gameKey==='power'&&!!rowSpec&&lineObj.main.includes(rowSpec));
    const prize=estimateLineFixedPrize(gameKey,hm,bHit,10000);
    const lbl=gameKey==='lotto'&&draws.length>1?(String(row.date||'').includes('13h')?'13h':(String(row.date||'').includes('21h')?'21h':(idx===0?'21h':'13h'))):'';
    slotSummaries.push({ lbl, hm, bHit, prize });
    const curRank=(prize?(prize.isJackpot?1e12:prize.fixedAmount):0)+(hm*100)+(bHit?10:0);
    const bestRank=(bestPrize?(bestPrize.isJackpot?1e12:bestPrize.fixedAmount):0)+(bestMain*100)+(bestBonus?10:0);
    if(curRank>bestRank){ bestPrize=prize; bestIdx=idx; bestMain=hm; bestBonus=bHit; }
  });
  const bestRow=draws[bestIdx]||draws[0];
  const mainHitSet=new Set((bestRow.main||[]).map(n=>pad2(parseInt(n,10))));
  const bestRowSpec=(bestRow.spec!==undefined&&bestRow.spec!==null&&String(bestRow.spec).trim()!=='')?pad2(parseInt(bestRow.spec,10)):'';
  const specHit=cfg.specSeparate?!!(lineObj.spec&&bestRowSpec&&lineObj.spec===bestRowSpec):(gameKey==='power'&&!!bestRowSpec&&lineObj.main.includes(bestRowSpec));
  return { hasResult:true, mainHitSet, specHit, bestRowSpec, bestPrize, bestMain:Math.max(0,bestMain), bestBonus, slotSummaries };
}
function computeHistoryMatchSummary(chunks,mode,logDate){
  const seenUnique=new Set();
  let totalRaw=0, uniqueCount=0, compared=0, winLines=0, hit2=0, hit3=0, hit4p=0, maxHit=0, totalPrize=0, hasJp=false;
  chunks.forEach(block=>{
    const pChunk=parseJournalChunk(block);
    if(pChunk.kind==='win'||!pChunk.rows.length) return;
    const gameKey=pChunk.gameKey;
    const { draws }=getHistoryTargetDraws(gameKey,'latest',logDate);
    pChunk.rows.forEach(parsed=>{
      totalRaw++;
      const sig=`${gameKey}:${parsed.main.join(',')}:${parsed.spec||''}`;
      if(seenUnique.has(sig)) return;
      seenUnique.add(sig); uniqueCount++;
      if(!draws.length) return;
      compared++;
      const ev=evalHistoryLineAgainstDraws(parsed,gameKey,draws);
      if(ev.bestMain>maxHit) maxHit=ev.bestMain;
      if(ev.bestMain>=2) hit2++;
      if(ev.bestMain>=3) hit3++;
      if(ev.bestMain>=4) hit4p++;
      if(ev.bestPrize){
        winLines++;
        if(ev.bestPrize.isJackpot) hasJp=true;
        else totalPrize+=ev.bestPrize.fixedAmount;
      }
    });
  });
  return { totalRaw, uniqueCount, compared, winLines, hit2, hit3, hit4p, maxHit, totalPrize, hasJp };
}

function canModifyViewedHistory(){
  return (CVN.viewingSessionKey&&CVN.viewingSessionKey===CVN.sessionKey)||!CVN.viewingSessionKey||isSuperUser();
}
async function persistCurrentHistoryChunks(chunks){
  const cleanText=chunks.length?chunks.join('\n\n').slice(-190000):'Chưa kích hoạt Phân tích';
  const targetKey=CVN.viewingSessionKey||CVN.sessionKey;
  if(!targetKey||targetKey===CVN.sessionKey) CVN.cachedLogSnapshot=cleanText;
  if(CVN.db&&CVN.user.uid&&targetKey){
    try{
      await CVN.db.ref(`login_history/${targetKey}/snapshot`).set(cleanText);
    }catch(err){ console.warn('Sync history snapshot fail:',err.message); }
  }
  if(typeof recalcLocalNotifications==='function') recalcLocalNotifications('journal');
}

function openHistoryModal(text,logTime=''){
  CVN._rebuyMeta=null;
  CVN.historySelections={};
  const modal=document.getElementById('composeModal'); document.getElementById('modalTitleText').textContent='Nhật ký các lần Phân tích & Đối chiếu kết quả';
  setMobileHistoryButton(true);
  const isSuper=isSuperUser();
  let deleteBtn=''; if(isSuper) deleteBtn=`<button class="btn-clear-premium" data-action="del-history" style="height:22px;padding:0 6px;font-size:.6rem;background:var(--pink);color:#fff">⚠️ XOÁ HẾT</button>`;
  document.getElementById('modalTopActionContainer').innerHTML=`${deleteBtn}<button class="modal-close" data-action="close-compose" title="Đóng nhật ký" aria-label="Đóng nhật ký">✕</button>`; document.getElementById('modalBottomActionsContainer').innerHTML=`<button class="modal-btn-cancel" data-action="close-compose">Đóng</button>`;
  if(typeof resetModalPositionToChart==='function') resetModalPositionToChart('draggableModalBox');
  if(!text||text==='Chưa kích hoạt Phân tích'||!text.trim()){ document.getElementById('modalTextContent').innerHTML=`<div style="color:var(--muted);text-align:center;padding:20px">Chưa kích hoạt lượt Phân tích nào!</div>`; document.getElementById('modalPaginationContainer').innerHTML=''; modal.style.display='flex'; if(typeof recalcLocalNotifications==='function') recalcLocalNotifications('journal'); return; }
  CVN._historyLogDate=Ledger.extractDate(logTime)||VNTime.dateStr();
  const rawChunks=text.split(/\n(?=\[(?:Lần|Kết quả|Sổ vé|Sổ lưu))/g).filter(b=>b.trim());
  const deduped=deduplicateJournalChunks(rawChunks);
  CVN.historyChunks=deduped.chunks;
  if(deduped.changed&&((CVN.viewingSessionKey&&CVN.viewingSessionKey===CVN.sessionKey)||!CVN.viewingSessionKey)){
    persistCurrentHistoryChunks(CVN.historyChunks);
  }
  CVN.historyPage=1; renderHistoryPage(1); modal.style.display='flex';
  if(typeof recalcLocalNotifications==='function') recalcLocalNotifications('journal');
}
function renderHistoryPage(page){
  const logDate=CVN._historyLogDate||VNTime.dateStr();
  const fg=CVN.historyFilterGame||'all', fs=CVN.historyFilterStatus||'all';
  const ledgerSigSet=buildLedgerEntrySigSet(Ledger.load());
  const canDelChunk=canModifyViewedHistory();

  let statPhoi=0, statLines=0, statWinLines=0, statEstPrize=0, statJp=0;
  const items=[];
  CVN.historyChunks.forEach((block,absIdx)=>{
    const pChunk=parseJournalChunk(block);
    if(pChunk.kind==='win'){
      if(fg==='all'||pChunk.gameKey===fg){
        if(fs==='all'||fs==='win') items.push({ absIdx, block, pChunk, isWinNotice:true });
      }
      return;
    }
    if(fg!=='all'&&pChunk.gameKey!==fg) return;
    const cfg=CVN.GAMES[pChunk.gameKey];
    const chunkRecordedDate=pChunk.date||(logDate||VNTime.dateStr());
    const chunkRecordedISO=VNTime.displayToIso(chunkRecordedDate)||VNTime.isoStr();
    const chunkRecordedSlot=pChunk.gameKey==='lotto'?(String(pChunk.slot||'').includes('13h')?'13h':'21h'):'18h15';
    const selection=CVN.historySelections[absIdx]||{ date:chunkRecordedISO, slot:chunkRecordedSlot };
    const isoDate=selection.date||chunkRecordedISO;
    const targetDate=VNTime.isoToDisplay(isoDate)||logDate;
    const selectedSlot=(pChunk.gameKey==='lotto')?(selection.slot==='13h'?'13h':'21h'):'';
    const { draws, dateLabel }=getHistoryTargetDraws(pChunk.gameKey,'date:'+targetDate,logDate,selectedSlot);
    let winCount=0, hasDraw=draws.length>0, estFixed=0, jpCount=0;
    const evalRows=pChunk.rows.map(parsed=>{
      const ev=evalHistoryLineAgainstDraws(parsed,pChunk.gameKey,draws);
      if(ev.bestPrize){
        winCount++;
        if(ev.bestPrize.isJackpot) jpCount++;
        else estFixed+=ev.bestPrize.fixedAmount;
      }
      return { parsed, ev };
    });
    if(fs==='win'&&winCount===0) return;
    if(fs==='checked'&&!hasDraw) return;
    statPhoi++;
    statLines+=pChunk.rows.length;
    statWinLines+=winCount;
    statEstPrize+=estFixed;
    statJp+=jpCount;
    items.push({ absIdx, block, pChunk, cfg, isoDate, targetDate, selectedSlot, selection, draws, dateLabel, evalRows, winCount, hasDraw, estFixed, jpCount, inLedger:isJournalChunkInLedger(pChunk,ledgerSigSet) });
  });

  const perPage=4, total=items.length, totalPages=Math.max(1,Math.ceil(total/perPage)||1), p=Utils.clamp(page,1,totalPages), start=(p-1)*perPage, pageItems=items.slice(start,start+perPage);

  const gPills=[['all','Tất cả'],['lotto','Lotto 5/35'],['mega','Mega 6/45'],['power','Power 6/55']].map(([k,l])=>`<button type="button" class="hist-pill-btn${fg===k?' active':''}" data-action="hist-filter-game" data-val="${k}">${l}</button>`).join('');
  const sPills=[['all','Mọi trạng thái'],['win','🏆 Trúng'],['checked','📋 Đã có KQ']].map(([k,l])=>`<button type="button" class="hist-pill-btn${fs===k?' active':''}" data-action="hist-filter-status" data-val="${k}">${l}</button>`).join('');
  const prizeSummary=statWinLines>0?` · <b style="color:var(--green)">${statWinLines} dãy trúng</b>${statEstPrize>0?` (~<b style="color:var(--yellow)">${_vnd(statEstPrize)}</b>)`:''}${statJp>0?` +${statJp} JP`:''}`:'';
  let html=`<div class="history-toolbar">
    <div class="history-filter-pills">${gPills}<span style="width:1px;height:14px;background:var(--line);margin:0 2px"></span>${sPills}</div>
    <div style="font-size:.6rem;color:var(--muted);font-variant-numeric:tabular-nums">Hiển thị <b style="color:var(--glow)">${statPhoi}</b> bản ghi · <b style="color:var(--text)">${statLines}</b> dãy${prizeSummary}</div>
  </div>`;

  if(!pageItems.length){
    html+=`<div style="color:var(--muted);text-align:center;padding:18px;font-size:.7rem">Không có bản ghi nào khớp bộ lọc hiện tại.</div>`;
  }

  pageItems.forEach(item=>{
    const { absIdx, pChunk }=item;
    if(item.isWinNotice){
      const bodyLines=pChunk.lines.slice(1).map(l=>l.trim()).filter(Boolean).map(l=>`<div style="font-size:.68rem;color:var(--text);padding:2px 0">${escapeHtml(l)}</div>`).join('');
      const delNoticeBtn=canDelChunk?`<button type="button" class="action-inline-btn btn-del" data-action="del-history-chunk" data-idx="${absIdx}" title="Xoá thông báo này khỏi Nhật ký">Xoá</button>`:'';
      html+=`<div class="history-chunk-box" style="border-color:rgba(255,215,0,.35)"><div class="history-chunk-title" style="color:var(--yellow);display:flex;justify-content:space-between;align-items:center;gap:6px;white-space:normal"><span>${escapeHtml(pChunk.title)}</span>${delNoticeBtn}</div>${bodyLines}</div>`;
      return;
    }
    const { cfg, isoDate, targetDate, selection, draws, dateLabel, evalRows, winCount, estFixed, jpCount, inLedger }=item;
    const platform=pChunk.gameKey==='mega'?'MEGA':(pChunk.gameKey==='power'?'POWER':'LOTTO');
    const drawBanner=draws.length?`<span style="color:var(--glow);font-size:.62rem;font-weight:700">KQ ${escapeHtml(dateLabel)}: ${draws.map((d,di)=>(pChunk.gameKey==='lotto'&&draws.length>1?(String(d.date||'').includes('13h')?'13h ':String(d.date||'').includes('21h')?'21h ':(di===0?'21h ':'13h ')):'')+d.main.map(x=>pad2(x)).join(' ')+(d.spec?' | '+pad2(d.spec):'')).join(' · ')}</span>`:`<span style="color:var(--orange);font-size:.62rem">Chưa có KQ ${escapeHtml(dateLabel||'ngày này')}</span>`;

    const lottoSlot=(selection.slot==='13h')?'13h':'21h';
    const journalSlotOptions=(pChunk.gameKey==='lotto')?`<select id="journalSlot_${absIdx}" class="tl-input" title="Giờ xổ Lotto" aria-label="Giờ xổ Lotto" style="width:82px;height:26px"><option value="13h" ${lottoSlot==='13h'?'selected':''}>13h00</option><option value="21h" ${lottoSlot==='21h'?'selected':''}>21h00</option></select>`:`<span class="tl-lbl" style="width:auto;color:var(--glow)">18h15</span>`;

    const badges=[];
    if(pChunk.baoMeta) badges.push(`<span class="history-badge-tag bao">🎯 Bao ${pChunk.baoMeta.baoSize} (${evalRows.length} bộ)</span>`);
    if(inLedger||pChunk.kind==='sove') badges.push(`<span class="history-badge-tag ledger">✓ Đã ở Sổ</span>`);
    if(winCount>0) badges.push(`<span class="history-badge-tag win">🏆 ${winCount} dãy trúng${estFixed>0?' ~'+_vnd(estFixed):''}${jpCount>0?' +JP':''}</span>`);

    html+=`<div class="history-chunk-box"><div class="history-chunk-title" style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;white-space:normal"><span style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">${escapeHtml(pChunk.title)}${badges.join('')}</span><span style="display:flex;gap:5px;align-items:center"><input type="date" id="journalDate_${absIdx}" class="tl-input" value="${escapeAttr(isoDate)}" title="Ngày kỳ" aria-label="Ngày kỳ" style="width:132px;height:26px">${journalSlotOptions}</span></div><div style="margin:0 0 6px;padding:3px 7px;background:var(--bg-input);border:1px solid var(--line);border-radius:4px">${drawBanner}</div><div class="history-chunk-body-layout"><div class="history-chunk-left-lines">`;

    if(pChunk.baoMeta){
      const bm=pChunk.baoMeta, refEv=evalRows[0]?.ev;
      const copyBaoBtn=`<button type="button" class="btn-copy-sms" data-action="copy-bao-chunk-sms" data-idx="${absIdx}" title="Sao chép nhanh mẫu chuẩn Bao">📋 Copy mẫu Bao</button>`;
      html+=buildBaoSummaryBarHtml({
        baoSize:bm.baoSize, main:bm.main, spec:bm.spec, gameKey:pChunk.gameKey,
        mainHitSet:refEv?.hasResult?refEv.mainHitSet:null, bestRowSpec:refEv?.bestRowSpec||'', specHit:!!refEv?.specHit,
        rightHtml:copyBaoBtn
      });
    }

    const chunkVisibleRows=[], chunkHiddenRows=[];
    evalRows.forEach(({ parsed, ev },cbc)=>{
      const ballsHtml=parsed.main.length?(parsed.main.map(n=>`<span class="hist-ball${ev.hasResult&&ev.mainHitSet.has(n)?' hit-main':(ev.hasResult&&pChunk.gameKey==='power'&&ev.bestRowSpec===n?' hit-spec':'')}">${escapeHtml(n)}</span>`).join('')+(parsed.spec?`<span class="hist-ball spec-sep">|</span><span class="hist-ball${ev.hasResult&&ev.specHit?' hit-spec':''}">${escapeHtml(parsed.spec)}</span>`:'')):escapeHtml(parsed.raw);
      let resBadge='';
      if(ev.hasResult){
        const isWin=!!ev.bestPrize, isJp=!!ev.bestPrize?.isJackpot;
        const slotTxt=ev.slotSummaries.length>1?ev.slotSummaries.map(s=>`${s.lbl}:${s.hm}${s.bHit?(cfg.specSeparate?'+ĐB':'+P'):''}`).join(' · '):`${ev.bestMain}/${cfg.size}${ev.bestBonus?(cfg.specSeparate?'+ĐB':'+Power'):''}`;
        const prizeTag=ev.bestPrize?` [${ev.bestPrize.label}${ev.bestPrize.fixedAmount>0?' ~'+Odds.fmt(ev.bestPrize.fixedAmount)+'đ':''}]`:'';
        resBadge=`<span class="history-res-badge${isJp?' jp':(isWin?' win':'')}">${escapeHtml(slotTxt)}${escapeHtml(prizeTag)}</span>`;
      }
      const rowHtml=`<div class="history-ticket-line"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;flex:1;min-width:0"><span style="color:var(--muted);font-weight:700">${escapeHtml(parsed.label)}:</span><span class="history-line-data" id="data_${absIdx}_${cbc}" data-raw="${escapeAttr(parsed.raw)}">${ballsHtml}</span>${resBadge}</div><input type="checkbox" class="history-rebuy-checkbox rebuy-node-${absIdx}" data-index="${cbc}" checked></div>`;
      if(pChunk.baoMeta){
        chunkHiddenRows.push(rowHtml);
      } else {
        if(chunkVisibleRows.length<12||(ev.hasResult&&(ev.bestPrize||ev.bestMain>=3))) chunkVisibleRows.push(rowHtml);
        else chunkHiddenRows.push(rowHtml);
      }
    });
    html+=chunkVisibleRows.join('');
    if(chunkHiddenRows.length){
      const sumTitle=pChunk.baoMeta
        ? `▸ Xổ chi tiết ${chunkHiddenRows.length} bộ đơn quy đổi từ Bao ${pChunk.baoMeta.baoSize}${winCount>0?` (${winCount} dãy trúng)`:''}`
        : `▸ Xem thêm ${chunkHiddenRows.length} dãy quy đổi (vẫn giữ tick Tái lập / Lưu Sổ)…`;
      html+=buildCollapsibleLinesDetailsHtml({ summaryText:sumTitle, bodyHtml:chunkHiddenRows.join('') });
    }
    const ledgerBtnCls=inLedger?'btn-chunk-ledger is-synced':'btn-chunk-ledger';
    const ledgerBtnTxt=inLedger?'✓ Đã ở Sổ':'🎟️ Lưu Sổ';
    const delBtn=canDelChunk?`<button type="button" class="btn-chunk-del" data-action="del-history-chunk" data-idx="${absIdx}" title="Xoá riêng bản ghi này khỏi Nhật ký">🗑️ Xoá mục</button>`:'';
    html+=`</div><div class="history-chunk-right-action"><button class="btn-chunk-master-rebuy" data-action="rebuy-chunk" data-idx="${absIdx}" data-platform="${platform}">TÁI LẬP 📋</button><button class="${ledgerBtnCls}" data-action="history-to-ledger" data-idx="${absIdx}" data-game="${pChunk.gameKey}" title="Lưu các dãy đang tick vào Sổ lưu ngày ${escapeAttr(targetDate)}">${ledgerBtnTxt}</button>${delBtn}</div></div></div>`;
  });

  document.getElementById('modalTextContent').innerHTML=html;
  let pag=''; if(totalPages>1){ pag='<div class="pagination-bar">'; for(let i=1;i<=totalPages;i++) pag+=`<button class="page-btn ${i===p?'active':''}" data-action="history-page" data-page="${i}">${i}</button>`; pag+='</div>'; }
  document.getElementById('modalPaginationContainer').innerHTML=pag;
  CVN.historyPage=p;
}
Actions['hist-filter-game']=el=>{ CVN.historyFilterGame=el.dataset.val||'all'; renderHistoryPage(1); };
Actions['hist-filter-status']=el=>{ CVN.historyFilterStatus=el.dataset.val||'all'; renderHistoryPage(1); };
Actions['history-page']=el=>renderHistoryPage(parseInt(el.dataset.page,10)||1);
Actions['rebuy-chunk']=el=>batchRebuy(parseInt(el.dataset.idx,10),el.dataset.platform);
Actions['copy-bao-chunk-sms']=async function(el){
  const idx=parseInt(el.dataset.idx,10), block=CVN.historyChunks?.[idx]; if(!block) return;
  const p=parseJournalChunk(block); if(!p.baoMeta) return;
  const sms=buildVietlottSmsMessages(p.gameKey,'bao',p.baoMeta);
  if(sms.joined) await Utils.copyText(sms.joined,`Đã sao chép mẫu Bao ${p.baoMeta.baoSize} (${CVN.GAMES[p.gameKey]?.name||p.gameKey})`);
};
Actions['del-history-chunk']=async function(el){
  const idx=parseInt(el.dataset.idx,10);
  if(!Number.isInteger(idx)||idx<0||idx>=CVN.historyChunks.length) return;
  if(!canModifyViewedHistory()){ Utils.toast('Bạn chỉ xoá được bản ghi trên Nhật ký của mình','warning'); return; }
  if(!confirm('Xoá bản ghi này khỏi Nhật ký?')) return;
  CVN.historyChunks.splice(idx,1);
  CVN.historySelections={};
  await persistCurrentHistoryChunks(CVN.historyChunks);
  await logAdminAction('history_chunk_deleted',CVN.viewingSessionKey||CVN.sessionKey||'session',`chunkIdx=${idx}`);
  if(!CVN.historyChunks.length) openHistoryModal('',CVN._historyLogDate||'');
  else renderHistoryPage(CVN.historyPage||1);
  Utils.toast('Đã xoá bản ghi khỏi Nhật ký','success');
};
Actions['history-to-ledger']=el=>{
  const blockIdx=parseInt(el.dataset.idx,10), gameKey=el.dataset.game||'lotto';
  const nodes=document.querySelectorAll(`.rebuy-node-${blockIdx}`), lines=[];
  nodes.forEach(node=>{
    if(!node.checked) return;
    const di=node.dataset.index, dataEl=document.getElementById(`data_${blockIdx}_${di}`);
    const raw=(dataEl?.dataset?.raw||dataEl?.textContent||'').trim().replace(/\\vert\{\}/g,'|');
    const parsed=parseHistoryLineNumbers(raw);
    if(parsed.main.length) lines.push(parsed.spec?`${parsed.main.join(' ')} | ${parsed.spec}`:parsed.main.join(' '));
  });
  if(!lines.length){ Utils.toast('Chưa chọn dòng nào để lưu Sổ','warning'); return; }
  const chunkDate=document.getElementById(`journalDate_${blockIdx}`)?.value||'';
  const rawSlot=document.getElementById(`journalSlot_${blockIdx}`)?.value||CVN.historySelections?.[blockIdx]?.slot||'';
  const chunkSlot=gameKey==='lotto'?(rawSlot.includes('13h')?'13h00':'21h00'):'18h15';
  const selectedSlot=gameKey==='lotto'?(chunkSlot.includes('13h')?'13h':'21h'):'';
  const ledgerDate=VNTime.isoToDisplay(chunkDate)||CVN._historyLogDate||VNTime.dateStr();
  const srcChunk=CVN.historyChunks?.[blockIdx]?parseJournalChunk(CVN.historyChunks[blockIdx]):null;
  const keepBao=srcChunk?.baoMeta&&lines.length===srcChunk.rows.length?srcChunk.baoMeta:null;
  const sourceChunkSig=srcChunk?canonicalJournalSig(srcChunk):'';
  Actions['close-compose']();
  Hub._prefill={
    game:gameKey, text:lines.join('\n'), date:ledgerDate, slot:selectedSlot, drawTime:chunkSlot,
    note:keepBao?`Bao ${keepBao.baoSize} quy đổi (${lines.length} bộ đơn)`:'Từ Nhật ký',
    baoMeta:keepBao, source:'history', sourceChunkSig
  };
  openHub('ledger');
};
function batchRebuy(blockIdx,platform){
  const nodes=document.querySelectorAll(`.rebuy-node-${blockIdx}`), parsedLines=[];
  nodes.forEach(node=>{
    if(!node.checked) return;
    const di=node.dataset.index, dataEl=document.getElementById(`data_${blockIdx}_${di}`);
    const raw=(dataEl?.dataset?.raw||dataEl?.textContent||'').trim(), clean=raw.replace(/\\vert\{\}/g,'|');
    const nums=parseHistoryLineNumbers(clean);
    if(nums.main.length) parsedLines.push(nums);
  });
  if(parsedLines.length===0){ Utils.toast('Chưa chọn dòng nào','warning'); return; }
  const gameKey=platform==='MEGA'?'mega':(platform==='POWER'?'power':'lotto');
  const chunkDate=document.getElementById(`journalDate_${blockIdx}`)?.value||'';
  const rawSlot=document.getElementById(`journalSlot_${blockIdx}`)?.value||CVN.historySelections?.[blockIdx]?.slot||'';
  const def=VNTime.defaultDrawMeta(gameKey);
  const purchaseDate=VNTime.isoToDisplay(chunkDate)||def.date;
  const purchaseSlot=VNTime.normalizeSlotForGame(gameKey,rawSlot||def.slot);
  const srcChunk=CVN.historyChunks?.[blockIdx]?parseJournalChunk(CVN.historyChunks[blockIdx]):null;
  const isFullBao=!!(srcChunk?.baoMeta&&parsedLines.length===srcChunk.rows.length);
  CVN._rebuyMeta={ game:gameKey, purchaseDate, purchaseSlot, lines:parsedLines, baoMeta:isFullBao?srcChunk.baoMeta:null };
  document.getElementById('modalTitleText').textContent='CẤU TRÚC MẪU DÃY TÁI LẬP'; document.getElementById('modalTopActionContainer').innerHTML=`<button class="modal-close" data-action="close-compose">✕</button>`; document.getElementById('modalPaginationContainer').innerHTML='';
  const container=document.getElementById('modalTextContent'); container.innerHTML='';
  if(isFullBao){
    const baoBuilt=buildVietlottSmsMessages(gameKey,'bao',srcChunk.baoMeta);
    if(baoBuilt.joined){
      const bDiv=document.createElement('div');
      bDiv.className='sms-block';
      bDiv.innerHTML=`<div class="sms-header"><span style="color:var(--glow)">🎯 MẪU BAO ${srcChunk.baoMeta.baoSize} CHUẨN (${platform} · ${escapeHtml(purchaseDate)} ${escapeHtml(purchaseSlot)})</span><button class="btn-copy-sms" data-action="copy-sms" data-target="rebuyBaoSms">SAO CHÉP MẪU BAO</button></div><div class="sms-text" id="rebuyBaoSms">${escapeHtml(baoBuilt.joined)}</div>`;
      container.appendChild(bDiv);
    }
  }
  const singleBuilt=buildVietlottSmsMessages(gameKey,'single',parsedLines);
  singleBuilt.messages.forEach((full,t)=>{
    const bn=t+1, div=document.createElement('div');
    div.className='sms-block'; div.innerHTML=`<div class="sms-header"><span style="color:var(--green)">🎟️ ${isFullBao?'BỘ ĐƠN QUY ĐỔI ':'MẪU TÁI LẬP '}SỐ ${bn} (${platform} · ${escapeHtml(purchaseDate)} ${escapeHtml(purchaseSlot)})</span><button class="btn-copy-sms" data-action="copy-sms" data-target="rebuy_${bn}">SAO CHÉP BỘ ${bn}</button></div><div class="sms-text" id="rebuy_${bn}">${escapeHtml(full)}</div>`;
    container.appendChild(div);
  });
  const copyAllBtn=singleBuilt.messages.length>=2?`<button class="btn-copy-sms" style="margin-right:auto;padding:5px 10px;font-size:.66rem" data-action="copy-all-sms">📋 SAO CHÉP TẤT CẢ (${singleBuilt.messages.length} MẪU)</button>`:'';
  document.getElementById('modalBottomActionsContainer').innerHTML=`${copyAllBtn}<button class="modal-btn-cancel" data-action="reload-history" style="border-color:var(--glow);color:var(--glow)">↩️ Quay lại Nhật ký</button>`;
}
Actions['reload-history']=function(){ CVN._rebuyMeta=null; if(CVN.viewingSessionKey) viewLogSnapshot(CVN.viewingSessionKey); else openHistoryModal(CVN.cachedLogSnapshot,VNTime.dateStr()); };
Actions['del-history']=async function(){
  if(!isSuperUser()){ Utils.toast('Chỉ Superadmin mới có quyền xóa nhật ký!','warning'); return; }
  if(!CVN.viewingSessionKey||!confirm('Xoá vĩnh viễn dòng nhật ký này?')) return;
  const targetLogKey=CVN.viewingSessionKey;
  const wasCur=(targetLogKey===CVN.sessionKey);
  try{
    await CVN.db.ref(`login_history/${targetLogKey}`).remove();
    await logAdminAction('log_deleted',targetLogKey,'Deleted single login history entry');
    if(wasCur){ CVN.sessionKey=null; CVN.predictionCount=0; CVN.cachedLogSnapshot='Chưa kích hoạt Phân tích'; }
    CVN.viewingSessionKey=null; Actions['close-compose'](); Utils.toast('Đã xoá nhật ký','success');
  }
  catch(err){ Utils.toast('Lỗi: '+err.message,'error'); }
};
