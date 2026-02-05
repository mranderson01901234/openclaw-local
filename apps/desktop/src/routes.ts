export type RouteSection = 'advanced';

export interface Route {
  id: string;
  label: string;
  section: RouteSection;
  devOnly?: boolean;
}

export const routes: Route[] = [
  // Only diagnostics remains as a full page (dev-only)
  { id: 'diagnostics', label: 'Diagnostics', section: 'advanced', devOnly: true },
];

export function getRouteById(id: string): Route | undefined {
  return routes.find((r) => r.id === id);
}
