import { ApiError } from '../utils/ApiError.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_RESIDENT_TYPES = ['OWNER', 'TENANT'];

export function validateFamilyIdParam(req, _res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return next(new ApiError(400, 'Invalid family ID'));
  }
  req.params.id = id;
  next();
}

export function validateCreateFamily(req, _res, next) {
  const { flatId, userId, headName, phone, email, memberCount, residentType, moveInDate } = req.body || {};
  const missing = [];

  if (!Number.isInteger(Number(flatId)) || Number(flatId) <= 0) missing.push('flatId');
  if (typeof headName !== 'string' || headName.trim() === '') missing.push('headName');
  if (typeof phone !== 'string' || phone.trim() === '') missing.push('phone');
  if (typeof moveInDate !== 'string' || !DATE_REGEX.test(moveInDate)) missing.push('moveInDate');

  if (missing.length > 0) {
    return next(
      new ApiError(400, `Invalid or missing field(s): ${missing.join(', ')}`, {
        missingFields: missing,
      })
    );
  }

  if (userId !== undefined && userId !== null && (!Number.isInteger(Number(userId)) || Number(userId) <= 0)) {
    return next(new ApiError(400, 'userId must be a positive integer or null'));
  }

  if (email !== undefined && email !== null && email !== '' && !EMAIL_REGEX.test(String(email).trim())) {
    return next(new ApiError(400, 'Please provide a valid email address'));
  }

  if (memberCount !== undefined && (!Number.isInteger(Number(memberCount)) || Number(memberCount) < 1)) {
    return next(new ApiError(400, 'memberCount must be an integer >= 1'));
  }

  if (residentType !== undefined && !VALID_RESIDENT_TYPES.includes(String(residentType).toUpperCase())) {
    return next(new ApiError(400, `residentType must be one of: ${VALID_RESIDENT_TYPES.join(', ')}`));
  }

  next();
}

export function validateUpdateFamily(req, _res, next) {
  const body = req.body || {};

  if ('isActive' in body || 'is_active' in body) {
    return next(
      new ApiError(400, 'Status cannot be changed via profile update. Use PATCH /api/families/:id/status.')
    );
  }

  const allowed = [
    'flatId',
    'userId',
    'headName',
    'phone',
    'email',
    'memberCount',
    'residentType',
    'moveInDate',
    'moveOutDate',
  ];

  if (!allowed.some((k) => body[k] !== undefined)) {
    return next(new ApiError(400, 'Provide at least one family field to update'));
  }

  if (body.flatId !== undefined && (!Number.isInteger(Number(body.flatId)) || Number(body.flatId) <= 0)) {
    return next(new ApiError(400, 'flatId must be a positive integer'));
  }
  if (body.userId !== undefined && body.userId !== null && (!Number.isInteger(Number(body.userId)) || Number(body.userId) <= 0)) {
    return next(new ApiError(400, 'userId must be a positive integer or null'));
  }
  if (body.headName !== undefined && (typeof body.headName !== 'string' || body.headName.trim() === '')) {
    return next(new ApiError(400, 'headName must be a non-empty string'));
  }
  if (body.phone !== undefined && (typeof body.phone !== 'string' || body.phone.trim() === '')) {
    return next(new ApiError(400, 'phone must be a non-empty string'));
  }
  if (body.email !== undefined && body.email !== null && body.email !== '' && !EMAIL_REGEX.test(String(body.email).trim())) {
    return next(new ApiError(400, 'Please provide a valid email address'));
  }
  if (body.memberCount !== undefined && (!Number.isInteger(Number(body.memberCount)) || Number(body.memberCount) < 1)) {
    return next(new ApiError(400, 'memberCount must be an integer >= 1'));
  }
  if (body.residentType !== undefined && !VALID_RESIDENT_TYPES.includes(String(body.residentType).toUpperCase())) {
    return next(new ApiError(400, `residentType must be one of: ${VALID_RESIDENT_TYPES.join(', ')}`));
  }
  if (body.moveInDate !== undefined && !DATE_REGEX.test(String(body.moveInDate))) {
    return next(new ApiError(400, 'moveInDate must be in YYYY-MM-DD format'));
  }
  if (body.moveOutDate !== undefined && body.moveOutDate !== null && !DATE_REGEX.test(String(body.moveOutDate))) {
    return next(new ApiError(400, 'moveOutDate must be in YYYY-MM-DD format or null'));
  }

  next();
}

export function validateFamilyStatusUpdate(req, _res, next) {
  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean') {
    return next(new ApiError(400, 'isActive must be a boolean (true or false)'));
  }
  next();
}
