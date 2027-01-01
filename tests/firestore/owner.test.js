import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { emulator } from "./local.js";
import { fireService } from "../../server/fire-service.js";
import { publish } from "../../scripts/publish.js";
import { version } from "../../server/facts.js";
test("管理者の初回紐付けと別UIDの拒否", async (t) => {
  const db = emulator();
  t.after(() => db.terminate());
  const owner = db.doc("config/owner");
  const hash = randomUUID();
  await owner.create({ hash });
  const create = async (emailHash) => {
    const uid = randomUUID();
    const call = (op, data) =>
      fireService(db, { uid, emailHash }, { op, ...data });
    assert.deepEqual(await call("home"), { newUser: true });
    await call("profile", { profile: { name: "検証" } });
    return { uid, call };
  };
  const user = await create(randomUUID());
  await assert.rejects(user.call("admin"));
  assert.deepEqual((await owner.get()).data(), { hash });
  const first = await create(hash);
  assert.ok((await first.call("home")).admin);
  assert.deepEqual((await owner.get()).data(), { uid: first.uid });
  const other = await create(hash);
  assert.equal((await other.call("home")).admin, false);
  await assert.rejects(other.call("admin"));
  assert.deepEqual((await owner.get()).data(), { uid: first.uid });
});
test("配信データの再取込と原本の不一致を検知し、公開版の切替を防ぐ", async (t) => {
  const db = emulator();
  t.after(() => db.terminate());
  const initial = await publish(db);
  assert.equal(initial.version, version);
  const manifest = (await db.doc("config/dataset").get()).data();
  assert.equal(Object.keys(manifest.files).length, 5);
  assert.deepEqual(await publish(db), initial);
  const chunk = db.doc("datasetChunks/" + manifest.files.field.chunks[0]);
  await chunk.update({ payload: Buffer.from("invalid") });
  await assert.rejects(publish(db));
  assert.deepEqual((await db.doc("config/dataset").get()).data(), manifest);
});
