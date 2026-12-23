import { Download } from 'lucide-react';
import { Modal } from '../ui/Modal';

export function DocumentPreview({ doc, previewUrl, loading, onDownload, onClose }) {
  if (!doc) return null;
  const isPdf = doc.mimeType === 'application/pdf';
  const isImage = doc.mimeType?.startsWith('image/');

  return (
    <Modal open={Boolean(doc)} onClose={onClose} title={`Preview: ${doc.title}`} size="lg">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>{doc.originalFilename} ({(doc.fileSize / 1024).toFixed(1)} KB)</span>
          <button
            type="button"
            onClick={() => onDownload(doc)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-700 px-3 py-1.5 font-semibold text-white hover:bg-navy-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        </div>

        {loading ? (
          <div className="flex h-80 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
            Loading secure preview…
          </div>
        ) : !previewUrl ? (
          <div className="flex h-48 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
            Preview unavailable for this file format. Please use Download.
          </div>
        ) : isPdf ? (
          <iframe
            src={previewUrl}
            title={doc.title}
            className="h-[65vh] w-full rounded-xl border border-slate-200"
          />
        ) : isImage ? (
          <div className="flex max-h-[65vh] justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3">
            <img src={previewUrl} alt={doc.title} className="max-h-[60vh] object-contain" />
          </div>
        ) : (
          <div className="flex h-48 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
            Unsupported preview format ({doc.mimeType}). Use Download instead.
          </div>
        )}
      </div>
    </Modal>
  );
}
