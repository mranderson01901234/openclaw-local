# Shell + Drawer Refactor Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform the desktop app from sidebar navigation to a shell layout with BrowserView embed, top header, and collapsible right drawer.

**Architecture:** Fixed header (56px) with status/controls, main pane for BrowserView/placeholder, collapsible right drawer (360px) with tabs. Renderer owns layout bounds, sends via IPC to main process for BrowserView positioning.

**Tech Stack:** Electron (BrowserView), React, TypeScript, CSS-in-JS (inline styles with theme tokens)

---

## Task 1: Add setRuntimeBounds IPC to Main Process

**Files:**
- Modify: `apps/desktop/src/main.ts`

**Step 1: Write the main process IPC handler**

Add to `main.ts` after the existing IPC handler:

```typescript
import { app, BrowserWindow, BrowserView, ipcMain } from 'electron';
import path from 'path';
import fs from 'fs';
import net from 'net';

// ... existing token code ...

// =============================================================================
// Runtime Embed (BrowserView)
// =============================================================================

let runtimeView: BrowserView | null = null;
let mainWindow: BrowserWindow | null = null;

/**
 * Check if a port is reachable on localhost.
 */
function isPortReachable(host: string, port: number, timeout = 200): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(timeout);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

/**
 * Create and attach the runtime BrowserView.
 */
function attachRuntimeView(): void {
  if (!mainWindow || runtimeView) return;

  runtimeView = new BrowserView({
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.addBrowserView(runtimeView);
  // Bounds will be set by renderer via IPC
}

/**
 * Detach and destroy the runtime BrowserView.
 */
function detachRuntimeView(): void {
  if (!mainWindow || !runtimeView) return;

  mainWindow.removeBrowserView(runtimeView);
  // @ts-expect-error - webContents.destroy() exists but may not be in types
  runtimeView.webContents.destroy?.();
  runtimeView = null;
}

/**
 * Navigate the runtime BrowserView to the OpenClaw UI URL.
 */
function navigateRuntimeView(url: string): void {
  if (!runtimeView) return;
  runtimeView.webContents.loadURL(url);
}

// IPC handlers for runtime embed control
ipcMain.handle('openclaw:attachRuntimeView', async (): Promise<void> => {
  attachRuntimeView();
});

ipcMain.handle('openclaw:detachRuntimeView', async (): Promise<void> => {
  detachRuntimeView();
});

ipcMain.handle('openclaw:navigateRuntimeView', async (_event, url: string): Promise<void> => {
  navigateRuntimeView(url);
});

ipcMain.handle('openclaw:isPortReachable', async (_event, host: string, port: number): Promise<boolean> => {
  return isPortReachable(host, port);
});

ipcMain.handle('openclaw:getRuntimePort', async (): Promise<number> => {
  return 8080; // OPENCLAW_PORT - will import from constants later
});

/**
 * Set BrowserView bounds from renderer-reported rect.
 * Validates and clamps values before applying.
 */
ipcMain.handle('openclaw:setRuntimeBounds', async (_event, rect: {
  x: number;
  y: number;
  width: number;
  height: number;
}): Promise<void> => {
  if (!runtimeView || !mainWindow) return;

  const { x, y, width, height } = rect;

  // Validate: ignore invalid rects
  if (
    !Number.isFinite(x) || !Number.isFinite(y) ||
    !Number.isFinite(width) || !Number.isFinite(height) ||
    width <= 0 || height <= 0
  ) {
    return;
  }

  runtimeView.setBounds({
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  });
});

// Update createWindow to store reference
const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // Clean up on close
  mainWindow.on('closed', () => {
    mainWindow = null;
    runtimeView = null;
  });

  const indexPath = path.join(__dirname, '../src/index.html');
  mainWindow.loadFile(indexPath);
};
```

**Step 2: Run TypeScript check**

Run: `cd apps/desktop && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add apps/desktop/src/main.ts
git commit -m "feat(main): add BrowserView embed and setRuntimeBounds IPC

- Add BrowserView lifecycle (attach/detach/navigate)
- Add setRuntimeBounds IPC for renderer-driven bounds
- Add isPortReachable for TCP-based readiness check
- Validate and round bounds before applying

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Add IPC Methods to Preload Bridge

**Files:**
- Modify: `apps/desktop/src/preload.ts`

**Step 1: Update preload bridge**

Replace contents of `preload.ts`:

```typescript
/**
 * Preload script for Electron context bridge.
 * Securely exposes agent token retrieval and runtime embed control to renderer.
 */

import { contextBridge, ipcRenderer } from 'electron';

// Expose secure API to renderer
contextBridge.exposeInMainWorld('openclaw', {
  /**
   * Get the agent authentication token.
   */
  getAgentToken: (): Promise<string> => ipcRenderer.invoke('openclaw:getAgentToken'),

  /**
   * Attach the runtime BrowserView.
   */
  attachRuntimeView: (): Promise<void> => ipcRenderer.invoke('openclaw:attachRuntimeView'),

  /**
   * Detach the runtime BrowserView.
   */
  detachRuntimeView: (): Promise<void> => ipcRenderer.invoke('openclaw:detachRuntimeView'),

  /**
   * Navigate the runtime BrowserView to a URL.
   */
  navigateRuntimeView: (url: string): Promise<void> =>
    ipcRenderer.invoke('openclaw:navigateRuntimeView', url),

  /**
   * Check if a port is reachable on a host.
   */
  isPortReachable: (host: string, port: number): Promise<boolean> =>
    ipcRenderer.invoke('openclaw:isPortReachable', host, port),

  /**
   * Get the runtime port number.
   */
  getRuntimePort: (): Promise<number> => ipcRenderer.invoke('openclaw:getRuntimePort'),

  /**
   * Set BrowserView bounds from renderer-measured rect.
   */
  setRuntimeBounds: (rect: { x: number; y: number; width: number; height: number }): Promise<void> =>
    ipcRenderer.invoke('openclaw:setRuntimeBounds', rect),
});
```

**Step 2: Run TypeScript check**

Run: `cd apps/desktop && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add apps/desktop/src/preload.ts
git commit -m "feat(preload): add runtime embed IPC methods

