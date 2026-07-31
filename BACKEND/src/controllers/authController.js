const authService = require('../services/authService');
const usersService = require('../services/admin/usersService');
const emailNotificationService = require('../services/emailNotificationService');
const notificationService = require('../services/notificationService');
const { validateLoginInput, validateRegisterInput } = require('../validators/authValidator');
const { hashPassword, comparePassword } = require('../utils/password');
const pool = require('../config/db');
const { notifyAdminActivity } = require('../utils/socketEmitter');

const DRIVER_ALLOWED_ID_NAMES = ["National ID", "Driver's License", "Voter's ID"];

// Login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    const validation = validateLoginInput(email, password);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validation.errors,
      });
    }

    // Perform login
    const result = await authService.login(email, password);

    const clientPlatform = String(req.headers['x-client-platform'] || '').toLowerCase();
    if (clientPlatform === 'mobile' && !['passenger', 'driver'].includes(result.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts can only sign in on the web dashboard.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: result,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(401).json({
      success: false,
      message: error.message || 'Login failed',
    });
  }
};

// Register — validate, store in memory, send OTP (no DB writes)
const register = async (req, res) => {
  try {
    const {
      email,
      phone,
      password,
      confirmPassword,
      role,
      firstName,
      middleName,
      lastName,
      birthdate,
      address,
      validIdId,
      idNumber,
      idExpirationDate,
    } = req.body;

    // Validate input
    const validation = validateRegisterInput({
      email,
      phone,
      password,
      confirmPassword,
      firstName,
      lastName,
      role,
    });

    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: validation.errors,
      });
    }

    if (!validIdId) {
      return res.status(400).json({
        success: false,
        message: 'Valid ID type is required',
      });
    }

    const validIdResult = await pool.query(
      'SELECT id, name FROM valid_ids WHERE id = $1 AND is_active = true',
      [validIdId]
    );
    if (validIdResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ID type selected',
      });
    }
    if (
      role === 'driver' &&
      !DRIVER_ALLOWED_ID_NAMES.includes(validIdResult.rows[0].name)
    ) {
      return res.status(400).json({
        success: false,
        message: "Drivers may only use National ID, Driver's License, or Voter's ID",
      });
    }

    // Generate OTP code
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Normalize email to lowercase
    const normalizedEmail = email.toLowerCase();

    // Store in memory — no DB write yet
    const passwordHash = await hashPassword(password);
    authService.storeOtp(normalizedEmail, verificationCode, {
      email: normalizedEmail, phone, passwordHash, role,
      firstName, middleName: middleName || null, lastName,
      birthdate: birthdate || null, address: address || null,
      validIdId: validIdId || null,
      idNumber: idNumber || null, idExpirationDate: idExpirationDate || null,
    });

    // Send verification email
    try {
      await emailNotificationService.sendVerificationEmailRaw(normalizedEmail, firstName, verificationCode);
    } catch (emailError) {
      console.error('Error sending verification email:', emailError);
    }

    res.status(200).json({
      success: true,
      message: 'Verification code sent to your email.',
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Registration failed',
    });
  }
};

// Get current user
const getCurrentUser = async (req, res) => {
  try {
    const user = await authService.getUserById(req.user.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Convert to camelCase for frontend
    const camelUser = {
      id: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isVerified: user.is_verified,
      isActive: user.is_active,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
      profile: user.profile ? {
        firstName: user.profile.first_name,
        middleName: user.profile.middle_name,
        lastName: user.profile.last_name,
        birthdate: user.profile.birthdate,
        address: user.profile.address,
        idNumber: user.profile.id_number,
        validIdId: user.profile.valid_id_id,
        idExpirationDate: user.profile.id_expiration_date,
        idFrontImageUrl: user.profile.id_front_image_url,
        idBackImageUrl: user.profile.id_back_image_url,
        isVerified: user.profile.is_verified,
        profilePicture: user.profile.profile_picture,
        isOnline: user.profile.is_online,
      } : null,
    };

    if (user.role === 'driver') {
      const ratingResult = await pool.query(
        `SELECT COALESCE(ROUND(AVG(rating)::numeric, 1), 0) AS average_rating,
                COUNT(*)::int AS review_count
         FROM reviews
         WHERE driver_id = $1`,
        [user.id],
      );
      const row = ratingResult.rows[0] || { average_rating: 0, review_count: 0 };
      camelUser.driverStats = {
        averageRating: Number(row.average_rating),
        reviewCount: Number(row.review_count),
      };
    }

    res.status(200).json({
      success: true,
      data: camelUser,
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user',
    });
  }
};

// Get valid IDs — optional ?role=driver limits to IDs allowed for drivers
const getValidIds = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, description FROM valid_ids WHERE is_active = true ORDER BY name'
    );

    let rows = result.rows;
    if (req.query.role === 'driver') {
      rows = rows.filter((row) => DRIVER_ALLOWED_ID_NAMES.includes(row.name));
    }

    res.status(200).json({
      success: true,
      data: rows,
    });
  } catch (error) {
    console.error('Get valid IDs error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get valid IDs',
    });
  }
};

