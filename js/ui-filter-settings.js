"use strict";
/* ==================================================================
   CVN SYSTEM — SETTINGS (MÔ HÌNH PHỦ EB) · FILTER UI · CONVERSION · COMPOSE & HISTORY (V261129.1)
   ================================================================== */

/* ═══ 4.2 — ALGO SETTINGS UI (TRONG HUB TIỆN ÍCH) ═══ */
function _algoField(id, label, val, opts = {}) {
  const { step = "0.05", min = null, max = null, tooltipId = "", showDefault = true } = opts;
  const minAttr = min !== null ? `min="${min}"` : "", maxAttr = max !== null ? `max="${max}"` : "";
  const ttId = tooltipId || id;
  const defBadge = showDefault ? `<span class="def-badge">(${val})</span>` : "";
  return `<div class="algo-field" data-tooltip-id="${escapeAttr(ttId)}"><label>${escapeHtml(label)}${defBadge}</label><input type="number" step="${step}" ${minAttr} ${maxAttr} id="${id}" value="${val}"></div>`;
}

function _strataMixControl(prefix, cfg, label) {
  const fields = [
    ["strataTop", "Top"],
    ["strataNearTop", "Gần top"],
    ["strataNearBottom", "Gần cuối top"],
    ["strataBottom", "Cuối top"]
  ].map(([key, text]) => `<label class="strata-mix-field"><span>${text}</span><input type="number" min="0" max="100" step="1" id="${prefix}${key}" value="${cfg[key]}" aria-label="${escapeAttr(label + ' · ' + text + ' %')}"><b>%</b></label>`).join("");
  return `<div class="strata-mix-box">
    <label class="strata-mix-head" data-tooltip-id="stratifiedMix"><input type="checkbox" id="${prefix}stratifiedMix" ${cfg.stratifiedMix ? "checked" : ""}><span>${escapeHtml(label)} · Phủ 4 tầng</span></label>
    <div class="strata-mix-grid">${fields}</div>
    <div class="strata-mix-note">Tỷ lệ chọn thành viên pool · tổng được chuẩn hoá về 100%</div>
  </div>`;
}

