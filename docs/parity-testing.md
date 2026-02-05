# Parity Testing & Diagnostics

## Automated coverage

- `packages/runtime/parity` inspects the running OpenClaw container (`docker compose ps`, `docker inspect`) and compares image tags/digests, published ports, environment variables, and mounted volumes against `docs/upstream-reference.json`.
- `runParityCheck` merges those diffs with health checks (container running + `127.0.0.1:8080` reachable) and yields a structured `ParityReport`.
- Agent diagnostics endpoints (`/diagnostics/runtime-snapshot`, `/diagnostics/parity-report`, `/diagnostics/docker-info`) surface the inspection, parity report, and Docker/WSL2 status without mutating any runtime state.
- The desktop app’s Diagnostics section renders the runtime status, container snapshot, parity diffs, and a developer checklist so a human can audit parity results.

## Diagnostics UI expectations

- Runtime status shows Docker detection, daemon health, WSL2 backend detection, and container running state.
- Container inspection surfaces image tag/digest, container ID, exposed ports, and mounts.
- The parity report banner clearly states PASS/FAIL and enumerates each diff (image/port/env/mount).
- The manual checklist links the human sign-off process with the automated report and can be exported together with the parity data.
- Manual-only validations are also rendered so the developer remembers which checks remain out of scope for automation.

## Interpreting diffs

- `image` diffs mean the local tag or digest does not match `docs/upstream-reference.json`.
- `port` diffs capture missing, extra, or unreachable port bindings.
- `env` diffs highlight absent, unexpected, or mismatched configuration vars.
- `mount` diffs identify missing or additional volume mounts.
- The Diagnostics UI lists every diff in plain language, so any deviation is explicit and reproducible.

## Pass / fail criteria

- `ParityReport.pass` is `true` only when no diffs exist and the health checks (container running + localhost port reachable) succeed.
- Any diff or health failure surfaces as a `FAIL` banner plus detailed list entries.

## Manual-only validation (must remain manual)

Codex cannot automate:

1. Verifying behavioral equivalence of agent output.
2. Validating “feels identical” startup behavior compared to upstream.
3. Checking upstream undocumented defaults or runtime secrets.
4. Verifying messaging platform behavior end-to-end.

These manual steps are surfaced alongside the automated diagnostics so developers know what to run themselves.

## Note

Parity ≠ safety. A green parity report indicates structural alignment with upstream but does not imply guardrail coverage, threat modeling, or production readiness.
