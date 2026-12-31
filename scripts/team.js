import { wiki } from "./wiki.js";
import fs from "node:fs";
const $ = await wiki("2023年の阪神タイガース");
const roster = new Map();
$("table.wikitable")
  .filter((i, e) => /^選手(試合打席|登板完投)/.test($(e).text().trim()))
  .find("tr")
  .each((i, e) => {
    const c = $(e).find("td").first(),
      ref = c.find("a").attr("title");
    if (!ref) return;
    roster.set(ref, c.text().trim().split("/").at(-1).trim());
  });
console.log(roster);
fs.writeFileSync(
  "data/tigers.json",
  JSON.stringify(Object.fromEntries(roster)),
);
for (const t of [
  ...roster.keys(),
  "野村克也",
  "門田博光",
  "山本浩二",
  "衣笠祥雄",
  "大杉勝男",
  "張本勲",
  "2023年度新人選手選択会議_(日本プロ野球)",
  "本塁打",
  "日本プロ野球記録の一覧",
])
  try {
    await wiki(t);
  } catch (e) {
    console.log(e.message);
  }
