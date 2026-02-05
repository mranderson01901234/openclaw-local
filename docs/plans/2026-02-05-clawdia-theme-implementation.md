# Clawdia Theme Adoption Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Update openclaw-local desktop UI to use Clawdia theme tokens with reusable UI primitives, then reorganize navigation into Setup/Run/Activity/Advanced sections.

**Architecture:** Create a `ui/` folder with 7 typed React primitives (Button, Card, Badge, Select, SectionHeader, NavItem, NavSection) that reference CSS variables from `styles/theme.css`. Refactor App.tsx to use these primitives. Then restructure routes into grouped sidebar navigation.

**Tech Stack:** React 18, TypeScript, CSS Variables, esbuild

---

## PR1: Theme + Primitives

### Task 1: Move theme.css to styles directory

**Files:**
- Create: `apps/desktop/src/styles/theme.css` (move from `apps/desktop/src/theme.css`)
- Modify: `apps/desktop/src/App.tsx:3` (update import)
- Delete: `apps/desktop/src/theme.css`

**Step 1: Create styles directory and move theme.css**

```bash
mkdir -p apps/desktop/src/styles
mv apps/desktop/src/theme.css apps/desktop/src/styles/theme.css
```

**Step 2: Update import in App.tsx**

Change line 3 from:
```typescript
import './theme.css';
```
to:
```typescript
import './styles/theme.css';
```

**Step 3: Verify build works**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds with no errors.

**Step 4: Commit**

```bash
git add apps/desktop/src/styles/theme.css apps/desktop/src/App.tsx
git add -u  # stages the deletion
git commit -m "chore: move theme.css to styles directory"
```

---

### Task 2: Create ui/styles.ts with base styles and helpers

**Files:**
- Create: `apps/desktop/src/ui/styles.ts`

**Step 1: Create the styles module**

Create `apps/desktop/src/ui/styles.ts`:

