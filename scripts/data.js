import fs from "node:fs";
import { wiki } from "./wiki.js";
import { createHash } from "node:crypto";
import { compact, table } from "./table.js";
const verify = process.argv.includes("--verify");
const current =
  verify || process.argv.includes("--records-only")
    ? JSON.parse(fs.readFileSync("data/field.json"))
    : null;
const dir = ".local/cache/",
  titles = fs
    .readdirSync(dir)
    .filter(
      (t) =>
        !current ||
        Object.hasOwn(current.sources, t) ||
        /^2023年の/.test(t) ||
        t.startsWith("2023_ワールド"),
    )
    .sort(),
  players = [],
  seasons = [],
  sources = {},
  sets = {},
  gaps = [];
const npb =
  /^(巨人|読売|阪神|ヤクルト|大洋|横浜|DeNA|中日|広島|西武|日本ハム|ロッテ|楽天|オリックス|ダイエー|ソフトバンク|近鉄|南海|阪急|日拓|東映|太平洋|クラウン|国鉄|サンケイ|オリオンズ)$/;
function person($, title) {
  const text = $(".mw-parser-output p")
    .map((i, e) => $(e).text().trim())
    .get()
    .find((s) => /（.{1,45}、.{0,20}\d{4}年/.test(s));
  const info = {};
  $(".infobox")
    .first()
    .find("tr")
    .each((i, e) => {
      const c = $(e).children();
      if (c.length === 2)
        info[compact(c.first().text())] = compact(c.last().text());
    });
  const m = text
    ?.replace(/\[.*?\]/g, "")
    .match(/^(.+?)（([ぁ-ゖァ-ヶー・\s]+)、/);
  let name = title.split(" ")[0],
    reading = "",
    last = "",
    kana = "";
  if (m && compact(m[1]) === name) {
    reading = compact(m[2]);
    last = m[1].split(/\s/)[0];
    kana = m[2].split(/\s/)[0];
  }
  if (!info["投球・打席"] || !info["ポジション"]) return;
  const bio = {
    出身地: info.出身地,
    生年月日: info.生年月日?.match(/\d{4}年\d+月\d+日/)?.[0],
    投打: info["投球・打席"],
    守備位置: info.ポジション,
    ドラフト順位: info.プロ入り,
    身長体重: info.身長体重,
    出身校: $(".infobox li")
      .map((i, e) => compact($(e).text()))
      .get()
      .find((x) => /学校$|高校$/.test(x)),
  };
  const uni = [];
  $("#背番号")
    .parent()
    .next("ul")
    .children()
    .each((_, li) => {
      let a = compact($(li).text()).match(
        /^(\d{1,2})（(\d{4})年(?:[-–](\d{4})?年?)?[）、]/,
      );
      if (a && a[1] !== "00")
        uni.push([a[1], +a[2], /[-–]/.test(a[0]) ? +(a[3] || 2026) : +a[2]]);
      if (!a) {
        const line = compact($(li).text()),
          num = line.match(/^(\d{1,2})（/);
        if (num && num[1] !== "00")
          for (const seg of line.slice(num[0].length).split(/[、）]/)) {
            const m = seg.match(
              /^(\d{4})年(?:\d+月\d+日)?[-–](?:(\d{4}|同)年(?:\d+月\d+日|終了)?)?$/,
            );
            if (m)
              uni.push([
                num[1],
                +m[1],
                m[2] === "同" ? +m[1] : +(m[2] || 2026),
              ]);
          }
      }
    });
  const teams = $(".infobox")
    .first()
    .find("li")
    .map((i, e) => compact($(e).text()))
    .get()
    .filter((s) => /\(\d{4}[-)]/.test(s));
  const stats = {};
  $("table.wikitable").each((_, e) => {
    const head = compact($(e).find("tr").first().text());
    if (!/^年度球団(登板|試合打席)/.test(head)) return;
    const kind = head.startsWith("年度球団登板") ? "投手" : "野手";
    let [header, ...rows] = table($, e);
    const values = [];
    for (const row of rows) {
      let [year, team] = row.map((c) => c.v);
      if (team === "横浜DeNA") team = +year < 2012 ? "横浜" : "DeNA";
      if (team === "ダイエーソフトバンク")
        team = +year < 2005 ? "ダイエー" : "ソフトバンク";
      if (team === "大洋横浜") team = +year < 1993 ? "大洋" : "横浜";
      if (
        !year ||
        !team ||
        !(
          (/^\d{4}$/.test(year) && npb.test(team)) ||
          /^(NPB|通算)(?:[：:]?\d+年)?$/.test(year)
        )
      )
        continue;
      if (row.length !== header.length) continue;
      const y = /^\d{4}$/.test(year) ? +year : 0;
      const obj = { y, t: y ? team : "通算", top: [] };
      row.slice(2).forEach(({ v, top }, i) => {
        const k = header[i + 2].v;
        if (/^[.\d]+$/.test(v)) {
          obj[k] = v;
          if (top) obj.top.push(k);
        }
      });
      if (obj.投球回) {
        let [whole, part = 0] = obj.投球回.split(".").map(Number);
        obj.outs = whole * 3 + part;
        if (obj.outs) {
          obj.奪三振率 = ((obj.奪三振 * 27) / obj.outs).toFixed(2);
          obj.WHIP ??= (((+obj.被安打 + +obj.与四球) * 3) / obj.outs).toFixed(
            2,
          );
        }
      }
      if (y) {
        const n = uni.filter(([, a, b]) => a <= y && y <= b);
        if (n.length === 1) obj.no = n[0][0];
      }
      values.push(obj);
    }
    const total = values.find((s) => !s.y),
      annual = values.filter((s) => s.y);
    const keys =
      kind === "投手"
        ? ["登板", "勝利", "敗戦", "奪三振", "outs"]
        : ["試合", "打数", "安打", "本塁打", "打点"];
    if (
      (total &&
        annual.length &&
        keys.every(
          (k) =>
            annual.reduce((n, s) => n + Number(s[k]), 0) === Number(total[k]),
        ) &&
        Math.max(...annual.map((s) => s.y)) >= 2000) ||
      (total &&
        ["王貞治", "長嶋茂雄", "野茂英雄", "落合博満"].includes(name) &&
        annual.length &&
        keys.every(
          (k) =>
            annual.reduce((n, s) => n + Number(s[k]), 0) === Number(total[k]),
        ))
    )
      stats[kind] = [...annual, total];
  });
  if (!Object.keys(stats).length) return;
  if (!reading && /^[ァ-ヶー・]+$/.test(name)) {
    reading = name;
    last = name.split("・").at(-1);
    kana = last;
  }
  if (stats.野手) {
    $("table.wikitable").each((_, e) => {
      if (!$(e).text().includes("失策")) return;
      const [h, second, ...body] = table($, e);
      if (
        !second ||
        !h ||
        !second.some((c) => c.v === "失策") ||
        h[0]?.v !== "年度"
      )
        return;
      for (const row of body) {
        const obj = stats.野手.find(
          (r) => r.y === +row[0]?.v && r.t === row[1]?.v,
        );
        if (!obj) continue;
        const errors = second.flatMap((v, i) =>
          v.v === "失策" &&
          /^\d+$/.test(row[i]?.v) &&
          !(/^[左中右]翼/.test(h[i]?.v) && h.some((c) => c.v === "外野"))
            ? [+row[i].v]
            : [],
        );
        if (errors.length) obj.失策 = String(errors.reduce((a, b) => a + b, 0));
      }
    });
    let a = stats.野手.slice(0, -1);
    if (a.every((r) => r.失策 != null))
      stats.野手.at(-1).失策 = String(
        a.reduce((n, r) => n + Number(r.失策), 0),
      );
  }
  return {
    id: title,
    name,
    reading,
    last,
    kana,
    bio,
    teams,
    stats,
    nation: info.国籍,
  };
}
function year($, t) {
  const y = +t.slice(0, 4);
  let honors = 0;
  $("table.wikitable").each((_, e) => {
    const s = compact($(e).text());
    if (s.includes("最優秀選手") && s.includes("首位打者")) {
      for (const row of table($, e).slice(2)) {
        if (row.length !== 7 || !row[0]) continue;
        const k = row[0].v;
        for (const i of [1, 4]) {
          if (!row[i]?.v || !npb.test(row[i + 1]?.v)) continue;
          const a = {
            name: row[i].v,
            team: row[i + 1].v,
            value: row[i + 2]?.v || "",
            pos: "",
            key: k,
            y,
            ref: row[i].ref,
          };
          if (
            !seasons.some(
              (b) => a.key === b.key && a.name === b.name && b.y === y,
            )
          )
            seasons.push(a);
        }
      }
    }
    if (s.includes("投手球団野手球団投手球団野手球団")) {
      for (const row of table($, e).slice(2))
        for (const i of [1, 3, 5, 7]) {
          if (
            !row[0]?.v.includes("月") ||
            !row[i]?.v ||
            !npb.test(row[i + 1]?.v)
          )
            continue;
          seasons.push({
            key: "月間MVP",
            y,
            name: row[i].v,
            ref: row[i].ref,
            team: row[i + 1].v,
            pos: i === 1 || i === 5 ? "投手" : "野手",
            value: row[0].v,
          });
        }
    }
    if (s.includes("守備位置選手球団選手球団") && s.includes("遊撃手")) {
      const type = ["ベストナイン", "ゴールデングラブ"][honors++];
      const entries = [];
      for (const row of table($, e).slice(2))
        for (const i of [1, 3]) {
          if (!row[i]?.v || !npb.test(row[i + 1]?.v)) continue;
          if (
            entries.some(
              (e) =>
                e.name === row[i].v &&
                e.pos === row[0].v &&
                e.team === row[i + 1].v,
            )
          )
            continue;
          entries.push({
            name: row[i].v,
            team: y === 2020 && row[i].v === "浅村栄斗" ? "楽天" : row[i + 1].v,
            pos: row[0].v,
            y,
            ref: row[i].ref,
            key: type,
          });
        }
      // 同票受賞と2010年セ・リーグ一塁手の該当者なしを反映
      const count =
        type === "ベストナイン"
          ? y === 2004
            ? 20
            : 19
          : [2003, 2008, 2020].includes(y)
            ? 19
            : y === 2010
              ? 17
              : 18;
      if (entries.length === count) sets[y + type] = entries;
    }
  });
}
fs.mkdirSync(".local/parsed", { recursive: true });
for (const t of titles) {
  if (t.endsWith("選手一覧") || /^\d{4}年の(?!日本プロ)/.test(t)) continue;
  const cache = ".local/parsed/" + t + ".json";
  if (
    !/^20\d\d年の日本プロ野球$/.test(t) &&
    !t.includes("ワールド") &&
    !verify &&
    fs.existsSync(cache) &&
    !process.argv.includes("--refresh")
  ) {
    const { p, rev } = JSON.parse(fs.readFileSync(cache));
    if (p) {
      players.push(p);
      sources[t] = rev;
      continue;
    }
    if (!process.argv.includes("--retry")) continue;
  }
  const $ = await wiki(t);
  const rev =
    $("html").attr("about")?.split("/").pop() ||
    $('a[href*="oldid="]')
      .first()
      .attr("href")
      ?.match(/oldid=(\d+)/)?.[1] ||
    $("#footer-info-lastmod")
      .text()
      .match(/\d+年\d+月\d+日/)?.[0];
  if (/^20\d\d年の日本プロ野球$/.test(t)) year($, t);
  else if (t.startsWith("2023_ワールド")) {
    sets.WBC = table($, $("table.wikitable").first())
      .filter((r) => /^(投手|捕手|内野手|外野手)$/.test(r[0].v))
      .map((r) => ({
        name: r[2].v,
        ref: r[2].ref,
        team: r[4].v,
        pos: r[0].v,
        value: r[5].v + "投" + r[6].v + "打",
        y: 2023,
      }));
  } else {
    let p;
    try {
      p = person($, t);
    } catch (err) {
      gaps.push({ t, reason: err.message });
      continue;
    }
    if (!verify) fs.writeFileSync(cache, JSON.stringify({ p, rev }));
    if (!p) continue;
    players.push(p);
  }
  sources[t] = rev;
}
sets.WBC = sets.WBC.filter((a) => a.name !== "栗林良吏");
if (sets.WBC.length !== 30) throw Error("代表人数");
for (const t of titles.filter((t) => /^2023年の(?!日本プロ)/.test(t))) {
  const $ = await wiki(t);
  const tr = $("table.wikitable")
    .filter((i, e) => $(e).text().includes("新人選手選択会議"))
    .first()
    .find("tr")
    .filter((i, e) => $(e).children().first().text().trim() === "1位")
    .first();
  if (tr.length)
    (sets.draft ??= []).push({
      y: 2023,
      name: compact(tr.children().eq(1).text()),
      ref: tr.children().eq(1).find("a").attr("title"),
      team: t.slice(6),
      pos: tr.children().eq(2).text().trim(),
    });
  sources[t] = $('a[href*="oldid="]')
    .first()
    .attr("href")
    ?.match(/oldid=(\d+)/)?.[1];
}
const extra = JSON.parse(fs.readFileSync("data/records.json"));
sets.managers = JSON.parse(fs.readFileSync("data/managers.json"));
for (const [key, val] of Object.entries(
  JSON.parse(fs.readFileSync("data/teams.json")),
))
  sets["roster" + key] = val.roster;
