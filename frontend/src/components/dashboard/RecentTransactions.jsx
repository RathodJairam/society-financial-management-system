import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatShortDate } from '../../utils/financialYear';
import { formatCurrency } from '../../utils/formatters';
import { EmptyState } from '../common/EmptyState';
import { ErrorMessage } from '../common/ErrorMessage';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { Card } from '../ui/Card';

export function RecentTransactions({
  txData,
  txLoading,
  txError,
  txType,
  onTxTypeChange,
  onPageChange,
}) {
  const { transactions, pagination } = txData;

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Recent Financial Transactions
          </h2>
          <p className="text-xs text-slate-500">
            Latest recorded maintenance collections and approved outward expenses
          </p>
        </div>

        <select
          value={txType}
          onChange={(e) => onTxTypeChange(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-navy-500 focus:outline-none self-start sm:self-auto"
        >
          <option value="ALL">All Transactions</option>
          <option value="MAINTENANCE_PAYMENT">Maintenance Income</option>
          <option value="RECORDED_EXPENSE">Recorded Expenses</option>
        </select>
      </div>

      {txLoading ? (
        <LoadingSpinner label="Loading transactions…" />
      ) : txError ? (
        <ErrorMessage message={txError} />
      ) : transactions.length === 0 ? (
        <EmptyState
          title="No matching transactions"
          description="No maintenance payments or recorded expenses match the active filters."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Description</th>
                  <th className="py-2.5 pr-4">Mode / Ref</th>
                  <th className="py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => {
                  const isIncome = tx.transactionType === 'MAINTENANCE_PAYMENT';
                  return (
                    <tr key={`${tx.transactionType}-${tx.sourceId}`} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatShortDate(tx.transactionDate)}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isIncome
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-navy-50 text-navy-700'
                          }`}
                        >
                          {isIncome ? 'Income' : 'Expense'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-800 max-w-xs truncate">
                        {tx.description}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                        {tx.paymentMode || '—'}
                        {tx.reference ? ` • ${tx.reference}` : ''}
                      </td>
                      <td
                        className={`py-3 text-right font-semibold whitespace-nowrap ${
                          isIncome ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {isIncome ? '+' : '−'}
                        {formatCurrency(tx.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => onPageChange(pagination.page - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onPageChange(pagination.page + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
