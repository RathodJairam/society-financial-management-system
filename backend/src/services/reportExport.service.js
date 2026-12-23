import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { formatInr, sanitizeSpreadsheetCell } from '../utils/spreadsheetSafety.js';

const SOCIETY_TITLE = 'Society Financial Management System';

function formatDateShort(val) {
  if (!val) return '—';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function drawPdfTable(doc, headers, rows, colWidths) {
  const startX = 40;
  const rowHeight = 20;
  const maxY = doc.page.height - 60;

  const drawHeader = (y) => {
    doc.save();
    doc.rect(startX, y, colWidths.reduce((a, b) => a + b, 0), rowHeight).fill('#163056');
    doc.fillColor('#ffffff').fontSize(8).font('Helvetica-Bold');
    let x = startX + 4;
    headers.forEach((h, i) => {
      doc.text(h, x, y + 6, { width: colWidths[i] - 8, ellipsis: true });
      x += colWidths[i];
    });
    doc.restore();
    return y + rowHeight;
  };

  let y = drawHeader(doc.y);

  if (!rows.length) {
    doc.font('Helvetica').fontSize(9).fillColor('#475569').text('No records found for this period.', startX, y + 8);
    doc.y = y + 26;
    return;
  }

  rows.forEach((row, rIdx) => {
    if (y + rowHeight > maxY) {
      doc.addPage();
      y = drawHeader(45);
    }

    if (rIdx % 2 === 1) {
      doc.save();
      doc.rect(startX, y, colWidths.reduce((a, b) => a + b, 0), rowHeight).fill('#f8fafc');
      doc.restore();
    }

    doc.font('Helvetica').fontSize(8).fillColor('#0f172a');
    let x = startX + 4;
    row.forEach((cell, cIdx) => {
      doc.text(String(cell ?? '—'), x, y + 6, { width: colWidths[cIdx] - 8, ellipsis: true });
      x += colWidths[cIdx];
    });
    y += rowHeight;
  });

  doc.y = y + 10;
}

/**
 * Generates a multi-page PDF report buffer with header, summary KPIs, tables, and footer page numbers.
 */
export async function generatePdfReportBuffer({ reportData, reportType, periodLabel, generatedBy }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const generatedAt = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    // Header
    doc.font('Helvetica-Bold').fontSize(16).fillColor('#163056').text(SOCIETY_TITLE, 40, 36);
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f172a').text(`${reportType.replaceAll('_', ' ')} REPORT`, 40, 58);
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#475569')
      .text(`Period: ${periodLabel}   |   Generated: ${generatedAt} IST   |   By: ${generatedBy}`, 40, 76);
    doc.moveTo(40, 92).lineTo(555, 92).strokeColor('#cbd5e1').stroke();
    doc.y = 104;

    // Summary Section
    const s = reportData.summary;
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a').text('Executive Financial Summary', 40, doc.y);
    doc.moveDown(0.4);
    const summaryRows = [
      ['Total Society Income', formatInr(s.totalIncome), 'Total Recorded Expenses', formatInr(s.totalExpenses)],
      ['Available Balance', formatInr(s.availableBalance), 'Pending Approvals', `${s.pendingApprovalCount} (${formatInr(s.pendingApprovalAmount)})`],
      ['Maintenance Due', formatInr(s.maintenanceGenerated), 'Outstanding Maintenance', formatInr(s.maintenanceOutstanding)],
    ];
    drawPdfTable(doc, ['Metric', 'Amount', 'Metric', 'Amount'], summaryRows, [130, 125, 135, 125]);

    // Section Table based on reportType or default
    const rows = reportData.rows || [];
    if (reportType === 'INCOME') {
      doc.font('Helvetica-Bold').fontSize(10).text('Income / Maintenance Payment Details', 40, doc.y);
      doc.moveDown(0.3);
      drawPdfTable(
        doc,
        ['Date', 'Flat / Resident', 'Period', 'Mode', 'Amount'],
        rows.map((r) => [
          formatDateShort(r.paymentDate),
          `${r.wing}-${r.flatNumber} (${r.headName})`,
          `${r.billingYear}-${String(r.billingMonth).padStart(2, '0')}`,
          r.paymentMode,
          formatInr(r.amountPaid),
        ]),
        [75, 185, 70, 85, 100]
      );
    } else if (reportType === 'EXPENSE') {
      doc.font('Helvetica-Bold').fontSize(10).text('Approved & Recorded Expense Details', 40, doc.y);
      doc.moveDown(0.3);
      drawPdfTable(
        doc,
        ['Date', 'Title / Request', 'Category', 'Vendor', 'Amount'],
        rows.map((r) => [
          formatDateShort(r.paymentDate),
          `${r.requestNumber}: ${r.title}`,
          r.categoryName,
          r.vendorName,
          formatInr(r.amountPaid),
        ]),
        [70, 165, 95, 95, 90]
      );
    } else if (reportType === 'MAINTENANCE_COLLECTION' || reportType === 'OUTSTANDING_PAYMENTS') {
      doc.font('Helvetica-Bold').fontSize(10).text('Maintenance Dues & Collection Details', 40, doc.y);
      doc.moveDown(0.3);
      drawPdfTable(
        doc,
        ['Period', 'Flat / Family', 'Total Due', 'Paid', 'Outstanding', 'Status'],
        rows.map((r) => [
          `${r.billingYear}-${String(r.billingMonth).padStart(2, '0')}`,
          `${r.wing}-${r.flatNumber} (${r.headName})`,
          formatInr(r.totalDue),
          formatInr(r.paidAmount),
          formatInr(r.outstandingAmount),
          r.status,
        ]),
        [55, 155, 80, 80, 85, 60]
      );
    } else if (reportType === 'EXPENSE_CATEGORY') {
      doc.font('Helvetica-Bold').fontSize(10).text('Expense Category Breakdown', 40, doc.y);
      doc.moveDown(0.3);
      drawPdfTable(
        doc,
        ['Category', 'Transactions', 'Total Amount', 'Contribution %'],
        (reportData.categories || []).map((c) => [
          c.categoryName,
          c.expenseCount,
          formatInr(c.totalAmount),
          `${Number(c.percentageContribution || 0).toFixed(2)}%`,
        ]),
        [200, 90, 125, 100]
      );
    } else if (reportType === 'BUDGET_VS_ACTUAL') {
      doc.font('Helvetica-Bold').fontSize(10).text('Budget vs Actual Utilization', 40, doc.y);
      doc.moveDown(0.3);
      drawPdfTable(
        doc,
        ['Category', 'Allocated', 'Actual Spent', 'Remaining', 'Util %'],
        (reportData.budgets || []).map((b) => [
          b.categoryName || 'Annual Society Budget',
          formatInr(b.allocatedAmount),
          formatInr(b.actualRecordedExpenses),
          formatInr(b.remainingAmount),
          `${Number(b.utilizationPercentage || 0).toFixed(1)}%`,
        ]),
        [165, 95, 95, 95, 65]
      );
    } else {
      doc.font('Helvetica-Bold').fontSize(10).text('Monthly Income vs Expense Breakdown (April–March)', 40, doc.y);
      doc.moveDown(0.3);
      drawPdfTable(
        doc,
        ['Month', 'Income', 'Expenses', 'Net Balance'],
        (reportData.months || []).map((m) => [
          m.monthName,
          formatInr(m.totalIncome),
          formatInr(m.recordedExpenses),
          formatInr(m.netBalance),
        ]),
        [135, 125, 125, 130]
      );
    }

    // Footers on every page
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor('#64748b')
        .text(
          `${SOCIETY_TITLE} • Confidential Financial Report • Page ${i + 1} of ${range.count}`,
          40,
          doc.page.height - 34,
          { align: 'center', width: 515 }
        );
    }

    doc.end();
  });
}

