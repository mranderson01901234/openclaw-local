import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { routes } from './routes';
import { Button, SectionHeader, pageContainerStyle } from './ui';
import {
  Header,
  Placeholder,
  MainPane,
  Drawer,
  DrawerTab,
  RuntimeTab,
  SafetyTab,
  ActivityTab,
  SettingsTab,
} from './components';
import './styles/theme.css';

// Import types from electron-bridge.d.ts (global augmentation)
import './types/electron-bridge';

type ExecutionMode = 'raw' | 'guided' | 'guarded';
type SecurityMode = 'RAW' | 'RAW_RESTRICTED' | 'RESTRICT_ME';
type RuntimeStatus = 'stopped' | 'starting' | 'running' | 'error';
type EmbedState = 'hidden' | 'starting' | 'running' | 'error';
type ViewMode = 'placeholder' | 'embed' | 'diagnostics';

type DockerInfo = {
  dockerDetected: boolean;
  dockerRunning: boolean;
  wsl2Backend: boolean;
  containerRunning: boolean;
};

type PortBinding = {
  hostIp: string;
  hostPort: string;
  containerPort: string;
  protocol: string;
};

type MountInfo = {
  type: string;
  source: string;
  destination: string;
  readOnly: boolean;
};

type ContainerSnapshot = {
  containerId?: string;
  running: boolean;
  image: {
    tag: string;
    digest: string;
  };
  ports: PortBinding[];
  env: Record<string, string>;
  mounts: MountInfo[];
};

type ParityDiff = {
  type: 'image' | 'port' | 'env' | 'mount';
  message: string;
  details?: Record<string, unknown>;
};

type ParityReport = {
  pass: boolean;
  diffs: ParityDiff[];
};

type RuntimeWarning = {
  timestamp: string;
  severity: 'info' | 'warning' | 'debug';
  message: string;
  event: string;
  metadata?: Record<string, unknown>;
};

type DiagnosticsState = {
  loading: boolean;
  error?: string;
  dockerInfo?: DockerInfo;
  snapshot?: ContainerSnapshot | null;
  parityReport?: ParityReport;
};

type ChecklistItem = {
  id: string;
  label: string;
  checked: boolean;
};

interface ShellState {
  drawerOpen: boolean;
  drawerTab: DrawerTab;
  hasCompletedFirstRun: boolean;
}

const initialChecklist = [
  { id: 'image', label: 'Verified upstream OpenClaw image/tag', checked: false },
  { id: 'port', label: 'Verified port bindings match upstream', checked: false },
  { id: 'env', label: 'Verified env vars match upstream', checked: false },
  { id: 'task', label: 'Ran identical task in upstream + local runtime', checked: false },
  { id: 'logs', label: 'Verified logs are comparable', checked: false },
  { id: 'network', label: 'Verified no unexpected LAN exposure', checked: false },
];

const API_BASE = 'http://localhost:4545';
const STORAGE_KEY = 'openclaw:shell';

// Cached auth token for mutating requests
let cachedToken: string | null = null;

/**
 * Get the auth token via Electron IPC (secure) or throw if unavailable.
 * The token is cached to avoid repeated IPC calls.
 * On 401 responses, the cache should be cleared and token re-fetched.
 */
const getAuthToken = async (): Promise<string> => {
  if (cachedToken) {
    return cachedToken;
  }

  // Use Electron IPC to get token from main process (reads from disk)
  if (!window.openclaw?.getAgentToken) {
    throw new Error('Token retrieval unavailable. Ensure the app is running in Electron.');
  }

  cachedToken = await window.openclaw.getAgentToken();
  return cachedToken;
};

/**
 * Clear the cached token. Called on 401 responses to force re-fetch.
 */
const clearTokenCache = (): void => {
  cachedToken = null;
};

/**
 * Make an authenticated POST request to the agent API.
 * On 401 response, clears cache, re-fetches token, and retries once.
 */
