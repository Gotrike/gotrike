const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { cloudinary, configureCloudinary } = require('../config/cloudinary');
const {
  getStorageFolder,
  inferContentType,
  sanitizeFileName,
} = require('../utils/storageUtils');

const ensureConfigured = () => {
  if (!configureCloudinary()) {
    throw new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
    );
  }
};

const cloudinaryStorageService = {
  uploadBuffer: async (buffer, options = {}) => {
    const { fileName, folder = getStorageFolder(), contentType } = options;

    if (!buffer || !fileName) {
      throw new Error('buffer and fileName are required');
    }

    ensureConfigured();

    const safeName = sanitizeFileName(fileName);
    const mimeType = contentType || inferContentType(fileName);
    const publicId = `${Date.now()}_${uuidv4()}_${path.parse(safeName).name}`;
    const dataUri = `data:${mimeType};base64,${buffer.toString('base64')}`;

    const result = await cloudinary.uploader.upload(dataUri, {
      folder,
      public_id: publicId,
      resource_type: 'auto',
      overwrite: false,
    });

    return {
      success: true,
      url: result.secure_url,
      storagePath: result.public_id,
      bucket: result.folder || folder,
      size: buffer.length,
      uploadedAt: new Date(),
    };
  },

  uploadIdDocument: async (filePath, idType, userId) => {
    const buffer = fs.readFileSync(filePath);
    const fileName = path.basename(filePath);
    const folder = `${getStorageFolder()}/ids/${userId}`;

    return cloudinaryStorageService.uploadBuffer(buffer, {
      fileName: `${idType}_${fileName}`,
      folder,
      contentType: inferContentType(fileName),
    });
  },

  uploadMultipleIds: async (files, userId) => {
    const results = await Promise.all(
      files.map((file) =>
        cloudinaryStorageService.uploadIdDocument(file.filePath, file.idType, userId),
      ),
    );
    return results;
  },

  deleteFile: async (storagePath) => {
    ensureConfigured();
    await cloudinary.uploader.destroy(storagePath, { resource_type: 'image' });
    return { success: true, message: 'deleted' };
  },

  verifyCredentials: async () => {
    try {
      ensureConfigured();
      await cloudinary.api.ping();
      return {
        connected: true,
        message: 'Cloudinary connection successful',
        provider: 'cloudinary',
        cloud: process.env.CLOUDINARY_CLOUD_NAME,
      };
    } catch (error) {
      return {
        connected: false,
        message: 'Cloudinary connection failed',
        provider: 'cloudinary',
        error: error.message,
      };
    }
  },
};

module.exports = cloudinaryStorageService;
