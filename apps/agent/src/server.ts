import express from 'express';
import fs from 'fs';
import path from 'path';
import { RuntimeManager } from '../../../packages/runtime/runtime-manager';
import { providerRegistry } from '../../../packages/providers';
import { channelRegistry } from '../../../packages/channels';
import { ensureDockerCli, ensureDockerDaemon, verifyWsl2Backend } from '../../../packages/runtime/docker';
import { captureContainerSnapshot } from '../../../packages/runtime/parity/inspect';
import { runParityCheck } from '../../../packages/runtime/parity/parity-check';
import { RuntimeError, HardeningDiagnostic, HardeningContext } from '../../../packages/runtime/errors';
import { RUNTIME_DIR } from '../../../packages/runtime/constants';
import { runGatewayPreflight } from '../../../packages/runtime/preflight';
import { loadOrCreateToken, createAuthMiddleware } from './auth';
import { DEFAULT_SECURITY_MODE, normalizeSecurityMode } from '../../../packages/contracts/agent';
import type { AgentConfig, ExecutionMode, SecurityMode } from '../../../packages/contracts/agent';
import type { LLMProvider, MessagingChannel } from '../../../packages/contracts/types';
import type { RuntimeWarning } from './guided/types';
import {
  evaluateAutoRelaxPolicy,
  loadPolicyState,
  savePolicyState,
  recordAttempt,
  recordActionToggle,
  grantBlanketConsent,
  resetForNewEpoch,
  PolicyState,
  PolicyDecision,
  TriggerContext,
  AutoFixMode,
  PolicyAuditEntry,
} from '../../../packages/runtime/policy';
import {
  createBackup,
  restoreBackup,
  getBackupInfo,
  clearBackup,
  HardeningConfigSnapshot,
} from './config/agent-config-backup';
import { saveSecret, hasSecret, deleteSecret, getSecret } from './secrets';

// Load or create the authentication token at startup
const agentToken = loadOrCreateToken();
const authRequired = createAuthMiddleware(agentToken);

const app = express();
app.use(express.json());

const AGENT_CONFIG_PATH = path.join(RUNTIME_DIR, 'agent-config.json');
const POLICY_AUDIT_PATH = path.join(RUNTIME_DIR, 'policy-audit.log');
const VALID_EXECUTION_MODES: ExecutionMode[] = ['raw', 'guided', 'guarded'];

// Enterprise lock mode from environment
const ENTERPRISE_LOCK_MODE = process.env.OPENCLAW_ENTERPRISE_LOCK === 'true';

const ensureRuntimeDirExists = () => {
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });
};

type RestrictMeSession = {
  active: boolean;
  expiresAt: string; // ISO 8601 timestamp
};

type AgentConfigFile = {
  executionMode?: ExecutionMode;
  securityMode?: SecurityMode;
  allowedPaths?: string[];
  restrictMeSession?: RestrictMeSession;
  runtimeConfig?: AgentConfig;
};

// Session TTL constants (in seconds)
const SESSION_TTL_DEFAULT = 900;  // 15 minutes
const SESSION_TTL_MIN = 60;       // 1 minute
const SESSION_TTL_MAX = 3600;     // 1 hour

const loadAgentConfigFile = (): AgentConfigFile => {
  try {
    const raw = fs.readFileSync(AGENT_CONFIG_PATH, 'utf-8');
    return JSON.parse(raw) as AgentConfigFile;
  } catch {
    return {};
  }
};

/**
 * Atomic file write using temp file + rename pattern.
 * Ensures the target file is never in a partially-written state.
 */
const atomicWriteFileSync = (filePath: string, content: string): void => {
  const tempPath = `${filePath}.tmp.${process.pid}`;
  fs.writeFileSync(tempPath, content, 'utf-8');
  fs.renameSync(tempPath, filePath);
};

const saveAgentConfigFile = (config: AgentConfigFile) => {
  ensureRuntimeDirExists();
  atomicWriteFileSync(AGENT_CONFIG_PATH, JSON.stringify(config, null, 2));
};

