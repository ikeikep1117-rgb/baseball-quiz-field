import { test } from "node:test";
import assert from "node:assert/strict";
import { make, matched } from "../server/engine.js";
import { play, expose } from "../server/judge.js";
import { sets, players, index, tigers, normalize } from "../server/facts.js";
import cat from "../quiz-catalog.json" with { type: "json" };
test("カタログ4分類・全モードの問題生成", () => {
  assert.equal(new Set(cat.map((x) => x.group)).size, 4);
  for (const type of cat)
    for (const mode of type.modes) {
      const q = make(+type.id, {
        mode,
        ...(mode === "友達指定" ? { friend: "大谷翔平" } : {}),
      });
      assert.ok(q.keys.length > 0, type.id + mode);
      assert.ok(!JSON.stringify(expose(q)).includes('"keys":'));
    }
});
test("12×12・66組・両側・再利用不可・通常回数", () => {
  let q = make(21, { size: 12 });
  assert.equal(q.keys.length, 66);
  assert.equal(q.tries, 69);
  assert.deepEqual(expose(q).left, q.view.top);
  assert.equal(matched(q.keys), true);
  let tiny = make(21, { size: 3 });
  assert.equal(tiny.tries, 12);
  let u = q.keys[0][0];
  play(q, { cell: 0, value: index.get(u).name });
  assert.equal(q.used.length, 1);
  assert.equal(q.found[0], index.get(u).name);
  assert.throws(() => play(q, { cell: 0, value: "二重" }));
});
test("順位境界、通算と単年、通算500本", () => {
  for (let metric of ["単年", "通算"])
    for (let category of "打率 安打 本塁打 打点 盗塁 併殺打 勝利 敗戦 登板 セーブ ホールド 防御率 奪三振 投球回".split(
      " ",
    )) {
      let q = make(10, { metric, category, count: 5 });
      assert.ok(q.keys.length >= 5);
      assert.equal(
        q.keys.length,
        sets[metric + category].filter((x) => x.rank <= 5).length,
      );
    }
  assert.equal(make(10, { count: 7 }).keys.length, 8);
  assert.equal(make(13, { threshold: 500 }).keys.length, 8);
  assert.throws(() => make(13, { threshold: 200 }));
  assert.equal(make(13, { category: "サイクル安打" }).keys.length, 78);
});
test("ドラフト制度と代表の交代", () => {
  for (let year = 2000; year <= 2026; year++) {
    const n = make(11, { year }).keys.length;
    assert.ok(n >= 1);
    if (year >= 2008) assert.equal(n, 12);
  }
  assert.equal(make(11, { year: 2023, category: "競合1位" }).keys.length, 7);
  for (const k of [
    "WBC2023",
    "五輪2020",
    "アジアプロ野球2023",
    "プレミア122019",
  ])
    assert.ok(make(12, { category: k }).keys.length >= 24);
  assert.equal(
    sets.WBC2023.some((x) => x.name === "栗林良吏"),
    false,
  );
  assert.equal(sets.WBC2023.length, 30);
});
test("背番号0・12球団横断・5x5", () => {
  assert.equal(tigers.filter((a) => a.no === "0").length, 1);
  assert.equal(make(4, { mode: "12球団横断" }).keys.length, 12);
  let q = make(4, { mode: "ビンゴ" });
  assert.equal(q.keys.length, 25);
  for (let i = 0; i < 5; i++) play(q, { value: q.keys[i].name });
  assert.equal(q.done, true);
});
test("本人名、重複人物、明確な選手データ", () => {
  assert.ok(players.length >= 3100);
  assert.equal(index.has("大勢"), false);
  assert.equal(index.has("翁田大勢"), true);
  assert.equal(normalize(" やまもと　ヨシノブ"), "やまもとよしのぶ");
  for (const p of players)
    for (const a of Object.values(p.stats)) {
      assert.ok(a.at(-1).y === 0);
      assert.ok(a.every((s) => Number.isInteger(s.y) && s.y <= 2026));
    }
});
