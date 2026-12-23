import type { RequestHandler } from "express";
import { AppError } from "../../utils/AppError";
import sendResponse from "../../utils/sendResponse";
import type { LoginInput, SignupInput, UserRole } from "./auth.interface";
import { authService } from "./auth.service";

const invalid = (field: string, message: string): never => {
  throw new AppError(400, "Validation Error", [{ field, message }]);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getBody = (value: unknown, fields: string[]): Record<string, unknown> => {
  if (!isRecord(value)) {
    return invalid("body", "Must be an object");
  }

  const extraField = Object.keys(value).find((field) => !fields.includes(field));
  if (extraField) return invalid(extraField, "Unexpected field");
  return value;
};

const readText = (
  value: unknown,
  field: string,
  trim = true,
  maxLength?: number,
): string => {
  if (typeof value !== "string") return invalid(field, "Must be a string");
  const text = trim ? value.trim() : value;
  if (!text) return invalid(field, "Required");
  if (maxLength !== undefined && text.length > maxLength) {
    return invalid(field, `Must be ${maxLength} characters or fewer`);
  }
  return text;
};

const readEmail = (value: unknown): string => {
  const email = readText(value, "email");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return invalid("email", "Must be a valid email address");
  }
  return email;
};

const validateSignup = (value: unknown): SignupInput => {
  const body = getBody(value, ["name", "email", "password", "role"]);
  const name = readText(body.name, "name");
  const email = readEmail(body.email);
  const password = readText(body.password, "password", false);
  let role: UserRole | undefined;

  if (body.role !== undefined) {
    if (body.role !== "attendee" && body.role !== "organizer") {
      return invalid("role", "Must be attendee or organizer");
    }
    role = body.role;
  }

  return { name, email, password, role };
};

const validateLogin = (value: unknown): LoginInput => {
  const body = getBody(value, ["email", "password"]);
  return {
    email: readEmail(body.email),
    password: readText(body.password, "password", false),
  };
};

const signup: RequestHandler = async (req, res) => {
  const data = await authService.signup(validateSignup(req.body));
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "User registered successfully",
    data,
  });
};

const login: RequestHandler = async (req, res) => {
  const data = await authService.login(validateLogin(req.body));
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Login successful",
    data,
  });
};

export const authController = { signup, login };
