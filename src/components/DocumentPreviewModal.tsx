import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, X } from 'lucide-react';
import {
  subscribeDocumentPreview,
  type DocumentPreviewRequest,
} from '../utils/documentPreviewBus';

function formatBytes(n: number): string {
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

export const DocumentPreviewModal: React.FC = () => {
  const [active, setActive] = useState<DocumentPreviewRequest | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    return subscribeDocumentPreview((req) => {
      setActive(req);
    });
  }, []);

  useEffect(() => {
    if (!active) {
      setBlobUrl(null);
      return;
    }
    const copy = new Uint8Array(active.bytes.byteLength);
    copy.set(active.bytes);
    const url = URL.createObjectURL(new Blob([copy], { type: active.mime }));
    setBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActive(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active]);

  if (!active) return null;

  const isPdf = active.format === 'pdf';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${active.filename}`}
      onClick={() => setActive(null)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: 'rgba(9, 16, 23, 0.72)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: isPdf ? 'min(1120px, 96vw)' : 'min(480px, 94vw)',
          height: isPdf ? 'min(88vh, 860px)' : 'auto',
          backgroundColor: 'var(--card-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.45)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header toolbar */}
        <div
          style={{
            padding: '0.75rem 1rem',
            borderBottom: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: '1 1 220px' }}>
            <FileText size={16} color="#059669" style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={active.filename}
              >
                {active.filename}
              </div>
              <div className="font-mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                {active.format.toUpperCase()} · {formatBytes(active.bytes.byteLength)} · Preview before downloading
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
            {isPdf && blobUrl && (
              <a
                href={blobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-btn"
                style={{ fontSize: '0.74rem', padding: '0.34rem 0.65rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem', textDecoration: 'none' }}
              >
                <ExternalLink size={12} /> Open in Tab
              </a>
            )}
            <button
              type="button"
              onClick={() => active.downloadNow()}
              className="editorial-btn-primary"
              style={{ fontSize: '0.74rem', padding: '0.34rem 0.72rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
            >
              <Download size={13} /> Download {active.format.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => setActive(null)}
              aria-label="Close document preview"
              className="editorial-btn"
              style={{ padding: '0.34rem 0.45rem', display: 'inline-flex', alignItems: 'center' }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        {isPdf ? (
          <div style={{ flex: 1, backgroundColor: '#334155', minHeight: '420px', position: 'relative' }}>
            {blobUrl ? (
              <iframe
                title={active.filename}
                src={blobUrl}
                style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
              />
            ) : (
              <div style={{ padding: '2rem', color: '#e2e8f0', textAlign: 'center', fontSize: '0.84rem' }}>
                Preparing PDF preview...
              </div>
            )}
          </div>
        ) : (
          <div style={{ padding: '1.35rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Your Word document is ready.
            </div>
            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Web browsers cannot preview <strong>.docx</strong> files inline. Click{' '}
              <strong>Download DOCX</strong> above to save it to your device, or choose the{' '}
              <strong>PDF</strong> export to inspect it right here in your browser first.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
