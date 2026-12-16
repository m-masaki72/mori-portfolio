// 記事の公開前チェック。<root>/src/content/articles/*.md の内部リンク・画像・publishAt を調べる。
//
//   node scripts/check-articles.mjs [--root <dir>] [--json]
//
// ルール: link-slash / link-missing / image-missing / image-format / image-alt / publish-at
// 終了コード: 違反なし 0、違反あり 1、引数やディレクトリの誤り 2
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const SITE_URL = "https://morilab-garage.com";
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const PUBLISH_HOURS = [0, 19];

// --- Markdown の読み取り ---------------------------------------------------

// 行頭の引用記号（>）とリスト記号
const QUOTE = /^(?:[ \t]{0,3}>[ \t]?)*/;
const LIST_MARKER = /^[ \t]*(?:[-*+]|\d{1,9}[.)])(?:[ \t]+|$)/;
const HTML_TAG = /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s+[^\s"'=<>`/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?|\s*\/)*\s*>/y;
const ATTRIBUTE = /\s([^\s"'=<>`/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const REFERENCE_DEFINITION =
  /^(?:[ \t]{0,3}>)*[ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)?\[(?!\^)(?:\\.|[^\\[\]\n])+\]:[ \t]*(?:\n[ \t]*)?(<[^<>\n]*>|[^\s<]\S*)(?:(?:[ \t]+|[ \t]*\n[ \t]*)(?:"[^"\n]*"|'[^'\n]*'|\([^()\n]*\)))?[ \t]*$/gm;

function describeLines(text) {
  let start = 0;
  return text.split("\n").map((raw) => {
    const quote = raw.match(QUOTE)[0];
    const content = raw.slice(quote.length);
    const line = {
      start,
      end: start + raw.length,
      content,
      depth: quote.split(">").length - 1,
      blank: content.trim() === "",
      list: LIST_MARKER.test(content),
      heading: /^ {0,3}#{1,6}(?:[ \t]|$)/.test(content),
      table: /^[ \t]*\|/.test(content),
      fence: null,
    };
    const fence = content.replace(LIST_MARKER, "").match(/^([ \t]*)(`{3,}|~{3,})(.*)$/);
    // ``` のあとにバッククォートがあればインラインコードで、フェンスではない
    if (fence && !(fence[2][0] === "`" && fence[3].includes("`"))) {
      line.fence = { indent: fence[1].length, marker: fence[2], rest: fence[3] };
    }
    start += raw.length + 1;
    return line;
  });
}

const startsBlock = (prev, line) =>
  line.blank || line.list || line.heading || line.table || line.fence !== null || line.depth > prev.depth || prev.heading || prev.table;

/** フェンスコードブロックの最後の行の番号。閉じていなければ本文（か引用）の終わりまで */
function fenceEnd(lines, first) {
  const { depth, fence } = lines[first];
  for (let i = first + 1; i < lines.length; i++) {
    if (lines[i].depth < depth) return i - 1;
    const close = lines[i].content.match(/^([ \t]*)(`{3,}|~{3,})[ \t]*$/);
    if (close && close[2][0] === fence.marker[0] && close[2].length >= fence.marker.length && close[1].length <= fence.indent + 5) return i;
  }
  return lines.length - 1;
}

/**
 * コードブロック・インラインコード・HTML コメントを伏せた本文と、<a> / <img> タグの一覧を返す。
 * 伏せても文字の位置と改行は変えないので、位置からそのまま行番号が分かる
 */
function maskBody(text, lines) {
  const chars = text.split("");
  const tags = [];
  const mask = (from, to, filler) => {
    for (let i = from; i < to; i++) if (chars[i] !== "\n") chars[i] = filler;
  };

  let row = 0;
  let inList = false;
  let i = 0;
  while (i < text.length) {
    while (i > lines[row].end) row++;
    const line = lines[row];

    if (i === line.start) {
      if (line.list) inList = true;
      else if (!line.blank && !/^[ \t]/.test(line.content) && (row === 0 || lines[row - 1].blank)) inList = false;
      // 4文字以上の字下げは、リストの中でなければフェンスではない
      if (line.fence && (inList || line.list || line.fence.indent <= 3)) {
        const last = fenceEnd(lines, row);
        mask(line.start, lines[last].end, " ");
        i = lines[last].end + 1;
        continue;
      }
    }

    if (text[i] === "\\") {
      i += text[i + 1] === "\n" ? 1 : 2;
    } else if (text[i] === "`") {
      let length = 1;
      while (text[i + length] === "`") length++;
      const close = findBacktickRun(text, i + length, codeSpanLimit(text, lines, row, i), length);
      // 代替テキストがコードだけの画像を「alt が空」にしないよう、空白ではない文字で伏せる
      if (close >= 0) mask(i, close + length, "x");
      i = close >= 0 ? close + length : i + length;
    } else if (text.startsWith("<!--", i) && text.indexOf("-->", i + 4) >= 0) {
      const end = text.indexOf("-->", i + 4) + 3;
      mask(i, end, " ");
      i = end;
    } else if (text[i] === "<") {
      HTML_TAG.lastIndex = i;
      const tag = HTML_TAG.exec(text)?.[0];
      const name = tag?.match(/^<(a|img)(?=[\s/>])/i)?.[1].toLowerCase();
      if (name) tags.push({ name, source: tag, index: i });
      if (tag) mask(i, i + tag.length, "x");
      i += tag?.length ?? 1;
    } else {
      i++;
    }
  }
  return { masked: chars.join(""), tags };
}

/** インラインコードは段落（表ならセル）をまたがない。閉じ記号を探せる範囲の終わりを返す */
function codeSpanLimit(text, lines, row, from) {
  if (lines[row].table) {
    const pipe = /(?<!\\)\|/g;
    pipe.lastIndex = from;
    const found = pipe.exec(text);
    return found && found.index < lines[row].end ? found.index : lines[row].end;
  }
  let last = row;
  while (last + 1 < lines.length && !startsBlock(lines[last], lines[last + 1])) last++;
  return lines[last].end;
}

function findBacktickRun(text, from, limit, length) {
  const runs = /`+/g;
  runs.lastIndex = from;
  for (let found = runs.exec(text); found && found.index < limit; found = runs.exec(text)) {
    if (found[0].length === length) return found.index;
  }
  return -1;
}

/** `](` の直後から「URL "タイトル")」を読む。リンクの形でなければ null */
function readDestination(text, from) {
  const skipSpaces = (i) => {
    while (/\s/.test(text[i] ?? "")) i++;
    return i;
  };
  let i = skipSpaces(from);
  let url;
  if (text[i] === "<") {
    const close = text.indexOf(">", i + 1);
    if (close < 0) return null;
    url = text.slice(i + 1, close);
    i = close + 1;
  } else {
    const start = i;
    for (let depth = 0; i < text.length && !/\s/.test(text[i]); i++) {
      if (text[i] === "\\") i++;
      else if (text[i] === "(") depth++;
      else if (text[i] === ")" && depth-- === 0) break;
    }
    url = text.slice(start, i);
  }
  const afterUrl = i;
  i = skipSpaces(i);
  const quote = { '"': '"', "'": "'", "(": ")" }[text[i]];
  if (quote && i > afterUrl) {
    for (i++; i < text.length && text[i] !== quote; i++) if (text[i] === "\\") i++;
    i = skipSpaces(i + 1);
  }
  return text[i] === ")" ? { url: url.replace(/\\([!-/:-@[-`{-~])/g, "$1"), end: i + 1 } : null;
}

/** [文字](URL) と ![alt](URL) を拾う。入れ子（画像を囲むリンク）にも対応 */
function inlineLinks(masked, lines) {
  const found = [];
  let openers = [];
  let row = 0;
  for (let i = 0; i < masked.length; i++) {
    while (i > lines[row].end) {
      row++;
      if (startsBlock(lines[row - 1], lines[row])) openers = [];
    }
    if (masked[i] === "\\") {
      if (masked[i + 1] !== "\n") i++;
    } else if (masked[i] === "!" && masked[i + 1] === "[") {
      openers.push({ image: true, index: i, textStart: i + 2, active: true });
      i++;
    } else if (masked[i] === "[") {
      openers.push({ image: false, index: i, textStart: i + 1, active: true });
    } else if (masked[i] === "]") {
      const opener = openers.pop();
      if (!opener?.active || masked[i + 1] !== "(") continue;
      const destination = readDestination(masked, i + 2);
      if (!destination) continue;
      found.push({ image: opener.image, index: opener.index, url: destination.url, alt: masked.slice(opener.textStart, i) });
      // リンクの中にリンクは作れない
      if (!opener.image) for (const o of openers) if (!o.image) o.active = false;
      i = destination.end - 1;
    }
  }
  return found;
}

function attributesOf(tag) {
  const attributes = {};
  for (const [, name, double, single, bare] of tag.matchAll(ATTRIBUTE)) {
    attributes[name.toLowerCase()] ??= double ?? single ?? bare ?? "";
  }
  return attributes;
}

/** 本文のリンクと画像を、出てきた順に { image, index, url, alt } で返す */
function extractTargets(body) {
  const lines = describeLines(body);
  const { masked, tags } = maskBody(body, lines);
  const targets = inlineLinks(masked, lines);
  for (const { name, source, index } of tags) {
    const attributes = attributesOf(source);
    if (name === "img") targets.push({ image: true, index, url: attributes.src, alt: attributes.alt });
    else if (attributes.href !== undefined) targets.push({ image: false, index, url: attributes.href });
  }
  for (const match of masked.matchAll(REFERENCE_DEFINITION)) {
    targets.push({ image: false, index: match.index, url: match[1].replace(/^<|>$/g, "") });
  }
  return targets.sort((a, b) => a.index - b.index);
}

// --- ルール ------------------------------------------------------------------

const pathPart = (url) => url.split(/[?#]/, 1)[0];
const hasExtension = (segment) => /\.[A-Za-z0-9]*[A-Za-z][A-Za-z0-9]*$/.test(segment);

function decode(path) {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** 内部リンクならパス部分を、そうでなければ null を返す */
function internalPath(url) {
  if (url.startsWith(`${SITE_URL}/`)) return pathPart(url.slice(SITE_URL.length));
  if (url.startsWith("/") && !url.startsWith("//")) return pathPart(url);
  return null;
}

/**
 * base の下にファイルがあるか。公開先（GitHub Pages）は大文字と小文字を区別するので、
 * Windows や macOS でも名前が完全に一致するものだけを「ある」とする
 */
function fileExists(base, path) {
  const segments = path.split("/").filter((s) => s !== "" && s !== ".");
  if (segments.length === 0 || segments.includes("..")) return false;
  let current = base;
  for (const segment of segments) {
    try {
      if (!readdirSync(current).includes(segment)) return false;
    } catch {
      return false;
    }
    current = join(current, segment);
  }
  return statSync(current).isFile();
}

function checkLink(url, root, report) {
  const path = internalPath(url);
  if (path === null) return;

  const last = path.split("/").at(-1);
  if (last !== "" && !hasExtension(last)) report("link-slash", `内部リンクの末尾に / がありません: ${url}`);

  const [, collection, rawId] = path.match(/^\/(articles|projects)\/([^/]+)\/?$/) ?? [];
  if (!rawId || hasExtension(rawId) || (collection === "articles" && rawId === "topics")) return;
  const file = `src/content/${collection}/${decode(rawId)}.md`;
  if (!fileExists(root, file)) report("link-missing", `リンク先の ${file} がありません: ${url}`);
}

function checkImage({ url, alt }, root, report) {
  if (!alt?.trim()) report("image-alt", `画像の alt がありません: ${url ?? "(src なし)"}`);
  if (!url?.startsWith("/") || url.startsWith("//")) return;

  const path = pathPart(url);
  if (!fileExists(join(root, "public"), decode(path))) report("image-missing", `画像が public/ の下にありません: ${url}`);
  if (path.startsWith("/articles/") && !path.endsWith(".webp")) report("image-format", `記事の画像は .webp にしてください: ${url}`);
}

/** YAML の日時を UTC のミリ秒にする。時差の指定がなければ UTC（ビルドと同じ扱い） */
function parseTimestamp(value) {
  const match = value.match(
    /^(\d{4})-(\d\d?)-(\d\d?)(?:(?:[Tt]|[ \t]+)(\d\d?):(\d\d)(?::(\d\d)(?:\.(\d*))?)?(?:[ \t]*(?:[Zz]|([+-])(\d\d?)(?::?(\d\d))?))?)?$/,
  );
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map((n) => Number(n ?? 0));
  const [, , , , , , , fraction = "", sign, offsetHour = 0, offsetMinute = 0] = match;
  const local = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  // 2月30日のような存在しない日時は、Date が繰り上げるので元の値と合わなくなる
  if (local.getUTCMonth() !== month - 1 || local.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) return null;
  const offset = (sign === "-" ? -1 : 1) * (Number(offsetHour) * 60 + Number(offsetMinute)) * 60_000;
  return { time: local.getTime() - offset, hasFraction: /[1-9]/.test(fraction) };
}

function checkPublishAt(line, report) {
  const match = line.match(/^(?:publishAt|"publishAt"|'publishAt')[ \t]*:(?:[ \t]+(.*))?$/);
  if (!match) return;
  const raw = (match[1] ?? "").trim();
  const value = (raw.match(/^(["'])(.*?)\1(?:\s+#.*)?$/)?.[2] ?? raw.replace(/(^|\s+)#.*$/, "")).trim();
  const parsed = parseTimestamp(value);
  if (parsed && !parsed.hasFraction) {
    const jst = new Date(parsed.time + JST_OFFSET_MS);
    if (PUBLISH_HOURS.includes(jst.getUTCHours()) && jst.getUTCMinutes() === 0 && jst.getUTCSeconds() === 0) return;
  }
  const actual = parsed ? `（日本時間では ${new Date(parsed.time + JST_OFFSET_MS).toISOString().slice(0, 19).replace("T", " ")}）` : "";
  report("publish-at", `publishAt は日本時間の 0:00:00 か 19:00:00 にしてください: ${value || "(空)"}${actual}`);
}

function checkArticle(file, text, root) {
  const violations = [];
  const reporter = (line) => (rule, message) => violations.push({ file, line, rule, message });

  const lines = text.replace(/^\uFEFF/, "").split(/\r\n?|\n/);
  let bodyStart = 0;
  if (lines[0].trimEnd() === "---") {
    const close = lines.findIndex((l, i) => i > 0 && l.trimEnd() === "---");
    if (close > 0) {
      for (let i = 1; i < close; i++) checkPublishAt(lines[i], reporter(i + 1));
      bodyStart = close + 1;
    }
  }

  const body = lines.slice(bodyStart).join("\n");
  let line = bodyStart + 1;
  let counted = 0;
  for (const target of extractTargets(body)) {
    line += body.slice(counted, target.index).split("\n").length - 1;
    counted = target.index;
    if (target.image) checkImage(target, root, reporter(line));
    else checkLink(target.url, root, reporter(line));
  }
  return violations;
}

// --- 実行 --------------------------------------------------------------------

function main() {
  const { values } = parseArgs({ options: { root: { type: "string", default: "." }, json: { type: "boolean", default: false } } });
  const dir = join(values.root, "src/content/articles");
  const files = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.isDirectory() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();
  const violations = files.flatMap((file) => checkArticle(file, readFileSync(join(dir, file), "utf8"), values.root));

  if (values.json) {
    console.log(JSON.stringify(violations));
  } else {
    for (const v of violations) console.log(`src/content/articles/${v.file}:${v.line}  [${v.rule}] ${v.message}`);
    console.log(
      violations.length
        ? `\n${files.length} 記事を調べて、${violations.length} 件の違反がありました`
        : `${files.length} 記事を調べて、違反はありませんでした`,
    );
  }
  process.exitCode = violations.length ? 1 : 0;
}

try {
  main();
} catch (error) {
  console.error(`check-articles: ${error.message}`);
  process.exitCode = 2;
}
