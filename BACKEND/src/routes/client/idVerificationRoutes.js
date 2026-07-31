const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { authenticate } = require('../../middleware/authMiddleware');
const idVerificationController = require('../../controllers/idVerificationController');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../../uploads');
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'application/pdf'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Allowed: JPEG, PNG, PDF'));
    }
  },
});

/**
 * GET /api/id-verification/health/status
 * Must be registered before /:userId
 */
router.get('/health/status', idVerificationController.checkStorageStatus);

router.post(
  '/upload',
  authenticate,
  upload.single('document'),
  idVerificationController.uploadId
);

router.get('/:userId', authenticate, idVerificationController.getUserProfile);

router.post('/update-info', authenticate, idVerificationController.updateIdInfo);

module.exports = router;
