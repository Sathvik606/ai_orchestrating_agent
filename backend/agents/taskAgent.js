// agents/taskAgent.js
// Generates actionable learning tasks based on current topic and difficulty
const { generateContent } = require('../config/gemini');
const { taskPrompt } = require('../utils/promptTemplates');

const buildFallbackTasks = (topic, difficulty) => {
  const taskSets = {
    easy: [
      {
        id: 'task_1',
        title: `Read and Understand: ${topic}`,
        description: `Study the fundamentals of ${topic} using the provided resources`,
        type: 'reading',
        estimatedMinutes: 30,
        instructions: [
          `Open the beginner resources for ${topic}`,
          'Read through carefully and take notes on key concepts',
          'Highlight or write down terms you don\'t understand',
        ],
        successCriteria: 'You can explain the concept in your own words',
      },
      {
        id: 'task_2',
        title: `Implement a Basic ${topic} Example`,
        description: `Write a simple implementation demonstrating ${topic}`,
        type: 'coding',
        estimatedMinutes: 45,
        instructions: [
          `Create a new file for your ${topic} practice`,
          'Implement the simplest possible example',
          'Add comments explaining each step',
        ],
        successCriteria: 'Your implementation runs without errors',
      },
      {
        id: 'task_3',
        title: `${topic} Concept Quiz`,
        description: `Test your understanding of ${topic} basics`,
        type: 'exercise',
        estimatedMinutes: 15,
        instructions: [
          'Answer the comprehension questions without looking at notes',
          'Review areas where you felt unsure',
        ],
        successCriteria: 'Score at least 60% on the topic evaluation',
      },
    ],
    medium: [
      {
        id: 'task_1',
        title: `Solve 3 Practice Problems: ${topic}`,
        description: `Apply ${topic} concepts to solve medium-difficulty problems`,
        type: 'coding',
        estimatedMinutes: 60,
        instructions: [
          'Choose 3 medium-level problems on LeetCode related to this topic',
          'Solve each without looking at hints for the first 15 minutes',
          'Analyze the time/space complexity of your solution',
        ],
        successCriteria: 'All 3 problems accepted with optimal complexity',
      },
      {
        id: 'task_2',
        title: `Implement ${topic} from Scratch`,
        description: `Build a complete implementation demonstrating ${topic} mastery`,
        type: 'project',
        estimatedMinutes: 90,
        instructions: [
          'Plan your implementation before coding',
          'Write clean, well-commented code',
          'Handle edge cases',
          'Write 2-3 test cases',
        ],
        successCriteria: 'Implementation handles all edge cases and passes tests',
      },
      {
        id: 'task_3',
        title: `${topic} Pattern Recognition Exercise`,
        description: `Identify when and how to apply ${topic} in different scenarios`,
        type: 'exercise',
        estimatedMinutes: 30,
        instructions: [
          'Review 5 different problem scenarios',
          'Identify which ones benefit from this topic',
          'Explain your reasoning',
        ],
        successCriteria: 'Correctly identify at least 4 out of 5 scenarios',
      },
    ],
    hard: [
      {
        id: 'task_1',
        title: `Advanced ${topic} Optimization Challenge`,
        description: `Solve a complex problem requiring deep ${topic} knowledge`,
        type: 'coding',
        estimatedMinutes: 120,
        instructions: [
          'Attempt a hard-level problem related to this topic',
          'Focus on achieving optimal O(n log n) or better complexity',
          'Consider multiple approaches and justify your choice',
        ],
        successCriteria: 'Solution achieves optimal time complexity',
      },
      {
        id: 'task_2',
        title: `Design a System Using ${topic}`,
        description: `Design a real-world system that leverages ${topic} principles`,
        type: 'project',
        estimatedMinutes: 90,
        instructions: [
          'Define the system requirements',
          'Design the data structure/algorithm architecture',
          'Implement a working prototype',
          'Benchmark performance',
        ],
        successCriteria: 'Working prototype with documented design decisions',
      },
      {
        id: 'task_3',
        title: `Teach ${topic} - Write an Explanation`,
        description: `Demonstrate mastery by writing a clear explanation for others`,
        type: 'exercise',
        estimatedMinutes: 45,
        instructions: [
          'Write a 500-word explanation of this topic',
          'Include a worked example',
          'Create a visualization or diagram',
        ],
        successCriteria: 'Explanation is clear, accurate, and includes examples',
      },
    ],
  };

  return taskSets[difficulty] || taskSets.easy;
};

/**
 * TaskAgent: Generates learning tasks based on current topic and difficulty
 * @param {string} currentTopic
 * @param {string} difficulty - easy | medium | hard
 * @returns {object} Task list with instructions
 */
const taskAgent = async (currentTopic, difficulty = 'easy') => {
  try {
    const prompt = taskPrompt(currentTopic, difficulty);
    const result = await generateContent(prompt);

    if (!result.output || !Array.isArray(result.output.tasks)) {
      throw new Error('Invalid task output structure');
    }

    return result;
  } catch (err) {
    if (err.message === 'GEMINI_NOT_INITIALIZED') {
      console.log('🔄 TaskAgent: Using fallback (Gemini not configured)');
    } else {
      console.error(`❌ TaskAgent error: ${err.message}`);
    }

    return {
      agent: 'TaskAgent',
      output: {
        topic: currentTopic,
        difficulty,
        tasks: buildFallbackTasks(currentTopic, difficulty),
        sessionGoal: `Master ${difficulty}-level concepts in ${currentTopic}`,
      },
      confidence: 0.7,
      source: 'fallback',
    };
  }
};

module.exports = { taskAgent };
