# Web 版の同期処理

本人限定で運用している Web 版のアプリ固有のソースです。画面と集計処理は親ディレクトリの `src/` を共用します。通常のローカル利用は[ルートの手順](../README.md)だけで起動できます。

## 構成

- `app/page.tsx` は戦績を取得し、保存時にデータと読み込み時のリビジョンを送ります。
- `app/api/records/route.ts` はサーバー側でサインイン済みのユーザーを判定し、GET と PUT を処理します。
- `db/journal.ts` はユーザー単位でデータを保存します。別端末で先に変更が保存された場合は、古いリビジョンでの更新を拒否します。
- `drizzle/` にテーブル作成用のマイグレーションとスキーマ情報があります。

## 同期処理のテスト

リポジトリのルートで実行してください。Node.js 24 のインメモリー SQLite を使うため、実際のアカウントやクラウド上のデータは不要です。

```sh
npm ci --prefix cloud
npm test --prefix cloud
```

## ホスト環境への組み込み

このディレクトリは ChatGPT Sites の Vinext テンプレートに組み込む差分です。ホスティング環境の設定やユーザーデータは含みません。`cloud/package.json` は上記テスト専用です。

1. Vinext テンプレートのプロジェクトルートへ、このディレクトリの `app/`、`db/`、`drizzle/`、`drizzle.config.ts`、`cloudflare-env.d.ts` を配置します。
2. GitHub リポジトリのルートから `characters.json`、`public/`、`src/` を同じ階層にコピーします。ローカル版の起動用ファイル `src/main.tsx` は除き、`icons/` は `public/icons/` に配置します。
3. テンプレートの TypeScript 設定で `allowImportingTsExtensions` を有効にします。Drizzle ORM 0.45.2 と D1 バインディング `DB` を利用し、未適用のマイグレーションを実行します。
4. 認証をホスト側で有効にします。`app/chatgpt-auth.ts` は信頼できるホストが付与する本人確認済みのヘッダーを前提とします。外部から渡された同名のヘッダーをそのまま信頼する環境では使用しないでください。
