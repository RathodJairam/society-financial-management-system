import pool from '../config/db.js';
import { ROLES } from '../utils/roles.js';

export async function insertDocument(doc, connection = pool) {
  const [result] = await connection.query(
    `INSERT INTO documents (
       document_uuid,
       title,
       description,
       original_filename,
       stored_filename,
       storage_path,
       mime_type,
       file_size,
       category,
       uploaded_by,
       linked_entity_type,
       linked_entity_id,
       visibility,
       status
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')`,
    [
      doc.documentUuid,
      doc.title,
      doc.description || null,
      doc.originalFilename,
      doc.storedFilename,
      doc.storagePath,
      doc.mimeType,
      doc.fileSize,
      doc.category,
      doc.uploadedBy,
      doc.linkedEntityType || 'NONE',
      doc.linkedEntityId || null,
      doc.visibility || 'PRIVATE_FINANCE',
    ]
  );
  return result.insertId;
}

export async function findDocumentById(id) {
  const [rows] = await pool.query(
    `SELECT
       d.*,
       u.full_name AS uploader_name,
       u.email AS uploader_email,
       fam.user_id AS linked_family_user_id
     FROM documents d
     INNER JOIN users u ON d.uploaded_by = u.id
     LEFT JOIN maintenance_payments mp
       ON d.linked_entity_type = 'MAINTENANCE_PAYMENT' AND d.linked_entity_id = mp.id
     LEFT JOIN families fam
       ON mp.family_id = fam.id
     WHERE d.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

function buildRoleVisibilityClause(user) {
  if (user.role === ROLES.ADMIN || user.role === ROLES.TREASURER) {
    return { clause: '1 = 1', params: [] };
  }
  if (user.role === ROLES.COMMITTEE_MEMBER) {
    return { clause: "d.status = 'ACTIVE'", params: [] };
  }
  // RESIDENT: only ACTIVE public society docs, own uploads, or own family's linked maintenance payment receipts
  return {
    clause: `(d.status = 'ACTIVE' AND (
      d.visibility = 'PUBLIC_SOCIETY'
      OR d.uploaded_by = ?
      OR (d.linked_entity_type = 'MAINTENANCE_PAYMENT' AND fam.user_id = ?)
    ))`,
    params: [user.id, user.id],
  };
}

export async function listDocuments({
  user,
  page = 1,
  limit = 20,
  category = null,
  status = null,
  search = null,
  linkedEntityType = null,
  linkedEntityId = null,
  startDate = null,
  endDate = null,
}) {
  const offset = (page - 1) * limit;
  const vis = buildRoleVisibilityClause(user);
  const conditions = [vis.clause];
  const params = [...vis.params];

  if (category) {
    conditions.push('d.category = ?');
    params.push(category);
  }
  if (status) {
    conditions.push('d.status = ?');
    params.push(status);
  } else if (user.role !== ROLES.ADMIN) {
    conditions.push("d.status = 'ACTIVE'");
  }
  if (search) {
    conditions.push('(d.title LIKE ? OR d.original_filename LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like);
  }
  if (linkedEntityType) {
    conditions.push('d.linked_entity_type = ?');
    params.push(linkedEntityType);
  }
  if (linkedEntityId) {
    conditions.push('d.linked_entity_id = ?');
    params.push(linkedEntityId);
  }
  if (startDate) {
    conditions.push('DATE(d.created_at) >= ?');
    params.push(startDate);
  }
  if (endDate) {
    conditions.push('DATE(d.created_at) <= ?');
    params.push(endDate);
  }

  const whereSql = `WHERE ${conditions.join(' AND ')}`;
  const joinSql = `
    INNER JOIN users u ON d.uploaded_by = u.id
    LEFT JOIN maintenance_payments mp
      ON d.linked_entity_type = 'MAINTENANCE_PAYMENT' AND d.linked_entity_id = mp.id
    LEFT JOIN families fam
      ON mp.family_id = fam.id
  `;

  const [rows] = await pool.query(
    `SELECT
       d.id,
       d.document_uuid,
       d.title,
       d.description,
       d.original_filename,
       d.mime_type,
       d.file_size,
       d.category,
       d.uploaded_by,
       u.full_name AS uploader_name,
       d.linked_entity_type,
       d.linked_entity_id,
       d.visibility,
       d.status,
       d.created_at,
       d.updated_at,
       d.archived_at
     FROM documents d
     ${joinSql}
     ${whereSql}
     ORDER BY d.created_at DESC, d.id DESC
     LIMIT ? OFFSET ?`,
    [...params, Number(limit), Number(offset)]
  );

  const [[countRow]] = await pool.query(
    `SELECT COUNT(*) AS total FROM documents d ${joinSql} ${whereSql}`,
    params
  );

  return {
    rows,
    total: Number(countRow?.total || 0),
  };
}

export async function getDocumentSummaryStats(user) {
  const vis = buildRoleVisibilityClause(user);
  const joinSql = `
    LEFT JOIN maintenance_payments mp
      ON d.linked_entity_type = 'MAINTENANCE_PAYMENT' AND d.linked_entity_id = mp.id
    LEFT JOIN families fam
      ON mp.family_id = fam.id
  `;

  const [rows] = await pool.query(
    `SELECT
       d.category,
       COUNT(*) AS count
     FROM documents d
     ${joinSql}
     WHERE d.status = 'ACTIVE' AND ${vis.clause}
     GROUP BY d.category`,
    vis.params
  );

  const byCategory = {};
  let totalDocuments = 0;
  for (const r of rows) {
    const cnt = Number(r.count || 0);
    byCategory[r.category] = cnt;
    totalDocuments += cnt;
  }

  return {
    totalDocuments,
    totalInvoices: byCategory.EXPENSE_INVOICE || 0,
    maintenanceReceipts: byCategory.MAINTENANCE_RECEIPT || 0,
    byCategory,
  };
}

export async function verifyLinkedEntityExists(entityType, entityId) {
  if (!entityType || entityType === 'NONE') return { exists: true };

  if (entityType === 'MAINTENANCE_PAYMENT') {
    const [rows] = await pool.query(
      `SELECT mp.id, fam.user_id AS family_user_id
       FROM maintenance_payments mp
       INNER JOIN families fam ON mp.family_id = fam.id
       WHERE mp.id = ? LIMIT 1`,
      [entityId]
    );
    return rows[0] ? { exists: true, familyUserId: rows[0].family_user_id } : { exists: false };
  }

  const tableMap = {
    EXPENSE: 'expenses',
    EXPENSE_REQUEST: 'expense_requests',
    BUDGET: 'budgets',
  };
  const table = tableMap[entityType];
  if (!table) return { exists: false };

  const [rows] = await pool.query(`SELECT id FROM ${table} WHERE id = ? LIMIT 1`, [entityId]);
  return { exists: Boolean(rows[0]) };
}

export async function updateDocumentMetadata(id, fields, connection = pool) {
  const sets = [];
  const params = [];
  if (fields.title !== undefined) {
    sets.push('title = ?');
    params.push(fields.title.trim());
  }
  if (fields.description !== undefined) {
    sets.push('description = ?');
    params.push(fields.description === null ? null : String(fields.description).trim());
  }
  if (fields.category !== undefined) {
    sets.push('category = ?');
    params.push(fields.category);
  }
  if (fields.visibility !== undefined) {
    sets.push('visibility = ?');
    params.push(fields.visibility);
  }
  if (!sets.length) return;

  await connection.query(`UPDATE documents SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
}

export async function archiveDocumentById(id, connection = pool) {
  await connection.query(
    `UPDATE documents SET status = 'ARCHIVED', archived_at = NOW() WHERE id = ?`,
    [id]
  );
}

export async function deleteDocumentById(id, connection = pool) {
  await connection.query(`DELETE FROM documents WHERE id = ?`, [id]);
}

export async function listDocumentActivity(documentId, limit = 20) {
  const [rows] = await pool.query(
    `SELECT
       a.id,
       a.action,
       a.user_id,
       u.full_name AS actor_name,
       a.created_at
     FROM audit_logs a
     LEFT JOIN users u ON a.user_id = u.id
     WHERE a.entity_type = 'documents' AND a.entity_id = ?
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT ?`,
    [documentId, Number(limit)]
  );
  return rows;
}
