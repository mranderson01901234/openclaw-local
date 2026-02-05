# Shell + Drawer Refactor Design

**Date:** 2026-02-05
**Status:** Ready for implementation

## Overview

Refactor the openclaw-local desktop app UI from a full-page navigation model to a shell layout where:
- OpenClaw UI (BrowserView) dominates the main pane when running
- Control plane remains always accessible via fixed header + collapsible right drawer
- Control plane is never fully hidden when embed is running

## Layout Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│ HEADER (56px)                                                   │
│ [Logo "OpenClaw Local"] [Status Dot] [Security Pill]            │
│                        [Start/Stop] [Dev Toggle] [Drawer ☰/×]   │
├───────────────────────────────────────────┬─────────────────────┤
│                                           │ DRAWER (360px)      │
│           MAIN PANE                       │ [Runtime|Safety|    │
│                                           │  Activity|Settings] │
│  - BrowserView when running/starting      ├─────────────────────┤
│  - Placeholder when stopped               │                     │
│  - Diagnostics page (dev-only)            │   Tab Content       │
│                                           │                     │
└───────────────────────────────────────────┴─────────────────────┘
```

**Key dimensions:**
- Header: 56px fixed height (unchanged)
- Drawer: 360px width when open, 0px when closed
- Main pane: fills remaining space (width adjusts when drawer toggles)

## IPC Contract for Bounds

**New IPC endpoint (additive):**

```typescript
// Preload bridge
setRuntimeBounds: (rect: { x: number; y: number; width: number; height: number }): Promise<void>

// Main process handler
ipcMain.handle('openclaw:setRuntimeBounds', async (_event, rect) => { ... });
```

**Renderer responsibilities:**
1. Measure main pane container via `getBoundingClientRect()`
2. Map `{ left, top, width, height }` to `{ x, y, width, height }`
3. Send bounds on: mount, resize (debounced 16ms), drawer toggle, immediately after attach
4. Skip if rect unchanged (dedup)
5. Guard `window.openclaw?.setRuntimeBounds` existence, swallow rejections

**Main process responsibilities:**
1. Validate rect: ignore if width/height ≤ 0, NaN, or not finite
2. Apply `Math.round()` to all values before `setBounds()`
3. Do not call `setBounds()` if `runtimeView` is null/detached
4. Remove `HEADER_HEIGHT` constant and `updateRuntimeViewBounds()` function

## State Model

### Core State

```typescript
// Lifecycle states
runtimeStatus: 'stopped' | 'starting' | 'running' | 'error'
embedState: 'hidden' | 'starting' | 'running' | 'error'
securityMode: 'RAW_UNRESTRICTED' | 'RAW_RESTRICTED' | 'RESTRICT_ME'
mode: 'raw' | 'guided' | 'guarded'

// Shell state
drawerOpen: boolean
drawerTab: 'runtime' | 'safety' | 'activity' | 'settings'
```

### Derived State

```typescript
// If API only returns running/stopped, derive starting from context:
const derivedRuntimeStatus = useMemo(() => {
  if (runtimeStatus === 'running') return 'running';
  if (runtimeStatus === 'error') return 'error';
  if (embedState === 'starting') return 'starting';
  return 'stopped';
}, [runtimeStatus, embedState]);

// View mode
type ViewMode = 'placeholder' | 'embed' | 'diagnostics';

const viewMode: ViewMode = useMemo(() => {
  if (activeRoute === 'diagnostics' && developerMode) return 'diagnostics';
  if (embedState === 'starting' || embedState === 'running') return 'embed';
  return 'placeholder';
}, [activeRoute, developerMode, embedState]);

// Start button visibility
const showStartButton = derivedRuntimeStatus === 'stopped' && embedState !== 'starting';

// Placeholder status label
const placeholderStatus = useMemo(() => {
  if (derivedRuntimeStatus === 'starting') return 'Starting...';
  if (derivedRuntimeStatus === 'running' && embedState !== 'running') return 'Connecting...';
  if (derivedRuntimeStatus === 'error') return 'Error';
  return 'Stopped';
}, [derivedRuntimeStatus, embedState]);
```

### Drawer Persistence

```typescript
const STORAGE_KEY = 'openclaw:shell';

