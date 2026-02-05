export type RuntimeWarningSeverity = 'info' | 'warning' | 'debug';

export interface RuntimeWarning {
  timestamp: string;
  severity: RuntimeWarningSeverity;
  message: string;
  event: string;
  metadata?: Record<string, unknown>;
}
