import express from "express";
import multer from "multer";
import { protectRoute } from "../middleware/protectRoute.js";
import { createRateLimiter } from "../middleware/rateLimit.js";
import {
  askAiCoach,
  getAiStatus,
  streamResumeCheck,
  streamAiCoach,
  transcribeAudio,
} from "../controllers/aiController.js";

const router = express.Router();
const aiRateLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  keyPrefix: "ai",
  message: "Too many AI requests. Please wait a moment and try again.",
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const name = (file?.originalname || "").toLowerCase();
    const mime = (file?.mimetype || "").toLowerCase();
    const isDocx =
      mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      name.endsWith(".docx");
    const isPdf = mime === "application/pdf" || name.endsWith(".pdf");
    const isTxt = mime === "text/plain" || name.endsWith(".txt");

    if (isDocx || isPdf || isTxt) {
      cb(null, true);
      return;
    }

    cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", file?.fieldname || "resume"));
  },
});

const resumeUploadMiddleware = (req, res, next) => {
  const contentType = req.headers["content-type"] || "";
  if (contentType.includes("application/json")) {
    next();
    return;
  }

  upload.single("resume")(req, res, (error) => {
    if (error) {
      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({ message: "Resume file is too large. Upload a PDF, DOCX, or TXT up to 5 MB." });
        }

        return res.status(400).json({ message: "Upload a valid PDF, DOCX, or TXT resume file." });
      }

      return res.status(400).json({ message: error.message || "Failed to upload resume file." });
    }

    next();
  });
};

router.get("/status", protectRoute, getAiStatus);
router.post("/coach", protectRoute, aiRateLimiter, askAiCoach);
router.post("/coach/stream", protectRoute, aiRateLimiter, streamAiCoach);
router.post("/resume-check/stream", protectRoute, aiRateLimiter, resumeUploadMiddleware, streamResumeCheck);
router.post("/transcribe", protectRoute, aiRateLimiter, transcribeAudio);

export default router;
