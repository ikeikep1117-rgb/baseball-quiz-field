import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID as rid } from "node:crypto";
import { emulator } from "./local.js";
import { fireService } from "../../server/fire-service.js";
import { service, jst, period } from "../../server/service.js";
test("JST", () => {
  assert.equal(jst(Date.parse("2026-12-31T15:00:00Z")), "2027-01-01");
  assert.equal(jst(Date.parse("2026-12-31T14:59:59Z")), "2026-12-31");
  assert.equal(
    period("週", Date.parse("2026-12-30T00:00:00Z")),
    "2026-12-27T15:00:00.000Z",
  );
});
test("Firestore アカウント・権限・同時開始・二重回答・結果・投稿・大会", async () => {
  const db = emulator(),
    a = rid(),
    b = rid();

  const call = (uid, op, p = {}) =>
    fireService(db, { uid, admin: uid === a, fresh: true }, { op, ...p });
  for (const uid of [a, b])
    await call(uid, "profile", { profile: { name: "テスト" } });
  const h = await call(b, "home");
  assert.equal(h.admin, false);
  await assert.rejects(call(b, "admin"));
  await call(a, "admin");
  const req = {
    id: 2,
    request: rid(),
    options: { mode: "デイリー" },
    day: jst(),
  };
  const [x, y] = await Promise.all([
    call(a, "start", req),
    call(a, "start", req),
  ]);
  assert.equal(x.attempt, y.attempt);
  await assert.rejects(call(a, "start", { ...req, request: rid() }));
  assert.deepEqual((await call(b, "start", req)).view, x.view);
  const reply = {
    attempt: x.attempt,
    request: rid(),
    action: { giveup: true },
  };
  await assert.rejects(call(b, "answer", reply));
  const r = await call(a, "answer", reply);
  assert.equal((await call(a, "answer", reply)).result.total, r.result.total);
  assert.equal((await call(a, "home")).totals.plays, 1);
  for (let metric = 0; metric < 8; metric++)
    for (const period of ["日", "週", "月", "年", "累計"])
      await call(b, "rank", { metric, period });
  const token = await call(a, "share", { attempt: x.attempt });
  assert.equal((await call(b, "shared", token)).answers, undefined);
  const c = await call(a, "chat");
  let room = c.rooms[0].id;
  const m = await call(a, "chat", {
    room,
    send: "テスト",
    options: ["a", "b"],
  });
  for (const choice of [0, 1])
    await call(b, "chat", { room, vote: m.messages[0].id, choice });
  assert.equal((await call(a, "chat", { room })).messages[0].votes.length, 1);
  let post = await call(a, "savePost", {
    config: { title: "テスト", prompt: "確認", type: "○×", answers: "○" },
  });
  await assert.rejects(call(a, "posts", { publish: 1, id: post.post }));
  let t = await call(a, "start", { ...post, request: rid() });
  await call(a, "answer", {
    attempt: t.attempt,
    request: rid(),
    action: { value: "○" },
  });
  await call(a, "posts", { publish: 1, id: post.post });
  assert.equal((await call(b, "posts"))[0].config.answers, undefined);
  assert.equal((await call(b, "home")).latest[0].id, post.post);
  assert.equal((await call(b, "home")).posts.length, 0);
  await call(a, "posts", { hide: post.post });
  assert.deepEqual((await call(b, "home")).latest, []);
  const msg = await call(b, "chat", { send: "管理削除" });
  const target = msg.messages.at(-1).id;
  await assert.rejects(call(a, "chat", { remove: target }));
  await call(a, "admin", {
    change: { type: "message", target, reason: "削除検査" },
  });
  const feed = await call(b, "chat", {
    revision: msg.revision,
    roomCount: msg.rooms.length,
  });
  assert.deepEqual(
    feed.messages.map((x) => x.body),
    ["テスト"],
  );
  assert.ok(
    (
      await call(a, "chat", {
        revision: feed.revision,
        roomCount: feed.rooms.length,
      })
    ).unchanged,
  );
  await call(b, "chat", { create: "検査ルーム" });
  await call(b, "chat", { send: "退会確認" });
  assert.equal((await call(a, "chat")).rooms.length, 3);

  let e = await call(a, "events", {
    create: {
      name: "テスト",
      starts: new Date(Date.now() - 10000),
      ends: new Date(Date.now() + 10000),
      id: 19,
    },
  });
  let comp = await call(b, "start", {
    competition: e.events[0].code,
    request: rid(),
  });
  let out = await call(b, "answer", {
    attempt: comp.attempt,
    request: rid(),
    action: { giveup: true },
  });
  assert.equal(out.result.answers, undefined);
  await call(a, "events", { code: e.events[0].code });
  const profile = (await call(b, "home")).profile;
  await assert.rejects(call(b, "reset", { confirm: "invalid" }));
  await call(b, "reset", { confirm: profile.code });
  assert.equal((await call(b, "home")).totals.plays, 0);
  await call(b, "delete", { confirm: profile.code });
  assert.equal((await db.doc("accounts/" + b).get()).exists, false);
  const after = await call(a, "chat");
  assert.deepEqual(
    after.messages.map((x) => x.body),
    ["テスト"],
  );
  assert.equal(after.rooms.length, 2);
  await db.terminate();
});
