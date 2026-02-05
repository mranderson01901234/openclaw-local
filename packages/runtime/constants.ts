import path from 'path';

export const RUNTIME_DIR = path.resolve(process.cwd(), '.openclaw-runtime');
export const COMPOSE_FILE_NAME = 'docker-compose.yaml';
export const COMPOSE_FILE_PATH = path.join(RUNTIME_DIR, COMPOSE_FILE_NAME);
export const OPENCLAW_IMAGE = 'openclaw/openclaw:1.0.0';
export const OPENCLAW_PORT = 8080;
export const OPENCLAW_SERVICE_NAME = 'openclaw';
