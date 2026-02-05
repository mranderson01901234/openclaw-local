import React, { CSSProperties } from 'react';
import { Button, Badge } from '../../ui';

export interface RuntimeTabProps {
  runtimeStatus: 'stopped' | 'starting' | 'running' | 'error';
  onStart: () => void;
  onStop: () => void;
  onRestart: () => void;
  restartRequired: boolean;
  restartRunning: boolean;
}

/**
 * RuntimeTab - displays runtime status and control buttons.
 * Part of the Drawer component's tabbed interface.
 */
export function RuntimeTab({
  runtimeStatus,
  onStart,
  onStop,
  onRestart,
  restartRequired,
  restartRunning,
}: RuntimeTabProps) {
  const containerStyle: CSSProperties = {
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  };

  const sectionStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  };

  const labelStyle: CSSProperties = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--text-tertiary)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  };

  const statusRowStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  };

  const statusTextStyle: CSSProperties = {
    fontSize: '0.875rem',
    color: 'var(--text-primary)',
  };

  const buttonGroupStyle: CSSProperties = {
    display: 'flex',
    gap: '0.5rem',
    flexWrap: 'wrap',
  };

  const restartBannerStyle: CSSProperties = {
    padding: '0.75rem',
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
    border: '1px solid var(--warning)',
    borderRadius: 'var(--radius-md)',
    fontSize: '0.8125rem',
    color: 'var(--warning)',
  };

  const getStatusBadgeVariant = (): 'success' | 'warning' | 'error' | 'info' => {
    switch (runtimeStatus) {
      case 'running':
        return 'success';
      case 'starting':
        return 'warning';
      case 'error':
        return 'error';
      case 'stopped':
      default:
        return 'info';
    }
  };

  const getStatusLabel = (): string => {
    switch (runtimeStatus) {
      case 'running':
        return 'Running';
      case 'starting':
        return 'Starting...';
      case 'error':
        return 'Error';
      case 'stopped':
      default:
        return 'Stopped';
    }
  };

  const canStart = runtimeStatus === 'stopped' || runtimeStatus === 'error';
  const canStop = runtimeStatus === 'running';
  const canRestart = runtimeStatus === 'running' && !restartRunning;

  return (
    <div style={containerStyle}>
      {/* Status Section */}
      <div style={sectionStyle}>
        <span style={labelStyle}>Status</span>
        <div style={statusRowStyle}>
          <Badge variant={getStatusBadgeVariant()}>
            {getStatusLabel()}
          </Badge>
          <span style={statusTextStyle}>
            {runtimeStatus === 'running' && 'Container is active'}
            {runtimeStatus === 'starting' && 'Container is spinning up'}
            {runtimeStatus === 'stopped' && 'Container is not running'}
            {runtimeStatus === 'error' && 'Container encountered an error'}
          </span>
        </div>
      </div>

      {/* Restart Required Banner */}
      {restartRequired && (
        <div style={restartBannerStyle}>
          Restart required for changes to take effect.
        </div>
      )}

      {/* Control Buttons */}
      <div style={sectionStyle}>
        <span style={labelStyle}>Controls</span>
        <div style={buttonGroupStyle}>
          {canStart && (
            <Button variant="primary" onClick={onStart}>
              Start
            </Button>
          )}
          {canStop && (
            <Button variant="secondary" onClick={onStop}>
              Stop
            </Button>
          )}
          {canRestart && (
            <Button
              variant="secondary"
              onClick={onRestart}
              disabled={restartRunning}
            >
              {restartRunning ? 'Restarting...' : 'Restart'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
