---
title: "YouTube で「AIに任せる前に知るUnity」を始めました（必ず実測する2分動画）"
description: "AI が書く Unity のコードの良し悪しを判断するための知識を、1本2分ほどの動画にする YouTube チャンネルを始めました。始めた理由、どの回も Unity で実測する理由、Remotion と VOICEVOX で作る流れ、ブログ記事との分け方をまとめます。"
pubDate: 2026-10-24
updatedDate: 2026-12-05
tags: ["Unity", "C#", "YouTube", "Claude Code"]
---
2026年10月23日から、YouTube でビデオブログ「[AIに任せる前に知るUnity](https://www.youtube.com/@unity_before_ai)」を始めました。AI が普通に書いてくる C#/Unity のコードを1つ取り上げて、**本当に問題があるのかを Unity で測り**、2分ほどの動画にしています。

![第1回「弾を毎回Instantiate→Destroyでいい？」のサムネイル](/articles/unity-before-ai-youtube/ep01-thumb.webp)

## 始めた理由

### 知っておくべきことが、AI でむしろ増えた

コードを AI に書かせるようになってから、自分で書く量は減りました。その代わり、**AI が書いたコードが良いのか悪いのかを判断する** 場面が増えています。

判断するには、ふだん書いているコードより一段上の知識がいります。GC がいつ起きるのか、その API は中で何をしているのか、といったことです。全部を覚えておく必要はありません。でも、AI が出したコードを見て「これは測ったほうがいい」と気づける程度には、理解しておく必要があります。

### メモのままでは、記事にするには弱い

そういう知識は、これまで自分用のメモとして書きためてきました。ただ、ドキュメントを読んでまとめただけのメモは、技術ブログの記事にするには弱いです。同じ内容の記事はほかにもたくさんあります。

そこで、**メモの内容を自分で測ってみて、その結果を動画にする** ことにしました。「よく言われていること」が自分の環境で本当にそうなるのかを確かめれば、ほかには無い情報になります。2分の動画なら、記事を読むほどの時間がない人にも見てもらえるかもしれません。

### 自分の勉強を続けるため

もう1つは、自分の勉強のためです。2分の動画を毎日1本作ると決めれば、毎日1つ、無理なく調べて測ることになります。人に説明できる形にするので、知識も残りやすくなります。

どこまで続けられるか、見てもらえるかは分からないので、実験として始めています。

## 必ず実測する

このチャンネルで一番大事にしているのは、**どの回も必ず実測する** ことです。「こう書くと遅いと言われています」で終わらせず、2つの書き方を同じ条件で動かして、フレーム時間・GC Alloc・GC の回数を比べます。

測ると、よく言われていることと違う結果が出ることがあります。第1回がそうでした。

[弾を毎回Instantiate→Destroyでいい？ 測って決めるオブジェクトプール【Unity #01】](https://www.youtube.com/watch?v=tTrdyZvxj_Y)

弾を毎回 `Instantiate` して `Destroy` する版と、オブジェクトプールで使い回す版を、毎秒300発（弾がおよそ600個飛んでいる状態）で30秒ずつ測りました。

| | 毎回 Instantiate | オブジェクトプール |
|---|---|---|
| 30秒間の GC 回数 | 3回 | 0回 |
| 平均フレーム時間 | 1.1ms | 1.09ms |
| 99パーセンタイル | 2.4ms | 2.4ms |

GC はたしかに減りました。でも、フレーム時間はほとんど変わりません。この条件なら、「とりあえずプール化」よりも「プロファイラーで測ってから決める」のが正解です。測らなければ、「プール化は効く」という話で終わっていたと思います。

予想が外れたときは、その意外さを回の主題にします。どちらの結果が出ても、見る人が自分で判断するための材料になるからです。

## 1本の構成

1本は90〜150秒で、毎回この順番で進めます。

1. **症状**：AI が普通に書いてくるコード
2. **実測**：何が起きるか（2つの書き方を測った結果）
3. **名前**：その対策や書き方の名前（調べるときの手がかりになる語彙）
4. **使わないほうがいい場面**：対策にも向かない場面や注意点がある
5. **Claude Code への頼み方**：AI に直させるときの伝え方

最後を「頼み方」にしているのは、知識を覚えることより、AI に正しく頼めることのほうが今は役に立つと考えているからです。第1回なら「プロファイラーで確認した、と伝える」のがポイントでした。

## 作り方

動画は、ほぼコマンドだけで作れるようにしています。

- **計測**：Unity 6.6 の計測用プロジェクトをコマンドラインからビルドし、条件ごとに1本ずつ実行します（同時に動かすと計測が乱れるため）。`ProfilerRecorder` でメインスレッドの時間と GC Alloc を毎フレーム記録し、JSON に書き出します
- **動画**：[Remotion](https://www.remotion.dev/)（React で動画を作るライブラリ）で、台本・コード・計測結果のグラフを画面にします。計測の JSON をそのまま読み込むので、測り直せばグラフも変わります
- **読み上げ**：VOICEVOX（四国めたん）。「Unity」「Claude Code」などの英字は、読み方の辞書で置き換えています
- **検査**：台本と画面の行の対応、尺、読み・誤字・折り返しを書き出しの前に自動で確かめます。音量は -19 LUFS にそろえます
- **投稿**：YouTube Data API で予約投稿しています。仕組みは「[YouTube への動画アップロードを API で自動化する](/articles/youtube-api-upload-shared-credentials/)」に書きました

台本と計測コードは Claude Code と一緒に書いています。そのため、「AI が書きがちなコード」の例には困りません。

## ブログ記事との分け方

動画を始めたので、このブログとの分け方も決めました。

- **知識だけの小ネタ**：動画だけにする
- **大きい内容**：記事と動画の両方で出して、お互いにリンクする
- **記事にするほど読まれなくてよいもの**：動画に回す

たとえば「[Unityメモ 〇〇NonAllocが用意されているもの](/articles/unity-nonalloc-apis/)」は記事にしてありますが、同じ GC の話である第1回の動画とリンクでつないでいます。

## 公開済みの回

11月23日の第32回で、予定していた1か月分を出し終えました。第32回は、それまでの回で扱った落とし穴を CLAUDE.md に1行ずつ書き、同じ頼み方で70回書かせて比べる回です。落とし穴を踏んだ答えは、CLAUDE.md なしの70回中10回から、ありでは0回になりました。

そのあとも毎日19時に1本ずつ続けています。第33回からは、エラーも警告も出ないまま動きがおかしくなる落とし穴を中心に扱っています。12月6日の第45回までの一覧です。

### 速さとメモリ（処理時間・GC Alloc）

- 第1回 [弾を毎回Instantiate→Destroyでいい？ 測って決めるオブジェクトプール](https://www.youtube.com/watch?v=tTrdyZvxj_Y)
- 第2回 [GetComponentを毎フレーム呼んでない？ 取り方5通りを計算量と空間量で比較](https://www.youtube.com/watch?v=riieMEsFsNY)
- 第3回 [文字列を毎フレーム作ってない？ StringBuilderでもGCが減らない理由を実測](https://www.youtube.com/watch?v=OkjIMdBothI)
- 第4回 [ZStringに替えたのにGCが減らない？ 正しい使い方と、処理の見直し](https://www.youtube.com/watch?v=tT161Nv5GcY)
- 第6回 [LINQの結果、何回も計算してない？ 遅延評価と ToList、LINQ 内部のアロケーション](https://www.youtube.com/watch?v=4ZRUrUQXaTw)
- 第7回 [敵を探す関数、毎回Listを作ってない？ 結果を受け取る List と ListPool、容量指定の落とし穴](https://www.youtube.com/watch?v=3pqm4_215Vg)（記事：[NonAlloc が用意されているもの](/articles/unity-nonalloc-apis/)）
- 第8回 [tag == "Enemy" で比べてない？ CompareTag と TagHandle、文字列の確保と打ち間違い](https://www.youtube.com/watch?v=cZ--KVbp1YY)
- 第9回 [OverlapSphereで毎回配列を作ってない？ NonAlloc の配列の大きさとレイヤーで絞る効果](https://www.youtube.com/watch?v=pFeYcphTW84)（記事：[NonAlloc が用意されているもの](/articles/unity-nonalloc-apis/)）
- 第11回 [Debug.Log、リリースビルドで消えてると思ってない？ Development Build を外しても残るログと、Conditional 属性で消す方法](https://www.youtube.com/watch?v=4iAwFqyXzbc)
- 第12回 [new WaitForSecondsを毎回作ってない？ コルーチンで待つたびに確保される量と、使い回してはいけない WaitForSecondsRealtime](https://www.youtube.com/watch?v=hxsdL_kSnEE)
- 第13回 [Updateを1万個書いてない？ 敵ごとの Update とマネージャー1つの for ループ、空の Update が残っているだけの重さ](https://www.youtube.com/watch?v=oPNf1quP8bc)（記事：[Update をマネージャー1つにまとめた計測](/articles/unity-update-manager/)）
- 第14回 [SendMessageで呼んでない？ 名前で探して箱に詰める呼び出しと、インターフェース・UnityEvent・C# event の時間と確保量](https://www.youtube.com/watch?v=pcq7dQbE7Ow)（記事：[SendMessage は何が遅いのか](/articles/unity-sendmessage-interface/)）
- 第15回 [renderer.materialで色を変えてない？ 1体ずつ複製されるマテリアルと MaterialPropertyBlock・共有の時間とメモリ](https://www.youtube.com/watch?v=0r79dZhGeUU)
- 第16回 [Animatorに文字列で渡してない？ SetFloat("Speed") と StringToHash の時間、打ち間違いで黙って遅くなる話](https://www.youtube.com/watch?v=bKMwn9v5UR8)
- 第17回 [Resources.Loadを毎回呼んでない？ 撃つたびに名前で探すロードと、1回だけ読んで持っておく形の時間](https://www.youtube.com/watch?v=hj2md_ha_UQ)
- 第31回 [Monoのヒープ、減らないの知ってる？ GC しても縮まないマネージドヒープ](https://www.youtube.com/watch?v=q-QYWSQY5Ms)

### エラーも出ずに動きがおかしくなるもの

- 第18回 [?. でDestroy済みを判定してない？ 消えた敵を撃ち続けて止まる砲台と、Unity の == null の話](https://www.youtube.com/watch?v=rB4mSj5XVdw)
- 第19回 [Raycastにレイヤー番号を渡してない？ 6 が Ignore Raycast に当たる、レイヤーマスクの話](https://www.youtube.com/watch?v=XDyIL0EL9Lg)
- 第20回 [StopCoroutine、止まってない？ Blink() を渡しても100%動き続ける、コルーチンの止め方](https://www.youtube.com/watch?v=pVpIR-YSH2M)
- 第22回 [LerpにdeltaTimeを掛けてない？ 20fps は 330ms、144fps は 440ms で着く、フレームレートに依らない寄せ方](https://www.youtube.com/watch?v=iCcol7a_kYY)
- 第23回 [ジャンプをFixedUpdateで取ってない？ 144fps で 59.8% 取りこぼす、入力と物理の時刻](https://www.youtube.com/watch?v=MzG-4_ckV6w)
- 第24回 [動かした直後のRaycast、外れてない？ ワープ先に撃っても 0%、Transform と物理の同期](https://www.youtube.com/watch?v=hMzdOOHQNjM)
- 第25回 [Destroyしたのに数に入ってない？ 全滅させてもクリア判定 0%、Destroy は遅れて消える](https://www.youtube.com/watch?v=NddU9YkEGxU)
- 第26回 [eulerAnglesで角度を制限してない？ ±80° のはずが 2.7° しか見上げられない、オイラー角の読み戻し](https://www.youtube.com/watch?v=a1GChKNAuvM)
- 第27回 [timeScale=0で、何が止まってない？ Update と入力は止まらない、ポーズの落とし穴](https://www.youtube.com/watch?v=HBP-KNTkGtk)
- 第28回 [セーブにJsonUtilityでDictionaryを入れてない？ エラーも出ずに中身が消える、JsonUtility の規則](https://www.youtube.com/watch?v=2abmmZc0OdE)
- 第30回 [async、消えた後も動いてない？ Destroy しても止まらない待ちと destroyCancellationToken](https://www.youtube.com/watch?v=lhwuzuxFOFE)
- 第33回 [溜めたCollision、全部同じになってない？ 100回ぶつけて残ったのは1種類、Collision は使い回し](https://www.youtube.com/watch?v=bZARI5CwyhA)
- 第34回 [float.Parse、ドイツで壊れてない？ 12.5 が 125 に、フランスでは例外、CultureInfo の落とし穴](https://www.youtube.com/watch?v=6cyVFakX5TE)
- 第37回 [読み込み、90%で止まってない？ allowSceneActivation = false で progress は 1 にならない](https://www.youtube.com/watch?v=ADGXAFIbHt8)
- 第39回 [ボタン、全部同じ番号になってない？ for の i を捕まえるラムダ（クロージャ）](https://www.youtube.com/watch?v=zuHSO_9PD10)
- 第40回 [負の座標、マスがずれてない？ (int) は 0 の側へ切り捨てる（Mathf.FloorToInt）](https://www.youtube.com/watch?v=48zcbj3MKGc)
- 第41回 [Raycast、トリガーに吸われてない？ レイは既定でトリガーにも当たる（queriesHitTriggers）](https://www.youtube.com/watch?v=PmAI_eIEb_w)
- 第42回 [同じ値、並び順が入れ替わってない？ List.Sort は安定ソートではない](https://www.youtube.com/watch?v=T2UvgRMctAw)
- 第43回 [Instantiate直後の値、Awakeで見えてる？ Awake は Instantiate の中で呼ばれる](https://www.youtube.com/watch?v=dmnk5eeM7o4)
- 第44回 [プロパティの値、複製で消えてない？ Unity はプロパティを保存しない（[field: SerializeField]）](https://www.youtube.com/watch?v=i-5s8bMZyos)
- 第45回 [2Dの当たり判定、呼ばれてる？ 2D には 2D の名前（OnCollisionEnter2D）](https://www.youtube.com/watch?v=CBkJMRZIl8o)

### エディター・設定・API の移行

- 第5回 [static変数、Playし直しても残ってない？ Unity 6.6 の既定変更と AutoStaticsCleanup](https://www.youtube.com/watch?v=zdyYDdk8iAQ)
- 第10回 [AIの書くUnityコード、APIが古くない？ 6.6でも警告だけで動く FindObjectOfType・rb.velocity・OnRenderImage](https://www.youtube.com/watch?v=A_zV30vTc98)
- 第21回 [初期値を変えたのに反映されない？ 10f に書き換えても敵は 5 のまま、シリアライズされた値](https://www.youtube.com/watch?v=QAx1zapBjUc)
- 第29回 [ScriptableObjectに実行中の値を書いてない？ Play を止めても hp が戻らない、エディターとビルドの違い](https://www.youtube.com/watch?v=vcPO3wYwAQY)
- 第35回 [そのUI、スマホで小さくない？ Galaxy ではボタンが半分に、Canvas Scaler の既定](https://www.youtube.com/watch?v=pFAfF8z5yFg)
- 第36回 [GetInstanceID、まだ使ってない？ Unity 6.6 でビルドが止まる、GetEntityId と FindObjectsByType の置き換え](https://www.youtube.com/watch?v=fic693gt6K4)
- 第38回 [targetFrameRate、効いてる？ 30 を入れても PC では 165fps のまま、vSyncCount の既定](https://www.youtube.com/watch?v=gtvaCyeDU6I)

### AI への頼み方

- 第32回 [AIのクセ、CLAUDE.mdに書いてる？ 同じ頼み方で70回、落とし穴は10回→0回](https://www.youtube.com/watch?v=KcCKT9hAn1g)（Zenn：[CLAUDE.md の比べ方と判定スクリプト](https://zenn.dev/masaki_mori72/articles/38499661c3c555)）

※Unity Technologies の公式チャンネルではありません。
