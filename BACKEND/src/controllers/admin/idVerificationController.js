const idVerificationService = require('../../services/admin/idVerificationService');
const notificationService = require('../../services/notificationService');
const { notifyAdminActivity } = require('../../utils/socketEmitter');

const getPendingProfiles = async (req, res) => {
  try {
    const profiles = await idVerificationService.getPendingProfiles();
    res.status(200).json({ success: true, data: profiles });
  } catch (error) {
    console.error('Admin get pending verifications error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending verifications' });
  }
};

const getUserProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.query;

    if (!role || !['passenger', 'driver'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Query param role is required (passenger or driver)',
      });
    }

    const profile = await idVerificationService.getProfile(userId, role);
    if (!profile) {
      return res.status(404).json({ success: false, message: `${role} profile not found` });
    }

    res.status(200).json({ success: true, data: profile });
  } catch (error) {
    console.error('Admin get profile error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch profile' });
  }
};

const verifyProfile = async (req, res) => {
  try {
    const { userId, role, isVerified, status, notes } = req.body;

    const resolvedRole = role;
    let resolvedVerified = isVerified;

    // Support WEB admin format: { userId, status: 'approved'|'rejected', notes }
    if (status !== undefined) {
      resolvedVerified = status === 'approved';
    }

    if (!userId || !resolvedRole || resolvedVerified === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Required: userId, role, and isVerified (or status: approved|rejected)',
      });
    }

    if (!['passenger', 'driver'].includes(resolvedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Allowed: passenger, driver',
      });
    }

    if (!resolvedVerified) {
      const trimmedNotes = typeof notes === 'string' ? notes.trim() : '';
      if (!trimmedNotes) {
        return res.status(400).json({
          success: false,
          message: 'Rejection reason is required',
        });
      }
    }

    const profile = await idVerificationService.verifyProfile(userId, resolvedRole, resolvedVerified);
    if (!profile) {
      return res.status(404).json({ success: false, message: `${resolvedRole} profile not found` });
    }

    try {
      await notificationService.notifyIdVerificationResult({
        userId,
        role: resolvedRole,
        approved: resolvedVerified,
        notes,
      });
    } catch (notifyError) {
      console.error('ID verification notification error:', notifyError);
    }

    notifyAdminActivity('verification', resolvedVerified ? 'approved' : 'rejected', {
      userId,
      role: resolvedRole,
      notes: resolvedVerified ? undefined : notes?.trim(),
    });

    res.status(200).json({
      success: true,
      message: `Profile ${resolvedVerified ? 'verified' : 'rejected'} successfully`,
      data: { ...profile, notes: notes || null },
    });
  } catch (error) {
    console.error('Admin verify profile error:', error);
    res.status(500).json({ success: false, message: 'Failed to verify profile' });
  }
};

module.exports = {
  getPendingProfiles,
  getUserProfile,
  verifyProfile,
};
