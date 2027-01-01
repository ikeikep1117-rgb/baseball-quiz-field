import { authenticate, database } from "../server/firebase.js";
import { fireService } from "../server/fire-service.js";
import { version } from "../server/facts.js";
async function loginConfigured() {
  const key = process.env.VITE_FIREBASE_API_KEY?.trim();
  if (!key) return false;
  try {
    const response = await fetch(
      "https://identitytoolkit.googleapis.com/v1/projects?key=" +
        encodeURIComponent(key),
      { signal: AbortSignal.timeout(4000) },
    );
    const status = await response.json();
    if (response.ok)
      return !!status.authorizedDomains?.includes(
        "baseball-quiz-field.vercel.app",
      );
    if (status.error?.message === "CONFIGURATION_NOT_FOUND") return false;
  } catch {}
  return null;
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.method === "GET") {
    // ログイン可否は、資料の版切替やFirestoreの読取枠から独立して判定する。
    if (req.query?.check === "login") {
      const loginDomainReady = await loginConfigured();
      if (loginDomainReady !== null)
        res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
      return res.json({ loginDomainReady });
    }
    try {
      const config = await database().doc("config/dataset").get();
      if (config.get("version") !== version) throw Error("version");
      const loginDomainReady = await loginConfigured();
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
      return res.json({ ready: true, version, loginDomainReady });
    } catch (e) {
      console.error("Firebase readiness", e.code || e.name);
      return res.status(503).json({ ready: false });
    }
  }
  if (req.method !== "POST") return res.status(405).end();
  if (
    !req.headers["content-type"]?.startsWith("application/json") ||
    !req.body ||
    JSON.stringify(req.body).length > 260000
  )
    return res.status(400).json({ error: "入力内容を確認してください" });
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  const user = token && (await authenticate(token).catch(() => null));
  if (!user)
    return res.status(401).json({ error: "Googleで再ログインしてください" });
  try {
    const value = await fireService(database(), user, req.body);
    return res.json(value);
  } catch (e) {
    if (e.code || !/[ぁ-龥]/.test(e.message)) {
      console.error("field", e.code || e.name);
      return res.status(503).json({
        error: "接続できませんでした。しばらく待って再度お試しください。",
      });
    }
    return res.status(400).json({ error: e.message });
  }
}
