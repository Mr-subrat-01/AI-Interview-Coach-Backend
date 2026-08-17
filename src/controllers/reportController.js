import { pool } from "../config/db.js";

export const getUserReports = async (req, res) => {
  try {
    const userId = req.user?.id || 1;

    if (!process.env.DATABASE_URL) {
      // Fallback mock history if DB not connected
      return res.status(200).json([
        {
          id: 101,
          jd_text: "Full Stack Engineer (Node.js & React)",
          skills: ["React", "Node.js", "PostgreSQL"],
          overall_score: 8.5,
          question_count: 5,
          created_at: new Date().toISOString()
        }
      ]);
    }

    const sessionsRes = await pool.query(
      `SELECT s.id, s.jd_text, s.skills, s.overall_score, s.created_at,
              COUNT(q.id) as question_count
       FROM sessions s
       LEFT JOIN questions q ON q.session_id = s.id
       WHERE s.user_id = $1
       GROUP BY s.id
       ORDER BY s.created_at DESC`,
      [userId]
    );

    return res.status(200).json(sessionsRes.rows);
  } catch (err) {
    console.error("Get User Reports Error:", err);
    return res.status(500).json({ message: "Failed to fetch session history.", error: err.message });
  }
};

export const getSessionDetails = async (req, res) => {
  try {
    const { id } = req.params;

    if (!process.env.DATABASE_URL) {
      return res.status(200).json({
        id: Number(id),
        jd_text: "Sample Job Description",
        skills: ["React", "Node.js"],
        overall_score: 8.5,
        created_at: new Date().toISOString(),
        questions: []
      });
    }

    const sessionRes = await pool.query(
      "SELECT id, jd_text, skills, overall_score, created_at FROM sessions WHERE id = $1",
      [id]
    );

    if (sessionRes.rows.length === 0) {
      return res.status(404).json({ message: "Session not found." });
    }

    const questionsRes = await pool.query(
      "SELECT id, question, difficulty, user_answer, ai_feedback, score FROM questions WHERE session_id = $1 ORDER BY id ASC",
      [id]
    );

    return res.status(200).json({
      ...sessionRes.rows[0],
      questions: questionsRes.rows
    });
  } catch (err) {
    console.error("Get Session Details Error:", err);
    return res.status(500).json({ message: "Failed to fetch session details.", error: err.message });
  }
};

export const getLeaderboard = async (req, res) => {
  try {
    if (!process.env.DATABASE_URL) {
      // Fallback mock leaderboard
      return res.status(200).json([
        { rank: 1, name: "Alex Chen", email: "alex@dev.io", total_sessions: 12, avg_score: 9.2 },
        { rank: 2, name: "Sarah Jenkins", email: "sarah@tech.org", total_sessions: 9, avg_score: 8.7 },
        { rank: 3, name: "Dev User (You)", email: "dev@ai-coach.internal", total_sessions: 5, avg_score: 8.4 },
        { rank: 4, name: "Marcus Vance", email: "marcus@cloud.net", total_sessions: 4, avg_score: 7.9 }
      ]);
    }

    const leaderboardRes = await pool.query(
      `SELECT u.id, u.name, u.photo,
              COUNT(s.id)::int as total_sessions,
              ROUND(AVG(COALESCE(s.overall_score, 0)), 1)::float as avg_score
       FROM users u
       JOIN sessions s ON s.user_id = u.id
       WHERE s.overall_score IS NOT NULL
       GROUP BY u.id
       ORDER BY avg_score DESC, total_sessions DESC
       LIMIT 10`
    );

    const leaderboard = leaderboardRes.rows.map((item, index) => ({
      rank: index + 1,
      ...item
    }));

    return res.status(200).json(leaderboard);
  } catch (err) {
    console.error("Get Leaderboard Error:", err);
    return res.status(500).json({ message: "Failed to fetch leaderboard.", error: err.message });
  }
};
