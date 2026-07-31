const pool = require('../config/db');
const { emitToUser, emitToRole } = require('../utils/socketEmitter');

const createNotification = async ({ userId, title, message, type, referenceId }) => {
  const result = await pool.query(
    `INSERT INTO notifications (user_id, title, message, type, reference_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [userId, title, message, type || null, referenceId || null],
  );

  const notification = result.rows[0];
  emitToUser(userId, 'notification:new', notification);
  return notification;
};

const notifyAdmins = async ({ title, message, type, referenceId }) => {
  const admins = await pool.query(`SELECT id FROM users WHERE role = 'admin'`);
  const notifications = [];

  for (const admin of admins.rows) {
    const notification = await createNotification({
      userId: admin.id,
      title,
      message,
      type,
      referenceId,
    });
    notifications.push(notification);
  }

  if (notifications.length > 0) {
    emitToRole('admin', 'admin:notification', {
      type,
      referenceId,
      title,
      message,
      count: notifications.length,
    });
  }

  return notifications;
};

const notifyAdminsRideRequest = async ({ passengerUserId, pickupAddress, dropoffAddress, bookingId }) => {
  const passengerResult = await pool.query(
    `SELECT first_name, last_name FROM passenger_profiles WHERE user_id = $1`,
    [passengerUserId],
  );
  const passenger = passengerResult.rows[0];
  const passengerName = passenger
    ? `${passenger.first_name || 'A passenger'} ${passenger.last_name || ''}`.trim()
    : 'A passenger';

  return notifyAdmins({
    title: 'New ride request',
    message: `${passengerName} requested a ride from ${pickupAddress} to ${dropoffAddress}`,
    type: 'ride_request',
    referenceId: bookingId,
  });
};

const notifyDriverDirectRequest = async ({
  driverId,
  passengerUserId,
  pickupAddress,
  dropoffAddress,
  bookingId,
}) => {
  const passengerResult = await pool.query(
    `SELECT first_name, last_name FROM passenger_profiles WHERE user_id = $1`,
    [passengerUserId],
  );
  const passenger = passengerResult.rows[0];
  const passengerName = passenger
    ? `${passenger.first_name || 'A passenger'} ${passenger.last_name || ''}`.trim()
    : 'A passenger';

  return createNotification({
    userId: driverId,
    title: 'Passenger requested you',
    message: `${passengerName} chose you for a ride from ${pickupAddress} to ${dropoffAddress}`,
    type: 'passenger_direct_request',
    referenceId: bookingId,
  });
};

const notifyIdVerificationResult = async ({ userId, role, approved, notes }) => {
  const type = approved ? 'id_verification_approved' : 'id_verification_rejected';
  const title = approved ? 'Identity verified' : 'Identity verification rejected';

  let message;
  if (approved) {
    message =
      role === 'driver'
        ? 'Your identity card has been approved. You can now go online and accept rides.'
        : 'Your identity card has been approved. You can now book rides.';
  } else {
    message = 'Your identity card verification was rejected. Please upload your ID again.';
    const trimmedNotes = typeof notes === 'string' ? notes.trim() : '';
    if (trimmedNotes) {
      message += ` Reason: ${trimmedNotes}`;
    }
  }

  return createNotification({
    userId,
    title,
    message,
    type,
    referenceId: userId,
  });
};

const notifyAdminsIdVerificationResubmitted = async ({ userId, role }) => {
  const tableName = role === 'driver' ? 'driver_profiles' : 'passenger_profiles';
  const profileResult = await pool.query(
    `SELECT first_name, last_name FROM ${tableName} WHERE user_id = $1`,
    [userId],
  );
  const profile = profileResult.rows[0];
  const fullName = profile
    ? `${profile.first_name || 'A user'} ${profile.last_name || ''}`.trim()
    : 'A user';
  const roleLabel = role === 'driver' ? 'driver' : 'passenger';

  return notifyAdmins({
    title: 'ID verification resubmitted',
    message: `${fullName} (${roleLabel}) uploaded new ID photos for review.`,
    type: 'id_verification_resubmitted',
    referenceId: userId,
  });
};

const notifyAdminsNewRegistration = async ({
  userId,
  role,
  firstName,
  middleName,
  lastName,
  email,
  phone,
}) => {
  const fullName = [firstName, middleName, lastName].filter(Boolean).join(' ').trim() || 'A new user';
  const roleLabel = role === 'driver' ? 'driver' : 'passenger';

  return notifyAdmins({
    title: 'New user registered',
    message: `${fullName} registered as a ${roleLabel} (${email || phone || 'no contact'}).`,
    type: 'new_user_registration',
    referenceId: userId,
  });
};

module.exports = {
  createNotification,
  notifyAdmins,
  notifyAdminsRideRequest,
  notifyDriverDirectRequest,
  notifyIdVerificationResult,
  notifyAdminsIdVerificationResubmitted,
  notifyAdminsNewRegistration,
};
