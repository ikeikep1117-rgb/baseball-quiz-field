import { test } from "node:test";
import assert from "node:assert/strict";
import { make, matched } from "../server/engine.js";
import { play, result, expose } from "../server/judge.js";
import { cols, sound, index, players } from "../server/facts.js";
for (const id of [
  2, 7, 21, 1, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22,
])
  test("Q" + id + " 回答と確定", () => {
    const q = make(id);
    assert.ok(!("keys" in expose(q)));
    if (id === 21) {
      for (let i = 0; i < 9; i++) {
        const key = q.keys[i].find(
          (k) =>
            !q.used.includes(k) &&
            matched(
              q.keys
                .slice(i + 1)
                .map((a) => a.filter((x) => x !== k && !q.used.includes(x))),
            ),
        );
        play(q, { cell: i, value: index.get(key).name });
      }
    } else if (id === 22) {
      play(q, { value: index.get(q.keys[0]).name });
      assert.equal(q.used.length, 1);
      if (!q.done) play(q, { giveup: true });
    } else if (id >= 7 && id <= 14) {
      for (const k of q.keys) if (!q.done) play(q, { value: k.name });
    } else play(q, { value: q.keys.map((k) => k.name) });
    assert.equal(
      result(q).hits,
      q.keys.length * (id !== 22) + Number(id === 22),
    );
    assert.throws(() => play(q, { giveup: true }));
  });
test("比較・3回・表の列", () => {
  assert.equal(cols.野手.length, 19);
  assert.equal(cols.投手.length, 17);
  const q = make(2, { mode: "2人比較" });
  for (let i = 0; i < 3; i++) play(q, { value: "誤" });
  assert.equal(q.done, false);
  play(q, { cell: 1, value: q.keys[1].name });
  assert.equal(result(q).hits, 1);
});
test("一括・同姓・再入力", () => {
  let q = make(7);
  play(q, { value: "マツイ" });
  assert.equal(Object.keys(q.found).length, 2);
  play(q, { value: "松井" });
  assert.equal(q.feedback, "回答済み");
});
test("質問権と誤答", () => {
  let q = make(1);
  for (let i = 0; i < 5; i++) play(q, { ask: { field: "投手" } });
  play(q, { value: "不正解" });
  assert.equal(q.view.questions, 6);
  assert.equal(q.log.length, 5);
  play(q, { ask: { field: "左打ち" } });
  assert.equal(q.log.length, 6);
});
test("割り当てと読み", () => {
  assert.equal(matched([["a"], ["a"]]), false);
  assert.equal(matched([["b", "a"], ["b"]]), true);
  assert.equal(sound("ぱぴぷぺぽっャー"), "はひふへほつや");
  assert.equal(new Set(players.map((p) => p.id)).size, players.length);
});
