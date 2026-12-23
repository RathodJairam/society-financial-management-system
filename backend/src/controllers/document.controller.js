import {
  archiveDocumentService,
  deleteDocumentService,
  getDocumentDetailsService,
  getDocumentFileForResponse,
  listDocumentsService,
  updateDocumentService,
  uploadDocumentService,
} from '../services/document.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const uploadDocument = asyncHandler(async (req, res) => {
  const document = await uploadDocumentService({
    file: req.file,
    body: req.body,
    user: req.user,
    ipAddress: req.ip || null,
  });
  res.status(201).json({
    success: true,
    message: 'Document uploaded successfully.',
    data: { document },
  });
});

export const listDocuments = asyncHandler(async (req, res) => {
  const data = await listDocumentsService({
    query: req.query,
    user: req.user,
  });
  res.status(200).json({ success: true, data });
});

export const getDocumentDetails = asyncHandler(async (req, res) => {
  const data = await getDocumentDetailsService({
    documentId: req.params.id,
    user: req.user,
  });
  res.status(200).json({ success: true, data });
});

export const previewDocument = asyncHandler(async (req, res) => {
  const file = await getDocumentFileForResponse({
    documentId: req.params.id,
    user: req.user,
    mode: 'PREVIEW',
    ipAddress: req.ip || null,
  });

  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', `inline; filename="${file.originalFilename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).send(file.buffer);
});

export const downloadDocument = asyncHandler(async (req, res) => {
  const file = await getDocumentFileForResponse({
    documentId: req.params.id,
    user: req.user,
    mode: 'DOWNLOAD',
    ipAddress: req.ip || null,
  });

  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${file.originalFilename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(200).send(file.buffer);
});

export const updateDocument = asyncHandler(async (req, res) => {
  const document = await updateDocumentService({
    documentId: req.params.id,
    body: req.body,
    user: req.user,
    ipAddress: req.ip || null,
  });
  res.status(200).json({
    success: true,
    message: 'Document metadata updated successfully.',
    data: { document },
  });
});

export const archiveDocument = asyncHandler(async (req, res) => {
  const document = await archiveDocumentService({
    documentId: req.params.id,
    user: req.user,
    ipAddress: req.ip || null,
  });
  res.status(200).json({
    success: true,
    message: 'Document archived successfully.',
    data: { document },
  });
});

export const deleteDocument = asyncHandler(async (req, res) => {
  const data = await deleteDocumentService({
    documentId: req.params.id,
    user: req.user,
    ipAddress: req.ip || null,
  });
  res.status(200).json({
    success: true,
    message: 'Document deleted successfully.',
    data,
  });
});
