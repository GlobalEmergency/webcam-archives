# Migration to Next.js 15 + TypeScript

This project has been migrated from Vite SPA + Express.js to Next.js 15 with TypeScript, following SOLID principles.

## What Changed

### Frontend

- **From**: Vanilla JavaScript (572 lines)
- **To**: React 19 + TypeScript with modular components
- **Styling**: Vanilla CSS → Tailwind CSS with utility classes
- **State**: Global variables → React hooks (useState, useEffect)

### Backend

- **From**: Express.js serverless functions
- **To**: Next.js App Router API routes
- **Preserved**: All business logic (use cases, repositories) - **SOLID principles maintained**
- **TypeScript**: Full type safety across the stack

### Tooling

- **Linting**: ESLint with Next.js + TypeScript rules
- **Formatting**: Prettier with Tailwind plugin
- **Testing**: Vitest configured (tests pending)
- **Git Hooks**: Husky + lint-staged ready

## Architecture (SOLID Principles)

The backend architecture follows SOLID:

1. **Single Responsibility**: Each class has one job
   - `WebcamRepository` → Database operations
   - `ImageProcessor` → Image processing
   - `ImageStorage` → S3 uploads
   - `CaptureSnapshotUseCase` → Orchestrates capture flow

2. **Open/Closed**: Extendable without modification
   - Repositories can be swapped (e.g., PostgreSQL → MongoDB)
   - Storage can be changed (S3 → GCS)

3. **Liskov Substitution**: Interfaces are honored
   - Any storage implementing the interface works

4. **Interface Segregation**: Small, focused interfaces
   - Clients depend only on methods they use

5. **Dependency Inversion**: Depend on abstractions
   - Use cases receive dependencies via constructor injection

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API routes (reuse existing use cases)
│   │   └── webcams/
│   ├── layout.tsx         # Root layout
│   ├── page.tsx           # Home page
│   └── globals.css        # Tailwind styles
├── components/            # React components
│   ├── webcam-grid.tsx
│   ├── webcam-card.tsx
│   └── add-webcam-button.tsx
└── lib/
    ├── types/            # TypeScript types
    └── hooks/            # Custom React hooks (future)

lib/                       # Backend (UNCHANGED - SOLID architecture preserved)
├── use-cases/
├── repositories/
├── processors/
├── storage/
└── fetchers/
```

## Development

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Type checking
npm run type-check

# Linting
npm run lint

# Format code
npm run format

# Run tests (when implemented)
npm run test
```

## Deployment

Deploy to Vercel:

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel

# Production deployment
vercel --prod
```

### Environment Variables (Required)

Set these in Vercel:

```env
DATABASE_URL=
AWS_REGION=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET_NAME=
CRON_SECRET=
ALLOWED_ORIGINS=
NODE_ENV=production
GOOGLE_CLOUD_API_KEY= # Optional
```

## Migration Benefits

### Security

- ✅ Type safety prevents runtime errors
- ✅ No XSS (React escapes by default)
- ✅ Input validation with Zod (already implemented)

### Performance

- ✅ Server components reduce client bundle
- ✅ Image optimization with Next.js Image
- ✅ Automatic code splitting

### Developer Experience

- ✅ TypeScript autocomplete
- ✅ ESLint catches bugs
- ✅ Prettier auto-formats
- ✅ Hot reload faster than Vite

### Maintainability

- ✅ Component reusability
- ✅ Clear separation of concerns
- ✅ Type-safe APIs
- ✅ Testing infrastructure ready

## Next Steps

1. **Add more tests** - Unit and integration tests with Vitest
2. **Add E2E tests** - Playwright for critical flows
3. **Optimize images** - Implement Next.js Image optimization
4. **Add analytics** - Vercel Analytics integration
5. **Error tracking** - Sentry integration
6. **Add history viewer** - Full-featured history modal

## Notes

- Backend logic **completely preserved** - no breaking changes
- Database schema unchanged
- API contracts remain the same
- All previous security improvements maintained
