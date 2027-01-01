# 出典と利用範囲
このフォルダのJSONデータ は日本語版 Wikipedia の各記事の寄稿者による事実情報を抽出・正規化したものです。変更したデータは [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) で提供します。本文・写真や球団ロゴは含みません。[利用条件](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use)。
field.json の sources の各キーが記事名、値が版番号です。https://ja.wikipedia.org/wiki/記事名 または https://ja.wikipedia.org/w/index.php?oldid=版番号 で原典・履歴を確認できます。球団別の集計は [2023年の阪神タイガース](https://ja.wikipedia.org/wiki/2023年の阪神タイガース) を利用。選手ごとに主要な年度合計と通算を照合し、一致しない系列を除きました。出場なしと未収録は区別がつかない限り未表示です。
照合先は [NPB通算本塁打](https://npb.jp/bis/history/ltb_hr.html)、[500本到達](https://npb.jp/history/alltime/milestones_hr_500.html)、[侍ジャパン](https://www.japan-baseball.jp/jp/team/topteam/2023/wbc/player.html)。NPBの原表は配信しません。ルール問題は MLB Glossary の項目を回答後に表示します。検証日 2026-12-30。

## 2026-12-31 更新
- 選手ID、names.json のキー、redirects.json の別表記・統合先は日本語版記事名です。異表記を同じ人物にまとめる際は生年月日と成績も照合します。正解として許す表記は別判定です。
- teams.json、managers.json、coverage.json の page は年度別球団記事、records.json と milestones.json の sources は代表・ドラフト・各種記録の記事名です。版情報が取れないページは記事名から履歴をたどってください。元資料を修正・抽出しており、原典の著者が本サービスを推薦するものではありません。
- coverage.json の missing は投打の球団別表にのみある選手数、extra は選手成績にのみある人数。投手・野手両表がないときは null です。名義、欠測、対象試合、資料更新時点の違いが残ります。出場者数の完全性を保証する数値ではありません。
- [NPBの投手達成記録](https://npb.jp/history/alltime/index_p.html) で無安打無得点・完全試合、[2026年の打撃記録](https://npb.jp/history/2026/review_rec_b.html) で三冠王の人数・回数を照合しました。
- ルールは出題時に競技団体・年度、結果に参照先を表示します。[MLB用語集](https://www.mlb.com/glossary)、[NPBの2021年特例](https://npb.jp/news/detail/20210325_04.html)、[日本高野連の2026年特別規則](https://jhbf.or.jp/memberschool/umpire/specialrule_2026_1.pdf) に基づく独自問題です。
- moves.json は両球団の年度別資料から、抹消と登録の選手名・区分・移籍方向が一致したものを抽出。各行の pages に両資料の日本語版記事名を保持します。異なる年度や方向で別問題になります。追加の照合先は [NPB 2016年度FA公示](https://npb.jp/announcement/2016/fa_filed.html)、[NPB 2022年度FA公示](https://npb.jp/announcement/2022/fa_filed.html) です。
## 2027-01-01 更新
- [侍ジャパン公式の第6回WBC出場選手](https://www.japan-baseball.jp/jp/team/topteam/2026/wbc/player.html)と最終登録30人の氏名を照合しました。指名打者を独立した区分にしました。
- honors.json の sources に日本語版Wikipediaの各年度の日本シリーズ、オールスターゲーム、セ・パ交流戦の出典を記録しています。上記のライセンスに従い、表彰名・選手・所属などを抽出し表記を調整しました。対象は2000〜2026年、交流戦は2005年開始。2020年の交流戦・オールスターは中止です。ファン投票は出場選手表の太字に基づきます。
- 同票の複数受賞・該当者なし・表の結合セルを区別。2020年の浅村栄斗の所属と一塁手受賞者は[NPBベストナイン](https://npb.jp/award/2020/voting_bt9.html)と[NPBゴールデングラブ](https://npb.jp/award/2020/voting_glove.html)に照らして確認しました。
- coaches.json は日本語版Wikipediaの[日本プロ野球の監督の勝利数一覧](https://ja.wikipedia.org/wiki/日本プロ野球の監督の勝利数一覧)から2026年終了時の通算100勝以上の163人と順位を抽出。勝利数は資料掲載の累計を使用し、一時代行の勝ち数の独自加算はしていません。球団での途中就任・代行は各年度の球団記事と照合し、代表監督は代表記事に基づく本大会の指揮者を収録。2004年五輪は中畑清、東京五輪は大会名の2020年で分類しています。