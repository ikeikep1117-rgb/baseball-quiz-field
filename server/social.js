import coverage from "../data/coverage.json" with { type: "json" };
import { code, clean } from "./service.js";
import { make, need, init, shuffle } from "./engine.js";
import {
  players,
  version,
  sets,
  normalize,
  aliases,
  clubsOf,
} from "./facts.js";
import { expose, play } from "./judge.js";
const json = JSON.stringify;
export const templates = [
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
export function custom(c) {
  clean(c.title, 80);
  clean(c.prompt, 500);
  const i = templates.indexOf(c.type);
  need(i >= 0, "形式を確認してください");
  const view = { prompt: c.prompt, format: "text" };
  if (c.seconds) view.seconds = Math.max(1, Math.min(3600, Number(c.seconds)));
  if (i === 7) {
    let axes = c.answers.trim().split(/[、,\s]+/);
    need(
      [4, 6, 8, 10].includes(axes.length),
      "縦軸、横軸の順に4〜10球団を入力してください",
    );
    let q = make(21, { axes, size: axes.length / 2 });
    q.view.prompt = c.prompt;
    q.id = 0;
    return q;
  }
  const rows = clean(c.answers, 50000)
    .split(/\r?\n/)
    .map((s, j) => {
      let [name, ...alt] = s.split("|").map((t) => t.trim());
      need(
        name && name.length <= 100,
        "回答の" + (j + 1) + "行目が空欄または100文字超です",
      );
      return {
        name,
        names: [name, ...alt].filter(Boolean).map(normalize),
        id: name,
      };
    });
  need(
    new Set(rows.map((k) => k.names[0])).size === rows.length &&
      rows.length <= 500,
    "重複を削除し500行以内にしてください",
  );
  let keys = rows,
    h;
  if ([0, 1, 5, 6, 9].includes(i)) {
    let opts =
      i === 1
        ? ["○", "×"]
        : String(c.options || "")
            .trim()
            .split(/\r?\n/)
            .map((x) => x.trim());
    need(
      (i === 5
        ? opts.length >= 3
        : opts.length === [4, 2, 0, 0, 0, 3, 4, 0, 0, 2][i]) &&
        opts.every(Boolean) &&
        new Set(opts.map(normalize)).size === opts.length &&
        rows.length === 1 &&
        opts.filter((v) => rows[0].names.includes(normalize(v))).length === 1,
      "選択肢の数・重複・正解との一致を確認してください",
    );
    view.format = "choice";
    view.options = shuffle(opts);
  } else if (i === 3) {
    view.format = "bulk";
    view.items = rows.map((_, n) => String(n + 1));
  } else if (i === 4) {
    need(rows.length >= 2 && rows.length <= 20);
    view.format = "order";
    view.options = shuffle(rows.map((k) => k.name));
  } else {
    need(rows.length === 1, "正解は1行で指定してください");
    if (i === 8) {
      let hints = clean(c.options).split("\n");
      h = Object.fromEntries(hints.map((v, n) => ["ヒント" + (n + 1), v]));
      view.hints = Object.keys(h);
      view.max = hints.length;
    }
  }
  return init({ view, keys, tries: 3, h, why: c.why }, 0, { mode: "投稿" });
}
export async function social({ uid, admin, profile, all, one, b, op }) {
  if (op === "inquiry") {
    await all(
      "insert into inquiries(uid,category,body) values($1,$2,$3)",
      uid,
      clean(b.category, 50),
      clean(b.body, 2000),
    );
    return { ok: true };
  }
  if (op === "share") {
    const a = await one(
      "select attempt from results join attempts on attempts.id=results.attempt where results.uid=$1 and attempt=$2 and not invalid and competition is null",
      uid,
      b.attempt,
    );
    need(a, "この結果は共有できません");
    if (b.revoke) {
      await all("delete from share_tokens where attempt=$1", a.attempt);
      return {};
    }
    return one(
      "insert into share_tokens(attempt) values($1) on conflict(attempt) do update set attempt=excluded.attempt returning token",
      a.attempt,
    );
  }
  if (op === "shared") {
    const a = await one(
      "select p.name,r.kind,r.correct,r.hits,r.total,r.seconds,r.key from share_tokens join results r using(attempt) join profiles p on p.uid=r.uid where token=$1 and not invalid and not p.blocked",
      b.token,
    );
    need(a, "共有が解除されています");
    const mine = await one(
      "select correct,hits,total,seconds from results where uid=$1 and key=$2 and not invalid order by created desc limit 1",
      uid,
      a.key,
    );
    delete a.key;
    return { ...a, mine };
  }
  if (op === "chat") {
    if (b.create) {
      need(!profile.muted);
      await all(
        "insert into rooms(name,type,owner_id) values($1,'自由',$2)",
        clean(b.create, 40),
        uid,
      );
    }
    if (b.send) {
      need(!profile.muted, "発言が制限されています");
      const a = b.options?.map((v) => clean(v, 60));
      need(
        !a || (a.length >= 2 && a.length <= 8 && new Set(a).size === a.length),
        "投票は2〜8択にしてください",
      );
      await all(
        "insert into messages(room,uid,body,options) values($1,$2,$3,$4)",
        b.room,
        uid,
        clean(b.send),
        json(a || null),
      );
    }
    if (b.remove)
      await all("delete from messages where uid=$1 and id=$2", uid, b.remove);
    if (b.block) {
      await all(
        "insert into blocks select $1,uid from profiles where code=$2 and uid<>$1 on conflict do nothing",
        uid,
        b.block,
      );
    }
    if (b.vote) {
      const msg = await one("select options from messages where id=$1", b.vote);
      need(msg?.options?.[b.choice]);
      await all(
        "insert into votes values($1,$2,$3) on conflict do nothing",
        b.vote,
        uid,
        b.choice,
      );
    }
    const rooms = await all("select id,name from rooms order by created,id");
    const messages = await all(
      `select m.id,p.name,p.avatar,p.code,m.uid=$1 mine,m.body,m.options,m.created,(select jsonb_agg(choice) from votes where message=m.id) votes from messages m join profiles p on m.uid=p.uid where m.room=$2 and m.id<$3 and not p.blocked and not exists(select 1 from blocks where uid=$1 and target=m.uid) order by m.id desc limit 35`,
      uid,
      b.room || rooms[0].id,
      b.before || "9223372036854775807",
    );
    return { rooms, messages: messages.reverse() };
  }
  if (op === "match") {
    if (b.create) {
      let c = code(),
        q = make(
          b.id,
          b.id === 1
            ? { mode: "友達指定", friend: clean(b.friend, 50) }
            : { mode: "オンライン" },
        );
      need([1, 22].includes(b.id));
      await all(
        "insert into matches(code,host,kind,game) values($1,$2,$3,$4)",
        c,
        uid,
        b.id,
        json(q),
      );
      return { code: c, waiting: true };
    }
    let m = await one(
      "select * from matches where code=$1 and expires>now() for update",
      b.code,
    );
    need(m, "ルームが見つからないか有効期限切れです");
    if (b.join && !m.guest && uid !== m.host && !m.ended) {
      await all("update matches set guest=$2 where code=$1", b.code, uid);
      m.guest = uid;
    }
    need(m.guest === uid || m.host === uid, "参加していないルームです");
    const mine = () =>
      m.kind === 1 ? m.guest === uid : (m.turn % 2 ? m.guest : m.host) === uid;
    if (b.leave) {
      await all("update matches set ended=true where code=$1", b.code);
      return { ended: true };
    }
    if (
      b.action &&
      !(await one(
        "select 1 from turns where code=$1 and request=$2",
        b.code,
        b.request,
      ))
    ) {
      need(
        !m.ended && mine() && m.guest && m.turn === b.turn,
        "現在は回答できません",
      );
      const before = m.game.used.length;
      play(m.game, b.action);
      if (m.kind === 1 || before !== m.game.used.length) {
        await all(
          "insert into turns values($1,$2,$3,$4)",
          m.code,
          m.turn,
          b.request,
          uid,
        );
        m.turn++;
      }
      m.ended = !!m.game.done;
      await all(
        "update matches set turn=$2,game=$3,ended=$4 where code=$1",
        m.code,
        m.turn,
        json(m.game),
        m.ended,
      );
    }
    return {
      code: m.code,
      waiting: !m.guest,
      ended: m.ended,
      turn: m.turn,
      mine: mine(),
      view: expose(m.game),
    };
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
    const c = b.config,
      q = custom(c);
    if (c.origin)
      need(
        await one(
          "select id from submissions where id=$1 and live is not null and not hidden",
          c.origin,
        ),
      );
    let s = b.id
      ? await one(
          "select id from submissions where id=$1 and author=$2 for update",
          b.id,
          uid,
        )
      : await one(
          "insert into submissions(author) values($1) returning id",
          uid,
        );
    need(s, "編集権限がありません");
    return one(
      "insert into submission_versions(post,rev,config,question) select $1,coalesce(max(rev),0)+1,$2,$3 from submission_versions where post=$1 returning post,rev",
      s.id,
      json(c),
      json(q),
    );
  }
  if (op === "posts") {
    if (b.publish) {
      need(
        await one(
          "select tested from submission_versions where post=$1 and rev=$2 and tested",
          b.id,
          b.publish,
        ),
        "先にテストプレイを完了してください",
      );
      await all(
        "update submissions set live=$1,hidden=false where id=$2 and author=$3",
        b.publish,
        b.id,
        uid,
      );
    }
    if (b.hide)
      await all(
        "update submissions set hidden=true where id=$1 and author=$2",
        b.hide,
        uid,
      );
    if (b.remove)
      await all(
        "update submissions set live=null,hidden=true where id=$1 and author=$2",
        b.remove,
        uid,
      );
    const posts = await all(
      `select s.id,p.name,s.author=$1 mine,v.rev,s.live,v.tested,s.hidden,v.config,v.created,count(a.id)::int plays,count(distinct a.uid)::int users,round(avg(r.correct::int)*100) rate,round(avg(r.seconds)::numeric,1) seconds,count(a.id) filter(where a.finished is null)::int abandoned from submissions s join profiles p on p.uid=s.author join submission_versions v on v.post=s.id left join attempts a on a.post=s.id and a.rev=v.rev and not a.practice left join results r on r.attempt=a.id where not p.blocked and (s.author=$1 or (s.live=v.rev and not s.hidden)) group by s.id,p.name,v.post,v.rev order by v.created desc limit 200`,
      uid,
    );
    return posts.map((p) => {
      if (!p.mine) {
        const { title, type, description, level, tags, team, origin } =
          p.config;
        p.config = { title, type, description, level, tags, team, origin };
      }
      return p;
    });
  }
  if (op === "copy") {
    const v = await one(
      "select config from submissions join submission_versions on post=id and rev=live where id=$1 and not hidden and exists(select 1 from attempts where post=$1 and uid=$2 and finished is not null)",
      b.id,
      uid,
    );
    need(v, "プレイを完了すると複製できます");
    return { ...v.config, origin: b.id };
  }
  if (op === "events") {
    if (b.create) {
      const x = b.create;
      need(
        Date.parse(x.ends) > Date.parse(x.starts),
        "開始・終了時刻を確認してください",
      );
      await all(
        "insert into competitions values($1,$2,$3,$4,$5,$6,$7)",
        code(),
        uid,
        clean(x.name, 60),
        String(x.description || "").slice(0, 500),
        x.starts,
        x.ends,
        json(make(x.id, x.options || {})),
      );
    }
    const events = await all(
      `select c.code,c.name,c.description,c.starts,c.ends,c.question->>'id' kind,now() between starts and ends active,now()>ends closed,count(a.id)::int entries,bool_or(a.uid=$1) entered from competitions c left join attempts a on a.competition=c.code group by c.code order by c.starts desc`,
      uid,
    );
    const scores = b.code
      ? await all(
          `select p.name,p.code,a.uid=$2 mine,r.hits,r.total,rank() over(order by r.hits desc) rank,case when c.ends<now() and a.uid=$2 then r.details->'answers' end answers from attempts a join competitions c on c.code=a.competition join results r on r.attempt=a.id join profiles p on a.uid=p.uid where a.competition=$1 and not r.invalid order by rank`,
          b.code,
          uid,
        )
      : [];
    return { events, scores };
  }
  if (op === "admin") {
    need(admin, "管理権限がありません");
    if (b.change) {
      const { type, target, value, reason } = b.change;
      const why = clean(reason, 300);
      if (["blocked", "muted"].includes(type))
        await all(
          "update profiles set " + type + "=$2 where code=$1 and uid<>$3",
          target,
          !!value,
          uid,
        );
      else if (type === "mask")
        await all(
          "update profiles set avatar=null,name='非表示',bio='' where code=$1",
          target,
        );
      else if (type === "invalid")
        await all(
          "update results set invalid=$2 where attempt=$1",
          target,
          !!value,
        );
      else if (type === "hide")
        await all("update submissions set hidden=true where id=$1", target);
      else if (type === "message")
        await all("delete from messages where id=$1", target);
      else if (type === "ticket")
        await all("update inquiries set state='確認済み' where id=$1", target);
      else if (type === "daily") {
        need(
          target >= new Date(Date.now() + 32400000).toISOString().slice(0, 10),
        );
        await all(
          "insert into daily_slots values($1,$2,$3)",
          target,
          Number(value),
          json(make(Number(value), { mode: "デイリー" })),
        );
      } else if (
        type === "flag" &&
        /^(maintenance|notice|stop\d{1,2})$/.test(target)
      )
        await all(
          "insert into flags values($1,$2) on conflict(name) do update set value=excluded.value",
          target,
          String(value).slice(0, 1200),
        );
      else throw Error("未対応の操作です");
      await all(
        "insert into admin_audit(actor,action,target,reason) values($1,$2,$3,$4)",
        uid,
        type,
        target,
        why,
      );
    }
    return {
      version,
      coverage: coverage.summary,
      players: players.length,
      awards: sets.draft.length,
      metrics: await one(
        "select count(*) users,count(*) filter(where last_seen>now()-interval '5 minutes') online,pg_database_size(current_database()) bytes,(select count(*) from submissions) posts from profiles",
      ),
      users: await all(
        "select code,name,muted,blocked from profiles order by joined desc",
      ),
      tickets: await all(
        "select id,category,body,state from inquiries order by created desc limit 100",
      ),
      audit: await all(
        "select action,target,reason,created from admin_audit order by id desc limit 20",
      ),
      stats: await all(
        "select kind,count(*) plays,round(avg(correct::int)*100) rate,round(avg(seconds)::numeric) seconds from results where not invalid group by kind",
      ),
      scores: await all(
        "select attempt,name,kind,hits,invalid from results join profiles using(uid) order by created desc limit 50",
      ),
    };
  }
  throw Error("操作を確認してください");
}
