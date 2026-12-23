import nodemailer from 'nodemailer';
import { config } from '../config/env.js';

const SOCIETY_NAME = 'Society Financial Management System';

const TEMPLATE_META = {
  MAINTENANCE_DUE_REMINDER: {
    badge: 'Maintenance Reminder',
    accent: '#1d4ed8',
    guidance: 'Please pay on or before the 10th of the month to avoid the ₹100 late fee.',
  },
  MAINTENANCE_OVERDUE_NOTICE: {
    badge: 'Overdue Maintenance',
    accent: '#be123c',
    guidance: 'Please settle the overdue balance at the earliest or contact the society Treasurer.',
  },
  MAINTENANCE_PAYMENT_CONFIRMED: {
    badge: 'Payment Confirmation',
    accent: '#047857',
    guidance: 'You can view your updated receipt and balance in the Resident Portal.',
  },
  EXPENSE_REQUEST_SUBMITTED: {
    badge: 'Approval Needed',
    accent: '#b45309',
    guidance: 'Log in to the Expenses module to review the invoice and approve or reject.',
  },
  EXPENSE_REQUEST_APPROVED: {
    badge: 'Expense Approved',
    accent: '#047857',
    guidance: 'The Treasurer may now proceed with recording the disbursement.',
  },
  EXPENSE_REQUEST_REJECTED: {
    badge: 'Expense Rejected',
    accent: '#be123c',
    guidance: 'Review the checker remarks in the Expenses module for next steps.',
  },
  ACTIVITY_SUBMITTED: {
    badge: 'Activity Review',
    accent: '#b45309',
    guidance: 'Log in to the Activities module to review and approve or reject this request.',
  },
  ACTIVITY_APPROVED: {
    badge: 'Activity Approved',
    accent: '#047857',
    guidance: 'The activity is now approved and visible to residents.',
  },
  ACTIVITY_REJECTED: {
    badge: 'Activity Rejected',
    accent: '#be123c',
    guidance: 'Check the Activities module for details.',
  },
  SOCIETY_ACTIVITY_PUBLISHED: {
    badge: 'Society Activity',
    accent: '#1d4ed8',
    guidance: 'Visit Society Activities in your portal for upcoming community events.',
  },
  ANNOUNCEMENT: {
    badge: 'Society Announcement',
    accent: '#1e3a8a',
    guidance: 'Log in to view all society notices and announcements.',
  },
};

function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeSmtpError(err, smtpCfg = config.smtp) {
  const code = err?.code ? `[${err.code}] ` : '';
  let raw = String(err?.message || 'SMTP delivery error');
  if (smtpCfg?.pass && String(smtpCfg.pass).trim() !== '') {
    raw = raw.replaceAll(String(smtpCfg.pass).trim(), '[REDACTED]');
  }
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  return `${code}${cleaned}`.slice(0, 250);
}

/**
 * Checks whether minimum SMTP settings are present.
 */
export function isSmtpConfigured(smtpCfg = config.smtp) {
  return Boolean(
    smtpCfg &&
      typeof smtpCfg.host === 'string' &&
      smtpCfg.host.trim() !== '' &&
      Number(smtpCfg.port) > 0 &&
      typeof smtpCfg.user === 'string' &&
      smtpCfg.user.trim() !== '' &&
      typeof smtpCfg.pass === 'string' &&
      smtpCfg.pass.trim() !== ''
  );
}

/**
 * Builds a Nodemailer SMTP transporter with safe timeouts.
 */
