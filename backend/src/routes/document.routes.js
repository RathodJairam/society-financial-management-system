import { Router } from 'express';
import multer from 'multer';
import { config } from '../config/env.js';
import {
  archiveDocument,
  deleteDocument,
  downloadDocument,
  getDocumentDetails,
  listDocuments,
  previewDocument,
  updateDocument,
  uploadDocument,
} from '../controllers/document.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import {
  authorizeRoles,
  requireAdmin,
  requireAdminOrTreasurer,
} from '../middleware/rbac.middleware.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/roles.js';
import {
  validateDocumentIdParam,
  validateListDocumentsQuery,
  validateUpdateDocument,
  validateUploadMetadata,
} from '../validators/document.validator.js';

const router = Router();

const allAuthenticatedRoles = authorizeRoles(
  ROLES.ADMIN,
  ROLES.TREASURER,
  ROLES.COMMITTEE_MEMBER,
  ROLES.RESIDENT
);

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.documents.maxFileSizeBytes },
});

function handleSingleUpload(req, res, next) {
  uploadMiddleware.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new ApiError(
            400,
            `File size exceeds maximum limit (${Math.round(config.documents.maxFileSizeBytes / (1024 * 1024))} MB)`
          )
        );
      }
      return next(new ApiError(400, err.message));
    }
    if (err) return next(err);
    next();
  });
}

router.use(authenticate);

router.get('/', allAuthenticatedRoles, validateListDocumentsQuery, listDocuments);
router.post(
  '/',
  requireAdminOrTreasurer,
  handleSingleUpload,
  validateUploadMetadata,
  uploadDocument
);
router.get('/:id', allAuthenticatedRoles, validateDocumentIdParam, getDocumentDetails);
router.get('/:id/preview', allAuthenticatedRoles, validateDocumentIdParam, previewDocument);
router.get('/:id/download', allAuthenticatedRoles, validateDocumentIdParam, downloadDocument);
router.put('/:id', requireAdminOrTreasurer, validateDocumentIdParam, validateUpdateDocument, updateDocument);
router.patch('/:id/archive', requireAdminOrTreasurer, validateDocumentIdParam, archiveDocument);
router.delete('/:id', requireAdmin, validateDocumentIdParam, deleteDocument);

export default router;
