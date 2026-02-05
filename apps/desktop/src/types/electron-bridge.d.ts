/**
 * TypeScript declarations for the Electron context bridge API.
 * Task-3: Shell + Drawer refactor - Window API type definitions.
 *
 * These types describe the `window.openclaw` object exposed by preload.ts
 * via Electron's contextBridge.exposeInMainWorld().
 */

/**
 * Rectangle bounds for positioning the runtime BrowserView.
 */
export interface RuntimeBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The OpenClaw bridge interface exposed on the window object.
 * Provides secure IPC methods for communicating with the main process.
 */
export interface OpenClawBridge {
  /**
   * Get the agent authentication token.
   * Reads the token from the filesystem via IPC to the main process.
   * The token is never exposed over HTTP.
   */
  getAgentToken(): Promise<string>;

  /**
   * Attach the runtime BrowserView to the main window.
   * Used when the drawer is opened to show the runtime content.
   */
  attachRuntimeView(): Promise<void>;

  /**
   * Detach the runtime BrowserView from the main window.
   * Used when the drawer is closed to hide the runtime content.
   */
  detachRuntimeView(): Promise<void>;

  /**
   * Navigate the runtime BrowserView to a specific URL.
   * @param url - The URL to navigate to
   */
  navigateRuntimeView(url: string): Promise<void>;

  /**
   * Check if a port is reachable on the given host.
   * Used for health checks before attempting to load runtime content.
   * @param host - The hostname to check
   * @param port - The port number to check
   * @returns true if the port is reachable, false otherwise
   */
  isPortReachable(host: string, port: number): Promise<boolean>;

  /**
   * Get the current runtime port number.
   * Returns the port where the runtime agent is expected to be running.
   */
  getRuntimePort(): Promise<number>;

  /**
   * Set the bounds (position and size) of the runtime BrowserView.
   * Used to position the runtime content within the drawer area.
   * @param rect - The rectangle defining x, y, width, and height
   */
  setRuntimeBounds(rect: RuntimeBounds): Promise<void>;
}

/**
 * Augment the global Window interface to include the openclaw bridge.
 * The bridge is optional because it only exists in the Electron renderer context.
 */
declare global {
  interface Window {
    openclaw?: OpenClawBridge;
  }
}

// Export empty object to make this file a module
export {};