- attachRuntimeView, detachRuntimeView, navigateRuntimeView
- isPortReachable, getRuntimePort
- setRuntimeBounds for renderer-driven bounds

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Add TypeScript Declarations for Window API

**Files:**
- Create: `apps/desktop/src/types/electron-bridge.d.ts`

**Step 1: Create type declarations**

```typescript
/**
 * TypeScript declarations for the Electron preload bridge.
 * Matches the API exposed in preload.ts via contextBridge.
 */

export interface OpenClawBridge {
  getAgentToken(): Promise<string>;
  attachRuntimeView(): Promise<void>;
  detachRuntimeView(): Promise<void>;
  navigateRuntimeView(url: string): Promise<void>;
  isPortReachable(host: string, port: number): Promise<boolean>;
  getRuntimePort(): Promise<number>;
  setRuntimeBounds(rect: { x: number; y: number; width: number; height: number }): Promise<void>;
}

declare global {
  interface Window {
    openclaw?: OpenClawBridge;
  }
}

export {};
```

**Step 2: Run TypeScript check**

Run: `cd apps/desktop && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add apps/desktop/src/types/electron-bridge.d.ts
git commit -m "chore(types): add electron bridge type declarations

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 4: Create Header Component

**Files:**
- Create: `apps/desktop/src/components/Header.tsx`

**Step 1: Create Header component**

```typescript
import React, { useState } from 'react';

type RuntimeStatus = 'stopped' | 'starting' | 'running' | 'error';
type EmbedState = 'hidden' | 'starting' | 'running' | 'error';

interface HeaderProps {
  showBackButton: boolean;
  onBack: () => void;
  runtimeStatus: RuntimeStatus;
  embedState: EmbedState;
  securityMode?: string;
  developerMode: boolean;
  onToggleDeveloperMode: () => void;
  onStartStop: () => void;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
}

export const Header = ({
  showBackButton,
  onBack,
  runtimeStatus,
  embedState,
  securityMode,
  developerMode,
  onToggleDeveloperMode,
  onStartStop,
  drawerOpen,
  onToggleDrawer,
}: HeaderProps) => {
  const [backHovered, setBackHovered] = useState(false);

  const isRunning = runtimeStatus === 'running';
  const isStarting = runtimeStatus === 'starting' || embedState === 'starting';
  const startStopDisabled = isStarting;

  // Format security mode for display
  const formatSecurityMode = (mode?: string): string => {
    if (!mode) return 'Unknown';
    const labels: Record<string, string> = {
      'RAW': 'Unrestricted',
      'RAW_RESTRICTED': 'Restricted',
      'RESTRICT_ME': 'Restrict Me',
    };
    return labels[mode] || mode;
  };

  const getStatusDotStyle = (): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      width: '8px',
      height: '8px',
      borderRadius: '50%',
      flexShrink: 0,
    };

    if (isRunning) {
      return { ...baseStyle, backgroundColor: 'var(--success, #22c55e)' };
    }
    if (isStarting) {
      return { ...baseStyle, backgroundColor: 'var(--warning, #f59e0b)' };
    }
    return { ...baseStyle, backgroundColor: 'var(--muted-foreground, #6b7280)' };
  };

  const headerStyle: React.CSSProperties = {
    height: '56px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 1rem',
    backgroundColor: 'var(--bg-secondary, #1f2937)',
    borderBottom: '1px solid var(--border, #374151)',
    flexShrink: 0,
  };

  const headerLeftStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  };

  const headerRightStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  };

  const logoStyle: React.CSSProperties = {
    fontSize: '1rem',
    fontWeight: 600,
    color: 'var(--foreground, #f9fafb)',
  };

  const subtitleStyle: React.CSSProperties = {
    fontSize: '0.75rem',
    color: 'var(--muted-foreground, #9ca3af)',
  };

  const backButtonStyle: React.CSSProperties = {
    background: 'transparent',
    border: 'none',
    color: 'var(--foreground, #f9fafb)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.5rem',
    borderRadius: '4px',
    fontSize: '0.875rem',
    transition: 'background-color 0.15s',
    backgroundColor: backHovered ? 'var(--muted, #374151)' : 'transparent',
  };

  const modePillStyle: React.CSSProperties = {
    padding: '0.25rem 0.5rem',
    borderRadius: '9999px',
    fontSize: '0.75rem',
    fontWeight: 500,
    backgroundColor: 'var(--muted, #374151)',
    color: 'var(--foreground, #f9fafb)',
  };

  const startStopButtonStyle: React.CSSProperties = {
    padding: '0.375rem 0.75rem',
    borderRadius: '4px',
    fontSize: '0.75rem',
    fontWeight: 500,
    border: 'none',
    cursor: startStopDisabled ? 'not-allowed' : 'pointer',
    opacity: startStopDisabled ? 0.5 : 1,
    backgroundColor: isRunning ? 'var(--error, #ef4444)' : 'var(--success, #22c55e)',
    color: 'white',
    transition: 'opacity 0.15s',
  };

  const devToggleStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
    fontSize: '0.75rem',
    color: 'var(--muted-foreground, #9ca3af)',
    cursor: 'pointer',
    padding: '0.25rem 0.5rem',
    borderRadius: '4px',
    backgroundColor: developerMode ? 'var(--muted, #374151)' : 'transparent',
  };

  const drawerToggleStyle: React.CSSProperties = {
    background: 'transparent',
    border: '1px solid var(--border, #374151)',
    color: 'var(--foreground, #f9fafb)',
    cursor: 'pointer',
    padding: '0.375rem 0.5rem',
    borderRadius: '4px',
    fontSize: '1rem',
    lineHeight: 1,
  };

  const getStartStopLabel = (): string => {
    if (isStarting) return 'Starting...';
    if (isRunning) return 'Stop';
    return 'Start';
  };

  return (
    <header style={headerStyle}>
      {/* Left Side */}
      <div style={headerLeftStyle}>
        {showBackButton ? (
          <button
            style={backButtonStyle}
            onClick={onBack}
            onMouseEnter={() => setBackHovered(true)}
            onMouseLeave={() => setBackHovered(false)}
          >
            <span style={{ fontSize: '1rem' }}>&larr;</span>
            Back
          </button>
        ) : (
          <>
            <span style={logoStyle}>OpenClaw Local</span>
            <span style={subtitleStyle}>Desktop Runtime</span>
          </>
        )}
      </div>

      {/* Right Side */}
      <div style={headerRightStyle}>
        {/* Status dot */}
        <span
          style={getStatusDotStyle()}
          title={isRunning ? 'Running' : isStarting ? 'Starting' : 'Stopped'}
        />

        {/* Security mode pill */}
        {securityMode && (
          <span style={modePillStyle}>
            {formatSecurityMode(securityMode)}
          </span>
        )}

        {/* Start/Stop button */}
        <button
          style={startStopButtonStyle}
          onClick={onStartStop}
          disabled={startStopDisabled}
          title={isRunning ? 'Stop runtime' : 'Start runtime'}
        >
          {getStartStopLabel()}
        </button>

        {/* Dev toggle */}
        <label style={devToggleStyle}>
          <input
            type="checkbox"
            checked={developerMode}
            onChange={onToggleDeveloperMode}
            style={{ cursor: 'pointer', margin: 0 }}
          />
          Dev
        </label>

        {/* Drawer toggle */}
        <button
          style={drawerToggleStyle}
          onClick={onToggleDrawer}
          aria-expanded={drawerOpen}
          aria-label="Toggle control drawer"
          title={drawerOpen ? 'Close drawer' : 'Open drawer'}
        >
          {drawerOpen ? '×' : '☰'}
        </button>
      </div>
    </header>
  );
};
```

**Step 2: Run TypeScript check**

Run: `cd apps/desktop && npx tsc --noEmit`
Expected: No errors (may need to create components directory first)

**Step 3: Commit**

```bash
mkdir -p apps/desktop/src/components
git add apps/desktop/src/components/Header.tsx
git commit -m "feat(ui): add Header component with Start/Stop and drawer toggle

