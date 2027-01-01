import fs from "node:fs";
import { wiki } from "./wiki.js";
import { table, compact } from "./table.js";
const output = {},
  sources = {},
  set = (key, a) => {
    if (!a.length || a.some((v) => !v.name)) throw Error(key);
    output[key] = a;
  };
const titles = fs.readdirSync(".local/cache");
async function source(t) {
  const $ = await wiki(t);
  sources[t] =
    $('a[href*="oldid="]')
      .first()
      .attr("href")
      ?.match(/oldid=(\d+)/)?.[1] || t;
  $('span[style*="display:none"],span[style*="display: none"],sup').remove();
  return $;
}
for (const t of titles.filter((t) => t.includes("年度新人選手選択会議"))) {
  const $ = await source(t),
    y = +t.slice(0, 4),
    picks = [];
  const top = table($, $(".wikitable").first());
  const bids = top
    .filter((r) => /^1(巡目|位)/.test(r[0]?.v))
    .map((r) => r.slice(1).map((c) => c.v));
  $(".wikitable")
    .slice(1)
    .each((_, el) => {
      const team = $(el)
        .prevAll(".mw-heading")
        .first()
        .text()
        .split("[")[0]
        .trim();
      let round = "";
      for (const e of $(el).find("tr")) {
        const c = $(e)
          .children()
          .toArray()
          .map((x) => compact($(x).text()));
        if (c.join("").includes("育成")) break;
        if (c.join("").includes("高校生ドラフト")) round = "高校生";
        if (c.join("").includes("大学生・社会人")) round = "大学・社会人";
        if (
          !/^1(巡目|位)$/.test(c[0]) ||
          c.length < 4 ||
          c[1].includes("選択権")
        )
          continue;
        const ref = $(e).children().eq(1).find("a").first().attr("title"),
          name = c[1];
        const count = bids.map((a) => a.filter((n) => n === name).length);
        picks.push({
          name,
          ref,
          team,
          y,
          pos: c[2],
          value: round,
          status: c[4],
          bids: Math.max(0, ...count),
        });
        if (y < 2005 || y > 2007) break;
      }
    });
  if (
    picks.every((a) => a.team && a.name) &&
    picks.length > 0 &&
    (y < 2008 || picks.length === 12)
  )
    set("draft" + y, picks);
}
for (const t of titles.filter((t) => t.endsWith("日本代表"))) {
  const $ = await source(t),
    y = +t.slice(0, 4);
  let tbl = $("table.wikitable")
    .filter(
      (i, e) => $(e).text().includes("監督") && $(e).text().includes("投手"),
    )
    .first();
  if (!tbl.length) continue;
  let parsed = table($, tbl);
  const k = parsed[0].findIndex((c) => c.v.startsWith("所属"));
  if (k < 0) continue;
  let a = parsed
    .filter(
      (r) =>
        /^(投手|捕手|内野手|外野手)$/.test(r[0]?.v) &&
        !r.at(-1).v.match(/辞退|負傷離脱|途中離脱/) &&
        r[2].v !== "栗林良吏",
    )
    .map((r) => ({
      name: r[2].v,
      ref: r[2].ref,
      y,
      pos: r[0]?.v,
      team: r[k].v,
      value: r[k + 1]?.v + "投" + r[k + 2]?.v + "打",
    }));
  const event = t.includes("クラシック")
    ? "WBC"
    : t.includes("プレミア")
      ? "プレミア12"
      : t.includes("アジア")
        ? "アジアプロ野球"
        : "五輪";
  if (y === 2026 && event === "WBC") {
    // 辞退者・予備登録・サポート選手は別表。登録表の備考には過去大会の辞退歴も含まれる。
    a = parsed
      .filter((r) => /^(投手|捕手|内野手|外野手|指名打者)$/.test(r[0]?.v))
      .map((r) => ({
        name: r[2].v,
        ref: r[2].ref,
        y,
        pos: r[0].v,
        team: r[k].v,
        value: r[k + 1].v + "投" + r[k + 2].v + "打",
      }));
    if (new Set(a.map((x) => x.name)).size !== 30)
      throw Error("WBC2026の登録名簿を確認してください");
  }
  if (y === 2020 || y === 2024)
    a = parsed
      .filter(
        (r) =>
          /^(投手|捕手|内野手|外野手)$/.test(r[0]?.v) &&
          !r.at(-1).v.match(/辞退|負傷離脱/),
      )
      .map((r) => ({
        name: r[2].v,
        ref: r[2].ref,
        y,
        pos: r[0]?.v,
        team: r[k].v,
        value: r[k + 1]?.v + "投" + r[k + 2]?.v + "打",
      }));
  if (
    a.length >= 22 &&
    a.length <= 30 &&
    a.every((x) => x.team && /^[左右]投[左右両]打$/.test(x.value))
  )
    set(event + y, a);
  else
    console.log(
      "check",
      event,
      y,
      a.length,
      a
        .filter((x) => !x.team || !/^[左右]投[左右両]打$/.test(x.value))
        .slice(0, 1),
    );
}
const ranks = {
  打率: 4,
  安打: 0,
  本塁打: 1,
  打点: 0,
  盗塁: 0,
  併殺: 5,
  登板: 0,
  勝利投手: 0,
  敗戦投手: 0,
  セーブ: 0,
  ホールド: 0,
  防御率: 0,
  投球回: 0,
  奪三振: 13,
};
for (const [t, start] of Object.entries(ranks)) {
  const $ = await source(t),
    stat = t === "併殺" ? "併殺打" : t.replace("投手", "");
  for (const type of ["単年", "通算"]) {
    const list = [];
    for (const i of type === "単年"
      ? [start + 2]
      : t === "盗塁"
        ? [0]
        : [start, start + 1]) {
      let [header, ...body] = table($, $(".wikitable").eq(i));
      if (t === "盗塁") {
        header = body.shift();
        if (type === "通算")
          body = [
            ...body.map((r) => r.slice(0, 3)),
            ...body.map((r) => r.slice(3)),
          ];
      }
      const fields = header.map((a) => a.v),
        j = fields.indexOf(stat),
        k = fields.indexOf("所属球団"),
        year = fields.indexOf("記録年");
      if (j < 0) continue;
      for (const r of body) {
        if (!r[1] || !r[0]?.v.match(/^\d+$/)) continue;
        const y = year >= 0 ? parseInt(r[year]?.v) : undefined;
        const name = r[1].v.split("/").at(-1),
          rank = +r[0]?.v,
          value = r[j].v;
        if (
          !name ||
          !Number.isFinite(+value) ||
          (type === "単年" && (!r[k]?.v || !y))
        )
          continue;
        list.push({ rank, name, value, ref: r[1].ref, team: r[k]?.v, y });
      }
    }
    if (
      list.length &&
      list[0].rank === 1 &&
      list.every(
        (a, i) => !i || a.rank === i + 1 || a.rank === list[i - 1].rank,
      )
    )
      set(type + stat, list);
    else console.log("check", type + stat, list.length, list.slice(0, 1));
  }
}
const $ = await source("サイクル安打");
const cycles = table($, $(".wikitable").first())
  .slice(1)
  .filter((r) => /^\d{4}年/.test(r[0]?.v))
  .map((r) => ({ name: r[1].v, ref: r[1].ref, team: r[2].v, value: r[0]?.v }));
if (cycles.length) set("サイクル安打", cycles);
fs.writeFileSync("data/records.json", JSON.stringify({ output, sources }));
console.log(
  Object.entries(output)
    .map(([k, r]) => k + " " + r.length)
    .join(" / "),
);
