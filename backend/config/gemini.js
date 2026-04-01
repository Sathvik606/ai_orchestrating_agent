// config/gemini.js — Gemini API setup and reusable generation utility
const { GoogleGenerativeAI } = require('@google/generative-ai');

let genAI = null;
let model = null;

const initGemini = () => {
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your_gemini_api_key_here') {
    console.warn('⚠️  GEMINI_API_KEY not configured. AI agents will use fallback responses.');
    return false;
  }
  genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  console.log('✅ Gemini AI initialized (gemini-1.5-flash)');
  return true;
};

/**
 * Extract JSON from a Gemini response string.
 * Handles markdown code fences and raw JSON.
 */
const extractJSON = (text) => {
  // Remove markdown code fences if present
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) return JSON.parse(fenceMatch[1].trim());

  // Try direct parse
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1) {
    return JSON.parse(text.slice(firstBrace, lastBrace + 1));
  }

  throw new Error('No valid JSON found in response');
};

/**
 * Core Gemini call with retry + JSON extraction.
 * @param {string} prompt
 * @param {number} retries
 * @returns {object} Parsed JSON object
 */
const generateContent = async (prompt, retries = 1) => {
  if (!model) {
    throw new Error('GEMINI_NOT_INITIALIZED');
  }

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    return extractJSON(text);
  } catch (err) {
    if (retries > 0) {
      console.warn(`⚠️  Gemini call failed, retrying... (${retries} left). Error: ${err.message}`);
      await new Promise((res) => setTimeout(res, 1000));
      return generateContent(prompt, retries - 1);
    }
    throw err;
  }
};

module.exports = { initGemini, generateContent };
