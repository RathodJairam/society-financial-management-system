import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  detectMimeFromBuffer,
  resolveSafeStoragePath,
  sanitizeOriginalFilename,
  validateUploadedFileSignature,
} from '../src/utils/fileSecurity.js';
import { assertCanAccessDocument } from '../src/services/document.service.js';

test('detectMimeFromBuffer validates PDF, PNG, JPEG magic bytes and rejects HTML/SVG/EXE', () => {
  assert.equal(detectMimeFromBuffer(Buffer.from('%PDF-1.4\n...')), 'application/pdf');
  assert.equal(
    detectMimeFromBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])),
    'image/png'
  );
  assert.equal(detectMimeFromBuffer(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(detectMimeFromBuffer(Buffer.from('<html><script>alert(1)</script></html>')), null);
  assert.equal(detectMimeFromBuffer(Buffer.from('<svg onload="alert(1)">')), null);
});

test('validateUploadedFileSignature blocks invalid extensions and MIME spoofing', () => {
  const htmlAsPdf = validateUploadedFileSignature({
    originalname: 'evil.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('<html><body>spoofed</body></html>'),
  });
  assert.equal(htmlAsPdf.valid, false);
  assert.match(htmlAsPdf.reason, /signature/i);

  const svgFile = validateUploadedFileSignature({
    originalname: 'vector.svg',
    mimetype: 'image/svg+xml',
    buffer: Buffer.from('<svg></svg>'),
  });
  assert.equal(svgFile.valid, false);

  const validPdf = validateUploadedFileSignature({
    originalname: '../../invoice.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\n1 0 obj\n'),
  });
  assert.equal(validPdf.valid, true);
  assert.equal(validPdf.mimeType, 'application/pdf');
  assert.equal(validPdf.sanitizedFilename, 'invoice.pdf');
});

test('sanitizeOriginalFilename and resolveSafeStoragePath prevent directory traversal', () => {
  assert.equal(sanitizeOriginalFilename('../../etc/passwd'), 'passwd');
  assert.throws(() => resolveSafeStoragePath('/tmp/docs', '../secret.pdf'), /Invalid|traversal/i);
  const safe = resolveSafeStoragePath('/tmp/docs', 'uuid-123.pdf');
  assert.equal(safe, path.resolve('/tmp/docs/uuid-123.pdf'));
});

test('assertCanAccessDocument enforces object-level RBAC across all 4 roles', () => {
  const invoiceDoc = {
    id: 1,
    uploaded_by: 2,
    linked_entity_type: 'EXPENSE',
    linked_family_user_id: null,
    visibility: 'PRIVATE_FINANCE',
    status: 'ACTIVE',
  };
  const residentOwnReceipt = {
    id: 2,
    uploaded_by: 2,
    linked_entity_type: 'MAINTENANCE_PAYMENT',
    linked_family_user_id: 4,
    visibility: 'RESIDENT_OWN',
    status: 'ACTIVE',
  };
  const archivedDoc = { ...invoiceDoc, id: 3, status: 'ARCHIVED' };

  // ADMIN can access and delete active or archived
  assert.doesNotThrow(() => assertCanAccessDocument(archivedDoc, { id: 1, role: 'ADMIN' }, 'DELETE'));

  // TREASURER cannot delete or access archived
  assert.throws(() => assertCanAccessDocument(invoiceDoc, { id: 2, role: 'TREASURER' }, 'DELETE'), /only ADMIN/i);
  assert.throws(() => assertCanAccessDocument(archivedDoc, { id: 2, role: 'TREASURER' }, 'VIEW'), /Archived/i);

  // COMMITTEE_MEMBER is read-only
  assert.doesNotThrow(() => assertCanAccessDocument(invoiceDoc, { id: 3, role: 'COMMITTEE_MEMBER' }, 'VIEW'));
  assert.throws(() => assertCanAccessDocument(invoiceDoc, { id: 3, role: 'COMMITTEE_MEMBER' }, 'EDIT'), /read-only/i);

  // RESIDENT: can view own linked receipt, blocked from confidential invoice and another resident's receipt
  assert.doesNotThrow(() => assertCanAccessDocument(residentOwnReceipt, { id: 4, role: 'RESIDENT' }, 'DOWNLOAD'));
  assert.throws(() => assertCanAccessDocument(residentOwnReceipt, { id: 5, role: 'RESIDENT' }, 'DOWNLOAD'), /permission/i);
  assert.throws(() => assertCanAccessDocument(invoiceDoc, { id: 4, role: 'RESIDENT' }, 'VIEW'), /permission/i);
});
