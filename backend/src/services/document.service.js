import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import pool from '../config/db.js';
import { config } from '../config/env.js';
import { createAuditLog } from '../models/audit.model.js';
import {
  archiveDocumentById,
  deleteDocumentById,
  findDocumentById,
  getDocumentSummaryStats,
  insertDocument,
  listDocumentActivity,
  listDocuments,
  updateDocumentMetadata,
  verifyLinkedEntityExists,
} from '../models/document.model.js';
import { ApiError } from '../utils/ApiError.js';
import {
  resolveSafeStoragePath,
  validateUploadedFileSignature,
} from '../utils/fileSecurity.js';
import { ROLES } from '../utils/roles.js';

function formatDocument(row) {
  return {
    id: Number(row.id),
    documentUuid: row.document_uuid,
    title: row.title,
    description: row.description || null,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    fileSize: Number(row.file_size),
    category: row.category,
    uploadedBy: Number(row.uploaded_by),
    uploaderName: row.uploader_name || null,
    linkedEntityType: row.linked_entity_type,
    linkedEntityId: row.linked_entity_id !== null ? Number(row.linked_entity_id) : null,
    visibility: row.visibility,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at || null,
  };
}

export function assertCanAccessDocument(doc, user, action = 'VIEW') {
  if (!doc) {
    throw new ApiError(404, 'Document not found');
  }

  if (user.role === ROLES.ADMIN) {
    return;
  }

  if (doc.status === 'ARCHIVED') {
    throw new ApiError(403, 'Archived documents can only be accessed by ADMIN');
  }

  if (user.role === ROLES.TREASURER) {
    if (action === 'DELETE') {
      throw new ApiError(403, 'Forbidden: only ADMIN can delete documents');
    }
    return;
  }

  if (user.role === ROLES.COMMITTEE_MEMBER) {
    if (action === 'EDIT' || action === 'ARCHIVE' || action === 'DELETE') {
      throw new ApiError(403, 'Forbidden: committee members have read-only document access');
    }
    return;
  }

  // RESIDENT object-level access check
  if (action !== 'VIEW' && action !== 'PREVIEW' && action !== 'DOWNLOAD') {
    throw new ApiError(403, 'Forbidden: residents cannot modify or delete documents');
  }

  const isPublicSociety = doc.visibility === 'PUBLIC_SOCIETY';
  const isOwnUpload = Number(doc.uploaded_by) === Number(user.id);
  const isOwnReceipt =
    doc.linked_entity_type === 'MAINTENANCE_PAYMENT' &&
    doc.linked_family_user_id !== null &&
    Number(doc.linked_family_user_id) === Number(user.id);

  if (!isPublicSociety && !isOwnUpload && !isOwnReceipt) {
    throw new ApiError(403, 'Forbidden: you do not have permission to access this document');
  }
}

export async function uploadDocumentService({ file, body, user, ipAddress = null }, deps = {}) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new ApiError(400, 'A file is required');
  }

  if (file.size > config.documents.maxFileSizeBytes) {
    throw new ApiError(
      400,
      `File size exceeds maximum allowed limit (${Math.round(config.documents.maxFileSizeBytes / (1024 * 1024))} MB)`
    );
  }

  const sig = validateUploadedFileSignature({
    originalname: file.originalname,
    mimetype: file.mimetype,
    buffer: file.buffer,
  });
  if (!sig.valid) {
    throw new ApiError(400, sig.reason);
  }

  const linkedEntityType = body.linkedEntityType || 'NONE';
  const linkedEntityId = linkedEntityType !== 'NONE' ? Number(body.linkedEntityId) : null;

  if (linkedEntityType !== 'NONE') {
    const checkLinked = deps.verifyLinkedEntityExists || verifyLinkedEntityExists;
    const linkedCheck = await checkLinked(linkedEntityType, linkedEntityId);
    if (!linkedCheck.exists) {
      throw new ApiError(404, `Linked ${linkedEntityType} record #${linkedEntityId} not found`);
    }
  }

  const documentUuid = crypto.randomUUID();
  const storedFilename = `${documentUuid}${sig.extension}`;
  const storageDir = deps.storageDir || config.documents.storageDir;
  const fullPath = resolveSafeStoragePath(storageDir, storedFilename);

  await fs.mkdir(storageDir, { recursive: true });
  await fs.writeFile(fullPath, file.buffer, { mode: 0o640 });

  const dbPool = deps.pool || pool;
  const connection = await dbPool.getConnection();
  try {
    await connection.beginTransaction();

    const docId = await (deps.insertDocument || insertDocument)(
      {
        documentUuid,
        title: body.title,
        description: body.description,
        originalFilename: sig.sanitizedFilename,
        storedFilename,
        storagePath: storedFilename,
        mimeType: sig.mimeType,
        fileSize: file.buffer.length,
        category: body.category || 'OTHER',
        uploadedBy: user.id,
        linkedEntityType,
        linkedEntityId,
        visibility: body.visibility || 'PRIVATE_FINANCE',
      },
      connection
    );

    await (deps.createAuditLog || createAuditLog)(
      {
        userId: user.id,
        action: 'UPLOAD_DOCUMENT',
        entityType: 'documents',
        entityId: docId,
        oldValues: null,
        newValues: {
          documentUuid,
          title: body.title,
          category: body.category,
          mimeType: sig.mimeType,
          fileSize: file.buffer.length,
          linkedEntityType,
          linkedEntityId,
        },
        ipAddress,
      },
      connection
    );

    await connection.commit();
    const created = await (deps.findDocumentById || findDocumentById)(docId);
    return formatDocument(created);
  } catch (err) {
    await connection.rollback();
    await fs.unlink(fullPath).catch(() => {});
    throw err;
  } finally {
    connection.release();
  }
}

