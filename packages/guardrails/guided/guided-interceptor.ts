import type { ExecutionInterceptor, ExecutionContext } from '../../contracts/types';

export type GuidedWarning = {
  timestamp: string;
  severity: 'warning';
  message: string;
  event: string;
  metadata?: Record<string, unknown>;
};

export const createGuidedInterceptor = (emitWarning: (warning: GuidedWarning) => void): ExecutionInterceptor => ({
  mode: 'guided',
  beforeAction(ctx: ExecutionContext) {
    emitWarning({
      timestamp: new Date().toISOString(),
      severity: 'warning',
      message: `Guided mode noticed event "${ctx.planName}"`,
      event: ctx.planName,
      metadata: ctx.metadata,
    });
  },
});
