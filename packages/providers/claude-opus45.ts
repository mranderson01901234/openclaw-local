import { LLMProvider, ValidationResult } from '../contracts/types';

const REQUIRED_CONFIG = ['apiKey', 'instanceId'];

const claudeOpus45: LLMProvider = {
  id: 'claude-opus-4.5',
  displayName: 'Claude Opus 4.5',
  validateConfig(config) {
    const missing = REQUIRED_CONFIG.filter((key) => !config[key]);
    if (missing.length) {
      return { valid: false, reason: `Missing config: ${missing.join(', ')}` };
    }
    return { valid: true };
  },
  buildRuntimeEnv(config) {
    return {
      CLAUDE_API_KEY: String(config.apiKey),
      CLAUDE_INSTANCE_ID: String(config.instanceId),
    };
  },
};

export default claudeOpus45;
