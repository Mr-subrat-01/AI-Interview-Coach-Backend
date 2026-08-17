import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { globalLimiter, strictAiLimiter } from "./src/middleware/rateLimiter.js";
import { initDb } from "./src/config/db.js";
import authRoutes from "./src/routes/authRoutes.js";
import interviewRoutes from "./src/routes/interviewRoutes.js";
import reportRoutes from "./src/routes/reportRoutes.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 5001;

// 1. Configured CORS Policy
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173,http://127.0.0.1:5173")
  .split(",")
  .map((url) => url.trim());

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("CORS policy violation: Access from unauthorized origin blocked."));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
};

app.use(cors(corsOptions));
app.use(express.json());



// Apply global rate limiting to all /api routes
app.use("/api", globalLimiter);

// Apply strict rate limiting to Auth and AI evaluation routes
app.use("/api/auth", strictAiLimiter);
app.use("/api/interview/submit", strictAiLimiter);

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/interview", interviewRoutes);
app.use("/api", reportRoutes);

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "AI Interview Coach API is operational" });
});

app.get("/", (req, res) => {
  res.json({ message: "AI Interview Coach Server is running..." });
});

// Init DB and Start Server
initDb().then(() => {
  app.listen(port, () => {
    console.log(`🚀 Server running on http://localhost:${port}`);
  });
});