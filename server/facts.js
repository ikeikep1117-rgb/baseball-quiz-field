import moves from "../data/moves.json" with { type: "json" };
import db from "../data/field.json" with { type: "json" };
import extraNames from "../data/names.json" with { type: "json" };
import roster from "../data/tigers.json" with { type: "json" };
export const { version, players, seasons, sets } = db;
export const clubs =
  "巨人 阪神 DeNA 広島 ヤクルト 中日 オリックス ソフトバンク 日本ハム ロッテ 楽天 西武".split(
    " ",
  );
export const franchise = (t) =>
  ({
    横浜: "DeNA",
    大洋: "DeNA",
    ダイエー: "ソフトバンク",
    南海: "ソフトバンク",
    読売: "巨人",
    阪急: "オリックス",
  })[t] || t;
export const cols = {
  野手: "試合 打席 打数 打率 安打 二塁打 三塁打 本塁打 打点 盗塁 犠打 四球 死球 三振 併殺打 出塁率 長打率 OPS 失策".split(
    " ",
  ),
  投手: "登板 勝利 敗戦 セーブ ホールド 防御率 投球回 奪三振 奪三振率 被安打 被本塁打 与四球 完投 完封 自責点 失点 WHIP".split(
    " ",
  ),
};
export const uniq = (a) => [...new Set(a)];
export const normalize = (s) =>
  String(s ?? "")
    .normalize("NFKC")
    .replace(/[\s・]/g, "")
    .replace(/[ァ-ヶ]/g, (x) => String.fromCharCode(x.charCodeAt(0) - 96));
export const sound = (s) =>
  normalize(s)
    .normalize("NFD")
    .replace(/[゙゚]/g, "")
    .replace(/[ぁぃぅぇぉっゃゅょゎ]/g, (k) =>
      String.fromCharCode(k.charCodeAt(0) + 1),
    )
    .replace(/ー+$/, "");
const dataNames = {};
function group(text) {
  return text.split(" ").map((v) => {
    const [name, reading, team, value, pos] = v.split("/");
    let a = {
      name: name.replace("_", ""),
      last: name.split("_")[0],
      reading: reading.replace("_", ""),
      kana: reading.split("_")[0],
      team,
      value,
      pos,
    };
    dataNames[a.name] = a;
    return a;
  });
}
export const homers = group(
  "王_貞治/おう_さだはる/巨人/868/内野手 野村_克也/のむら_かつや/南海・ロッテ・西武/657/捕手 門田_博光/かどた_ひろみつ/南海・オリックス・ダイエー/567/外野手 山本_浩二/やまもと_こうじ/広島/536/外野手 清原_和博/きよはら_かずひろ/西武・巨人・オリックス/525/内野手 落合_博満/おちあい_ひろみつ/ロッテ・中日・巨人・日本ハム/510/内野手 張本_勲/はりもと_いさお/東映系・巨人・ロッテ/504/外野手 衣笠_祥雄/きぬがさ_さちお/広島/504/内野手 大杉_勝男/おおすぎ_かつお/東映系・ヤクルト/486/内野手 中村_剛也/なかむら_たけや/西武/482/内野手",
);
export const managers = group(
  "岡田_彰布/おかだ_あきのぶ/阪神 新井_貴浩/あらい_たかひろ/広島 三浦_大輔/みうら_だいすけ/DeNA 原_辰徳/はら_たつのり/巨人 高津_臣吾/たかつ_しんご/ヤクルト 立浪_和義/たつなみ_かずよし/中日 中嶋_聡/なかじま_さとし/オリックス 吉井_理人/よしい_まさと/ロッテ 藤本_博史/ふじもと_ひろし/ソフトバンク 石井_一久/いしい_かずひさ/楽天 松井_稼頭央/まつい_かずお/西武 新庄_剛志/しんじょう_つよし/日本ハム",
);
group(
  "熊谷_敬宥/くまがい_たかひろ 横山_聖哉/よこやま_せいや 草加_勝/くさか_しょう 細野_晴希/ほその_はるき 上田_希由翔/うえだ_きゅうと 武内_夏暉/たけうち_なつき 常廣_羽也斗/つねひろ_はやと 西舘_昂汰/にしだて_こうた 古謝_樹/こじゃ_たつき 度会_隆輝/わたらい_りゅうき 前田_悠伍/まえだ_ゆうご 西舘_勇陽/にしだて_ゆうひ 下村_海翔/しもむら_しょうと",
);
const manual = {
  才木浩人: 35,
  島本浩也: 46,
  ブルワー: 98,
  小林慶祐: 56,
  原口文仁: 94,
  熊谷敬宥: 4,
  植田海: 62,
};
export const index = new Map(players.map((p) => [p.id, p]));
export const rows = (p) =>
  Object.values(p.stats)
    .flat()
    .filter((s) => s.y);
export const clubsOf = (p) => uniq(rows(p).map((s) => franchise(s.t)));
export const tigers = Object.entries(roster)
  .map(([ref, name]) => {
    const p = index.get(ref),
      s = p && rows(p).find((r) => r.y === 2023);
    return {
      ref,
      name,
      team: "阪神",
      no: String(manual[name] ?? s?.no ?? ""),
      value: p?.bio.投打 || (name === "熊谷敬宥" ? "右投右打" : ""),
      pos: p?.bio.守備位置 || (name === "熊谷敬宥" ? "内野手" : ""),
      y: 2023,
    };
  })
  .sort((a, b) => a.no - b.no);
