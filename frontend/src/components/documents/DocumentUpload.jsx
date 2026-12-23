import { FileUp, UploadCloud } from 'lucide-react';
import { useState } from 'react';
import { Card } from '../ui/Card';

const CATEGORIES = [
  'EXPENSE_INVOICE',
  'MAINTENANCE_RECEIPT',
  'PAYMENT_PROOF',
  'VENDOR_QUOTATION',
  'FINANCIAL_STATEMENT',
  'BUDGET_DOCUMENT',
  'SOCIETY_DOCUMENT',
  'OTHER',
];

const LINK_TYPES = [
  { value: 'NONE', label: 'No Linked Record' },
  { value: 'MAINTENANCE_PAYMENT', label: 'Maintenance Payment ID' },
  { value: 'EXPENSE', label: 'Recorded Expense ID' },
  { value: 'EXPENSE_REQUEST', label: 'Expense Request ID' },
  { value: 'BUDGET', label: 'Budget ID' },
];

const VISIBILITY_OPTIONS = [
  { value: 'PRIVATE_FINANCE', label: 'Finance & Committee' },
  { value: 'COMMITTEE', label: 'Committee Oversight' },
  { value: 'RESIDENT_OWN', label: 'Resident Own Receipt' },
  { value: 'PUBLIC_SOCIETY', label: 'Public Society Document' },
];

export function DocumentUpload({ onUpload, uploading, progress }) {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('EXPENSE_INVOICE');
  const [visibility, setVisibility] = useState('PRIVATE_FINANCE');
  const [linkedEntityType, setLinkedEntityType] = useState('NONE');
  const [linkedEntityId, setLinkedEntityId] = useState('');
  const [localError, setLocalError] = useState('');

  function handleSelectedFile(selected) {
    setLocalError('');
    if (!selected) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowed.includes(selected.type)) {
      setLocalError('Only PDF, JPG/JPEG, and PNG files are permitted.');
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setLocalError('File exceeds 5 MB limit.');
      return;
    }
    setFile(selected);
    if (!title.trim()) {
      setTitle(selected.name.replace(/\.[^.]+$/, '').slice(0, 120));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError('');
    if (!file) {
      setLocalError('Please select or drop a PDF/image file.');
      return;
    }
    if (!title.trim()) {
      setLocalError('Document title is required.');
      return;
    }
    if (linkedEntityType !== 'NONE' && (!linkedEntityId || Number(linkedEntityId) <= 0)) {
      setLocalError('Enter a valid positive linked record ID.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title.trim());
    if (description.trim()) formData.append('description', description.trim());
    formData.append('category', category);
    formData.append('visibility', visibility);
    formData.append('linkedEntityType', linkedEntityType);
    if (linkedEntityType !== 'NONE') formData.append('linkedEntityId', String(Number(linkedEntityId)));

    const ok = await onUpload(formData);
    if (ok) {
      setFile(null);
      setTitle('');
      setDescription('');
      setLinkedEntityType('NONE');
      setLinkedEntityId('');
    }
  }

  return (
    <Card title="Upload Financial Document" subtitle="PDF, JPG/JPEG, or PNG up to 5 MB (private authenticated storage)">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleSelectedFile(e.dataTransfer.files?.[0]);
          }}
          className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            dragActive ? 'border-navy-600 bg-navy-50/60' : 'border-slate-300 bg-slate-50/60'
          }`}
        >
          <UploadCloud className="mx-auto h-7 w-7 text-navy-600" />
          <p className="mt-2 text-xs font-medium text-slate-700">
            {file ? `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)` : 'Drag & drop PDF, JPG, or PNG here'}
          </p>
          <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <FileUp className="h-3.5 w-3.5" />
            Choose File
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => handleSelectedFile(e.target.files?.[0])}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={150}
              placeholder="e.g., April 2026 Lift AMC Invoice"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Visibility</label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
            >
              {VISIBILITY_OPTIONS.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              placeholder="Optional remarks or reference details"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Link Financial Record</label>
            <select
              value={linkedEntityType}
              onChange={(e) => setLinkedEntityType(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
            >
              {LINK_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {linkedEntityType !== 'NONE' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Linked Record ID *</label>
              <input
                type="number"
                min="1"
                value={linkedEntityId}
                onChange={(e) => setLinkedEntityId(e.target.value)}
                placeholder="Enter ID"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
              />
            </div>
          )}
        </div>

        {uploading && (
          <div className="space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-navy-700 transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-[11px] text-slate-600">Uploading… {progress}%</p>
          </div>
        )}

        {localError && <p className="text-xs font-medium text-rose-600">{localError}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-700 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50 cursor-pointer"
          >
            <FileUp className="h-4 w-4" />
            {uploading ? 'Uploading…' : 'Upload Document'}
          </button>
        </div>
      </form>
    </Card>
  );
}
