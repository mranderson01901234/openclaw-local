# apps/desktop

Windows-first Electron shell responsible for rendering the control plane:

- Presents the execution mode (raw/guided/guarded) status, activity feed, and logs.
- Hosts embedded webview for the OpenClaw console and UI pages for Providers, Channels, Execution Mode, Activity, Logs, Updates, and Settings.
- Calls the local agent API to list providers/channels, control execution, and receive lifecycle events.

UI routing and state are isolated from business logic; styling and polish are intentionally deferred in this scaffolding pass.
