# packages/guardrails

Houses interceptor hooks that augment execution in `guided` or `guarded` modes.

- Interceptors implement `ExecutionInterceptor` and are never loaded in `raw` mode.
- Guardrails operate through before/after hooks (`beforePlan`, `beforeAction`, `afterAction`) and are additive only.
- Guardrail registration is opaque to the runtime manager to keep policies separate.

New guardrails plug in by registering their interceptor; no runtime or OpenClaw changes are required.
