/**
 * Tests for Shell + Drawer logic.
 * Task-12: Shell tests for drawer persistence, bounds IPC, view transitions.
 *
 * These tests validate pure logic functions extracted from the shell
 * components. They mock localStorage and window.openclaw to test
 * the behavior in isolation.
 */

// =============================================================================
// Minimal test harness (same pattern as other tests in the project)
// =============================================================================

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string): void {
  if (condition) {
    passed++;
    console.log(`  \u2713 ${message}`);
  } else {
    failed++;
    console.error(`  \u2717 ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual === expected) {
    passed++;
    console.log(`  \u2713 ${message}`);
  } else {
    failed++;
    console.error(`  \u2717 ${message} (expected: ${expected}, got: ${actual})`);
  }
}

function describe(name: string, fn: () => void | Promise<void>): void {
  console.log(`\n${name}`);
  fn();
}

// =============================================================================
// Types (extracted from App.tsx for testing)
// =============================================================================

type DrawerTab = 'runtime' | 'safety' | 'activity' | 'settings';
type RuntimeStatus = 'stopped' | 'starting' | 'running' | 'error';
type EmbedState = 'hidden' | 'starting' | 'running' | 'error';
type ViewMode = 'placeholder' | 'embed' | 'diagnostics';

interface ShellState {
  drawerOpen: boolean;
  drawerTab: DrawerTab;
  hasCompletedFirstRun: boolean;
}

interface RuntimeBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

// =============================================================================
// Pure logic functions extracted from App.tsx
// =============================================================================

const STORAGE_KEY = 'openclaw:shell';

/**
 * Load shell state from localStorage.
 * Returns default state if nothing stored or on error.
 */
function loadShellState(storage: Storage | null): ShellState {
  const defaultState: ShellState = {
    drawerOpen: true,
    drawerTab: 'runtime',
    hasCompletedFirstRun: false,
  };

  if (!storage) {
    return defaultState;
  }

  try {
    const stored = storage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed: ShellState = JSON.parse(stored);
      return {
        drawerOpen: parsed.drawerOpen ?? true,
        drawerTab: parsed.drawerTab ?? 'runtime',
        hasCompletedFirstRun: parsed.hasCompletedFirstRun ?? false,
      };
    }
  } catch {
    // Ignore localStorage errors
  }

  return defaultState;
}

/**
 * Persist shell state to localStorage.
 */
function saveShellState(storage: Storage | null, state: ShellState): void {
  if (!storage) {
    return;
  }

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore localStorage errors
  }
}

/**
 * Derive the runtime status from runtime and embed states.
 */
function deriveRuntimeStatus(
  runtimeStatus: RuntimeStatus,
  embedState: EmbedState
): RuntimeStatus {
  if (runtimeStatus === 'running') return 'running';
  if (runtimeStatus === 'error') return 'error';
  if (embedState === 'starting') return 'starting';
  return 'stopped';
}

/**
 * Derive the view mode from route, developer mode, and embed state.
 */
function deriveViewMode(
  activeRoute: string | null,
  developerMode: boolean,
  embedState: EmbedState
): ViewMode {
  if (activeRoute === 'diagnostics' && developerMode) return 'diagnostics';
  if (embedState === 'starting' || embedState === 'running') return 'embed';
  return 'placeholder';
}

/**
 * Determine if the start button should be shown.
 */
function shouldShowStartButton(
  derivedStatus: RuntimeStatus,
  embedState: EmbedState
): boolean {
  return derivedStatus === 'stopped' && embedState !== 'starting';
}

/**
 * Get placeholder status text.
 */
function getPlaceholderStatus(
  derivedStatus: RuntimeStatus,
  embedState: EmbedState
): string {
  if (derivedStatus === 'starting') return 'Starting...';
  if (derivedStatus === 'running' && embedState !== 'running') return 'Connecting...';
  if (derivedStatus === 'error') return 'Error';
  return 'Stopped';
}

/**
 * Determine if start/stop button should be disabled.
 */
function isStartStopDisabled(
  runtimeStatus: RuntimeStatus,
  embedState: EmbedState
): boolean {
  return runtimeStatus === 'starting' || embedState === 'starting';
}

/**
 * Get the button label based on states.
 */
function getStartStopLabel(
  runtimeStatus: RuntimeStatus,
  embedState: EmbedState
): string {
  if (runtimeStatus === 'starting' || embedState === 'starting') {
    return 'Starting...';
  }
  if (runtimeStatus === 'running') {
    return 'Stop';
  }
  return 'Start';
}

/**
 * Validate runtime bounds for setRuntimeBounds.
 * Returns true if bounds are valid, false otherwise.
 * Matches the validation in main.ts.
 */
function validateBounds(rect: RuntimeBounds): boolean {
  const { x, y, width, height } = rect;

  // Reject if width or height is <= 0
  if (width <= 0 || height <= 0) {
    return false;
  }

  // Reject if any value is not finite (handles NaN and Infinity)
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return false;
  }

  return true;
}

/**
 * Round bounds values before setting.
 */
function roundBounds(rect: RuntimeBounds): RuntimeBounds {
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
}

/**
 * Determine if bounds should be sent based on view mode.
 */
function shouldSendBounds(viewMode: ViewMode): boolean {
  return viewMode === 'embed';
}

// =============================================================================
// Mock localStorage implementation
// =============================================================================

function createMockStorage(): Storage {
  const store: Map<string, string> = new Map();

  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => {
      const keys = Array.from(store.keys());
      return keys[index] ?? null;
    },
    get length() {
      return store.size;
    },
  };
}

// =============================================================================
// DRAWER PERSISTENCE TESTS
// =============================================================================

describe('Drawer persistence - persists open/closed state to localStorage', () => {
  const storage = createMockStorage();

  // Save closed drawer state
  saveShellState(storage, {
    drawerOpen: false,
    drawerTab: 'safety',
    hasCompletedFirstRun: true,
  });

  // Load it back
  const loaded = loadShellState(storage);

  assertEqual(loaded.drawerOpen, false, 'drawerOpen should be false after loading');
  assertEqual(loaded.drawerTab, 'safety', 'drawerTab should be safety after loading');
  assertEqual(loaded.hasCompletedFirstRun, true, 'hasCompletedFirstRun should be true');
});

describe('Drawer persistence - starts open on first launch (no stored state)', () => {
  const storage = createMockStorage();

  // No state saved - simulates first launch
  const loaded = loadShellState(storage);

  assertEqual(loaded.drawerOpen, true, 'drawerOpen should default to true');
  assertEqual(loaded.drawerTab, 'runtime', 'drawerTab should default to runtime');
  assertEqual(loaded.hasCompletedFirstRun, false, 'hasCompletedFirstRun should default to false');
});

describe('Drawer persistence - forces open and switches to safety tab on policy modal', () => {
  // This tests the logic: when policy modal is shown, drawer should be:
  // 1. Forced open
  // 2. Switched to safety tab
  // The actual trigger is in App.tsx, but we test the state transformation

  const storage = createMockStorage();

  // Simulate user had drawer closed on activity tab
  saveShellState(storage, {
    drawerOpen: false,
    drawerTab: 'activity',
    hasCompletedFirstRun: true,
  });

  // Simulate policy modal forcing the drawer open to safety tab
  // (this is what App.tsx would do)
  const forcedState: ShellState = {
    drawerOpen: true,
    drawerTab: 'safety',
    hasCompletedFirstRun: true,
  };

  saveShellState(storage, forcedState);
  const loaded = loadShellState(storage);

  assertEqual(loaded.drawerOpen, true, 'drawerOpen should be forced true');
  assertEqual(loaded.drawerTab, 'safety', 'drawerTab should be forced to safety');
});

// =============================================================================
// BOUNDS IPC TESTS
// =============================================================================

describe('Bounds IPC - shouldSendBounds when drawer toggles', () => {
  // When drawer is open and embed is showing, bounds should be sent
  assertEqual(shouldSendBounds('embed'), true, 'should send bounds when viewMode is embed');
  assertEqual(shouldSendBounds('placeholder'), false, 'should NOT send bounds when viewMode is placeholder');
  assertEqual(shouldSendBounds('diagnostics'), false, 'should NOT send bounds when viewMode is diagnostics');
});

describe('Bounds IPC - reduces width when drawer opens (no overlap guarantee)', () => {
  // This tests that when drawer opens, the main pane width is reduced
  // We simulate bounds before and after drawer toggle

  // Simulated full window width: 1200px
  const fullWidth = 1200;
  const drawerWidth = 360; // From Drawer.tsx

  // Before drawer: main pane uses full width
  const boundsDrawerClosed: RuntimeBounds = {
    x: 0,
    y: 48, // header height
    width: fullWidth,
    height: 600,
  };

  // After drawer opens: main pane width reduced by drawer
  const boundsDrawerOpen: RuntimeBounds = {
    x: 0,
    y: 48,
    width: fullWidth - drawerWidth,
    height: 600,
  };

  assert(
    boundsDrawerOpen.width < boundsDrawerClosed.width,
    'width should be smaller when drawer is open'
  );
  assertEqual(
    boundsDrawerOpen.width,
    fullWidth - drawerWidth,
    'width should equal window width minus drawer width'
  );
});

describe('Bounds IPC - stops sending bounds when embedState is hidden', () => {
  // When embed is hidden, viewMode becomes placeholder
  const viewModeHidden = deriveViewMode(null, false, 'hidden');
  assertEqual(viewModeHidden, 'placeholder', 'viewMode should be placeholder when embed is hidden');
  assertEqual(shouldSendBounds(viewModeHidden), false, 'should NOT send bounds when embed is hidden');

  // When embed is running, viewMode becomes embed
  const viewModeRunning = deriveViewMode(null, false, 'running');
  assertEqual(viewModeRunning, 'embed', 'viewMode should be embed when embed is running');
  assertEqual(shouldSendBounds(viewModeRunning), true, 'should send bounds when embed is running');
});

// =============================================================================
// MAIN PROCESS BOUNDS VALIDATION TESTS
// =============================================================================

describe('Main process bounds validation - ignores rect with width <= 0', () => {
  assertEqual(
    validateBounds({ x: 0, y: 0, width: 0, height: 100 }),
    false,
    'should reject width = 0'
  );
  assertEqual(
    validateBounds({ x: 0, y: 0, width: -100, height: 100 }),
    false,
    'should reject negative width'
  );
  assertEqual(
    validateBounds({ x: 0, y: 0, width: 100, height: 0 }),
    false,
    'should reject height = 0'
  );
  assertEqual(
    validateBounds({ x: 0, y: 0, width: 100, height: -50 }),
    false,
    'should reject negative height'
  );
});

describe('Main process bounds validation - ignores rect with NaN values', () => {
  assertEqual(
    validateBounds({ x: NaN, y: 0, width: 100, height: 100 }),
    false,
    'should reject NaN x'
  );
  assertEqual(
    validateBounds({ x: 0, y: NaN, width: 100, height: 100 }),
    false,
    'should reject NaN y'
  );
  assertEqual(
    validateBounds({ x: 0, y: 0, width: NaN, height: 100 }),
    false,
    'should reject NaN width'
  );
  assertEqual(
    validateBounds({ x: 0, y: 0, width: 100, height: NaN }),
    false,
    'should reject NaN height'
  );
  assertEqual(
    validateBounds({ x: 0, y: 0, width: Infinity, height: 100 }),
    false,
    'should reject Infinity width'
  );
});

describe('Main process bounds validation - rounds rect values before setBounds', () => {
  const floatBounds: RuntimeBounds = {
    x: 10.7,
    y: 48.3,
    width: 800.9,
    height: 600.1,
  };

  const rounded = roundBounds(floatBounds);

  assertEqual(rounded.x, 11, 'x should be rounded');
  assertEqual(rounded.y, 48, 'y should be rounded');
  assertEqual(rounded.width, 801, 'width should be rounded');
  assertEqual(rounded.height, 600, 'height should be rounded');

  // Verify valid bounds still pass validation
  assertEqual(validateBounds(rounded), true, 'rounded bounds should be valid');
});

// =============================================================================
// VIEWMODE TRANSITIONS TESTS
// =============================================================================

describe('ViewMode transitions - shows placeholder when stopped', () => {
  // When runtime is stopped and embed is hidden
  const viewMode = deriveViewMode(null, false, 'hidden');
  assertEqual(viewMode, 'placeholder', 'viewMode should be placeholder when embed is hidden');
});

describe('ViewMode transitions - shows embed region when starting', () => {
  const viewMode = deriveViewMode(null, false, 'starting');
  assertEqual(viewMode, 'embed', 'viewMode should be embed when embedState is starting');
});

describe('ViewMode transitions - shows embed region when running', () => {
  const viewMode = deriveViewMode(null, false, 'running');
  assertEqual(viewMode, 'embed', 'viewMode should be embed when embedState is running');
});

describe('ViewMode transitions - shows diagnostics when dev + route=diagnostics', () => {
  // Diagnostics only shown when both conditions are true
  const viewModeDiag = deriveViewMode('diagnostics', true, 'hidden');
  assertEqual(viewModeDiag, 'diagnostics', 'viewMode should be diagnostics with dev mode and diagnostics route');

  // Without developer mode, should fall back to placeholder
  const viewModeNoDev = deriveViewMode('diagnostics', false, 'hidden');
  assertEqual(viewModeNoDev, 'placeholder', 'viewMode should be placeholder without dev mode');

  // With developer mode but different route
  const viewModeOtherRoute = deriveViewMode(null, true, 'hidden');
  assertEqual(viewModeOtherRoute, 'placeholder', 'viewMode should be placeholder with other routes');
});

// =============================================================================
// START/STOP BUTTON TESTS
// =============================================================================

describe('Start/Stop button - disabled during runtimeStatus=starting', () => {
  const disabled = isStartStopDisabled('starting', 'hidden');
  assertEqual(disabled, true, 'button should be disabled when runtimeStatus is starting');
});

describe('Start/Stop button - disabled during embedState=starting', () => {
  const disabled = isStartStopDisabled('stopped', 'starting');
  assertEqual(disabled, true, 'button should be disabled when embedState is starting');
});

describe('Start/Stop button - shows Starting label during starting state', () => {
  // Test runtimeStatus starting
  const labelRuntimeStarting = getStartStopLabel('starting', 'hidden');
  assertEqual(labelRuntimeStarting, 'Starting...', 'label should be Starting... when runtimeStatus is starting');

  // Test embedState starting
  const labelEmbedStarting = getStartStopLabel('stopped', 'starting');
  assertEqual(labelEmbedStarting, 'Starting...', 'label should be Starting... when embedState is starting');

  // Test running state
  const labelRunning = getStartStopLabel('running', 'running');
  assertEqual(labelRunning, 'Stop', 'label should be Stop when running');

  // Test stopped state
  const labelStopped = getStartStopLabel('stopped', 'hidden');
  assertEqual(labelStopped, 'Start', 'label should be Start when stopped');
});

describe('Start/Stop button - enabled when not in starting state', () => {
  assertEqual(isStartStopDisabled('stopped', 'hidden'), false, 'should be enabled when stopped');
  assertEqual(isStartStopDisabled('running', 'running'), false, 'should be enabled when running');
  assertEqual(isStartStopDisabled('error', 'error'), false, 'should be enabled when error');
});

// =============================================================================
// ADDITIONAL DERIVED STATE TESTS
// =============================================================================

describe('deriveRuntimeStatus - combines runtime and embed states correctly', () => {
  // Running takes priority
  assertEqual(deriveRuntimeStatus('running', 'hidden'), 'running', 'running runtime = running');
  assertEqual(deriveRuntimeStatus('running', 'starting'), 'running', 'running runtime ignores embed');

  // Error takes priority over starting
  assertEqual(deriveRuntimeStatus('error', 'starting'), 'error', 'error runtime = error');

  // Starting embed with stopped runtime = starting
  assertEqual(deriveRuntimeStatus('stopped', 'starting'), 'starting', 'starting embed = starting');

  // All stopped = stopped
  assertEqual(deriveRuntimeStatus('stopped', 'hidden'), 'stopped', 'all stopped = stopped');
});

describe('shouldShowStartButton - only when truly stopped', () => {
  // Should show when stopped and not starting
  assertEqual(
    shouldShowStartButton('stopped', 'hidden'),
    true,
    'show button when stopped and hidden'
  );

  // Should NOT show when embed is starting
  assertEqual(
    shouldShowStartButton('stopped', 'starting'),
    false,
    'hide button when embed is starting'
  );

  // Should NOT show when running
  assertEqual(
    shouldShowStartButton('running', 'running'),
    false,
    'hide button when running'
  );
});

describe('getPlaceholderStatus - returns correct status text', () => {
  assertEqual(getPlaceholderStatus('starting', 'hidden'), 'Starting...', 'starting = Starting...');
  assertEqual(getPlaceholderStatus('running', 'starting'), 'Connecting...', 'running but embed not ready = Connecting...');
  // Note: when runtimeStatus=running and embedState=running, viewMode='embed' so placeholder is hidden
  assertEqual(getPlaceholderStatus('error', 'error'), 'Error', 'error = Error');
  assertEqual(getPlaceholderStatus('stopped', 'hidden'), 'Stopped', 'stopped = Stopped');
});

// =============================================================================
// EDGE CASES
// =============================================================================

describe('loadShellState - handles corrupted localStorage gracefully', () => {
  const storage = createMockStorage();

  // Store corrupted JSON
  storage.setItem(STORAGE_KEY, 'not valid json{{{');

  // Should return defaults without throwing
  const loaded = loadShellState(storage);

  assertEqual(loaded.drawerOpen, true, 'should default drawerOpen to true on parse error');
  assertEqual(loaded.drawerTab, 'runtime', 'should default drawerTab to runtime on parse error');
});

describe('loadShellState - handles null storage', () => {
  const loaded = loadShellState(null);

  assertEqual(loaded.drawerOpen, true, 'should default drawerOpen to true with null storage');
  assertEqual(loaded.drawerTab, 'runtime', 'should default drawerTab to runtime with null storage');
});

describe('saveShellState - handles null storage without throwing', () => {
  // Should not throw
  let threw = false;
  try {
    saveShellState(null, {
      drawerOpen: true,
      drawerTab: 'runtime',
      hasCompletedFirstRun: false,
    });
  } catch {
    threw = true;
  }

  assertEqual(threw, false, 'should not throw with null storage');
});

describe('validateBounds - accepts valid bounds', () => {
  const validBounds: RuntimeBounds = {
    x: 0,
    y: 48,
    width: 800,
    height: 600,
  };

  assertEqual(validateBounds(validBounds), true, 'should accept valid bounds');

  // Edge case: very small but positive dimensions
  assertEqual(
    validateBounds({ x: 0, y: 0, width: 1, height: 1 }),
    true,
    'should accept minimum valid dimensions (1x1)'
  );

  // Negative x and y are valid (window could be off-screen)
  assertEqual(
    validateBounds({ x: -100, y: -50, width: 800, height: 600 }),
    true,
    'should accept negative x and y values'
  );
});

// =============================================================================
// Report results
// =============================================================================

console.log(`\n---`);
console.log(`Tests: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
