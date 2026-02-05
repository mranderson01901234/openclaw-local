import React, { useEffect, useState } from 'react';
import { routes, sections, getRoutesBySection, Route, RouteSection } from './routes';
import { Button, Card, Badge, Select, SectionHeader, NavItem, NavSection, pageContainerStyle, flexColumnStyle, gapMdStyle } from './ui';
import './styles/theme.css';

type ExecutionMode = 'raw' | 'guided' | 'guarded';
type SecurityMode = 'RAW' | 'RAW_RESTRICTED' | 'RESTRICT_ME';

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

const initialChecklist = [
  { id: 'image', label: 'Verified upstream OpenClaw image/tag', checked: false },
  { id: 'port', label: 'Verified port bindings match upstream', checked: false },
  { id: 'env', label: 'Verified env vars match upstream', checked: false },
  { id: 'task', label: 'Ran identical task in upstream + local runtime', checked: false },
  { id: 'logs', label: 'Verified logs are comparable', checked: false },
  { id: 'network', label: 'Verified no unexpected LAN exposure', checked: false },
];

const API_BASE = 'http://localhost:4545';

// Type declaration for the preload-exposed API
declare global {
  interface Window {
    openclaw?: {
      getAgentToken(): Promise<string>;
    };
  }
}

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

/**
 * Security mode option metadata
 * Used by the Security page to render option cards
 */
const SECURITY_MODE_OPTIONS: Array<{
  id: SecurityMode;
  title: string;
  description: string;
  warning?: string;
  disabled?: boolean;
  disabledReason?: string;
}> = [
  {
    id: 'RAW',
    title: 'RAW',
    description: 'Full access. Unrestricted automation.',
    warning: 'Advanced users only.',
  },
  {
    id: 'RAW_RESTRICTED',
    title: 'RAW with Restrictions',
    description: 'Unrestricted access inside selected folders and subfolders only.',
    disabled: true,
    disabledReason: 'Folder selection coming next',
  },
  {
    id: 'RESTRICT_ME',
    title: 'Restrict Me',
    description: 'Read access by default. Write access will require session approval.',
  },
];

const getModeBanner = (mode: ExecutionMode) => {
  switch (mode) {
    case 'guided':
      return {
        title: 'Execution Mode: GUIDED (Warnings only)',
        description:
          'Guided mode observes runtime activity and surfaces warnings without changing execution behavior.',
      };
    case 'guarded':
      return {
        title: 'Execution Mode: GUARDED (Not yet enforced)',
        description:
          'Guarded mode is planned but not available yet; runtime behavior remains raw and unblocked.',
      };
    case 'raw':
    default:
      return {
        title: 'Execution Mode: RAW (Unrestricted)',
        description: 'No guardrails are active. OpenClaw can access configured tools and accounts.',
      };
  }
};

