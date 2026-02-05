# Premium LLM Provider Selection UI Design

**Date:** 2026-02-05
**Status:** Ready for implementation

## Overview

Transform the "LLM Provider & API Key" setup step into a premium, logo-based provider selection experience that scales to many providers while maintaining security and trust.

## Goals

- Visually showcase providers via recognizable logos
- Build user trust through professional branding
- Scale cleanly as providers are added
- Make selection and configuration obvious and fast
- Handle API keys securely using OS-managed storage

## Non-Negotiables

- Do NOT expose API keys after save
- Do NOT log secrets
- Do NOT store secrets in renderer/localStorage
- Persist secrets via OS keychain only
- No new runtime semantics
- Keep behavior deterministic and testable

---

## Data Model

### Provider Metadata

```typescript
// packages/contracts/provider-metadata.ts

interface ProviderMetadata {
  id: string;
  displayName: string;
  description: string;           // "Claude models", "OpenAI GPT"
  logoPath: string;              // "/assets/providers/anthropic.svg"
  status: 'available' | 'comingSoon';
  supportsApiKey: boolean;
  apiKeyPlaceholder?: string;    // "sk-ant-..."
  helpUrl?: string;              // Direct link to API key page
  recommended?: boolean;         // Show in top section
}
```

### Provider Catalog

| ID | Display Name | Description | Status | Help URL |
|----|--------------|-------------|--------|----------|
| `claude-opus-4.5` | Anthropic | Claude models | available | console.anthropic.com/settings/keys |
| `openai` | OpenAI | GPT models | comingSoon | platform.openai.com/api-keys |
| `google-gemini` | Google | Gemini models | comingSoon | aistudio.google.com/app/apikey |
| `azure-openai` | Azure OpenAI | Enterprise GPT | comingSoon | portal.azure.com/...OpenAI |
| `mistral` | Mistral | Mistral models | comingSoon | console.mistral.ai/api-keys |
| `groq` | Groq | Fast inference | comingSoon | console.groq.com/keys |
| `cohere` | Cohere | Cohere models | comingSoon | dashboard.cohere.com/api-keys |
| `perplexity` | Perplexity | Perplexity models | comingSoon | perplexity.ai/settings/api |
| `openai-compatible` | OpenAI Compatible | Custom endpoint | comingSoon | — |
| `local` | Local / Ollama | Local models | comingSoon | — |

Adding a new provider requires only:
1. Add entry to metadata array
2. Add SVG logo to assets folder

---

## UI Design

### Layout

```
┌─────────────────────────────────────────────────────────┐
│  LLM Provider                                           │
│  Choose your AI provider                                │
│                                                         │
│  ┌─ Recommended ────────────────────────────────────┐   │
│  │ ┌──────────┐ ┌──────────┐ ┌──────────┐          │   │
│  │ │  [logo]  │ │  [logo]  │ │  [logo]  │          │   │
│  │ │ Anthropic│ │  OpenAI  │ │  Google  │          │   │
│  │ │  Claude  │ │   GPT    │ │  Gemini  │          │   │
│  │ │    ✓     │ │ Coming   │ │ Coming   │          │   │
│  │ └──────────┘ └──────────┘ └──────────┘          │   │
│  └──────────────────────────────────────────────────┘   │
│                                                         │
│  ▼ All providers (7 more)                               │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │  🔑 API Key for Anthropic                       │   │
│  │  ┌─────────────────────────────────────────────┐   │
│  │  │ sk-ant-•••••••••••••••••••••••••••••••••••  │   │
│  │  └─────────────────────────────────────────────┘   │
│  │  Encrypted at rest using your operating system.    │
│  │                                                     │
│  │  [Test Key]  [Save API Key]    Get a key →         │
│  └─────────────────────────────────────────────────────┘
└─────────────────────────────────────────────────────────┘
```

### Card States

| State | Visual Treatment |
|-------|------------------|
| Default | `var(--border)` border, neutral background |
| Hover | Subtle background shift, pointer cursor |
| Selected | `var(--primary)` ring (2px), light primary tint, checkmark |
| Configured | Green "Configured" badge |
| Coming Soon | 50% opacity, "Coming soon" badge, non-interactive |

### Grid Layout

- 3-4 cards per row (responsive)
- 12px gap between cards
- Cards ~120px wide
- Keyboard navigable (arrow keys, Enter to select)

### API Key Input

- Appears inline below grid when provider selected
- Masked input (`type="password"`)
- Provider-specific placeholder text
- "Test Key" button appears only when input has content
- "Get a key →" links to provider's API key page (opens in browser)
- Trust copy: "Encrypted at rest using your operating system."

### Configured State

After save:
- Input disappears
- Card shows "Configured" badge (green)
- "Change key" action available (re-opens input without exposing existing key)

---

## Component Structure

