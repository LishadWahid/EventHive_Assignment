import type { RequestHandler } from "express";
import { requireUser } from "../../middleware/auth.middleware";
import { AppError } from "../../utils/AppError";
import sendResponse from "../../utils/sendResponse";
import { bookingService } from "./booking.service";

interface BookingInput {
  event_id: number;
  tickets_booked: number;
}

const invalid = (field: string, message: string): never => {
  throw new AppError(400, "Validation Error", [{ field, message }]);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const validateBooking = (value: unknown): BookingInput => {
  if (!isRecord(value)) return invalid("body", "Must be an object");

  const extraField = Object.keys(value).find(
    (field) => field !== "event_id" && field !== "tickets_booked",
  );
  if (extraField) return invalid(extraField, "Unexpected field");

  const { event_id, tickets_booked } = value;
  if (
    typeof event_id !== "number" ||
    !Number.isInteger(event_id) ||
    event_id < 1 ||
    event_id > 2147483647
  ) {
    return invalid("event_id", "Must be a positive integer");
  }
  if (
    typeof tickets_booked !== "number" ||
    !Number.isInteger(tickets_booked) ||
    tickets_booked < 1 ||
    tickets_booked > 2147483647
  ) {
    return invalid("tickets_booked", "Must be a positive integer");
  }

  return { event_id, tickets_booked };
};

const parseId = (value: string | string[]): number => {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return invalid("id", "Invalid id");
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id > 2147483647) return invalid("id", "Invalid id");
  return id;
};

const create: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const input = validateBooking(req.body);
  const data = await bookingService.create(user.id, input.event_id, input.tickets_booked);
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Tickets booked successfully",
    data,
  });
};

const getMine: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const data = await bookingService.getMine(user.id);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings retrieved successfully",
    data,
  });
};

const cancel: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const data = await bookingService.cancel(parseId(req.params.id), user.id);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Booking cancelled successfully",
    data,
  });
};

export const bookingController = { create, getMine, cancel };
