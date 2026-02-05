# packages/security

Security-focused helpers for secrets, credential handling, and log redaction.

- Windows Credential Manager abstraction for runtime-only secrets retrieval/injection.
- Redaction helpers ensure sensitive values never appear in logs.
- All secrets stay in memory and are never written to disk or `.env` files.

Security adapters expose the minimal APIs required by runtime orchestration and guardrails.