const authenticatedPost = async (path: string, body?: unknown): Promise<Response> => {
  const makeRequest = async (token: string): Promise<Response> => {
    return fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  };

  const token = await getAuthToken();
  const response = await makeRequest(token);

  // On 401, clear cache and retry once with fresh token
  if (response.status === 401) {
    clearTokenCache();
    const freshToken = await getAuthToken();
    return makeRequest(freshToken);
  }

  return response;
};

const fetchStatus = async () => {
  const res = await fetch(`${API_BASE}/status`);
  return res.json();
};

export const App = () => {
  // Execution mode state
  const [mode, setMode] = useState<ExecutionMode>('raw');
  const [modeChoice, setModeChoice] = useState<ExecutionMode>('raw');
  const [modeError, setModeError] = useState<string>();
  const [modeUpdating, setModeUpdating] = useState(false);
  const [restartRequired, setRestartRequired] = useState(false);
  const [restartMessage, setRestartMessage] = useState<string>();
  const [restartRunning, setRestartRunning] = useState(false);

  // UI state
  const [activeRoute, setActiveRoute] = useState<string | null>(null);
  const [developerMode, setDeveloperMode] = useState(false);

  // Runtime and embed state
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeStatus>('stopped');
  const [embedState, setEmbedState] = useState<EmbedState>('hidden');

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('runtime');
  const hasCompletedFirstRunRef = useRef(false);

  // Diagnostics state
  const [diagnostics, setDiagnostics] = useState<DiagnosticsState>({ loading: false });
  const [checklist, setChecklist] = useState<ChecklistItem[]>(initialChecklist);

  // Warnings state
  const [warnings, setWarnings] = useState<RuntimeWarning[]>([]);
  const [warningsLoading, setWarningsLoading] = useState(false);
  const [warningsError, setWarningsError] = useState<string>();

  // Security mode state
  const [securityMode, setSecurityMode] = useState<SecurityMode>('RAW');
  const [securityModeChoice, setSecurityModeChoice] = useState<SecurityMode>('RAW');
  const [securityModeError, setSecurityModeError] = useState<string>();
  const [securityModeUpdating, setSecurityModeUpdating] = useState(false);
  const [securityRestartRequired, setSecurityRestartRequired] = useState(false);
  const [securityRestartMessage, setSecurityRestartMessage] = useState<string>();
  const [securityRestartRunning, setSecurityRestartRunning] = useState(false);

  // Derived runtime status (combines runtime and embed states)
  const derivedRuntimeStatus = useMemo((): RuntimeStatus => {
    if (runtimeStatus === 'running') return 'running';
    if (runtimeStatus === 'error') return 'error';
    if (embedState === 'starting') return 'starting';
    return 'stopped';
  }, [runtimeStatus, embedState]);

  // Derived view mode
  const viewMode = useMemo((): ViewMode => {
    if (activeRoute === 'diagnostics' && developerMode) return 'diagnostics';
    if (embedState === 'starting' || embedState === 'running') return 'embed';
    return 'placeholder';
  }, [activeRoute, developerMode, embedState]);

  // Show start button when stopped and not starting
  const showStartButton = derivedRuntimeStatus === 'stopped' && embedState !== 'starting';

  // Placeholder status text
  const placeholderStatus = useMemo(() => {
    if (derivedRuntimeStatus === 'starting') return 'Starting...';
    if (derivedRuntimeStatus === 'running' && embedState !== 'running') return 'Connecting...';
    if (derivedRuntimeStatus === 'error') return 'Error';
    return 'Stopped';
  }, [derivedRuntimeStatus, embedState]);

  // Load drawer state from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: ShellState = JSON.parse(stored);
        setDrawerOpen(parsed.drawerOpen ?? true);
        setDrawerTab(parsed.drawerTab ?? 'runtime');
        hasCompletedFirstRunRef.current = parsed.hasCompletedFirstRun ?? false;
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  // Persist drawer state to localStorage
  useEffect(() => {
    try {
      const state: ShellState = {
        drawerOpen,
        drawerTab,
        hasCompletedFirstRun: hasCompletedFirstRunRef.current,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore localStorage errors
    }
  }, [drawerOpen, drawerTab]);

  // Mark first run as complete when embed becomes running
  useEffect(() => {
    if (embedState === 'running' && !hasCompletedFirstRunRef.current) {
      hasCompletedFirstRunRef.current = true;
      // Persist immediately
      try {
        const state: ShellState = {
          drawerOpen,
          drawerTab,
          hasCompletedFirstRun: true,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore localStorage errors
      }
    }
  }, [embedState, drawerOpen, drawerTab]);

  // Embed lifecycle: start runtime embed
  const startRuntimeEmbed = useCallback(async () => {
    setEmbedState('starting');

    try {
      // Get the runtime port
      const port = await window.openclaw?.getRuntimePort?.() ?? 4545;

      // Poll isPortReachable until ready (max 30 attempts, 500ms apart = 15s)
      let reachable = false;
      for (let attempt = 0; attempt < 30; attempt++) {
        reachable = await window.openclaw?.isPortReachable?.('localhost', port) ?? false;
        if (reachable) break;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }

      if (!reachable) {
        setEmbedState('error');
        return;
      }

      // Attach and navigate
      await window.openclaw?.attachRuntimeView?.();
      await window.openclaw?.navigateRuntimeView?.(`http://localhost:${port}`);

      setEmbedState('running');
    } catch {
      setEmbedState('error');
    }
  }, []);

  // Embed lifecycle: stop runtime embed
  const stopRuntimeEmbed = useCallback(async () => {
    await window.openclaw?.detachRuntimeView?.();
    setEmbedState('hidden');
  }, []);

  // Sync runtimeStatus with embed state
  useEffect(() => {
    if (runtimeStatus === 'running' && embedState === 'hidden') {
      startRuntimeEmbed();
    } else if (runtimeStatus !== 'running' && (embedState === 'running' || embedState === 'starting')) {
      stopRuntimeEmbed();
    }
  }, [runtimeStatus, embedState, startRuntimeEmbed, stopRuntimeEmbed]);

  // Initial status fetch and polling
  useEffect(() => {
    const fetchAndUpdate = async () => {
      try {
        const data = await fetchStatus();
        setMode(data.mode);
        setModeChoice(data.mode);
        if (data.securityMode) {
          setSecurityMode(data.securityMode);
          setSecurityModeChoice(data.securityMode);
        }
        // Update runtime status based on container running state
        setRuntimeStatus(data.running ? 'running' : 'stopped');
      } catch {
        // Ignore fetch errors during polling
      }
    };

    fetchAndUpdate();

    // Poll every 5 seconds
    const intervalId = setInterval(fetchAndUpdate, 5000);

    return () => clearInterval(intervalId);
  }, []);

  // Load diagnostics when diagnostics route is active
  useEffect(() => {
    if (activeRoute !== 'diagnostics' || !developerMode) {
      return;
    }
    const loadDiagnostics = async () => {
      setDiagnostics((prev: DiagnosticsState) => ({ ...prev, loading: true, error: undefined }));
      try {
        const [dockerInfoRes, snapshotRes, parityRes] = await Promise.all([
          fetch(`${API_BASE}/diagnostics/docker-info`).then((res) => res.json()),
          fetch(`${API_BASE}/diagnostics/runtime-snapshot`).then((res) => res.json()),
          fetch(`${API_BASE}/diagnostics/parity-report`).then((res) => res.json()),
        ]);
        setDiagnostics({
          loading: false,
          dockerInfo: dockerInfoRes,
          snapshot: snapshotRes.snapshot ?? null,
          parityReport: parityRes,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to load diagnostics';
        setDiagnostics({ loading: false, error: message });
      }
    };
    loadDiagnostics();
  }, [activeRoute, developerMode]);

  // Load warnings when activity tab is selected
  useEffect(() => {
    if (drawerTab !== 'activity') {
      return;
    }
    const loadWarnings = async () => {
      setWarningsLoading(true);
      setWarningsError(undefined);
      try {
        const response = await fetch(`${API_BASE}/warnings`);
        if (!response.ok) {
          throw new Error('Unable to load warnings');
        }
        const payload = await response.json();
        setWarnings(payload.warnings || []);
      } catch (error) {
        setWarningsError(error instanceof Error ? error.message : 'Warning fetch failed');
      } finally {
        setWarningsLoading(false);
      }
    };
    loadWarnings();
  }, [drawerTab]);

  // Exit diagnostics route when developer mode is disabled
  useEffect(() => {
    if (!developerMode && activeRoute === 'diagnostics') {
      setActiveRoute(null);
    }
  }, [developerMode, activeRoute]);

  // Sync mode choice with mode
  useEffect(() => {
    setModeChoice(mode);
  }, [mode]);

  const toggleChecklist = (id: string) => {
    setChecklist((prev: ChecklistItem[]) =>
      prev.map((item: ChecklistItem) => (item.id === id ? { ...item, checked: !item.checked } : item)),
    );
  };

  const exportDiagnostics = () => {
    const payload = {
      timestamp: new Date().toISOString(),
      dockerInfo: diagnostics.dockerInfo,
      snapshot: diagnostics.snapshot,
      parityReport: diagnostics.parityReport,
      checklist,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'diagnostics-report.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleModeSelect = async (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextMode = event.target.value as ExecutionMode;
    setModeChoice(nextMode);
    setModeError(undefined);
    setRestartMessage(undefined);
    setModeUpdating(true);
    try {
      const response = await authenticatedPost('/execution-mode', { mode: nextMode });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to update execution mode');
      }
      setMode(payload.mode);
      setRestartRequired(Boolean(payload.restartRequired));
    } catch (error) {
      setModeError(error instanceof Error ? error.message : 'Execution mode update failed');
      setModeChoice(mode);
    } finally {
      setModeUpdating(false);
    }
  };

  const handleRestart = async () => {
    setRestartRunning(true);
    setRestartMessage(undefined);
    try {
      const response = await authenticatedPost('/restart');
      if (!response.ok) {
        throw new Error('Restart failed');
      }
      setRestartMessage('Restart requested. Allow a few moments for the runtime to spin up.');
      setRestartRequired(false);
      setSecurityRestartRequired(false);
    } catch (error) {
      setRestartMessage(error instanceof Error ? error.message : 'Restart failed');
    } finally {
      setRestartRunning(false);
    }
  };

  const handleSecurityModeSelect = async (nextMode: SecurityMode) => {
    if (nextMode === securityModeChoice) return;

    setSecurityModeChoice(nextMode);
    setSecurityModeError(undefined);
    setSecurityRestartMessage(undefined);
    setSecurityModeUpdating(true);
    try {
      const response = await authenticatedPost('/security-mode', { securityMode: nextMode });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to update security mode');
      }
      setSecurityMode(payload.securityMode);
      setSecurityRestartRequired(Boolean(payload.restartRequired));
    } catch (error) {
      setSecurityModeError(error instanceof Error ? error.message : 'Security mode update failed');
      setSecurityModeChoice(securityMode);
    } finally {
      setSecurityModeUpdating(false);
    }
  };

  // Start/Stop handler for header and placeholder
  const handleStartStop = useCallback(async () => {
    if (derivedRuntimeStatus === 'running') {
      await authenticatedPost('/stop');
      setRuntimeStatus('stopped');
    } else {
      await authenticatedPost('/start');
      setRuntimeStatus('starting');
    }
  }, [derivedRuntimeStatus]);

  const renderDiagnostics = () => {
    if (!developerMode) {
      return <p>Enable Developer Mode to access diagnostics and parity information.</p>;
    }
    return (
      <div style={pageContainerStyle}>
        <SectionHeader title="Diagnostics" />
        {diagnostics.loading && <p>Loading diagnostics payload...</p>}
        {diagnostics.error && <p style={{ color: 'var(--error)' }}>{diagnostics.error}</p>}
        {diagnostics.dockerInfo && (
          <section>
            <h3>Runtime status</h3>
            <ul>
              <li>Docker detected: {diagnostics.dockerInfo.dockerDetected ? 'Yes' : 'No'}</li>
              <li>Docker running: {diagnostics.dockerInfo.dockerRunning ? 'Yes' : 'No'}</li>
              <li>WSL2 backend: {diagnostics.dockerInfo.wsl2Backend ? 'Yes' : 'No'}</li>
              <li>Container running: {diagnostics.dockerInfo.containerRunning ? 'Yes' : 'No'}</li>
            </ul>
          </section>
        )}
        {diagnostics.snapshot ? (
          <section>
            <h3>Container inspection</h3>
            <p>Image: {diagnostics.snapshot.image.tag}</p>
            <p>Digest: {diagnostics.snapshot.image.digest}</p>
            <p>Container ID: {diagnostics.snapshot.containerId}</p>
            <div>
              <strong>Exposed ports</strong>
              <ul>
                {diagnostics.snapshot.ports.map((port: PortBinding) => (
                  <li key={`${port.hostIp}-${port.hostPort}-${port.containerPort}`}>
                    {port.hostIp}:{port.hostPort} -&gt; {port.containerPort}/{port.protocol}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <strong>Mounted volumes</strong>
              <ul>
                {diagnostics.snapshot.mounts.map((mount: MountInfo) => (
                  <li key={`${mount.source}-${mount.destination}`}>
                    {mount.source} &lt;-&gt; {mount.destination} ({mount.readOnly ? 'read-only' : 'rw'})
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : (
          <p>No running container snapshot available.</p>
        )}
        {diagnostics.parityReport ? (
          <section>
            <h3>Parity report</h3>
            <div
              style={{
                fontWeight: 'bold',
                marginBottom: '0.5rem',
                color: diagnostics.parityReport.pass ? 'var(--success)' : 'var(--error)',
              }}
            >
              {diagnostics.parityReport.pass ? 'PASS' : 'FAIL'}
            </div>
            <ul>
              {diagnostics.parityReport.diffs.map((diff: ParityDiff, index: number) => (
                <li key={`${diff.type}-${index}`}>
                  <strong>{diff.type.toUpperCase()}:</strong> {diff.message}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <p>Parity report unavailable.</p>
        )}
        <section>
          <h3>Manual test checklist</h3>
          <ul>
            {checklist.map((item: ChecklistItem) => (
              <li key={item.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => toggleChecklist(item.id)}
                  />{' '}
                  {item.label}
                </label>
              </li>
            ))}
          </ul>
          <Button variant="secondary" onClick={exportDiagnostics}>
            Export checklist + parity report
          </Button>
        </section>
        <section>
          <h3>Manual validations (not automated)</h3>
          <ul>
            <li>Verifying behavioral equivalence of agent output</li>
            <li>Validating "feels identical" startup behavior compared to upstream</li>
            <li>Checking upstream undocumented defaults or runtime secrets</li>
            <li>Verifying messaging platform behavior end-to-end</li>
          </ul>
        </section>
      </div>
    );
  };

  // Shell layout styles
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

  // Combine restart required states
  const combinedRestartRequired = restartRequired || securityRestartRequired;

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
        </MainPane>

        {drawerOpen && (
          <Drawer activeTab={drawerTab} onTabChange={setDrawerTab} onClose={() => setDrawerOpen(false)}>
            {drawerTab === 'runtime' && (
              <RuntimeTab
                runtimeStatus={derivedRuntimeStatus}
                onStart={handleStartStop}
                onStop={handleStartStop}
                onRestart={handleRestart}
                restartRequired={combinedRestartRequired}
                restartRunning={restartRunning}
              />
            )}
            {drawerTab === 'safety' && (
              <SafetyTab
                securityMode={securityMode}
                onSecurityModeChange={handleSecurityModeSelect}
                securityModeUpdating={securityModeUpdating}
                executionMode={mode}
                onExecutionModeChange={(m) => handleModeSelect({ target: { value: m } } as React.ChangeEvent<HTMLSelectElement>)}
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
