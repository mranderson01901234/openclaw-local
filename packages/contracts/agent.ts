export interface AgentStatus {
  running: boolean;
  mode: ExecutionMode;
  providerId?: string;
  channelId?: string;
  lastHealthCheck?: string;
}

export interface AgentConfig {
  providerId: string;
  providerConfig: Record<string, unknown>;
  channelId: string;
  channelConfig: Record<string, unknown>;
  executionMode: ExecutionMode;
  securityMode: SecurityMode;
  allowedPaths?: string[];
}

export interface AgentLogsFilter {
  since?: string;
  tail?: number;
}

export type ExecutionMode = 'raw' | 'guided' | 'guarded';

export type SecurityMode = 'RAW' | 'RAW_RESTRICTED' | 'RESTRICT_ME';
