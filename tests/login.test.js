import { test } from "node:test";
import assert from "node:assert/strict";
import handler from "../api/field.js";

test("本番DBへの接続なしでGoogleのドメイン判定と未認証拒否が動く", async (t) => {
  const prev = process.env.VITE_FIREBASE_API_KEY;
  t.after(() => {
    if (prev === undefined) delete process.env.VITE_FIREBASE_API_KEY;
    else process.env.VITE_FIREBASE_API_KEY = prev;
  });
  process.env.VITE_FIREBASE_API_KEY = "unit-test";
  let domains = ["baseball-quiz-field.vercel.app"];
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ authorizedDomains: domains }),
  );
  const res = {
    setHeader() {},
    status(c) {
      this.code = c;
      return this;
    },
    json(data) {
      return data;
    },
  };
  const req = { method: "GET", query: { check: "login" } };
  assert.deepEqual(await handler(req, res), { loginDomainReady: true });
  domains = [];
  assert.deepEqual(await handler(req, res), { loginDomainReady: false });
  await handler(
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: { op: "home" },
    },
    res,
  );
  assert.equal(res.code, 401);
});
