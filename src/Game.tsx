import React, { useState, useEffect, useRef } from "react";
import { api, clubs, rid, title, Select, Heading, LinkCopy } from "./shared";
import { Check, X, ArrowRight, RotateCcw, Share2 } from "lucide-react";
function Stats({ tables }: any) {
  const [hide, H] = useState(false);
  return (
    <>
      <button onClick={() => H(!hide)}>球団列を{hide ? "表示" : "隠す"}</button>
      <small>　金色はリーグ最高　— は未収録・未算出</small>
      {tables.map((t: any, i: number) => (
        <div key={i}>
          <Heading>
            {tables.length > 1 ? "選手" + (i ? "B" : "A") + " ／ " : ""}
            {t.kind}
          </Heading>
          <div className="scroll">
            <table className="stats">
              <thead>
                <tr>
                  <th>年度</th>
                  {!hide && t.rows[0].team && <th className="club">球団</th>}
                  {t.fields.map((f: string) => (
                    <th key={f}>{f}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {t.rows.map((r: any, j: number) => (
                  <tr key={j}>
                    <th>{r.year}</th>
                    {!hide && r.team && (
                      <th className="club">
                        {r.year === "通算" ? "NPB" : r.team}
                      </th>
                    )}
                    {r.values.map((v: string, k: number) => (
                      <td key={k} className={r.top[k] ? "gold" : ""}>
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </>
  );
}
export function Board({ v, cell, set, done }: any) {
  return (
    <div className="scroll">
      <table className="board">
        <thead>
          <tr>
            <th>球団</th>
            {v.top.map((n: string) => (
              <th key={n}>{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {v.left.map((name: string, i: number) => (
            <tr key={name}>
              <th>{name}</th>
              {v.top.map((n: string, j: number) => {
                let k = v.cells.findIndex(
                  ([x, y]: any) =>
                    (i === x && j === y) || (v.giant && i === y && j === x),
                );
                return (
                  <td key={n}>
                    {k < 0 ? (
                      "—"
                    ) : (
                      <button
                        aria-label={name + " × " + n}
                        disabled={done || !!v.found[k]}
                        className={
                          v.found[k] ? "good" : k === cell ? "active" : ""
                        }
                        onClick={() => set(k)}
                      >
                        {v.found[k] || "＋"}
                      </button>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Ask({ v, send }: any) {
  const [field, F] = useState("本塁打"),
    [value, V] = useState("100"),
    [comp, C] = useState("以上");
  return (
    <>
      <p>残り質問 {v.questions - v.log.length} 回</p>
      <div className="row">
        {["投手", "複数球団", "右投げ", "左打ち"].map((field) => (
          <button key={field} onClick={() => send({ ask: { field } })}>
            {field}？
          </button>
        ))}
      </div>
      <div className="row">
        <Select
          label="項目"
          values={[
            "本塁打",
            "安打",
            "打点",
            "盗塁",
            "勝利",
            "セーブ",
            "奪三振",
            "登板",
            "所属",
          ]}
          value={field}
          change={(s: string) => {
            F(s);
            V(s === "所属" ? clubs[0] : "100");
          }}
        />
        {field === "所属" ? (
          <Select label="所属" values={clubs} value={value} change={V} />
        ) : (
          <>
            <label>
              通算
              <input
                type="number"
                value={value}
                onChange={(e) => V(e.target.value)}
              />
            </label>
            <Select
              label="条件"
              values={["以上", "以下"]}
              value={comp}
              change={C}
            />
          </>
        )}
        <button
          onClick={() =>
            send({
              ask: { field, value, comparison: field === "所属" ? "" : comp },
            })
          }
        >
          質問
        </button>
      </div>
      {v.log.map((a: string[], i: number) => (
        <p key={i}>
          {i + 1}. {a.join("　／　")}
        </p>
      ))}
      <textarea placeholder="自分用メモ（この画面のみ）" />
    </>
  );
}
export function Answer({ v, send, disabled = false }: any) {
  const [cell, C] = useState(0),
    [inputs, I] = useState<string[]>([]),
    [picks, S] = useState<string[]>([]),
    [order, O] = useState(v.options),
    [drag, D] = useState(false);
  const composing = useRef(false),
    timer = useRef<any>(0),
    rev = useRef(0),
    ref = useRef<any>(null);
  const bulk = ["bulk", "bingo"].includes(v.format),
    grid = v.format === "grid",
    count = Object.keys(v.found).length;
  const auto = v.format === "bulk" && v.id !== 4;
  const hit = v.feedback === "未一致";
  const submit = async (x: any, seq = rev.current) => {
    if (disabled || composing.current) return;
    const reply = await send(x);
    if (!reply) return;
    if (seq === rev.current && (!bulk || reply.view.feedback !== "未一致")) {
      I([]);
      if (bulk) ref.current?.focus({ preventScroll: true });
    }
    if (reply.view.found[cell] && grid)
      C(
        reply.view.cells.findIndex((_: any, i: number) => !reply.view.found[i]),
      );
  };
  function change(s: string, i: number, ime: boolean) {
    I((a) => {
      let b = [...a];
      b[i] = s;
      return b;
    });
    const seq = ++rev.current;
    clearTimeout(timer.current);
    if (auto && s.trim() && !ime)
      timer.current = setTimeout(() => {
        if (rev.current === seq) submit({ value: s }, seq);
      }, 135);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  const box = (i: number) => (
    <input
      key={i}
      ref={i === 0 ? ref : null}
      autoComplete="off"
      aria-label={"回答" + (i + 1)}
      className={hit ? "miss" : ""}
      value={inputs[i] || ""}
      placeholder={
        bulk
          ? "選手名を入力"
          : v.id === 4 && v.jersey === "?"
            ? "背番号"
            : "答えを入力"
      }
      onCompositionStart={() => {
        composing.current = true;
        clearTimeout(timer.current);
      }}
      onCompositionEnd={(e) => {
        composing.current = false;
        change(e.currentTarget.value, i, false);
      }}
      onChange={(e) =>
        change(
          e.target.value,
          i,
          composing.current || (e.nativeEvent as any).isComposing,
        )
      }
      onKeyDown={(e) => {
        if (
          e.key === "Enter" &&
          (e.nativeEvent.isComposing || e.keyCode === 229)
        )
          e.preventDefault();
      }}
    />
  );
  const form = v.separate ? (
    Array.from({ length: v.columns }, (_, i) => (
      <form
        key={i}
        className="answer"
        onSubmit={(e) => {
          e.preventDefault();
          submit({ cell: i, value: inputs[i] });
        }}
      >
        <span>
          {v.columns > 1 ? (i ? "B" : "A") : ""} 残り{v.left[i]}
        </span>
        {v.found[i] || !v.left[i] ? (
          <b>{v.found[i] || "終了"}</b>
        ) : (
          <>
            {box(i)}
            <button>回答</button>
          </>
        )}
      </form>
    ))
  ) : (
    <form
      className="answer"
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(timer.current);
        submit({
          cell,
          value: Array.from({ length: v.columns || 1 }, (_, i) => inputs[i]),
        });
      }}
    >
      {Array.from({ length: v.columns || 1 }, (_, i) => box(i))}
      <button>回答</button>
    </form>
  );
  const feedback = (
    <div
      role="status"
      className={"feedback " + (hit || v.feedback === "不正解" ? "bad" : "")}
    >
      {v.feedback}
    </div>
  );
  return (
    <>
      {v.jersey && <div className="jersey">{v.jersey}</div>}
      {v.lines?.map((l: string, i: number) => (
        <p key={i} className="line">
          {l}
        </p>
      ))}
      {v.hints && (
        <>
          <div className="row">
            {v.hints.map((h: string) => (
              <button
                key={h}
                disabled={
                  !!v.opened[h] || Object.keys(v.opened).length >= v.max
                }
                onClick={() => send({ hint: h })}
              >
                {h}
              </button>
            ))}
          </div>
          {Object.entries(v.opened).map(([k, t]: any) => (
            <p key={k}>
              {k}　{t}
            </p>
          ))}
        </>
      )}
      {v.format === "chain" && (
        <h2>
          {v.used}人　次は「{v.next || "自由"}」
        </h2>
      )}
      {v.format === "ask" && <Ask v={v} send={send} />}
      {v.format === "choice" ? (
        <>
          <div className="choices">
            {v.options.map((s: string) => (
              <button
                key={s}
                disabled={disabled}
                className={picks.includes(s) ? "active" : ""}
                onClick={() =>
                  v.multi
                    ? S(
                        picks.includes(s)
                          ? picks.filter((x) => x !== s)
                          : [...picks, s],
                      )
                    : submit({ value: s })
                }
              >
                {s}
              </button>
            ))}
          </div>
          {v.multi && (
            <button
              className="primary"
              onClick={() => submit({ value: picks })}
            >
              選択を確定
            </button>
          )}
        </>
      ) : v.format === "order" ? (
        <>
          <button onClick={() => D(!drag)}>
            {drag ? "タップ" : "ドラッグ"}に切替
          </button>
          {drag ? (
            <ol>
              {order.map((s: string, i: number) => (
                <li
                  key={s}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text", String(i))}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    let a = [...order];
                    a.splice(
                      i,
                      0,
                      ...a.splice(+e.dataTransfer.getData("text"), 1),
                    );
                    O(a);
                  }}
                >
                  {s}{" "}
                  <button
                    disabled={!i}
                    onClick={() => {
                      let a = [...order];
                      a.splice(i - 1, 0, ...a.splice(i, 1));
                      O(a);
                    }}
                  >
                    ↑
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <>
              <div className="row">
                {order.map((s: string) => (
                  <button
                    key={s}
                    disabled={picks.includes(s)}
                    onClick={() => S([...picks, s])}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <p>{picks.join(" → ")}</p>
              <button onClick={() => S([])}>やり直す</button>
            </>
          )}
          <button
            className="primary"
            disabled={!drag && order.length !== picks.length}
            onClick={() => submit({ value: drag ? order : picks })}
          >
            順番を確定
          </button>
        </>
      ) : (
        <div className="sticky">
          {bulk && (
            <>
              <b>
                {count} / {v.items.length} マス　残り {v.remaining} 人
              </b>
              {v.summary && (
                <small>
                  　全体平均{" "}
                  {v.summary.n >= 5 ? v.summary.rate + "%" : "未集計"}（
                  {v.summary.n}件）
                </small>
              )}
              <progress value={count} max={v.items.length} />
            </>
          )}
          {grid && v.cells[cell] && (
            <span>
              {v.left[v.cells[cell][0]]} × {v.top[v.cells[cell][1]]}　{count} /{" "}
              {v.cells.length}
            </span>
          )}
          {form}
          {feedback}
        </div>
      )}
      {v.tables && <Stats tables={v.tables} />}
      {grid && <Board v={v} cell={cell} set={C} />}
      {bulk && (
        <>
          <button
            disabled={!!v.opened.positions}
            onClick={() => send({ hint: "positions" })}
          >
            守備位置のヒント
          </button>
          <Cells v={v} />
        </>
      )}
    </>
  );
}
function Cells({ v, z }: any) {
  return (
    <div className={v.format === "bingo" ? "cells bingo" : "cells"}>
      {v.items.map((s: string, i: number) => (
        <div key={i} className={v.found[i] ? "good" : z ? "bad" : ""}>
          <small>
            {s} {v.opened.positions?.[i]}
          </small>
          <strong>
            {v.found[i] ? "✓ " + v.found[i] : z ? "× " + z.answers[i] : "—"}
          </strong>
          {z && (
            <small>
              {z.agg.n >= 5
                ? Math.round(
                    ((z.agg.cells?.find((x: any) => +x.k === i)?.votes || 0) *
                      100) /
                      z.agg.n,
                  ) + "%"
                : "集計中"}
            </small>
          )}
        </div>
      ))}
    </div>
  );
}
export function Game({ game, P, go, setup, run, loading, start }: any) {
  return (
    <Round
      key={game.attempt}
      {...{ game, P, go, setup, run, loading, start }}
    />
  );
}
function Round({ game, P, go, setup, run, loading, start }: any) {
  const { view: v, result: z, attempt } = game,
    [share, H] = useState(""),
    [sec, T] = useState(v.seconds);
  const lock = useRef(Promise.resolve()),
    ended = useRef(false);
  const send = (action: any) => {
    const request = rid();
    const task = async () => {
      if (ended.current) return;
      let x;
      try {
        x = await api("answer", { attempt, action, request });
      } catch (e) {
        if (e instanceof TypeError)
          x = await api("answer", { attempt, action, request });
        else throw e;
      }
      ended.current = !!x.result;
      P(x);
      return x;
    };
    const wait = lock.current.then(task);
    lock.current = wait.catch((e: any) => alert(e.message));
    return wait.catch(() => null);
  };
  useEffect(() => {
    if (!sec || z) return;
    const timer = setInterval(() => {
      const s = Math.max(
        0,
        Math.ceil(v.seconds - (Date.now() - Date.parse(game.start)) / 1000),
      );
      T(s);
      if (!s) {
        clearInterval(timer);
        send({ giveup: true });
      }
    }, 250);
    return () => clearInterval(timer);
  }, [!!z]);
  useEffect(() => {
    if (z) scrollTo(0, 0);
  }, [!!z]);
  const bulk = ["bulk", "bingo"].includes(v.format);
  return (
    <article className="panel play">
      <div className="between">
        <small>
          第 {game.round} 問 {game.total ? " / " + game.total : ""}
        </small>
        {!z && (
          <b>
            {sec != null ? sec + "秒 " : ""}
            {v.tries != null && !v.left ? "残り " + v.tries + " 回" : ""}
          </b>
        )}
      </div>
      <h3>{v.prompt}</h3>
      {!z ? (
        <>
          <Answer v={v} send={send} />
          <button
            className="give"
            onClick={() =>
              confirm("ここで終了して結果を見ますか？") &&
              send({ giveup: true })
            }
          >
            ギブアップ
          </button>
        </>
      ) : (
        <>
          <h2
            className={
              z.correct
                ? "good"
                : bulk || v.format === "chain" || z.competition
                  ? ""
                  : "bad"
            }
          >
            {z.competition
              ? "大会記録"
              : v.format === "chain"
                ? z.hits + "人で終了"
                : bulk || v.format === "grid"
                  ? z.hits + " / " + z.total + " マス"
                  : z.correct
                    ? "✓ 正解"
                    : "× 不正解"}
          </h2>
          <p>
            {Number(z.seconds).toFixed(1)} 秒　
            {z.points != null && z.points + " pt"}{" "}
            {z.questions != null && "質問 " + z.questions + "回"}
          </p>
          {z.competition ? (
            <p>正解は大会終了後に大会ページで確認できます。</p>
          ) : (
            <>
              {z.agg && v.format !== "chain" && (
                <p>
                  全問正解率{" "}
                  {z.agg.n >= 5
                    ? z.agg.rate + "%（" + z.agg.n + "件）"
                    : "未集計（" + z.agg.n + "件）"}
                  　同問の記録 {z.agg.mine} 件
                </p>
              )}
              {bulk ? (
                <>
                  <p>
                    正解率 {Math.round((z.hits / z.total) * 100)}%　平均{" "}
                    {z.agg.average ?? "—"} マス　
                    {z.agg.n >= 5
                      ? "上位 " +
                        Math.ceil(((z.agg.higher + 1) * 100) / z.agg.n) +
                        "%"
                      : "順位は集計中"}
                  </p>
                  {z.agg.rarest && (
                    <p>正解した中で最も正解率の低い選手　{z.agg.rarest}</p>
                  )}
                  <Cells v={v} z={z} />
                </>
              ) : v.format === "grid" ? (
                <>
                  <Board v={v} done />
                  {v.cells.map(([i, j]: any, k: number) => (
                    <details key={k}>
                      <summary>
                        {v.left[i]} × {v.top[j]}　{v.found[k] || "未回答"}
                      </summary>
                      <p>
                        マス正解率　
                        {z.agg.n >= 5
                          ? Math.round(
                              (100 *
                                z.agg.cells
                                  .filter((a: any) => +a.k === k)
                                  .reduce(
                                    (n: number, a: any) => n + a.votes,
                                    0,
                                  )) /
                                z.agg.n,
                            ) + "%"
                          : "未集計"}
                      </p>
                      <p>{z.answers[k]}</p>
                      {z.agg.cells
                        ?.filter((a: any) => +a.k === k)
                        .map((x: any) => (
                          <p key={x.n}>
                            {x.n} {x.votes}件
                          </p>
                        ))}
                    </details>
                  ))}
                </>
              ) : (
                <p className="solution">
                  {v.format === "chain" ? "履歴" : "正解"}　
                  {z.answers.join(" → ")}
                </p>
              )}
              {z.why && <p>{z.why}</p>}
              {z.source && (
                <a href={z.source} target="_blank" rel="noreferrer">
                  解説の出典
                </a>
              )}
            </>
          )}
          {z.more && (
            <button
              className="primary"
              onClick={() =>
                run(async () =>
                  P(await api("next", { attempt, request: rid() })),
                )
              }
            >
              次の問題 <ArrowRight />
            </button>
          )}
          <div className="row">
            {game.mode !== "デイリー" && !z.competition && v.id > 0 && (
              <button onClick={() => setup(v.id, "", true)}>
                <RotateCcw />
                条件変更・再戦
              </button>
            )}
            {!v.id && (
              <button onClick={() => go("投稿クイズ")}>投稿へ戻る</button>
            )}
            {z.competition && (
              <button onClick={() => go("大会", { code: z.competition })}>
                大会へ戻る
              </button>
            )}
            <button onClick={() => go("ホーム")}>ホーム</button>
            {!z.competition && !z.practice && (
              <button
                onClick={() =>
                  run(async () =>
                    H(
                      (await api("share", { attempt, revoke: !!share }))
                        .token || "",
                    ),
                  )
                }
              >
                <Share2 />
                {share ? "共有を解除" : "結果を共有"}
              </button>
            )}
            {share && <LinkCopy params={"share=" + share} />}
          </div>
        </>
      )}
    </article>
  );
}
