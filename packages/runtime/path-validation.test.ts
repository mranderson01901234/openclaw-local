/**
 * Tests for path validation utilities.
 * PR-4: RAW_RESTRICTED mount enforcement
 */

import os from 'os';
import fs from 'fs';
import path from 'path';
import { validateAllowedPaths, PathValidationError } from './path-validation';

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

function assertThrows(fn: () => void, expectedCode: string, message: string) {
  try {
    fn();
    failed++;
    console.error(`  ✗ ${message} (expected to throw ${expectedCode}, but did not throw)`);
  } catch (e) {
    const error = e as PathValidationError;
    if (error.code === expectedCode) {
      passed++;
      console.log(`  ✓ ${message}`);
    } else {
      failed++;
      console.error(`  ✗ ${message} (expected ${expectedCode}, got ${error.code})`);
    }
  }
}

function describe(name: string, fn: () => void) {
  console.log(`\n${name}`);
  fn();
}

// =============================================================================
// PATH VALIDATION TESTS
// =============================================================================

describe('validateAllowedPaths - rejects missing/empty paths', () => {
  assertThrows(
    () => validateAllowedPaths(undefined),
    'NO_ALLOWED_PATHS',
    'should reject undefined allowedPaths'
  );

  assertThrows(
    () => validateAllowedPaths([]),
    'NO_ALLOWED_PATHS',
    'should reject empty allowedPaths array'
  );
});

describe('validateAllowedPaths - rejects relative paths', () => {
  assertThrows(
    () => validateAllowedPaths(['relative/path']),
    'INVALID_ALLOWED_PATH',
    'should reject relative path'
  );

  assertThrows(
    () => validateAllowedPaths(['./relative']),
    'INVALID_ALLOWED_PATH',
    'should reject dot-relative path'
  );

  assertThrows(
    () => validateAllowedPaths(['../parent']),
    'INVALID_ALLOWED_PATH',
    'should reject parent-relative path'
  );
});

describe('validateAllowedPaths - rejects root paths', () => {
  assertThrows(
    () => validateAllowedPaths(['/']),
    'FORBIDDEN_ALLOWED_PATH',
    'should reject root path /'
  );
});

describe('validateAllowedPaths - rejects home directory', () => {
  const home = os.homedir();
  assertThrows(
    () => validateAllowedPaths([home]),
    'FORBIDDEN_ALLOWED_PATH',
    `should reject home directory ${home}`
  );
});

describe('validateAllowedPaths - rejects non-existent paths', () => {
  assertThrows(
    () => validateAllowedPaths(['/definitely/does/not/exist/abc123xyz']),
    'INVALID_ALLOWED_PATH',
    'should reject non-existent path'
  );
});

describe('validateAllowedPaths - rejects files (not directories)', () => {
  const knownFile = '/etc/passwd';
  if (fs.existsSync(knownFile)) {
    assertThrows(
      () => validateAllowedPaths([knownFile]),
      'INVALID_ALLOWED_PATH',
      'should reject file path'
    );
  } else {
    console.log('  ⊘ skipped (no /etc/passwd on this system)');
  }
});

describe('validateAllowedPaths - rejects too many paths', () => {
  const tooManyPaths = Array.from({ length: 21 }, (_, i) => `/tmp/path${i}`);
  assertThrows(
    () => validateAllowedPaths(tooManyPaths),
    'INVALID_ALLOWED_PATH',
    'should reject more than 20 paths'
  );
});

describe('validateAllowedPaths - accepts valid directory', () => {
  const tmpDir = os.tmpdir();
  try {
    const result = validateAllowedPaths([tmpDir]);
    assert(Array.isArray(result), 'should return array of validated paths');
    assert(result.length === 1, 'should return one path');
    passed++;
    console.log(`  ✓ accepts valid directory ${tmpDir}`);
  } catch (e) {
    failed++;
    console.error(`  ✗ should accept ${tmpDir} but threw: ${(e as Error).message}`);
  }
});

describe('validateAllowedPaths - normalizes and deduplicates paths', () => {
  const tmpDir = os.tmpdir();
  const duplicatePaths = [tmpDir, tmpDir + '/', tmpDir];
  try {
    const result = validateAllowedPaths(duplicatePaths);
    assert(result.length === 1, 'should deduplicate to one path');
  } catch (e) {
    failed++;
    console.error(`  ✗ deduplication failed: ${(e as Error).message}`);
  }
});

describe('validateAllowedPaths - sorts paths lexicographically', () => {
  const tmpDir = os.tmpdir();
  const dirA = path.join(tmpDir, 'openclaw-test-a');
  const dirZ = path.join(tmpDir, 'openclaw-test-z');

  fs.mkdirSync(dirA, { recursive: true });
  fs.mkdirSync(dirZ, { recursive: true });

  try {
    const result = validateAllowedPaths([dirZ, dirA]);
    assert(result[0] < result[1], 'paths should be sorted lexicographically');
    assert(result[0].includes('openclaw-test-a'), 'first path should be a');
    assert(result[1].includes('openclaw-test-z'), 'second path should be z');
  } catch (e) {
    failed++;
    console.error(`  ✗ sorting failed: ${(e as Error).message}`);
  } finally {
    fs.rmSync(dirA, { recursive: true });
    fs.rmSync(dirZ, { recursive: true });
  }
});

// =============================================================================
// Report results
// =============================================================================

console.log(`\n---`);
console.log(`Tests: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