export function createSmtpTransporter(smtpCfg = config.smtp) {
  const port = Number(smtpCfg.port) || 587;
  const secure = Boolean(smtpCfg.secure);
  return nodemailer.createTransport({
    host: String(smtpCfg.host || '').trim(),
    port,
    secure,
    requireTLS: port === 587 && !secure,
    auth: {
      user: String(smtpCfg.user || '').trim(),
      pass: String(smtpCfg.pass || '').trim(),
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
}

/**
 * Renders responsive HTML and plain-text email bodies for any notification type.
 */
export function renderNotificationEmail({ type, title, message, createdAt = new Date() }) {
  const meta = TEMPLATE_META[type] || {
    badge: 'Society Notice',
    accent: '#1e3a8a',
    guidance: 'Log in to the Society Financial Management System for details.',
  };

  const formattedDate = new Date(createdAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const subject = `[${SOCIETY_NAME}] ${title}`;

  const text = [
    `${SOCIETY_NAME} — ${meta.badge}`,
    `Date: ${formattedDate} IST`,
    '',
    title,
    message,
    '',
    meta.guidance,
    '',
    'This is an automated message. Do not reply with passwords or sensitive information.',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:16px;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;">
    <tr>
      <td style="padding:18px 24px;background-color:#0f172a;color:#ffffff;">
        <div style="font-size:15px;font-weight:700;">${escapeHtml(SOCIETY_NAME)}</div>
        <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">${escapeHtml(formattedDate)} IST</div>
      </td>
    </tr>
    <tr>
      <td style="padding:22px 24px;">
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:600;color:#ffffff;background-color:${meta.accent};">
          ${escapeHtml(meta.badge)}
        </span>
        <h2 style="margin:14px 0 8px;font-size:17px;color:#0f172a;">${escapeHtml(title)}</h2>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.55;color:#334155;">${escapeHtml(message)}</p>
        <div style="padding:12px 14px;border-radius:8px;background-color:#f8fafc;border:1px solid #e2e8f0;font-size:12px;color:#475569;">
          ${escapeHtml(meta.guidance)}
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 24px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
        Automated notification. Please do not share passwords, tokens, or private details via email.
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

/**
 * Sends a notification email safely. Never throws and never exposes SMTP credentials.
 * Returns { status: 'SENT' | 'SKIPPED' | 'FAILED', errorSummary: string | null }.
 */
export async function sendNotificationEmail(
  { to, type, title, message, createdAt = new Date() },
  { transporter = null, smtpCfg = config.smtp } = {}
) {
  if (!to || typeof to !== 'string' || !to.includes('@')) {
    return { status: 'SKIPPED', errorSummary: 'Missing or invalid recipient email' };
  }

  if (!transporter && !isSmtpConfigured(smtpCfg)) {
    return { status: 'SKIPPED', errorSummary: 'SMTP not configured' };
  }

  try {
    const activeTransporter = transporter || createSmtpTransporter(smtpCfg);
    const { subject, text, html } = renderNotificationEmail({ type, title, message, createdAt });

    const info = await activeTransporter.sendMail({
      from: smtpCfg.from || 'no-reply@society-finance.local',
      to,
      subject,
      text,
      html,
    });

    if (Array.isArray(info?.rejected) && info.rejected.length > 0 && (!info.accepted || info.accepted.length === 0)) {
      return { status: 'FAILED', errorSummary: 'SMTP server rejected recipient address' };
    }

    return { status: 'SENT', errorSummary: null };
  } catch (err) {
    return { status: 'FAILED', errorSummary: sanitizeSmtpError(err, smtpCfg) };
  }
}

/**
 * Verifies SMTP server connectivity using Nodemailer's verify() without exposing credentials.
 */
export async function verifySmtpConnection({ transporter = null, smtpCfg = config.smtp } = {}) {
  if (!transporter && !isSmtpConfigured(smtpCfg)) {
    return {
      configured: false,
      verified: false,
      errorSummary: 'SMTP credentials are not configured in backend/.env',
    };
  }

  try {
    const activeTransporter = transporter || createSmtpTransporter(smtpCfg);
    await activeTransporter.verify();
    return {
      configured: true,
      verified: true,
      errorSummary: null,
    };
  } catch (err) {
    return {
      configured: true,
      verified: false,
      errorSummary: sanitizeSmtpError(err, smtpCfg),
    };
  }
}

/**
 * Sends exactly ONE explicit SMTP test email using the existing Nodemailer configuration.
 * Never invents a recipient and never sends bulk emails.
 */
export async function sendTestEmail(
  { to, transporter = null, smtpCfg = config.smtp } = {}
) {
  if (!to || typeof to !== 'string' || !to.includes('@')) {
    return { status: 'SKIPPED', messageId: null, errorSummary: 'Explicit valid recipient email is required' };
  }
  if (!transporter && !isSmtpConfigured(smtpCfg)) {
    return { status: 'SKIPPED', messageId: null, errorSummary: 'SMTP not configured' };
  }

  const subject = 'Society Financial Management – SMTP Test Email';
  const text = [
    'Hello,',
    '',
    'This is a test email from the Society Financial Management System.',
    '',
    'Gmail SMTP authentication and email delivery testing are being performed successfully.',
    '',
    'Regards,',
    'Society Financial Management System',
  ].join('\n');

  try {
    const activeTransporter = transporter || createSmtpTransporter(smtpCfg);
    const info = await activeTransporter.sendMail({
      from: String(smtpCfg.from || smtpCfg.user || 'no-reply@society-finance.local').trim(),
      to: to.trim(),
      subject,
      text,
    });
    return {
      status: 'SENT',
      messageId: info?.messageId || null,
      accepted: info?.accepted || [],
      errorSummary: null,
    };
  } catch (err) {
    return {
      status: 'FAILED',
      messageId: null,
      accepted: [],
      errorSummary: sanitizeSmtpError(err, smtpCfg),
    };
  }
}
