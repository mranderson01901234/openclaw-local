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
// quoteValue escaping tests (PR-3: single-quote strategy)
// =============================================================================

describe('quoteValue - uses single quotes', () => {
  assertEqual(quoteValue('simple-value'), "'simple-value'", 'should wrap in single quotes');
});

describe('quoteValue - escapes single quotes by doubling', () => {
  assertEqual(quoteValue("it's working"), "'it''s working'", 'should double single quotes');
  assertEqual(quoteValue("say 'hello'"), "'say ''hello'''", 'should escape multiple single quotes');
});

describe('quoteValue - handles empty string', () => {
  assertEqual(quoteValue(''), "''", 'should handle empty string');
});

describe('quoteValue - preserves backslashes (no escaping needed in single quotes)', () => {
  assertEqual(quoteValue('path\\to\\file'), "'path\\to\\file'", 'backslashes preserved in single quotes');
});

describe('quoteValue - preserves double quotes (no escaping needed in single quotes)', () => {
  assertEqual(quoteValue('say "hello"'), "'say \"hello\"'", 'double quotes preserved in single quotes');
});

// =============================================================================
// PR-3: INJECTION PREVENTION TESTS
// =============================================================================

describe('quoteValue - prevents $VAR expansion', () => {
  // In single quotes, $HOME should NOT be expanded
  assertEqual(quoteValue('$HOME'), "'$HOME'", '$VAR should be literal in single quotes');
  assertEqual(quoteValue('${HOME}'), "'${HOME}'", '${VAR} should be literal in single quotes');
  assertEqual(quoteValue('prefix$HOME/suffix'), "'prefix$HOME/suffix'", 'embedded $VAR should be literal');
});

describe('quoteValue - prevents backtick command substitution', () => {
  assertEqual(quoteValue('`whoami`'), "'`whoami`'", 'backticks should be literal');
  assertEqual(quoteValue('value `cat /etc/passwd`'), "'value `cat /etc/passwd`'", 'backtick injection should be literal');
});

describe('quoteValue - prevents $() command substitution', () => {
  assertEqual(quoteValue('$(whoami)'), "'$(whoami)'", '$(cmd) should be literal');
  assertEqual(quoteValue('value $(cat /etc/passwd)'), "'value $(cat /etc/passwd)'", '$(cmd) injection should be literal');
});

describe('quoteValue - rejects multiline values', () => {
  let threw = false;
  try {
    quoteValue('line1\nline2');
  } catch (e) {
    threw = true;
    assert((e as Error).message.includes('Multiline'), 'error should mention multiline');
  }
  assert(threw, 'should throw on multiline values');
});

describe('quoteValue - rejects control characters', () => {
  let threw = false;
  try {
    quoteValue('value\x00null');
  } catch (e) {
    threw = true;
    assert((e as Error).message.includes('control character'), 'error should mention control character');
  }
  assert(threw, 'should throw on null character');
});

describe('quoteValue - handles normal API keys', () => {
  // Typical API key patterns should work fine
  assertEqual(
    quoteValue('sk-proj-abc123XYZ789'),
    "'sk-proj-abc123XYZ789'",
    'standard API key format should work'
  );
  assertEqual(
    quoteValue('xoxb-123456789-ABCDEFGHIJKLMNOP'),
    "'xoxb-123456789-ABCDEFGHIJKLMNOP'",
    'Slack token format should work'
  );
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
  assert(composeYaml.includes("TEST_VAR: 'test-value'"), 'should include TEST_VAR with single quotes');
  assert(composeYaml.includes("ANOTHER_VAR: 'another-value'"), 'should include ANOTHER_VAR with single quotes');
});

describe('renderComposeYaml - special characters in env values are safe', () => {
  const env = {
    KEY_WITH_QUOTES: 'value with "quotes"',
    KEY_WITH_BACKSLASH: 'path\\to\\thing',
    KEY_WITH_DOLLAR: '$HOME/path',
  };

  const composeYaml = renderComposeYaml({ env });

  // Single quotes preserve these literally - no escaping needed for double quotes or backslashes
  assert(composeYaml.includes("KEY_WITH_QUOTES: 'value with \"quotes\"'"), 'double quotes preserved in single quotes');
  assert(composeYaml.includes("KEY_WITH_BACKSLASH: 'path\\to\\thing'"), 'backslashes preserved in single quotes');
  assert(composeYaml.includes("KEY_WITH_DOLLAR: '$HOME/path'"), 'dollar signs preserved in single quotes');
});

// =============================================================================
// PR-4: RAW_RESTRICTED MODE VOLUME TESTS
// =============================================================================

describe('renderComposeYaml - RAW_RESTRICTED with volumes', () => {
  const env = {
    OPENCLAW_EXECUTION_MODE: 'raw',
    OPENCLAW_SECURITY_MODE: 'RAW_RESTRICTED',
  };

  const allowedPaths = ['/tmp/test-path-a', '/tmp/test-path-b'];

  const composeYaml = renderComposeYaml({
    env,
    securityMode: 'RAW_RESTRICTED',
    allowedPaths,
  });

  // Should have volumes section
  assertEqual(hasVolumesSection(composeYaml), true, 'RAW_RESTRICTED should have volumes section');

  // Should have correct mount format
  assert(
    composeYaml.includes('/tmp/test-path-a:/mnt/openclaw/allowed/0:rw'),
    'should mount first path to /mnt/openclaw/allowed/0:rw'
  );
  assert(
    composeYaml.includes('/tmp/test-path-b:/mnt/openclaw/allowed/1:rw'),
    'should mount second path to /mnt/openclaw/allowed/1:rw'
  );
});

describe('renderComposeYaml - RAW_RESTRICTED sorts paths deterministically', () => {
  const env = { OPENCLAW_SECURITY_MODE: 'RAW_RESTRICTED' };

  // Pass in reverse alphabetical order
  const allowedPaths = ['/tmp/zzz', '/tmp/aaa'];

  const composeYaml = renderComposeYaml({
    env,
    securityMode: 'RAW_RESTRICTED',
    allowedPaths,
  });

  // After sorting, /tmp/aaa should be index 0
  assert(
    composeYaml.includes('/tmp/aaa:/mnt/openclaw/allowed/0:rw'),
    '/tmp/aaa should be mounted at index 0 (sorted first)'
  );
  assert(
    composeYaml.includes('/tmp/zzz:/mnt/openclaw/allowed/1:rw'),
    '/tmp/zzz should be mounted at index 1 (sorted second)'
  );
});

describe('renderComposeYaml - RAW mode still has no volumes', () => {
  const env = {
    OPENCLAW_EXECUTION_MODE: 'raw',
    OPENCLAW_SECURITY_MODE: 'RAW',
  };

  // Even if allowedPaths provided, RAW mode should ignore them
  const composeYaml = renderComposeYaml({
    env,
    securityMode: 'RAW',
    allowedPaths: ['/tmp/should-be-ignored'],
  });

  assertEqual(hasVolumesSection(composeYaml), false, 'RAW mode should have NO volumes even with allowedPaths');
});

describe('renderComposeYaml - default (no securityMode) has no volumes', () => {
  const env = { OPENCLAW_EXECUTION_MODE: 'raw' };

  const composeYaml = renderComposeYaml({ env });

  assertEqual(hasVolumesSection(composeYaml), false, 'default (no securityMode) should have no volumes');
});

// =============================================================================
// Report results
// =============================================================================

console.log(`\n---`);
console.log(`Tests: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
