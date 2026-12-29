export type PreviewDocumentFormat = 'pdf' | 'docx';

export interface DocumentPreviewRequest {
  filename: string;
  format: PreviewDocumentFormat;
  bytes: Uint8Array;
  mime: string;
  downloadNow: () => void;
}

type PreviewListener = (req: DocumentPreviewRequest) => void;

const listeners = new Set<PreviewListener>();

/** Subscribe to preview requests (mounted once at app root). */
export function subscribeDocumentPreview(listener: PreviewListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Returns true if at least one preview modal listener is mounted and received
 * the request; returns false in headless/test environments so direct logic
 * can gracefully continue without hanging.
 */
export function publishDocumentPreview(req: DocumentPreviewRequest): boolean {
  if (listeners.size === 0) return false;
  listeners.forEach((fn) => fn(req));
  return true;
}
