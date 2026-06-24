import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export interface ApiErrorPayload {
  error: string;
  code: string;
  details?: unknown;
}

export function apiError(error: string, code: string, status: number, details?: unknown) {
  const payload: ApiErrorPayload = { error, code };
  if (details !== undefined) payload.details = details;
  return NextResponse.json(payload, { status });
}

export function zodDetails(error: ZodError) {
  return error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message
  }));
}
