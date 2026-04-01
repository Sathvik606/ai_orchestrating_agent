// agents/resourceAgent.js
// Provides curated learning resources for a topic at a given difficulty level
const { generateContent } = require('../config/gemini');
const { resourcePrompt } = require('../utils/promptTemplates');

const FALLBACK_RESOURCES = {
  easy: {
    videos: [
      { title: 'Introduction Video', channel: 'CS Dojo', url: 'https://youtube.com/c/CSDojo', duration: '12 min', difficulty: 'easy', description: 'Beginner-friendly introduction' },
      { title: 'Crash Course Basics', channel: 'freeCodeCamp', url: 'https://youtube.com/c/FreeCodeCamp', duration: '20 min', difficulty: 'easy', description: 'Quick overview of fundamentals' },
      { title: 'Visual Explanation', channel: 'Fireship', url: 'https://youtube.com/c/Fireship', duration: '8 min', difficulty: 'easy', description: 'Animated visual explanation' },
    ],
    articles: [
      { title: 'Beginner Guide', source: 'GeeksForGeeks', url: 'https://geeksforgeeks.org', readTime: '8 min', difficulty: 'easy', description: 'Comprehensive beginner guide' },
      { title: 'Tutorial with Examples', source: 'W3Schools', url: 'https://w3schools.com', readTime: '5 min', difficulty: 'easy', description: 'Interactive examples' },
      { title: 'Official Documentation', source: 'MDN Web Docs', url: 'https://developer.mozilla.org', readTime: '10 min', difficulty: 'easy', description: 'Official reference documentation' },
    ],
    practiceLinks: [
      { title: 'LeetCode Easy Problems', url: 'https://leetcode.com/problems/?difficulty=Easy', description: 'Beginner-level practice problems' },
      { title: 'HackerRank Practice', url: 'https://hackerrank.com', description: 'Guided practice challenges' },
    ],
  },
  medium: {
    videos: [
      { title: 'Intermediate Deep Dive', channel: 'Tech With Tim', url: 'https://youtube.com/c/TechWithTim', duration: '25 min', difficulty: 'medium', description: 'In-depth intermediate tutorial' },
      { title: 'Practical Implementation', channel: 'Traversy Media', url: 'https://youtube.com/c/TraversyMedia', duration: '35 min', difficulty: 'medium', description: 'Hands-on implementation guide' },
      { title: 'Problem-Solving Approach', channel: 'NeetCode', url: 'https://youtube.com/c/NeetCode', duration: '20 min', difficulty: 'medium', description: 'Structured problem-solving tutorial' },
    ],
    articles: [
      { title: 'Intermediate Concepts', source: 'Medium', url: 'https://medium.com', readTime: '12 min', difficulty: 'medium', description: 'In-depth concept explanation' },
      { title: 'Practice Patterns', source: 'GeeksForGeeks', url: 'https://geeksforgeeks.org', readTime: '15 min', difficulty: 'medium', description: 'Common patterns and techniques' },
      { title: 'Interview Prep', source: 'InterviewBit', url: 'https://interviewbit.com', readTime: '10 min', difficulty: 'medium', description: 'Interview-focused guide' },
    ],
    practiceLinks: [
      { title: 'LeetCode Medium Problems', url: 'https://leetcode.com/problems/?difficulty=Medium', description: 'Medium difficulty challenges' },
      { title: 'CodeSignal Practice', url: 'https://codesignal.com', description: 'Skill-based challenges' },
    ],
  },
  hard: {
    videos: [
      { title: 'Advanced Techniques', channel: 'Errichto', url: 'https://youtube.com/c/Errichto', duration: '45 min', difficulty: 'hard', description: 'Advanced competitive programming techniques' },
      { title: 'Complex Case Studies', channel: 'MIT OpenCourseWare', url: 'https://youtube.com/MITOpenCourseWare', duration: '60 min', difficulty: 'hard', description: 'University-level deep dive' },
      { title: 'Optimization Strategies', channel: 'William Fiset', url: 'https://youtube.com/WilliamFiset', duration: '40 min', difficulty: 'hard', description: 'Advanced optimization and analysis' },
    ],
    articles: [
      { title: 'Research Papers & Advanced Algorithms', source: 'ACM Digital Library', url: 'https://dl.acm.org', readTime: '20 min', difficulty: 'hard', description: 'Academic-level exploration' },
      { title: 'Advanced Implementation Guide', source: 'GeeksForGeeks', url: 'https://geeksforgeeks.org/advanced-data-structures', readTime: '18 min', difficulty: 'hard', description: 'Advanced implementation patterns' },
      { title: 'Systems Design Concepts', source: 'System Design Primer', url: 'https://github.com/donnemartin/system-design-primer', readTime: '25 min', difficulty: 'hard', description: 'Applied advanced concepts' },
    ],
    practiceLinks: [
      { title: 'LeetCode Hard Problems', url: 'https://leetcode.com/problems/?difficulty=Hard', description: 'Hard-level competitive problems' },
      { title: 'Codeforces', url: 'https://codeforces.com', description: 'Competitive programming platform' },
    ],
  },
};

/**
 * ResourceAgent: Returns curated learning resources for a topic + difficulty
 * @param {string} currentTopic - The topic to get resources for
 * @param {string} difficulty - easy | medium | hard
 * @returns {object} Resources including videos, articles, practice links
 */
const resourceAgent = async (currentTopic, difficulty = 'easy') => {
  try {
    const prompt = resourcePrompt(currentTopic, difficulty);
    const result = await generateContent(prompt);

    if (!result.output || !Array.isArray(result.output.videos)) {
      throw new Error('Invalid resource output structure');
    }

    return result;
  } catch (err) {
    if (err.message === 'GEMINI_NOT_INITIALIZED') {
      console.log('🔄 ResourceAgent: Using fallback (Gemini not configured)');
    } else {
      console.error(`❌ ResourceAgent error: ${err.message}`);
    }

    const resources = FALLBACK_RESOURCES[difficulty] || FALLBACK_RESOURCES.easy;
    return {
      agent: 'ResourceAgent',
      output: {
        topic: currentTopic,
        difficulty,
        ...resources,
      },
      confidence: 0.7,
      source: 'fallback',
    };
  }
};

module.exports = { resourceAgent };
