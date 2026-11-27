# Polychora

4次元一様多胞体を観察するWebアプリケーション．

## 概要

コクセター・ディンキン図（Coxeter-Dynkin Diagram）を設定することで、4次元一様多胞体を3次元空間に射影してインタラクティブに観察・操作できます。
VRモードおよびGLBエクスポート機能に対応しています。

## 操作方法

- 左下のマトリクス・ノードフォームでコクセター・ディンキン図を設定
- 右上のボタンで GLB をダウンロード、視点をリセット、または VR モードに切り替え
- キーボードの `F` で全画面、`E` で GLB ダウンロード、`P` で現在の図から再生成

## 開発

```bash
# 依存関係のインストール
pnpm install

# 開発サーバー起動
pnpm dev

# ビルド
pnpm build

# テスト
pnpm test
```

Turbopack が Windows で CSS 処理用の子プロセスを起動できない場合は、`pnpm dev --webpack` または `pnpm build --webpack` で確認できます。

## 生成処理

1. `CoxeterDynkinDiagram` が入力を対称なラベルとして保持します。`FundamentalDomain` は鏡の Gram 行列を分解し、球面上に基本領域を構成できるか検証します。
2. `CoxeterNode` が反射群のグラフを展開します。`Positions` は ℝ⁴ 上の反射で頂点を作り、`Polytope` は頂点・辺・面・胞の接続関係を構築します。
3. `Geometry` が頂点を立体射影し、`Attributes` が各胞のフレームを描画用の三角形メッシュにします。このメッシュを画面、VR、GLB エクスポートで使います。

ブラウザーではこの生成処理を Web Worker で実行します。生成中は直前のメッシュを操作でき、新しい入力があると古い生成を中止します。Worker は完成したメッシュの配列をメインスレッドへ転送します。

生成処理を計測するときは、`CreatePolychoronGeometry` の第2引数にコールバックを渡すと、各段階の所要時間をミリ秒で受け取れます。

## ライセンス

[MIT](./LICENSE)
