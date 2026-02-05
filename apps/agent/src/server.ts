import express from 'express';
import fs from 'fs';
import path from 'path';
import { RuntimeManager } from '../../../packages/runtime/runtime-manager';
import { providerRegistry } from '../../../packages/providers';
import { channelRegistry } from '../../../packages/channels';
import { ensureDockerCli, ensureDockerDaemon, verifyWsl2Backend } from '../../../packages/runtime/docker';
import { captureContainerSnapshot } from '../../../packages/runtime/parity/inspect';
import { runParityCheck } from '../../../packages/runtime/parity/parity-check';
import { RuntimeError } from '../../../packages/runtime/errors';
import { RUNTIME_DIR } from '../../../packages/runtime/constants';
import { runGatewayPreflight } from '../../../packages/runtime/preflight';
import { loadOrCreateToken, createAuthMiddleware } from './auth';
import type { AgentConfig, ExecutionMode, SecurityMode } from '../../../packages/contracts/agent';
import type { LLMProvider, MessagingChannel } from '../../../packages/contracts/types';
import type { RuntimeWarning } from './guided/types';

// Load or create the authentication token at startup
const agentToken = loadOrCreateToken();
const authRequired = createAuthMiddleware(agentToken);

const app = express();
app.use(express.json());

const AGENT_CONFIG_PATH = path.join(RUNTIME_DIR, 'agent-config.json');
const VALID_EXECUTION_MODES: ExecutionMode[] = ['raw', 'guided', 'guarded'];
const VALID_SECURITY_MODES: SecurityMode[] = ['RAW', 'RAW_RESTRICTED', 'RESTRICT_ME'];

const ensureRuntimeDirExists = () => {
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });
};

type AgentConfigFile = {
  executionMode?: ExecutionMode;
  securityMode?: SecurityMode;
  allowedPaths?: string[];
};

const loadAgentConfigFile = (): AgentConfigFile => {
  try {
    const raw = fs.readFileSync(AGENT_CONFIG_PATH, 'utf-8');
    return JSON.parse(raw) as AgentConfigFile;
  } catch {
    return {};
  }
};

