# OpenClaw Desktop Control Plane

Foundation scaffolding for a Windows-first desktop control plane that orchestrates OpenClaw locally via Docker Desktop + WSL2.

Key points:

- Execution modes (`raw`, `guided`, `guarded`) are explicit and gate guardrails via interceptors.
- Providers (Claude Opus 4.5, GPT-5.2, Gemini 3 Flash) and channels (Telegram, Discord, WhatsApp) are pluggable adapters.
- Runtime manager generates docker-compose at runtime, injects env vars, and exposes lifecycle events.
- Agent API exposes `/status`, `/install`, `/start`, `/stop`, `/restart`, `/logs`, `/config`, `/execution-mode`.
- Desktop Electron shell renders routes for status, OpenClaw webview, provider/channel selection, execution mode, activity, logs, updates, settings.

See `/docs/architecture.md` for more detail.

## Linux sandbox note

- Linux/Electron requires the `chrome-sandbox` helper to be root-owned with mode 4755. If you see `setuid_sandbox_host.cc...` errors, either fix the binary via `sudo chown root:root node_modules/.pnpm/electron*/node_modules/electron/dist/chrome-sandbox && sudo chmod 4755 ...`, or continue running the dev build with the no-sandbox flag which is already baked into `start:electron` (`ELECTRON_ENABLE_SANDBOX=0 electron --no-sandbox .`). The preflight bypasses the crash by checking for `electron/dist` first; runtime behavior remains unchanged once the desktop launches.

## Fixing Electron install failures (Ubuntu)

- If `pnpm dev:desktop` exits with `Electron failed to install correctly`, a preflight check now stops before launching and prints exact remediation commands:
  ```
  pnpm config set ignore-scripts false
  rm -rf node_modules pnpm-lock.yaml
  pnpm store prune
  pnpm install
  pnpm --filter openclaw-desktop rebuild electron
  ```
  You can also opt to pull from a mirror without automatically exporting it:
  ```
  export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
  ```
- Run `pnpm run repair:electron -- --yes` to execute a guided cleanup that removes `node_modules`, prunes the store, reinstalls, and rebuilds Electron. The `preflight` step ensures every `pnpm` desktop run checks for the `electron/dist` assets before starting the runtime.
