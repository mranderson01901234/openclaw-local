# openclaw-local

openclaw-local is a **local-first control plane and installer for the OpenClaw AI agent** — designed to make setup fast, repeatable, and streamlined while preserving the full power of OpenClaw.

OpenClaw is a free, open-source AI assistant that runs on your own machine and can execute real tasks — from chat integration to file operations, automation, and workflow execution, autonomously.

openclaw-local's job is simple:

> **Deliver an easier, more reliable local experience for running OpenClaw — and offer optional, enforceable security boundaries for users who want them.**

---

## Hot Take — Clear Positioning

There are two fundamental parts of openclaw-local:

### Free Tier — RAW (Unrestricted)
This matches the **original OpenClaw experience**:

- Full OpenClaw capabilities
- No restrictions on what the agent can do
- Same ability to run long-running tasks, automation, installs, OS-level commands, access files, and integrate with messaging platforms
- No security features by default

**This will always remain free.**
It removes setup friction — nothing more, nothing less.

This tier is **not safer than upstream OpenClaw**, it is simply **easier to install and operate.**

---

### Paid Security Tiers — Enforced Boundaries (Optional)
For users who want **enforceable safety controls**, openclaw-local offers optional paid modes:

- **RAW (Secured):** same capabilities as free RAW, with enforcement of boundaries
- **RAW_RESTRICTED:** restrict filesystem access to allow-listed directories
- **RESTRICT_ME:** read-only default with explicit write approvals

Security is **explicit, auditable, and enforced at the host boundary layer** — not by internal behavior blocking, not by silent heuristics, and not by removing agent capabilities.

**The agent retains the same full power as in the free upstream OpenClaw; only the *blast radius* is limited.**

---

## Why This Structure Matters

OpenClaw is powerful — it can run scripts, modify files, install software, automate workflows, and operate autonomously.
That power comes with real risk if used without care.

openclaw-local's design philosophy:

- **Free tier = no surprises**
  - Same raw abilities as upstream OpenClaw
  - Installer + runtime manager only
  - No hidden limitations

- **Paid security = enforceable boundaries**
  - Limits *where* actions can occur
  - Does *not* limit *what* actions can occur
  - Enforcement at the OS boundary layer

This framing avoids false assertions like "absolute leak guarantees" while clearly preventing common leakage causes (credentials in random files, accidental persistence, unbounded writes).

---

## What openclaw-local Is

- A local installer and control plane
- A deterministic Docker Compose generator
- A runtime manager with clear lifecycle APIs
- Optional, explicit boundary enforcement
- A tool that respects user choice

---

## What openclaw-local Is Not

- A hosted service
- A cloud agent
- A sandbox that reduces capability
- A replacement for OpenClaw's core execution engine

It is **OpenClaw with less friction and optional safety at the edges.**

---

## Architecture (High-Level)

- **Desktop App:** Electron + React control plane
- **Agent API:** Local Node.js service with authenticated mutating endpoints
- **Runtime Manager:** Docker Compose orchestrator
- **Security Layers:** Configurable filesystem boundaries and write gating
- **Auth:** Local IPC-only token (no HTTP token leaks)

Upstream OpenClaw is not modified; it runs in the same container engine environment with the same contract.

---

## Installation & Usage

This project is under active development.
Builds are currently unsigned developer previews; signed installers will ship once demand and distribution strategy mature.

To try it today:

1. Clone the repository
2. Install dependencies
3. Start the desktop app locally

Detailed install docs and release binaries will follow.

---

## Transparency & Responsibility

openclaw-local does not pretend to make OpenClaw "safe by default."
Unrestricted mode is **just as powerful as upstream OpenClaw** — nothing is hidden, and nothing is silenced.

Security features:
- do *not* block capability
- do *not* add heuristics
- do *only* enforce boundaries that the user explicitly chooses

If you enable security enforcement, you are choosing tighter operational boundaries — not weaker functionality.

---

## Roadmap

- RAW_RESTRICTED enforcement
- RESTRICT_ME write gating
- Polished installer + code signing
- Paid distribution channels
- Usage telemetry and support tooling (opt-in)

Security modes will be shipped **only after clear architectural testing and parity validation**.

---

## Who This Is For

- Developers
- Power users
- Automation builders
- Users who want choice and visibility
- People who want OpenClaw, just better installed

---

## License

openclaw-local is open core.

- Free tier: always free
- Security tiers: paid (details coming)

---

## Disclaimer

Autonomous agents with local filesystem and shell access carry risk. Use responsibly.

This tool does not remove that risk by default; it gives users the **ability to opt into controlled boundaries** when they choose to.
