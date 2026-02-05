import React, { CSSProperties, useState } from 'react';

export type DrawerTab = 'runtime' | 'safety' | 'activity' | 'settings';

export interface DrawerProps {
  activeTab: DrawerTab;
  onTabChange: (tab: DrawerTab) => void;
  onClose: () => void;
  children: React.ReactNode;
}

interface TabConfig {
  id: DrawerTab;
  label: string;
}

const TABS: TabConfig[] = [
  { id: 'runtime', label: 'Runtime' },
  { id: 'safety', label: 'Safety' },
  { id: 'activity', label: 'Activity' },
  { id: 'settings', label: 'Settings' },
];

/**
 * Drawer component for the Shell layout.
 * Width: 360px fixed, displays tabbed content panel on the right side.
 */
export function Drawer({ activeTab, onTabChange, onClose, children }: DrawerProps) {
  const [hoveredTab, setHoveredTab] = useState<DrawerTab | null>(null);
  const [closeHovered, setCloseHovered] = useState(false);

  // Container styles
  const drawerStyle: CSSProperties = {
    width: '360px',
    flexShrink: 0,
    borderLeft: '1px solid var(--border)',
    backgroundColor: 'var(--bg-secondary)',
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  };

  // Tab bar styles
  const tabBarStyle: CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    borderBottom: '1px solid var(--border)',
    backgroundColor: 'var(--bg-secondary)',
    flexShrink: 0,
  };

  const tabsContainerStyle: CSSProperties = {
    display: 'flex',
    flex: 1,
  };

  const getTabStyle = (tab: DrawerTab): CSSProperties => {
    const isActive = activeTab === tab;
    const isHovered = hoveredTab === tab;

    return {
      flex: 1,
      padding: '0.75rem 0.5rem',
      fontSize: '0.8125rem',
      fontWeight: 500,
      color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
      backgroundColor: isActive
        ? 'var(--bg-tertiary)'
        : isHovered
          ? 'var(--bg-elevated)'
          : 'transparent',
      border: 'none',
      borderBottom: isActive ? '2px solid var(--accent)' : '2px solid transparent',
      cursor: 'pointer',
      transition: 'var(--transition-fast)',
      textAlign: 'center',
    };
  };

  const closeButtonStyle: CSSProperties = {
    width: '36px',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.125rem',
    color: 'var(--text-secondary)',
    backgroundColor: closeHovered ? 'var(--bg-tertiary)' : 'transparent',
    border: 'none',
    borderLeft: '1px solid var(--border)',
    cursor: 'pointer',
    transition: 'var(--transition-fast)',
    flexShrink: 0,
  };

  // Scrollable content area
  const contentStyle: CSSProperties = {
    flex: 1,
    overflowY: 'auto',
    overflowX: 'hidden',
  };

  return (
    <aside style={drawerStyle}>
      {/* Tab bar */}
      <div style={tabBarStyle}>
        <div style={tabsContainerStyle}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              style={getTabStyle(tab.id)}
              onClick={() => onTabChange(tab.id)}
              onMouseEnter={() => setHoveredTab(tab.id)}
              onMouseLeave={() => setHoveredTab(null)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          style={closeButtonStyle}
          onClick={onClose}
          onMouseEnter={() => setCloseHovered(true)}
          onMouseLeave={() => setCloseHovered(false)}
          title="Close drawer"
        >
          {'\u00D7'}
        </button>
      </div>

      {/* Scrollable content area */}
      <div style={contentStyle}>{children}</div>
    </aside>
  );
}
