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
const answers = {};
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
fs.writeFileSync("data/names.json", JSON.stringify(answers));
console.log(Object.keys(answers).length);
