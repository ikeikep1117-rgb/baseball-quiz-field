import { transfers } from "../server/facts.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { ruleBank } from "../server/rules.js";
import { dailyConfig } from "../server/daily.js";
import { make } from "../server/engine.js";
import { play, result } from "../server/judge.js";
import { players, version, sets } from "../server/facts.js";
import categories from "../src/rule-categories.json" with { type: "json" };
import teams from "../src/teams.json" with { type: "json" };
import coverage from "../data/coverage.json" with { type: "json" };
test("13分類のルール・選択肢・出典", () => {
  assert.equal(categories.length, 13);
  for (const category of categories) {
    const q = make(19, { category });
    play(q, { value: q.keys.map((k) => k.name) });
    assert.equal(result(q).correct, true);
    assert.ok(result(q).source.startsWith("https://"));
  }
  for (const r of ruleBank)
    assert.ok(r.correct.split("|").every((a) => r.options.includes(a)));
});
test("年度別監督と優勝球団", () => {
  for (let y = 2000; y <= 2026; y++) {
    assert.ok(make(14, { year: y }).keys.length >= 12);
    assert.equal(
      make(14, { category: "日本一", from: y, to: y }).keys.length,
      1,
    );
    assert.equal(
      make(14, { category: "リーグ優勝", from: y, to: y }).keys.length,
      2,
    );
  }
  assert.equal(make(18, { category: "日本一の年代", items: 5 }).keys.length, 5);
});
test("デイリーの大量入力を100日分生成", () => {
  for (let id = 7; id <= 14; id++) {
    let prompts = new Set();
    for (let i = 0; i < 100; i++) {
      let date = new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10);
      let q = make(id, dailyConfig(id, date));
      assert.ok(q.keys.length > 0);
      prompts.add(q.view.prompt);
    }
    assert.ok(prompts.size > 1);
  }
});
test("球団年の人数と番号・投打・データ版・本人の照合", () => {
  assert.equal(coverage.summary.version, version);
  assert.equal(teams.length, coverage.summary.rosters);
  assert.equal(coverage.byYear.length, 324);
  for (let category of teams) {
    let q = make(8, { category });
    assert.equal(q.keys.length, new Set(q.keys.map((k) => k.id)).size);
    assert.ok(
      q.view.items.every((s) => /#\d+.*投.*打/.test(s)),
      category,
    );
  }
  assert.equal(sets.roster2022中日.filter((x) => x.no === "00").length, 2);
  assert.equal(sets.roster2022中日.find((x) => x.name === "後藤駿太").no, "00");
  const g = players
    .filter((x) => x.bio.生年月日)
    .map((x) => x.bio.生年月日 + x.bio.出身地 + x.bio.投打);
  assert.equal(new Set(g).size, g.length);
});
test("達成回数と年度・同一人物", () => {
  for (const [category, n] of Object.entries({
    三冠王: 13,
    投手三冠: 24,
    トリプルスリー: 12,
    完全試合: 16,
    無安打無得点: 103,
  })) {
    const q = make(13, { category });
    assert.equal(q.keys.length, n);
  }
  const q = make(13, { category: "無安打無得点" });
  play(q, { value: "山本由伸" });
  assert.equal(q.feedback, "2マス正解");
  assert.deepEqual(
    make(13, { category: "完全試合", from: 2000 }).keys.map((x) => x.name),
    ["佐々木朗希"],
  );
});
test("移籍10区分・5形式・人的補償・交換相手の順不同", () => {
  for (const transfer of [
    "国内FA",
    "海外FA",
    "トレード",
    "金銭トレード",
    "人的補償",
    "自由契約",
    "外国人のNPB間移籍",
    "現役ドラフト",
    "ポスティング",
    "MLBからの復帰",
  ]) {
    const q = make(20, { transfer });
    assert.ok(q.view.prompt.includes(transfer));
  }
  assert.ok(transfers.length >= 140);
  for (let category of ["選手", "移籍元", "移籍先", "補償選手", "交換相手"]) {
    const q = make(20, { category });
    assert.equal(q.tries, 3);
    if (category === "補償選手")
      assert.ok(
        transfers.some(
          (a) =>
            a[4] === q.keys[0].name &&
            q.view.prompt.includes(a[3] + "へ") &&
            q.view.prompt.includes(a[5]),
        ),
      );
    play(q, { value: q.keys.map((k) => k.name).reverse() });
    assert.ok(result(q).correct);
  }
  const q = make(20, { category: "交換相手", from: 2013, to: 2013 });
  assert.equal(q.keys.length, 3);
  play(q, { value: ["大引啓次"] });
  assert.equal(q.tries, 2);
  play(q, { value: ["大引啓次", "木佐貫洋"] });
  assert.equal(q.tries, 1);
  play(q, { value: ["木佐貫洋", "赤田将吾", "大引啓次"] });
  assert.equal(result(q).correct, true);
});
test("WBC2026の最終登録30人と指名打者", () => {
  const q = make(12, { category: "WBC2026" });
  assert.equal(new Set(q.keys.map((k) => k.name)).size, 30);
  const dh = make(12, { category: "WBC2026", position: "指名打者" });
  assert.deepEqual(
    dh.keys.map((k) => k.name),
    ["大谷翔平"],
  );
  play(dh, { value: "大谷翔平" });
  assert.ok(result(dh).correct);
});
test("各年の表彰と同票・該当者なし・中止年", () => {
  for (let year = 2000; year <= 2026; year++) {
    const size = (category) => make(9, { category, year }).keys.length;
    assert.equal(
      size("ゴールデングラブ"),
      year === 2010 ? 17 : [2003, 2008, 2020].includes(year) ? 19 : 18,
    );
    assert.equal(size("ベストナイン"), year === 2004 ? 20 : 19);
    if (year !== 2020)
      assert.equal(size("オールスターファン投票"), year === 2000 ? 19 : 23);
    else assert.throws(() => size("オールスターファン投票"), /中止/);
    if (year >= 2005 && year !== 2020) assert.equal(size("交流戦表彰"), 3);
    else assert.throws(() => size("交流戦表彰"), /中止/);
  }
  assert.equal(
    sets["2020ベストナイン"].find((p) => p.name === "浅村栄斗").team,
    "楽天",
  );
});
test("年度範囲のタイトルと日本シリーズ複数年の一括回答", () => {
  for (const [category, n] of Object.entries({
    日本シリーズMVP: 27,
    日本シリーズ優秀選手: 81,
    オールスターMVP: 57,
    交流戦MVP: 21,
    交流戦優秀選手: 42,
    ゴールデングラブ: 488,
  }))
    assert.equal(make(7, { category }).keys.length, n);
  const q = make(7, { category: "日本シリーズMVP", from: 2023, to: 2024 });
  play(q, { value: "近本光司" });
  play(q, { value: "桑原将志" });
  assert.ok(result(q).correct);
});
test("交代・代行、日本代表の本大会、勝利数の同順位", () => {
  const names = (opts) => make(14, opts).keys.map((k) => k.name);
  assert.equal(names({ year: 2026 }).length, 15);
  assert.deepEqual(
    names({ category: "球団別", club: "楽天", from: 2026, to: 2026 }),
    ["三木肇", "塩川達也", "吉井理人"],
  );
  assert.deepEqual(names({ category: "侍ジャパン", from: 2023, to: 2023 }), [
    "井端弘和",
    "栗山英樹",
  ]);
  assert.equal(names({ category: "侍ジャパン" }).length, 13);
  assert.equal(names({ category: "通算勝利ランキング", count: 49 }).length, 50);
  assert.equal(
    names({ category: "通算勝利ランキング", count: 163 }).length,
    163,
  );
  assert.throws(() => names({ category: "通算勝利ランキング", count: 164 }));
  const q = make(14, { category: "通算勝利ランキング", count: 1 });
  assert.ok(q.view.items[0].includes("1773勝"));
  play(q, { value: "つるおか" });
  assert.ok(result(q).correct);
});
