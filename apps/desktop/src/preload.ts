/**
 * Preload script for Electron context bridge.
 * PR-1.1: Securely exposes agent token retrieval to renderer.
 * Task-2: Expanded to support Shell + Drawer refactor with runtime view management.
 *
 * The token is read from disk by the main process (Node context)
 * and passed to the renderer via IPC. This prevents any HTTP-based
 * token exposure.
 */

import { contextBridge, ipcRenderer } from 'electron';

/** Rectangle bounds for positioning the runtime view */
interface RuntimeBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Expose secure API to renderer
contextBridge.exposeInMainWorld('openclaw', {
  /**
   * Get the agent authentication token.
   * This reads the token from the filesystem via IPC to the main process.
   * The token is never exposed over HTTP.
   */
  getAgentToken: (): Promise<string> => ipcRenderer.invoke('openclaw:getAgentToken'),

  /**
   * Attach the runtime BrowserView to the main window.
   * Used when the drawer is opened to show the runtime content.
   */
  attachRuntimeView: (): Promise<void> => ipcRenderer.invoke('openclaw:attachRuntimeView'),

  /**
   * Detach the runtime BrowserView from the main window.
   * Used when the drawer is closed to hide the runtime content.
   */
  detachRuntimeView: (): Promise<void> => ipcRenderer.invoke('openclaw:detachRuntimeView'),

  /**
   * Navigate the runtime BrowserView to a specific URL.
   * @param url - The URL to navigate to
   */
  navigateRuntimeView: (url: string): Promise<void> =>
    ipcRenderer.invoke('openclaw:navigateRuntimeView', url),

  /**
   * Check if a port is reachable on the given host.
   * Used for health checks before attempting to load runtime content.
   * @param host - The hostname to check
   * @param port - The port number to check
   */
  isPortReachable: (host: string, port: number): Promise<boolean> =>
    ipcRenderer.invoke('openclaw:isPortReachable', host, port),

  /**
   * Get the current runtime port number.
   * Returns the port where the runtime agent is expected to be running.
   */
  getRuntimePort: (): Promise<number> => ipcRenderer.invoke('openclaw:getRuntimePort'),

  /**
   * Set the bounds (position and size) of the runtime BrowserView.
   * Used to position the runtime content within the drawer area.
   * @param rect - The rectangle defining x, y, width, and height
   */
  setRuntimeBounds: (rect: RuntimeBounds): Promise<void> =>
    ipcRenderer.invoke('openclaw:setRuntimeBounds', rect),
});
