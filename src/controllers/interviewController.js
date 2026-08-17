import { extractSkillsFromJD, generateQuestions, evaluateAnswer } from "../services/geminiService.js";
import { pool } from "../config/db.js";

export const startInterviewSession = async (req, res) => {
  try {
    const { jdText, manualSkills } = req.body;
    const userId = req.user?.id || 1;

    if (!jdText && (!manualSkills || manualSkills.length === 0)) {
      return res.status(400).json({ message: "Please provide a job description or add skills manually." });
    }

    let skills = [];
    if (jdText) {
      skills = await extractSkillsFromJD(jdText);
    }

    if (manualSkills && Array.isArray(manualSkills) && manualSkills.length > 0) {
      skills = Array.from(new Set([...skills, ...manualSkills]));
    }

    if (skills.length === 0) {
      return res.status(400).json({
        message: "No skills could be extracted from the provided Job Description. Please add skills manually.",
        requiresManualSkills: true
      });
    }

    // Generate interview questions using Gemini
    const questions = await generateQuestions(skills);

    let sessionId = Date.now();
    let savedQuestions = questions;

    // Persist to Neon Postgres DB if configured
    if (process.env.DATABASE_URL) {
      try {
        const sessionRes = await pool.query(
          "INSERT INTO sessions (user_id, jd_text, skills) VALUES ($1, $2, $3) RETURNING id",
          [userId, jdText || "", skills]
        );
        sessionId = sessionRes.rows[0].id;

        savedQuestions = [];
        for (const q of questions) {
          const qRes = await pool.query(
            "INSERT INTO questions (session_id, question, difficulty) VALUES ($1, $2, $3) RETURNING id, question, difficulty",
            [sessionId, q.question, q.difficulty]
          );
          savedQuestions.push(qRes.rows[0]);
        }
      } catch (dbErr) {
        console.error("Database Save Session Warning:", dbErr.message);
      }
    }

    return res.status(200).json({
      sessionId,
      skills,
      questions: savedQuestions
    });
  } catch (err) {
    console.error("Start Interview Session Error:", err);
    return res.status(500).json({ message: "Failed to generate interview session.", error: err.message });
  }
};

export const submitInterviewAnswers = async (req, res) => {
  try {
    const { sessionId, userAnswers } = req.body; // userAnswers: [{ id?, question, difficulty, answer }]

    if (!userAnswers || !Array.isArray(userAnswers) || userAnswers.length === 0) {
      return res.status(400).json({ message: "No answers submitted." });
    }

    const evaluatedQuestions = [];
    let totalScore = 0;

    for (const item of userAnswers) {
      const evaluation = await evaluateAnswer(item.question, item.answer);
      const score = evaluation.score;
      const feedback = evaluation.feedback;
      totalScore += score;

      evaluatedQuestions.push({
        id: item.id,
        question: item.question,
        difficulty: item.difficulty || "medium",
        user_answer: item.answer || "",
        score,
        ai_feedback: feedback
      });

      // Update question row in PostgreSQL DB if question ID exists
      if (process.env.DATABASE_URL && item.id) {
        try {
          await pool.query(
            "UPDATE questions SET user_answer = $1, ai_feedback = $2, score = $3 WHERE id = $4",
            [item.answer || "", feedback, score, item.id]
          );
        } catch (dbErr) {
          console.error(`Error updating question ${item.id}:`, dbErr.message);
        }
      }
    }

    const overallScore = parseFloat((totalScore / userAnswers.length).toFixed(2));

    // Update overall_score in sessions table
    if (process.env.DATABASE_URL && sessionId) {
      try {
        await pool.query(
          "UPDATE sessions SET overall_score = $1 WHERE id = $2",
          [overallScore, sessionId]
        );
      } catch (dbErr) {
        console.error(`Error updating session ${sessionId}:`, dbErr.message);
      }
    }

    return res.status(200).json({
      sessionId,
      overallScore,
      evaluatedQuestions
    });
  } catch (err) {
    console.error("Submit Answers Error:", err);
    return res.status(500).json({ message: "Failed to evaluate candidate answers.", error: err.message });
  }
};
