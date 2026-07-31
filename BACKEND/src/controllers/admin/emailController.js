const emailNotificationService = require('../../services/emailNotificationService');

const sendVerificationEmail = async (req, res) => {
  try {
    const { userId } = req.params;
    const { email, firstName } = req.body;

    if (!email || !firstName) {
      return res.status(400).json({
        success: false,
        message: 'Email and firstName are required',
      });
    }

    await emailNotificationService.sendVerificationEmail(userId, email, firstName);

    res.status(200).json({
      success: true,
      message: 'Verification email sent',
    });
  } catch (error) {
    console.error('Admin send verification email error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send verification email',
      error: error.message,
    });
  }
};

module.exports = {
  sendVerificationEmail,
};
