import {
  AlertTriangle,
  Calendar,
  Edit2,
  Eye,
  Loader2,
  PiggyBank,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorMessage } from '../components/common/ErrorMessage';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { PageContainer } from '../components/common/PageContainer';
import { Toast } from '../components/common/Toast';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { useAuth } from '../hooks/useAuth';
import {
  createBudgetRequest,
  fetchBudgetSummary,
  fetchBudgetUtilization,
  updateBudgetRequest,
} from '../services/budgetService';
import { fetchExpenseCategories } from '../services/expenseService';
import {
  getCurrentFinancialYear,
  getFinancialYearOptions,
} from '../utils/financialYear';
import { formatCurrency } from '../utils/formatters';
import { ROLES } from '../utils/roles';

function getUtilizationBadge(pct, actual, allocated) {
  if (allocated > 0 && actual > allocated) {
    return { label: 'Exceeded', className: 'bg-rose-50 text-rose-700' };
  }
  if (pct >= 80) {
    return { label: 'Near Limit', className: 'bg-amber-50 text-amber-700' };
  }
  return { label: 'On Track', className: 'bg-emerald-50 text-emerald-700' };
}

export function BudgetsPage() {
  const { role } = useAuth();
  const canManage = role === ROLES.ADMIN || role === ROLES.TREASURER;

  const fyOptions = useMemo(() => getFinancialYearOptions(6), []);
  const [selectedFy, setSelectedFy] = useState(() => getCurrentFinancialYear());
  const [categoryFilter, setCategoryFilter] = useState('');
  const [notice, setNotice] = useState(null);

  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [budgetType, setBudgetType] = useState('CATEGORY');
  const [createForm, setCreateForm] = useState({
    financialYear: getCurrentFinancialYear(),
    categoryId: '',
    allocatedAmount: '',
    notes: '',
  });
  const [createError, setCreateError] = useState('');
  const [createSaving, setCreateSaving] = useState(false);

  // Edit Modal
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ allocatedAmount: '', notes: '' });
  const [editError, setEditError] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  // Utilization Details Modal
  const [utilDetail, setUtilDetail] = useState(null);
  const [utilLoading, setUtilLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (selectedFy !== 'ALL') params.financialYear = selectedFy;
      const [sumRes, catRes] = await Promise.all([
        fetchBudgetSummary(params),
        fetchExpenseCategories(),
      ]);
      setSummary(sumRes?.data || null);
      setCategories(catRes?.data?.categories || []);
    } catch (err) {
      setError(err?.message || 'Unable to load budget data.');
    } finally {
      setLoading(false);
    }
  }, [selectedFy]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const annualBudgets = useMemo(() => summary?.annualBudgets || [], [summary]);
  const allCategoryBudgets = useMemo(() => summary?.categoryBudgets || [], [summary]);
  const categoryBudgets = useMemo(() => {
    if (!categoryFilter) return allCategoryBudgets;
    return allCategoryBudgets.filter((b) => String(b.categoryId) === String(categoryFilter));
  }, [allCategoryBudgets, categoryFilter]);

  const exceedingCategories = useMemo(
    () => allCategoryBudgets.filter((b) => b.actualRecordedExpenses > b.allocatedAmount),
    [allCategoryBudgets]
  );

  const chartData = useMemo(
    () =>
      categoryBudgets.map((b) => ({
        name: b.categoryName,
        allocated: b.allocatedAmount,
        spent: b.actualRecordedExpenses,
        remaining: Math.max(0, b.remainingBudget),
      })),
    [categoryBudgets]
  );

  const highestSpendingCategory = useMemo(() => {
    if (allCategoryBudgets.length === 0) return null;
    return [...allCategoryBudgets].sort(
      (a, b) => b.actualRecordedExpenses - a.actualRecordedExpenses
    )[0];
  }, [allCategoryBudgets]);

  function openCreate(type = 'CATEGORY') {
    setBudgetType(type);
    setCreateForm({
      financialYear: selectedFy === 'ALL' ? getCurrentFinancialYear() : selectedFy,
      categoryId: '',
      allocatedAmount: '',
      notes: '',
    });
    setCreateError('');
    setCreateOpen(true);
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setCreateError('');

    if (budgetType === 'CATEGORY' && !createForm.categoryId) {
      setCreateError('Please select an expense category.');
      return;
    }
    if (createForm.allocatedAmount === '' || Number(createForm.allocatedAmount) < 0) {
      setCreateError('Allocated amount must be 0 or greater.');
      return;
    }

    setCreateSaving(true);
    try {
      await createBudgetRequest({
        financialYear: createForm.financialYear,
        categoryId: budgetType === 'ANNUAL' ? null : Number(createForm.categoryId),
        allocatedAmount: Number(createForm.allocatedAmount),
        notes: createForm.notes.trim() || null,
      });
      setCreateOpen(false);
      setNotice({ type: 'success', message: 'Budget created successfully.' });
      loadData();
    } catch (err) {
      setCreateError(err?.message || 'Failed to create budget.');
    } finally {
      setCreateSaving(false);
    }
  }

  function openEdit(budget) {
    setEditTarget(budget);
    setEditForm({
      allocatedAmount: String(budget.allocatedAmount),
      notes: budget.notes || '',
    });
    setEditError('');
  }

  async function handleEditSubmit(e) {
    e.preventDefault();
    if (!editTarget) return;
    setEditError('');
    if (editForm.allocatedAmount === '' || Number(editForm.allocatedAmount) < 0) {
      setEditError('Allocated amount must be 0 or greater.');
      return;
    }

    setEditSaving(true);
    try {
      await updateBudgetRequest(editTarget.id, {
        allocatedAmount: Number(editForm.allocatedAmount),
        notes: editForm.notes.trim() || null,
      });
      setEditTarget(null);
      setNotice({ type: 'success', message: 'Budget updated successfully.' });
      loadData();
    } catch (err) {
      setEditError(err?.message || 'Failed to update budget.');
    } finally {
      setEditSaving(false);
    }
  }

  async function handleViewUtilization(id) {
    setUtilLoading(true);
    setUtilDetail({});
    try {
      const res = await fetchBudgetUtilization(id);
      setUtilDetail(res?.data || null);
    } catch (err) {
      setUtilDetail(null);
      setNotice({ type: 'error', message: err?.message || 'Unable to load budget utilization.' });
    } finally {
      setUtilLoading(false);
    }
  }

  const fyLabel = selectedFy === 'ALL' ? 'All Financial Years' : `FY ${selectedFy} (Apr–Mar)`;

  return (
    <PageContainer
      title="Budget Management"
      description={`Annual & category-wise budgets with live recorded-expense utilization — ${fyLabel}`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              aria-label="Filter by financial year"
              value={selectedFy}
              onChange={(e) => setSelectedFy(e.target.value)}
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
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => openCreate('ANNUAL')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-navy-200 bg-navy-50 px-3 py-2 text-xs font-semibold text-navy-900 hover:bg-navy-100"
              >
                <PiggyBank className="w-3.5 h-3.5" />
                <span>Annual Budget</span>
              </button>
              <button
                type="button"
                onClick={() => openCreate('CATEGORY')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
              >
                <Plus className="w-4 h-4" />
                <span>Category Budget</span>
              </button>
            </>
          )}
        </div>
      }
    >
      <Toast notice={notice} onDismiss={() => setNotice(null)} />
      {error && <ErrorMessage title="Unable to load budgets" message={error} onRetry={loadData} />}

      {loading ? (
        <Card>
          <LoadingSpinner label="Loading budgets and utilization..." />
        </Card>
      ) : (
        <>
          {exceedingCategories.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                <strong>Budget Exceeded:</strong>{' '}
                {exceedingCategories.map((c) => `${c.categoryName} (${c.financialYear})`).join(', ')}
              </span>
            </div>
          )}

          {/* Category-Wise Summary KPIs (separate from annual overall budget) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card>
              <p className="text-xs font-medium text-slate-500">Category Allocated Total</p>
              <p className="text-xl font-bold text-slate-900 mt-1">
                {formatCurrency(summary?.categoryTotals?.allocatedAmount)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Excludes annual overall row</p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Actual Recorded Spent</p>
              <p className="text-xl font-bold text-navy-900 mt-1">
                {formatCurrency(summary?.categoryTotals?.actualRecordedExpenses)}
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {summary?.categoryTotals?.utilizationPercentage || 0}% utilized
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Category Remaining</p>
              <p className="text-xl font-bold text-emerald-700 mt-1">
                {formatCurrency(summary?.categoryTotals?.remainingBudget)}
              </p>
            </Card>
            <Card>
              <p className="text-xs font-medium text-slate-500">Highest Spending Category</p>
              <p className="text-base font-bold text-slate-900 mt-1 truncate">
                {highestSpendingCategory ? highestSpendingCategory.categoryName : '—'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {highestSpendingCategory
                  ? formatCurrency(highestSpendingCategory.actualRecordedExpenses)
                  : 'No data'}
              </p>
            </Card>
          </div>

          {/* Annual Overall Budgets (separate block to prevent double-counting) */}
          <Card
            title="Annual Overall Society Budget"
            subtitle="Tracked separately from category-wise allocations to prevent double-counting"
          >
            {annualBudgets.length === 0 ? (
              <EmptyState
                title="No annual budget set"
                description={`No society-wide annual budget is configured for ${fyLabel}.`}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {annualBudgets.map((b) => {
                  const badge = getUtilizationBadge(
                    b.utilizationPercentage,
                    b.actualRecordedExpenses,
                    b.allocatedAmount
                  );
                  return (
                    <div
                      key={b.id}
                      className="rounded-xl border border-navy-100 bg-navy-50/40 p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-navy-950">
                            {b.categoryName} • FY {b.financialYear}
                          </p>
                          {b.notes && <p className="text-xs text-slate-500 mt-0.5">{b.notes}</p>}
                        </div>
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <p className="text-slate-500">Allocated</p>
                          <p className="font-bold text-slate-900">
                            {formatCurrency(b.allocatedAmount)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Spent</p>
                          <p className="font-bold text-navy-900">
                            {formatCurrency(b.actualRecordedExpenses)}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Remaining</p>
                          <p className="font-bold text-emerald-700">
                            {formatCurrency(b.remainingBudget)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-navy-100/80 text-xs">
                        <span className="font-semibold text-navy-800">
                          Utilization: {b.utilizationPercentage}%
                        </span>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleViewUtilization(b.id)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-white"
                            title="View Utilization"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => openEdit(b)}
                              className="p-1.5 rounded-lg text-slate-600 hover:bg-white"
                              title="Edit Annual Budget"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Chart: Allocated vs Spent vs Remaining */}
          <Card
            title="Category-Wise Budget vs Actual Spending"
            subtitle="Uses recorded paid expenses only (excludes pending/rejected requests)"
          >
            {chartData.length === 0 ? (
              <EmptyState
                title="No category budgets to chart"
                description={`Create category-wise budgets for ${fyLabel} to visualize utilization.`}
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      tick={{ fontSize: 12, fill: '#64748b' }}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${v / 1000}k` : v}`}
                    />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="allocated" name="Allocated" fill="#163056" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="spent" name="Actual Spent" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="remaining" name="Remaining" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* Category Budgets Table */}
          <Card
            title="Category-Wise Budgets"
            action={
              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            }
          >
            {categoryBudgets.length === 0 ? (
              <EmptyState
                title="No category budgets found"
                description="Adjust filters or create a category-wise budget."
              />
            ) : (
              <div className="overflow-x-auto -mx-5 px-5">
                <table className="min-w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">Category</th>
                      <th className="py-3 pr-4">FY</th>
                      <th className="py-3 pr-4 text-right">Allocated</th>
                      <th className="py-3 pr-4 text-right">Actual Spent</th>
                      <th className="py-3 pr-4 text-right">Remaining</th>
                      <th className="py-3 pr-4 text-right">Utilization</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {categoryBudgets.map((b) => {
                      const badge = getUtilizationBadge(
                        b.utilizationPercentage,
                        b.actualRecordedExpenses,
                        b.allocatedAmount
                      );
                      return (
                        <tr key={b.id} className="hover:bg-slate-50/80">
                          <td className="py-3 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                            {b.categoryName}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                            {b.financialYear}
                          </td>
                          <td className="py-3 pr-4 text-right text-xs text-slate-700 whitespace-nowrap">
                            {formatCurrency(b.allocatedAmount)}
                          </td>
                          <td className="py-3 pr-4 text-right text-xs font-semibold text-navy-900 whitespace-nowrap">
                            {formatCurrency(b.actualRecordedExpenses)}
                          </td>
                          <td className="py-3 pr-4 text-right text-xs text-emerald-700 font-medium whitespace-nowrap">
                            {formatCurrency(b.remainingBudget)}
                          </td>
                          <td className="py-3 pr-4 text-right text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {b.utilizationPercentage}%
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleViewUtilization(b.id)}
                                title="View Utilization Details"
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {canManage && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(b)}
                                  title="Edit Budget"
                                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-navy-800"
                                >
                                  <Edit2 className="w-4 h-4" />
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
            )}
          </Card>
        </>
      )}

      {/* Create Budget Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title={budgetType === 'ANNUAL' ? 'Create Annual Budget' : 'Create Category Budget'}
        size="sm"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {createError && <ErrorMessage title="Budget Error" message={createError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Financial Year *
            </label>
            <select
              value={createForm.financialYear}
              onChange={(e) => setCreateForm({ ...createForm, financialYear: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {fyOptions.map((fy) => (
                <option key={fy} value={fy}>
                  FY {fy}
                </option>
              ))}
            </select>
          </div>
          {budgetType === 'CATEGORY' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={createForm.categoryId}
                onChange={(e) => setCreateForm({ ...createForm, categoryId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Select category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Allocated Amount (₹) *
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={createForm.allocatedAmount}
              onChange={(e) => setCreateForm({ ...createForm, allocatedAmount: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={createForm.notes}
              onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {createSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Create Budget</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Budget Modal */}
      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Budget Allocation"
        subtitle={
          editTarget ? `${editTarget.categoryName} (FY ${editTarget.financialYear})` : ''
        }
        size="sm"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {editError && <ErrorMessage title="Update Error" message={editError} />}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Allocated Amount (₹) *
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={editForm.allocatedAmount}
              onChange={(e) => setEditForm({ ...editForm, allocatedAmount: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <input
              type="text"
              value={editForm.notes}
              onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {editSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Budget Utilization Modal */}
      <Modal
        isOpen={Boolean(utilDetail)}
        onClose={() => setUtilDetail(null)}
        title="Budget Utilization Report"
        size="sm"
      >
        {utilLoading ? (
          <LoadingSpinner label="Calculating utilization..." />
        ) : (
          utilDetail?.budget && (
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Budget</dt>
                <dd className="font-semibold text-right">{utilDetail.budget.categoryName}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Financial Year</dt>
                <dd>{utilDetail.budget.financialYear}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Allocated</dt>
                <dd className="font-semibold">{formatCurrency(utilDetail.allocatedAmount)}</dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Actual Recorded Spent</dt>
                <dd className="font-semibold text-navy-900">
                  {formatCurrency(utilDetail.actualRecordedExpenses)}
                </dd>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Remaining</dt>
                <dd className="font-semibold text-emerald-700">
                  {formatCurrency(utilDetail.remainingBudget)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Utilization</dt>
                <dd className="font-bold">{utilDetail.utilizationPercentage}%</dd>
              </div>
            </dl>
          )
        )}
      </Modal>
    </PageContainer>
  );
}
