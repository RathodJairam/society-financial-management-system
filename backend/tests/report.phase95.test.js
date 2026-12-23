import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {
  generateExcelReportBuffer,
  generatePdfReportBuffer,
} from '../src/services/reportExport.service.js';
import { sanitizeSpreadsheetCell } from '../src/utils/spreadsheetSafety.js';
import { validateReportQuery } from '../src/validators/report.validator.js';

function runValidator(query) {
  return new Promise((resolve) => validateReportQuery({ query }, {}, (err) => resolve(err || null)));
}

test('validateReportQuery accepts valid report types and rejects invalid date ranges', async () => {
  const ok = await runValidator({
    reportType: 'INCOME',
    financialYear: '2026-2027',
    startDate: '2026-04-01',
    endDate: '2026-06-30',
  });
  assert.equal(ok, null);

  const badRange = await runValidator({ startDate: '2026-07-01', endDate: '2026-06-01' });
  assert.equal(badRange.statusCode, 400);

  const badType = await runValidator({ reportType: 'UNKNOWN_REPORT' });
  assert.equal(badType.statusCode, 400);
});

test('sanitizeSpreadsheetCell neutralizes formula injection payloads', () => {
  assert.equal(sanitizeSpreadsheetCell('=SUM(A1:A10)'), "'=SUM(A1:A10)");
  assert.equal(sanitizeSpreadsheetCell('+cmd|calc'), "'+cmd|calc");
  assert.equal(sanitizeSpreadsheetCell('-1+1'), "'-1+1");
  assert.equal(sanitizeSpreadsheetCell('@SUM(1,1)'), "'@SUM(1,1)");
  assert.equal(sanitizeSpreadsheetCell(125000), 125000);
  assert.equal(sanitizeSpreadsheetCell('Regular text'), 'Regular text');
});

test('generatePdfReportBuffer and generateExcelReportBuffer produce valid PDF and XLSX files', async () => {
  const sampleReport = {
    summary: {
      totalIncome: 7300,
      totalExpenses: 965000,
      availableBalance: -957700,
      maintenanceGenerated: 11000,
      maintenanceOutstanding: 3700,
      pendingApprovalCount: 1,
      pendingApprovalAmount: 5000,
    },
    months: [{ monthName: 'April', totalIncome: 7300, recordedExpenses: 965000, netBalance: -957700 }],
    categories: [{ categoryName: 'Civil Work', expenseCount: 1, totalAmount: 965000, percentageContribution: 100 }],
    budgets: [{ categoryName: 'Annual Society Budget', allocatedAmount: 1000000, actualRecordedExpenses: 965000, remainingAmount: 35000, utilizationPercentage: 96.5 }],
    incomeRows: [{ id: 1, paymentDate: '2026-04-08', wing: 'A', flatNumber: '101', headName: '=Malicious', billingYear: 2026, billingMonth: 4, paymentMode: 'UPI', amountPaid: 2500 }],
    expenseRows: [],
    maintenanceRows: [],
    rows: [],
  };

  const pdfBuf = await generatePdfReportBuffer({
    reportData: sampleReport,
    reportType: 'SUMMARY',
    periodLabel: 'FY 2026-2027',
    generatedBy: 'qa@example.local',
  });
  assert.ok(Buffer.isBuffer(pdfBuf));
  assert.equal(pdfBuf.subarray(0, 5).toString('utf8'), '%PDF-');

  const xlsxBuf = await generateExcelReportBuffer({
    reportData: sampleReport,
    periodLabel: 'FY 2026-2027',
    generatedBy: 'qa@example.local',
  });
  assert.ok(Buffer.isBuffer(xlsxBuf));
  assert.equal(xlsxBuf.subarray(0, 2).toString('utf8'), 'PK');

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsxBuf);
  assert.equal(wb.worksheets.length, 8);
  const incSheet = wb.getWorksheet('Income Details');
  assert.equal(incSheet.getRow(2).getCell(4).value, "'=Malicious");
});
