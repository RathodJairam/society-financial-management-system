import {
  changeFamilyStatus,
  createFamily,
  getFamilies,
  getFamilyById,
  updateFamily,
} from '../services/family.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getActor(req) {
  return {
    id: req.user.id,
    ipAddress: req.ip || null,
  };
}

export const create = asyncHandler(async (req, res) => {
  const family = await createFamily(req.body, getActor(req));
  res.status(201).json({
    success: true,
    message: 'Family registered successfully',
    data: { family },
  });
});

export const list = asyncHandler(async (req, res) => {
  const result = await getFamilies(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getById = asyncHandler(async (req, res) => {
  const family = await getFamilyById(req.params.id);
  res.status(200).json({
    success: true,
    data: { family },
  });
});

export const update = asyncHandler(async (req, res) => {
  const family = await updateFamily(req.params.id, req.body, getActor(req));
  res.status(200).json({
    success: true,
    message: 'Family updated successfully',
    data: { family },
  });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const family = await changeFamilyStatus(req.params.id, req.body.isActive, getActor(req));
  res.status(200).json({
    success: true,
    message: `Family ${family.isActive ? 'activated' : 'deactivated'} successfully`,
    data: { family },
  });
});
