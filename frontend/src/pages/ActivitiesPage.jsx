import {
  Activity,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit2,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PageContainer } from '../components/common/PageContainer';
import { Toast } from '../components/common/Toast';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../hooks/useAuth';
import {
  approveActivityRequest,
  createActivityRequest,
  fetchActivities,
  fetchActivityById,
  rejectActivityRequest,
  updateActivityRequest,
  updateActivityStatusRequest,
} from '../services/activityService';
import {
  formatShortDate,
  getCurrentFinancialYear,
  getFinancialYearOptions,
} from '../utils/financialYear';
import { formatCurrency } from '../utils/formatters';
import { ROLES } from '../utils/roles';

const LIFECYCLE_STATUSES = ['PLANNED', 'ONGOING', 'COMPLETED', 'CANCELLED'];
const APPROVAL_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];

const APPROVAL_BADGE = {
  PENDING: 'bg-amber-50 text-amber-700',
  APPROVED: 'bg-emerald-50 text-emerald-700',
  REJECTED: 'bg-rose-50 text-rose-700',
};

const LIFECYCLE_BADGE = {
  PLANNED: 'bg-slate-100 text-slate-700',
  ONGOING: 'bg-sky-50 text-sky-700',
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  CANCELLED: 'bg-rose-50 text-rose-700',
};

const EMPTY_FORM = {
  title: '',
  description: '',
  activityDate: new Date().toISOString().slice(0, 10),
  isCostRelated: false,
  estimatedCost: '0',
};

