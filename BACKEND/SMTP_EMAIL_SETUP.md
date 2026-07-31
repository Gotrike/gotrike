# SMTP Email Configuration Guide

## Overview
GOTRIKE uses Nodemailer for sending transactional emails:
- Registration verification
- Password reset
- Booking confirmations
- Booking completion
- Custom notifications

## Setup Instructions

### 1. Gmail SMTP Setup (Recommended)

**Step 1: Enable 2-Step Verification**
- Go to [Google Account Settings](https://myaccount.google.com)
- Click "Security" in the left sidebar
- Enable "2-Step Verification"

**Step 2: Generate App Password**
- Go to [Google App Passwords](https://myaccount.google.com/apppasswords)
- Select "Mail" and "Windows Computer" (or your device)
- Google will generate a 16-character password
- Copy this password

**Step 3: Update .env**
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=your_16_char_app_password
SMTP_FROM_EMAIL=your_email@gmail.com
SMTP_FROM_NAME=GOTRIKE
```

### 2. Other Email Providers

#### SendGrid
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASSWORD=SG.xxxxxxxxxxxxx
SMTP_FROM_EMAIL=noreply@yourdomain.com
SMTP_FROM_NAME=GOTRIKE
```

#### AWS SES
```env
SMTP_HOST=email-smtp.region.amazonaws.com
SMTP_PORT=587
SMTP_USER=your_smtp_username
SMTP_PASSWORD=your_smtp_password
SMTP_FROM_EMAIL=verified_email@yourdomain.com
SMTP_FROM_NAME=GOTRIKE
```

#### Mailgun
```env
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@yourdomain.com
SMTP_PASSWORD=your_mailgun_password
SMTP_FROM_EMAIL=noreply@yourdomain.com
SMTP_FROM_NAME=GOTRIKE
```

## Email Service Files

### emailService.js
Main email sending service with methods:
- `sendVerificationEmail()` - Email verification
- `sendPasswordResetEmail()` - Password reset
- `sendWelcomeEmail()` - Account activation
- `sendBookingConfirmation()` - Booking confirmation
- `sendBookingCompletionEmail()` - Booking completed
- `sendNotification()` - Generic notifications

### emailNotificationService.js
Email orchestration service that:
- Generates email tokens
- Stores tokens in database
- Calls emailService with formatted data

### emailRoutes.js
API endpoints:
- `POST /api/email/send-verification/:userId` - Send verification (admin)
- `POST /api/email/send-password-reset` - Send reset email
- `POST /api/email/send-booking-confirmation/:bookingId` - Booking confirmation
- `POST /api/email/send-booking-completion/:bookingId` - Booking completed

## Database Changes (Optional)

To fully support email verification and password resets, add these columns to the users table:

```sql
ALTER TABLE users ADD COLUMN verification_token VARCHAR(255);
ALTER TABLE users ADD COLUMN verified_at TIMESTAMP;
ALTER TABLE users ADD COLUMN reset_token VARCHAR(255);
ALTER TABLE users ADD COLUMN reset_token_expires TIMESTAMP;
```

## Usage Examples

### In Auth Controller
```javascript
const emailNotificationService = require('../services/emailNotificationService');

// After registration
await emailNotificationService.sendVerificationEmail(
  user.id,
  user.email,
  firstName
);

// On registration completion
await emailNotificationService.sendWelcomeEmail(user.email, firstName);
```

### In Booking Service
```javascript
// After booking created
await emailNotificationService.sendBookingConfirmation(bookingId, passengerId);

// After booking completed
await emailNotificationService.sendBookingCompletionEmail(bookingId);
```

### Direct API Call
```bash
# Send password reset email
curl -X POST http://localhost:3000/api/email/send-password-reset \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","firstName":"John"}'

# Send booking confirmation (requires auth token)
curl -X POST http://localhost:3000/api/email/send-booking-confirmation/booking-id-here \
  -H "Authorization: Bearer your_token" \
  -H "Content-Type: application/json"
```

## Email Templates

All emails are HTML-formatted with:
- Professional styling
- Responsive design
- Clear call-to-action buttons
- Brand colors and footer
- Action links (verification, reset, etc.)

### Template Types:
1. **Verification Email** - Orange header, verification link (24h expiry)
2. **Password Reset** - Orange header, reset link (1h expiry)
3. **Welcome Email** - Green header, feature list
4. **Booking Confirmation** - Blue header, booking details
5. **Booking Completion** - Green header, trip summary and rating prompt

## Testing

### Test Email Service
```javascript
const emailService = require('./src/services/emailService');

// Send test email
await emailService.sendNotification(
  'test@example.com',
  'Test Email',
  'Test Subject',
  'This is a test email from GOTRIKE'
);
```

### Verify SMTP Connection
The server logs SMTP connection status on startup:
```
SMTP server is ready to send emails
```

If you see connection errors, check:
- SMTP credentials
- Firewall/network access
- Port availability (usually 587 for TLS)

## Troubleshooting

| Error | Solution |
|-------|----------|
| "Invalid login credentials" | Check SMTP_USER and SMTP_PASSWORD |
| "SMTP connection timeout" | Verify SMTP_HOST and SMTP_PORT are correct |
| "Gmail password rejected" | Generate new App Password from Google Account |
| "Emails not received" | Check spam folder, verify FROM email address |

## Production Checklist

- [ ] Update SMTP credentials from `.env.example` to `.env`
- [ ] Test sending all email types
- [ ] Add email verification to registration flow
- [ ] Add password reset functionality
- [ ] Monitor email delivery rates
- [ ] Set up email bounce handling
- [ ] Configure email footer with company info
- [ ] Test emails on various email clients
- [ ] Set up unsubscribe links (for newsletters)
