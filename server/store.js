import { deflateRawSync, inflateRawSync } from "node:zlib";
import { need } from "./engine.js";
const encode = (value) => deflateRawSync(JSON.stringify(value));
const decode = (snap) =>
  snap.exists ? JSON.parse(inflateRawSync(snap.get("body")).toString()) : null;
// 読み込みを先に完了し、送信直前に書き込みをまとめる。競合時は処理全体を再実行する。
export function transaction(db, fn) {
  return db.runTransaction(async (tx) => {
    const raw = new Map(),
      pending = new Map(),
      cache = new Map();
    function ref(table, id) {
      need(
        typeof id === "string" &&
          /^[a-zA-Z0-9_.:-]{1,240}$/.test(id) &&
          id !== "." &&
          id !== "..",
        "IDを確認してください",
      );
      return db.collection(table).doc(id);
    }
    async function get(table, id) {
      const doc = ref(table, id),
        path = doc.path;
      if (!cache.has(path)) cache.set(path, tx.get(doc).then(decode));
      return cache.get(path);
    }
    function put(table, id, value, tags = {}) {
      const doc = ref(table, id);
      cache.set(doc.path, value);
      pending.set(doc.path, { doc, value, tags });
    }
    async function list(table, filters = {}, n = null, newest = null) {
      let q = db.collection(table);
      for (const [key, value] of Object.entries(filters))
        q = q.where(key, "==", value);
      if (newest) q = q.orderBy(newest, "desc");
      if (n) q = q.limit(n);
      const docs = await tx.get(q),
        rows = new Map();
      for (const d of docs.docs) {
        if (!cache.has(d.ref.path)) cache.set(d.ref.path, decode(d));
        rows.set(d.id, await cache.get(d.ref.path));
      }
      for (const { doc, value, tags } of pending.values())
        if (doc.parent.id === table) {
          if (
            (!newest || tags[newest]) &&
            Object.keys(filters).every((key) => tags[key] === filters[key])
          )
            rows.set(doc.id, value);
          else rows.delete(doc.id);
        }
      return [...rows.values()].filter(Boolean);
    }
    const result = await fn({
      get,
      put,
      list,
      remove: (table, id) => put(table, id, null),
      tx,
      db,
      putRaw: (doc, value) => raw.set(doc, value),
    });
    for (const [doc, value] of raw) tx.set(doc, value);
    for (const { doc, value, tags } of pending.values()) {
      if (!value) {
        tx.delete(doc);
        continue;
      }
      const body = encode(value);
      need(body.length < 950000, "保存容量を超えました");
      tx.set(doc, { body, ...tags });
    }
    return result;
  });
}
