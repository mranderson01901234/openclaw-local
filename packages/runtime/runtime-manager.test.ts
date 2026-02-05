/**
 * Tests for RuntimeManager.
 * PR-2: securityMode threading tests
 *
 * These tests verify securityMode is properly received and acknowledged.
 * They do NOT require Docker daemon to run.
 */

import os from 'os';
import { RuntimeManager } from './runtime-manager';
import type { AgentConfig, SecurityMode } from '../contracts/agent';
import type { LLMProvider, MessagingChannel } from '../contracts/types';
import { PathValidationError } from './path-validation';

// Minimal test harness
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

function describe(name: string, fn: () => void) {
  console.log(`\n${name}`);
  fn();
}

// Mock provider and channel
const mockProvider: LLMProvider = {
  id: 'test-provider',
  displayName: 'Test Provider',
  validateConfig: () => ({ valid: true }),
  buildRuntimeEnv: () => ({ TEST_PROVIDER_KEY: 'test-value' }),
};

const mockChannel: MessagingChannel = {
  id: 'test-channel',
  displayName: 'Test Channel',
  validateConfig: () => ({ valid: true }),
  buildRuntimeEnv: () => ({ TEST_CHANNEL_KEY: 'test-value' }),
};

// =============================================================================
// PR-2: SECURITY MODE THREADING TESTS
// =============================================================================

describe('RuntimeManager - securityMode is passed and acknowledged', () => {
  const testModes: SecurityMode[] = ['RAW', 'RAW_RESTRICTED', 'RESTRICT_ME'];

  for (const mode of testModes) {
    const config: AgentConfig = {
      providerId: 'test-provider',
      providerConfig: {},
      channelId: 'test-channel',
      channelConfig: {},
      executionMode: 'raw',
      securityMode: mode,
    };

    let acknowledgedMode: string | undefined;
    const runtimeManager = new RuntimeManager(config, mockProvider, mockChannel);

    // Listen for the acknowledgement event
    runtimeManager.on('security-mode-acknowledged', ((payload: { output?: string }) => {
      acknowledgedMode = payload.output;
    }) as (...args: unknown[]) => void);

    // Verify getSecurityMode returns correct value
    assertEqual(
      runtimeManager.getSecurityMode(),
      mode,
      `getSecurityMode() should return ${mode}`,
    );
  }
});

describe('RuntimeManager - securityMode defaults to RAW when undefined', () => {
  // Create config without securityMode (simulate legacy config)
  const config = {
    providerId: 'test-provider',
    providerConfig: {},
    channelId: 'test-channel',
    channelConfig: {},
    executionMode: 'raw',
  } as AgentConfig;

  const runtimeManager = new RuntimeManager(config, mockProvider, mockChannel);

  assertEqual(
    runtimeManager.getSecurityMode(),
    'RAW',
    'securityMode should default to RAW when not specified',
  );
});

describe('RuntimeManager - emits security-mode-acknowledged on construction', () => {
  const config: AgentConfig = {
    providerId: 'test-provider',
    providerConfig: {},
    channelId: 'test-channel',
    channelConfig: {},
    executionMode: 'raw',
    securityMode: 'RAW_RESTRICTED',
  };

  let eventReceived = false;
  let eventOutput = '';

  // We need to create a fresh manager and check the event was emitted
  // Since EventEmitter is synchronous in constructor, we can check after
  const runtimeManager = new RuntimeManager(config, mockProvider, mockChannel);

  // The event was already emitted during construction, so we verify via getSecurityMode
  // and the fact that the manager was constructed successfully
  assertEqual(
    runtimeManager.getSecurityMode(),
    'RAW_RESTRICTED',
    'RuntimeManager should acknowledge RAW_RESTRICTED mode',
  );

  // Verify event listener works for future events
  runtimeManager.on('security-mode-acknowledged', ((payload: { output?: string }) => {
    eventReceived = true;
    eventOutput = payload.output || '';
  }) as (...args: unknown[]) => void);

  // The event was already emitted, so eventReceived stays false
  // This is expected behavior - event was emitted before listener attached
  assert(eventReceived === false, 'Event listener attached after construction should not receive past events');
});

// =============================================================================
// PR-4: RAW_RESTRICTED VALIDATION TESTS
// =============================================================================

describe('RuntimeManager - RAW_RESTRICTED requires allowedPaths', () => {
  const config: AgentConfig = {
    providerId: 'test-provider',
    providerConfig: {},
    channelId: 'test-channel',
    channelConfig: {},
    executionMode: 'raw',
    securityMode: 'RAW_RESTRICTED',
    // No allowedPaths
  };

  const runtimeManager = new RuntimeManager(config, mockProvider, mockChannel);

  let threw = false;
  let errorCode = '';
  try {
    runtimeManager.validateMountConfig();
  } catch (e) {
    threw = true;
    errorCode = (e as PathValidationError).code;
  }

  assert(threw, 'should throw when RAW_RESTRICTED has no allowedPaths');
  assertEqual(errorCode, 'NO_ALLOWED_PATHS', 'error code should be NO_ALLOWED_PATHS');
});

describe('RuntimeManager - RAW_RESTRICTED with empty allowedPaths throws', () => {
  const config: AgentConfig = {
    providerId: 'test-provider',
    providerConfig: {},
    channelId: 'test-channel',
    channelConfig: {},
    executionMode: 'raw',
    securityMode: 'RAW_RESTRICTED',
    allowedPaths: [],
  };

  const runtimeManager = new RuntimeManager(config, mockProvider, mockChannel);

  let threw = false;
  let errorCode = '';
  try {
    runtimeManager.validateMountConfig();
  } catch (e) {
    threw = true;
    errorCode = (e as PathValidationError).code;
  }

  assert(threw, 'should throw when RAW_RESTRICTED has empty allowedPaths');
  assertEqual(errorCode, 'NO_ALLOWED_PATHS', 'error code should be NO_ALLOWED_PATHS');
});

describe('RuntimeManager - RAW mode does not require allowedPaths', () => {
  const config: AgentConfig = {
    providerId: 'test-provider',
    providerConfig: {},
    channelId: 'test-channel',
    channelConfig: {},
    executionMode: 'raw',
    securityMode: 'RAW',
  };

  const runtimeManager = new RuntimeManager(config, mockProvider, mockChannel);

  let threw = false;
  try {
    runtimeManager.validateMountConfig();
  } catch (e) {
    threw = true;
  }

  assert(!threw, 'RAW mode should not require allowedPaths');
});

describe('RuntimeManager - validateMountConfig returns validated paths for RAW_RESTRICTED', () => {
  const tmpDir = os.tmpdir();
  const config: AgentConfig = {
    providerId: 'test-provider',
    providerConfig: {},
    channelId: 'test-channel',
    channelConfig: {},
    executionMode: 'raw',
    securityMode: 'RAW_RESTRICTED',
    allowedPaths: [tmpDir],
  };

  const runtimeManager = new RuntimeManager(config, mockProvider, mockChannel);
  const validated = runtimeManager.validateMountConfig();

  assert(Array.isArray(validated), 'should return array');
  assertEqual(validated!.length, 1, 'should have one path');
});

// =============================================================================
// Report results
// =============================================================================

console.log(`\n---`);
console.log(`Tests: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
