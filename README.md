# Baseball Quiz Field

ナイターの球場を背景に、日本のプロ野球を題材にした22種類のクイズを遊ぶためのWebアプリ。日本語、スマホ・タブレット・PC対応、広告なし。開発中です。公開ビルドでは、Google認証とDBの接続が済むまで一覧とルールのみ閲覧できます。

[公開サイト](https://baseball-quiz-field.vercel.app/) ／ [動作確認と未対応範囲](VALIDATION.md)

## 主な機能
- 選手特定6種、大量入力8種、知識・推理6種、特殊ゲーム2種。年度別成績、IME対応の姓一括入力、完全マッチングによる盤面検査、CPUしりとりを含みます。
- 代表13大会と監督、12球団の年度別監督・代行、監督通算勝利ランキング、交流戦・オールスター・日本シリーズの表彰。
- サーバー判定、JSTのデイリーと過去7日、記録、ランキング、称号、結果共有。
- 交流、投票、ルーム対戦、10形式の投稿テストと版管理、大会、問い合わせ、管理。
- 収録範囲と検証の限界は [PROGRESS.md](PROGRESS.md)、野球データのライセンスと出典は [data/README.md](data/README.md) を参照。

## 使用技術
Node.js 24、Vite、React、TypeScript、Lucide、Firebase Authentication（Google）、Cloud Firestore、Vercel Functions。ローカルはFirestoreエミュレーターに対応し、従来のPGliteも回帰試験に使用します。実行時の問題生成は Git に保存した版固定の JSON をサーバーで使用します。

## 起動方法
Node.js 24 と npm を用意し、プロジェクト直下で次を実行します。

~~~sh
npm ci
npm run dev
~~~

ローカル検証は PowerShell で以下を実行します。既定はメモリー上のPGliteです。下記のFirestore試験では起動ごとに異なる検証用プロジェクトを使います。実在の個人情報を入力しないでください。公開ビルドではこの認証は無効です。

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

### Firestoreでのローカル検証
Java 21 と Firebase CLI がある環境で、別ターミナルから次のエミュレーターを起動します。

~~~sh
firebase emulators:start --only firestore --project demo-bqf
~~~

PowerShell で環境変数を設定してから試験と開発サーバーを起動します。本番環境で BQF_TEST とエミュレーターの変数を設定しないでください。

~~~powershell
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:8187'
$env:BQF_TEST='1'
node --test --test-force-exit tests/firestore/*.test.js
npm run dev -- --port 5182 --strictPort
~~~

## 公開
1. Firebase の専用プロジェクト baseball-quiz-field-bqf で Web アプリと東京の Firestore Native 既定DBを使用します。firestore.rules はクライアントの直接アクセスをすべて拒否します。必要な場合は firebase deploy --only firestore:rules --project baseball-quiz-field-bqf で反映します。
2. [Firebase Authentication](https://firebase.google.com/docs/auth/web/google-signin) で Google のみ有効にし、同意画面用に公開できる連絡先を選択。承認済みドメインに baseball-quiz-field.vercel.app を追加します。プロジェクトの所有者に対応する事前登録済みのメール照合値と、検証済みのGoogleアカウントが一致した初回登録時に管理者UIDを固定します。
3. GitHubの main から Vercel へ配信します。Production には .env.example の3項目に Firebase Web SDK の公開設定を登録。[Vercel OIDC と Google Cloud Workload Identity Federation](https://vercel.com/docs/oidc/gcp) で対象チーム・対象プロジェクト・本番のみに Firestore 権限を付与します。秘密鍵ファイルは不要です。
4. 版を更新するときは対象を確認した上で、書込権限のある Application Default Credentials と GOOGLE_CLOUD_PROJECT=baseball-quiz-field-bqf の環境で node scripts/publish.js を実行。圧縮済みの5ファイルを読み戻して一致を確認した後、Firestoreの公開版を切り替えます。デプロイした /api/field の GET で ready と version を確認し、未認証の POST が401になることを検査します。loginDomainReady はドメイン登録の確認用です。Googleでの本人ログインと保存・再読込は別途検証します。
5. [Vercel Hobby](https://vercel.com/docs/plans/hobby) で個人の非商用利用を想定。Firebase Spark の [Firestore無料枠](https://firebase.google.com/docs/firestore/quotas) は保存1 GiB、読み取り5万件/日、書き込みと削除は各2万件/日、外部転送10 GiB/月です。課金先を登録せず、上限が近づいたら利用範囲を縮小します。上限到達時は利用できない機能が生じます。添付アイコンは小さい画像に圧縮しFirestore内に保存します。

## ディレクトリ構成
- src/ に画面とスタイル、public/ にFロゴ・アイコン・OGP・球場背景
- api/ に認証入口、server/ に生成・判定・DB操作、firestore.rules と firebase.json に本番ルールと検証設定。supabase/migrations/ は過去の回帰試験専用
- scripts/ に取込・ローカルDB・画像出力、data/ に派生データ、tests/ に検査
- .local/ に非公開の作業用キャッシュと検証画像

## 更新・復旧と今後の改善案
通常の開発は収録済みの JSON を使用します。資料の追加は別ブランチで、取得先の利用条件とリクエスト間隔を守って行います。外部資料の更新によって同じデータが生成できなくなる場合があります。キャッシュは既存版を維持します。

1. node scripts/collect.js、node scripts/team.js、node scripts/people.js 100 で基本資料を取得。引数は取得候補数です。
2. node scripts/records.js、node scripts/expand.js、node scripts/milestones.js、node scripts/honors.js で年度と達成者別に集計します。
3. node scripts/audit.js、node scripts/supplement.js で出場者を照合し追補。本人を照合した別名だけを data/redirects.json に追加します。node scripts/numbers.js、node scripts/managers.js、node scripts/coaches.js、node scripts/moves.js を実行します。
4. npm run data で .local/field-check.json を出力します。抽出処理変更時は npm run data -- --refresh を使います。名寄せ・年計と通算・各種件数の差分を点検し、npm run data -- --publish でサーバーが読むファイルに反映します。
5. node scripts/audit.js --cached、node scripts/rosters.js、npm run data -- --publish、node scripts/coverage.js、node scripts/names.js を実行。npm test、npm run check、npm run build、node tests/browser.js、node scripts/import.js で検証してからリリースします。本番への取込は公開手順4で別途実施します。以前のリリースに戻す場合は前のGit版を再デプロイし、対応するJSONで再取込します。これは利用者データのバックアップを代替しません。元の取込キャッシュがそろう環境では node scripts/data.js --verify で同じ資料を抽出し直し、公開済みデータとの一致を検査できます。

今後は全年度の出場者照合、未収録の個別モード、統計・管理の拡充、定期更新、バックアップの独立復元試験、実機と本番の認証検証を進めます。