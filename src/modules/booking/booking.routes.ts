import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { bookingController } from "./booking.controller";

const router = Router();
router.post("/", authenticate, bookingController.create);
router.get("/", authenticate, bookingController.getMine);
router.patch("/:id/cancel", authenticate, bookingController.cancel);
export const bookingRoutes = router;