const variant = {
  髙: "高",
  﨑: "崎",
  邊: "辺",
  澤: "沢",
  榮: "栄",
  廣: "広",
  濵: "浜",
};
export function aliases(a, bulk = false) {
  const k = a.ref || a.id || a.name;
  const p = index.get(k) || extraNames[k] || dataNames[a.name] || a;
  let list = [a.name, p.name, p.reading];
  if (p.name.includes("・") && /^[ァ-ヶー・]+$/.test(p.name))
    list.push(p.name.split("・").at(-1));
  if (bulk && extraNames[k])
    list.push(extraNames[k].last, extraNames[k].kana, extraNames[k].reading);
  if (bulk)
    list.push(
      p.last,
      p.kana,
      a.name.replace(/^[A-Z]([.]|・)/, ""),
      a.name.split("・").at(-1),
    );
  else if (a.name === "翁田大勢") list.push("大勢");
  let names = list.filter(Boolean).map(normalize);
  if (bulk)
    names.push(
      ...names.map((n) => n.replace(/[髙﨑邊澤榮廣濵]/g, (c) => variant[c])),
    );
  return uniq(names.filter((s) => s && !/^[a-z]+$/i.test(s)));
}
const curated = [
  [2023, "海外FA", "ソフトバンク", "メッツ", "千賀滉大"],
  [2025, "外国人のNPB間移籍", "中日", "巨人", "R.マルティネス"],
  [2019, "国内FA", "広島", "巨人", "丸佳浩"],
  [2019, "国内FA", "西武", "楽天", "浅村栄斗"],
  [2023, "国内FA", "西武", "オリックス", "森友哉"],
  [2023, "海外FA", "日本ハム", "ソフトバンク", "近藤健介"],
  [2017, "海外FA", "西武", "楽天", "岸孝之"],
  [2017, "国内FA", "オリックス", "阪神", "糸井嘉男"],
  [2014, "国内FA", "西武", "ロッテ", "涌井秀章"],
  [2011, "国内FA", "横浜", "ソフトバンク", "内川聖一"],
  [2008, "FA", "広島", "阪神", "新井貴浩"],
  [2003, "FA", "広島", "阪神", "金本知憲"],
  [2019, "人的補償", "巨人", "広島", "長野久義", "丸佳浩"],
  [
    2013,
    "トレード",
    "日本ハム",
    "オリックス",
    "糸井嘉男・八木智哉",
    "大引啓次・木佐貫洋・赤田将吾",
  ],
  [2015, "MLBからの復帰", "ヤンキース", "広島", "黒田博樹"],
  [2018, "ポスティング", "日本ハム", "エンゼルス", "大谷翔平"],
  [2024, "ポスティング", "オリックス", "ドジャース", "山本由伸"],
  [2023, "現役ドラフト", "ソフトバンク", "阪神", "大竹耕太郎"],
];
// 両方の球団で確認できた登録と抹消を統合。複数選手の同時移籍は一つの問題とする。
export const transfers = [
  ...curated,
  ...moves
    .map((x) => x.row)
    .filter(
      ([year, , from, to, name]) =>
        !curated.some(
          (r) => r[0] === year && r[2] === from && r[3] === to && r[4] === name,
        ),
    ),
];
const moveRefs = new Map(moves.map((x) => [x.row, x.refs]));
export function movedPlayer(row, name) {
  const ref =
    moveRefs.get(row)?.[name] ||
    (name === "R.マルティネス" ? "ライデル・マルティネス" : name);
  return { name, ref };
}
export const rules = [
  [
    "無死一・二塁。内野手が普通の守備で捕れるフェアの小飛球で、インフィールドフライが宣告された。打者は？",
    "アウト|セーフ",
    "アウト",
    "落球しても打者はアウトです。",
    "rules/infield-fly",
  ],
  [
    "インフィールドフライが宣告され得る走者配置をすべて選ぼう。アウトは一つ。",
    "一塁のみ|一・二塁|二・三塁|満塁",
    "一・二塁|満塁",
    "一塁と二塁が両方埋まっている必要があります。",
    "rules/infield-fly",
  ],
  [
    "二死満塁でもインフィールドフライは成立する。",
    "○|×",
    "×",
    "成立するのは無死か一死です。",
    "rules/infield-fly",
  ],
  [
    "バントの小飛球もインフィールドフライの対象になる。",
    "○|×",
    "×",
    "バントとライナーは除きます。",
    "rules/infield-fly",
  ],
  [
    "一死一塁で捕手が第3ストライクを捕り損ねた。打者は振り逃げできる？",
    "できる|できない",
    "できない",
    "二死未満で一塁が埋まっていれば打者は三振アウトです。",
    "standard-stats/strikeout",
  ],
  [
    "二死一塁。第3ストライクを捕手が正規捕球できなかった。打者は一塁を目指せる？",
    "○|×",
    "○",
    "二死なら一塁に走者がいても可能です。",
    "standard-stats/strikeout",
  ],
  [
    "振り逃げで打者が出塁した。投手に奪三振は記録される？",
    "○|×",
    "○",
    "打者の出塁と三振の記録は両立します。",
    "standard-stats/strikeout",
  ],
  [
    "6回を投げ自責点2。防御率はいくつ？",
    "1.50|2.00|3.00|4.50",
    "3.00",
    "自責点を9イニングあたりに換算します。",
    "standard-stats/earned-run-average",
  ],
  [
    "9回を投げ失点4、自責点1。防御率は？",
    "0.00|1.00|3.00|4.00",
    "1.00",
    "防御率の計算には自責点を使います。",
    "standard-stats/earned-run-average",
  ],
  [
    "3回を投げ自責点なし。この登板の防御率は0.00になる。",
    "○|×",
    "○",
    "自責点がゼロで投球回があるためです。",
    "standard-stats/earned-run-average",
  ],
];
