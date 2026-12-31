import audit from "../.local/audit.json" with { type: "json" };
import { index, rows, clubsOf } from "../server/facts.js";
import fs from "node:fs";
const overrides = {
  才木浩人: 35,
  "ハビー・ゲラ (1995年生の投手)": "00",
  髙橋遥人: 29,
  植田海: 62,
  床田寛樹: 28,
  菊池涼介: 33,
  西川龍馬: { 2022: 63, 2023: 5 },
  曽根海成: "00",
  "小川一平 (野球)": 66,
  山本泰寛: "00",
  髙橋宏斗: 19,
  根尾昂: 7,
  福敬登: 34,
  石岡諒太: "00",
  "加藤貴之 (野球)": 14,
  玉井大翔: { 2020: 54, 2022: 54, 2023: 19 },
  "コナー・メネズ": 70,
  平良海馬: 61,
  山川穂高: 3,
  滝澤夏央: 62,
  牧野翔矢: 38,
  二保旭: 34,
  田口麗斗: 34,
  青木宣親: 23,
  奥村展征: "00",
  藤岡好明: 68,
  佐野恵太: 44,
  宮本秀明: "00",
  歳内宏明: 91,
  山中浩史: 68,
  "アルシデス・エスコバー": 2,
  "ヤリエル・ロドリゲス": 67,
  梅津晃大: 28,
  鶴岡慎也: 22,
};
const { numbers } = JSON.parse(fs.readFileSync(".local/numbers.json"));
const released = {};
for (const a of audit.filter(
  (x) => x.checkBoth && x.expected >= 40 && !x.additional.length,
)) {
  const { year: y, team, page } = a;
  const yearList = numbers[y + team];
  const list = [...new Set(Object.values(a.idsByRole).flat())];
  const roster = [],
    missing = [];
  for (const ref of list) {
    const p = index.get(ref);
    const stats = p && rows(p).find((s) => s.t === team && s.y === y);

    let no = stats?.no || yearList?.[ref];
    if (no && yearList?.[ref] && String(no) !== yearList[ref]) {
      missing.push(ref);
      continue;
    }
    if (!no && Object.hasOwn(overrides, ref)) {
      let mapping = overrides[ref];
      no = typeof mapping === "object" ? mapping[y] : mapping;
    }
    if (!no) {
      missing.push(ref);
      continue;
    }
    let bio = p?.bio;
    if (!bio) {
      if (!fs.existsSync(".local/cache/" + ref)) {
        missing.push(ref);
        continue;
      }
      const { wiki } = await import("./wiki.js");
      const $ = await wiki(ref);
      bio = {
        投打: $(".infobox")
          .first()
          .text()
          .match(/[左右]投[左右両]打/)?.[0],
        守備位置: a.idsByRole.投手.includes(ref) ? "投手" : "野手",
      };
    }
    if (!bio?.投打) {
      missing.push(ref);
      continue;
    }
    roster.push({
      name: ref.split(" ")[0],
      ref,
      team,
      y,
      no: String(no),
      value: bio.投打,
      pos: bio.守備位置,
    });
  }
  if (!missing.length) {
    const duplicates = roster.filter((x) =>
      roster.some((p) => p.no === x.no && x.ref !== p.ref),
    );
    if (duplicates.some((p) => yearList?.[p.ref] !== p.no)) {
      console.log(
        "重複",
        team,
        y,
        duplicates.map((x) => x.name + " " + x.no),
      );
      continue;
    }
    released[y + team] = { page, roster: roster.sort((a, b) => a.no - b.no) };
  }
}
console.log(Object.keys(released));
if (!released["2023阪神"]) throw Error("2023年の阪神を確認してください");
fs.writeFileSync("data/teams.json", JSON.stringify(released));
fs.writeFileSync(
  "src/teams.json",
  JSON.stringify([
    "2023阪神",
    ...Object.keys(released).filter((k) => k !== "2023阪神"),
  ]),
);
