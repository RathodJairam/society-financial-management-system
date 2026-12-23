import {
  getStructuredReport,
  getYearlyComparison,
  recordReportExportAudit,
} from '../services/report.service.js';
import {
  generateExcelReportBuffer,
  generatePdfReportBuffer,
} from '../services/reportExport.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const yearlyComparison = asyncHandler(async (req, res) => {
  const data = await getYearlyComparison(req.query);
  res.status(200).json({ success: true, data });
});

export const generateReport = asyncHandler(async (req, res) => {
  const data = await getStructuredReport({ query: req.query, forExport: false });
  res.status(200).json({ success: true, data });
});

export const exportPdfReport = asyncHandler(async (req, res) => {
  const reportData = await getStructuredReport({ query: req.query, forExport: true });
  const buffer = await generatePdfReportBuffer({
    reportData,
    reportType: reportData.reportType,
    periodLabel: reportData.periodLabel,
    generatedBy: req.user.email || `User #${req.user.id}`,
  });

  await recordReportExportAudit({
    userId: req.user.id,
    format: 'PDF',
    reportType: reportData.reportType,
    periodLabel: reportData.periodLabel,
    ipAddress: req.ip || null,
  });

  const filename = `society-report-${reportData.reportType.toLowerCase()}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).send(buffer);
});

export const exportExcelReport = asyncHandler(async (req, res) => {
  const reportData = await getStructuredReport({ query: req.query, forExport: true });
  const buffer = await generateExcelReportBuffer({
    reportData,
    periodLabel: reportData.periodLabel,
    generatedBy: req.user.email || `User #${req.user.id}`,
  });

  await recordReportExportAudit({
    userId: req.user.id,
    format: 'EXCEL',
    reportType: reportData.reportType,
    periodLabel: reportData.periodLabel,
    ipAddress: req.ip || null,
  });

  const filename = `society-report-${reportData.reportType.toLowerCase()}.xlsx`;
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).send(buffer);
});
