import audit from "../.local/audit.json" with { type: "json" };
import fs from "node:fs";
import { wiki } from "./wiki.js";
const todo = [...new Set(audit.flatMap((x) => x.missing || []))].filter(
  (n) => n && !/[\\/:*?"<>|]/.test(n) && !fs.existsSync(".local/cache/" + n),
);
console.log(todo.length);
for (const name of todo) {
  try {
    await wiki(name);
  } catch (e) {
    console.log(name, e.message);
  }
}
