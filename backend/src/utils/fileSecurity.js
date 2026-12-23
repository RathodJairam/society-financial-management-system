import path from 'node:path';

const ALLOWED_EXTENSION_TO_MIME = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

/**
 * Inspects leading magic bytes of a Buffer to determine true file type.
 * Returns 'application/pdf' | 'image/png' | 'image/jpeg' | null.
 */
export function detectMimeFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    return null;
  }

  // %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    (buffer.length < 5 || buffer[4] === 0x2d)
  ) {
    return 'application/pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  return null;
}

/**
 * Validates extension, declared MIME, and actual magic-byte signature.
 */
export function validateUploadedFileSignature({ originalname, mimetype, buffer }) {
  const safeBase = sanitizeOriginalFilename(originalname);
  const ext = path.extname(safeBase).toLowerCase();
  const expectedMime = ALLOWED_EXTENSION_TO_MIME[ext];

  if (!expectedMime) {
    return { valid: false, reason: 'Only PDF, JPG, JPEG, and PNG files are allowed.' };
  }

  const detectedMime = detectMimeFromBuffer(buffer);
  if (!detectedMime) {
    return { valid: false, reason: 'File content does not match a valid PDF, JPEG, or PNG signature.' };
  }

  if (detectedMime !== expectedMime) {
    return { valid: false, reason: 'File extension does not match actual file content (possible MIME spoofing).' };
  }

  const normalizedDeclared = String(mimetype || '').toLowerCase();
  if (
    normalizedDeclared &&
    normalizedDeclared !== 'application/octet-stream' &&
    normalizedDeclared !== detectedMime &&
    !(detectedMime === 'image/jpeg' && normalizedDeclared === 'image/jpg')
  ) {
    return { valid: false, reason: 'Declared MIME type does not match actual file content.' };
  }

  return {
    valid: true,
    mimeType: detectedMime,
    extension: ext === '.jpeg' ? '.jpg' : ext,
    sanitizedFilename: safeBase,
  };
}

/**
 * Strips path segments and unsafe characters from an uploaded filename.
 */
export function sanitizeOriginalFilename(filename) {
  const base = path.basename(String(filename || 'document'));
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return (cleaned || 'document').slice(0, 200);
}

/**
 * Resolves a stored filename strictly inside storageDir, preventing directory traversal.
 */
export function resolveSafeStoragePath(storageDir, storedFilename) {
  const root = path.resolve(storageDir);
  const base = path.basename(String(storedFilename || ''));
  if (!base || base !== storedFilename || base.includes('..')) {
    throw new Error('Invalid storage filename');
  }
  const resolved = path.resolve(root, base);
  if (!resolved.startsWith(`${root}${path.sep}`)) {
    throw new Error('Path traversal attempt detected');
  }
  return resolved;
}
