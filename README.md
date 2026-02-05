# openclaw-local

**openclaw-local** is a local desktop control plane that installs and runs **OpenClaw** on your own machine with real filesystem access, real shells, and explicit security boundaries.

This is **not** a hosted agent and **not** a sandbox.
Everything runs locally. Risks are visible. Controls are explicit.

---

## What This Is

openclaw-local is a **local-first wrapper and runtime manager** for OpenClaw.

It exists to solve three core problems with hosted or opaque agent tools:

1. **Setup friction**
   No Docker gymnastics, no hidden ports, no fragile configs.

2. **Lack of real security controls**
   Not "trust us" guardrails—actual enforcement at the filesystem and runtime level.

3. **Lack of trust transparency**
   No silent restrictions. No undisclosed limits. What's allowed is explicit and inspectable.

---

## What This Is Not

- Not a hosted service
- Not a cloud agent
- Not a sandboxed demo environment
- Not "safe by default" without tradeoffs

If you want a locked-down assistant that never touches your system, this is not it.

---

## Core Principles

- **Local execution only**
  OpenClaw runs on *your* machine.

- **Explicit security modes**
  No hidden guardrails. No silent behavior changes.

- **Deterministic behavior**
  The same config always produces the same runtime state.

- **Parity with upstream OpenClaw**
  openclaw-local does not modify OpenClaw's core logic.

---

## Security Modes

openclaw-local supports explicit, inspectable security modes.

### RAW
- No host filesystem mounts
- No restrictions
- Full parity with upstream OpenClaw
- Highest power, highest risk

### RAW_RESTRICTED
- Only allow-listed host folders are mounted
- Read/write access limited to those folders
- No other host access

### RESTRICT_ME *(planned)*
- Read-only mounts by default
- Session-based write access with TTL
- Explicit user acknowledgement required

> Security modes are **enforced at runtime**, not in the UI.

---

## Architecture Overview

- **Desktop App**: Electron + React (control plane UI)
- **Agent API**: Node.js (local runtime orchestration)
- **Runtime Manager**: Deterministic Docker Compose generator
- **Execution**: Docker (local only)
- **Auth**: Local-only token, IPC-scoped (no HTTP token exposure)

Upstream OpenClaw code is **not modified**.

---

## Current Status

- RAW parity locked with automated tests
- Local-only authenticated agent API
- securityMode threaded into runtime
- Injection-safe compose generation
- RAW_RESTRICTED filesystem enforcement (in progress)
- RESTRICT_ME write gating (planned)
- Installer + signing (planned)

This project is under **active development**.

---

## Installation (Developer Preview)

> **Unsigned builds** are expected during early development.

1. Clone the repository
2. Install dependencies
3. Start the desktop app and agent locally

Detailed setup instructions will be added once installer builds are ready.

---

## Trust & Transparency

- No telemetry
- No background network activity beyond configured providers
- No silent behavior changes
- All security-relevant behavior is visible in code and runtime state

If something is restricted, it is **explicit**.
If something is allowed, it is **intentional**.

---

## Roadmap (High-Level)

- RAW_RESTRICTED enforcement
- RESTRICT_ME session-based write gating
- Security status UI
- Installer builds (Windows first, macOS later)
- Signed distributions after traction validation

---

## Who This Is For

- Developers
- Power users
- Security-conscious builders
- Anyone who wants **real local control**, not a hosted abstraction

---

## License

Open core.
Details forthcoming.

---

## Disclaimer

Running agents with filesystem and shell access is inherently risky.
openclaw-local makes those risks **visible and controllable**, not invisible.

You are responsible for how you run it.