function getAlgoSettingsSelection(game = CVN.algoGame) {
  const domAlgo = game === CVN.currentType ? document.getElementById("algoSelect")?.value : "";
  const tag = domAlgo || CVN.tabStates[game]?.algo || DEFAULT_PREDICTION_ALGO;
  const resolved = resolveWeightsForTag(tag);
  const customName = getCustomPresetNameFromAlgo(tag);
  return { tag, resolved, customName };
}
function prepareAlgoSettingsForEdit() {
  const game = CVN.algoGame, { resolved } = getAlgoSettingsSelection(game);
  if (!resolved.tag) return;
  CVN.weights = JSON.parse(JSON.stringify(resolved.weights));
  if (CVN.tabStates[game]) CVN.tabStates[game].algo = "algo1";
  if (game === CVN.currentType) {
    const algoSel = document.getElementById("algoSelect");
    const filterSel = document.getElementById("feasiblePresetSelect");
    if (algoSel) algoSel.value = "algo1";
    if (filterSel) filterSel.value = "custom";
    CVN._selectedCustomPreset = "";
    if (typeof saveTabState === "function") saveTabState();
  }
}
function renderAlgoSettings() {
  const pane = document.getElementById("hubPane"); if (!pane) return;
  if (CVN.algoTab !== "chung" && CVN.algoTab !== "nangcao") CVN.algoTab = "nangcao";
  if (!["lotto", "mega", "power"].includes(CVN.algoGame)) CVN.algoGame = "lotto";
  const game = CVN.algoGame, { resolved, customName } = getAlgoSettingsSelection(game);
  const w = resolved.weights, g = w.global;
  const gc = w.games[game] || DEFAULT_WEIGHTS.games.lotto;
  const spec = w.special || DEFAULT_WEIGHTS.special;
  const gameLabels = { lotto: "535 (Lotto 5/35)", mega: "645 (Mega 6/45)", power: "655 (Power 6/55)" };
  const customMap = loadCustomPresets(), customNames = Object.keys(customMap).sort((a, b) => a.localeCompare(b, "vi"));
  const selCustom = (customName && customMap[customName]) ? customName : "";

  const presetStyles = {
    balanced: "",
    wide: "border-color:var(--pink);color:var(--pink)",
    stable: "border-color:var(--glow);color:var(--glow)",
    stratified: "border-color:var(--orange);color:var(--orange)"
  };
  const presetBtns = Object.entries(ALGO_PRESETS).map(([k, info]) => `<button type="button" class="btn-mini-pill" style="${presetStyles[k] || ""}" data-action="apply-preset" data-preset="${k}" title="${escapeAttr(info.desc)}">${escapeHtml(info.label)}</button>`).join("");
  const customOpts = customNames.length
    ? [`<option value="">-- Chọn preset tùy chỉnh (${customNames.length}) --</option>`, ...customNames.map(n => `<option value="${escapeAttr(n)}" ${n === selCustom ? "selected" : ""}>${escapeHtml(n)}</option>`)].join("")
    : "<option value=\"\">-- Chưa có preset tùy chỉnh --</option>";

  const presetBar = `<div class="preset-box" id="algoSettingsBody">
    <div class="preset-row">
      <span style="font-size:.62rem;font-weight:900;color:var(--glow);margin-right:2px">⚡ 4 HỒ SƠ PHỦ DÀN:</span>
      ${presetBtns}
    </div>
    <div class="preset-row">
      <span style="font-size:.62rem;font-weight:900;color:var(--yellow);margin-right:2px">🧩 TÙY CHỈNH:</span>
      <input type="text" id="customPresetName" class="preset-custom-input" value="${escapeAttr(selCustom)}" placeholder="Nhập tên preset để lưu..." maxlength="36">
      <select id="customPresetSelect" class="preset-custom-select" title="Chọn preset tùy chỉnh đã lưu">${customOpts}</select>
      <button type="button" class="btn-mini-pill" style="border-color:var(--glow);color:var(--glow)" data-action="load-custom-preset" title="Nạp toàn bộ Cài đặt chung, Số chính và Số đặc biệt từ preset đã chọn">📂 Nạp</button>
      <button type="button" class="btn-mini-pill" style="border-color:var(--green);color:var(--green)" data-action="save-custom-preset" title="Lưu cùng một preset toàn bộ Cài đặt chung, Số chính và Số đặc biệt">💾 Lưu</button>
      <button type="button" class="btn-mini-pill" style="border-color:var(--pink);color:var(--pink)" data-action="del-custom-preset" title="Xóa preset đã chọn">🗑️</button>
    </div>
  </div>`;

  const subTabs = `<div class="tabs" style="margin-bottom:8px">
    <button type="button" class="tab-btn algo-main-tab ${CVN.algoTab === "nangcao" ? "active" : ""}" data-algo-tab="nangcao">🎯 Số chính &amp; Số đặc biệt</button>
    <button type="button" class="tab-btn algo-main-tab ${CVN.algoTab === "chung" ? "active" : ""}" data-algo-tab="chung">⚙️ Ràng buộc &amp; Bộ sinh vé</button>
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

    const pureRandom = g.pureRandom === true;
    const acceptRecent = g.acceptLastDraw !== false;
    const acceptConsecutive = g.allowConsecutive !== false;
    const acceptSameTail = g.allowSameTail !== false;
    const allowSkew = g.allowSkew === true;
    const extendData = g.extendData === true;
    const extMax = Math.max(350, Math.min(3000, parseInt(g.extendedMaxDraws, 10) || 500));
    bodyHtml = `
      <div class="tl-note" style="border-color:var(--glow);margin-bottom:6px">📌 Với thuật toán EB, bộ sinh lấy mẫu từ <b>dàn phủ Empirical-Bayes</b> và tối ưu bằng <b>2-opt</b>. Với thuật toán Ngẫu nhiên, công tắc bên dưới quyết định có dùng thông số bộ sinh hay không; mọi khoá số, hàng chục, vị trí và khoá QĐ/Tổng 5K vẫn được áp dụng.</div>
      <div class="tl-sec" style="margin-top:4px">1. Ràng buộc theo 3 loại xổ số</div>
      <div class="settings-game-grid">${gameCards}</div>
      <div class="tl-sec">2. Tỷ lệ cấu trúc &amp; Thông số bộ sinh vé</div>
      <div class="algo-grid-3">
        ${_algoField("g_maxSameParity", "Tỷ lệ Chẵn/Lẻ tối đa", g.maxSameParity, { step: "1", min: 3, max: 6 })}
        ${_algoField("g_maxSameTail", "Cùng đuôi tối đa", g.maxSameTail, { step: "1", min: 2, max: 6 })}
        ${_algoField("g_maxSameDecade", "Cùng hàng chục tối đa", g.maxSameDecade, { step: "1", min: 2, max: 6 })}
        ${_algoField("g_maxOverlap", "Trùng tối đa giữa dãy", g.maxOverlap, { step: "1", min: 1, max: 6 })}
        ${_algoField("g_diversityPenalty", "Phạt lặp giữa dãy", g.diversityPenalty, { step: "0.05", min: 0, max: 1 })}
        ${_algoField("g_coverageTarget", "Mục tiêu phủ dàn", g.coverageTarget, { step: "0.05", min: 0, max: 1 })}
        ${_algoField("g_topCap", "Chặn dồn top (0 = tự động)", g.topCap ?? 0, { step: "1", min: 0, max: 6 })}
        ${_algoField("g_bestOfN", "Best-of-N ứng viên", g.bestOfN, { step: "1", min: 1, max: 100 })}
        ${_algoField("g_bestOfNAttempts", "Attempts / ứng viên", g.bestOfNAttempts, { step: "5", min: 10, max: 300 })}
        ${_algoField("g_maxAttempts", "Số lần thử tối đa", g.maxAttempts, { step: "50", min: 100, max: 5000 })}
        ${_algoField("g_maxSpecRepeat", "Max Số ĐB lặp", g.maxSpecRepeat, { step: "1", min: 1, max: 6 })}
        <div class="algo-field" data-tooltip-id="g_twoOptEnable"><label>2-opt Local Search</label><select id="g_twoOptEnable"><option value="true" ${g.twoOptEnable ? "selected" : ""}>Bật</option><option value="false" ${!g.twoOptEnable ? "selected" : ""}>Tắt</option></select></div>
        ${_algoField("g_twoOptIterations", "2-opt Iterations", g.twoOptIterations, { step: "1", min: 0, max: 150 })}
        ${_algoField("g_seed", "Seed (0 = Ngẫu nhiên)", g.seed, { step: "1", min: 0 })}
      </div>
      <div class="tl-sec">3. Quy tắc Nhận / Loại của bộ sinh vé (mặc định = Nhận)</div>
      <div class="settings-switch-box">
        <div class="settings-recent-grid">
          <label class="settings-recent-toggle ${pureRandom ? "is-on" : "is-off"}" data-tooltip-id="g_pureRandom">
            <input type="checkbox" id="g_pureRandom" ${pureRandom ? "checked" : ""}>
            <div class="srt-info">
              <div class="srt-title">Ngẫu nhiên thuần</div>
              <div class="srt-desc" id="g_pureRandomDesc">${pureRandom ? "Bỏ qua thông số bộ sinh, chỉ áp khoá" : "Ngẫu nhiên nhưng thỏa thông số bộ sinh"}</div>
            </div>
            <span class="srt-badge" id="g_pureRandomBadge">${pureRandom ? "BẬT" : "TẮT"}</span>
          </label>
          <label class="settings-recent-toggle ${acceptRecent ? "is-on" : "is-off"}" data-tooltip-id="g_acceptLastDraw" >
            <input type="checkbox" id="g_acceptLastDraw" ${acceptRecent ? "checked" : ""}>
            <div class="srt-info">
              <div class="srt-title">Nhận số kỳ trước</div>
              <div class="srt-desc">${acceptRecent ? "Cho phép số vừa ra tái xuất hiện" : "ĐANG LOẠI số vừa ra"}</div>
            </div>
            <span class="srt-badge" id="g_acceptLastDrawBadge">${acceptRecent ? "BẬT" : "TẮT"}</span>
          </label>
          <label class="settings-recent-toggle ${acceptConsecutive ? "is-on" : "is-off"}" data-tooltip-id="g_allowConsecutive" >
            <input type="checkbox" id="g_allowConsecutive" ${acceptConsecutive ? "checked" : ""}>
            <div class="srt-info">
              <div class="srt-title">Nhận số liên tiếp</div>
              <div class="srt-desc">${acceptConsecutive ? "Cho phép cặp 10 · 11 trong dãy" : "ĐANG LOẠI cặp 10 · 11"}</div>
            </div>
            <span class="srt-badge" id="g_allowConsecutiveBadge">${acceptConsecutive ? "BẬT" : "TẮT"}</span>
          </label>
          <label class="settings-recent-toggle ${acceptSameTail ? "is-on" : "is-off"}" data-tooltip-id="g_allowSameTail" >
            <input type="checkbox" id="g_allowSameTail" ${acceptSameTail ? "checked" : ""}>
            <div class="srt-info">
              <div class="srt-title">Nhận trùng đuôi</div>
              <div class="srt-desc">${acceptSameTail ? "Cho phép 2–3 số trùng đuôi" : "ĐANG LOẠI dãy trùng đuôi"}</div>
            </div>
            <span class="srt-badge" id="g_allowSameTailBadge">${acceptSameTail ? "BẬT" : "TẮT"}</span>
          </label>
          <label class="settings-recent-toggle ${allowSkew ? "is-on" : "is-off"}" data-tooltip-id="g_allowSkew" >
            <input type="checkbox" id="g_allowSkew" ${allowSkew ? "checked" : ""}>
            <div class="srt-info">
              <div class="srt-title">Lệch số</div>
              <div class="srt-desc">${allowSkew ? "Ưu tiên dãy lệch cao / lệch thấp" : "Đang tắt: dãy cân bằng"}</div>
            </div>
            <span class="srt-badge" id="g_allowSkewBadge">${allowSkew ? "BẬT" : "TẮT"}</span>
          </label>
          <div class="settings-recent-cell">
            <label class="settings-recent-toggle ${extendData ? "is-on" : "is-off"}" data-tooltip-id="g_extendData" >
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
      </div>
      `;
  } else {
    const gameTabs = `<div class="tabs" style="margin-bottom:8px">
      ${["lotto", "mega", "power"].map(t => `<button type="button" class="tab-btn algo-game-tab ${game === t ? "active" : ""}" data-algo-game="${t}">${escapeHtml(gameLabels[t])}</button>`).join("")}
    </div>`;
    const specialBlock = game === 'lotto' ? `<details class="algo-group" open><summary>🎯 2. Số đặc biệt Lotto · Cấu hình sinh vé EB</summary>
      <div class="tl-note" style="border-color:var(--glow);margin:0 0 6px">Nhóm này điều khiển số đặc biệt của vé Lotto khi dùng EB/Preset. Số được chọn thủ công hoặc chọn từ bảng lọc vẫn được ưu tiên; nếu không, bộ sinh EB lấy mẫu trong dàn riêng này.</div>
      <div class="algo-grid-3">
        ${_algoField("special_poolSize", "SĐB · Cỡ dàn phủ", spec.poolSize, { step: "1", min: 2, max: 12, tooltipId: "special_poolSize" })}
        ${_algoField("special_ebWindow", "SĐB · Cửa sổ EB (kỳ)", spec.ebWindow, { step: "10", min: 30, max: 3000, tooltipId: "ebWindow" })}
        ${_algoField("special_ebShrink", "SĐB · Độ co θ", spec.ebShrink, { step: "1", min: 1, max: 60, tooltipId: "ebShrink" })}
      </div>
      ${_strataMixControl("special_", spec, "SĐB")}
    </details>` : '<div class="tl-note">Đài này không có lồng số đặc biệt riêng; số Power được cộng vào cùng lồng số chính khi tính tần suất và dàn phủ.</div>';
    bodyHtml = `${gameTabs}
      <details class="algo-group" open><summary>🔹 1. Số chính · Hồ sơ phủ Empirical-Bayes (${escapeHtml(CVN.GAMES[game].name)})</summary>
        <div class="algo-grid-3">
          ${_algoField("poolSize", "Cỡ dàn phủ (m số)", gc.poolSize, { step: "1", min: 6, max: 30, tooltipId: "poolSize" })}
          ${_algoField("ebWindow", "Cửa sổ EB (kỳ)", gc.ebWindow, { step: "10", min: 30, max: 3000, tooltipId: "ebWindow" })}
          ${_algoField("ebShrink", "Độ co θ (shrink)", gc.ebShrink, { step: "1", min: 1, max: 60, tooltipId: "ebShrink" })}
        </div>
        ${_strataMixControl("", gc, "Số chính")}
        <div class="tl-note" style="border-color:var(--glow);margin:6px 0 2px">🎯 Dàn nguồn và xếp hạng vé dùng tần suất EB có trọng số thời gian. Bốn tầng chọn trực tiếp các thành viên pool theo thứ hạng EB; cửa sổ dài giúp ước lượng ổn định hơn.</div>
      </details>
      ${specialBlock}`;
  }

  const footerBar = `<div class="settings-footer-bar">
    <span style="font-size:.58rem;color:var(--muted);margin-right:auto">⚡ Ô số tự áp dụng sau ~0.8 giây (không cần bấm Lưu)</span>
    <button type="button" class="btn-export-premium settings-footer-btn" data-action="import-weights" style="border-color:var(--glow);color:var(--glow)">📥 IMPORT JSON</button>
    <button type="button" class="btn-export-premium settings-footer-btn" data-action="export-weights" style="border-color:var(--yellow);color:var(--yellow-text)">📤 XUẤT JSON</button>
    <button type="button" class="btn-clear-premium settings-footer-btn" data-action="reset-algo">🔄 MẶC ĐỊNH</button>
    <button type="button" class="btn-grant-action settings-footer-btn" data-action="save-algo">💾 LƯU CÀI ĐẶT</button>
  </div>`;

  pane.innerHTML = presetBar + subTabs + bodyHtml + footerBar;
  if (typeof syncThemeModeUI === "function") syncThemeModeUI();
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
  if (t.id === "g_pureRandom") {
    prepareAlgoSettingsForEdit();
    const on = !!t.checked;
    CVN.weights.global.pureRandom = on;
    saveWeights(CVN.weights); invalidateFeasibleScoreCache();
    const wrap = t.closest(".settings-recent-toggle");
    if (wrap) { wrap.classList.toggle("is-on", on); wrap.classList.toggle("is-off", !on); }
    const desc = document.getElementById("g_pureRandomDesc");
    if (desc) desc.textContent = on ? "Bỏ qua thông số bộ sinh, chỉ áp khoá" : "Ngẫu nhiên nhưng thỏa thông số bộ sinh";
    const badge = document.getElementById("g_pureRandomBadge"); if (badge) badge.textContent = on ? "BẬT" : "TẮT";
    Utils.toast(on ? "Đã bật Ngẫu nhiên thuần: bỏ qua thông số bộ sinh, vẫn áp khoá" : "Đã tắt Ngẫu nhiên thuần: sinh ngẫu nhiên thỏa thông số bộ sinh", "info", 2600);
  } else if (t.id === "stratifiedMix" || t.id === "special_stratifiedMix") {
    prepareAlgoSettingsForEdit();
    const isSpec = t.id === "special_stratifiedMix", on = !!t.checked;
    const target = isSpec ? CVN.weights.special : CVN.weights.games[CVN.algoGame];
    target.stratifiedMix = on;
    saveWeights(CVN.weights); invalidateFeasibleScoreCache(); refilterFeasibleSilently();
    Utils.toast(`${on ? "Đã bật" : "Đã tắt"} phủ pool 4 tầng ${isSpec ? "SĐB" : CVN.GAMES[CVN.algoGame].name}`, "info", 2000);
  } else if (t.id === "g_acceptLastDraw" || t.id === "g_allowConsecutive" || t.id === "g_allowSameTail" || t.id === "g_allowSkew") {
    prepareAlgoSettingsForEdit();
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
    prepareAlgoSettingsForEdit();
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
    prepareAlgoSettingsForEdit();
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

Actions["open-algo-settings"] = function () { openHub("settings"); };
Actions["algo-tab"] = el => { flushAlgoFormEdits(); CVN.algoTab = el.dataset.algoTab; if (Hub.tab === "settings") renderAlgoSettings(); else openHub("settings"); };
Actions["algo-game"] = el => { flushAlgoFormEdits(); CVN.algoGame = el.dataset.algoGame; if (Hub.tab === "settings") renderAlgoSettings(); };

function readAlgoFormWeights() {
  prepareAlgoSettingsForEdit();
  const gv = (id, fallback) => { const v = parseFloat(document.getElementById(id)?.value); return Number.isFinite(v) ? v : fallback; };
  const w = JSON.parse(JSON.stringify(CVN.weights)), tab = CVN.algoTab, game = CVN.algoGame;
  const readStrata = (prefix, current) => {
    const raw = Object.fromEntries(STRATA_MIX_KEYS.map(key => [key, gv(prefix + key, current[key])]));
    const normalized = normalizeStrataMix(raw, current);
    STRATA_MIX_KEYS.forEach(key => { const input = document.getElementById(prefix + key); if (input) input.value = normalized[key]; });
    return normalized;
  };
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
    const pureRandomEl = document.getElementById("g_pureRandom");
    if (pureRandomEl) g.pureRandom = !!pureRandomEl.checked;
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
  } else {
    const current = w.games[game] || DEFAULT_WEIGHTS.games[game];
    w.games[game] = {
      ...current,
      poolSize: Math.max(4, Math.min(30, Math.round(gv("poolSize", current.poolSize)))),
      ebWindow: Math.max(30, Math.min(3000, Math.round(gv("ebWindow", current.ebWindow)))),
      ebShrink: Math.max(1, Math.min(60, Math.round(gv("ebShrink", current.ebShrink)))),
      ...readStrata("", current)
    };
    const mixEl = document.getElementById("stratifiedMix");
    if (mixEl) w.games[game].stratifiedMix = !!mixEl.checked;

    if (document.getElementById("special_poolSize")) {
      const currentSpec = w.special || DEFAULT_WEIGHTS.special;
      w.special = {
        ...currentSpec,
        poolSize: Math.max(2, Math.min(12, Math.round(gv("special_poolSize", currentSpec.poolSize)))),
        ebWindow: Math.max(30, Math.min(3000, Math.round(gv("special_ebWindow", currentSpec.ebWindow)))),
        ebShrink: Math.max(1, Math.min(60, Math.round(gv("special_ebShrink", currentSpec.ebShrink)))),
        ...readStrata("special_", currentSpec)
      };
      const specMixEl = document.getElementById("special_stratifiedMix");
      if (specMixEl) w.special.stratifiedMix = !!specMixEl.checked;
    }
  }
  return w;
}

const RESERVED_PRESET_IDS = new Set(["balanced", "wide", "stable", "stratified", "near", "far", "blend", "markov", "custom", "default", "algo1", "algo4"]);
function sanitizeCustomPresetName(rawName) {
  const clean = String(rawName || "").replace(/[\r\n\t]/g, " ").trim().slice(0, 36);
  if (!clean) return { ok: false, reason: "Vui lòng nhập tên preset tùy chỉnh" };
  if (RESERVED_PRESET_IDS.has(clean.toLowerCase())) {
    return { ok: false, reason: `Tên [${clean}] trùng với preset hệ thống, vui lòng đặt tên khác` };
  }
  return { ok: true, name: clean };
}
Actions["save-algo"] = function () {
  flushAlgoFormEdits();
  const nextW = readAlgoFormWeights(); if (!nextW) return;
  CVN.weights = nextW; saveWeights(nextW); invalidateFeasibleScoreCache(); refilterFeasibleSilently(); renderAlgoSettings();
  const scope = CVN.algoTab === "chung" ? "Chung" : "Phủ EB & SĐB - " + CVN.GAMES[CVN.algoGame].name;
  logAdminAction("algo_updated", scope, "Lưu thông số mô hình phủ EB");
  Utils.toast(`Đã lưu cấu hình [${scope}]`, "success");
};
/* Áp dụng tức thời khi chỉnh ô số trong tab thuật toán — trước đây phải bấm 💾 mới có hiệu lực */
let _algoLiveTimer = null;
function isAlgoNumberInput(el) {
  if (!el || el.type !== "number" || !el.closest || !el.closest("#hubPane")) return false;
  return /^(?:g_|special_|strata|poolSize$|ebWindow$|ebShrink$)/.test(el.id || "");
}
function refilterFeasibleSilently() {
  if (!document.getElementById("feasibleContentArea")) return;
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
function flushAlgoFormEdits() {
  if (_algoLiveTimer) applyAlgoSettingsLive();
}
function invalidateFeasibleScoreCache() {
  CVN._weightsVer = (CVN._weightsVer || 1) + 1;
  if (CVN.filterCache && typeof CVN.filterCache.clear === "function") CVN.filterCache.clear();
  if (CVN._statsCache && typeof CVN._statsCache.clear === "function") CVN._statsCache.clear();
  if (CVN._histMatchCache && typeof CVN._histMatchCache.clear === "function") CVN._histMatchCache.clear();
  if (typeof updateSidebarPoolBadge === "function") updateSidebarPoolBadge();
}
/* Kết quả lọc cũ chỉ bị coi là "cũ" khi bộ trọng số hiện tại khác bộ đã dùng — engine so mainSig/specSig
   trước khi tái sử dụng, nên không cần xoá kết quả mỗi lần đổi cài đặt. */
function feasibleResultsStale(fbt, type) {
  if (!fbt || !fbt.calculatedMain || fbt.calculatedMain.length === 0) return false;
  if ((fbt.dataVer || 0) !== (CVN._dataVer || 1)) return true;
  const cfg = CVN.GAMES[type], psel = document.getElementById("feasiblePresetSelect");
  const resolved = resolveWeightsForTag(psel?.value || fbt.presetTag || "custom");
  const period = Math.max(
    Number(resolved.weights.games?.[type]?.ebWindow) || 350,
    cfg.hasSpec && cfg.specSeparate ? Number(resolved.weights.special?.ebWindow) || 350 : 0
  );
  const scanN = (typeof ebScanRowCount === "function") ? ebScanRowCount(CVN.online[type] || [], type, resolved.weights, period) : Math.max(period, 350);
  if (fbt.scannedPeriod !== scanN) return true;
  if ((fbt.presetTag || "") !== resolved.tag) return true;
  if (fbt.mainSig !== filterWeightsSignature(resolved.weights, type, "main")) return true;
  if (cfg.hasSpec && cfg.specSeparate && fbt.specSig !== filterWeightsSignature(resolved.weights, type, "spec")) return true;
  return false;
}
Actions["reset-algo"] = function () {
  if (!confirm("Khôi phục toàn bộ cài đặt mô hình phủ EB về mặc định?")) return;
  flushAlgoFormEdits();
  const legacy = JSON.parse(JSON.stringify(CVN.weights?._legacy || {}));
  const previous = JSON.parse(JSON.stringify(CVN.weights || {}));
  delete previous._legacy;
  legacy.lastReset = previous;
  CVN.weights = JSON.parse(JSON.stringify(DEFAULT_WEIGHTS));
  if (Object.keys(legacy).length) CVN.weights._legacy = legacy;
  CVN._selectedCustomPreset = "";
  Object.values(CVN.tabStates).forEach(st => { if (isCvnAlgo(st.algo) && st.algo !== "algo1") st.algo = "algo1"; });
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
  flushAlgoFormEdits();
  const mode = el.dataset.preset, game = CVN.algoGame;
  const w = withGlobalRuntimeFlags(buildPresetWeights(mode), CVN.weights);
  CVN.weights = w; CVN._selectedCustomPreset = "";
  if (CVN.tabStates[game]) CVN.tabStates[game].algo = "algo1_" + mode;
  if (game === CVN.currentType) {
    const _algoSel = document.getElementById("algoSelect"); if (_algoSel) _algoSel.value = "algo1_" + mode;
    const _fltSel = document.getElementById("feasiblePresetSelect"); if (_fltSel) _fltSel.value = mode;
    if (typeof saveTabState === "function") saveTabState();
  }
  saveWeights(w); invalidateFeasibleScoreCache(); refilterFeasibleSilently();
  renderAlgoSettings();
  logAdminAction("preset_applied", mode, ALGO_PRESETS[mode]?.label || mode);
  Utils.toast(`Đã áp dụng Preset: ${ALGO_PRESETS[mode]?.label || mode}`, "success");
};
Actions["save-custom-preset"] = function () {
  flushAlgoFormEdits();
  const chk = sanitizeCustomPresetName(document.getElementById("customPresetName")?.value || "");
  if (!chk.ok) { Utils.toast(chk.reason, "warning"); return; }
  const name = chk.name;
  const nextW = readAlgoFormWeights(); if (!nextW) return;
  const map = loadCustomPresets();
  const isOverwrite = !!map[name];
  if (isOverwrite && !confirm(`Ghi đè preset tùy chỉnh [${name}]?`)) return;
  map[name] = nextW;
  if (!saveCustomPresets(map)) { Utils.toast("Không lưu được vào bộ nhớ trình duyệt", "error"); return; }
  CVN.weights = nextW;
  const game = CVN.algoGame;
  if (CVN.tabStates[game]) CVN.tabStates[game].algo = "algo1_custom:" + name;
  if (game === CVN.currentType) CVN._selectedCustomPreset = name;
  if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions();
  if (game === CVN.currentType) {
    const algoSel = document.getElementById("algoSelect"); if (algoSel) algoSel.value = "algo1_custom:" + name;
    const filterSel = document.getElementById("feasiblePresetSelect"); if (filterSel) filterSel.value = "saved:" + name;
    if (typeof saveTabState === "function") saveTabState();
  }
  saveWeights(nextW); invalidateFeasibleScoreCache(); refilterFeasibleSilently();
  renderAlgoSettings();
  logAdminAction("preset_saved", name, (isOverwrite ? "Cập nhật" : "Tạo mới") + " preset đầy đủ: Chung · Số chính · SĐB");
  Utils.toast(`${isOverwrite ? "Đã cập nhật" : "Đã lưu"} preset [${name}]`, "success");
};
Actions["load-custom-preset"] = function () {
  flushAlgoFormEdits();
  const name = document.getElementById("customPresetSelect")?.value || "";
  if (!name) { Utils.toast("Hãy chọn một preset tùy chỉnh để nạp", "warning"); return; }
  const map = loadCustomPresets();
  if (!map[name]) { Utils.toast(`Không tìm thấy preset [${name}]`, "error"); return; }
  try {
    const merged = normalizeImportedWeights(map[name]);
    CVN.weights = merged;
    const game = CVN.algoGame;
    if (CVN.tabStates[game]) CVN.tabStates[game].algo = "algo1_custom:" + name;
    if (game === CVN.currentType) {
      CVN._selectedCustomPreset = name;
      const algoSel = document.getElementById("algoSelect");
      if (algoSel) algoSel.value = "algo1_custom:" + name;
      const filterSel = document.getElementById("feasiblePresetSelect");
      if (filterSel) filterSel.value = "saved:" + name;
      if (typeof saveTabState === "function") saveTabState();
    }
    saveWeights(merged); invalidateFeasibleScoreCache(); refilterFeasibleSilently();
    renderAlgoSettings();
    Utils.toast(`Đã nạp đầy đủ preset [${name}]`, "success");
  } catch (err) { Utils.toast("Preset không hợp lệ: " + err.message, "error"); }
};
Actions["del-custom-preset"] = function () {
  flushAlgoFormEdits();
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
      CVN.tabStates[g].algo = DEFAULT_PREDICTION_ALGO;
    }
  });
  const algoSel = document.getElementById("algoSelect");
  const filterSel = document.getElementById("feasiblePresetSelect");
  if (algoSel && algoSel.value === customAlgoVal) algoSel.value = DEFAULT_PREDICTION_ALGO;
  if (filterSel && filterSel.value === "saved:" + name) filterSel.value = "custom";
  invalidateFeasibleScoreCache();
  if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions();
  if (typeof saveTabState === "function") saveTabState();
  renderAlgoSettings();
  logAdminAction("preset_deleted", name, "Xóa preset tùy chỉnh");
  Utils.toast(`Đã xóa preset [${name}]`, "info");
};
Actions["export-weights"] = function () {
  flushAlgoFormEdits();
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
  flushAlgoFormEdits();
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
      const availablePresets = loadCustomPresets();
      if (CVN._selectedCustomPreset && !availablePresets[CVN._selectedCustomPreset]) CVN._selectedCustomPreset = "";
      const algoSel = document.getElementById("algoSelect");
      if (algoSel?.value.startsWith("algo1_custom:") && !availablePresets[getCustomPresetNameFromAlgo(algoSel.value)]) algoSel.value = "algo1";
      const filterSel = document.getElementById("feasiblePresetSelect");
      if (filterSel?.value.startsWith("saved:") && !availablePresets[filterSel.value.slice(6)]) filterSel.value = "custom";
      invalidateFeasibleScoreCache();
      if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions();
      if (typeof saveTabState === "function") saveTabState();
      renderAlgoSettings();
      logAdminAction("weights_imported", file.name, isBundle ? "Nạp gói cấu hình JSON v2" : "Nạp trọng số JSON");
      Utils.toast(isBundle ? "Đã nạp toàn bộ cấu hình, preset & tuỳ chỉnh từ JSON" : "Đã nạp cấu hình thuật toán", "success", 4500);
    } catch (err) { Utils.toast("Lỗi đọc JSON: " + err.message, "error", 5000); }
  };
  input.click();
};

/* ═══ 4.3 — FILTER UI (DÀN PHỦ EB & BẢNG QUY ĐỔI MÔ TẢ) ═══ */
CVN.filterUI = { view: "balls", filter: "pass", sort: "l4", dir: -1, decade: "all", query: "", inspectNum: null, inspectSpec: false, followupPick: null, ballsShowAll: false, allowHiddenSelect: false, conversionBounds: { top: 1, bottom: 30 } };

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
  const conversionBounds = normalizeConversionBounds(CVN.filterUI.conversionBounds, rows.length);
  CVN.filterUI.conversionBounds = conversionBounds;

  pane.innerHTML = `<div class="flt-split-grid">
    <section class="flt-col-left">
      <div class="flt-col-head">
        <span style="color:var(--glow);font-weight:900;font-size:.76rem">1. Phân tích dàn phủ EB (${escapeHtml(cfg.name)})</span>
        <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap">
          <select id="feasiblePresetSelect" class="count-select" data-tooltip-id="fltPreset" style="max-width:165px">
            <option value="custom">Theo Cài đặt</option>
            <option value="balanced">⚖️ Cân bằng · phủ vừa</option>
            <option value="wide">🌐 Phủ rộng · nhiều số</option>
            <option value="stable">🛡️ Ổn định · ít rung</option>
            <option value="stratified">🎯 Hoà trộn · 4 tầng</option>
            <optgroup id="feasibleCustomPresetsGroup" label="Preset tùy chỉnh" style="display:none"></optgroup>
          </select>
        </div>
      </div>
      <div class="flt-toolbar-actions">
        <button type="button" class="btn-export-premium" data-action="calc-feasible" style="height:24px;padding:0 10px;font-size:.66rem;border-color:var(--green);color:var(--green)">⚡ LỌC</button>
        <button type="button" class="btn-clear-premium" data-action="reset-filter" style="height:24px;padding:0 8px;font-size:.64rem">🔄 RESET</button>
        <div id="feasibleActionButtons" class="flt-sub-actions hidden">
          <button type="button" class="btn-mini-pill" data-action="select-top-feasible" data-top="6">🏆 Top 6</button>
          <button type="button" class="btn-mini-pill" data-action="select-top-feasible" data-top="10">🏆 Top 10</button>
          <button type="button" class="btn-mini-pill" data-action="select-top-feasible" data-top="15">🏆 Top 15</button>
          <button type="button" class="btn-mini-pill" data-action="select-top-feasible" data-top="18">🏆 Top 18</button>
          <button type="button" class="btn-mini-pill" data-action="select-balanced-decades" title="Chọn rải đều mỗi hàng chục">⚖️ Rải chục</button>
          <button type="button" class="btn-mini-pill" data-action="select-all-feasible">✓ Chọn hết</button>
          <button type="button" class="btn-mini-pill" data-action="deselect-all-feasible">✕ Bỏ hết</button>
          <button type="button" class="btn-mini-pill" data-action="test-feasible-matrix" style="border-color:var(--yellow);color:var(--yellow)" title="Đưa vào hàng Thử nghiệm trên ma trận">🧪 Thử</button>
          <button type="button" class="btn-grant-action" data-action="apply-feasible" style="height:22px;padding:0 9px;font-size:.63rem">✓ NẠP LỰA CHỌN</button>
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
      <div class="flt-col-head conv-head">
        <span class="conv-head-title">2. Quy đổi &amp; Tần suất</span>
        <span class="conv-bound-controls">
          <span>Biên từ</span><input id="conversionBoundTop" class="conv-bound-input" type="number" min="1" max="${Math.max(1,Math.min(getMaxDrawLimit(),rows.length||getMaxDrawLimit()))}" value="${pad2(conversionBounds.top)}" aria-label="Kỳ bắt đầu bảng quy đổi">
          <span>đến</span><input id="conversionBoundBottom" class="conv-bound-input" type="number" min="1" max="${Math.max(1,Math.min(getMaxDrawLimit(),rows.length||getMaxDrawLimit()))}" value="${pad2(conversionBounds.bottom)}" aria-label="Kỳ kết thúc bảng quy đổi">
        </span>
      </div>
      <div id="conversionTableContainer" class="flt-right-scroll"></div>
    </section>
  </div>`;

  if (typeof refreshPresetSelectOptions === "function") refreshPresetSelectOptions();
  const psel = document.getElementById("feasiblePresetSelect");
  if (psel) {
    const curAlgo = document.getElementById("algoSelect")?.value || DEFAULT_PREDICTION_ALGO;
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
    area.innerHTML = "<div style=\"color:var(--muted);font-size:.72rem;text-align:center;padding:14px\">Chưa lọc — Chọn hồ sơ phủ rồi bấm <b>⚡ LỌC</b> để dựng dàn EB và xem thống kê từng số</div>";
  }
  const syncConversionBounds = () => {
    validateConversionBounds();
    renderConversionTable();
    saveUiPrefs();
  };
  document.getElementById("conversionBoundTop")?.addEventListener("change", syncConversionBounds);
  document.getElementById("conversionBoundBottom")?.addEventListener("change", syncConversionBounds);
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
  const cfg = CVN.GAMES[CVN.currentType];
  const presetVal = document.getElementById("feasiblePresetSelect")?.value || "custom";
  const resolved = resolveWeightsForTag(presetVal);
  const effW = resolved.weights, pTag = resolved.tag;
  const period = Math.max(
    Number(effW.games?.[CVN.currentType]?.ebWindow) || 350,
    cfg.hasSpec && cfg.specSeparate ? Number(effW.special?.ebWindow) || 350 : 0
  );
  const scanN = (typeof ebScanRowCount === "function") ? ebScanRowCount(rows, CVN.currentType, effW, period) : Math.max(period, 350);
  const targetRows = rows.slice(0, scanN);
  const mainRes = runFourLayerFilter(getRowsForPool(targetRows, "main", CVN.currentType), cfg.max, "main", CVN.currentType, effW, pTag);
  const specRes = (cfg.hasSpec && cfg.specSeparate) ? runFourLayerFilter(targetRows, cfg.specMax, "spec", CVN.currentType, effW, pTag) : null;
  const fbt = CVN.feasible[CVN.currentType];
  const allowHidden = !!CVN.filterUI.allowHiddenSelect;
  fbt.calculatedMain = mainRes.calculatedNums; fbt.calculatedSpec = specRes ? specRes.calculatedNums : [];
  fbt.selectedMain = fbt.selectedMain.filter(n => mainRes.details && mainRes.details[n] && (allowHidden || mainRes.calculatedNums.includes(n)));
  fbt.selectedSpec = fbt.selectedSpec.filter(n => specRes && specRes.details && specRes.details[n] && (allowHidden || specRes.calculatedNums.includes(n)));
  fbt.scores = mainRes.scores; fbt.details = mainRes.details;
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
  const branchHint = pTag ? " · hồ sơ phủ (chọn 'Theo Cài đặt' để lọc theo thông số vừa chỉnh)" : "";
  Utils.toast(`Đã dựng dàn phủ EB (${fbt.presetLabel}): ${mainRes.calculatedNums.length}/${cfg.max} số (${targetRows.length} kỳ)${branchHint}`, "success", 3400);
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
  const fbt = CVN.feasible[CVN.currentType];
  if (!fbt.calculatedMain.length) { Utils.toast("Bấm ⚡ LỌC trước", "warning"); return; }
  fbt.selectedMain = fbt.calculatedMain.slice(0, topN);
  fbt.selectionMode = topN >= CVN.GAMES[CVN.currentType].size ? "pool" : "locks";
  CVN.filterUI.inspectNum = fbt.selectedMain[0] || null; CVN.filterUI.inspectSpec = false;
  renderFeasibleNumbersUI(); updateFeasibleStatusBar();
};
Actions["select-balanced-decades"] = function () {
  const cfg = CVN.GAMES[CVN.currentType], fbt = CVN.feasible[CVN.currentType];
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
  fbt.selectionMode = picked.length > cfg.size ? "pool" : "locks";
  CVN.filterUI.inspectNum = picked[0] || null; CVN.filterUI.inspectSpec = false;
  renderFeasibleNumbersUI(); updateFeasibleStatusBar();
  Utils.toast(`Đã chọn ${picked.length} số điểm EB cao nhất rải đều ${decKeys.length} hàng chục`, "info", 2500);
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
  const useSourcePool=selMain.length>cfg.size||(selMain.length===cfg.size&&fbt.selectionMode==='pool');
  if (useSourcePool) {
    const mainInps = document.querySelectorAll(".lock-main-val");
    mainInps.forEach(i => { i.value = ""; });
    if (cfg.specSeparate) {
      const sp = document.querySelector(".lock-spec-val");
      if (sp) sp.value = selSpec.length === 1 ? selSpec[0] : "";
    }
    highlightFilledLocks(); saveTabState(); renderMatrix();
    if (typeof updateSidebarPoolBadge === "function") updateSidebarPoolBadge();
    if (Actions["close-tools"]) Actions["close-tools"]();
    Utils.toast(`Đã kích hoạt Dàn nguồn ${selMain.length} số${syncedMsg} — Bấm "Tạo bộ số" để sinh bộ số!`, "success", 4500);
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
Actions["select-all-feasible"] = function () { const fbt = CVN.feasible[CVN.currentType]; fbt.selectedMain = [...fbt.calculatedMain]; fbt.selectedSpec = [...fbt.calculatedSpec]; fbt.selectionMode = "pool"; renderFeasibleNumbersUI(); updateFeasibleStatusBar(); };
Actions["deselect-all-feasible"] = function () { const fbt = CVN.feasible[CVN.currentType]; fbt.selectedMain = []; fbt.selectedSpec = []; fbt.selectionMode = "locks"; renderFeasibleNumbersUI(); updateFeasibleStatusBar(); };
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
  return `<div class="flt-followup-wrap">
    <div class="flt-followup-title"><button type="button" class="tooltip-text-trigger" data-tooltip-id="fltFollowup" aria-label="Hướng dẫn bóng kỳ kế tiếp">🔀 Bóng kỳ kế tiếp hay ra sau số ${escapeHtml(num)}</button><span style="color:var(--muted);font-weight:700">${matchedDraws} kỳ đối chiếu</span></div>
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
  const totPct = Math.min(100, Math.round((sc / maxSc) * 100));
  const statusBadge = det.removed
    ? `<span style="color:var(--pink);font-weight:800">${det.excludedRecent ? "Loại: số ra kỳ trước" : "Ngoài dàn phủ EB"}${isSel ? " · đã chọn thủ công" : ""}</span>`
    : "<span style=\"color:var(--green);font-weight:800\">✓ Trong dàn phủ EB</span>";
  const consecNote = (det.consec >= 2) ? `<span style="color:var(--orange)"> · Xuất hiện ${det.consec} kỳ liên tiếp</span>` : "";

  return `<div class="flt-inspect-card" id="feasibleInspectCard">
    <div class="flt-inspect-head">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <span class="hb ${isSpec ? "hb-spec" : ""}" style="margin:0">${escapeHtml(num)}</span>
        <b style="color:var(--text);font-size:.72rem">${isSpec ? "Số ĐB · điểm EB" : "Số chính · điểm EB"} · Hạng <span style="color:var(--yellow)">#${rank}/${rankPool.length}</span></b>
        <span style="font-size:.63rem">${statusBadge}${consecNote}</span>
      </div>
      <button type="button" class="action-inline-btn ${isSel ? "btn-del" : "btn-try"}" data-action="flt-toggle-one" data-num="${escapeAttr(num)}" data-spec="${isSpec ? "1" : "0"}">${isSel ? "✕ Bỏ chọn" : "✓ Chọn số này"}</button>
    </div>
    <div class="flt-inspect-grid">
      <div class="flt-stat-box"><small>Điểm EB (xếp hạng)</small><b style="color:var(--glow)">${sc.toFixed(3)}</b></div>
      <div class="flt-stat-box"><small>P̂ EB</small><b style="color:var(--pink)">${((det.ebProb || 0) * 100).toFixed(1)}%</b></div>
      <div class="flt-stat-box"><small>Số lần / lượt có trọng số</small><b style="color:var(--yellow)">${det.ebCount ?? det.freq ?? 0} / ${(det.ebWeighted || 0).toFixed(1)}</b></div>
      <div class="flt-stat-box"><small>Gap hiện tại</small><b style="color:var(--text)">${det.gap ?? 0} kỳ</b></div>
      <div class="flt-stat-box"><small>Khoảng vắng TB</small><b style="color:var(--text)">${Number.isFinite(det.avgGap) ? det.avgGap.toFixed(1) : "—"} kỳ</b></div>
      <div class="flt-stat-box"><small>Xuất hiện 5 kỳ</small><b style="color:var(--glow)">${det.freq5 ?? 0} lần</b></div>
    </div>
    <div class="flt-bar-row" style="margin-bottom:6px"><span style="color:var(--green);font-weight:800">Điểm EB tổng hợp</span><div class="flt-bar-track"><div class="flt-bar-fill" style="width:${totPct}%;background:linear-gradient(90deg,#00f2fe,#00ff66)"></div></div><span style="text-align:right;font-family:var(--font-mono);color:var(--green);font-weight:800">${sc.toFixed(3)}</span></div>
    ${buildFollowupHtml(num, isSpec, cfg)}
  </div>`;
}