export const App = () => {
  const [mode, setMode] = useState<ExecutionMode>('raw');
  const [modeChoice, setModeChoice] = useState<ExecutionMode>('raw');
  const [modeError, setModeError] = useState<string>();
  const [modeUpdating, setModeUpdating] = useState(false);
  const [restartRequired, setRestartRequired] = useState(false);
  const [restartMessage, setRestartMessage] = useState<string>();
  const [restartRunning, setRestartRunning] = useState(false);
  const [activeRoute, setActiveRoute] = useState('security');
  const [developerMode, setDeveloperMode] = useState(false);
  const [diagnostics, setDiagnostics] = useState<{
    loading: boolean;
    error?: string;
    dockerInfo?: DockerInfo;
    snapshot?: ContainerSnapshot | null;
    parityReport?: ParityReport;
  }>({ loading: false });
  const [checklist, setChecklist] = useState(initialChecklist);
  const [warnings, setWarnings] = useState<RuntimeWarning[]>([]);
  const [warningsLoading, setWarningsLoading] = useState(false);
  const [warningsError, setWarningsError] = useState<string>();
  const [warningsStamp, setWarningsStamp] = useState<string>();

  // Security mode state
  const [securityMode, setSecurityMode] = useState<SecurityMode>('RAW');
  const [securityModeChoice, setSecurityModeChoice] = useState<SecurityMode>('RAW');
  const [securityModeError, setSecurityModeError] = useState<string>();
  const [securityModeUpdating, setSecurityModeUpdating] = useState(false);
  const [securityRestartRequired, setSecurityRestartRequired] = useState(false);
  const [securityRestartMessage, setSecurityRestartMessage] = useState<string>();
  const [securityRestartRunning, setSecurityRestartRunning] = useState(false);

  // Layout styles for sidebar navigation
  const appLayoutStyle: React.CSSProperties = {
    display: 'flex',
    height: '100vh',
    overflow: 'hidden',
    backgroundColor: 'var(--bg-primary)',
    fontFamily: 'var(--font-sans)',
  };

  const sidebarStyle: React.CSSProperties = {
    width: '200px',
    flexShrink: 0,
    backgroundColor: 'var(--bg-secondary)',
    borderRight: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
  };

  const sidebarHeaderStyle: React.CSSProperties = {
    padding: '1rem',
    borderBottom: '1px solid var(--border)',
  };

  const sidebarNavStyle: React.CSSProperties = {
    flex: 1,
    overflowY: 'auto',
    padding: '0.5rem 0',
  };

  const mainContentStyle: React.CSSProperties = {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  };

  const headerBannerStyle: React.CSSProperties = {
    padding: '0.75rem 1.5rem',
    flexShrink: 0,
    backgroundColor: mode === 'raw' ? 'rgba(248, 113, 113, 0.1)' : 'rgba(14, 116, 144, 0.1)',
    borderBottom: `1px solid ${mode === 'raw' ? 'var(--error)' : 'var(--accent)'}`,
  };

  useEffect(() => {
    fetchStatus().then((data) => {
      setMode(data.mode);
      setModeChoice(data.mode);
      if (data.securityMode) {
        setSecurityMode(data.securityMode);
        setSecurityModeChoice(data.securityMode);
      }
    });
  }, []);

  useEffect(() => {
    if (activeRoute !== 'diagnostics' || !developerMode) {
      return;
    }
    const loadDiagnostics = async () => {
      setDiagnostics((prev) => ({ ...prev, loading: true, error: undefined }));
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

  useEffect(() => {
    if (activeRoute !== 'activity') {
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
        setWarningsStamp(new Date().toISOString());
      } catch (error) {
        setWarningsError(error instanceof Error ? error.message : 'Warning fetch failed');
      } finally {
        setWarningsLoading(false);
      }
    };
    loadWarnings();
  }, [activeRoute]);

  useEffect(() => {
    if (!developerMode && activeRoute === 'diagnostics') {
      setActiveRoute('status');
    }
  }, [developerMode, activeRoute]);

  useEffect(() => {
    setModeChoice(mode);
  }, [mode]);

  const toggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item)),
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
    } catch (error) {
      setRestartMessage(error instanceof Error ? error.message : 'Restart failed');
    } finally {
      setRestartRunning(false);
    }
  };

  const handleSecurityModeSelect = async (nextMode: SecurityMode) => {
    if (nextMode === securityModeChoice) return;
    const option = SECURITY_MODE_OPTIONS.find((o) => o.id === nextMode);
    if (option?.disabled) return;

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

  const handleSecurityRestart = async () => {
    setSecurityRestartRunning(true);
    setSecurityRestartMessage(undefined);
    try {
      const response = await authenticatedPost('/restart');
      if (!response.ok) {
        throw new Error('Restart failed');
      }
      setSecurityRestartMessage('Restart requested. Allow a few moments for the runtime to spin up.');
      setSecurityRestartRequired(false);
    } catch (error) {
      setSecurityRestartMessage(error instanceof Error ? error.message : 'Restart failed');
    } finally {
      setSecurityRestartRunning(false);
    }
  };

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
                {diagnostics.snapshot.ports.map((port) => (
                  <li key={`${port.hostIp}-${port.hostPort}-${port.containerPort}`}>
                    {port.hostIp}:{port.hostPort} → {port.containerPort}/{port.protocol}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <strong>Mounted volumes</strong>
              <ul>
                {diagnostics.snapshot.mounts.map((mount) => (
                  <li key={`${mount.source}-${mount.destination}`}>
                    {mount.source} ↔ {mount.destination} ({mount.readOnly ? 'read-only' : 'rw'})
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
              {diagnostics.parityReport.diffs.map((diff, index) => (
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
            {checklist.map((item) => (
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

  const executionModeOptions = [
    { value: 'raw', label: 'RAW (Unrestricted)' },
    { value: 'guided', label: 'GUIDED (Warnings only)' },
    { value: 'guarded', label: 'GUARDED (Pending enforcement)' },
  ];

  const renderExecutionMode = () => (
    <section style={pageContainerStyle}>
      <SectionHeader
        title="Execution Mode"
        description="Execution Mode controls warnings and enforcement behavior. It does not change filesystem access—Security does."
      />
      <p style={{ marginBottom: '1rem', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
        The agent retains the selected mode until you restart the runtime.
      </p>
      <div style={{ marginBottom: '1rem' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          Mode:
          <Select
            options={executionModeOptions}
            value={modeChoice}
            onChange={handleModeSelect as React.ChangeEventHandler<HTMLSelectElement>}
            disabled={modeUpdating}
          />
        </label>
        {modeUpdating && <span style={{ marginLeft: '1rem' }}>Updating...</span>}
      </div>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
        Switching to RAW explicitly disables any guardrails. Guided mode shows warnings, but runtime
        behavior remains unchanged.
      </p>
      {modeError && <p style={{ color: 'var(--error)' }}>{modeError}</p>}
      {restartRequired && (
        <div style={{ marginTop: '1rem' }}>
          <p>Restart required for the new execution mode to apply.</p>
          <Button variant="primary" onClick={handleRestart} disabled={restartRunning}>
            {restartRunning ? 'Restarting...' : 'Restart runtime'}
          </Button>
          {restartMessage && <p>{restartMessage}</p>}
        </div>
      )}
    </section>
  );

  const getSeverityBadgeVariant = (severity: RuntimeWarning['severity']): 'warning' | 'info' | 'success' => {
    switch (severity) {
      case 'warning':
        return 'warning';
      case 'debug':
        return 'info';
      case 'info':
      default:
        return 'success';
    }
  };

  const renderActivity = () => (
    <section style={pageContainerStyle}>
      <SectionHeader title="Activity" />
      {warningsStamp && <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>Last refreshed: {warningsStamp}</p>}
      {warningsLoading && <p>Loading guided warnings...</p>}
      {warningsError && <p style={{ color: 'var(--error)' }}>{warningsError}</p>}
      {!warningsLoading && warnings.length === 0 && <p>No guided warnings recorded yet.</p>}
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {warnings.map((warning) => (
          <li key={`${warning.event}-${warning.timestamp}`} style={{ marginBottom: '1rem' }}>
            <Badge variant={getSeverityBadgeVariant(warning.severity)}>
              {warning.severity.toUpperCase()}
            </Badge>{' '}
            {warning.message}
            <br />
            <em style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
              {warning.event} - {new Date(warning.timestamp).toLocaleString()}
            </em>
          </li>
        ))}
      </ul>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
        Guided mode warnings do not block runtime behavior—they simply highlight events so you can
        observe what the agent is doing.
      </p>
    </section>
  );

  /**
   * Security page renderer
   * Styled with Clawdia theme tokens (see theme.css)
   * Token source: /home/dp/Desktop/clawdia/src/renderer/styles.css
   */
  const renderSecurity = () => {
    // Component-specific styles (not covered by primitives)
    const cardTitleStyle: React.CSSProperties = {
      fontSize: '1.125rem',
      fontWeight: 600,
      color: 'var(--text-primary)',
      marginBottom: '0.5rem',
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem',
    };

    const cardDescStyle: React.CSSProperties = {
      fontSize: '0.875rem',
      color: 'var(--text-secondary)',
      lineHeight: 1.5,
    };

    const selectedIndicatorStyle: React.CSSProperties = {
      width: '8px',
      height: '8px',
      borderRadius: '50%',
      backgroundColor: 'var(--accent)',
    };

    const restartBannerStyle: React.CSSProperties = {
      marginTop: '1.5rem',
      padding: '1rem',
      backgroundColor: 'rgba(251, 191, 36, 0.1)',
      border: '1px solid var(--warning)',
      borderRadius: 'var(--radius-md)',
      maxWidth: '600px',
    };

    return (
      <section style={pageContainerStyle}>
        <SectionHeader
          title="Security Mode"
          description="Choose how OpenClaw handles file system and automation access."
        />

        <div style={{ ...flexColumnStyle, ...gapMdStyle, maxWidth: '600px' }}>
          {SECURITY_MODE_OPTIONS.map((option) => {
            const isSelected = securityModeChoice === option.id;
            const isDisabled = option.disabled ?? false;

            return (
              <Card
                key={option.id}
                selectable
                selected={isSelected}
                disabled={isDisabled}
                onClick={() => handleSecurityModeSelect(option.id)}
              >
                <div style={cardTitleStyle}>
                  {isSelected && <span style={selectedIndicatorStyle} />}
                  {option.title}
                </div>
                <p style={cardDescStyle}>{option.description}</p>
                {option.warning && !isDisabled && (
                  <Badge variant="warning" style={{ marginTop: '0.5rem' }}>
                    {option.warning}
                  </Badge>
                )}
                {isDisabled && option.disabledReason && (
                  <Badge variant="info" style={{ marginTop: '0.75rem' }}>
                    {option.disabledReason}
                  </Badge>
                )}
              </Card>
            );
          })}
        </div>

        {securityModeUpdating && (
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '1rem' }}>Saving...</p>
        )}

        {securityModeError && (
          <p style={{ color: 'var(--error)', fontSize: '0.875rem', marginTop: '1rem' }}>
            {securityModeError}
          </p>
        )}

        {securityRestartRequired && (
          <div style={restartBannerStyle}>
            <p style={{ color: 'var(--warning)', fontSize: '0.875rem', marginBottom: '0.75rem' }}>
              Restart required for the new security mode to take effect.
            </p>
            <Button
              variant="primary"
              onClick={handleSecurityRestart}
              disabled={securityRestartRunning}
            >
              {securityRestartRunning ? 'Restarting...' : 'Restart runtime'}
            </Button>
            {securityRestartMessage && (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '0.75rem' }}>
                {securityRestartMessage}
              </p>
            )}
          </div>
        )}
      </section>
    );
  };

  const banner = getModeBanner(mode);

  const renderSidebar = () => (
    <aside style={sidebarStyle}>
      <div style={sidebarHeaderStyle}>
        <h1 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
          openclaw-local
        </h1>
        <p style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)', marginTop: '0.25rem' }}>
          Runs OpenClaw locally
        </p>
      </div>
      <nav style={sidebarNavStyle}>
        {sections.map((section, sectionIndex) => {
          // Hide advanced section if not in developer mode
          if (section.id === 'advanced' && !developerMode) {
            return null;
          }

          const sectionRoutes = getRoutesBySection(section.id, developerMode);
          if (sectionRoutes.length === 0) return null;

          return (
            <div key={section.id}>
              <NavSection label={section.label} isFirst={sectionIndex === 0} />
              {sectionRoutes.map((route) => (
                <NavItem
                  key={route.id}
                  label={route.label}
                  active={activeRoute === route.id}
                  onClick={() => setActiveRoute(route.id)}
                />
              ))}
            </div>
          );
        })}
      </nav>
      <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid var(--border)' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={developerMode}
            onChange={(event) => setDeveloperMode(event.target.checked)}
          />
          Developer Mode
        </label>
      </div>
    </aside>
  );

  const renderPlaceholder = (title: string) => (
    <section style={pageContainerStyle}>
      <SectionHeader title={title} description="Coming soon." />
    </section>
  );

  const renderMainContent = () => {
    // Find current route
    const currentRoute = routes.find((r) => r.id === activeRoute);

    // Handle placeholder routes
    if (currentRoute?.placeholder) {
      return renderPlaceholder(currentRoute.label);
    }

    switch (activeRoute) {
      case 'security':
        return renderSecurity();
      case 'execution-mode':
        return renderExecutionMode();
      case 'activity':
        return renderActivity();
      case 'diagnostics':
        return renderDiagnostics();
      default:
        return renderPlaceholder('Page Not Found');
    }
  };

  return (
    <div style={appLayoutStyle}>
      {renderSidebar()}
      <div style={mainContentStyle}>
        <header style={headerBannerStyle}>
          <strong style={{ color: mode === 'raw' ? 'var(--error)' : 'var(--accent)', fontSize: '0.875rem' }}>
            {banner.title}
          </strong>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', margin: '0.25rem 0 0' }}>
            {banner.description}
          </p>
        </header>
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {renderMainContent()}
        </main>
      </div>
    </div>
  );
};
