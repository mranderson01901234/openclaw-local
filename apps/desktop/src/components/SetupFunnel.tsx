import React, { useState, useEffect, useMemo } from 'react';
import { Button, Badge, Card, Select } from '../ui';
import { SecurityMode } from '../types/security';
import { providers } from '../../../../packages/providers';
import { channels } from '../../../../packages/channels';
import { ProviderSetup } from './ProviderSetup';
import { getProviderById } from '../../../../packages/contracts/provider-metadata';
import { API_BASE } from '../api';

const STORAGE_KEY = 'openclaw-runtime-config-draft';

type DraftStorage = {
  providerId?: string;
  channelId?: string;
  allowedPaths?: string;
};

const loadDraftFromStorage = (): DraftStorage => {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as DraftStorage;
  } catch {
    return {};
  }
};

const saveDraftToStorage = (draft: DraftStorage) => {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage failures
  }
};

const PROVIDER_OPTIONS = providers.map((p) => ({ value: p.id, label: p.displayName }));
const CHANNEL_OPTIONS = channels.map((c) => ({ value: c.id, label: c.displayName }));

type FunnelStep = 'agent' | 'provider' | 'channel' | 'security' | 'launch';

interface SecurityModeOption {
  id: SecurityMode;
  title: string;
  shortTitle: string;
  description: string;
  warning?: string;
}

const SECURITY_MODE_OPTIONS: SecurityModeOption[] = [
  {
    id: 'RAW_UNRESTRICTED',
    title: 'RAW Unrestricted',
    shortTitle: 'Unrestricted',
    description: 'Full capability, no guardrails beyond observability.',
    warning: 'Advanced users only.',
  },
  {
    id: 'RAW_RESTRICTED',
    title: 'RAW Restricted',
    shortTitle: 'Restricted',
    description: 'Write access only inside user-selected allowlisted directories.',
  },
  {
    id: 'RESTRICT_ME',
    title: 'Restrict Me',
    shortTitle: 'Restrict Me',
    description: 'Read-only by default. Write requires explicit session approval.',
  },
];

interface SetupFunnelProps {
  agentConnected: boolean;
  currentSecurityMode: SecurityMode;
  runtimeStatus: string;
  onSecurityModeChange: (mode: SecurityMode) => Promise<void>;
  onStartRuntime: (config: {
    providerId: string;
    channelId: string;
    allowedPaths: string[];
  }) => Promise<{ success: boolean; error?: string }>;
  onSetupComplete: () => void;
  onSkipSetup: () => void;
  authenticatedPost: (path: string, body?: unknown) => Promise<Response>;
}

