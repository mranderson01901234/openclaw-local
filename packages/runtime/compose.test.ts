/**
 * Tests for compose YAML generation.
 * PR-0: RAW parity test lock-in
 *
 * These tests ensure RAW mode produces zero mounts/volumes.
 * They do NOT require Docker daemon to run.
 */

import { renderComposeYaml, hasVolumesSection, quoteValue } from './compose';

// Minimal test harness (same pattern as gateway-config.test.ts)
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

// =============================================================================
// PR-0: RAW MODE PARITY TESTS
// =============================================================================

describe('renderComposeYaml - RAW mode has no volumes', () => {
  // Simulate RAW mode environment (just execution mode, no special mounts)
  const rawEnv = {
    OPENCLAW_EXECUTION_MODE: 'raw',
    CLAUDE_API_KEY: 'test-key',
    CLAUDE_INSTANCE_ID: 'test-instance',
  };

  const composeYaml = renderComposeYaml({ env: rawEnv });

  // Primary assertion: NO volumes section
  assertEqual(hasVolumesSection(composeYaml), false, 'RAW mode compose should have NO volumes section');

  // Secondary: verify the YAML doesn't contain "volumes:" anywhere
  assert(!composeYaml.includes('volumes:'), 'compose YAML should not contain "volumes:" string');

  // Verify basic structure is correct
  assert(composeYaml.includes('version: "3.9"'), 'should have version 3.9');
  assert(composeYaml.includes('services:'), 'should have services section');
  assert(composeYaml.includes('openclaw:'), 'should have openclaw service');
  assert(composeYaml.includes('image: openclaw/openclaw:1.0.0'), 'should have correct image');
  assert(composeYaml.includes('127.0.0.1:8080:8080'), 'should bind to localhost only');
});

describe('renderComposeYaml - guided mode also has no volumes', () => {
  const guidedEnv = {
    OPENCLAW_EXECUTION_MODE: 'guided',
    GPT52_API_KEY: 'test-key',
  };

  const composeYaml = renderComposeYaml({ env: guidedEnv });

  assertEqual(hasVolumesSection(composeYaml), false, 'guided mode compose should have NO volumes section');
});

describe('renderComposeYaml - guarded mode also has no volumes', () => {
  const guardedEnv = {
    OPENCLAW_EXECUTION_MODE: 'guarded',
  };

  const composeYaml = renderComposeYaml({ env: guardedEnv });

  assertEqual(hasVolumesSection(composeYaml), false, 'guarded mode compose should have NO volumes section');
});

describe('renderComposeYaml - empty env still has no volumes', () => {
  const composeYaml = renderComposeYaml({ env: {} });

  assertEqual(hasVolumesSection(composeYaml), false, 'compose with empty env should have NO volumes section');
});

// =============================================================================
// hasVolumesSection detection tests
// =============================================================================

describe('hasVolumesSection - detects service-level volumes', () => {
  const yamlWithServiceVolumes = `
version: "3.9"
services:
  openclaw:
    image: test
    volumes:
      - /host/path:/container/path
`;

  assertEqual(hasVolumesSection(yamlWithServiceVolumes), true, 'should detect service-level volumes');
});

describe('hasVolumesSection - detects top-level volumes', () => {
  const yamlWithTopLevelVolumes = `
version: "3.9"
services:
  openclaw:
    image: test
volumes:
  data:
    driver: local
`;

  assertEqual(hasVolumesSection(yamlWithTopLevelVolumes), true, 'should detect top-level volumes');
});

describe('hasVolumesSection - returns false for clean yaml', () => {
  const cleanYaml = `
version: "3.9"
services:
  openclaw:
    image: test
    ports:
      - "8080:8080"
`;

  assertEqual(hasVolumesSection(cleanYaml), false, 'should return false for yaml without volumes');
});

// =============================================================================
// quoteValue escaping tests
// =============================================================================

describe('quoteValue - escapes backslashes', () => {
  assertEqual(quoteValue('path\\to\\file'), '"path\\\\to\\\\file"', 'should escape backslashes');
});

describe('quoteValue - escapes double quotes', () => {
  assertEqual(quoteValue('say "hello"'), '"say \\"hello\\""', 'should escape double quotes');
});

describe('quoteValue - handles empty string', () => {
  assertEqual(quoteValue(''), '""', 'should handle empty string');
});

describe('quoteValue - handles normal string', () => {
  assertEqual(quoteValue('simple-value'), '"simple-value"', 'should wrap normal string in quotes');
});

// =============================================================================
// Environment variable rendering tests
// =============================================================================

describe('renderComposeYaml - environment variables are rendered', () => {
  const env = {
    TEST_VAR: 'test-value',
    ANOTHER_VAR: 'another-value',
  };

  const composeYaml = renderComposeYaml({ env });

  assert(composeYaml.includes('environment:'), 'should have environment section');
  assert(composeYaml.includes('TEST_VAR: "test-value"'), 'should include TEST_VAR');
  assert(composeYaml.includes('ANOTHER_VAR: "another-value"'), 'should include ANOTHER_VAR');
});

describe('renderComposeYaml - special characters in env values are escaped', () => {
  const env = {
    KEY_WITH_QUOTES: 'value with "quotes"',
    KEY_WITH_BACKSLASH: 'path\\to\\thing',
  };

  const composeYaml = renderComposeYaml({ env });

  assert(composeYaml.includes('KEY_WITH_QUOTES: "value with \\"quotes\\""'), 'should escape quotes in value');
  assert(composeYaml.includes('KEY_WITH_BACKSLASH: "path\\\\to\\\\thing"'), 'should escape backslashes in value');
});

// =============================================================================
// Report results
// =============================================================================

console.log(`\n---`);
console.log(`Tests: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
