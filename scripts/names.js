import d from "../data/records.json" with { type: "json" };
import b from "../data/field.json" with { type: "json" };
import fs from "node:fs";
import { wiki } from "./wiki.js";
import { compact } from "./table.js";
let q = [
  ...new Set(
    [
      ...Object.values(d.output).flat(),
      ...b.seasons,
      ...Object.values(b.sets).flat(),
    ].map((x) => x.ref || x.name),
  ),
].filter((k) => k && !/[/:*?"<>|]/.test(k));
const coaches = process.argv.includes("--coaches");
const answers = coaches ? JSON.parse(fs.readFileSync("data/names.json")) : {};
if (coaches)
  q = [
    ...new Set(
      Object.values(JSON.parse(fs.readFileSync("data/coaches.json")).output)
        .flat()
        .map((x) => x.ref || x.name),
    ),
  ].filter((t) => !answers[t]);
for (const t of q)
  try {
    const $ = await wiki(t);
    const text = $(".mw-parser-output p")
      .map((i, e) => $(e).text().trim())
      .get()
      .find((s) => /（.{1,45}、.{0,20}\d{4}年/.test(s));
    const m = text
      ?.replace(/\[.*?\]/g, "")
      .match(/^(.+?)（([ぁ-ゖァ-ヶー・\s]+)、/);
    const name = t.split(" ")[0];
    if (m && compact(m[1]) === name)
      answers[t] = {
        name,
        reading: compact(m[2]),
        last: m[1].split(/\s/)[0],
        kana: m[2].split(/\s/)[0],
      };
    else if (/^[ァ-ヶー・]+$/.test(name))
      answers[t] = {
        name,
        reading: name,
        last: name.split("・").at(-1),
        kana: name.split("・").at(-1),
      };
  } catch {
    console.log(t);
  }
// 異体字・別読・旧登録名を含む監督の人物記事から姓と読みを照合
for (const item of [
  "鶴岡 一人 つるおか かずと",
  "辻 発彦 つじ はつひこ",
  "苅田 久徳 かりた ひさのり",
  "西沢 道夫 にしざわ みちお",
  "岩本 尭 いわもと たかし",
  "有藤 道世 ありとう みちよ",
  "八木沢 荘六 やぎさわ そうろく",
]) {
  const [last, given, kana, rest] = item.split(" ");
  const name = last + given;
  answers[name] = { name, last, kana, reading: kana + rest };
}
fs.writeFileSync("data/names.json", JSON.stringify(answers));
console.log(Object.keys(answers).length);