// On mount:
useEffect(() => {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    const { drawerOpen, drawerTab, hasCompletedFirstRun } = JSON.parse(stored);
    setDrawerOpen(hasCompletedFirstRun ? drawerOpen : true);  // first launch = open
    setDrawerTab(drawerTab ?? 'runtime');
  } else {
    setDrawerOpen(true);  // true first launch
  }
}, []);

// Persist on change:
useEffect(() => {
  const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, drawerOpen, drawerTab }));
}, [drawerOpen, drawerTab]);

// Mark first run complete when embed succeeds:
useEffect(() => {
  if (embedState === 'running') {
    const current = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (!current.hasCompletedFirstRun) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, hasCompletedFirstRun: true }));
    }
  }
}, [embedState]);

// Force open + safety tab on modal:
useEffect(() => {
  if (policyModalOpen || hardeningModalOpen) {
    setDrawerOpen(true);
    setDrawerTab('safety');
  }
}, [policyModalOpen, hardeningModalOpen]);
```

## Component Structure

### File Changes

**New files:**
- `components/Drawer.tsx` — Right drawer container + tab bar
- `components/DrawerTabs/RuntimeTab.tsx` — Extracted from dashboard page, reuses `useDashboardState`
- `components/DrawerTabs/SafetyTab.tsx` — Merged security + execution mode panels
- `components/DrawerTabs/ActivityTab.tsx` — Extracted from activity page
- `components/DrawerTabs/SettingsTab.tsx` — Stub: "Model selection coming soon"
- `components/Placeholder.tsx` — Stopped/starting state main pane
- `components/MainPane.tsx` — Orchestrates viewMode, measures/reports bounds
- `tests/shell.test.ts` — Shell layout tests

**Modified files:**
- `main.ts` — Add `setRuntimeBounds` IPC, remove `HEADER_HEIGHT` and old bounds logic
- `preload.ts` — Add `setRuntimeBounds` to bridge
- `Header.tsx` — Add Start/Stop button, drawer toggle (☰/×)
- `App.tsx` — Shell layout, state model, remove "hide on running" logic
- `routes.ts` — Remove deleted routes, keep diagnostics

**Keep (dev-only, temporary):**
- `ControlDeck.tsx` — For rollback during stabilization, remove once stable

**Delete (after stabilization):**
- Full-page components for dashboard, security, execution-mode, activity

### Component Hierarchy

```tsx
<App>
  <Header
    runtimeStatus={derivedRuntimeStatus}
    embedState={embedState}
    onStartStop={handleStartStop}
    startStopDisabled={derivedRuntimeStatus === 'starting' || embedState === 'starting'}
    drawerOpen={drawerOpen}
    onToggleDrawer={() => setDrawerOpen(!drawerOpen)}
    ...existing props
  />

  <div className="shell-body">  {/* flex row */}
    <MainPane viewMode={viewMode} drawerOpen={drawerOpen}>
      {viewMode === 'placeholder' && (
        <Placeholder
          status={placeholderStatus}
          showStartButton={showStartButton}
          onStart={handleStart}
          onOpenDrawer={() => setDrawerOpen(true)}
        />
      )}
      {viewMode === 'diagnostics' && <DiagnosticsPage />}
      {/* viewMode === 'embed': empty div, BrowserView renders over it */}
    </MainPane>

    {drawerOpen && (
      <Drawer
        activeTab={drawerTab}
        onTabChange={setDrawerTab}
        onClose={() => setDrawerOpen(false)}
      >
        {drawerTab === 'runtime' && <RuntimeTab ... />}
        {drawerTab === 'safety' && <SafetyTab ... />}
        {drawerTab === 'activity' && <ActivityTab ... />}
        {drawerTab === 'settings' && <SettingsTab />}
      </Drawer>
    )}
  </div>

  {/* Modals remain at App level */}
  <PolicyDecisionModal ... />
  <HardeningErrorModal ... />
