import fs from 'fs';
import { runDockerCommand } from '../docker';
import { RuntimeError } from '../errors';
import { COMPOSE_FILE_PATH, OPENCLAW_SERVICE_NAME } from '../constants';

export type PortBinding = {
  hostIp: string;
  hostPort: string;
  containerPort: string;
  protocol: string;
};

export type MountInfo = {
  type: string;
  source: string;
  destination: string;
  readOnly: boolean;
};

export type ContainerSnapshot = {
  containerId?: string;
  running: boolean;
  image: {
    tag: string;
    digest: string;
  };
  ports: PortBinding[];
  env: Record<string, string>;
  mounts: MountInfo[];
};

const parsePorts = (ports: Record<string, Array<{ HostIp?: string; HostPort?: string }> | null> | null) => {
  if (!ports) {
    return [];
  }
  const result: PortBinding[] = [];
  Object.entries(ports).forEach(([key, bindings]) => {
    const [containerPort, protocol = 'tcp'] = key.split('/');
    if (!bindings || !bindings.length) {
      result.push({
        hostIp: '',
        hostPort: '',
        containerPort,
        protocol,
      });
      return;
    }
    bindings.forEach((binding) => {
      result.push({
        hostIp: binding.HostIp || '',
        hostPort: binding.HostPort || '',
        containerPort,
        protocol,
      });
    });
  });
  return result;
};

const parseEnv = (env?: string[]) => {
  const result: Record<string, string> = {};
  env?.forEach((entry) => {
    const [key, ...rest] = entry.split('=');
    result[key] = rest.join('=');
  });
  return result;
};

type InspectRaw = {
  Config?: {
    Image?: string;
    Env?: string[];
  };
  Image?: string;
  RepoDigests?: string[];
  NetworkSettings?: {
    Ports?: Record<string, Array<{ HostIp?: string; HostPort?: string }> | null>;
  };
  Mounts?: Array<Record<string, unknown>>;
  State?: {
    Running?: boolean;
  };
};

const parseMounts = (mounts?: Array<Record<string, unknown>>) =>
  (mounts || []).map((mount) => {
    const readOnlyFlag =
      mount.ReadOnly ??
      (mount.RW === undefined ? false : !Boolean(mount.RW));
    return {
      type: String(mount.Type || ''),
      source: String(mount.Source || ''),
      destination: String(mount.Destination || ''),
      readOnly: Boolean(readOnlyFlag),
    };
  });

const parseImageInfo = (data: InspectRaw) => {
  const tag = String(data.Config?.Image || '');
  const digestEntry = Array.isArray(data.RepoDigests) ? data.RepoDigests[0] : undefined;
  const digest = digestEntry?.split('@')[1] || String(data.Image || '');
  return { tag, digest };
};

const getContainerId = (): string | null => {
  if (!fs.existsSync(COMPOSE_FILE_PATH)) {
    return null;
  }
  const ps = runDockerCommand(['compose', '-f', COMPOSE_FILE_PATH, 'ps', '-q', OPENCLAW_SERVICE_NAME]);
  if (ps.status !== 0) {
    throw new RuntimeError('COMPOSE_FAILED', 'docker compose ps failed', ps.stderr || ps.stdout);
  }
  const id = ps.stdout.trim();
  return id || null;
};

const inspectContainer = (containerId: string): ContainerSnapshot => {
  const inspectResult = runDockerCommand(['inspect', '--format', '{{json .}}', containerId]);
  if (inspectResult.status !== 0) {
    throw new RuntimeError('COMPOSE_FAILED', 'docker inspect failed', inspectResult.stderr || inspectResult.stdout);
  }
  const data = JSON.parse(inspectResult.stdout || '{}') as InspectRaw;
  return {
    containerId: containerId,
    running: Boolean(data.State?.Running),
    image: parseImageInfo(data),
    ports: parsePorts(data.NetworkSettings?.Ports || null),
    env: parseEnv(data.Config?.Env),
    mounts: parseMounts(data.Mounts),
  };
};

export const captureContainerSnapshot = (): ContainerSnapshot | null => {
  const containerId = getContainerId();
  if (!containerId) {
    return null;
  }
  return inspectContainer(containerId);
};

export const getRuntimeContainerId = (): string | null => getContainerId();
