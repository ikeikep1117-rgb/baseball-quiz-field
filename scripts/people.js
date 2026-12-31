import { wiki } from "./wiki.js";
import fs from "node:fs";
const people = new Map(),
  current = [],
  priority = [];
for (const t of fs
  .readdirSync(".local/cache")
  .filter((t) => t.endsWith("選手一覧"))) {
  const $ = await wiki(t);
  $(".mw-parser-output li").each((_, e) => {
    const a = $(e).find("a").first(),
      s = $(e).text().trim(),
      title = a.attr("title");
    if (
      !title ||
      !s.startsWith(a.text()) ||
      s.length > 85 ||
      !/[（(].*?20[012]\d/.test(s) ||
      /監督|コーチ|リーグ|チーム|一覧/.test(title)
    )
      return;
    if (!people.has(title)) people.set(title, []);
    people.get(title).push(t);
  });
  $("table.wikitable tr").each((i, e) => {
    const c = $(e).children(),
      a = c.eq(1).find("a").first().attr("title");
    if (
      a &&
      /^\d\d?$/.test(c.first().text().trim()) &&
      /^[左右]$/.test(c.eq(2).text().trim())
    )
      current.push(a);
  });
}
for (const t of [
  "2023_ワールド・ベースボール・クラシック日本代表",
  "2023年の日本プロ野球",
  "2024年の日本プロ野球",
  "2025年の日本プロ野球",
  "2026年の日本プロ野球",
]) {
  try {
    const $ = await wiki(t);
    $("table.wikitable")
      .filter((i, e) => /英語表記|最優秀選手|守備位置選手/.test($(e).text()))
      .find("a")
      .each((_, e) => {
        let a = $(e).attr("title");
        if (
          a &&
          (people.has(a) ||
            current.includes(a) ||
            /^[一-龥々﨑髙]{3,6}$/.test(a))
        )
          priority.push(a);
      });
  } catch {}
}
const queue = [
  ...new Set([
    ...priority,
    ...[...people.keys()]
      .sort((a, b) => people.get(b).length - people.get(a).length)
      .filter((a) => people.get(a).length > 1),
    ...current,
    ...people.keys(),
  ]),
].filter((t) => t && !/[:/<>|?*"]/.test(t));
fs.writeFileSync(".local/queue.json", JSON.stringify(queue));
console.log(queue.length);
for (const t of queue.slice(0, Number(process.argv[2] || queue.length)))
  try {
    if (!fs.existsSync(".local/cache/" + t)) {
      await wiki(t);
      console.log(t);
    }
  } catch (e) {
    console.log(e.message);
  }