```typescript
import { CSSProperties } from 'react';

/**
 * Base style tokens referencing CSS variables from styles/theme.css
 * Source: /home/dp/Desktop/clawdia/src/renderer/styles.css
 */

// ============================================================================
// Button Styles
// ============================================================================

const buttonBase: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.875rem',
  fontWeight: 500,
  borderRadius: 'var(--radius-md)',
  cursor: 'pointer',
  transition: 'var(--transition-fast)',
  border: 'none',
  outline: 'none',
};

const buttonPrimary: CSSProperties = {
  ...buttonBase,
  backgroundColor: 'var(--accent)',
  color: '#fff',
  padding: '0.5rem 1rem',
};

const buttonPrimaryHover: CSSProperties = {
  backgroundColor: 'var(--accent-hover)',
  transform: 'translateY(-1px)',
};

const buttonSecondary: CSSProperties = {
  ...buttonBase,
  backgroundColor: 'var(--bg-tertiary)',
  color: 'var(--text-primary)',
  border: '1px solid var(--border)',
  padding: '0.5rem 1rem',
};

const buttonSecondaryHover: CSSProperties = {
  backgroundColor: 'var(--bg-elevated)',
};

const buttonIcon: CSSProperties = {
  ...buttonBase,
  backgroundColor: 'transparent',
  color: 'var(--text-secondary)',
  padding: '0.25rem',
  width: '28px',
  height: '28px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const buttonIconHover: CSSProperties = {
  backgroundColor: 'var(--bg-tertiary)',
  color: 'var(--text-primary)',
};

const buttonDisabled: CSSProperties = {
  opacity: 0.4,
  cursor: 'not-allowed',
};

export type ButtonVariant = 'primary' | 'secondary' | 'icon';

export function getButtonStyle(
  variant: ButtonVariant,
  isHovered: boolean = false,
  isDisabled: boolean = false
): CSSProperties {
  let style: CSSProperties;

  switch (variant) {
    case 'primary':
      style = isHovered ? { ...buttonPrimary, ...buttonPrimaryHover } : buttonPrimary;
      break;
    case 'secondary':
      style = isHovered ? { ...buttonSecondary, ...buttonSecondaryHover } : buttonSecondary;
      break;
    case 'icon':
      style = isHovered ? { ...buttonIcon, ...buttonIconHover } : buttonIcon;
      break;
  }

  return isDisabled ? { ...style, ...buttonDisabled } : style;
}

// ============================================================================
// Card Styles
// ============================================================================

const cardBase: CSSProperties = {
  backgroundColor: 'var(--bg-secondary)',
  border: '2px solid var(--border)',
  borderRadius: 'var(--radius-lg)',
  padding: '1.25rem',
  transition: 'var(--transition-fast)',
  boxShadow: 'var(--shadow-sm)',
};

const cardSelected: CSSProperties = {
  backgroundColor: 'var(--accent-subtle)',
  borderColor: 'var(--accent)',
  boxShadow: 'var(--shadow-md)',
};

const cardSelectable: CSSProperties = {
  cursor: 'pointer',
};

const cardSelectableHover: CSSProperties = {
  borderColor: 'var(--border-hover)',
};

const cardDisabled: CSSProperties = {
  opacity: 0.5,
  cursor: 'not-allowed',
};

export function getCardStyle(
  options: {
    selectable?: boolean;
    selected?: boolean;
    disabled?: boolean;
    isHovered?: boolean;
  } = {}
): CSSProperties {
  const { selectable = false, selected = false, disabled = false, isHovered = false } = options;

  let style = { ...cardBase };

  if (selectable) {
    style = { ...style, ...cardSelectable };
    if (isHovered && !disabled && !selected) {
      style = { ...style, ...cardSelectableHover };
    }
  }

  if (selected) {
    style = { ...style, ...cardSelected };
  }

  if (disabled) {
    style = { ...style, ...cardDisabled };
  }

  return style;
}

// ============================================================================
// Badge Styles
// ============================================================================

const badgeBase: CSSProperties = {
  display: 'inline-block',
  fontSize: '0.75rem',
  fontWeight: 500,
  padding: '0.125rem 0.5rem',
  borderRadius: 'var(--radius-sm)',
};

export type BadgeVariant = 'warning' | 'error' | 'success' | 'info';

export function getBadgeStyle(variant: BadgeVariant): CSSProperties {
  const variantStyles: Record<BadgeVariant, CSSProperties> = {
    warning: {
      ...badgeBase,
      color: 'var(--warning)',
      backgroundColor: 'rgba(251, 191, 36, 0.15)',
    },
    error: {
      ...badgeBase,
      color: 'var(--error)',
      backgroundColor: 'rgba(248, 113, 113, 0.15)',
    },
    success: {
      ...badgeBase,
      color: 'var(--success)',
      backgroundColor: 'rgba(74, 222, 128, 0.15)',
    },
    info: {
      ...badgeBase,
      color: 'var(--text-tertiary)',
      backgroundColor: 'var(--bg-tertiary)',
    },
  };

  return variantStyles[variant];
}

// ============================================================================
// Select Styles
// ============================================================================

export const selectStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  fontSize: '0.875rem',
  color: 'var(--text-primary)',
  backgroundColor: 'var(--bg-tertiary)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-md)',
  padding: '0.5rem 0.75rem',
  outline: 'none',
  cursor: 'pointer',
  transition: 'var(--transition-fast)',
};

export const selectFocusStyle: CSSProperties = {
  borderColor: 'var(--accent)',
};

export const selectDisabledStyle: CSSProperties = {
  opacity: 0.5,
  cursor: 'not-allowed',
};

// ============================================================================
// Section Header Styles
// ============================================================================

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

// ============================================================================
// Navigation Styles
// ============================================================================

export const navSectionStyle: CSSProperties = {
  fontSize: '0.75rem',
  fontWeight: 500,
  color: 'var(--text-tertiary)',
  padding: '0.75rem 1rem 0.25rem',
  marginTop: '0.5rem',
};

export const navSectionFirstStyle: CSSProperties = {
  ...navSectionStyle,
  marginTop: 0,
};

const navItemBase: CSSProperties = {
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
  fontFamily: 'var(--font-sans)',
};

const navItemHover: CSSProperties = {
  backgroundColor: 'var(--bg-tertiary)',
};

const navItemActive: CSSProperties = {
  backgroundColor: 'var(--accent-subtle)',
  borderLeftColor: 'var(--accent)',
  color: 'var(--text-primary)',
};

const navItemDisabled: CSSProperties = {
  opacity: 0.5,
  cursor: 'not-allowed',
};

export function getNavItemStyle(
  options: {
    active?: boolean;
    disabled?: boolean;
    isHovered?: boolean;
  } = {}
): CSSProperties {
  const { active = false, disabled = false, isHovered = false } = options;

  let style = { ...navItemBase };

  if (active) {
    style = { ...style, ...navItemActive };
  } else if (isHovered && !disabled) {
    style = { ...style, ...navItemHover };
  }

  if (disabled) {
    style = { ...style, ...navItemDisabled };
  }

  return style;
}

// ============================================================================
// Layout Helpers
// ============================================================================

export const pageContainerStyle: CSSProperties = {
  fontFamily: 'var(--font-sans)',
  color: 'var(--text-primary)',
  backgroundColor: 'var(--bg-primary)',
  padding: '1.5rem',
  minHeight: '100%',
};

export const flexColumnStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
};

export const flexRowStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
};

export const gapSmStyle: CSSProperties = { gap: '0.5rem' };
export const gapMdStyle: CSSProperties = { gap: '1rem' };
export const gapLgStyle: CSSProperties = { gap: '1.5rem' };
```

**Step 2: Verify TypeScript compiles**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds.

**Step 3: Commit**

```bash
git add apps/desktop/src/ui/styles.ts
git commit -m "feat(ui): add styles.ts with base tokens and variant helpers"
```

---

### Task 3: Create Button component

**Files:**
- Create: `apps/desktop/src/ui/Button.tsx`

**Step 1: Create the Button component**

Create `apps/desktop/src/ui/Button.tsx`:

```typescript
import React, { useState, CSSProperties, ReactNode, ButtonHTMLAttributes } from 'react';
import { getButtonStyle, ButtonVariant } from './styles';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'style'> {
  variant?: ButtonVariant;
  children: ReactNode;
  style?: CSSProperties;
}

export function Button({
  variant = 'secondary',
  children,
  disabled = false,
  style,
  ...rest
}: ButtonProps) {
  const [isHovered, setIsHovered] = useState(false);

  const buttonStyle = {
    ...getButtonStyle(variant, isHovered, disabled),
    ...style,
  };

  return (
    <button
      type="button"
      style={buttonStyle}
      disabled={disabled}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      {...rest}
    >
      {children}
    </button>
  );
}
```

**Step 2: Verify build**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds.

