import { RuntimeManager } from '../../../packages/runtime/runtime-manager';
import { ExecutionContext } from '../../../packages/contracts/types';
import { createGuidedInterceptor } from '../../../packages/guardrails/guided/guided-interceptor';
import type { RuntimeWarning } from './types';

const GUIDED_EVENTS = ['install', 'start', 'stop', 'restart', 'health-check'] as const;

export const attachGuidedRuntimeWarnings = (
  runtime: RuntimeManager,
  notify: (warning: RuntimeWarning) => void,
) => {
  const interceptor = createGuidedInterceptor((warning) => {
    notify({
      timestamp: warning.timestamp,
      severity: warning.severity,
      message: warning.message,
      event: warning.event,
      metadata: warning.metadata,
    });
    console.warn(`[guided][warning] ${warning.message}`);
  });

  const buildContext = (eventName: string, payload: unknown): ExecutionContext => ({
    mode: 'guided',
    planName: eventName,
    runtimeEnv: {},
    metadata: { payload },
  });

  GUIDED_EVENTS.forEach((eventName) => {
    runtime.on(eventName, (payload) => {
      const context = buildContext(eventName, payload);
      interceptor.beforeAction?.(context);
    });
  });
};
