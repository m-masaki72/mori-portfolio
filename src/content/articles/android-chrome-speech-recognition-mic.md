---
title: "Android の Chrome で Web Speech API の音声入力が動かない：無反応・固まる・1回目だけ失敗するを直した記録"
description: "ブラウザの音声認識（SpeechRecognition）を使う面接練習アプリを公開したら、Android の Chrome でマイクが無反応、「準備中」のまま固まる、1回目のタップだけ反応しない、という3つの症状が続けて出ました。原因と直し方、OS のマイク権限の設定で結果が変わった話、iPhone で一緒に直したところをまとめます。"
pubDate: 2026-11-29
tags: ["Web Speech API", "Android", "Chrome", "個人開発"]
---
声で答える面接練習アプリ「[ひとこと面接](/projects/hitokoto-mensetsu/)」を公開しました。音声入力にはブラウザの音声認識（Web Speech API の `SpeechRecognition`）を使っています。PC の Chrome では最初から問題なく動きました。

ところが、手元の Android の Chrome で開くと、マイクのボタンを押しても話せませんでした。直しては実機で試すのを繰り返したところ、症状が3回変わりました。

1. マイクを押しても何も起きない
2. 「マイクを準備しています…」のまま止まる
3. 2回目のタップからは話せるが、1回目は反応しない

どれもエラーが画面に出ず、PC では再現しません。原因と直し方を順にまとめます。

## 最初のコード

`SpeechRecognition` をそのまま使っていました。必要なところだけ抜き出すと、こうなります。

```js
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const rec = new SR();
rec.lang = "ja-JP";
rec.continuous = true;
rec.interimResults = true;
rec.onstart = () => showListening();
rec.onresult = (e) => { text = Array.from(e.results, (x) => x[0].transcript).join(""); };
rec.onerror = (e) => { reason = e.error; };
rec.onend = () => finish(text, reason);
rec.start();
```

## 症状1：押しても何も起きない

`onerror` で受け取ったエラーのうち、画面に出していたのは `not-allowed`（マイクが許可されていない）などの決まったものだけでした。それ以外のエラー（`network` など）で止まると、何も表示せずに終わっていました。

また、押したときに出すヒントが、もともと出ている「ここでは音声入力が使えません」と同じ文言でした。そのため、押しても何も変わらないように見えていました。

直したのは次の2点です。

- 押したらすぐ「マイクを準備しています…」と出す
- 聞き始める前に終わったら、エラー名を付けて「音声入力を始められませんでした（network）」と出し、文字の入力欄を開く

エラー名を画面に出したのは、実機でしか起きない不具合の調査に役立ったからです。手元のスマホに表示された文字を見れば、次に何を疑えばよいか分かります。

## 症状2：「準備しています」のまま固まる

症状1を直すと、今度は「マイクを準備しています…」のまま止まりました。エラーにもならず、`onstart` も `onend` も呼ばれません。

Android の Chrome では、`SpeechRecognition` を呼んでもマイクの許可ダイアログが出ないことがあるようです。許可がまだのとき、ダイアログを出さず、エラーも返さずに止まってしまいます。

そこで、音声認識の前に `getUserMedia` でマイクの許可を取るようにしました。`getUserMedia` なら許可ダイアログがきちんと出ます。許可を取ったら、そのストリームはすぐ止めます。

```js
const s = await navigator.mediaDevices.getUserMedia({ audio: true });
s.getTracks().forEach((t) => t.stop());
rec.start();
```

もうひとつ、聞き始めないまま固まったときの打ち切りを足しました。8秒たっても `onstart` が来なければ `abort()` して、`timeout` として扱います。

```js
const guard = setTimeout(() => { reason = reason || "timeout"; rec.abort(); end(); }, 8000);
rec.onstart = () => { clearTimeout(guard); showListening(); };
```

`onend` と打ち切りの両方から終わりの処理が呼ばれることがあるので、`end()` は1回だけ動くようにしています。

### 許可ダイアログが出ないまま「許可されていません」と出た

この修正のあと、実機では「マイクが許可されていません」と出ました。原因は、以前このサイトで Chrome のマイクを「ブロック」にしていたことでした。Chrome はそれを覚えていて、ダイアログを出さずに断ります。アドレスバー左のアイコンから「権限」を開き、マイクを「許可」にすると先へ進めました。

利用者も同じ状態になりえます。`getUserMedia` が `NotAllowedError` を返したときは、サイトの設定でマイクを許可するよう案内を出すことにしました。

### OS のマイク権限が「毎回確認する」だと失敗する

