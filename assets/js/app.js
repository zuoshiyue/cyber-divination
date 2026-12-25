/*
 * 界面交互逻辑（assets/js/app.js）
 * 依赖：window.TRIGRAMS / window.HEXAGRAMS / window.DivinationEngine
 */
(function () {
  "use strict";

  var E = window.DivinationEngine;
  var STORE_KEY = "cyber_divination_history_v1";

  /* ------------------ 状态 ------------------ */
  var state = {
    mode: "standard",
    lines: [],
    result: null,
    casting: false,
    castTime: null,
    manualBits: [1, 1, 1, 1, 1, 1],
    manualMoving: [],
    directUpper: "乾",
    directLower: "乾",
    directMoving: []
  };

  var MODE_HINT = {
    standard: "标准模式：每次抛掷三枚铜钱生成一爻，自初爻向上依次摇满六爻，完整记录每爻的正背与阴阳。",
    instant: "一键成卦：一次抛掷生成完整六爻，适合快速取象。",
    single: "单爻速抽：以更快的节奏逐爻抽取，用于快速记录或演示。",
    manual: "手动设爻：直接指定每一爻的阴阳与是否动爻，用于教学校验与对照理解。",
    direct: "卦象直查：直接选择上卦与下卦组合成六十四卦之一，可选设定动爻。确认成卦后自动匹配该卦的卦辞、爻辞与释义，适合按图索骥查卦与学习。"
  };

  var MODE_LABEL = {
    standard: "标准摇卦",
    instant: "一键成卦",
    single: "单爻速抽",
    manual: "手动设爻",
    direct: "卦象直查"
  };

  /* ------------------ DOM ------------------ */
  var $ = function (sel) { return document.querySelector(sel); };
  var elQuestion = $("#question");
  var elTimeChip = $("#cast-time-chip");
  var elModeSwitch = $("#mode-switch");
  var elModeHint = $("#mode-hint");
  var elCoins = $("#coins").querySelectorAll(".coin");
  var elReadout = $("#cast-readout");
  var elProgressText = $("#progress-text");
  var elProgressNext = $("#progress-next");
  var elProgressFill = $("#progress-fill");
  var elBtnCast = $("#btn-cast");
  var elBtnReset = $("#btn-reset");
  var elBtnRecast = $("#btn-recast");
  var elCastActions = $("#cast-actions");
  var elManualPanel = $("#manual-panel");
  var elManualGrid = $("#manual-grid");
  var elBtnManualCommit = $("#btn-manual-commit");
  var elBtnManualClear = $("#btn-manual-clear");
  var elDirectPanel = $("#direct-panel");
  var elDirectUpper = $("#direct-upper");
  var elDirectLower = $("#direct-lower");
  var elDirectPreview = $("#direct-preview");
  var elDirectMovingRow = $("#direct-moving-row");
  var elBtnDirectCommit = $("#btn-direct-commit");
  var elBtnDirectClear = $("#btn-direct-clear");
  var elLinesView = $("#lines-view");
  var elResultGrid = $("#result-grid");
  var elTextView = $("#text-view");
  var elBtnCopy = $("#btn-copy");
  var elBtnSave = $("#btn-save");
  var elHistory = $("#history-list");
  var elBtnClearHistory = $("#btn-clear-history");
  var elTrigramGrid = $("#trigram-grid");
  var elToast = $("#toast");

  /* ------------------ 工具 ------------------ */
  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  function formatTime(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  var toastTimer = null;
  function toast(msg, isError) {
    elToast.textContent = msg;
    elToast.className = "toast is-show" + (isError ? " is-error" : "");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      elToast.className = "toast";
    }, 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; });
    }
    return new Promise(function (resolve) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        resolve(ok);
      } catch (e) { resolve(false); }
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* 六爻完成度 */
  function isComplete() { return state.lines.length === 6; }

  function nextPosName() {
    var idx = state.lines.length;
    if (idx > 5) return "已满";
    return E.LINE_META[idx] + "爻";
  }

  /* ------------------ 渲染：铜钱 ------------------ */
  function renderCoins(coins) {
    elCoins.forEach(function (coin, i) {
      var face = coin.querySelector(".coin-face");
      var isHead = coins[i];
      coin.className = "coin" + (isHead ? " is-heads" : " is-tails");
      face.textContent = isHead ? "正" : "背";
    });
  }

  function resetCoins() {
    elCoins.forEach(function (coin) {
      coin.className = "coin";
      coin.querySelector(".coin-face").textContent = "";
    });
  }

  function spinCoins(ms) {
    return new Promise(function (resolve) {
      elCoins.forEach(function (coin, i) {
        coin.className = "coin";
        coin.querySelector(".coin-face").textContent = "";
        setTimeout(function () { coin.classList.add("is-flipping"); }, i * 60);
      });
      setTimeout(function () {
        elCoins.forEach(function (coin) { coin.classList.remove("is-flipping"); });
        resolve();
      }, ms || 760);
    });
  }

  /* ------------------ 渲染：六爻记录 ------------------ */
  function yaoBar(yang) {
    var seg = '<span class="yao-seg"></span>';
    if (yang) {
      return '<span class="yao-bar">' + seg + "</span>";
    }
    return '<span class="yao-bar is-yin">' + seg + seg + "</span>";
  }

  function renderLines(newIndex) {
    var html = "";
    for (var i = 5; i >= 0; i--) {
      var line = state.lines[i];
      var posName = E.LINE_META[i] + "爻";
      if (line) {
        var badgeCls = line.yang ? "is-yang" : "is-yin";
        var badge = line.typeName;
        var cls = "line-row is-set";
        if (line.changing) cls += " is-changing";
        if (newIndex === i) cls += " is-new";
        var coinsText = E.coinText(line)
          ? (E.coinText(line).split(" ").map(function (c) {
              return c === "正" ? '<span class="c-h">正</span>' : "背";
            }).join(" "))
          : "";
        html += '<div class="' + cls + '">' +
          '<span class="line-name">' + posName + "</span>" +
          '<span class="line-glyph">' + yaoBar(line.yang) + "</span>" +
          '<span class="line-badge ' + (line.changing ? "is-old" : badgeCls) + '">' +
            badge + (line.changing ? " " + line.mark : "") +
          "</span>" +
          (coinsText ? '<span class="line-coins">' + coinsText + "</span>" : "") +
          "</div>";
      } else {
        html += '<div class="line-row is-placeholder">' +
          '<span class="line-name">' + posName + "</span>" +
          '<span class="line-glyph"><span class="yao-bar" style="opacity:.35"><span class="yao-seg" style="background:rgba(140,170,200,.35);box-shadow:none"></span></span></span>' +
          '<span class="line-badge">未起</span>' +
          "</div>";
      }
    }
    elLinesView.innerHTML = html;
  }

  /* ------------------ 渲染：进度 ------------------ */
  function renderProgress() {
    var n = state.lines.length;
    elProgressText.textContent = "已完成 " + n + " / 6 爻";
    elProgressNext.textContent = "下一爻：" + nextPosName();
    elProgressFill.style.width = (n / 6 * 100) + "%";

    if (state.mode === "instant") {
      elBtnCast.querySelector(".btn-k").textContent = "一键成卦";
      elBtnCast.querySelector(".btn-sub").textContent = "（六爻同出）";
    } else if (state.mode === "single") {
      elBtnCast.querySelector(".btn-k").textContent = "速抽一爻";
      elBtnCast.querySelector(".btn-sub").textContent = "（第 " + Math.min(n + 1, 6) + " 爻）";
    } else {
      elBtnCast.querySelector(".btn-k").textContent = "摇卦";
      elBtnCast.querySelector(".btn-sub").textContent = "（第 " + Math.min(n + 1, 6) + " 爻）";
    }

    elBtnCast.disabled = isComplete();
    elBtnReset.disabled = state.lines.length === 0 && !state.result;
    elBtnRecast.disabled = state.lines.length === 0 && !state.result;
  }

  /* ------------------ 渲染：模式 ------------------ */
  function setMode(mode) {
    if (state.casting) return;
    state.mode = mode;
    Array.prototype.forEach.call(elModeSwitch.querySelectorAll(".mode-btn"), function (btn) {
      var on = btn.getAttribute("data-mode") === mode;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    elModeHint.textContent = MODE_HINT[mode];
    var manual = mode === "manual";
    var direct = mode === "direct";
    elManualPanel.hidden = !manual;
    elDirectPanel.hidden = !direct;
    elCastActions.hidden = manual || direct;
    if (manual) renderManualGrid();
    if (direct) renderDirectPanel();
    renderProgress();
  }

  /* ------------------ 渲染：手动设爻 ------------------ */
  function renderManualGrid() {
    var html = "";
    for (var i = 5; i >= 0; i--) {
      var yang = !!state.manualBits[i];
      var moving = state.manualMoving.indexOf(i) !== -1;
      html += '<div class="manual-row" data-pos="' + i + '">' +
        '<span class="m-name">' + E.LINE_META[i] + "爻</span>" +
        '<span class="seg m-yang">' +
          '<button type="button" data-val="1" class="' + (yang ? "is-on" : "") + '">阳 ▬</button>' +
          '<button type="button" data-val="0" class="' + (!yang ? "is-on is-yin" : "") + '">阴 ▬ ▬</button>' +
        "</span>" +
        '<label class="chk m-move ' + (moving ? "is-on" : "") + '">' +
          '<input type="checkbox" ' + (moving ? "checked" : "") + " /> 动爻" +
        "</label>" +
        "</div>";
    }
    elManualGrid.innerHTML = html;
  }

  /* ------------------ 渲染：卦象直查 ------------------ */
  var directSelectsReady = false;

  function fillDirectSelects() {
    if (directSelectsReady) return;
    directSelectsReady = true;
    var opts = window.TRIGRAMS.list.map(function (t) {
      return '<option value="' + t.name + '">' + t.symbol + " " + t.name + "（" + t.nature + "）</option>";
    }).join("");
    elDirectUpper.innerHTML = opts;
    elDirectLower.innerHTML = opts;
  }

  function trigramByName(name) {
    var list = window.TRIGRAMS.list;
    for (var i = 0; i < list.length; i++) { if (list[i].name === name) return list[i]; }
    return list[0];
  }

  /* 由所选上下卦还原自下而上的阴阳位数组 */
  function directBits() {
    var low = trigramByName(state.directLower).key.split("").map(Number);
    var up = trigramByName(state.directUpper).key.split("").map(Number);
    return low.concat(up);
  }

  function renderDirectPreview() {
    var bits = directBits();
    var res = E.resolveHexagram(bits);
    var h = res.hex;
    elDirectPreview.innerHTML = '<div class="hex-card dp-preview-card">' +
      '<div class="hex-card-head">' +
        '<span class="hex-kind">DIRECT · 手动定卦</span>' +
        (h ? '<span class="hex-no">第 ' + h.id + " 卦</span>" : "") +
        (h ? '<span class="hex-symbol">' + h.symbol + "</span>" : "") +
      "</div>" +
      '<div class="hex-card-body">' +
        hexGraph(bits, null, false) +
        '<div class="hex-meta">' +
          (h
            ? '<div class="hex-name">' + h.name + '</div><div class="hex-full">' + h.full + "</div>"
            : '<div class="hex-name">?</div><div class="hex-full">未匹配</div>') +
          '<div class="hex-trigrams">' +
            '<span class="trig-chip">上卦 <b>' + res.upper.symbol + " " + res.upper.name + "</b>（" + res.upper.nature + "）</span>" +
            '<span class="trig-chip">下卦 <b>' + res.lower.symbol + " " + res.lower.name + "</b>（" + res.lower.nature + "）</span>" +
          "</div>" +
        "</div>" +
      "</div>" +
    "</div>";
  }

  function renderDirectMoving() {
    var html = "";
    for (var i = 5; i >= 0; i--) {
      var on = state.directMoving.indexOf(i) !== -1;
      html += '<label class="chk ' + (on ? "is-on" : "") + '" data-pos="' + i + '">' +
        '<input type="checkbox" ' + (on ? "checked" : "") + " /> " + E.LINE_META[i] +
        "</label>";
    }
    elDirectMovingRow.innerHTML = html;
  }

  function renderDirectPanel() {
    fillDirectSelects();
    elDirectUpper.value = state.directUpper;
    elDirectLower.value = state.directLower;
    renderDirectPreview();
    renderDirectMoving();
  }

  /* ------------------ 结果计算与展示 ------------------ */
  function finishCast() {
    state.result = E.computeResult(state.lines);
    state.castTime = new Date();
    elTimeChip.textContent = "起卦时间：" + formatTime(state.castTime);
    renderResult();
    renderText();
    renderProgress();
    elReadout.innerHTML = '<span class="readout-line">六爻已成 · 本卦 <b>' +
      (state.result.ben.hex ? state.result.ben.hex.name : "?") + "</b>" +
      (state.result.hasChange
        ? " · 变卦 <b>" + (state.result.bian.hex ? state.result.bian.hex.name : "?") + "</b>"
        : " · 无动爻") + "</span>";
  }

  function hexGraph(bits, lines, showMark) {
    var html = "";
    for (var i = 5; i >= 0; i--) {
      var yang = bits[i] === 1;
      var changing = showMark && lines && lines[i] && lines[i].changing;
      var cls = "g-line" + (yang ? "" : " is-yin") + (changing ? " is-changing" : "");
      var mark = "";
      if (changing) {
        mark = '<span class="g-mark">' + (lines[i].yang ? "○" : "×") + "</span>";
      }
      var seg = '<span class="g-seg"></span>';
      var inner = yang ? seg : seg + seg;
      html += '<div class="' + cls + '">' + mark + inner + "</div>";
    }
    return '<div class="hex-graph">' + html + "</div>";
  }

  function trigChips(res) {
    return '<div class="hex-trigrams">' +
      '<span class="trig-chip">上卦 <b>' + res.upper.symbol + " " + res.upper.name + "</b>（" + res.upper.nature + "）</span>" +
      '<span class="trig-chip">下卦 <b>' + res.lower.symbol + " " + res.lower.name + "</b>（" + res.lower.nature + "）</span>" +
      "</div>";
  }

  function hexCard(kind, res, lines, showMark) {
    if (!res.hex) return "";
    var h = res.hex;
    var movingText = "";
    if (showMark) {
      if (state.result.moving.length) {
        movingText = '<div class="hex-moving">动爻：<b>' +
          state.result.moving.map(function (i) {
            return E.LINE_META[i] + "爻"; }).join("、") + "</b>（" +
          state.result.moving.map(function (i) {
            return state.lines[i].typeName; }).join("、") + "）</div>";
      } else {
        movingText = '<div class="hex-moving">无动爻，卦象不变。</div>';
      }
    }
    return '<div class="hex-card ' + (kind === "变卦" ? "is-changed" : "") + '">' +
      '<div class="hex-card-head">' +
        '<span class="hex-kind">' + (kind === "变卦" ? "CHANGED · 变卦" : "ORIGINAL · 本卦") + "</span>" +
        '<span class="hex-no">第 ' + h.id + " 卦</span>" +
        '<span class="hex-symbol">' + h.symbol + "</span>" +
      "</div>" +
      '<div class="hex-card-body">' +
        hexGraph(res.benBits || bitsOf(res), lines, showMark) +
        '<div class="hex-meta">' +
          '<div class="hex-name">' + h.name + "</div>" +
          '<div class="hex-full">' + h.full + "</div>" +
          trigChips(res) +
          movingText +
        "</div>" +
      "</div>" +
      "</div>";
  }

  /* 从上下卦还原阴阳位（当无 lines 时的兜底） */
  function bitsOf(res) {
    var low = res.lowerBits.split("").map(Number);
    var up = res.upperBits.split("").map(Number);
    return low.concat(up);
  }

  function renderResult() {
    if (!state.result) {
      elResultGrid.innerHTML =
        '<div class="result-empty">尚未起卦。完成六爻后，此处将展示本卦与变卦。</div>';
      return;
    }
    var r = state.result;
    var html = hexCard("本卦", {
      hex: r.ben.hex, upper: r.ben.upper, lower: r.ben.lower,
      lowerBits: r.ben.lowerBits, upperBits: r.ben.upperBits, benBits: r.benBits
    }, state.lines, true);

    if (r.hasChange && r.bian.hex) {
      html += hexCard("变卦", {
        hex: r.bian.hex, upper: r.bian.upper, lower: r.bian.lower,
        lowerBits: r.bian.lowerBits, upperBits: r.bian.upperBits, benBits: r.bianBits
      }, null, false);
    } else if (r.hasChange && !r.bian.hex) {
      /* 理论上不会发生，保底提示 */
      html += '<div class="result-empty">变卦解析失败，请重试。</div>';
    }
    elResultGrid.innerHTML = html;
  }

  /* ------------------ 渲染：卦辞释义 ------------------ */
  function renderText() {
    if (!state.result || !state.result.ben.hex) {
      elTextView.innerHTML =
        '<p class="text-empty">起卦完成后，此处展示本卦卦辞与各爻爻辞的原文及参考释义。</p>';
      elBtnCopy.disabled = true;
      elBtnSave.disabled = true;
      return;
    }
    elBtnCopy.disabled = false;
    elBtnSave.disabled = false;

    var r = state.result;
    var h = r.ben.hex;
    var html = "";

    html += '<div class="text-block">' +
      '<div class="text-block-head"><span class="tb-tag">本卦卦辞</span>' +
      '<span class="tb-title">' + h.full + " · 第 " + h.id + " 卦</span></div>" +
      '<div class="text-block-body">' +
        '<div class="origin-text">' + escapeHtml(h.guaText) + "</div>" +
        '<div class="plain-text">' + escapeHtml(h.guaExplain) + "</div>" +
      "</div></div>";

    var yaoHtml = '<div class="text-block">' +
      '<div class="text-block-head"><span class="tb-tag">本卦爻辞</span>' +
      '<span class="tb-title">六爻原文与释义</span></div>' +
      '<div class="yao-list">';
    for (var i = 0; i < 6; i++) {
      var y = h.yao[i];
      var line = state.lines[i];
      var moving = line && line.changing;
      yaoHtml += '<div class="yao-item ' + (moving ? "is-moving" : "") + '">' +
        '<div class="yao-item-head">' +
          '<span class="yao-pos">' + (i + 1) + " · " + E.LINE_META[i] + "爻</span>" +
          (moving ? '<span class="yao-tag is-old">动爻 ' + line.typeName + " " + line.mark + "</span>"
                  : '<span class="yao-tag">' + (line ? line.typeName : "") + "</span>") +
        "</div>" +
        '<div class="yao-origin">' + escapeHtml(y.text) + "</div>" +
        '<div class="yao-plain">' + escapeHtml(y.explain) + "</div>" +
        "</div>";
    }
    yaoHtml += "</div></div>";
    html += yaoHtml;

    if (r.hasChange && r.bian.hex) {
      var bh = r.bian.hex;
      html += '<div class="text-block">' +
        '<div class="text-block-head"><span class="tb-tag">变卦卦辞</span>' +
        '<span class="tb-title">' + bh.full + " · 第 " + bh.id + " 卦</span></div>" +
        '<div class="text-block-body">' +
          '<div class="origin-text">' + escapeHtml(bh.guaText) + "</div>" +
          '<div class="plain-text">' + escapeHtml(bh.guaExplain) + "</div>" +
        "</div></div>";
    }

    if (r.moving.length >= 2) {
      html += '<div class="school-note"><b>多动爻提示：</b>本卦有 ' + r.moving.length +
        " 个动爻。传统不同流派对多动爻的取用（如以本卦不动之爻、以变卦为主、按动爻数量取中爻或上爻等）说法不一，本应用<b>不作唯一化解读</b>，仅完整呈现本卦、变卦与全部爻辞，供你参照各派体例自行体会。</div>";
    }

    html += '<div class="school-note">以上原文依通行本《周易》收录，释义为面向现代读者的通俗转述，仅供中国传统文化学习参考，<b>不构成任何决策指引</b>。</div>';

    elTextView.innerHTML = html;
  }

  /* ------------------ 复制 / 保存 ------------------ */
  function buildShareText() {
    var r = state.result;
    if (!r || !r.ben.hex) return "";
    var lines = [];
    lines.push("【赛博铜钱起卦】");
    lines.push("起卦时间：" + (state.castTime ? formatTime(state.castTime) : "--"));
    lines.push("起卦模式：" + MODE_LABEL[state.mode]);
    var q = (elQuestion.value || "").trim();
    if (q) lines.push("所问之事：" + q);
    lines.push("");
    lines.push("六爻（自上而下）：");
    for (var i = 5; i >= 0; i--) {
      var l = state.lines[i];
      var coins = E.coinText(l);
      lines.push("  " + E.LINE_META[i] + "爻　" + (l.yang ? "▬▬▬▬▬（阳）" : "▬▬ ▬▬（阴）") +
        "　" + l.typeName + (l.changing ? " 动" + l.mark : "") + (coins ? "　[" + coins + "]" : ""));
    }
    lines.push("");
    lines.push("本卦：" + r.ben.hex.full + "（第 " + r.ben.hex.id + " 卦）");
    if (r.hasChange && r.bian.hex) {
      lines.push("变卦：" + r.bian.hex.full + "（第 " + r.bian.hex.id + " 卦）");
      lines.push("动爻：" + r.moving.map(function (i) { return E.LINE_META[i] + "爻"; }).join("、"));
    } else {
      lines.push("动爻：无");
    }
    lines.push("");
    lines.push("本卦卦辞：" + r.ben.hex.guaText);
    lines.push("参考释义：" + r.ben.hex.guaExplain);
    if (r.hasChange && r.bian.hex) {
      lines.push("变卦卦辞：" + r.bian.hex.guaText);
      lines.push("变卦释义：" + r.bian.hex.guaExplain);
    }
    lines.push("");
    lines.push("（传统文化学习参考，不构成任何决策指引）");
    return lines.join("\n");
  }

  function doCopy() {
    var text = buildShareText();
    if (!text) { toast("尚未起卦", true); return; }
    copyText(text).then(function (ok) {
      toast(ok ? "卦象结果已复制" : "复制失败，请手动选择文本", !ok);
    });
  }

  /* ------------------ 本地记录 ------------------ */
  function loadHistory() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function saveHistory(list) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(list));
      return true;
    } catch (e) { return false; }
  }

  function toRecord() {
    var r = state.result;
    return {
      id: "r" + Date.now() + Math.floor(Math.random() * 1000),
      time: formatTime(state.castTime || new Date()),
      question: (elQuestion.value || "").trim(),
      mode: state.mode,
      modeLabel: MODE_LABEL[state.mode],
      lines: state.lines.map(function (l) {
        return { yang: l.yang, changing: l.changing, typeName: l.typeName, mark: l.mark, coins: l.coins };
      }),
      benId: r.ben.hex.id,
      benName: r.ben.hex.full,
      bianId: r.bian.hex ? r.bian.hex.id : null,
      bianName: r.bian.hex ? r.bian.hex.full : null,
      moving: r.moving
    };
  }

  function doSave() {
    if (!state.result || !state.result.ben.hex) { toast("尚未起卦", true); return; }
    var list = loadHistory();
    list.unshift(toRecord());
    if (list.length > 100) list = list.slice(0, 100);
    if (saveHistory(list)) {
      toast("已保存到本地记录");
      renderHistory();
    } else {
      toast("保存失败（浏览器存储不可用）", true);
    }
  }

  function renderHistory() {
    var list = loadHistory();
    if (!list.length) {
      elHistory.innerHTML = '<p class="history-empty">暂无记录。起卦后点击「保存到本地记录」即可留存。</p>';
      return;
    }
    elHistory.innerHTML = list.map(function (item) {
      return '<div class="history-item" data-id="' + item.id + '">' +
        '<div class="history-head">' +
          '<span class="history-hex"><b>' + item.benName + "</b>" +
            (item.bianName ? " → <b>" + item.bianName + "</b>" : "") + "</span>" +
          '<span class="history-time">' + item.time + "</span>" +
        "</div>" +
        (item.question ? '<div class="history-q">问：' + escapeHtml(item.question) + "</div>" : "") +
        '<div class="history-q">' + item.modeLabel +
          "　动爻：" + (item.moving && item.moving.length
            ? item.moving.map(function (i) { return E.LINE_META[i] + "爻"; }).join("、")
            : "无") + "</div>" +
        '<div class="history-foot">' +
          '<button type="button" class="mini-btn" data-act="load">载入</button>' +
          '<button type="button" class="mini-btn" data-act="copy">复制</button>' +
          '<button type="button" class="mini-btn is-danger" data-act="del">删除</button>' +
        "</div>" +
        "</div>";
    }).join("");
  }

  function loadRecord(id) {
    var list = loadHistory();
    var item = null;
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { item = list[i]; break; } }
    if (!item) return;
    state.lines = item.lines.map(function (l) {
      return {
        coins: l.coins || null,
        yang: l.yang,
        changing: l.changing,
        typeName: l.typeName,
        mark: l.mark,
        type: l.changing ? (l.yang ? "old_yang" : "old_yin") : (l.yang ? "young_yang" : "young_yin")
      };
    });
    state.mode = item.mode || "standard";
    /* 直查模式下，把面板选择同步到所载入的卦象 */
    if (state.mode === "direct") {
      var lb = state.lines.slice(0, 3).map(function (l) { return l.yang ? 1 : 0; }).join("");
      var ub = state.lines.slice(3, 6).map(function (l) { return l.yang ? 1 : 0; }).join("");
      var lt = window.TRIGRAMS.get(lb), ut = window.TRIGRAMS.get(ub);
      if (lt) state.directLower = lt.name;
      if (ut) state.directUpper = ut.name;
      state.directMoving = state.lines.map(function (l, i) { return l.changing ? i : -1; })
        .filter(function (i) { return i >= 0; });
    }
    elQuestion.value = item.question || "";
    setMode(state.mode);
    renderLines();
    finishCast();
    toast("已载入该条记录");
    document.getElementById("panel-result").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function copyRecord(id) {
    var list = loadHistory();
    var item = null;
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { item = list[i]; break; } }
    if (!item) return;
    var lines = ["【赛博铜钱起卦】", "起卦时间：" + item.time, "起卦模式：" + item.modeLabel];
    if (item.question) lines.push("所问之事：" + item.question);
    lines.push("", "本卦：" + item.benName + (item.bianName ? "　变卦：" + item.bianName : ""),
      "动爻：" + (item.moving && item.moving.length
        ? item.moving.map(function (k) { return E.LINE_META[k] + "爻"; }).join("、") : "无"),
      "", "（传统文化学习参考，不构成任何决策指引）");
    copyText(lines.join("\n")).then(function (ok) {
      toast(ok ? "已复制该条记录" : "复制失败", !ok);
    });
  }

  function delRecord(id) {
    var list = loadHistory().filter(function (x) { return x.id !== id; });
    saveHistory(list);
    renderHistory();
    toast("已删除该条记录");
  }

  /* ------------------ 起卦动作 ------------------ */
  function lock(on) {
    state.casting = on;
    elBtnCast.disabled = on || isComplete();
    elBtnReset.disabled = on;
    elBtnRecast.disabled = on;
    Array.prototype.forEach.call(elModeSwitch.querySelectorAll(".mode-btn"), function (b) {
      b.disabled = on;
    });
  }

  /* 单次摇卦（标准 / 单爻速抽） */
  function castOnce(fast) {
    if (state.casting || isComplete()) return;
    lock(true);
    var line = E.castLine();
    var spinMs = fast ? 260 : 760;

    spinCoins(spinMs).then(function () {
      renderCoins(line.coins);
      return new Promise(function (r) { setTimeout(r, fast ? 120 : 300); });
    }).then(function () {
      state.lines.push(line);
      renderLines(state.lines.length - 1);
      var isOld = line.changing;
      elReadout.innerHTML = '<span class="readout-line">' +
        E.coinText(line).split(" ").map(function (c) {
          return "<i>" + c + "</i>"; }).join("　") +
        "　<b>" + line.typeName + "</b>" +
        (isOld ? '　<span class="r-old">动爻 ' + line.mark + "</span>" : "") +
        "　→ " + E.LINE_META[state.lines.length - 1] + "爻</span>";
      renderProgress();
      if (isComplete()) finishCast();
      lock(false);
    });
  }

  /* 一键成卦 */
  function castInstant() {
    if (state.casting || state.lines.length) return;
    lock(true);
    var seq = [];
    for (var i = 0; i < 6; i++) seq.push(E.castLine());
    state.lines = [];

    var i = 0;
    function step() {
      if (i >= 6) {
        finishCast();
        lock(false);
        return;
      }
      var line = seq[i];
      spinCoins(220).then(function () {
        renderCoins(line.coins);
        return new Promise(function (r) { setTimeout(r, 110); });
      }).then(function () {
        state.lines.push(line);
        renderLines(state.lines.length - 1);
        elReadout.innerHTML = '<span class="readout-line">' +
          E.coinText(line).split(" ").map(function (c) {
            return "<i>" + c + "</i>"; }).join("　") +
          "　<b>" + line.typeName + "</b>" +
          (line.changing ? '　<span class="r-old">动爻 ' + line.mark + "</span>" : "") +
          "　→ " + E.LINE_META[state.lines.length - 1] + "爻</span>";
        renderProgress();
        i++;
        step();
      });
    }
    step();
  }

  function commitManual() {
    var bits = state.manualBits.slice();
    var moving = state.manualMoving.slice();
    state.lines = E.linesFromBits(bits, moving);
    renderLines();
    finishCast();
    toast("已按手动设定成卦");
  }

  function commitDirect() {
    var bits = directBits();
    var moving = state.directMoving.slice();
    state.lines = E.linesFromBits(bits, moving);
    renderLines();
    finishCast();
    var name = state.result && state.result.ben.hex ? state.result.ben.hex.full : "所选卦象";
    toast("已按「" + name + "」成卦");
  }

  /* 清空当前卦（保留问事） */
  function resetCast(keepQuestion) {
    state.lines = [];
    state.result = null;
    state.castTime = null;
    elReadout.innerHTML = '<span class="readout-line">等待起卦</span>';
    elTimeChip.textContent = "起卦时间：--";
    resetCoins();
    renderLines();
    renderResult();
    renderText();
    renderProgress();
    if (!keepQuestion) elQuestion.value = "";
    state.manualBits = [1, 1, 1, 1, 1, 1];
    state.manualMoving = [];
    if (state.mode === "manual") renderManualGrid();
  }

  /* ------------------ 事件绑定 ------------------ */
  elModeSwitch.addEventListener("click", function (ev) {
    var btn = ev.target.closest(".mode-btn");
    if (!btn || state.casting) return;
    var mode = btn.getAttribute("data-mode");
    if (mode === state.mode) return;
    /* 切换模式时清空当前未完成的卦，避免混用 */
    if (state.lines.length && !isComplete()) {
      state.lines = [];
      state.result = null;
      resetCoins();
      renderLines();
      renderResult();
      renderText();
    }
    setMode(mode);
  });

  elBtnCast.addEventListener("click", function () {
    if (state.mode === "instant") castInstant();
    else if (state.mode === "single") castOnce(true);
    else castOnce(false);
  });

  elBtnReset.addEventListener("click", function () {
    if (state.casting) return;
    resetCast(true);
    toast("已重置当前卦象");
  });

  elBtnRecast.addEventListener("click", function () {
    if (state.casting) return;
    resetCast(false);
    elQuestion.focus();
    toast("已清空，可重新起卦");
  });

  /* 手动设爻交互 */
  elManualGrid.addEventListener("click", function (ev) {
    var row = ev.target.closest(".manual-row");
    if (!row) return;
    var pos = parseInt(row.getAttribute("data-pos"), 10);
    var yangBtn = ev.target.closest(".m-yang button");
    if (yangBtn) {
      state.manualBits[pos] = parseInt(yangBtn.getAttribute("data-val"), 10);
      renderManualGrid();
    }
    /* 动爻勾选统一交由下方 change 事件处理 */
  });
  elManualGrid.addEventListener("change", function (ev) {
    if (ev.target.matches('input[type="checkbox"]')) {
      var row = ev.target.closest(".manual-row");
      var pos = parseInt(row.getAttribute("data-pos"), 10);
      var idx = state.manualMoving.indexOf(pos);
      if (ev.target.checked && idx === -1) state.manualMoving.push(pos);
      if (!ev.target.checked && idx !== -1) state.manualMoving.splice(idx, 1);
      renderManualGrid();
    }
  });
  elBtnManualCommit.addEventListener("click", commitManual);
  elBtnManualClear.addEventListener("click", function () {
    state.manualBits = [1, 1, 1, 1, 1, 1];
    state.manualMoving = [];
    renderManualGrid();
  });

  /* 卦象直查交互 */
  elDirectUpper.addEventListener("change", function () {
    state.directUpper = elDirectUpper.value;
    renderDirectPreview();
  });
  elDirectLower.addEventListener("change", function () {
    state.directLower = elDirectLower.value;
    renderDirectPreview();
  });
  elDirectMovingRow.addEventListener("change", function (ev) {
    if (!ev.target.matches('input[type="checkbox"]')) return;
    var box = ev.target.closest(".chk");
    var pos = parseInt(box.getAttribute("data-pos"), 10);
    var idx = state.directMoving.indexOf(pos);
    if (ev.target.checked && idx === -1) state.directMoving.push(pos);
    if (!ev.target.checked && idx !== -1) state.directMoving.splice(idx, 1);
    renderDirectMoving();
  });
  elBtnDirectCommit.addEventListener("click", commitDirect);
  elBtnDirectClear.addEventListener("click", function () {
    state.directUpper = "乾";
    state.directLower = "乾";
    state.directMoving = [];
    renderDirectPanel();
  });

  elBtnCopy.addEventListener("click", doCopy);
  elBtnSave.addEventListener("click", doSave);

  elHistory.addEventListener("click", function (ev) {
    var btn = ev.target.closest(".mini-btn");
    if (!btn) return;
    var item = ev.target.closest(".history-item");
    var id = item.getAttribute("data-id");
    var act = btn.getAttribute("data-act");
    if (act === "load") loadRecord(id);
    else if (act === "copy") copyRecord(id);
    else if (act === "del") delRecord(id);
  });

  elBtnClearHistory.addEventListener("click", function () {
    if (!loadHistory().length) { toast("暂无记录"); return; }
    if (window.confirm("确定要清空全部本地记录吗？此操作不可恢复。")) {
      saveHistory([]);
      renderHistory();
      toast("已清空全部记录");
    }
  });

  /* 顶部导航平滑滚动 */
  document.querySelectorAll(".nav-btn[data-scroll]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var target = document.querySelector(btn.getAttribute("data-scroll"));
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  elQuestion.addEventListener("input", function () {
    /* 占位：问事内容随复制/保存一并输出，无需实时计算 */
  });

  /* ------------------ 初始化 ------------------ */
  function renderTrigramGrid() {
    elTrigramGrid.innerHTML = window.TRIGRAMS.list.map(function (t) {
      return '<div class="trigram-cell">' +
        '<span class="t-sym">' + t.symbol + "</span>" +
        '<span class="t-name">' + t.name + "</span>" +
        '<span class="t-nature">' + t.nature + "</span>" +
        "</div>";
    }).join("");
  }

  function init() {
    renderTrigramGrid();
    elTimeChip.textContent = "起卦时间：--";
    setMode("standard");
    renderLines();
    renderResult();
    renderText();
    renderProgress();
    renderHistory();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
