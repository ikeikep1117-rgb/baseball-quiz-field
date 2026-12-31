import fs from "node:fs";
import audit from "../.local/audit.json" with { type: "json" };
import db from "../data/field.json" with { type: "json" };
const { version, players, sets, seasons } = db;
if (audit.length !== 324) throw Error("全対象の監査結果が必要です");
const byYear = audit.map(
  ({ year, team, checkBoth, expected, missing, additional, found, page }) => {
    const observed = players.filter((p) =>
      Object.values(p.stats)
        .flat()
        .some((s) => s.y === year && s.t === team),
    ).length;
    if (found != null && observed !== found)
      throw Error(
        "照合結果が古いため scripts/audit.js --cached を実行してください",
      );
    return {
      year,
      team,
      page,
      observed,
      sourceCount: checkBoth ? expected : null,
      missing: checkBoth ? missing.length : null,
      extra: checkBoth ? additional.length : null,
      roster: !!sets["roster" + year + team],
    };
  },
);
const complete = byYear.filter((r) => r.sourceCount);
const summary = {
  version,
  people: players.length,
  reading: players.filter((x) => x.reading).length,
  entries: players.flatMap((x) => Object.values(x.stats).flat()).length,
  years: byYear.length,
  compared: complete.length,
  exact: complete.filter((x) => !x.extra && !x.missing).length,
  missing: complete.reduce((n, x) => n + x.missing, 0),
  extra: complete.reduce((n, x) => n + x.extra, 0),
  rosters: byYear.filter((x) => x.roster).length,
  managers: sets.managers.length,
  awards: seasons.length,
};
console.log(summary);
fs.writeFileSync("data/coverage.json", JSON.stringify({ summary, byYear }));
