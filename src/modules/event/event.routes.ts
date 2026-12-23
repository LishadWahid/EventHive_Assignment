import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware";
import { eventController } from "./event.controller";

const router = Router();
router.post("/", authenticate, authorize("organizer"), eventController.create);
router.get("/", eventController.getAll);
router.get("/:id", eventController.getOne);
router.patch("/:id", authenticate, eventController.update);
router.delete("/:id", authenticate, eventController.remove);
export const eventRoutes = router;
