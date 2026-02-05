import fs from 'fs';
import path from 'path';
import { captureContainerSnapshot, ContainerSnapshot } from './inspect';
import { diffSnapshots, ParityDiff, ParityReport } from './diff';
import { isPortReachable } from '../network';
import { OPENCLAW_PORT } from '../constants';

const REFERENCE_PATH = path.resolve(process.cwd(), 'docs/upstream-reference.json');

const loadReference = (): ContainerSnapshot => {
  const raw = fs.readFileSync(REFERENCE_PATH, 'utf-8');
  return JSON.parse(raw) as ContainerSnapshot;
};

const healthDiffs = async (snapshot: ContainerSnapshot | null): Promise<ParityDiff[]> => {
  const diffs: ParityDiff[] = [];
  if (!snapshot || !snapshot.running) {
    diffs.push({
      type: 'port',
      message: 'OpenClaw container is not running locally.',
    });
    return diffs;
  }
  const reachable = await isPortReachable('127.0.0.1', OPENCLAW_PORT);
  if (!reachable) {
    diffs.push({
      type: 'port',
      message: `Port ${OPENCLAW_PORT} is unreachable from localhost.`,
    });
  }
  return diffs;
};

export const runParityCheck = async (): Promise<ParityReport> => {
  const reference = loadReference();
  const snapshot = captureContainerSnapshot();
  const diffs = diffSnapshots(snapshot, reference);
  const additional = await healthDiffs(snapshot);
  const combined = [...diffs, ...additional];
  return {
    pass: combined.length === 0,
    diffs: combined,
  };
};
