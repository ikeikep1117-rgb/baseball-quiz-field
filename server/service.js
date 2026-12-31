import { randomUUID, randomBytes } from "node:crypto";
import { make, need, init, shuffle } from "./engine.js";
import { expose, play, result } from "./judge.js";
import { players, version, normalize, aliases, clubsOf } from "./facts.js";
import { dailyConfig } from "./daily.js";
import { social } from "./social.js";
export const jst = (time = Date.now()) =>
  new Date(time + 32400000).toISOString().slice(0, 10);
export function period(unit, now = Date.now()) {
  const d = new Date(jst(now) + "T00:00:00Z");
  if (unit === "週") d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  if (unit === "月") d.setUTCDate(1);
  if (unit === "年") d.setUTCMonth(0, 1);
  return new Date(
    !["日", "週", "月", "年"].includes(unit) ? 0 : d.getTime() - 32400000,
  ).toISOString();
}
export const clean = (s, max = 500) => {
  need(
    typeof s === "string" && s.trim() && s.length <= max,
    "入力内容と長さを確認してください（最大" + max + "字）",
  );
  return s.trim();
};
const json = JSON.stringify;
export const code = () => randomBytes(6).toString("hex").toUpperCase();
export async function service(tx, auth, b) {
  const { uid, admin, fresh } = auth,
    op = b.op;
  const all = async (s, ...v) => (await tx.query(s, v)).rows;
  const one = async (...a) => (await all(...a))[0];
  await all("set local search_path=bqf,public");
  const profile = await one(
    "select * from profiles where uid=$1 for update",
    uid,
  );
  need(!profile?.blocked, "利用停止中です");
  const flags = Object.fromEntries(
    (await all("select * from flags")).map((r) => [r.name, r.value]),
  );
  need(admin || !flags.maintenance, "メンテナンス中です");
  if (op === "profile") {
    let a = b.profile;
    need(
      !a.avatar ||
        (/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(a.avatar) &&
          a.avatar.length < 110000),
      "画像のサイズ・形式を確認してください",
    );
    if (a.title)
      need(
        await one(
          "select 1 from user_achievements where uid=$1 and badge=$2",
          uid,
          a.title,
        ),
        "未獲得の称号です",
      );
    await all(
      "insert into profiles(uid,name,team,player,bio,avatar,title) values($1,$2,$3,$4,$5,$6,$7) on conflict(uid) do update set name=$2,team=$3,player=$4,bio=$5,avatar=$6,title=$7",
      uid,
      clean(a.name, 32),
      String(a.team || "").slice(0, 20),
      String(a.player || "").slice(0, 50),
      String(a.bio || "").slice(0, 200),
      a.avatar || null,
      a.title || null,
    );
    return { ok: true };
  }
  if (!profile && op === "home") return { newUser: true };
  need(profile, "プロフィールを登録してください");
  delete profile.uid;
  await all("update profiles set last_seen=now() where uid=$1", uid);
  if (op === "home" && admin) {
    await all(
      "delete from answer_events where ctid in (select ctid from answer_events where created<now()-interval '1 day' limit 500)",
    );
    await all("delete from matches where expires<now()");
  }
  if (op === "home" || op === "public") {
    const target =
      op === "public"
        ? await one(
            "select uid,name,code,avatar,team,player,title,bio from profiles where code=$1 and not blocked",
            b.code,
          )
        : { ...profile, uid };
    need(target, "利用者が見つかりません");
    const who = target.uid;
    delete target.uid;
    const totals = await one(
      "select count(*)::int plays,count(*) filter(where correct)::int wins,coalesce(sum(seconds),0)::int seconds,coalesce(sum(amount),0)::int xp,max(streak) best from results join xp_events using(attempt) where uid=$1 and not invalid",
      who,
    );
    const badges = (
      await all("select badge from user_achievements where uid=$1", who)
    ).map((a) => a.badge);
    const pub = {
      profile: target,
      totals,
      badges,
      posts: await all(
        "select id,config->>'title' title from submissions join submission_versions on post=id and rev=live where author=$1 and not hidden",
        who,
      ),
    };
    if (op === "public") return pub;
    const days = Array.from({ length: 8 }, (_, i) =>
      jst(Date.now() - 86400000 * i),
    );
    const daily = await all(
      "select day::text as day,kind,finished is not null done from attempts where uid=$1 and day>=$2",
      uid,
      days[7],
    );
    const played = (
      await all(
        "select distinct day::text d from attempts where uid=$1 and (finished at time zone 'Asia/Tokyo')::date=day",
        uid,
      )
    ).map((x) => x.d);
    let streak = 0;
    while (played.includes(jst(Date.now() - 86400000 * streak))) streak++;
    return {
      ...pub,
      days,
      admin,
      flags,
      daily,
      streak,
      version,
      people: players.length,
      prefs:
        (await one("select prefs from private_settings where uid=$1", uid))
          ?.prefs || {},
      history: await all(
        "select kind,correct,hits,total,seconds,created,attempt from results where uid=$1 and not invalid order by created desc limit 50",
        uid,
      ),
      breakdown: await all(
        "select kind,count(*)::int plays,count(*) filter(where correct)::int wins from results where uid=$1 and not invalid group by kind",
        uid,
      ),
      popular: await all(
        "select kind,count(*)::int n from results where not invalid and kind between 1 and 22 group by kind order by n desc limit 5",
      ),
      events: await all(
        "select code,name,ends from competitions where now() between starts and ends",
      ),
      latest: await all(
        "select id,config->>'title' title from submissions join submission_versions on post=id and rev=live where not hidden order by submission_versions.created desc limit 4",
      ),
    };
  }
  if (op === "reset" || op === "delete") {
    need(
      fresh && b.confirm === profile.code,
      "Googleで再ログインし、自分の公開IDを確認してください。",
    );
    if (op === "delete") {
      await all("delete from auth.users where id=$1", uid);
      return { deleted: true };
    }
    await all("delete from results where uid=$1", uid);
    await all("delete from user_achievements where uid=$1", uid);
    await all("update attempts set game=null where uid=$1", uid);
    return { ok: true };
  }
  const packet = (r) => ({
    attempt: r.id,
    mode: r.mode,
    round: r.game.round,
    total: r.game.total,
    view: expose(r.game.q),
    start: r.started,
    version: r.game.q.version,
  });
  if (op === "start" || op === "next") {
    const old = await one(
      "select * from attempts where uid=$1 and request=$2",
      uid,
      b.request,
    );
    if (old) {
      need(old.game && !old.finished, "すでに終了したプレイです");
      return packet(old);
    }
    let id = Number(b.id),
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
      const last = await one(
        "select game,kind from attempts where id=$1 and uid=$2 and finished is not null for update",
        b.attempt,
        uid,
      );
      need(last?.game?.more, "次の問題はありません");
      ({ o, total, round, streak, seen } = last.game);
      round++;
      id = last.kind;
      await all("update attempts set game=null where id=$1", b.attempt);
    } else if (b.competition) {
      const c = await one(
        "select * from competitions where code=$1 and now() between starts and ends",
        b.competition,
      );
      need(c, "開催期間外です");
      competition = c.code;
      q = c.question;
      id = q.id;
      o = { mode: "大会" };
      need(
        !(await one(
          "select 1 from attempts where competition=$1 and uid=$2",
          competition,
          uid,
        )),
        "参加済みです",
      );
    } else if (b.post) {
      const x = await one(
        "select * from submissions s join submission_versions v on v.post=s.id where s.id=$1 and ((s.author=$2 and v.rev=$3) or ($3 is null and s.live=v.rev and not s.hidden))",
        b.post,
        uid,
        b.rev ?? null,
      );
      need(x, "公開されていません");
      q = x.question;
      post = x.post;
      rev = x.rev;
      id = 0;
      practice = !!b.rev;
      o = { mode: practice ? "テスト" : "投稿" };
    } else if (o.mode === "デイリー") {
      need(
        id >= 1 &&
          id <= 21 &&
          Array.from({ length: 8 }, (_, i) =>
            jst(Date.now() - 86400000 * i),
          ).includes(b.day),
        "デイリーの対象外です",
      );
      day = b.day;
      o = dailyConfig(id, day);
      need(
        !(await one(
          "select id from attempts where day=$1 and kind=$2 and uid=$3",
          day,
          id,
          uid,
        )),
        "このデイリーは挑戦済みです",
      );
      if (
        !(await one(
          "select 1 from daily_slots where day=$1 and kind=$2",
          day,
          id,
        ))
      )
        await all(
          "insert into daily_slots values($1,$2,$3) on conflict do nothing",
          day,
          id,
          json(make(id, o)),
        );
      q = (
        await one(
          "select question from daily_slots where day=$1 and kind=$2",
          day,
          id,
        )
      ).question;
    } else {
      need(
        !["オンライン"].includes(o.mode) &&
          (!o.friend || (id === 1 && o.mode === "友達指定")) &&
          !o.axes &&
          !o.winner,
        "ルームまたは専用の設定を利用してください",
      );
      if (o.mode === "友達指定") {
        need(o.friend, "選手名を指定してください");
        practice = true;
      }
      total =
        o.mode === "10問"
          ? 10
          : o.mode === "問題数指定"
            ? Number(o.count)
            : ["勝ち残り", "サバイバル"].includes(o.mode) && id !== 21
              ? null
              : 1;
      need(
        total === null ||
          (Number.isInteger(total) && total > 0 && total <= 1000),
        "問題数は1〜1000問です",
      );
      if (!practice)
        await all(
          "insert into private_settings values($1,$2) on conflict(uid) do update set prefs=private_settings.prefs||excluded.prefs",
          uid,
          json({ [id]: o }),
        );
    }
    need(!flags["stop" + id], "このクイズは現在休止中です");
    if (!q) {
      for (let i = 0; i < 60; i++) {
        q = make(id, o);
        if (!seen.includes(q.hash)) break;
      }
      need(
        !seen.includes(q.hash),
        "重複しない問題を用意できませんでした。条件を変更してください。",
      );
    }
    if (q.view.format === "bulk" && !competition) {
      const summary = await one(
        "select count(*)::int n,round(avg(100.0*hits/nullif(total,0)),1) rate from results where key=$1 and not invalid",
        q.hash,
      );
      q.view.summary = summary;
    }
    seen.push(q.hash);
    const game = { q, total, round, streak, o, seen };
    const r = await one(
      "insert into attempts(uid,request,kind,mode,day,key,game,competition,post,rev,practice) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *",
      uid,
      b.request,
      id,
      o.mode || "通常",
      day,
      q.hash,
      json(game),
      competition,
      post,
      rev,
      practice,
    );
    return packet(r);
  }
  if (op === "answer") {
    const r = await one(
      "select *,extract(epoch from now()-started)::float elapsed from attempts where uid=$1 and id=$2 for update",
      uid,
      b.attempt,
    );
    need(r, "プレイが見つかりません");
    const event = await one(
      "select response from answer_events where attempt=$1 and request=$2",
      r.id,
      b.request,
    );
    if (event) return event.response;
    need(r.game && !r.finished, "終了済みです");
    const { q, o, total, round } = r.game;
    need(
      q.version === version || r.post || r.competition || r.day,
      "データ版が更新されました。もう一度開始してください。",
    );
    if (r.competition)
      need(
        await one(
          "select 1 from competitions where code=$1 and ends>now()",
          r.competition,
        ),
        "大会が終了しました",
      );
    play(
      q,
      q.view.seconds && r.elapsed >= q.view.seconds
        ? { giveup: true }
        : b.action,
    );
    let response = packet(r);
    if (q.done) {
      const z = result(q);
      const streak = z.correct ? r.game.streak + 1 : 0;
      const more = !q.gaveUp && (total ? round < total : z.correct);
      if (q.winner && more && o.mode === "勝ち残り") o.winner = q.winner;
      const state = more
        ? { more, o, total, round, streak, seen: r.game.seen }
        : null;
      await all(
        "update attempts set game=$2,finished=now() where id=$1",
        r.id,
        json(state),
      );
      if (r.practice && r.post && !q.gaveUp)
        await all(
          "update submission_versions set tested=true where post=$1 and rev=$2",
          r.post,
          r.rev,
        );
      if (!r.practice) {
        await all(
          "insert into results(attempt,uid,kind,key,correct,hits,total,seconds,streak,details) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
          r.id,
          uid,
          r.kind,
          r.key,
          z.correct,
          z.hits,
          z.total,
          r.elapsed,
          streak,
          json({ ...z, found: q.found }),
        );
        await all(
          "insert into xp_events values($1,$2)",
          r.id,
          z.correct ? 10 : z.hits ? 2 : 0,
        );
        let badges = [];
        if (streak >= 50) badges.push("50連続正解");
        if (q.view.format === "bulk" && z.correct) badges.push("全マス制覇");
        if (
          +(
            await one(
              "select count(*) n from results where uid=$1 and correct and not invalid",
              uid,
            )
          ).n >= 100
        )
          badges.push("100問正解");
        if (
          +(
            await one(
              "select count(distinct day) n from attempts where uid=$1 and day between $2::date-6 and $2::date and (finished at time zone 'Asia/Tokyo')::date=day",
              uid,
              jst(),
            )
          ).n === 7
        )
          badges.push("7日連続");
        for (const badge of badges)
          await all(
            "insert into user_achievements(uid,badge) values($1,$2) on conflict do nothing",
            uid,
            badge,
          );
      }
      const agg = await one(
        "select count(*)::int n,round(100*avg(correct::int)) rate,round(avg(hits),1) average,count(*) filter(where uid=$2)::int mine,count(*) filter(where hits>$3)::int higher from results where key=$1 and not invalid",
        r.key,
        uid,
        z.hits,
      );
      if (["bulk", "grid"].includes(q.view.format) && !r.competition) {
        const cells = await all(
          "select k,n,count(*)::int votes from results, lateral jsonb_each_text(details->'found') a(k,n) where key=$1 and not invalid group by k,n order by votes desc",
          r.key,
        );
        agg.cells = cells;
        if (agg.n >= 5 && q.view.format === "bulk")
          agg.rarest = cells.filter((c) => q.found[c.k]).at(-1)?.n;
      }
      response = {
        ...response,
        result: {
          ...z,
          seconds: r.elapsed,
          agg,
          more,
          streak,
          practice: r.practice,
          competition: r.competition,
        },
      };
      if (r.competition)
        response.result = {
          competition: r.competition,
          hits: z.hits,
          total: z.total,
          seconds: r.elapsed,
        };
    } else
      await all("update attempts set game=$2 where id=$1", r.id, json(r.game));
    await all(
      "insert into answer_events(attempt,request,response) values($1,$2,$3)",
      r.id,
      b.request,
      json(response),
    );
    return response;
  }
  if (op === "rank") {
    const metric = Number(b.metric || 0),
      kind = Number(b.id || 0);
    const score = [
      "count(*) filter(where r.correct)",
      "round(avg(r.correct::int)*100,1)",
      "max(r.streak)",
      "count(*) filter(where r.correct)",
      "max(r.hits)",
      "max(r.hits)",
      "max(r.hits)",
      "min((r.details->>'questions')::int)",
    ][metric];
    need(score && Number.isInteger(kind));
    const filter = [
      "true",
      "true",
      "a.mode='サバイバル'",
      "a.day=(r.created at time zone 'Asia/Tokyo')::date",
      "r.kind=$3",
      "r.kind between 7 and 14",
      "r.kind=22",
      "r.kind=1 and r.correct",
    ][metric];
    return all(
      `with scores as (select p.name,p.code,p.uid=$1 mine,count(*)::int n,${score} score from results r join profiles p on p.uid=r.uid join attempts a on a.id=r.attempt where r.created >=$2 and not invalid and not p.blocked and (${filter}) and ($3::int=0 or r.kind=$3) and r.kind>0 and a.competition is null group by p.uid having count(*) >= ${metric === 1 ? 10 : 1}) select *,rank() over(order by score ${metric === 7 ? "asc" : "desc"}) rank from scores order by rank`,
      uid,
      period(b.period),
      kind,
    );
  }
  return social({ uid, admin, profile, all, one, b, op });
}
