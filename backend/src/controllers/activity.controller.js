import {
  approveActivity,
  changeActivityStatus,
  createActivity,
  getActivities,
  getActivityById,
  getApprovedSocietyActivities,
  rejectActivity,
  updateActivity,
} from '../services/activity.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getActor(req) {
  return {
    id: req.user.id,
    ipAddress: req.ip || null,
  };
}

export const create = asyncHandler(async (req, res) => {
  const activity = await createActivity(req.body, getActor(req));
  res.status(201).json({ success: true, message: 'Activity created successfully', data: { activity } });
});

export const list = asyncHandler(async (req, res) => {
  const result = await getActivities(req.query);
  res.status(200).json({ success: true, data: result });
});

export const getById = asyncHandler(async (req, res) => {
  const activity = await getActivityById(req.params.id);
  res.status(200).json({ success: true, data: { activity } });
});

export const update = asyncHandler(async (req, res) => {
  const activity = await updateActivity(req.params.id, req.body, getActor(req));
  res.status(200).json({ success: true, message: 'Activity updated successfully', data: { activity } });
});

export const approve = asyncHandler(async (req, res) => {
  const activity = await approveActivity(req.params.id, req.body, getActor(req));
  res.status(200).json({ success: true, message: 'Activity approved successfully', data: { activity } });
});

export const reject = asyncHandler(async (req, res) => {
  const activity = await rejectActivity(req.params.id, req.body, getActor(req));
  res.status(200).json({ success: true, message: 'Activity rejected successfully', data: { activity } });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const activity = await changeActivityStatus(req.params.id, req.body.status, getActor(req));
  res.status(200).json({ success: true, message: 'Activity status updated successfully', data: { activity } });
});

export const listSocietyActivities = asyncHandler(async (req, res) => {
  const result = await getApprovedSocietyActivities(req.query);
  res.status(200).json({ success: true, data: result });
});
