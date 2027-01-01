import { Firestore } from "@google-cloud/firestore";
import { IdentityPoolClient } from "google-auth-library";
import { getVercelOidcToken } from "@vercel/oidc";
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { createHash } from "node:crypto";
export const projectId = "baseball-quiz-field-bqf";
const audience =
  "//iam.googleapis.com/projects/688490383993/locations/global/workloadIdentityPools/bqf-production/providers/vercel";
let firestore;
export function database() {
  if (
    process.env.VERCEL_ENV !== "production" ||
    process.env.FIRESTORE_EMULATOR_HOST ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST
  )
    throw Error("本番の接続設定を確認してください");
  if (!firestore) {
    const authClient = new IdentityPoolClient({
      audience,
      subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
      token_url: "https://sts.googleapis.com/v1/token",
      subject_token_supplier: {
        getSubjectToken: async () => getVercelOidcToken(),
      },
      scopes: ["https://www.googleapis.com/auth/datastore"],
    });
    firestore = new Firestore({ projectId, authClient, preferRest: true });
  }
  return firestore;
}
export async function authenticate(token) {
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST)
    throw Error("認証設定を確認してください");
  const app = getApps()[0] || initializeApp({ projectId });
  const claims = await getAuth(app).verifyIdToken(token);
  if (
    claims.firebase?.sign_in_provider !== "google.com" ||
    !claims.email_verified ||
    !claims.email
  )
    throw Error("Googleでログインしてください");
  return {
    uid: claims.uid,
    emailHash: createHash("sha256")
      .update(claims.email.toLowerCase())
      .digest("hex"),
    fresh: Date.now() / 1000 - claims.auth_time < 300,
  };
}
