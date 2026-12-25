/*
 * 铜钱起卦核心引擎（assets/js/engine.js）
 * 纯前端计算：三枚铜钱取象 → 六爻成卦 → 本卦 / 变卦 / 动爻判定。
 */
window.DivinationEngine = (function () {
  "use strict";

  var LINE_META = ["初", "二", "三", "四", "五", "上"];

  /* 每爻（三枚铜钱）的正背组合对应关系
   * 约定：正面（阳面）记 1，背面记 0。
   * 3 正 → 老阳（动）；2 正 → 少阳；1 正 → 少阴；0 正 → 老阴（动）。
   */
  var TYPES = {
    old_yang:  { key: "old_yang",  name: "老阳", yang: true,  changing: true,  mark: "○" },
    young_yang:{ key: "young_yang",name: "少阳", yang: true,  changing: false, mark: "" },
    young_yin: { key: "young_yin", name: "少阴", yang: false, changing: false, mark: "" },
    old_yin:   { key: "old_yin",   name: "老阴", yang: false, changing: true,  mark: "×" }
  };

  function typeByHeads(heads) {
    if (heads === 3) return TYPES.old_yang;
    if (heads === 2) return TYPES.young_yang;
    if (heads === 1) return TYPES.young_yin;
    return TYPES.old_yin;
  }

  /* 抛出一次三枚铜钱，生成一爻 */
  function castLine() {
    var coins = [Math.random() < 0.5, Math.random() < 0.5, Math.random() < 0.5];
    var heads = coins.filter(Boolean).length;
    var t = typeByHeads(heads);
    return {
      coins: coins,          // true = 正面（阳面）
      heads: heads,          // 正面枚数
      type: t.key,
      typeName: t.name,
      yang: t.yang,
      changing: t.changing,
      mark: t.mark
    };
  }

  /* 由六爻的阴阳位（自下而上，1 阳 0 阴）反查重卦 */
  var index = null;
  function buildIndex() {
    if (index) return index;
    index = {};
    (window.HEXAGRAMS || []).forEach(function (h) {
      index[h.lower + "-" + h.upper] = h;
    });
    return index;
  }

  function trigramOf(bits) {
    return window.TRIGRAMS.get(bits);
  }

  /* 阴阳位数组 → 卦对象（含上下卦归属） */
  function resolveHexagram(yangBits) {
    var lowerBits = yangBits.slice(0, 3).join("");
    var upperBits = yangBits.slice(3, 6).join("");
    var lower = trigramOf(lowerBits);
    var upper = trigramOf(upperBits);
    var hex = buildIndex()[lower.name + "-" + upper.name] || null;
    return { hex: hex, lower: lower, upper: upper, lowerBits: lowerBits, upperBits: upperBits };
  }

  /* 爻位名称：初九 / 六二 / 上六 ... */
  function yaoLabel(pos, yang) {
    var num = yang ? "九" : "六";
    if (pos === 0) return "初" + num;
    if (pos === 5) return "上" + num;
    return num + LINE_META[pos];
  }

  /* 从六爻数据计算完整卦象结果
   * lines: [{ yang, changing, ... }] 自下而上，长度 6
   */
  function computeResult(lines) {
    var benBits = lines.map(function (l) { return l.yang ? 1 : 0; });
    var bianBits = lines.map(function (l) {
      return l.changing ? (l.yang ? 0 : 1) : (l.yang ? 1 : 0);
    });

    var ben = resolveHexagram(benBits);
    var bian = resolveHexagram(bianBits);

    var moving = [];
    lines.forEach(function (l, i) {
      if (l.changing) moving.push(i);
    });

    return {
      lines: lines.slice(),
      benBits: benBits,
      bianBits: bianBits,
      ben: ben,
      bian: bian,
      moving: moving,
      hasChange: moving.length > 0
    };
  }

  /* 依阳阴位数组直接构造六爻（供手动设爻使用） */
  function linesFromBits(yangBits, movingSet) {
    return yangBits.map(function (bit, i) {
      var yang = !!bit;
      var changing = !!(movingSet && movingSet.indexOf(i) !== -1);
      var t = yang
        ? (changing ? TYPES.old_yang : TYPES.young_yang)
        : (changing ? TYPES.old_yin : TYPES.young_yin);
      return {
        coins: null,
        heads: yang ? (changing ? 3 : 2) : (changing ? 0 : 1),
        type: t.key,
        typeName: t.name,
        yang: yang,
        changing: changing,
        mark: t.mark
      };
    });
  }

  /* 铜钱正背的文字描述，例：正 正 背 */
  function coinText(line) {
    if (!line.coins) return "";
    return line.coins.map(function (c) { return c ? "正" : "背"; }).join(" ");
  }

  return {
    LINE_META: LINE_META,
    TYPES: TYPES,
    castLine: castLine,
    resolveHexagram: resolveHexagram,
    yaoLabel: yaoLabel,
    computeResult: computeResult,
    linesFromBits: linesFromBits,
    coinText: coinText
  };
})();
