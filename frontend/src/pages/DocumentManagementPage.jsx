import { Archive, ChevronLeft, ChevronRight, Download, Eye, FileText, Info, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PageContainer } from '../components/common/PageContainer';
import { Toast } from '../components/common/Toast';
import { DocumentDetails } from '../components/documents/DocumentDetails';
import { DocumentFilters } from '../components/documents/DocumentFilters';
import { DocumentPreview } from '../components/documents/DocumentPreview';
import { DocumentUpload } from '../components/documents/DocumentUpload';
import { Card } from '../components/ui/Card';
import { useAuth } from '../hooks/useAuth';
import {
  archiveDocument,
  deleteDocument,
  fetchDocumentBlob,
  fetchDocumentDetails,
  fetchDocuments,
  uploadDocument,
} from '../services/documentService';
import { formatShortDate } from '../utils/financialYear';
import { ROLES } from '../utils/roles';

function createInitialFilters() {
  return { search: '', category: '', status: 'ACTIVE', startDate: '', endDate: '' };
}

export function DocumentManagementPage() {
  const { role } = useAuth();
  const isAdmin = role === ROLES.ADMIN;
  const canUpload = role === ROLES.ADMIN || role === ROLES.TREASURER;

  const [filters, setFilters] = useState(createInitialFilters);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [documents, setDocuments] = useState([]);
  const [summary, setSummary] = useState({ totalDocuments: 0, totalInvoices: 0, maintenanceReceipts: 0 });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [toast, setToast] = useState(null);

  const [previewDoc, setPreviewDoc] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);

  const loadDocuments = useCallback(async (activeFilters, activePage) => {
    setLoading(true);
    setError('');
    try {
      const params = { page: activePage, limit: 10 };
      if (activeFilters.search.trim()) params.search = activeFilters.search.trim();
      if (activeFilters.category) params.category = activeFilters.category;
      if (activeFilters.status) params.status = activeFilters.status;
      if (activeFilters.startDate) params.startDate = activeFilters.startDate;
      if (activeFilters.endDate) params.endDate = activeFilters.endDate;

      const res = await fetchDocuments(params);
      setDocuments(res?.data?.documents || []);
      setSummary(res?.data?.summary || { totalDocuments: 0, totalInvoices: 0, maintenanceReceipts: 0 });
      setPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err?.message || 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadDocuments(filters, page);
    });
    return () => {
      active = false;
    };
  }, [filters, page, loadDocuments]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function handleUpload(formData) {
    setUploading(true);
    setProgress(0);
    try {
      await uploadDocument(formData, (evt) => {
        if (evt.total) setProgress(Math.round((evt.loaded * 100) / evt.total));
      });
      setToast({ type: 'success', message: 'Document uploaded and stored securely.' });
      setPage(1);
      await loadDocuments(filters, 1);
      return true;
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Upload failed.' });
      return false;
    } finally {
      setUploading(false);
    }
  }

  async function handlePreview(doc) {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
    }
    setPreviewDoc(doc);
    setPreviewLoading(true);
    try {
      const blob = await fetchDocumentBlob(doc.id, 'preview');
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Preview failed.' });
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleDownload(doc) {
    try {
      const blob = await fetchDocumentBlob(doc.id, 'download');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.originalFilename || 'document';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Download failed.' });
    }
  }

  async function handleViewDetails(doc) {
    try {
      const res = await fetchDocumentDetails(doc.id);
      setDetailData(res?.data || null);
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Failed to load document details.' });
    }
  }

  async function handleArchive(doc) {
    try {
      await archiveDocument(doc.id);
      setToast({ type: 'success', message: `Archived "${doc.title}".` });
      loadDocuments(filters, page);
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Archive failed.' });
    }
  }

  async function handleDelete(doc) {
    try {
      await deleteDocument(doc.id);
      setToast({ type: 'success', message: `Deleted "${doc.title}".` });
      loadDocuments(filters, page);
    } catch (err) {
      setToast({ type: 'error', message: err?.message || 'Delete failed.' });
    }
  }

  return (
    <PageContainer
      title="Documents & Invoices"
      description="Secure private storage, authenticated preview, and financial record linking"
    >
      {toast && <Toast type={toast.type} message={toast.message} onClose={() => setToast(null)} />}

      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">Accessible Documents</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">{summary.totalDocuments || 0}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">Expense Invoices</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">{summary.totalInvoices || 0}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-semibold uppercase text-slate-500">Maintenance Receipts</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">{summary.maintenanceReceipts || 0}</p>
          </Card>
        </div>

        {canUpload && (
          <DocumentUpload onUpload={handleUpload} uploading={uploading} progress={progress} />
        )}

        <DocumentFilters
          filters={filters}
          isAdmin={isAdmin}
          onChange={(field, val) => {
            setFilters((prev) => ({ ...prev, [field]: val }));
            setPage(1);
          }}
          onReset={() => {
            setFilters(createInitialFilters());
            setPage(1);
          }}
        />

        <Card title="Document Library">
          {loading ? (
            <LoadingSpinner label="Loading documents…" />
          ) : error ? (
            <ErrorMessage message={error} onRetry={() => loadDocuments(filters, page)} />
          ) : documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No documents found"
              description="Upload invoices, receipts, or society documents, or adjust your filters."
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                      <th className="py-2.5 pr-4">Title</th>
                      <th className="py-2.5 pr-4">Category</th>
                      <th className="py-2.5 pr-4">Linked Record</th>
                      <th className="py-2.5 pr-4">Uploaded By</th>
                      <th className="py-2.5 pr-4">Date & Size</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {documents.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-slate-900">{doc.title}</p>
                          <p className="text-xs text-slate-500">{doc.originalFilename}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs font-medium text-slate-700">
                          {doc.category.replaceAll('_', ' ')}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">
                          {doc.linkedEntityType === 'NONE'
                            ? '—'
                            : `${doc.linkedEntityType} #${doc.linkedEntityId}`}
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">{doc.uploaderName}</td>
                        <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                          {formatShortDate(doc.createdAt)} • {(doc.fileSize / 1024).toFixed(1)} KB
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handlePreview(doc)}
                              title="Preview"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownload(doc)}
                              title="Download"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleViewDetails(doc)}
                              title="Details"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <Info className="h-3.5 w-3.5" />
                            </button>
                            {canUpload && doc.status === 'ACTIVE' && (
                              <button
                                type="button"
                                onClick={() => handleArchive(doc)}
                                title="Archive"
                                className="rounded-lg border border-slate-200 p-1.5 text-amber-700 hover:bg-amber-50 cursor-pointer"
                              >
                                <Archive className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDelete(doc)}
                                title="Delete"
                                className="rounded-lg border border-slate-200 p-1.5 text-rose-700 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
                <span>
                  Page {pagination.page} of {Math.max(1, pagination.totalPages)} ({pagination.total} documents)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </Card>
      </div>

      <DocumentPreview
        doc={previewDoc}
        previewUrl={previewUrl}
        loading={previewLoading}
        onDownload={handleDownload}
        onClose={() => {
          if (previewUrl) URL.revokeObjectURL(previewUrl);
          setPreviewUrl('');
          setPreviewDoc(null);
        }}
      />

      <DocumentDetails detail={detailData} onClose={() => setDetailData(null)} />
    </PageContainer>
  );
}
