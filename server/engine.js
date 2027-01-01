import {
  version,
  players,
  index,
  sets,
  seasons,
  clubs,
  cols,
  rows,
  clubsOf,
  franchise,
  uniq,
  aliases,
  normalize,
  sound,
  tigers,
  managers,
  homers,
  rules,
  transfers,
  movedPlayer,
} from "./facts.js";
import { randomInt, createHash } from "node:crypto";
import { ruleBank } from "./rules.js";
import { relation, valueFor, awardsById, repsById } from "./relations.js";
import teams from "../data/teams.json" with { type: "json" };
import catalog from "../quiz-catalog.json" with { type: "json" };
export function need(
  cond,
  message = "条件に一致する検証済みのデータが不足しています。設定を変更してください。",
) {
  if (!cond) throw new Error(message);
}
export function shuffle(a) {
  let b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [b[j], b[i]] = [b[i], b[j]];
  }
  return b;
}
const pick = (a) => {
  need(a.length);
  return a[randomInt(a.length)];
};
const int = (x, n, max = 10000) => {
  x = Number(x ?? n);
  need(
    Number.isInteger(x) && x > 0 && x <= max,
    "指定できる範囲は1〜" + max + "です",
  );
  return x;
};
export function matched(cells) {
  const allocated = new Map();
  function visit(c, seen) {
    for (const id of c) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (!allocated.has(id) || visit(allocated.get(id), seen)) {
        allocated.set(id, c);
        return true;
      }
    }
    return false;
  }
  return cells.every((c) => visit(c, new Set()));
}
function grid(pool, o) {
  const size = o.mode === "巨大" ? 12 : int(o.size, 3, 12);
  need([2, 3, 4, 5, 12].includes(size));
  const giant = size === 12;
  const pairs = {};
  for (const p of pool) {
    const a = uniq(
      rows(p)
        .filter((s) => (!o.from || s.y >= o.from) && (!o.to || s.y <= o.to))
        .map((s) => franchise(s.t)),
    );
    for (const x of a)
      for (const y of a) if (x !== y) (pairs[x + y] ??= []).push(p.id);
  }
  for (let n = 0; n < (giant || o.axes ? 1 : 400); n++) {
    const order = o.axes || shuffle(clubs);
    const left = order.slice(0, size),
      top = giant ? left : order.slice(size, 2 * size);
    need(
      order.every((c) => clubs.includes(c)) &&
        uniq(order).length === order.length &&
        top.length === size,
      "球団の重複・不足があります",
    );
    const cells = [],
      keys = [];
    for (const [i, a] of left.entries())
      for (const [j, b] of top.entries()) {
        if (giant && j <= i) continue;
        cells.push([i, j]);
        keys.push(pairs[a + b] || []);
      }
    if (matched(keys))
      return {
        view: {
          format: "grid",
          prompt: "両方の球団で一軍出場した選手を答えよう",
          left,
          top,
          cells,
          giant,
        },
        keys,
        tries:
          o.mode === "エンドレス"
            ? null
            : o.mode === "サバイバル"
              ? 1
              : cells.length + 3,
      };
  }
  throw Error(
    size +
      "×" +
      size +
      "の全マスに異なる選手を割り当てられません。球団の組み合わせか絞り込みを変更してください。",
  );
}
const stats = (p, kind) => p.stats[kind]?.at(-1) || {};
const history = (p) =>
  p.teams.filter(
    (t) =>
      /ジャイアンツ|タイガース|ベイスターズ|カープ|スワローズ|ドラゴンズ|バファローズ|ブルーウェーブ|ホークス|ファイターズ|マリーンズ|イーグルス|ライオンズ|ホエールズ/.test(
        t,
      ) &&
      rows(p).some((r) => {
        const m = t.match(/\((\d{4})(-?)(\d{4})?\)/);
        return m && r.y >= +m[1] && r.y <= +(m[3] || (m[2] ? 2026 : m[1]));
      }),
  );