**Step 3: Commit**

```bash
git add apps/desktop/src/ui/Button.tsx
git commit -m "feat(ui): add Button component with primary/secondary/icon variants"
```

---

### Task 4: Create Card component

**Files:**
- Create: `apps/desktop/src/ui/Card.tsx`

**Step 1: Create the Card component**

Create `apps/desktop/src/ui/Card.tsx`:

```typescript
import React, { useState, CSSProperties, ReactNode, KeyboardEvent } from 'react';
import { getCardStyle } from './styles';

export interface CardProps {
  children: ReactNode;
  selectable?: boolean;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
}

export function Card({
  children,
  selectable = false,
  selected = false,
  disabled = false,
  onClick,
  style,
}: CardProps) {
  const [isHovered, setIsHovered] = useState(false);

  const cardStyle = {
    ...getCardStyle({ selectable, selected, disabled, isHovered }),
    ...style,
  };

  const handleClick = () => {
    if (!disabled && onClick) {
      onClick();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.key === 'Enter' || e.key === ' ') && !disabled && onClick) {
      e.preventDefault();
      onClick();
    }
  };

  if (selectable) {
    return (
      <div
        style={cardStyle}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-pressed={selected}
        aria-disabled={disabled}
      >
        {children}
      </div>
    );
  }

  return <div style={cardStyle}>{children}</div>;
}
```

**Step 2: Verify build**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds.

**Step 3: Commit**

```bash
git add apps/desktop/src/ui/Card.tsx
git commit -m "feat(ui): add Card component with selectable/disabled states"
```

---

### Task 5: Create Badge component

**Files:**
- Create: `apps/desktop/src/ui/Badge.tsx`

**Step 1: Create the Badge component**

Create `apps/desktop/src/ui/Badge.tsx`:

```typescript
import React, { CSSProperties, ReactNode } from 'react';
import { getBadgeStyle, BadgeVariant } from './styles';

export interface BadgeProps {
  variant: BadgeVariant;
  children: ReactNode;
  style?: CSSProperties;
}

export function Badge({ variant, children, style }: BadgeProps) {
  const badgeStyle = {
    ...getBadgeStyle(variant),
    ...style,
  };

  return <span style={badgeStyle}>{children}</span>;
}
```

**Step 2: Verify build**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds.

**Step 3: Commit**

```bash
git add apps/desktop/src/ui/Badge.tsx
git commit -m "feat(ui): add Badge component with warning/error/success/info variants"
```

---

### Task 6: Create Select component

**Files:**
- Create: `apps/desktop/src/ui/Select.tsx`

**Step 1: Create the Select component**

Create `apps/desktop/src/ui/Select.tsx`:

```typescript
import React, { useState, CSSProperties, SelectHTMLAttributes } from 'react';
import { selectStyle, selectFocusStyle, selectDisabledStyle } from './styles';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'style'> {
  options: SelectOption[];
  style?: CSSProperties;
}

export function Select({
  options,
  disabled = false,
  style,
  ...rest
}: SelectProps) {
  const [isFocused, setIsFocused] = useState(false);

  const computedStyle: CSSProperties = {
    ...selectStyle,
    ...(isFocused ? selectFocusStyle : {}),
    ...(disabled ? selectDisabledStyle : {}),
    ...style,
  };

  return (
    <select
      style={computedStyle}
      disabled={disabled}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      {...rest}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
```

**Step 2: Verify build**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds.

**Step 3: Commit**

```bash
git add apps/desktop/src/ui/Select.tsx
git commit -m "feat(ui): add Select component wrapping native select with theme styling"
```

---

### Task 7: Create SectionHeader component

**Files:**
- Create: `apps/desktop/src/ui/SectionHeader.tsx`

**Step 1: Create the SectionHeader component**

Create `apps/desktop/src/ui/SectionHeader.tsx`:

```typescript
import React, { CSSProperties } from 'react';
import { sectionHeaderTitleStyle, sectionHeaderDescriptionStyle } from './styles';

export interface SectionHeaderProps {
  title: string;
  description?: string;
  style?: CSSProperties;
}

export function SectionHeader({ title, description, style }: SectionHeaderProps) {
  return (
    <div style={style}>
      <h2 style={sectionHeaderTitleStyle}>{title}</h2>
      {description && <p style={sectionHeaderDescriptionStyle}>{description}</p>}
    </div>
  );
}
```

**Step 2: Verify build**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds.

**Step 3: Commit**

```bash
git add apps/desktop/src/ui/SectionHeader.tsx
git commit -m "feat(ui): add SectionHeader component with title and optional description"
```

---

### Task 8: Create NavItem component

**Files:**
- Create: `apps/desktop/src/ui/NavItem.tsx`

**Step 1: Create the NavItem component**

Create `apps/desktop/src/ui/NavItem.tsx`:

```typescript
import React, { useState, CSSProperties, ReactNode } from 'react';
import { getNavItemStyle } from './styles';

export interface NavItemProps {
  label: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
}

export function NavItem({
  label,
  active = false,
  disabled = false,
  onClick,
  style,
}: NavItemProps) {
  const [isHovered, setIsHovered] = useState(false);

  const navStyle = {
    ...getNavItemStyle({ active, disabled, isHovered }),
    ...style,
  };

  const handleClick = () => {
    if (!disabled && onClick) {
      onClick();
    }
  };

  return (
    <button
      type="button"
      style={navStyle}
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      disabled={disabled}
      aria-current={active ? 'page' : undefined}
    >
      {label}
    </button>
  );
}
```