</App>
```

## Header Modifications

**New props:**
```typescript
interface HeaderProps {
  // Existing
  showBackButton: boolean;
  onBack: () => void;
  securityMode?: string;
  developerMode: boolean;
  onToggleDeveloperMode: () => void;
  // New
  runtimeStatus: 'stopped' | 'starting' | 'running' | 'error';
  embedState: 'hidden' | 'starting' | 'running' | 'error';
  onStartStop: () => void;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
}
```

**Start/Stop button:**
- Label: "Start" (stopped), "Starting..." (starting), "Stop" (running)
- Disabled when: `runtimeStatus === 'starting' || embedState === 'starting'`

**Drawer toggle:**
- Icon: "☰" when closed, "×" when open
- aria-expanded, aria-label for accessibility

**Back button:**
- Only appears when viewing Diagnostics page (dev-only)

## MainPane Bounds Implementation

```typescript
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
    let timeoutId: number;
    const handleResize = () => {
      clearTimeout(timeoutId);
      timeoutId = window.setTimeout(sendBounds, 16);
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

  return (
    <div ref={containerRef} style={mainPaneStyle}>
      {children}
    </div>
  );
};
```

**Additional requirement:** Call `sendBounds()` immediately after `attachRuntimeView()` succeeds in the attach flow.

## Main Process Handler

```typescript
ipcMain.handle('openclaw:setRuntimeBounds', async (_event, rect: {
  x: number;
  y: number;
  width: number;
  height: number;
}): Promise<void> => {
  if (!runtimeView || !mainWindow) return;

  const { x, y, width, height } = rect;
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
```

## Drawer Tabs Content

| Tab | Source | Content |
|-----|--------|---------|
| **Runtime** | dashboard page + `useDashboardState` | Status, mounts, container info, full Start/Stop/Restart controls |
| **Safety** | security + execution-mode pages | Security Mode selector, Execution Mode selector |
| **Activity** | activity page | Warnings/signals list |
| **Settings** | new | Stub: "Model selection coming soon" |

## Test Coverage

```typescript
describe('Shell Layout', () => {
  describe('Drawer', () => {
    it('persists open/closed state to localStorage');
    it('starts open on first launch (no stored state)');
    it('forces open and switches to safety tab on policy modal');
    it('forces open and switches to safety tab on hardening modal');
  });

  describe('Bounds IPC', () => {
    it('calls setRuntimeBounds when drawer toggles');
    it('calls setRuntimeBounds on window resize (debounced)');
    it('calls setRuntimeBounds immediately after attachRuntimeView');
    it('skips setRuntimeBounds if rect unchanged');
    it('reduces width when drawer opens (no overlap guarantee)');
    it('stops sending bounds when embedState → hidden (detach safety)');
  });

  describe('Main process bounds validation', () => {
    it('ignores rect with width <= 0');
    it('ignores rect with NaN values');
    it('rounds rect values before setBounds');
    it('does not call setBounds if runtimeView is null');
  });

  describe('ViewMode transitions', () => {
    it('shows placeholder when stopped');
    it('shows embed region when starting');
    it('shows embed region when running');
    it('shows diagnostics page when dev + route=diagnostics');
  });

  describe('Start/Stop button', () => {
    it('disabled during runtimeStatus=starting');
    it('disabled during embedState=starting');
    it('shows "Starting..." label during starting state');
  });
});
```

## Implementation Order

1. **IPC foundation** — Add `setRuntimeBounds` to preload + main, remove old bounds logic
2. **Shell layout** — Create MainPane, Drawer components; modify App.tsx layout
3. **Header updates** — Add Start/Stop, drawer toggle
4. **Drawer tabs** — Extract RuntimeTab, SafetyTab, ActivityTab from existing pages
5. **Placeholder** — Create stopped-state main pane
6. **State cleanup** — Implement persistence, modal forcing, derived states
7. **Remove hide logic** — Delete `display: none` when embedState=running
8. **Tests** — Add shell.test.ts
9. **Cleanup** — Remove old page components (keep ControlDeck dev-only initially)

## Manual Testing Checklist

- [ ] Start runtime → OpenClaw UI visible in main pane
- [ ] Drawer opens/closes without overlapping BrowserView
- [ ] Resize window → BrowserView bounds update correctly
- [ ] Stop runtime → placeholder visible, top strip remains
- [ ] Toggle drawer while running → BrowserView width adjusts
- [ ] First launch → drawer starts open
- [ ] Close drawer, restart app → drawer stays closed
- [ ] Policy modal triggers → drawer opens to safety tab
- [ ] Hardening modal triggers → drawer opens to safety tab
- [ ] Dev mode + diagnostics route → full-page diagnostics visible
- [ ] Start button disabled while starting
- [ ] "Starting..." label shows during startup

## Constraints

- No upstream OpenClaw modifications
- No exec into container
- No container log parsing
- No container filesystem inspection
- No new dependencies
- IPC strictly additive (no breaking changes)
- Runtime readiness only via `isPortReachable()` + docker metadata
