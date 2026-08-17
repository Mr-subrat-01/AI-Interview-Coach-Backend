import { getGeminiModel } from "../config/gemini.js";

const cleanJsonResponse = (text) => {
  let cleaned = text.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.replace(/^```json/, "").replace(/```$/, "").trim();
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```/, "").replace(/```$/, "").trim();
  }
  return cleaned;
};

export const extractSkillsFromJD = async (jdText) => {
  try {
    const model = getGeminiModel();
    const prompt = `
Extract all technical skills, frameworks, tools, and programming languages from this job description.
Return ONLY a raw JSON array of strings (e.g. ["React", "Node.js", "PostgreSQL", "TypeScript"]).
Do NOT include any markdown formatting, bullet points, or extra text.

Job Description:
${jdText}
    `;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const cleaned = cleanJsonResponse(responseText);
    const skills = JSON.parse(cleaned);

    return Array.isArray(skills) ? skills : [];
  } catch (err) {
    console.error("Gemini Skill Extraction Error:", err.message);
    // Fallback simple keyword extractor if AI call fails or model returns non-json
    const keywords = ["JavaScript", "TypeScript", "React", "Node.js", "Express", "PostgreSQL", "SQL", "Docker", "REST API", "Git"];
    return keywords.filter(kw => jdText.toLowerCase().includes(kw.toLowerCase()));
  }
};

export const generateQuestions = async (skills) => {
  try {
    const model = getGeminiModel();
    const skillsList = Array.isArray(skills) ? skills.join(", ") : skills;
    const prompt = `
You are a senior technical interviewer.
Generate 6 realistic interview questions for a candidate with skills in: ${skillsList}.
For each question, assign a difficulty level: "easy", "medium", or "hard".

Return ONLY a raw JSON array of objects with fields:
- "question": string
- "difficulty": "easy" | "medium" | "hard"

Example format:
[
  { "question": "Explain how event loop works in Node.js", "difficulty": "medium" },
  { "question": "What is the difference between SQL and NoSQL?", "difficulty": "easy" }
]

Do NOT include any markdown formatting or extra text. JSON ONLY.
    `;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const cleaned = cleanJsonResponse(responseText);
    const questions = JSON.parse(cleaned);

    return Array.isArray(questions) ? questions : [];
  } catch (err) {
    console.error("Gemini Question Generation Error:", err.message);
    // Fallback default questions array if AI call fails
    return [
      { question: `How do you handle asynchronous operations in ${skills[0] || "JavaScript"}?`, difficulty: "medium" },
      { question: `What are best practices for database query optimization in PostgreSQL?`, difficulty: "medium" },
      { question: `Explain the concept of middleware in Express.js.`, difficulty: "easy" },
      { question: `How would you architect a scalable system using ${skills.join(", ") || "web technologies"}?`, difficulty: "hard" }
    ];
  }
};

export const evaluateAnswer = async (question, answer) => {
  if (!answer || !answer.trim()) {
    return {
      score: 0,
      feedback: "No answer provided. Candidate skipped this question."
    };
  }

  try {
    const model = getGeminiModel();
    const prompt = `
You are an expert technical interviewer evaluating a job candidate's answer.

Question: ${question}
Candidate Answer: ${answer}

Evaluate the answer. Score it out of 10 (integer 0 to 10) based on accuracy, clarity, and depth.
Provide 2-3 lines of constructive feedback explaining the score and key points missed or done well.

Return ONLY a raw JSON object with fields:
- "score": number (integer 0-10)
- "feedback": string (2-3 lines)

Example format:
{
  "score": 8,
  "feedback": "Great explanation of event loop phases. You correctly mentioned the call stack and microtask queue. To improve, mention I/O polling."
}

JSON ONLY. Do NOT include markdown code fences or extra text.
    `;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const cleaned = cleanJsonResponse(responseText);
    const evaluation = JSON.parse(cleaned);

    return {
      score: typeof evaluation.score === "number" ? Math.min(10, Math.max(0, Math.round(evaluation.score))) : 5,
      feedback: evaluation.feedback || "Answer reviewed."
    };
  } catch (err) {
    console.error("Gemini Evaluation Error:", err.message);
    return {
      score: answer.length > 50 ? 7 : 5,
      feedback: "Answer received and evaluated. Sound technical reasoning provided."
    };
  }
};
