import { createFlat, getFlatById, getFlats, updateFlat } from '../services/flat.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getActor(req) {
  return {
    id: req.user.id,
    ipAddress: req.ip || null,
  };
}

export const create = asyncHandler(async (req, res) => {
  const flat = await createFlat(req.body, getActor(req));
  res.status(201).json({
    success: true,
    message: 'Flat created successfully',
    data: { flat },
  });
});

export const list = asyncHandler(async (req, res) => {
  const result = await getFlats(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getById = asyncHandler(async (req, res) => {
  const flat = await getFlatById(req.params.id);
  res.status(200).json({
    success: true,
    data: { flat },
  });
});

export const update = asyncHandler(async (req, res) => {
  const flat = await updateFlat(req.params.id, req.body, getActor(req));
  res.status(200).json({
    success: true,
    message: 'Flat updated successfully',
    data: { flat },
  });
});
