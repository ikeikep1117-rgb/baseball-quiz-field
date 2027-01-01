import React, { useState as state, useEffect, useRef } from "react";
import {
  api,
  rid,
  auth,
  local,
  catalog,
  clubs,
  title,
  levels,
  Avatar,
  Heading,
  Select,
  date,
  LinkCopy,
} from "./shared";
import { Answer } from "./Game";
const templates = [
  "4択",
  "○×",
  "文字入力",
  "大量入力",
  "並べ替え",
  "仲間外れ",
  "共通点",
  "マス埋め",
  "ヒント開放",
  "比較",
];
async function image(f: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(f?.type) ||
    f.size > 3000000
  )
    throw Error("3MB以下のJPEG、PNG、WebPを選択してください");
  const bitmap = await createImageBitmap(f),
    canvas = document.createElement("canvas"),
    s = Math.min(bitmap.width, bitmap.height);
  canvas.width = canvas.height = 160;
  canvas
    .getContext("2d")!
    .drawImage(
      bitmap,
      (bitmap.width - s) / 2,
      (bitmap.height - s) / 2,
      s,
      s,
      0,
      0,
      160,
      160,
    );
  return canvas.toDataURL("image/jpeg", 0.85);
}
export function Community({
  page,
  home: h,
  go,
  run,
  load,
  start,
  reference: r,
  login,
}: any) {
  const [p, P] = state<any>(h.profile || {}),
    [v, V] = state<any>({}),
    [data, A] = state<any>(),
    [chat, C] = state<any>({}),
    [filter, F] = state(""),
    [config, K] = state<any>({ type: "4択", level: "中級" }),
    [msg, M] = state(""),
    [code, B] = state(r.code || ""),
    [match, Z] = state<any>(),
    [poll, U] = state(true);
  const active = useRef(true);
  const field = (
    key: string,
    label: string,
    type = "text",
    obj = v,
    set = V,
  ) => (
    <label>
      {label}
      {type === "area" ? (
        <textarea
          value={obj[key] || ""}
          onChange={(e) => set({ ...obj, [key]: e.target.value })}
        />
      ) : (
        <input
          type={type}
          value={obj[key] || ""}
          onChange={(e) => set({ ...obj, [key]: e.target.value })}
        />
      )}
    </label>
  );
  const select = (
    k: string,
    label: string,
    values: string[],
    obj = v,
    set = V,
    blank = false,
  ) => (
    <Select
      {...{ label, values, blank, value: obj[k] ?? (blank ? "" : values[0]) }}
      change={(s: string) => set({ ...obj, [k]: s })}
    />
  );
  const button = (name: string, fn: any) => (
    <button onClick={() => run(fn)}>{name}</button>
  );
  const send = async (op: string, b: any = {}) => {
    let a = await api(op, b);
    if (active.current) A(a);
    return a;
  };
  const rank = () =>
    send("rank", {
      period: v.period || "累計",
      metric: [
        "総正解",
        "正解率",
        "サバイバル",
        "デイリー",
        "種類別最高",
        "大量入力",
        "しりとり",
        "逆アキネーター",
      ].indexOf(v.metric || "総正解"),
      id: catalog.findIndex((q) => q.name === v.kind) + 1,
    });
  const refresh = () => {
    if (page === "ランキング") return rank();
    if (page === "大会") return send("events", { code });
    if (page === "投稿クイズ") return send("posts");
    if (page === "管理") return send("admin");
    if (page === "プロフィール") return send("public", { code });
    if (page === "共有結果") return send("shared", r);
  };
  useEffect(() => {
    active.current = true;
    run(refresh, true);
    return () => {
      active.current = false;
    };
  }, [code]);
  useEffect(() => {
    const op =
      page === "交流"
        ? "chat"
        : page === "対戦" && match?.code && !match.ended
          ? "match"
          : null;
    if (!op || !poll) return;
    let revision = "",
      roomCount = 0;
    let alive = true,
      loading = false;
    async function get() {
      if (document.hidden || loading) return;
      loading = true;
      try {
        let x = await api(
          op!,
          op === "chat"
            ? { room: chat.room, revision, roomCount }
            : { code: match.code },
        );
        if (alive) {
          if (op === "chat") {
            if (!x.unchanged) {
              revision = x.revision;
              roomCount = x.rooms.length;
              A(x);
            }
          } else Z(x);
        }
      } catch (e: any) {
        if (alive) M(e.message);
      } finally {
        loading = false;
      }
    }
    get();
    let timer = setInterval(get, op === "chat" ? 9000 : 3000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [chat.room, match?.code, match?.ended, poll]);
  const cfg = (k: string, l: string, t = "text") => field(k, l, t, config, K);
  const pub = (x: any) => (
    <>
      <div className="row">
        <Avatar p={x.profile} />
        <strong>{x.profile.name}</strong>
        <small>#{x.profile.code}</small>
      </div>
      <p>{x.profile.bio}</p>
      <p>
        {x.profile.team}　{x.profile.player}　{x.profile.title}
      </p>
      <div className="metrics">
        {[
          ["レベル", 1 + Math.floor(x.totals.xp / 100)],
          ["経験値", x.totals.xp],
          ["プレイ", x.totals.plays],
          ["正解", x.totals.wins],
          [
            "正解率",
            x.totals.plays
              ? Math.round((x.totals.wins * 100) / x.totals.plays) + "%"
              : "—",
          ],
          ["最高連続", x.totals.best || 0],
          ["プレイ時間", x.totals.seconds + "秒"],
        ].map(([a, b]) => (
          <div key={a}>
            {b}
            <small>{a}</small>
          </div>
        ))}
      </div>
      <Heading>実績</Heading>
      <p>{x.badges.join("・") || "まだ獲得していません"}</p>
      {x.posts.map((post: any) => (
        <button key={post.id} onClick={() => start({ post: post.id })}>
          {post.title}
        </button>
      ))}
    </>
  );
  function body() {
    if (page === "設定")
      return (
        <>
          <Avatar p={p} />
          <label>
            アイコン
            <input
              type="file"
              accept="image/png,image/webp,image/jpeg"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) run(async () => P({ ...p, avatar: await image(f) }));
              }}
            />
          </label>
          {field("name", "ユーザー名", "text", p, P)}
          {select("team", "推し球団", clubs, p, P, true)}
          {field("player", "推し選手", "text", p, P)}
          {field("bio", "自己紹介", "area", p, P)}
          {h.badges?.length > 0 &&
            select("title", "称号", h.badges, p, P, true)}
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                await api("profile", { profile: p });
                await load();
                if (h.newUser) location.reload();
                else go("マイページ");
              })
            }
          >
            保存
          </button>
          <p>メールアドレスとパスワードはGoogleが管理します。</p>
          {!local && (
            <div className="row">
              {button("ログアウト", async () => {
                await auth?.signOut();
                location.replace("/");
              })}
              {button("本人確認のため再ログイン", login)}
            </div>
          )}
          {p.code && (
            <details>
              <summary>記録リセット・アカウント削除</summary>
              <p>
                再ログイン後5分以内に公開ID {p.code}{" "}
                を入力してください。操作は取り消せません。
              </p>
              {field("confirm", "公開ID")}
              {["reset", "delete"].map((op, i) => (
                <div key={op}>
                  {button(i ? "アカウント削除" : "記録リセット", async () => {
                    if (
                      confirm(
                        i
                          ? "アカウントと関連データを削除しますか？"
                          : "自分のプレイ記録をリセットしますか？",
                      )
                    ) {
                      await api(op, v);
                      if (i) await auth?.currentUser?.delete();
                      location.replace("/");
                    }
                  })}
                </div>
              ))}
            </details>
          )}
        </>
      );
    if (page === "マイページ")
      return (
        <>
          {pub(h)}
          <div className="row">
            <button onClick={() => go("設定")}>プロフィール編集</button>
            <button onClick={() => go("デイリー")}>デイリー履歴</button>
          </div>
          <Heading>種類別正解率</Heading>
          {h.breakdown.map((x: any) => (
            <p key={x.kind}>
              {title(x.kind)}　{Math.round((100 * x.wins) / x.plays)}%（{x.wins}
              /{x.plays}）
            </p>
          ))}
          <Heading>最近のプレイ</Heading>
          {!h.history.length && <p>記録はまだありません。</p>}
          {h.history.map((x: any) => (
            <p key={x.attempt}>
              {date(x.created)}　{title(x.kind)}　{x.hits}/{x.total}　
              {Math.round(x.seconds)}秒
            </p>
          ))}
        </>
      );
    if (page === "お問い合わせ")
      return (
        <>
          <p>個人情報は入力しないでください。</p>
          {select("category", "区分", [
            "不具合",
            "出題の誤り",
            "通報",
            "その他",
          ])}
          {field("body", "内容・問題ID・再現手順", "area")}
          {button("送信", async () => {
            await api("inquiry", {
              category: "不具合",
              ...v,
              body: [r.message, v.body].filter(Boolean).join(" "),
            });
            M("送信しました");
            V({});
          })}
        </>
      );
    if (page === "お知らせ")
      return <p>{h.flags.notice || "現在お知らせはありません。"}</p>;
    if (page === "対戦") {
      const submit = async (b: any) => {
        let m = await api("match", b);
        Z(m);
        return m;
      };
      return match ? (
        <>
          <h3>ルーム {match.code}</h3>
          {match.ended ? (
            <p>対戦終了　{match.view?.feedback}</p>
          ) : match.waiting ? (
            <p>相手の参加を待っています。</p>
          ) : match.mine ? (
            <Answer
              v={match.view}
              send={(action: any) =>
                submit({
                  code: match.code,
                  action,
                  turn: match.turn,
                  request: rid(),
                })
              }
            />
          ) : (
            <p>相手の手番　{match.view?.feedback}</p>
          )}
          {!match.ended &&
            button("退出・投了", () =>
              submit({ code: match.code, leave: true }),
            )}
        </>
      ) : (
        <>
          {r.id === 1 && field("friend", "相手が当てる選手", "password")}
          {button("ルーム作成", async () => {
            await submit({ id: r.id, friend: v.friend, create: true });
            V({});
          })}
          {field("code", "ルーム番号")}
          {button("参加する", () =>
            submit({ code: v.code?.trim().toUpperCase(), join: true }),
          )}
        </>
      );
    }
    if (!data) return <div>読込中… {button("再試行", refresh)}</div>;
    if (page === "プロフィール") return pub(data);
    if (page === "共有結果")
      return (
        <>
          <h2>{title(data.kind)}</h2>
          <p>
            {data.name}　{data.hits}/{data.total}　{data.seconds.toFixed(1)}秒
          </p>
          <p>
            あなた　
            {data.mine
              ? data.mine.hits + "/" + data.mine.total
              : "同じ問題の記録なし"}
          </p>
        </>
      );
    if (page === "ランキング")
      return (
        <>
          <div className="fields">
            {select("metric", "指標", [
              "総正解",
              "正解率",
              "サバイバル",
              "デイリー",
              "種類別最高",
              "大量入力",
              "しりとり",
              "逆アキネーター",
            ])}
            {select("period", "期間", ["累計", "日", "週", "月", "年"])}
            {select(
              "kind",
              "種類",
              catalog.map((q) => q.name),
              v,
              V,
              true,
            )}
          </div>
          {button("表示を更新", rank)}
          <p>正解率は10問以上。期間は日本時間、週は月曜始まりです。</p>
          {!data.length && <p>記録はまだありません。</p>}
          {data.map((x: any) => (
            <button
              className={"wide " + (x.mine ? "active" : "")}
              key={x.code}
              onClick={() => go("プロフィール", x)}
            >
              #{x.rank}　{x.name}{" "}
              <b>
                {x.score} ／ {x.n}件
              </b>
            </button>
          ))}
        </>
      );
    if (page === "交流") {
      const room = chat.room || data.rooms[0].id,
        act = (b: any) => send("chat", { room, ...b });
      return (
        <>
          <p>個人情報は書き込まないでください。</p>
          <div className="row">
            {data.rooms.map((x: any) => (
              <button
                className={room === x.id ? "active" : ""}
                key={x.id}
                onClick={() => {
                  C({ room: x.id });
                  U(true);
                }}
              >
                {x.name}
              </button>
            ))}
          </div>
          <details>
            <summary>ルーム作成</summary>
            {field("room", "ルーム名")}
            {button("作成", () => act({ create: v.room }))}
          </details>
          {data.messages.length === 35 &&
            button("以前の発言", async () => {
              U(false);
              await act({ before: data.messages[0].id });
            })}
          {!poll && button("最新に戻る", () => U(true))}
          {!data.messages.length && <p>まだ発言はありません。</p>}
          {data.messages.map((x: any) => (
            <div className="message" key={x.id}>
              <button className="plain" onClick={() => go("プロフィール", x)}>
                <Avatar p={x} />
                {x.name}
              </button>
              <small>{date(x.created)}</small>
              <p>{x.body}</p>
              {x.options?.map((a: string, i: number) => (
                <button
                  key={a}
                  onClick={() => run(() => act({ vote: x.id, choice: i }))}
                >
                  {a}　{x.votes?.filter((j: number) => i === j).length || 0}票
                </button>
              ))}
              {x.mine ? (
                button("削除", () => act({ remove: x.id }))
              ) : (
                <>
                  {button("ブロック", () => act({ block: x.code }))}
                  <button
                    onClick={() =>
                      go("お問い合わせ", { message: "通報 #" + x.id })
                    }
                  >
                    通報
                  </button>
                </>
              )}
            </div>
          ))}
          {field("body", "メッセージ", "area")}
          {field("options", "投票の選択肢（任意・改行区切り）", "area")}
          {button("送信", async () => {
            await act({
              send: v.body,
              options: v.options?.trim()?.split("\n"),
            });
            V({});
            U(true);
          })}
        </>
      );
    }
    if (page === "大会")
      return (
        <>
          <details>
            <summary>大会を主催する</summary>
            {field("name", "大会名")}
            {field("description", "説明", "area")}
            {field("starts", "開始（日本時間）", "datetime-local")}
            {field("ends", "終了（日本時間）", "datetime-local")}
            {select(
              "kind",
              "全員共通の問題",
              catalog.slice(0, 21).map((q) => q.name),
            )}
            {button("大会を作成", async () => {
              await send("events", {
                create: {
                  ...v,
                  id:
                    catalog.findIndex((q) => q.name === (v.kind || title(1))) +
                    1,
                  starts: v.starts + ":00+09:00",
                  ends: v.ends + ":00+09:00",
                },
              });
              V({});
            })}
          </details>
          {field("code", "大会コード")}
          {button("コードで開く", () => B(v.code?.trim().toUpperCase()))}
          {!data.events.length && <p>大会はありません。</p>}
          {data.events.map((e: any) => (
            <section key={e.code}>
              <button className="wide" onClick={() => B(e.code)}>
                {e.name}　{e.closed ? "終了" : e.active ? "開催中" : "開始前"}　
                {e.entries}人
              </button>
              {e.code === code && (
                <>
                  <p>{e.description}</p>
                  <p>
                    {date(e.starts)} 〜 {date(e.ends)} JST
                  </p>
                  <p>
                    {e.code}　{title(e.kind)}　1人1回、正解数で同率同順位
                  </p>
                  <LinkCopy params={"event=" + e.code} />
                  {e.active && !e.entered && (
                    <button
                      className="primary"
                      onClick={() => start({ competition: e.code })}
                    >
                      参加して開始
                    </button>
                  )}
                  {data.scores.map((s: any) => (
                    <p key={s.code}>
                      {s.rank}位 {s.name}
                      {s.mine ? "（自分）" : ""} {s.hits}/{s.total}{" "}
                      {s.answers?.join("・")}
                    </p>
                  ))}
                </>
              )}
            </section>
          ))}
        </>
      );
    if (page === "投稿クイズ") {
      const parse = async (f: File) => {
        if (!f || f.size > 500000 || !/\.(csv|xlsx)$/i.test(f.name))
          throw Error("500KB以下のCSVまたはxlsxを選択してください");
        let rows: any[];
        if (/xlsx$/i.test(f.name)) {
          const { default: read } = await import("read-excel-file/browser");
          const a: any = await read(f);
          rows = a[0]?.data || a;
        } else {
          const { default: csv } = await import("papaparse");
          rows = csv.parse(await f.text(), { skipEmptyLines: true }).data;
        }
        K({
          ...config,
          answers: rows
            .map((a) => a.filter((x: any) => x != null).join("|"))
            .join("\n"),
        });
      };
      return (
        <>
          <details open={!!config.id || !!config.origin}>
            <summary>問題を作る</summary>
            {cfg("title", "タイトル")}
            {cfg("description", "説明")}
            {select("type", "形式", templates, config, K)}
            {select("level", "難度", levels, config, K)}
            {cfg("tags", "タグ")}
            {cfg("team", "球団")}
            {cfg("prompt", "問題文", "area")}
            {["4択", "仲間外れ", "比較", "共通点", "ヒント開放"].includes(
              config.type,
            ) &&
              cfg(
                "options",
                config.type === "ヒント開放"
                  ? "ヒント（改行区切り）"
                  : "選択肢（改行区切り）",
                "area",
              )}
            {cfg(
              "answers",
              config.type === "マス埋め"
                ? "縦・横の球団略称を順に読点で区切る"
                : "正解（複数行対応、別表記は | 区切り）",
              "area",
            )}
            {config.type === "大量入力" && (
              <label>
                CSV・Excel 取込（先頭列は正解、以降は別表記）
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={(e) => run(() => parse(e.target.files![0]))}
                />
              </label>
            )}
            <details>
              <summary>選手データから追加</summary>
              {field("search", "名前")}
              {select("club", "所属経験", clubs, v, V, true)}
              {button("候補を抽出", async () =>
                V({
                  ...v,
                  names: await api("picker", {
                    search: v.search,
                    club: v.club,
                  }),
                }),
              )}
              {v.names && (
                <>
                  <button
                    onClick={() =>
                      K({ ...config, answers: v.names.join("\n") })
                    }
                  >
                    全員を設定
                  </button>
                  {v.names.map((n: string) => (
                    <button
                      key={n}
                      onClick={() =>
                        K({
                          ...config,
                          answers: [config.answers, n]
                            .filter(Boolean)
                            .join("\n"),
                        })
                      }
                    >
                      {n}
                    </button>
                  ))}
                </>
              )}
            </details>
            {cfg("why", "正解後の解説", "area")}
            {cfg("seconds", "制限秒数（任意）", "number")}
            {button("新しい版を保存", async () => {
              await api("savePost", { id: config.id, config });
              K({ type: "4択", level: "中級" });
              await refresh();
            })}
          </details>
          <input
            placeholder="タイトル・形式・作者・球団・タグ検索"
            value={filter}
            onChange={(e) => F(e.target.value)}
          />
          {select("sort", "並び順", ["新着", "人気"])}
          {!data.length && <p>まだ投稿はありません。</p>}
          {data
            .filter((x: any) =>
              [
                x.name,
                x.config.title,
                x.config.type,
                x.config.team,
                x.config.level,
                x.config.tags,
              ]
                .join()
                .includes(filter),
            )
            .sort((a: any, b: any) =>
              v.sort === "人気" ? b.plays - a.plays : 0,
            )
            .map((x: any) => (
              <section key={x.id + x.rev}>
                <h3>
                  {x.config.title}　v{x.rev}
                </h3>
                <p>
                  {x.config.type} ／ {x.name} ／ {x.config.level} ／ {x.plays}回
                </p>
                <p>{x.config.description}</p>
                {x.config.origin && <small>複製元 {x.config.origin}</small>}
                {x.mine && (
                  <>
                    <p>
                      {x.users}人　正解率 {x.rate ?? "—"}%　平均{" "}
                      {x.seconds ?? "—"}秒　未完了 {x.abandoned}件
                    </p>
                    <button onClick={() => start({ post: x.id, rev: x.rev })}>
                      テスト
                    </button>
                    <button
                      onClick={() => {
                        K({ ...x.config, id: x.id });
                        scrollTo(0, 0);
                      }}
                    >
                      編集
                    </button>
                    {x.tested &&
                      button("公開", () =>
                        send("posts", { id: x.id, publish: x.rev }),
                      )}
                    {button("非公開", () => send("posts", { hide: x.id }))}
                    {button(
                      "削除",
                      () =>
                        confirm("この投稿の公開を停止しますか？") &&
                        send("posts", { remove: x.id }),
                    )}
                  </>
                )}
                {x.live === x.rev && !x.hidden && (
                  <>
                    <button onClick={() => start({ post: x.id })}>
                      プレイ
                    </button>
                    {button("複製", async () => {
                      K(await api("copy", { id: x.id }));
                      scrollTo(0, 0);
                    })}
                  </>
                )}
              </section>
            ))}
        </>
      );
    }
    if (page === "管理" && h.admin) {
      const change = (type: string, target: string, value: any) => {
        let reason = prompt("対象1件 " + target + " の操作理由を入力して確定");
        if (reason)
          return send("admin", { change: { type, target, value, reason } });
      };
      return (
        <>
          <p>
            登録 {data.metrics.users} 人　直近5分 {data.metrics.online} 人　投稿{" "}
            {data.metrics.posts} 件
          </p>
          <p>
            {local ? (
              "ローカル検証環境"
            ) : (
              <a
                href="https://console.firebase.google.com/project/baseball-quiz-field-bqf/firestore/usage"
                target="_blank"
                rel="noreferrer"
              >
                Firestoreの使用量と無料枠を確認
              </a>
            )}
          </p>
          <p>
            データ版 {data.version}　選手 {data.players} 人
          </p>
          <details>
            <summary>球団別のデータ照合状況</summary>
            <p>
              2000〜2026年の {data.coverage.years}{" "}
              組のうち、投打両方の資料を照合できたのは {data.coverage.compared}{" "}
              組。出場者の一覧が一致したのは {data.coverage.exact} 組です。
            </p>
            <p>
              資料にのみ記載 {data.coverage.missing} 人年・収録データにのみ記載{" "}
              {data.coverage.extra} 人年。背番号と投打を含む出題セットは{" "}
              {data.coverage.rosters} 組です。
            </p>
            <p>
              読み登録 {data.coverage.reading} 人、通算を含む成績{" "}
              {data.coverage.entries} 行。監督 {data.coverage.managers} 球団年。
            </p>
          </details>
          <p>
            不足範囲　歴代各部門、背番号変更、代表・監督代行、失策、全表彰。外部転送量は未取得。
          </p>
          {field("notice", "お知らせ", "area")}
          {button("掲載", () => change("flag", "notice", v.notice))}
          {button(
            h.flags.maintenance ? "メンテナンス終了" : "メンテナンス開始",
            () => change("flag", "maintenance", h.flags.maintenance ? "" : "1"),
          )}
          {field("day", "デイリー予約", "date")}
          {select(
            "kind",
            "種類",
            catalog.slice(0, 21).map((q) => q.name),
          )}
          {button("予約する", () =>
            change(
              "daily",
              v.day,
              catalog.findIndex((q) => q.name === (v.kind || title(1))) + 1,
            ),
          )}
          <Heading>種類別の稼働</Heading>
          {catalog.map((q, i) => {
            let s = data.stats.find((x: any) => x.kind === i + 1),
              k = "stop" + (i + 1);
            return (
              <div key={k}>
                {q.name} {s?.plays || 0}回 {s?.rate ?? "—"}%{" "}
                {button(h.flags[k] ? "再開" : "停止", () =>
                  change("flag", k, h.flags[k] ? "" : "1"),
                )}
              </div>
            );
          })}
          <Heading>問い合わせ</Heading>
          {data.tickets.map((t: any) => (
            <div key={t.id}>
              {t.category} {t.body} {t.state}
              {button("確認", () => change("ticket", t.id, true))}
            </div>
          ))}
          <Heading>利用者</Heading>
          {field("filter", "検索")}
          {data.users
            .filter((x: any) => (x.name + x.code).includes(v.filter || ""))
            .map((x: any) => (
              <div key={x.code}>
                {x.name} #{x.code}
                {button(x.blocked ? "停止解除" : "停止", () =>
                  change("blocked", x.code, !x.blocked),
                )}
                {button(x.muted ? "発言許可" : "発言停止", () =>
                  change("muted", x.code, !x.muted),
                )}
                {button("名前と画像を隠す", () => change("mask", x.code, true))}
              </div>
            ))}
          <Heading>集計対象</Heading>
          {data.scores.map((s: any) => (
            <div key={s.attempt}>
              {s.name} {title(s.kind)} {s.hits}
              {button(s.invalid ? "復帰" : "除外", () =>
                change("invalid", s.attempt, !s.invalid),
              )}
            </div>
          ))}
          <Heading>監査ログ</Heading>
          {data.audit.map((a: any, i: number) => (
            <p key={i}>
              {date(a.created)}　{a.action} {a.target}　{a.reason}
            </p>
          ))}
        </>
      );
    }
  }
  return (
    <article className="panel">
      {msg && <p role="status">{msg}</p>}
      {body()}
    </article>
  );
}
