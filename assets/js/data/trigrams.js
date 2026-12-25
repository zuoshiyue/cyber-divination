/*
 * 八卦数据（assets/js/data/trigrams.js）
 * 说明：lines 为三爻自下而上（初→二→三）的阴阳序列，1 表示阳爻，0 表示阴爻。
 * key 即 lines 拼接成的字符串，供引擎按三爻反查八卦。
 */
window.TRIGRAMS = (function () {
  "use strict";

  var list = [
    { key: "111", name: "乾", symbol: "☰", nature: "天", quality: "健", dir: "西北", element: "金" },
    { key: "110", name: "兑", symbol: "☱", nature: "泽", quality: "悦", dir: "西",   element: "金" },
    { key: "101", name: "离", symbol: "☲", nature: "火", quality: "丽", dir: "南",   element: "火" },
    { key: "100", name: "震", symbol: "☳", nature: "雷", quality: "动", dir: "东",   element: "木" },
    { key: "011", name: "巽", symbol: "☴", nature: "风", quality: "入", dir: "东南", element: "木" },
    { key: "010", name: "坎", symbol: "☵", nature: "水", quality: "陷", dir: "北",   element: "水" },
    { key: "001", name: "艮", symbol: "☶", nature: "山", quality: "止", dir: "东北", element: "土" },
    { key: "000", name: "坤", symbol: "☷", nature: "地", quality: "顺", dir: "西南", element: "土" }
  ];

  var byKey = {};
  list.forEach(function (t) { byKey[t.key] = t; });

  return {
    list: list,
    byKey: byKey,
    get: function (key) { return byKey[key] || null; }
  };
})();