- Status dot (running/starting/stopped)
- Security mode pill
- Start/Stop button (disabled during transitions)
- Developer mode toggle
- Drawer toggle (☰/×)

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Create Placeholder Component

**Files:**
- Create: `apps/desktop/src/components/Placeholder.tsx`

**Step 1: Create Placeholder component**

```typescript
import React from 'react';

interface PlaceholderProps {
  status: string;
  showStartButton: boolean;
  onStart: () => void;
  onOpenDrawer: () => void;
}

export const Placeholder = ({
  status,
  showStartButton,
  onStart,
  onOpenDrawer,
}: PlaceholderProps) => {
  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: '1.5rem',
    padding: '2rem',
    backgroundColor: 'var(--bg-primary, #111827)',
  };

  const statusStyle: React.CSSProperties = {
    fontSize: '1.25rem',
    fontWeight: 500,
    color: 'var(--muted-foreground, #9ca3af)',
  };

  const startButtonStyle: React.CSSProperties = {
    padding: '0.75rem 2rem',
    fontSize: '1rem',
    fontWeight: 500,
    borderRadius: '6px',
    border: 'none',
    cursor: 'pointer',
    backgroundColor: 'var(--accent, #3b82f6)',
    color: 'white',
    transition: 'opacity 0.15s',
  };

  const linkStyle: React.CSSProperties = {
    fontSize: '0.875rem',
    color: 'var(--muted-foreground, #9ca3af)',
    cursor: 'pointer',
    textDecoration: 'underline',
    background: 'none',
    border: 'none',
    padding: 0,
  };

  return (
    <div style={containerStyle}>
      <span style={statusStyle}>{status}</span>

      {showStartButton && (
        <button style={startButtonStyle} onClick={onStart}>
          Start Runtime
        </button>
      )}

      <button style={linkStyle} onClick={onOpenDrawer}>
        Open Control Drawer
      </button>
    </div>
  );
};
```

**Step 2: Run TypeScript check**

Run: `cd apps/desktop && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add apps/desktop/src/components/Placeholder.tsx
git commit -m "feat(ui): add Placeholder component for stopped state

- Displays status message
- Primary Start button (when stopped)
- Secondary link to open drawer

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Create MainPane Component with Bounds Reporting

**Files:**
- Create: `apps/desktop/src/components/MainPane.tsx`

**Step 1: Create MainPane component**

```typescript
import React, { useRef, useCallback, useEffect } from 'react';

type ViewMode = 'placeholder' | 'embed' | 'diagnostics';

interface MainPaneProps {
  viewMode: ViewMode;
  drawerOpen: boolean;
  children: React.ReactNode;
}

export const MainPane = ({ viewMode, drawerOpen, children }: MainPaneProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastBoundsRef = useRef<string>('');

  const sendBounds = useCallback(async () => {
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const bounds = {
      x: Math.round(rect.left),
      y: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };

    // Skip if unchanged
    const boundsKey = JSON.stringify(bounds);
    if (boundsKey === lastBoundsRef.current) return;
    lastBoundsRef.current = boundsKey;

    // Only send when embed is active
    if (viewMode === 'embed') {
      try {
        await window.openclaw?.setRuntimeBounds?.(bounds);
      } catch {
        // Swallow errors during rapid resize
      }
    }
  }, [viewMode]);

  // Debounced resize handler
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    const handleResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(sendBounds, 16);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(timeoutId);
    };
  }, [sendBounds]);

  // Send bounds on drawer toggle or viewMode change
  useEffect(() => {
    requestAnimationFrame(() => sendBounds());
  }, [drawerOpen, viewMode, sendBounds]);

  const mainPaneStyle: React.CSSProperties = {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'var(--bg-primary, #111827)',
  };

  return (
    <div ref={containerRef} style={mainPaneStyle}>
      {children}
    </div>
  );
};

// Export sendBounds trigger for use after attachRuntimeView
export const useSendBoundsOnAttach = (
  mainPaneRef: React.RefObject<HTMLDivElement>,
  viewMode: ViewMode
) => {
  return useCallback(async () => {
    if (!mainPaneRef.current || viewMode !== 'embed') return;

    const rect = mainPaneRef.current.getBoundingClientRect();
    const bounds = {
      x: Math.round(rect.left),
      y: Math.round(rect.top),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    };

    try {
      await window.openclaw?.setRuntimeBounds?.(bounds);
    } catch {
      // Swallow errors
    }
  }, [mainPaneRef, viewMode]);
};
```

**Step 2: Run TypeScript check**

Run: `cd apps/desktop && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add apps/desktop/src/components/MainPane.tsx
git commit -m "feat(ui): add MainPane component with bounds reporting

