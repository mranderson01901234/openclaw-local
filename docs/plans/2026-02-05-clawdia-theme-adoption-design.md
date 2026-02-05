# Clawdia Theme Adoption + UI Cleanup Design

**Date:** 2026-02-05
**Status:** Ready for implementation

## Goal

Update the openclaw-local desktop UI to use the Clawdia theme (colors, typography, component styling) and reorganize navigation for clarity.

## Constraints

- Do NOT copy Clawdia's 50/50 layout
- Use ONLY Clawdia's theme tokens and generic component patterns
- Do NOT change any IPC payload shapes or agent API semantics
- No new dependencies unless already used in this repo or trivial to adopt from Clawdia
- Keep PRs small and reviewable

## Theme Source

All theme tokens are extracted from:
- `/home/dp/Desktop/clawdia/src/renderer/styles.css`

Key tokens already ported to `apps/desktop/src/theme.css`:
- Backgrounds: `--bg-primary`, `--bg-secondary`, `--bg-tertiary`, `--bg-elevated`
- Text: `--text-primary`, `--text-secondary`, `--text-tertiary`
- Accent: `--accent` (#0e7490), `--accent-hover` (#0891b2), `--accent-subtle`
- Status: `--error`, `--success`, `--warning`
- Borders, shadows, transitions, typography

---

## File Structure

```
apps/desktop/src/
├── styles/
│   └── theme.css         # CSS variables (moved from src/)
├── ui/
│   ├── index.ts          # Re-exports all primitives
│   ├── styles.ts         # Shared style objects & helpers
│   ├── Button.tsx
│   ├── Card.tsx
│   ├── Badge.tsx
│   ├── Select.tsx
│   ├── SectionHeader.tsx
│   ├── NavItem.tsx
│   └── NavSection.tsx
├── App.tsx               # Refactored to use primitives
├── routes.ts             # Restructured route definitions
└── renderer.tsx          # Entry point, imports theme.css
```

---

## Component Specifications

### Button

**Variants:** `primary`, `secondary`, `icon`

**Props:** `variant`, `disabled`, `onClick`, `children`, `style` (override)

| Variant | Background | Text | Hover |
|---------|------------|------|-------|
| primary | `--accent` (flat) | white | `--accent-hover` + slight lift |
| secondary | `--bg-tertiary` | `--text-primary` | `--bg-elevated` |
| icon | transparent | `--text-secondary` | subtle background |

### Card

**Variants:** `default`, `selectable`

**Props:** `selected`, `disabled`, `onClick`, `children`, `style`

- Selectable: accent border + `--accent-subtle` bg when selected
- Disabled: `aria-disabled="true"`, block onClick in handler, 50% opacity
- Keyboard: `role="button"`, `tabIndex={0}`, Enter/Space triggers

### Badge

**Variants:** `warning`, `error`, `success`, `info`

**Props:** `variant`, `children`

- Small pill shape
- Colors derived from existing tokens with rgba backgrounds
- Example: warning uses `--warning` with 15% opacity background

### Select

Thin wrapper around native `<select>`.

**Props:** `value`, `onChange`, `options`, `disabled`, `style`

- Background: `--bg-tertiary`
- Border: `--border`
- Focus ring: `--accent`

### SectionHeader

**Props:** `title`, `description?`

- Title: larger text, `--text-primary`
- Description: smaller, `--text-secondary`, max-width for readability

### NavItem

**Props:** `label`, `active`, `onClick`, `disabled?`

- Active: left accent border + subtle background + `aria-current="page"`
- Hover: subtle background change
- Keyboard accessible

### NavSection

**Props:** `label`

- Non-clickable header label
- Muted color, small font (match Clawdia, no uppercase)
- Margin above to separate groups

---

## Navigation Structure (PR2)

```
┌─────────────────────────┐
│  OpenClaw               │
├─────────────────────────┤
│  Setup                  │  ← NavSection
│    Security             │  ← NavItem
│    Provider             │  ← NavItem
│    Channel              │  ← NavItem
├─────────────────────────┤
│  Run                    │  ← NavSection
│    Status               │  ← NavItem
│    Execution Mode       │  ← NavItem
├─────────────────────────┤
│  Activity               │  ← NavSection
│    Warnings             │  ← NavItem
│    Logs                 │  ← NavItem
├─────────────────────────┤
│  Advanced               │  ← NavSection (Developer Mode only)
│    Diagnostics          │  ← NavItem
│    Updates              │  ← NavItem
└─────────────────────────┘
```

**Behavior:**
- Section headers are labels, not interactive
- Developer Mode toggle reveals Advanced section
- Placeholder items show "Coming soon" in content area

**Execution Mode disambiguation:**
> "Execution Mode controls warnings and enforcement behavior. It does not change filesystem access—Security does."

---

## Implementation Plan

### PR1: Theme + Primitives

**Commit A: Add theme layer + primitives**
1. Create `apps/desktop/src/styles/` directory
2. Move `theme.css` → `styles/theme.css`
3. Update `renderer.tsx` to import from new location
4. Create `apps/desktop/src/ui/styles.ts` with base styles + variant helpers
5. Create 7 primitives: Button, Card, Badge, Select, SectionHeader, NavItem, NavSection
6. Create `apps/desktop/src/ui/index.ts` re-exporting all

**Commit B: Refactor App.tsx**
1. Replace inline style objects with primitive components
2. Remove replaced inline styles
3. No route/navigation changes

**Smoke test:**
```bash
pnpm --filter openclaw-desktop build:renderer
pnpm --filter openclaw-desktop dev
```

### PR2: Navigation Cleanup

1. Update `routes.ts` with grouped structure (Setup, Run, Activity, Advanced)
2. Add sidebar layout with NavSection/NavItem components
3. Move existing render functions into new nav sections
4. Add disambiguation text to Execution Mode page
5. Wire Developer Mode toggle to show/hide Advanced section
6. Minimal content changes—reorganization only

**Smoke test:**
```bash
pnpm --filter openclaw-desktop build:renderer
pnpm --filter openclaw-desktop dev
```

---

## Decisions Log

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Styling approach | CSS variables + typed style objects | Matches existing pattern, no new deps, TypeScript safe |
| Primitives location | `apps/desktop/src/ui/` | Only consumer is desktop app; extract later if needed |
| Execution Mode location | Under "Run" section | It affects runtime behavior, not setup-time config |
| Nav UI | Simple grouped list | All items visible, one click away, minimal interaction cost |
| PR1 structure | Two internal commits | Easier review and rollback |
