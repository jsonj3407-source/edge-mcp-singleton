# Project Agent Instructions

## npm Release Safety

`edge-mcp-bridge` must never be published based only on unit tests, builds, or an isolated install.
Before requesting approval to publish a version, validate the exact candidate tarball on the local
Windows machine using the complete checklist in `docs/NPM_PUBLISHING_zh.md`.

The release gate must include all of the following:

1. Install the exact tarball in an isolated prefix and verify its package version and binaries.
2. Close all Chromium browser processes and upgrade the real global installation from the previous
   released version using that same tarball.
3. Cold-start Microsoft Edge and connect the extension so the browser launches the Native
   Messaging host through the registered manifest.
4. Verify that the Host selects Node.js 20 or newer from its browser-process environment. Do not
   assume the interactive shell's Node.js version is the version Edge will use.
5. Verify `127.0.0.1:12306/ping`, MCP initialization metadata, tool discovery, and at least one real
   browser-backed tool call such as `get_windows_and_tabs`.
6. Treat any failure as release-blocking. Fix it on `dev`, rebuild the tarball, and repeat the entire
   upgrade and cold-start test.

Publishing and pushing remain external actions and require explicit user approval. Never place npm
tokens, recovery codes, passwords, or signing secrets in the repository.

## Release Regression Context

`edge-mcp-bridge@1.0.30` passed unit tests, builds, tarball inspection, isolated installation, and
stdio discovery, but initially failed after a real global upgrade. npm removed the package-local
`dist/node_path.txt`; Edge then resolved Node.js 18.18.2 from its background PATH, and Fastify exited
before the loopback service started. Release validation must reproduce the browser launch environment
so this class of failure cannot pass again.
