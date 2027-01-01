import fs from "node:fs";
import { wiki } from "./wiki.js";
import { compact, table } from "./table.js";
import { players, rows, index } from "../server/facts.js";
import redirects from "../data/redirects.json" with { type: "json" };
const outstanding = [
  "仁志敏久 村田真一 高橋尚成",
  "真中満 石井一久 岩村明憲",
  "清原和博 上原浩治 斉藤宜之",
  "井口資仁 城島健司 桧山進次郎",
  "アレックス・カブレラ 和田一浩 谷繁元信",
  "渡辺俊介 李承燁 サブロー",
  "森本稀哲 フェルナンド・セギノール ダルビッシュ有",
  "荒木雅博 森野将彦 山井大介",
  "中島裕之 平尾博嗣 鈴木尚広",
  "ディッキー・ゴンザレス 亀井義行 小谷野栄一",
  "内竜也 清田育宏 大島洋平",
  "杉内俊哉 ブライアン・ファルケンボーグ 和田一浩",
  "阿部慎之助 ジョン・ボウカー 長野久義",
  "田中将大 銀次 内海哲也",
  "柳田悠岐 D.サファテ 武田翔太",
  "武田翔太 リック・バンデンハーク 明石健志",
  "アンソニー・バース 西川遥輝 中田翔",
  "柳田悠岐 内川聖一 濵口遥大",
  "森唯斗 柳田悠岐 中村晃",
  "高橋礼 松田宣浩 アルフレド・デスパイネ",
  "マット・ムーア 中村晃 柳田悠岐",
  "高橋奎二 ドミンゴ・サンタナ 杉本裕太郎",
  "山﨑福也 吉田正尚 塩見泰隆",
  "森下翔太 シェルドン・ノイジー 山本由伸",
  "筒香嘉智 アンソニー・ケイ アンドレ・ジャクソン",
  "柳田悠岐 杉山一樹 藤井皓哉",
  "杉山一樹 山本祐大 庄子雄大",
];
const output = {},
  sources = {},
  honors = [];
async function read(t) {
  const $ = await wiki(t);
  sources[t] =
    $("html").attr("about")?.split("/").pop() ||
    $('a[href*="oldid="]')
      .first()
      .attr("href")
      ?.match(/oldid=(\d+)/)?.[1] ||
    null;
  return $;
}
function player(y, x) {
  const name = x.v.replace(/[※☆▲★△○◎◇◆●▼▽]/g, "").replace(/\(.*$/, "");
  const id = x.ref || name;
  const ref = redirects[id] || { SHINJO: "新庄剛志" }[id] || id;
  const p = index.get(ref);
  const team = p && [
    ...new Set(
      rows(p)
        .filter((r) => r.y === y)
        .map((r) => r.t),
    ),
  ];
  return {
    y,
    name,
    ref,
    team: team?.length === 1 ? team[0] : null,
    pos: p?.bio.守備位置,
  };
}
const inter = await read("セ・パ交流戦");
for (const row of table(inter, inter("table.wikitable").eq(8)).slice(2)) {
  const y = +row[1].v;
  if (y === 2020 || y > 2026) continue;
  const group = row.slice(4, 7).map((x, i) => {
    const [, name, team] = x.v.match(/^(.+?)（(.+?)）/);
    return {
      ...player(y, { ...x, v: name }),
      team,
      key: i === 0 ? "交流戦MVP" : "交流戦優秀選手",
      value: i === 0 ? "MVP" : "優秀選手",
    };
  });
  output[y + "交流戦表彰"] = group;
}
const star = await read("オールスターゲーム_(日本プロ野球)");
for (const r of table(star, star("table.wikitable").eq(2))) {
  let y = parseInt(r[1]?.v);
  if (!y || y < 2000 || y > 2026 || y === 2020 || !r.at(-1)?.v) continue;
  const a = player(y, r.at(-1));
  if (!a.team) console.log("AS", a.name, y);
  honors.push({ ...a, key: "オールスターMVP", value: r[2].v });
}
for (let y = 2000; y <= 2026; y++) {
  if (y !== 2020) {
    const t = y + "年のオールスターゲーム (日本プロ野球)";
    {
      const $ = await read(t);
      const tables = $("table.wikitable")
        .slice(0, 2)
        .map((_, el) => table($, el))
        .get();
      const split = tables[0].some((r) => r.length === 8 && r[5]?.top);
      const leagues = split
        ? [
            tables[0].map((r) => r.slice(0, 4)),
            tables[0].map((r) => r.slice(4, 8)),
          ]
        : tables;
      const groups = leagues.map((league) =>
        league
          .filter(
            (r) =>
              r[1]?.top && r[2]?.v && r[1].v && !/監督|コーチ/.test(r[0].v),
          )
          .map((r) => ({
            ...player(y, r[1]),
            pos: r[0].v,
            team: r[2].v,
            key: "オールスターファン投票",
          })),
      );
      const a = groups
        .flat()
        .filter(
          (x, i, data) =>
            data.findIndex((o) => o.ref === x.ref && o.pos === x.pos) === i,
        );
      if (
        groups.length === 2 &&
        a.length === (y === 2000 ? 19 : 23) &&
        /太字.{0,15}ファン投票/.test(compact($(".mw-parser-output").text())) &&
        a.every((p) => p.name && p.name.length < 18)
      )
        output[y + "オールスターファン投票"] = a;
      console.log(
        "fan",
        y,
        groups.map((g) => g.length).join(","),
        !!output[y + "オールスターファン投票"],
      );
    }
  }
  const t = y + "年の日本シリーズ";

  const $ = await read(t);
  const cell = $("tr")
    .filter((_, e) =>
      /^最高殊勲選手/.test(compact($(e).children().first().text())),
    )
    .first()
    .children()
    .eq(1);
  if (!cell.length) {
    console.log("no", y);
    continue;
  }
  const a = player(y, {
    v: compact(cell.text()).split("（")[0],
    ref: cell.find("a").first().attr("title"),
  });
  if (!a.team) a.team = { 2013: "楽天", 2025: "ソフトバンク" }[y];
  console.log("MVP", y, a.name, a.team);
  honors.push({ ...a, key: "日本シリーズMVP" });
  const body = compact($(".mw-parser-output").text());
  for (const name of outstanding[y - 2000].split(" ")) {
    const found = $("a[title]")
      .filter((_, e) => compact($(e).text()) === name)
      .first()
      .attr("title");
    const entry = player(y, {
      v: name,
      ref:
        found ||
        { "D.サファテ": "デニス・サファテ", 李承燁: "李承燁 (野球)" }[name],
    });
    if (!body.includes(name)) throw Error(y + name);
    if (!entry.team) entry.team = { 2005: "ロッテ", 2026: "ソフトバンク" }[y];
    honors.push({ ...entry, key: "日本シリーズ優秀選手" });
  }
}
if (
  honors.length !== 165 ||
  honors.some((x) => !x.name || !x.team) ||
  Object.keys(output).length !== 47 ||
  Object.values(output)
    .flat()
    .some((x) => !x.team || !x.name)
)
  throw Error("表彰の受賞者・球団・年度を確認してください");
console.log(honors.length);
fs.writeFileSync(
  "data/honors.json",
  JSON.stringify({ output, honors, sources }),
);
