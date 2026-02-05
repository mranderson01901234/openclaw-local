export const routes = [
  { id: 'status', label: 'Status', path: '/status' }, // TODO v1: show runtime KPIs + health cards
  { id: 'openclaw', label: 'OpenClaw', path: '/openclaw' }, // TODO v1: embed OpenClaw control webview
  { id: 'providers', label: 'Providers', path: '/providers' }, // TODO v1: provider selection + validation
  { id: 'channels', label: 'Channels', path: '/channels' }, // TODO v1: channel selection + metadata
  { id: 'execution-mode', label: 'Execution Mode', path: '/execution-mode' },
  { id: 'security', label: 'Security', path: '/security' }, // PR2: Security mode selector
  { id: 'activity', label: 'Activity', path: '/activity' }, // TODO v1: surfacing warnings + telemetry
  { id: 'logs', label: 'Logs', path: '/logs' }, // TODO v2: structured runtime logs + filters
  { id: 'updates', label: 'Updates', path: '/updates' }, // TODO v2: update channel + release notes
  { id: 'settings', label: 'Settings', path: '/settings' }, // TODO v1: configuration + developer toggles
  { id: 'diagnostics', label: 'Diagnostics', path: '/diagnostics' }, // TODO dev-only parity + diagnostics screen
];
