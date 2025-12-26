# Authentication System

This application uses JWT (JSON Web Tokens) for authentication with role-based access control.

## Setup

1. **Configure Environment Variables**

   Add the following to your `.env` file:

   ```env
   # JWT Secret (generate a secure random string, minimum 32 characters)
   JWT_SECRET=your_secure_jwt_secret_here

   # Default admin credentials (optional, for seeding)
   ADMIN_EMAIL=admin@webcam-archives.com
   ADMIN_PASSWORD=admin123
   ```

2. **Run Database Migrations**

   ```bash
   npx prisma migrate deploy
   ```

3. **Seed Default Admin User**

   ```bash
   npm run db:seed
   ```

   This will create an admin user with the credentials specified in your `.env` file.

## User Roles

- **USER**: Standard user role (default)
- **ADMIN**: Administrator role with full access

## API Endpoints

### Public Endpoints

- `GET /api/webcams` - List all webcams (public, no authentication required)
- `GET /api/webcams/[id]/history` - Get webcam history (public)

### Authentication Endpoints

#### Register a new user

```bash
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "secure_password",
  "name": "John Doe",
  "role": "USER"  // Optional: "USER" or "ADMIN", defaults to "USER"
}

# Response
{
  "user": {
    "id": "...",
    "email": "user@example.com",
    "name": "John Doe",
    "role": "USER",
    "createdAt": "..."
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### Login

```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "secure_password"
}

# Response
{
  "user": {
    "id": "...",
    "email": "user@example.com",
    "name": "John Doe",
    "role": "USER"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Protected Endpoints (ADMIN Only)

The following endpoints require authentication with an ADMIN role:

#### Create/Update Webcam

```bash
POST /api/webcams
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json

{
  "name": "Mountain View Camera",
  "url": "https://example.com/webcam.jpg",
  "refreshRate": 900
}
```

#### Update Webcam

```bash
PATCH /api/webcams/[webcamId]
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json

{
  "name": "Updated Camera Name",
  "active": true,
  "refreshRate": 1800
}
```

#### Delete Webcam

```bash
DELETE /api/webcams/[webcamId]
Authorization: Bearer YOUR_JWT_TOKEN
```

#### Manual Snapshot Capture

```bash
POST /api/webcams/[webcamId]/capture
Authorization: Bearer YOUR_JWT_TOKEN
```

## Using the JWT Token

After successful login or registration, you'll receive a JWT token. Include this token in the Authorization header for all protected requests:

```bash
Authorization: Bearer YOUR_JWT_TOKEN
```

Example with curl:

```bash
curl -X POST http://localhost:3000/api/webcams/[id]/capture \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json"
```

Example with fetch:

```javascript
const response = await fetch('/api/webcams/123/capture', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
});
```

## Token Expiration

JWT tokens expire after 7 days. After expiration, users must log in again to obtain a new token.

## Security Best Practices

1. **Change Default Admin Password**: After first deployment, immediately change the default admin password
2. **Use Strong JWT Secret**: Generate a cryptographically secure random string for `JWT_SECRET`
3. **HTTPS Only**: Always use HTTPS in production to protect tokens in transit
4. **Secure Storage**: Store JWT tokens securely (httpOnly cookies or secure storage, not localStorage for sensitive apps)
5. **Regular Rotation**: Consider implementing token refresh mechanisms for long-lived sessions

## Error Responses

### 401 Unauthorized

```json
{
  "error": "Authentication required"
}
```

### 403 Forbidden

```json
{
  "error": "Admin access required"
}
```

### 400 Bad Request

```json
{
  "error": "Validation failed",
  "details": [...]
}
```

## Testing

You can test the authentication system with curl:

```bash
# Login as admin
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@webcam-archives.com","password":"admin123"}'

# Use the returned token to create a webcam
curl -X POST http://localhost:3000/api/webcams \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Camera","url":"https://example.com/cam.jpg"}'
```
