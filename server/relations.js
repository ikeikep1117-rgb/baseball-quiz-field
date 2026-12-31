import { players, clubsOf, sets, seasons, rows, uniq } from "./facts.js";
const facts = new Map();
function add(p, category, value) {
  if (!value) return;
  const key = category + "｜" + value;
  if (!facts.has(key)) facts.set(key, new Set());
  facts.get(key).add(p.id);
}
export const awardsById = new Map(),
  repsById = new Map();
for (const a of [
  ...seasons,
  ...Object.entries(sets)
    .filter(([k]) => k.includes("ベスト") || k.includes("グラブ"))
    .flatMap(([, a]) => a),
]) {
  const id = a.ref || a.name;
  if (!awardsById.has(id)) awardsById.set(id, []);
  awardsById.get(id).push(a);
}
for (const [k, a] of Object.entries(sets).filter(([k]) =>
  /^(WBC|プレミア12|五輪|アジアプロ野球)\d{4}$/.test(k),
))
  for (const row of a) {
    const id = row.ref || row.name;
    if (!repsById.has(id)) repsById.set(id, []);
    repsById.get(id).push(k);
  }
for (const p of players) {
  const clubs = clubsOf(p);
  for (const c of clubs) add(p, "所属", c);
  add(p, "出身地", p.bio.出身地?.match(/^.{2,3}?[都道府県]/)?.[0]);
  add(p, "出身校", p.bio.出身校);
  for (const a of awardsById.get(p.id) || []) add(p, "タイトル", a.key);
  for (const a of repsById.get(p.id) || []) add(p, "日本代表", a);
  if (
    p.teams.some((t) =>
      /ドジャース|ヤンキース|マリナーズ|レッドソックス|エンゼルス|パドレス|カブス|ブルージェイズ|メッツ|アスレチックス|レンジャーズ/.test(
        t,
      ),
    )
  )
    add(p, "MLB", "米球団への在籍記録あり");
  for (const n of uniq(rows(p).map((x) => x.no)))
    if (n) add(p, "背番号", n + "番");
  if (clubs.length > 1) add(p, "移籍", "NPB " + clubs.length + "球団で出場");
  for (const [k, vals] of [
    ["本塁打", [30, 100, 200, 300]],
    ["安打", [500, 1000, 1500, 2000]],
    ["勝利", [30, 50, 100, 150]],
    ["セーブ", [50, 100, 200]],
    ["盗塁", [50, 100, 200]],
  ]) {
    const s = (p.stats.投手 || p.stats.野手).at(-1);
    for (const n of vals)
      if (+s[k] >= n) add(p, "記録達成", "NPB通算" + k + n + "以上");
  }
}
export function relation(pool, odd, count, category, shuffle) {
  const map = new Map(pool.map((p) => [p.id, p]));
  const keys = shuffle(
    [...facts.keys()].filter(
      (k) =>
        (!category || k.startsWith(category + "｜")) &&
        facts.get(k).size >= count - (odd ? 1 : 0),
    ),
  );
  for (const key of keys) {
    const ids = facts.get(key);
    const part = shuffle([...ids].filter((id) => map.has(id))).slice(
      0,
      count - (odd ? 1 : 0),
    );
    if (part.length < count - (odd ? 1 : 0)) continue;
    if (!odd) {
      let alternatives = shuffle(
        [...facts.keys()].filter(
          (k) =>
            k !== key &&
            k.split("｜")[0] === key.split("｜")[0] &&
            !part.every((id) => facts.get(k).has(id)),
        ),
      ).slice(0, 3);
      if (alternatives.length < 3)
        alternatives.push(
          ...shuffle(
            [...facts.keys()].filter(
              (k) =>
                !alternatives.includes(k) &&
                !part.every((id) => facts.get(k).has(id)),
            ),
          ).slice(0, 3 - alternatives.length),
        );
      if (alternatives.length === 3)
        return {
          key,
          names: part.map((id) => map.get(id).name),
          options: shuffle([...alternatives, key]),
        };
      continue;
    }
    // Only use sets with one outlier across the collected positive attributes.
    const within = [...facts.values()]
      .map((set) => [set, part.filter((id) => set.has(id)).length])
      .filter(([, n]) => n === part.length - 1);
    const extra = pool.find(
      (p) => !ids.has(p.id) && !within.some(([set]) => set.has(p.id)),
    );
    if (extra) {
      const names = shuffle([
        ...part.map((id) => map.get(id).name),
        extra.name,
      ]);
      return { key, names, answer: extra.name };
    }
  }
  throw Error(
    "この人数と分類では一意な選択肢を作れません。人数か対象を変更してください。",
  );
}
export function valueFor(p, stat, metric) {
  const first = rows(p).map((s) => s.y);
  if (stat === "実働年数") return uniq(first).length;
  if (stat === "初出場年") return Math.min(...first);
  if (stat === "身長")
    return Number(p.bio.身長体重?.match(/(\d{3}(?:\.\d+)?)cm/)?.[1]);
  if (stat === "生年") return parseInt(p.bio.生年月日);
  if (stat === "ドラフト年度")
    return p.bio.ドラフト順位?.includes("ドラフト")
      ? parseInt(p.bio.ドラフト順位)
      : NaN;
  if (stat === "収録タイトル数") return (awardsById.get(p.id) || []).length;
  if (stat === "代表選出数") return (repsById.get(p.id) || []).length;
  return null;
}
