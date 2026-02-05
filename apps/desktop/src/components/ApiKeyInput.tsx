import React, { useState, CSSProperties } from 'react';
import { Button } from '../ui';
import type { ProviderMetadata } from '../../../../packages/contracts/provider-metadata';

export interface ApiKeyInputProps {
  provider: ProviderMetadata;
  onSave: (apiKey: string) => Promise<void>;
  onTest: (apiKey: string) => Promise<{ valid: boolean; error?: string }>;
  isSaving: boolean;
}

export function ApiKeyInput({ provider, onSave, onTest, isSaving }: ApiKeyInputProps) {
  const [apiKey, setApiKey] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ valid: boolean; error?: string } | null>(null);

  const hasInput = apiKey.trim().length > 0;

  const containerStyle: CSSProperties = {
    marginTop: '1rem',
    padding: '1.25rem',
    backgroundColor: 'var(--muted)',
    borderRadius: 'var(--radius-lg)',
    border: '1px solid var(--border)',
  };

  const headerStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginBottom: '1rem',
  };

  const labelStyle: CSSProperties = {
    fontSize: '0.875rem',
    fontWeight: 500,
    color: 'var(--foreground)',
  };

  const inputStyle: CSSProperties = {
    width: '100%',
    padding: '0.75rem',
    fontSize: '0.875rem',
    fontFamily: 'var(--font-mono)',
    borderRadius: 'var(--radius)',
    border: '1px solid var(--border)',
    backgroundColor: 'var(--background)',
    color: 'var(--foreground)',
    outline: 'none',
    transition: 'var(--transition-fast)',
    boxSizing: 'border-box',
  };

  const helperTextStyle: CSSProperties = {
    fontSize: '0.8rem',
    color: 'var(--muted-foreground)',
    marginTop: '0.75rem',
    marginBottom: '1rem',
  };

  const actionsStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    flexWrap: 'wrap',
  };

  const helpLinkStyle: CSSProperties = {
    marginLeft: 'auto',
    fontSize: '0.8rem',
    color: 'var(--primary)',
    textDecoration: 'none',
    cursor: 'pointer',
    backgroundColor: 'transparent',
    border: 'none',
    padding: 0,
  };

  const resultStyle = (isValid: boolean): CSSProperties => ({
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginTop: '0.75rem',
    padding: '0.5rem 0.75rem',
    borderRadius: 'var(--radius)',
    fontSize: '0.85rem',
    backgroundColor: isValid ? 'rgba(74, 222, 128, 0.1)' : 'rgba(239, 68, 68, 0.1)',
    color: isValid ? 'var(--success)' : 'var(--error)',
  });

  const handleTest = async () => {
    if (!hasInput) return;
    setIsTesting(true);
    setTestResult(null);
    try {
      const result = await onTest(apiKey);
      setTestResult(result);
    } catch (error) {
      setTestResult({ valid: false, error: 'Test failed' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = async () => {
    if (!hasInput) return;
    await onSave(apiKey);
    setApiKey(''); // Clear after save
    setTestResult(null);
  };

  const openHelpUrl = () => {
    if (provider.helpUrl) {
      window.open(provider.helpUrl, '_blank');
    }
  };

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <span style={{ fontSize: '1.1rem' }}>🔑</span>
        <span style={labelStyle}>API Key for {provider.displayName}</span>
      </div>

      <input
        type="password"
        style={inputStyle}
        value={apiKey}
        onChange={(e) => {
          setApiKey(e.target.value);
          setTestResult(null); // Clear test result on change
        }}
        placeholder={provider.apiKeyPlaceholder || 'Enter your API key'}
        onFocus={(e) => {
          e.target.style.borderColor = 'var(--ring)';
        }}
        onBlur={(e) => {
          e.target.style.borderColor = 'var(--border)';
        }}
      />

      <p style={helperTextStyle}>
        Encrypted at rest using your operating system.
      </p>

      <div style={actionsStyle}>
        {hasInput && (
          <Button
            variant="secondary"
            onClick={handleTest}
            disabled={isTesting || isSaving}
          >
            {isTesting ? 'Testing...' : 'Test Key'}
          </Button>
        )}

        <Button
          variant="primary"
          onClick={handleSave}
          disabled={!hasInput || isSaving}
        >
          {isSaving ? 'Saving...' : 'Save API Key'}
        </Button>

        {provider.helpUrl && (
          <button
            style={helpLinkStyle}
            onClick={openHelpUrl}
            onMouseEnter={(e) => {
              e.currentTarget.style.textDecoration = 'underline';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.textDecoration = 'none';
            }}
          >
            Get a key →
          </button>
        )}
      </div>

      {testResult && (
        <div style={resultStyle(testResult.valid)}>
          {testResult.valid ? (
            <>
              <span>✓</span>
              <span>Key valid - connected to {provider.displayName}</span>
            </>
          ) : (
            <>
              <span>✗</span>
              <span>{testResult.error || 'Invalid key - check and try again'}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