export const SetupFunnel = ({
  agentConnected,
  currentSecurityMode,
  runtimeStatus,
  onSecurityModeChange,
  onStartRuntime,
  onSetupComplete,
  onSkipSetup,
  authenticatedPost,
}: SetupFunnelProps) => {
  // Load draft from storage
  const storedDraft = useMemo(() => loadDraftFromStorage(), []);

  // Form state
  const [providerId, setProviderId] = useState(storedDraft.providerId || '');
  const [channelId, setChannelId] = useState(storedDraft.channelId || '');
  const [allowedPaths, setAllowedPaths] = useState(storedDraft.allowedPaths || '');
  const [selectedSecurityMode, setSelectedSecurityMode] = useState<SecurityMode>(currentSecurityMode);

  // UI state
  const [providerSaved, setProviderSaved] = useState(false);
  const [channelSaved, setChannelSaved] = useState(false);
  const [configuredProviderIds, setConfiguredProviderIds] = useState<Set<string>>(new Set());
  const [providerSaving, setProviderSaving] = useState(false);
  const [securityModeSaved, setSecurityModeSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedStep, setExpandedStep] = useState<FunnelStep>('agent');

  // Sync selected mode with current mode from props
  useEffect(() => {
    setSelectedSecurityMode(currentSecurityMode);
  }, [currentSecurityMode]);

  // Persist draft to storage
  useEffect(() => {
    saveDraftToStorage({ providerId, channelId, allowedPaths });
  }, [providerId, channelId, allowedPaths]);

  // Derive step completion states
  const hasProvider = providerId.length > 0 && providerSaved;
  const hasChannel = channelId.length > 0 && channelSaved;
  const needsFolders = selectedSecurityMode === 'RAW_RESTRICTED';
  const hasFolders = allowedPaths.trim().length > 0;
  const hasSecurityConfigured = securityModeSaved && (!needsFolders || hasFolders);

  // Determine active step (first incomplete step)
  const getActiveStep = (): FunnelStep => {
    if (!agentConnected) return 'agent';
    if (!hasProvider) return 'provider';
    if (!hasChannel) return 'channel';
    if (!hasSecurityConfigured) return 'security';
    return 'launch';
  };

  const activeStep = getActiveStep();

  // Auto-expand active step when it changes
  useEffect(() => {
    setExpandedStep(activeStep);
  }, [activeStep]);

  // Check configured providers on mount
  useEffect(() => {
    if (!agentConnected) return;

    const checkProviderStatus = async () => {
      try {
        // Check if the current provider has a key configured
        if (providerId) {
          const response = await fetch(
            `${API_BASE}/provider/status?providerId=${encodeURIComponent(providerId)}`
          );
          if (response.ok) {
            const data = await response.json();
            if (data.configured) {
              setConfiguredProviderIds((prev) => new Set(prev).add(providerId));
              setProviderSaved(true);
            }
          }
        }
      } catch {
        // Ignore errors - just means we couldn't check status
      }
    };

    checkProviderStatus();
  }, [agentConnected, providerId]);

  const parseAllowedPaths = (value: string): string[] =>
    value
      .split(/[\n,;]+/)
      .map((p) => p.trim())
      .filter(Boolean);

  const handleProviderSave = async () => {
    if (!providerId) return;
    setSaving(true);
    setError(null);
    try {
      // Just mark as saved - actual save happens on launch
      setProviderSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save provider');
    } finally {
      setSaving(false);
    }
  };

  const handleChannelSave = async () => {
    if (!channelId) return;
    setSaving(true);
    setError(null);
    try {
      // Just mark as saved - actual save happens on launch
      setChannelSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save channel');
    } finally {
      setSaving(false);
    }
  };

  const handleSecurityModeSelect = async (mode: SecurityMode) => {
    setSelectedSecurityMode(mode);
    setError(null);

    // If selecting RAW_RESTRICTED, don't mark as saved until folders are added
    if (mode !== 'RAW_RESTRICTED') {
      setSaving(true);
      try {
        await onSecurityModeChange(mode);
        setSecurityModeSaved(true);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to update security mode');
      } finally {
        setSaving(false);
      }
    }
  };

  const handleFoldersSave = async () => {
    if (!hasFolders) return;
    setSaving(true);
    setError(null);
    try {
      await onSecurityModeChange(selectedSecurityMode);
      setSecurityModeSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save security configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProviderKey = async (providerId: string, apiKey: string) => {
    setProviderSaving(true);
    setError(null);
    try {
      // Save API key to keychain via agent
      const response = await authenticatedPost('/provider/api-key', { providerId, apiKey });
      if (!response.ok) {
        throw new Error('Failed to save API key');
      }
      // Update local state
      setConfiguredProviderIds((prev) => new Set(prev).add(providerId));
      setProviderId(providerId);
      setProviderSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save provider');
    } finally {
      setProviderSaving(false);
    }
  };

  const handleTestProviderKey = async (
    providerId: string,
    apiKey: string
  ): Promise<{ valid: boolean; error?: string }> => {
    try {
      const response = await authenticatedPost('/provider/test', { providerId, apiKey });
      const data = await response.json();
      return data;
    } catch {
      return { valid: false, error: 'Connection failed' };
    }
  };

  const handleStartRuntime = async () => {
    if (!hasProvider || !hasChannel || !hasSecurityConfigured) return;
    setStarting(true);
    setError(null);

    try {
      const paths = selectedSecurityMode === 'RAW_RESTRICTED' ? parseAllowedPaths(allowedPaths) : [];
      const result = await onStartRuntime({
        providerId,
        channelId,
        allowedPaths: paths,
      });

      if (result.success) {
        onSetupComplete();
      } else {
        setError(result.error || 'Failed to start runtime');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start runtime');
    } finally {
      setStarting(false);
    }
  };

  // Styles
  const containerStyle: React.CSSProperties = {
    flex: 1,
    padding: '2rem',
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  };

  const innerStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: '700px',
  };

  const headerStyle: React.CSSProperties = {
    marginBottom: '2rem',
    textAlign: 'center',
  };

  const titleStyle: React.CSSProperties = {
    fontSize: '1.75rem',
    fontWeight: 600,
    color: 'var(--foreground)',
    margin: 0,
    letterSpacing: '-0.02em',
  };

  const subtitleStyle: React.CSSProperties = {
    fontSize: '0.9rem',
    color: 'var(--muted-foreground)',
    margin: '0.5rem 0 0',
  };

  const stepCardStyle = (isActive: boolean, isComplete: boolean): React.CSSProperties => ({
    marginBottom: '1rem',
    border: isActive
      ? '2px solid var(--primary)'
      : isComplete
        ? '1px solid var(--success)'
        : '1px solid var(--border)',
    borderRadius: 'var(--radius-lg)',
    backgroundColor: 'var(--card)',
    overflow: 'hidden',
    transition: 'var(--transition-fast)',
  });

  const stepHeaderStyle = (isActive: boolean, isComplete: boolean, isClickable: boolean): React.CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '1rem 1.25rem',
    cursor: isClickable ? 'pointer' : 'default',
    backgroundColor: isActive ? 'rgba(232, 146, 106, 0.08)' : 'transparent',
  });

  const stepTitleStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  };

  const stepNumberStyle = (isActive: boolean, isComplete: boolean): React.CSSProperties => ({
    width: '28px',
    height: '28px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.8rem',
    fontWeight: 600,
    backgroundColor: isComplete
      ? 'var(--success)'
      : isActive
        ? 'var(--primary)'
        : 'var(--muted)',
    color: isComplete || isActive ? 'var(--primary-foreground)' : 'var(--muted-foreground)',
  });

  const stepLabelStyle: React.CSSProperties = {
    fontSize: '1rem',
    fontWeight: 500,
    color: 'var(--foreground)',
  };

  const stepContentStyle = (isExpanded: boolean): React.CSSProperties => ({
    display: isExpanded ? 'block' : 'none',
    padding: '0 1.25rem 1.25rem',
  });

  const inputGroupStyle: React.CSSProperties = {
    marginBottom: '1rem',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.875rem',
    fontWeight: 500,
    color: 'var(--foreground)',
    marginBottom: '0.5rem',
  };

  const helperTextStyle: React.CSSProperties = {
    fontSize: '0.8rem',
    color: 'var(--muted-foreground)',
    marginTop: '0.5rem',
  };

  const modeOptionStyle = (isSelected: boolean, isHighlighted: boolean): React.CSSProperties => ({
    padding: '1rem',
    borderRadius: 'var(--radius)',
    border: isSelected
      ? '2px solid var(--primary)'
      : isHighlighted
        ? '2px solid var(--ring)'
        : '1px solid var(--border)',
    backgroundColor: isSelected ? 'rgba(232, 146, 106, 0.08)' : 'var(--card)',
    cursor: 'pointer',
    marginBottom: '0.75rem',
    transition: 'var(--transition-fast)',
  });

  const folderInputContainerStyle = (needsHighlight: boolean): React.CSSProperties => ({
    marginTop: '1rem',
    padding: '1rem',
    backgroundColor: 'var(--muted)',
    borderRadius: 'var(--radius)',
    border: needsHighlight ? '2px solid var(--ring)' : '1px solid var(--border)',
  });

  const summaryRowStyle: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0.5rem 0',
    borderBottom: '1px solid var(--border)',
  };

  const renderStepStatus = (isComplete: boolean) => {
    if (isComplete) {
      return <Badge variant="success">Complete</Badge>;
    }
    return null;
  };

  const renderAgentStep = () => {
    const isComplete = agentConnected;
    const isActive = activeStep === 'agent';
    const isExpanded = expandedStep === 'agent';

    return (
      <div style={stepCardStyle(isActive, isComplete)}>
        <div
          style={stepHeaderStyle(isActive, isComplete, isComplete)}
          onClick={() => isComplete && setExpandedStep('agent')}
        >
          <div style={stepTitleStyle}>
            <div style={stepNumberStyle(isActive, isComplete)}>
              {isComplete ? '✓' : '0'}
            </div>
            <span style={stepLabelStyle}>Local Agent</span>
          </div>
          {renderStepStatus(isComplete)}
          {!isComplete && <Badge variant="warning">Required</Badge>}
        </div>
        <div style={stepContentStyle(isExpanded)}>
          {agentConnected ? (
            <p style={{ color: 'var(--success)', margin: 0 }}>
              Agent connected and ready.
            </p>
          ) : (
            <p style={{ color: 'var(--muted-foreground)', margin: 0 }}>
              Start the local agent to continue. The agent manages the runtime and handles configuration.
            </p>
          )}
        </div>
      </div>
    );
  };

  const renderProviderStep = () => {
    const isComplete = hasProvider;
    const isActive = activeStep === 'provider';
    const isExpanded = expandedStep === 'provider';
    const canInteract = agentConnected;

    return (
      <div style={stepCardStyle(isActive && canInteract, isComplete)}>
        <div
          style={stepHeaderStyle(isActive && canInteract, isComplete, canInteract)}
          onClick={() => canInteract && setExpandedStep('provider')}
        >
          <div style={stepTitleStyle}>
            <div style={stepNumberStyle(isActive && canInteract, isComplete)}>
              {isComplete ? '✓' : '1'}
            </div>
            <span style={stepLabelStyle}>Provider</span>
          </div>
          {isComplete && providerId && (
            <Badge variant="success">
              {getProviderById(providerId)?.displayName || providerId}
            </Badge>
          )}
          {!isComplete && canInteract && <Badge variant="warning">Required</Badge>}
        </div>
        <div style={stepContentStyle(isExpanded && canInteract)}>
          <ProviderSetup
            configuredProviderId={providerSaved ? providerId : null}
            configuredProviderIds={configuredProviderIds}
            agentConnected={agentConnected}
            onSaveProvider={handleSaveProviderKey}
            onTestApiKey={handleTestProviderKey}
            isSaving={providerSaving}
            onChangeKey={() => setProviderSaved(false)}
          />
        </div>
      </div>
    );
  };

  const renderChannelStep = () => {
    const isComplete = hasChannel;
    const isActive = activeStep === 'channel';
    const isExpanded = expandedStep === 'channel';
    const canInteract = agentConnected && hasProvider;

    return (
      <div style={stepCardStyle(isActive && canInteract, isComplete)}>
        <div
          style={stepHeaderStyle(isActive && canInteract, isComplete, canInteract)}
          onClick={() => canInteract && setExpandedStep('channel')}
        >
          <div style={stepTitleStyle}>
            <div style={stepNumberStyle(isActive && canInteract, isComplete)}>
              {isComplete ? '✓' : '2'}
            </div>
            <span style={stepLabelStyle}>Channel</span>
          </div>
          {isComplete && <Badge variant="success">{CHANNEL_OPTIONS.find((o) => o.value === channelId)?.label}</Badge>}
          {!isComplete && canInteract && <Badge variant="warning">Required</Badge>}
        </div>
        <div style={stepContentStyle(isExpanded && canInteract)}>
          <div style={inputGroupStyle}>
            <label style={labelStyle}>Select a messaging channel</label>
            <Select
              options={[{ value: '', label: 'Select channel...' }, ...CHANNEL_OPTIONS]}
              value={channelId}
              onChange={(e) => {
                setChannelId(e.target.value);
                setChannelSaved(false);
              }}
            />
            <p style={helperTextStyle}>
              The channel handles communication between you and the agent (e.g., Telegram).
            </p>
          </div>
          <Button
            variant="primary"
            disabled={!channelId || saving}
            onClick={handleChannelSave}
          >
            {saving ? 'Saving...' : 'Save & Continue'}
          </Button>
        </div>
      </div>
    );
  };

  const renderSecurityStep = () => {
    const isComplete = hasSecurityConfigured;
    const isActive = activeStep === 'security';
    const isExpanded = expandedStep === 'security';
    const canInteract = agentConnected && hasProvider && hasChannel;
    const showFolderInput = selectedSecurityMode === 'RAW_RESTRICTED';
    const folderInputHighlighted = showFolderInput && !hasFolders;

    return (
      <div style={stepCardStyle(isActive && canInteract, isComplete)}>
        <div
          style={stepHeaderStyle(isActive && canInteract, isComplete, canInteract)}
          onClick={() => canInteract && setExpandedStep('security')}
        >
          <div style={stepTitleStyle}>
            <div style={stepNumberStyle(isActive && canInteract, isComplete)}>
              {isComplete ? '✓' : '3'}
            </div>
            <span style={stepLabelStyle}>Security Mode</span>
          </div>
          {isComplete && (
            <Badge variant="success">
              {SECURITY_MODE_OPTIONS.find((o) => o.id === selectedSecurityMode)?.shortTitle}
            </Badge>
          )}
          {!isComplete && canInteract && <Badge variant="warning">Required</Badge>}
        </div>
        <div style={stepContentStyle(isExpanded && canInteract)}>
          <p style={{ ...helperTextStyle, marginBottom: '1rem', marginTop: 0 }}>
            Choose how OpenClaw handles filesystem access.
          </p>

          {SECURITY_MODE_OPTIONS.map((option) => {
            const isSelected = selectedSecurityMode === option.id;
            return (
              <div
                key={option.id}
                style={modeOptionStyle(isSelected, false)}
                onClick={() => handleSecurityModeSelect(option.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSecurityModeSelect(option.id);
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                  <div
                    style={{
                      width: '16px',
                      height: '16px',
                      borderRadius: '50%',
                      border: `2px solid ${isSelected ? 'var(--primary)' : 'var(--border)'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {isSelected && (
                      <div
                        style={{
                          width: '8px',
                          height: '8px',
                          borderRadius: '50%',
                          backgroundColor: 'var(--primary)',
                        }}
                      />
                    )}
                  </div>
                  <span style={{ fontWeight: 500, color: 'var(--foreground)' }}>{option.title}</span>
                  {option.warning && <Badge variant="warning">{option.warning}</Badge>}
                </div>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted-foreground)', paddingLeft: '2rem' }}>
                  {option.description}
                </p>
              </div>
            );
          })}

          {showFolderInput && (
            <div style={folderInputContainerStyle(folderInputHighlighted)}>
              <label style={labelStyle}>
                Writable Folders
                {folderInputHighlighted && (
                  <span style={{ color: 'var(--warning)', fontWeight: 400, marginLeft: '0.5rem' }}>
                    (Required for RAW Restricted)
                  </span>
                )}
              </label>
              <textarea
                value={allowedPaths}
                onChange={(e) => setAllowedPaths(e.target.value)}
                placeholder="/home/user/projects&#10;/var/data"
                style={{
                  width: '100%',
                  minHeight: '80px',
                  padding: '0.75rem',
                  borderRadius: 'var(--radius)',
                  border: folderInputHighlighted ? '2px solid var(--ring)' : '1px solid var(--border)',
                  backgroundColor: 'var(--background)',
                  color: 'var(--foreground)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.85rem',
                  resize: 'vertical',
                }}
              />
              <p style={helperTextStyle}>
                Enter one path per line. The agent can only write to these directories and their subfolders.
              </p>
            </div>
          )}

          <div style={{ marginTop: '1rem' }}>
            {showFolderInput ? (
              <Button
                variant="primary"
                disabled={!hasFolders || saving}
                onClick={handleFoldersSave}
              >
                {saving ? 'Saving...' : 'Save Security Settings'}
              </Button>
            ) : selectedSecurityMode !== currentSecurityMode ? (
              <Button
                variant="primary"
                disabled={saving}
                onClick={() => handleSecurityModeSelect(selectedSecurityMode)}
              >
                {saving ? 'Saving...' : 'Confirm Security Mode'}
              </Button>
            ) : (
              <p style={{ color: 'var(--success)', margin: 0 }}>
                Security mode configured.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderLaunchStep = () => {
    const isActive = activeStep === 'launch';
    const isExpanded = expandedStep === 'launch';
    const canInteract = hasProvider && hasChannel && hasSecurityConfigured;
    const isRunning = runtimeStatus === 'running';

    return (
      <div style={stepCardStyle(isActive && canInteract, isRunning)}>
        <div
          style={stepHeaderStyle(isActive && canInteract, isRunning, canInteract)}
          onClick={() => canInteract && setExpandedStep('launch')}
        >
          <div style={stepTitleStyle}>
            <div style={stepNumberStyle(isActive && canInteract, isRunning)}>
              {isRunning ? '✓' : '4'}
            </div>
            <span style={stepLabelStyle}>Launch Runtime</span>
          </div>
          {isRunning && <Badge variant="success">Running</Badge>}
          {!isRunning && canInteract && <Badge variant="info">Ready</Badge>}
        </div>
        <div style={stepContentStyle(isExpanded && canInteract)}>
          <div style={{ marginBottom: '1rem' }}>
            <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.9rem', color: 'var(--foreground)' }}>
              Configuration Summary
            </h4>
            <div style={summaryRowStyle}>
              <span style={{ color: 'var(--muted-foreground)' }}>Provider</span>
              <span style={{ color: 'var(--foreground)' }}>
                {PROVIDER_OPTIONS.find((o) => o.value === providerId)?.label || '—'}
              </span>
            </div>
            <div style={summaryRowStyle}>
              <span style={{ color: 'var(--muted-foreground)' }}>Channel</span>
              <span style={{ color: 'var(--foreground)' }}>
                {CHANNEL_OPTIONS.find((o) => o.value === channelId)?.label || '—'}
              </span>
            </div>
            <div style={summaryRowStyle}>
              <span style={{ color: 'var(--muted-foreground)' }}>Security Mode</span>
              <span style={{ color: 'var(--foreground)' }}>
                {SECURITY_MODE_OPTIONS.find((o) => o.id === selectedSecurityMode)?.shortTitle || '—'}
              </span>
            </div>
            {selectedSecurityMode === 'RAW_RESTRICTED' && hasFolders && (
              <div style={{ ...summaryRowStyle, borderBottom: 'none' }}>
                <span style={{ color: 'var(--muted-foreground)' }}>Writable Paths</span>
                <span style={{ color: 'var(--foreground)', fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                  {parseAllowedPaths(allowedPaths).length} folder(s)
                </span>
              </div>
            )}
          </div>

          {error && (
            <p style={{ color: 'var(--error)', marginBottom: '1rem' }}>{error}</p>
          )}

          <Button
            variant="primary"
            disabled={starting || isRunning}
            onClick={handleStartRuntime}
          >
            {starting ? 'Starting Runtime...' : isRunning ? 'Runtime Running' : 'Start Runtime'}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div style={containerStyle}>
      <div style={innerStyle}>
        <div style={headerStyle}>
          <h1 style={titleStyle}>Setup OpenClaw</h1>
          <p style={subtitleStyle}>
            Complete these steps to configure your local runtime
          </p>
          <button
            onClick={onSkipSetup}
            style={{
              marginTop: '1rem',
              padding: '0.5rem 1rem',
              fontSize: '0.85rem',
              color: 'var(--muted-foreground)',
              backgroundColor: 'transparent',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
              cursor: 'pointer',
              transition: 'var(--transition-fast)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--ring)';
              e.currentTarget.style.color = 'var(--foreground)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border)';
              e.currentTarget.style.color = 'var(--muted-foreground)';
            }}
          >
            Skip to Control Deck
          </button>
        </div>

        {renderAgentStep()}
        {renderProviderStep()}
        {renderChannelStep()}
        {renderSecurityStep()}
        {renderLaunchStep()}
      </div>
    </div>
  );
};
