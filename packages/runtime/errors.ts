export type RuntimeErrorCode =
  | 'DOCKER_NOT_INSTALLED'
  | 'DOCKER_NOT_RUNNING'
  | 'WSL2_NOT_ENABLED'
  | 'COMPOSE_FAILED'
  | 'PORT_UNREACHABLE'
  | 'PREFLIGHT_FAILED'
  | 'NO_ALLOWED_PATHS'
  | 'INVALID_ALLOWED_PATH'
  | 'FORBIDDEN_ALLOWED_PATH';

export class RuntimeError extends Error {
  constructor(
    public readonly code: RuntimeErrorCode,
    message: string,
    public readonly output?: string,
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
