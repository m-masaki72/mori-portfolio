# CLAUDE.md

Astro のポートフォリオ兼ブログ（https://morilab-garage.com）。`.astro` のみ（React 等なし）、Tailwind CSS v4。GitHub Actions で GitHub Pages に公開。公開リポジトリなので、書く内容に注意する。

## Commands

```sh
npm run dev       # Dev server at localhost:4321
npm run build     # scripts/convert-images.mjs → astro build (./dist/)
npm run preview   # Preview production build
npm run sync-dns  # Cloudflare DNS / Pages custom domains from scripts/dns-projects.json (.env required)
npm run gsc -- inspect  # Search Console API で本番 sitemap の全 URL のインデックス状況（sites / sitemaps / submit も。登録リクエストは API に無い）
npm run devto -- drafts/devto-xxx.md  # dev.to に下書き投稿（2回目からは同じ記事を更新。ID は drafts/devto-ids.json）。キーは DEVTO_API_KEY（Windows のユーザー環境変数）。英訳は canonical_url をブログ記事に向ける
npm run audit-seo # 全サブドメインの検索向けメタ情報（OGP・JSON-LD・favicon・sitemap・重複インデックス等）を一括チェック。引数でホスト絞り込み
npm run check-articles # 記事の公開前チェック（内部リンクの末尾スラッシュ・リンク切れ、画像の有無・webp・alt、publishAt の時刻）。記事をコミットする前に違反ゼロにする
```

## 記事・制作物の約束（frontmatter の定義は `src/content.config.ts`）

- 制作物 `src/content/projects/*.md`: `faq[]` は詳細ページ下部にアコーディオン＋FAQPage JSON-LD で出るので、本文に「よくある質問」見出しは書かない。一覧は `getProjects()`（`order` 順）
- 記事 `src/content/articles/*.md`（`/articles/<id>/`）:
  - `originalUrl`（はてなブログ・Zenn からの移設元）のホストは `src/lib/articles.ts` の `ORIGINAL_SITES` に登録が要る（未登録はビルドエラー）
  - `noAds: true` でそのページだけ AdSense を出さない。非商用ライセンスのモデル・素材（商用NGの MMD モデルの描画など）を載せる記事に付ける
  - `noindex: true` でページは残したまま `noindex, follow` ＋ sitemap から外す。テーマ外の短い移設記事用
  - `publishAt`（例 `2026-11-20T19:00:00+09:00`）で予約公開。無ければ `pubDate` の日の 0:00 JST から。それより前は本番ビルドに出ない（dev では出る）。Actions が毎日 0:00・19:00 JST に再ビルドするので、そのどちらかにする。動画連動記事は動画の公開時刻に合わせて先にコミットしておく
  - 統合して消した記事は `astro.config.mjs` の `mergedArticles` に旧 id → 統合先を書くと転送ページが出る
  - 記事内画像は `public/articles/<id>/` に最初から webp で置く（変換されない）。`public/screenshots/` の png/jpg は build が同名 webp を生成する（webp は gitignore）
- テーマページ `/articles/topics/<slug>/` は `src/consts.ts` の `TOPICS` から生成。記事が少ないタグはテーマにしない（薄いページになるため）。制作物ページの「〜についての記事」は記事本文の `/projects/<id>/` へのリンクから自動で拾う
- 内部リンクは末尾スラッシュ付き（GitHub Pages がスラッシュなしを301するため）。`articlePath()` / `projectPath()` を使う。パンくずは `Breadcrumb.astro` と JSON-LD の `breadcrumb()` に同じ `{ name, path }[]` を渡す
- `ADSENSE_CLIENT`（`src/consts.ts`）が空なら AdSense を出さない。`/ads.txt` もこれから生成
- `privacy.astro` は `*.morilab-garage.com` の全サービス共通のプライバシーポリシー
- DNS は `scripts/dns-projects.json` が全プロジェクト共通の正（このサイト含む）

## 文書
- `TODO.md`（git 管理）: 収益化・SEO のタスク。期限・進捗はここだけで管理
- ローカルのみ（gitignore）: `CONTENT_PLAN.md`（記事の方針・ネタ帳。タスクは持たない）、`TODO_DNS.md`（DNS 移行の記録と追加手順）、`drafts/`（外部投稿の下書き）
