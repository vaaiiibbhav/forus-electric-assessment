import type { UserDocument } from '../models/User.js';

declare global {
  namespace Express {
    interface Request {
      /** Populated by the `protect` middleware. Absent on public routes. */
      user?: UserDocument;
      /**
       * Parsed + coerced input from the `validate` middleware.
       *
       * Express 5 exposes `req.query` as a read-only getter, so validated data
       * lives here rather than being written back onto the request.
       */
      validated?: {
        body?: unknown;
        params?: unknown;
        query?: unknown;
      };
    }
  }
}

export {};
