import { createHash, randomUUID } from "node:crypto";
import { transaction } from "./store.js";
import { clean, code, jst, period } from "./service.js";
import { make, need } from "./engine.js";
import { play, result, expose } from "./judge.js";
import { version, players } from "./facts.js";
import { dailyConfig } from "./daily.js";
import { community, eraseMessage } from "./fire-community.js";
const hash = (...args) =>
  createHash("sha256").update(JSON.stringify(args)).digest("hex");
const sum = (rows, f) => rows.reduce((n, v) => n + Number(f(v) || 0), 0);
const stats = (rows) => ({
  plays: rows.length,
  wins: sum(rows, (x) => x.correct),
  seconds: Math.round(sum(rows, (x) => x.seconds)),
  xp: sum(rows, (x) => x.xp),
  best: rows.reduce((n, x) => Math.max(n, x.streak), 0),
});
export const recent = (rows) =>
  rows.sort((a, b) => b.created.localeCompare(a.created));
const packet = (r) => ({
  attempt: r.id,
  mode: r.o.mode,
  round: r.round,
  total: r.total,
  view: expose(r.q),
  start: r.started,
  version: r.q.version,
});
function ranking(rows, b, profiles, uid) {
  const metric = Number(b.metric || 0),
    id = Number(b.id || 0),
    since = period(b.period);
  const values = [];
  for (const p of profiles) {
    if (p.blocked) continue;
    const a = rows.filter(
      (r) =>
        r.owner === p.uid &&
        r.created >= since &&
        !r.competition &&
        r.kind &&
        (!id || r.kind === id) &&
        [
          true,
          true,
          r.mode === "サバイバル",
          r.day === jst(Date.parse(r.created)),
          r.kind === id,
          r.kind >= 7 && r.kind <= 14,
          r.kind === 22,
          r.kind === 1 && r.correct,
        ][metric],
    );
    if (!a.length || (metric === 1 && a.length < 10)) continue;
    const s = stats(a),
      high = Math.max(...a.map((r) => r.hits));
    values.push({
      name: p.name,
      code: p.code,
      mine: p.uid === uid,
      n: a.length,
      score: [
        s.wins,
        Math.round((s.wins * 1000) / s.plays) / 10,
        s.best,
        s.wins,
        high,
        high,
        high,
        Math.min(...a.map((r) => r.questions ?? Infinity)),
      ][metric],
    });
  }
  values.sort((a, b) => (metric === 7 ? 1 : -1) * (a.score - b.score));
  values.forEach(
    (v, i) =>
      (v.rank =
        i && v.score === values[i - 1].score ? values[i - 1].rank : i + 1),
  );
  return values;
}
export async function fireService(db, identity, b) {
  const uid = identity.uid,
    op = b.op,
    now = new Date().toISOString(),
    today = jst();
  need(typeof uid === "string" && uid.length && typeof op === "string");
  return transaction(db, async (store) => {
    const { get, put, list, remove, tx } = store;
    let account = await get("accounts", uid);
    if (!account && op === "home") return { newUser: true };
    need(!account?.blocked && !account?.deleted, "利用できないアカウントです");
    const flags = (await get("settings", "flags")) || {};
    let admin = identity.admin === true;
    if (
      identity.emailHash &&
      (op === "profile" || op === "home" || op === "admin" || flags.maintenance)
    ) {
      const doc = db.doc("config/owner"),
        owner = (await tx.get(doc)).data();
      admin =
        !!owner &&
        (owner.uid ? owner.uid === uid : owner.hash === identity.emailHash);
      if (admin && !owner.uid) store.putRaw(doc, { uid });
    }
    need(admin || !flags.maintenance, "メンテナンス中です");
    const save = () => put("accounts", uid, account);
    const days = Array.from({ length: 8 }, (_, i) =>
      jst(Date.now() - 86400000 * i),
    );
    if (op === "profile") {
      const a = b.profile;
      need(
        !a.avatar ||
          (/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(a.avatar) &&
            a.avatar.length < 110000),
        "画像の形式またはサイズが不正です",
      );
      need(!a.title || account?.badges.includes(a.title), "未獲得の称号です");
      if (!account) {
        const id = code();
        need(!(await get("codes", id)));
        account = {
          uid,
          code: id,
          badges: [],
          prefs: {},
          daily: [],
          played: [],
          blocks: [],
          part: 0,
          created: now,
        };
        put("codes", id, { uid });
      }
      account.profile = {
        code: account.code,
        name: clean(a.name, 32),
        team: String(a.team || "").slice(0, 20),
        player: String(a.player || "").slice(0, 50),
        bio: String(a.bio || "").slice(0, 200),
        avatar: a.avatar || null,
        title: a.title || null,
      };
      save();
      return { ok: true };
    }
    need(account, "プロフィールを登録してください");
    const { profile } = account;
    const logs = async (who) =>
      (await list("ledgers", who ? { owner: who } : {})).flatMap((l) => l.rows);
    const valid = async (who) => (await logs(who)).filter((r) => !r.invalid);
    const byCode = async (id) => {
      const p = await get("codes", id);
      return p && (await get("accounts", p.uid));
    };
    if (op === "home" || op === "public") {
      const a = op === "home" ? account : await byCode(b.code);
      need(a && !a.blocked, "利用者が見つかりません");
      const rows = recent(await valid(a.uid));
      const posts = recent(await list("posts", { owner: a.uid })).filter(
        (x) => x.live && !x.hidden,
      );
      const pub = {
        profile: a.profile,
        totals: stats(rows),
        badges: a.badges,
        posts: posts
          .filter((x) => x.owner === a.uid)
          .map((x) => ({ id: x.id, title: x.title })),
      };
      if (op === "public") return pub;
      let streak = 0;
      while (account.played.includes(jst(Date.now() - 86400000 * streak)))
        streak++;
      if (!account.last || Date.now() - Date.parse(account.last) > 120000) {
        account.last = now;
        save();
      }
      const popular = Object.entries((await get("settings", "popular")) || {})
        .map(([kind, n]) => ({ kind: Number(kind), n }))
        .sort((a, b) => b.n - a.n)
        .slice(0, 5);
      const events = (await list("events"))
        .filter((e) => e.starts <= now && e.ends > now)
        .map(({ code, name, ends }) => ({ code, name, ends }));
      return {
        ...pub,
        days,
        admin,
        flags,
        streak,
        daily: account.daily.filter((x) => days.includes(x.day)),
        version,
        people: players.length,
        prefs: account.prefs,
        history: rows
          .slice(0, 50)
          .map(({ kind, correct, hits, total, seconds, created, attempt }) => ({
            kind,
            correct,
            hits,
            total,
            seconds,
            created,
            attempt,
          })),
        breakdown: Object.entries(Object.groupBy(rows, (x) => x.kind)).map(
          ([kind, g]) => ({ kind: Number(kind), ...stats(g) }),
        ),
        popular,
        events,
        latest: (await list("posts", {}, 4, "publicSince")).map((x) => ({
          id: x.id,
          title: x.title,
        })),
      };
    }
    if (op === "rank")
      return ranking(await valid(), b, await list("accounts"), uid);
    if (op === "reset" || op === "delete") {
      need(
        identity.fresh && b.confirm === account.code,
        "Googleで再ログインし、公開IDを確認してください",
      );
      for (const page of await list("ledgers", { owner: uid }))
        remove("ledgers", page.id);
      for (const entry of await list("shares", { owner: uid }))
        remove("shares", entry.token);
      account.badges = [];
      account.profile.title = null;
      account.part = 0;
      account.wins = 0;
      account.reset = now;
      account.played = [];
      if (op === "delete") {
        remove("codes", account.code);
        for (const message of await list("messages", { owner: uid }))
          await eraseMessage({ get, put, remove }, message);
        const rooms = await list("rooms", { owner: uid });
        if (rooms.length) {
          const directory = await get("settings", "rooms");
          for (const room of rooms) remove("rooms", room.id);
          if (directory)
            put("settings", "rooms", {
              items: directory.items.filter(
                (x) => !rooms.some((r) => r.id === x.id),
              ),
            });
        }
        for (const t of [
          "posts",
          "revisions",
          "tickets",

          "attempts",
          "events",
          "matches",
        ])
          for (const x of await list(t, { owner: uid })) remove(t, x.id);
        remove("accounts", uid);
      } else save();
      return { ok: true };
    }
    if (op === "start" || op === "next") {
      const request = clean(b.request, 64);
      const id = hash(uid, request),
        old = await get("attempts", id);
      if (old) {
        need(!old.finished, "すでに終了したプレイです");
        return packet(old);
      }
      let kind = Number(b.id),
        o = b.options || {},
        day = null,
        q,
        total = 1,
        round = 1,
        streak = 0,
        competition = null,
        post = null,
        rev = null,
        practice = false,
        seen = [];
      if (op === "next") {
        const prev = await get("attempts", b.attempt);
        need(
          prev && prev.owner === uid && prev.more && !prev.advanced,
          "次の問題はありません",
        );
        ({ o, total, round, streak, seen, kind } = prev);
        round++;
        prev.advanced = true;
        put("attempts", prev.id, prev, { owner: uid });
      } else if (b.competition) {
        const e = await get("events", b.competition);
        need(e && e.starts <= now && now < e.ends, "開催期間外です");
        need(!e.entries.includes(uid), "参加済みです");
        e.entries.push(uid);
        put("events", e.id, e, { owner: e.owner });
        competition = e.code;
        q = e.q;
        kind = q.id;
        o = { mode: "大会" };
      } else if (b.post) {
        const s = await get("posts", b.post);
        need(
          s && (b.rev ? s.owner === uid : s.live && !s.hidden),
          "公開されていません",
        );
        post = s.id;
        rev = Number(b.rev || s.live);
        const v = await get("revisions", post + "_" + rev);
        need(v);
        practice = !!b.rev;
        kind = 0;
        q = v.q;
        o = { mode: practice ? "テスト" : "投稿" };
        if (!practice) {
          v.started++;
          put("revisions", v.id, v, { owner: v.owner });
        }
      } else if (o.mode === "デイリー") {
        need(
          kind >= 1 && kind <= 21 && days.includes(b.day),
          "デイリーの対象外です",
        );
        day = b.day;
        o = dailyConfig(kind, day);
        account.daily = account.daily.filter((d) => days.includes(d.day));
        need(
          !account.daily.some((d) => d.day === day && d.kind === kind),
          "このデイリーは挑戦済みです",
        );
        account.daily.push({ day, kind, done: false });
        save();
        const key = day + "_" + kind;
        q = await get("daily", key);
        if (!q) {
          q = make(kind, o);
          put("daily", key, q);
        }
        q = structuredClone(q);
      } else {
        need(
          o.mode !== "オンライン" &&
            (!o.friend || (kind === 1 && o.mode === "友達指定")) &&
            !o.axes &&
            !o.winner,
          "専用の設定を利用してください",
        );
        if (o.mode === "友達指定") {
          need(o.friend, "選手を指定してください");
          practice = true;
        }
        total =
          o.mode === "10問"
            ? 10
            : o.mode === "問題数指定"
              ? Number(o.count)
              : ["勝ち残り", "サバイバル"].includes(o.mode) && kind !== 21
                ? null
                : 1;
        need(
          total === null ||
            (Number.isInteger(total) && total > 0 && total <= 1000),
          "問題数は1〜1000問です",
        );
        need(JSON.stringify(o).length < 2500);
        if (!practice) {
          account.prefs[kind] = structuredClone(o);
          save();
        }
      }
      need(!flags["stop" + kind], "このクイズは休止中です");
      if (!q) {
        for (let i = 0; i < 20; i++) {
          q = make(kind, o);
          if (!seen.includes(q.hash)) break;
        }
        need(!seen.includes(q.hash), "重複しない問題を用意できませんでした");
      }
      if (q.view.format === "bulk" && !competition) {
        const agg = await get("aggregates", q.hash);
        q.view.summary = {
          n: agg?.n || 0,
          rate: agg?.n
            ? Math.round((100 * agg.hits) / (agg.n * q.keys.length))
            : null,
        };
      }
      seen.push(q.hash);
      const r = {
        id,
        owner: uid,
        kind,
        q,
        o,
        day,
        total,
        round,
        seen,
        practice,
        streak,
        competition,
        post,
        rev,
        started: now,
        requests: [],
      };
      put("attempts", id, r, { owner: uid });
      return packet(r);
    }
    if (op === "answer") {
      const r = await get("attempts", b.attempt);
      need(
        r && r.owner === uid && (!account.reset || r.started > account.reset),
        "プレイが見つかりません",
      );
      const req = clean(b.request, 64);
      if (r.requests.includes(req)) return r.finished ? r.response : packet(r);
      need(!r.finished, "終了済みです");
      const { q, kind, o, day, competition, post, rev } = r;
      if (competition) {
        const e = await get("events", competition);
        need(e && e.ends > now, "大会が終了しました");
      }
      const seconds = (Date.parse(now) - Date.parse(r.started)) / 1000;
      need(b.action && JSON.stringify(b.action).length < 12000);
      play(
        q,
        q.view.seconds && seconds >= q.view.seconds
          ? { giveup: true }
          : b.action,
      );
      r.requests.push(req);
      const response = packet(r);
      if (q.done) {
        const z = result(q),
          key = q.hash;
        r.streak = z.correct ? r.streak + 1 : 0;
        r.more = !q.gaveUp && (r.total ? r.round < r.total : z.correct);
        if (q.winner && r.more && o.mode === "勝ち残り") o.winner = q.winner;
        if (post) {
          const v = await get("revisions", post + "_" + rev);
          if (v) {
            if (r.practice && !q.gaveUp) v.tested = true;
            if (!r.practice) {
              v.finished++;
              v.seconds += seconds;
              v.wins += Number(z.correct);
              if (!v.users.includes(uid)) v.users.push(uid);
            }
            put("revisions", v.id, v, { owner: v.owner });
          }
        }
        const agg = (await get("aggregates", key)) || {
          n: 0,
          wins: 0,
          hits: 0,
          hist: {},
          cells: [],
        };
        let mine = 0;
        if (!r.practice) {
          const row = {
            attempt: r.id,
            owner: uid,
            kind,
            mode: o.mode,
            day,
            key,
            competition,
            post,
            rev,
            correct: z.correct,
            hits: z.hits,
            total: z.total,
            seconds,
            streak: r.streak,
            questions: z.questions,
            xp: z.correct ? 10 : z.hits ? 2 : 0,
            created: now,
          };
          const ledgerId = uid + "_" + account.part,
            page = (await get("ledgers", ledgerId)) || {
              id: ledgerId,
              owner: uid,
              rows: [],
            };
          page.rows.push(row);
          put("ledgers", ledgerId, page, { owner: uid });
          if (page.rows.length >= 250) account.part++;
          mine = page.rows.filter((x) => x.key === key && !x.invalid).length;
          const badge = (s) => {
            if (!account.badges.includes(s)) account.badges.push(s);
          };
          if (day) {
            const d = account.daily.find(
              (d) => d.day === day && d.kind === kind,
            );
            if (d) d.done = true;
            if (day === today && !account.played.includes(day))
              account.played.push(day);
            if (days.slice(0, 7).every((d) => account.played.includes(d)))
              badge("7日連続");
          }
          if (r.streak >= 50) badge("50連続正解");
          if (q.view.format === "bulk" && z.correct) badge("全マス制覇");
          if (z.correct) {
            account.wins = (account.wins || 0) + 1;
            if (account.wins >= 100) badge("100問正解");
          }
          save();
          if (kind) {
            const pop = (await get("settings", "popular")) || {};
            pop[kind] = (pop[kind] || 0) + 1;
            put("settings", "popular", pop);
          }
          if (!competition && q.view.format !== "chain") {
            agg.n++;
            agg.wins += Number(z.correct);
            agg.hits += z.hits;
            agg.hist[z.hits] = (agg.hist[z.hits] || 0) + 1;
            if (["bulk", "grid"].includes(q.view.format))
              for (const [k, n] of Object.entries(q.found)) {
                const v = agg.cells.find((x) => x.k === k && x.n === n);
                if (v) v.votes++;
                else agg.cells.push({ k, n, votes: 1 });
              }
            agg.cells.sort((a, b) => b.votes - a.votes);
            put("aggregates", key, agg);
          }
        }
        const summary = {
          n: agg.n,
          mine,
          rate: agg.n ? Math.round((agg.wins * 100) / agg.n) : null,
          average: agg.n ? (agg.hits / agg.n).toFixed(1) : null,
          higher: sum(Object.keys(agg.hist), (k) =>
            Number(k) > z.hits ? agg.hist[k] : 0,
          ),
          cells: agg.cells,
          rarest:
            agg.n >= 5 ? agg.cells.filter((c) => q.found[c.k]).at(-1)?.n : null,
        };
        response.result = competition
          ? { competition, hits: z.hits, total: z.total, seconds }
          : {
              ...z,
              seconds,
              agg: summary,
              more: r.more,
              streak: r.streak,
              practice: r.practice,
            };
        r.finished = true;
        r.response = response;
        if (competition) r.answers = z.answers;
        delete r.q;
        if (!r.more) {
          delete r.seen;
          delete r.o;
        }
      }
      put("attempts", r.id, r, { owner: uid });
      return response;
    }
    return community({
      ...store,
      account,
      uid,
      admin,
      profile,
      flags,
      byCode,
      b,
      op,
      now,
      logs,
      valid,
      recent,
      save,
    });
  });
}