export function ActivitiesPage() {
  const { user, role } = useAuth();
  const canManage = role === ROLES.ADMIN || role === ROLES.TREASURER;
  const canApprove = role === ROLES.ADMIN || role === ROLES.COMMITTEE_MEMBER;

  const fyOptions = useMemo(() => getFinancialYearOptions(6), []);
  const [selectedFy, setSelectedFy] = useState(() => getCurrentFinancialYear());
  const [notice, setNotice] = useState(null);

  // List & filters
  const [activities, setActivities] = useState([]);
  const [allForStats, setAllForStats] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [costFilter, setCostFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // View Details Modal
  const [viewActivity, setViewActivity] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);

  // Approve / Reject
  const [approveTarget, setApproveTarget] = useState(null);
  const [approveSaving, setApproveSaving] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectRemarks, setRejectRemarks] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejectSaving, setRejectSaving] = useState(false);

  // Status update Modal
  const [statusTarget, setStatusTarget] = useState(null);
  const [nextStatus, setNextStatus] = useState('PLANNED');
  const [statusError, setStatusError] = useState('');
  const [statusSaving, setStatusSaving] = useState(false);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 10 };
      if (selectedFy !== 'ALL') params.financialYear = selectedFy;
      if (approvalFilter) params.approvalStatus = approvalFilter;
      if (statusFilter) params.status = statusFilter;
      if (costFilter !== '') params.isCostRelated = costFilter;
      const res = await fetchActivities(params);
      setActivities(res?.data?.activities || []);
      setPagination(res?.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err?.message || 'Unable to load activities.');
    } finally {
      setLoading(false);
    }
  }, [page, selectedFy, approvalFilter, statusFilter, costFilter]);

  const loadStats = useCallback(async () => {
    try {
      const params = { page: 1, limit: 100 };
      if (selectedFy !== 'ALL') params.financialYear = selectedFy;
      const res = await fetchActivities(params);
      setAllForStats(res?.data?.activities || []);
    } catch {
      setAllForStats([]);
    }
  }, [selectedFy]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadActivities();
    });
    return () => {
      active = false;
    };
  }, [loadActivities]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadStats();
    });
    return () => {
      active = false;
    };
  }, [loadStats]);

  function refreshAll() {
    loadActivities();
    loadStats();
  }

  const stats = useMemo(() => {
    const total = allForStats.length;
    const pending = allForStats.filter((a) => a.approvalStatus === 'PENDING').length;
    const approved = allForStats.filter((a) => a.approvalStatus === 'APPROVED').length;
    const rejected = allForStats.filter((a) => a.approvalStatus === 'REJECTED').length;
    const completed = allForStats.filter((a) => a.status === 'COMPLETED').length;
    const totalEstimatedCost = allForStats
      .filter((a) => a.isCostRelated && a.approvalStatus !== 'REJECTED')
      .reduce((sum, a) => sum + Number(a.estimatedCost || 0), 0);
    return { total, pending, approved, rejected, completed, totalEstimatedCost };
  }, [allForStats]);

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activities;
    return activities.filter(
      (a) =>
        a.title?.toLowerCase().includes(q) ||
        a.description?.toLowerCase().includes(q) ||
        a.createdByName?.toLowerCase().includes(q)
    );
  }, [activities, search]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(activity) {
    setEditing(activity);
    setForm({
      title: activity.title || '',
      description: activity.description || '',
      activityDate: activity.activityDate ? String(activity.activityDate).slice(0, 10) : '',
      isCostRelated: Boolean(activity.isCostRelated),
      estimatedCost: String(activity.estimatedCost ?? 0),
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim() || !form.activityDate) {
      setFormError('Activity title and date are required.');
      return;
    }
    const cost = form.isCostRelated ? Number(form.estimatedCost) : 0;
    if (form.isCostRelated && (Number.isNaN(cost) || cost <= 0)) {
      setFormError('Estimated cost must be greater than 0 for cost-related activities.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      activityDate: form.activityDate,
      isCostRelated: form.isCostRelated,
      estimatedCost: cost,
    };

    setSaving(true);
    try {
      if (editing) {
        await updateActivityRequest(editing.id, payload);
        setNotice({ type: 'success', message: 'Activity updated successfully.' });
      } else {
        await createActivityRequest(payload);
        setNotice({ type: 'success', message: 'Activity created (approval status: PENDING).' });
      }
      setModalOpen(false);
      refreshAll();
    } catch (err) {
      setFormError(err?.message || 'Failed to save activity.');
    } finally {
      setSaving(false);
    }
  }

  async function handleViewDetails(id) {
    setViewLoading(true);
    setViewActivity({});
    try {
      const res = await fetchActivityById(id);
      setViewActivity(res?.data?.activity || null);
    } catch (err) {
      setViewActivity(null);
      setNotice({ type: 'error', message: err?.message || 'Unable to load activity details.' });
    } finally {
      setViewLoading(false);
    }
  }

  async function handleConfirmApprove() {
    if (!approveTarget) return;
    setApproveSaving(true);
    try {
      await approveActivityRequest(approveTarget.id, 'Approved via portal');
      setApproveTarget(null);
      setNotice({ type: 'success', message: 'Activity approved successfully.' });
      refreshAll();
    } catch (err) {
      setApproveTarget(null);
      setNotice({ type: 'error', message: err?.message || 'Failed to approve activity.' });
    } finally {
      setApproveSaving(false);
    }
  }

  async function handleRejectSubmit(e) {
    e.preventDefault();
    if (!rejectTarget) return;
    setRejectError('');
    if (!rejectRemarks.trim()) {
      setRejectError('A rejection reason is required.');
      return;
    }
    setRejectSaving(true);
    try {
      await rejectActivityRequest(rejectTarget.id, rejectRemarks.trim());
      setRejectTarget(null);
      setRejectRemarks('');
      setNotice({ type: 'success', message: 'Activity rejected.' });
      refreshAll();
    } catch (err) {
      setRejectError(err?.message || 'Failed to reject activity.');
    } finally {
      setRejectSaving(false);
    }
  }

  function openStatusModal(activity) {
    setStatusTarget(activity);
    setNextStatus(activity.status);
    setStatusError('');
  }

  async function handleStatusSubmit(e) {
    e.preventDefault();
    if (!statusTarget) return;
    setStatusError('');
    setStatusSaving(true);
    try {
      await updateActivityStatusRequest(statusTarget.id, nextStatus);
      setStatusTarget(null);
      setNotice({ type: 'success', message: `Activity status updated to ${nextStatus}.` });
      refreshAll();
    } catch (err) {
      setStatusError(err?.message || 'Failed to update activity status.');
    } finally {
      setStatusSaving(false);
    }
  }

  const fyLabel = selectedFy === 'ALL' ? 'All Financial Years' : `FY ${selectedFy}`;

  return (
    <PageContainer
      title="Activity Management"
      description={`Society events, cost estimates, and Maker-Checker approvals — ${fyLabel}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              aria-label="Filter by financial year"
              value={selectedFy}
              onChange={(e) => {
                setSelectedFy(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-medium text-slate-700"
            >
              {fyOptions.map((fy) => (
                <option key={fy} value={fy}>
                  FY {fy}
                </option>
              ))}
              <option value="ALL">All Financial Years</option>
            </select>
          </div>
          <button
            type="button"
            onClick={refreshAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="w-4 h-4" />
              <span>New Activity</span>
            </button>
          )}
        </div>
      }
    >
      <Toast notice={notice} onDismiss={() => setNotice(null)} />

      {/* Activity Dashboard KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
        <Card>
          <p className="text-xs font-medium text-slate-500">Total Activities</p>
          <p className="text-xl font-bold text-slate-900 mt-1">{stats.total}</p>
        </Card>
        <Card>
          <div className="flex items-center gap-1.5 text-amber-700">
            <Clock className="w-3.5 h-3.5" />
            <p className="text-xs font-medium">Pending</p>
          </div>
          <p className="text-xl font-bold text-amber-700 mt-1">{stats.pending}</p>
        </Card>
        <Card>
          <div className="flex items-center gap-1.5 text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <p className="text-xs font-medium">Approved</p>
          </div>
          <p className="text-xl font-bold text-emerald-700 mt-1">{stats.approved}</p>
        </Card>
        <Card>
          <div className="flex items-center gap-1.5 text-rose-700">
            <XCircle className="w-3.5 h-3.5" />
            <p className="text-xs font-medium">Rejected</p>
          </div>
          <p className="text-xl font-bold text-rose-700 mt-1">{stats.rejected}</p>
        </Card>
        <Card>
          <div className="flex items-center gap-1.5 text-sky-700">
            <Activity className="w-3.5 h-3.5" />
            <p className="text-xs font-medium">Completed</p>
          </div>
          <p className="text-xl font-bold text-sky-700 mt-1">{stats.completed}</p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">Estimated Cost</p>
          <p className="text-lg font-bold text-navy-900 mt-1">
            {formatCurrency(stats.totalEstimatedCost)}
          </p>
        </Card>
      </div>

      <Card>
        {error && (
          <ErrorMessage title="Failed to load activities" message={error} onRetry={loadActivities} />
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, description, or creator..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-navy-700"
            />
          </div>
          <select
            aria-label="Filter by approval status"
            value={approvalFilter}
            onChange={(e) => {
              setApprovalFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="">All Approvals</option>
            {APPROVAL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by lifecycle status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="">All Statuses</option>
            {LIFECYCLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by cost classification"
            value={costFilter}
            onChange={(e) => {
              setCostFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="">All Types</option>
            <option value="true">Cost-Related</option>
            <option value="false">Non-Cost</option>
          </select>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading activities..." />
        ) : filteredActivities.length === 0 ? (
          <EmptyState
            title="No activities found"
            description="Adjust filters or create a new society activity."
          />
        ) : (
          <>
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="min-w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pr-4">Activity</th>
                    <th className="py-3 pr-4">Date / FY</th>
                    <th className="py-3 pr-4">Type</th>
                    <th className="py-3 pr-4 text-right">Est. Cost</th>
                    <th className="py-3 pr-4">Approval</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredActivities.map((a) => {
                    const isCreator = a.createdBy === user?.id;
                    return (
                      <tr key={a.id} className="hover:bg-slate-50/80">
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">{a.title}</p>
                          <p className="text-[11px] text-slate-500">By {a.createdByName}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs whitespace-nowrap">
                          <p className="text-slate-800">{formatShortDate(a.activityDate)}</p>
                          <p className="text-slate-500">{a.financialYear}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              a.isCostRelated
                                ? 'bg-navy-100 text-navy-900'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {a.isCostRelated ? 'Cost-Related' : 'Non-Cost'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 text-right text-xs font-semibold text-slate-900 whitespace-nowrap">
                          {a.isCostRelated ? formatCurrency(a.estimatedCost) : '—'}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              APPROVAL_BADGE[a.approvalStatus] || 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {a.approvalStatus}
                          </span>
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              LIFECYCLE_BADGE[a.status] || 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {a.status}
                          </span>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleViewDetails(a.id)}
                              title="View Details"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {canManage && a.approvalStatus === 'PENDING' && (
                              <button
                                type="button"
                                onClick={() => openEdit(a)}
                                title="Edit Pending Activity"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-navy-800"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            )}
                            {canApprove && a.approvalStatus === 'PENDING' && !isCreator && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setApproveTarget(a)}
                                  title="Approve Activity"
                                  className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectTarget(a);
                                    setRejectRemarks('');
                                    setRejectError('');
                                  }}
                                  title="Reject Activity"
                                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => openStatusModal(a)}
                                title="Update Lifecycle Status"
                                className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                              >
                                Status
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} • Total {pagination.total}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-50"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </Card>

      {/* Create / Edit Activity Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Pending Activity' : 'Create Society Activity'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && <ErrorMessage title="Validation Error" message={formError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Activity Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows="2"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Planned Date *
              </label>
              <input
                type="date"
                value={form.activityDate}
                onChange={(e) => setForm({ ...form, activityDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Estimated Cost (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={!form.isCostRelated}
                value={form.isCostRelated ? form.estimatedCost : '0'}
                onChange={(e) => setForm({ ...form, estimatedCost: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={form.isCostRelated}
              onChange={(e) =>
                setForm({
                  ...form,
                  isCostRelated: e.target.checked,
                  estimatedCost: e.target.checked ? form.estimatedCost : '0',
                })
              }
            />
            <span>This activity involves society expenses (cost-related)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editing ? 'Update Activity' : 'Create Activity'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Approve Confirm */}
      <ConfirmDialog
        isOpen={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        onConfirm={handleConfirmApprove}
        loading={approveSaving}
        confirmVariant="primary"
        confirmLabel="Approve Activity"
        title="Approve Activity"
        message={
          approveTarget
            ? `Approve "${approveTarget.title}" planned for ${formatShortDate(approveTarget.activityDate)}?`
            : ''
        }
      />

      {/* Reject Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Activity"
        size="sm"
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4">
          {rejectError && <ErrorMessage title="Rejection Error" message={rejectError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Rejection Reason *
            </label>
            <textarea
              rows="3"
              value={rejectRemarks}
              onChange={(e) => setRejectRemarks(e.target.value)}
              placeholder="Explain why this activity is rejected..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setRejectTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={rejectSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {rejectSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Reject Activity</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Lifecycle Status Modal */}
      <Modal
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        title="Update Activity Status"
        subtitle={statusTarget ? statusTarget.title : ''}
        size="sm"
      >
        <form onSubmit={handleStatusSubmit} className="space-y-4">
          {statusError && <ErrorMessage title="Status Update Error" message={statusError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Status</label>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {LIFECYCLE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Note: Only APPROVED activities can be marked as ONGOING or COMPLETED.
            </p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setStatusTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={statusSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {statusSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Status</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Activity Details Modal */}
      <Modal
        isOpen={Boolean(viewActivity)}
        onClose={() => setViewActivity(null)}
        title="Activity Details"
        size="md"
      >
        {viewLoading ? (
          <LoadingSpinner label="Loading activity..." />
        ) : (
          viewActivity && (
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Title</dt>
                <dd className="font-semibold text-right">{viewActivity.title}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Description</dt>
                <dd className="text-right text-xs text-slate-700 max-w-xs">
                  {viewActivity.description || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Planned Date / FY</dt>
                <dd>
                  {formatShortDate(viewActivity.activityDate)} ({viewActivity.financialYear})
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Cost Classification</dt>
                <dd>
                  {viewActivity.isCostRelated
                    ? `Cost-Related (${formatCurrency(viewActivity.estimatedCost)})`
                    : 'Non-Cost'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Requested By</dt>
                <dd>{viewActivity.createdByName}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Approval Status</dt>
                <dd className="font-semibold">{viewActivity.approvalStatus}</dd>
              </div>
              {viewActivity.approvedByName && (
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Reviewed By</dt>
                  <dd>{viewActivity.approvedByName}</dd>
                </div>
              )}
              {viewActivity.approvalRemarks && (
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Remarks</dt>
                  <dd className="text-xs text-right max-w-xs">{viewActivity.approvalRemarks}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Lifecycle Status</dt>
                <dd className="font-semibold">{viewActivity.status}</dd>
              </div>
            </dl>
          )
        )}
      </Modal>
    </PageContainer>
  );
}
