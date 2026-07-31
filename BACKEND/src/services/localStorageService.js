const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const { getStorageFolder } = require('../utils/storageUtils');

const UPLOAD_ROOT = path.join(__dirname, '../../uploads');
const DEFAULT_FOLDER = getStorageFolder();

const inferContentType = (fileName, fallback = 'application/octet-stream') => {
  const ext = path.extname(fileName).toLowerCase();
  const map = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.pdf': 'application/pdf',
  };
  return map[ext] || fallback;
};

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const publicBaseUrl = () =>
  process.env.API_PUBLIC_URL ||
  process.env.BASE_URL ||
  `http://localhost:${process.env.PORT || 3000}`;

const localStorageService = {
  uploadBuffer: async (buffer, options = {}) => {
    const { fileName, folder = DEFAULT_FOLDER, contentType } = options;

    if (!buffer || !fileName) {
      throw new Error('buffer and fileName are required');
    }

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${folder}/${Date.now()}_${uuidv4()}_${safeName}`.replace(/\\/g, '/');
    const fullPath = path.join(UPLOAD_ROOT, storagePath);

    ensureDir(path.dirname(fullPath));
    fs.writeFileSync(fullPath, buffer);

    const url = `${publicBaseUrl()}/uploads/${storagePath}`;

    return {
      success: true,
      url,
      storagePath,
      bucket: 'local',
      size: buffer.length,
      uploadedAt: new Date(),
      contentType: contentType || inferContentType(fileName),
    };
  },

  uploadIdDocument: async (filePath, idType, userId) => {
    const buffer = fs.readFileSync(filePath);
    const fileName = path.basename(filePath);
    const folder = `${DEFAULT_FOLDER}/ids/${userId}`;

    return localStorageService.uploadBuffer(buffer, {
      fileName: `${idType}_${fileName}`,
      folder,
      contentType: inferContentType(fileName),
    });
  },

  uploadMultipleIds: async (files, userId) => {
    const results = await Promise.all(
      files.map((file) =>
        localStorageService.uploadIdDocument(file.filePath, file.idType, userId)
      )
    );
    return results;
  },

  deleteFile: async (storagePath) => {
    const fullPath = path.join(UPLOAD_ROOT, storagePath);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
    return { success: true, message: 'deleted' };
  },

  verifyCredentials: async () => ({
    connected: true,
    message: 'Local disk storage (development)',
    provider: 'local',
    root: UPLOAD_ROOT,
  }),
};

module.exports = localStorageService;
