import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { downloadReportExport, fetchStructuredReport } from '../../services/reportService';
import { formatCurrency } from '../../utils/formatters';
import { ROLES } from '../../utils/roles';
import { Card } from '../ui/Card';

const REPORT_TYPES = [
  { value: 'SUMMARY', label: 'Society Financial Summary' },
  { value: 'INCOME', label: 'Income Report (Maintenance Payments)' },
  { value: 'EXPENSE', label: 'Expense Report (Approved & Recorded)' },
  { value: 'MAINTENANCE_COLLECTION', label: 'Maintenance Collection Report' },
  { value: 'OUTSTANDING_PAYMENTS', label: 'Outstanding Payments Report' },
  { value: 'EXPENSE_CATEGORY', label: 'Expense Category Report' },
  { value: 'MONTHLY', label: 'Monthly Financial Report (Apr–Mar)' },
  { value: 'ANNUAL', label: 'Annual Financial Report' },
  { value: 'BUDGET_VS_ACTUAL', label: 'Budget vs Actual Report' },
];

export function ExportStatementsPanel({ selectedFy }) {
  const { role } = useAuth();
  const canExportFiles = role === ROLES.ADMIN || role === ROLES.TREASURER;

  const [reportType, setReportType] = useState('SUMMARY');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [wing, setWing] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [previewData, setPreviewData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  function buildParams() {
    const params = { reportType };
    if (selectedFy && selectedFy !== 'ALL' && !(startDate && endDate)) {
      params.financialYear = selectedFy;
    }
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (wing.trim()) params.wing = wing.trim();
    if (paymentStatus) params.paymentStatus = paymentStatus;
    return params;
  }

  async function handlePreview() {
    setErrorMsg('');
    setStatusMsg('');
    if (startDate && endDate && startDate > endDate) {
      setErrorMsg('Start date cannot be after end date.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetchStructuredReport(buildParams());
      setPreviewData(res?.data || null);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to generate report preview.');
    } finally {
      setLoading(false);
    }
  }

  async function handleExport(format) {
    setErrorMsg('');
    setStatusMsg('');
    if (startDate && endDate && startDate > endDate) {
      setErrorMsg('Start date cannot be after end date.');
      return;
    }
    setExporting(format);
    try {
      const blob = await downloadReportExport(format, buildParams());
      const url = URL.createObjectURL(blob);
      const ext = format === 'pdf' ? 'pdf' : 'xlsx';
      const link = document.createElement('a');
      link.href = url;
      link.download = `society-report-${reportType.toLowerCase()}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setStatusMsg(`Exported ${reportType.replaceAll('_', ' ')} as ${ext.toUpperCase()} successfully.`);
    } catch (err) {
      setErrorMsg(err?.message || `Failed to export ${format.toUpperCase()} report.`);
    } finally {
      setExporting('');
    }
  }

  return (
    <Card
      title="Official Financial Statements & Exports (PDF / Excel)"
      subtitle="Server-generated reports using verified MySQL records and April–March accounting rules"
      className="mb-6 print:hidden"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-600">Report Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.value} value={rt.value}>
                  {rt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Payment Status</label>
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-navy-500 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PARTIAL">Partial</option>
              <option value="PENDING">Pending</option>
              <option value="OVERDUE">Overdue</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={wing}
              onChange={(e) => setWing(e.target.value)}
              placeholder="Wing filter (e.g. A)"
              className="w-36 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-navy-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setWing('');
                setPaymentStatus('');
              }}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={handlePreview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {loading ? 'Loading…' : 'Preview Data'}
            </button>

            {canExportFiles && (
              <>
                <button
                  type="button"
                  disabled={Boolean(exporting)}
                  onClick={() => handleExport('pdf')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {exporting === 'pdf' ? 'Exporting PDF…' : 'Export PDF'}
                </button>
                <button
                  type="button"
                  disabled={Boolean(exporting)}
                  onClick={() => handleExport('excel')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  {exporting === 'excel' ? 'Exporting Excel…' : 'Export Excel (.xlsx)'}
                </button>
              </>
            )}
          </div>
        </div>

        {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}
        {statusMsg && <p className="text-xs font-medium text-emerald-700">{statusMsg}</p>}

        {previewData && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-900">
              <span>{previewData.reportType.replaceAll('_', ' ')} • {previewData.periodLabel}</span>
              <span>Rows: {previewData.pagination?.total || previewData.months?.length || 0}</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-slate-700">
              <div>Income: <strong>{formatCurrency(previewData.summary?.totalIncome)}</strong></div>
              <div>Expenses: <strong>{formatCurrency(previewData.summary?.totalExpenses)}</strong></div>
              <div>Available Balance: <strong>{formatCurrency(previewData.summary?.availableBalance)}</strong></div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
