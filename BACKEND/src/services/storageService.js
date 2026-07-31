const { isCloudinaryConfigured } = require('../config/cloudinary');
const cloudinaryStorageService = require('./cloudinaryStorageService');
const localStorageService = require('./localStorageService');

let warnedLocalFallback = false;

const resolveProvider = () => {
  const explicit = process.env.STORAGE_PROVIDER;

  if (explicit === 'local') {
    return localStorageService;
  }

  if (explicit === 'cloudinary') {
    return cloudinaryStorageService;
  }

  if (isCloudinaryConfigured()) {
    return cloudinaryStorageService;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET before running in production.',
    );
  }

  if (!warnedLocalFallback) {
    console.warn(
      '[storage] Cloudinary credentials not found — using local disk storage. Files are served from /uploads (development only).',
    );
    warnedLocalFallback = true;
  }

  return localStorageService;
};

const storageService = {
  uploadBuffer: async (...args) => resolveProvider().uploadBuffer(...args),
  uploadIdDocument: async (...args) => resolveProvider().uploadIdDocument(...args),
  uploadMultipleIds: async (...args) => resolveProvider().uploadMultipleIds(...args),
  deleteFile: async (...args) => resolveProvider().deleteFile(...args),
  verifyCredentials: async () => resolveProvider().verifyCredentials(),
};

module.exports = storageService;
