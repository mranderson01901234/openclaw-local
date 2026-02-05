import React, { CSSProperties } from 'react';

/**
 * SettingsTab - placeholder for future settings functionality.
 * Part of the Drawer component's tabbed interface.
 */
export function SettingsTab() {
  const containerStyle: CSSProperties = {
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  };

  const labelStyle: CSSProperties = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--text-tertiary)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  };

  const placeholderStyle: CSSProperties = {
    fontSize: '0.875rem',
    color: 'var(--text-secondary)',
    textAlign: 'center',
    padding: '2rem 1rem',
    backgroundColor: 'var(--bg-tertiary)',
    borderRadius: 'var(--radius-md)',
    border: '1px dashed var(--border)',
  };

  return (
    <div style={containerStyle}>
      <span style={labelStyle}>Settings</span>
      <div style={placeholderStyle}>
        Model selection coming soon
      </div>
    </div>
  );
}
