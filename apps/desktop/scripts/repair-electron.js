const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const desktopRoot = path.resolve(__dirname, '..');

const run = (command, args) => {
  const result = spawnSync(command, args, {
    cwd: repoRoot,
    encoding: 'utf-8',
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error(`Command failed: ${command} ${args.join(' ')}`);
  }
};

const removePath = (target) => {
  if (!fs.existsSync(target)) {
    console.log(`[repair] ${target} already removed.`);
    return;
  }
  fs.rmSync(target, { recursive: true, force: true });
  console.log(`[repair] Removed ${target}`);
};

const main = () => {
  if (!process.argv.includes('--yes')) {
    console.error('This command is destructive. Re-run with `--yes` to proceed.');
    process.exit(1);
  }

  console.log('[repair] Starting Electron repair workflow...');
  removePath(path.join(repoRoot, 'node_modules'));
  removePath(path.join(desktopRoot, 'node_modules'));
  run('pnpm', ['store', 'prune']);
  run('pnpm', ['install']);
  run('pnpm', ['--filter', 'openclaw-desktop', 'rebuild', 'electron']);
  console.log('[repair] Electron repair workflow complete.');
};

main();
