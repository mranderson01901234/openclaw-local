import fs from 'fs';
import { EventEmitter } from 'events';
import type { AgentConfig, ExecutionMode, SecurityMode } from '../contracts/agent';
import { LLMProvider, MessagingChannel } from '../contracts/types';
import { runDockerCommand, ensureDockerCli, ensureDockerDaemon, verifyWsl2Backend } from './docker';
import { RuntimeError } from './errors';
import {
  COMPOSE_FILE_PATH,
  OPENCLAW_IMAGE,
  OPENCLAW_PORT,
  RUNTIME_DIR,
} from './constants';
import { isPortReachable } from './network';
import { renderComposeYaml } from './compose';
import { validateAllowedPaths } from './path-validation';

type LifecyclePayload = {
  command?: string;
  output?: string;
  error?: string;
};

export class RuntimeManager {
  private readonly emitter = new EventEmitter();
  private composePath?: string;
  private readonly runtimeMode: ExecutionMode;
  private readonly securityMode: SecurityMode;
  private readonly allowedPaths?: string[];
  private validatedPaths?: string[];

  constructor(
    private readonly config: AgentConfig,
    private readonly provider: LLMProvider,
    private readonly channel: MessagingChannel,
  ) {
    this.runtimeMode = config.executionMode ?? 'raw';
    this.securityMode = config.securityMode ?? 'RAW';
    this.allowedPaths = config.allowedPaths;
    this.emitLifecycle('security-mode-acknowledged', {
      output: `[security] mode acknowledged: ${this.securityMode}`,
    });
  }

  getSecurityMode(): SecurityMode {
    return this.securityMode;
  }

  /**
   * Validate mount configuration for the current security mode.
   *
   * For RAW mode: No validation needed, returns undefined.
   * For RAW_RESTRICTED: Validates allowedPaths and returns sorted, validated paths.
   *
   * Throws PathValidationError on validation failure.
   */
  validateMountConfig(): string[] | undefined {
    if (this.securityMode !== 'RAW_RESTRICTED') {
      // RAW and RESTRICT_ME (future) don't need validation here
      return undefined;
    }

    // RAW_RESTRICTED requires validated paths
    const validated = validateAllowedPaths(this.allowedPaths);

    // Log effective paths for diagnostics
    this.emitLifecycle('mount-config-validated', {
      output: `[security] RAW_RESTRICTED validated paths: ${JSON.stringify(validated)}`,
    });

    return validated;
  }

  install() {
    this.ensureDockerReady();
    const pull = runDockerCommand(['pull', OPENCLAW_IMAGE]);
    this.emitLifecycle('install', {
      command: 'docker pull',
      output: pull.stdout,
      error: pull.stderr,
    });
    if (pull.status !== 0) {
      throw new RuntimeError('COMPOSE_FAILED', 'Failed to pull OpenClaw image', pull.stderr || pull.stdout);
    }
  }

  start() {
    // Validate mount config BEFORE docker operations
    // This ensures fail-fast behavior
    this.validatedPaths = this.validateMountConfig();

    this.ensureDockerReady();
    this.composePath = this.generateComposeFile();
    const up = runDockerCommand(['compose', '-f', this.composePath, 'up', '-d']);
    this.emitLifecycle('start', {
      command: 'docker compose up -d',
      output: up.stdout,
      error: up.stderr,
    });
    if (up.status !== 0) {
      throw new RuntimeError('COMPOSE_FAILED', 'docker compose up failed', up.stderr || up.stdout);
    }
  }

  stop() {
    this.ensureDockerReady();
    const composeFile = this.getOrCreateComposePath();
    const down = runDockerCommand(['compose', '-f', composeFile, 'down']);
    this.emitLifecycle('stop', {
      command: 'docker compose down',
      output: down.stdout,
      error: down.stderr,
    });
    if (down.status !== 0) {
      throw new RuntimeError('COMPOSE_FAILED', 'docker compose down failed', down.stderr || down.stdout);
    }
  }

  restart() {
    this.emitLifecycle('restart', { command: 'restart' });
    this.stop();
    this.start();
  }

  async healthCheck() {
    this.ensureDockerReady();
    const composeFile = this.getOrCreateComposePath();
    const ps = runDockerCommand(['compose', '-f', composeFile, 'ps', '-q']);
    if (ps.status !== 0) {
      throw new RuntimeError('COMPOSE_FAILED', 'docker compose ps failed', ps.stderr || ps.stdout);
    }
    if (!ps.stdout.trim()) {
      throw new RuntimeError('PORT_UNREACHABLE', 'OpenClaw container is not running', ps.stdout || ps.stderr);
    }
    const portOpen = await isPortReachable('127.0.0.1', OPENCLAW_PORT);
    if (!portOpen) {
      throw new RuntimeError('PORT_UNREACHABLE', `Port ${OPENCLAW_PORT} unreachable`, '');
    }
    const result = { healthy: true, timestamp: new Date().toISOString() };
    this.emitLifecycle('health-check', { output: JSON.stringify(result) });
    return result;
  }

  on(event: string, listener: (...args: unknown[]) => void) {
    this.emitter.on(event, listener);
  }

  private ensureDockerReady() {
    ensureDockerCli();
    const info = ensureDockerDaemon();
    verifyWsl2Backend(info.info);
  }

  private generateComposeFile(): string {
    const env = this.buildEnv();
    const compose = renderComposeYaml({
      env,
      securityMode: this.securityMode,
      allowedPaths: this.validatedPaths,
    });
    this.ensureRuntimeDirectory();
    const composeFile = COMPOSE_FILE_PATH;
    fs.writeFileSync(composeFile, compose, 'utf-8');
    return composeFile;
  }

  private getOrCreateComposePath(): string {
    if (this.composePath) {
      return this.composePath;
    }
    this.composePath = this.generateComposeFile();
    return this.composePath;
  }

  private buildEnv(): Record<string, string> {
    const providerEnv = this.coerceEnv(this.provider.buildRuntimeEnv(this.config.providerConfig));
    const channelEnv = this.coerceEnv(this.channel.buildRuntimeEnv(this.config.channelConfig));
    return {
      ...providerEnv,
      ...channelEnv,
      OPENCLAW_EXECUTION_MODE: this.runtimeMode,
      OPENCLAW_SECURITY_MODE: this.securityMode,
    };
  }

  private coerceEnv(values: Record<string, unknown>): Record<string, string> {
    const result: Record<string, string> = {};
    Object.entries(values).forEach(([key, value]) => {
      result[key] = String(value);
    });
    return result;
  }

  private ensureRuntimeDirectory() {
    fs.mkdirSync(RUNTIME_DIR, { recursive: true });
  }

  private emitLifecycle(event: string, payload: LifecyclePayload = {}) {
    this.emitter.emit(event, {
      event,
      mode: this.runtimeMode,
      timestamp: new Date().toISOString(),
      ...payload,
    });
  }
}
