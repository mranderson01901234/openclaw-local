export type ValidationResult = {
  valid: boolean;
  reason?: string;
};

export interface LLMProvider {
  id: string;
  displayName: string;
  validateConfig(config: Record<string, unknown>): ValidationResult;
  buildRuntimeEnv(config: Record<string, unknown>): Record<string, string>;
}

export interface MessagingChannel {
  id: string;
  displayName: string;
  validateConfig(config: Record<string, unknown>): ValidationResult;
  buildRuntimeEnv(config: Record<string, unknown>): Record<string, string>;
}

export interface ExecutionInterceptor {
  mode: 'guided' | 'guarded';
  beforePlan?: (ctx: ExecutionContext) => Promise<void> | void;
  beforeAction?: (ctx: ExecutionContext) => Promise<void> | void;
  afterAction?: (ctx: ExecutionContext) => Promise<void> | void;
}

export interface ExecutionContext {
  mode: ExecutionMode;
  planName: string;
  runtimeEnv: Record<string, string>;
  metadata?: Record<string, unknown>;
}

export type ExecutionMode = 'raw' | 'guided' | 'guarded';
