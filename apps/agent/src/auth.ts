/**
 * Local-only authentication for Agent API.
 * PR-1: Prevents unauthorized local processes from manipulating the agent.
 *
 * Token is stored in .openclaw-runtime/agent-auth.token with 0600 permissions.
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { RUNTIME_DIR } from '../../../packages/runtime/constants';

const TOKEN_FILE_NAME = 'agent-auth.token';
const TOKEN_BYTES = 32;

/**
 * Get the path to the token file.
 */
export function getTokenPath(): string {
  return path.join(RUNTIME_DIR, TOKEN_FILE_NAME);
}

/**
 * Generate a cryptographically random token.
 */
export function generateToken(): string {
  return crypto.randomBytes(TOKEN_BYTES).toString('base64');
}

/**
 * Ensure the runtime directory exists.
 */
function ensureRuntimeDir(): void {
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });
}

/**
 * Set file permissions to 0600 (owner read/write only).
 * Best-effort on platforms that don't support chmod.
 */
function setRestrictivePermissions(filePath: string): void {
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    // Silently ignore on platforms that don't support chmod (e.g., Windows)
  }
}

/**
 * Load or create the agent authentication token.
 * Creates a new token if one doesn't exist.
 */
export function loadOrCreateToken(): string {
  const tokenPath = getTokenPath();

  // Try to read existing token
  try {
    const existingToken = fs.readFileSync(tokenPath, 'utf-8').trim();
    if (existingToken.length >= 32) {
      return existingToken;
    }
    // Token exists but is invalid/too short - regenerate
  } catch {
    // File doesn't exist or can't be read - create new token
  }

  // Generate and save new token
  ensureRuntimeDir();
  const newToken = generateToken();
  fs.writeFileSync(tokenPath, newToken, 'utf-8');
  setRestrictivePermissions(tokenPath);

  return newToken;
}

/**
 * Extract token from request headers.
 * Accepts either:
 * - Authorization: Bearer <token>
 * - X-OpenClaw-Token: <token>
 */
export function extractToken(req: Request): string | null {
  // Check X-OpenClaw-Token header first (convenience)
  const openclawToken = req.headers['x-openclaw-token'];
  if (typeof openclawToken === 'string' && openclawToken.trim()) {
    return openclawToken.trim();
  }

  // Check Authorization header
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string') {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return null;
}

/**
 * Validate a token against the stored token.
 */
export function validateToken(providedToken: string, storedToken: string): boolean {
  // Use timing-safe comparison to prevent timing attacks
  if (providedToken.length !== storedToken.length) {
    return false;
  }
  try {
    return crypto.timingSafeEqual(
      Buffer.from(providedToken, 'utf-8'),
      Buffer.from(storedToken, 'utf-8'),
    );
  } catch {
    return false;
  }
}

/**
 * Create authentication middleware for mutating endpoints.
 * Returns 401 if token is missing or invalid.
 */
export function createAuthMiddleware(storedToken: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const providedToken = extractToken(req);

    if (!providedToken) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required. Provide token via Authorization header or X-OpenClaw-Token.',
        },
      });
      return;
    }

    if (!validateToken(providedToken, storedToken)) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid authentication token.',
        },
      });
      return;
    }

    next();
  };
}

/**
 * Read the current token from disk (for desktop app to use).
 * Returns null if token file doesn't exist.
 */
export function readTokenFromDisk(): string | null {
  try {
    const tokenPath = getTokenPath();
    return fs.readFileSync(tokenPath, 'utf-8').trim();
  } catch {
    return null;
  }
}
