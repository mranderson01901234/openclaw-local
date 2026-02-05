/**
 * Preload script for Electron context bridge.
 * PR-1.1: Securely exposes agent token retrieval to renderer.
 *
 * The token is read from disk by the main process (Node context)
 * and passed to the renderer via IPC. This prevents any HTTP-based
 * token exposure.
 */

import { contextBridge, ipcRenderer } from 'electron';

// Expose secure API to renderer
contextBridge.exposeInMainWorld('openclaw', {
  /**
   * Get the agent authentication token.
   * This reads the token from the filesystem via IPC to the main process.
   * The token is never exposed over HTTP.
   */
  getAgentToken: (): Promise<string> => ipcRenderer.invoke('openclaw:getAgentToken'),
});
