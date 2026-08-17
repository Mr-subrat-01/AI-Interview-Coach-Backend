import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { pool } from "../config/db.js";

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user.id, google_id: user.google_id, email: user.email, name: user.name, photo: user.photo },
    JWT_SECRET,
    { expiresIn: "15m" }
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    { id: user.id, email: user.email },
    JWT_REFRESH_SECRET,
    { expiresIn: "7d" }
  );
};

const saveRefreshTokenToDb = async (userId, token) => {
  if (!process.env.DATABASE_URL) return;
  try {
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await pool.query(
      "INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)",
      [userId, token, expiresAt]
    );
  } catch (err) {
    console.error("Failed to save refresh token to DB:", err.message);
  }
};

export const getMe = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }
    return res.json({ user: req.user });
  } catch (err) {
    return res.status(500).json({ message: "Server error", error: err.message });
  }
};

export const googleLogin = async (req, res) => {
  const { credential } = req.body;

  if (!credential) {
    return res.status(400).json({ message: "Google credential token is required." });
  }

  try {
    // Verify Google ID token
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    if (!payload) {
      return res.status(400).json({ message: "Invalid Google token payload." });
    }

    const { sub: googleId, email, name, picture: photo } = payload;

    let user;
    if (process.env.DATABASE_URL) {
      const existing = await pool.query("SELECT * FROM users WHERE email = $1", [email]);
      if (existing.rows.length > 0) {
        user = existing.rows[0];
        // Optionally update photo or name if changed
        await pool.query(
          "UPDATE users SET google_id = $1, name = $2, photo = $3 WHERE email = $4",
          [googleId, name, photo, email]
        );
      } else {
        const inserted = await pool.query(
          "INSERT INTO users (google_id, name, email, photo) VALUES ($1, $2, $3, $4) RETURNING *",
          [googleId, name, email, photo]
        );
        user = inserted.rows[0];
      }
    } else {
      user = { id: Date.now(), google_id: googleId, name, email, photo };
    }

    const token = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    await saveRefreshTokenToDb(user.id, refreshToken);

    return res.json({ token, refreshToken, user });
  } catch (err) {
    console.error("Google Auth Verification Error:", err);
    return res.status(401).json({ message: "Google authentication failed.", error: err.message });
  }
};



export const refreshAccessToken = async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({ message: "Refresh token is required." });
  }

  try {
    // 1. Verify Refresh Token JWT signature
    const decoded = jwt.verify(refreshToken, JWT_REFRESH_SECRET);

    // 2. Verify token in Database (if DB connected)
    if (process.env.DATABASE_URL) {
      const dbRes = await pool.query("SELECT * FROM refresh_tokens WHERE token = $1", [refreshToken]);
      if (dbRes.rows.length === 0) {
        return res.status(403).json({ message: "Refresh token revoked or invalid." });
      }
    }

    // 3. Fetch user details
    let user = { id: decoded.id, email: decoded.email };
    if (process.env.DATABASE_URL) {
      const userRes = await pool.query("SELECT * FROM users WHERE id = $1", [decoded.id]);
      if (userRes.rows.length > 0) {
        user = userRes.rows[0];
      }
    }

    // 4. Generate new short-lived access token
    const newAccessToken = generateAccessToken(user);

    return res.json({ token: newAccessToken });
  } catch (err) {
    console.error("Refresh Token Verification Error:", err.message);
    return res.status(403).json({ message: "Invalid or expired refresh token." });
  }
};

export const logout = async (req, res) => {
  const { refreshToken } = req.body;

  try {
    if (refreshToken && process.env.DATABASE_URL) {
      await pool.query("DELETE FROM refresh_tokens WHERE token = $1", [refreshToken]);
    }
    return res.json({ message: "Logged out successfully." });
  } catch (err) {
    return res.status(500).json({ message: "Logout failed.", error: err.message });
  }
};
