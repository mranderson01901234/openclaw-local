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
