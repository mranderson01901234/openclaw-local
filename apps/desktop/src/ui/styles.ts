/**
 * UI Style Tokens and Variant Helpers
 *
 * Base style objects and functions for building consistent UI components.
 * Uses CSS variables defined in theme.css for theming support.
 */

import { CSSProperties } from 'react';

// =============================================================================
// Button Styles
// =============================================================================

export const buttonBase: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.875rem',
  fontWeight: 500,
  borderRadius: 'var(--radius-md)',
  cursor: 'pointer',
  transition: 'var(--transition-fast)',
  border: 'none',
  outline: 'none',
};

export const buttonPrimary: CSSProperties = {
  backgroundColor: 'var(--accent)',
  color: '#fff',
  padding: '0.5rem 1rem',
};

export const buttonPrimaryHover: CSSProperties = {
  backgroundColor: 'var(--accent-hover)',
  transform: 'translateY(-1px)',
};

export const buttonSecondary: CSSProperties = {
  backgroundColor: 'var(--bg-tertiary)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border)',
  padding: '0.5rem 1rem',
};

export const buttonSecondaryHover: CSSProperties = {
  backgroundColor: 'var(--bg-elevated)',
};

export const buttonIcon: CSSProperties = {
  backgroundColor: 'transparent',
  color: 'var(--text-secondary)',
  width: 28,
  height: 28,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

export const buttonIconHover: CSSProperties = {
  backgroundColor: 'var(--bg-tertiary)',
  color: 'var(--text-primary)',
};

export const buttonDisabled: CSSProperties = {
  opacity: 0.4,
  cursor: 'not-allowed',
};

export type ButtonVariant = 'primary' | 'secondary' | 'icon';

export function getButtonStyle(
  variant: ButtonVariant,
  isHovered: boolean,
  isDisabled: boolean
): CSSProperties {
  let style: CSSProperties = { ...buttonBase };

  switch (variant) {
    case 'primary':
      style = { ...style, ...buttonPrimary };
      if (isHovered && !isDisabled) {
        style = { ...style, ...buttonPrimaryHover };
      }
      break;
    case 'secondary':
      style = { ...style, ...buttonSecondary };
      if (isHovered && !isDisabled) {
        style = { ...style, ...buttonSecondaryHover };
      }
      break;
    case 'icon':
      style = { ...style, ...buttonIcon };
      if (isHovered && !isDisabled) {
        style = { ...style, ...buttonIconHover };
      }
      break;
  }

  if (isDisabled) {
    style = { ...style, ...buttonDisabled };
  }

  return style;
}

// =============================================================================
// Card Styles
// =============================================================================

export const cardBase: CSSProperties = {
  backgroundColor: 'var(--bg-secondary)',
  border: '2px solid var(--border)',
  borderRadius: 'var(--radius-lg)',
  padding: '1.25rem',
  transition: 'var(--transition-fast)',
  boxShadow: 'var(--shadow-sm)',
};

export const cardSelected: CSSProperties = {
  backgroundColor: 'var(--accent-subtle)',
  borderColor: 'var(--accent)',
  boxShadow: 'var(--shadow-md)',
};

export const cardSelectable: CSSProperties = {
  cursor: 'pointer',
};

export const cardSelectableHover: CSSProperties = {
  borderColor: 'var(--border-hover)',
};

export const cardDisabled: CSSProperties = {
  opacity: 0.5,
  cursor: 'not-allowed',
};

export interface CardStyleOptions {
  selectable?: boolean;
  selected?: boolean;
  disabled?: boolean;
  isHovered?: boolean;
}

export function getCardStyle(options: CardStyleOptions): CSSProperties {
  const { selectable, selected, disabled, isHovered } = options;
  let style: CSSProperties = { ...cardBase };

  if (selectable) {
    style = { ...style, ...cardSelectable };
  }

  if (selected) {
    style = { ...style, ...cardSelected };
  }

  if (selectable && isHovered && !disabled && !selected) {
    style = { ...style, ...cardSelectableHover };
  }

  if (disabled) {
    style = { ...style, ...cardDisabled };
  }

  return style;
}

// =============================================================================
// Badge Styles
// =============================================================================

export const badgeBase: CSSProperties = {
  display: 'inline-block',
  fontSize: '0.75rem',
  fontWeight: 500,
  padding: '0.125rem 0.5rem',
  borderRadius: 'var(--radius-sm)',
};

export type BadgeVariant = 'warning' | 'error' | 'success' | 'info';

const badgeVariants: Record<BadgeVariant, CSSProperties> = {
  warning: {
    color: 'var(--warning)',
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
  },
  error: {
    color: 'var(--error)',
    backgroundColor: 'rgba(248, 113, 113, 0.15)',
  },
  success: {
    color: 'var(--success)',
    backgroundColor: 'rgba(74, 222, 128, 0.15)',
  },
  info: {
    color: 'var(--text-tertiary)',
    backgroundColor: 'var(--bg-tertiary)',
  },
};

export function getBadgeStyle(variant: BadgeVariant): CSSProperties {
  return { ...badgeBase, ...badgeVariants[variant] };
}

// =============================================================================
// Select Styles
// =============================================================================

export const selectStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.875rem',
  backgroundColor: 'var(--bg-tertiary)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-md)',
  padding: '0.5rem 0.75rem',
  cursor: 'pointer',
  transition: 'var(--transition-fast)',
  outline: 'none',
};

