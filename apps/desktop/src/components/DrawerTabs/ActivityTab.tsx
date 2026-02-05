import React, { CSSProperties } from 'react';
import { Badge } from '../../ui';

export interface RuntimeWarning {
  timestamp: string;
  severity: 'info' | 'warning' | 'debug';
  message: string;
  event: string;
}

export interface ActivityTabProps {
  warnings: RuntimeWarning[];
  loading: boolean;
  error?: string;
  lastUpdated?: string;
}

/**
 * ActivityTab - displays runtime warnings and activity log.
 * Part of the Drawer component's tabbed interface.
 */
export function ActivityTab({
  warnings,
  loading,
  error,
  lastUpdated,
}: ActivityTabProps) {
  const containerStyle: CSSProperties = {
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  };

  const headerStyle: CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  };

  const labelStyle: CSSProperties = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--text-tertiary)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  };

  const timestampStyle: CSSProperties = {
    fontSize: '0.6875rem',
    color: 'var(--text-tertiary)',
  };

  const listStyle: CSSProperties = {
    listStyle: 'none',
    padding: 0,
    margin: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  };

  const itemStyle: CSSProperties = {
    padding: '0.75rem',
    backgroundColor: 'var(--bg-tertiary)',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-subtle)',
  };

  const itemHeaderStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '0.375rem',
  };

  const messageStyle: CSSProperties = {
    fontSize: '0.8125rem',
    color: 'var(--text-primary)',
    lineHeight: 1.4,
  };

  const eventStyle: CSSProperties = {
    fontSize: '0.6875rem',
    color: 'var(--text-tertiary)',
    marginTop: '0.375rem',
  };

  const emptyStyle: CSSProperties = {
    fontSize: '0.875rem',
    color: 'var(--text-secondary)',
    textAlign: 'center',
    padding: '2rem 1rem',
  };

  const errorStyle: CSSProperties = {
    fontSize: '0.875rem',
    color: 'var(--error)',
    padding: '0.75rem',
    backgroundColor: 'rgba(248, 113, 113, 0.1)',
    borderRadius: 'var(--radius-md)',
  };

  const loadingStyle: CSSProperties = {
    fontSize: '0.875rem',
    color: 'var(--text-secondary)',
    textAlign: 'center',
    padding: '2rem 1rem',
  };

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

  const formatTimestamp = (ts: string): string => {
    try {
      return new Date(ts).toLocaleTimeString();
    } catch {
      return ts;
    }
  };

  // Loading state
  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={loadingStyle}>Loading activity...</div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div style={containerStyle}>
        <div style={errorStyle}>{error}</div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <span style={labelStyle}>Activity Log</span>
        {lastUpdated && (
          <span style={timestampStyle}>
            Updated: {formatTimestamp(lastUpdated)}
          </span>
        )}
      </div>

      {/* Empty state */}
      {warnings.length === 0 && (
        <div style={emptyStyle}>No activity recorded yet.</div>
      )}

      {/* Warnings list */}
      {warnings.length > 0 && (
        <ul style={listStyle}>
          {warnings.map((warning) => (
            <li key={`${warning.event}-${warning.timestamp}`} style={itemStyle}>
              <div style={itemHeaderStyle}>
                <Badge variant={getSeverityBadgeVariant(warning.severity)}>
                  {warning.severity.toUpperCase()}
                </Badge>
                <span style={timestampStyle}>
                  {formatTimestamp(warning.timestamp)}
                </span>
              </div>
              <div style={messageStyle}>{warning.message}</div>
              <div style={eventStyle}>{warning.event}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