**Step 2: Verify build**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds.

**Step 3: Commit**

```bash
git add apps/desktop/src/ui/NavItem.tsx
git commit -m "feat(ui): add NavItem component with active/disabled states and aria-current"
```

---

### Task 9: Create NavSection component

**Files:**
- Create: `apps/desktop/src/ui/NavSection.tsx`

**Step 1: Create the NavSection component**

Create `apps/desktop/src/ui/NavSection.tsx`:

```typescript
import React, { CSSProperties } from 'react';
import { navSectionStyle, navSectionFirstStyle } from './styles';

export interface NavSectionProps {
  label: string;
  isFirst?: boolean;
  style?: CSSProperties;
}

export function NavSection({ label, isFirst = false, style }: NavSectionProps) {
  const baseStyle = isFirst ? navSectionFirstStyle : navSectionStyle;

  return (
    <div style={{ ...baseStyle, ...style }} role="presentation">
      {label}
    </div>
  );
}
```

**Step 2: Verify build**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds.

**Step 3: Commit**

```bash
git add apps/desktop/src/ui/NavSection.tsx
git commit -m "feat(ui): add NavSection component for sidebar group labels"
```

---

### Task 10: Create ui/index.ts barrel export

**Files:**
- Create: `apps/desktop/src/ui/index.ts`

**Step 1: Create the barrel export**

Create `apps/desktop/src/ui/index.ts`:

```typescript
// UI Primitives
// Theme source: /home/dp/Desktop/clawdia/src/renderer/styles.css

export { Button } from './Button';
export type { ButtonProps } from './Button';

export { Card } from './Card';
export type { CardProps } from './Card';

export { Badge } from './Badge';
export type { BadgeProps } from './Badge';

export { Select } from './Select';
export type { SelectProps, SelectOption } from './Select';

export { SectionHeader } from './SectionHeader';
export type { SectionHeaderProps } from './SectionHeader';

export { NavItem } from './NavItem';
export type { NavItemProps } from './NavItem';

export { NavSection } from './NavSection';
export type { NavSectionProps } from './NavSection';

// Style utilities (for custom compositions)
export {
  pageContainerStyle,
  flexColumnStyle,
  flexRowStyle,
  gapSmStyle,
  gapMdStyle,
  gapLgStyle,
} from './styles';

export type { ButtonVariant, BadgeVariant } from './styles';
```

**Step 2: Verify build**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds.

**Step 3: Commit (Commit A complete)**

```bash
git add apps/desktop/src/ui/index.ts
git commit -m "feat(ui): add barrel export for all primitives

Commit A complete: theme layer + primitives ready for App.tsx refactor"
```

---

### Task 11: Refactor App.tsx to use UI primitives

**Files:**
- Modify: `apps/desktop/src/App.tsx`

**Step 1: Add imports and refactor renderSecurity()**

At the top of App.tsx, add the import after line 2:

```typescript
import { Button, Card, Badge, Select, SectionHeader, pageContainerStyle, flexColumnStyle, gapMdStyle } from './ui';
```

**Step 2: Refactor renderSecurity() to use primitives**

Replace the entire `renderSecurity` function (lines 530-715) with:

```typescript
  const renderSecurity = () => {
    const cardsContainerStyle: React.CSSProperties = {
      ...flexColumnStyle,
      ...gapMdStyle,
      maxWidth: '600px',
    };

    const cardTitleStyle: React.CSSProperties = {
      fontSize: '1.125rem',
      fontWeight: 600,
      color: 'var(--text-primary)',
      marginBottom: '0.5rem',
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem',
    };

    const cardDescStyle: React.CSSProperties = {
      fontSize: '0.875rem',
      color: 'var(--text-secondary)',
      lineHeight: 1.5,
      margin: 0,
    };

    const selectedIndicatorStyle: React.CSSProperties = {
      width: '8px',
      height: '8px',
      borderRadius: '50%',
      backgroundColor: 'var(--accent)',
    };

    const restartBannerStyle: React.CSSProperties = {
      marginTop: '1.5rem',
      padding: '1rem',
      backgroundColor: 'rgba(251, 191, 36, 0.1)',
      border: '1px solid var(--warning)',
      borderRadius: 'var(--radius-md)',
      maxWidth: '600px',
    };

    const restartBannerTextStyle: React.CSSProperties = {
      color: 'var(--warning)',
      fontSize: '0.875rem',
      marginBottom: '0.75rem',
    };

    return (
      <section style={pageContainerStyle}>
        <SectionHeader
          title="Security Mode"
          description="Choose how OpenClaw handles file system and automation access."
        />

        <div style={cardsContainerStyle}>
          {SECURITY_MODE_OPTIONS.map((option) => {
            const isSelected = securityModeChoice === option.id;
            const isDisabled = option.disabled ?? false;

            return (
              <Card
                key={option.id}
                selectable
                selected={isSelected}
                disabled={isDisabled}
                onClick={() => handleSecurityModeSelect(option.id)}
              >
                <div style={cardTitleStyle}>
                  {isSelected && <span style={selectedIndicatorStyle} />}
                  {option.title}
                </div>
                <p style={cardDescStyle}>{option.description}</p>
                {option.warning && !isDisabled && (
                  <Badge variant="warning" style={{ marginTop: '0.5rem' }}>
                    {option.warning}
                  </Badge>
                )}
                {isDisabled && option.disabledReason && (
                  <Badge variant="info" style={{ marginTop: '0.75rem' }}>
                    {option.disabledReason}
                  </Badge>
                )}
              </Card>
            );
          })}
        </div>

        {securityModeUpdating && (
          <p style={{ color: 'var(--text-secondary)', marginTop: '1rem' }}>Saving...</p>
        )}

        {securityModeError && (
          <p style={{ color: 'var(--error)', fontSize: '0.875rem', marginTop: '1rem' }}>
            {securityModeError}
          </p>
        )}

        {securityRestartRequired && (
          <div style={restartBannerStyle}>
            <p style={restartBannerTextStyle}>
              Restart required for the new security mode to take effect.
            </p>
            <Button
              variant="primary"
              onClick={handleSecurityRestart}
              disabled={securityRestartRunning}
            >
              {securityRestartRunning ? 'Restarting...' : 'Restart runtime'}
            </Button>
            {securityRestartMessage && (
              <p style={{ color: 'var(--text-secondary)', marginTop: '0.75rem' }}>
                {securityRestartMessage}
              </p>
            )}
          </div>
        )}
      </section>
    );
  };
```