// Verify email — verifies OTP from memory, then creates user + profile in DB
const verifyEmail = async (req, res) => {
  try {
    const { email, code } = req.body;
    const normalizedEmail = email?.toLowerCase();

    if (!code || !normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: 'Email and verification code are required',
      });
    }

    // Verify OTP from in-memory store
    const registrationData = authService.verifyOtp(normalizedEmail, code);

    if (!registrationData) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code',
      });
    }

    // Create user + profile in DB
    const result = await authService.register(
      registrationData.email,
      registrationData.phone,
      null, // password — use the stored hash
      registrationData.role,
      registrationData.firstName,
      registrationData.middleName,
      registrationData.lastName,
      registrationData.birthdate,
      registrationData.address,
      registrationData.validIdId,
      registrationData.idNumber,
      null, // idFrontImageUrl
      null, // idBackImageUrl
      registrationData.idExpirationDate,
      registrationData.passwordHash // pre-hashed, skip hashing
    );

    if (registrationData.role === 'passenger' || registrationData.role === 'driver') {
      try {
        await notificationService.notifyAdminsNewRegistration({
          userId: result.user.id,
          role: registrationData.role,
          firstName: registrationData.firstName,
          middleName: registrationData.middleName,
          lastName: registrationData.lastName,
          email: registrationData.email,
          phone: registrationData.phone,
        });
      } catch (notifyError) {
        console.error('New registration notification error:', notifyError);
      }

      notifyAdminActivity('user', 'registered', {
        userId: result.user.id,
        role: registrationData.role,
        email: registrationData.email,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Email verified and account created successfully!',
      data: result,
    });
  } catch (error) {
    console.error('Email verification error:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to verify email',
    });
  }
};

// Update user profile (for ID images after OTP verification)
const updateProfile = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    // Get user role
    const userResult = await pool.query('SELECT role FROM users WHERE id = $1', [userId]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }
    const role = userResult.rows[0].role;

    const {
      idFrontImageUrl,
      idBackImageUrl,
      profilePicture,
      firstName,
      middleName,
      lastName,
      address,
      phone,
      validIdId,
      idNumber,
      idExpirationDate,
    } = req.body;

    const hasAny = idFrontImageUrl !== undefined || idBackImageUrl !== undefined || profilePicture !== undefined
      || firstName !== undefined || middleName !== undefined || lastName !== undefined
      || address !== undefined || phone !== undefined || validIdId !== undefined
      || idNumber !== undefined || idExpirationDate !== undefined;

    if (!hasAny) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update',
      });
    }

    if (validIdId !== undefined && validIdId !== null) {
      const validIdResult = await pool.query(
        'SELECT id, name FROM valid_ids WHERE id = $1 AND is_active = true',
        [validIdId],
      );
      if (validIdResult.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid valid ID type',
        });
      }
      if (
        role === 'driver' &&
        !DRIVER_ALLOWED_ID_NAMES.includes(validIdResult.rows[0].name)
      ) {
        return res.status(400).json({
          success: false,
          message: "Drivers may only use National ID, Driver's License, or Voter's ID",
        });
      }
    }

    // Update profile with provided fields
    const updates = [];
    const params = [];
    let paramIndex = 1;

    const fieldMap = {
      idFrontImageUrl: 'id_front_image_url',
      idBackImageUrl: 'id_back_image_url',
      profilePicture: 'profile_picture',
      firstName: 'first_name',
      middleName: 'middle_name',
      lastName: 'last_name',
      address: 'address',
      validIdId: 'valid_id_id',
      idNumber: 'id_number',
      idExpirationDate: 'id_expiration_date',
    };

    for (const [key, column] of Object.entries(fieldMap)) {
      if (req.body[key] !== undefined) {
        updates.push(`${column} = $${paramIndex++}`);
        params.push(req.body[key]);
      }
    }

    // Also update phone on users table if provided
    if (phone !== undefined) {
      await pool.query('UPDATE users SET phone = $1 WHERE id = $2', [phone, userId]);
    }

    params.push(userId);

    const table = role === 'driver' ? 'driver_profiles' : 'passenger_profiles';
    const updateQuery = `
      UPDATE ${table}
      SET ${updates.join(', ')}
      WHERE user_id = $${paramIndex}
      RETURNING *
    `;

    const result = await pool.query(updateQuery, params);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Profile not found',
      });
    }

    const updatedProfile = result.rows[0];
    const idImagesUpdated = idFrontImageUrl !== undefined || idBackImageUrl !== undefined;
    const hasBothImages = updatedProfile.id_front_image_url && updatedProfile.id_back_image_url;

    if (idImagesUpdated && hasBothImages && !updatedProfile.is_verified) {
      try {
        await notificationService.notifyAdminsIdVerificationResubmitted({ userId, role });
        notifyAdminActivity('verification', 'resubmitted', { userId, role });
      } catch (notifyError) {
        console.error('ID resubmission admin notification error:', notifyError);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile',
    });
  }
};