Android 側の権限設定でも結果が変わりました。設定の「アプリ → Chrome → 権限 → マイク」で試すと、次のようになりました。

| Chrome のマイク権限（Android の設定） | 結果 |
|---|---|
| 毎回確認する | 失敗する |
| アプリの使用中のみ許可 | 話せる |

「毎回確認する」は、その場限りの許可を出す設定です。Android の音声認識は Chrome ではなく Google の音声認識サービスが受け持つので、そちらまで許可が届かないのだと推測しています。確かめてはいませんが、ウェブ側では直せないので、使い方の注意として書くことにしました。

## 症状3：1回目のタップだけ反応しない

最後に残ったのは、マイクを1回目に押したときだけ反応しない症状です。2回目からは普通に話せます。

これは症状2の修正が原因でした。`getUserMedia` の結果を `await` で待ってから `rec.start()` を呼んでいたので、タップの操作から時間が空いてしまいます。Android の Chrome では、そうすると音声認識が始まりませんでした。ブラウザには「ユーザーが操作した直後だけ許す」API があり（自動再生の音声などと同じ考え方です）、音声認識もそれに近い動きをしているようです。

そこで、マイクの許可の状態をページを開いたときに先に調べておき、タップしたときは待たずに決めるようにしました。

```js
let mic = "unknown";
navigator.permissions.query({ name: "microphone" }).then((p) => {
  mic = p.state;
  p.onchange = () => { mic = p.state; };
}, () => {});

function start() {
  if (mic === "denied") return Promise.reject({ code: "not_granted" });
  if (mic === "prompt") {
    // 許可だけ取って、聞くのは次に押したとき
    return navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => {
      s.getTracks().forEach((t) => t.stop());
      mic = "granted";
      throw { code: "granted" }; // 「マイクを許可しました。もう一度押して話してください」と出す
    });
  }
  rec.start(); // 許可済みなら、タップの中ですぐ始める
  return Promise.resolve();
}
```

- **許可済み**：押したその場で聞き始めます。
- **まだ許可していない**：1回目のタップで許可だけ取り、「もう一度押して話してください」と出します。話すのは2回目からです。
- **ブロックされている**：サイトの設定で許可するよう案内します。

まだ許可していない人は2回押すことになりますが、黙って反応しないよりは分かりやすいと判断しました。この修正のあと、実機で面接の練習を最後まで通せました。

## 一緒に直したところ

同じタイミングで、スマホまわりの細かい不具合もまとめて直しました。

- **認識した文字が二重になる**：端末によっては、`onresult` の結果が前の分を含んだ文章で返ってきます。そのまま `join` すると文字が重なるので、前の文字列で始まっていれば置き換えるようにしました。

  ```js
  text = Array.from(e.results, (x) => x[0].transcript)
    .reduce((a, t) => (t.startsWith(a) ? t : a + t), "");
  ```

- **読み上げが無音になる**：Android では、ユーザーの操作の中で一度も `speechSynthesis.speak()` を呼んでいないと、あとからの読み上げが鳴りませんでした。開始ボタンを押したときに、音量0で空白を1回読ませています。
- **iPhone で入力欄を押すと画面が拡大される**：iOS の Safari は、文字の大きさが16px未満の入力欄にフォーカスすると拡大します。入力欄を `font-size: max(16px, 1em)` にしました。
- **古い iOS で AI の通信が使えない**：iOS 15 以前の Safari には `AbortSignal.timeout` がありません。無い場合はタイムアウトを付けずに通信するようにしました。
- **iPhone の Chrome では音声認識が使えない**：iPhone では Chrome でも `SpeechRecognition` が使えません。そのときは文字欄に切り替えて、キーボードのマイクで話してもらいます。Safari なら音声入力が使えます。

## まとめ

Android の Chrome で `SpeechRecognition` を使うときに気をつけることは、次の4つでした。

- 許可ダイアログは音声認識からは出ないことがあるので、`getUserMedia` で先に許可を取る
- 許可を `await` で待つとタップの操作から外れるので、許可の状態は `permissions.query` で先に調べておく
- 固まることがあるので、`onstart` が来なければ数秒で打ち切る
- エラー名は画面に出す（実機でしか起きない問題を調べられる）

どれもエラーが出ないまま止まる種類の不具合で、PC の開発環境ではまったく再現しませんでした。音声入力を使うアプリは、公開したらすぐ実機で一度試すことをおすすめします。

アプリはここから使えます。

**▶ [ひとこと面接](https://hitokoto.morilab-garage.com/)**（[制作物ページ](/projects/hitokoto-mensetsu/)）
