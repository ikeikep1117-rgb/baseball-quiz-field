import React from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  reauthenticateWithPopup,
} from "firebase/auth";
import {
  ScanSearch,
  ChartNoAxesCombined,
  Route,
  Shirt,
  Lightbulb,
  Medal,
  Trophy,
  Users,
  Star,
  ListOrdered,
  ClipboardList,
  Flag,
  Target,
  Glasses,
  Scale,
  UserRoundMinus,
  Combine,
  ArrowDownUp,
  BookOpen,
  ArrowLeftRight,
  Grid3X3,
  MessagesSquare,
} from "lucide-react";
import catalog from "../quiz-catalog.json";
declare const __LOCAL_TEST__: boolean;
export const local = __LOCAL_TEST__;
export const icons = [
  ScanSearch,
  ChartNoAxesCombined,
  Route,
  Shirt,
  Lightbulb,
  Medal,
  Trophy,
  Users,
  Star,
  ListOrdered,
  ClipboardList,
  Flag,
  Target,
  Glasses,
  Scale,
  UserRoundMinus,
  Combine,
  ArrowDownUp,
  BookOpen,
  ArrowLeftRight,
  Grid3X3,
  MessagesSquare,
];
export const groups = [...new Set(catalog.map((q) => q.group))];
export const clubs =
  "巨人 阪神 DeNA 広島 ヤクルト 中日 オリックス ソフトバンク 日本ハム ロッテ 楽天 西武".split(
    " ",
  );
export const colors = [
  "#ff9747",
  "#ffd448",
  "#55c2ff",
  "#ff7279",
  "#a8e140",
  "#7caaff",
  "#f5cc70",
  "#ffda38",
  "#60dafe",
  "#c8d9ed",
  "#ff879b",
  "#a0c6fd",
];
export const levels = ["入門", "初級", "中級", "上級", "超難問"];
export const titles = [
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
export const info = [
  "質問は5回、2人なら合計10回。誤答するごとに1回追加されます。",
  "年度別の成績を見てフルネームで回答。1人につき3回まで。",
  "球団の経歴から推理。ヒントを選んで1回だけ回答できます。",
  "球団と年度、背番号から選手を特定します。通常は1回勝負。",
  "開いたヒントが少ないほど高得点。回答は3回まで。",
  "2000年以降の収録済み主要タイトル・表彰から特定。1回勝負。",
  "セ・パ合同。年度と記録を見て受賞者を入力。",
  "年度と球団を選び、一軍出場選手を背番号順に表示。",
  "同じ年度の受賞選手をすべて入力。",
  "歴代の通算・単年14部門。部門ごとに収録上限があり、同順位は全員含みます。",
  "2000〜2026年の1位指名選手。自由獲得枠や希望入団枠と区別します。",
  "WBC・五輪・プレミア12・アジアプロ野球の収録大会から選択。",
  "通算・単年の数値を指定。全員を特定できる収録範囲で出題します。",
  "12球団の年度別監督や日本一の監督などを入力。",
  "2選手の記録を比較。同値なら「同じ」を選択。勝ち残りの同値は左の選手が残ります。",
  "記録の条件に当てはまらない1人を選択。",
  "全員に当てはまる記録をひとつ選択。",
  "正しい順序でタップするかドラッグで並べ替えてください。",
  "MLB・NPB・高校野球の規則と記録法。問題に応じて正しい選択肢を選んでください。",
  "移籍の前後と選手を特定。複数の場合は順不同で全員を入力。提出は3回まで。",
  "縦横両球団で一軍出場した選手を1人ずつ入力。選手の重複と変更は不可。通常は空欄数＋3回。",
  "正式な読みでつなぐフルネームしりとり。濁音・半濁音は清音と同じ扱い。「ん」で終了。",
];
export { catalog };
export const title = (id: number) => catalog[id - 1]?.name || "投稿クイズ";
const env = import.meta.env;
const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim();
export const auth =
  !local && projectId && env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_APP_ID
    ? getAuth(
        initializeApp({
          projectId,
          apiKey: env.VITE_FIREBASE_API_KEY.trim(),
          appId: env.VITE_FIREBASE_APP_ID.trim(),
          authDomain: projectId + ".firebaseapp.com",
        }),
      )
    : null;
export async function googleLogin() {
  if (!auth) throw Error("Google認証は設定中です");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    if (auth.currentUser) {
      await reauthenticateWithPopup(auth.currentUser, provider);
      await auth.currentUser.getIdToken(true);
    } else await signInWithPopup(auth, provider);
  } catch (e: any) {
    const errors: Record<string, string> = {
      "auth/popup-closed-by-user": "ログインをキャンセルしました。",
      "auth/popup-blocked": "ブラウザでポップアップを許可してください。",
      "auth/unauthorized-domain": "このドメインのGoogleログインは設定中です。",
      "auth/configuration-not-found":
        "Googleログインの初期設定が完了していません。",
      "auth/operation-not-allowed": "Googleログインの有効化を待っています。",
      "auth/user-mismatch":
        "本人確認には同じGoogleアカウントを選んでください。",
      "auth/network-request-failed": "通信環境をご確認ください。",
    };
    throw Error(
      errors[e.code] ||
        "Googleログインを開始できませんでした。認証設定をご確認ください。",
    );
  }
}
export async function api(op: string, data: any = {}) {
  const token = await auth?.currentUser?.getIdToken();
  if (!token && !local) throw Error("Googleログインが必要です");
  const res = await fetch("/api/field", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(local
        ? { "x-local-user": location.search.includes("user=2") ? "2" : "1" }
        : { Authorization: "Bearer " + token }),
    },
    body: JSON.stringify({ op, ...data }),
  });
  const x = await res.json();
  if (!res.ok) throw Error(x.error || "接続に失敗しました");
  return x;
}
export const rid = () => crypto.randomUUID();
export function Select({ label, values, value, change, blank = false }: any) {
  return (
    <label>
      {label}
      <select
        value={value ?? values[0]}
        onChange={(e) => change(e.target.value)}
      >
        {blank && <option value="">指定なし</option>}
        {values.map((v: any) => (
          <option key={v} value={v}>
            {typeof v === "string"
              ? v.replace(
                  /^(プレミア12|WBC|五輪|アジアプロ野球)([0-9]{4})$/,
                  "$1 $2年",
                )
              : v}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Avatar({ p }: any) {
  return p?.avatar ? (
    <img alt="" className="avatar" src={p.avatar} />
  ) : (
    <span className="avatar">{p?.name?.[0] || "B"}</span>
  );
}
export function Heading({ children }: any) {
  return (
    <h2>
      <i />
      {children}
    </h2>
  );
}
export const date = (s: any) =>
  new Date(s).toLocaleString("ja-JP", {
    timeZone: "Asia/Tokyo",
    dateStyle: "short",
    timeStyle: "short",
  });
export function LinkCopy({ params }: { params: string }) {
  const url = location.origin + "/?" + params;
  return (
    <button
      onClick={() =>
        navigator.clipboard
          .writeText(url)
          .then(() => alert("URLをコピーしました"))
          .catch(() => prompt("共有URL", url))
      }
    >
      共有URLをコピー
    </button>
  );
}
