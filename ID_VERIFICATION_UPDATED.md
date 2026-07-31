# ID Verification Integration Guide (Updated)

## Overview
GOTRIKE uses Cloudinary to store ID document images in your existing `driver_profiles` and `passenger_profiles` tables. This integrates with your `id_front_image_url` and `id_back_image_url` fields—no new database tables needed!

## Quick Start

### 1. Database
Your schema already has what you need:
```sql
-- In passenger_profiles and driver_profiles:
id_front_image_url TEXT,
id_back_image_url TEXT,
id_number VARCHAR(100),
valid_id_id UUID REFERENCES valid_ids(id),
id_expiration_date DATE,
is_verified BOOLEAN DEFAULT FALSE,
```

✅ No schema changes needed!

### 2. Backend Setup
```bash
cd BACKEND
npm i  # installs cloudinary and multer
```

### 3. Cloudinary Configuration
1. Sign up at [cloudinary.com](https://cloudinary.com)
2. Get credentials from Dashboard > Settings
3. Update `BACKEND/.env`:
   ```env
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   CLOUDINARY_FOLDER=gotrike/ids
   ```

### 4. Start Server
```bash
npm run dev
```

Test:
```bash
curl http://localhost:3000/api/id-verification/health/status
```

## API Endpoints

### Upload ID Image
**POST** `/api/id-verification/upload`

Upload front or back of ID to profile.

**Body** (form-data):
- `document` (file): JPEG, PNG, or PDF (max 5MB)
- `userId` (string): User UUID
- `role` (string): `passenger` or `driver`
- `idType` (string): `front` or `back`

**Response**:
```json
{
  "success": true,
  "data": {
    "role": "driver",
    "imageType": "front",
    "url": "https://res.cloudinary.com/...",
    "uploadedAt": "2026-06-07T12:00:00Z"
  }
}
```

### Get Profile with ID Images
**GET** `/api/id-verification/:userId?role=driver`

Returns the profile with image URLs and verification status.

**Response**:
```json
{
  "success": true,
  "data": {
    "id_front_image_url": "https://res.cloudinary.com/...",
    "id_back_image_url": "https://res.cloudinary.com/...",
    "id_number": "12345678",
    "id_expiration_date": "2028-06-07",
    "is_verified": false
  }
}
```

### Update ID Information
**POST** `/api/id-verification/update-info`

Update ID number and expiration date.

**Body**:
```json
{
  "userId": "user-uuid",
  "role": "driver",
  "idType": "national_id",
  "idNumber": "12345678",
  "idExpirationDate": "2028-06-07"
}
```

### Verify Profile (Admin)
**POST** `/api/id-verification/verify`

Mark profile as verified/unverified.

**Body**:
```json
{
  "userId": "user-uuid",
  "role": "driver",
  "isVerified": true
}
```

## Frontend Examples

### React Native

```typescript
import * as DocumentPicker from 'expo-document-picker';
import axios from 'axios';

// Upload front ID
const uploadIdFront = async () => {
  const doc = await DocumentPicker.getDocumentAsync({ type: 'image/*' });
  
  if (doc.type === 'success') {
    const formData = new FormData();
    formData.append('document', {
      uri: doc.uri,
      type: 'image/jpeg',
      name: `id_front.jpg`
    });
    formData.append('userId', userId);
    formData.append('role', 'driver');
    formData.append('idType', 'front');

    const response = await axios.post(
      `${API_URL}/id-verification/upload`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${token}`
        }
      }
    );
    
    console.log('Uploaded:', response.data.data.url);
  }
};
```

### Next.js

```typescript
'use client';
import { useState } from 'react';
import axios from 'axios';

export default function VerifyId() {
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);

  const handleUpload = async (file: File, imageType: 'front' | 'back') => {
    const formData = new FormData();
    formData.append('document', file);
    formData.append('userId', userId);
    formData.append('role', userRole);
    formData.append('idType', imageType);

    await axios.post(
      `${process.env.NEXT_PUBLIC_API_URL}/id-verification/upload`,
      formData,
      {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      }
    );
  };

  return (
    <div>
      <input
        type="file"
        accept="image/*"
        onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0], 'front')}
      />
      <input
        type="file"
        accept="image/*"
        onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0], 'back')}
      />
    </div>
  );
}
```

## How It Works

1. **Upload**: Images sent to Cloudinary, URL stored in profile
2. **Storage**: `id_front_image_url` and `id_back_image_url` updated
3. **Verification**: Admin marks `is_verified = true` when approved
4. **Access**: Profile endpoints return image URLs for display

## Directory Structure

Files created/modified:
```
BACKEND/
├── src/
│   ├── services/
│   │   └── cloudinaryService.js  (new)
│   ├── controllers/
│   │   └── idVerificationController.js  (updated)
│   └── routes/
│       └── idVerificationRoutes.js  (updated)
├── .env  (updated with Cloudinary config)
├── package.json  (added cloudinary, multer)
└── uploads/  (temporary storage, auto-cleaned)
```

## Error Handling

| Code | Error | Solution |
|------|-------|----------|
| 400 | Invalid role | Use `passenger` or `driver` |
| 401 | Unauthorized | Include valid JWT token |
| 413 | File too large | Max 5MB |
| 500 | Cloudinary error | Check credentials in .env |

## Testing

```bash
# Check Cloudinary connection
curl http://localhost:3000/api/id-verification/health/status

# Upload test
curl -X POST http://localhost:3000/api/id-verification/upload \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "document=@test.jpg" \
  -F "userId=UUID" \
  -F "role=driver" \
  -F "idType=front"

# Get profile
curl http://localhost:3000/api/id-verification/UUID?role=driver \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Next Steps

1. Upload UI in driver/passenger signup
2. Admin dashboard for verification
3. Email notifications on approval
4. Document expiration tracking
