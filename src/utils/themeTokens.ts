/**
 * Centralized semantic theme tokens for inline React styles in BudgetLens.
 *
 * Always import from here (or use CSS custom properties `var(--...)` from `src/index.css`)
 * instead of hardcoding light/dark hex colors in components.
 */

export const THEME_TOKENS = {
  surface: {
    canvas: 'var(--bg-canvas)',
    card: 'var(--card-bg)',
    subtle: 'var(--bg-secondary)',
    primary: 'var(--bg-primary)',
    topbar: 'var(--topbar-bg)',
  },
  border: {
    subtle: 'var(--border-subtle)',
    default: 'var(--border-color)',
    strong: 'var(--border-strong)',
    row: 'var(--border-row)',
    emerald: 'var(--emerald-border)',
    blue: 'var(--blue-border)',
    amber: 'var(--amber-border)',
    rose: 'var(--rose-border)',
    purple: 'var(--purple-border)',
  },
  text: {
    primary: 'var(--text-primary)',
    secondary: 'var(--text-secondary)',
    muted: 'var(--text-muted)',
    light: 'var(--text-light)',
    accent: 'var(--accent-primary)',
    emerald: 'var(--banner-green-text)',
    blue: 'var(--blue-text)',
    amber: 'var(--badge-medium-text)',
    rose: 'var(--badge-high-text)',
    purple: 'var(--purple-text)',
  },
  badge: {
    high: {
      backgroundColor: 'var(--badge-high-bg)',
      color: 'var(--badge-high-text)',
      border: '1px solid var(--rose-border)',
    },
    medium: {
      backgroundColor: 'var(--badge-medium-bg)',
      color: 'var(--badge-medium-text)',
      border: '1px solid var(--amber-border)',
    },
    low: {
      backgroundColor: 'var(--badge-low-bg)',
      color: 'var(--badge-low-text)',
      border: '1px solid var(--amber-border)',
    },
    info: {
      backgroundColor: 'var(--blue-bg)',
      color: 'var(--blue-text)',
      border: '1px solid var(--blue-border)',
    },
    success: {
      backgroundColor: 'var(--emerald-bg)',
      color: 'var(--banner-green-text)',
      border: '1px solid var(--emerald-border)',
    },
    neutral: {
      backgroundColor: 'var(--badge-neutral-bg)',
      color: 'var(--badge-neutral-text)',
      border: '1px solid var(--border-color)',
    },
  },
} as const;