const milestones = JSON.parse(fs.readFileSync("data/milestones.json"));
Object.assign(sets, milestones.output);
Object.assign(sources, milestones.sources);
Object.assign(sets, extra.output);
Object.assign(sources, extra.sources);
const coaches = JSON.parse(fs.readFileSync("data/coaches.json"));
Object.assign(sets, coaches.output);
Object.assign(sources, coaches.sources);
const postseason = JSON.parse(fs.readFileSync("data/honors.json"));
Object.assign(sets, postseason.output);
Object.assign(sources, postseason.sources);
seasons.push(
  ...postseason.honors,
  ...Object.entries(postseason.output)
    .filter(([k]) => k.endsWith("交流戦表彰"))
    .flatMap(([, a]) => a),
);
fs.writeFileSync(".local/gaps.json", JSON.stringify(gaps));
const redirects = {
  今岡真訪: "今岡誠",
  "ジャリエル・ロドリゲス": "ヤリエル・ロドリゲス",
  "R.マルティネス": "ライデル・マルティネス",
  中島裕之: "中島宏之",
  亀井義行: "亀井善行",
  片岡易之: "片岡治大",
  高山俊: "髙山俊",
  髙橋大樹: "高橋大樹",
  大勢: "翁田大勢",
  岡本慎也: "岡本真也",
  川崎雄介: "川﨑雄介",
  片岡保幸: "片岡治大",
  高橋尚成: "髙橋尚成",
};
Object.assign(redirects, JSON.parse(fs.readFileSync("data/redirects.json")));
for (const [alias, canonical] of Object.entries(redirects)) {
  const p = players.find((x) => x.id === canonical),
    i = players.findIndex((x) => x.id === alias);
  if (!p || i < 0) continue;
  if (
    !p.bio.生年月日 ||
    p.bio.生年月日 !== players[i].bio.生年月日 ||
    JSON.stringify(p.stats) !== JSON.stringify(players[i].stats)
  )
    throw Error("要名寄せ " + alias);
  if (!p.reading && players[i].reading) {
    p.reading = players[i].reading;
    p.kana = players[i].kana;
    p.last = p.name.slice(0, players[i].last.length);
  }
  players.splice(i, 1);
}
for (const a of [...Object.values(sets).flat(), ...seasons])
  if (Object.hasOwn(redirects, a.ref)) a.ref = redirects[a.ref];
