import React, { useEffect, useState } from 'react';
import { routes } from './routes';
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

const fetchStatus = async () => {
  const res = await fetch('http://localhost:4545/status');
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
  const [activeRoute, setActiveRoute] = useState(routes[0].id);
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
          fetch('http://localhost:4545/diagnostics/docker-info').then((res) => res.json()),
          fetch('http://localhost:4545/diagnostics/runtime-snapshot').then((res) => res.json()),
          fetch('http://localhost:4545/diagnostics/parity-report').then((res) => res.json()),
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
        const response = await fetch('http://localhost:4545/warnings');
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
      const response = await fetch('http://localhost:4545/execution-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: nextMode }),
      });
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
      const response = await fetch('http://localhost:4545/restart', { method: 'POST' });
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
      const response = await fetch('http://localhost:4545/security-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ securityMode: nextMode }),
      });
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
      const response = await fetch('http://localhost:4545/restart', { method: 'POST' });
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
      <div>
        <h2>Diagnostics</h2>
        {diagnostics.loading && <p>Loading diagnostics payload...</p>}
        {diagnostics.error && <p style={{ color: 'red' }}>{diagnostics.error}</p>}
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
                color: diagnostics.parityReport.pass ? 'green' : 'darkred',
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
          <button type="button" onClick={exportDiagnostics}>
            Export checklist + parity report
          </button>
        </section>
        <section>
          <h3>Manual validations (not automated)</h3>
          <ul>
            <li>Verifying behavioral equivalence of agent output</li>
            <li>Validating “feels identical” startup behavior compared to upstream</li>
            <li>Checking upstream undocumented defaults or runtime secrets</li>
            <li>Verifying messaging platform behavior end-to-end</li>
          </ul>
        </section>
      </div>
    );
  };

  const renderExecutionMode = () => (
    <section>
      <h2>Execution mode controls</h2>
      <p>The agent retains the selected mode until you restart the runtime.</p>
      <div>
        <label>
          Mode:&nbsp;
          <select value={modeChoice} onChange={handleModeSelect} disabled={modeUpdating}>
            <option value="raw">RAW (Unrestricted)</option>
            <option value="guided">GUIDED (Warnings only)</option>
            <option value="guarded">GUARDED (Pending enforcement)</option>
          </select>
        </label>
        {modeUpdating && <span style={{ marginLeft: '1rem' }}>Updating...</span>}
      </div>
      <p>
        Switching to RAW explicitly disables any guardrails. Guided mode shows warnings, but runtime
        behavior remains unchanged.
      </p>
      {modeError && <p style={{ color: 'red' }}>{modeError}</p>}
      {restartRequired && (
        <div style={{ marginTop: '1rem' }}>
          <p>Restart required for the new execution mode to apply.</p>
          <button type="button" onClick={handleRestart} disabled={restartRunning}>
            {restartRunning ? 'Restarting…' : 'Restart runtime'}
          </button>
          {restartMessage && <p>{restartMessage}</p>}
        </div>
      )}
    </section>
  );

  const renderActivity = () => (
    <section>
      <h2>Activity</h2>
      {warningsStamp && <p>Last refreshed: {warningsStamp}</p>}
      {warningsLoading && <p>Loading guided warnings…</p>}
      {warningsError && <p style={{ color: 'red' }}>{warningsError}</p>}
      {!warningsLoading && warnings.length === 0 && <p>No guided warnings recorded yet.</p>}
      <ul>
        {warnings.map((warning) => (
          <li key={`${warning.event}-${warning.timestamp}`}>
            <strong>[{warning.severity.toUpperCase()}]</strong> {warning.message}
            <br />
            <em>
              {warning.event} • {new Date(warning.timestamp).toLocaleString()}
            </em>
          </li>
        ))}
      </ul>
      <p>
        Guided mode warnings do not block runtime behavior—they simply highlight events so you can
        observe what the agent is doing.
      </p>
    </section>
  );

  const renderSettings = () => (
    <section>
      <h2>Settings</h2>
      <label>
        <input
          type="checkbox"
          checked={developerMode}
          onChange={(event) => setDeveloperMode(event.target.checked)}
        />{' '}
        Enable Developer Mode (reveals diagnostics)
      </label>
      <p style={{ color: '#555', maxWidth: '42ch' }}>
        Diagnostics is gray-box functionality. Keep Developer Mode off for standard workflows and
        only enable it when you need parity reports or container insights.
      </p>
    </section>
  );

  /**
   * Security page renderer
   * Styled with Clawdia theme tokens (see theme.css)
   * Token source: /home/dp/Desktop/clawdia/src/renderer/styles.css
   */
  const renderSecurity = () => {
    // Inline styles using CSS variables from theme.css
    const pageStyle: React.CSSProperties = {
      fontFamily: 'var(--font-sans)',
      color: 'var(--text-primary)',
      backgroundColor: 'var(--bg-primary)',
      padding: '1.5rem',
      minHeight: '100%',
      borderRadius: 'var(--radius-lg)',
    };

    const headingStyle: React.CSSProperties = {
      fontSize: '1.5rem',
      fontWeight: 600,
      marginBottom: '0.5rem',
      color: 'var(--text-primary)',
    };

    const subheadingStyle: React.CSSProperties = {
      fontSize: '0.875rem',
      color: 'var(--text-secondary)',
      marginBottom: '1.5rem',
    };

    const cardsContainerStyle: React.CSSProperties = {
      display: 'flex',
      flexDirection: 'column',
      gap: '1rem',
      maxWidth: '600px',
    };

    const getCardStyle = (isSelected: boolean, isDisabled: boolean): React.CSSProperties => ({
      backgroundColor: isSelected ? 'var(--accent-subtle)' : 'var(--bg-secondary)',
      border: `2px solid ${isSelected ? 'var(--accent)' : 'var(--border)'}`,
      borderRadius: 'var(--radius-lg)',
      padding: '1.25rem',
      cursor: isDisabled ? 'not-allowed' : 'pointer',
      opacity: isDisabled ? 0.5 : 1,
      transition: 'var(--transition-fast)',
      boxShadow: isSelected ? 'var(--shadow-md)' : 'var(--shadow-sm)',
    });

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

    const warningBadgeStyle: React.CSSProperties = {
      display: 'inline-block',
      fontSize: '0.75rem',
      fontWeight: 500,
      color: 'var(--warning)',
      backgroundColor: 'rgba(251, 191, 36, 0.15)',
      padding: '0.125rem 0.5rem',
      borderRadius: 'var(--radius-sm)',
      marginTop: '0.5rem',
    };

    const disabledBadgeStyle: React.CSSProperties = {
      display: 'inline-block',
      fontSize: '0.75rem',
      fontWeight: 500,
      color: 'var(--text-tertiary)',
      backgroundColor: 'var(--bg-tertiary)',
      padding: '0.25rem 0.75rem',
      borderRadius: 'var(--radius-sm)',
      marginTop: '0.75rem',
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

    const restartBannerTextStyle: React.CSSProperties = {
      color: 'var(--warning)',
      fontSize: '0.875rem',
      marginBottom: '0.75rem',
    };

    const buttonStyle: React.CSSProperties = {
      backgroundColor: 'var(--accent)',
      color: '#fff',
      border: 'none',
      borderRadius: 'var(--radius-md)',
      padding: '0.5rem 1rem',
      fontSize: '0.875rem',
      fontWeight: 500,
      cursor: 'pointer',
      transition: 'var(--transition-fast)',
    };

    const errorStyle: React.CSSProperties = {
      color: 'var(--error)',
      fontSize: '0.875rem',
      marginTop: '1rem',
    };

    return (
      <section style={pageStyle}>
        <h2 style={headingStyle}>Security Mode</h2>
        <p style={subheadingStyle}>
          Choose how OpenClaw handles file system and automation access.
        </p>

        <div style={cardsContainerStyle}>
          {SECURITY_MODE_OPTIONS.map((option) => {
            const isSelected = securityModeChoice === option.id;
            const isDisabled = option.disabled ?? false;

            return (
              <div
                key={option.id}
                style={getCardStyle(isSelected, isDisabled)}
                onClick={() => !isDisabled && handleSecurityModeSelect(option.id)}
                onKeyDown={(e) => e.key === 'Enter' && !isDisabled && handleSecurityModeSelect(option.id)}
                role="button"
                tabIndex={isDisabled ? -1 : 0}
                aria-pressed={isSelected}
                aria-disabled={isDisabled}
              >
                <div style={cardTitleStyle}>
                  {isSelected && <span style={selectedIndicatorStyle} />}
                  {option.title}
                </div>
                <p style={cardDescStyle}>{option.description}</p>
                {option.warning && !isDisabled && (
                  <span style={warningBadgeStyle}>{option.warning}</span>
                )}
                {isDisabled && option.disabledReason && (
                  <span style={disabledBadgeStyle}>{option.disabledReason}</span>
                )}
              </div>
            );
          })}
        </div>

        {securityModeUpdating && (
          <p style={{ ...subheadingStyle, marginTop: '1rem' }}>Saving...</p>
        )}

        {securityModeError && <p style={errorStyle}>{securityModeError}</p>}

        {securityRestartRequired && (
          <div style={restartBannerStyle}>
            <p style={restartBannerTextStyle}>
              Restart required for the new security mode to take effect.
            </p>
            <button
              type="button"
              style={buttonStyle}
              onClick={handleSecurityRestart}
              disabled={securityRestartRunning}
            >
              {securityRestartRunning ? 'Restarting...' : 'Restart runtime'}
            </button>
            {securityRestartMessage && (
              <p style={{ ...subheadingStyle, marginTop: '0.75rem' }}>{securityRestartMessage}</p>
            )}
          </div>
        )}
      </section>
    );
  };

  const navRoutes = developerMode ? routes : routes.filter((route) => route.id !== 'diagnostics');
  const banner = getModeBanner(mode);

  return (
    <div>
      <header>
        <h1>OpenClaw Control Plane</h1>
        <div
          style={{
            border: '1px solid #999',
            padding: '0.75rem',
            marginTop: '0.5rem',
            background: mode === 'raw' ? '#ffe7e7' : '#f0f4ff',
          }}
        >
          <strong>{banner.title}</strong>
          <p>{banner.description}</p>
        </div>
      </header>
      <nav style={{ marginTop: '1rem' }}>
        {navRoutes.map((route) => (
          <button
            key={route.id}
            onClick={() => setActiveRoute(route.id)}
            style={{
              marginRight: '0.5rem',
              fontWeight: activeRoute === route.id ? 'bold' : 'normal',
            }}
          >
            {route.label}
          </button>
        ))}
      </nav>
      <main style={{ marginTop: '1rem' }}>
        {activeRoute === 'status' && (
          <section>
            <h2>Status</h2>
            <p>TODO: Status KPIs and runtime health cards (v1).</p>
          </section>
        )}
        {activeRoute === 'openclaw' && (
          <section>
            <h2>OpenClaw</h2>
            <div>Embedded WebView placeholder</div>
          </section>
        )}
        {activeRoute === 'providers' && (
          <section>
            <h2>Providers</h2>
            <div>TODO: Provider picker + validation (v1)</div>
          </section>
        )}
        {activeRoute === 'channels' && (
          <section>
            <h2>Channels</h2>
            <div>TODO: Channel picker + metadata (v1)</div>
          </section>
        )}
        {activeRoute === 'execution-mode' && renderExecutionMode()}
        {activeRoute === 'security' && renderSecurity()}
        {activeRoute === 'activity' && renderActivity()}
        {activeRoute === 'logs' && (
          <section>
            <h2>Logs</h2>
            <div>TODO: Logs streaming + filtering (v2)</div>
          </section>
        )}
        {activeRoute === 'updates' && (
          <section>
            <h2>Updates</h2>
            <div>TODO: Update channel status and release notes (v2)</div>
          </section>
        )}
        {activeRoute === 'settings' && renderSettings()}
        {activeRoute === 'diagnostics' && renderDiagnostics()}
      </main>
    </div>
  );
};
