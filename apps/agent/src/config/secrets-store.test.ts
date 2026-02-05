/**
 * Tests for secrets-store module - file-based secret storage.
 * Task 1: Write-only secret storage with metadata exposure.
 *
 * Tests that:
 * 1. saveProviderSecret stores provider API key without returning it
 * 2. saveChannelSecret stores channel secrets without returning them
 * 3. getConfiguredStatus returns only boolean flags and metadata (never actual secrets)
 * 4. loadSecrets returns full secrets for internal agent use only
 * 5. clearSecrets removes all stored secrets
 */

import fs from 'fs';
import path from 'path';
import os from 'os';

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
// Test setup
// =============================================================================

let testDir: string;
let originalEnv: string | undefined;

function beforeEach() {
  testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'secrets-test-'));
  originalEnv = process.env.OPENCLAW_RUNTIME_DIR;
  process.env.OPENCLAW_RUNTIME_DIR = testDir;
}

function afterEach() {
  if (originalEnv !== undefined) {
    process.env.OPENCLAW_RUNTIME_DIR = originalEnv;
  } else {
    delete process.env.OPENCLAW_RUNTIME_DIR;
  }
  fs.rmSync(testDir, { recursive: true, force: true });
}

// Import module after setting up env override
// We delay import to ensure env is set
let secretsStore: typeof import('./secrets-store');

async function loadModule() {
  // Clear require cache to ensure fresh import with new env
  const modulePath = require.resolve('./secrets-store');
  delete require.cache[modulePath];
  secretsStore = await import('./secrets-store');
}

// =============================================================================
// Tests
// =============================================================================

