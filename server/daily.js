import { sets } from "./facts.js";
const dailySets = {
  7: [
    "最多本塁打",
    "首位打者",
    "最多安打",
    "最多盗塁",
    "最多打点",
    "最多勝利",
    "最優秀防御率",
    "最優秀選手",
    "最多奪三振",
    "最優秀新人",
  ].map((category) => ({ category })),
  8: Object.keys(sets)
    .filter((k) => k.startsWith("roster"))
    .map((k) => ({ category: k.slice(6) })),
  9: Object.keys(sets)
    .filter(
      (k) =>
        k.includes("ベストナイン") ||
        k.includes("ゴールデングラブ") ||
        k.endsWith("交流戦表彰") ||
        k.endsWith("オールスターファン投票"),
    )
    .map((k) => ({ year: +k.slice(0, 4), category: k.slice(4) })),
  10: Object.keys(sets)
    .filter((k) => /^(単年|通算)/.test(k) && sets[k].length >= 5)
    .map((k) => ({ metric: k.slice(0, 2), category: k.slice(2), count: 5 })),
  11: Array.from({ length: 19 }, (_, i) => ({ year: 2008 + i })),
  12: Object.keys(sets)
    .filter((k) => /^(WBC|五輪|プレミア12|アジアプロ野球)\d{4}$/.test(k))
    .map((category) => ({ category })),
  13: [
    { threshold: 500 },
    { category: "サイクル安打" },
    { metric: "単年", threshold: 55 },
    { category: "安打", threshold: 2500 },
    { category: "勝利", threshold: 300 },
    { category: "登板", threshold: 1000 },
  ],
  14: Array.from({ length: 27 }, (_, i) => ({ year: 2000 + i })),
};
export function dailyConfig(id, day) {
  const pool = dailySets[id];
  return {
    mode: "デイリー",
    ...pool?.[Math.floor(Date.parse(day) / 86400000) % pool.length],
  };
}
