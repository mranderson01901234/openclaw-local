const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const repoRoot = path.resolve(__dirname, '..', '..', '..');
const desktopRoot = path.resolve(__dirname, '..');

const run = (command, args) =>
  spawnSync(command, args, {
    cwd: desktopRoot,
    encoding: 'utf-8',
    stdio: 'pipe',
  });

const checkPnpmVersion = () => {
  const result = run('pnpm', ['--version']);
  return {
    version: result.status === 0 ? result.stdout.trim() : 'not available',
    ok: result.status === 0,
    error: (result.stderr || result.stdout || '').trim(),
  };
};

const checkIgnoreScripts = () => {
  const result = run('pnpm', ['config', 'get', 'ignore-scripts']);
  return result.status === 0 && result.stdout.trim() === 'true';
};

const inspectIgnoreEnv = () =>
  process.env.npm_config_ignore_scripts === 'true' || process.env.PNPM_IGNORE_SCRIPTS === 'true';

const getNodeInfo = () => ({
  version: process.version,
  platform: process.platform,
});

const electronDistPaths = () => {
  const candidates = [];
  candidates.push(path.join(repoRoot, 'node_modules', 'electron', 'dist'));
  candidates.push(path.join(desktopRoot, 'node_modules', 'electron', 'dist'));
  const pnpmNodeModules = path.join(repoRoot, 'node_modules', '.pnpm');
  if (fs.existsSync(pnpmNodeModules)) {
    const entries = fs.readdirSync(pnpmNodeModules);
    entries.forEach((entry) => {
      if (!entry.startsWith('electron@')) {
        return;
      }
      const candidate = path.join(
        pnpmNodeModules,
        entry,
        'node_modules',
        'electron',
        'dist',
      );
      candidates.push(candidate);
    });
  }
  return candidates;
};

const electronDistExists = () =>
  electronDistPaths().some((candidate) => fs.existsSync(candidate));

const remediationCommands = [
  'pnpm config set ignore-scripts false',
  'rm -rf node_modules pnpm-lock.yaml',
  'pnpm store prune',
  'pnpm install',
  'pnpm --filter openclaw-desktop rebuild electron',
];

const printRemediation = () => {
  console.error('\nElectron preflight failed. Run these commands in order:');
  remediationCommands.forEach((cmd) => console.error(`  ${cmd}`));
  console.error('\nOptional mirror tip (don\'t export automatically):');
  console.error('  export ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"');
};

const preflight = () => {
  const pnpm = checkPnpmVersion();
  console.log(`[preflight] pnpm version: ${pnpm.version}`);
  const ignoreScripts = inspectIgnoreEnv() || checkIgnoreScripts();
  const nodes = getNodeInfo();
  console.log(`[preflight] Node ${nodes.version} on ${nodes.platform}`);
  const hasDist = electronDistExists();

  if (!hasDist || ignoreScripts || !pnpm.ok) {
    if (!pnpm.ok) {
      console.error('[preflight] pnpm CLI is unavailable or failed to run.');
    }
    if (ignoreScripts) {
      console.error('[preflight] script execution is disabled (ignore-scripts=true).');
    }
    if (!hasDist) {
      console.error('[preflight] electron/dist directory is missing.');
    }
    printRemediation();
    process.exit(1);
  }

  console.log('[preflight] Electron installation looks healthy.');
};

preflight();
