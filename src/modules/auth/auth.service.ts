import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../../Db";
import { config } from "../../config";
import { AppError } from "../../utils/AppError";
import type { LoginInput, SignupInput } from "./auth.interface";

const signup = async (payload: SignupInput) => {
  const passwordHash = await bcrypt.hash(payload.password, 10);
  try {
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at, updated_at`,
      [
        payload.name,
        payload.email.toLowerCase(),
        passwordHash,
        payload.role ?? "attendee",
      ],
    );
    return result.rows[0];
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new AppError(409, "Email already registered");
    }
    throw error;
  }
};

const login = async (payload: LoginInput) => {
  const result = await pool.query(
    `SELECT id, name, email, password, role FROM users WHERE email = $1`,
    [payload.email.toLowerCase()],
  );
  const user = result.rows[0] as
    | {
        id: number;
        name: string;
        email: string;
        password: string;
        role: "attendee" | "organizer";
      }
    | undefined;

  if (!user || !(await bcrypt.compare(payload.password, user.password))) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });

  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
};

export const authService = {
  signup,
  login,
};
