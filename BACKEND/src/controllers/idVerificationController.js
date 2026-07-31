const storageService = require('../services/storageService');
const pool = require('../config/db');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const idVerificationController = {
  /**
   * Upload ID document to profile
   * POST /api/id-verification/upload
   */
  uploadId: async (req, res) => {
    try {
      const { userId, role, idType } = req.body;
      const file = req.file;

      // Validation
      if (!userId || !role || !idType || !file) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: userId, role, idType, or file',
        });
      }

      // Validate role
      if (!['passenger', 'driver'].includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid role. Allowed: passenger, driver',
        });
      }

      // Validate file type
      const allowedMimes = ['image/jpeg', 'image/png', 'application/pdf'];
      if (!allowedMimes.includes(file.mimetype)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid file type. Allowed: JPEG, PNG, PDF',
        });
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        return res.status(400).json({
          success: false,
          message: 'File size exceeds 5MB limit',
        });
      }

      // Upload to Firebase Storage
      const uploadResult = await storageService.uploadIdDocument(
        file.path,
        idType,
        userId
      );

      // Determine which image field based on idType
      const imageField = idType === 'front' ? 'id_front_image_url' : 'id_back_image_url';
      const tableName = role === 'driver' ? 'driver_profiles' : 'passenger_profiles';

      // Update profile with image URL
      await pool.query(
        `UPDATE ${tableName}
         SET ${imageField} = $1
         WHERE user_id = $2`,
        [uploadResult.url, userId]
      );

      // Clean up temporary file
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }

      res.status(200).json({
        success: true,
        message: 'ID document uploaded successfully',
        data: {
          role: role,
          imageType: idType,
          url: uploadResult.url,
          uploadedAt: uploadResult.uploadedAt,
        },
      });
    } catch (error) {
      console.error('Error uploading ID document:', error);

      // Clean up file if it exists
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }

      res.status(500).json({
        success: false,
        message: 'Error uploading ID document',
        error: error.message,
      });
    }
  },

  /**
   * Get user's profile with ID documents
   * GET /api/id-verification/:userId
   */
  getUserProfile: async (req, res) => {
    try {
      const { userId } = req.params;
      const { role } = req.query;

      if (!role || !['passenger', 'driver'].includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid role query parameter. Allowed: passenger, driver',
        });
      }

      const tableName = role === 'driver' ? 'driver_profiles' : 'passenger_profiles';

      const result = await pool.query(
        `SELECT id, user_id, id_front_image_url, id_back_image_url, id_number, 
                valid_id_id, id_expiration_date, is_verified, created_at
         FROM ${tableName}
         WHERE user_id = $1`,
        [userId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: `${role} profile not found`,
        });
      }

      res.status(200).json({
        success: true,
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Error fetching user profile:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching profile',
        error: error.message,
      });
    }
  },

  /**
   * Update ID information
   * POST /api/id-verification/update-info
   */
  updateIdInfo: async (req, res) => {
    try {
      const { userId, role, idType, idNumber, idExpirationDate } = req.body;

      if (!userId || !role || !idType) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: userId, role, idType',
        });
      }

      const tableName = role === 'driver' ? 'driver_profiles' : 'passenger_profiles';

      const result = await pool.query(
        `UPDATE ${tableName}
         SET id_number = $1, id_expiration_date = $2
         WHERE user_id = $3
         RETURNING *`,
        [idNumber || null, idExpirationDate || null, userId]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: `${role} profile not found`,
        });
      }

      res.status(200).json({
        success: true,
        message: 'ID information updated successfully',
        data: result.rows[0],
      });
    } catch (error) {
      console.error('Error updating ID information:', error);
      res.status(500).json({
        success: false,
        message: 'Error updating ID information',
        error: error.message,
      });
    }
  },

  /**
   * Check Cloudinary connection
   * GET /api/id-verification/health/status
   */
  checkStorageStatus: async (req, res) => {
    try {
      const status = await storageService.verifyCredentials();
      res.status(status.connected ? 200 : 500).json(status);
    } catch (error) {
      res.status(500).json({
        success: false,
        message: 'Firebase Storage check failed',
        error: error.message,
      });
    }
  },
};

module.exports = idVerificationController;

