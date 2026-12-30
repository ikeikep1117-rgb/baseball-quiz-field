# Baseball Quiz Field 開発記録
## 2026-12-30 JST 初回
AGENTS.md、CODEX_PROMPT.md、全13文書、カタログ、画像2枚を確認。展開先に専用Gitを初期化。GitHub CLI 認証あり、同名リポジトリなし。Vercel Hobby 確認。Supabase 未接続。ローカル PostgreSQL 互換環境で先に検証する。
NPB の二次利用禁止の表示を確認。原表は取り込まず再利用可能な出典と照合する。02・07・21から検証し、TEST_CHECKLIST.md の未検証を保持。## 21:47 JST ／ 997c28a から
- 最初の 02・07・21 と全22形式の基本正答、比較、質問権、読み、割当検査が node --test tests/engine.test.js で26件通過。全モード検収は未了。
- node scripts/import.js を2回実行。ローカル PostgreSQL (PGlite) に255選手・年度と通算2787行・表彰等1817行。再取込の増加0。収集中のため最終値は後続の記録を参照。WBC交代を反映して30人。未照合の年度・部門あり。
- 次はAPIの権限、回答再送、画面、公開環境。Supabase接続は未確認。
