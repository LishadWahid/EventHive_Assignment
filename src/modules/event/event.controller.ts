import type { RequestHandler } from "express";
import { requireUser } from "../../middleware/auth.middleware";
import { AppError } from "../../utils/AppError";
import sendResponse from "../../utils/sendResponse";
import { eventService } from "./event.service";

interface EventInput {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
}

type EventUpdate = Partial<EventInput>;

const eventFields = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price",
];

const invalid = (field: string, message: string): never => {
  throw new AppError(400, "Validation Error", [{ field, message }]);
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getBody = (value: unknown, fields: string[]): Record<string, unknown> => {
  if (!isRecord(value)) return invalid("body", "Must be an object");
  const extraField = Object.keys(value).find((field) => !fields.includes(field));
  if (extraField) return invalid(extraField, "Unexpected field");
  return value;
};

const readText = (value: unknown, field: string, maxLength?: number): string => {
  if (typeof value !== "string" || !value.trim()) return invalid(field, "Required");
  const text = value.trim();
  if (maxLength !== undefined && text.length > maxLength) {
    return invalid(field, `Must be ${maxLength} characters or fewer`);
  }
  return text;
};

const readDate = (value: unknown): string => {
  if (typeof value !== "string") return invalid("date", "Must be a valid ISO date");
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/);
  if (!match) return invalid("date", "Must be a valid ISO date");

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const offsetHour = match[8] ? Number(match[8]) : 0;
  const offsetMinute = match[9] ? Number(match[9]) : 0;
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  if (
    year < 1 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth[month - 1] ||
    hour > 23 ||
    minute > 59 ||
    second > 59 ||
    offsetHour > 23 ||
    offsetMinute > 59 ||
    !Number.isFinite(Date.parse(value))
  ) {
    return invalid("date", "Must be a valid ISO date");
  }
  return value;
};

const readSeats = (value: unknown): number => {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 2147483647
  ) {
    return invalid("total_seats", "Must be a positive integer");
  }
  return value;
};

const readPrice = (value: unknown): number => {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 9999999999.99 ||
    Number(value.toFixed(2)) !== value
  ) {
    return invalid("price", "Must be non-negative with at most 2 decimal places");
  }
  return value;
};

const validateCreateEvent = (value: unknown): EventInput => {
  const body = getBody(value, eventFields);
  return {
    title: readText(body.title, "title", 255),
    description: readText(body.description, "description"),
    category: readText(body.category, "category", 100),
    date: readDate(body.date),
    location: readText(body.location, "location"),
    total_seats: readSeats(body.total_seats),
    price: readPrice(body.price),
  };
};

const validateEventUpdate = (value: unknown): EventUpdate => {
  const body = getBody(value, eventFields);
  if (Object.keys(body).length === 0) return invalid("body", "At least one field is required");

  const update: EventUpdate = {};
  if ("title" in body) update.title = readText(body.title, "title", 255);
  if ("description" in body) update.description = readText(body.description, "description");
  if ("category" in body) update.category = readText(body.category, "category", 100);
  if ("date" in body) update.date = readDate(body.date);
  if ("location" in body) update.location = readText(body.location, "location");
  if ("total_seats" in body) update.total_seats = readSeats(body.total_seats);
  if ("price" in body) update.price = readPrice(body.price);
  return update;
};

const readSearch = (value: unknown): string | undefined => {
  const query = getBody(value, ["search"]);
  if (query.search === undefined) return undefined;
  if (typeof query.search !== "string") return invalid("search", "Must be a string");
  return query.search;
};

const parseId = (value: string | string[]): number => {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw new AppError(400, "Invalid id");
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id > 2147483647) {
    throw new AppError(400, "Invalid id");
  }
  return id;
};

const create: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const data = await eventService.create(validateCreateEvent(req.body), user.id);
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Event created successfully",
    data,
  });
};

const getAll: RequestHandler = async (req, res) => {
  const data = await eventService.getAll(readSearch(req.query));
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Events retrieved successfully",
    data,
  });
};

const getOne: RequestHandler = async (req, res) => {
  const data = await eventService.getOne(parseId(req.params.id));
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event retrieved successfully",
    data,
  });
};

const update: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const data = await eventService.update(
    parseId(req.params.id),
    user.id,
    user.role,
    validateEventUpdate(req.body),
  );
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event updated successfully",
    data,
  });
};

const remove: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  await eventService.remove(parseId(req.params.id), user.id, user.role);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event deleted successfully",
    data: null,
  });
};

export const eventController = { create, getAll, getOne, update, remove };
