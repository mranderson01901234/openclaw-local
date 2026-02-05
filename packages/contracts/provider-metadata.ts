/**
 * Provider metadata for UI display.
 * Separate from LLMProvider runtime interface - this is display-only.
 */

export type ProviderStatus = 'available' | 'comingSoon';

export interface ProviderMetadata {
  /** Unique identifier matching LLMProvider.id */
  id: string;
  /** Display name shown in UI */
  displayName: string;
  /** Short description (e.g., "Claude models") */
  description: string;
  /** Path to logo SVG relative to assets folder */
  logoFilename: string;
  /** Whether provider is available or coming soon */
  status: ProviderStatus;
  /** Whether provider requires an API key */
  supportsApiKey: boolean;
  /** Placeholder text for API key input */
  apiKeyPlaceholder?: string;
  /** Direct link to provider's API key page */
  helpUrl?: string;
  /** Show in recommended section */
  recommended?: boolean;
}

/**
 * Provider catalog - data-driven, no layout code.
 * To add a new provider: add entry here + logo SVG to assets.
 */
export const PROVIDER_METADATA: ProviderMetadata[] = [
  {
    id: 'claude-opus-4.5',
    displayName: 'Anthropic',
    description: 'Claude models',
    logoFilename: 'anthropic.svg',
    status: 'available',
    supportsApiKey: true,
    apiKeyPlaceholder: 'sk-ant-api03-...',
    helpUrl: 'https://console.anthropic.com/settings/keys',
    recommended: true,
  },
  {
    id: 'openai',
    displayName: 'OpenAI',
    description: 'GPT models',
    logoFilename: 'openai.svg',
    status: 'comingSoon',
    supportsApiKey: true,
    apiKeyPlaceholder: 'sk-...',
    helpUrl: 'https://platform.openai.com/api-keys',
    recommended: true,
  },
  {
    id: 'google-gemini',
    displayName: 'Google',
    description: 'Gemini models',
    logoFilename: 'google.svg',
    status: 'comingSoon',
    supportsApiKey: true,
    apiKeyPlaceholder: 'AIza...',
    helpUrl: 'https://aistudio.google.com/app/apikey',
    recommended: true,
  },
  {
    id: 'azure-openai',
    displayName: 'Azure OpenAI',
    description: 'Enterprise GPT',
    logoFilename: 'azure.svg',
    status: 'comingSoon',
    supportsApiKey: true,
    apiKeyPlaceholder: 'your-azure-key',
    helpUrl: 'https://portal.azure.com/#view/Microsoft_Azure_ProjectOxford/CognitiveServicesHub/~/OpenAI',
  },
  {
    id: 'mistral',
    displayName: 'Mistral',
    description: 'Mistral models',
    logoFilename: 'mistral.svg',
    status: 'comingSoon',
    supportsApiKey: true,
    apiKeyPlaceholder: 'your-mistral-key',
    helpUrl: 'https://console.mistral.ai/api-keys/',
  },
  {
    id: 'groq',
    displayName: 'Groq',
    description: 'Fast inference',
    logoFilename: 'groq.svg',
    status: 'comingSoon',
    supportsApiKey: true,
    apiKeyPlaceholder: 'gsk_...',
    helpUrl: 'https://console.groq.com/keys',
  },
  {
    id: 'cohere',
    displayName: 'Cohere',
    description: 'Cohere models',
    logoFilename: 'cohere.svg',
    status: 'comingSoon',
    supportsApiKey: true,
    apiKeyPlaceholder: 'your-cohere-key',
    helpUrl: 'https://dashboard.cohere.com/api-keys',
  },
  {
    id: 'perplexity',
    displayName: 'Perplexity',
    description: 'Search + LLM',
    logoFilename: 'perplexity.svg',
    status: 'comingSoon',
    supportsApiKey: true,
    apiKeyPlaceholder: 'pplx-...',
    helpUrl: 'https://www.perplexity.ai/settings/api',
  },
  {
    id: 'openai-compatible',
    displayName: 'OpenAI Compatible',
    description: 'Custom endpoint',
    logoFilename: 'openai-compatible.svg',
    status: 'comingSoon',
    supportsApiKey: true,
    apiKeyPlaceholder: 'your-api-key',
  },
  {
    id: 'local',
    displayName: 'Local / Ollama',
    description: 'Local models',
    logoFilename: 'local.svg',
    status: 'comingSoon',
    supportsApiKey: false,
  },
];

/** Get recommended providers for top section */
export const getRecommendedProviders = (): ProviderMetadata[] =>
  PROVIDER_METADATA.filter((p) => p.recommended);

/** Get non-recommended providers for "all providers" section */
export const getOtherProviders = (): ProviderMetadata[] =>
  PROVIDER_METADATA.filter((p) => !p.recommended);

/** Find provider by ID */
export const getProviderById = (id: string): ProviderMetadata | undefined =>
  PROVIDER_METADATA.find((p) => p.id === id);
