# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```sh
npm run dev       # Dev server at localhost:4321
npm run build     # scripts/convert-images.mjs → astro build (./dist/)
npm run preview   # Preview production build
npm run astro ... # Astro CLI (e.g. astro add, astro check)
npm run sync-dns  # Cloudflare DNS / Pages custom domains from scripts/dns-projects.json (.env required)
npm run gsc -- inspect  # Search Console API で本番 sitemap の全 URL のインデックス状況（sites / sitemaps / submit も。登録リクエストは API に無い）
npm run devto -- drafts/devto-xxx.md  # dev.to に下書き投稿（2回目からは同じ記事を更新。ID は drafts/devto-ids.json）。キーは DEVTO_API_KEY（Windows のユーザー環境変数）。英訳は canonical_url をブログ記事に向ける
npm run audit-seo # 全サブドメインの検索向けメタ情報（OGP・JSON-LD・favicon・sitemap・重複インデックス等）を一括チェック。引数でホスト絞り込み
npm run check-articles # 記事の公開前チェック（内部リンクの末尾スラッシュ・リンク切れ、画像の有無・webp・alt、publishAt の時刻）。記事をコミットする前に違反ゼロにする
```

## Architecture

Astro portfolio site. No framework components (React/Vue/etc.) — pure `.astro` files. Styling via Tailwind CSS v4.

**Routing**: File-based. `src/pages/` maps directly to URL routes.
- `src/pages/projects/[...id].astro` — project detail pages
- `src/pages/privacy.astro` — privacy policy / disclaimer (AdSense, Cookie, analytics). Covers all `*.morilab-garage.com` services; linked from Footer.

**Content collections** (`src/content.config.ts`):
- `projects` — `src/content/projects/*.md`. Required: `title`, `description`, `image { url, alt }`, `category` (enum `CATEGORIES`), `platform`. Optional: `tech[]`, `order` (表示順, 小さいほど先頭), `liveUrl`, `githubUrl`, `faq[] { q, a }`（詳細ページ下部にアコーディオン表示＋FAQPage JSON-LD。本文に「よくある質問」見出しは書かない）. 一覧取得は `src/lib/projects.ts` の `getProjects()`（order順）を使う。
- `articles` — `src/content/articles/*.md`（`/articles/<id>`）。Required: `title`, `description`, `pubDate`. Optional: `updatedDate`, `tags[]`, `originalUrl`（はてなブログ・Zennからの移設元。あると詳細ページに移設の注記を出す。表示名は `src/lib/articles.ts` の `ORIGINAL_SITES` でホストから引き、未登録ホストはビルドエラー）、`noAds`（true でそのページだけ AdSense スクリプトを出さない。非商用ライセンスのモデル・素材（商用NGの MMD モデルの描画など）を載せる記事に付ける）、`noindex`（true でページは残したまま `noindex, follow` を出し sitemap からも外す。テーマ外の短い移設記事用）。`publishAt`（予約公開の日時。例 `2026-11-20T19:00:00+09:00`。無ければ `pubDate` の日の 0:00 JST から公開。それより前は本番ビルドで一覧にもページにも出ない。dev では表示される。Actions が毎日 0:00・19:00 JST に再ビルドするので、そのどちらかにする。動画連動記事は動画の公開時刻に合わせて先にコミットしておく）。統合して消した記事は `astro.config.mjs` の `mergedArticles` に旧 id → 統合先を書くと転送ページが出る。記事内画像は `public/articles/<id>/`。一覧取得は `src/lib/articles.ts` の `getArticles()`（新しい順）。
- テーマページ `/articles/topics/<slug>/` は `src/consts.ts` の `TOPICS`（slug・表示名・集めるタグ・説明文）から生成。テーマに属するタグのチップはリンクになり、8件以下のテーマは記事ページにシリーズ一覧を出す。記事が少ないタグはテーマにしない（薄いページになるため）。制作物ページの「〜についての記事」は、記事本文の `/projects/<id>/` へのリンクから自動で拾う。

**Global constants** (`src/consts.ts`):
- `SITE` — `URL`, `TITLE`, `DESCRIPTION`, `EMAIL`
- `NAV_LINKS` — shared nav items used by Header and Footer
- `SOCIALS` — social link list used by Contact, Footer, Links pages
- `HOME`, `PROJECTS`, `ARTICLES` — page-level title/description
- `ADSENSE_CLIENT` — AdSense publisher ID (`ca-pub-...`). 空ならAdSenseスクリプト非出力。`src/pages/ads.txt.ts` がこれから `/ads.txt` を生成

**Fonts**: IBM Plex Mono (`--font-plex`) and Geist (`--font-geist`), loaded via `astro:assets` Font API.

**Key integrations**: `@astrojs/sitemap`.

**Styles**: `src/styles/global.css` — imported once via `Layout.astro`. Tailwind CSS v4.

**OGP**: `Head.astro` outputs `og:*` and `twitter:*` meta tags. Default image is `public/og-default.png` (1200×630). Pass `image` prop to `<Layout>` to set a custom OGP image per page.

**Screenshots**: `public/screenshots/` — referenced from project `.md` frontmatter as `image.url` (png/jpg)。`npm run build` が先に同名の `.webp` を生成する（webp は gitignore 対象）。記事内画像（`public/articles/`）は変換されないので最初から webp で置く。

**Internal links**: 内部リンクは末尾スラッシュ付き（`/articles/<id>/`）。GitHub Pages がスラッシュなしを301するため。記事・制作物へのリンクは `articlePath()` / `projectPath()` を使う。パンくずは `Breadcrumb.astro` と JSON-LD の `breadcrumb()` に同じ `{ name, path }[]` を渡す。

**Deployment**: GitHub Pages via GitHub Actions. Site URL: `https://morilab-garage.com` (set in `astro.config.mjs` and `SITE.URL`).

**DNS automation**: `scripts/sync-dns.mjs` + `scripts/dns-projects.json` manage Cloudflare DNS records and Pages custom domains across multiple projects (this site included) from a single source of truth.

**Local-only docs** (gitignored): `CONTENT_PLAN.md`（記事の方針・ネタ帳。タスクは持たない）、`TODO_DNS.md`（DNS 移行の記録と追加手順）。`TODO.md`（収益化・SEO のタスク。期限・進捗はここだけで管理）は git 管理。
