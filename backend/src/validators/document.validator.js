import { ApiError } from '../utils/ApiError.js';

export const VALID_CATEGORIES = [
  'MAINTENANCE_RECEIPT',
  'EXPENSE_INVOICE',
  'PAYMENT_PROOF',
  'VENDOR_QUOTATION',
  'FINANCIAL_STATEMENT',
  'BUDGET_DOCUMENT',
  'SOCIETY_DOCUMENT',
  'OTHER',
];

export const VALID_LINKED_ENTITY_TYPES = [
  'NONE',
  'MAINTENANCE_PAYMENT',
  'EXPENSE',
  'EXPENSE_REQUEST',
  'BUDGET',
];

export const VALID_VISIBILITIES = [
  'PRIVATE_FINANCE',
  'COMMITTEE',
  'RESIDENT_OWN',
  'PUBLIC_SOCIETY',
];

export const VALID_STATUSES = ['ACTIVE', 'ARCHIVED'];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function validateDocumentIdParam(req, _res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return next(new ApiError(400, 'Invalid document ID'));
  }
  req.params.id = id;
  next();
}

export function validateListDocumentsQuery(req, _res, next) {
  const { page, limit, category, status, linkedEntityType, linkedEntityId, startDate, endDate } =
    req.query || {};

  if (page !== undefined && page !== '' && (!Number.isInteger(Number(page)) || Number(page) <= 0)) {
    return next(new ApiError(400, 'page must be a positive integer'));
  }
  if (
    limit !== undefined &&
    limit !== '' &&
    (!Number.isInteger(Number(limit)) || Number(limit) <= 0 || Number(limit) > 100)
  ) {
    return next(new ApiError(400, 'limit must be between 1 and 100'));
  }
  if (category !== undefined && category !== '' && !VALID_CATEGORIES.includes(String(category).toUpperCase())) {
    return next(new ApiError(400, `category must be one of: ${VALID_CATEGORIES.join(', ')}`));
  }
  if (status !== undefined && status !== '' && !VALID_STATUSES.includes(String(status).toUpperCase())) {
    return next(new ApiError(400, `status must be one of: ${VALID_STATUSES.join(', ')}`));
  }
  if (
    linkedEntityType !== undefined &&
    linkedEntityType !== '' &&
    !VALID_LINKED_ENTITY_TYPES.includes(String(linkedEntityType).toUpperCase())
  ) {
    return next(new ApiError(400, `linkedEntityType must be one of: ${VALID_LINKED_ENTITY_TYPES.join(', ')}`));
  }
  if (
    linkedEntityId !== undefined &&
    linkedEntityId !== '' &&
    (!Number.isInteger(Number(linkedEntityId)) || Number(linkedEntityId) <= 0)
  ) {
    return next(new ApiError(400, 'linkedEntityId must be a positive integer'));
  }
  if (startDate !== undefined && startDate !== '' && !DATE_REGEX.test(String(startDate))) {
    return next(new ApiError(400, 'startDate must be in YYYY-MM-DD format'));
  }
  if (endDate !== undefined && endDate !== '' && !DATE_REGEX.test(String(endDate))) {
    return next(new ApiError(400, 'endDate must be in YYYY-MM-DD format'));
  }

  next();
}

export function validateUploadMetadata(req, _res, next) {
  const { title, description, category, linkedEntityType, linkedEntityId, visibility } = req.body || {};

  if (typeof title !== 'string' || title.trim() === '' || title.trim().length > 150) {
    return next(new ApiError(400, 'title is required (max 150 characters)'));
  }
  if (description !== undefined && description !== null && String(description).length > 500) {
    return next(new ApiError(400, 'description must be 500 characters or fewer'));
  }

  const cat = category ? String(category).trim().toUpperCase() : 'OTHER';
  if (!VALID_CATEGORIES.includes(cat)) {
    return next(new ApiError(400, `category must be one of: ${VALID_CATEGORIES.join(', ')}`));
  }

  const linkType = linkedEntityType ? String(linkedEntityType).trim().toUpperCase() : 'NONE';
  if (!VALID_LINKED_ENTITY_TYPES.includes(linkType)) {
    return next(new ApiError(400, `linkedEntityType must be one of: ${VALID_LINKED_ENTITY_TYPES.join(', ')}`));
  }

  if (linkType !== 'NONE') {
    const eid = Number(linkedEntityId);
    if (!Number.isInteger(eid) || eid <= 0) {
      return next(new ApiError(400, 'linkedEntityId must be a positive integer when linking a record'));
    }
  }

  const vis = visibility ? String(visibility).trim().toUpperCase() : 'PRIVATE_FINANCE';
  if (!VALID_VISIBILITIES.includes(vis)) {
    return next(new ApiError(400, `visibility must be one of: ${VALID_VISIBILITIES.join(', ')}`));
  }

  req.body.title = title.trim();
  req.body.category = cat;
  req.body.linkedEntityType = linkType;
  req.body.visibility = vis;
  next();
}

export function validateUpdateDocument(req, _res, next) {
  const body = req.body || {};
  const allowed = ['title', 'description', 'category', 'visibility'];
  if (!allowed.some((k) => body[k] !== undefined)) {
    return next(new ApiError(400, 'Provide at least one field to update: title, description, category, or visibility'));
  }
  if (body.title !== undefined && (typeof body.title !== 'string' || body.title.trim() === '' || body.title.trim().length > 150)) {
    return next(new ApiError(400, 'title must be a non-empty string (max 150 characters)'));
  }
  if (body.description !== undefined && body.description !== null && String(body.description).length > 500) {
    return next(new ApiError(400, 'description must be 500 characters or fewer'));
  }
  if (body.category !== undefined && !VALID_CATEGORIES.includes(String(body.category).trim().toUpperCase())) {
    return next(new ApiError(400, `category must be one of: ${VALID_CATEGORIES.join(', ')}`));
  }
  if (body.visibility !== undefined && !VALID_VISIBILITIES.includes(String(body.visibility).trim().toUpperCase())) {
    return next(new ApiError(400, `visibility must be one of: ${VALID_VISIBILITIES.join(', ')}`));
  }
  next();
}
