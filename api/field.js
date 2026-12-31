import pg from "pg";
import { createClient } from "@supabase/supabase-js";
import { service } from "../server/service.js";
let pool;
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const {
    VITE_SUPABASE_URL: url = process.env.SUPABASE_URL,
    VITE_SUPABASE_PUBLISHABLE_KEY: key = process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY,
    DATABASE_URL = process.env.POSTGRES_URL,
    OWNER_UID,
  } = process.env;
  if (req.method !== "POST") return res.status(405).end();
  if (!url || !key || !DATABASE_URL)
    return res
      .status(503)
      .json({ error: "認証とデータベースの接続準備中です。" });
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token)
    return res.status(401).json({ error: "Googleログインが必要です" });
  let db;
  try {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const {
      data: { user },
      error,
    } = await client.auth.getUser(token);
    if (error || !user || user.app_metadata.provider !== "google")
      return res.status(401).json({ error: "Googleで再ログインしてください" });
    pool ??= new pg.Pool({
      connectionString: DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 6000,
    });
    db = await pool.connect();
    await db.query("begin");
    const v = await service(
      db,
      {
        uid: user.id,
        admin: user.id === OWNER_UID,
        fresh: Date.now() - Date.parse(user.last_sign_in_at) < 300000,
      },
      req.body,
    );
    await db.query("commit");
    return res.json(v);
  } catch (e) {
    if (db) await db.query("rollback").catch(() => {});
    return res
      .status(400)
      .json({
        error:
          e.code || !/[ぁ-龥]/.test(e.message)
            ? "処理できませんでした。接続と入力内容をご確認ください。"
            : e.message,
      });
  } finally {
    db?.release();
  }
}