const histories = new Map(players.map((p) => [p, history(p).join()]));
const uniqueHistories = Object.groupBy(players, (p) => histories.get(p));
const awards = (p) =>
  [...(awardsById.get(p.id) || [])].sort((a, b) => a.y - b.y);
function hints(p) {
  const h = {
    ...p.bio,
    所属球団: clubsOf(p).join("・"),
    背番号: uniq(
      rows(p)
        .map((r) => r.no)
        .filter(Boolean),
    ).join("・"),
    タイトル: awards(p)
      .map((x) => x.y + " " + x.key)
      .join("、"),
  };
  let k = p.stats.投手 ? "投手" : "野手",
    stat = k === "投手" ? "勝利" : "本塁打";
  h.通算 = stat + " " + stats(p, k)[stat];
  h.キャリアハイ =
    stat + " " + Math.max(...p.stats[k].slice(0, -1).map((a) => +a[stat]));
  h.代表 = repsById.get(p.id)?.join("・");
  h.MLB = p.teams
    .filter((t) =>
      /ドジャース|ヤンキース|マリナーズ|レッドソックス|エンゼルス|パドレス|カブス|ブルージェイズ|メッツ|アスレチックス|レンジャーズ/.test(
        t,
      ),
    )
    .join(" → ");
  const episode = sets["サイクル安打"].find((x) => x.ref === p.id);
  if (episode)
    h.エピソード =
      "サイクル安打を達成" + (episode.y ? "（" + episode.y + "年）" : "");
  if (clubsOf(p).length > 1) h.移籍 = history(p).join(" → ");
  return Object.fromEntries(Object.entries(h).filter(([, v]) => v));
}
export const bulkTitles = [
  "最多本塁打",
  "首位打者",
  "最多打点",
  "最多安打",
  "最多盗塁",
  "最多勝利",
  "最優秀防御率",
  "最多セーブ投手",
  "最優秀中継ぎ投手",
  "最優秀選手",
  "最優秀新人",
  "沢村栄治賞",
  "最多奪三振",
  "最高出塁率",
  "月間MVP",
  "日本シリーズMVP",
  "日本シリーズ優秀選手",
  "オールスターMVP",
  "交流戦MVP",
  "交流戦優秀選手",
  "ゴールデングラブ",
];
function mass(id, o) {
  let a, title;
  if (id === 7) {
    const key = o.category || bulkTitles[0];
    need(bulkTitles.includes(key));
    const from = +o.from || (key === "月間MVP" ? 2012 : 2000),
      to = +o.to || 2026;
    need(
      Number.isInteger(from) &&
        Number.isInteger(to) &&
        from <= to &&
        from >= 2000 &&
        to <= 2026,
      "2000〜2026年の範囲で開始年と終了年を指定してください。",
    );
    const pool =
      key === "ゴールデングラブ"
        ? Object.entries(sets)
            .filter(([k]) => k.endsWith(key))
            .flatMap(([, a]) => a)
        : seasons;
    a = pool
      .filter((x) => x.key === key && x.y >= from && x.y <= to)
      .sort((x, y) => x.y - y.y);
    need(
      a.length,
      "指定期間に収録された受賞者はいません。交流戦は2005年からで、2020年は交流戦・オールスターともに中止です。",
    );
    title = from + "〜" + to + "年 " + key + "／セ・パ両リーグ";
  }
  if (id === 8) {
    const category = o.category || "2023阪神";
    need(
      Object.hasOwn(teams, category),
      "一軍出場者・背番号・投打の照合が終わっていない年度です。",
    );
    a = teams[category].roster;
    if (o.second) {
      const other = teams[o.second]?.roster;
      need(
        other && other[0].team !== a[0].team,
        "異なる2球団を指定してください。",
      );
      a = a.filter((x) => other.some((y) => x.ref === y.ref));
    }
    title =
      category +
      " 一軍出場選手" +
      (o.second ? " ／ " + o.second + "にも出場" : "");
  }
  if (id === 9) {
    const key = (o.year || 2023) + (o.category || "ベストナイン");
    a = sets[key];
    if (!a && /オールスター|交流戦/.test(key))
      need(
        false,
        "この年度の表彰はありません。交流戦は2005年からで、2020年は交流戦・オールスターともに中止です。",
      );
    title = key;
  }
  if (id === 10 || id === 13) {
    const stat = o.category || "本塁打",
      scope = o.metric || "通算";
    if (
      id === 13 &&
      [
        "サイクル安打",
        "三冠王",
        "投手三冠",
        "トリプルスリー",
        "完全試合",
        "無安打無得点",
      ].includes(stat)
    ) {
      const items = sets[stat].filter(
        (r) =>
          (!o.from || (r.y || parseInt(r.value)) >= o.from) &&
          (!o.to || (r.y || parseInt(r.value)) <= o.to),
      );
      need(items.length, "指定期間の達成者はいません。");
      return bulk(
        items,
        "NPB公式戦 " +
          stat +
          "達成者 ／ " +
          (o.from || 1936) +
          "〜" +
          (o.to || 2026) +
          "年",
      );
    }
    const ranked = sets[scope + stat];
    need(ranked?.length, "この記録のランキングは照合中です");
    const list = ranked.map((p) => ({
      ...p,
      team:
        p.team ||
        homers.find((x) => x.name === p.name)?.team ||
        (index.get(p.ref || p.name) &&
          clubsOf(index.get(p.ref || p.name)).join("・")) ||
        "NPB",
    }));
    const qualifications = ["打率", "防御率"].includes(stat)
      ? scope === "単年"
        ? " ／ 当時の規定到達者"
        : stat === "打率"
          ? " ／ 4000打数以上"
          : " ／ 2000投球回以上"
      : "";
    if (id === 10) {
      const n = int(o.count, 5);
      need(
        n <= list.length,
        "この部門の収録範囲は上位" +
          list.length +
          "行です。境界の同記録はすべて対象です。",
      );
      a = list.filter((x) => x.rank <= n);
      title =
        "NPB " +
        scope +
        stat +
        " TOP " +
        n +
        "（同記録は同順位）" +
        qualifications;
    } else {
      const threshold = Number(o.threshold ?? 500),
        low = stat === "防御率";
      need(
        Number.isFinite(threshold) && threshold > 0,
        "正の数値を指定してください",
      );
      const end = +list.at(-1).value;
      need(
        low ? threshold <= end : threshold >= end,
        "全員を照合できる範囲は" + end + (low ? "以下" : "以上") + "です。",
      );
      a = list
        .filter((x) => (low ? +x.value <= threshold : +x.value >= threshold))
        .map(({ rank, ...x }) => x);
      title =
        "歴代 NPB" +
        scope +
        stat +
        " " +
        threshold +
        (low ? "以下" : "以上") +
        qualifications;
    }
  }
  if (id === 11) {
    const y = Number(o.year || 2023);
    a = sets["draft" + y];
    need(a);
    if (o.category === "競合1位")
      a = a
        .filter((x) => x.bids > 1)
        .map((x) => ({ ...x, value: x.bids + "球団競合" }));
    if (o.category === "球団別1位") {
      const prefix = [
        "読売",
        "阪神",
        "横浜",
        "広島",
        "ヤクルト",
        "中日",
        "オリックス",
        "ホークス",
        "日本ハム",
        "ロッテ",
        "楽天",
        "西武",
      ][clubs.indexOf(o.club || "巨人")];
      a = Object.keys(sets)
        .filter((k) => /^draft\d{4}$/.test(k))
        .flatMap((k) => sets[k])
        .filter((x) => x.team.includes(prefix));
    }
    title =
      (o.category === "球団別1位" ? "2000〜2026" : y) +
      "年 ドラフト" +
      (o.category || "年度別1位") +
      " ／ 指名権獲得者・自由獲得枠を除く";
  }
  if (id === 12) {
    const event = o.category || "WBC2023";
    const events = Object.keys(sets).filter((k) =>
      /^(WBC|五輪|プレミア12|アジアプロ野球)\d{4}$/.test(k),
    );
    if (
      event === "収録WBC全大会" ||
      event === "複数回選出" ||
      event === "球団別"
    ) {
      a = events
        .filter((k) => event !== "収録WBC全大会" || k.startsWith("WBC"))
        .flatMap((k) =>
          sets[k].map((x) => ({ ...x, value: k + "　" + x.value })),
        );
      if (event === "複数回選出") {
        const g = Object.groupBy(a, (x) => x.ref || x.name);
        a = a.filter((x) => g[x.ref || x.name].length > 1);
      }
      if (event === "球団別") {
        const club = o.club || "巨人";
        a = a.filter((x) => x.team.includes(club === "巨人" ? "読売" : club));
      }
    } else a = sets[event];
    need(a);
    a = a.filter((x) => !o.position || x.pos === o.position);
    title =
      event.replace(/(\d{4})$/, " $1") +
      " 日本代表・収録大会の最終登録 " +
      (o.position || "");
  }
  if (id === 14) {
    const kind = o.category || "年度別",
      y = Number(o.year || 2023),
      from = Number(o.from || 2000),
      to = Number(o.to || 2026);
    if (kind === "通算勝利ランキング") {
      const count = int(o.count, 10, sets.managerWins.length);
      return bulk(
        sets.managerWins.filter((x) => x.rank <= count),
        "NPB監督 通算勝利 TOP " + count + "（2026年終了時・同数を含む）",
      );
    }
    if (kind === "侍ジャパン") {
      const team = sets.samurai.filter((x) => x.y >= from && x.y <= to);
      need(team.length, "指定期間に収録された大会がありません。");
      return bulk(
        team,
        from + "〜" + to + "年 日本代表の監督（収録大会の本大会で指揮）",
      );
    }
    const list = [
      ...sets.managers.map((p) =>
        p.name.includes("休→")
          ? { ...p, name: "松井稼頭央", ref: "松井稼頭央" }
          : { ...p, name: p.name.split("(")[0] },
      ),
      ...sets.changes,
    ];
    a = list.filter((p) =>
      kind === "年度別" ? p.y === y : p.y >= from && p.y <= to,
    );
    need(
      uniq(a.map((x) => x.y)).length ===
        (kind === "年度別" ? 1 : to - from + 1) &&
        Object.values(Object.groupBy(a, (x) => x.y)).every(
          (g) => uniq(g.map((p) => p.team)).length === 12,
        ),
      "全12球団の監督を照合できる範囲を選んでください。",
    );
    if (kind === "日本一" || kind === "リーグ優勝")
      a = a.filter((p) => (kind === "日本一" ? p.japan : p.champion));
    if (kind === "球団別")
      a = a.filter((p) => franchise(p.team) === (o.club || "巨人"));
    if (kind === "複数球団")
      a = a.filter(
        (p) =>
          uniq(a.filter((x) => p.name === x.name).map((x) => franchise(x.team)))
            .length > 1,
      );
    title =
      (kind === "年度別" ? y : from + "〜" + to) +
      "年 " +
      kind +
      "監督（収録の代行を含む）";
    a.sort((x, y) => x.y - y.y);
  }
  need(Array.isArray(a) && a.length);
  return bulk(a, title);
}
function bulk(a, title) {
  return {
    view: {
      format: "bulk",
      prompt: title,
      items: a.map(({ y, rank, team, value, no }) =>
        [rank && rank + "位", y, team, no && "#" + no, value]
          .filter(Boolean)
          .join("　"),
      ),
    },
    positions: a.map((p) => p.pos || index.get(p.ref)?.bio.守備位置),
    keys: a.map((p) => ({
      name: p.name,
      id: p.ref || p.name,
      names: aliases(p, true),
    })),
  };
}
const keyFor = (p) => ({ name: p.name, names: aliases(p), id: p.id });
const text = (prompt, keys, tries = 1, extra = {}) => ({
  view: { prompt, format: "text", ...extra },
  tries,
  keys,
});
const choice = (prompt, options, correct, why) => ({
  ...text(
    prompt,
    correct.split("|").map((name) => ({ name, names: [normalize(name)] })),
    1,
    { format: "choice", options, multi: correct.includes("|") },
  ),
  why,
});
function tableFor(p, o, kind) {
  const fields =
    o.mode === "一項目" ? [o.category || cols[kind][0]] : cols[kind];
  need(fields.every((f) => cols[kind].includes(f)));
  return {
    fields,
    kind,
    rows: p.stats[kind].map((r) => ({
      year: r.y || "通算",
      team: o.hideTeam ? "" : r.t,
      values: fields.map((k) => r[k] ?? "—"),
      top: fields.map((k) => r.top.includes(k)),
    })),
  };
}
function limit(pool, o) {
  return pool.filter(
    (p) =>
      (!o.role || p.stats[o.role]) &&
      (!o.position || p.bio.守備位置.includes(o.position)) &&
      (!o.nation || (p.nation === "日本") === (o.nation === "日本")) &&
      rows(p).some(
        (r) =>
          (!o.club || franchise(r.t) === o.club) &&
          (!o.league ||
            clubs
              .slice(o.league === "セ" ? 0 : 6, o.league === "セ" ? 6 : 12)
              .includes(franchise(r.t))) &&
          (!o.from || r.y >= o.from) &&
          (!o.to || r.y <= o.to),
      ),
  );
}
function ordinary(id, o, pool) {
  let n = 1,
    view;
  if (id === 1) {
    n = o.double ? 2 : 1;
    let people = o.friend
      ? o.friend
          .split("、")
          .map((a) => pool.find((p) => aliases(p).includes(normalize(a))))
      : pool.slice(0, n);
    need(
      people.length === n && people.every(Boolean) && uniq(people).length === n,
      "対象の選手をフルネームで指定してください。",
    );
    return {
      ...text("質問を重ねて、選手を特定しよう", people.map(keyFor), null, {
        format: "ask",
        questions: n * 5,
        columns: n,
      }),
      people: people.map((p) => p.id),
    };
  }
  if (id === 2) {
    n = o.mode === "2人比較" ? 2 : 1;
    const role =
      o.role ||
      (o.mode === "一項目" && o.category
        ? cols.投手.includes(o.category)
          ? "投手"
          : "野手"
        : pool[0]?.stats.投手
          ? "投手"
          : "野手");
    const eligible = pool.filter(
      (p) =>
        p.stats[role] &&
        +stats(p, role)[role === "投手" ? "登板" : "試合"] >= 5,
    );
    const tables = eligible.map((p) => tableFor(p, o, role));
    const strs = tables.map((t) => JSON.stringify(t.rows)),
      byStats = Object.groupBy(strs, (s) => s),
      unique = eligible
        .filter((p, i) => byStats[strs[i]].length === 1)
        .slice(0, n);
    need(unique.length === n);
    return {
      ...text("年度別成績から選手を当てよう", unique.map(keyFor), 3, {
        tables: unique.map((p) => tableFor(p, o, role)),
        columns: n,
      }),
      separate: true,
    };
  }
  if (id === 3 || id === 5) {
    const eligible =
      id === 3
        ? pool.filter(
            (p) =>
              clubsOf(p).length >= 2 &&
              history(p).length >= 2 &&
              uniqueHistories[histories.get(p)].length === 1,
          )
        : pool;
    let p = pick(eligible),
      h = hints(p);
    if (id === 5 && Object.keys(h).length < int(o.hints, 5, 16)) {
      p = eligible.find(
        (x) => Object.keys(hints(x)).length >= int(o.hints, 5, 16),
      );
      need(
        p,
        "指定した数のヒントがそろう選手がいません。ヒント数を減らしてください。",
      );
      h = hints(p);
    }
    if (id === 3)
      h = Object.fromEntries(
        Object.entries(h).filter(([k]) =>
          ["守備位置", "投打", "ドラフト順位", "背番号", "通算"].includes(k),
        ),
      );
    let max = id === 5 ? int(o.hints, 5, 16) : 5;
    return {
      ...text(
        id === 3
          ? "所属球団から選手を当てよう"
          : "好きなヒントを開いて選手を特定しよう",
        [keyFor(p)],
        id === 3 ? 1 : 3,
        {
          lines: id === 3 ? history(p) : [],
          hints: Object.keys(h),
          max: Math.min(max, Object.keys(h).length),
        },
      ),
      h,
    };
  }
  if (id === 4) {
    const y = Number(o.year || (o.mode === "12球団横断" ? 2024 : 2023));
    const all = uniq(
      players.flatMap((p) =>
        rows(p)
          .filter(
            (r) =>
              r.y === y &&
              r.no &&
              /^([1-9]?\d)$/.test(r.no) &&
              (!o.club || franchise(r.t) === o.club),
          )
          .map((r) => [p.id, r.t, r.no].join("|")),
      ),
    ).map((s) => {
      let [k, team, no] = s.split("|");
      return { p: index.get(k), team, no, y };
    });
    const inScope = new Set(pool);
    const options = all.filter(
      (x) =>
        inScope.has(x.p) &&
        all.filter((a) => a.team === x.team && x.no === a.no).length === 1 &&
        (teams[y + x.team]?.roster.filter((a) => a.no === x.no).length ?? 1) ===
          1,
    );
    if (["制覇", "ビンゴ", "12球団横断"].includes(o.mode)) {
      let a = (teams[y + (o.club || "阪神")]?.roster || []).filter(
        (x, _, list) =>
          x.no !== "00" && list.filter((a) => a.no === x.no).length === 1,
      );
      if (o.mode === "12球団横断") {
        a = options
          .filter((x) => x.no === String(o.number ?? 17))
          .map((x) => ({ ...x, name: x.p.name, ref: x.p.id }));
        need(
          a.length === 12,
          "この番号は12球団の着用・空き番号確認が未完了です。",
        );
      } else {
        need(a.length >= 25, "この年度の球団は全背番号の照合が未完了です。");
        if (o.mode === "ビンゴ") a = shuffle(a).slice(0, 25);
      }
      let b = bulk(a, o.mode + "／" + y + "年");
      b.view.format = o.mode === "ビンゴ" ? "bingo" : "bulk";
      b.keys = a.map((x) => ({ name: x.name, id: x.ref, names: aliases(x) }));
      return b;
    }
    const { p, team, no } = pick(options),
      reverse = o.mode === "逆問題";
    const ans = reverse ? no : p.name;
    const q = text(
      y +
        "年 " +
        team +
        "　" +
        (reverse ? p.name + " の背番号は？" : "この背番号の選手は？"),
      reverse ? [{ name: no, names: [no] }] : [keyFor(p)],
      1,
      { jersey: reverse ? "?" : no },
    );
    if (o.choice || o.mode === "早押し") {
      let others = uniq(
        shuffle(options).map((x) => (reverse ? x.no : x.p.name)),
      )
        .filter((v) => v !== ans)
        .slice(0, 3);
      need(others.length === 3);
      Object.assign(q.view, {
        format: "choice",
        options: shuffle([...others, ans]),
      });
    }
    if (o.mode === "早押し") q.view.seconds = 10;
    return q;
  }
  if (id === 6) {
    let eligible = pool
      .map((p) => [p, awards(p)])
      .filter(([p, a]) => a.length && rows(p).every((s) => s.y >= 2000));
    let [p, a] = pick(eligible);
    return text(
      "獲得歴から選手を当てよう（主要タイトル・B9・GG・短期決戦など）",
      [keyFor(p)],
      1,
      { lines: a.map((x) => [x.y, x.team, x.key, x.value, x.pos].join(" ")) },
    );
  }
  if (id === 15 || id === 18) {
    need(pool.length);
    if (id === 18 && o.category === "日本一の年代") {
      const count = int(o.items, 3, 12);
      const seasons = sets.managers.filter(
        (a) => a.japan && a.y >= (o.from || 2000) && a.y <= (o.to || 2026),
      );
      const selected = shuffle(
        Object.values(Object.groupBy(seasons, (s) => franchise(s.team))).map(
          (a) => a.sort((x, y) => x.y - y.y)[0],
        ),
      ).slice(0, count);
      need(
        count >= 2 && selected.length === count,
        "対象期間に日本一になった球団数が足りません。",
      );
      const options = selected.map((s) => s.team);
      selected.sort((a, b) => (o.asc ? a.y - b.y : b.y - a.y));
      return {
        ...text(
          Math.max(o.from || 2000, 2000) +
            "〜" +
            Math.min(o.to || 2026, 2026) +
            "年の期間内で初めて日本一になった年が" +
            (o.asc ? "古い" : "新しい") +
            "順に並べよう",
          selected.map((s) => ({ name: s.team, names: [normalize(s.team)] })),
          1,
          { format: "order", options },
        ),
        why: selected.map((s) => s.y + " " + s.team).join(" → "),
      };
    }
    if (id === 18 && o.category === "所属順") {
      let candidates = pool.filter(
        (p) => clubsOf(p).length === Number(o.items || 3),
      );
      const p = pick(candidates),
        a = uniq(
          rows(p)
            .sort((a, b) => a.y - b.y)
            .map((s) => franchise(s.t)),
        );
      return text(
        p.name + " のNPB初出場球団を古い順に並べよう",
        a.map((name) => ({ name, names: [normalize(name)] })),
        1,
        { format: "order", options: shuffle(a) },
      );
    }
    const field = o.category || "本塁打",
      kind = cols.投手.includes(field) ? "投手" : "野手",
      low = ["防御率", "WHIP"].includes(field);
    let data = pool
      .map((p) => {
        let a = p.stats[kind];
        const v =
          valueFor(p, field, o.metric) ??
          (o.metric === "2026年"
            ? a?.find((x) => x.y === 2026)?.[field]
            : o.metric === "キャリアハイ" && a
              ? (low ? Math.min : Math.max)(
                  ...a.slice(0, -1).map((x) => +x[field]),
                )
              : stats(p, kind)[field]);
        return { p, v };
      })
      .filter((x) => Number.isFinite(+x.v));
    const label = ["代表選出数", "収録タイトル数"].includes(field)
      ? "収録範囲の"
      : valueFor(pool[0], field, o.metric) != null
        ? ""
        : (o.metric || "NPB通算") + " ";
    if (id === 15) {
      let a = o.winner ? data.find((x) => x.p.id === o.winner) : pick(data);
      need(a);
      let b = pick(
        data
          .filter((x) => x !== a)
          .sort((x, y) => Math.abs(x.v - a.v) - Math.abs(y.v - a.v))
          .slice(0, [100, 50, 25, 10, 3][(o.level || 3) - 1]),
      );
      const win = +a.v === +b.v ? null : +a.v > +b.v !== low ? a : b;
      return {
        ...choice(
          label + field + " が" + (low ? "低い" : "多い") + "のは？",
          [a.p.name, b.p.name, "同じ"],
          win?.p.name || "同じ",
          a.p.name + " " + a.v + " ／ " + b.p.name + " " + b.v,
        ),
        winner: (win || a).p.id,
      };
    }
    const count = int(o.items, 3, 12);
    let a = data
      .filter((x, i) => data.findIndex((b) => +b.v === +x.v) === i)
      .slice(0, count);
    need(a.length === count);
    let options = a.map((x) => x.p.name);
    a.sort((x, y) => (o.asc ? 1 : -1) * (x.v - y.v));
    return {
      ...text(
        label + field + " の" + (o.asc ? "昇順" : "降順") + "に並べよう",
        a.map((x) => keyFor(x.p)),
        1,
        { format: "order", options },
      ),
      why: a.map((x) => x.p.name + " " + x.v).join(" → "),
    };
  }
  if (id === 16 || id === 17) {
    const count = int(o.items, 3, 20);
    need(count >= 3, "3人以上が必要です");
    const group = relation(pool, id === 16, count, o.category, shuffle);
    const { key, names, answer, options } = group;
    const why =
      key +
      " ／ " +
      names.map((n) => n + (n === answer ? " ×" : " ✓")).join(" ／ ");
    return answer
      ? choice("仲間外れはだれ？", names, answer, why)
      : choice(names.join("・") + " の共通点は？", options, key, why);
  }
  if (id === 19) {
    const { prompt, options, correct, why, source } = pick(
      ruleBank.filter((r) => !o.category || r.category === o.category),
    );
    return { ...choice(prompt, options, correct, why), source };
  }
  if (id === 20) {
    const type = o.category || "選手",
      selected = pick(
        transfers
          .filter(
            (a) =>
              (!o.transfer || a[1] === o.transfer) &&
              (!o.from || a[0] >= o.from) &&
              (!o.to || a[0] <= o.to),
          )
          .filter((a) =>
            type === "交換相手"
              ? a[1] === "トレード"
              : type === "補償選手"
                ? a[1] === "人的補償"
                : true,
          ),
      );
    const [year, k, from, to, name, other] = selected;
    const dest = type === "移籍先",
      origin = type === "移籍元",
      swap = type === "交換相手",
      comp = type === "補償選手";
    const answer = dest ? to : origin ? from : swap ? other : name;
    const prompt = dest
      ? name + " が " + from + " から移った先は？"
      : origin
        ? name + " が " + to + " に移る前の球団は？"
        : swap
          ? name + " の交換相手は？"
          : comp
            ? other + " の人的補償で" + to + "へ移った選手は？"
            : from + " → " + to + " に移った選手は？";
    return {
      ...text(
        year + "年シーズン " + k + " ／ " + prompt,
        answer.split("・").map((n) => ({
          name: n,
          names: aliases(movedPlayer(selected, n))
            .concat(
              {
                巨人: ["読売", "読売ジャイアンツ"],
                DeNA: ["横浜DeNA", "横浜DeNAベイスターズ", "ベイスターズ"],
                横浜: ["横浜ベイスターズ"],
                オリックス: ["オリックス・バファローズ"],
                ロッテ: ["千葉ロッテマリーンズ"],
                ヤクルト: ["東京ヤクルトスワローズ"],
                中日: ["中日ドラゴンズ"],
                ヤンキース: ["ニューヨーク・ヤンキース"],
                ドジャース: ["ロサンゼルス・ドジャース"],
                エンゼルス: ["ロサンゼルス・エンゼルス"],
                メッツ: ["ニューヨーク・メッツ"],
                日本ハム: ["日ハム", "北海道日本ハムファイターズ"],
                阪神: ["阪神タイガース"],
                広島: ["広島東洋カープ"],
                ソフトバンク: ["福岡ソフトバンクホークス"],
                西武: ["埼玉西武ライオンズ"],
                楽天: ["東北楽天ゴールデンイーグルス"],
              }[n] || [],
            )
            .map(normalize),
        })),
        3,
        { columns: answer.split("・").length },
      ),
      unordered: true,
    };
  }
}
const groupedNames = Object.groupBy(players, (p) => normalize(p.name));
const eligibleForNames = players.filter(
  (p) => groupedNames[normalize(p.name)].length === 1,
);
export function make(id, o = {}) {
  id = Number(id);
  need(
    catalog[id - 1]?.modes.includes(o.mode || catalog[id - 1]?.modes[0]),
    "モードを確認してください",
  );
  const pool = id >= 7 && id <= 14 ? [] : shuffle(limit(eligibleForNames, o));
  const q =
    id >= 7 && id <= 14
      ? mass(id, o)
      : id === 21
        ? grid(pool, o)
        : id === 22
          ? {
              view: { prompt: "フルネームでつなごう", format: "chain" },
              keys: pool.filter((p) => p.reading).map((p) => p.id),
            }
          : ordinary(id, o, pool);
  return init(q, id, o);
}
export function init(q, id, o) {
  const hash = createHash("sha256")
    .update(JSON.stringify([version, id, o.mode, q.view, q.keys]))
    .digest("hex");
  return {
    ...q,
    id,
    version,
    hash,
    mode: o.mode,
    found: {},
    used: [],
    log: [],
    opened: {},
    left: q.keys.map(() => q.tries),
    wrong: 0,
  };
}
