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
  for (let y = 2000; y <= 2025; y++) {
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
