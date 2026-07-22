import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodType } from 'zod';
import { ApiError, type FieldError } from '../utils/ApiError.js';

/** A schema describing any combination of body / params / query. */
export type RequestSchema = ZodType<{
  body?: unknown;
  params?: unknown;
  query?: unknown;
}>;

/**
 * Turns Zod issues into the flat `[{ field, message }]` list the client maps
 * onto form inputs. The leading segment ("body" / "query") is dropped so the
 * field name matches the input's name attribute.
 *
 * One field can fail several checks at once (too short *and* missing a digit);
 * only the first is kept, since an input can display a single message.
 */
function toFieldErrors(issues: readonly { path: PropertyKey[]; message: string }[]): FieldError[] {
  const seen = new Map<string, string>();

  for (const issue of issues) {
    const path = issue.path.map(String);
    const field = path.length > 1 ? path.slice(1).join('.') : (path[0] ?? 'body');
    if (!seen.has(field)) seen.set(field, issue.message);
  }

  return [...seen].map(([field, message]) => ({ field, message }));
}

/**
 * Validates and coerces the request before the controller runs, so controllers
 * only ever see well-formed, fully typed input.
 */
export function validate(schema: RequestSchema): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      return next(ApiError.badRequest('Validation failed', toFieldErrors(result.error.issues)));
    }

    req.validated = result.data;
    next();
  };
}

/** Typed accessors for validated input. Safe only behind `validate()`. */
export function validatedBody<T>(req: Request): T {
  return req.validated?.body as T;
}

export function validatedParams<T>(req: Request): T {
  return req.validated?.params as T;
}

export function validatedQuery<T>(req: Request): T {
  return req.validated?.query as T;
}
