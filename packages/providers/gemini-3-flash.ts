import { LLMProvider } from '../contracts/types';

const gemini3Flash: LLMProvider = {
  id: 'gemini-3-flash',
  displayName: 'Gemini 3 Flash',
  validateConfig(config) {
    const hasProject = Boolean(config.projectId);
    const hasToken = Boolean(config.token);
    if (!hasProject || !hasToken) {
      return {
        valid: false,
        reason: 'projectId and token are required for Gemini 3 Flash',
      };
    }
    return { valid: true };
  },
  buildRuntimeEnv(config) {
    return {
      GEMINI_PROJECT_ID: String(config.projectId),
      GEMINI_TOKEN: String(config.token),
    };
  },
};

export default gemini3Flash;