export const selectFocusStyle: CSSProperties = {
  borderColor: 'var(--accent)',
};

export const selectDisabledStyle: CSSProperties = {
  opacity: 0.5,
  cursor: 'not-allowed',
};

// =============================================================================
// Section Header Styles
// =============================================================================

export const sectionHeaderTitleStyle: CSSProperties = {
  fontSize: '1.5rem',
  fontWeight: 600,
  color: 'var(--text-primary)',
  marginBottom: '0.5rem',
};

export const sectionHeaderDescriptionStyle: CSSProperties = {
  fontSize: '0.875rem',
  color: 'var(--text-secondary)',
  marginBottom: '1.5rem',
  maxWidth: '60ch',
  lineHeight: 1.5,
};

// =============================================================================
// Navigation Styles
// =============================================================================

export const navSectionStyle: CSSProperties = {
  fontSize: '0.75rem',
  fontWeight: 500,
  color: 'var(--text-tertiary)',
  padding: '0.5rem 1rem',
  marginTop: '0.5rem',
};

export const navSectionFirstStyle: CSSProperties = {
  ...navSectionStyle,
  marginTop: 0,
};

export const navItemBase: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  padding: '0.5rem 1rem',
  fontSize: '0.875rem',
  color: 'var(--text-primary)',
  backgroundColor: 'transparent',
  border: 'none',
  borderLeft: '3px solid transparent',
  cursor: 'pointer',
  transition: 'var(--transition-fast)',
  width: '100%',
  textAlign: 'left',
};

export const navItemHover: CSSProperties = {
  backgroundColor: 'var(--bg-tertiary)',
};

export const navItemActive: CSSProperties = {
  backgroundColor: 'var(--accent-subtle)',
  borderLeftColor: 'var(--accent)',
};

export const navItemDisabled: CSSProperties = {
  opacity: 0.5,
  cursor: 'not-allowed',
};

export interface NavItemStyleOptions {
  active?: boolean;
  disabled?: boolean;
  isHovered?: boolean;
}

export function getNavItemStyle(options: NavItemStyleOptions): CSSProperties {
  const { active, disabled, isHovered } = options;
  let style: CSSProperties = { ...navItemBase };

  if (active) {
    style = { ...style, ...navItemActive };
  }

  if (isHovered && !disabled && !active) {
    style = { ...style, ...navItemHover };
  }

  if (disabled) {
    style = { ...style, ...navItemDisabled };
  }

  return style;
}

// =============================================================================
// Layout Helpers
// =============================================================================

export const pageContainerStyle: CSSProperties = {
  flex: 1,
  padding: '1.5rem',
  overflow: 'hidden',
  display: 'flex',
  flexDirection: 'column',
};

export const flexColumnStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
};

export const flexRowStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
};

export const gapSmStyle: CSSProperties = {
  gap: '0.5rem',
};

export const gapMdStyle: CSSProperties = {
  gap: '1rem',
};

export const gapLgStyle: CSSProperties = {
  gap: '1.5rem',
};
