import fs from "fs";
import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL;

export const pool = new Pool({
  connectionString,
  ssl: connectionString && connectionString.includes("neon.tech") ? { rejectUnauthorized: false } : false
});

export const initDb = async () => {
  if (!connectionString) {
    console.warn("⚠️ DATABASE_URL not set in server/.env. DB connection skipped.");
    return;
  }
  try {
    const client = await pool.connect();
    const schemaSql = fs.readFileSync(new URL("../db/schema.sql", import.meta.url), "utf-8");
    await client.query(schemaSql);
    client.release();
    console.log("✅ Neon PostgreSQL database tables verified/initialized from schema.sql.");
  } catch (err) {
    console.error("❌ Database initialization error:", err.message);
  }
};
