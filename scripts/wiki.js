import * as cheerio from "cheerio";
import fs from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
fs.mkdirSync(".local/cache", { recursive: true });
export async function wiki(title) {
  const path = ".local/cache/" + title.replace(/[\\/:*?"<>|]/g, "_");
  if (!fs.existsSync(path)) {
    await delay(1100);
    const r = await fetch(
      "https://ja.wikipedia.org/wiki/" + encodeURIComponent(title),
      {
        headers: {
          "user-agent":
            "BaseballQuizField/0.1 (https://github.com/ikeikep1117-rgb/baseball-quiz-field) Node.js",
        },
        signal: AbortSignal.timeout(25000),
      },
    );
    if (!r.ok) {
      if (r.status === 429) await delay(60000);
      throw Error(title + " " + r.status);
    }
    fs.writeFileSync(path, await r.text());
  }
  return cheerio.load(fs.readFileSync(path, "utf8"));
}
if (process.argv[1]?.endsWith("wiki.js"))
  for (const t of process.argv.slice(2)) {
    try {
      const $ = await wiki(t);
      console.log(
        t,
        $("title").text(),
        $("link[rel=dc\\:isVersionOf]").attr("href"),
        $("body").text().trim().slice(0, 115),
      );
      $("table.wikitable")
        .slice(0, 8)
        .each((i, t) =>
          console.log(
            i,
            $(t).find("tr").length,
            $(t).text().replace(/\s+/g, " ").slice(0, 99),
          ),
        );
    } catch (e) {
      console.log(e.message);
    }
  }
