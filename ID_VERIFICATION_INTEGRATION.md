# ID Verification Integration Guide

## Quick Start

### 1. Backend Setup
```bash
cd BACKEND
npm i  # installs cloudinary and multer
```

### 2. Cloudinary Setup
1. Sign up at [cloudinary.com](https://cloudinary.com)
2. Get credentials from Dashboard > Settings
3. Update `BACKEND/.env`:
   ```env
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   CLOUDINARY_FOLDER=gotrike/ids
   ```

### 3. Database Schema
Run the updated SQL schema:
```bash
psql -U postgres -d gotrike -f DB/MAIN.sql
```
This includes the new `driver_documents` table.

### 4. Start Server
```bash
npm run dev
```

Test connection:
```bash
curl http://localhost:3000/api/id-verification/health/status
```

## Frontend Integration

### React Native (Mobile)

**Upload Document**:
```typescript
import * as DocumentPicker from 'expo-document-picker';
import axios from 'axios';

const uploadDriverId = async (userId: string, idType: string) => {
  try {
    const doc = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'application/pdf']
    });

    if (doc.type === 'success') {
      const formData = new FormData();
      formData.append('document', {
        uri: doc.uri,
        type: doc.mimeType || 'image/jpeg',
        name: doc.name
      });
      formData.append('userId', userId);
      formData.append('idType', idType);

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

      console.log('Upload success:', response.data);
    }
  } catch (error) {
    console.error('Upload error:', error);
  }
};

// Usage
uploadDriverId(userId, 'national_id');
```

**Fetch User Documents**:
```typescript
const fetchMyDocuments = async (userId: string) => {
  const response = await axios.get(
    `${API_URL}/id-verification/${userId}`,
    {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    }
  );
  
  return response.data.data;
};
```

### Next.js (Web)

**Upload Component**:
```typescript
// pages/dashboard/verify-id.tsx
import { useState } from 'react';
import axios from 'axios';

export default function VerifyIdPage() {
  const [file, setFile] = useState<File | null>(null);
  const [idType, setIdType] = useState('national_id');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!file) {
      setMessage('Please select a file');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('document', file);
      formData.append('userId', userId); // Get from auth context
      formData.append('idType', idType);

      const response = await axios.post(
        `${process.env.NEXT_PUBLIC_API_URL}/id-verification/upload`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            'Authorization': `Bearer ${token}` // Get from auth context
          }
        }
      );

      setMessage('Upload successful!');
      setFile(null);
    } catch (error: any) {
      setMessage(`Error: ${error.response?.data?.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label>ID Type:</label>
        <select value={idType} onChange={(e) => setIdType(e.target.value)}>
          <option value="national_id">National ID</option>
          <option value="passport">Passport</option>
          <option value="drivers_license">Driver's License</option>
        </select>
      </div>

      <div>
        <label>Upload Document:</label>
        <input
          type="file"
          accept="image/*,.pdf"
          onChange={handleFileChange}
          disabled={loading}
        />
      </div>

      <button type="submit" disabled={!file || loading}>
        {loading ? 'Uploading...' : 'Upload'}
      </button>

      {message && <p>{message}</p>}
    </form>
  );
}
```

**View Documents**:
```typescript
// components/DocumentsList.tsx
import { useEffect, useState } from 'react';
import axios from 'axios';

interface Document {
  document_type: string;
  document_url: string;
  status: string;
  uploaded_at: string;
  verified_at?: string;
}

export default function DocumentsList({ userId }: { userId: string }) {
  const [documents, setDocuments] = useState<Document[]>([]);

  useEffect(() => {
    const fetchDocs = async () => {
      const response = await axios.get(
        `${process.env.NEXT_PUBLIC_API_URL}/id-verification/${userId}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );
      setDocuments(response.data.data);
    };

    fetchDocs();
  }, [userId]);

  return (
    <div>
      <h2>Your Documents</h2>
      {documents.map((doc) => (
        <div key={doc.document_type}>
          <h3>{doc.document_type}</h3>
          <p>Status: {doc.status}</p>
          <img 
            src={doc.document_url} 
            alt={doc.document_type}
            style={{ maxWidth: '300px' }}
          />
        </div>
      ))}
    </div>
  );
}
```

## API Reference Summary

| Endpoint | Method | Purpose | Auth |
|----------|--------|---------|------|
| `/id-verification/upload` | POST | Upload document | Required |
| `/id-verification/:userId` | GET | Get user documents | Required |
| `/id-verification/verify` | POST | Verify document (admin) | Admin |
| `/id-verification/:userId/:docType` | DELETE | Delete document | Required |
| `/id-verification/health/status` | GET | Check Cloudinary | None |

## Workflow

### Driver Registration Flow
1. **Register** via `/api/auth/register`
2. **Verify Email** via `/api/auth/verify-email`
3. **Upload ID** via `/api/id-verification/upload`
4. **Wait** for admin verification
5. **Approved** status allows online mode

### Admin Verification Flow
1. Admin receives notification of pending documents
2. Admin reviews document in Cloudinary dashboard
3. Admin calls `/api/id-verification/verify` with approve/reject
4. Driver receives email notification
5. Driver can go online if approved

## Error Handling

**Common Errors**:
- `400`: Missing fields, invalid ID type, or invalid file
- `401`: Not authenticated
- `403`: Not authorized (admin only endpoint)
- `404`: Document not found
- `413`: File too large (max 5MB)
- `500`: Server or Cloudinary error

**Example Error Response**:
```json
{
  "success": false,
  "message": "Invalid file type. Allowed: JPEG, PNG, PDF"
}
```

## Testing

### Manual Test
```bash
# 1. Upload test
curl -X POST http://localhost:3000/api/id-verification/upload \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "document=@test.jpg" \
  -F "userId=UUID" \
  -F "idType=national_id"

# 2. Check status
curl http://localhost:3000/api/id-verification/health/status

# 3. List docs
curl http://localhost:3000/api/id-verification/UUID \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Postman Collection
- **Method**: POST
- **URL**: `http://localhost:3000/api/id-verification/upload`
- **Headers**: 
  - `Authorization: Bearer <token>`
- **Body** (form-data):
  - `document` (file): Select test image
  - `userId` (text): User UUID
  - `idType` (text): national_id

## Security Considerations

1. **File Validation**
   - Max size: 5MB
   - Allowed types: JPEG, PNG, PDF
   - Validated on both client & server

2. **Authentication**
   - All endpoints require JWT token
   - Verify admin role for verification endpoint

3. **Cloudinary Security**
   - API secret never exposed to client
   - Signed URLs for temporary access
   - Document tagged by user ID

4. **Database Security**
   - Cascade delete on user removal
   - Status prevents unauthorized approval

## Performance Tips

1. **Compress images** before upload
2. **Lazy load** document list
3. **Cache** Cloudinary responses
4. **Batch verify** documents in admin panel
5. **Monitor** Cloudinary bandwidth usage

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Upload fails with 400 | Check file type and size |
| Upload fails with 401 | Verify token is valid |
| Upload fails with 500 | Check Cloudinary credentials in .env |
| Document not visible | Wait for page refresh, check status |
| Cloudinary credentials error | Verify CLOUDINARY_* in .env |

## Next Steps

1. Integrate document upload UI in driver registration flow
2. Create admin dashboard for document verification
3. Send email notifications on approval/rejection
4. Add document expiration tracking
5. Implement OCR for automatic document validation
