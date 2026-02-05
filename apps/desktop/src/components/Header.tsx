import React, { CSSProperties, useState } from 'react';

export interface HeaderProps {
  showBackButton: boolean;
  onBack: () => void;
  runtimeStatus: 'stopped' | 'starting' | 'running' | 'error';
  embedState: 'hidden' | 'starting' | 'running' | 'error';
  securityMode?: string;
  developerMode: boolean;
  onToggleDeveloperMode: () => void;
  onStartStop: () => void;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
}

/**
 * Header component for the Shell layout.
 * Height: 56px, displays logo/back button on left and controls on right.
 */
export function Header({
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
}: HeaderProps) {
  const [startStopHovered, setStartStopHovered] = useState(false);
  const [backHovered, setBackHovered] = useState(false);
  const [drawerHovered, setDrawerHovered] = useState(false);

  // Determine status dot color
  const getStatusColor = (): string => {
    if (runtimeStatus === 'running') return 'var(--success)';
    if (runtimeStatus === 'starting' || embedState === 'starting') return 'var(--warning)';
    if (runtimeStatus === 'error' || embedState === 'error') return 'var(--error)';
    return 'var(--text-tertiary)'; // gray for stopped
  };

  // Determine button state and label
  const isStarting = runtimeStatus === 'starting' || embedState === 'starting';
  const isRunning = runtimeStatus === 'running';
  const buttonDisabled = isStarting;

  const getButtonLabel = (): string => {
    if (isStarting) return 'Starting...';
    if (isRunning) return 'Stop';
    return 'Start';
  };

  // Determine button color
  const getButtonColors = (): { bg: string; bgHover: string } => {
    if (isRunning) {
      return { bg: 'var(--error)', bgHover: '#ef4444' };
    }
    return { bg: 'var(--success)', bgHover: '#22c55e' };
  };

  // Styles
  const headerStyle: CSSProperties = {
    height: '56px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 1rem',
    backgroundColor: 'var(--bg-secondary)',
    borderBottom: '1px solid var(--border)',
    flexShrink: 0,
  };

  const leftSectionStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  };

  const rightSectionStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  };

  const logoStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
  };

  const logoTitleStyle: CSSProperties = {
    fontSize: '1rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    lineHeight: 1.2,
  };

  const logoSubtitleStyle: CSSProperties = {
    fontSize: '0.7rem',
    color: 'var(--text-tertiary)',
    lineHeight: 1.2,
  };

  const backButtonStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.375rem 0.75rem',
    fontSize: '0.875rem',
    fontWeight: 500,
    color: 'var(--text-primary)',
    backgroundColor: backHovered ? 'var(--bg-tertiary)' : 'transparent',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-md)',
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  };

  const statusDotStyle: CSSProperties = {
    width: '10px',
    height: '10px',
    borderRadius: '50%',
    backgroundColor: getStatusColor(),
    boxShadow: `0 0 6px ${getStatusColor()}`,
  };

  const securityPillStyle: CSSProperties = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--text-secondary)',
    backgroundColor: 'var(--bg-tertiary)',
    padding: '0.25rem 0.5rem',
    borderRadius: 'var(--radius-sm)',
    border: '1px solid var(--border)',
  };

  const buttonColors = getButtonColors();
  const startStopButtonStyle: CSSProperties = {
    padding: '0.375rem 0.75rem',
    fontSize: '0.875rem',
    fontWeight: 500,
    color: '#fff',
    backgroundColor: buttonDisabled
      ? 'var(--text-tertiary)'
      : startStopHovered
        ? buttonColors.bgHover
        : buttonColors.bg,
    border: 'none',
    borderRadius: 'var(--radius-md)',
    cursor: buttonDisabled ? 'not-allowed' : 'pointer',
    opacity: buttonDisabled ? 0.6 : 1,
    transition: 'var(--transition-fast)',
    minWidth: '80px',
  };

  const devToggleStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.375rem',
    fontSize: '0.75rem',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
  };

  const checkboxStyle: CSSProperties = {
    accentColor: 'var(--accent)',
    cursor: 'pointer',
  };

  const drawerToggleStyle: CSSProperties = {
    width: '32px',
    height: '32px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.25rem',
    color: 'var(--text-primary)',
    backgroundColor: drawerHovered ? 'var(--bg-tertiary)' : 'transparent',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-md)',
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  };

  return (
    <header style={headerStyle}>
      {/* Left Section: Logo or Back Button */}
      <div style={leftSectionStyle}>
        {showBackButton ? (
          <button
            type="button"
            style={backButtonStyle}
            onClick={onBack}
            onMouseEnter={() => setBackHovered(true)}
            onMouseLeave={() => setBackHovered(false)}
          >
            <span style={{ fontSize: '1rem' }}>&larr;</span>
            Back
          </button>
        ) : (
          <div style={logoStyle}>
            <span style={logoTitleStyle}>OpenClaw Local</span>
            <span style={logoSubtitleStyle}>Desktop Runtime</span>
          </div>
        )}
      </div>

      {/* Right Section: Controls */}
      <div style={rightSectionStyle}>
        {/* Status Dot */}
        <div style={statusDotStyle} title={`Runtime: ${runtimeStatus}`} />

        {/* Security Mode Pill */}
        {securityMode && <span style={securityPillStyle}>{securityMode}</span>}

        {/* Start/Stop Button */}
        <button
          type="button"
          style={startStopButtonStyle}
          onClick={onStartStop}
          disabled={buttonDisabled}
          onMouseEnter={() => setStartStopHovered(true)}
          onMouseLeave={() => setStartStopHovered(false)}
        >
          {getButtonLabel()}
        </button>

        {/* Developer Mode Toggle */}
        <label style={devToggleStyle}>
          <input
            type="checkbox"
            checked={developerMode}
            onChange={onToggleDeveloperMode}
            style={checkboxStyle}
          />
          Dev
        </label>

        {/* Drawer Toggle Button */}
        <button
          type="button"
          style={drawerToggleStyle}
          onClick={onToggleDrawer}
          onMouseEnter={() => setDrawerHovered(true)}
          onMouseLeave={() => setDrawerHovered(false)}
          title={drawerOpen ? 'Close drawer' : 'Open drawer'}
          aria-expanded={drawerOpen}
          aria-label={drawerOpen ? 'Close control drawer' : 'Open control drawer'}
        >
          {drawerOpen ? '\u00D7' : '\u2630'}
        </button>
      </div>
    </header>
  );
}
