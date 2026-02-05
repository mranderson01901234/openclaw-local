import { ExecutionInterceptor } from '../contracts/types';
import { guardrails } from './interceptors';

export const getInterceptorsForMode = (mode: 'guided' | 'guarded'): ExecutionInterceptor[] =>
  guardrails.filter((interceptor) => interceptor.mode === mode);

// Extension seam: drop new interceptors into /packages/guardrails/interceptors.ts and update the guardrails array.
