import { config } from '../src/config/env.js';
import { isSmtpConfigured, verifySmtpConnection } from '../src/services/email.service.js';

function maskEmail(email) {
  const str = String(email || '').trim();
  const atIdx = str.indexOf('@');
  if (atIdx <= 1) return str ? '***' : '(unset)';
  return `${str[0]}***${str.slice(atIdx)}`;
}

async function main() {
  const { host, port, secure, user, pass, from } = config.smtp;
  const configured = isSmtpConfigured(config.smtp);

  console.log('=== SMTP Diagnostic Check ===');
  console.log(`Host: ${host || '(unset)'}`);
  console.log(`Port: ${port} (secure=${secure})`);
  console.log(`User: ${maskEmail(user)}`);
  console.log(`Pass: ${pass ? `set (${String(pass).trim().length} chars)` : '(unset)'}`);
  console.log(`From: ${from ? 'configured' : '(unset)'}`);

  if (Number(port) === 587 && secure) {
    console.log('WARNING: Port 587 uses STARTTLS and expects SMTP_SECURE=false.');
  }
  if (Number(port) === 465 && !secure) {
    console.log('WARNING: Port 465 uses implicit TLS and expects SMTP_SECURE=true.');
  }

  if (!configured) {
    console.log('RESULT: FAILURE (Missing required SMTP_HOST, SMTP_PORT, SMTP_USER, or SMTP_PASS in backend/.env)');
    process.exitCode = 1;
    return;
  }

  const result = await verifySmtpConnection();
  if (result.verified) {
    console.log('RESULT: SUCCESS — SMTP transporter connected and authenticated.');
    return;
  }

  console.log(`RESULT: FAILURE — ${result.errorSummary}`);
  console.log('Troubleshooting:');
  console.log('1. Ensure 2-Step Verification is enabled on your Google account.');
  console.log('2. Generate a fresh 16-character Google App Password (never use your normal Gmail password).');
  console.log('3. For smtp.gmail.com, use SMTP_PORT=587 and SMTP_SECURE=false.');
  console.log('4. Confirm SMTP_USER matches the exact Gmail account that generated SMTP_PASS.');
  process.exitCode = 1;
}

main().catch((err) => {
  console.error('RESULT: FAILURE —', err?.message || 'Unexpected diagnostic error');
  process.exitCode = 1;
});
