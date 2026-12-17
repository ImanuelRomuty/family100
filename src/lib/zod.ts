import { ZodError } from "zod";

import { AppError, getErrorMessage } from "./errors";

export function getValidationMessage(error: unknown): string {
  if (error instanceof ZodError) {
    return error.issues[0]?.message ?? "Data tidak valid.";
  }
  return getErrorMessage(error);
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
