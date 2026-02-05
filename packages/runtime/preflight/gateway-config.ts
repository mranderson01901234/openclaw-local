import fs from 'fs';
import path from 'path';

export type GatewayMode = 'local' | 'remote' | 'hybrid';

export interface GatewayConfig {
  gateway?: {
    mode?: GatewayMode;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface PreflightResult {
  ok: boolean;
  configPath: string;
  configExists: boolean;
  gatewayModePresent: boolean;
  gatewayModeValue?: GatewayMode;
  patched: boolean;
  error?: string;
}

/**
 * Resolve the OpenClaw config file path using environment variables or defaults.
 *
 * Priority:
 * 1. OPENCLAW_CONFIG_PATH (explicit full path)
 * 2. OPENCLAW_STATE_DIR + '/config.json5' or '/config.json'
 * 3. Default: ~/.openclaw/config.json5 or ~/.openclaw/config.json
 */
export function resolveConfigPath(): string {
  // Explicit config path takes priority
  if (process.env.OPENCLAW_CONFIG_PATH) {
    return process.env.OPENCLAW_CONFIG_PATH;
  }

  // State directory with config file
  const stateDir = process.env.OPENCLAW_STATE_DIR || path.join(
    process.env.HOME || process.env.USERPROFILE || '~',
    '.openclaw'
  );

  // Check for json5 first, then json
  const json5Path = path.join(stateDir, 'config.json5');
  if (fs.existsSync(json5Path)) {
    return json5Path;
  }

  const jsonPath = path.join(stateDir, 'config.json');
  if (fs.existsSync(jsonPath)) {
    return jsonPath;
  }

  // Return the json5 path as default (even if it doesn't exist yet)
  return json5Path;
}

/**
 * Parse a config file supporting both JSON and JSON5 formats.
 * JSON5 allows comments and trailing commas.
 */
function parseConfigFile(content: string, filePath: string): GatewayConfig {
  const isJson5 = filePath.endsWith('.json5');

  if (!isJson5) {
    return JSON.parse(content);
  }

  // Simple JSON5 parser: strip comments and trailing commas
  // This handles the most common JSON5 extensions without adding a dependency
  let cleaned = content
    // Remove single-line comments
    .replace(/\/\/.*$/gm, '')
    // Remove multi-line comments
    .replace(/\/\*[\s\S]*?\*\//g, '')
    // Remove trailing commas before } or ]
    .replace(/,(\s*[}\]])/g, '$1');

  return JSON.parse(cleaned);
}

/**
 * Serialize config back to file format.
 * Preserves JSON5 format hints if the file was JSON5.
 */
function serializeConfig(config: GatewayConfig, filePath: string): string {
  // Always output valid JSON (subset of JSON5)
  return JSON.stringify(config, null, 2);
}

/**
 * Run gateway config preflight check.
 *
 * Validates that:
 * 1. Config file exists
 * 2. gateway.mode is present (patches to 'local' if missing)
 *
 * @param configPath - Optional explicit config path (uses resolveConfigPath() if not provided)
 * @param patchIfMissing - If true, patches missing gateway.mode to 'local' (default: true)
 * @returns PreflightResult with details about the check
 */
export function runGatewayPreflight(
  configPath?: string,
  patchIfMissing: boolean = true
): PreflightResult {
  const resolvedPath = configPath || resolveConfigPath();

  const result: PreflightResult = {
    ok: false,
    configPath: resolvedPath,
    configExists: false,
    gatewayModePresent: false,
    patched: false,
  };

  // Check if config file exists
  if (!fs.existsSync(resolvedPath)) {
    result.error = `Config file not found: ${resolvedPath}`;
    return result;
  }

  result.configExists = true;

  // Read and parse config
  let config: GatewayConfig;
  try {
    const content = fs.readFileSync(resolvedPath, 'utf-8');
    config = parseConfigFile(content, resolvedPath);
  } catch (err) {
    result.error = `Failed to parse config file: ${(err as Error).message}`;
    return result;
  }

  // Check for gateway.mode
  const gatewayMode = config.gateway?.mode;

  if (gatewayMode) {
    result.gatewayModePresent = true;
    result.gatewayModeValue = gatewayMode;
    result.ok = true;
    return result;
  }

  // Mode is missing - patch if requested
  if (patchIfMissing) {
    try {
      // Ensure gateway object exists
      if (!config.gateway) {
        config.gateway = {};
      }
      config.gateway.mode = 'local';

      // Write back
      const serialized = serializeConfig(config, resolvedPath);
      fs.writeFileSync(resolvedPath, serialized, 'utf-8');

      result.gatewayModePresent = true;
      result.gatewayModeValue = 'local';
      result.patched = true;
      result.ok = true;
      return result;
    } catch (err) {
      result.error = `Failed to patch config file: ${(err as Error).message}`;
      return result;
    }
  }

  // Mode missing and no patch requested
  result.error = 'gateway.mode is not configured';
  return result;
}

/**
 * Synchronous preflight check that throws on failure.
 * Convenience wrapper for use in startup flows.
 */
export function ensureGatewayConfig(configPath?: string): PreflightResult {
  const result = runGatewayPreflight(configPath, true);
  if (!result.ok) {
    throw new Error(result.error || 'Gateway preflight failed');
  }
  return result;
}
