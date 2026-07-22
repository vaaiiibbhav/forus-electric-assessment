/** A single field-level validation failure, surfaced to the client. */
export interface FieldError {
  field: string;
  message: string;
}

/**
 * An error carrying an HTTP status code. Anything thrown that is *not* an
 * ApiError is treated as an unexpected 500 by the error handler, so internals
 * never leak into a response.
 */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly errors?: FieldError[];

  constructor(statusCode: number, message: string, errors?: FieldError[]) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    if (errors?.length) this.errors = errors;
    Error.captureStackTrace?.(this, ApiError);
  }

  static badRequest(message: string, errors?: FieldError[]): ApiError {
    return new ApiError(400, message, errors);
  }

  static unauthorized(message = 'Not authorized'): ApiError {
    return new ApiError(401, message);
  }

  static forbidden(message = 'Forbidden'): ApiError {
    return new ApiError(403, message);
  }

  static notFound(message = 'Resource not found'): ApiError {
    return new ApiError(404, message);
  }

  static conflict(message: string, errors?: FieldError[]): ApiError {
    return new ApiError(409, message, errors);
  }
}
