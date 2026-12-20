# Precursor

## 概要

マウスで操作するカーソルと、キーボードで操作するプレイヤーを使い分けて先へ進む、2Dアクションパズルゲームです。

キーボード側のプレイヤーでしか押せないスイッチや、カーソルでしか押せないスイッチがあります。さらに、クリック・コピー・ペーストといったマウスならではの操作を活かしてパズルを解いていきます。

![Precursorのタイトル画面](../images/precursor_title.png)

## 詳細情報

| 項目 | 内容 |
| --- | --- |
| 開発期間 | 2026年8月〜現在 |
| 開発形態 | チーム開発 |
| 開発人数 | 8人 |
| 担当 | プロジェクトリーダー / プログラマー / サウンド / グラフィック |
| 使用技術 | Unity / C# / QFramework / Cinemachine など |
| 対応端末 | 未定 |
| 開発状況 | 開発中 |

## デモプレイ映像

[Precursor デモプレイ映像](https://youtu.be/3n3LZnGgA18)

## 開発体制について

今回のプロジェクトは、普段とは少し違う体制で進めています。

サークルでは通常、サウンド・グラフィック・プログラミングの担当者が各チームに割り振られます。しかし、今回はサウンドとグラフィックの担当者が0人で、プログラマー8人という編成でした。その内訳も、経験者3人、プログラミング自体が初めてのメンバー5人という状況でした。

私はPL（プロジェクトリーダー）として参加し、プログラミングに加えてサウンドやグラフィックも担当しています。就職活動と並行しての制作は厳しい面もありましたが、まずは遊べる形まで作り上げました。現在も完成に向けて開発を続けています。

PLとしての経験は、後日Qiitaなどの記事でもまとめたいと考えています。

## 使用技術

Unity / C# / QFramework / Cinemachine などを使用しています。

プレイヤーやギミックの実装では、MVC設計やレイヤードアーキテクチャを意識しました。QFrameworkのBindablePropertyを使い、状態の変更と、それに応じた表示の更新を分けています。

## 担当内容

PL兼プログラマーとして開発を進めながら、主に以下の機能を担当しました。

- プレイヤー制御：左右移動、ジャンプ、重力・落下速度の制御
- 接地・衝突判定：地面・天井の判定、動く足場への追従
- 被ダメージ処理：HP減算、無敵時間、死亡時のリスポーン要求
- プレイヤーの表示：向き・動作・無敵状態の表示、HPに応じた追従体の表示と遅延追従
- スイッチ・シャッター：クリック型・踏圧型スイッチ、複数スイッチのAND／OR判定、開閉処理
- コピー＆ペースト：物体のコピー・生成の基本処理、スロット解放
- 実体化キューブ：隣接するキューブへの状態切り替えの連鎖
- アイリス演出：円形マスクの開閉処理とシェーダー
- 効果音の連携：移動・ジャンプ・被ダメージ・コピー成功などに応じた再生要求
- タイトル・設定画面：開始・設定・終了操作、設定パネル開閉とポーズの基本接続
- Inspector拡張：条件付きフィールド表示、スイッチ参照の設定支援

## 工夫した内容

担当した機能の中でも、スイッチの実装と、プレイヤーの重力制御について詳しく紹介します。

## スイッチの実装

プレイヤーが踏むことで作動する、感圧板のようなスイッチを実装しました。

ここで意識したのは、**初心者でも役割を理解しやすいコードにすること**です。チームの過半数がコーディング初心者だったため、オブジェクト指向を取り入れつつ、MVC設計の具体例として読める構成を目指しました。

### 実装したコード

#### FootSwitchRoot：各要素の初期化

```csharp FootSwitchRoot.cs
public class FootSwitchRoot : MonoBehaviour, ISwitch
{
    [SerializeField] private FootSwitchController _controller;
    [SerializeField] private FootSwitchView _view;
    
    private FootSwitchModel _model;

    public IBindableProperty<bool> IsOn => _model.IsOn;

    public void Awake()
    {
        _model = new FootSwitchModel(false);
        _controller.Initialize(_model);
        _view.initialize(_model);
    }
}
```

#### FootSwitchController：接触判定と状態変更

```csharp FootSwitchController.cs
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Serialization;
using QFramework;
using QFrameworks.Gimmick.Wire;

public class FootSwitchController : MonoBehaviour, IConnectableWire
{
    [FormerlySerializedAs("_holdSwitch")]
    [SerializeField] private bool _isHold;

    private FootSwitchModel _model;

    // Activatorごとに接触中のColliderを持つ。
    // 同じActivatorに複数Colliderがあっても、最初のEnterと最後のExitだけを扱う。
    private readonly Dictionary<SwitchActivator, HashSet<Collider2D>> _contacts = new();

    public void Initialize(FootSwitchModel model)
    {
        _model = model;
    }

    private void OnTriggerEnter2D(Collider2D other)
    {
        var activator = other.GetComponentInParent<SwitchActivator>();

        if (activator == null)
            return;

        if (!_contacts.TryGetValue(activator, out var colliders))
        {
            colliders = new HashSet<Collider2D>();
            _contacts.Add(activator, colliders);
            activator.Deactivated += OnActivatorDeactivated;
        }

        if (!colliders.Add(other))
            return;

        if (colliders.Count == 1)
            OnActivatorEnter();
    }

    private void OnTriggerExit2D(Collider2D other)
    {
        var activator = other.GetComponentInParent<SwitchActivator>();

        if (activator != null && RemoveCollider(activator, other))
            return;

        // Exit時には親子関係が変更済みの場合があるため、登録済みの接触からも探す。
        foreach (var contact in _contacts)
        {
            if (contact.Value.Contains(other))
            {
                RemoveCollider(contact.Key, other);
                return;
            }
        }
    }

    private void OnActivatorEnter()
    {
        if (_isHold)
        {
            SetSwitch(true);
        }
        else
        {
            SetSwitch(!_model.IsOn.Value);
        }
    }

    private void OnActivatorDeactivated(SwitchActivator activator)
    {
        RemoveActivator(activator);
    }

    private bool RemoveCollider(SwitchActivator activator, Collider2D collider)
    {
        if (!_contacts.TryGetValue(activator, out var colliders) || !colliders.Remove(collider))
            return false;

        if (colliders.Count == 0)
            RemoveActivator(activator);

        return true;
    }

    private void RemoveActivator(SwitchActivator activator)
    {
        if (!_contacts.Remove(activator))
            return;

        if (activator != null)
            activator.Deactivated -= OnActivatorDeactivated;

        if (_isHold)
            RefreshHoldState();
    }

    private void RefreshHoldState()
    {
        SetSwitch(_contacts.Count > 0);
    }

    private void OnDisable()
    {
        foreach (var activator in _contacts.Keys)
        {
            if (activator != null)
                activator.Deactivated -= OnActivatorDeactivated;
        }

        _contacts.Clear();

        if (_isHold && _model != null)
            SetSwitch(false);
    }

    private void SetSwitch(bool isOn)
    {
        if (_model.IsOn.Value == isOn)
            return;

        GameArchitecture.Interface.SendCommand(
            new ChangeFootSwitchStateCommand(_model, isOn)
        );
    }

    public IReadonlyBindableProperty<bool> IsOn => _model.IsOn;
}
```

#### FootSwitchModel：状態の保持

```csharp FootSwitchModel.cs
public class FootSwitchModel
{
    private readonly BindableProperty<bool> _isOn;
    public IBindableProperty<bool> IsOn => _isOn;

    public FootSwitchModel(bool isOn)
    {
        _isOn = new BindableProperty<bool>(isOn);
    }

    public void SetIsOn(bool newValue)
    {
        _isOn.Value = newValue;
    }
}
```

#### FootSwitchView：状態に応じた表示の更新

```csharp FootSwitchView.cs
using QFramework;
using QFrameworks.SE;
using UnityEngine;

public class FootSwitchView : MonoBehaviour
{
    FootSwitchModel _model;
    
    [SerializeField] SpriteRenderer _spriteRenderer;
    
    [SerializeField] Sprite _onSprite;
    [SerializeField] Sprite _offSprite;

    public void initialize(FootSwitchModel model)
    {
        _model = model;
        _model.IsOn
            .Register(value => { ChangeView(value); })
            .UnRegisterWhenGameObjectDestroyed(this);

    }

    private void ChangeView(bool isOn)
    {
        _spriteRenderer.sprite = isOn ? _onSprite : _offSprite;
        
        GameArchitecture.Interface.SendCommand(new PlaySoundCommand("switch"));
    }
}
```

### 結果

このコードを通じて、以下のことを伝えたいと考えました。


- Modelは状態を保持する。
- Viewは状態に応じて見た目を更新する。
- Controllerは頭脳

実際にこの実装を例として共有してから、メンバーがMVCとして組んだコードを出してくれました。
理論だけでなく、実際にコードで触れてみるのが効果的だったのではないかと思います。

## プレイヤーの重力制御

今回は私自身の興味から、**Unityの重力に頼らず、自前で重力制御を実装しました**。その中で難しかったのが、プレイヤーが空中にいるかどうかの判定です。

### 問題提起

プレイヤーが重力の影響を受けるタイミングを判断するために、接地状態を正しく管理する必要がありました。

### 試した方法

#### 1. OnCollisionEnter／Exitだけで判定する

最初は、Colliderの接触開始と終了で接地状態を切り替えました。しかし、複数のColliderの上を歩くと、意図しないタイミングでOnCollisionExitが呼ばれ、空中を歩いてしまう問題が発生しました。

#### 2. 接触中のColliderを配列で保持する

次に、接触中のColliderを配列へ保存し、要素数で接地状態を判断しました。方向性は良かったものの、同じColliderを重複して登録してしまう問題がありました。

#### 3. HashSetで重複を防ぎ、接触面の法線も確認する

接触中のColliderをHashSetで管理し、OnCollisionEnter／Exitで更新する形にしました。さらに、接触面の法線を調べ、条件を満たす面だけを**プレイヤーを支える足場**として扱いました。これにより、接地判定は大きく改善しました。

その後、動く足場の速度をプレイヤーへ反映する必要が生じたため、HashSetからDictionaryへ変更しました。接触中の足場を重複なく管理するという考え方は、そのまま引き継いでいます。

### 実装したコード（抜粋）

```csharp
private readonly Dictionary<Collider2D, Vector2> _grounds
    = new Dictionary<Collider2D, Vector2>();

[SerializeField, Range(0f, 1f)]
private float _minimumGroundNormalY = 0.5f;

private void OnCollisionEnter2D(Collision2D collision)
{
    if (!isActiveAndEnabled) return;
    UpdateGroundContact(collision);
}

private void OnCollisionExit2D(Collision2D collision)
{
    RemoveGroundContact(collision);
}

private void UpdateGroundContact(Collision2D collision)
{
    bool wasGrounded = _grounds.Count > 0;

    if (collision.gameObject.CompareTag("Ground") &&
        TryGetSupportPoint(collision, out Vector2 supportPoint))
    {
        _grounds[collision.collider] = supportPoint;
    }
    else
    {
        _grounds.Remove(collision.collider);
    }
    RefreshGroundState(wasGrounded);
}

private bool TryGetSupportPoint(
    Collision2D collision,
    out Vector2 supportPoint)
{
    supportPoint = default;
    bool found = false;
    float minDistanceX = float.MaxValue;

    for (int i = 0; i < collision.contactCount; i++)
    {
        ContactPoint2D contact = collision.GetContact(i);

        if (contact.normal.y < _minimumGroundNormalY) continue;

        float distanceX =
            Mathf.Abs(contact.point.x - transform.position.x);

        if (distanceX < minDistanceX)
        {
            minDistanceX = distanceX;
            supportPoint = contact.point;
            found = true;
        }
    }
    return found;
}

private void RemoveGroundContact(Collision2D collision)
{
    bool wasGrounded = _grounds.Count > 0;
    _grounds.Remove(collision.collider);
    RefreshGroundState(wasGrounded);
}
```

## 苦労した点

最も苦労したのは、**基盤をゼロから作ること**でした。保守性を意識し、プレイヤーなどの実装ではレイヤードアーキテクチャを採用しています。
コードをアプリケーション層とプレゼンテーション層に分けて考え、その上で可読性も高く組むのが難しかったです。

また、初心者のメンバーに基盤設計を任せるのは負担が大きいと考え、基盤作成は経験者が行い、その中に初心者が機能を追加していく方針にしました。
そのため、コードを書く際は後から後輩が読むことも意識しました。

例として、初心者が作業しやすいように、**プレイヤーの制御がプレイヤー内で完結する構成にすること**を意識して書きました。
また、サウンドやグラフィックも知識が少なく、学びながら制作するのは大変でした。

## 得た技術

ゲーム制作に必要な基礎知識、タスクの分割方法、Unityの機能への理解など、メンバーとして参加するだけでは得られなかった経験ができました。

また、経験者のメンバーが「これは実装できている？」と、自分から必要なタスクを見つけて動いてくれたことが、とてもありがたかったです。今後、PL以外の立場でチーム開発に参加するときは、**自分がされて嬉しかったこと**を実践したいと思いました。

## 今後の展望

この記事を書いている現在、ゲームはまだ制作中です。より良いゲームにできるよう、就職活動と両立しながら開発を続けたいと考えています。

PLを担当したことで、次の難しさが見えてきました。

- メンバーへタスクを割り振ること
- ゲームの開発計画を立てること
- 必要なタスクを洗い出し、分割すること

PLを経験しているのとしていないのとでは見える景色が違うと思います。今回経験したことを生かして、チーム開発に取り組んでいこうと思いました。
