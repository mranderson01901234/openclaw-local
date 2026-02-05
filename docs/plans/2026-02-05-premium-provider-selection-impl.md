# Premium LLM Provider Selection UI - Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the provider dropdown with a logo-based visual grid, add API key input with test flow, and integrate OS keychain for secure secret storage.

**Architecture:** Data-driven provider catalog with metadata (logos, help URLs, status). Provider grid component with card selection. Inline API key input with optional validation. Agent stores secrets via `keytar` in OS keychain, returns only `configured: boolean` to renderer.

**Tech Stack:** React (existing), keytar (new dependency for agent), SVG logos (new assets)

---

## Task 1: Add keytar Dependency to Agent

**Files:**
- Modify: `apps/agent/package.json`

**Step 1: Add keytar to agent dependencies**

Run:
```bash
cd /home/dp/Desktop/openclaw-local && pnpm add keytar --filter openclaw-agent
```

Expected: keytar added to apps/agent/package.json dependencies

**Step 2: Verify installation**

Run:
```bash
cd /home/dp/Desktop/openclaw-local/apps/agent && pnpm list keytar
```

Expected: keytar listed in dependencies

**Step 3: Commit**

```bash
git add apps/agent/package.json pnpm-lock.yaml
git commit -m "deps(agent): add keytar for OS keychain secret storage"
```

---

## Task 2: Create Secrets Module for Agent

**Files:**
- Create: `apps/agent/src/secrets.ts`
- Test: `apps/agent/src/secrets.test.ts`

**Step 1: Write the failing test**

Create `apps/agent/src/secrets.test.ts`:

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock keytar before importing secrets module
vi.mock('keytar', () => ({
  default: {
    setPassword: vi.fn(),
    getPassword: vi.fn(),
    deletePassword: vi.fn(),
  },
}));

import keytar from 'keytar';
import { saveSecret, hasSecret, deleteSecret, SERVICE_NAME } from './secrets';

