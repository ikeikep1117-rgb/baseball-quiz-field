import fs from "node:fs";
import { wiki } from "./wiki.js";
import { compact, table } from "./table.js";
import representatives from "../data/records.json" with { type: "json" };
import audit from "../.local/audit.json" with { type: "json" };
const sources = {};
const t = "日本プロ野球の監督の勝利数一覧";
const $ = await wiki(t);
sources[t] =
  $("html").attr("about")?.split("/").pop() ||
  $('a[href*="oldid="]')
    .first()
    .attr("href")
    ?.match(/oldid=(\d+)/)?.[1] ||
  null;
const managerWins = table($, $("table.wikitable").eq(1))
  .slice(1)
  .map((r) => ({
    rank: +r[0].v,
    name: r[1].v.replace(/\*/g, ""),
    ref: r[1].ref,
    value: r[3].v + "勝",
    wins: +r[3].v,
  }));
if (
  managerWins.length !== 163 ||
  managerWins.some(
    (r, i) =>
      !r.name ||
      r.wins < 100 ||
      r.wins > managerWins[i - 1]?.wins ||
      r.rank !== 1 + managerWins.findIndex((m) => m.wins === r.wins),
  )
)
  throw Error("監督通算勝利順位の照合が必要です");
const samurai = [];
const events = {
  五輪2004: "中畑清",
  WBC2006: "王貞治",
  五輪2008: "星野仙一",
  WBC2009: "原辰徳",
  WBC2013: "山本浩二",
  プレミア122015: "小久保裕紀",
  WBC2017: "小久保裕紀",
  プレミア122019: "稲葉篤紀",
  五輪2020: "稲葉篤紀",
  アジアプロ野球2023: "井端弘和",
  WBC2023: "栗山英樹",
  プレミア122024: "井端弘和",
  WBC2026: "井端弘和",
};
for (const [key, name] of Object.entries(events)) {
  const y = +key.slice(-4),
    team = key.slice(0, -4);
  const page = Object.keys(representatives.sources).find(
    (k) =>
      k.startsWith(String(y)) &&
      k.includes("日本代表") &&
      k.includes(
        {
          WBC: "クラシック",
          五輪: "オリンピック",
          プレミア12: "プレミア",
          アジアプロ野球: "アジア",
        }[team],
      ),
  );
  const $ = await wiki(page);
  if (
    !representatives.output[key] ||
    !$("tr").filter((_, e) => {
      const v = compact($(e).text());
      return v.startsWith("監督") && v.includes(name);
    }).length
  )
    throw Error(key);
  samurai.push({
    y,
    team,
    name,
    ref: name,
    page,
    value: y === 2004 ? "本大会で指揮" : y === 2020 ? "2021年開催" : "",
  });
}
const changes = [];
for (const [y, team, name, value = "代行"] of [
  [2002, "横浜", "黒江透修"],
  [2003, "中日", "佐々木恭介"],
  [2003, "オリックス", "レオン・リー", "途中就任"],
  [2006, "ソフトバンク", "森脇浩司"],
  [2008, "オリックス", "大石大二郎", "代行後に就任"],
  [2009, "横浜", "田代富雄"],
  [2010, "ヤクルト", "小川淳司"],
  [2012, "オリックス", "森脇浩司"],
  [2014, "西武", "田辺徳雄"],
  [2014, "楽天", "佐藤義則"],
  [2014, "楽天", "大久保博元"],
  [2015, "オリックス", "福良淳一"],
  [2016, "中日", "森繁和"],
  [2020, "オリックス", "中嶋聡"],
  [2024, "西武", "渡辺久信"],
  [2026, "巨人", "橋上秀樹"],
  [2026, "楽天", "塩川達也"],
  [2026, "楽天", "吉井理人", "途中就任"],
]) {
  const { page } = audit.find((m) => m.team === team && m.year === y);
  const $ = await wiki(page);
  sources[page] =
    $("html").attr("about")?.split("/").pop() ||
    $('a[href*="oldid="]')
      .first()
      .attr("href")
      ?.match(/oldid=(\d+)/)?.[1] ||
    null;
  if (
    !compact($(".mw-parser-output").text()).replace(/邊/g, "辺").includes(name)
  )
    throw Error(page + name);
  changes.push({ y, team, name, ref: name, page, value });
}
console.log(managerWins.length, samurai.length, changes.length);
fs.writeFileSync(
  "data/coaches.json",
  JSON.stringify({ output: { managerWins, samurai, changes }, sources }),
);
