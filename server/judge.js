import { index, aliases, normalize, sound, clubsOf, uniq } from "./facts.js";
import { need, matched, shuffle } from "./engine.js";
const count = (q) => Object.keys(q.found).length;
export function expose(q) {
  const {
    view,
    id,
    found,
    log,
    opened,
    tries,
    left,
    used,
    next,
    done,
    feedback,
  } = q;
  const b = ["bulk", "bingo"].includes(view.format);
  return {
    ...view,
    id,
    found,
    log,
    opened,
    tries,
    separate: q.separate,
    left: q.separate ? left : view.left,
    used: used.length,
    next,
    done,
    feedback,
    remaining: b
      ? uniq(q.keys.filter((_, i) => !found[i]).map((a) => a.id)).length
      : undefined,
  };
}
function ask(q, { field, comparison, value }) {
  need(q.log.length < q.view.questions, "質問枠を使い切りました。");
  const answers = q.people.map((id) => {
    const p = index.get(id);
    if (field === "投手") return !!p.stats.投手;
    if (field === "複数球団") return clubsOf(p).length > 1;
    if (field === "右投げ") return p.bio.投打.startsWith("右");
    if (field === "左打ち") return p.bio.投打.includes("左打");
    if (field === "所属") return clubsOf(p).includes(value);
    need(
      [
        "本塁打",
        "安打",
        "打点",
        "盗塁",
        "勝利",
        "セーブ",
        "奪三振",
        "登板",
      ].includes(field) &&
        Number.isFinite(+value) &&
        ["以上", "以下"].includes(comparison),
      "条件を確認してください",
    );
    const num = Object.values(p.stats)
      .map((a) => a.at(-1)[field])
      .find((v) => v != null);
    return num == null
      ? null
      : comparison === "以上"
        ? +num >= +value
        : +num <= +value;
  });
  if (answers.includes(null)) {
    q.feedback = "不明（質問権は消費しません）";
    return;
  }
  q.log.push([
    field + (value ?? "") + (comparison ?? ""),
    ...answers.map((v) => (v ? "はい" : "いいえ")),
  ]);
}
function chain(q, value) {
  function push(p) {
    q.used.push(p.id);
    q.next = sound(p.reading).at(-1);
    q.feedback = p.name + " → " + q.next;
    if (q.next === "ん") {
      q.done = true;
      q.feedback = p.name + " は「ん」で終了です";
    }
  }
  const candidates = () =>
    q.keys
      .map((id) => index.get(id))
      .filter(
        (p) =>
          p &&
          !q.used.includes(p.id) &&
          (!q.next || sound(p.reading)[0] === q.next),
      );
  const p = q.keys
    .map((id) => index.get(id))
    .find((p) => p && aliases(p).includes(value));
  if (
    !p ||
    q.used.includes(p.id) ||
    (q.next && sound(p.reading)[0] !== q.next)
  ) {
    q.feedback = !p
      ? "対象の選手が見つかりません"
      : q.used.includes(p.id)
        ? "回答済み"
        : "先頭の文字が違います";
    return;
  }
  push(p);
  if (!q.done && q.mode === "CPU" && candidates().length)
    push(shuffle(candidates())[0]);
  if (!q.done && !candidates().length) {
    q.done = true;
    q.feedback += " ／ 次の候補がありません";
  }
}
export function play(q, a) {
  need(!q.done, "この問題は終了しています");
  q.feedback = "";
  if (a.giveup) {
    q.done = true;
    q.gaveUp = true;
    return;
  }
  if (a.ask && q.people) return ask(q, a.ask);
  if (a.hint != null) {
    if (q.positions) {
      q.opened.positions = q.positions;
      return;
    }
    need(
      q.h &&
        Object.hasOwn(q.h, a.hint) &&
        Object.keys(q.opened).length < q.view.max,
      "ヒントを開けません",
    );
    q.opened[a.hint] = q.h[a.hint];
    return;
  }
  const input = (Array.isArray(a.value) ? a.value : [a.value]).map(normalize);
  need(input.length && input.every(Boolean), "回答を入力してください");
  const [v] = input,
    format = q.view.format,
    i = Number(a.cell || 0);
  if (format === "chain") return chain(q, v);
  if (["bulk", "bingo"].includes(format)) {
    let hit = 0,
      old = false;
    for (const [n, key] of q.keys.entries()) {
      if (key.names.includes(v)) {
        if (q.found[n]) old = true;
        else {
          q.found[n] = key.name;
          hit++;
        }
      }
    }
    q.feedback = hit ? hit + "マス正解" : old ? "回答済み" : "未一致";
    q.done = count(q) === q.keys.length;
    if (format === "bingo")
      q.done ||= Array.from({ length: 12 }, (_, j) =>
        Array.from({ length: 5 }, (_, k) =>
          j < 5
            ? j * 5 + k
            : j < 10
              ? 5 * k + j - 5
              : j === 10
                ? k * 6
                : 4 + k * 4,
        ),
      ).some((row) => row.every((n) => q.found[n]));
    return;
  }
  if (format === "grid") {
    need(q.keys[i] && !q.found[i], "空きマスを選んでください");
    const person = q.keys[i].find((id) => aliases(index.get(id)).includes(v));
    if (
      q.tries != null &&
      (q.mode !== "サバイバル" || !person || q.used.includes(person))
    )
      q.tries--;
    if (person && !q.used.includes(person)) {
      q.found[i] = index.get(person).name;
      q.used.push(person);
      q.feedback = "正解";
    } else {
      q.wrong++;
      q.feedback = person ? "使用済みの選手です" : "不正解";
    }
    if (
      !matched(
        q.keys
          .filter((_, n) => !q.found[n])
          .map((ids) => ids.filter((id) => !q.used.includes(id))),
      )
    ) {
      q.feedback = "残りを異なる選手で埋められません";
      q.done = true;
    }
    q.done ||= q.tries === 0 || count(q) === q.keys.length;
    return;
  }
  if (q.separate) {
    need(q.keys[i] && !q.found[i] && q.left[i] > 0);
    if (q.keys[i].names.includes(v)) {
      q.found[i] = q.keys[i].name;
      q.feedback = "正解";
    } else {
      q.left[i]--;
      q.feedback = "不正解";
      q.wrong++;
    }
    q.done = q.keys.every((_, j) => q.found[j] || !q.left[j]);
    return;
  }
  const pending = [...q.keys];
  const ok =
    input.length === pending.length &&
    input.every((value) => {
      const j =
        q.unordered || q.view.multi
          ? pending.findIndex((k) => k.names.includes(value))
          : 0;
      return j >= 0 && pending[j].names.includes(value) && pending.splice(j, 1);
    });
  if (ok) {
    q.keys.forEach((k, j) => (q.found[j] = k.name));
    q.done = true;
    q.feedback = "正解";
  } else {
    q.feedback = "不正解";
    q.wrong++;
    if (q.people) q.view.questions++;
    else q.done = --q.tries === 0;
  }
}
export function result(q) {
  need(q.done, "プレイ中です");
  const { format } = q.view;
  const total = format === "chain" ? q.used.length : q.keys.length;
  const hits = format === "chain" ? total : count(q);
  const correct =
    format === "chain"
      ? false
      : format === "bingo"
        ? !q.gaveUp
        : hits === total;
  const answers =
    format === "chain"
      ? q.used.map((id) => index.get(id).name)
      : format === "grid"
        ? q.keys.map((ids) => ids.map((id) => index.get(id).name).join("・"))
        : q.keys.map((k) => k.name);
  return {
    correct,
    hits,
    total,
    answers,
    why: q.why,
    source: q.source,
    questions: q.people ? q.log.length : undefined,
    points:
      q.id === 5 && correct
        ? q.view.max + 1 - Object.keys(q.opened).length
        : undefined,
  };
}
