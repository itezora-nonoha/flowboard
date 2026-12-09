# FlowBoard

タスクのつながりが見える、個人向けタスク管理ツール。
左の列から右の列へ「やりたいこと → こなすべき小タスク → アウトプット」と情報を絞り込み、
カード同士を線でつなぐ。右端のカードを完了にすると、つながった左側のカードが連鎖して完了になる。

## 2つの動作モード

| モード | 条件 | ログイン | データの保存先 |
|---|---|---|---|
| **デモモード** | Firebase の設定値が**未設定** | なし | このブラウザの localStorage（端末内のみ） |
| **通常モード** | Firebase の設定値が**設定済み** | Google ログイン | Cloud Firestore（端末をまたいで同期） |

設定値の有無はビルド時に判定されます。GitHub Pages に置いたサンプルはデモモードで動きます。
デモモードの右上の「リセット」で、いつでもサンプルデータに戻せます。

## 技術スタック

React + TypeScript + Vite / 線の描画は SVG 自前実装 / Firebase（Authentication, Firestore）/ GitHub Pages

## ローカルで動かす

```bash
npm install
npm run dev        # http://localhost:5173/flowboard/
```

そのままデモモードで起動します。

## GitHub Pages に公開する

1. GitHub に `flowboard` という名前のリポジトリを作り、このプロジェクトを `main` ブランチに push
2. リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** にする
3. `main` に push すると `.github/workflows/deploy.yml` が走り、
   `https://<ユーザー名>.github.io/flowboard/` に公開される

リポジトリ名を `flowboard` 以外にする場合は、`vite.config.ts` の `base` も合わせて変更してください。

## Firebase に接続する（あとから）

1. [Firebase Console](https://console.firebase.google.com/) でプロジェクトを作成
   - **Authentication** → ログイン方法 → **Google** を有効化
   - **Firestore Database** を作成
   - **プロジェクトの設定 → マイアプリ** で Web アプリを追加し、SDK の設定値を控える
2. **Authentication → 設定 → 承認済みドメイン** に `<ユーザー名>.github.io` を追加
   （これを忘れるとログインできません）
3. Firestore のセキュリティルールを反映（**公開前に必ず**）
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   firebase deploy --only firestore:rules
   ```
4. GitHub の **Settings → Secrets and variables → Actions** に、次の 6 つを登録
   `VITE_FIREBASE_API_KEY` / `VITE_FIREBASE_AUTH_DOMAIN` / `VITE_FIREBASE_PROJECT_ID` /
   `VITE_FIREBASE_STORAGE_BUCKET` / `VITE_FIREBASE_MESSAGING_SENDER_ID` / `VITE_FIREBASE_APP_ID`
5. Actions タブから **Deploy to GitHub Pages** を再実行（または `main` に push）

ローカルで通常モードを試すときは、`.env.example` を `.env.local` にコピーして値を入れます。

### セキュリティの考え方

Firebase の Web 用 API キーは、ブラウザに配信される JS に含まれる前提の値で、秘密情報ではありません。
データを守っているのは **Firestore のセキュリティルール**（`firestore.rules`：本人の `users/{uid}` 配下のみ読み書き可）と
**承認済みドメイン**です。サービスアカウントの鍵など、本当の秘密情報はリポジトリに置かないでください
（`.gitignore` で代表的なものは除外済み）。

## Firestore のデータ構造

```
users/{userId}/boards/{boardId}
  name, columns[], order, createdAt, uid
  cards/{cardId}   title, col, order, done, createdAt, completedAt
  edges/{edgeId}   src, tgt          # 接続元カードID → 接続先カードID（左の列 → 右の列）
```

## 操作

- **カード追加**: 各列下部の「カードを追加」
- **カード移動・並び替え**: ドラッグ＆ドロップ（カードの上に落とすとその手前、列の空白に落とすと末尾）
- **線を引く**: カードにカーソルを合わせると左右の辺に出る ● をドラッグし、別の列のカードへドロップ
  （どちらの辺から引いても、左の列 → 右の列の向きでつながる）
- **線を消す**: 線をクリック
- **完了**: 右側に接続のないカードのチェックを押す。右側の接続先がすべて完了すると、左側のカードは自動で完了になる

## 既知の制限

- スマホ向けの専用レイアウトは未実装（PC 表示を横スクロール。線を引く ● は非表示）
- カードのドラッグ並び替えは、タッチ操作では動作しない場合がある
- 他の列へカードを動かした結果、線の向きが「右 → 左」になる場合の扱いは未定義

## 開発コマンド

```bash
npm run dev      # 開発サーバー
npm run build    # 本番ビルド（型チェック込み）
npm run preview  # ビルド結果の確認
npm run lint     # oxlint
```
