export type RouteSection = 'setup' | 'run' | 'activity' | 'advanced';

export interface Route {
  id: string;
  label: string;
  section: RouteSection;
  path?: string;
  devOnly?: boolean;
  placeholder?: boolean;
}

export const routes: Route[] = [
  // Setup section
  { id: 'security', label: 'Security', section: 'setup', path: '/security' },
  { id: 'providers', label: 'Provider', section: 'setup', path: '/providers', placeholder: true },
  { id: 'channels', label: 'Channel', section: 'setup', path: '/channels', placeholder: true },

  // Run section
  { id: 'status', label: 'Status', section: 'run', path: '/status', placeholder: true },
  { id: 'execution-mode', label: 'Execution Mode', section: 'run', path: '/execution-mode' },

  // Activity section
  { id: 'activity', label: 'Warnings', section: 'activity', path: '/activity' },
  { id: 'logs', label: 'Logs', section: 'activity', path: '/logs', placeholder: true },

  // Advanced section (dev only)
  { id: 'diagnostics', label: 'Diagnostics', section: 'advanced', path: '/diagnostics', devOnly: true },
  { id: 'updates', label: 'Updates', section: 'advanced', path: '/updates', devOnly: true, placeholder: true },
];

export const sections: { id: RouteSection; label: string }[] = [
  { id: 'setup', label: 'Setup' },
  { id: 'run', label: 'Run' },
  { id: 'activity', label: 'Activity' },
  { id: 'advanced', label: 'Advanced' },
];

export function getRoutesBySection(section: RouteSection, includeDevOnly: boolean = false): Route[] {
  return routes.filter(
    (route) => route.section === section && (includeDevOnly || !route.devOnly)
  );
}
