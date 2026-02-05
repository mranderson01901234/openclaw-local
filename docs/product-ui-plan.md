# Product UI Plan

## Control plane vs embedded webview
- The desktop app is the control plane (home) where operators manage execution modes, providers, channels, diagnostics, and governance tooling.
- **OpenClaw** itself remains an embedded webview/tab so that richer planner/agent flows stay sandboxed in the runtime while the control plane surrounds it.

## Primary screens (v1 vs v2)
1. **Status (v1):** KPI cards for runtime health, container state, and parity status. This should be the default landing view for operational clarity.
2. **OpenClaw (v1):** Webview tab that hosts the upstream planner UI. Keep this lightweight so focus stays on the control plane.
3. **Providers (v1):** Provider picker + form validation experience that feeds env vars into the runtime.
4. **Channels (v1):** Channel picker + secrets/metadata management for messaging tooling.
5. **Execution Mode (v1):** Mode selector, restart reminder, and banner text explaining raw/guided/guarded semantics.
6. **Activity (v1):** Read-only log of guided warnings (plus future telemetry) to show interceptors observing runtime behavior.
7. **Logs (v2):** Streaming runtime logs with filtering; keeps this deferred until the basic control plane settles.
8. **Updates (v2):** Release channel/auto-update status and links to change logs; tack on later once the operational surface matures.
9. **Settings (v1):** Developer toggles (e.g., “Enable Developer Mode”) plus ancillary configuration surfaced conservatively.
10. **Security (optional):** Future home for provider secrets, guardrail policy configs, and approvals.

## Developer Mode
- Diagnostics remains developer-only. The top nav hides the diagnostics route until “Developer Mode” is enabled in Settings.
- The diagnostics screen surfaces parity, container snapshots, and manual checklists—keep it gated so standard operators stay focused on the control plane.

## Rules & TODO markers
- Execution mode controls describe how RAW disables guardrails and how guided mode only warns; guardrails enforcement lands in future releases.
- Activity/Logs will show warnings, telemetry, and eventual log streaming, but the current v1 plan keeps them read-only.
- TODO markers in `apps/desktop/src/routes.ts` document the planned delivery waves for each tab so the next UI sprint can follow the roadmap.
