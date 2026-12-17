# SuperBall

## 概要

とあるハッカソンで準備期間1週間、実働時間2日間で制作したAndroidゲームです。

上下の壁をバウンドしながら進むボールを、ステージをスライドさせて進みゴールを目指すゲームです。

「触って30秒で面白さを実感できる」をテーマにし、直感的に操作できることを心がけています。

また、1タップでリトライできるようにし、ステージも「悔しいもう一回」となるような地形を多数作りました。

こちらの記事でも同じハッカソンについて、**少し別の視点から**話しています。是非合わせ読みしてみてください！

[この記事でも話しています](https://qiita.com/Land-Eater/items/e45e76df9ecb44aa96a3)

![SuperBallのタイトル画面](../images/superball_Title.png)

## 詳細情報

| 項目 | 内容 |
| --- | --- |
| 開発期間 | 2026年 8月 |
| 開発形態 | チーム開発 |
| 開発人数 | 3人 |
| 担当 | プログラマ/グラフィカ |
| 使用技術 | Unity / C# / VContainer etc.. |
| 対応端末 | Android |
| 開発状況 | 開発終了 |

[公開・配布情報の下書き]: # "【公開先や配布方法の説明】 公開先URL未記入"

## デモプレイ映像

[SuperBall デモプレイ映像](https://youtu.be/dtRNyhItFAE)

## 使用技術

Unity / C# / VContainer / UniTask / Cinemachine など...

## 担当内容

プログラマーやグラフィッカとして参加

設計の部分にはほとんど未着手でStage制作やバグ対応に尽力しました。

- 空クラスの実装
- ステージ1の制作
- URPのエラーやJavaのエラーへの対処
- ボールが当たると壊れるブロックの内部実装

## 工夫した内容

今回、私が工夫したことは2つあります。
- 「もう一回」と思わせるステージ制作
- Andoroid特有のエラーの対処

以下で詳しく語りたいと思います。

### 「もう一回」と思わせるステージ制作

今回作ったゲームはシンプルでるためステージの面白さがそのまま面白さに直結します。

また、ゲームオーバーになってしまっても１タップでリトライできます。そのため「悔しい！もう一回！」となるステージ作りが要求されました。

ここで重要なのが**リスク**と**リターン**だと考えました。このゲームには以下のようなリスクとリターンがあります。

#### リスク
- 穴に落ちてしまう。
- 戻ってしまう

#### リターン
- 先に進む
- ブロックを壊してコインがもらえる
- ダイアモンド(アイテム)をもらえる

これらを元にして以下のようなリスク&リターンの構造を作ってみました。

![リスクとリターンの画像](../images/superball_risk_return.png)

**リスク**: ブロックを壊そうとすると穴に落ちてしまう

**リターン**: 先に進めるようになる

実際に、このステージの中ではここが一番「悔しい！」とリトライされていた記憶があります。
リスクとリターン、そして難易度の塩梅が一番上手くいったコース作りでした。


また、以下のようなリスク&リターンの構造もステージ内に作ってあります。

#### コース進行に不必要なダイアモンド(リスク:戻ってしまう, リターン:ダイアモンド)

![ダイアモンドへの進入コース](../images/superball_return_diamond.png)
![ダイアモンド取得後の復帰コース](../images/superball_return_diamond2.png)

#### コの字の連続(リスク: 穴に落ちる, リターン: 爽快感)

![ダイアモンドとリターンの画像](../images/superball_return_advance.png)

これらのリスク&リターンの構造も十分楽しんでいただけました。

### Android特有のエラー

ゲーム開発終盤、リトライをするとそのままゲームがフリーズしてしまうバグが発生。

今まで体験したことないバグ&エディタでの挙動などからAndroid端末特有のバグであると断定、Androidlog catを用いるとゲームオーバーになったタイミングでエラーを発見。

不要なusingをつけたことによるエラーによりゲームがフリーズしていました。
事前準備の中で、この部分の情報を集めたのは自分だったため、自身で発見/解決できて良かったと思います。(事前準備でのコーディングや実装は禁止されていたため、座学のみだった)

チーム全員がAndroidゲームを作ったことがなかったので、余計に拗れる前に対処できたのは幸運でした。

#### 実際のコード
```
#if UNITY_ANDROID && !UNITY_EDITOR
            if (!_saveManager.Data.Settings.VibrationEnabled) return;
            
            using var activity = AndroidApplication.currentActivity; //ここの行のusingがいらなかった！
            using var window = activity.Call<AndroidJavaObject>("getWindow");
            using var view = window.Call<AndroidJavaObject>("getDecorView");
            using var constants =
                new AndroidJavaClass("android.view.HapticFeedbackConstants");
            
            int confirm =
                constants.GetStatic<int>(constantName);
            
            view.Call<bool>("performHapticFeedback", confirm);
            
#else
            return;
#endif
```

#### 実際のエラー内容(一応)

```
2026/08/30 11:56:26.579 7046 7065 Error Unity Exception: The object is owned by Unity runtime, you shouldn't call Dispose on it.
2026/08/30 11:56:26.579 7046 7065 Error Unity   at UnityEngine.AndroidJavaObjectUnityOwned.Dispose (System.Boolean disposing) [0x00000] in <00000000000000000000000000000000>:0 
2026/08/30 11:56:26.579 7046 7065 Error Unity   at UnityEngine.AndroidJavaObject.Dispose () [0x00000] in <00000000000000000000000000000000>:0 
2026/08/30 11:56:26.579 7046 7065 Error Unity   at AppLifetimeScope.VibrationService.PerformHapticFeedback (System.String constantName) [0x00000] in <00000000000000000000000000000000>:0 
2026/08/30 11:56:26.579 7046 7065 Error Unity   at StageEffects.PlayDeathAsync (UnityEngine.Vector2 position, System.Threading.CancellationToken ct) [0x00000] in <00000000000000000000000000000000>:0 
2026/08/30 11:56:26.579 7046 7065 Error Unity   at StageLifetimeScope.StageController.OnDeathAsync (UnityEngine.Vector2 deathPosition, System.Threading.CancellationToken ct) [0x00000] in <00000000000000000000000000000000>:0 
2026/08/30 11:56:26.579 7046 7065 Error Unity   at StageLifetimeScope.StageController.OnDeathAsync (UnityEngine.Vector2 deathPosition, System.Threading.CancellationToken ct) [0x00000] in <00000000000000000000000000000000>:0 
2026/08/30 11:56:26.579 7046 7065 Error Unity   at StageLifetimeScope.StageController.<BindEvents>b__18_1
```

原因は using var の仕様でした。使用上これは関数が終わるとDisposeされてしまうが、AndroidApplication.currentActivityはUnity Runtimeが所有しているものなので、勝手にDisposeしてはダメだったらしい。


## 苦労した点

事前準備がコーディング禁止かつ、チーム全員がAndroidゲーム未経験だったため、今回のバグを含めて結構大変でした。そんな中でも、「チームの一員」として、不足しているものを見て動けたのは良かったなと思います。

## 得た技術

Qiitaの記事に書かせていただいた内容と似てしまいますが、**プログラマ**ではなく、**チームメンバー**として、チームの不足している部分を見つけ、補うように動くことを学びました。

また、以前は長期のプロジェクトしか経験したことがなかったため、短期での開発の仕方や要領など多くの知見を得ることができました。

## 今後の展望

今回経験したことを踏まえ、チームにとって最善の動きができるエンジニアを目指したいと思いました。

また、Androidゲーム開発も大変面白かったのでぜひ実機を買ってやってみたいと思いました。