const changePassword = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new password are required' });
    }

    // if (newPassword.length < 8) {
    //   return res.status(400).json({ success: false, message: 'New password must be at least 8 characters' });
    // }

    // Get current user with password hash
    const userResult = await pool.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const { comparePassword, hashPassword } = require('../utils/password');
    const isValid = await comparePassword(currentPassword, userResult.rows[0].password_hash);
    if (!isValid) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    const newHash = await hashPassword(newPassword);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, userId]);

    res.status(200).json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ success: false, message: 'Failed to change password' });
  }
};

// Delete own account — requires password confirmation, cascades related data
const deleteAccount = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const { password } = req.body;
    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Your password is required to delete your account',
      });
    }

    const userResult = await pool.query(
      'SELECT password_hash, role FROM users WHERE id = $1',
      [userId],
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (userResult.rows[0].role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot be deleted from the app',
      });
    }

    const isValid = await comparePassword(password, userResult.rows[0].password_hash);
    if (!isValid) {
      return res.status(400).json({ success: false, message: 'Password is incorrect' });
    }

    // Reuse the tested cascade deletion (pass null so the self-delete guard is skipped)
    await usersService.deleteUser(userId, null);

    notifyAdminActivity('user', 'deleted', { userId, role: userResult.rows[0].role });

    res.status(200).json({ success: true, message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete account',
    });
  }
};

const toggleDriverOnline = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    if (req.user?.role !== 'driver') {
      return res.status(403).json({ success: false, message: 'Only drivers can toggle online status' });
    }

    const { isOnline, latitude, longitude } = req.body;

    if (isOnline === true) {
      const profileCheck = await pool.query(
        `SELECT is_verified FROM driver_profiles WHERE user_id = $1`,
        [userId],
      );
      if (!profileCheck.rows[0]?.is_verified) {
        return res.status(403).json({
          success: false,
          message: 'Your identity card is not verified yet',
        });
      }
    }

    const updates = [];
    const params = [];
    let paramIndex = 1;

    if (isOnline !== undefined) {
      updates.push(`is_online = $${paramIndex++}`);
      params.push(isOnline);
    }
    if (latitude !== undefined && longitude !== undefined) {
      updates.push(`current_latitude = $${paramIndex++}`);
      params.push(latitude);
      updates.push(`current_longitude = $${paramIndex++}`);
      params.push(longitude);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update' });
    }

    params.push(userId);

    const result = await pool.query(
      `UPDATE driver_profiles SET ${updates.join(', ')} WHERE user_id = $${paramIndex} RETURNING is_online, current_latitude, current_longitude`,
      params
    );

    res.status(200).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Toggle online error:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle online status' });
  }
};

module.exports = {
  login,
  register,
  getCurrentUser,
  getValidIds,
  verifyEmail,
  updateProfile,
  changePassword,
  deleteAccount,
  toggleDriverOnline,
};