**Step 3: Refactor renderExecutionMode() to use Select and Button**

Replace the `renderExecutionMode` function (lines 450-480) with:

```typescript
  const renderExecutionMode = () => {
    const executionModeOptions = [
      { value: 'raw', label: 'RAW (Unrestricted)' },
      { value: 'guided', label: 'GUIDED (Warnings only)' },
      { value: 'guarded', label: 'GUARDED (Pending enforcement)' },
    ];

    return (
      <section style={pageContainerStyle}>
        <SectionHeader
          title="Execution Mode"
          description="The agent retains the selected mode until you restart the runtime."
        />
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem', maxWidth: '60ch' }}>
          Execution Mode controls warnings and enforcement behavior. It does not change filesystem access—Security does.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            Mode:
            <Select
              value={modeChoice}
              onChange={handleModeSelect as React.ChangeEventHandler<HTMLSelectElement>}
              options={executionModeOptions}
              disabled={modeUpdating}
            />
          </label>
          {modeUpdating && <span style={{ color: 'var(--text-secondary)' }}>Updating...</span>}
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '1rem', maxWidth: '60ch' }}>
          Switching to RAW explicitly disables any guardrails. Guided mode shows warnings, but runtime
          behavior remains unchanged.
        </p>
        {modeError && <p style={{ color: 'var(--error)', marginTop: '1rem' }}>{modeError}</p>}
        {restartRequired && (
          <div style={{ marginTop: '1rem' }}>
            <p style={{ marginBottom: '0.5rem' }}>Restart required for the new execution mode to apply.</p>
            <Button variant="primary" onClick={handleRestart} disabled={restartRunning}>
              {restartRunning ? 'Restarting…' : 'Restart runtime'}
            </Button>
            {restartMessage && <p style={{ marginTop: '0.5rem' }}>{restartMessage}</p>}
          </div>
        )}
      </section>
    );
  };
```

**Step 4: Refactor renderSettings() to use Button**

Replace the `renderSettings` function (lines 507-523) with:

```typescript
  const renderSettings = () => (
    <section style={pageContainerStyle}>
      <SectionHeader title="Settings" />
      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={developerMode}
          onChange={(event) => setDeveloperMode(event.target.checked)}
        />
        Enable Developer Mode (reveals diagnostics)
      </label>
      <p style={{ color: 'var(--text-secondary)', maxWidth: '42ch', marginTop: '0.75rem', fontSize: '0.875rem' }}>
        Diagnostics is gray-box functionality. Keep Developer Mode off for standard workflows and
        only enable it when you need parity reports or container insights.
      </p>
    </section>
  );
```

**Step 5: Refactor renderDiagnostics() to use Button and SectionHeader**

Replace the `renderDiagnostics` function (lines 344-448) with:

```typescript
  const renderDiagnostics = () => {
    if (!developerMode) {
      return (
        <section style={pageContainerStyle}>
          <p>Enable Developer Mode to access diagnostics and parity information.</p>
        </section>
      );
    }
    return (
      <section style={pageContainerStyle}>
        <SectionHeader title="Diagnostics" />
        {diagnostics.loading && <p>Loading diagnostics payload...</p>}
        {diagnostics.error && <p style={{ color: 'var(--error)' }}>{diagnostics.error}</p>}
        {diagnostics.dockerInfo && (
          <div style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>Runtime status</h3>
            <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
              <li>Docker detected: {diagnostics.dockerInfo.dockerDetected ? 'Yes' : 'No'}</li>
              <li>Docker running: {diagnostics.dockerInfo.dockerRunning ? 'Yes' : 'No'}</li>
              <li>WSL2 backend: {diagnostics.dockerInfo.wsl2Backend ? 'Yes' : 'No'}</li>
              <li>Container running: {diagnostics.dockerInfo.containerRunning ? 'Yes' : 'No'}</li>
            </ul>
          </div>
        )}
        {diagnostics.snapshot ? (
          <div style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>Container inspection</h3>
            <p style={{ margin: '0.25rem 0' }}>Image: {diagnostics.snapshot.image.tag}</p>
            <p style={{ margin: '0.25rem 0' }}>Digest: {diagnostics.snapshot.image.digest}</p>
            <p style={{ margin: '0.25rem 0' }}>Container ID: {diagnostics.snapshot.containerId}</p>
            <div style={{ marginTop: '0.75rem' }}>
              <strong>Exposed ports</strong>
              <ul style={{ margin: '0.25rem 0', paddingLeft: '1.25rem' }}>
                {diagnostics.snapshot.ports.map((port) => (
                  <li key={`${port.hostIp}-${port.hostPort}-${port.containerPort}`}>
                    {port.hostIp}:{port.hostPort} → {port.containerPort}/{port.protocol}
                  </li>
                ))}
              </ul>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <strong>Mounted volumes</strong>
              <ul style={{ margin: '0.25rem 0', paddingLeft: '1.25rem' }}>
                {diagnostics.snapshot.mounts.map((mount) => (
                  <li key={`${mount.source}-${mount.destination}`}>
                    {mount.source} ↔ {mount.destination} ({mount.readOnly ? 'read-only' : 'rw'})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <p>No running container snapshot available.</p>
        )}
        {diagnostics.parityReport ? (
          <div style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>Parity report</h3>
            <div
              style={{
                fontWeight: 'bold',
                marginBottom: '0.5rem',
                color: diagnostics.parityReport.pass ? 'var(--success)' : 'var(--error)',
              }}
            >
              {diagnostics.parityReport.pass ? 'PASS' : 'FAIL'}
            </div>
            <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
              {diagnostics.parityReport.diffs.map((diff, index) => (
                <li key={`${diff.type}-${index}`}>
                  <strong>{diff.type.toUpperCase()}:</strong> {diff.message}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p>Parity report unavailable.</p>
        )}
        <div style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>Manual test checklist</h3>
          <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
            {checklist.map((item) => (
              <li key={item.id}>
                <label style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => toggleChecklist(item.id)}
                  />{' '}
                  {item.label}
                </label>
              </li>
            ))}
          </ul>
          <Button variant="secondary" onClick={exportDiagnostics} style={{ marginTop: '0.75rem' }}>
            Export checklist + parity report
          </Button>
        </div>
        <div>
          <h3 style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>Manual validations (not automated)</h3>
          <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
            <li>Verifying behavioral equivalence of agent output</li>
            <li>Validating "feels identical" startup behavior compared to upstream</li>
            <li>Checking upstream undocumented defaults or runtime secrets</li>
            <li>Verifying messaging platform behavior end-to-end</li>
          </ul>
        </div>
      </section>
    );
  };
```

**Step 6: Refactor renderActivity() to use SectionHeader and Badge**

Replace the `renderActivity` function (lines 482-505) with:

```typescript
  const renderActivity = () => (
    <section style={pageContainerStyle}>
      <SectionHeader title="Activity" />
      {warningsStamp && (
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
          Last refreshed: {warningsStamp}
        </p>
      )}
      {warningsLoading && <p>Loading guided warnings…</p>}
      {warningsError && <p style={{ color: 'var(--error)' }}>{warningsError}</p>}
      {!warningsLoading && warnings.length === 0 && <p>No guided warnings recorded yet.</p>}
      <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
        {warnings.map((warning) => (
          <li key={`${warning.event}-${warning.timestamp}`} style={{ marginBottom: '0.75rem' }}>
            <Badge
              variant={warning.severity === 'warning' ? 'warning' : warning.severity === 'debug' ? 'info' : 'info'}
              style={{ marginRight: '0.5rem' }}
            >
              {warning.severity.toUpperCase()}
            </Badge>
            {warning.message}
            <br />
            <span style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem' }}>
              {warning.event} • {new Date(warning.timestamp).toLocaleString()}
            </span>
          </li>
        ))}
      </ul>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '1rem', maxWidth: '60ch' }}>
        Guided mode warnings do not block runtime behavior—they simply highlight events so you can
        observe what the agent is doing.
      </p>
    </section>
  );
```

**Step 7: Verify build and run smoke test**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds with no errors.

```bash
# Start the dev server to visually verify
pnpm --filter openclaw-desktop dev
```

Expected: App launches, Security page shows styled cards, buttons work.

**Step 8: Commit (Commit B complete)**

```bash
git add apps/desktop/src/App.tsx
git commit -m "refactor(App): use UI primitives for Security, ExecutionMode, Settings, Activity, Diagnostics

Commit B complete: App.tsx now uses Button, Card, Badge, Select, SectionHeader primitives"
```

---

### Task 12: Create PR1

**Step 1: Verify all changes**

```bash
git log --oneline -10
```

Expected: Shows all commits from Tasks 1-11.

**Step 2: Push and create PR**

```bash
git push -u origin main
```

Note: If working on a feature branch, adjust accordingly:
```bash
git checkout -b feat/clawdia-theme-primitives
git push -u origin feat/clawdia-theme-primitives
gh pr create --title "feat: Add Clawdia theme primitives and refactor App.tsx" --body "$(cat <<'EOF'
## Summary
- Move theme.css to styles/ directory
- Add 7 UI primitives: Button, Card, Badge, Select, SectionHeader, NavItem, NavSection
- Refactor App.tsx to use primitives (Security, ExecutionMode, Settings, Activity, Diagnostics pages)

## Test plan
- [ ] `pnpm --filter openclaw-desktop build:renderer` succeeds
- [ ] `pnpm --filter openclaw-desktop dev` launches app
- [ ] Security page shows styled selection cards
- [ ] Execution Mode dropdown styled correctly
- [ ] Buttons show hover states
- [ ] All existing functionality preserved

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

## PR2: Navigation Cleanup

### Task 13: Update routes.ts with grouped structure

**Files:**
- Modify: `apps/desktop/src/routes.ts`

**Step 1: Replace routes.ts with grouped structure**

Replace entire contents of `apps/desktop/src/routes.ts`:

```typescript
export type RouteSection = 'setup' | 'run' | 'activity' | 'advanced';

