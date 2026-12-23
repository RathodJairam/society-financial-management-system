# Phase 9.1 – Dashboard Features & Role-Based Visibility

## 1. Six Financial KPI Cards (`FinancialKPICards.jsx`)
1. **Total Society Income:** Actual recorded maintenance collections + previous-period % trend.
2. **Total Society Expenses:** Approved & recorded expenses (excludes pending/rejected) + previous-period % trend.
3. **Available Society Balance:** `Total Income − Total Recorded Expenses` with surplus/deficit indicator.
4. **Maintenance Collection:** Collection percentage, collected vs generated due, paid family count.
5. **Pending Payments:** Total outstanding maintenance, pending/partial family count, follow-up badge.
6. **Pending Expense Approvals:** Pending request count and total pending amount.

## 2. Interactive Charts & Analytics
- **Income vs Expenses (`IncomeExpenseChart.jsx`):** Bar/Line toggle across April–March months.
- **Monthly Financial Trend (`MonthlyTrendChart.jsx`):** Income, recorded expenses, and net balance lines.
- **Expense Category Breakdown (`ExpenseCategoryChart.jsx`):** Doughnut chart with category totals, transaction counts, and `%` contribution.
- **Maintenance Collection Analytics (`MaintenanceCollectionChart.jsx`):** Visual progress bar (`Collection %`, Collected, Pending, Paid vs Pending residents, Late Fees) + April–March Due vs Collected vs Outstanding bar chart.
- **AI-Powered Financial Insights (`AIInsightsPanel.jsx`):** Displays latest AI prediction, budget pressure, rule-based summary, anomaly count, and collection forecast status without modifying actual ledger data.
- **Recent Transactions (`RecentTransactions.jsx`):** Filterable (`ALL`, `MAINTENANCE_PAYMENT`, `RECORDED_EXPENSE`) and paginated table.

## 3. Role-Based Visibility
- **ADMIN, TREASURER, COMMITTEE_MEMBER:** Authorized for `/api/dashboard/*` and `/api/intelligence/*` with role-specific subtitle context.
- **RESIDENT:** Strictly blocked (`403`) from `/api/dashboard/*` and routed to the Resident Portal (`/my-maintenance`, `/society-activities`, `/profile`, `/notifications`).
