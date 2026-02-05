import { spawnSync } from 'child_process';
import { RuntimeError } from './errors';

export type DockerCommandResult = {
  stdout: string;
  stderr: string;
  status: number | null;
  error?: Error;
};

export const runDockerCommand = (args: string[]): DockerCommandResult => {
  return spawnSync('docker', args, {
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
};

export const ensureDockerCli = (): void => {
  const result = runDockerCommand(['version', '--format', '{{.Server.Version}}']);
  if (result.error) {
    const errorCode = (result.error as NodeJS.ErrnoException).code;
    if (errorCode === 'ENOENT') {
      throw new RuntimeError('DOCKER_NOT_INSTALLED', 'Docker CLI not found on PATH', result.error.message);
    }
    throw new RuntimeError('DOCKER_NOT_INSTALLED', 'Docker CLI invocation failed', result.error.message);
  }
  if (result.status !== 0) {
    throw new RuntimeError('DOCKER_NOT_INSTALLED', 'Docker CLI returned a non-zero status', result.stderr || result.stdout);
  }
};

export const ensureDockerDaemon = (): { raw: string; info: Record<string, unknown> } => {
  const result = runDockerCommand(['info', '--format', '{{json .}}']);
  if (result.status !== 0) {
    throw new RuntimeError('DOCKER_NOT_RUNNING', 'Docker daemon is not running', result.stderr || result.stdout);
  }
  let info: Record<string, unknown> = {};
  try {
    info = JSON.parse(result.stdout || '{}');
  } catch (parseError) {
    info = {};
  }
  return { raw: result.stdout, info };
};

export const verifyWsl2Backend = (info: Record<string, unknown>): void => {
  const kernelVersion = String(info.KernelVersion || '');
  if (!kernelVersion.toLowerCase().includes('microsoft')) {
    throw new RuntimeError(
      'WSL2_NOT_ENABLED',
      'Docker is not running on the WSL2 backend',
      `KernelVersion=${kernelVersion}`,
    );
  }
};
