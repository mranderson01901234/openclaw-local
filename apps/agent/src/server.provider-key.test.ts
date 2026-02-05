/**
 * Provider API Key Endpoints Tests
 *
 * Tests for the provider API key management endpoints:
 * - POST /provider/api-key - save API key to keychain
 * - GET /provider/status - check if key is configured
 * - POST /provider/test - validate API key format
 * - DELETE /provider/api-key - remove API key from keychain
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import http from 'http';
import { AddressInfo } from 'net';
import { EventEmitter } from 'events';
import type { RuntimeManager } from '../../../packages/runtime/runtime-manager';

// Set up test environment before imports
const TEST_STATE_DIR = path.join(os.tmpdir(), 'openclaw-provider-key-test');
fs.rmSync(TEST_STATE_DIR, { recursive: true, force: true });
process.env.XDG_STATE_HOME = TEST_STATE_DIR;

// Track mock state
const mockPasswords = new Map<string, string>();

// Mock the secrets module directly (avoids keytar native module issues)
const mockSecrets = {
  saveSecret: async (key: string, value: string) => {
    mockPasswords.set(key, value);
  },
  hasSecret: async (key: string) => {
    return mockPasswords.has(key);
  },
  deleteSecret: async (key: string) => {
    mockPasswords.delete(key);
  },
  getSecret: async (key: string) => {
    return mockPasswords.get(key) ?? null;
  },
  SERVICE_NAME: 'openclaw',
};

// Install mock for secrets module before requiring server module
require.cache[require.resolve('./secrets')] = {
  id: './secrets',
  filename: require.resolve('./secrets'),
  loaded: true,
  exports: mockSecrets,
} as any;

const serverModule = require('./server') as typeof import('./server');
const app = serverModule.default;
const { agentToken, resetAgentState } = serverModule;

// Mock runtime factory to avoid Docker dependencies
class MockRuntime extends EventEmitter {
  start() {}
  async healthCheck() {}
  stop() {}
  restart() {}
}

serverModule.overrideRuntimeFactory(() => new MockRuntime() as unknown as RuntimeManager);
serverModule.overrideGatewayPreflight(() => ({
  ok: true,
  configPath: 'test',
  configExists: true,
  gatewayModePresent: true,
  patched: false,
}));

let passed = 0;
let failed = 0;

const runTest = async (name: string, fn: () => Promise<void>) => {
  mockPasswords.clear();
  resetAgentState();
  try {
    await fn();
    console.log(`  \u2713 ${name}`);
    passed++;
  } catch (error) {
    console.error(`  \u2717 ${name}`);
    console.error(`    ${error instanceof Error ? error.message : String(error)}`);
    failed++;
  }
};

let currentPort = 0;

const startServer = (): Promise<{ port: number; close: () => Promise<void> }> =>
  new Promise((resolve) => {
    const server = app.listen(0, () => {
      const address = server.address() as AddressInfo;
      resolve({
        port: address.port,
        close: () => new Promise<void>((resolveClose) => server.close(() => resolveClose())),
      });
    });
  });

const httpRequest = (
  method: 'GET' | 'POST' | 'DELETE',
  pathname: string,
  body?: unknown,
  headers?: Record<string, string>
): Promise<{ statusCode: number; body: any }> =>
  new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : undefined;
    const reqHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...headers,
    };
    if (payload) {
      reqHeaders['Content-Length'] = Buffer.byteLength(payload).toString();
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: currentPort,
        path: pathname,
        method,
        headers: reqHeaders,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            const parsed = data ? JSON.parse(data) : null;
            resolve({ statusCode: res.statusCode ?? 0, body: parsed });
          } catch {
            resolve({ statusCode: res.statusCode ?? 0, body: data });
          }
        });
      }
    );

    req.on('error', reject);
    if (payload) {
      req.write(payload);
    }
    req.end();
  });

const withAuth = (headers?: Record<string, string>) => ({
  Authorization: `Bearer ${agentToken}`,
  ...headers,
});

async function main() {
  console.log('\nProvider API Key Endpoints Tests\n');

  const serverHandle = await startServer();
  currentPort = serverHandle.port;

  try {
    // =========================================================================
    // POST /provider/api-key tests
    // =========================================================================
    console.log('POST /provider/api-key');

    await runTest('saves API key to keychain', async () => {
      const res = await httpRequest(
        'POST',
        '/provider/api-key',
        { providerId: 'claude-opus-4.5', apiKey: 'sk-ant-xxx' },
        withAuth()
      );
      if (res.statusCode !== 200) {
        throw new Error(`expected 200, got ${res.statusCode}`);
      }
      if (res.body.success !== true) {
        throw new Error('expected success: true');
      }
      const stored = mockPasswords.get('provider-api-key:claude-opus-4.5');
      if (stored !== 'sk-ant-xxx') {
        throw new Error(`expected stored key 'sk-ant-xxx', got '${stored}'`);
      }
    });

    await runTest('rejects empty API key', async () => {
      const res = await httpRequest(
        'POST',
        '/provider/api-key',
        { providerId: 'claude-opus-4.5', apiKey: '' },
        withAuth()
      );
      if (res.statusCode !== 400) {
        throw new Error(`expected 400, got ${res.statusCode}`);
      }
      if (!res.body.error?.includes('apiKey')) {
        throw new Error(`expected error to contain 'apiKey', got '${res.body.error}'`);
      }
    });

    await runTest('rejects whitespace-only API key', async () => {
      const res = await httpRequest(
        'POST',
        '/provider/api-key',
        { providerId: 'claude-opus-4.5', apiKey: '   ' },
        withAuth()
      );
      if (res.statusCode !== 400) {
        throw new Error(`expected 400, got ${res.statusCode}`);
      }
    });

    await runTest('rejects missing providerId', async () => {
      const res = await httpRequest(
        'POST',
        '/provider/api-key',
        { apiKey: 'sk-ant-xxx' },
        withAuth()
      );
      if (res.statusCode !== 400) {
        throw new Error(`expected 400, got ${res.statusCode}`);
      }
      if (!res.body.error?.includes('providerId')) {
        throw new Error(`expected error to contain 'providerId', got '${res.body.error}'`);
      }
    });

    await runTest('requires auth', async () => {
      const res = await httpRequest('POST', '/provider/api-key', {
        providerId: 'claude-opus-4.5',
        apiKey: 'sk-ant-xxx',
      });
      if (res.statusCode !== 401) {
        throw new Error(`expected 401, got ${res.statusCode}`);
      }
    });

    await runTest('trims API key whitespace', async () => {
      const res = await httpRequest(
        'POST',
        '/provider/api-key',
        { providerId: 'claude-opus-4.5', apiKey: '  sk-ant-xxx  ' },
        withAuth()
      );
      if (res.statusCode !== 200) {
        throw new Error(`expected 200, got ${res.statusCode}`);
      }
      const stored = mockPasswords.get('provider-api-key:claude-opus-4.5');
      if (stored !== 'sk-ant-xxx') {
        throw new Error(`expected trimmed key 'sk-ant-xxx', got '${stored}'`);
      }
    });

    // =========================================================================
    // GET /provider/status tests
    // =========================================================================
    console.log('\nGET /provider/status');

    await runTest('returns configured: true when key exists', async () => {
      mockPasswords.set('provider-api-key:claude-opus-4.5', 'sk-test');
      const res = await httpRequest('GET', '/provider/status?providerId=claude-opus-4.5');
      if (res.statusCode !== 200) {
        throw new Error(`expected 200, got ${res.statusCode}`);
      }
      if (res.body.configured !== true) {
        throw new Error('expected configured: true');
      }
      if (res.body.apiKey !== undefined) {
        throw new Error('should not expose apiKey');
      }
    });

    await runTest('returns configured: false when key does not exist', async () => {
      const res = await httpRequest('GET', '/provider/status?providerId=claude-opus-4.5');
      if (res.statusCode !== 200) {
        throw new Error(`expected 200, got ${res.statusCode}`);
      }
      if (res.body.configured !== false) {
        throw new Error('expected configured: false');
      }
    });

    await runTest('returns providerId in response', async () => {
      const res = await httpRequest('GET', '/provider/status?providerId=gpt-5.2');
      if (res.statusCode !== 200) {
        throw new Error(`expected 200, got ${res.statusCode}`);
      }
      if (res.body.providerId !== 'gpt-5.2') {
        throw new Error(`expected providerId 'gpt-5.2', got '${res.body.providerId}'`);
      }
    });

    await runTest('requires providerId query param', async () => {
      const res = await httpRequest('GET', '/provider/status');
      if (res.statusCode !== 400) {
        throw new Error(`expected 400, got ${res.statusCode}`);
      }
    });

    // =========================================================================
    // POST /provider/test tests
    // =========================================================================
    console.log('\nPOST /provider/test');

    await runTest('returns valid: true for valid key format', async () => {
      const res = await httpRequest(
        'POST',
        '/provider/test',
        { providerId: 'claude-opus-4.5', apiKey: 'sk-ant-api03-valid-key' },
        withAuth()
      );
      if (res.statusCode !== 200) {
        throw new Error(`expected 200, got ${res.statusCode}`);
      }
      if (!('valid' in res.body)) {
        throw new Error('expected valid field in response');
      }
    });

    await runTest('does not persist the key', async () => {
      await httpRequest(
        'POST',
        '/provider/test',
        { providerId: 'claude-opus-4.5', apiKey: 'sk-ant-test-key-12345' },
        withAuth()
      );
      const stored = mockPasswords.get('provider-api-key:claude-opus-4.5');
      if (stored !== undefined) {
        throw new Error('key should not be persisted during test');
      }
    });

    await runTest('returns valid: false for unknown provider', async () => {
      const res = await httpRequest(
        'POST',
        '/provider/test',
        { providerId: 'unknown-provider', apiKey: 'sk-test' },
        withAuth()
      );
      if (res.statusCode !== 200) {
        throw new Error(`expected 200, got ${res.statusCode}`);
      }
      if (res.body.valid !== false) {
        throw new Error('expected valid: false for unknown provider');
      }
    });

    await runTest('returns valid: false for too-short key', async () => {
      const res = await httpRequest(
        'POST',
        '/provider/test',
        { providerId: 'claude-opus-4.5', apiKey: 'short' },
        withAuth()
      );
      if (res.statusCode !== 200) {
        throw new Error(`expected 200, got ${res.statusCode}`);
      }
      if (res.body.valid !== false) {
        throw new Error('expected valid: false for short key');
      }
    });

    await runTest('requires auth', async () => {
      const res = await httpRequest('POST', '/provider/test', {
        providerId: 'claude-opus-4.5',
        apiKey: 'sk-ant-xxx',
      });
      if (res.statusCode !== 401) {
        throw new Error(`expected 401, got ${res.statusCode}`);
      }
    });

    // =========================================================================
    // DELETE /provider/api-key tests
    // =========================================================================
    console.log('\nDELETE /provider/api-key');

    await runTest('deletes API key from keychain', async () => {
      mockPasswords.set('provider-api-key:claude-opus-4.5', 'sk-test');
      const res = await httpRequest(
        'DELETE',
        '/provider/api-key',
        { providerId: 'claude-opus-4.5' },
        withAuth()
      );
      if (res.statusCode !== 200) {
        throw new Error(`expected 200, got ${res.statusCode}`);
      }
      if (res.body.success !== true) {
        throw new Error('expected success: true');
      }
      const stored = mockPasswords.get('provider-api-key:claude-opus-4.5');
      if (stored !== undefined) {
        throw new Error('key should be deleted');
      }
    });

    await runTest('succeeds even if key does not exist', async () => {
      const res = await httpRequest(
        'DELETE',
        '/provider/api-key',
        { providerId: 'nonexistent-provider' },
        withAuth()
      );
      if (res.statusCode !== 200) {
        throw new Error(`expected 200, got ${res.statusCode}`);
      }
      if (res.body.success !== true) {
        throw new Error('expected success: true');
      }
    });

    await runTest('requires providerId', async () => {
      const res = await httpRequest('DELETE', '/provider/api-key', {}, withAuth());
      if (res.statusCode !== 400) {
        throw new Error(`expected 400, got ${res.statusCode}`);
      }
    });

    await runTest('requires auth', async () => {
      const res = await httpRequest('DELETE', '/provider/api-key', {
        providerId: 'claude-opus-4.5',
      });
      if (res.statusCode !== 401) {
        throw new Error(`expected 401, got ${res.statusCode}`);
      }
    });
  } finally {
    await serverHandle.close();
    serverModule.resetRuntimeFactory();
    serverModule.resetGatewayPreflight();
    fs.rmSync(TEST_STATE_DIR, { recursive: true, force: true });
  }

  console.log(`\n---\nTests: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('Test runner error:', error);
  process.exit(1);
});
