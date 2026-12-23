import express, { type Application, type Request, type Response } from "express";
import cors from "cors";
import { authRoutes } from "./modules/auth/auth.routes";
import { eventRoutes } from "./modules/event/event.routes";
import { bookingRoutes } from "./modules/booking/booking.routes";
import { errorHandler } from "./middleware/error.middleware";
import { AppError } from "./utils/AppError";

const app: Application = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({ success: true, message: "EventHive API is running" });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

app.use((_req, _res, next) => {
  next(new AppError(404, "Route not found"));
});
app.use(errorHandler);

export default app;
