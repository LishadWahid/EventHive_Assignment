export type UserRole = "attendee" | "organizer";
export interface AuthPayload {
  id: number;
  role: UserRole;
}
export interface SignupInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}
export interface LoginInput {
  email: string;
  password: string;
}
