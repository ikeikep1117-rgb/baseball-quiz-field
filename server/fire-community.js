import { randomUUID } from "node:crypto";
import { code, clean, jst } from "./service.js";
import { custom } from "./social.js";
import { make, need } from "./engine.js";
import { expose, play } from "./judge.js";
import { aliases, normalize, clubsOf, players, version } from "./facts.js";
import coverage from "../data/coverage.json" with { type: "json" };
import { dailyConfig } from "./daily.js";
const lobby = [
  { id: "main", name: "全体チャット" },
  { id: "play", name: "対戦募集" },
];
const summary = ({ correct, hits, total, seconds }) => ({
  correct,
  hits,
  total,
  seconds,
});
// 本文はタイムラインか過去ログに、参照用の位置情報はmessagesに保存する。
export async function eraseMessage({ get, put, remove }, item) {
  need(item, "発言が見つかりません");
  const timeline = await get("timelines", item.room);
  const archive = item.room + "_" + item.page;
  const doc =
    item.page === timeline.pages ? timeline : await get("archives", archive);
  doc.items = doc.items.filter((m) => m.id !== item.id);
  if (doc !== timeline) put("archives", archive, doc);
  timeline.revision = randomUUID();
  put("timelines", item.room, timeline);
  remove("messages", item.id);
}
export async function community({
  get,
  put,
  list,
  remove,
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
}) {
  const write = (table, x) =>
    put(table, x.id, x, {
      owner: x.owner,
      ...(table === "posts" && x.live && !x.hidden
        ? { publicSince: x.created }
        : {}),
    });
  if (op === "inquiry") {
    write("tickets", {
      id: randomUUID(),
      owner: uid,
      category: clean(b.category, 50),
      body: clean(b.body, 2000),
      created: now,
      state: "未対応",
    });
    return { ok: true };
  }
  if (op === "share") {
    const a = await get("attempts", b.attempt);
    need(
      a && a.owner === uid && !a.practice && !a.competition && a.finished,
      "この結果は共有できません",
    );
    if (a.token) remove("shares", a.token);
    a.token = b.revoke ? null : randomUUID();
    if (a.token)
      put(
        "shares",
        a.token,
        { token: a.token, owner: uid, attempt: a.id },
        { owner: uid },
      );
    write("attempts", a);
    return { token: a.token };
  }
  if (op === "shared") {
    const s = await get("shares", b.token);
    const a = s && (await get("accounts", s.owner));
    const row =
      s && (await valid(s.owner)).find((x) => x.attempt === s.attempt);
    need(a && !a.blocked && row, "共有が解除されています");
    const mine = recent(await valid(uid)).find((x) => x.key === row.key);
    return {
      name: a.profile.name,
      kind: row.kind,
      ...summary(row),
      mine: mine && summary(mine),
    };
  }
  if (op === "match") {
    if (b.create) {
      need([1, 22].includes(b.id));
      const id = code();
      const q = make(
        b.id,
        b.id === 1
          ? { mode: "友達指定", friend: clean(b.friend, 60) }
          : { mode: "オンライン" },
      );
      need(!(await get("matches", id)));
      write("matches", {
        id,
        owner: uid,
        q,
        turn: 0,
        guest: null,
        requests: [],
        expires: Date.now() + 86400000,
      });
      return { code: id, waiting: true };
    }
    const m = await get("matches", b.code);
    need(m && Date.now() < m.expires, "ルームが見つからないか有効期限切れです");
    if (b.join && !m.guest && m.owner !== uid && !m.ended) {
      m.guest = uid;
      write("matches", m);
    }
    need([m.owner, m.guest].includes(uid), "参加していないルームです");
    const mine = () =>
      m.q.id === 1 ? m.guest === uid : (m.turn % 2 ? m.guest : m.owner) === uid;
    if (b.leave) {
      m.ended = true;
      write("matches", m);
      return { ended: true };
    }
    if (b.action && !m.requests.includes(b.request)) {
      need(
        !m.ended && mine() && m.guest && m.turn === b.turn,
        "現在は回答できません",
      );
      const before = m.q.used.length;
      play(m.q, b.action);
      if (m.q.id === 1 || before !== m.q.used.length) m.turn++;
      m.ended = !!m.q.done;
      m.requests.push(clean(b.request, 64));
      write("matches", m);
    }
    return {
      code: m.id,
      waiting: !m.guest,
      turn: m.turn,
      ended: !!m.ended,
      mine: mine(),
      view: expose(m.q),
    };
  }
  if (op === "chat") {
    const directory = (await get("settings", "rooms")) || {
      items: (await list("rooms")).map(({ id, name }) => ({ id, name })),
    };
    if (b.create) {
      need(!account.muted);
      const id = randomUUID(),
        name = clean(b.create, 40);
      write("rooms", { id, name, owner: uid });
      directory.items.push({ id, name });
      put("settings", "rooms", directory);
    }
    const rooms = [...lobby, ...directory.items];
    const room = b.room || "main";
    need(
      rooms.some((r) => r.id === room),
      "ルームがありません",
    );
    if (b.block) {
      const target = await byCode(b.block);
      need(target && target.uid !== uid);
      if (!account.blocks.includes(target.uid)) account.blocks.push(target.uid);
      save();
    }
    const timeline = (await get("timelines", room)) || {
      pages: 0,
      items: [],
      revision: "empty",
    };
    if (
      !b.before &&
      !b.create &&
      !b.send &&
      !b.block &&
      !b.remove &&
      !b.vote &&
      b.revision &&
      b.revision === timeline.revision &&
      b.roomCount === rooms.length
    )
      return { unchanged: true };
    const prior = b.before && (await get("messages", b.before));
    const page = prior?.room === room ? prior.page : timeline.pages;
    const batch =
      page === timeline.pages
        ? timeline
        : (await get("archives", room + "_" + page)) || { items: [] };
    if (b.send) {
      need(!account.muted, "発言が制限されています");
      const options = b.options?.map((x) => clean(x, 60));
      need(
        !options ||
          (options.length >= 2 &&
            options.length <= 8 &&
            new Set(options).size === options.length),
        "投票は2〜8択です",
      );
      const id = randomUUID();
      if (timeline.items.length >= 70) {
        put("archives", room + "_" + timeline.pages, { items: timeline.items });
        timeline.pages++;
        timeline.items = [];
      }
      timeline.items.push({
        id,
        owner: uid,
        created: now,
        body: clean(b.send),
        options,
        votes: {},
      });
      write("messages", { id, owner: uid, room, page: timeline.pages });
      timeline.revision = randomUUID();
      put("timelines", room, timeline);
    }
    if (b.vote || b.remove) {
      const item = await get("messages", b.vote || b.remove);
      need(item && item.room === room);
      const doc =
        item.page === timeline.pages
          ? timeline
          : await get("archives", room + "_" + item.page);
      const m = doc.items.find((v) => v.id === item.id);
      need(m);
      if (b.remove) {
        need(m.owner === uid);
        await eraseMessage({ get, put, remove }, item);
      } else {
        need(Number.isInteger(b.choice) && m.options?.[b.choice]);
        m.votes[uid] ??= b.choice;
      }
      doc.revision = randomUUID();
      if (item.page === timeline.pages) put("timelines", room, doc);
      else put("archives", room + "_" + item.page, doc);
    }
    let entries = batch.items;
    if (b.before && prior?.room === room)
      entries = entries.slice(
        0,
        entries.findIndex((x) => x.id === b.before),
      );
    if (entries.length < 35 && page > 0)
      entries = [
        ...(await get("archives", room + "_" + (page - 1))).items,
        ...entries,
      ];
    const messages = [];
    for (const m of entries.slice(-35)) {
      if (account.blocks.includes(m.owner)) continue;
      const p = await get("accounts", m.owner);
      if (!p || p.blocked) continue;
      const { name, code, avatar } = p.profile;
      messages.push({
        name,
        code,
        avatar,
        mine: p.uid === uid,
        created: m.created,
        id: m.id,
        body: m.body,
        options: m.options,
        votes: Object.values(m.votes),
      });
    }
    return { rooms, messages, revision: timeline.revision };
  }
  if (op === "picker") {
    const q = String(b.search || "");
    need(q || b.club, "検索条件を指定してください");
    return players
      .filter(
        (p) =>
          (!b.club || clubsOf(p).includes(b.club)) &&
          aliases(p, true).some((s) => s.includes(normalize(q))),
      )
      .slice(0, 200)
      .map((p) => p.name);
  }
  if (op === "savePost") {
    const config = b.config,
      q = custom(config);
    if (config.origin) {
      const p = await get("posts", config.origin);
      need(p?.live && !p.hidden);
    }
    const s = b.id
      ? await get("posts", b.id)
      : { id: randomUUID(), owner: uid, latest: 0, created: now, hidden: true };
    need(s && s.owner === uid, "編集権限がありません");
    const rev = ++s.latest;
    write("posts", s);
    write("revisions", {
      id: s.id + "_" + rev,
      owner: uid,
      post: s.id,
      rev,
      created: now,
      q,
      config,
      tested: false,
      started: 0,
      finished: 0,
      wins: 0,
      users: [],
      seconds: 0,
    });
    return { post: s.id, rev };
  }
  if (op === "posts") {
    if (b.publish || b.hide || b.remove) {
      const s = await get("posts", b.id || b.hide || b.remove);
      need(s && s.owner === uid, "編集権限がありません");
      if (b.publish) {
        const v = await get("revisions", s.id + "_" + Number(b.publish));
        need(v?.tested, "先にテストプレイを完了してください");
        s.live = v.rev;
        s.title = v.config.title;
        s.hidden = false;
      } else {
        s.hidden = true;
        if (b.remove) s.live = null;
      }
      write("posts", s);
    }
    const result = [];
    for (const s of await list("posts")) {
      const mine = s.owner === uid;
      if (!mine && (!s.live || s.hidden)) continue;
      const p = await get("accounts", s.owner);
      if (!p || p.blocked) continue;
      for (let rev = mine ? s.latest : s.live; rev > 0; rev--) {
        const v = await get("revisions", s.id + "_" + rev);
        if (v) {
          const { title, type, description, level, tags, team, origin } =
            v.config;
          result.push({
            id: s.id,
            name: p.profile.name,
            mine,
            rev,
            live: s.live,
            tested: v.tested,
            hidden: s.hidden,
            config: mine
              ? v.config
              : { title, type, description, level, tags, team, origin },
            created: v.created,
            plays: v.started,
            users: v.users.length,
            rate: v.finished ? Math.round((v.wins * 100) / v.finished) : null,
            seconds: v.finished ? (v.seconds / v.finished).toFixed(1) : null,
            abandoned: v.started - v.finished,
          });
        }
        if (!mine) break;
      }
    }
    return recent(result).slice(0, 200);
  }
  if (op === "copy") {
    const s = await get("posts", b.id);
    need(
      s?.live &&
        !s.hidden &&
        (await valid(uid)).some((x) => x.post === s.id && x.rev === s.live),
      "プレイを完了すると複製できます",
    );
    return {
      ...(await get("revisions", s.id + "_" + s.live)).config,
      origin: s.id,
    };
  }
  if (op === "events") {
    if (b.create) {
      const c = b.create,
        id = code();
      need(
        Date.parse(c.ends) > Date.parse(c.starts),
        "開始・終了時刻を確認してください",
      );
      need(!c.options?.friend && !c.options?.winner);
      write("events", {
        id,
        owner: uid,
        code: id,
        name: clean(c.name, 60),
        description: String(c.description || "").slice(0, 500),
        starts: new Date(c.starts).toISOString(),
        ends: new Date(c.ends).toISOString(),
        q: make(c.id, c.options || {}),
        entries: [],
      });
    }
    const events = (await list("events"))
      .map(({ code, name, description, starts, ends, q, entries }) => ({
        code,
        name,
        description,
        starts,
        ends,
        kind: q.id,
        active: starts <= now && now < ends,
        closed: ends <= now,
        entered: entries.includes(uid),
        entries: entries.length,
      }))
      .sort((a, b) => b.starts.localeCompare(a.starts));
    const e = events.find((x) => x.code === b.code),
      scores = [];
    if (e)
      for (const r of (await valid())
        .filter((r) => r.competition === e.code)
        .sort((a, b) => b.hits - a.hits)) {
        const a = await get("accounts", r.owner);
        if (!a || a.blocked) continue;
        const mine = r.owner === uid;
        scores.push({
          name: a.profile.name,
          code: a.code,
          mine,
          hits: r.hits,
          total: r.total,
          rank:
            scores.at(-1)?.hits === r.hits
              ? scores.at(-1).rank
              : scores.length + 1,
          answers:
            mine && e.closed
              ? (await get("attempts", r.attempt))?.answers
              : undefined,
        });
      }
    return { events, scores };
  }
  if (op === "admin") {
    need(admin, "管理権限がありません");
    if (b.change) {
      const { type, target, value } = b.change,
        reason = clean(b.change.reason, 300);
      if (["blocked", "muted", "mask"].includes(type)) {
        const a = await byCode(target);
        need(a && a.uid !== uid);
        if (type === "mask")
          Object.assign(a.profile, { avatar: null, name: "非表示", bio: "" });
        else a[type] = !!value;
        put("accounts", a.uid, a);
      } else if (
        type === "flag" &&
        /^(maintenance|notice|stop\d{1,2})$/.test(target)
      ) {
        flags[target] = String(value).slice(0, 1200);
        put("settings", "flags", flags);
      } else if (type === "invalid") {
        const a = await get("attempts", target);
        need(a);
        const l = (await list("ledgers", { owner: a.owner })).find((x) =>
          x.rows.some((r) => r.attempt === target),
        );
        need(l);
        l.rows.find((x) => x.attempt === target).invalid = !!value;
        write("ledgers", l);
      } else if (type === "message")
        await eraseMessage({ get, put, remove }, await get("messages", target));
      else if (type === "ticket" || type === "hide") {
        const t = type === "ticket" ? "tickets" : "posts",
          v = await get(t, target);
        need(v);
        if (t === "posts") v.hidden = true;
        else v.state = "確認済み";
        write(t, v);
      } else if (type === "daily") {
        const id = Number(value),
          key = target + "_" + id;
        need(
          /^\d{4}-\d{2}-\d{2}$/.test(target) &&
            target >= jst() &&
            id >= 1 &&
            id <= 21 &&
            !(await get("daily", key)),
          "予約済みか対象外です",
        );
        put("daily", key, make(id, dailyConfig(id, target)));
      } else throw Error("未対応の操作です");
      put("audit", randomUUID(), {
        action: type,
        target,
        reason,
        created: now,
      });
    }
    const all = await list("accounts"),
      users = all.map((x) => ({
        code: x.code,
        name: x.profile.name,
        muted: !!x.muted,
        blocked: !!x.blocked,
      }));
    const history = recent(await logs());
    const stats = Object.entries(
      Object.groupBy(
        history.filter((r) => !r.invalid),
        (r) => r.kind,
      ),
    ).map(([kind, a]) => ({
      kind: +kind,
      plays: a.length,
      rate: Math.round((100 * a.filter((r) => r.correct).length) / a.length),
      seconds: Math.round(a.reduce((v, r) => v + r.seconds, 0) / a.length),
    }));
    return {
      version,
      coverage: coverage.summary,
      players: players.length,
      metrics: {
        users: users.length,
        online: all.filter((x) => Date.now() - Date.parse(x.last) < 300000)
          .length,
        posts: (await list("posts")).length,
      },
      users,
      tickets: recent(await list("tickets"))
        .map(({ id, category, body, state }) => ({ id, category, body, state }))
        .slice(0, 100),
      audit: recent(await list("audit")).slice(0, 20),
      stats,
      scores: history
        .slice(0, 50)
        .map(({ attempt, owner, kind, hits, invalid }) => ({
          attempt,
          name: all.find((u) => u.uid === owner)?.profile.name,
          kind,
          hits,
          invalid,
        })),
    };
  }
  throw Error("操作を確認してください");
}
