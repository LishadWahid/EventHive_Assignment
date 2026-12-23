import type { ErrorRequestHandler } from "express";
import { AppError } from "../utils/AppError";

const isMalformedJson = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "type" in error &&
  error.type === "entity.parse.failed";

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (isMalformedJson(error)) {
    res.status(400).json({
      success: false,
      message: "Validation Error",
      errors: [{ field: "body", message: "Invalid JSON" }],
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      success: false,
      message: error.message,
      ...(error.errors ? { errors: error.errors } : {}),
    });
    return;
  }

  // Do not expose SQL errors, stack traces, or secrets to API clients.
  console.error(error);
  res.status(500).json({ success: false, message: "Internal Server Error" });
};
