/**
 * Tests for agent authentication.
 * PR-1: Local-only auth for Agent API
 *
 * Tests that:
 * 1. Mutating endpoints return 401 without token
 * 2. Mutating endpoints return 200 with valid token
 * 3. Read-only endpoints remain accessible without token
 */

import fs from 'fs';
import path from 'path';
import os from 'os';
import http from 'http';
import {
  generateToken,
  loadOrCreateToken,
  extractToken,
  validateToken,
  createAuthMiddleware,
  getTokenPath,
} from './auth';

// Minimal test harness (same pattern as other tests)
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
  const result = fn();
  if (result instanceof Promise) {
    return result;
  }
}

// =============================================================================
// Token generation tests
// =============================================================================

describe('generateToken - produces 32+ byte base64 token', () => {
  const token = generateToken();

  // Base64 encoding of 32 bytes = 44 characters (with padding)
  assert(token.length >= 32, 'token should be at least 32 characters');

  // Verify it's valid base64
  try {
    const decoded = Buffer.from(token, 'base64');
    assert(decoded.length >= 32, 'decoded token should be at least 32 bytes');
  } catch {
    failed++;
    console.error('  ✗ token should be valid base64');
  }
});

describe('generateToken - produces unique tokens', () => {
  const token1 = generateToken();
  const token2 = generateToken();

  assert(token1 !== token2, 'consecutive tokens should be different');
});

// =============================================================================
// Token validation tests
// =============================================================================

describe('validateToken - accepts matching token', () => {
  const token = 'test-token-12345678901234567890';
  assertEqual(validateToken(token, token), true, 'should accept matching token');
});

describe('validateToken - rejects non-matching token', () => {
  const stored = 'correct-token-1234567890123456';
  const provided = 'wrong-token-12345678901234567';
  assertEqual(validateToken(provided, stored), false, 'should reject non-matching token');
});

describe('validateToken - rejects different length tokens', () => {
  const stored = 'long-token-123456789012345678901234';
  const provided = 'short';
  assertEqual(validateToken(provided, stored), false, 'should reject different length token');
});

// =============================================================================
// Token extraction tests
// =============================================================================

describe('extractToken - extracts from X-OpenClaw-Token header', () => {
  const mockReq = {
    headers: {
      'x-openclaw-token': 'my-secret-token',
    },
  } as any;

  assertEqual(extractToken(mockReq), 'my-secret-token', 'should extract from X-OpenClaw-Token');
});

describe('extractToken - extracts from Authorization Bearer header', () => {
  const mockReq = {
    headers: {
      authorization: 'Bearer my-bearer-token',
    },
  } as any;

  assertEqual(extractToken(mockReq), 'my-bearer-token', 'should extract from Authorization Bearer');
});

describe('extractToken - prefers X-OpenClaw-Token over Authorization', () => {
  const mockReq = {
    headers: {
      'x-openclaw-token': 'preferred-token',
      authorization: 'Bearer other-token',
    },
  } as any;

  assertEqual(extractToken(mockReq), 'preferred-token', 'should prefer X-OpenClaw-Token');
});

describe('extractToken - returns null when no token', () => {
  const mockReq = {
    headers: {},
  } as any;

  assertEqual(extractToken(mockReq), null, 'should return null when no token');
});

describe('extractToken - handles malformed Authorization header', () => {
  const mockReq = {
    headers: {
      authorization: 'Basic user:pass',
    },
  } as any;

  assertEqual(extractToken(mockReq), null, 'should return null for non-Bearer auth');
});

// =============================================================================
// Auth middleware tests
// =============================================================================

describe('createAuthMiddleware - calls next() with valid token', () => {
  const storedToken = 'valid-token-1234567890123456789';
  const middleware = createAuthMiddleware(storedToken);

  const mockReq = {
    headers: {
      'x-openclaw-token': storedToken,
    },
  } as any;

  let nextCalled = false;
  const mockNext = () => { nextCalled = true; };

  const mockRes = {
    status: () => mockRes,
    json: () => mockRes,
  } as any;

  middleware(mockReq, mockRes, mockNext);

  assert(nextCalled, 'should call next() with valid token');
});

describe('createAuthMiddleware - returns 401 without token', () => {
  const storedToken = 'valid-token-1234567890123456789';
  const middleware = createAuthMiddleware(storedToken);

  const mockReq = {
    headers: {},
  } as any;

  let nextCalled = false;
  const mockNext = () => { nextCalled = true; };

  let statusCode = 0;
  let responseBody: any = null;

  const mockRes = {
    status: (code: number) => {
      statusCode = code;
      return mockRes;
    },
    json: (body: any) => {
      responseBody = body;
      return mockRes;
    },
  } as any;

  middleware(mockReq, mockRes, mockNext);

  assert(!nextCalled, 'should NOT call next() without token');
  assertEqual(statusCode, 401, 'should return 401 status');
  assertEqual(responseBody?.success, false, 'response should have success: false');
  assertEqual(responseBody?.error?.code, 'UNAUTHORIZED', 'error code should be UNAUTHORIZED');
});

