# Baseball Quiz Field

ナイターの球場を背景に、日本のプロ野球を題材にした22種類のクイズを遊ぶためのWebアプリ。日本語、スマホ・タブレット・PC対応、広告なし。開発中です。公開ビルドでは、Google認証とDBの接続が済むまで一覧とルールのみ閲覧できます。

[公開サイト](https://baseball-quiz-field.vercel.app/) ／ [動作確認と未対応範囲](VALIDATION.md)

## 主な機能
- 選手特定6種、大量入力8種、知識・推理6種、特殊ゲーム2種。年度別成績、IME対応の姓一括入力、完全マッチングによる盤面検査、CPUしりとりを含みます。
- サーバー判定、JSTのデイリーと過去7日、記録、ランキング、称号、結果共有。
- 交流、投票、ルーム対戦、10形式の投稿テストと版管理、大会、問い合わせ、管理。
- 収録範囲と検証の限界は [PROGRESS.md](PROGRESS.md)、野球データのライセンスと出典は [data/README.md](data/README.md) を参照。

## 使用技術
Node.js 24、Vite、React、TypeScript、Lucide、PostgreSQL、Supabase Auth、Vercel Functions。開発DBはPGlite。実行時の問題生成は Git に保存した版固定の JSON をサーバーで使用します。

## 起動方法
Node.js 24 と npm を用意し、プロジェクト直下で次を実行します。

~~~sh
npm ci
npm run dev
~~~

ローカル検証は PowerShell で以下を実行します。テスト用のDBは再起動のたびに消えます。実在の個人情報を入力しないでください。公開ビルドではこの認証は無効です。

~~~powershell
$env:BQF_TEST='1'
npm run dev -- --port 5182 --strictPort
~~~

http://127.0.0.1:5182/ は検証用管理者、末尾に ?user=2 を加えると一般ユーザーです。別ターミナルで検証します。

~~~sh
npm test
npm run check
npm run build
node tests/browser.js
node scripts/import.js
~~~

ブラウザ検査は Chrome を使用。初回は両ユーザーの設定が空です。検査は1人目の表示名を作成し、22種を開始してギブアップまで操作します。手動プレイの設定を保持している場合は検証サーバーを再起動します。

## 公開
1. [Supabase Free](https://supabase.com/pricing) の専用プロジェクトで supabase/migrations/001_field.sql を1回適用。bqf はAPI公開スキーマに含めず、RLSを有効にし、アプリからは認証後のサーバー処理だけが接続します。
2. [Google OAuth](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) のリダイレクトに対象プロジェクトの Auth コールバックを登録。Google以外のログインを無効にし、サイトURLとリダイレクトは本番の正確なURLに限定します。開発環境は本番と分離します。
3. GitHubの本リポジトリをVercel Hobbyに接続し、.env.example の変数を設定。DATABASE_URL はSSLを使うSupabaseのサーバー用プール接続文字列。VITE_ 接頭辞は公開URLと公開可能キーだけに使用。OWNER_UID はGoogleログイン後に本人が確認したSupabase UUIDを1つ登録。未設定時は管理を拒否します。秘密をコミットしないでください。
4. サーバー用の DATABASE_URL を用意し node scripts/import.js --remote で取込。ビルドを再実行し、未認証拒否・管理権限・結果保存・ランキング・チャットを本番確認します。
5. [Vercel Hobby](https://vercel.com/docs/plans/hobby) は個人の非商用利用を前提にします。Supabase Free のDB 500MB、転送5GB、ファイル1GBを監視してください。非アクティブ時の休止があります。無料枠を超えた場合は運用を停止・縮小し、自動で有料化しません。

## ディレクトリ構成
- src/ に画面とスタイル、public/ にFロゴ・アイコン・OGP・球場背景
- api/ に認証入口、server/ に生成・判定・DB操作、supabase/migrations/ にスキーマ
- scripts/ に取込・ローカルDB・画像出力、data/ に派生データ、tests/ に検査
- .local/ に非公開の作業用キャッシュと検証画像

## 更新・復旧と今後の改善案
通常の開発は収録済みの JSON を使用します。資料の追加は別ブランチで、取得先の利用条件とリクエスト間隔を守って行います。外部資料の更新によって同じデータが生成できなくなる場合があります。キャッシュは既存版を維持します。

1. node scripts/collect.js、node scripts/team.js、node scripts/people.js 100 で基本資料を取得。引数は取得候補数です。
2. node scripts/records.js、node scripts/expand.js、node scripts/milestones.js で年度と達成者別に集計します。
3. node scripts/audit.js、node scripts/supplement.js で出場者を照合し追補。本人を照合した別名だけを data/redirects.json に追加します。node scripts/numbers.js、node scripts/managers.js、node scripts/moves.js を実行します。
4. npm run data で .local/field-check.json を出力します。抽出処理変更時は npm run data -- --refresh を使います。名寄せ・年計と通算・各種件数の差分を点検し、npm run data -- --publish でサーバーが読むファイルに反映します。
5. node scripts/audit.js --cached、node scripts/rosters.js、npm run data -- --publish、node scripts/coverage.js、node scripts/names.js を実行。npm test、npm run check、npm run build、node tests/browser.js、node scripts/import.js で検証してからリリースします。失敗時はDBがロールバックします。以前のリリースに戻す場合は前のGit版を再デプロイし、対応するJSONで再取込します。これは利用者データのバックアップを代替しません。元の取込キャッシュがそろう環境では node scripts/data.js --verify で同じ資料を抽出し直し、公開済みデータとの一致を検査できます。

今後は全年度の出場者照合、未収録の個別モード、統計・管理の拡充、定期更新、バックアップの独立復元試験、実機と本番の認証検証を進めます。