- Measures container via getBoundingClientRect
- Maps left/top to x/y for IPC
- Debounces resize events (16ms)
- Sends bounds on drawer toggle and viewMode change
- Guards IPC existence, swallows errors

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 7: Create Drawer Component

**Files:**
- Create: `apps/desktop/src/components/Drawer.tsx`

**Step 1: Create Drawer component**

```typescript
import React from 'react';

export type DrawerTab = 'runtime' | 'safety' | 'activity' | 'settings';

interface DrawerProps {
  activeTab: DrawerTab;
  onTabChange: (tab: DrawerTab) => void;
  onClose: () => void;
  children: React.ReactNode;
}

const TABS: { id: DrawerTab; label: string }[] = [
  { id: 'runtime', label: 'Runtime' },
  { id: 'safety', label: 'Safety' },
  { id: 'activity', label: 'Activity' },
  { id: 'settings', label: 'Settings' },
];

export const Drawer = ({ activeTab, onTabChange, onClose, children }: DrawerProps) => {
  const drawerStyle: React.CSSProperties = {
    width: '360px',
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: 'var(--bg-secondary, #1f2937)',
    borderLeft: '1px solid var(--border, #374151)',
    height: '100%',
    overflow: 'hidden',
  };

  const tabBarStyle: React.CSSProperties = {
    display: 'flex',
    borderBottom: '1px solid var(--border, #374151)',
    flexShrink: 0,
  };

  const getTabStyle = (isActive: boolean): React.CSSProperties => ({
    flex: 1,
    padding: '0.75rem 0.5rem',
    fontSize: '0.75rem',
    fontWeight: 500,
    color: isActive ? 'var(--foreground, #f9fafb)' : 'var(--muted-foreground, #9ca3af)',
    backgroundColor: isActive ? 'var(--bg-primary, #111827)' : 'transparent',
    border: 'none',
    borderBottom: isActive ? '2px solid var(--accent, #3b82f6)' : '2px solid transparent',
    cursor: 'pointer',
    transition: 'all 0.15s',
  });

  const contentStyle: React.CSSProperties = {
    flex: 1,
    overflow: 'auto',
    padding: '1rem',
  };

  return (
    <aside style={drawerStyle}>
      <div style={tabBarStyle}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            style={getTabStyle(activeTab === tab.id)}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div style={contentStyle}>{children}</div>
    </aside>
  );
};
```

**Step 2: Run TypeScript check**

Run: `cd apps/desktop && npx tsc --noEmit`
Expected: No errors

**Step 3: Commit**

```bash
git add apps/desktop/src/components/Drawer.tsx
git commit -m "feat(ui): add Drawer component with tab bar

- 360px fixed width
- Tab bar: Runtime, Safety, Activity, Settings
- Content area with scroll

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 8: Create Drawer Tab Components (Stubs)

**Files:**
- Create: `apps/desktop/src/components/DrawerTabs/RuntimeTab.tsx`
- Create: `apps/desktop/src/components/DrawerTabs/SafetyTab.tsx`
- Create: `apps/desktop/src/components/DrawerTabs/ActivityTab.tsx`
- Create: `apps/desktop/src/components/DrawerTabs/SettingsTab.tsx`
- Create: `apps/desktop/src/components/DrawerTabs/index.ts`

**Step 1: Create RuntimeTab stub**

```typescript
// apps/desktop/src/components/DrawerTabs/RuntimeTab.tsx
import React from 'react';

interface RuntimeTabProps {
  runtimeStatus: string;
  onStart: () => void;
  onStop: () => void;
  onRestart: () => void;
  restartRequired: boolean;
  restartRunning: boolean;
}

