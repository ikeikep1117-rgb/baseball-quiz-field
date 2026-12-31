import { wiki } from "./wiki.js";
import audit from "../.local/audit.json" with { type: "json" };
import fs from "node:fs";
const redirects = JSON.parse(fs.readFileSync("data/redirects.json"));
const numbers = {},
  versions = {};
for (const { year, team, page, error } of audit) {
  if (error || !fs.existsSync(".local/cache/" + page)) continue;
  const $ = await wiki(page);
  const t = $("table")
    .filter(
      (i, t) =>
        /監督.*コーチ/.test($(t).text().replace(/\s/g, "")) &&
        $(t).text().includes("投手"),
    )
    .first();
  if (!t.length) continue;
  const table = {};
  t.find("a[title]").each((i, e) => {
    let title = $(e).attr("title"),
      body = $(e).parent().text().trim(),
      match = body.match(/^(\d{1,2})\s+(\S+)/);
    if (
      !match ||
      !match[2].startsWith($(e).text().trim()) ||
      !title ||
      title.includes(":")
    )
      return;
    title = redirects[title] || title;
    const prev = table[title];
    table[title] = prev !== undefined && match[1] !== prev ? null : match[1];
  });
  if (Object.keys(table).length < 45) continue;
  numbers[year + team] = table;
  versions[page] =
    $("html").attr("about")?.split("/").pop() ||
    $('a[href*="oldid="]')
      .first()
      .attr("href")
      ?.match(/oldid=(\d+)/)?.[1] ||
    null;
}
console.log(Object.keys(numbers).length, numbers["2022中日"]?.後藤駿太);
fs.writeFileSync(".local/numbers.json", JSON.stringify({ numbers, versions }));
