import test from "node:test";
import assert from "node:assert/strict";
import { local } from "../scripts/local.js";
import { ingest } from "../scripts/import.js";
import d from "../data/field.json" with { type: "json" };
test("専用スキーマ・RLS・匿名アクセス拒否・取込の再実行と不一致時のロールバック", async () => {
  const db = await local();
  try {
    const { rows: tables } = await db.query(
      "select tablename,rowsecurity from pg_tables where schemaname='bqf'",
    );
    assert.ok(tables.length > 20);
    assert.ok(tables.every((t) => t.rowsecurity));
    await db.exec("create role bqf_reader nologin; set role bqf_reader;");
    await assert.rejects(db.query("select * from bqf.profiles"), {
      code: "42501",
    });
    await db.exec("reset role");
    const first = await ingest(db);
    const second = await ingest(db);
    assert.equal(+second.previous, +first.people);
    assert.equal(second.records, first.records);
    const subset = {
      ...d,
      version: "test-rollback",
      players: d.players.slice(0, 1),
    };
    const p = structuredClone(subset.players[0]);
    const values = Object.values(p.stats)[0];
    values.push({ ...values[0] });
    await assert.rejects(ingest(db, { ...subset, players: [p] }), /取込結果/);
    const { rows } = await db.query(
      "select version,active from bqf.dataset_versions",
    );
    assert.deepEqual(rows, [{ version: d.version, active: true }]);
  } finally {
    await db.close();
  }
});