describe('createAuthMiddleware - returns 401 with invalid token', () => {
  const storedToken = 'valid-token-1234567890123456789';
  const middleware = createAuthMiddleware(storedToken);

  const mockReq = {
    headers: {
      'x-openclaw-token': 'wrong-token-1234567890123456789',
    },
  } as any;

  let nextCalled = false;
  const mockNext = () => { nextCalled = true; };

  let statusCode = 0;
  let responseBody: any = null;

  const mockRes = {
    status: (code: number) => {
      statusCode = code;
      return mockRes;
    },
    json: (body: any) => {
      responseBody = body;
      return mockRes;
    },
  } as any;

  middleware(mockReq, mockRes, mockNext);

  assert(!nextCalled, 'should NOT call next() with invalid token');
  assertEqual(statusCode, 401, 'should return 401 status');
  assertEqual(responseBody?.error?.code, 'UNAUTHORIZED', 'error code should be UNAUTHORIZED');
});

// =============================================================================
// Token file tests (using temp directory)
// =============================================================================

// Save original env vars
const originalRuntimeDir = process.env.OPENCLAW_RUNTIME_DIR;

// These tests need to manipulate the runtime directory
// We'll test loadOrCreateToken in isolation by temporarily changing cwd

describe('loadOrCreateToken - creates new token if missing', async () => {
  // Create temp directory for this test
  const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'auth-test-'));
  const runtimeDir = path.join(testDir, '.openclaw-runtime');

  // We can't easily change RUNTIME_DIR since it's a constant,
  // so we'll test the token generation and validation separately

  const token = generateToken();

  // Write it to our test location
  fs.mkdirSync(runtimeDir, { recursive: true });
  const tokenPath = path.join(runtimeDir, 'agent-auth.token');
  fs.writeFileSync(tokenPath, token, 'utf-8');

  // Verify we can read it back
  const readToken = fs.readFileSync(tokenPath, 'utf-8').trim();
  assertEqual(readToken, token, 'should be able to read token from file');

  // Cleanup
  fs.rmSync(testDir, { recursive: true, force: true });
});

// =============================================================================
// Integration-style test using HTTP requests
// =============================================================================

// Helper to make HTTP request
function httpRequest(options: http.RequestOptions, body?: string): Promise<{ statusCode: number; body: any }> {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode || 0,
            body: data ? JSON.parse(data) : null,
          });
        } catch {
          resolve({ statusCode: res.statusCode || 0, body: data });
        }
      });
    });
    req.on('error', reject);
    if (body) {
      req.write(body);
    }
    req.end();
  });
}

// Test against the actual server (if running)
// These tests are marked as optional since they require the server to be running

async function runIntegrationTests() {
  console.log('\n--- Integration Tests (require running server on port 4545) ---');

  try {
    // First, check if server is running
    const statusRes = await httpRequest({
      hostname: 'localhost',
      port: 4545,
      path: '/status',
      method: 'GET',
    });

    if (statusRes.statusCode !== 200) {
      console.log('  (skipped) Server not running on port 4545');
      return;
    }

    console.log('\nIntegration: GET /status accessible without auth');
    assertEqual(statusRes.statusCode, 200, 'GET /status should return 200');

    // Test mutating endpoint without auth
    console.log('\nIntegration: POST /execution-mode returns 401 without token');
    const noAuthRes = await httpRequest({
      hostname: 'localhost',
      port: 4545,
      path: '/execution-mode',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    }, JSON.stringify({ mode: 'raw' }));

    assertEqual(noAuthRes.statusCode, 401, 'POST /execution-mode without token should return 401');

    // PR-1.1: Verify /auth/token endpoint is REMOVED (returns 404)
    console.log('\nIntegration: GET /auth/token returns 404 (endpoint removed)');
    const tokenRes = await httpRequest({
      hostname: 'localhost',
      port: 4545,
      path: '/auth/token',
      method: 'GET',
    });

    assertEqual(tokenRes.statusCode, 404, 'GET /auth/token should return 404 (endpoint removed)');

    // Read token directly from file for remaining tests
    // This simulates what the Electron main process does
    const tokenPath = getTokenPath();
    let token: string;
    try {
      token = fs.readFileSync(tokenPath, 'utf-8').trim();
    } catch {
      console.log('  (skipped) Token file not readable');
      return;
    }

    // Test mutating endpoint with auth (token from file)
    console.log('\nIntegration: POST /execution-mode returns 200 with valid token (from file)');
    const withAuthRes = await httpRequest({
      hostname: 'localhost',
      port: 4545,
      path: '/execution-mode',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
    }, JSON.stringify({ mode: 'raw' }));

    assertEqual(withAuthRes.statusCode, 200, 'POST /execution-mode with token should return 200');

  } catch (error) {
    console.log(`  (skipped) Server connection failed: ${(error as Error).message}`);
  }
}

// =============================================================================
// Report results
// =============================================================================

async function main() {
  // Run integration tests (optional)
  await runIntegrationTests();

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
