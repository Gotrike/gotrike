const path = require('path');

const getStorageFolder = () =>
  process.env.CLOUDINARY_FOLDER || process.env.STORAGE_FOLDER || 'gotrike';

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

const sanitizeFileName = (fileName) => fileName.replace(/[^a-zA-Z0-9._-]/g, '_');

module.exports = {
  getStorageFolder,
  inferContentType,
  sanitizeFileName,
};
