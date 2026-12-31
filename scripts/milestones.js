import { wiki } from "./wiki.js";
import { table } from "./table.js";
import fs from "node:fs";
const output = {},
  sources = {};
for (const [title, i, category, date, person, club, n] of [
  ["ノーヒットノーラン達成者一覧", 2, "無安打無得点", 2, 3, 4, 103],
  ["完全試合", 5, "完全試合", 0, 1, 2, 16],
  ["三冠王", 0, "三冠王", 0, 2, 4, 13],
  ["三冠王", 1, "投手三冠", 0, 2, 4, 24],
  ["トリプルスリー", 0, "トリプルスリー", 1, 0, 3, 12],
]) {
  const $ = await wiki(title);
  sources[title] =
    $("html").attr("about")?.split("/").pop() ||
    $('a[href*="oldid="]')
      .first()
      .attr("href")
      ?.match(/oldid=(\d+)/)?.[1] ||
    null;
  const a = table($, $("table.wikitable").eq(i)).slice(1);
  output[category] = a.map((row) => {
    const name = row[person].v
      .split("/")
      .at(-1)
      .replace(/[(（]\d+[)）]/g, "");
    const y = parseInt(row[date].v);
    if (!name || y < 1936 || y > 2026 || !y || !row[club].v)
      throw Error(category + " 年代または氏名を確認してください");
    return {
      name,
      ref: row[person].ref || name,
      y,
      team: row[club].v,
      value:
        category === "完全試合" || category === "無安打無得点"
          ? row[date].v.split("年")[1]
          : row[date].v.split("年")[1] || "",
      pos: category === "投手三冠" || i === 5 || i === 2 ? "投手" : "野手",
    };
  });
  if (a.length !== n) throw Error(category + " の件数を確認してください");
}
console.log(Object.keys(output));
fs.writeFileSync("data/milestones.json", JSON.stringify({ output, sources }));
