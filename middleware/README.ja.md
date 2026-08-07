# edge-mcp-singleton

[English](./README.md) | [简体中文](./README.zh-CN.md) | [日本語](./README.ja.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node ≥ 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](https://nodejs.org)
[![Upstream issue #321](https://img.shields.io/badge/upstream-issue%20%23321-blue)](https://github.com/hangwin/mcp-chrome/issues/321)
[![Upstream issue #345](https://img.shields.io/badge/upstream-issue%20%23345-blue)](https://github.com/hangwin/mcp-chrome/issues/345)

**2 つ目の Cursor ウィンドウで Edge/Chrome MCP が落ちる？**  
上流 Native Host はまだ MCP transport を 1 本しか受けません（`Already connected to a transport`）。本リポジトリは **今すぐ使える完全セットアップ**：マルチセッション **サイドカー（既定）** + 任意の **bridge パッチ**です。上流マージを待つ必要はありません。

> [hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome) の公式フォークではありません。MIT の `mcp-chrome-bridge` と拡張機能に依存します。ブラウザ機能は上流へ、マルチウィンドウ MCP が動いたらこちらへ Star を。

## なぜ必要か

| 方式                                                                                                                    | 状態                       | 複数 Cursor / Codex                                                        |
| ----------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------- |
| 上流 PR [#301](https://github.com/hangwin/mcp-chrome/pull/301) / [#346](https://github.com/hangwin/mcp-chrome/pull/346) | 未マージ                   | Native Host で session ごと Server                                         |
| **本リポ（サイドカー）**                                                                                                | **利用可能**               | `:12306` を 1 本共有、IPC で複数 stdio                                     |
| **本リポ（bridge パッチ）**                                                                                             | **必須**（上流マージまで） | **Edge 登録先**の `mcp-chrome-bridge` に適用（`npm root -g` だけではない） |

## 構成

```
Cursor / Codex  ──stdio──►  launcher.mjs (sidecar)
                               │ IPC :12308
                               ▼
                          gateway.mjs  ──HTTP──►  mcp-chrome-bridge :12306
                                                    │  [optional patch]
                                                    ▼
                                              Edge / Chrome extension
```

## Quick Start（ワンクリック・サイドカー）

### Windows + Edge（推奨）

```powershell
git clone https://github.com/jsonj3407-source/edge-mcp-singleton.git
cd edge-mcp-singleton
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

インストーラは **既定で Edge 登録先 bridge をパッチ**します（必須）。`-SkipPatch` は非推奨。

午後に `Already connected` が出たら [docs/POSTMORTEM-2026-07-17.md](./docs/POSTMORTEM-2026-07-17.md) と `npm run recover`。

### その後（手動必須）

1. **上流のブラウザ拡張**を入れる: https://github.com/hangwin/mcp-chrome
2. 接続し `http://127.0.0.1:12306/mcp` を有効化
3. Cursor / Codex を完全再起動
4. `npm run probe` → **`PROBE_OK`**

詳細: [docs/INSTALL.md](./docs/INSTALL.md) · パッチ: [docs/PATCH.md](./docs/PATCH.md)

## Cursor / Codex

インストーラが `npm run configure` を実行します。

- Cursor: `~/.cursor/mcp.json` → `edge-mcp` → `launcher.mjs`
- Codex: `~/.codex/config.toml` → `[mcp_servers.edge-mcp]`

テンプレート: `templates/`

## スクリプト

| コマンド                           | 内容                                          |
| ---------------------------------- | --------------------------------------------- |
| `npm run setup:win` / `setup:unix` | ワンクリック導入                              |
| `npm run configure`                | MCP 設定のみ                                  |
| `npm run doctor`                   | Node / bridge / ポート / パッチ確認           |
| `npm run patch:bridge`             | **Edge 登録パス**へパッチ（上流修正まで必須） |
| `npm run unpatch:bridge`           | バックアップから復元                          |
| `npm run recover`                  | 古い Host セッション掃除 + gateway 再起動     |
| `npm run probe`                    | サイドカー確認 → `PROBE_OK`                   |

## 環境変数

| 変数                    | 既定                         | 意味                            |
| ----------------------- | ---------------------------- | ------------------------------- |
| `EDGE_MCP_HTTP_URL`     | `http://127.0.0.1:12306/mcp` | Native Host MCP URL             |
| `EDGE_MCP_GATEWAY_PORT` | `12308`                      | サイドカー IPC                  |
| `EDGE_MCP_NODE`         | （自動）                     | インストーラで Node ≥ 20 を指定 |

## コンプライアンス

- 上流: [hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome) · [mcp-chrome-bridge](https://www.npmjs.com/package/mcp-chrome-bridge) (MIT)
- 任意パッチは本機 dist への**派生変更**。フォーク npm パッケージは配布しません
- 上流が factory 修正をマージしたら: `npm run unpatch:bridge` して bridge を更新

## License

MIT — Copyright (c) 2026 [jsonj3407-source](https://github.com/jsonj3407-source)
