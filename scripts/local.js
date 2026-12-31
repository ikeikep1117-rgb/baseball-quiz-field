import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
export async function local(path) {
  const db = new PGlite(path);
  if (
    !(await db.query("select to_regclass('bqf.profiles') as name")).rows[0].name
  ) {
    await db.exec(
      "create schema auth;create table auth.users(id uuid primary key);",
    );
    await db.exec(fs.readFileSync("supabase/migrations/001_field.sql", "utf8"));
  }
  return db;
}
