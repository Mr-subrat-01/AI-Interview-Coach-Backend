import express from "express";
import { startInterviewSession, submitInterviewAnswers } from "../controllers/interviewController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/start", protect, startInterviewSession);
router.post("/submit", protect, submitInterviewAnswers);

export default router;
