# packages/providers

Adapters for each LLM provider. Each module exports:

- `id`, `displayName`
- `validateConfig(config): ValidationResult`
- `buildRuntimeEnv(config): Record<string, string>`

Validation focuses on configuration shape only; no API calls or secrets persistence.
Add a new provider by dropping a module that follows the interface and registering it in the provider registry.
