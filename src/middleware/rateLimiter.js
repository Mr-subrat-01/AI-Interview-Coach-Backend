import rateLimit from "express-rate-limit";

// Rate limiter builder with dynamic exact time remaining
const createLimiter = (max, baseMessage) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      const resetTime = req.rateLimit?.resetTime;
      const msLeft = resetTime ? resetTime.getTime() - Date.now() : 15 * 60 * 1000;
      const totalSeconds = Math.max(1, Math.ceil(msLeft / 1000));
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;

      let timeStr = "";
      if (minutes > 0 && seconds > 0) {
        timeStr = `${minutes} minute${minutes > 1 ? "s" : ""} ${seconds} second${seconds > 1 ? "s" : ""}`;
      } else if (minutes > 0) {
        timeStr = `${minutes} minute${minutes > 1 ? "s" : ""}`;
      } else {
        timeStr = `${seconds} second${seconds > 1 ? "s" : ""}`;
      }

      res.status(429).json({
        status: 429,
        message: `${baseMessage} Please try again in ${timeStr}.`
      });
    }
  });

// Global Rate Limiter (100 requests per 15 mins per IP)
export const globalLimiter = createLimiter(100, "Too many requests from this IP.");

// Strict Rate Limiter for Auth & AI Submission (20 requests per 15 mins per IP)
export const strictAiLimiter = createLimiter(20, "Rate limit exceeded for AI evaluations or authentication.");
