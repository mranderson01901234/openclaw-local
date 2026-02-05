import React, { useState, useEffect, CSSProperties } from 'react';
import { Button } from '../ui';
import { ProviderGrid } from './ProviderGrid';
import { ApiKeyInput } from './ApiKeyInput';
import { getProviderById } from '../../../../packages/contracts/provider-metadata';

export interface ProviderSetupProps {
  /** Currently configured provider ID (from agent) */
  configuredProviderId: string | null;
  /** Set of provider IDs that have API keys configured */
  configuredProviderIds: Set<string>;
  /** Whether agent is connected */
  agentConnected: boolean;
  /** Callback to save provider selection + API key */
  onSaveProvider: (providerId: string, apiKey: string) => Promise<void>;
  /** Callback to test API key */
  onTestApiKey: (providerId: string, apiKey: string) => Promise<{ valid: boolean; error?: string }>;
  /** Whether currently saving */
  isSaving: boolean;
  /** Callback when user wants to change key for configured provider */
  onChangeKey: () => void;
}

export function ProviderSetup({
  configuredProviderId,
  configuredProviderIds,
  agentConnected,
  onSaveProvider,
  onTestApiKey,
  isSaving,
  onChangeKey,
}: ProviderSetupProps) {
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    configuredProviderId
  );
  const [isChangingKey, setIsChangingKey] = useState(false);

  // Sync with external configured state
  useEffect(() => {
    if (configuredProviderId) {
      setSelectedProviderId(configuredProviderId);
    }
  }, [configuredProviderId]);

  const selectedProvider = selectedProviderId
    ? getProviderById(selectedProviderId)
    : null;

  const isConfigured = selectedProviderId
    ? configuredProviderIds.has(selectedProviderId)
    : false;

  const showApiKeyInput =
    selectedProvider &&
    selectedProvider.supportsApiKey &&
    selectedProvider.status === 'available' &&
    (!isConfigured || isChangingKey);

  const handleSelectProvider = (providerId: string) => {
    setSelectedProviderId(providerId);
    setIsChangingKey(false);
  };

  const handleSave = async (apiKey: string) => {
    if (!selectedProviderId) return;
    await onSaveProvider(selectedProviderId, apiKey);
    setIsChangingKey(false);
  };

  const handleTest = async (apiKey: string) => {
    if (!selectedProviderId) return { valid: false, error: 'No provider selected' };
    return onTestApiKey(selectedProviderId, apiKey);
  };

  const handleChangeKey = () => {
    setIsChangingKey(true);
    onChangeKey();
  };

  const containerStyle: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
  };

  const headerStyle: CSSProperties = {
    marginBottom: '1rem',
  };

  const titleStyle: CSSProperties = {
    fontSize: '1rem',
    fontWeight: 500,
    color: 'var(--foreground)',
    marginBottom: '0.25rem',
  };

  const subtitleStyle: CSSProperties = {
    fontSize: '0.85rem',
    color: 'var(--muted-foreground)',
  };

  const configuredStateStyle: CSSProperties = {
    marginTop: '1rem',
    padding: '1rem',
    backgroundColor: 'rgba(74, 222, 128, 0.08)',
    borderRadius: 'var(--radius)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  };

  if (!agentConnected) {
    return (
      <div style={containerStyle}>
        <div style={headerStyle}>
          <h3 style={titleStyle}>LLM Provider</h3>
          <p style={subtitleStyle}>Connect to the agent to configure your provider.</p>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <h3 style={titleStyle}>LLM Provider</h3>
        <p style={subtitleStyle}>Choose your AI provider and configure API access.</p>
      </div>

      <ProviderGrid
        selectedProviderId={selectedProviderId}
        configuredProviderIds={configuredProviderIds}
        onSelectProvider={handleSelectProvider}
      />

      {/* Show API key input for available providers that need it */}
      {showApiKeyInput && (
        <ApiKeyInput
          provider={selectedProvider}
          onSave={handleSave}
          onTest={handleTest}
          isSaving={isSaving}
        />
      )}

      {/* Show configured state with change option */}
      {isConfigured && !isChangingKey && selectedProvider && (
        <div style={configuredStateStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ color: 'var(--success)', fontSize: '1.1rem' }}>✓</span>
            <span style={{ color: 'var(--foreground)' }}>
              {selectedProvider.displayName} is configured
            </span>
          </div>
          <Button variant="secondary" onClick={handleChangeKey}>
            Change Key
          </Button>
        </div>
      )}
    </div>
  );
}
