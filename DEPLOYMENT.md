# Deployment Guide - Vercel

This guide explains how to deploy the Webcam Archives application to Vercel.

## Prerequisites

1. A Vercel account
2. A PostgreSQL database (Vercel Postgres, Neon, Supabase, etc.)
3. An AWS S3 bucket configured
4. Google Cloud Vision API key (optional, for OCR)

## Vercel Configuration

### 1. Environment Variables

In your Vercel project settings, add the following environment variables:

#### Database

```
DATABASE_URL=postgresql://username:password@host:5432/database?schema=public
```

#### AWS S3

```
AWS_REGION=eu-west-1
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
S3_BUCKET_NAME=your-bucket-name
```

#### Authentication

```
JWT_SECRET=your_secure_random_jwt_secret_minimum_32_chars
ADMIN_EMAIL=admin@yourapp.com
ADMIN_PASSWORD=your_secure_password
```

#### Optional

```
GOOGLE_CLOUD_API_KEY=your_google_cloud_api_key
CRON_SECRET=your_random_secret_for_cron
ALLOWED_ORIGINS=https://yourapp.vercel.app
NODE_ENV=production
```

### 2. Build Configuration

The build process is already configured in `package.json`:

```json
{
  "scripts": {
    "build": "prisma migrate deploy && next build"
  }
}
```

This ensures that:

1. Database migrations are applied
2. Prisma client is generated (via postinstall)
3. Next.js application is built

### 3. Initial Deployment

1. **Connect your repository** to Vercel
2. **Configure environment variables** as listed above
3. **Deploy** - Vercel will:
   - Install dependencies
   - Run `postinstall` (generates Prisma client)
   - Run `build` (migrates database + builds Next.js)
   - Deploy the application

### 4. Post-Deployment: Seed Admin User

After the first deployment, you need to create the admin user:

**Option A: Using Vercel CLI**

```bash
vercel env pull .env
npm run db:seed
```

**Option B: Temporary API endpoint**

Create a temporary endpoint in `src/app/api/setup/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { prisma } from '../../../../lib/prisma.js';
import bcrypt from 'bcryptjs';

export async function POST() {
  // Check if any user exists
  const userCount = await prisma.user.count();

  if (userCount > 0) {
    return NextResponse.json({ error: 'Setup already completed' }, { status: 400 });
  }

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@webcam-archives.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  const hashedPassword = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.create({
    data: {
      email: adminEmail,
      password: hashedPassword,
      name: 'Admin',
      role: 'ADMIN',
    },
  });

  return NextResponse.json({
    message: 'Admin user created',
    email: admin.email,
  });
}
```

Then visit: `https://your-app.vercel.app/api/setup` (POST request)

**IMPORTANT:** Delete this endpoint after running it once!

## Database Migrations

### Automatic Migrations (Production)

Migrations run automatically on every deployment via the build script.

### Manual Migrations (if needed)

Using Vercel CLI:

```bash
# Pull environment variables
vercel env pull .env

# Run migrations
npm run db:migrate

# Or run Prisma commands directly
npx prisma migrate deploy
```

## Cron Jobs

The cron job for processing webcams is configured in `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron/process-webcams",
      "schedule": "*/15 * * * *"
    }
  ]
}
```

This runs every 15 minutes automatically.

## Troubleshooting

### Migrations Not Running

If migrations aren't applying:

1. Check that `DATABASE_URL` is set in Vercel environment variables
2. Verify the build logs show "Running migrations..."
3. Try running migrations manually via Vercel CLI

### Prisma Client Not Generated

If you see Prisma client errors:

1. Ensure `postinstall` script is present in package.json
2. Check build logs for any Prisma errors
3. Redeploy the application

### Admin User Not Created

The admin user is NOT created automatically on deployment. You must:

1. Use the seed script via Vercel CLI, or
2. Create a temporary setup endpoint, or
3. Manually create the user via database console

### Environment Variables Not Loading

1. Make sure variables are set in Vercel project settings
2. Redeploy after adding new variables
3. Check variable names match exactly (case-sensitive)

## Security Checklist

Before going to production:

- [ ] Change `ADMIN_PASSWORD` from default
- [ ] Use a strong random `JWT_SECRET` (32+ characters)
- [ ] Set `ALLOWED_ORIGINS` to your domain
- [ ] Enable Vercel Authentication if using Postgres
- [ ] Review AWS S3 bucket permissions
- [ ] Set up Vercel Protection (optional)
- [ ] Configure custom domain with HTTPS

## Monitoring

1. **Vercel Logs**: Check deployment and runtime logs
2. **Database Monitoring**: Monitor PostgreSQL connections and queries
3. **S3 Monitoring**: Check S3 usage and costs
4. **Cron Logs**: Verify cron jobs are running successfully

## Rollback

If a deployment fails:

1. Go to Vercel dashboard
2. Select your project
3. Go to "Deployments"
4. Find a previous working deployment
5. Click "⋯" → "Promote to Production"

This will rollback to a previous version without running migrations.
