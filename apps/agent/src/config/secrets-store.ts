/**
 * Secrets Store
 *
 * Write-only secret storage for provider API keys and channel credentials.
 * The key invariant: getConfiguredStatus() NEVER returns actual secrets,
 * only boolean flags and test metadata.
 *
 * loadSecrets() is the ONLY function that returns actual secret values,
 * and should only be used internally by the agent for making API calls.
 *
 * Storage: .openclaw-runtime/secrets.json
 */

import fs from 'fs';
import path from 'path';
import { RUNTIME_DIR } from '../../../../packages/runtime/constants';

// =============================================================================
// Constants
// =============================================================================

const SECRETS_FILE = 'secrets.json';

// =============================================================================
// Types
// =============================================================================

export type ProviderSecrets = {
  providerId: string;
  config: Record<string, unknown>;
  lastTestAt?: string;
  lastTestError?: 'AUTH' | 'NETWORK' | 'INVALID' | 'UNKNOWN' | null;
};

export type ChannelSecrets = {
  channelId: string;
  config: Record<string, unknown>;
  lastTestAt?: string;
  lastTestError?: 'AUTH' | 'NETWORK' | 'INVALID' | 'UNKNOWN' | null;
};

export type SecretsFile = {
  version: 1;
  provider?: ProviderSecrets;
  channel?: ChannelSecrets;
};

export type ConfiguredStatus = {
  provider: {
    configured: boolean;
    providerId?: string;
    lastTestAt?: string;
    lastTestError?: 'AUTH' | 'NETWORK' | 'INVALID' | 'UNKNOWN' | null;
  };
  channel: {
    configured: boolean;
    channelId?: string;
    lastTestAt?: string;
    lastTestError?: 'AUTH' | 'NETWORK' | 'INVALID' | 'UNKNOWN' | null;
  };
};

// =============================================================================
// Helpers
// =============================================================================

/**
 * Get the path to the secrets file.
 * Respects OPENCLAW_RUNTIME_DIR env var for testing.
 */
function getSecretsPath(): string {
  const dir = process.env.OPENCLAW_RUNTIME_DIR || RUNTIME_DIR;
  return path.join(dir, SECRETS_FILE);
}

/**
 * Ensure the runtime directory exists.
 */
function ensureDir(): void {
  const dir = process.env.OPENCLAW_RUNTIME_DIR || RUNTIME_DIR;
  fs.mkdirSync(dir, { recursive: true });
}

/**
 * Atomic file write using temp file + rename pattern.
 * Ensures the target file is never in a partially-written state.
 * Sets restrictive permissions (mode 0o600) for secret data.
 */
function atomicWrite(filePath: string, content: string): void {
  const tempPath = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(tempPath, content, { mode: 0o600 });
  fs.renameSync(tempPath, filePath);
}

// =============================================================================
// Public API
// =============================================================================

/**
 * Load secrets from disk.
 *
 * WARNING: This function returns actual secret values.
 * Only use for internal agent operations (making API calls).
 * NEVER expose the result of this function to the client.
 *
 * @returns SecretsFile with full secret data
 */
export function loadSecrets(): SecretsFile {
  try {
    const raw = fs.readFileSync(getSecretsPath(), 'utf-8');
    return JSON.parse(raw) as SecretsFile;
  } catch {
    return { version: 1 };
  }
}

/**
 * Save provider secret (API key).
 * Preserves any existing channel secrets.
 *
 * @param providerId - Identifier for the provider (e.g., 'claude-opus-4.5')
 * @param config - Provider configuration including API key
 */
export function saveProviderSecret(providerId: string, config: Record<string, unknown>): void {
  ensureDir();
  const secrets = loadSecrets();
  secrets.provider = {
    providerId,
    config,
    lastTestAt: secrets.provider?.lastTestAt,
    lastTestError: secrets.provider?.lastTestError,
  };
  atomicWrite(getSecretsPath(), JSON.stringify(secrets, null, 2));
}

/**
 * Save channel secret (bot token, chat ID, etc.).
 * Preserves any existing provider secrets.
 *
 * @param channelId - Identifier for the channel (e.g., 'telegram')
 * @param config - Channel configuration including credentials
 */
export function saveChannelSecret(channelId: string, config: Record<string, unknown>): void {
  ensureDir();
  const secrets = loadSecrets();
  secrets.channel = {
    channelId,
    config,
    lastTestAt: secrets.channel?.lastTestAt,
    lastTestError: secrets.channel?.lastTestError,
  };
  atomicWrite(getSecretsPath(), JSON.stringify(secrets, null, 2));
}

/**
 * Update the provider test result metadata.
 * Called after testing the provider API key.
 *
 * @param lastTestAt - ISO timestamp of the test
 * @param lastTestError - Error type if test failed, null if successful
 */
export function updateProviderTestResult(
  lastTestAt: string,
  lastTestError: 'AUTH' | 'NETWORK' | 'INVALID' | 'UNKNOWN' | null
): void {
  const secrets = loadSecrets();
  if (secrets.provider) {
    secrets.provider.lastTestAt = lastTestAt;
    secrets.provider.lastTestError = lastTestError;
    atomicWrite(getSecretsPath(), JSON.stringify(secrets, null, 2));
  }
}

/**
 * Update the channel test result metadata.
 * Called after testing the channel credentials.
 *
 * @param lastTestAt - ISO timestamp of the test
 * @param lastTestError - Error type if test failed, null if successful
 */
export function updateChannelTestResult(
  lastTestAt: string,
  lastTestError: 'AUTH' | 'NETWORK' | 'INVALID' | 'UNKNOWN' | null
): void {
  const secrets = loadSecrets();
  if (secrets.channel) {
    secrets.channel.lastTestAt = lastTestAt;
    secrets.channel.lastTestError = lastTestError;
    atomicWrite(getSecretsPath(), JSON.stringify(secrets, null, 2));
  }
}

/**
 * Get the configured status without exposing secrets.
 *
 * INVARIANT: This function NEVER returns actual secret values.
 * Only returns boolean flags and test metadata.
 *
 * @returns ConfiguredStatus with provider and channel configuration status
 */
export function getConfiguredStatus(): ConfiguredStatus {
  const secrets = loadSecrets();
  return {
    provider: {
      configured: Boolean(secrets.provider?.providerId && secrets.provider?.config),
      providerId: secrets.provider?.providerId,
      lastTestAt: secrets.provider?.lastTestAt,
      lastTestError: secrets.provider?.lastTestError,
    },
    channel: {
      configured: Boolean(secrets.channel?.channelId && secrets.channel?.config),
      channelId: secrets.channel?.channelId,
      lastTestAt: secrets.channel?.lastTestAt,
      lastTestError: secrets.channel?.lastTestError,
    },
  };
}

/**
 * Clear all stored secrets.
 * Removes the secrets file from disk.
 */
export function clearSecrets(): void {
  try {
    fs.unlinkSync(getSecretsPath());
  } catch {
    // File may not exist, ignore
  }
}
