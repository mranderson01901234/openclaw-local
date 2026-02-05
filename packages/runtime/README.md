# packages/runtime

Manages Docker Desktop + WSL2 orchestration for OpenClaw:

- Generates `docker-compose` payloads on demand.
- Injects provider/channel env vars and secrets coming from `/security`.
- Controls start/stop/restart plus health-checks and lifecycle event emission.
- Does not embed guardrail logic; it simply consumes validated parameters.

Designed for deterministic execution and isolation from UI/guardrail concerns.