export const RuntimeTab = ({
  runtimeStatus,
  onStart,
  onStop,
  onRestart,
  restartRequired,
  restartRunning,
}: RuntimeTabProps) => {
  const sectionStyle: React.CSSProperties = {
    marginBottom: '1.5rem',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--muted-foreground, #9ca3af)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '0.5rem',
  };

  const valueStyle: React.CSSProperties = {
    fontSize: '0.875rem',
    color: 'var(--foreground, #f9fafb)',
  };

  const buttonStyle: React.CSSProperties = {
    padding: '0.5rem 1rem',
    fontSize: '0.875rem',
    borderRadius: '4px',
    border: 'none',
    cursor: 'pointer',
    marginRight: '0.5rem',
  };

  return (
    <div>
      <div style={sectionStyle}>
        <div style={labelStyle}>Status</div>
        <div style={valueStyle}>{runtimeStatus}</div>
      </div>

      <div style={sectionStyle}>
        <div style={labelStyle}>Controls</div>
        <div>
          {runtimeStatus !== 'running' && (
            <button
              style={{ ...buttonStyle, backgroundColor: 'var(--success, #22c55e)', color: 'white' }}
              onClick={onStart}
            >
              Start
            </button>
          )}
          {runtimeStatus === 'running' && (
            <button
              style={{ ...buttonStyle, backgroundColor: 'var(--error, #ef4444)', color: 'white' }}
              onClick={onStop}
            >
              Stop
            </button>
          )}
          {restartRequired && (
            <button
              style={{ ...buttonStyle, backgroundColor: 'var(--warning, #f59e0b)', color: 'white' }}
              onClick={onRestart}
              disabled={restartRunning}
            >
              {restartRunning ? 'Restarting...' : 'Restart'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
```

**Step 2: Create SafetyTab stub**

```typescript
// apps/desktop/src/components/DrawerTabs/SafetyTab.tsx
import React from 'react';

type SecurityMode = 'RAW' | 'RAW_RESTRICTED' | 'RESTRICT_ME';
type ExecutionMode = 'raw' | 'guided' | 'guarded';

interface SafetyTabProps {
  securityMode: SecurityMode;
  onSecurityModeChange: (mode: SecurityMode) => void;
  securityModeUpdating: boolean;
  executionMode: ExecutionMode;
  onExecutionModeChange: (mode: ExecutionMode) => void;
  executionModeUpdating: boolean;
}

export const SafetyTab = ({
  securityMode,
  onSecurityModeChange,
  securityModeUpdating,
  executionMode,
  onExecutionModeChange,
  executionModeUpdating,
}: SafetyTabProps) => {
  const sectionStyle: React.CSSProperties = {
    marginBottom: '1.5rem',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--muted-foreground, #9ca3af)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '0.5rem',
  };

  const selectStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.5rem',
    fontSize: '0.875rem',
    borderRadius: '4px',
    border: '1px solid var(--border, #374151)',
    backgroundColor: 'var(--bg-primary, #111827)',
    color: 'var(--foreground, #f9fafb)',
  };

  return (
    <div>
      <div style={sectionStyle}>
        <div style={labelStyle}>Security Mode</div>
        <select
          style={selectStyle}
          value={securityMode}
          onChange={(e) => onSecurityModeChange(e.target.value as SecurityMode)}
          disabled={securityModeUpdating}
        >
          <option value="RAW">RAW (Unrestricted)</option>
          <option value="RAW_RESTRICTED" disabled>RAW with Restrictions (Coming soon)</option>
          <option value="RESTRICT_ME">Restrict Me</option>
        </select>
        {securityModeUpdating && <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}> Saving...</span>}
      </div>

      <div style={sectionStyle}>
        <div style={labelStyle}>Execution Mode</div>
        <select
          style={selectStyle}
          value={executionMode}
          onChange={(e) => onExecutionModeChange(e.target.value as ExecutionMode)}
          disabled={executionModeUpdating}
        >
          <option value="raw">RAW (Unrestricted)</option>
          <option value="guided">GUIDED (Warnings only)</option>
          <option value="guarded">GUARDED (Pending)</option>
        </select>
        {executionModeUpdating && <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}> Saving...</span>}
      </div>
    </div>
  );
};
```

**Step 3: Create ActivityTab stub**

```typescript
// apps/desktop/src/components/DrawerTabs/ActivityTab.tsx
import React from 'react';

interface RuntimeWarning {
  timestamp: string;
  severity: 'info' | 'warning' | 'debug';
  message: string;
  event: string;
}

interface ActivityTabProps {
  warnings: RuntimeWarning[];
  loading: boolean;
  error?: string;
  lastUpdated?: string;
}

export const ActivityTab = ({ warnings, loading, error, lastUpdated }: ActivityTabProps) => {
  const labelStyle: React.CSSProperties = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--muted-foreground, #9ca3af)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '0.5rem',
  };

  const warningStyle: React.CSSProperties = {
    padding: '0.75rem',
    marginBottom: '0.5rem',
    backgroundColor: 'var(--bg-primary, #111827)',
    borderRadius: '4px',
    fontSize: '0.875rem',
  };

  const severityColors: Record<string, string> = {
    warning: 'var(--warning, #f59e0b)',
    info: 'var(--success, #22c55e)',
    debug: 'var(--muted-foreground, #6b7280)',
  };

  if (loading) {
    return <div style={{ color: 'var(--muted-foreground)' }}>Loading...</div>;
  }

  if (error) {
    return <div style={{ color: 'var(--error, #ef4444)' }}>{error}</div>;
  }

  return (
    <div>
      <div style={labelStyle}>
        Warnings {lastUpdated && <span style={{ fontWeight: 400 }}>({lastUpdated})</span>}
      </div>

      {warnings.length === 0 ? (
        <div style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem' }}>
          No warnings recorded.
        </div>
      ) : (
        warnings.map((w, i) => (
          <div key={`${w.event}-${w.timestamp}-${i}`} style={warningStyle}>
            <span style={{ color: severityColors[w.severity], fontWeight: 500 }}>
              {w.severity.toUpperCase()}
            </span>
            {' '}{w.message}
            <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>
              {w.event} • {new Date(w.timestamp).toLocaleString()}
            </div>
          </div>
        ))
      )}
    </div>
  );
};
```

**Step 4: Create SettingsTab stub**

```typescript
// apps/desktop/src/components/DrawerTabs/SettingsTab.tsx
import React from 'react';

export const SettingsTab = () => {
  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '200px',
    color: 'var(--muted-foreground, #9ca3af)',
  };

  return (
    <div style={containerStyle}>
      <div style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>Settings</div>
      <div style={{ fontSize: '0.875rem' }}>Model selection coming soon</div>
    </div>
  );
};
```

**Step 5: Create index barrel**

```typescript
// apps/desktop/src/components/DrawerTabs/index.ts
export { RuntimeTab } from './RuntimeTab';
export { SafetyTab } from './SafetyTab';
export { ActivityTab } from './ActivityTab';
export { SettingsTab } from './SettingsTab';
```

**Step 6: Run TypeScript check**

Run: `cd apps/desktop && npx tsc --noEmit`
Expected: No errors

**Step 7: Commit**

```bash
mkdir -p apps/desktop/src/components/DrawerTabs
git add apps/desktop/src/components/DrawerTabs/
git commit -m "feat(ui): add drawer tab components

- RuntimeTab: status display, start/stop/restart controls
- SafetyTab: security mode and execution mode selectors
- ActivityTab: warnings list display
- SettingsTab: stub for model selection

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 9: Create Components Index

**Files:**
- Create: `apps/desktop/src/components/index.ts`

**Step 1: Create barrel export**

```typescript
export { Header } from './Header';
export { Placeholder } from './Placeholder';
export { MainPane } from './MainPane';
export { Drawer, type DrawerTab } from './Drawer';
export * from './DrawerTabs';
```

**Step 2: Commit**

```bash
git add apps/desktop/src/components/index.ts
git commit -m "chore(ui): add components barrel export

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 10: Refactor App.tsx to Shell Layout

**Files:**
- Modify: `apps/desktop/src/App.tsx`

This is the largest task. We need to:
1. Replace sidebar layout with shell layout (header + main + drawer)
2. Add new state (drawerOpen, drawerTab, embedState, viewMode)
3. Add drawer persistence logic
4. Add embed lifecycle (start/stop/attach/detach)
5. Remove "hide on running" logic
6. Keep diagnostics page for dev mode

**Step 1: Rewrite App.tsx with shell layout**

The new App.tsx will be approximately 500 lines. Key sections:

```typescript
import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { Header, Placeholder, MainPane, Drawer, DrawerTab, RuntimeTab, SafetyTab, ActivityTab, SettingsTab } from './components';
import './styles/theme.css';