function addStyledSheet(workbook, name, columns, rows) {
  const sheet = workbook.addWorksheet(name, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  sheet.columns = columns;
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length },
  };

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF163056' } };

  for (const r of rows) {
    const safeRow = {};
    for (const [k, v] of Object.entries(r)) {
      safeRow[k] = sanitizeSpreadsheetCell(v);
    }
    sheet.addRow(safeRow);
  }

  return sheet;
}

/**
 * Generates a multi-worksheet Excel (.xlsx) workbook with formula-injection protection.
 */
export async function generateExcelReportBuffer({ reportData, periodLabel, generatedBy }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = generatedBy || SOCIETY_TITLE;
  workbook.created = new Date();

  const inrFmt = '₹#,##0.00';
  const s = reportData.summary;

  // 1. Financial Summary
  const sumSheet = addStyledSheet(
    workbook,
    'Financial Summary',
    [
      { header: 'Metric', key: 'metric', width: 32 },
      { header: 'Value', key: 'value', width: 24 },
      { header: 'Period / Notes', key: 'notes', width: 34 },
    ],
    [
      { metric: 'Total Society Income', value: s.totalIncome, notes: periodLabel },
      { metric: 'Total Recorded Expenses', value: s.totalExpenses, notes: 'Approved & paid only' },
      { metric: 'Available Society Balance', value: s.availableBalance, notes: 'Income - Recorded Expenses' },
      { metric: 'Maintenance Generated', value: s.maintenanceGenerated, notes: 'April-March FY' },
      { metric: 'Maintenance Outstanding', value: s.maintenanceOutstanding, notes: 'Pending/Partial/Overdue' },
      { metric: 'Pending Expense Approvals', value: s.pendingApprovalAmount, notes: `${s.pendingApprovalCount} request(s)` },
    ]
  );
  sumSheet.getColumn(2).numFmt = inrFmt;

  // 2. Income Details
  const incSheet = addStyledSheet(
    workbook,
    'Income Details',
    [
      { header: 'Payment ID', key: 'id', width: 12 },
      { header: 'Payment Date', key: 'paymentDate', width: 16 },
      { header: 'Flat', key: 'flat', width: 12 },
      { header: 'Resident', key: 'headName', width: 24 },
      { header: 'Billing Period', key: 'period', width: 14 },
      { header: 'Mode', key: 'paymentMode', width: 16 },
      { header: 'Amount (INR)', key: 'amountPaid', width: 18 },
    ],
    (reportData.incomeRows || []).map((r) => ({
      id: r.id,
      paymentDate: formatDateShort(r.paymentDate),
      flat: `${r.wing}-${r.flatNumber}`,
      headName: r.headName,
      period: `${r.billingYear}-${String(r.billingMonth).padStart(2, '0')}`,
      paymentMode: r.paymentMode,
      amountPaid: r.amountPaid,
    }))
  );
  incSheet.getColumn(7).numFmt = inrFmt;

  // 3. Expense Details
  const expSheet = addStyledSheet(
    workbook,
    'Expense Details',
    [
      { header: 'Expense ID', key: 'id', width: 12 },
      { header: 'Payment Date', key: 'paymentDate', width: 16 },
      { header: 'Request #', key: 'requestNumber', width: 18 },
      { header: 'Title', key: 'title', width: 28 },
      { header: 'Category', key: 'categoryName', width: 24 },
      { header: 'Vendor', key: 'vendorName', width: 24 },
      { header: 'Amount (INR)', key: 'amountPaid', width: 18 },
    ],
    (reportData.expenseRows || []).map((r) => ({
      id: r.id,
      paymentDate: formatDateShort(r.paymentDate),
      requestNumber: r.requestNumber,
      title: r.title,
      categoryName: r.categoryName,
      vendorName: r.vendorName,
      amountPaid: r.amountPaid,
    }))
  );
  expSheet.getColumn(7).numFmt = inrFmt;

  // 4. Maintenance Collections & 5. Outstanding Payments
  const maintCols = [
    { header: 'Due ID', key: 'id', width: 10 },
    { header: 'Period', key: 'period', width: 12 },
    { header: 'Flat', key: 'flat', width: 12 },
    { header: 'Family', key: 'headName', width: 22 },
    { header: 'Total Due', key: 'totalDue', width: 16 },
    { header: 'Paid', key: 'paidAmount', width: 16 },
    { header: 'Outstanding', key: 'outstandingAmount', width: 16 },
    { header: 'Late Fee', key: 'lateFee', width: 14 },
    { header: 'Status', key: 'status', width: 12 },
  ];
  const mapMaintRow = (r) => ({
    id: r.id,
    period: `${r.billingYear}-${String(r.billingMonth).padStart(2, '0')}`,
    flat: `${r.wing}-${r.flatNumber}`,
    headName: r.headName,
    totalDue: r.totalDue,
    paidAmount: r.paidAmount,
    outstandingAmount: r.outstandingAmount,
    lateFee: r.lateFee,
    status: r.status,
  });
  const mSheet = addStyledSheet(workbook, 'Maintenance Collections', maintCols, (reportData.maintenanceRows || []).map(mapMaintRow));
  [5, 6, 7, 8].forEach((c) => { mSheet.getColumn(c).numFmt = inrFmt; });

  const outSheet = addStyledSheet(
    workbook,
    'Outstanding Payments',
    maintCols,
    (reportData.maintenanceRows || []).filter((r) => r.outstandingAmount > 0).map(mapMaintRow)
  );
  [5, 6, 7, 8].forEach((c) => { outSheet.getColumn(c).numFmt = inrFmt; });

  // 6. Expense Category Analysis
  const catSheet = addStyledSheet(
    workbook,
    'Expense Category Analysis',
    [
      { header: 'Category', key: 'categoryName', width: 28 },
      { header: 'Transactions', key: 'expenseCount', width: 14 },
      { header: 'Total Amount (INR)', key: 'totalAmount', width: 20 },
      { header: 'Share (%)', key: 'percentageContribution', width: 14 },
    ],
    reportData.categories || []
  );
  catSheet.getColumn(3).numFmt = inrFmt;

  // 7. Monthly Financial Trends
  const monSheet = addStyledSheet(
    workbook,
    'Monthly Financial Trends',
    [
      { header: 'Month', key: 'monthName', width: 16 },
      { header: 'Income (INR)', key: 'totalIncome', width: 18 },
      { header: 'Expenses (INR)', key: 'recordedExpenses', width: 18 },
      { header: 'Net Balance (INR)', key: 'netBalance', width: 18 },
    ],
    reportData.months || []
  );
  [2, 3, 4].forEach((c) => { monSheet.getColumn(c).numFmt = inrFmt; });

  // 8. Budget Versus Actual
  const budSheet = addStyledSheet(
    workbook,
    'Budget Versus Actual',
    [
      { header: 'Category', key: 'categoryName', width: 28 },
      { header: 'Allocated (INR)', key: 'allocatedAmount', width: 18 },
      { header: 'Actual Spent (INR)', key: 'actualRecordedExpenses', width: 18 },
      { header: 'Remaining (INR)', key: 'remainingAmount', width: 18 },
      { header: 'Utilization (%)', key: 'utilizationPercentage', width: 16 },
    ],
    (reportData.budgets || []).map((b) => ({
      categoryName: b.categoryName || 'Annual Society Budget',
      allocatedAmount: b.allocatedAmount,
      actualRecordedExpenses: b.actualRecordedExpenses,
      remainingAmount: b.remainingAmount,
      utilizationPercentage: b.utilizationPercentage,
    }))
  );
  [2, 3, 4].forEach((c) => { budSheet.getColumn(c).numFmt = inrFmt; });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
