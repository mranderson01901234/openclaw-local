/**
 * Tests for secrets module - OS keychain storage.
 * Task 2: Secure API key storage using keytar.
 *
 * Tests that:
 * 1. saveSecret stores value in keychain
 * 2. hasSecret returns true/false based on existence
 * 3. deleteSecret removes value from keychain
 * 4. getSecret retrieves the actual value (internal use)
 */

// Minimal test harness (same pattern as auth.test.ts)
let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    passed++;
    console.log(`  ✓ ${message}`);
  } else {
    failed++;
    console.error(`  ✗ ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual === expected) {
    passed++;
    console.log(`  ✓ ${message}`);
  } else {
    failed++;
    console.error(`  ✗ ${message} (expected: ${expected}, got: ${actual})`);
  }
}

function describe(name: string, fn: () => void | Promise<void>) {
  console.log(`\n${name}`);
  return fn();
}

// =============================================================================
// Mock keytar for unit tests
// =============================================================================

// In-memory mock storage
const mockKeychain: Record<string, string> = {};

// Replace keytar module with mock
const mockKeytar = {
  setPassword: async (service: string, account: string, password: string): Promise<void> => {
    mockKeychain[`${service}:${account}`] = password;
  },
  getPassword: async (service: string, account: string): Promise<string | null> => {
    return mockKeychain[`${service}:${account}`] ?? null;
  },
  deletePassword: async (service: string, account: string): Promise<boolean> => {
    const key = `${service}:${account}`;
    if (key in mockKeychain) {
      delete mockKeychain[key];
      return true;
    }
    return false;
  },
};

// Inject mock before importing secrets module
// We need to use require.cache manipulation for this
import path from 'path';
const keytarPath = require.resolve('keytar');
require.cache[keytarPath] = {
  id: keytarPath,
  filename: keytarPath,
  loaded: true,
  exports: mockKeytar,
  children: [],
  paths: [],
  path: path.dirname(keytarPath),
  parent: null,
  isPreloading: false,
  require: require,
};

// Now import secrets module (it will use our mock)
import { saveSecret, hasSecret, deleteSecret, getSecret, SERVICE_NAME } from './secrets';

// =============================================================================
// Helper to clear mock storage
// =============================================================================

function clearMockKeychain() {
  Object.keys(mockKeychain).forEach(key => delete mockKeychain[key]);
}

// =============================================================================
// Run all tests sequentially
// =============================================================================

async function runTests() {
  // SERVICE_NAME tests
  await describe('SERVICE_NAME - is set to openclaw', () => {
    assertEqual(SERVICE_NAME, 'openclaw', 'SERVICE_NAME should be "openclaw"');
  });

  // saveSecret tests
  await describe('saveSecret - stores secret in keychain', async () => {
    clearMockKeychain();

    await saveSecret('provider-api-key', 'sk-ant-xxx');

    const storedValue = mockKeychain[`${SERVICE_NAME}:provider-api-key`];
    assertEqual(storedValue, 'sk-ant-xxx', 'secret should be stored in keychain');
  });

  await describe('saveSecret - overwrites existing secret', async () => {
    clearMockKeychain();
    mockKeychain[`${SERVICE_NAME}:provider-api-key`] = 'old-value';

    await saveSecret('provider-api-key', 'new-value');

    const storedValue = mockKeychain[`${SERVICE_NAME}:provider-api-key`];
    assertEqual(storedValue, 'new-value', 'secret should be overwritten');
  });

  // hasSecret tests
  await describe('hasSecret - returns true when secret exists', async () => {
    clearMockKeychain();
    mockKeychain[`${SERVICE_NAME}:provider-api-key`] = 'sk-ant-xxx';

    const result = await hasSecret('provider-api-key');

    assertEqual(result, true, 'should return true when secret exists');
  });

  await describe('hasSecret - returns false when secret does not exist', async () => {
    clearMockKeychain();

    const result = await hasSecret('nonexistent-key');

    assertEqual(result, false, 'should return false when secret does not exist');
  });

  // deleteSecret tests
  await describe('deleteSecret - removes secret from keychain', async () => {
    clearMockKeychain();
    mockKeychain[`${SERVICE_NAME}:provider-api-key`] = 'sk-ant-xxx';

    await deleteSecret('provider-api-key');

    const storedValue = mockKeychain[`${SERVICE_NAME}:provider-api-key`];
    assertEqual(storedValue, undefined, 'secret should be removed from keychain');
  });

  await describe('deleteSecret - does not throw when secret does not exist', async () => {
    clearMockKeychain();

    let didThrow = false;
    try {
      await deleteSecret('nonexistent-key');
    } catch {
      didThrow = true;
    }

    assert(!didThrow, 'should not throw when deleting nonexistent secret');
  });

  // getSecret tests
  await describe('getSecret - retrieves secret value', async () => {
    clearMockKeychain();
    mockKeychain[`${SERVICE_NAME}:provider-api-key`] = 'sk-ant-xxx';

    const result = await getSecret('provider-api-key');

    assertEqual(result, 'sk-ant-xxx', 'should retrieve the secret value');
  });

  await describe('getSecret - returns null when secret does not exist', async () => {
    clearMockKeychain();

    const result = await getSecret('nonexistent-key');

    assertEqual(result, null, 'should return null when secret does not exist');
  });
}

// =============================================================================
// Report results
// =============================================================================

async function main() {
  await runTests();

  console.log(`\n---`);
  console.log(`Tests: ${passed} passed, ${failed} failed`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Test runner error:', error);
  process.exit(1);
});
