// dev.to に Markdown の下書きを投稿・更新する。
//   npm run devto -- drafts/devto-xxx.md
// ファイル先頭の front matter（title・published・tags・canonical_url など）は dev.to がそのまま解釈する。
// 一度投稿したファイルは drafts/devto-ids.json に記事 ID を控え、次からは同じ記事を更新する。
// API キーは環境変数 DEVTO_API_KEY。無ければ Windows のユーザー環境変数（レジストリ）から読む。
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

function apiKey() {
  if (process.env.DEVTO_API_KEY) return process.env.DEVTO_API_KEY;
  if (process.platform === "win32") {
    try {
      const out = execFileSync("reg", ["query", "HKCU\\Environment", "/v", "DEVTO_API_KEY"], { encoding: "utf8" });
      const m = out.match(/DEVTO_API_KEY\s+REG_\w+\s+(\S+)/);
      if (m) return m[1];
    } catch {}
  }
  throw new Error("DEVTO_API_KEY がありません（setx DEVTO_API_KEY \"<キー>\" で設定）");
}

const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.error("使い方: npm run devto -- <Markdown ファイル>");
  process.exit(1);
}
const body = readFileSync(file, "utf8");
const idsPath = join(dirname(file), "devto-ids.json");
const ids = existsSync(idsPath) ? JSON.parse(readFileSync(idsPath, "utf8")) : {};
const key = basename(file);
const id = ids[key];

const res = await fetch(id ? `https://dev.to/api/articles/${id}` : "https://dev.to/api/articles", {
  method: id ? "PUT" : "POST",
  headers: {
    "api-key": apiKey(),
    "content-type": "application/json",
    accept: "application/vnd.forem.api-v1+json",
    "user-agent": "devto-draft-publisher",
  },
  body: JSON.stringify({ article: { body_markdown: body } }),
});
const data = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error(`失敗 ${res.status}:`, data.error ?? data);
  process.exit(1);
}
if (!id) {
  ids[key] = data.id;
  const tmp = idsPath + ".tmp";
  writeFileSync(tmp, JSON.stringify(ids, null, 2) + "\n");
  renameSync(tmp, idsPath);
}
// v1 API の応答には published が無く、公開済みかは published_at で分かる
const published = data.published ?? Boolean(data.published_at);
console.log(`${id ? "更新" : "作成"}: id=${data.id} published=${published}`);
console.log(published ? data.url :`下書き: https://dev.to/dashboard （編集: ${data.url}/edit）`);