export interface Route {
  id: string;
  label: string;
  section: RouteSection;
  path?: string;
  devOnly?: boolean;
  placeholder?: boolean;
}

export const routes: Route[] = [
  // Setup section
  { id: 'security', label: 'Security', section: 'setup', path: '/security' },
  { id: 'providers', label: 'Provider', section: 'setup', path: '/providers', placeholder: true },
  { id: 'channels', label: 'Channel', section: 'setup', path: '/channels', placeholder: true },

  // Run section
  { id: 'status', label: 'Status', section: 'run', path: '/status', placeholder: true },
  { id: 'execution-mode', label: 'Execution Mode', section: 'run', path: '/execution-mode' },

  // Activity section
  { id: 'activity', label: 'Warnings', section: 'activity', path: '/activity' },
  { id: 'logs', label: 'Logs', section: 'activity', path: '/logs', placeholder: true },

  // Advanced section (dev only)
  { id: 'diagnostics', label: 'Diagnostics', section: 'advanced', path: '/diagnostics', devOnly: true },
  { id: 'updates', label: 'Updates', section: 'advanced', path: '/updates', devOnly: true, placeholder: true },
];

export const sections: { id: RouteSection; label: string }[] = [
  { id: 'setup', label: 'Setup' },
  { id: 'run', label: 'Run' },
  { id: 'activity', label: 'Activity' },
  { id: 'advanced', label: 'Advanced' },
];

export function getRoutesBySection(section: RouteSection, includeDevOnly: boolean = false): Route[] {
  return routes.filter(
    (route) => route.section === section && (includeDevOnly || !route.devOnly)
  );
}
```

**Step 2: Verify build**

```bash
pnpm --filter openclaw-desktop build:renderer
```

Expected: Build succeeds.

**Step 3: Commit**

```bash
git add apps/desktop/src/routes.ts
git commit -m "refactor(routes): reorganize into Setup/Run/Activity/Advanced sections"
```

---

### Task 14: Refactor App.tsx with sidebar navigation

**Files:**
- Modify: `apps/desktop/src/App.tsx`

**Step 1: Update imports**

Replace the routes import at line 2:

```typescript
import { routes, sections, getRoutesBySection, Route, RouteSection } from './routes';
```

Update the ui import to include NavItem and NavSection:

```typescript
import { Button, Card, Badge, Select, SectionHeader, NavItem, NavSection, pageContainerStyle, flexColumnStyle, gapMdStyle } from './ui';
```

**Step 2: Add sidebar styles after the component state declarations (after line 159)**

Add these style definitions inside the App component, after the state declarations:

```typescript
  // Layout styles for sidebar navigation
  const appLayoutStyle: React.CSSProperties = {
    display: 'flex',
    minHeight: '100vh',
    backgroundColor: 'var(--bg-primary)',
    fontFamily: 'var(--font-sans)',
  };

  const sidebarStyle: React.CSSProperties = {
    width: '200px',
    backgroundColor: 'var(--bg-secondary)',
    borderRight: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
  };

  const sidebarHeaderStyle: React.CSSProperties = {
    padding: '1rem',
    borderBottom: '1px solid var(--border)',
  };

  const sidebarNavStyle: React.CSSProperties = {
    flex: 1,
    overflowY: 'auto',
    padding: '0.5rem 0',
  };

  const mainContentStyle: React.CSSProperties = {
    flex: 1,
    overflowY: 'auto',
  };

  const headerBannerStyle: React.CSSProperties = {
    padding: '0.75rem 1.5rem',
    backgroundColor: mode === 'raw' ? 'rgba(248, 113, 113, 0.1)' : 'rgba(14, 116, 144, 0.1)',
    borderBottom: `1px solid ${mode === 'raw' ? 'var(--error)' : 'var(--accent)'}`,
  };
