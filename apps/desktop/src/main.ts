import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'path';
import fs from 'fs';

/**
 * Get the path to the agent auth token file.
 * Uses the same path as the agent: .openclaw-runtime/agent-auth.token
 */
function getTokenPath(): string {
  return path.resolve(process.cwd(), '.openclaw-runtime', 'agent-auth.token');
}

/**
 * Read the agent auth token from disk.
 * This is called via IPC from the renderer process.
 */
function readAgentToken(): string {
  const tokenPath = getTokenPath();

  if (!fs.existsSync(tokenPath)) {
    throw new Error('Agent auth token not found. Is the agent running?');
  }

  const token = fs.readFileSync(tokenPath, 'utf-8').trim();

  if (!token || token.length < 32) {
    throw new Error('Agent auth token is invalid or corrupted.');
  }

  return token;
}

// Register IPC handler for token retrieval
// This allows the renderer to securely access the token via the preload bridge
ipcMain.handle('openclaw:getAgentToken', async (): Promise<string> => {
  return readAgentToken();
});

const createWindow = () => {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });
  const indexPath = path.join(__dirname, '../src/index.html');
  mainWindow.loadFile(indexPath);
};

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
