/**
 * Path validation utilities for RAW_RESTRICTED mode.
 * PR-4: Mount enforcement
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { RUNTIME_DIR } from './constants';

export type PathValidationErrorCode =
  | 'NO_ALLOWED_PATHS'
  | 'INVALID_ALLOWED_PATH'
  | 'FORBIDDEN_ALLOWED_PATH';

export class PathValidationError extends Error {
  constructor(
    public readonly code: PathValidationErrorCode,
    message: string,
    public readonly path?: string,
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

const MAX_ALLOWED_PATHS = 20;

function isAbsolutePath(p: string): boolean {
  return path.isAbsolute(p);
}

function isRootPath(p: string): boolean {
  const parsed = path.parse(p);
  return parsed.root === p;
}

function isHomePath(p: string): boolean {
  const home = os.homedir();
  const realHome = fs.existsSync(home) ? fs.realpathSync(home) : home;
  return p === realHome;
}

function isRuntimeParent(p: string): boolean {
  const resolvedRuntime = path.resolve(RUNTIME_DIR);
  const normalizedPath = p.endsWith(path.sep) ? p : p + path.sep;
  const normalizedRuntime = resolvedRuntime + path.sep;
  return normalizedRuntime.startsWith(normalizedPath) || resolvedRuntime === p;
}

function validateSinglePath(inputPath: string): string {
  if (!isAbsolutePath(inputPath)) {
    throw new PathValidationError(
      'INVALID_ALLOWED_PATH',
      `Path '${inputPath}' must be absolute`,
      inputPath,
    );
  }

  if (!fs.existsSync(inputPath)) {
    throw new PathValidationError(
      'INVALID_ALLOWED_PATH',
      `Path '${inputPath}' does not exist`,
      inputPath,
    );
  }

  let realPath: string;
  try {
    realPath = fs.realpathSync(inputPath);
  } catch (e) {
    throw new PathValidationError(
      'INVALID_ALLOWED_PATH',
      `Path '${inputPath}' cannot be resolved: ${(e as Error).message}`,
      inputPath,
    );
  }

  const stats = fs.statSync(realPath);
  if (!stats.isDirectory()) {
    throw new PathValidationError(
      'INVALID_ALLOWED_PATH',
      `Path '${inputPath}' is not a directory`,
      inputPath,
    );
  }

  if (isRootPath(realPath)) {
    throw new PathValidationError(
      'FORBIDDEN_ALLOWED_PATH',
      `Path '${inputPath}' is forbidden (root)`,
      inputPath,
    );
  }

  if (isHomePath(realPath)) {
    throw new PathValidationError(
      'FORBIDDEN_ALLOWED_PATH',
      `Path '${inputPath}' is forbidden (user home)`,
      inputPath,
    );
  }

  if (isRuntimeParent(realPath)) {
    throw new PathValidationError(
      'FORBIDDEN_ALLOWED_PATH',
      `Path '${inputPath}' is forbidden (contains runtime directory)`,
      inputPath,
    );
  }

  return realPath;
}

export function validateAllowedPaths(paths: string[] | undefined): string[] {
  if (!paths || paths.length === 0) {
    throw new PathValidationError(
      'NO_ALLOWED_PATHS',
      'RAW_RESTRICTED mode requires allowedPaths to be configured',
    );
  }

  if (paths.length > MAX_ALLOWED_PATHS) {
    throw new PathValidationError(
      'INVALID_ALLOWED_PATH',
      `Maximum ${MAX_ALLOWED_PATHS} allowed paths permitted, got ${paths.length}`,
    );
  }

  const realPaths = paths.map(p => validateSinglePath(p));
  const uniquePaths = [...new Set(realPaths)];
  uniquePaths.sort();

  return uniquePaths;
}
