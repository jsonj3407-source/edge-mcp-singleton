# Edge MCP ミドルウェア

[English](./README.md) | [简体中文](./README.zh-CN.md) | [日本語](./README.ja.md)

`middleware/` は、自社管理の `edge-mcp-bridge` 用のオプションのマルチクライアント互換層です。
複数の stdio MCP クライアントが `http://127.0.0.1:12306/mcp` への 1 接続を共有し、
ブラウザーツール呼び出しを順番に処理します。

`mcp-chrome-bridge` と `chrome-mcp-shared` には依存せず、グローバル npm パッケージを
書き換えません。以前のマルチセッションパッチは `edge-mcp-bridge@1.0.29` に内蔵されています。

## インストール

リポジトリの拡張機能をインストールし、Extension ID を確認してから実行します。

```bash
cd middleware
bash scripts/install.sh --extension-id <extension-id>
```

`npm run verify:bridge` は内蔵マルチセッション実装を読み取り専用で確認します。
`patch:bridge` は互換用エイリアスで、ファイルを変更しません。

## License

MIT - Copyright (c) 2026 [jsonj3407-source](https://github.com/jsonj3407-source)
