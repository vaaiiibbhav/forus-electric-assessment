import cors from 'cors';
import express, { type Express } from 'express';
import { allowedOrigins } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import routes from './routes/index.js';

/**
 * Builds the Express app without binding a port, so integration tests can drive
 * it through supertest with no server or network involved.
 */
export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      // `!origin` covers same-origin requests and non-browser clients (curl, tests).
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        callback(new Error(`Origin ${origin} is not allowed by CORS`));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api', routes);

  // Order matters: unmatched routes become a 404 error, then everything funnels
  // through the single error handler.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
