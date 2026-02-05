# Parity Lock

## Capture the upstream reference

- Run `pnpm parity:inspect` against a known-good upstream OpenClaw runtime (or a previously validated staging image). The command prints the current container snapshot JSON that serves as the source-of-truth for parity comparisons.
- Review the JSON and, once it matches upstream behavior, replace `docs/upstream-reference.json` with the new payload. This repo treats that file as the canonical reference; do not automate updates or pull from the open internet.
- Document the reference capture in your release notes so others know which image/digest you recorded before comparing.

## Compare current runtime

- Run `pnpm parity:compare`. The CLI compares the live container snapshot against `docs/upstream-reference.json`, prints the combined report, and exits non-zero if any diff exists.
- Acceptable diffs are none. Any reported image, port, env, or mount mismatch signals a drift in the RAW execution environment that requires investigation.
- After the run, you can optionally persist the structured report with `pnpm parity:report`. That command also writes `docs/parity-report.latest.json`, which teams can inspect for audit trails.

## Pass / fail criteria

- `pass: true` only when there are zero diffs and the health checks (running container + reachable localhost port) succeed.
- Any non-zero exit from `pnpm parity:compare` or a `pass: false` flag requires corrective action before declaring RAW parity aligned.

## Raw mode locked rule

- The RAW execution mode is considered “locked” when parity passes and the lock marker in `docs/raw-mode-locked.md` records the verification timestamp and image digest.
- Update `docs/raw-mode-locked.md` manually after a successful run so downstream tooling and humans can see the last confirmed alignment.
