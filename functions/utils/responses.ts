export const jsonResponse = (body: unknown, init?: ResponseInit) => {
  const headers = new Headers(init?.headers);
  headers.set("content-type", "application/json");

  return new Response(JSON.stringify(body), {
    ...init,
    headers,
    status: init?.status ?? 200,
  });
};

import type { ValidationErrorPayload } from "./validation";

export type ErrorResponseBody = {
  error: string;
  details?: Record<string, unknown>;
};

export const errorResponse = (
  payload: ErrorResponseBody | ValidationErrorPayload,
  init?: ResponseInit,
): Response => jsonResponse(payload, { status: 400, ...init });
