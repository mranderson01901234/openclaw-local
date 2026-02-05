# openclaw-local — Local Control Plane for OpenClaw

> **Run OpenClaw locally with zero friction.
> Add real, enforceable security boundaries when *you* decide.**

![build](https://img.shields.io/badge/build-passing-brightgreen)
![platform](https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-blue)
![mode](https://img.shields.io/badge/mode-local--only-important)
![license](https://img.shields.io/badge/license-open--core-lightgrey)

---

## TL;DR

- **OpenClaw** = the autonomous AI assistant
- **openclaw-local** = a **local installer + runtime control plane** for OpenClaw

You get:
- the *exact same power* OpenClaw has today
- a dramatically easier install + lifecycle
- **optional, paid security enforcement** that does *not* nerf capability

---

## What openclaw-local Is

openclaw-local is a **local-first desktop control plane** that installs, runs, and manages **OpenClaw** on your own machine.

It does **not** change how OpenClaw thinks, plans, or acts.

Its only responsibilities are:
- installation
- runtime orchestration
- (optionally) enforcing *where* actions are allowed to apply

---

## What openclaw-local Is NOT

- Not a hosted service
- Not a cloud agent
- Not a sandbox
- Not a fork of OpenClaw
- Not "safe by default" without tradeoffs

If you want a neutered agent or hidden restrictions, this is not it.

---

## Comparison: OpenClaw vs openclaw-local

### High-Level Comparison

| Feature | OpenClaw (Upstream) | openclaw-local (Free) | openclaw-local (Paid) |
|---------|---------------------|----------------------|----------------------|
| Runs locally | ✅ | ✅ | ✅ |
| Autonomous / overnight tasks | ✅ | ✅ | ✅ |
| OS-level commands | ✅ | ✅ | ✅ |
| File system access | ✅ (unrestricted) | ✅ (unrestricted) | ✅ (boundary-enforced) |
| Behavior / capability changes | ❌ | ❌ | ❌ |
| Install friction | ❌ High | ✅ Low | ✅ Low |
| Runtime management UI | ❌ | ✅ | ✅ |
| Enforced security boundaries | ❌ | ❌ | ✅ |
| Write gating / blast-radius control | ❌ | ❌ | ✅ |
| Hidden restrictions | ❌ | ❌ | ❌ |

**Key takeaway:**
openclaw-local never changes what OpenClaw can do — only where its actions are allowed to apply (when you opt in).

### RAW Mode Parity (Critical Clarification)

| Capability | OpenClaw | openclaw-local RAW (Free) | openclaw-local RAW (Paid) |
|------------|----------|---------------------------|---------------------------|
| Install software | ✅ | ✅ | ✅ |
| Modify system files | ✅ | ✅ | ✅ |
| Run shell commands | ✅ | ✅ | ✅ |
| Generate / use API keys | ✅ | ✅ | ✅ |
| Run unattended | ✅ | ✅ | ✅ |
| Overnight automation | ✅ | ✅ | ✅ |
| Task planning & execution | ✅ | ✅ | ✅ |
| Behavioral limitations | ❌ | ❌ | ❌ |

**RAW is RAW.**
Paid RAW does not restrict tasks, commands, autonomy, or intelligence.
It only enforces filesystem boundaries at the OS level.

---

## Why openclaw-local Exists (One-Sentence Version)

> OpenClaw gives you power.
> openclaw-local gives you control over the blast radius—without taking that power away.

---

## Modes & Monetization (Clear and Explicit)

### FREE — RAW (Unrestricted)
**Identical to upstream OpenClaw behavior**

- Full autonomy
- Full filesystem access
- No enforcement
- No guardrails
- Same risks, same power

This tier:
- exists to remove setup friction
- will always be free
- adds **zero security features by design**

---

### PAID — RAW (Secured)
**Same behavior. Same power. Enforced boundaries.**

- OpenClaw can still do *everything*
- No commands are blocked
- No actions are filtered
- No autonomy is reduced

The only difference:
> **The filesystem enforces where damage can occur.**

This is **not** behavior restriction — it is **blast-radius control**.

---

### PAID — RAW_RESTRICTED
- Only allow-listed host folders are mounted
- No access outside those paths
- Enforcement is runtime-level, not UI-level
- Prevents accidental credential and artifact sprawl

---

### PAID — RESTRICT_ME
- Read-only by default
- Writes require explicit, time-bound approval
- Designed for high-risk or unattended workflows

---

## Pricing (Power-User Friendly)

### Philosophy First

openclaw-local is not a subscription SaaS and not a cloud service.

- You run it locally
- You bring your own models
- You keep full autonomy
- You pay only if you want enforcement

No accounts. No telemetry. No usage tracking.

---

### FREE — RAW (Unrestricted)

**Always free. No catches.**

- Streamlined OpenClaw install
- Local runtime management
- Same behavior as upstream OpenClaw
- No security enforcement (by design)

If this is all you need, you never have to pay.

---

### PAID — Security Enforcement (One-Time Purchase)

**Pay once to turn trust into enforcement.**

Includes:
- **RAW (Secured)** — full power with enforced boundaries
- **RAW_RESTRICTED** — allow-listed filesystem access
- **RESTRICT_ME** — read-only by default + write approval
- Security status UI
- Boundary inspection & diagnostics
- Future security upgrades included

**Indicative pricing (one-time):**
- Early access: ~$49
- Standard: ~$79
- Pro (after full RESTRICT_ME): ~$99

*(Exact pricing may evolve — no subscriptions planned.)*

---

### What You're Paying For (Explicitly)

**You are NOT paying for:**
- model access
- tokens
- cloud compute
- gated intelligence

**You ARE paying for:**
- enforced filesystem boundaries
- prevention of accidental credential leaks
- blast-radius containment
- time-bound write control
- a clean, inspectable security UX

---

### Why This Isn't "Paywalling Power"

Power users hate this — and so do you.

That's why:
- RAW stays free
- Capabilities are never restricted
- Enforcement is optional
- Paid features only activate when you opt in

If you want raw power with no guardrails, you already have it — for free.

---

## Security Philosophy (No Marketing Theater)

openclaw-local **does not** promise impossible guarantees like
"no secret can ever leak."

Instead, it guarantees **mechanisms**:

- No silent writes outside approved paths
- No hidden persistence locations
- No credentials dumped into temp files or logs
- No "oops, the agent wrote your SSH key somewhere random"

If something leaks:
> it's because the user explicitly allowed it —
> not because the system failed silently.

---

## Architecture (Short)

```
Desktop App (Electron)
│
▼
Local Agent API (Node.js)
│
▼
Deterministic Runtime Manager
│
▼
Docker (local only)
│
▼
OpenClaw (unmodified)
```

- No cloud execution
- No remote control plane
- No HTTP token exposure
- Local IPC-scoped auth only

---

## Installation Status

**Active development**

- Developer builds are currently unsigned
- Signed installers will ship once distribution stabilizes
- Windows & Linux first, macOS after signing

---

## Who This Is For

- Developers
- Power users
- Automation builders
- Anyone who wants **OpenClaw without mystery**

---

## Disclaimer

OpenClaw is powerful software.

openclaw-local does not make it "safe" by default.
It gives you the **option** to enforce boundaries when *you* want them.

Use responsibly.

---

> **OpenClaw gives you autonomy.
> openclaw-local lets you decide how much damage that autonomy is allowed to do.**
