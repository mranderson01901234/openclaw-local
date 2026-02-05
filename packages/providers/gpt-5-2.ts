import { LLMProvider } from '../contracts/types';

const gpt52: LLMProvider = {
  id: 'gpt-5.2',
  displayName: 'GPT-5.2',
  validateConfig(config) {
    if (!config.apiKey) {
      return { valid: false, reason: 'Missing apiKey' };
    }
    return { valid: true };
  },
  buildRuntimeEnv(config) {
    return {
      GPT52_API_KEY: String(config.apiKey),
    };
  },
};

export default gpt52;
