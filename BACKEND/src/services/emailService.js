const nodemailer = require('nodemailer');
const templateEngine = require('../utils/templateEngine');
require('dotenv').config();

const useBrevo =
  process.env.NODE_ENV === 'production' ||
  process.env.EMAIL_PROVIDER === 'brevo';

const brevoApiKey =
  process.env.BREVO_SMTP_KEY || process.env.BREVO_API_KEY;

const brevoFromEmail =
  process.env.BREVO_FROM_EMAIL || process.env.BREVO_SENDER_EMAIL;
const brevoFromName =
  process.env.BREVO_FROM_NAME || process.env.BREVO_SENDER_NAME;

// Render free tier blocks outbound SMTP (ports 25/465/587). Use Brevo HTTP API over HTTPS instead.
const useBrevoApi =
  useBrevo &&
  Boolean(brevoApiKey) &&
  (process.env.RENDER === 'true' || process.env.EMAIL_TRANSPORT !== 'smtp');

const getMailFrom = () => {
  if (useBrevo) {
    return {
      name: brevoFromName || process.env.SMTP_FROM_NAME || 'GOTRIKE',
      email: brevoFromEmail || process.env.SMTP_FROM_EMAIL,
    };
  }
  return {
    name: process.env.SMTP_FROM_NAME || 'GOTRIKE',
    email: process.env.SMTP_FROM_EMAIL,
  };
};

const sendViaBrevoApi = async ({ to, subject, html }) => {
  const from = getMailFrom();

  if (!from.email) {
    throw new Error('BREVO_FROM_EMAIL (or SMTP_FROM_EMAIL) is required');
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': brevoApiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: from.name, email: from.email },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Brevo API error (${response.status}): ${body}`);
  }

  const data = await response.json();
  return { success: true, messageId: data.messageId };
};

let transporter = null;

if (!useBrevoApi) {
  transporter = nodemailer.createTransport({
    host: useBrevo
      ? process.env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com'
      : process.env.SMTP_HOST,
    port: parseInt(
      useBrevo ? process.env.BREVO_SMTP_PORT || '587' : process.env.SMTP_PORT || '587',
      10
    ),
    secure:
      (useBrevo ? process.env.BREVO_SMTP_PORT : process.env.SMTP_PORT) === '465',
    auth: {
      user: useBrevo
        ? process.env.BREVO_SMTP_USER || process.env.SMTP_USER
        : process.env.SMTP_USER,
      pass: useBrevo ? brevoApiKey : process.env.SMTP_PASSWORD,
    },
    connectionTimeout: 10000,
  });

  transporter.verify((error) => {
    if (error) {
      console.error(`${useBrevo ? 'Brevo SMTP' : 'SMTP'} connection error:`, error.message);
      if (useBrevo && process.env.RENDER === 'true') {
        console.warn(
          'Hint: Render blocks SMTP on free tier. Remove EMAIL_TRANSPORT=smtp or use Brevo HTTP API (default on Render).'
        );
      }
    } else {
      console.log(`${useBrevo ? 'Brevo SMTP' : 'SMTP'} server is ready to send emails`);
    }
  });
} else {
  console.log('Email: Brevo HTTP API (HTTPS — works on Render free tier)');
}

const sendMail = async ({ to, subject, html }) => {
  if (useBrevoApi) {
    return sendViaBrevoApi({ to, subject, html });
  }

  const from = getMailFrom();
  const mailOptions = {
    from: `${from.name} <${from.email}>`,
    to,
    subject,
    html,
  };
  const result = await transporter.sendMail(mailOptions);
  return { success: true, messageId: result.messageId };
};

const emailService = {
  sendVerificationEmail: async (email, userName, verificationToken) => {
    try {
      const verificationLink = `${process.env.EMAIL_VERIFICATION_URL}?token=${verificationToken}`;
      const htmlContent = templateEngine.renderTemplate('verification', {
        firstName: userName,
        verificationLink,
        verificationCode: verificationToken,
      });
      const result = await sendMail({
        to: email,
        subject: 'Email Verification - GOTRIKE',
        html: htmlContent,
      });
      console.log('Verification email sent:', result.messageId);
      return result;
    } catch (error) {
      console.error('Error sending verification email:', error);
      throw error;
    }
  },

  sendPasswordResetEmail: async (email, userName, resetToken) => {
    try {
      const resetLink = `${process.env.PASSWORD_RESET_URL}?token=${resetToken}`;
      const htmlContent = templateEngine.renderTemplate('password-reset', {
        firstName: userName,
        resetLink,
      });
      const result = await sendMail({
        to: email,
        subject: 'Password Reset - GOTRIKE',
        html: htmlContent,
      });
      console.log('Password reset email sent:', result.messageId);
      return result;
    } catch (error) {
      console.error('Error sending password reset email:', error);
      throw error;
    }
  },

  sendWelcomeEmail: async (email, userName) => {
    try {
      const htmlContent = templateEngine.renderTemplate('welcome', {
        firstName: userName,
      });
      const result = await sendMail({
        to: email,
        subject: 'Welcome to GOTRIKE!',
        html: htmlContent,
      });
      console.log('Welcome email sent:', result.messageId);
      return result;
    } catch (error) {
      console.error('Error sending welcome email:', error);
      throw error;
    }
  },

  sendBookingConfirmation: async (email, userName, bookingDetails) => {
    try {
      const { bookingId, pickupAddress, dropoffAddress, bookedTime } = bookingDetails;
      const htmlContent = templateEngine.renderTemplate('booking-confirmation', {
        firstName: userName,
        bookingId,
        pickupAddress,
        dropoffAddress,
        bookedTime: new Date(bookedTime).toLocaleString(),
      });
      const result = await sendMail({
        to: email,
        subject: `Booking Confirmation - ${bookingId}`,
        html: htmlContent,
      });
      console.log('Booking confirmation email sent:', result.messageId);
      return result;
    } catch (error) {
      console.error('Error sending booking confirmation email:', error);
      throw error;
    }
  },

  sendBookingCompletionEmail: async (email, userName, bookingDetails) => {
    try {
      const { bookingId, fare, distance, duration, driverName } = bookingDetails;
      const htmlContent = templateEngine.renderTemplate('booking-completion', {
        firstName: userName,
        bookingId,
        driverName: driverName || 'Your Driver',
        distance: distance.toFixed(2),
        duration,
        fare: fare.toFixed(2),
      });
      const result = await sendMail({
        to: email,
        subject: `Ride Completed - ${bookingId}`,
        html: htmlContent,
      });
      console.log('Booking completion email sent:', result.messageId);
      return result;
    } catch (error) {
      console.error('Error sending booking completion email:', error);
      throw error;
    }
  },

  sendNotification: async (email, subject, title, message) => {
    try {
      const htmlContent = templateEngine.renderTemplate('notification', {
        title,
        message,
      });
      const result = await sendMail({
        to: email,
        subject,
        html: htmlContent,
      });
      console.log('Notification email sent:', result.messageId);
      return result;
    } catch (error) {
      console.error('Error sending notification email:', error);
      throw error;
    }
  },
};

module.exports = emailService;
