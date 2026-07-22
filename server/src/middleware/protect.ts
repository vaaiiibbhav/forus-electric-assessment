import type { NextFunction, Request, Response } from 'express';
import { User, type UserDocument } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyToken } from '../utils/jwt.js';

/**
 * Reads the bearer token, falling back to a `token` cookie so the same
 * middleware keeps working if the transport is switched to HTTP-only cookies.
 */
function extractToken(req: Request): string | null {
  const header = req.headers.authorization;

  if (header?.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    if (token) return token;
  }

  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const match = /(?:^|;\s*)token=([^;]+)/.exec(cookieHeader);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }

  return null;
}

/**
 * Gate for authenticated routes. Verifies the JWT and loads the user so
 * downstream handlers get a live document rather than a stale token claim —
 * a deleted user's token stops working immediately.
 */
export const protect = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const token = extractToken(req);

  if (!token) {
    throw ApiError.unauthorized('Not authorized, no token provided');
  }

  const { sub } = verifyToken(token);
  const user = (await User.findById(sub)) as UserDocument | null;

  if (!user) {
    throw ApiError.unauthorized('The user for this token no longer exists');
  }

  req.user = user;
  next();
});

/**
 * Narrows `req.user` for handlers mounted behind `protect`. Throwing here would
 * mean the middleware chain was wired wrong, so it is a genuine 500 case.
 */
export function requireUser(req: Request): UserDocument {
  if (!req.user) {
    throw new Error('requireUser() called on a route not guarded by protect()');
  }
  return req.user;
}
