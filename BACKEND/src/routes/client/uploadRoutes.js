const express = require('express');
const storageService = require('../../services/storageService');
const { getStorageFolder } = require('../../utils/storageUtils');

const router = express.Router();

router.post('/image', async (req, res) => {
  try {
    const { imageBase64, fileName } = req.body;

    if (!imageBase64 || !fileName) {
      return res.status(400).json({
        success: false,
        message: 'imageBase64 and fileName are required',
      });
    }

    const buffer = Buffer.from(imageBase64, 'base64');
    const result = await storageService.uploadBuffer(buffer, {
      fileName,
      folder: `${getStorageFolder()}/uploads`,
    });

    res.status(200).json({
      success: true,
      url: result.url,
      storagePath: result.storagePath,
    });
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload image',
      error: error.message,
    });
  }
});

module.exports = router;
