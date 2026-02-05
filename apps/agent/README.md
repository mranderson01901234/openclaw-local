# apps/agent

Local control service exposing the filesystem/native APIs required by the desktop shell.

- Implements the lifecycle API (`/status`, `/install`, `/start`, `/stop`, `/restart`, `/logs`, `/config`, `/execution-mode`).
- Marshals runtime configuration, provider/channel selection, and execution-mode persistence.
- Emits lifecycle events to the desktop shell for each runtime change.

The agent strictly delegates execution details to `/packages/runtime` and avoids any UI concerns.
