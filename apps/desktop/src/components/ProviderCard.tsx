import React, { useState, CSSProperties } from 'react';
import { Badge } from '../ui';
import type { ProviderMetadata } from '../../../../packages/contracts/provider-metadata';

export interface ProviderCardProps {
  provider: ProviderMetadata;
  selected: boolean;
  configured: boolean;
  onClick: () => void;
}

export function ProviderCard({ provider, selected, configured, onClick }: ProviderCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const isDisabled = provider.status === 'comingSoon';

  const cardStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '1rem',
    minWidth: '110px',
    minHeight: '100px',
    borderRadius: 'var(--radius-lg)',
    border: selected
      ? '2px solid var(--primary)'
      : isHovered && !isDisabled
        ? '1px solid var(--ring)'
        : '1px solid var(--border)',
    backgroundColor: selected
      ? 'rgba(217, 119, 87, 0.08)'
      : 'var(--card)',
    cursor: isDisabled ? 'not-allowed' : 'pointer',
    opacity: isDisabled ? 0.5 : 1,
    transition: 'var(--transition-fast)',
    position: 'relative',
    gap: '0.5rem',
  };

  const logoContainerStyle: CSSProperties = {
    width: '40px',
    height: '40px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--foreground)',
  };

  const nameStyle: CSSProperties = {
    fontSize: '0.875rem',
    fontWeight: 500,
    color: 'var(--foreground)',
    textAlign: 'center',
  };

  const descriptionStyle: CSSProperties = {
    fontSize: '0.75rem',
    color: 'var(--muted-foreground)',
    textAlign: 'center',
  };

  const badgeContainerStyle: CSSProperties = {
    position: 'absolute',
    top: '0.5rem',
    right: '0.5rem',
  };

  const checkmarkStyle: CSSProperties = {
    position: 'absolute',
    bottom: '0.5rem',
    right: '0.5rem',
    width: '18px',
    height: '18px',
    borderRadius: '50%',
    backgroundColor: 'var(--primary)',
    color: 'var(--primary-foreground)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.7rem',
  };

  const handleClick = () => {
    if (!isDisabled) {
      onClick();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ' ') && !isDisabled) {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      style={cardStyle}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role="button"
      tabIndex={isDisabled ? -1 : 0}
      aria-pressed={selected}
      aria-disabled={isDisabled}
      aria-label={`${provider.displayName} - ${provider.description}${isDisabled ? ' (Coming soon)' : ''}`}
    >
      {/* Status badges */}
      <div style={badgeContainerStyle}>
        {configured && <Badge variant="success">Configured</Badge>}
        {isDisabled && <Badge variant="info">Coming soon</Badge>}
      </div>

      {/* Logo placeholder - will be replaced with actual SVG */}
      <div style={logoContainerStyle}>
        <span style={{ fontSize: '1.5rem' }}>
          {provider.displayName.charAt(0)}
        </span>
      </div>

      {/* Provider name */}
      <span style={nameStyle}>{provider.displayName}</span>

      {/* Description */}
      <span style={descriptionStyle}>{provider.description}</span>

      {/* Selected checkmark */}
      {selected && (
        <div style={checkmarkStyle}>✓</div>
      )}
    </div>
  );
}
