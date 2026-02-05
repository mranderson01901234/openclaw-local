import claudeOpus45 from './claude-opus45';
import gpt52 from './gpt-5-2';
import gemini3Flash from './gemini-3-flash';

export const providers = [claudeOpus45, gpt52, gemini3Flash];

export const providerRegistry = new Map(providers.map((provider) => [provider.id, provider]));

export const registerProvider = (provider: typeof claudeOpus45) => {
  providerRegistry.set(provider.id, provider);
};

// Extension seam for new providers: add them to the providers array above or call registerProvider.
