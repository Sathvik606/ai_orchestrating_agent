// agents/evaluatorAgent.js
// Generates quizzes and evaluates learner answers — returns score + weakAreas
const { generateContent } = require('../config/gemini');
const { evaluatorQuizPrompt, evaluatorScorePrompt } = require('../utils/promptTemplates');

/**
 * Generate a quiz for the current topic and difficulty
 */
const generateQuiz = async (topic, difficulty = 'easy') => {
  try {
    const prompt = evaluatorQuizPrompt(topic, difficulty);
    const result = await generateContent(prompt);

    if (!result.output || !Array.isArray(result.output.questions)) {
      throw new Error('Invalid quiz output structure');
    }

    return result;
  } catch (err) {
    if (err.message !== 'GEMINI_NOT_INITIALIZED') {
      console.error(`❌ EvaluatorAgent (generateQuiz) error: ${err.message}`);
    } else {
      console.log('🔄 EvaluatorAgent: Using fallback quiz (Gemini not configured)');
    }

    // Fallback quiz
    return {
      agent: 'EvaluatorAgent',
      output: {
        topic,
        difficulty,
        quizId: `quiz_fallback_${Date.now()}`,
        questions: [
          {
            id: 'q1',
            question: `What is the primary purpose of ${topic}?`,
            type: 'multiple_choice',
            options: ['Solving complex problems efficiently', 'Data storage', 'Network communication', 'User interface design'],
            correctAnswer: 'Solving complex problems efficiently',
            explanation: `${topic} is primarily used to solve computational problems efficiently`,
            topic: `${topic} Basics`,
          },
          {
            id: 'q2',
            question: `Which scenario is ${topic} most commonly applied to?`,
            type: 'multiple_choice',
            options: ['Recursive problems', 'Database queries', 'UI rendering', 'File I/O operations'],
            correctAnswer: 'Recursive problems',
            explanation: `${topic} often involves breaking problems into smaller sub-problems`,
            topic: `${topic} Applications`,
          },
          {
            id: 'q3',
            question: `True or False: ${topic} always guarantees the optimal solution.`,
            type: 'true_false',
            options: ['True', 'False'],
            correctAnswer: 'False',
            explanation: 'Different approaches have different trade-offs in terms of optimality and performance',
            topic: `${topic} Limitations`,
          },
          {
            id: 'q4',
            question: `What is the typical time complexity associated with basic ${topic} implementations?`,
            type: 'multiple_choice',
            options: ['O(n)', 'O(n²)', 'O(log n)', 'O(1)'],
            correctAnswer: 'O(n)',
            explanation: 'Basic implementations typically have linear time complexity',
            topic: `${topic} Complexity`,
          },
          {
            id: 'q5',
            question: `Which data structure is most commonly used alongside ${topic}?`,
            type: 'multiple_choice',
            options: ['Stack', 'Database', 'Browser DOM', 'CSS Grid'],
            correctAnswer: 'Stack',
            explanation: 'Stacks are frequently used in implementations of this topic due to their LIFO nature',
            topic: `${topic} Data Structures`,
          },
        ],
        totalQuestions: 5,
        passingScore: 60,
      },
      confidence: 0.6,
      source: 'fallback',
    };
  }
};

/**
 * Score the learner's answers and identify weak areas
 */
const scoreAnswers = async (topic, questions, answers) => {
  try {
    const prompt = evaluatorScorePrompt(topic, questions, answers);
    const result = await generateContent(prompt);

    if (typeof result.output?.score === 'undefined') {
      throw new Error('Invalid score output structure');
    }

    return result;
  } catch (err) {
    if (err.message !== 'GEMINI_NOT_INITIALIZED') {
      console.error(`❌ EvaluatorAgent (scoreAnswers) error: ${err.message}`);
    } else {
      console.log('🔄 EvaluatorAgent: Computing score locally (Gemini not configured)');
    }

    // Local scoring fallback
    let correct = 0;
    const questionResults = [];
    const weakAreas = [];

    if (Array.isArray(questions) && Array.isArray(answers)) {
      questions.forEach((q, i) => {
        const userAnswer = answers[i] || answers[q.id] || '';
        const isCorrect = userAnswer.toLowerCase().trim() === q.correctAnswer.toLowerCase().trim();
        if (isCorrect) {
          correct++;
        } else {
          if (q.topic) weakAreas.push(q.topic);
        }
        questionResults.push({
          questionId: q.id,
          correct: isCorrect,
          learnerAnswer: userAnswer,
          correctAnswer: q.correctAnswer,
          feedback: isCorrect ? 'Correct!' : `The correct answer is: ${q.correctAnswer}. ${q.explanation || ''}`,
        });
      });
    }

    const total = questions.length || 5;
    const score = Math.round((correct / total) * 100);

    return {
      agent: 'EvaluatorAgent',
      output: {
        topic,
        score,
        totalQuestions: total,
        correctAnswers: correct,
        weakAreas: [...new Set(weakAreas)],
        strongAreas: score > 80 ? [`${topic} general understanding`] : [],
        feedback: score >= 80
          ? `Excellent work! You have a strong grasp of ${topic}.`
          : score >= 50
            ? `Decent understanding of ${topic}. Focus on the areas you missed.`
            : `You need more practice with ${topic}. Review the fundamentals and try again.`,
        questionResults,
        recommendation: score < 50
          ? `Review ${topic} fundamentals before moving on`
          : score < 80
            ? `Practice more ${topic} problems to solidify your understanding`
            : `You're ready to advance to the next topic`,
      },
      confidence: 0.85,
      source: 'local_scoring',
    };
  }
};

module.exports = { generateQuiz, scoreAnswers };
