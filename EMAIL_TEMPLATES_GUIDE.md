# Email Templates System

## Overview
GOTRIKE uses a template-based email system with the following features:
- Separate HTML template files for easy editing
- Variable substitution system
- Template caching for performance
- Easy to customize without code changes

## Template Files Location
```
BACKEND/src/templates/email/
├── verification.html           # Email verification
├── password-reset.html         # Password reset
├── welcome.html                # Account welcome
├── booking-confirmation.html   # Booking confirmation
├── booking-completion.html     # Booking completed
└── notification.html           # Generic notifications
```

## Template Engine

**File**: `BACKEND/src/utils/templateEngine.js`

### Methods
```javascript
const templateEngine = require('../utils/templateEngine');

// Load and render template
const html = templateEngine.renderTemplate('verification', {
  firstName: 'John',
  verificationLink: 'http://...'
});

// Load template without rendering
const template = templateEngine.loadTemplate('verification');

// Render already loaded template
const html = templateEngine.render(template, variables);

// Clear cache
templateEngine.clearCache();
templateEngine.clearTemplateCache('verification');
```

## Available Templates

### 1. Email Verification
**File**: `verification.html`

**Variables**:
- `{{firstName}}` - User's first name
- `{{verificationLink}}` - Verification URL with token

**Use Case**: Send after registration to verify email

```javascript
await emailService.sendVerificationEmail(
  email,
  'John',
  'token123'
);
```

### 2. Password Reset
**File**: `password-reset.html`

**Variables**:
- `{{firstName}}` - User's first name
- `{{resetLink}}` - Password reset URL with token

**Use Case**: Forgotten password recovery

```javascript
await emailService.sendPasswordResetEmail(
  email,
  'John',
  'resetToken123'
);
```

### 3. Welcome Email
**File**: `welcome.html`

**Variables**:
- `{{firstName}}` - User's first name

**Use Case**: After email verification success

```javascript
await emailService.sendWelcomeEmail(email, 'John');
```

### 4. Booking Confirmation
**File**: `booking-confirmation.html`

**Variables**:
- `{{firstName}}` - User's first name
- `{{bookingId}}` - Booking ID
- `{{pickupAddress}}` - Pickup location
- `{{dropoffAddress}}` - Dropoff location
- `{{bookedTime}}` - Booking timestamp

**Use Case**: Confirm new booking

```javascript
await emailService.sendBookingConfirmation(
  email,
  'John',
  {
    bookingId: 'BK123456',
    pickupAddress: 'MOA, Pasay',
    dropoffAddress: 'Makati CBD',
    bookedTime: new Date()
  }
);
```

### 5. Booking Completion
**File**: `booking-completion.html`

**Variables**:
- `{{firstName}}` - User's first name
- `{{bookingId}}` - Booking ID
- `{{driverName}}` - Driver's name
- `{{distance}}` - Distance in km
- `{{duration}}` - Duration in minutes
- `{{fare}}` - Total fare amount

**Use Case**: Confirm trip completion

```javascript
await emailService.sendBookingCompletionEmail(
  email,
  'John',
  {
    bookingId: 'BK123456',
    fare: 250,
    distance: 5.2,
    duration: 15,
    driverName: 'Juan'
  }
);
```

### 6. Generic Notification
**File**: `notification.html`

**Variables**:
- `{{title}}` - Email title
- `{{message}}` - Email message/content

**Use Case**: Any notification not covered above

```javascript
await emailService.sendNotification(
  email,
  'New Message',
  'You have a new message',
  '<p>Driver sent you a message...</p>'
);
```

## Customizing Templates

### Edit Template Colors
All templates use inline CSS. To change colors:

1. Open the template file
2. Find the color value (e.g., `#4CAF50` for green)
3. Replace with your brand color

**Common color placeholders**:
- Green: `#4CAF50` (verification, welcome, completion)
- Orange: `#FF9800` (password reset)
- Blue: `#2196F3` (booking, notifications)

### Add New Variables
1. Add placeholder in template: `{{variableName}}`
2. Pass in variables object when rendering:
```javascript
templateEngine.renderTemplate('template-name', {
  variableName: 'value'
});
```

### Create New Template
1. Create file: `BACKEND/src/templates/email/new-template.html`
2. Add HTML with variable placeholders: `{{variable}}`
3. Use in emailService:
```javascript
const htmlContent = templateEngine.renderTemplate('new-template', {
  variable: value
});
```

## HTML Email Best Practices

**Tips for maintaining email templates**:
- Use inline CSS (not `<style>` tags) for email compatibility
- Use tables for layout (some clients don't support flexbox)
- Set max-width to 600px
- Use web-safe fonts
- Always include text fallback for images
- Test in major email clients (Gmail, Outlook, Apple Mail)

## Testing Templates

### Local Testing
```bash
# 1. Start server with test database
npm run dev

# 2. Test email endpoint
curl -X POST http://localhost:3000/api/email/send-password-reset \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","firstName":"John"}'

# 3. Check email inbox
```

### Preview HTML Files
Open any `.html` file in a browser to preview the template layout

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Variables not replaced | Check placeholder syntax: `{{variableName}}` |
| Template not found | Verify file name in `src/templates/email/` |
| Styling looks wrong | Check inline CSS, test in email client |
| Template caching issues | Call `templateEngine.clearCache()` |

## Performance Notes

- Templates are cached in memory on first load
- Subsequent renders use cached version
- Cache cleared on server restart
- Cache can be manually cleared: `templateEngine.clearCache()`

## Production Checklist

- [ ] Update all email addresses in templates
- [ ] Test all email types in production SMTP
- [ ] Customize brand colors to match GOTRIKE
- [ ] Add company logo if needed
- [ ] Test emails in major email clients
- [ ] Set up unsubscribe links
- [ ] Monitor email delivery rates
