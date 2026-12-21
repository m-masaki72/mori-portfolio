# TODO（収益化・SEO）

## AdSense
- [ ] 再申請（目安 11/13 以降。記事12〜15本・主要ページのインデックス済みを確認してから）
- [ ] 承認後: 各アプリ（`*.morilab-garage.com`）の `<head>` に広告スクリプトを設置
- [ ] 承認後: 全画面系アプリ（penlight・huh-cat・momoko・interval-timer 等）は URLグループでアンカー広告等を個別調整し、UIを塞がないか実機確認

## コンテンツ拡充（再申請に向けて。詳細はローカルの `CONTENT_PLAN.md`）
- [ ] 記事を週3本ペースで公開（ネタ帳は `CONTENT_PLAN.md`）
- [x] gcp-vm-egress-404-gzip に Standard ティアの結果を追記（10-28。Carrier Peering は消えず効果なし、と訂正。関連2記事も修正）
- [x] Moeter の掲載画像から「性癖」の文言を外した（10-25。生成元は moeter の front/scripts/ogp-card.html、ポートフォリオ用だけ差し替え）

## Sakana AI の続編記事（1本目は 12-17 公開の sakana-fugu-max-claude-code。比較用の課題・採点・ログは `C:\tools\fugu-bench`）
- [ ] 定額プランを1か月使い、どのくらいで上限に当たるかを記事にする（時期は未定。$20 の Standard から。使える量は非公表）
- [ ] Sakana Code の Windows 版が出たら試し、Claude Code 経由のときと値段・時間を比べる（12-16 時点で未対応）

## インデックス対策（10-20 フェーズ1・GitHub 側のリンク整備は完了）
- [ ] 新規記事の公開は週2〜3本までに抑える
- [ ] 重点記事10本を決め、Search Console の URL 検査で1日2〜3本ずつ登録リクエスト
- [x] Claude Code の設定系記事をまとめる記事を作り、各記事へリンク（10-21 新規記事は作らず、設定ツアーをハブにして設定系15本と相互リンク）
- [x] Zenn に、Zenn 用に書き直した記事を出す（10-25 auto mode、10-28 structured_output。元記事から Zenn へリンク済み）
- [x] 移設した古い記事（Jenkins・Rider・Unity）を今の内容に更新して updatedDate を付ける
- [x] はてなブログにテーマページへのリンク記事を1本置く（10-25）
- [x] GitHub プロフィールのピン留めを設定（SANA_8BIT_VST を先頭に）
- [x] Search Console で sitemap を再送信（12-17）
- [x] テーマページ（claude-code・gcp）を登録リクエスト（12-22 照会: 2ページとも 12-16 にクロール済み・インデックス未登録。2027-02 上旬の再計測まで様子見）

## 計測
- [ ] Search Console でインデックス状況を確認（再申請前。12-22 時点は全92 URL 中、登録1（トップのみ）・クロール済み未登録11・未認識80。次は 2027-02 上旬）
- [x] lux-meter.morilab-garage.com の sitemap.xml を送信（12-17。ドメインプロパティに含まれるので個別の登録は不要）
- [x] spi3.morilab-garage.com の sitemap.xml を送信（12-17）
