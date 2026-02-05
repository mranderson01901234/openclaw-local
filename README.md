# openclaw-local — Local Control Plane for OpenClaw

> **Run OpenClaw locally with zero friction.
> Add real, enforceable security boundaries when *you* decide.**

![build](https://img.shields.io/badge/build-passing-brightgreen)
![platform](https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows-blue)
![mode](https://img.shields.io/badge/mode-local--only-important)
![license](https://img.shields.io/badge/license-open--core-lightgrey)

**openclaw-local** makes OpenClaw easy to install and run locally — without changing how it works. The free version removes setup friction and gives you a clean local runtime. The paid version adds real, enforced security boundaries without limiting autonomy or capability. Same OpenClaw. Same power. Less hassle. Optional blast-radius control when you want it.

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

## Who Should Use This? (Quick Decision Tree)

**Start here:**

**Do you want to run OpenClaw locally?**
→ Yes → use openclaw-local (free)
→ No → this project isn't for you

**Do you want OpenClaw installed without fighting setup, versions, or daemons?**
→ Yes → openclaw-local (free)
→ No → install OpenClaw manually

**Do you run OpenClaw unattended or overnight?**
→ Yes → consider paid security enforcement
→ No → free is probably enough

**Do you care where files, credentials, and artifacts are allowed to be written?**
→ Yes → RAW (Secured) or RAW_RESTRICTED
→ No → RAW (free)

**Do you want guardrails without losing power?**
→ Yes → paid security tiers
→ No → free RAW

### In Short

**Just want OpenClaw running fast?**
→ Free. No-brainer.

**Want OpenClaw running fast *and* contained?**
→ Paid. Worth it.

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

## Why the Free Version Exists (And Why It's a No-Brainer)

Let's be honest.

Installing OpenClaw today is powerful — but not friendly.

If you're not already comfortable with:
- Node versions
- package managers
- daemons / services
- ports and configs
- CLI wizards and retries

…you're going to spend time fighting setup instead of using the agent.

None of this is wrong — it's the cost of flexibility —
but it *is* friction.

### The Reality for Non-Technical (and Busy) Users

A typical first-time OpenClaw install often involves:
- installing Node (and the right version)
- picking npm vs pnpm vs bun
- running onboarding wizards
- troubleshooting daemon startup
- figuring out where configs live
- restarting things when something silently fails

For power users, this is fine.
For everyone else, it's a speed bump — or a dealbreaker.

### What openclaw-local Fixes (For Free)

The free tier of openclaw-local exists purely to remove friction.

It gives you:
- a guided, repeatable local install
- sane defaults
- a visible runtime
- start / stop / status controls
- fewer "why isn't this running?" moments

And that's it.

No security features.
No restrictions.
No behavior changes.

**Just OpenClaw — up and running faster.**

### Think of It Like This

- **OpenClaw** = raw engine
- **openclaw-local (free)** = starter motor + dashboard

Same engine.
Same horsepower.
Much less fiddling.

### Why This Is Actually Valuable (Even for Power Users)

Even if you *can* install OpenClaw by hand:
- you'll redo it on another machine
- you'll help a friend install it
- you'll want a cleaner dev box
- you'll appreciate faster resets

The free tier saves time every single install.

That alone makes it worth using.

### When You Should Upgrade (And When You Shouldn't)

**Stay on free if:**
- you're comfortable with risk
- you want maximum freedom
- you trust the agent fully

**Upgrade only if:**
- you want enforcement, not warnings
- you care about credential blast radius
- you run unattended / overnight workflows
- you've been burned by "oops, it wrote that somewhere dumb"

No pressure. No lock-in.

### Blunt Summary

- If you want OpenClaw running **faster**: use openclaw-local (free).
- If you want OpenClaw running **safer**: pay for enforcement.
- If you want both: you're in the right place.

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
