import { ExecutionInterceptor } from '../contracts/types';

export const warningInterceptor: ExecutionInterceptor = {
  mode: 'guided',
  beforeAction(ctx) {
    // Placeholder for warning-only logic; no mutations or blocking.
    console.log('[guardrail][guided] warning before action', ctx.planName);
  },
};

export const enforcementInterceptor: ExecutionInterceptor = {
  mode: 'guarded',
  beforePlan(ctx) {
    // Placeholder: enforce allowlists, budgets, or additional confirmation (not implemented yet).
    console.log('[guardrail][guarded] enforcing plan guards', ctx.planName);
  },
};

export const guardrails = [warningInterceptor, enforcementInterceptor];
