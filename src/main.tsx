import React, { useEffect, useState as state } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  CalendarDays,
  UserRound,
  Menu,
  X,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Trophy,
  MessagesSquare,
  Swords,
  PenLine,
  Grid2X2,
  LogIn,
  ArrowRight,
  Flame,
  LockKeyhole,
  CalendarCheck,
} from "lucide-react";
import {
  api,
  auth,
  googleLogin,
  local,
  groups,
  colors,
  clubs,
  catalog,
  icons,
  levels,
  info,
  title,
  titles,
  rid,
  Avatar,
  Heading,
  Select,
} from "./shared";
import ruleCategories from "./rule-categories.json";
import teamSets from "./teams.json";
import { Game } from "./Game";
import { Community } from "./Community";
import "@fontsource-variable/noto-sans-jp";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "./style.css";
function App() {
  const [loginReady, setLoginReady] = state<boolean | null>(null);
  const [page, setPage] = state("ホーム"),
    [home, H] = state<any>(null),
    [menu, M] = state(false),
    [group, G] = state(-1),
    [id, I] = state(1),
    [options, O] = state<any>({}),
    [edit, E] = state(false),
    [day, D] = state(""),
    [game, P] = state<any>(null),
    [error, err] = state(""),
    [loading, L] = state(false),
    [logged, A] = state(local),
    [ref, R] = state<any>({});
  const busy = game && !game.result;
  async function run(fn: any, background = false) {
    if (loading && !background) return;
    L(true);
    err("");
    try {
      return await fn();
    } catch (e: any) {
      err(e.message);
    } finally {
      L(false);
    }
  }
  async function load() {
    const h = await api("home");
    H(h);
    if (h.newUser) setPage("設定");
    return h;
  }
  useEffect(() => {
    const init = async () => {
      await auth?.authStateReady();
      const ok = local || !!auth?.currentUser;
      A(ok);
      const a = new URLSearchParams(location.search);
      for (const key of ["event", "share"]) {
        const value = a.get(key);
        if (value && /^[A-Za-z0-9_-]{6,120}$/.test(value))
          sessionStorage.setItem("bqf." + key, value);
      }
      if (ok) {
        const h = await load();
        if (!h.newUser) {
          for (const key of ["event", "share"]) {
            const pending = sessionStorage.getItem("bqf." + key);
            if (pending) a.set(key, pending);
            sessionStorage.removeItem("bqf." + key);
          }
          if (a.get("event")) {
            R({ code: a.get("event") });
            setPage("大会");
          }
          if (a.get("share")) {
            R({ token: a.get("share") });
            setPage("共有結果");
          }
        }
      }
    };
    run(init);
    const warn = (e: BeforeUnloadEvent) => {
      if (document.body.dataset.play === "yes") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    const size = () =>
      document.documentElement.style.setProperty(
        "--vh",
        (visualViewport?.height || innerHeight) + "px",
      );
    const off = () => err("オフラインです。接続を確認してください。");
    size();
    visualViewport?.addEventListener("resize", size);
    window.addEventListener("beforeunload", warn);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("offline", off);
    };
  }, []);
  useEffect(() => {
    document.body.dataset.play = busy ? "yes" : "no";
    window.scrollTo(0, 0);
  }, [page, game?.attempt]);
  useEffect(() => {
    if (page !== "ログイン" || !auth) return;
    let active = true;
    setLoginReady(null);
    fetch("/api/field", { signal: AbortSignal.timeout(8500) })
      .then((r) => r.json())
      .then((s) => {
        if (active)
          setLoginReady(s.ready !== false && s.loginDomainReady !== false);
      })
      .catch(() => {
        if (active) setLoginReady(true);
      });
    return () => {
      active = false;
    };
  }, [page]);
  async function login() {
    await googleLogin();
    if (!logged) location.reload();
    else alert("本人確認が完了しました。");
  }
  function go(p: string, r: any = {}) {
    if (busy && !confirm("プレイを中断しますか？ 途中からは再開できません。"))
      return;
    P(null);
    M(false);
    err("");
    R(r);
    if (!logged && !["ホーム", "クイズ", "ルール", "ログイン"].includes(p))
      p = "ログイン";
    if (home?.newUser) p = "設定";
    setPage(p);
    if (["ホーム", "デイリー", "マイページ"].includes(p) && logged) run(load);
    if (p === "クイズ") G(0);
    window.scrollTo(0, 0);
  }
  function setup(n: number, d = "", change = false) {
    P(null);
    I(n);
    D(d);
    E(change);
    const last =
      change && n === id && !d && options.mode !== "デイリー"
        ? options
        : home?.prefs?.[n];
    O(d ? { mode: "デイリー" } : last || { mode: catalog[n - 1].modes[0] });
    setPage("ルール");
    err("");
    scrollTo(0, 0);
  }
  const start = (b: any) =>
    !loading &&
    run(async () => {
      const payload = { request: rid(), ...b };
      let v;
      try {
        v = await api("start", payload);
      } catch (e) {
        if (!(e instanceof TypeError)) throw e;
        v = await api("start", payload);
      }
      P(v);
      setPage("プレイ");
      O(({ friend, ...rest }: any) => rest);
    });
  const p = home?.profile,
    theme = colors[clubs.indexOf(p?.team)] || "#63daff";
  const top = ["ホーム", "クイズ"].includes(page);
  const navigation = ["ホーム", "クイズ", "デイリー", "マイページ"],
    links = [
      "大会",
      "ランキング",
      "交流",
      "投稿クイズ",
      "お知らせ",
      "お問い合わせ",
      "設定",
      ...(home?.admin ? ["管理"] : []),
    ];
  const tiles = (
    <>
      <div className="categories">
        {groups.map((name, i) => (
          <button
            key={name}
            className={"tile c" + i + (i === group ? " selected" : "")}
            aria-expanded={group === i}
            onClick={() => {
              G(group === i ? -1 : i);
              if (i !== group)
                setTimeout(
                  () =>
                    document
                      .querySelector("#choices")
                      ?.scrollIntoView({ block: "nearest" }),
                  80,
                );
            }}
          >
            <span className="art" />
            <span className="caption">
              {name}
              <ChevronDown size={22} />
            </span>
          </button>
        ))}
      </div>
      {group >= 0 && (
        <div className="choices" id="choices">
          {catalog.map((q, i) => {
            const Icon = icons[i];
            return (
              q.group === groups[group] && (
                <button onClick={() => setup(i + 1)} key={i}>
                  <span className={"symbol c" + group}>
                    <Icon size={28} />
                  </span>
                  <b>{q.name}</b>
                  <ChevronRight size={18} />
                </button>
              )
            );
          })}
        </div>
      )}
    </>
  );
  const daily = (
    <button className="daily" onClick={() => go("デイリー")}>
      <CalendarCheck size={40} />
      <span>
        <small>DAILY CHALLENGE</small>
        <strong>今日のデイリー</strong>
      </span>
      <span className="spacer" />
      {home?.daily && (
        <b>
          {
            home.daily.filter((x: any) => x.day === home.days[0] && x.done)
              .length
          }{" "}
          / 21
        </b>
      )}
      <ChevronRight />
    </button>
  );
  const list = (name: string, nums: number[]) => (
    <>
      {!!nums.length && (
        <>
          <Heading>{name}</Heading>
          <div className="row">
            {nums.map((n) => (
              <button key={n} onClick={() => setup(n)}>
                {title(n)} <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
  function view() {
    if (top) {
      return (
        <>
          <div className="hero">
            <h1>
              <i />
              クイズ一覧
              <i />
            </h1>
            <div className="subtitle">QUIZ LINEUP</div>
          </div>
          {tiles}
          {page === "ホーム" && (
            <>
              {daily}
              <div className="shortcuts">
                {[Swords, Trophy, MessagesSquare, PenLine].map((Icon, i) => (
                  <button key={i} onClick={() => go(links[i])}>
                    <Icon />
                    {links[i]}
                  </button>
                ))}
              </div>
              {home?.history &&
                list(
                  "最近遊んだ",
                  Array.from(
                    new Set<number>(
                      home.history.map((a: any) => a.kind).filter(Boolean),
                    ),
                  ).slice(0, 4),
                )}
              {home?.popular &&
                list(
                  "人気のクイズ",
                  home.popular.map((a: any) => a.kind),
                )}
              {list("おすすめ", [2, 7, 21])}
              {home?.latest?.length > 0 && (
                <>
                  <Heading>新着投稿</Heading>
                  {home.latest.map((x: any) => (
                    <button key={x.id} onClick={() => go("投稿クイズ")}>
                      {x.title}
                    </button>
                  ))}
                </>
              )}
              {p && (
                <>
                  <Heading>プレイヤー</Heading>
                  <button className="wide" onClick={() => go("マイページ")}>
                    <Avatar p={p} />
                    {p.name}　Lv.{1 + Math.floor(home.totals.xp / 100)}{" "}
                    <Flame /> {home.streak}日連続
                  </button>
                </>
              )}
              {home?.events?.map((v: any) => (
                <button
                  key={v.code}
                  onClick={() => go("大会", { code: v.code })}
                >
                  開催中　{v.name}
                </button>
              ))}
              <footer>
                Baseball Quiz Field　／　{new Date().getFullYear()}
                <br />
                <a href="https://github.com/ikeikep1117-rgb/baseball-quiz-field/tree/main/data">
                  データ出典・収録範囲
                </a>
              </footer>
            </>
          )}
        </>
      );
    }
    if (page === "ログイン")
      return (
        <div className="panel center">
          <LockKeyhole size={38} />
          <h2>Googleログイン</h2>
          <p>プレイや記録の保存にはGoogleアカウントが必要です。</p>
          {auth && loginReady === null ? (
            <p role="status">ログインの接続状況を確認しています…</p>
          ) : auth && loginReady ? (
            <button className="primary" onClick={() => run(login)}>
              Googleでログイン
            </button>
          ) : (
            <p role="status">
              認証サービスの接続準備中です。現在はクイズ一覧とルールを閲覧できます。
            </p>
          )}
          <button onClick={() => go("ホーム")}>ホームに戻る</button>
        </div>
      );
    if (page === "ルール")
      return (
        <Setup
          {...{
            id,
            o: options,
            O,
            edit,
            E,
            day,
            home,
            go,
            logged,
            start,
            loading,
          }}
        />
      );
    if (page === "デイリー" && home?.days)
      return <Daily {...{ home, setup }} />;
    if (page === "プレイ" && game)
      return (
        <Game {...{ game, P, go, setup, run, loading, start, refData: ref }} />
      );
    return logged && home ? (
      <Community
        key={page + JSON.stringify(ref)}
        {...{ page, home, load, go, run, start, reference: ref, login }}
      />
    ) : null;
  }
  return (
    <div
      className={top ? "app stadium" : "app"}
      style={{ "--accent": theme } as any}
    >
      <div className="splash">
        <img src="/favicon.svg" alt="" />
        Baseball Quiz Field
      </div>
      <header>
        <div className="wrap">
          <button className="brand" onClick={() => go("ホーム")}>
            <img src="/favicon.svg" alt="" />
            Baseball Quiz Field
          </button>
          <span className="spacer" />
          {local && <small className="test">TEST</small>}
          {p ? (
            <button className="plain" onClick={() => go("マイページ")}>
              <Avatar p={p} />
              <span className="desktop">{p.name}</span>
            </button>
          ) : (
            <button className="login" onClick={() => go("ログイン")}>
              <LogIn size={17} />
              ログイン
            </button>
          )}
          <button
            className="plain"
            aria-label="メニュー"
            onClick={() => M(!menu)}
          >
            {menu ? <X /> : <Menu size={28} />}
          </button>
        </div>
      </header>
      {menu && (
        <div className="shade" onClick={() => M(false)}>
          <aside>
            {links.map((s) => (
              <button key={s} onClick={() => go(s)}>
                {s}
                <ChevronRight />
              </button>
            ))}
          </aside>
        </div>
      )}
      {loading && (
        <div role="status" className="loader">
          通信中…
        </div>
      )}
      {error && (
        <div role="alert" className="error">
          {error}
          <button onClick={() => err("")} aria-label="閉じる">
            <X />
          </button>
        </div>
      )}
      <main key={page} className="wrap">
        {!top && (
          <div className="bar">
            <button
              aria-label="戻る"
              className="plain"
              onClick={() => go("ホーム")}
            >
              <ChevronLeft />
            </button>
            <h1>
              {page === "ルール"
                ? title(id)
                : page === "プレイ"
                  ? title(game?.view?.id)
                  : page}
            </h1>
          </div>
        )}
        {view()}
      </main>
      <nav>
        <div className="wrap">
          {[House, Grid2X2, CalendarDays, UserRound].map((Icon, i) => (
            <button
              className={
                page === navigation[i] ||
                (i === 1 && ["プレイ", "ルール"].includes(page))
                  ? "active"
                  : ""
              }
              key={i}
              onClick={() => go(navigation[i])}
            >
              <Icon />
              {navigation[i]}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
function Daily({ home, setup }: any) {
  const [day, D] = state(home.days[0]);
  return (
    <>
      <p>
        日本時間 0時更新　／　
        <Flame size={16} /> {home.streak}日連続
      </p>
      <div className="dates">
        {home.days.map((d: string, i: number) => (
          <button
            key={d}
            className={day === d ? "active" : ""}
            onClick={() => D(d)}
          >
            {i ? d.slice(5).replace("-", "/") : "今日"}
          </button>
        ))}
      </div>
      <p>開始時に1回分を消費します。中断後の再開はできません。</p>
      <div className="choices">
        {catalog
          .filter((q) => q.dailyDefault)
          .map((q, i) => {
            let r = home.daily.find(
              (a: any) => a.day === day && a.kind === i + 1,
            );
            return (
              <button
                disabled={!!r}
                key={q.id}
                onClick={() => setup(i + 1, day)}
              >
                {q.name}
                <b>{r ? (r.done ? "✓ 完了" : "挑戦済み") : "挑戦する"}</b>
              </button>
            );
          })}
      </div>
    </>
  );
}
function Setup({
  id,
  o,
  O,
  edit,
  E,
  day,
  home,
  go,
  logged,
  start,
  loading,
}: any) {
  const milestones = [
    "サイクル安打",
    "三冠王",
    "投手三冠",
    "トリプルスリー",
    "完全試合",
    "無安打無得点",
  ];
  const bulk = id >= 7 && id <= 14,
    mode = o.mode,
    change = (k: string, v: any) => O({ ...o, [k]: v });
  const sel = (k: string, l: string, values: any[], blank = false) => (
    <Select
      label={l}
      values={values}
      blank={blank}
      value={o[k] ?? (blank ? "" : values[0])}
      change={(v: string) => change(k, v)}
    />
  );
  const num = (k: string, l: string, n: number) => (
    <label>
      {l}
      <input
        type="number"
        min={k === "threshold" || k === "number" ? 0 : 1}
        step={k === "threshold" ? "any" : 1}
        value={o[k] ?? n}
        onChange={(e) => change(k, +e.target.value)}
      />
    </label>
  );
  const check = (k: string, l: string) => (
    <label className="check">
      <input
        type="checkbox"
        checked={!!o[k]}
        onChange={(e) => change(k, e.target.checked)}
      />
      {l}
    </label>
  );
  return (
    <article className="panel">
      <small>
        {catalog[id - 1].group}　／　QUIZ {catalog[id - 1].id}
      </small>
      <p>{info[id - 1]}</p>
      {bulk && (
        <p>時間無制限。姓だけでも同じ選手・同姓のマスを一括で埋められます。</p>
      )}
      {day ? (
        <div className="alert">
          {day}
          　デイリーは開始と同時に挑戦権を消費します。中断後の再開はできません。
        </div>
      ) : (
        <>
          <div className="modes">
            {catalog[id - 1].modes.map((m) => (
              <button
                key={m}
                className={mode === m ? "active" : ""}
                onClick={() =>
                  m === "デイリー"
                    ? go(m)
                    : O(
                        m === "12球団横断"
                          ? { mode: m, year: 2024, number: 17 }
                          : mode === "12球団横断"
                            ? { mode: m }
                            : { ...o, mode: m, friend: undefined },
                      )
                }
              >
                {m}
              </button>
            ))}
          </div>
          {mode === "問題数指定" && num("count", "問題数", 10)}
          {mode === "友達指定" && (
            <>
              <label>
                選手を指定
                <input
                  type="password"
                  autoComplete="off"
                  value={o.friend || ""}
                  placeholder="フルネーム"
                  onChange={(e) => change("friend", e.target.value)}
                />
              </label>
              <button onClick={() => go("対戦", { id })}>
                別端末でルーム対戦
              </button>
            </>
          )}
          {!["オンライン", "友達指定"].includes(mode) && (
            <button className="wide" onClick={() => E(!edit)}>
              {edit ? "設定を閉じる" : "変更する"}
              <ChevronDown />
            </button>
          )}
          {edit && (
            <div className="fields">
              {!bulk && id !== 19 && id !== 20 && (
                <>
                  {id !== 21 && (
                    <>
                      {sel("club", "球団", clubs, true)}
                      {sel("league", "リーグ", ["セ", "パ"], true)}
                    </>
                  )}
                  {sel("role", "投野", ["野手", "投手"], true)}
                  {sel("nation", "国籍", ["日本", "外国"], true)}
                  {num("from", "出場年の下限", 1936)}
                  {num("to", "出場年の上限", 2026)}
                </>
              )}
              {id === 15 && (
                <Select
                  label="難易度"
                  values={levels}
                  value={levels[(o.level || 3) - 1]}
                  change={(v: string) => change("level", levels.indexOf(v) + 1)}
                />
              )}
              {id === 1 && check("double", "2人を当てる")}
              {id === 2 && check("hideTeam", "球団を非表示")}
              {id === 2 &&
                mode === "一項目" &&
                sel(
                  "category",
                  "指標",
                  o.role === "投手"
                    ? ["登板", "防御率", "勝利", "奪三振"]
                    : ["試合", "打率", "本塁打", "安打"],
                )}
              {id === 4 && (
                <>
                  {num("year", "対象年度", 2023)}
                  {check("choice", "4択にする")}
                  {mode === "12球団横断" && num("number", "背番号", 17)}
                </>
              )}
              {id === 5 && num("hints", "ヒント数", 5)}
              {id === 7 && (
                <>
                  {sel("category", "タイトル", titles)}
                  {num(
                    "from",
                    "開始年",
                    o.category === "月間MVP" ? 2012 : 2000,
                  )}
                  {num("to", "終了年", 2026)}
                </>
              )}
              {id === 9 && (
                <>
                  {num("year", "対象年度", 2023)}
                  {sel("category", "表彰", [
                    "ベストナイン",
                    "ゴールデングラブ",
                    "オールスターファン投票",
                    "交流戦表彰",
                  ])}
                </>
              )}
              {[10, 13].includes(id) && (
                <>
                  {!milestones.includes(o.category) &&
                    sel("metric", "対象", ["通算", "単年"])}
                  {sel("category", "部門", [
                    "本塁打",
                    "打率",
                    "安打",
                    "打点",
                    "盗塁",
                    "併殺打",
                    "登板",
                    "勝利",
                    "敗戦",
                    "セーブ",
                    "ホールド",
                    "防御率",
                    "投球回",
                    "奪三振",
                    ...(id === 13 ? milestones : []),
                  ])}
                  {id === 10 ? (
                    num("count", "TOP人数", 5)
                  ) : milestones.includes(o.category) ? (
                    <>
                      {num("from", "開始年", 1936)}
                      {num("to", "終了年", 2026)}
                    </>
                  ) : (
                    num(
                      "threshold",
                      o.category === "防御率" ? "上限値" : "下限値",
                      500,
                    )
                  )}
                </>
              )}
              {id === 11 && (
                <>
                  {sel("category", "指名区分", [
                    "年度別1位",
                    "球団別1位",
                    "競合1位",
                  ])}
                  {o.category === "球団別1位"
                    ? sel("club", "球団", clubs)
                    : num("year", "対象年度", 2023)}
                </>
              )}
              {id === 12 && (
                <>
                  {sel("category", "大会", [
                    "WBC2023",
                    "WBC2026",
                    "WBC2017",
                    "WBC2013",
                    "WBC2009",
                    "WBC2006",
                    "プレミア122024",
                    "プレミア122019",
                    "プレミア122015",
                    "五輪2020",
                    "五輪2008",
                    "五輪2004",
                    "アジアプロ野球2023",
                    "収録WBC全大会",
                    "複数回選出",
                    "球団別",
                  ])}
                  {o.category === "球団別" && sel("club", "球団", clubs)}
                </>
              )}
              {id === 12 &&
                sel(
                  "position",
                  "ポジション",
                  ["投手", "捕手", "内野手", "外野手", "指名打者"],
                  true,
                )}
              {[15, 18].includes(id) && (
                <>
                  {sel("category", "指標", [
                    "本塁打",
                    "安打",
                    "試合",
                    "打点",
                    "盗塁",
                    "登板",
                    "勝利",
                    "奪三振",
                    "防御率",
                    "WHIP",
                    "実働年数",
                    "収録タイトル数",
                    "代表選出数",
                    ...(id === 18
                      ? [
                          "生年",
                          "身長",
                          "ドラフト年度",
                          "初出場年",
                          "所属順",
                          "日本一の年代",
                        ]
                      : []),
                  ])}
                  {sel("metric", "集計", ["NPB通算", "キャリアハイ", "2026年"])}
                </>
              )}
              {[16, 17].includes(id) &&
                sel(
                  "category",
                  "分類",
                  [
                    "所属",
                    "出身地",
                    "出身校",
                    "タイトル",
                    "記録達成",
                    "日本代表",
                    "MLB",
                    "移籍",
                    "背番号",
                  ],
                  true,
                )}
              {[16, 17, 18].includes(id) && num("items", "人数", 3)}
              {id === 18 && check("asc", "昇順")}
              {id === 20 && (
                <>
                  {num("from", "加入年度の下限", 2000)}
                  {num("to", "加入年度の上限", 2026)}
                  {sel(
                    "transfer",
                    "移籍の種類",
                    [
                      "トレード",
                      "国内FA",
                      "海外FA",
                      "FA",
                      "FA移籍",
                      "ポスティング",
                      "現役ドラフト",
                      "人的補償",
                      "自由契約",
                      "MLBからの復帰",
                      "外国人のNPB間移籍",
                      "金銭トレード",
                    ],
                    true,
                  )}
                  {sel("category", "答える対象", [
                    "選手",
                    "移籍元",
                    "移籍先",
                    "交換相手",
                    "補償選手",
                  ])}
                </>
              )}
              {id === 21 &&
                mode !== "巨大" &&
                sel("size", "盤面の一辺", [3, 2, 4, 5, 12])}
              {id === 8 && (
                <>
                  {sel("category", "年度・球団", teamSets)}
                  {sel("second", "2球団とも出場した選手に絞る", teamSets, true)}
                </>
              )}
              {id === 14 && (
                <>
                  {sel("category", "条件", [
                    "年度別",
                    "球団別",
                    "リーグ優勝",
                    "日本一",
                    "侍ジャパン",
                    "複数球団",
                    "通算勝利ランキング",
                  ])}
                  {o.category === "球団別" && sel("club", "球団", clubs)}
                  {o.category === "通算勝利ランキング" ? (
                    num("count", "上位人数（1〜163）", 10)
                  ) : !o.category || o.category === "年度別" ? (
                    num("year", "年度", 2023)
                  ) : (
                    <>
                      {num("from", "開始年", 2000)}
                      {num("to", "終了年", 2026)}
                    </>
                  )}
                </>
              )}
              {id === 19 && sel("category", "ルール分類", ruleCategories, true)}
            </div>
          )}
        </>
      )}
      <p className="sub">
        基準日 2026年12月30日　／　
        {home?.people ? home.people + "人収録・" : ""}一部年度・項目は未収録
        <br />
        {mode === "勝ち残り" ? "同値のときは先に表示した選手が残ります。 " : ""}
        {mode === "友達指定" ? "練習・記録対象外" : "個人記録の対象"}　／　
        {mode === "早押し" ? "10秒" : "時間無制限"}
      </p>
      <button
        className="primary"
        disabled={loading}
        onClick={() =>
          !logged
            ? go("ログイン")
            : mode === "オンライン"
              ? go("対戦", { id })
              : start({ id, options: o, day })
        }
      >
        {!logged
          ? "ログインして挑戦"
          : day
            ? "1回分を使って開始"
            : mode === "オンライン"
              ? "ルームを選ぶ"
              : mode === "友達指定"
                ? "開始して端末を渡す"
                : "この設定で開始"}{" "}
        <ArrowRight />
      </button>
    </article>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