export async function listDocumentsService({ query, user }) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const category = query.category ? String(query.category).toUpperCase() : null;
  const status = query.status ? String(query.status).toUpperCase() : null;
  const search = typeof query.search === 'string' && query.search.trim() !== '' ? query.search.trim() : null;
  const linkedEntityType = query.linkedEntityType ? String(query.linkedEntityType).toUpperCase() : null;
  const linkedEntityId = query.linkedEntityId ? Number(query.linkedEntityId) : null;
  const startDate = query.startDate ? String(query.startDate) : null;
  const endDate = query.endDate ? String(query.endDate) : null;

  const [{ rows, total }, summary] = await Promise.all([
    listDocuments({
      user,
      page,
      limit,
      category,
      status,
      search,
      linkedEntityType,
      linkedEntityId,
      startDate,
      endDate,
    }),
    getDocumentSummaryStats(user),
  ]);

  return {
    documents: rows.map(formatDocument),
    summary,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getDocumentDetailsService({ documentId, user }) {
  const doc = await findDocumentById(documentId);
  assertCanAccessDocument(doc, user, 'VIEW');
  const activity =
    user.role === ROLES.ADMIN || user.role === ROLES.TREASURER
      ? await listDocumentActivity(documentId, 20)
      : [];

  return {
    document: formatDocument(doc),
    activity: activity.map((a) => ({
      id: Number(a.id),
      action: a.action,
      userId: a.user_id !== null ? Number(a.user_id) : null,
      actorName: a.actor_name || 'System',
      createdAt: a.created_at,
    })),
  };
}

export async function getDocumentFileForResponse({ documentId, user, mode = 'DOWNLOAD', ipAddress = null }) {
  const doc = await findDocumentById(documentId);
  assertCanAccessDocument(doc, user, mode === 'PREVIEW' ? 'PREVIEW' : 'DOWNLOAD');

  const fullPath = resolveSafeStoragePath(config.documents.storageDir, doc.stored_filename);
  let buffer;
  try {
    buffer = await fs.readFile(fullPath);
  } catch {
    throw new ApiError(404, 'Stored document file not found on server');
  }

  await createAuditLog({
    userId: user.id,
    action: mode === 'PREVIEW' ? 'PREVIEW_DOCUMENT' : 'DOWNLOAD_DOCUMENT',
    entityType: 'documents',
    entityId: doc.id,
    oldValues: null,
    newValues: { documentUuid: doc.document_uuid, mode },
    ipAddress,
  });

  return {
    buffer,
    mimeType: doc.mime_type,
    originalFilename: doc.original_filename,
  };
}

export async function updateDocumentService({ documentId, body, user, ipAddress = null }) {
  const doc = await findDocumentById(documentId);
  assertCanAccessDocument(doc, user, 'EDIT');

  const nextFields = {};
  if (body.title !== undefined) nextFields.title = body.title.trim();
  if (body.description !== undefined) nextFields.description = body.description;
  if (body.category !== undefined) nextFields.category = body.category.trim().toUpperCase();
  if (body.visibility !== undefined) nextFields.visibility = body.visibility.trim().toUpperCase();

  await updateDocumentMetadata(documentId, nextFields);
  await createAuditLog({
    userId: user.id,
    action: 'UPDATE_DOCUMENT_METADATA',
    entityType: 'documents',
    entityId: documentId,
    oldValues: {
      title: doc.title,
      category: doc.category,
      visibility: doc.visibility,
    },
    newValues: nextFields,
    ipAddress,
  });

  const updated = await findDocumentById(documentId);
  return formatDocument(updated);
}

export async function archiveDocumentService({ documentId, user, ipAddress = null }) {
  const doc = await findDocumentById(documentId);
  assertCanAccessDocument(doc, user, 'ARCHIVE');

  if (doc.status === 'ARCHIVED') {
    return formatDocument(doc);
  }

  await archiveDocumentById(documentId);
  await createAuditLog({
    userId: user.id,
    action: 'ARCHIVE_DOCUMENT',
    entityType: 'documents',
    entityId: documentId,
    oldValues: { status: doc.status },
    newValues: { status: 'ARCHIVED' },
    ipAddress,
  });

  const updated = await findDocumentById(documentId);
  return formatDocument(updated);
}

export async function deleteDocumentService({ documentId, user, ipAddress = null }) {
  const doc = await findDocumentById(documentId);
  assertCanAccessDocument(doc, user, 'DELETE');

  const fullPath = resolveSafeStoragePath(config.documents.storageDir, doc.stored_filename);
  await deleteDocumentById(documentId);
  await fs.unlink(fullPath).catch(() => {});

  await createAuditLog({
    userId: user.id,
    action: 'DELETE_DOCUMENT',
    entityType: 'documents',
    entityId: documentId,
    oldValues: {
      documentUuid: doc.document_uuid,
      title: doc.title,
      originalFilename: doc.original_filename,
    },
    newValues: null,
    ipAddress,
  });

  return { deletedId: documentId };
}