const persistExecutionMode = (mode: ExecutionMode) => {
  const config = loadAgentConfigFile();
  config.executionMode = mode;
  saveAgentConfigFile(config);
};

const persistSecurityMode = (mode: string) => {
  const config = loadAgentConfigFile();
  config.securityMode = normalizeSecurityMode(mode);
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

const persistRuntimeConfig = (config: AgentConfig) => {
  const file = loadAgentConfigFile();
  file.runtimeConfig = config;
  saveAgentConfigFile(file);
};

const parseAllowedPathsPayload = (value: unknown): {
  provided: boolean;
  paths?: string[];
  error?: string;
} => {
  if (value === undefined) {
    return { provided: false };
  }

  if (!Array.isArray(value)) {
    return { provided: true, error: 'allowedPaths must be an array' };
  }

  if (!value.every((entry) => typeof entry === 'string')) {
    return { provided: true, error: 'allowedPaths must contain only strings' };
  }

  const normalized = value
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  return {
    provided: true,
    paths: normalized.length > 0 ? normalized : undefined,
  };
};

/**
 * Load RESTRICT_ME session state, checking for expiry.
 * If session is expired, auto-deactivates and persists.
 */
const loadRestrictMeSession = (): RestrictMeSession | undefined => {
  const config = loadAgentConfigFile();
  const session = config.restrictMeSession;

  if (!session || !session.active) {
    return undefined;
  }

  // Check expiry
  const now = new Date();
  const expiresAt = new Date(session.expiresAt);
  if (now >= expiresAt) {
    // Session expired - auto-deactivate and persist
    persistRestrictMeSession(undefined);
    return undefined;
  }

  return session;
};

const persistRestrictMeSession = (session: RestrictMeSession | undefined) => {
  const config = loadAgentConfigFile();
  config.restrictMeSession = session;
  saveAgentConfigFile(config);
};

/**
 * Check if write session is currently active (not expired).
 */
const isWriteSessionActive = (): boolean => {
  const session = loadRestrictMeSession();
  return session !== undefined && session.active;
};

/**
 * Get write session expiresAt (null if no active session).
 */
const getWriteSessionExpiresAt = (): string | null => {
  const session = loadRestrictMeSession();
  return session?.expiresAt ?? null;
};

/**
 * Clamp TTL to valid bounds.
 */
const clampTtl = (ttl: number | undefined): number => {
  const value = ttl ?? SESSION_TTL_DEFAULT;
  return Math.max(SESSION_TTL_MIN, Math.min(SESSION_TTL_MAX, value));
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
  try {
    const normalized = normalizeSecurityMode(config.securityMode ?? undefined);
    persistSecurityMode(normalized);
    return normalized;
  } catch (error) {
    console.error('Invalid security mode in agent config:', (error as Error).message);
    persistSecurityMode(DEFAULT_SECURITY_MODE);
    return DEFAULT_SECURITY_MODE;
  }
};

let executionMode: ExecutionMode = loadExecutionMode();
let securityMode: SecurityMode = loadSecurityMode();
let allowedPaths: string[] | undefined = loadAllowedPaths();
let currentConfig: AgentConfig | null = null;
let runtime: RuntimeManager | null = null;

type RuntimeFactory = (
  config: AgentConfig,
  provider: LLMProvider,
  channel: MessagingChannel,
) => RuntimeManager;

const createDefaultRuntime: RuntimeFactory = (config, provider, channel) =>
  new RuntimeManager(config, provider, channel);

let runtimeFactory: RuntimeFactory = createDefaultRuntime;

const overrideRuntimeFactory = (factory: RuntimeFactory) => {
  runtimeFactory = factory;
};

const resetRuntimeFactory = () => {
  runtimeFactory = createDefaultRuntime;
};

let gatewayPreflight = runGatewayPreflight;

const overrideGatewayPreflight = (fn: typeof runGatewayPreflight) => {
  gatewayPreflight = fn;
};

const resetGatewayPreflight = () => {
  gatewayPreflight = runGatewayPreflight;
};

const warnings: RuntimeWarning[] = [];
const addWarning = (warning: RuntimeWarning) => {
  warnings.unshift(warning);
  if (warnings.length > 50) {
    warnings.pop();
  }
};

const resetAgentState = () => {
  currentConfig = null;
  runtime = null;
  warnings.length = 0;
  allowedPaths = loadAllowedPaths();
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

// =============================================================================
// Policy Audit Logging
// =============================================================================

/**
 * Append an audit entry for a policy decision.
 */
function logPolicyDecision(
  decision: PolicyDecision,
  context: TriggerContext,
  wasApplied: boolean,
  error?: string
): void {
  const entry: PolicyAuditEntry = {
    timestamp: new Date().toISOString(),
    decisionId: decision.decisionId,
    reasonCode: decision.reasonCode,
    action: decision.action,
    requiresConfirmation: decision.requiresConfirmation,
    autoFixMode: context.autoFixMode,
    enterpriseLockMode: context.enterpriseLockMode,
    hardeningContext: context.hardeningContext,
    attemptNumber: decision.attemptNumber ?? 0,
    wasApplied,
    error,
  };

  try {
    ensureRuntimeDirExists();
    fs.appendFileSync(POLICY_AUDIT_PATH, JSON.stringify(entry) + '\n', 'utf-8');
  } catch {
    console.error('[policy] Failed to write audit log');
  }
}

// =============================================================================
// Policy Helpers
// =============================================================================

/**
 * Build hardening context from current config.
 */
function buildHardeningContext(): HardeningContext {
  return {
    readOnlyRootFs: currentConfig?.readOnlyRootFs ?? false,
    hardenCapabilities: currentConfig?.hardenCapabilities ?? false,
    resourceLimits: currentConfig?.resourceLimits,
  };
}

/**
 * Build trigger context for policy evaluation.
 */
function buildTriggerContext(autoFixMode: AutoFixMode): TriggerContext {
  return {
    hardeningContext: buildHardeningContext(),
    errorCode: 'HARDENING_LIKELY_TOO_STRICT',
    autoFixMode,
    enterpriseLockMode: ENTERPRISE_LOCK_MODE,
  };
}

/**
 * Apply a policy action to the current config.
 * Returns true if action was applied successfully.
 */
function applyPolicyAction(decision: PolicyDecision): boolean {
  if (!currentConfig || decision.action === 'no_action') {
    return false;
  }

  // Create backup before making changes
  const snapshot: HardeningConfigSnapshot = {
    readOnlyRootFs: currentConfig.readOnlyRootFs,
    hardenCapabilities: currentConfig.hardenCapabilities,
    resourceLimits: currentConfig.resourceLimits,
    tmpfsPaths: currentConfig.tmpfsPaths,
  };
  const backupResult = createBackup(snapshot);
  if (!backupResult.success) {
    console.error('[policy] Failed to create backup before auto-relax');
    return false;
  }

  // Record the action toggle for flip-flop detection
  const policyState = loadPolicyState();
  const updatedState = recordActionToggle(
    recordAttempt(policyState, decision.action),
    decision.action
  );
  savePolicyState(updatedState);

  // Apply the action
  switch (decision.action) {
    case 'disable_readonly_rootfs':
      currentConfig = { ...currentConfig, readOnlyRootFs: false };
      return true;

    case 'disable_capability_hardening':
      currentConfig = { ...currentConfig, hardenCapabilities: false };
      return true;

    case 'relax_resource_limits':
      // Remove limits entirely (safest relaxation)
      currentConfig = { ...currentConfig, resourceLimits: undefined };
      return true;

    case 'add_tmpfs_path':
      // Policy engine restricts this to /var/tmp only (allowlist enforced at policy level)
      // Add /var/tmp to existing tmpfsPaths or create new array
      const existingPaths = currentConfig.tmpfsPaths ?? [];
      if (!existingPaths.includes('/var/tmp')) {
        currentConfig = { ...currentConfig, tmpfsPaths: [...existingPaths, '/var/tmp'] };
      }
      return true;

    case 'revert_to_backup':
      const restoreResult = restoreBackup();
      if (restoreResult.success && restoreResult.restored) {
        currentConfig = {
          ...currentConfig,
          readOnlyRootFs: restoreResult.restored.readOnlyRootFs,
          hardenCapabilities: restoreResult.restored.hardenCapabilities,
          resourceLimits: restoreResult.restored.resourceLimits,
          tmpfsPaths: restoreResult.restored.tmpfsPaths,
        };
        return true;
      }
      return false;

    default:
      return false;
  }
}

/**
 * Build a structured API error response from a RuntimeError.
 * Handles HARDENING_LIKELY_TOO_STRICT specially to include diagnostic info and policy decision.
 */
function buildRuntimeErrorResponse(
  error: RuntimeError,
  policyDecision?: PolicyDecision
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    ok: false,
    code: error.code,
    message: error.message,
    error: error.message, // Duplicate for frontend compatibility (checks error || message)
  };

  if (error.output) {
    base.output = error.output;
  }

  if (error.dockerComposeFailure) {
    base.dockerComposeFailure = error.dockerComposeFailure;
  }

  // Enrich response for hardening-related errors
  if (error.code === 'HARDENING_LIKELY_TOO_STRICT' && error.hardeningDiagnostic) {
    const diag = error.hardeningDiagnostic;
    base.detail = diag.detail;
    base.hardeningContext = diag.enabledOptions;
    base.suggestedActions = diag.suggestedActions;

    // Include underlying error info
    if (error.underlyingError) {
      base.underlyingError = {
        code: error.underlyingError.code,
        message: error.underlyingError.message,
      };
    }

    // Include policy decision if provided
    if (policyDecision) {
      base.policyDecision = {
        decisionId: policyDecision.decisionId,
        action: policyDecision.action,
        reasonCode: policyDecision.reasonCode,
        requiresConfirmation: policyDecision.requiresConfirmation,
        confirmationCopy: policyDecision.confirmationCopy,
        allAvailableActions: policyDecision.allAvailableActions,
        attemptNumber: policyDecision.attemptNumber,
        maxAttempts: policyDecision.maxAttempts,
        cooldownRemainingMs: policyDecision.cooldownRemainingMs,
      };
    }
  }

  return base;
}

app.get('/status', (req, res) => {
  const session = loadRestrictMeSession();
  res.json({
    running: Boolean(runtime),
    mode: executionMode,
    securityMode: securityMode,
    allowedPaths: allowedPaths || [],
    writeSessionActive: session?.active ?? false,
    writeSessionExpiresAt: session?.expiresAt ?? null,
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
  let nextMode: SecurityMode;
  try {
    nextMode = normalizeSecurityMode(req.body.securityMode);
  } catch (error) {
    res.status(400).json({
      error: 'invalid security mode',
      detail: (error as Error).message,
    });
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
    // Reset policy state for new epoch - securityMode is a security-relevant config change
    const policyState = loadPolicyState();
    savePolicyState(resetForNewEpoch(policyState));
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
    // Reset policy state for new epoch - allowedPaths is a security-relevant config change
    const policyState = loadPolicyState();
    savePolicyState(resetForNewEpoch(policyState));
  }

  res.json({
    success: true,
    allowedPaths: allowedPaths || [],
    changed: changed,
  });
});

// =============================================================================
// RESTRICT_ME Session Endpoints (PR-5)
// =============================================================================

app.get('/restrict-me/session', (req, res) => {
  const session = loadRestrictMeSession();
  res.json({
    active: session?.active ?? false,
    expiresAt: session?.expiresAt ?? null,
    securityMode: securityMode,
  });
});

app.post('/restrict-me/start-write-session', authRequired, (req, res) => {
  // Check security mode
  if (securityMode !== 'RESTRICT_ME') {
    res.status(400).json({
      success: false,
      error: {
        code: 'WRONG_SECURITY_MODE',
        message: 'Write sessions only apply to RESTRICT_ME mode',
      },
      currentMode: securityMode,
    });
    return;
  }

  // Block if runtime is running (safest approach - option A)
  // IMPORTANT: Do not allow session changes while running without implementing
  // auto-restart or live remount. Mounts are baked into the container at start time.
  if (runtime) {
    res.status(409).json({
      success: false,
      error: {
        code: 'RUNTIME_RUNNING',
        message: 'Cannot start write session while runtime is running. Stop the runtime first.',
      },
      restartRequired: true,
    });
    return;
  }

  // Calculate expiry with clamped TTL
  const ttlSeconds = clampTtl(req.body.ttlSeconds);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);

  const session: RestrictMeSession = {
    active: true,
    expiresAt: expiresAt.toISOString(),
  };
  persistRestrictMeSession(session);

  res.json({
    success: true,
    active: true,
    expiresAt: session.expiresAt,
    ttlSeconds: ttlSeconds,
    restartRequired: false, // Runtime not running, so no restart needed
  });
});

app.post('/restrict-me/stop-write-session', authRequired, (req, res) => {
  // Block if runtime is running (safest approach - option A)
  // IMPORTANT: Do not allow session changes while running without implementing
  // auto-restart or live remount. Mounts are baked into the container at start time.
  if (runtime) {
    res.status(409).json({
      success: false,
      error: {
        code: 'RUNTIME_RUNNING',
        message: 'Cannot stop write session while runtime is running. Stop the runtime first.',
      },
      restartRequired: true,
    });
    return;
  }

  persistRestrictMeSession(undefined);

  res.json({
    success: true,
    active: false,
    restartRequired: false, // Runtime not running, so no restart needed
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

  // Extract autoFixMode from request (default: 'off')
  const autoFixMode: AutoFixMode = req.body.autoFixMode ?? 'off';

  // Run gateway config preflight before starting runtime
  const preflightResult = gatewayPreflight();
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

  try {
    runtime = runtimeFactory(currentConfig, provider, channel);
    await attachGuidedModeIfNeeded(runtime);
    runtime.start();

    // Perform initial health check with retry logic
    // This catches early startup failures including hardening issues
    await runtime.healthCheck();

    res.json({ success: true, preflight: preflightResult });
  } catch (error) {
    // Clean up runtime on failure
    runtime = null;

    if (error instanceof RuntimeError) {
      // If hardening error, evaluate policy
      let policyDecision: PolicyDecision | undefined;

      if (error.code === 'HARDENING_LIKELY_TOO_STRICT') {
        const triggerContext = buildTriggerContext(autoFixMode);
        const policyState = loadPolicyState();
        policyDecision = evaluateAutoRelaxPolicy(triggerContext, policyState);

        // Log the decision
        logPolicyDecision(policyDecision, triggerContext, false);

        // If action can be auto-applied (no confirmation required), apply it
        if (policyDecision.action !== 'no_action' && !policyDecision.requiresConfirmation) {
          const applied = applyPolicyAction(policyDecision);
          logPolicyDecision(policyDecision, triggerContext, applied);

          if (applied) {
            // Retry start with modified config
            try {
              runtime = runtimeFactory(currentConfig!, provider, channel);
              await attachGuidedModeIfNeeded(runtime);
              runtime.start();
              await runtime.healthCheck();

              res.json({
                success: true,
                preflight: preflightResult,
                autoRelaxApplied: {
                  action: policyDecision.action,
                  decisionId: policyDecision.decisionId,
                },
              });
              return;
            } catch (retryError) {
              // Clean up on retry failure
              runtime = null;
              // Fall through to return original error with policy decision
            }
          }
        }
      }

      const statusCode = error.code === 'HARDENING_LIKELY_TOO_STRICT' ? 500 : 400;
      res.status(statusCode).json(buildRuntimeErrorResponse(error, policyDecision));
    } else {
      res.status(500).json({
        ok: false,
        code: 'UNKNOWN_ERROR',
        message: error instanceof Error ? error.message : 'Unknown error during startup',
      });
    }
  }
});

app.post('/stop', authRequired, (req, res) => {
  runtime?.stop();
  runtime = null;
  res.json({ success: true });
});

app.post('/restart', authRequired, async (req, res) => {
  // Extract autoFixMode from request (default: 'off')
  const autoFixMode: AutoFixMode = req.body.autoFixMode ?? 'off';

  // Run gateway config preflight before restarting runtime
  const preflightResult = gatewayPreflight();
  if (!preflightResult.ok) {
    res.status(400).json({
      ok: false,
      code: 'PREFLIGHT_FAILED',
      message: preflightResult.error || 'Gateway config preflight failed',
      details: preflightResult,
    });
    return;
  }

  if (!runtime) {
    res.status(400).json({ ok: false, code: 'NOT_RUNNING', message: 'Runtime is not running' });
    return;
  }

  try {
    runtime.restart();

    // Perform health check after restart
    await runtime.healthCheck();

    res.json({ success: true, preflight: preflightResult });
  } catch (error) {
    if (error instanceof RuntimeError) {
      // If hardening error, evaluate policy
      let policyDecision: PolicyDecision | undefined;

      if (error.code === 'HARDENING_LIKELY_TOO_STRICT') {
        const triggerContext = buildTriggerContext(autoFixMode);
        const policyState = loadPolicyState();
        policyDecision = evaluateAutoRelaxPolicy(triggerContext, policyState);

        // Log the decision
        logPolicyDecision(policyDecision, triggerContext, false);

        // If action can be auto-applied (no confirmation required), apply it
        if (policyDecision.action !== 'no_action' && !policyDecision.requiresConfirmation) {
          const applied = applyPolicyAction(policyDecision);
          logPolicyDecision(policyDecision, triggerContext, applied);

          if (applied && runtime) {
            // Retry restart with modified config
            try {
              runtime.restart();
              await runtime.healthCheck();

              res.json({
                success: true,
                preflight: preflightResult,
                autoRelaxApplied: {
                  action: policyDecision.action,
                  decisionId: policyDecision.decisionId,
                },
              });
              return;
            } catch {
              // Fall through to return original error with policy decision
            }
          }
        }
      }

      const statusCode = error.code === 'HARDENING_LIKELY_TOO_STRICT' ? 500 : 400;
      res.status(statusCode).json(buildRuntimeErrorResponse(error, policyDecision));
    } else {
      res.status(500).json({
        ok: false,
        code: 'UNKNOWN_ERROR',
        message: error instanceof Error ? error.message : 'Unknown error during restart',
      });
    }
  }
});

app.get('/logs', (req, res) => {
  res.json({ logs: [] });
});

// =============================================================================
// Policy Endpoints
// =============================================================================

/**
 * Get current policy state (for debugging/monitoring).
 */
app.get('/policy/state', (req, res) => {
  const state = loadPolicyState();
  const backupInfo = getBackupInfo();
  res.json({
    state,
    backupAvailable: backupInfo !== null,
    backupTimestamp: backupInfo?.createdAt ?? null,
    enterpriseLockMode: ENTERPRISE_LOCK_MODE,
  });
});

/**
 * Confirm or deny a policy decision.
 * This endpoint is called when the user responds to a confirmation prompt.
 */
app.post('/policy/confirm', authRequired, async (req, res) => {
  const { decisionId, approved, grantBlanketConsent: grantConsent } = req.body;

  if (!decisionId || typeof approved !== 'boolean') {
    res.status(400).json({
      ok: false,
      error: 'decisionId and approved (boolean) are required',
    });
    return;
  }

  // Validate we have a config to work with
  if (!currentConfig) {
    res.status(400).json({
      ok: false,
      error: 'No config loaded',
    });
    return;
  }

  // Get current policy state
  let policyState = loadPolicyState();

  // Grant blanket consent if requested and approved
  if (approved && grantConsent) {
    policyState = grantBlanketConsent(policyState);
    savePolicyState(policyState);
  }

  if (!approved) {
    res.json({
      ok: true,
      action: 'denied',
      message: 'Policy action denied by user',
    });
    return;
  }

  // Re-evaluate policy to get current decision
  const triggerContext = buildTriggerContext('ask');
  const decision = evaluateAutoRelaxPolicy(triggerContext, policyState);

  // Apply the action
  const applied = applyPolicyAction(decision);
  logPolicyDecision(decision, triggerContext, applied);

  if (!applied) {
    res.status(500).json({
      ok: false,
      error: 'Failed to apply policy action',
    });
    return;
  }

  // Try to restart with the new config
  const provider = resolveProvider(currentConfig.providerId);
  const channel = resolveChannel(currentConfig.channelId);

  if (!provider || !channel) {
    res.status(400).json({
      ok: false,
      error: 'provider/channel not found',
    });
    return;
  }

  try {
    // Stop existing runtime if running
    if (runtime) {
      runtime.stop();
      runtime = null;
    }

    runtime = runtimeFactory(currentConfig, provider, channel);
    await attachGuidedModeIfNeeded(runtime);
    runtime.start();
    await runtime.healthCheck();

    res.json({
      ok: true,
      action: 'applied',
      decisionId: decision.decisionId,
      appliedAction: decision.action,
    });
  } catch (error) {
    runtime = null;

    if (error instanceof RuntimeError) {
      res.status(500).json({
        ok: false,
        error: 'Runtime failed after applying policy action',
        runtimeError: buildRuntimeErrorResponse(error),
      });
    } else {
      res.status(500).json({
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }
});

/**
 * Revert to backup configuration.
 */
app.post('/policy/revert', authRequired, async (req, res) => {
  const restoreResult = restoreBackup();

  if (!restoreResult.success || !restoreResult.restored) {
    res.status(400).json({
      ok: false,
      error: restoreResult.error ?? 'No backup available',
    });
    return;
  }

  if (!currentConfig) {
    res.status(400).json({
      ok: false,
      error: 'No config loaded',
    });
    return;
  }

  // Apply restored config
  currentConfig = {
    ...currentConfig,
    readOnlyRootFs: restoreResult.restored.readOnlyRootFs,
    hardenCapabilities: restoreResult.restored.hardenCapabilities,
    resourceLimits: restoreResult.restored.resourceLimits,
  };

  // Reset policy state for new epoch
  const policyState = loadPolicyState();
  savePolicyState(resetForNewEpoch(policyState));

  res.json({
    ok: true,
    restored: restoreResult.restored,
  });
});

/**
 * Clear policy state (reset attempt counts, cooldowns, consent).
 */
app.post('/policy/reset', authRequired, (req, res) => {
  const policyState = loadPolicyState();
  savePolicyState(resetForNewEpoch(policyState));
  clearBackup();

  res.json({
    ok: true,
    message: 'Policy state reset',
  });
});

app.post('/config', authRequired, (req, res) => {
  const configPayload = req.body as AgentConfig;

  if (!configPayload.providerId || !configPayload.channelId) {
    res.status(400).json({
      success: false,
      error: 'providerId and channelId are required',
    });
    return;
  }

  const provider = resolveProvider(configPayload.providerId);
  const channel = resolveChannel(configPayload.channelId);

  if (!provider || !channel) {
    res.status(400).json({
      success: false,
      error: 'provider/channel not found',
    });
    return;
  }

  const allowedPathsPayload = parseAllowedPathsPayload(configPayload.allowedPaths);
  if (allowedPathsPayload.error) {
    res.status(400).json({
      success: false,
      error: allowedPathsPayload.error,
    });
    return;
  }

  const effectiveAllowedPaths = allowedPathsPayload.provided
    ? allowedPathsPayload.paths
    : allowedPaths;

  if (allowedPathsPayload.provided) {
    allowedPaths = effectiveAllowedPaths;
    persistAllowedPaths(allowedPaths);
  }

  const runtimeConfig: AgentConfig = {
    providerId: configPayload.providerId,
    providerConfig: configPayload.providerConfig ?? {},
    channelId: configPayload.channelId,
    channelConfig: configPayload.channelConfig ?? {},
    executionMode,
    securityMode,
    allowedPaths: effectiveAllowedPaths,
    writeSessionActive: isWriteSessionActive(),
    writeSessionExpiresAt: getWriteSessionExpiresAt(),
    unrestrictedMounts: configPayload.unrestrictedMounts,
    workspacePath: configPayload.workspacePath,
    resourceLimits: configPayload.resourceLimits,
    hardenCapabilities: configPayload.hardenCapabilities,
    readOnlyRootFs: configPayload.readOnlyRootFs,
    tmpfsPaths: configPayload.tmpfsPaths,
  };

  currentConfig = runtimeConfig;
  persistRuntimeConfig(runtimeConfig);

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

// =============================================================================
// Provider API Key Endpoints
// =============================================================================

const getProviderKeyName = (providerId: string): string =>
  `provider-api-key:${providerId}`;

app.post('/provider/api-key', authRequired, async (req, res) => {
  const { providerId, apiKey } = req.body;

  if (!providerId || typeof providerId !== 'string') {
    res.status(400).json({ error: 'providerId is required' });
    return;
  }

  if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length === 0) {
    res.status(400).json({ error: 'apiKey is required and must not be empty' });
    return;
  }

  try {
    await saveSecret(getProviderKeyName(providerId), apiKey.trim());
    res.json({ success: true });
  } catch (error) {
    console.error('[provider] Failed to save API key');
    res.status(500).json({ error: 'Failed to save API key' });
  }
});

app.get('/provider/status', async (req, res) => {
  const providerId = req.query.providerId as string;

  if (!providerId) {
    res.status(400).json({ error: 'providerId query param is required' });
    return;
  }

  try {
    const configured = await hasSecret(getProviderKeyName(providerId));
    res.json({ providerId, configured });
  } catch (error) {
    console.error('[provider] Failed to check API key status');
    res.status(500).json({ error: 'Failed to check status' });
  }
});

app.post('/provider/test', authRequired, async (req, res) => {
  const { providerId, apiKey } = req.body;

  if (!providerId || !apiKey) {
    res.status(400).json({ error: 'providerId and apiKey are required' });
    return;
  }

  // For now, do a simple format validation
  // TODO: Add provider-specific API calls for real validation
  const provider = resolveProvider(providerId);
  if (!provider) {
    res.json({ valid: false, error: 'Unknown provider' });
    return;
  }

  // Basic format check - doesn't expose key in error
  if (apiKey.length < 10) {
    res.json({ valid: false, error: 'Invalid key format' });
    return;
  }

  // TODO: Make actual API call to validate
  // For now, assume valid if format looks OK
  res.json({ valid: true });
});

app.delete('/provider/api-key', authRequired, async (req, res) => {
  const { providerId } = req.body;

  if (!providerId) {
    res.status(400).json({ error: 'providerId is required' });
    return;
  }

  try {
    await deleteSecret(getProviderKeyName(providerId));
    res.json({ success: true });
  } catch (error) {
    console.error('[provider] Failed to delete API key');
    res.status(500).json({ error: 'Failed to delete API key' });
  }
});

// Export for testing
export {
  agentToken,
  overrideRuntimeFactory,
  resetRuntimeFactory,
  overrideGatewayPreflight,
  resetGatewayPreflight,
  resetAgentState,
};
export default app;
