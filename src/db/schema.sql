-- Users
CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  google_id   VARCHAR(255) UNIQUE NOT NULL,
  name        VARCHAR(255),
  email       VARCHAR(255) UNIQUE NOT NULL,
  photo       VARCHAR(500),
  created_at  TIMESTAMP DEFAULT NOW()
);

-- Sessions
CREATE TABLE IF NOT EXISTS sessions (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER REFERENCES users(id) ON DELETE CASCADE,
  jd_text       TEXT,
  skills        TEXT[],
  overall_score DECIMAL(4,2),
  created_at    TIMESTAMP DEFAULT NOW()
);

-- Questions
CREATE TABLE IF NOT EXISTS questions (
  id           SERIAL PRIMARY KEY,
  session_id   INTEGER REFERENCES sessions(id) ON DELETE CASCADE,
  question     TEXT,
  difficulty   VARCHAR(10),   -- easy / medium / hard
  user_answer  TEXT,
  ai_feedback  TEXT,
  score        INTEGER,       -- out of 10
  created_at   TIMESTAMP DEFAULT NOW()
);

-- Refresh Tokens
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
  token       TEXT UNIQUE NOT NULL,
  expires_at  TIMESTAMP NOT NULL,
  created_at  TIMESTAMP DEFAULT NOW()
);

-- Seed Indian Candidates into Database
INSERT INTO users (id, google_id, name, email, photo) VALUES
  (901, 'google_aarav_901', 'Aarav Sharma', 'aarav.sharma@dev.in', NULL),
  (902, 'google_priya_902', 'Priya Patel', 'priya.patel@tech.in', NULL),
  (903, 'google_rohan_903', 'Rohan Verma', 'rohan.v@cloud.in', NULL),
  (904, 'google_ananya_904', 'Ananya Gupta', 'ananya.g@software.in', NULL),
  (905, 'google_vikram_905', 'Vikram Malhotra', 'vikram.m@ai.in', NULL),
  (906, 'google_neha_906', 'Neha Reddy', 'neha.reddy@code.in', NULL),
  (907, 'google_karthik_907', 'Karthik Iyer', 'karthik.iyer@fullstack.in', NULL),
  (908, 'google_sneha_908', 'Sneha Mukherjee', 'sneha.m@data.in', NULL)
ON CONFLICT (google_id) DO NOTHING;

INSERT INTO sessions (id, user_id, jd_text, skills, overall_score) VALUES
  (901, 901, 'Senior Backend Engineer (Node.js & Postgres)', ARRAY['Node.js', 'PostgreSQL', 'Redis'], 9.5),
  (902, 902, 'Full Stack Developer (React & TypeScript)', ARRAY['React', 'TypeScript', 'Tailwind'], 9.2),
  (903, 903, 'Cloud Infrastructure Engineer', ARRAY['AWS', 'Docker', 'Kubernetes'], 8.8),
  (904, 904, 'Software Development Engineer II', ARRAY['Java', 'Spring Boot', 'PostgreSQL'], 8.5),
  (905, 905, 'AI Systems Engineer', ARRAY['Python', 'Gemini API', 'PyTorch'], 8.2),
  (906, 906, 'Frontend Engineer (Vite & React)', ARRAY['React', 'Vite', 'CSS3'], 7.9),
  (907, 907, 'Full Stack Web Developer', ARRAY['Express', 'React', 'MongoDB'], 7.6),
  (908, 908, 'Data Platform Engineer', ARRAY['Python', 'PostgreSQL', 'ETL'], 7.4)
ON CONFLICT (id) DO NOTHING;