```

**Step 3: Replace the return statement (starting around line 720)**

Replace everything from `const navRoutes = ...` through the end of the return statement with:

```typescript
  const banner = getModeBanner(mode);

  const renderSidebar = () => (
    <aside style={sidebarStyle}>
      <div style={sidebarHeaderStyle}>
        <h1 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
          OpenClaw
        </h1>
      </div>
      <nav style={sidebarNavStyle}>
        {sections.map((section, sectionIndex) => {
          // Hide advanced section if not in developer mode
          if (section.id === 'advanced' && !developerMode) {
            return null;
          }

          const sectionRoutes = getRoutesBySection(section.id, developerMode);
          if (sectionRoutes.length === 0) return null;

          return (
            <div key={section.id}>
              <NavSection label={section.label} isFirst={sectionIndex === 0} />
              {sectionRoutes.map((route) => (
                <NavItem
                  key={route.id}
                  label={route.label}
                  active={activeRoute === route.id}
                  onClick={() => setActiveRoute(route.id)}
                />
              ))}
            </div>
          );
        })}
      </nav>
      <div style={{ padding: '0.75rem 1rem', borderTop: '1px solid var(--border)' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={developerMode}
            onChange={(event) => setDeveloperMode(event.target.checked)}
          />
          Developer Mode
        </label>
      </div>
    </aside>
  );

  const renderPlaceholder = (title: string) => (
    <section style={pageContainerStyle}>
      <SectionHeader title={title} description="Coming soon." />
    </section>
  );

  const renderMainContent = () => {
    // Find current route
    const currentRoute = routes.find((r) => r.id === activeRoute);

    // Handle placeholder routes
    if (currentRoute?.placeholder) {
      return renderPlaceholder(currentRoute.label);
    }

    switch (activeRoute) {
      case 'security':
        return renderSecurity();
      case 'execution-mode':
        return renderExecutionMode();
      case 'activity':
        return renderActivity();
      case 'diagnostics':
        return renderDiagnostics();
      default:
        return renderPlaceholder('Page Not Found');
    }
  };

  return (
    <div style={appLayoutStyle}>
      {renderSidebar()}
      <div style={mainContentStyle}>
        <header style={headerBannerStyle}>
          <strong style={{ color: mode === 'raw' ? 'var(--error)' : 'var(--accent)', fontSize: '0.875rem' }}>
            {banner.title}
          </strong>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', margin: '0.25rem 0 0' }}>
            {banner.description}
          </p>
        </header>
        <main>{renderMainContent()}</main>
      </div>
    </div>
  );
```

**Step 4: Remove the old renderSettings function**

Delete the `renderSettings` function entirely (it's now integrated into the sidebar).

**Step 5: Clean up unused route references**

Remove the old placeholder sections from the return statement that are no longer used:
- `activeRoute === 'status'` case
- `activeRoute === 'openclaw'` case
- `activeRoute === 'providers'` case
- `activeRoute === 'channels'` case
- `activeRoute === 'logs'` case
- `activeRoute === 'updates'` case
- `activeRoute === 'settings'` case

These are now handled by the `renderPlaceholder` function.

**Step 6: Update default activeRoute**

Change the initial state for activeRoute from `routes[0].id` to `'security'`:

```typescript
const [activeRoute, setActiveRoute] = useState('security');
```

**Step 7: Verify build and smoke test**

```bash
pnpm --filter openclaw-desktop build:renderer
pnpm --filter openclaw-desktop dev
```

Expected:
- App shows sidebar with grouped sections (Setup, Run, Activity)
- Developer Mode toggle at bottom of sidebar
- When enabled, Advanced section appears
- Clicking nav items switches content
- Active item shows accent border

**Step 8: Commit**

```bash
git add apps/desktop/src/App.tsx
git commit -m "refactor(App): implement sidebar navigation with grouped sections

- Sidebar with Setup/Run/Activity/Advanced sections
- Developer Mode toggle reveals Advanced section
- Execution Mode includes disambiguation text
- Placeholder pages for unimplemented routes"
```

---

### Task 15: Create PR2

**Step 1: Push and create PR**

```bash
git push origin main
```

Or if on feature branch:
```bash
git checkout -b feat/navigation-cleanup
git push -u origin feat/navigation-cleanup
gh pr create --title "feat: Reorganize navigation into grouped sidebar" --body "$(cat <<'EOF'
## Summary
- Restructure routes into Setup/Run/Activity/Advanced sections
- Add sidebar navigation with NavSection/NavItem components
- Move Developer Mode toggle to sidebar footer
- Add disambiguation text to Execution Mode page
- Placeholder pages for unimplemented routes

## Navigation Structure
- **Setup:** Security, Provider, Channel
- **Run:** Status, Execution Mode
- **Activity:** Warnings, Logs
- **Advanced:** Diagnostics, Updates (Developer Mode only)

## Test plan
- [ ] `pnpm --filter openclaw-desktop build:renderer` succeeds
- [ ] `pnpm --filter openclaw-desktop dev` launches app
- [ ] Sidebar shows grouped navigation
- [ ] Active route highlighted with accent border
- [ ] Developer Mode toggle shows/hides Advanced section
- [ ] All existing functionality preserved

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

## Smoke Test Commands

Run these after each PR to verify:

```bash
# Build check
pnpm --filter openclaw-desktop build:renderer

# Dev server (visual verification)
pnpm --filter openclaw-desktop dev

# Full monorepo dev (both desktop + agent)
pnpm dev
```

---

## Verification Checklist

### PR1 (Theme + Primitives)
- [ ] theme.css moved to styles/theme.css
- [ ] Import updated in App.tsx
- [ ] All 7 primitives created and exported
- [ ] Security page uses Card, Badge, Button, SectionHeader
- [ ] Execution Mode uses Select, Button, SectionHeader
- [ ] Settings uses checkbox (unchanged pattern)
- [ ] Activity uses Badge, SectionHeader
- [ ] Diagnostics uses Button, SectionHeader
- [ ] Build succeeds
- [ ] Visual appearance matches Clawdia theme

### PR2 (Navigation)
- [ ] routes.ts has section groupings
- [ ] Sidebar renders with sections
- [ ] NavSection shows muted labels
- [ ] NavItem shows active state with accent border
- [ ] Developer Mode toggle in sidebar footer
- [ ] Advanced section hidden by default
- [ ] Placeholder pages show "Coming soon"
- [ ] Execution Mode has disambiguation text
- [ ] Build succeeds
- [ ] Navigation works correctly
