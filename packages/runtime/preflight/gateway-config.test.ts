import fs from 'fs';
import path from 'path';
import os from 'os';
import { runGatewayPreflight, resolveConfigPath, type PreflightResult } from './gateway-config';

// Minimal test harness
let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    passed++;
    console.log(`  \u2713 ${message}`);
  } else {
    failed++;
    console.error(`  \u2717 ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string) {
  if (actual === expected) {
    passed++;
    console.log(`  \u2713 ${message}`);
  } else {
    failed++;
    console.error(`  \u2717 ${message} (expected: ${expected}, got: ${actual})`);
  }
}

function describe(name: string, fn: () => void) {
  console.log(`\n${name}`);
  fn();
}

// Create temp directory for tests
const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'preflight-test-'));

function cleanup() {
  fs.rmSync(testDir, { recursive: true, force: true });
}

// Test: Config file not found
describe('runGatewayPreflight - missing config', () => {
  const configPath = path.join(testDir, 'missing-config.json');
  const result = runGatewayPreflight(configPath, false);

  assertEqual(result.ok, false, 'ok should be false');
  assertEqual(result.configExists, false, 'configExists should be false');
  assert(Boolean(result.error?.includes('not found')), 'error should mention file not found');
});

// Test: Config exists but gateway.mode is missing (no patch)
describe('runGatewayPreflight - missing gateway.mode, no patch', () => {
  const configPath = path.join(testDir, 'no-mode.json');
  fs.writeFileSync(configPath, JSON.stringify({ someKey: 'value' }), 'utf-8');

  const result = runGatewayPreflight(configPath, false);

  assertEqual(result.ok, false, 'ok should be false');
  assertEqual(result.configExists, true, 'configExists should be true');
  assertEqual(result.gatewayModePresent, false, 'gatewayModePresent should be false');
  assertEqual(result.patched, false, 'patched should be false');
});

// Test: Config exists but gateway.mode is missing (with patch)
describe('runGatewayPreflight - missing gateway.mode, with patch', () => {
  const configPath = path.join(testDir, 'patch-mode.json');
  fs.writeFileSync(configPath, JSON.stringify({ someKey: 'value' }), 'utf-8');

  const result = runGatewayPreflight(configPath, true);

  assertEqual(result.ok, true, 'ok should be true');
  assertEqual(result.configExists, true, 'configExists should be true');
  assertEqual(result.gatewayModePresent, true, 'gatewayModePresent should be true');
  assertEqual(result.gatewayModeValue, 'local', 'gatewayModeValue should be local');
  assertEqual(result.patched, true, 'patched should be true');

  // Verify file was actually patched
  const content = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  assertEqual(content.gateway?.mode, 'local', 'file should contain gateway.mode = local');
});

// Test: Config exists with gateway.mode already set
describe('runGatewayPreflight - gateway.mode already present', () => {
  const configPath = path.join(testDir, 'has-mode.json');
  fs.writeFileSync(configPath, JSON.stringify({ gateway: { mode: 'remote' } }), 'utf-8');

  const result = runGatewayPreflight(configPath, true);

  assertEqual(result.ok, true, 'ok should be true');
  assertEqual(result.configExists, true, 'configExists should be true');
  assertEqual(result.gatewayModePresent, true, 'gatewayModePresent should be true');
  assertEqual(result.gatewayModeValue, 'remote', 'gatewayModeValue should be remote');
  assertEqual(result.patched, false, 'patched should be false (mode was already set)');
});

// Test: JSON5 format with comments
describe('runGatewayPreflight - JSON5 with comments', () => {
  const configPath = path.join(testDir, 'with-comments.json5');
  const json5Content = `{
    // This is a comment
    "someKey": "value",
    /* Multi-line
       comment */
    "gateway": {
      "mode": "local",
    } // trailing comma
  }`;
  fs.writeFileSync(configPath, json5Content, 'utf-8');

  const result = runGatewayPreflight(configPath, false);

  assertEqual(result.ok, true, 'ok should be true');
  assertEqual(result.gatewayModeValue, 'local', 'gatewayModeValue should be local');
});

// Test: Invalid JSON
describe('runGatewayPreflight - invalid JSON', () => {
  const configPath = path.join(testDir, 'invalid.json');
  fs.writeFileSync(configPath, 'not valid json {{{', 'utf-8');

  const result = runGatewayPreflight(configPath, false);

  assertEqual(result.ok, false, 'ok should be false');
  assertEqual(result.configExists, true, 'configExists should be true');
  assert(Boolean(result.error?.includes('Failed to parse')), 'error should mention parse failure');
});

// Test: resolveConfigPath with OPENCLAW_CONFIG_PATH
describe('resolveConfigPath - with OPENCLAW_CONFIG_PATH', () => {
  const originalEnv = process.env.OPENCLAW_CONFIG_PATH;
  process.env.OPENCLAW_CONFIG_PATH = '/custom/path/config.json';

  const resolved = resolveConfigPath();
  assertEqual(resolved, '/custom/path/config.json', 'should use OPENCLAW_CONFIG_PATH');

  // Restore
  if (originalEnv !== undefined) {
    process.env.OPENCLAW_CONFIG_PATH = originalEnv;
  } else {
    delete process.env.OPENCLAW_CONFIG_PATH;
  }
});

// Test: resolveConfigPath with OPENCLAW_STATE_DIR
describe('resolveConfigPath - with OPENCLAW_STATE_DIR', () => {
  const originalConfigPath = process.env.OPENCLAW_CONFIG_PATH;
  const originalStateDir = process.env.OPENCLAW_STATE_DIR;

  delete process.env.OPENCLAW_CONFIG_PATH;
  process.env.OPENCLAW_STATE_DIR = '/custom/state';

  const resolved = resolveConfigPath();
  assert(resolved.startsWith('/custom/state/'), 'should use OPENCLAW_STATE_DIR');

  // Restore
  if (originalConfigPath !== undefined) {
    process.env.OPENCLAW_CONFIG_PATH = originalConfigPath;
  }
  if (originalStateDir !== undefined) {
    process.env.OPENCLAW_STATE_DIR = originalStateDir;
  } else {
    delete process.env.OPENCLAW_STATE_DIR;
  }
});

// Cleanup and report
cleanup();

console.log(`\n---`);
console.log(`Tests: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