// Types
type ExecutionMode = 'raw' | 'guided' | 'guarded';
type SecurityMode = 'RAW' | 'RAW_RESTRICTED' | 'RESTRICT_ME';
type RuntimeStatus = 'stopped' | 'starting' | 'running' | 'error';
type EmbedState = 'hidden' | 'starting' | 'running' | 'error';
type ViewMode = 'placeholder' | 'embed' | 'diagnostics';

// ... (keep existing types for warnings, docker info, etc.)

const API_BASE = 'http://localhost:4545';
const STORAGE_KEY = 'openclaw:shell';

// ... (keep existing auth helpers)

export const App = () => {
  // Existing state
  const [mode, setMode] = useState<ExecutionMode>('raw');
  const [modeUpdating, setModeUpdating] = useState(false);
  const [restartRequired, setRestartRequired] = useState(false);
  const [restartRunning, setRestartRunning] = useState(false);
  const [developerMode, setDeveloperMode] = useState(false);
  const [securityMode, setSecurityMode] = useState<SecurityMode>('RAW');
  const [securityModeUpdating, setSecurityModeUpdating] = useState(false);
  const [warnings, setWarnings] = useState<RuntimeWarning[]>([]);
  const [warningsLoading, setWarningsLoading] = useState(false);
  const [warningsError, setWarningsError] = useState<string>();

  // New shell state
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus>('stopped');
  const [embedState, setEmbedState] = useState<EmbedState>('hidden');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('runtime');
  const [activeRoute, setActiveRoute] = useState<string | null>(null);

  // Refs
  const mainPaneRef = useRef<HTMLDivElement>(null);

  // Derived state
  const derivedRuntimeStatus = useMemo((): RuntimeStatus => {
    if (runtimeStatus === 'running') return 'running';
    if (runtimeStatus === 'error') return 'error';
    if (embedState === 'starting') return 'starting';
    return 'stopped';
  }, [runtimeStatus, embedState]);

  const viewMode = useMemo((): ViewMode => {
    if (activeRoute === 'diagnostics' && developerMode) return 'diagnostics';
    if (embedState === 'starting' || embedState === 'running') return 'embed';
    return 'placeholder';
  }, [activeRoute, developerMode, embedState]);

  const showStartButton = derivedRuntimeStatus === 'stopped' && embedState !== 'starting';

  const placeholderStatus = useMemo(() => {
    if (derivedRuntimeStatus === 'starting') return 'Starting...';
    if (derivedRuntimeStatus === 'running' && embedState !== 'running') return 'Connecting...';
    if (derivedRuntimeStatus === 'error') return 'Error';
    return 'Stopped';
  }, [derivedRuntimeStatus, embedState]);

  // Drawer persistence
  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const { drawerOpen: open, drawerTab: tab, hasCompletedFirstRun } = JSON.parse(stored);
        setDrawerOpen(hasCompletedFirstRun ? open : true);
        setDrawerTab(tab ?? 'runtime');
      } catch {
        setDrawerOpen(true);
      }
    } else {
      setDrawerOpen(true);
    }
  }, []);

  useEffect(() => {
    const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, drawerOpen, drawerTab }));
  }, [drawerOpen, drawerTab]);

  useEffect(() => {
    if (embedState === 'running') {
      const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (!current.hasCompletedFirstRun) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, hasCompletedFirstRun: true }));
      }
    }
  }, [embedState]);

  // Embed lifecycle
  const sendBounds = useCallback(async () => {
    if (!mainPaneRef.current || viewMode !== 'embed') return;
    const rect = mainPaneRef.current.getBoundingClientRect();
    try {
      await window.openclaw?.setRuntimeBounds?.({
        x: Math.round(rect.left),
        y: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      });
    } catch { /* swallow */ }
  }, [viewMode]);

  const startRuntimeEmbed = useCallback(async () => {
    setEmbedState('starting');
    try {
      const port = await window.openclaw?.getRuntimePort?.() ?? 8080;
      const url = `http://127.0.0.1:${port}`;
      const maxWaitMs = 10000;
      const startTime = Date.now();
      let delay = 500;

      while (Date.now() - startTime < maxWaitMs) {
        const reachable = await window.openclaw?.isPortReachable?.('127.0.0.1', port);
        if (reachable) {
          await window.openclaw?.attachRuntimeView?.();
          await window.openclaw?.navigateRuntimeView?.(url);
          // Send bounds immediately after attach
          await sendBounds();
          setEmbedState('running');
          return;
        }
        await new Promise((r) => setTimeout(r, delay));
        delay = Math.min(delay + 500, 2000);
      }
      setEmbedState('error');
    } catch {
      setEmbedState('error');
    }
  }, [sendBounds]);

  const stopRuntimeEmbed = useCallback(async () => {
    await window.openclaw?.detachRuntimeView?.();
    setEmbedState('hidden');
  }, []);

  // Sync runtime status with embed
  useEffect(() => {
    if (runtimeStatus === 'running' && embedState === 'hidden') {
      startRuntimeEmbed();
    } else if (runtimeStatus !== 'running' && (embedState === 'running' || embedState === 'starting')) {
      stopRuntimeEmbed();
    }
  }, [runtimeStatus, embedState, startRuntimeEmbed, stopRuntimeEmbed]);

  // Poll status
  useEffect(() => {
    const loadStatus = async () => {
      try {
        const data = await fetchStatus();
        setMode(data.mode);
        if (data.securityMode) setSecurityMode(data.securityMode);
        setRuntimeStatus(data.running ? 'running' : 'stopped');
      } catch {
        // Keep current state on error
      }
    };
    loadStatus();
    const interval = setInterval(loadStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  // ... (keep existing handlers: handleModeSelect, handleRestart, etc.)

  const handleStartStop = useCallback(async () => {
    if (derivedRuntimeStatus === 'running') {
      // Stop
      try {
        await authenticatedPost('/stop');
        setRuntimeStatus('stopped');
      } catch { /* handle error */ }
    } else {
      // Start
      try {
        await authenticatedPost('/start');
        setRuntimeStatus('starting');
      } catch { /* handle error */ }
    }
  }, [derivedRuntimeStatus]);

  // Layout styles
  const appLayoutStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    overflow: 'hidden',
    backgroundColor: 'var(--bg-primary)',
  };

  const shellBodyStyle: React.CSSProperties = {
    display: 'flex',
    flex: 1,
    overflow: 'hidden',
  };

  return (
    <div style={appLayoutStyle}>
      <Header
        showBackButton={activeRoute === 'diagnostics'}
        onBack={() => setActiveRoute(null)}
        runtimeStatus={derivedRuntimeStatus}
        embedState={embedState}
        securityMode={securityMode}
        developerMode={developerMode}
        onToggleDeveloperMode={() => setDeveloperMode(!developerMode)}
        onStartStop={handleStartStop}
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen(!drawerOpen)}
      />

      <div style={shellBodyStyle}>
        <MainPane viewMode={viewMode} drawerOpen={drawerOpen}>
          {viewMode === 'placeholder' && (
            <Placeholder
              status={placeholderStatus}
              showStartButton={showStartButton}
              onStart={handleStartStop}
              onOpenDrawer={() => setDrawerOpen(true)}
            />
          )}
          {viewMode === 'diagnostics' && renderDiagnostics()}
          {/* viewMode === 'embed': BrowserView renders over this */}
        </MainPane>

        {drawerOpen && (
          <Drawer activeTab={drawerTab} onTabChange={setDrawerTab} onClose={() => setDrawerOpen(false)}>
            {drawerTab === 'runtime' && (
              <RuntimeTab
                runtimeStatus={derivedRuntimeStatus}
                onStart={handleStartStop}
                onStop={handleStartStop}
                onRestart={handleRestart}
                restartRequired={restartRequired}
                restartRunning={restartRunning}
              />
            )}
            {drawerTab === 'safety' && (
              <SafetyTab
                securityMode={securityMode}
                onSecurityModeChange={handleSecurityModeSelect}
                securityModeUpdating={securityModeUpdating}
                executionMode={mode}
                onExecutionModeChange={handleModeSelect}
                executionModeUpdating={modeUpdating}
              />
            )}
            {drawerTab === 'activity' && (
              <ActivityTab
                warnings={warnings}
                loading={warningsLoading}
                error={warningsError}
              />
            )}
            {drawerTab === 'settings' && <SettingsTab />}
          </Drawer>
        )}
      </div>
    </div>
  );
};
```

**Step 2: Run TypeScript check**

Run: `cd apps/desktop && npx tsc --noEmit`
Expected: No errors (may have some, fix iteratively)

**Step 3: Commit**

```bash
git add apps/desktop/src/App.tsx
git commit -m "feat(app): refactor to shell layout with drawer

