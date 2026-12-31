import data from "../data/field.json" with { type: "json" };
import { local } from "./local.js";
import pg from "pg";
export async function ingest(db, d = data) {
  return db.transaction(async (tx) => {
    const query = async (s, v = []) => (await tx.query(s, v)).rows;
    await query("set local search_path=bqf,public");
    const v = d.version;
    if (
      new Set(d.players.map((x) => x.id)).size !== d.players.length ||
      !d.players.length ||
      d.sets.WBC.length !== 30
    )
      throw Error("候補の重複または欠損");
    const previous = await query(
      "select count(*) from people where version in (select version from dataset_versions where active)",
    );
    await query(
      "insert into dataset_versions(version,sources) values($1,$2) on conflict do nothing",
      [v, JSON.stringify(d.sources)],
    );
    for (let i = 0; i < d.players.length; i += 80) {
      const batch = d.players.slice(i, i + 80);
      await query(
        "insert into people select $1,p->>'id',p->>'name',p->>'reading',p-'stats' from jsonb_array_elements($2) p on conflict do nothing",
        [v, JSON.stringify(batch)],
      );
      const rows = batch.flatMap((p) =>
        Object.entries(p.stats).flatMap(([role, a]) =>
          a.map((s) => [p.id, s.y, s.t, role, s]),
        ),
      );
      await query(
        "insert into seasons select $1,p->>0,(p->>1)::smallint,p->>2,p->>3,p->4 from jsonb_array_elements($2) p on conflict do nothing",
        [v, JSON.stringify(rows)],
      );
    }
    for (const [k, a] of Object.entries({ ...d.sets, awards: d.seasons }))
      await query(
        "insert into records select $1,$2,n,r from jsonb_array_elements($3) with ordinality t(r,n) on conflict do nothing",
        [v, k, JSON.stringify(a)],
      );
    const [r] = await query(
      "select (select count(*) from people where version=$1) people, (select count(*) from seasons where version=$1) seasons, (select count(*) from records where version=$1) records",
      [v],
    );
    if (
      +r.people !== d.players.length ||
      +r.records !==
        d.seasons.length +
          Object.values(d.sets).reduce((n, a) => n + a.length, 0) ||
      +r.seasons !==
        d.players.flatMap((p) => Object.values(p.stats).flat()).length
    )
      throw Error("取込結果が一致しません");
    await query("update dataset_versions set active=false where active");
    await query("update dataset_versions set active=true where version=$1", [
      v,
    ]);
    return { previous: +previous[0].count, version: v, ...r };
  });
}
if (process.argv[1]?.endsWith("import.js")) {
  const prod = process.argv.includes("--remote");
  if (prod && !process.env.DATABASE_URL) throw Error("DATABASE_URL が必要です");
  const db = prod
    ? new pg.Client({ connectionString: process.env.DATABASE_URL })
    : await local(".local/postgres");
  if (prod) {
    await db.connect();
    db.transaction = async (f) => {
      await db.query("begin");
      try {
        let v = await f(db);
        await db.query("commit");
        return v;
      } catch (e) {
        await db.query("rollback");
        throw e;
      }
    };
  }
  try {
    console.log(await ingest(db));
  } finally {
    prod ? await db.end() : await db.close();
  }
}
