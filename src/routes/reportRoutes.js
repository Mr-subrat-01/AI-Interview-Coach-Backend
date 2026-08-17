import express from "express";
import { getUserReports, getSessionDetails, getLeaderboard } from "../controllers/reportController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/reports", protect, getUserReports);
router.get("/reports/:id", protect, getSessionDetails);
router.get("/leaderboard", protect, getLeaderboard);

export default router;
