import { Firestore } from "@google-cloud/firestore";
import { randomUUID } from "node:crypto";
export function emulator() {
  if (
    !/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST) ||
    process.env.VERCEL
  )
    throw Error("ローカルのFirestoreエミュレーターが必要です");
  return new Firestore({ projectId: "demo-bqf-" + randomUUID().slice(0, 10) });
}
