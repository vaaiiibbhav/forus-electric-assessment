import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { allowedOrigins, isProduction, isTest } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import routes from './routes/index.js';

export function createApp(): Express {
  const app = express();

  if (isProduction) {
    app.set('trust proxy', 1);
    app.use(
      helmet({
        crossOriginEmbedderPolicy: false,
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", 'data:', 'https:'],
            connectSrc: ["'self'"],
            fontSrc: ["'self'", 'data:'],
            objectSrc: ["'none'"],
            frameAncestors: ["'none'"],
            baseUri: ["'self'"],
          },
        },
      }),
    );
  }

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        callback(new Error(`Origin ${origin} is not allowed by CORS`));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? Number.MAX_SAFE_INTEGER : 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false as const, message: 'Too many attempts, please try again later.' },
  });

  const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: isTest ? Number.MAX_SAFE_INTEGER : 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false as const, message: 'Too many requests, please try again later.' },
  });

  app.use('/api/auth', authLimiter);
  app.use('/api', globalLimiter);

  app.use('/api', routes);
  app.use('/api', notFound);

  if (isProduction) {
    const clientDist = path.resolve(process.cwd(), '..', 'client', 'dist');
    app.use(express.static(clientDist));

    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
