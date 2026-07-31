# Cloudinary Setup & ID Upload Configuration

## Overview
GOTRIKE uses Cloudinary for secure storage and management of driver ID documents (national ID, passport, driver's license). This guide covers setup, configuration, and usage.

## Prerequisites
- Cloudinary account (free or paid)
- Node.js and npm installed
- GOTRIKE backend environment

## Step 1: Create Cloudinary Account

1. Go to [cloudinary.com](https://cloudinary.com)
2. Click "Sign Up" and create a free account
3. Verify your email
4. Accept default settings or customize cloud name

## Step 2: Get Cloudinary Credentials

1. Log in to Cloudinary Dashboard
2. Go to **Settings** (gear icon, top right)
3. Copy your credentials:
   - **Cloud Name** - Under "Account" tab
   - **API Key** - Under "Account" tab
   - **API Secret** - Under "Account" tab (keep secret!)

## Step 3: Configure Environment

Update `BACKEND/.env`:

```env
# Cloudinary Configuration (for ID uploads)
CLOUDINARY_CLOUD_NAME=your_cloud_name_here
CLOUDINARY_API_KEY=your_api_key_here
CLOUDINARY_API_SECRET=your_api_secret_here
CLOUDINARY_FOLDER=gotrike/ids
```

Replace with your actual credentials from Step 2.

## Step 4: Database Schema

Create the `driver_documents` table:

```sql
CREATE TABLE driver_documents (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_type VARCHAR(50) NOT NULL,
  document_url TEXT NOT NULL,
  cloudinary_id TEXT NOT NULL,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  verification_notes TEXT,
  uploaded_at TIMESTAMP DEFAULT NOW(),
  verified_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, document_type)
);

CREATE INDEX idx_driver_documents_user_id ON driver_documents(user_id);
CREATE INDEX idx_driver_documents_status ON driver_documents(status);
```

## Step 5: Install Dependencies

```bash
cd BACKEND
npm i cloudinary multer
```

## API Endpoints

### Upload ID Document
**POST** `/api/id-verification/upload`

**Headers**:
- `Authorization: Bearer <token>`
- `Content-Type: multipart/form-data`

**Body**:
- `document` (file) - JPEG, PNG, or PDF (max 5MB)
- `userId` (string) - User UUID
- `idType` (string) - One of: `national_id`, `passport`, `drivers_license`

**Response**:
```json
{
  "success": true,
  "message": "ID document uploaded successfully",
  "data": {
    "documentType": "national_id",
    "url": "https://res.cloudinary.com/...",
    "uploadedAt": "2026-06-06T12:00:00.000Z"
  }
}
```

### Get User Documents
**GET** `/api/id-verification/:userId`

**Headers**:
- `Authorization: Bearer <token>`

**Response**:
```json
{
  "success": true,
  "data": [
    {
      "document_type": "national_id",
      "document_url": "https://res.cloudinary.com/...",
      "status": "pending",
      "uploaded_at": "2026-06-06T12:00:00.000Z",
      "verified_at": null
    }
  ]
}
```

### Verify Document (Admin)
**POST** `/api/id-verification/verify`

**Headers**:
- `Authorization: Bearer <admin_token>`
- `Content-Type: application/json`

**Body**:
```json
{
  "userId": "uuid-here",
  "documentType": "national_id",
  "status": "approved",
  "notes": "Document verified"
}
```

### Delete Document
**DELETE** `/api/id-verification/:userId/:documentType`

**Headers**:
- `Authorization: Bearer <token>`

**Response**:
```json
{
  "success": true,
  "message": "Document deleted successfully"
}
```

### Check Cloudinary Status
**GET** `/api/id-verification/health/status`

**Response**:
```json
{
  "connected": true,
  "message": "Cloudinary connection successful",
  "cloudName": "your_cloud_name"
}
```

## Usage Examples

### JavaScript/Node.js

```javascript
// Upload ID
const formData = new FormData();
formData.append('document', fileInput.files[0]);
formData.append('userId', 'user-uuid');
formData.append('idType', 'national_id');

const response = await fetch('/api/id-verification/upload', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`
  },
  body: formData
});