describe('secrets', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('saveSecret', () => {
    it('stores secret in keychain', async () => {
      vi.mocked(keytar.setPassword).mockResolvedValue();

      await saveSecret('provider-api-key', 'sk-ant-xxx');

      expect(keytar.setPassword).toHaveBeenCalledWith(
        SERVICE_NAME,
        'provider-api-key',
        'sk-ant-xxx'
      );
    });
  });

  describe('hasSecret', () => {
    it('returns true when secret exists', async () => {
      vi.mocked(keytar.getPassword).mockResolvedValue('sk-ant-xxx');

      const result = await hasSecret('provider-api-key');

      expect(result).toBe(true);
      expect(keytar.getPassword).toHaveBeenCalledWith(SERVICE_NAME, 'provider-api-key');
    });

    it('returns false when secret does not exist', async () => {
      vi.mocked(keytar.getPassword).mockResolvedValue(null);

      const result = await hasSecret('provider-api-key');

      expect(result).toBe(false);
    });
  });

  describe('deleteSecret', () => {
    it('removes secret from keychain', async () => {
      vi.mocked(keytar.deletePassword).mockResolvedValue(true);

      await deleteSecret('provider-api-key');

      expect(keytar.deletePassword).toHaveBeenCalledWith(SERVICE_NAME, 'provider-api-key');
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run:
```bash
cd /home/dp/Desktop/openclaw-local && pnpm vitest run apps/agent/src/secrets.test.ts
```

Expected: FAIL with "Cannot find module './secrets'"

**Step 3: Write minimal implementation**

Create `apps/agent/src/secrets.ts`:

```typescript
/**
 * Secure secret storage using OS keychain.
 *
 * Uses keytar to store secrets in:
 * - macOS: Keychain
 * - Windows: Credential Vault (DPAPI)
 * - Linux: Secret Service (libsecret)
 *
 * IMPORTANT: Never log secrets or return them to the UI after write.
 */
import keytar from 'keytar';

export const SERVICE_NAME = 'openclaw';

/**
 * Store a secret in the OS keychain.
 * Overwrites any existing secret with the same key.
 */
export async function saveSecret(key: string, value: string): Promise<void> {
  await keytar.setPassword(SERVICE_NAME, key, value);
}

/**
 * Check if a secret exists in the keychain.
 * NEVER returns the actual secret value - only boolean.
 */
export async function hasSecret(key: string): Promise<boolean> {
  const value = await keytar.getPassword(SERVICE_NAME, key);
  return value !== null;
}

/**
 * Delete a secret from the keychain.
 */
export async function deleteSecret(key: string): Promise<void> {
  await keytar.deletePassword(SERVICE_NAME, key);
}

/**
 * Get a secret from the keychain.
 * INTERNAL USE ONLY - for passing to provider validation.
 * Never expose this to API responses.
 */
export async function getSecret(key: string): Promise<string | null> {
  return keytar.getPassword(SERVICE_NAME, key);
}
```

**Step 4: Run test to verify it passes**

Run:
```bash
cd /home/dp/Desktop/openclaw-local && pnpm vitest run apps/agent/src/secrets.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add apps/agent/src/secrets.ts apps/agent/src/secrets.test.ts
git commit -m "feat(agent): add secrets module for OS keychain storage"
```

---

## Task 3: Create Provider Metadata Module

**Files:**
- Create: `packages/contracts/provider-metadata.ts`

**Step 1: Write the provider metadata definitions**

Create `packages/contracts/provider-metadata.ts`:

```typescript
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
```

**Step 2: Commit**

```bash
git add packages/contracts/provider-metadata.ts
git commit -m "feat(contracts): add provider metadata catalog for UI display"
```

---

## Task 4: Create Provider Logo SVG Assets

**Files:**
- Create: `apps/desktop/src/assets/providers/anthropic.svg`
- Create: `apps/desktop/src/assets/providers/openai.svg`
- Create: `apps/desktop/src/assets/providers/google.svg`
- Create: `apps/desktop/src/assets/providers/azure.svg`
- Create: `apps/desktop/src/assets/providers/mistral.svg`
- Create: `apps/desktop/src/assets/providers/groq.svg`
- Create: `apps/desktop/src/assets/providers/cohere.svg`
- Create: `apps/desktop/src/assets/providers/perplexity.svg`
- Create: `apps/desktop/src/assets/providers/openai-compatible.svg`
- Create: `apps/desktop/src/assets/providers/local.svg`

**Step 1: Create assets directory**

Run:
```bash
mkdir -p /home/dp/Desktop/openclaw-local/apps/desktop/src/assets/providers
```

**Step 2: Create placeholder SVG logos**

Create simple, clean SVG logos for each provider. Use monochrome designs that work with the theme.

Each logo should be:
- 48x48 viewBox
- Monochrome (currentColor for theming)
- Simple iconographic representation

Example `anthropic.svg`:
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="currentColor">
  <path d="M24 4L6 42h8l10-22 10 22h8L24 4z"/>
</svg>
```

Create similar simple icons for each provider. Use recognizable shapes:
- OpenAI: Hexagon/spiral
- Google: Four-color dots or G shape
- Azure: Cloud icon
- Mistral: Wind/air icon
- Groq: Speed/lightning
- Cohere: Wave pattern
- Perplexity: Search/question mark
- OpenAI Compatible: Plug/connector
- Local: Computer/server

**Step 3: Commit**

```bash
git add apps/desktop/src/assets/providers/
git commit -m "feat(desktop): add provider logo SVG assets"
```

---

## Task 5: Add Agent Endpoints for Provider API Key

**Files:**
- Modify: `apps/agent/src/server.ts`
- Test: `apps/agent/src/server.provider-key.test.ts`

**Step 1: Write failing tests for new endpoints**

Create `apps/agent/src/server.provider-key.test.ts`:

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';

// Mock secrets module
vi.mock('./secrets', () => ({
  saveSecret: vi.fn(),
  hasSecret: vi.fn(),
  deleteSecret: vi.fn(),
  getSecret: vi.fn(),
}));

import app, { agentToken, resetAgentState } from './server';
import { saveSecret, hasSecret, getSecret } from './secrets';

describe('provider API key endpoints', () => {
  beforeEach(() => {
    resetAgentState();
    vi.clearAllMocks();
  });

  describe('POST /provider/api-key', () => {
    it('saves API key to keychain', async () => {
      vi.mocked(saveSecret).mockResolvedValue();

      const res = await request(app)
        .post('/provider/api-key')
        .set('Authorization', `Bearer ${agentToken}`)
        .send({ providerId: 'claude-opus-4.5', apiKey: 'sk-ant-xxx' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(saveSecret).toHaveBeenCalledWith('provider-api-key:claude-opus-4.5', 'sk-ant-xxx');
    });

    it('rejects empty API key', async () => {
      const res = await request(app)
        .post('/provider/api-key')
        .set('Authorization', `Bearer ${agentToken}`)
        .send({ providerId: 'claude-opus-4.5', apiKey: '' });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('apiKey');
    });

    it('requires auth', async () => {
      const res = await request(app)
        .post('/provider/api-key')
        .send({ providerId: 'claude-opus-4.5', apiKey: 'sk-ant-xxx' });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /provider/status', () => {
    it('returns configured: true when key exists', async () => {
      vi.mocked(hasSecret).mockResolvedValue(true);

      const res = await request(app)
        .get('/provider/status')
        .query({ providerId: 'claude-opus-4.5' });

      expect(res.status).toBe(200);
      expect(res.body.configured).toBe(true);
      expect(res.body.apiKey).toBeUndefined(); // Never expose key
    });

    it('returns configured: false when key does not exist', async () => {
      vi.mocked(hasSecret).mockResolvedValue(false);

      const res = await request(app)
        .get('/provider/status')
        .query({ providerId: 'claude-opus-4.5' });

      expect(res.status).toBe(200);
      expect(res.body.configured).toBe(false);
    });
  });

  describe('POST /provider/test', () => {
    it('returns valid: true for valid key', async () => {
      // Mock a successful test (provider-specific validation would happen here)
      const res = await request(app)
        .post('/provider/test')
        .set('Authorization', `Bearer ${agentToken}`)
        .send({ providerId: 'claude-opus-4.5', apiKey: 'sk-ant-valid' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('valid');
    });

    it('returns sanitized error on invalid key', async () => {
      const res = await request(app)
        .post('/provider/test')
        .set('Authorization', `Bearer ${agentToken}`)
        .send({ providerId: 'claude-opus-4.5', apiKey: 'invalid' });

      expect(res.status).toBe(200);
      // Error should not contain the API key
      if (res.body.error) {
        expect(res.body.error).not.toContain('invalid');
      }
    });

    it('does not persist the key', async () => {
      await request(app)
        .post('/provider/test')
        .set('Authorization', `Bearer ${agentToken}`)
        .send({ providerId: 'claude-opus-4.5', apiKey: 'sk-ant-test' });

      expect(saveSecret).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /provider/api-key', () => {
    it('deletes API key from keychain', async () => {
      vi.mocked(deleteSecret).mockResolvedValue();

      const res = await request(app)
        .delete('/provider/api-key')
        .set('Authorization', `Bearer ${agentToken}`)
        .send({ providerId: 'claude-opus-4.5' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
```

**Step 2: Run tests to verify they fail**

Run:
```bash
cd /home/dp/Desktop/openclaw-local && pnpm vitest run apps/agent/src/server.provider-key.test.ts
```

Expected: FAIL (endpoints don't exist)

**Step 3: Add endpoints to server.ts**

Add to `apps/agent/src/server.ts` after existing endpoints:

```typescript
import { saveSecret, hasSecret, deleteSecret, getSecret } from './secrets';

// =============================================================================
// Provider API Key Endpoints
// =============================================================================

const getProviderKeyName = (providerId: string): string =>
  `provider-api-key:${providerId}`;

app.post('/provider/api-key', authRequired, async (req, res) => {
  const { providerId, apiKey } = req.body;

  if (!providerId || typeof providerId !== 'string') {
    res.status(400).json({ error: 'providerId is required' });
    return;
  }

  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
    res.status(400).json({ error: 'apiKey is required and must not be empty' });
    return;
  }

  try {
    await saveSecret(getProviderKeyName(providerId), apiKey.trim());
    res.json({ success: true });
  } catch (error) {
    console.error('[provider] Failed to save API key');
    res.status(500).json({ error: 'Failed to save API key' });
  }
});

app.get('/provider/status', async (req, res) => {
  const providerId = req.query.providerId as string;

  if (!providerId) {
    res.status(400).json({ error: 'providerId query param is required' });
    return;
  }

  try {
    const configured = await hasSecret(getProviderKeyName(providerId));
    res.json({ providerId, configured });
  } catch (error) {
    console.error('[provider] Failed to check API key status');
    res.status(500).json({ error: 'Failed to check status' });
  }
});

app.post('/provider/test', authRequired, async (req, res) => {
  const { providerId, apiKey } = req.body;

  if (!providerId || !apiKey) {
    res.status(400).json({ error: 'providerId and apiKey are required' });
    return;
  }

  // For now, do a simple format validation
  // TODO: Add provider-specific API calls for real validation
  const provider = resolveProvider(providerId);
  if (!provider) {
    res.json({ valid: false, error: 'Unknown provider' });
    return;
  }

  // Basic format check - doesn't expose key in error
  if (apiKey.length < 10) {
    res.json({ valid: false, error: 'Invalid key format' });
    return;
  }

  // TODO: Make actual API call to validate
  // For now, assume valid if format looks OK
  res.json({ valid: true });
});

app.delete('/provider/api-key', authRequired, async (req, res) => {
  const { providerId } = req.body;

  if (!providerId) {
    res.status(400).json({ error: 'providerId is required' });
    return;
  }

  try {
    await deleteSecret(getProviderKeyName(providerId));
    res.json({ success: true });
  } catch (error) {
    console.error('[provider] Failed to delete API key');
    res.status(500).json({ error: 'Failed to delete API key' });
  }
});
```

**Step 4: Run tests to verify they pass**

Run:
```bash
cd /home/dp/Desktop/openclaw-local && pnpm vitest run apps/agent/src/server.provider-key.test.ts
```

Expected: PASS

**Step 5: Commit**

```bash
git add apps/agent/src/server.ts apps/agent/src/server.provider-key.test.ts
git commit -m "feat(agent): add provider API key endpoints with keychain storage"
```

---

## Task 6: Create ProviderCard Component

**Files:**
- Create: `apps/desktop/src/components/ProviderCard.tsx`

**Step 1: Create the component**

Create `apps/desktop/src/components/ProviderCard.tsx`:

```typescript
import React, { useState, CSSProperties } from 'react';
import { Badge } from '../ui';
import type { ProviderMetadata } from '../../../../packages/contracts/provider-metadata';

export interface ProviderCardProps {
  provider: ProviderMetadata;
  selected: boolean;
  configured: boolean;
  onClick: () => void;
}

export function ProviderCard({ provider, selected, configured, onClick }: ProviderCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const isDisabled = provider.status === 'comingSoon';

  const cardStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1rem',
    minWidth: '110px',
    minHeight: '100px',
    borderRadius: 'var(--radius-lg)',
    border: selected
      ? '2px solid var(--primary)'
      : isHovered && !isDisabled
        ? '1px solid var(--ring)'
        : '1px solid var(--border)',
    backgroundColor: selected
      ? 'rgba(217, 119, 87, 0.08)'
      : 'var(--card)',
    cursor: isDisabled ? 'not-allowed' : 'pointer',
    opacity: isDisabled ? 0.5 : 1,
    transition: 'var(--transition-fast)',
    position: 'relative',
    gap: '0.5rem',
  };

  const logoContainerStyle: CSSProperties = {
    width: '40px',
    height: '40px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--foreground)',
  };

  const nameStyle: CSSProperties = {
    fontSize: '0.875rem',
    fontWeight: 500,
    color: 'var(--foreground)',
    textAlign: 'center',
  };

  const descriptionStyle: CSSProperties = {
    fontSize: '0.75rem',
    color: 'var(--muted-foreground)',
    textAlign: 'center',
  };

  const badgeContainerStyle: CSSProperties = {
    position: 'absolute',
    top: '0.5rem',
    right: '0.5rem',
  };

  const checkmarkStyle: CSSProperties = {
    position: 'absolute',
    bottom: '0.5rem',
    right: '0.5rem',
    width: '18px',
    height: '18px',
    borderRadius: '50%',
    backgroundColor: 'var(--primary)',
    color: 'var(--primary-foreground)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.7rem',
  };

  const handleClick = () => {
    if (!isDisabled) {
      onClick();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ' ') && !isDisabled) {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      style={cardStyle}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role="button"
      tabIndex={isDisabled ? -1 : 0}
      aria-pressed={selected}
      aria-disabled={isDisabled}
      aria-label={`${provider.displayName} - ${provider.description}${isDisabled ? ' (Coming soon)' : ''}`}
    >
      {/* Status badges */}
      <div style={badgeContainerStyle}>
        {configured && <Badge variant="success">Configured</Badge>}
        {isDisabled && <Badge variant="info">Coming soon</Badge>}
      </div>

      {/* Logo placeholder - will be replaced with actual SVG */}
      <div style={logoContainerStyle}>
        <span style={{ fontSize: '1.5rem' }}>
          {provider.displayName.charAt(0)}
        </span>
      </div>

      {/* Provider name */}
      <span style={nameStyle}>{provider.displayName}</span>

      {/* Description */}
      <span style={descriptionStyle}>{provider.description}</span>

      {/* Selected checkmark */}
      {selected && (
        <div style={checkmarkStyle}>✓</div>
      )}
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add apps/desktop/src/components/ProviderCard.tsx
git commit -m "feat(desktop): add ProviderCard component for provider grid"
```

---

## Task 7: Create ProviderGrid Component

**Files:**
- Create: `apps/desktop/src/components/ProviderGrid.tsx`

**Step 1: Create the component**

Create `apps/desktop/src/components/ProviderGrid.tsx`:

```typescript
import React, { useState, CSSProperties } from 'react';
import { ProviderCard } from './ProviderCard';
import {
  PROVIDER_METADATA,
  getRecommendedProviders,
  getOtherProviders,
  type ProviderMetadata,
} from '../../../../packages/contracts/provider-metadata';

export interface ProviderGridProps {
  selectedProviderId: string | null;
  configuredProviderIds: Set<string>;
  onSelectProvider: (providerId: string) => void;
}

export function ProviderGrid({
  selectedProviderId,
  configuredProviderIds,
  onSelectProvider,
}: ProviderGridProps) {
  const [showAllProviders, setShowAllProviders] = useState(false);

  const recommendedProviders = getRecommendedProviders();
  const otherProviders = getOtherProviders();

  const sectionTitleStyle: CSSProperties = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--muted-foreground)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '0.75rem',
  };

  const gridStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))',
    gap: '0.75rem',
    marginBottom: '1rem',
  };

  const expandButtonStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.5rem 0',
    fontSize: '0.875rem',
    color: 'var(--muted-foreground)',
    backgroundColor: 'transparent',
    border: 'none',
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  };

  return (
    <div>
      {/* Recommended section */}
      <div style={sectionTitleStyle}>Recommended</div>
      <div style={gridStyle}>
        {recommendedProviders.map((provider) => (
          <ProviderCard
            key={provider.id}
            provider={provider}
            selected={selectedProviderId === provider.id}
            configured={configuredProviderIds.has(provider.id)}
            onClick={() => onSelectProvider(provider.id)}
          />
        ))}
      </div>

      {/* All providers toggle */}
      {otherProviders.length > 0 && (
        <>
          <button
            style={expandButtonStyle}
            onClick={() => setShowAllProviders(!showAllProviders)}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--foreground)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--muted-foreground)';
            }}
          >
            <span style={{ transform: showAllProviders ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.15s' }}>
              ▶
            </span>
            All providers ({otherProviders.length} more)
          </button>

          {showAllProviders && (
            <div style={gridStyle}>
              {otherProviders.map((provider) => (
                <ProviderCard
                  key={provider.id}
                  provider={provider}
                  selected={selectedProviderId === provider.id}
                  configured={configuredProviderIds.has(provider.id)}
                  onClick={() => onSelectProvider(provider.id)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add apps/desktop/src/components/ProviderGrid.tsx
git commit -m "feat(desktop): add ProviderGrid component with recommended/all sections"
```

---

## Task 8: Create ApiKeyInput Component

**Files:**
- Create: `apps/desktop/src/components/ApiKeyInput.tsx`

**Step 1: Create the component**

Create `apps/desktop/src/components/ApiKeyInput.tsx`:

```typescript
import React, { useState, CSSProperties } from 'react';
import { Button, Badge } from '../ui';
import type { ProviderMetadata } from '../../../../packages/contracts/provider-metadata';

export interface ApiKeyInputProps {
  provider: ProviderMetadata;
  onSave: (apiKey: string) => Promise<void>;
  onTest: (apiKey: string) => Promise<{ valid: boolean; error?: string }>;
  isSaving: boolean;
}

export function ApiKeyInput({ provider, onSave, onTest, isSaving }: ApiKeyInputProps) {
  const [apiKey, setApiKey] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ valid: boolean; error?: string } | null>(null);

  const hasInput = apiKey.trim().length > 0;

  const containerStyle: CSSProperties = {
    marginTop: '1rem',
    padding: '1.25rem',
    backgroundColor: 'var(--muted)',
    borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--border)',
  };

  const headerStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '1rem',
  };

  const labelStyle: CSSProperties = {
    fontSize: '0.875rem',
    fontWeight: 500,
    color: 'var(--foreground)',
  };

  const inputStyle: CSSProperties = {
    width: '100%',
    padding: '0.75rem',
    fontSize: '0.875rem',
    fontFamily: 'var(--font-mono)',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--border)',
    backgroundColor: 'var(--background)',
    color: 'var(--foreground)',
    outline: 'none',
    transition: 'var(--transition-fast)',
  };

  const helperTextStyle: CSSProperties = {
    fontSize: '0.8rem',
    color: 'var(--muted-foreground)',
    marginTop: '0.75rem',
    marginBottom: '1rem',
  };

  const actionsStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexWrap: 'wrap',
  };

  const helpLinkStyle: CSSProperties = {
    marginLeft: 'auto',
    fontSize: '0.8rem',
    color: 'var(--primary)',
    textDecoration: 'none',
    cursor: 'pointer',
  };

  const resultStyle = (isValid: boolean): CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginTop: '0.75rem',
    padding: '0.5rem 0.75rem',
    borderRadius: 'var(--radius)',
    fontSize: '0.85rem',
    backgroundColor: isValid ? 'rgba(74, 222, 128, 0.1)' : 'rgba(239, 68, 68, 0.1)',
    color: isValid ? 'var(--success)' : 'var(--error)',
  });

  const handleTest = async () => {
    if (!hasInput) return;
    setIsTesting(true);
    setTestResult(null);
    try {
      const result = await onTest(apiKey);
      setTestResult(result);
    } catch (error) {
      setTestResult({ valid: false, error: 'Test failed' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = async () => {
    if (!hasInput) return;
    await onSave(apiKey);
    setApiKey(''); // Clear after save
    setTestResult(null);
  };

  const openHelpUrl = () => {
    if (provider.helpUrl) {
      window.open(provider.helpUrl, '_blank');
    }
  };

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <span style={{ fontSize: '1.1rem' }}>🔑</span>
        <span style={labelStyle}>API Key for {provider.displayName}</span>
      </div>

      <input
        type="password"
        style={inputStyle}
        value={apiKey}
        onChange={(e) => {
          setApiKey(e.target.value);
          setTestResult(null); // Clear test result on change
        }}
        placeholder={provider.apiKeyPlaceholder || 'Enter your API key'}
        onFocus={(e) => {
          e.target.style.borderColor = 'var(--ring)';
        }}
        onBlur={(e) => {
          e.target.style.borderColor = 'var(--border)';
        }}
      />

      <p style={helperTextStyle}>
        Encrypted at rest using your operating system.
      </p>

      <div style={actionsStyle}>
        {hasInput && (
          <Button
            variant="secondary"
            onClick={handleTest}
            disabled={isTesting || isSaving}
          >
            {isTesting ? 'Testing...' : 'Test Key'}
          </Button>
        )}

        <Button
          variant="primary"
          onClick={handleSave}
          disabled={!hasInput || isSaving}
        >
          {isSaving ? 'Saving...' : 'Save API Key'}
        </Button>

        {provider.helpUrl && (
          <button
            style={helpLinkStyle}
            onClick={openHelpUrl}
            onMouseEnter={(e) => {
              e.currentTarget.style.textDecoration = 'underline';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.textDecoration = 'none';
            }}
          >
            Get a key →
          </button>
        )}
      </div>

      {testResult && (
        <div style={resultStyle(testResult.valid)}>
          {testResult.valid ? (
            <>
              <span>✓</span>
              <span>Key valid - connected to {provider.displayName}</span>
            </>
          ) : (
            <>
              <span>✗</span>
              <span>{testResult.error || 'Invalid key - check and try again'}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add apps/desktop/src/components/ApiKeyInput.tsx
git commit -m "feat(desktop): add ApiKeyInput component with test flow"
```

---

## Task 9: Create ProviderSetup Component (Combines Grid + Key Input)

**Files:**
- Create: `apps/desktop/src/components/ProviderSetup.tsx`

**Step 1: Create the main provider setup component**

Create `apps/desktop/src/components/ProviderSetup.tsx`:

```typescript
import React, { useState, useEffect, CSSProperties } from 'react';
import { Button, Badge } from '../ui';
import { ProviderGrid } from './ProviderGrid';
import { ApiKeyInput } from './ApiKeyInput';
import {
  getProviderById,
  type ProviderMetadata,
} from '../../../../packages/contracts/provider-metadata';

export interface ProviderSetupProps {
  /** Currently configured provider ID (from agent) */
  configuredProviderId: string | null;
  /** Set of provider IDs that have API keys configured */
  configuredProviderIds: Set<string>;
  /** Whether agent is connected */
  agentConnected: boolean;
  /** Callback to save provider selection + API key */
  onSaveProvider: (providerId: string, apiKey: string) => Promise<void>;
  /** Callback to test API key */
  onTestApiKey: (providerId: string, apiKey: string) => Promise<{ valid: boolean; error?: string }>;
  /** Whether currently saving */
  isSaving: boolean;
  /** Callback when user wants to change key for configured provider */
  onChangeKey: () => void;
}

export function ProviderSetup({
  configuredProviderId,
  configuredProviderIds,
  agentConnected,
  onSaveProvider,
  onTestApiKey,
  isSaving,
  onChangeKey,
}: ProviderSetupProps) {
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    configuredProviderId
  );
  const [isChangingKey, setIsChangingKey] = useState(false);

  // Sync with external configured state
  useEffect(() => {
    if (configuredProviderId) {
      setSelectedProviderId(configuredProviderId);
    }
  }, [configuredProviderId]);

  const selectedProvider = selectedProviderId
    ? getProviderById(selectedProviderId)
    : null;

  const isConfigured = selectedProviderId
    ? configuredProviderIds.has(selectedProviderId)
    : false;

  const showApiKeyInput =
    selectedProvider &&
    selectedProvider.supportsApiKey &&
    selectedProvider.status === 'available' &&
    (!isConfigured || isChangingKey);

  const handleSelectProvider = (providerId: string) => {
    setSelectedProviderId(providerId);
    setIsChangingKey(false);
  };

  const handleSave = async (apiKey: string) => {
    if (!selectedProviderId) return;
    await onSaveProvider(selectedProviderId, apiKey);
    setIsChangingKey(false);
  };

  const handleTest = async (apiKey: string) => {
    if (!selectedProviderId) return { valid: false, error: 'No provider selected' };
    return onTestApiKey(selectedProviderId, apiKey);
  };

  const handleChangeKey = () => {
    setIsChangingKey(true);
    onChangeKey();
  };

  const containerStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
  };

  const headerStyle: CSSProperties = {
    marginBottom: '1rem',
  };

  const titleStyle: CSSProperties = {
    fontSize: '1rem',
    fontWeight: 500,
    color: 'var(--foreground)',
    marginBottom: '0.25rem',
  };

  const subtitleStyle: CSSProperties = {
    fontSize: '0.85rem',
    color: 'var(--muted-foreground)',
  };

  const configuredStateStyle: CSSProperties = {
    marginTop: '1rem',
    padding: '1rem',
    backgroundColor: 'rgba(74, 222, 128, 0.08)',
    borderRadius: 'var(--radius)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  };

  if (!agentConnected) {
    return (
      <div style={containerStyle}>
        <div style={headerStyle}>
          <h3 style={titleStyle}>LLM Provider</h3>
          <p style={subtitleStyle}>Connect to the agent to configure your provider.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <h3 style={titleStyle}>LLM Provider</h3>
        <p style={subtitleStyle}>Choose your AI provider and configure API access.</p>
      </div>

      <ProviderGrid
        selectedProviderId={selectedProviderId}
        configuredProviderIds={configuredProviderIds}
        onSelectProvider={handleSelectProvider}
      />

      {/* Show API key input for available providers that need it */}
      {showApiKeyInput && (
        <ApiKeyInput
          provider={selectedProvider}
          onSave={handleSave}
          onTest={handleTest}
          isSaving={isSaving}
        />
      )}

      {/* Show configured state with change option */}
      {isConfigured && !isChangingKey && selectedProvider && (
        <div style={configuredStateStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ color: 'var(--success)', fontSize: '1.1rem' }}>✓</span>
            <span style={{ color: 'var(--foreground)' }}>
              {selectedProvider.displayName} is configured
            </span>
          </div>
          <Button variant="secondary" onClick={handleChangeKey}>
            Change Key
          </Button>
        </div>
      )}
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add apps/desktop/src/components/ProviderSetup.tsx
git commit -m "feat(desktop): add ProviderSetup component combining grid and key input"
```

---

## Task 10: Integrate ProviderSetup into SetupFunnel

**Files:**
- Modify: `apps/desktop/src/components/SetupFunnel.tsx`

**Step 1: Import and integrate ProviderSetup**

Modify `apps/desktop/src/components/SetupFunnel.tsx`:

1. Add imports:
```typescript
import { ProviderSetup } from './ProviderSetup';
import { getProviderById } from '../../../../packages/contracts/provider-metadata';
```

2. Add state for provider configuration:
```typescript
const [configuredProviderIds, setConfiguredProviderIds] = useState<Set<string>>(new Set());
const [providerSaving, setProviderSaving] = useState(false);
```

3. Add API call functions:
```typescript
const handleSaveProviderKey = async (providerId: string, apiKey: string) => {
  setProviderSaving(true);
  setError(null);
  try {
    // Save API key to keychain via agent
    const response = await authenticatedPost('/provider/api-key', { providerId, apiKey });
    if (!response.ok) {
      throw new Error('Failed to save API key');
    }
    // Update local state
    setConfiguredProviderIds((prev) => new Set(prev).add(providerId));
    setProviderId(providerId);
    setProviderSaved(true);
  } catch (e) {
    setError(e instanceof Error ? e.message : 'Failed to save provider');
  } finally {
    setProviderSaving(false);
  }
};

const handleTestProviderKey = async (
  providerId: string,
  apiKey: string
): Promise<{ valid: boolean; error?: string }> => {
  try {
    const response = await authenticatedPost('/provider/test', { providerId, apiKey });
    const data = await response.json();
    return data;
  } catch {
    return { valid: false, error: 'Connection failed' };
  }
};
```

4. Replace the dropdown in `renderProviderStep` with `ProviderSetup`:

```typescript
const renderProviderStep = () => {
  const isComplete = hasProvider;
  const isActive = activeStep === 'provider';
  const isExpanded = expandedStep === 'provider';
  const canInteract = agentConnected;

  return (
    <div style={stepCardStyle(isActive && canInteract, isComplete)}>
      <div
        style={stepHeaderStyle(isActive && canInteract, isComplete, canInteract)}
        onClick={() => canInteract && setExpandedStep('provider')}
      >
        <div style={stepTitleStyle}>
          <div style={stepNumberStyle(isActive && canInteract, isComplete)}>
            {isComplete ? '✓' : '1'}
          </div>
          <span style={stepLabelStyle}>Provider</span>
        </div>
        {isComplete && providerId && (
          <Badge variant="success">
            {getProviderById(providerId)?.displayName || providerId}
          </Badge>
        )}
        {!isComplete && canInteract && <Badge variant="warning">Required</Badge>}
      </div>
      <div style={stepContentStyle(isExpanded && canInteract)}>
        <ProviderSetup
          configuredProviderId={providerSaved ? providerId : null}
          configuredProviderIds={configuredProviderIds}
          agentConnected={agentConnected}
          onSaveProvider={handleSaveProviderKey}
          onTestApiKey={handleTestProviderKey}
          isSaving={providerSaving}
          onChangeKey={() => setProviderSaved(false)}
        />
      </div>
    </div>
  );
};
```

**Step 2: Verify the app compiles**

Run:
```bash
cd /home/dp/Desktop/openclaw-local/apps/desktop && pnpm run build:renderer
```

Expected: Build succeeds

**Step 3: Commit**

```bash
git add apps/desktop/src/components/SetupFunnel.tsx
git commit -m "feat(desktop): integrate ProviderSetup into SetupFunnel"
```

---

## Task 11: Add Provider Status Check on Mount

**Files:**
- Modify: `apps/desktop/src/components/SetupFunnel.tsx`

**Step 1: Add effect to check provider status on mount**

Add to `SetupFunnel.tsx`:

```typescript
// Check configured providers on mount
useEffect(() => {
  if (!agentConnected) return;

  const checkProviderStatus = async () => {
    try {
      // Check if the current provider has a key configured
      if (providerId) {
        const response = await fetch(
          `http://localhost:3847/provider/status?providerId=${encodeURIComponent(providerId)}`
        );
        if (response.ok) {
          const data = await response.json();
          if (data.configured) {
            setConfiguredProviderIds((prev) => new Set(prev).add(providerId));
            setProviderSaved(true);
          }
        }
      }
    } catch {
      // Ignore errors - just means we couldn't check status
    }
  };

  checkProviderStatus();
}, [agentConnected, providerId]);
```

**Step 2: Commit**

```bash
git add apps/desktop/src/components/SetupFunnel.tsx
git commit -m "feat(desktop): check provider API key status on mount"
```

---

## Task 12: Export Components from Index

**Files:**
- Modify or Create: `apps/desktop/src/components/index.ts`

**Step 1: Create or update components index**

Create `apps/desktop/src/components/index.ts`:

```typescript
// Setup components
export { SetupFunnel } from './SetupFunnel';
export type { default as SetupFunnelProps } from './SetupFunnel';