```
ProviderSetupCard (main container)
├── ProviderGrid
│   ├── ProviderCard (repeated, keyboard navigable)
│   └── "All providers" expandable section
├── ApiKeyInput (shown when provider selected)
│   ├── Masked input field
│   ├── Test button (shown when input has content)
│   ├── Save button (always available)
│   └── Help link (provider-specific)
└── ConfiguredStatus (shown after save)
    ├── "Configured" badge on card
    └── "Change key" action
```

### State

```typescript
const [selectedProviderId, setSelectedProviderId] = useState<string | null>(null);
const [apiKey, setApiKey] = useState('');
const [isConfigured, setIsConfigured] = useState(false);
const [showAllProviders, setShowAllProviders] = useState(false);
const [isSaving, setIsSaving] = useState(false);
const [isTesting, setIsTesting] = useState(false);
const [testResult, setTestResult] = useState<{ valid: boolean; error?: string } | null>(null);
const [isChangingKey, setIsChangingKey] = useState(false);
```

---

## Security Architecture

### Secret Storage

**Approach:** OS-managed secure storage (Keychain / DPAPI / Secret Service)

**File separation:**
```
/runtime-dir/
├── agent-config.json      # Non-secret config, safe to log/diff
│   {
│     provider: { id: 'claude-opus-4.5', configured: true, updatedAt: '...', source: 'user' },
│     channel: { id: 'telegram', configured: true, updatedAt: '...', source: 'user' },
│     security: { mode: 'RAW_RESTRICTED', configured: true },
│     allowedPaths: [...]
│   }
│
└── (OS Keychain)          # Secrets stored via keytar
    service: 'openclaw'
    account: 'provider-api-key'
    password: <encrypted by OS>
```

### Agent Behaviors

- Secrets stored via `keytar` library (Keychain/DPAPI/Secret Service)
- Secrets never included in log output, error messages, or API responses
- `GET /config` returns `configured: boolean` only, never the key
- Test failures return generic errors: "Invalid key", "Connection failed"

### Renderer Behaviors

- Never stores `hasKey` or config state in localStorage
- Config state derived fresh from agent on mount
- No console logging of config responses

### Test Endpoint

```typescript
// POST /provider/test
// Request: { providerId, apiKey }
// Response: { valid: boolean, error?: string }

// Error messages are sanitized:
// ✗ "Invalid API key: sk-ant-xxx..."
// ✗ "Anthropic returned: {detailed_error_body}"
// ✓ "Invalid key"
// ✓ "Connection failed"
// ✓ "Provider unavailable"
```

### Config Response Shape

```typescript
// GET /config
{
  provider: { id: 'claude-opus-4.5', configured: true, updatedAt: '2026-02-05T...', source: 'user' },
  channel: { id: 'telegram', configured: true, updatedAt: '2026-02-05T...', source: 'user' },
  security: { mode: 'RAW_RESTRICTED', configured: true },
  allowedPaths: ['/home/user/projects']
}
```

---

## Security Conclusion

**There is no way to make locally stored API keys "malware-proof" on an end-user machine.**

Industry standard is layered mitigation, not absolute prevention.

### Correct Approach

1. Store secrets using OS-managed secure storage (Keychain / DPAPI / Secret Service)
2. Never return secrets to the UI after write
3. Never log secrets; minimize in-memory lifetime
4. Use encrypted files with strict permissions only as a fallback

### Product Language

- Be explicit and honest: "Encrypted at rest using your operating system."
- Do NOT claim malware resistance or absolute security

This aligns OpenClaw with how Docker Desktop, GitHub Desktop, AWS CLI, and other professional tools handle secrets.

---

## Implementation Files

### New Files

```
packages/contracts/provider-metadata.ts    # Provider definitions
apps/desktop/src/assets/providers/*.svg    # Provider logos
apps/desktop/src/components/ProviderGrid.tsx
apps/desktop/src/components/ProviderCard.tsx
apps/desktop/src/components/ApiKeyInput.tsx
apps/agent/src/secrets.ts                  # OS keychain abstraction via keytar
```

### Modified Files

```
apps/agent/src/server.ts                   # Add /provider/test endpoint, use secrets.ts
apps/desktop/src/components/SetupFunnel.tsx  # Replace dropdown with ProviderSetupCard
packages/contracts/agent.ts                # Update config response shape
```

### Dependencies

- `keytar` - Cross-platform OS keychain access (used by VS Code, GitHub Desktop)

---

## Acceptance Criteria

- [ ] Provider selection is a visual logo grid, not a dropdown
- [ ] Recommended providers shown prominently, others in expandable section
- [ ] Cards are keyboard accessible (arrow keys, Enter)
- [ ] Selected card shows accent ring and checkmark
- [ ] API key input appears inline after provider selection
- [ ] "Test Key" button only appears when input has content
- [ ] "Get a key →" opens provider's API key page directly
- [ ] After save, card shows "Configured" badge
- [ ] "Change key" allows updating without exposing existing key
- [ ] Secrets stored in OS keychain via keytar
- [ ] API keys never returned to renderer after save
- [ ] Adding a new provider requires only metadata entry + logo SVG
