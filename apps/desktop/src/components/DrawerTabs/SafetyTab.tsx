import React, { CSSProperties } from 'react';
import { Select } from '../../ui';

export type SecurityMode = 'RAW' | 'RAW_RESTRICTED' | 'RESTRICT_ME';
export type ExecutionMode = 'raw' | 'guided' | 'guarded';

export interface SafetyTabProps {
  securityMode: SecurityMode;
  onSecurityModeChange: (mode: SecurityMode) => void;
  securityModeUpdating: boolean;
  executionMode: ExecutionMode;
  onExecutionModeChange: (mode: ExecutionMode) => void;
  executionModeUpdating: boolean;
}

const SECURITY_MODE_OPTIONS = [
  { value: 'RAW', label: 'RAW (Full access)' },
  { value: 'RAW_RESTRICTED', label: 'RAW Restricted (Folder-limited)' },
  { value: 'RESTRICT_ME', label: 'Restrict Me (Approval required)' },
];

const EXECUTION_MODE_OPTIONS = [
  { value: 'raw', label: 'RAW (Unrestricted)' },
  { value: 'guided', label: 'GUIDED (Warnings only)' },
  { value: 'guarded', label: 'GUARDED (Pending enforcement)' },
];

/**
 * SafetyTab - displays security and execution mode selectors.
 * Part of the Drawer component's tabbed interface.
 */
export function SafetyTab({
  securityMode,
  onSecurityModeChange,
  securityModeUpdating,
  executionMode,
  onExecutionModeChange,
  executionModeUpdating,
}: SafetyTabProps) {
  const containerStyle: CSSProperties = {
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
  };

  const sectionStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  };

  const labelStyle: CSSProperties = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--text-tertiary)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  };

  const descriptionStyle: CSSProperties = {
    fontSize: '0.8125rem',
    color: 'var(--text-secondary)',
    lineHeight: 1.4,
  };

  const selectWrapperStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  };

  const updatingStyle: CSSProperties = {
    fontSize: '0.75rem',
    color: 'var(--text-tertiary)',
    fontStyle: 'italic',
  };

  const handleSecurityChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    onSecurityModeChange(event.target.value as SecurityMode);
  };

  const handleExecutionChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    onExecutionModeChange(event.target.value as ExecutionMode);
  };

  return (
    <div style={containerStyle}>
      {/* Security Mode Section */}
      <div style={sectionStyle}>
        <span style={labelStyle}>Security Mode</span>
        <p style={descriptionStyle}>
          Controls filesystem and automation access boundaries.
        </p>
        <div style={selectWrapperStyle}>
          <Select
            options={SECURITY_MODE_OPTIONS}
            value={securityMode}
            onChange={handleSecurityChange}
            disabled={securityModeUpdating}
            style={{ flex: 1 }}
          />
          {securityModeUpdating && <span style={updatingStyle}>Saving...</span>}
        </div>
      </div>

      {/* Execution Mode Section */}
      <div style={sectionStyle}>
        <span style={labelStyle}>Execution Mode</span>
        <p style={descriptionStyle}>
          Controls warnings and enforcement behavior.
        </p>
        <div style={selectWrapperStyle}>
          <Select
            options={EXECUTION_MODE_OPTIONS}
            value={executionMode}
            onChange={handleExecutionChange}
            disabled={executionModeUpdating}
            style={{ flex: 1 }}
          />
          {executionModeUpdating && <span style={updatingStyle}>Saving...</span>}
        </div>
      </div>
    </div>
  );
}
