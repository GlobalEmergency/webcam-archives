# Webcam Archives 🌐📸

[![CI](https://github.com/GlobalEmergency/webcam-archives/actions/workflows/ci.yml/badge.svg)](https://github.com/GlobalEmergency/webcam-archives/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16.1-black.svg)](https://nextjs.org/)
[![Tests](https://img.shields.io/badge/Tests-40%20passing-success.svg)]()
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Webcam monitoring and historical archiving system built with Next.js 16, TypeScript, and following SOLID principles.

## 🚀 Features

- **Real-time monitoring** of multiple public webcams
- **JWT Authentication** with role-based access control (ADMIN/USER)
- **Mobile-first UI** with responsive design
- **AWS S3 storage** for image history
- **CloudFront CDN support** for faster image delivery and global caching (optional)
- **OCR detection** of date/time in images using Google Cloud Vision API
- **PostgreSQL database** for metadata with Prisma ORM
- **Modern interface** with glassmorphism design and smooth animations
- **Vercel deployment** with serverless functions and scheduled cron jobs
- **Automatic database migrations** on deployment
- **Full test coverage** with Vitest + React Testing Library
- **ESLint + Prettier** for code quality
- **SOLID architecture** with dependency injection

## 🧪 Testing

**40 tests** with Vitest + React Testing Library:

```bash
# Run all tests
npm test

# Run tests in watch mode
npm test -- --watch

# Run tests with coverage
npm test -- --coverage

# Run tests with UI
npm run test:ui
```

### Test Coverage

- ✅ React components (WebcamCard, WebcamGrid, AddWebcamButton)
- ✅ Backend utilities (imageProcessor, parseDateFromText)
- ✅ Validation schemas (Zod)
- ✅ GitHub Actions CI/CD pipeline

## 📋 Prerequisites

- **Node.js 20.18.1 LTS** (use nvm: `nvm use`)
- PostgreSQL (or Vercel Postgres)
- AWS S3 account
- Google Cloud API Key (for OCR, optional)

## 🛠️ Installation

1. **Clone and install dependencies:**

```bash
npm install
```

2. **Configure environment variables:**

Create a `.env` file based on `.env.example`:

```env
# Database
DATABASE_URL="postgresql://..."

# AWS S3
AWS_REGION=eu-west-1
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
S3_BUCKET_NAME=webcam-archive

# Authentication
JWT_SECRET=your_secure_random_jwt_secret_minimum_32_chars
ADMIN_EMAIL=admin@yourapp.com
ADMIN_PASSWORD=your_secure_password

# Optional
CLOUDFRONT_DISTRIBUTION_DOMAIN=d123456789.cloudfront.net  # Optional: for faster image delivery
GOOGLE_CLOUD_API_KEY=your_api_key
CRON_SECRET=your_secret_for_cron_auth
ALLOWED_ORIGINS=http://localhost:3000
```

3. **Setup database:**

```bash
# Run migrations
npx prisma migrate dev

# Generate Prisma client (automatic via postinstall)
npx prisma generate
```

4. **Seed database with admin user and webcams:**

```bash
npm run db:seed
```

This creates:

- An admin user (email/password from `.env`)
- Initial webcams from `WEBCAM_SOURCES` environment variable

## 🏃 Local Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## 🔍 Code Quality

```bash
# Type checking
npm run type-check

# Linting
npm run lint

# Format code
npm run format

# Check formatting
npm run format:check
```

## 📦 Deployment on Vercel

### Quick Start

1. **Connect your repository to Vercel**

2. **Configure environment variables** in Vercel Dashboard (see `.env.example` for all required variables)

3. **Deploy** - Database migrations run automatically on build

4. **Seed admin user** after first deployment:
   ```bash
   vercel env pull .env
   npm run db:seed
   ```

### Automatic Migration on Build

The build script automatically runs database migrations:

```json
{
  "scripts": {
    "build": "prisma migrate deploy && next build"
  }
}
```

This ensures your database schema is always up-to-date with each deployment.

### Detailed Instructions

See [DEPLOYMENT.md](./DEPLOYMENT.md) for complete deployment instructions including:

- Environment variable setup
- Database configuration
- Admin user creation
- Cron job configuration
- Troubleshooting

### Cron Job

The system automatically processes all webcams every 15 minutes via Vercel Cron (configured in `vercel.json`).

## 🎨 Project Structure

```
webcam-archives/
├── src/
│   ├── app/                      # Next.js App Router
│   │   ├── layout.tsx           # Root layout
│   │   ├── page.tsx             # Home page
│   │   └── api/                 # API Routes
│   │       ├── webcams/
│   │       │   ├── route.ts     # GET/POST webcams
│   │       │   └── [webcamId]/
│   │       │       └── capture/
│   │       │           └── route.ts  # POST capture snapshot
│   │       └── cron/
│   │           └── process-webcams/
│   │               └── route.ts  # GET cron job
│   ├── components/              # React components
│   │   ├── webcam-grid.tsx     # Grid of webcams
│   │   ├── webcam-card.tsx     # Individual webcam card
│   │   └── add-webcam-button.tsx  # Add webcam modal
│   └── lib/
│       └── types/               # TypeScript types
├── lib/                         # Backend (SOLID architecture)
│   ├── prisma.js               # Prisma client
│   ├── s3.js                   # AWS S3 service
│   ├── imageProcessor.js       # OCR processing
│   ├── middleware.js           # Validation schemas
│   ├── repositories/           # Data access layer
│   ├── storage/                # Storage abstraction
│   ├── processors/             # Business logic
│   ├── fetchers/               # External data fetching
│   └── use-cases/              # Application use cases
├── prisma/
│   └── schema.prisma           # Database schema
├── tests/
│   └── unit/                   # Unit tests
└── .github/
    └── workflows/
        └── ci.yml              # GitHub Actions CI/CD
```

## 🔧 API Endpoints

### Authentication

#### POST `/api/auth/register`

Register a new user.

**Request:**

```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "John Doe"
}
```

**Response:**

```json
{
  "user": { "id": "...", "email": "...", "role": "USER" },
  "token": "jwt_token..."
}
```

#### POST `/api/auth/login`

Login with credentials.

**Request:**

```json
{
  "email": "admin@example.com",
  "password": "password123"
}
```

**Response:**

```json
{
  "user": { "id": "...", "email": "...", "role": "ADMIN" },
  "token": "jwt_token..."
}
```

### Webcams (Public)

#### GET `/api/webcams`

Get all active webcams with their latest capture. **Public endpoint.**

**Response:**

```json
[
  {
    "id": "uuid",
    "name": "Webcam Name",
    "url": "https://...",
    "snapshots": [
      {
        "id": "uuid",
        "s3Url": "https://signed-url...",
        "capturedAt": "2025-12-25T12:00:00Z"
      }
    ]
  }
]
```

### Webcams (ADMIN Only)

#### POST `/api/webcams`

Add a new webcam. **Requires ADMIN role.**

**Headers:**

```
Authorization: Bearer <jwt_token>
```

**Request:**

```json
{
  "name": "Webcam Name",
  "url": "https://...",
  "refreshRate": 900
}
```

**Response:** `201 Created`

#### PATCH `/api/webcams/:id`

Update a webcam. **Requires ADMIN role.**

**Headers:**

```
Authorization: Bearer <jwt_token>
```

#### DELETE `/api/webcams/:id`

Delete a webcam. **Requires ADMIN role.**

**Headers:**

```
Authorization: Bearer <jwt_token>
```

#### POST `/api/webcams/:id/capture`

Capture an image from the webcam, process with OCR, and upload to S3. **Requires ADMIN role.**

**Headers:**

```
Authorization: Bearer <jwt_token>
```

**Response:**

```json
{
  "id": "uuid",
  "webcamId": "uuid",
  "s3Url": "https://signed-url...",
  "capturedAt": "2025-12-25T12:00:00Z"
}
```

### GET `/api/cron/process-webcams`

Process all webcams (captures snapshots for all active webcams).

**Headers:** `Authorization: Bearer <CRON_SECRET>`

**Response:**

```json
{
  "message": "Cron job completed",
  "results": [...]
}
```

## 🤖 Date/Time Detection

The system uses Google Cloud Vision API to detect text in images and extract date/time information. This is useful because each webcam updates its image at different frequencies and formats.

If `GOOGLE_CLOUD_API_KEY` is not configured, the system works without date/time detection.

## 🏗️ Architecture

The backend follows **SOLID principles**:

- **Single Responsibility**: Each class has one purpose
- **Open/Closed**: Extensible without modification
- **Liskov Substitution**: Interfaces are properly honored
- **Interface Segregation**: Small, focused interfaces
- **Dependency Inversion**: Constructor injection for dependencies

Example use case:

```javascript
const captureSnapshotUseCase = new CaptureSnapshotUseCase(
  webcamRepository, // Database access
  imageStorage, // S3 upload
  imageProcessor, // OCR processing
  webcamFetcher // HTTP fetching
);
```

## 🔐 Authentication & Authorization

The application uses JWT (JSON Web Tokens) for authentication with role-based access control.

- **Public routes**: View webcams and history
- **ADMIN routes**: Create/edit/delete webcams, manual snapshot capture
- **Token storage**: JWT stored in localStorage (client-side)
- **Token expiration**: 7 days

See [AUTHENTICATION.md](./AUTHENTICATION.md) for detailed authentication documentation.

## ⚡ Performance Optimizations

The system implements multiple layers of optimization for maximum performance:

### Backend Optimizations

- **LRU URL Cache**: 80-90% reduction in URL signing operations
  - CloudFront URLs cached for 24 hours
  - S3 signed URLs cached for 50 minutes
  - Automatic expiration and memory management

- **Centralized Image Service**: Following SOLID principles
  - Single source of truth for URL generation
  - Automatic parallel processing with `Promise.all()`
  - Consistent behavior across all endpoints

- **Database Query Optimization**:
  - Combined ID/slug lookups (50% query reduction)
  - Shared Prisma include structures
  - Prisma client singleton pattern
  - Proper indexing on frequently queried fields

- **HTTP Caching Headers**:
  - Public GET endpoints cacheable for 5 minutes at CDN/edge
  - `stale-while-revalidate` for smooth updates
  - Browser and CDN caching support

### Frontend Optimizations

- **Next.js Image Optimization**:
  - Automatic WebP/AVIF conversion
  - Responsive images with srcsets
  - Lazy loading for off-screen images
  - Blur placeholders

- **Incremental Updates**:
  - `router.refresh()` instead of full page reload
  - Preserves client-side state
  - Maintains scroll position
  - Auto-refresh every 5 minutes without interrupting UX

- **React Performance**:
  - Memoized components with `React.memo()`
  - Optimized callbacks with `useCallback()`
  - Efficient re-render prevention

### Multi-Level Caching

```
Browser Cache (5min)
    ↓
CDN/Edge Cache (5min + stale-while-revalidate)
    ↓
Server LRU Cache (24h CloudFront / 50min S3)
    ↓
CloudFront CDN (24h+ at edge locations)
    ↓
S3 Origin
```

### Performance Metrics

- **Initial Dashboard Load**: 200-400ms (with cache)
- **API Response Time**: <200ms (cached), <500ms (uncached)
- **Image Load Time**: 50-200ms (CloudFront cached)
- **Cache Hit Rate**: >90% target
- **URL Signing Reduction**: 80-90%

For detailed performance documentation, see [PERFORMANCE.md](./PERFORMANCE.md).

## 📝 Notes

- Images are stored in S3 with structure: `webcams/{webcamId}/{timestamp}.jpg`
- **CloudFront CDN**: Optional but recommended for faster global image delivery - see [CLOUDFRONT.md](./CLOUDFRONT.md)
- OCR is optional - system works without `GOOGLE_CLOUD_API_KEY`
- Vercel Cron runs every 15 minutes to capture new snapshots
- All API responses use signed S3 URLs for security (or CloudFront URLs if configured)
- Database migrations run automatically on Vercel deployment
- Default admin credentials should be changed after first login

## 📄 License

MIT
