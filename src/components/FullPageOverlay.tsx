import React, { useEffect } from 'react';
import { ArrowLeft, X } from 'lucide-react';

interface FullPageOverlayProps {
  /** Optional accessible label; defaults to title. */
  ariaLabel?: string;
  /** Short uppercase category label above the title. */
  eyebrow?: string;
  /** Main heading shown in the sticky top bar. */
  title: React.ReactNode;
  /** Optional subtitle below the title. */
  subtitle?: React.ReactNode;
  /** Right-aligned toolbar actions (Download, Open in Tab, etc.). */
  actions?: React.ReactNode;
  /** Label for the back button (default: "Back"). */
  backLabel?: string;
  /** Callback when the user clicks Back, Close, or presses Escape. */
  onClose: () => void;
  /** Optional max width of the centered body container (ignored when flush=true). */
  maxWidth?: string;
  /** When true, body spans edge-to-edge with no padding/scroll wrapper (e.g. PDF iframe). */
  flush?: boolean;
  /** Higher z-index when stacked above another full-page overlay (default 9000). */
  zIndex?: number;
  children: React.ReactNode;
}

/**
 * Centralized full-page view shell used across BudgetLens instead of cramped pop-up modals.
 * Provides a sticky header bar with Back/Close controls, Escape key handling, and body scroll lock.
 */
export const FullPageOverlay: React.FC<FullPageOverlayProps> = ({
  ariaLabel,
  eyebrow,
  title,
  subtitle,
  actions,
  backLabel = 'Back',
  onClose,
  maxWidth = '1280px',
  flush = false,
  zIndex = 9000,
  children,
}) => {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || (typeof title === 'string' ? title : 'Detail view')}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex,
        width: '100vw',
        height: '100dvh',
        backgroundColor: 'var(--bg-canvas)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Sticky full-page header */}
      <header
        style={{
          flexShrink: 0,
          backgroundColor: 'var(--card-bg)',
          borderBottom: '1px solid var(--border-subtle)',
          padding: '0.75rem 1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.9rem',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: 0, flex: '1 1 280px' }}>
          <button
            type="button"
            onClick={onClose}
            className="editorial-btn"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.78rem',
              fontWeight: 600,
              padding: '0.38rem 0.72rem',
              flexShrink: 0,
            }}
          >
            <ArrowLeft size={14} /> {backLabel}
          </button>

          <div style={{ minWidth: 0, flex: 1 }}>
            {eyebrow && (
              <div
                className="font-mono"
                style={{
                  fontSize: '0.64rem',
                  fontWeight: 700,
                  letterSpacing: '0.07em',
                  textTransform: 'uppercase',
                  color: 'var(--emerald-primary)',
                  marginBottom: '0.1rem',
                }}
              >
                {eyebrow}
              </div>
            )}
            <div
              className="font-editorial"
              style={{
                fontSize: '1.08rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {title}
            </div>
            {subtitle && (
              <div
                style={{
                  fontSize: '0.72rem',
                  color: 'var(--text-muted)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  marginTop: '0.08rem',
                }}
              >
                {subtitle}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0, flexWrap: 'wrap' }}>
          {actions}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close view"
            className="editorial-btn"
            style={{ padding: '0.38rem 0.5rem', display: 'inline-flex', alignItems: 'center' }}
          >
            <X size={15} />
          </button>
        </div>
      </header>

      {/* Body */}
      {flush ? (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {children}
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '1.5rem 1.25rem 2.5rem' }}>
          <div style={{ maxWidth, margin: '0 auto', width: '100%' }}>
            {children}
          </div>
        </div>
      )}
    </div>
  );
};
