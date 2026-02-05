/**
 * Pure compose YAML generation utilities.
 * Extracted for testability without Docker dependency.
 */

import {
  OPENCLAW_IMAGE,
  OPENCLAW_PORT,
  OPENCLAW_SERVICE_NAME,
} from './constants';

export type ComposeOptions = {
  env: Record<string, string>;
};

/**
 * Escape a value for YAML double-quoted string.
 * Handles backslashes and double quotes.
 */
export function quoteValue(raw: string): string {
  const escaped = raw.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `"${escaped}"`;
}

/**
 * Render a docker-compose YAML string for the OpenClaw service.
 * This is a pure function with no side effects.
 *
 * RAW mode guarantee: This function NEVER generates a `volumes:` section.
 * Any future change that adds volumes must be intentional and tested.
 */
export function renderComposeYaml(options: ComposeOptions): string {
  const { env } = options;

  const environmentLines = Object.entries(env).map(
    ([key, value]) => `      ${key}: ${quoteValue(value)}`,
  );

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