for (const p of players) {
  const m = {
    翁田大勢: "おうた たいせい",
    ダルビッシュ有: "だるびっしゅ ゆう",
    山﨑武司: "やまさき たけし",
    長嶋茂雄: "ながしま しげお",
    今岡誠: "いまおか まこと",
    片岡治大: "かたおか やすゆき",
  }[p.id];
  if (m) {
    p.reading = m.replace(" ", "");
    p.kana = m.split(" ")[0];
    p.last = p.name.slice(0, -({ ダルビッシュ有: 1, 今岡誠: 1 }[p.id] || 2));
  }
}
if (fs.existsSync(".local/numbers.json")) {
  const { numbers, versions } = JSON.parse(
    fs.readFileSync(".local/numbers.json"),
  );
  Object.assign(sources, versions);
  for (const p of players)
    for (const s of Object.values(p.stats).flat()) {
      const list = numbers[s.y + s.t];
      if (!list || !Object.hasOwn(list, p.id)) continue;
      const n = list[p.id];
      if (
        !n ||
        (s.no &&
          s.no !== n &&
          !(p.id === "後藤駿太" && s.y === 2022 && s.t === "中日"))
      )
        delete s.no;
      else s.no = n;
    }
}
const groups = Object.groupBy(
  players.filter((p) => p.bio.生年月日),
  (p) => p.bio.生年月日 + p.bio.出身地 + p.bio.投打,
);
const conflicts = Object.values(groups)
  .filter((g) => g.length > 1)
  .map((g) => g.map((p) => p.id));
if (conflicts.length) throw Error("要本人照合 " + JSON.stringify(conflicts));
const data = { players, seasons, sets, sources };
if (
  players.some((x) =>
    Object.values(x.stats)
      .flat()
      .some((r) => !Number.isInteger(r.y) || r.y > 2026 || (r.y && r.y < 1936)),
  )
)
  throw Error("年度が不正です");
const json = JSON.stringify(data);
const version = createHash("sha256").update(json).digest("hex").slice(0, 12);
fs.writeFileSync(
  !verify && process.argv.includes("--publish")
    ? "data/field.json"
    : ".local/field-check.json",
  JSON.stringify({ version, ...data }),
);
console.log({
  version,
  players: players.length,
  kana: players.filter((p) => p.kana).length,
  stats: players.flatMap((p) => Object.values(p.stats).flat()).length,
  awards: seasons.length,
  sets: Object.keys(sets).length,
  wbc: sets.WBC?.length,
});
if (verify && version !== current.version)
  throw Error(
    "保存版と再抽出結果に差分があります。 .local/field-check.json を確認してください。",
  );
