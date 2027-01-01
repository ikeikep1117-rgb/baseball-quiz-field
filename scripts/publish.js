import fs from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { Firestore } from "@google-cloud/firestore";
import { pathToFileURL } from "node:url";
import coverage from "../data/coverage.json" with { type: "json" };
export async function publish(db) {
  const files = ["field", "names", "moves", "teams", "coverage"];
  const manifest = {
    version: coverage.summary.version,
    summary: coverage.summary,
    files: {},
  };
  for (const file of files) {
    const raw = fs.readFileSync("data/" + file + ".json");
    const sha256 = createHash("sha256").update(raw).digest("hex");
    const bytes = gzipSync(raw);
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 700000) {
      const name = file + "-" + sha256 + "-" + chunks.length;
      const doc = db.collection("datasetChunks").doc(name);
      const payload = bytes.subarray(i, i + 700000);
      const old = await doc.get();
      if (!old.exists) await doc.create({ file, payload });
      chunks.push(doc);
    }
    const saved = await db.getAll(...chunks);
    const recovered = gunzipSync(
      Buffer.concat(saved.map((x) => x.data().payload)),
    );
    if (!raw.equals(recovered)) throw Error(file + " 取込不一致");
    manifest.files[file] = {
      sha256,
      chunks: chunks.map((x) => x.id),
      bytes: bytes.length,
    };
  }
  const release = createHash("sha256")
    .update(JSON.stringify(manifest))
    .digest("hex")
    .slice(0, 16);
  const batch = db.batch();
  batch.set(db.doc("releases/" + release), manifest);
  batch.set(db.doc("config/dataset"), { release, ...manifest });
  await batch.commit();
  return {
    release,
    version: manifest.version,
    bytes: Object.values(manifest.files).reduce((sum, x) => sum + x.bytes, 0),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT;
  if (
    !projectId ||
    (!process.env.FIRESTORE_EMULATOR_HOST &&
      projectId !== "baseball-quiz-field-bqf")
  )
    throw Error("対象プロジェクトを確認してください");
  const db = new Firestore({ projectId });
  try {
    console.log(await publish(db));
  } finally {
    await db.terminate();
  }
}