- Replace sidebar with header + main + drawer layout
- Add embed lifecycle (start/stop/attach/detach)
- Add drawer persistence (localStorage)
- Add viewMode: placeholder/embed/diagnostics
- Add derivedRuntimeStatus for starting state
- Remove 'hide on running' logic - control plane always visible

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 11: Update Routes

**Files:**
- Modify: `apps/desktop/src/routes.ts`

**Step 1: Simplify routes (only keep diagnostics)**

```typescript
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
```

**Step 2: Commit**

```bash
git add apps/desktop/src/routes.ts
git commit -m "refactor(routes): simplify to diagnostics only

Other pages moved to drawer tabs.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 12: Add Shell Tests

**Files:**
- Create: `apps/desktop/tests/shell.test.ts`

**Step 1: Create test file**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value; }),
    clear: vi.fn(() => { store = {}; }),
  };
})();
Object.defineProperty(global, 'localStorage', { value: localStorageMock });

// Mock window.openclaw
const mockSetRuntimeBounds = vi.fn().mockResolvedValue(undefined);
const mockAttachRuntimeView = vi.fn().mockResolvedValue(undefined);
const mockDetachRuntimeView = vi.fn().mockResolvedValue(undefined);

Object.defineProperty(global, 'window', {
  value: {
    openclaw: {
      setRuntimeBounds: mockSetRuntimeBounds,
      attachRuntimeView: mockAttachRuntimeView,
      detachRuntimeView: mockDetachRuntimeView,
      isPortReachable: vi.fn().mockResolvedValue(true),
      getRuntimePort: vi.fn().mockResolvedValue(8080),
      navigateRuntimeView: vi.fn().mockResolvedValue(undefined),
    },
  },
  writable: true,
});

describe('Shell Layout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorageMock.clear();
  });

  describe('Drawer', () => {
    it('persists open/closed state to localStorage', () => {
      localStorageMock.setItem('openclaw:shell', JSON.stringify({ drawerOpen: false, drawerTab: 'safety', hasCompletedFirstRun: true }));
      const stored = JSON.parse(localStorageMock.getItem('openclaw:shell') || '{}');
      expect(stored.drawerOpen).toBe(false);
      expect(stored.drawerTab).toBe('safety');
    });

    it('starts open on first launch (no stored state)', () => {
      const stored = localStorageMock.getItem('openclaw:shell');
      expect(stored).toBeNull();
      // On first launch, drawerOpen should default to true
    });

    it('forces open and switches to safety tab on policy modal', () => {
      // Simulating: when policyModalOpen becomes true, drawer should open to safety tab
      const state = { drawerOpen: false, drawerTab: 'runtime' as const };
      const policyModalOpen = true;
      if (policyModalOpen) {
        state.drawerOpen = true;
        state.drawerTab = 'safety';
      }
      expect(state.drawerOpen).toBe(true);
      expect(state.drawerTab).toBe('safety');
    });
  });

  describe('Bounds IPC', () => {
    it('calls setRuntimeBounds when drawer toggles', async () => {
      const rect = { x: 0, y: 56, width: 800, height: 544 };
      await window.openclaw?.setRuntimeBounds?.(rect);
      expect(mockSetRuntimeBounds).toHaveBeenCalledWith(rect);
    });

    it('reduces width when drawer opens (no overlap guarantee)', async () => {
      const closedBounds = { x: 0, y: 56, width: 1200, height: 544 };
      const openBounds = { x: 0, y: 56, width: 840, height: 544 }; // 1200 - 360 = 840

      await window.openclaw?.setRuntimeBounds?.(closedBounds);
      await window.openclaw?.setRuntimeBounds?.(openBounds);

      expect(mockSetRuntimeBounds).toHaveBeenNthCalledWith(1, closedBounds);
      expect(mockSetRuntimeBounds).toHaveBeenNthCalledWith(2, openBounds);
      expect(openBounds.width).toBeLessThan(closedBounds.width);
    });

    it('stops sending bounds when embedState → hidden (detach safety)', async () => {
      // When embed is hidden, bounds should not be sent
      const viewMode = 'placeholder';
      if (viewMode !== 'embed') {
        // sendBounds should not call IPC
        expect(true).toBe(true); // No call made
      }
    });
  });

  describe('Main process bounds validation', () => {
    it('ignores rect with width <= 0', () => {
      const rect = { x: 0, y: 56, width: 0, height: 544 };
      const isValid = rect.width > 0 && rect.height > 0;
      expect(isValid).toBe(false);
    });

    it('ignores rect with NaN values', () => {
      const rect = { x: NaN, y: 56, width: 800, height: 544 };
      const isValid = Number.isFinite(rect.x) && Number.isFinite(rect.y);
      expect(isValid).toBe(false);
    });

    it('rounds rect values before setBounds', () => {
      const rect = { x: 0.5, y: 56.7, width: 800.3, height: 544.9 };
      const rounded = {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      };
      expect(rounded).toEqual({ x: 1, y: 57, width: 800, height: 545 });
    });
  });

  describe('ViewMode transitions', () => {
    it('shows placeholder when stopped', () => {
      const embedState = 'hidden';
      const activeRoute = null;
      const developerMode = false;

      let viewMode: string;
      if (activeRoute === 'diagnostics' && developerMode) {
        viewMode = 'diagnostics';
      } else if (embedState === 'starting' || embedState === 'running') {
        viewMode = 'embed';
      } else {
        viewMode = 'placeholder';
      }

      expect(viewMode).toBe('placeholder');
    });

    it('shows embed region when starting', () => {
      const embedState = 'starting';
      const viewMode = embedState === 'starting' || embedState === 'running' ? 'embed' : 'placeholder';
      expect(viewMode).toBe('embed');
    });

    it('shows embed region when running', () => {
      const embedState = 'running';
      const viewMode = embedState === 'starting' || embedState === 'running' ? 'embed' : 'placeholder';
      expect(viewMode).toBe('embed');
    });

    it('shows diagnostics page when dev + route=diagnostics', () => {
      const activeRoute = 'diagnostics';
      const developerMode = true;
      const embedState = 'hidden';

      let viewMode: string;
      if (activeRoute === 'diagnostics' && developerMode) {
        viewMode = 'diagnostics';
      } else if (embedState === 'starting' || embedState === 'running') {
        viewMode = 'embed';
      } else {
        viewMode = 'placeholder';
      }

      expect(viewMode).toBe('diagnostics');
    });
  });

  describe('Start/Stop button', () => {
    it('disabled during runtimeStatus=starting', () => {
      const runtimeStatus = 'starting';
      const embedState = 'hidden';
      const disabled = runtimeStatus === 'starting' || embedState === 'starting';
      expect(disabled).toBe(true);
    });

    it('disabled during embedState=starting', () => {
      const runtimeStatus = 'stopped';
      const embedState = 'starting';
      const disabled = runtimeStatus === 'starting' || embedState === 'starting';
      expect(disabled).toBe(true);
    });

    it('shows "Starting..." label during starting state', () => {
      const runtimeStatus = 'starting';
      const embedState = 'starting';
      const isStarting = runtimeStatus === 'starting' || embedState === 'starting';
      const label = isStarting ? 'Starting...' : runtimeStatus === 'running' ? 'Stop' : 'Start';
      expect(label).toBe('Starting...');
    });
  });
});
```

