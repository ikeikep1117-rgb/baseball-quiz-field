import { wiki } from "./wiki.js";
import { compact } from "./table.js";
import db from "../data/field.json" with { type: "json" };
import fs from "node:fs";
const clubs =
  "読売ジャイアンツ 阪神タイガース 横浜DeNAベイスターズ 広島東洋カープ 東京ヤクルトスワローズ 中日ドラゴンズ オリックス・バファローズ 福岡ソフトバンクホークス 北海道日本ハムファイターズ 千葉ロッテマリーンズ 東北楽天ゴールデンイーグルス 埼玉西武ライオンズ".split(
    " ",
  );
const short =
  "巨人 阪神 DeNA 広島 ヤクルト 中日 オリックス ソフトバンク 日本ハム ロッテ 楽天 西武".split(
    " ",
  );
const redirects = JSON.parse(fs.readFileSync("data/redirects.json"));
const output = [],
  path = ".local/audit.json";
for (let year = 2026; year >= 2000; year--)
  for (let i = 0; i < 12; i++) {
    const team = clubs[i]
      .replace("横浜DeNA", year <= 2011 ? "横浜" : "横浜DeNA")
      .replace("東京ヤクルト", year <= 2005 ? "ヤクルト" : "東京ヤクルト")
      .replace(
        "オリックス・バファローズ",
        year < 2005 ? "オリックス・ブルーウェーブ" : "オリックス・バファローズ",
      )
      .replace("ソフトバンク", year < 2005 ? "ダイエー" : "ソフトバンク")
      .replace("北海道日本ハム", year < 2004 ? "日本ハム" : "北海道日本ハム")
      .replace(
        "東北楽天ゴールデンイーグルス",
        year < 2005 ? "大阪近鉄バファローズ" : "東北楽天ゴールデンイーグルス",
      )
      .replace("埼玉西武", year < 2008 ? "西武" : "埼玉西武");
    const page = year + "年の" + team;
    const key =
      i === 10 && year < 2005
        ? "近鉄"
        : i === 2 && year <= 2011
          ? "横浜"
          : i === 7 && year <= 2004
            ? "ダイエー"
            : short[i];
    try {
      if (
        !fs.existsSync(".local/cache/" + page) &&
        process.argv.includes("--cached")
      )
        throw Error("資料未取得");
      const $ = await wiki(page);
      let idsByRole = {};
      $("table.wikitable").each((_, e) => {
        const h = compact($(e).find("tr").first().text());
        if (!/^選手(試合打席|登板)/.test(h)) return;
        const role = h.includes("登板") ? "投手" : "野手";
        let entries = [];
        $(e)
          .find("tr")
          .slice(1)
          .each((_, tr) => {
            const c = $(tr).children().first(),
              ref = c.find("a").first().attr("title");
            if (ref) entries.push(redirects[ref] || ref);
          });
        if (entries.length) idsByRole[role] = entries;
      });
      const expected = [...new Set(Object.values(idsByRole).flat())];
      const found = db.players
        .filter((p) =>
          Object.values(p.stats)
            .flat()
            .some((s) => s.y === year && s.t === key),
        )
        .map((p) => p.id);
      const missing = expected.filter((id) => !found.includes(id));
      output.push({
        year,
        team: key,
        page,
        expected: expected.length || null,
        found: found.length,
        missing,
        additional: found.filter((id) => !expected.includes(id)),
        checkBoth: !!idsByRole.投手 && !!idsByRole.野手,
        idsByRole,
      });
    } catch (e) {
      output.push({ year, team: key, page, error: e.message });
    }
    fs.writeFileSync(path, JSON.stringify(output));
  }
console.log(output.length);
