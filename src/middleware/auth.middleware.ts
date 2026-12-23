import type { Request, RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config";
import { AppError } from "../utils/AppError";
import type { AuthPayload, UserRole } from "../modules/auth/auth.interface";

export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header) return next(new AppError(401, "Unauthorized"));

  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : header.trim();
  if (!token) return next(new AppError(401, "Unauthorized"));

  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    if (
      typeof decoded === "string" ||
      typeof decoded.id !== "number" ||
      !Number.isSafeInteger(decoded.id) ||
      decoded.id < 1 ||
      (decoded.role !== "attendee" && decoded.role !== "organizer")
    ) {
      return next(new AppError(401, "Unauthorized"));
    }
    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch {
    next(new AppError(401, "Unauthorized"));
  }
};

export const authorize = (...roles: UserRole[]): RequestHandler => (req, _res, next) => {
  if (!req.user) return next(new AppError(401, "Unauthorized"));
  if (!roles.includes(req.user.role)) return next(new AppError(403, "Forbidden"));
  next();
};

export const requireUser = (req: Request): AuthPayload => {
  if (!req.user) throw new AppError(401, "Unauthorized");
  return req.user;
};
