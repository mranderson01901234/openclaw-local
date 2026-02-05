/**
 * Pure compose YAML generation utilities.
 * Extracted for testability without Docker dependency.
 */

import {
  OPENCLAW_IMAGE,
  OPENCLAW_PORT,
  OPENCLAW_SERVICE_NAME,
} from './constants';

import type { SecurityMode } from '../contracts/agent';

export type ComposeOptions = {
  env: Record<string, string>;
  securityMode?: SecurityMode;
  allowedPaths?: string[];
};

/**
 * Control characters that cannot be safely represented in YAML strings.
 * These would require escape sequences that vary by YAML parser.
 */
const UNSAFE_CONTROL_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/;

/**
 * Escape a value for YAML single-quoted string.
 *
 * SECURITY: Uses single-quote strategy to prevent injection attacks:
 * - $VAR - NOT expanded in single quotes
 * - `command` - NOT executed in single quotes
 * - $(command) - NOT executed in single quotes
 * - Newlines - Safely represented via '' escape and multiline
 *
 * In YAML single-quoted strings:
 * - Only ' needs escaping (doubled to '')
 * - No shell interpolation occurs
 * - No escape sequences are processed
 *
 * Throws for control characters that cannot be safely represented.
 */
export function quoteValue(raw: string): string {
  // Fail fast on control characters that cannot be safely represented
  if (UNSAFE_CONTROL_CHARS.test(raw)) {
    throw new Error(
      `Unsafe control character in value. Values cannot contain control characters (0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F, 0x7F).`
    );
  }

  // In YAML single-quoted strings, only ' needs escaping (doubled to '')
  const escaped = raw.replace(/'/g, "''");

  // Handle multiline values - YAML single-quoted strings can span lines
  // but we need to ensure proper formatting
  if (escaped.includes('\n')) {
    // For multiline, use YAML literal block scalar instead
    // This is safer and more readable than inline multiline
    throw new Error(
      `Multiline values are not supported in environment variables. Remove newlines from the value.`
    );
  }

  return `'${escaped}'`;
}

/** Base container path for allowed mounts */
const MOUNT_BASE = '/mnt/openclaw/allowed';

/**
 * Generate volume mount lines for RAW_RESTRICTED mode.
 * Paths are assumed to be pre-validated and sorted.
 */
function renderVolumeMounts(allowedPaths: string[]): string[] {
  if (allowedPaths.length === 0) {
    return [];
  }

  // Sort paths for deterministic ordering
  const sortedPaths = [...allowedPaths].sort();

  const lines = ['    volumes:'];
  sortedPaths.forEach((hostPath, index) => {
    const containerPath = `${MOUNT_BASE}/${index}`;
    lines.push(`      - "${hostPath}:${containerPath}:rw"`);
  });

  return lines;
}

/**
 * Render a docker-compose YAML string for the OpenClaw service.
 * This is a pure function with no side effects.
 *
 * RAW mode guarantee: This function NEVER generates a `volumes:` section
 * unless securityMode is explicitly RAW_RESTRICTED with allowedPaths.
 */
export function renderComposeYaml(options: ComposeOptions): string {
  const { env, securityMode, allowedPaths } = options;

  const environmentLines = Object.entries(env).map(
    ([key, value]) => `      ${key}: ${quoteValue(value)}`,
  );

  // Only add volumes for RAW_RESTRICTED mode
  const volumeLines = securityMode === 'RAW_RESTRICTED' && allowedPaths
    ? renderVolumeMounts(allowedPaths)
    : [];

  const composeLines = [
    'version: "3.9"',
    'services:',
    `  ${OPENCLAW_SERVICE_NAME}:`,
    `    image: ${OPENCLAW_IMAGE}`,
    '    restart: unless-stopped',
    '    ports:',
    `      - "127.0.0.1:${OPENCLAW_PORT}:${OPENCLAW_PORT}"`,
    environmentLines.length ? '    environment:' : '',
    ...environmentLines,
    ...volumeLines,
    '',
  ];

  return composeLines.filter(Boolean).join('\n');
}

/**
 * Check if a compose YAML string contains a volumes section.
 * Used for parity testing to ensure RAW mode has no mounts.
 */
export function hasVolumesSection(composeYaml: string): boolean {
  // Check for volumes: at service level or top level
  // Service-level: indented "volumes:" under a service
  // Top-level: "volumes:" at start of line
  const serviceVolumesPattern = /^\s{4}volumes:/m;
  const topLevelVolumesPattern = /^volumes:/m;
  return serviceVolumesPattern.test(composeYaml) || topLevelVolumesPattern.test(composeYaml);
}