async function runTests() {
  // Test: saveProviderSecret stores API key without returning it
  await describe('saveProviderSecret - stores API key without returning it', async () => {
    beforeEach();
    await loadModule();

    secretsStore.saveProviderSecret('claude-opus-4.5', { apiKey: 'sk-test-123' });

    const status = secretsStore.getConfiguredStatus();
    assertEqual(status.provider.configured, true, 'provider should be configured');
    assertEqual(status.provider.providerId, 'claude-opus-4.5', 'providerId should match');

    // Verify secret is NOT in status
    const statusJson = JSON.stringify(status);
    assert(!statusJson.includes('sk-test-123'), 'status should NOT contain apiKey');
    assert(!('apiKey' in status), 'status should NOT have apiKey property');

    afterEach();
  });

  // Test: saveChannelSecret stores channel secrets without returning them
  await describe('saveChannelSecret - stores channel secrets without returning them', async () => {
    beforeEach();
    await loadModule();

    secretsStore.saveChannelSecret('telegram', { botToken: 'bot123:xyz', chatId: '-1001234' });

    const status = secretsStore.getConfiguredStatus();
    assertEqual(status.channel.configured, true, 'channel should be configured');
    assertEqual(status.channel.channelId, 'telegram', 'channelId should match');

    // Verify secrets are NOT in status
    const statusJson = JSON.stringify(status);
    assert(!statusJson.includes('bot123:xyz'), 'status should NOT contain botToken');
    assert(!statusJson.includes('-1001234'), 'status should NOT contain chatId');

    afterEach();
  });

  // Test: loadSecrets returns full secrets for internal agent use only
  await describe('loadSecrets - returns full secrets for internal agent use only', async () => {
    beforeEach();
    await loadModule();

    secretsStore.saveProviderSecret('claude-opus-4.5', { apiKey: 'sk-internal' });
    secretsStore.saveChannelSecret('telegram', { botToken: 'bot:internal', chatId: '-999' });

    const secrets = secretsStore.loadSecrets();
    assertEqual(secrets.provider?.config.apiKey, 'sk-internal', 'should return provider apiKey');
    assertEqual(secrets.channel?.config.botToken, 'bot:internal', 'should return channel botToken');
    assertEqual(secrets.channel?.config.chatId, '-999', 'should return channel chatId');

    afterEach();
  });

  // Test: clearSecrets removes all stored secrets
  await describe('clearSecrets - removes all stored secrets', async () => {
    beforeEach();
    await loadModule();

    secretsStore.saveProviderSecret('claude-opus-4.5', { apiKey: 'to-clear' });
    secretsStore.clearSecrets();

    const status = secretsStore.getConfiguredStatus();
    assertEqual(status.provider.configured, false, 'provider should NOT be configured after clear');
    assertEqual(status.channel.configured, false, 'channel should NOT be configured after clear');

    afterEach();
  });

  // Test: getConfiguredStatus returns false when nothing is configured
  await describe('getConfiguredStatus - returns false when nothing is configured', async () => {
    beforeEach();
    await loadModule();

    const status = secretsStore.getConfiguredStatus();
    assertEqual(status.provider.configured, false, 'provider should NOT be configured initially');
    assertEqual(status.channel.configured, false, 'channel should NOT be configured initially');

    afterEach();
  });

  // Test: updateProviderTestResult updates test metadata
  await describe('updateProviderTestResult - updates test metadata', async () => {
    beforeEach();
    await loadModule();

    secretsStore.saveProviderSecret('claude-opus-4.5', { apiKey: 'sk-test' });
    const testTime = new Date().toISOString();
    secretsStore.updateProviderTestResult(testTime, null);

    const status = secretsStore.getConfiguredStatus();
    assertEqual(status.provider.lastTestAt, testTime, 'lastTestAt should be updated');
    assertEqual(status.provider.lastTestError, null, 'lastTestError should be null on success');

    afterEach();
  });

  // Test: updateProviderTestResult records error type
  await describe('updateProviderTestResult - records error type', async () => {
    beforeEach();
    await loadModule();

    secretsStore.saveProviderSecret('claude-opus-4.5', { apiKey: 'sk-bad' });
    const testTime = new Date().toISOString();
    secretsStore.updateProviderTestResult(testTime, 'AUTH');

    const status = secretsStore.getConfiguredStatus();
    assertEqual(status.provider.lastTestError, 'AUTH', 'lastTestError should be AUTH');

    afterEach();
  });

  // Test: updateChannelTestResult updates test metadata
  await describe('updateChannelTestResult - updates test metadata', async () => {
    beforeEach();
    await loadModule();

    secretsStore.saveChannelSecret('telegram', { botToken: 'bot:test' });
    const testTime = new Date().toISOString();
    secretsStore.updateChannelTestResult(testTime, 'NETWORK');

    const status = secretsStore.getConfiguredStatus();
    assertEqual(status.channel.lastTestAt, testTime, 'lastTestAt should be updated');
    assertEqual(status.channel.lastTestError, 'NETWORK', 'lastTestError should be NETWORK');

    afterEach();
  });

  // Test: file is created with proper permissions (mode 0o600)
  await describe('secrets file - is created with mode 0o600', async () => {
    beforeEach();
    await loadModule();

    secretsStore.saveProviderSecret('test', { apiKey: 'secret' });

    const secretsPath = path.join(testDir, 'secrets.json');
    const stats = fs.statSync(secretsPath);
    const mode = stats.mode & 0o777; // Get just the permission bits

    assertEqual(mode, 0o600, 'secrets file should have mode 0o600');

    afterEach();
  });

  // Test: preserves existing secrets when updating one type
  await describe('saveProviderSecret - preserves channel secrets', async () => {
    beforeEach();
    await loadModule();

    secretsStore.saveChannelSecret('telegram', { botToken: 'preserve-me' });
    secretsStore.saveProviderSecret('claude-opus-4.5', { apiKey: 'sk-new' });

    const secrets = secretsStore.loadSecrets();
    assertEqual(secrets.channel?.config.botToken, 'preserve-me', 'channel secret should be preserved');
    assertEqual(secrets.provider?.config.apiKey, 'sk-new', 'provider secret should be saved');

    afterEach();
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
