import { ContainerSnapshot, PortBinding, MountInfo } from './inspect';

export type ParityDiffType = 'image' | 'port' | 'env' | 'mount';

export type ParityDiff = {
  type: ParityDiffType;
  message: string;
  details?: Record<string, unknown>;
};

export type ParityReport = {
  pass: boolean;
  diffs: ParityDiff[];
};

const buildPortKey = (binding: PortBinding) =>
  `${binding.hostIp}:${binding.hostPort}->${binding.containerPort}/${binding.protocol}`;

const comparePorts = (actual: PortBinding[], reference: PortBinding[]): ParityDiff[] => {
  const diffs: ParityDiff[] = [];
  const actualMap = new Map(actual.map((binding) => [buildPortKey(binding), binding]));
  const referenceMap = new Map(reference.map((binding) => [buildPortKey(binding), binding]));

  referenceMap.forEach((binding, key) => {
    if (!actualMap.has(key)) {
      diffs.push({
        type: 'port',
        message: `Missing port binding ${key}`,
        details: { expected: binding },
      });
    }
  });

  actualMap.forEach((binding, key) => {
    if (!referenceMap.has(key)) {
      diffs.push({
        type: 'port',
        message: `Extra port binding ${key}`,
        details: { actual: binding },
      });
    }
  });

  return diffs;
};

const compareEnv = (actual: Record<string, string>, reference: Record<string, string>): ParityDiff[] => {
  const diffs: ParityDiff[] = [];
  const keys = new Set([...Object.keys(actual), ...Object.keys(reference)]);
  keys.forEach((key) => {
    const actualValue = actual[key];
    const referenceValue = reference[key];
    if (referenceValue === undefined) {
      diffs.push({
        type: 'env',
        message: `Unexpected env var ${key}`,
        details: { actual: actualValue },
      });
    } else if (actualValue === undefined) {
      diffs.push({
        type: 'env',
        message: `Missing env var ${key}`,
        details: { expected: referenceValue },
      });
    } else if (actualValue !== referenceValue) {
      diffs.push({
        type: 'env',
        message: `Env var ${key} mismatch`,
        details: { expected: referenceValue, actual: actualValue },
      });
    }
  });
  return diffs;
};

const compareMounts = (actual: MountInfo[], reference: MountInfo[]): ParityDiff[] => {
  const diffs: ParityDiff[] = [];
  const keyBuilder = (mount: MountInfo) => `${mount.source}->${mount.destination}`;
  const actualSet = new Set(actual.map(keyBuilder));
  const referenceSet = new Set(reference.map(keyBuilder));

  reference.forEach((mount) => {
    if (!actualSet.has(keyBuilder(mount))) {
      diffs.push({
        type: 'mount',
        message: `Missing mount ${mount.source}->${mount.destination}`,
        details: mount,
      });
    }
  });

  actual.forEach((mount) => {
    if (!referenceSet.has(keyBuilder(mount))) {
      diffs.push({
        type: 'mount',
        message: `Extra mount ${mount.source}->${mount.destination}`,
        details: mount,
      });
    }
  });

  return diffs;
};

export const diffSnapshots = (
  actual: ContainerSnapshot | null,
  reference: ContainerSnapshot,
): ParityDiff[] => {
  if (!actual) {
    return [
      {
        type: 'image',
        message: 'Container missing; cannot verify image metadata.',
        details: { expected: reference.image },
      },
      {
        type: 'port',
        message: 'Container missing; no ports exposed locally.',
      },
      {
        type: 'env',
        message: 'Container missing; env vars unavailable.',
      },
      {
        type: 'mount',
        message: 'Container missing; mounts unavailable.',
      },
    ];
  }

  const diffs: ParityDiff[] = [];
  if (actual.image.tag !== reference.image.tag || actual.image.digest !== reference.image.digest) {
    diffs.push({
      type: 'image',
      message: 'Image tag or digest differs from upstream reference.',
      details: {
        expected: reference.image,
        actual: actual.image,
      },
    });
  }

  diffs.push(...comparePorts(actual.ports, reference.ports));
  diffs.push(...compareEnv(actual.env, reference.env));
  diffs.push(...compareMounts(actual.mounts, reference.mounts));

  return diffs;
};
