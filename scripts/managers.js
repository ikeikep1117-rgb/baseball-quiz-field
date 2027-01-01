import { table } from "./table.js";
import { wiki } from "./wiki.js";
import audit from "../.local/audit.json" with { type: "json" };
import fs from "node:fs";
const data = new Map();
for (const { team, page, year, error } of audit) {
  if (error || !fs.existsSync(".local/cache/" + page)) continue;
  const $ = await wiki(page);
  const t = $(".wikitable")
    .filter((i, e) => $(e).find("tr").first().text().includes("監督"))
    .first();
  if (!t.length) continue;
  const [header, ...body] = table($, t);
  if (!header?.length || header[0].v !== "年度") continue;
  const j = header.findIndex((c) => c.v === "監督");
  for (const r of body) {
    const y = +r[0]?.v;
    if (!y || y < 2000 || y > year || year - y > 10 || !r[j]?.v) continue;
    const key =
      team === "DeNA" && y < 2012
        ? "横浜"
        : team === "ソフトバンク" && y < 2005
          ? "ダイエー"
          : team === "楽天" && y < 2005
            ? null
            : team;
    if (!key || (data.has(key + y) && year !== y)) continue;
    const name = r[j].v === "BIGBOSS" ? "新庄剛志" : r[j].v;
    data.set(key + y, {
      name,
      team: key,
      y,
      ref: r[j].ref,
      champion: r[2]?.v === "優勝",
      japan: r[1]?.v === "日本一",
      page,
    });
  }
}
for (const { year: y, team, page, error } of audit) {
  if (y > 2026 || error || !fs.existsSync(".local/cache/" + page)) continue;
  const $ = await wiki(page);
  const t = $("table").first(),
    s = t.text().replace(/\s/g, "");
  const a = t
    .find("tr")
    .filter((_, e) => $(e).children().first().text().trim() === "監督")
    .children()
    .last()
    .find("a[title]")
    .filter((_, e) => $(e).attr("title") !== "監督")
    .first();
  const ref = a.attr("title"),
    name = a.text().trim();
  if (!data.has(team + y) && name && ref && name !== "監督")
    data.set(team + y, {
      ref,
      name,
      team,
      y,
      page,
      champion: /リーグ優勝/.test(s.slice(0, 125)),
      japan: s.includes("日本一"),
    });
  const record = data.get(team + y);
  if (record && s.slice(0, 125).includes("日本一")) record.japan = true;
}
const records = [...data.values()];
for (let y = 2000; y <= 2026; y++) {
  const group = records.filter((r) => r.y === y);
  if (
    group.length !== 12 ||
    group.filter((r) => r.japan).length !== 1 ||
    group.filter((r) => r.champion).length !== 2
  )
    throw Error("監督の年度検証に失敗 " + y);
}
console.log(
  records.length,
  records.filter((x) => x.name.length > 7).map((a) => [a.name, a.y, a.team]),
  records
    .filter((x) => x.japan)
    .map((x) => x.y + x.name)
    .join(" "),
);
fs.writeFileSync("data/managers.json", JSON.stringify(records));
