/**
 * Placeholder Component
 *
 * Displays a centered status message with optional runtime controls.
 * Used when the main content area is waiting for the runtime to start
 * or when displaying connection/error states.
 */
import React, { useState, CSSProperties } from 'react';
import { getButtonStyle } from '../ui/styles';

export interface PlaceholderProps {
  /** Current runtime status: "Stopped", "Starting...", "Connecting...", "Error" */
  status: string;
  /** Whether to show the Start Runtime button */
  showStartButton: boolean;
  /** Callback when Start Runtime button is clicked */
  onStart: () => void;
  /** Callback when Open Control Drawer link is clicked */
  onOpenDrawer: () => void;
}

/**
 * Placeholder displays runtime status with controls for starting
 * the runtime and opening the control drawer.
 */
export function Placeholder({
  status,
  showStartButton,
  onStart,
  onOpenDrawer,
}: PlaceholderProps) {
  const [startHovered, setStartHovered] = useState(false);
  const [drawerHovered, setDrawerHovered] = useState(false);

  // Container: centered both horizontally and vertically
  const containerStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    width: '100%',
    padding: '2rem',
    gap: '1.5rem',
  };

  // Status text: large and muted
  const statusStyle: CSSProperties = {
    fontSize: '1.5rem',
    fontWeight: 500,
    color: 'var(--text-secondary)',
    textAlign: 'center',
    margin: 0,
  };

  // Actions container
  const actionsStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '1rem',
  };

  // Primary button style (Start Runtime)
  const primaryButtonStyle: CSSProperties = {
    ...getButtonStyle('primary', startHovered, false),
    padding: '0.75rem 1.5rem',
    fontSize: '1rem',
  };

  // Secondary link style (Open Control Drawer)
  const linkStyle: CSSProperties = {
    background: 'none',
    border: 'none',
    padding: 0,
    color: drawerHovered ? 'var(--accent-hover)' : 'var(--accent)',
    fontSize: '0.875rem',
    cursor: 'pointer',
    textDecoration: drawerHovered ? 'underline' : 'none',
    transition: 'var(--transition-fast)',
    fontFamily: 'var(--font-sans)',
  };

  return (
    <div style={containerStyle}>
      <p style={statusStyle}>{status}</p>

      <div style={actionsStyle}>
        {showStartButton && (
          <button
            type="button"
            style={primaryButtonStyle}
            onClick={onStart}
            onMouseEnter={() => setStartHovered(true)}
            onMouseLeave={() => setStartHovered(false)}
          >
            Start Runtime
          </button>
        )}

        <button
          type="button"
          style={linkStyle}
          onClick={onOpenDrawer}
          onMouseEnter={() => setDrawerHovered(true)}
          onMouseLeave={() => setDrawerHovered(false)}
        >
          Open Control Drawer
        </button>
      </div>
    </div>
  );
}
