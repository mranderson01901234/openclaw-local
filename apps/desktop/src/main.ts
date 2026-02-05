import { app, BrowserWindow, BrowserView, ipcMain } from 'electron';
import path from 'path';
import fs from 'fs';
import net from 'net';

// Module-level references for runtime view management
let runtimeView: BrowserView | null = null;
let mainWindow: BrowserWindow | null = null;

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

/**
 * Check if a port is reachable on the given host using TCP socket.
 */
function isPortReachable(
  host: string,
  port: number,
  timeout: number = 1000
): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();

    const onError = () => {
      socket.destroy();
      resolve(false);
    };

    socket.setTimeout(timeout);
    socket.once('error', onError);
    socket.once('timeout', onError);

    socket.connect(port, host, () => {
      socket.end();
      resolve(true);
    });
  });
}

/**
 * Create and attach a BrowserView to the main window.
 * The view is initially hidden (zero bounds) until navigateRuntimeView is called.
 */
function attachRuntimeView(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    console.warn('Cannot attach runtime view: mainWindow is not available');
    return;
  }

  if (runtimeView) {
    console.warn('Runtime view already attached');
    return;
  }

  runtimeView = new BrowserView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.addBrowserView(runtimeView);

  // Start with zero bounds - renderer will set proper bounds via setRuntimeBounds
  runtimeView.setBounds({ x: 0, y: 0, width: 0, height: 0 });
}

/**
 * Remove and destroy the BrowserView from the main window.
 */
function detachRuntimeView(): void {
  if (!runtimeView) {
    return;
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.removeBrowserView(runtimeView);
  }

  // Destroy the web contents to free resources
  runtimeView.webContents.close();
  runtimeView = null;
}

/**
 * Navigate the runtime view to the specified URL.
 */
function navigateRuntimeView(url: string): void {
  if (!runtimeView) {
    console.warn('Cannot navigate: runtime view is not attached');
    return;
  }

  runtimeView.webContents.loadURL(url);
}

// Register IPC handler for token retrieval
// This allows the renderer to securely access the token via the preload bridge
ipcMain.handle('openclaw:getAgentToken', async (): Promise<string> => {
  return readAgentToken();
});

// IPC handlers for runtime view management
ipcMain.handle('openclaw:attachRuntimeView', async (): Promise<void> => {
  attachRuntimeView();
});

ipcMain.handle('openclaw:detachRuntimeView', async (): Promise<void> => {
  detachRuntimeView();
});

ipcMain.handle(
  'openclaw:navigateRuntimeView',
  async (_event, url: string): Promise<void> => {
    navigateRuntimeView(url);
  }
);

ipcMain.handle(
  'openclaw:isPortReachable',
  async (
    _event,
    host: string,
    port: number,
    timeout?: number
  ): Promise<boolean> => {
    return isPortReachable(host, port, timeout);
  }
);

ipcMain.handle('openclaw:getRuntimePort', async (): Promise<number> => {
  return 8080;
});

ipcMain.handle(
  'openclaw:setRuntimeBounds',
  async (
    _event,
    rect: { x: number; y: number; width: number; height: number }
  ): Promise<void> => {
    // Ignore if runtime view is not attached
    if (!runtimeView) {
      return;
    }

    const { x, y, width, height } = rect;

    // Validate dimensions - ignore invalid values
    if (
      width <= 0 ||
      height <= 0 ||
      !Number.isFinite(width) ||
      !Number.isFinite(height) ||
      !Number.isFinite(x) ||
      !Number.isFinite(y)
    ) {
      return;
    }

    // Apply Math.round to all values before setting bounds
    runtimeView.setBounds({
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    });
  }
);

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  const indexPath = path.join(__dirname, '../src/index.html');
  mainWindow.loadFile(indexPath);

  // Clean up references when window is closed
  mainWindow.on('closed', () => {
    // Properly detach and destroy runtime view if still attached
    detachRuntimeView();
    mainWindow = null;
  });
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
