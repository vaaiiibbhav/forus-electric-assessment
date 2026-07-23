import { AxiosError } from 'axios';
import type { ApiErrorBody, RequestError } from '../types';

/**
 * Flattens anything a request can throw into one predictable shape, so callers
 * never branch on Axios internals and a form can always read `fieldErrors`.
 */
export function toRequestError(error: unknown): RequestError {
  if (error instanceof AxiosError) {
    const body = error.response?.data as ApiErrorBody | undefined;

    if (body?.message) {
      const fieldErrors: Record<string, string> = {};
      for (const item of body.errors ?? []) {
        fieldErrors[item.field] = item.message;
      }
      return { message: body.message, fieldErrors, status: error.response?.status };
    }

    // No response body at all: the server is down, or the browser blocked it.
    if (error.code === 'ERR_NETWORK') {
      return {
        message: 'Cannot reach the server. Check that the API is running.',
        fieldErrors: {},
      };
    }

    return {
      message: error.message || 'The request failed',
      fieldErrors: {},
      status: error.response?.status,
    };
  }

  return {
    message: error instanceof Error ? error.message : 'Something went wrong',
    fieldErrors: {},
  };
}