const saveAgentConfigFile = (config: AgentConfigFile) => {
  ensureRuntimeDirExists();
  fs.writeFileSync(AGENT_CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
};

const persistExecutionMode = (mode: ExecutionMode) => {
  const config = loadAgentConfigFile();
  config.executionMode = mode;
  saveAgentConfigFile(config);
};

const persistSecurityMode = (mode: SecurityMode) => {
  const config = loadAgentConfigFile();
  config.securityMode = mode;
  saveAgentConfigFile(config);
};

const loadAllowedPaths = (): string[] | undefined => {
  const config = loadAgentConfigFile();
  // Syntactic validation only: must be array of strings if present
  if (config.allowedPaths) {
    if (!Array.isArray(config.allowedPaths)) {
      return undefined;
    }
    if (!config.allowedPaths.every(p => typeof p === 'string')) {
      return undefined;
    }
    return config.allowedPaths;
  }
  return undefined;
};

const persistAllowedPaths = (paths: string[] | undefined) => {
  const config = loadAgentConfigFile();
  config.allowedPaths = paths;
  saveAgentConfigFile(config);
};

const loadExecutionMode = (): ExecutionMode => {
  const config = loadAgentConfigFile();
  if (config.executionMode && VALID_EXECUTION_MODES.includes(config.executionMode)) {
    return config.executionMode;
  }
  const fallback: ExecutionMode = 'raw';
  persistExecutionMode(fallback);
  return fallback;
};

const loadSecurityMode = (): SecurityMode => {
  const config = loadAgentConfigFile();
  if (config.securityMode && VALID_SECURITY_MODES.includes(config.securityMode)) {
    return config.securityMode;
  }
  const fallback: SecurityMode = 'RAW';
  persistSecurityMode(fallback);
  return fallback;
};

let executionMode: ExecutionMode = loadExecutionMode();
let securityMode: SecurityMode = loadSecurityMode();
let allowedPaths: string[] | undefined = loadAllowedPaths();
let currentConfig: AgentConfig | null = null;
let runtime: RuntimeManager | null = null;

const warnings: RuntimeWarning[] = [];
const addWarning = (warning: RuntimeWarning) => {
  warnings.unshift(warning);
  if (warnings.length > 50) {
    warnings.pop();
  }
};

const attachGuidedModeIfNeeded = async (targetRuntime: RuntimeManager) => {
  if (executionMode !== 'guided') {
    return;
  }
  try {
    const { attachGuidedRuntimeWarnings } = await import('./guided/guided-mode');
    attachGuidedRuntimeWarnings(targetRuntime, addWarning);
  } catch (error) {
    console.error('Failed to load guided interceptors:', error);
  }
};

const resolveProvider = (id: string): LLMProvider | undefined => providerRegistry.get(id);
const resolveChannel = (id: string): MessagingChannel | undefined => channelRegistry.get(id);

app.get('/status', (req, res) => {
  res.json({
    running: Boolean(runtime),
    mode: executionMode,
    securityMode: securityMode,
    allowedPaths: allowedPaths || [],
  });
});

app.get('/execution-mode', (req, res) => {
  res.json({ mode: executionMode });
});

app.post('/execution-mode', authRequired, (req, res) => {
  const nextMode = req.body.mode as ExecutionMode;
  if (!VALID_EXECUTION_MODES.includes(nextMode)) {
    res.status(400).json({ error: 'invalid mode' });
    return;
  }
  if (executionMode !== nextMode) {
    executionMode = nextMode;
    persistExecutionMode(nextMode);
  }
  res.json({
    success: true,
    mode: executionMode,
    restartRequired: true,
  });
});

app.get('/security-mode', (req, res) => {
  res.json({ securityMode: securityMode });
});

app.post('/security-mode', authRequired, (req, res) => {
  const nextMode = req.body.securityMode as SecurityMode;
  if (!VALID_SECURITY_MODES.includes(nextMode)) {
    res.status(400).json({ error: 'invalid security mode' });
    return;
  }
  const changed = securityMode !== nextMode;
  if (changed && runtime) {
    res.status(409).json({
      error: 'security mode change requires restart',
      code: 'RESTART_REQUIRED',
      message: 'Cannot change security mode while runtime is running. Stop the runtime first, then change the mode.',
      currentMode: securityMode,
      requestedMode: nextMode,
    });
    return;
  }
  if (changed) {
    securityMode = nextMode;
    persistSecurityMode(nextMode);
  }
  res.json({
    success: true,
    securityMode: securityMode,
    changed: changed,
  });
});

app.get('/allowed-paths', (req, res) => {
  res.json({ allowedPaths: allowedPaths || [] });
});

app.post('/allowed-paths', authRequired, (req, res) => {
  const nextPaths = req.body.allowedPaths;

  // Syntactic validation only
  if (nextPaths !== undefined && nextPaths !== null) {
    if (!Array.isArray(nextPaths)) {
      res.status(400).json({ error: 'allowedPaths must be an array' });
      return;
    }
    if (!nextPaths.every((p: unknown) => typeof p === 'string')) {
      res.status(400).json({ error: 'allowedPaths must contain only strings' });
      return;
    }
  }

  // Immutability check: cannot change while runtime is running
  const changed = JSON.stringify(allowedPaths) !== JSON.stringify(nextPaths);
  if (changed && runtime) {
    res.status(409).json({
      error: 'allowedPaths change requires restart',
      code: 'RESTART_REQUIRED',
      message: 'Cannot change allowedPaths while runtime is running. Stop the runtime first.',
      currentPaths: allowedPaths,
      requestedPaths: nextPaths,
    });
    return;
  }

  if (changed) {
    allowedPaths = nextPaths || undefined;
    persistAllowedPaths(allowedPaths);
  }

  res.json({
    success: true,
    allowedPaths: allowedPaths || [],
    changed: changed,
  });
});

app.get('/warnings', (req, res) => {
  res.json({ warnings });
});

app.post('/install', authRequired, (req, res) => {
  res.json({ success: true });
});

app.post('/start', authRequired, async (req, res) => {
  if (!currentConfig) {
    res.status(400).json({ error: 'config required' });
    return;
  }

  // Run gateway config preflight before starting runtime
  const preflightResult = runGatewayPreflight();
  if (!preflightResult.ok) {
    res.status(400).json({
      ok: false,
      code: 'PREFLIGHT_FAILED',
      message: preflightResult.error || 'Gateway config preflight failed',
      details: preflightResult,
    });
    return;
  }

  const provider = resolveProvider(currentConfig.providerId);
  const channel = resolveChannel(currentConfig.channelId);
  if (!provider || !channel) {
    res.status(400).json({ error: 'provider/channel not found' });
    return;
  }
  runtime = new RuntimeManager(currentConfig, provider, channel);
  await attachGuidedModeIfNeeded(runtime);
  runtime.start();
  res.json({ success: true, preflight: preflightResult });
});

app.post('/stop', authRequired, (req, res) => {
  runtime?.stop();
  runtime = null;
  res.json({ success: true });
});

app.post('/restart', authRequired, (req, res) => {
  // Run gateway config preflight before restarting runtime
  const preflightResult = runGatewayPreflight();
  if (!preflightResult.ok) {
    res.status(400).json({
      ok: false,
      code: 'PREFLIGHT_FAILED',
      message: preflightResult.error || 'Gateway config preflight failed',
      details: preflightResult,
    });
    return;
  }

  runtime?.restart();
  res.json({ success: true, preflight: preflightResult });
});

app.get('/logs', (req, res) => {
  res.json({ logs: [] });
});

app.post('/config', authRequired, (req, res) => {
  const configPayload = req.body as AgentConfig;
  currentConfig = {
    ...configPayload,
    executionMode,
    securityMode,
    allowedPaths,
  };
  res.json({ success: true });
});

app.get('/diagnostics/docker-info', (req, res) => {
  let dockerDetected = true;
  let dockerRunning = false;
  let wsl2Backend = false;
  try {
    ensureDockerCli();
  } catch {
    dockerDetected = false;
  }
  if (dockerDetected) {
    try {
      const info = ensureDockerDaemon();
      dockerRunning = true;
      try {
        verifyWsl2Backend(info.info);
        wsl2Backend = true;
      } catch {
        wsl2Backend = false;
      }
    } catch {
      dockerRunning = false;
    }
  }
  let containerRunning = false;
  try {
    const snapshot = captureContainerSnapshot();
    containerRunning = Boolean(snapshot?.running);
  } catch {
    containerRunning = false;
  }
  res.json({
    dockerDetected,
    dockerRunning,
    wsl2Backend,
    containerRunning,
  });
});

app.get('/diagnostics/runtime-snapshot', (req, res) => {
  try {
    const snapshot = captureContainerSnapshot();
    res.json({ snapshot });
  } catch (error) {
    const runtimeError = error as RuntimeError;
    res.status(500).json({
      error: runtimeError.message,
      code: runtimeError.code,
      output: runtimeError.output,
    });
  }
});

app.get('/diagnostics/parity-report', async (req, res) => {
  try {
    const report = await runParityCheck();
    res.json(report);
  } catch (error) {
    const runtimeError = error as RuntimeError;
    res.status(500).json({
      error: runtimeError.message,
      code: runtimeError.code,
      output: runtimeError.output,
    });
  }
});

// Export for testing
export { agentToken };
export default app;
