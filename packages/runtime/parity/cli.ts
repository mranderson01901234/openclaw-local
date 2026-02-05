#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { captureContainerSnapshot } from './inspect';
import { runParityCheck } from './parity-check';

const REPORT_PATH = path.resolve(process.cwd(), 'docs/parity-report.latest.json');

type Command = 'inspect' | 'compare' | 'report';

const printSnapshot = (snapshot: unknown) => {
  console.log(JSON.stringify(snapshot, null, 2));
};

const handleInspect = () => {
  const snapshot = captureContainerSnapshot();
  printSnapshot(snapshot);
};

const handleCompare = async () => {
  const report = await runParityCheck();
  printSnapshot(report);
  if (!report.pass) {
    process.exitCode = 1;
  }
};

const handleReport = async () => {
  const report = await runParityCheck();
  const payload = {
    generatedAt: new Date().toISOString(),
    report,
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(payload, null, 2), 'utf-8');
  console.log(`Parity report written to ${REPORT_PATH}`);
  if (!report.pass) {
    process.exitCode = 1;
  }
};

const main = async () => {
  const rawCommand = process.argv[2];
  const command = (rawCommand && rawCommand.toLowerCase()) as Command | undefined;
  if (!command) {
    console.error('Missing command. Use inspect | compare | report');
    process.exit(1);
  }

  if (command === 'inspect') {
    handleInspect();
    return;
  }

  if (command === 'compare') {
    await handleCompare();
    return;
  }

  if (command === 'report') {
    await handleReport();
    return;
  }

  console.error(`Unknown command "${rawCommand}". Use inspect | compare | report`);
  process.exit(1);
};

main().catch((error) => {
  console.error('Parity CLI failure:', error);
  process.exit(1);
});
