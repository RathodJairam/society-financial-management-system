import { Modal } from '../ui/Modal';

export function DocumentDetails({ detail, onClose }) {
  const doc = detail?.document;
  const activity = detail?.activity || [];
  if (!doc) return null;

  return (
    <Modal open={Boolean(doc)} onClose={onClose} title={`Document Details: ${doc.title}`} size="md">
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div>
            <span className="text-slate-500">Category</span>
            <p className="mt-0.5 font-semibold text-slate-900">{doc.category.replaceAll('_', ' ')}</p>
          </div>
          <div>
            <span className="text-slate-500">Visibility</span>
            <p className="mt-0.5 font-semibold text-slate-900">{doc.visibility}</p>
          </div>
          <div>
            <span className="text-slate-500">Original File</span>
            <p className="mt-0.5 font-medium text-slate-800 break-all">{doc.originalFilename}</p>
          </div>
          <div>
            <span className="text-slate-500">Uploaded By</span>
            <p className="mt-0.5 font-medium text-slate-800">{doc.uploaderName || `User #${doc.uploadedBy}`}</p>
          </div>
          <div>
            <span className="text-slate-500">Linked Record</span>
            <p className="mt-0.5 font-medium text-slate-800">
              {doc.linkedEntityType === 'NONE' ? 'None' : `${doc.linkedEntityType} #${doc.linkedEntityId}`}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Status</span>
            <p className="mt-0.5 font-semibold text-slate-900">{doc.status}</p>
          </div>
        </div>

        {doc.description && (
          <div>
            <span className="font-semibold text-slate-700">Description</span>
            <p className="mt-1 text-slate-600">{doc.description}</p>
          </div>
        )}

        {activity.length > 0 && (
          <div>
            <h3 className="mb-2 font-semibold text-slate-900">Document Activity Audit</h3>
            <div className="max-h-48 space-y-1.5 overflow-y-auto">
              {activity.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-white px-3 py-2"
                >
                  <span className="font-medium text-slate-800">
                    {a.action} • {a.actorName}
                  </span>
                  <span className="text-slate-500">
                    {new Date(a.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
