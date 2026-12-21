import { ApiError } from '../utils/ApiError.js';

const VALID_FLAT_TYPES = ['1BHK', '2BHK', '3BHK', '4BHK', 'SHOP'];
const VALID_OCCUPANCY = ['OCCUPIED_OWNER', 'OCCUPIED_TENANT', 'VACANT'];

export function validateFlatIdParam(req, _res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return next(new ApiError(400, 'Invalid flat ID'));
  }
  req.params.id = id;
  next();
}

export function validateCreateFlat(req, _res, next) {
  const { wing, flatNumber, floorNumber, flatType, areaSqft, monthlyMaintenanceBase, occupancyStatus } =
    req.body || {};

  const missing = [];
  if (typeof wing !== 'string' || wing.trim() === '') missing.push('wing');
  if (typeof flatNumber !== 'string' || flatNumber.trim() === '') missing.push('flatNumber');
  if (floorNumber === undefined || !Number.isInteger(Number(floorNumber))) missing.push('floorNumber');
  if (areaSqft === undefined || Number(areaSqft) <= 0 || Number.isNaN(Number(areaSqft))) missing.push('areaSqft');
  if (
    monthlyMaintenanceBase === undefined ||
    Number(monthlyMaintenanceBase) < 0 ||
    Number.isNaN(Number(monthlyMaintenanceBase))
  ) {
    missing.push('monthlyMaintenanceBase');
  }

  if (missing.length > 0) {
    return next(
      new ApiError(400, `Invalid or missing field(s): ${missing.join(', ')}`, {
        missingFields: missing,
      })
    );
  }

  if (flatType !== undefined && !VALID_FLAT_TYPES.includes(String(flatType).toUpperCase())) {
    return next(new ApiError(400, `flatType must be one of: ${VALID_FLAT_TYPES.join(', ')}`));
  }

  if (occupancyStatus !== undefined && !VALID_OCCUPANCY.includes(String(occupancyStatus).toUpperCase())) {
    return next(new ApiError(400, `occupancyStatus must be one of: ${VALID_OCCUPANCY.join(', ')}`));
  }

  next();
}

export function validateUpdateFlat(req, _res, next) {
  const body = req.body || {};
  const allowed = [
    'wing',
    'flatNumber',
    'floorNumber',
    'flatType',
    'areaSqft',
    'monthlyMaintenanceBase',
    'occupancyStatus',
  ];

  const hasAny = allowed.some((key) => body[key] !== undefined);
  if (!hasAny) {
    return next(new ApiError(400, 'Provide at least one flat field to update'));
  }

  if (body.wing !== undefined && (typeof body.wing !== 'string' || body.wing.trim() === '')) {
    return next(new ApiError(400, 'wing must be a non-empty string'));
  }
  if (body.flatNumber !== undefined && (typeof body.flatNumber !== 'string' || body.flatNumber.trim() === '')) {
    return next(new ApiError(400, 'flatNumber must be a non-empty string'));
  }
  if (body.floorNumber !== undefined && !Number.isInteger(Number(body.floorNumber))) {
    return next(new ApiError(400, 'floorNumber must be an integer'));
  }
  if (body.areaSqft !== undefined && (Number.isNaN(Number(body.areaSqft)) || Number(body.areaSqft) <= 0)) {
    return next(new ApiError(400, 'areaSqft must be greater than 0'));
  }
  if (
    body.monthlyMaintenanceBase !== undefined &&
    (Number.isNaN(Number(body.monthlyMaintenanceBase)) || Number(body.monthlyMaintenanceBase) < 0)
  ) {
    return next(new ApiError(400, 'monthlyMaintenanceBase must be >= 0'));
  }
  if (body.flatType !== undefined && !VALID_FLAT_TYPES.includes(String(body.flatType).toUpperCase())) {
    return next(new ApiError(400, `flatType must be one of: ${VALID_FLAT_TYPES.join(', ')}`));
  }
  if (body.occupancyStatus !== undefined && !VALID_OCCUPANCY.includes(String(body.occupancyStatus).toUpperCase())) {
    return next(new ApiError(400, `occupancyStatus must be one of: ${VALID_OCCUPANCY.join(', ')}`));
  }

  next();
}
