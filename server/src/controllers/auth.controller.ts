import type { Request, Response } from 'express';
import { validatedBody } from '../middleware/validate.js';
import { requireUser } from '../middleware/protect.js';
import { toPublicUser } from '../models/User.js';
import type { LoginInput, SignupInput } from '../schemas/auth.schema.js';
import * as authService from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const signup = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.signup(validatedBody<SignupInput>(req));
  res.status(201).json({ success: true, data: result });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.login(validatedBody<LoginInput>(req));
  res.status(200).json({ success: true, data: result });
});

/**
 * Lets the client rebuild session state after a refresh: it holds a token but
 * not the user object, so it trades one for the other on boot.
 */
export const me = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json({ success: true, data: { user: toPublicUser(requireUser(req)) } });
});
