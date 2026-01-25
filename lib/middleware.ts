import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { NextApiRequest, NextApiResponse } from 'next';

// Rate limiter for API endpoints
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Stricter rate limiter for write operations (POST, PUT, DELETE)
export const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Limit each IP to 50 write requests per windowMs
  message: 'Too many write requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// Validation schemas
export const schemas = {
  addWebcam: z.object({
    name: z.string().min(1).max(255),
    url: z.string().url().max(2048),
    refreshRate: z.number().int().min(60).max(86400).optional(),
    sponsorName: z.string().max(255).optional(),
    sponsorUrl: z.string().url().max(2048).optional(),
    timezone: z.string().min(1).max(100).optional(),
    ocrEnabled: z.boolean().optional(),
  }),

  updateWebcam: z.object({
    name: z.string().min(1).max(255).optional(),
    url: z.string().url().max(2048).optional(),
    refreshRate: z.number().int().min(60).max(86400).optional(),
    sponsorName: z.string().max(255).optional().nullable(),
    sponsorUrl: z.string().url().max(2048).optional().nullable(),
    active: z.boolean().optional(),
    timezone: z.string().min(1).max(100).optional(),
    ocrEnabled: z.boolean().optional(),
  }),

  webcamId: z.string().min(1), // Support both UUID and CUID formats

  pagination: z.object({
    limit: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .pipe(z.number().int().min(1).max(100))
      .optional(),
    offset: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0)).optional(),
  }),
};

// Validation middleware factory
export function validateBody(schema: z.ZodSchema) {
  return (req: NextApiRequest, res: NextApiResponse, next: (err?: any) => void) => {
    try {
      const validated = schema.parse(req.body);
      req.body = validated;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'Validation failed',
          details: (error as any).errors,
        });
      }
      return res.status(400).json({ error: 'Invalid request data' });
    }
  };
}

// Validation middleware for query parameters
export function validateQuery(schema: z.ZodSchema) {
  return (req: NextApiRequest, res: NextApiResponse, next: (err?: any) => void) => {
    try {
      const validated = schema.parse(req.query);
      req.query = validated as any;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          error: 'Validation failed',
          details: (error as any).errors,
        });
      }
      return res.status(400).json({ error: 'Invalid query parameters' });
    }
  };
}

// CORS configuration - restrict to specific origins in production
export function corsHeaders(req: NextApiRequest, res: NextApiResponse) {
  const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || ['*'];
  const origin = req.headers.origin || '';

  if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}
