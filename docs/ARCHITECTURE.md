# Edge MCP Bridge Architecture

This document describes the architecture shipped by the mainline branch.

## Overview

Edge MCP Bridge connects MCP clients to a browser extension through a local native host. The
extension operates the user's existing browser profile, so browser sessions and site state remain
available to automation tools.

Local semantic search, its vector database, and SIMD acceleration are intentionally excluded from
mainline releases. That experimental module is maintained on a separate development branch.

## Components

### Native Server (`app/native-server/`)

- Provides the MCP stdio entry point.
- Bridges MCP tool calls to Chrome Native Messaging.
- Validates requests and normalizes tool responses.
- Registers and diagnoses browser native-host manifests.

### Chrome Extension (`app/chrome-extension/`)

- Executes browser tools through Chrome extension APIs.
- Reads pages and exposes stable element references.
- Supports direct element selection when automated discovery is insufficient.
- Stores and manages reusable element markers.
- Enforces the configured maximum number of managed tabs.
- Records and replays browser workflows.
- Uses an offscreen document for GIF encoding and long-running recording keepalive.

### Shared Package (`packages/shared/`)

- Defines MCP tool schemas and shared protocol types.
- Provides contracts used by both the native server and extension.

### Optional Middleware (`middleware/`)

- Multiplexes several stdio-only MCP clients over one loopback HTTP client.
- Serializes browser tool calls through a loopback-only IPC queue on `127.0.0.1:12308`.
- Discovers tools, resources, and prompts dynamically from the owned Native Bridge.
- Never patches an installed npm package and has no runtime dependency on upstream bridge packages.

## Request Flow

```mermaid
sequenceDiagram
    participant Client as MCP Client
    participant Host as Native Server
    participant Extension as Chrome Extension
    participant Browser as Chrome APIs

    Client->>Host: MCP tool call over stdio
    Host->>Extension: Native Messaging request
    Extension->>Browser: Execute browser operation
    Browser-->>Extension: Browser result
    Extension-->>Host: Structured tool response
    Host-->>Client: MCP result
```

For clients using the optional middleware, stdio requests first pass through `launcher.mjs` and
`gateway.mjs`; the gateway then follows the same Host-to-Extension flow above.

## Tool Extension

1. Define the schema in `packages/shared/src/tools.ts`.
2. Implement the extension executor under `entrypoints/background/tools/`.
3. Register the executor in the appropriate tool index.
4. Add focused contract and behavior tests.

## Security Boundary

- The MCP client controls approval and tool permissions.
- The native host accepts local, explicitly registered browser-extension connections.
- Browser permissions are declared in the extension manifest.
- External input must be validated before reaching browser APIs or local processes.
