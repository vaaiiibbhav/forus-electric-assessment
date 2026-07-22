import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import { Error as MongooseError } from 'mongoose';
import { isProduction, isTest } from '../config/env.js';
import { ApiError, type FieldError } from '../utils/ApiError.js';

interface ErrorBody {
  success: false;
  message: string;
  errors?: FieldError[];
  stack?: string;
}

/** Mongo's duplicate-key error, which the driver types only loosely. */
interface MongoDuplicateKeyError {
  code: number;
  keyPattern?: Record<string, unknown>;
}

function isDuplicateKeyError(error: unknown): error is MongoDuplicateKeyError {
  return typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;
}

/**
 * Names the field a duplicate-key error actually collided on, so the client can
 * attach the message to the right input. The compound {userId, sku} index
 * reports both keys; only `sku` is meaningful to the user.
 */
function duplicateKeyErrors(error: MongoDuplicateKeyError): { message: string; errors: FieldError[] } {
  const keys = Object.keys(error.keyPattern ?? {}).filter((key) => key !== 'userId');
  const field = keys[0] ?? 'field';

  const message =
    field === 'sku'
      ? 'A product with this SKU already exists'
      : field === 'email'
        ? 'An account with this email already exists'
        : `Duplicate value for ${field}`;

  return { message, errors: [{ field, message }] };
}

/** Mongoose schema-level validation, for anything Zod didn't already catch. */
function validationErrors(error: MongooseError.ValidationError): FieldError[] {
  return Object.values(error.errors).map((err) => ({
    field: err.path,
    message: err.message,
  }));
}

/** Terminal 404 for unmatched routes. Runs before the error handler. */
export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Single exit point for every failure. Anything not explicitly recognised is
 * reported as a generic 500 — internal messages never reach the client.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  let statusCode = 500;
  let message = 'Something went wrong';
  let errors: FieldError[] | undefined;

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = error.errors;
  } else if (isDuplicateKeyError(error)) {
    statusCode = 409;
    ({ message, errors } = duplicateKeyErrors(error));
  } else if (error instanceof MongooseError.ValidationError) {
    statusCode = 400;
    message = 'Validation failed';
    errors = validationErrors(error);
  } else if (error instanceof MongooseError.CastError) {
    // e.g. an id that survived validation but isn't a real ObjectId.
    statusCode = 400;
    message = `Invalid value for ${error.path}`;
    errors = [{ field: error.path, message: `Invalid value for ${error.path}` }];
  }

  if (statusCode >= 500 && !isTest) {
    console.error('[error]', error);
  }

  const body: ErrorBody = { success: false, message };
  if (errors?.length) body.errors = errors;
  if (!isProduction && error instanceof Error && statusCode >= 500) body.stack = error.stack;

  res.status(statusCode).json(body);
};
