# apps

Top-level desktop and agent applications built on this runtime. Each subfolder targets a specific execution surface:

- `desktop` contains the Windows-first Electron control plane that hosts the UI, WebView, and execution mode controls.
- `agent` ships the local status/config API, lifecycle orchestration, and IPC surface for the desktop frontend.

These applications rely on packages in `/packages` and are expected to interact through the defined contracts only.