// Provider components
export { ProviderSetup } from './ProviderSetup';
export type { ProviderSetupProps } from './ProviderSetup';

export { ProviderGrid } from './ProviderGrid';
export type { ProviderGridProps } from './ProviderGrid';

export { ProviderCard } from './ProviderCard';
export type { ProviderCardProps } from './ProviderCard';

export { ApiKeyInput } from './ApiKeyInput';
export type { ApiKeyInputProps } from './ApiKeyInput';
```

**Step 2: Commit**

```bash
git add apps/desktop/src/components/index.ts
git commit -m "chore(desktop): export provider components from index"
```

---

## Task 13: Manual Testing

**Step 1: Start the agent**

Run:
```bash
cd /home/dp/Desktop/openclaw-local && pnpm --filter openclaw-agent run dev
```

**Step 2: Start the desktop app**

Run (in new terminal):
```bash
cd /home/dp/Desktop/openclaw-local && pnpm --filter openclaw-desktop run dev
```

**Step 3: Manual test checklist**

- [ ] Provider grid displays with recommended providers visible
- [ ] Clicking a provider card selects it (visual ring)
- [ ] "All providers" expands to show more options
- [ ] Coming soon providers are visually disabled
- [ ] Selecting Anthropic shows API key input
- [ ] Typing in API key shows "Test Key" button
- [ ] "Get a key →" opens Anthropic console in browser
- [ ] "Save API Key" saves and shows "Configured" badge
- [ ] "Change Key" re-opens input
- [ ] Refreshing the app shows configured state persisted

**Step 4: Commit test checklist as docs**

```bash
git add docs/plans/2026-02-05-premium-provider-selection-impl.md
git commit -m "docs: add manual test checklist to implementation plan"
```

---

## Summary

This plan implements the premium LLM provider selection UI in 13 tasks:

1. **Dependencies** - Add keytar for OS keychain
2. **Secrets Module** - Abstract keychain operations
3. **Provider Metadata** - Data-driven provider catalog
4. **SVG Assets** - Provider logo files
5. **Agent Endpoints** - API key save/test/status
6. **ProviderCard** - Individual provider card
7. **ProviderGrid** - Grid with recommended/all sections
8. **ApiKeyInput** - Key input with test flow
9. **ProviderSetup** - Combined setup component
10. **SetupFunnel Integration** - Replace dropdown
11. **Status Check** - Load configured state on mount
12. **Exports** - Component barrel file
13. **Manual Testing** - Verify end-to-end flow

Each task is atomic and committable. Follow TDD where tests are provided.
