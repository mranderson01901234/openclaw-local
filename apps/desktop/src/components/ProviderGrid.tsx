import React, { useState, CSSProperties } from 'react';
import { ProviderCard } from './ProviderCard';
import {
  getRecommendedProviders,
  getOtherProviders,
} from '../../../../packages/contracts/provider-metadata';

export interface ProviderGridProps {
  selectedProviderId: string | null;
  configuredProviderIds: Set<string>;
  onSelectProvider: (providerId: string) => void;
}

export function ProviderGrid({
  selectedProviderId,
  configuredProviderIds,
  onSelectProvider,
}: ProviderGridProps) {
  const [showAllProviders, setShowAllProviders] = useState(false);

  const recommendedProviders = getRecommendedProviders();
  const otherProviders = getOtherProviders();

  const sectionTitleStyle: CSSProperties = {
    fontSize: '0.75rem',
    fontWeight: 500,
    color: 'var(--muted-foreground)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    marginBottom: '0.75rem',
  };

  const gridStyle: CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))',
    gap: '0.75rem',
    marginBottom: '1rem',
  };

  const expandButtonStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.5rem 0',
    fontSize: '0.875rem',
    color: 'var(--muted-foreground)',
    backgroundColor: 'transparent',
    border: 'none',
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
  };

  return (
    <div>
      {/* Recommended section */}
      <div style={sectionTitleStyle}>Recommended</div>
      <div style={gridStyle}>
        {recommendedProviders.map((provider) => (
          <ProviderCard
            key={provider.id}
            provider={provider}
            selected={selectedProviderId === provider.id}
            configured={configuredProviderIds.has(provider.id)}
            onClick={() => onSelectProvider(provider.id)}
          />
        ))}
      </div>

      {/* All providers toggle */}
      {otherProviders.length > 0 && (
        <>
          <button
            style={expandButtonStyle}
            onClick={() => setShowAllProviders(!showAllProviders)}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--foreground)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--muted-foreground)';
            }}
          >
            <span style={{ transform: showAllProviders ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.15s' }}>
              ▶
            </span>
            All providers ({otherProviders.length} more)
          </button>

          {showAllProviders && (
            <div style={gridStyle}>
              {otherProviders.map((provider) => (
                <ProviderCard
                  key={provider.id}
                  provider={provider}
                  selected={selectedProviderId === provider.id}
                  configured={configuredProviderIds.has(provider.id)}
                  onClick={() => onSelectProvider(provider.id)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
