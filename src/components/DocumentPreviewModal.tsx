import React, { useEffect, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import {
  subscribeDocumentPreview,
  type DocumentPreviewRequest,
} from '../utils/documentPreviewBus';
import { FullPageOverlay } from './FullPageOverlay';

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

  if (!active) return null;

  const isPdf = active.format === 'pdf';

  return (
    <FullPageOverlay
      ariaLabel={`Preview ${active.filename}`}
      eyebrow="Document Viewer · Preview Before Download"
      title={active.filename}
      subtitle={`${active.format.toUpperCase()} · ${formatBytes(active.bytes.byteLength)}`}
      onClose={() => setActive(null)}
      flush={isPdf}
      maxWidth="720px"
      zIndex={9999}
      actions={
        <>
          {isPdf && blobUrl && (
            <a
              href={blobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="editorial-btn"
              style={{
                fontSize: '0.75rem',
                padding: '0.36rem 0.68rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.3rem',
                textDecoration: 'none',
              }}
            >
              <ExternalLink size={12} /> Open in Tab
            </a>
          )}
          <button
            type="button"
            onClick={() => active.downloadNow()}
            className="editorial-btn-primary"
            style={{
              fontSize: '0.75rem',
              padding: '0.36rem 0.78rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
            }}
          >
            <Download size={13} /> Download {active.format.toUpperCase()}
          </button>
        </>
      }
    >
      {isPdf ? (
        <div style={{ flex: 1, backgroundColor: '#1e293b', position: 'relative' }}>
          {blobUrl ? (
            <iframe
              title={active.filename}
              src={blobUrl}
              style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
            />
          ) : (
            <div style={{ padding: '2rem', color: '#e2e8f0', textAlign: 'center', fontSize: '0.88rem' }}>
              Preparing PDF preview...
            </div>
          )}
        </div>
      ) : (
        <div
          className="dossier-card"
          style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}
        >
          <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Your Word document is ready to save.
          </div>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            Web browsers cannot preview <strong>.docx</strong> files inline. Click{' '}
            <strong>Download DOCX</strong> above to save it to your device, or choose the{' '}
            <strong>PDF</strong> export to inspect the full report directly in this page viewer.
          </p>
        </div>
      )}
    </FullPageOverlay>
  );
};
