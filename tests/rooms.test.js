import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { service } from "../server/service.js";
import { local } from "../scripts/local.js";
import { templates } from "../server/social.js";
import { index } from "../server/facts.js";
import { make, matched } from "../server/engine.js";
test("投稿10形式・公開範囲とルームの手番処理", async (t) => {
  const db = await local();
  t.after(() => db.close());
  const a = randomUUID(),
    b = randomUUID(),
    c = randomUUID();
  const call = (uid, op, p = {}) =>
    db.transaction((tx) =>
      service(tx, { uid, admin: false, fresh: false }, { op, ...p }),
    );
  for (const uid of [a, b, c]) {
    await db.query("insert into auth.users values($1)", [uid]);
    await call(uid, "profile", { profile: { name: "検証専用" } });
  }
  const { code } = await call(a, "match", { create: true, id: 22 });
  await call(b, "match", { code, join: true });
  await assert.rejects(call(c, "match", { code, join: true }));
  await assert.rejects(
    call(b, "match", {
      code,
      turn: 0,
      request: randomUUID(),
      action: { value: "大谷翔平" },
    }),
  );
  const req = {
    code,
    turn: 0,
    request: randomUUID(),
    action: { value: "大谷翔平" },
  };
  for (let i = 0; i < 2; i++)
    assert.equal((await call(a, "match", req)).turn, 1);
  await assert.rejects(call(a, "match", { ...req, request: randomUUID() }));
  assert.equal((await call(b, "match", { code })).mine, true);
  await call(b, "match", { code, leave: true });
  assert.equal((await call(a, "match", { code })).ended, true);
  const room = await call(a, "match", {
    create: true,
    id: 1,
    friend: "大谷翔平",
  });
  const view = await call(b, "match", { join: true, code: room.code });
  assert.ok(!JSON.stringify(view).includes("大谷"));
  assert.equal(
    (
      await call(b, "match", {
        code: room.code,
        action: { value: "大谷翔平" },
        turn: 0,
        request: randomUUID(),
      })
    ).ended,
    true,
  );
  for (const type of templates) {
    const answers =
      type === "マス埋め"
        ? "巨人,阪神,広島,中日"
        : ["大量入力", "並べ替え"].includes(type)
          ? "○\n×"
          : "○";
    const options = type === "比較" ? "○\n×" : "○\n×\n△\n□";
    const x = await call(a, "savePost", {
      config: { title: "検証", type, prompt: type, answers, options },
    });
    await assert.rejects(call(b, "start", { ...x, request: randomUUID() }));
    const attempt = await call(a, "start", { ...x, request: randomUUID() });
    const submit = (action) =>
      call(a, "answer", {
        attempt: attempt.attempt,
        request: randomUUID(),
        action,
      });
    let res;
    if (type === "マス埋め") {
      const q = make(21, { size: 2, axes: answers.split(",") });
      for (let i = 0; i < 4; i++) {
        const id = q.keys[i].find(
          (k) =>
            !q.used.includes(k) &&
            matched(
              q.keys
                .slice(i + 1)
                .map((ids) =>
                  ids.filter((p) => !q.used.includes(p) && p !== k),
                ),
            ),
        );
        q.used.push(id);
        res = await submit({ cell: i, value: index.get(id).name });
      }
    } else if (type === "大量入力") {
      await submit({ value: "○" });
      res = await submit({ value: "×" });
    } else
      res = await submit({ value: type === "並べ替え" ? ["○", "×"] : "○" });
    assert.equal(res.result.correct, true, type);
    await call(a, "posts", { id: x.post, publish: x.rev });
    let live = (await call(b, "posts")).find((p) => p.id === x.post);
    assert.equal(live.config.answers, undefined);
    await call(a, "posts", { hide: x.post });
    await assert.rejects(
      call(b, "start", { post: x.post, request: randomUUID() }),
    );
  }
  assert.equal((await call(a, "home")).totals.xp, 0);
});
