// agents/plannerAgent.js
// Generates a structured learning roadmap from beginner to advanced
const { generateContent } = require('../config/gemini');
const { plannerPrompt } = require('../utils/promptTemplates');

// Fallback roadmap for when Gemini is unavailable
const fallbackRoadmap = (goal) => ({
  agent: 'PlannerAgent',
  output: {
    goal,
    steps: [
      { order: 1, title: 'Fundamentals & Basics', description: `Introduction to core concepts of ${goal}`, estimatedDays: 3, difficulty: 'easy' },
      { order: 2, title: 'Core Concepts', description: `Deep dive into essential ${goal} concepts`, estimatedDays: 4, difficulty: 'easy' },
      { order: 3, title: 'Intermediate Techniques', description: `Building on fundamentals with intermediate ${goal} techniques`, estimatedDays: 5, difficulty: 'medium' },
      { order: 4, title: 'Problem Solving', description: `Apply ${goal} knowledge to solve practical problems`, estimatedDays: 5, difficulty: 'medium' },
      { order: 5, title: 'Advanced Concepts', description: `Master advanced ${goal} topics and patterns`, estimatedDays: 6, difficulty: 'hard' },
      { order: 6, title: 'Real-World Projects', description: `Apply ${goal} in real-world project scenarios`, estimatedDays: 7, difficulty: 'hard' },
    ],
    totalEstimatedDays: 30,
    summary: `A structured ${goal} learning path from beginner to advanced`,
  },
  confidence: 0.7,
  source: 'fallback',
});

/**
 * PlannerAgent: Generates a learning roadmap for a given goal
 * @param {string} goal - The user's learning goal
 * @returns {object} Structured roadmap with steps
 */
const plannerAgent = async (goal) => {
  try {
    const prompt = plannerPrompt(goal);
    const result = await generateContent(prompt);

    // Validate structure
    if (!result.output || !Array.isArray(result.output.steps)) {
      throw new Error('Invalid planner output structure');
    }

    return result;
  } catch (err) {
    if (err.message === 'GEMINI_NOT_INITIALIZED') {
      console.log('🔄 PlannerAgent: Using fallback (Gemini not configured)');
      return fallbackRoadmap(goal);
    }
    console.error(`❌ PlannerAgent error: ${err.message}`);
    return fallbackRoadmap(goal);
  }
};

module.exports = { plannerAgent };
