# packages

Shared runtime, provider, channel, guardrail, contract, and security modules consumed by both the desktop and agent applications.

- `runtime`: Docker/WSL2 orchestration and lifecycle management.
- `providers`: LLM provider adapters with zero-call config/validation wiring.
- `channels`: Messaging channel adapters decoupled from runtime logic.
- `guardrails`: Optional interceptor hooks applied outside `raw` execution mode.
- `contracts`: Type-level contracts shared between all modules.
- `security`: Secrets management, credential handling, and logging helpers.

Each package exposes the interfaces required for deterministic behavior; adding new providers/channels only requires touching its dedicated package.