function getFilteredTableItems(fbt, ui, allMain) {
  const rankMap = new Map();
  fbt.calculatedMain.forEach((n, idx) => rankMap.set(n, idx + 1));
  const rows = allMain.map(n => {
    const d = fbt.details[n] || {};
    return {
      n, l4: fbt.scores[n] || 0, ebProb: d.ebProb || 0, ebWeighted: d.ebWeighted || 0,
      gap: d.gap ?? 0, avgGap: Number.isFinite(d.avgGap) ? d.avgGap : null,
      freq5: d.freq5 ?? 0, consec: d.consec ?? 0,
      removed: !!d.removed, excludedRecent: !!d.excludedRecent, rank: rankMap.get(n) || 0
    };
  });
  let items = rows;
  if (ui.decade !== "all") items = items.filter(it => String(getDecade(it.n)) === ui.decade);
  if (ui.filter === "pass") items = items.filter(it => !it.removed);
  else if (ui.filter === "hot") items = items.filter(it => it.freq5 >= 2);
  else if (ui.filter === "cold") items = items.filter(it => it.avgGap !== null && it.gap > it.avgGap);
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
function renderFeasibleTableRowsHtml(items, fbt) {
  if (items.length === 0) return "<tr><td colspan=\"9\" style=\"color:var(--muted);padding:12px\">Không có số nào khớp điều kiện lọc</td></tr>";
  const selSet = new Set(fbt.selectedMain);
  const maxL4 = Math.max(0.001, ...items.map(x => x.l4));
  let html = "";
  items.forEach(it => {
    const sel = selSet.has(it.n);
    const cls = (sel ? "flt-row-sel " : "") + (it.removed ? "flt-row-dim" : "");
    const stTxt = sel ? "<b style=\"color:var(--glow)\">✓ Chọn</b>" : (it.removed ? `<span style="color:var(--pink)">${it.excludedRecent ? "Loại (kỳ trước)" : "Dưới ngưỡng"}</span>` : `<span style="color:var(--green)">#${it.rank}</span>`);
    const barW = Math.min(100, Math.round((it.l4 / maxL4) * 100));
    html += `<tr class="flt-row-item ${cls}" data-num="${it.n}" data-spec="0" style="cursor:pointer">
      <td><span class="hb" style="min-width:24px;height:20px;font-size:.66rem;margin:0">${escapeHtml(it.n)}</span></td>
      <td style="color:var(--glow);font-weight:900;font-family:var(--font-mono)">${it.l4.toFixed(3)}<div class="flt-mini-bar"><span style="width:${barW}%"></span></div></td>
      <td style="font-family:var(--font-mono);color:var(--pink)">${(it.ebProb * 100).toFixed(1)}%</td>
      <td style="font-family:var(--font-mono)">${it.ebWeighted.toFixed(1)}</td>
      <td style="font-family:var(--font-mono);font-weight:700">${it.gap}</td>
      <td style="font-family:var(--font-mono)">${it.avgGap === null ? "—" : it.avgGap.toFixed(1)}</td>
      <td style="color:${it.freq5 >= 2 ? "var(--yellow)" : "var(--muted)"};font-weight:700">${it.freq5}</td>
      <td style="font-family:var(--font-mono)">${it.consec}</td>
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
    return `<button type="button" class="flt-dec-chip ${on}" data-action="flt-dec" data-dec="${d}">${d}x: <b>${cnt}</b></button>`;
  }).join("");

  const sortedRecent = [...allMain].sort((a, b) => (fbt.details[b]?.freq5 || 0) - (fbt.details[a]?.freq5 || 0) || (parseInt(a, 10) - parseInt(b, 10)));
  const s = fbt.layerSummaries || { evenRatio: 0.5, lowRatio: 0.5, avgValRecent: 0 };
  const evPct = Math.round((s.evenRatio || 0.5) * 100), loPct = Math.round((s.lowRatio || 0.5) * 100);
  const sumBanner = `<div class="flt-kpis">
    <div class="flt-kpi"><small>Chẵn / Lẻ 30K</small><b style="color:var(--glow)">${evPct}% / ${100 - evPct}%</b></div>
    <div class="flt-kpi"><small>Thấp / Cao</small><b style="color:var(--yellow)">${loPct}% / ${100 - loPct}%</b></div>
    <div class="flt-kpi"><small>Cửa sổ EB / θ</small><b style="color:var(--text)">${s.ebWindow || "-"}K / ${s.ebShrink ?? "-"}</b></div>
    <div class="flt-kpi"><small>Trong dàn phủ EB</small><b style="color:var(--green)">${fbt.calculatedMain.length}/${cfg.max}</b></div>
    <div class="flt-kpi"><small>Mục tiêu phủ</small><b style="color:var(--glow)">${Math.round((s.coverageTarget || 0) * 100)}%</b></div>
    <div class="flt-kpi"><small>Dày trong 5K</small><b style="color:var(--yellow)">${sortedRecent.slice(0, 2).map(n => `${n}(${fbt.details[n].freq5 || 0})`).join(" ") || "-"}</b></div>
  </div>`;

  const modeBar = `<div class="flt-mode-bar">
    <div class="flt-tabs">
      <button type="button" class="flt-tab-btn ${ui.view === "balls" ? "on" : ""}" data-action="flt-view" data-view-mode="balls">🎱 Thẻ bóng</button>
      <button type="button" class="flt-tab-btn ${ui.view === "table" ? "on" : ""}" data-action="flt-view" data-view-mode="table">📋 Bảng chi tiết (nâng cao)</button>
      ${feasibleResultsStale(fbt, CVN.currentType) ? `<button type="button" class="flt-chip" data-action="calc-feasible" style="border-color:var(--orange);color:var(--orange)">⚠ Cấu hình đã đổi — lọc lại</button>` : ""}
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
        <span style="font-size:.68rem;color:var(--green);font-weight:700">${ui.ballsShowAll ? "Toàn bộ dãy số" : "Dàn phủ EB (số chính)"} (${list.length}/${ui.ballsShowAll ? rankedAll.length : fbt.calculatedMain.length} số · Quét ${fbt.scannedPeriod} kỳ):</span>
        <span style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap">
          <label class="flt-chip ${ui.allowHiddenSelect ? "on" : ""}" style="cursor:pointer;display:inline-flex;align-items:center;gap:5px">
            <input type="checkbox" id="fltAllowHiddenCb" ${ui.allowHiddenSelect ? "checked" : ""} style="width:13px;height:13px;margin:0;accent-color:var(--orange)">
            <span>Cho phép chọn số ẩn</span>
          </label>
          <button type="button" class="flt-chip ${ui.ballsShowAll ? "on" : ""}" data-action="flt-balls-all">${ui.ballsShowAll ? "👁️ Đang hiện cả số bị loại" : "👁️ Hiện thêm số bị loại"}</button>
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
      const reason = det.excludedRecent ? " (Loại: số ra kỳ trước)" : (det.removed ? " (Ngoài dàn phủ)" : "");
      const tip = `#${rankIdx}${reason} | EB:${sc.toFixed(3)} | P̂:${((det.ebProb || 0) * 100).toFixed(1)}% | z:${(det.ebZ || 0).toFixed(2)} | Gap:${det.gap ?? 0}`;
      bodyHtml += `<span class="feasible-num-ball ${sel} ${isInsp} ${topCls} ${failCls}" data-num="${n}" data-spec="0" title="${escapeAttr(tip)}"><span>${escapeHtml(n)}</span><span class="fball-rank">#${rankIdx}</span></span>`;
    });
    bodyHtml += "</div></div>";
    if (cfg.hasSpec && cfg.specSeparate) {
      const specPass = new Set(fbt.calculatedSpec);
      const specAll = Object.keys(fbt.specDetails || {}).sort((a, b) => (fbt.specScores[b] || 0) - (fbt.specScores[a] || 0) || (parseInt(a, 10) - parseInt(b, 10)));
      const hiddenSelectedSpec = fbt.selectedSpec.filter(n => !specPass.has(n));
      const specList = (ui.allowHiddenSelect || ui.ballsShowAll) ? specAll : [...fbt.calculatedSpec, ...hiddenSelectedSpec];
      bodyHtml += `<div style="margin-bottom:4px"><div style="font-size:.68rem;color:var(--orange);font-weight:700;margin-bottom:4px">Tập số ĐB khả thi — Lồng 12 số (EB: ${fbt.calculatedSpec.length}/${cfg.specMax} số):</div><div class="flt-ball-grid">`;
      if (specList.length === 0) bodyHtml += "<span style=\"color:var(--muted);font-size:.72rem\">Không có số</span>";
      else specList.forEach(n => {
        const det = fbt.specDetails[n] || {}, sc = fbt.specScores[n] || 0, sel = fbt.selectedSpec.includes(n) ? "selected" : "";
        const isInsp = (ui.inspectSpec && ui.inspectNum === n) ? "inspected" : "";
        const ri = specAll.indexOf(n);
        const hidden = !specPass.has(n), failCls = hidden ? "fball-fail" : "";
        const reason = det.excludedRecent ? " (Loại: số ra kỳ trước)" : (hidden ? " (Dưới ngưỡng)" : "");
        const tip = `ĐB #${ri + 1}${reason} | EB:${sc.toFixed(3)} | P̂:${((det.ebProb || 0) * 100).toFixed(1)}% | Gap:${det.gap ?? 0}`;
        bodyHtml += `<span class="feasible-num-ball spec ${sel} ${isInsp} ${failCls}" data-num="${n}" data-spec="1" title="${escapeAttr(tip)}"><span>${escapeHtml(n)}</span><span class="fball-rank">#${ri + 1}</span></span>`;
      });
      bodyHtml += "</div></div>";
    }
    bodyHtml += buildFeasibleInspectCard(fbt, cfg);
  } else {
    const items = getFilteredTableItems(fbt, ui, allMain);
    const arrow = k => ui.sort === k ? (ui.dir === -1 ? " ▼" : " ▲") : "";
    const filterChips = [
      ["pass", `Trong dàn phủ (${fbt.calculatedMain.length})`],
      ["all", `Tất cả (${allMain.length})`],
      ["hot", "Dày trong 5 kỳ"],
      ["cold", "Gap trên TB lịch sử"],
      ["selected", `✓ Đã chọn (${fbt.selectedMain.length})`]
    ].map(([k, lbl]) => `<button type="button" class="flt-chip ${ui.filter === k ? "on" : ""}" data-action="flt-filter" data-flt="${k}">${lbl}</button>`).join("");

    bodyHtml += `<div class="flt-chips">${filterChips}<input type="text" id="fltSearchInput" class="flt-search-input" inputmode="numeric" maxlength="2" placeholder="Tìm số..." value="${escapeAttr(ui.query || "")}"></div>`;
    bodyHtml += `<div class="table-scroll" id="fltTableScroll" style="max-height:250px;overflow-y:auto"><table class="tl-table flt-table">
      <thead><tr>
        <th data-action="flt-sort" data-sort="num">Số${arrow("num")}</th>
        <th data-action="flt-sort" data-sort="l4">Điểm EB${arrow("l4")}</th>
        <th data-action="flt-sort" data-sort="ebProb">P̂ EB${arrow("ebProb")}</th>
        <th data-action="flt-sort" data-sort="ebWeighted">Lượt EB${arrow("ebWeighted")}</th>
        <th data-action="flt-sort" data-sort="gap">Gap hiện tại${arrow("gap")}</th>
        <th data-action="flt-sort" data-sort="avgGap">Khoảng TB${arrow("avgGap")}</th>
        <th data-action="flt-sort" data-sort="freq5">5K${arrow("freq5")}</th>
        <th data-action="flt-sort" data-sort="consec">Liên tiếp${arrow("consec")}</th>
        <th>Trạng thái</th>
      </tr></thead><tbody id="fltTableBody">${renderFeasibleTableRowsHtml(items, fbt)}</tbody></table></div>`;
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
  const curAlgo = document.getElementById("algoSelect")?.value || DEFAULT_PREDICTION_ALGO;
  if (!isCvnAlgo(curAlgo)) {
    const pure = W()?.global?.pureRandom === true;
    badge.className = "sidebar-pool-badge";
    badge.innerHTML = `<span>🎲 Toàn lồng <b>01–${pad2(cfg.max)}</b> · Ngẫu nhiên thuần: <b>${pure ? "BẬT" : "TẮT"}</b></span>`;
    return;
  }
  const pm = getAlgoPresetMode(curAlgo), cn = getCustomPresetNameFromAlgo(curAlgo);
  const branchTag = cn ? ` · ${cn}` : (pm && ALGO_PRESETS[pm] ? ` · ${ALGO_PRESETS[pm].label}` : (fbt?.presetLabel && fbt.presetLabel !== "Theo Cài đặt" ? ` · ${fbt.presetLabel}` : ""));
  if (selMain.length >= cfg.size) {
    badge.className = "sidebar-pool-badge";
    badge.innerHTML = `<span>🎯 Đang dùng Dàn lọc thủ công <b>${selMain.length}</b> số${cfg.specSeparate && selSpec.length ? ` (+${selSpec.length} ĐB)` : ""}${escapeHtml(branchTag)}</span><button type="button" class="sidebar-pool-clear" data-action="clear-pool-mode">✕ Bỏ dàn</button>`;
  } else if (calcMain.length >= cfg.size) {
    badge.className = "sidebar-pool-badge";
    badge.innerHTML = `<span>⚡ Dàn phủ EB: <b>${calcMain.length}/${cfg.max}</b> số${escapeHtml(branchTag)}</span><button type="button" class="sidebar-pool-clear" data-action="open-filter">👁️ Xem</button>`;
  } else {
    badge.className = "hidden"; badge.innerHTML = "";
  }
}
Actions["clear-pool-mode"] = function () {
  const fbt = CVN.feasible[CVN.currentType];
  if (fbt) { fbt.selectedMain = []; fbt.selectedSpec = []; }
  updateFeasibleStatusBar();
  if (document.getElementById("toolsModalOverlay")?.style.display === "flex" && typeof Hub !== "undefined" && Hub.tab === "filter") renderFeasibleNumbersUI();
  const randomMode=!isCvnAlgo(document.getElementById("algoSelect")?.value||DEFAULT_PREDICTION_ALGO);
  Utils.toast(randomMode?"Đã bỏ dàn chọn tay — chế độ ngẫu nhiên vẫn dùng toàn lồng":"Đã tắt dàn chọn tay — quay về dàn phủ EB mặc định", "info", 2000);
};
function updateFeasibleStatusBar() {
  const cfg = CVN.GAMES[CVN.currentType], fbt = CVN.feasible[CVN.currentType], icon = document.getElementById("feasibleStatusIcon"), text = document.getElementById("feasibleStatusText"), bar = document.getElementById("feasibleStatusBar"), btns = document.getElementById("feasibleActionButtons");
  if (typeof updateSidebarPoolBadge === "function") updateSidebarPoolBadge();
  if (!icon) return;
  const calcCount = fbt.calculatedMain.length, selCount = fbt.selectedMain.length, specCount = fbt.selectedSpec.length;
  if (btns) { btns.classList.toggle("hidden", calcCount === 0); btns.style.display = calcCount > 0 ? "flex" : "none"; }
  if (calcCount === 0) { icon.textContent = "⚠️"; icon.style.color = "var(--orange)"; text.textContent = "Chưa lọc — Bấm ⚡ LỌC"; text.style.color = "var(--muted)"; bar.style.borderColor = "var(--border)"; bar.style.background = "var(--bg-input)"; return; }
  const isPoolMode = selCount >= cfg.size, specOver = cfg.specSeparate && specCount > 1, hasWarn = specOver, parts = [];
  if (isPoolMode) parts.push(`CHẾ ĐỘ DÀN PHỦ (${selCount} số)`); if (specOver) parts.push(`ĐB POOL (${specCount} số)`);
  const hiddenSel = fbt.selectedMain.filter(n => !fbt.calculatedMain.includes(n)).length;
  const warn = parts.length ? " 🎯 " + parts.join(" • ") : "", specInfo = (cfg.specSeparate && specCount > 0) ? ` | ĐB: ${specCount}` : "";
  const hiddenInfo = hiddenSel > 0 ? ` (gồm ${hiddenSel} số ẩn)` : "";
  const tag = fbt.presetLabel ? ` [${fbt.presetLabel}]` : "";
  if (selCount === 0 && specCount === 0) { icon.textContent = "✓"; icon.style.color = "var(--green)"; text.textContent = `Đã lọc EB${tag}: ${calcCount} số | Chưa chọn`; text.style.color = "var(--green)"; bar.style.borderColor = "var(--green)"; bar.style.background = "rgba(0,255,102,.05)"; }
  else { icon.textContent = hasWarn ? "⚠️" : "✓"; icon.style.color = hasWarn ? "var(--pink)" : "var(--green)"; text.textContent = `Đã lọc EB${tag}: ${calcCount} số | Đã chọn: ${selCount} chính${hiddenInfo}${specInfo}${warn}`; text.style.color = hasWarn ? "var(--pink)" : "var(--glow)"; bar.style.borderColor = hasWarn ? "var(--pink)" : "var(--glow)"; bar.style.background = hasWarn ? "rgba(255,0,127,.05)" : "rgba(0,242,254,.05)"; }
}

function normalizeConversionBounds(raw, rowCount = 0) {
  const drawLimit = typeof getMaxDrawLimit === "function" ? getMaxDrawLimit() : 350;
  const max = Math.max(1, Math.min(drawLimit, rowCount || drawLimit));
  let top = Utils.clamp(Math.round(Number(raw?.top) || 1), 1, max);
  let bottom = Utils.clamp(Math.round(Number(raw?.bottom) || Math.min(30, max)), 1, max);
  if (top > bottom) [top, bottom] = [bottom, top];
  return { top, bottom };
}
function validateConversionBounds() {
  const rows = CVN.online[CVN.currentType] || [];
  const bounds = normalizeConversionBounds({
    top: document.getElementById("conversionBoundTop")?.value,
    bottom: document.getElementById("conversionBoundBottom")?.value
  }, rows.length);
  CVN.filterUI.conversionBounds = bounds;
  const topEl = document.getElementById("conversionBoundTop"), bottomEl = document.getElementById("conversionBoundBottom");
  if (topEl) topEl.value = pad2(bounds.top);
  if (bottomEl) bottomEl.value = pad2(bounds.bottom);
  return bounds;
}
function renderConversionTable() {
  const cfg = CVN.GAMES[CVN.currentType], rows = CVN.online[CVN.currentType] || [], bounds = validateConversionBounds(), subset = rows.slice(bounds.top - 1, bounds.bottom);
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

  let inputs = `<div class="conv-search-bar"><button type="button" class="conv-search-label tooltip-text-trigger" data-tooltip-id="convSearchInputs" aria-label="Hướng dẫn tra cứu quy đổi">Tra cứu:</button>`;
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
  document.getElementById('modalTopActionContainer').innerHTML=`${deleteBtn}<button class="modal-close" data-action="close-compose" aria-label="Đóng nhật ký">✕</button>`; document.getElementById('modalBottomActionsContainer').innerHTML=`<button class="modal-btn-cancel" data-action="close-compose">Đóng</button>`;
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
    <div class="history-filter-pills">${gPills}<span style="width:1px;height:14px;background:var(--border);margin:0 2px"></span>${sPills}</div>
    <div style="font-size:.6rem;color:var(--muted);font-variant-numeric:tabular-nums">Hiển thị <b style="color:var(--glow)">${statPhoi}</b> bản ghi · <b style="color:var(--text)">${statLines}</b> dãy${prizeSummary}</div>
  </div>`;

  if(!pageItems.length){
    html+=`<div style="color:var(--muted);text-align:center;padding:18px;font-size:.7rem">Không có bản ghi nào khớp bộ lọc hiện tại.</div>`;
  }

  pageItems.forEach(item=>{
    const { absIdx, pChunk }=item;
    if(item.isWinNotice){
      const bodyLines=pChunk.lines.slice(1).map(l=>l.trim()).filter(Boolean).map(l=>`<div style="font-size:.68rem;color:var(--text);padding:2px 0">${escapeHtml(l)}</div>`).join('');
      const delNoticeBtn=canDelChunk?`<button type="button" class="action-inline-btn btn-del" data-action="del-history-chunk" data-idx="${absIdx}">Xoá</button>`:'';
      html+=`<div class="history-chunk-box" style="border-color:rgba(255,215,0,.35)"><div class="history-chunk-title" style="color:var(--yellow);display:flex;justify-content:space-between;align-items:center;gap:6px;white-space:normal"><span>${escapeHtml(pChunk.title)}</span>${delNoticeBtn}</div>${bodyLines}</div>`;
      return;
    }
    const { cfg, isoDate, targetDate, selection, draws, dateLabel, evalRows, winCount, estFixed, jpCount, inLedger }=item;
    const platform=pChunk.gameKey==='mega'?'MEGA':(pChunk.gameKey==='power'?'POWER':'LOTTO');
    const drawBanner=draws.length?`<span style="color:var(--glow);font-size:.62rem;font-weight:700">KQ ${escapeHtml(dateLabel)}: ${draws.map((d,di)=>(pChunk.gameKey==='lotto'&&draws.length>1?(String(d.date||'').includes('13h')?'13h ':String(d.date||'').includes('21h')?'21h ':(di===0?'21h ':'13h ')):'')+d.main.map(x=>pad2(x)).join(' ')+(d.spec?' | '+pad2(d.spec):'')).join(' · ')}</span>`:`<span style="color:var(--orange);font-size:.62rem">Chưa có KQ ${escapeHtml(dateLabel||'ngày này')}</span>`;

    const lottoSlot=(selection.slot==='13h')?'13h':'21h';
    const journalSlotOptions=(pChunk.gameKey==='lotto')?`<select id="journalSlot_${absIdx}" class="tl-input" aria-label="Giờ xổ Lotto" style="width:82px;height:26px"><option value="13h" ${lottoSlot==='13h'?'selected':''}>13h00</option><option value="21h" ${lottoSlot==='21h'?'selected':''}>21h00</option></select>`:`<span class="tl-lbl" style="width:auto;color:var(--glow)">18h15</span>`;

    const badges=[];
    if(pChunk.baoMeta) badges.push(`<span class="history-badge-tag bao">🎯 Bao ${pChunk.baoMeta.baoSize} (${evalRows.length} bộ)</span>`);
    if(inLedger||pChunk.kind==='sove') badges.push(`<span class="history-badge-tag ledger">✓ Đã ở Sổ</span>`);
    if(winCount>0) badges.push(`<span class="history-badge-tag win">🏆 ${winCount} dãy trúng${estFixed>0?' ~'+_vnd(estFixed):''}${jpCount>0?' +JP':''}</span>`);

    html+=`<div class="history-chunk-box"><div class="history-chunk-title" style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;white-space:normal"><span style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">${escapeHtml(pChunk.title)}${badges.join('')}</span><span style="display:flex;gap:5px;align-items:center"><input type="date" id="journalDate_${absIdx}" class="tl-input" value="${escapeAttr(isoDate)}" aria-label="Ngày kỳ" style="width:132px;height:26px">${journalSlotOptions}</span></div><div style="margin:0 0 6px;padding:3px 7px;background:var(--bg-input);border:1px solid var(--border);border-radius:4px">${drawBanner}</div><div class="history-chunk-body-layout"><div class="history-chunk-left-lines">`;

    if(pChunk.baoMeta){
      const bm=pChunk.baoMeta, refEv=evalRows[0]?.ev;
      const copyBaoBtn=`<button type="button" class="btn-copy-sms" data-action="copy-bao-chunk-sms" data-idx="${absIdx}">📋 Copy mẫu Bao</button>`;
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
    const delBtn=canDelChunk?`<button type="button" class="btn-chunk-del" data-action="del-history-chunk" data-idx="${absIdx}">🗑️ Xoá mục</button>`:'';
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