const data = await response.json();
console.log(data);
```

### React Native (Mobile App)

```typescript
import * as DocumentPicker from 'expo-document-picker';

const uploadId = async () => {
  const doc = await DocumentPicker.getDocumentAsync({
    type: 'image/*'
  });

  if (doc.type === 'success') {
    const formData = new FormData();
    formData.append('document', {
      uri: doc.uri,
      type: 'image/jpeg',
      name: 'id.jpg'
    });
    formData.append('userId', userId);
    formData.append('idType', 'national_id');

    const response = await axios.post(
      '/api/id-verification/upload',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      }
    );
  }
};
```

### Next.js Web (Web App)

```typescript
// pages/api/upload-id.ts
import formidable from 'formidable';
import fs from 'fs';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const form = formidable({
    uploadDir: './public/uploads',
    keepExtensions: true,
  });

  const [fields, files] = await form.parse(req);
  const file = files.document[0];

  // Send to backend
  const formData = new FormData();
  formData.append('document', fs.createReadStream(file.filepath));
  formData.append('userId', fields.userId[0]);
  formData.append('idType', fields.idType[0]);

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}/api/id-verification/upload`,
    {
      method: 'POST',
      body: formData,
      headers: {
        'Authorization': `Bearer ${token}`
      }
    }
  );

  return res.json(await response.json());
}
```

## Cloudinary Security Features

### Folder Organization
```
gotrike/
├── ids/
│  ├── {userId}/
│  │  ├── national_id_1234567890.jpg
│  │  ├── passport_1234567890.jpg
│  │  └── drivers_license_1234567890.jpg
```

### Access Control
- Documents tagged by user ID for easy filtering
- 30-day token expiry for temporary access
- Secure signed URLs prevent unauthorized access

### Retention Policy
- Admin can delete documents after verification
- Automatic cloudinary cleanup integration available

## Monitoring & Logging

### Check Upload Status
```bash
curl http://localhost:3000/api/id-verification/health/status
```

### View Uploads in Dashboard
1. Log in to Cloudinary
2. Go to **Media Library**
3. Search for tag: `gotrike/ids`
4. Filter by user ID or document type

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "No matching version found for cloudinary" | Update npm: `npm install -g npm@latest` |
| "Invalid Cloudinary credentials" | Verify credentials in Dashboard > Settings |
| "File too large" | Max size is 5MB, check file size |
| "ENOENT: no such file or directory uploads" | Create `BACKEND/uploads` directory |
| Documents not showing in dashboard | Check tags and CLOUDINARY_FOLDER setting |

## Production Recommendations

1. **Use environment variables** - Never hardcode credentials
2. **Enable versioning** - Track document history
3. **Set retention policies** - Auto-delete after 90 days
4. **Enable moderation** - Use Cloudinary's AI moderation
5. **Monitor bandwidth** - Track usage in Dashboard
6. **Enable backups** - Download documents periodically
7. **Use HTTPS only** - For all API calls

## API Limits

| Feature | Free | Paid |
|---------|------|------|
| Monthly uploads | 125,000 | Unlimited |
| Storage | 10 GB | Unlimited |
| Bandwidth | 10 GB | Unlimited |
| API calls/hr | Unlimited | Unlimited |

## Additional Resources

- [Cloudinary Docs](https://cloudinary.com/documentation)
- [Upload API Reference](https://cloudinary.com/documentation/image_upload_api_reference)
- [Security Best Practices](https://cloudinary.com/documentation/security)
- [Transformation Reference](https://cloudinary.com/documentation/transformation_reference)

## Support

For issues:
1. Check Cloudinary Dashboard logs
2. Enable verbose logging in Node.js
3. Contact Cloudinary support
4. Review API error responses

## Cost Estimation

For GOTRIKE with 10,000 drivers:
- **10,000 drivers × 3 documents each = 30,000 images**
- **Storage needed: ~1.5 GB** (50KB per image avg)
- **Free tier covers easily** (10 GB included)
- **Monthly cost: $0 (free tier)**

Premium features at scale:
- Moderation: +$0.10 per image
- Custom transformations: +$5-20/month
- Enhanced security: +$99/month