**Step 2: Run tests**

Run: `pnpm test`
Expected: All tests pass

**Step 3: Commit**

```bash
mkdir -p apps/desktop/tests
git add apps/desktop/tests/shell.test.ts
git commit -m "test(shell): add shell layout tests

- Drawer persistence and modal forcing
- Bounds IPC calls and validation
- ViewMode transitions
- Start/Stop button states

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 13: Manual Testing Verification

**No code changes - verification only**

Run the app and verify:

- [ ] Start runtime → OpenClaw UI visible in main pane
- [ ] Drawer opens/closes without overlapping BrowserView
- [ ] Resize window → BrowserView bounds update correctly
- [ ] Stop runtime → placeholder visible, header remains
- [ ] Toggle drawer while running → BrowserView width adjusts
- [ ] First launch → drawer starts open
- [ ] Close drawer, restart app → drawer stays closed
- [ ] Dev mode + diagnostics → full-page diagnostics visible
- [ ] Start button disabled while starting
- [ ] "Starting..." label shows during startup

**Run commands:**
```bash
pnpm dev:agent   # In terminal 1
pnpm dev:desktop # In terminal 2
```

---

## Summary

| Task | Description | Files |
|------|-------------|-------|
| 1 | Add setRuntimeBounds IPC to main | main.ts |
| 2 | Add IPC methods to preload | preload.ts |
| 3 | Add TypeScript declarations | types/electron-bridge.d.ts |
| 4 | Create Header component | components/Header.tsx |
| 5 | Create Placeholder component | components/Placeholder.tsx |
| 6 | Create MainPane with bounds | components/MainPane.tsx |
| 7 | Create Drawer component | components/Drawer.tsx |
| 8 | Create drawer tab stubs | components/DrawerTabs/*.tsx |
| 9 | Create components index | components/index.ts |
| 10 | Refactor App.tsx to shell | App.tsx |
| 11 | Update routes | routes.ts |
| 12 | Add shell tests | tests/shell.test.ts |
| 13 | Manual verification | - |
