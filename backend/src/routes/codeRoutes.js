import express from "express";
import { executeCode } from "../controllers/codeController.js";
import { protectRoute } from "../middleware/protectRoute.js";
import { createRateLimiter } from "../middleware/rateLimit.js";

const router = express.Router();
const codeExecutionLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 20,
  keyPrefix: "code-execute",
  message: "Too many code execution requests. Please wait a minute and try again.",
});

router.post("/execute", protectRoute, codeExecutionLimiter, executeCode);

export default router;
