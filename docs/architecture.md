# Architecture Overview

## High-level goals

- Windows-first desktop control plane (Electron) that orchestrates OpenClaw running locally via Docker Desktop + WSL2.
- Execution modes influence guardrails but never change the raw path.
- Providers and channels are pluggable, configuration-driven, and only impact environment variables inside the generated Docker Compose payload.
- Guardrails sit outside `raw` mode and are mounted as interceptors; they log/validate but only run when explicitly selected.

## Repository layout

```
/apps
  /desktop   ← Windows Electron shell with routes for status, OpenClaw WebView, providers, channels, modes, etc.
  /agent     ← Local API exposing /status, /install, /start, /stop, /restart, /logs, /config, /execution-mode.

/packages
  /runtime   ← Docker Compose generation, lifecycle events, health checks, runtime env injection.
  /providers ← Claude Opus 4.5, GPT-5.2, Gemini 3 Flash adapters implementing the shared LLMProvider interface.
  /channels  ← Telegram, Discord, WhatsApp adapters implementing MessagingChannel.
  /guardrails← Interceptor hooks (guided/guarded) registered but not referenced by the raw runtime path.
  /contracts ← Interfaces for providers, channels, guardrails, execution context, and agent API payloads.
  /security  ← Windows Credential Manager abstraction and log redaction helpers.

/docs        ← Reference docs including this architecture summary.
```

## Execution modes

- `raw` (default): no guardrails loaded, runtime manager dispatches compose directly to Docker Desktop/WSL2. Behavior must match upstream OpenClaw.
- `guided`: guardrail interceptors load (warnings-only) but the runtime path is still unmodified; interceptors hook into plans/actions for logging.
- `guarded`: interceptors enforce allowlists, budgets, confirmations; raw path remains unchanged, ensuring any guardrail addition is additive outside runtime.

Execution mode is an explicit agent API setting. Desktop UI clearly surfaces the selected mode (see routes & App).

## Runtime orchestration

1. Agent config contains provider/channel selections plus execution mode.
2. Runtime manager generates a docker-compose payload with provider/channel env vars plus `OPENCLAW_EXECUTION_MODE`.
3. Lifecycle methods start/stop/restart health-check via Docker Desktop + WSL2 (implementation placeholder).
4. Guardrails are not referenced; they operate via interceptors that can be plugged in without touching runtime logic.

## Extension seams

- Providers: add a module under `/packages/providers` that implements `LLMProvider` and register it in `providers/index.ts`.
- Channels: same for `/packages/channels`.
- Guardrails: drop interceptors in `/packages/guardrails/interceptors.ts` and update the `guardrails` array.
- Future OS support: the desktop and runtime packages can be expanded to include non-Windows targets while maintaining the same APIs.

## Security

- Secrets never written to disk. `/packages/security` handles credential retrieval and log redaction.
- Runtime manager injects secrets into Docker Compose at start and discards them immediately after completion.
