// agents/revisionAgent.js
// Generates targeted revision tasks for identified weak areas
const { generateContent } = require('../config/gemini');
const { revisionPrompt } = require('../utils/promptTemplates');

/**
 * RevisionAgent: Creates remediation tasks for weak areas
 * @param {string[]} weakAreas - Specific concepts the learner struggled with
 * @param {string} currentTopic - The topic currently being learned
 * @returns {object} Revision tasks focused on weak areas
 */
const revisionAgent = async (weakAreas = [], currentTopic = '') => {
  try {
    if (!weakAreas.length) {
      weakAreas = [`${currentTopic} general concepts`];
    }

    const prompt = revisionPrompt(weakAreas, currentTopic);
    const result = await generateContent(prompt);

    if (!result.output || !Array.isArray(result.output.revisionTasks)) {
      throw new Error('Invalid revision output structure');
    }

    return result;
  } catch (err) {
    if (err.message !== 'GEMINI_NOT_INITIALIZED') {
      console.error(`❌ RevisionAgent error: ${err.message}`);
    } else {
      console.log('🔄 RevisionAgent: Using fallback (Gemini not configured)');
    }

    // Fallback revision tasks targeting specific weak areas
    const revisionTasks = weakAreas.slice(0, 3).map((area, i) => ({
      id: `rev_${i + 1}`,
      title: `Revisit: ${area}`,
      targetConcept: area,
      description: `Focus on re-learning and practicing "${area}" which was identified as a weak area during evaluation`,
      type: i === 0 ? 'review' : i === 1 ? 'practice' : 'exercise',
      estimatedMinutes: 25,
      keyPoints: [
        `Core definition and purpose of ${area}`,
        `Common use cases for ${area}`,
        `Mistakes to avoid when applying ${area}`,
      ],
      practiceProblems: [
        `Write a simple implementation involving ${area}`,
        `Solve 2 practice problems specifically using ${area}`,
      ],
    }));

    return {
      agent: 'RevisionAgent',
      output: {
        currentTopic,
        weakAreas,
        revisionTasks,
        focusAreas: weakAreas,
        estimatedRevisionTime: `${weakAreas.length * 25} minutes`,
        motivationalMessage: `Don't worry — struggling with ${weakAreas[0] || currentTopic} is completely normal. These targeted exercises will help you solidify your understanding. You've got this! 💪`,
      },
      confidence: 0.72,
      source: 'fallback',
    };
  }
};

module.exports = { revisionAgent };
