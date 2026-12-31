import { wiki } from "./wiki.js";
import { table, compact } from "./table.js";
import audit from "../.local/audit.json" with { type: "json" };
import fs from "node:fs";
const redirects = JSON.parse(fs.readFileSync("data/redirects.json"));
const ids = new Map(audit.map((x) => [x.page.slice(6), x.team]));
const seen = new Map();
for (const { page, year, team, error } of audit) {
  if (error || year > 2026) continue;
  const $ = await wiki(page);
  $("table")
    .filter((_, e) => compact($(e).text()).includes("前所属区分"))
    .each((_, el) => {
      for (const row of table($, el))
        for (let i of [0, 4]) {
          if (!row[i + 3] || !/^\d{1,2}$/.test(row[i].v)) continue;
          const [num, player, other, kind] = row.slice(i, i + 4);
          const c = ids.get(other.v),
            type = kind.v.replace(/^FA人的補償$/, "人的補償");
          if (
            !c ||
            c === team ||
            !player.ref ||
            !player.v ||
            ![
              "FA移籍",
              "人的補償",
              "現役ドラフト",
              "トレード",
              "金銭トレード",
              "自由契約",
            ].includes(type)
          )
            continue;
          const from = i ? team : c,
            to = i ? c : team,
            ref = redirects[player.ref] || player.ref;
          const k = [year, type, from, to, ref].join("/");
          let x = seen.get(k) || { from, to, type, year, name: player.v, ref };
          if (!i) x.name = player.v;
          x[i ? "departure" : "arrival"] = page;
          seen.set(k, x);
        }
    });
}
const list = [...seen.values()].filter(
  (a) => a.departure && a.arrival && a.name.length >= 2,
);
console.log(
  Object.entries(Object.groupBy(list, (a) => a.type)).map(([k, v]) => [
    k,
    v.length,
  ]),
);
fs.writeFileSync(".local/moves.json", JSON.stringify(list));
const group = Object.groupBy(list, (x) =>
  [x.year, x.type, x.from, x.to].join("/"),
);
const events = [];
for (const a of Object.values(group)) {
  const { year, type, from, to } = a[0],
    names = a.map((x) => x.name);
  if (
    names.some((n) => n.includes("・") || n.includes("→")) ||
    new Set(names).size !== a.length
  )
    continue;
  const pair =
    group[[year, type === "人的補償" ? "FA移籍" : type, to, from].join("/")];
  if (type === "人的補償" && pair?.length !== 1) continue;
  if (type === "トレード" && (!pair || pair.some((x) => x.name.includes("・"))))
    continue;
  const other = ["人的補償", "トレード"].includes(type)
    ? pair.map((x) => x.name).join("・")
    : null;
  events.push({
    row: [year, type, from, to, names.join("・"), other],
    pages: [a[0].arrival, a[0].departure],
    refs: Object.fromEntries(
      [...a, ...(pair || [])].map((x) => [x.name, x.ref]),
    ),
  });
}
console.log(events.length);
fs.writeFileSync("data/moves.json", JSON.stringify(events));
