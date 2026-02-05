# packages/channels

Messaging channel adapters export the standard interface:

- `id`, `displayName`
- `validateConfig`
- `buildRuntimeEnv`

Channels are runtime-selectable and runtime-agnostic; they never reference carrier implementations directly.
Extend by adding a module that matches the interface and registering it with the channel registry.
