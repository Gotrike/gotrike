const adminAuthService = require('../../services/admin/authService');
const { generateToken } = require('../../utils/jwt');
const { hashPassword } = require('../../utils/password');
const {
  validateEmail,
  validatePhoneNumber,
  validatePassword,
} = require('../../validators/authValidator');

const register = async (req, res) => {
  try {
    const { email, phone, password, confirmPassword, firstName, lastName, setupSecret } = req.body;

    const errors = {};

    if (!firstName?.trim()) errors.firstName = 'First name is required';
    if (!lastName?.trim()) errors.lastName = 'Last name is required';
    if (!email?.trim()) errors.email = 'Email is required';
    else if (!validateEmail(email)) errors.email = 'Invalid email format';
    if (!phone?.trim()) errors.phone = 'Phone number is required';
    else if (!validatePhoneNumber(phone)) errors.phone = 'Invalid phone number format';
    if (!password) errors.password = 'Password is required';
    else if (!validatePassword(password)) errors.password = 'Password must be at least 8 characters';
    if (!confirmPassword) errors.confirmPassword = 'Confirm password is required';
    else if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match';

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Validation failed', errors });
    }

    const adminCount = await adminAuthService.countAdmins();
    const requiredSecret = process.env.ADMIN_SETUP_SECRET;

    if (adminCount > 0) {
      if (!requiredSecret) {
        return res.status(403).json({
          success: false,
          message: 'Admin registration is closed. Contact an existing administrator.',
        });
      }
      if (setupSecret !== requiredSecret) {
        return res.status(403).json({
          success: false,
          message: 'Invalid setup key. Admin registration requires authorization.',
        });
      }
    }

    if (await adminAuthService.emailExists(email)) {
      return res.status(400).json({ success: false, message: 'Email already registered' });
    }

    if (await adminAuthService.phoneExists(phone)) {
      return res.status(400).json({ success: false, message: 'Phone number already registered' });
    }

    const passwordHash = await hashPassword(password);
    const user = await adminAuthService.createAdmin(email, phone, passwordHash);

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    res.status(201).json({
      success: true,
      message: 'Admin account created successfully',
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          phone: user.phone,
          role: user.role,
          isVerified: user.is_verified,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
        },
      },
    });
  } catch (error) {
    console.error('Admin register error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Registration failed',
    });
  }
};

module.exports = {
  register,
};
