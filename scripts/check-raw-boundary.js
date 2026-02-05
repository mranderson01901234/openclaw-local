const fs = require('fs');
const path = require('path');

const ROOT_DIR = process.cwd();

const FILES_TO_CHECK = [
  'apps/agent/src/server.ts',
  'packages/runtime/runtime-manager.ts',
];

const forbiddenPattern = /guardrails/;

const violations = [];

FILES_TO_CHECK.forEach((relativePath) => {
  const absolutePath = path.join(ROOT_DIR, relativePath);
  if (!fs.existsSync(absolutePath)) {
    violations.push(`${relativePath} missing`);
    return;
  }
  const content = fs.readFileSync(absolutePath, 'utf-8');
  if (forbiddenPattern.test(content)) {
    violations.push(`${relativePath} imports guardrails directly`);
  }
});

if (violations.length > 0) {
  console.error('Raw import boundary violations detected:');
  violations.forEach((violation) => console.error(`- ${violation}`));
  process.exit(1);
}

console.log('Raw import boundary check passed.');
