// controllers/learningController.js
// Handles all HTTP requests and delegates to the orchestration service

const User = require('../models/User');
const Progress = require('../models/Progress');
const LearningPath = require('../models/LearningPath');
const {
  initializeLearningPipeline,
  getResourcesPipeline,
  getTasksPipeline,
  getQuizPipeline,
  evaluatePipeline,
  updateProgressPipeline,
} = require('../services/orchestrationService');
const { saveMemory } = require('../agents/memoryAgent');
const { orchestratorAgent } = require('../agents/orchestratorAgent');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/goal
// Creates or updates a user's learning goal and runs the planner pipeline
// ─────────────────────────────────────────────────────────────────────────────
const setGoal = async (req, res) => {
  try {
    const { name, email, goal } = req.body;

    if (!name || !email || !goal) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: name, email, goal',
      });
    }

    // Upsert user
    let user = await User.findOneAndUpdate(
      { email: email.toLowerCase() },
      { name, email: email.toLowerCase(), goal },
      { new: true, upsert: true, runValidators: true }
    );

    // Run the initialization pipeline
    const result = await initializeLearningPipeline(user._id, goal);

    return res.status(200).json({
      success: true,
      message: 'Learning journey initialized successfully',
      userId: user._id,
      user: { name: user.name, email: user.email, goal: user.goal },
      roadmap: result.learningPath,
      currentTopic: result.firstTopic,
      totalSteps: result.totalSteps,
      totalEstimatedDays: result.totalEstimatedDays,
      summary: result.summary,
      agents: {
        planner: result.stages.planner,
        resources: result.stages.resources,
      },
    });
  } catch (err) {
    console.error(`❌ setGoal error: ${err.message}`);
    return res.status(500).json({
      success: false,
      error: err.message,
    });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/resources?userId=...
// Returns curated resources for the user's currentTopic + difficulty
// ─────────────────────────────────────────────────────────────────────────────
const getResources = async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required as a query parameter' });
    }

    const result = await getResourcesPipeline(userId);

    return res.status(200).json({
      success: true,
      currentTopic: result.currentTopic,
      difficulty: result.difficulty,
      status: result.status,
      resources: result.stages.resources.output,
      agent: result.stages.resources.agent,
      confidence: result.stages.resources.confidence,
    });
  } catch (err) {
    console.error(`❌ getResources error: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/tasks
// Returns tasks (or revision tasks) based on currentTopic + difficulty
// ─────────────────────────────────────────────────────────────────────────────
const getTasks = async (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required' });
    }

    const result = await getTasksPipeline(userId);

    return res.status(200).json({
      success: true,
      currentTopic: result.currentTopic,
      difficulty: result.difficulty,
      status: result.status,
      isRevisionMode: result.isRevisionMode,
      tasks: result.stages.tasks.output,
      agent: result.stages.tasks.agent,
      confidence: result.stages.tasks.confidence,
    });
  } catch (err) {
    console.error(`❌ getTasks error: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/quiz?userId=...
// Generates a quiz for the user's currentTopic
// ─────────────────────────────────────────────────────────────────────────────
const getQuiz = async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required' });
    }

    const result = await getQuizPipeline(userId);

    return res.status(200).json({
      success: true,
      currentTopic: result.currentTopic,
      difficulty: result.difficulty,
      quiz: result.stages.quiz.output,
      agent: result.stages.quiz.agent,
      confidence: result.stages.quiz.confidence,
    });
  } catch (err) {
    console.error(`❌ getQuiz error: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/evaluate
// Core adaptive loop: Evaluator → Memory → Orchestrator → (Task | Revision)
// ─────────────────────────────────────────────────────────────────────────────
const evaluate = async (req, res) => {
  try {
    const { userId, answers, questions } = req.body;

    if (!userId || !answers || !questions) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: userId, answers, questions',
      });
    }

    // Validate answers and questions are non-empty
    const answersIsEmpty = Array.isArray(answers)
      ? answers.length === 0
      : Object.keys(answers).length === 0;

    const questionsIsEmpty = Array.isArray(questions)
      ? questions.length === 0
      : Object.keys(questions).length === 0;

    if (answersIsEmpty || questionsIsEmpty) {
      return res.status(400).json({
        success: false,
        error: 'answers and questions must be non-empty arrays or objects',
      });
    }

    const result = await evaluatePipeline(userId, answers, questions);

    return res.status(200).json({
      success: true,
      message: 'Evaluation complete. Adaptive decision applied.',
      evaluation: result.evaluation,
      orchestratorDecision: result.orchestratorDecision,
      nextState: result.nextState,
      followUpTasks: result.followUpTasks,
      updatedProgress: result.updatedProgress,
      // Expose the full pipeline stages for transparency
      pipeline: {
        evaluator: result.stages.evaluator,
        orchestrator: result.stages.orchestrator,
        followUp: result.stages.followUp ? { agent: result.stages.followUp.agent } : null,
      },
    });
  } catch (err) {
    console.error(`❌ evaluate error: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/progress?userId=...
// Returns the full learning state for a user
// ─────────────────────────────────────────────────────────────────────────────
const getProgress = async (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required' });
    }

    const [user, progress, learningPath] = await Promise.all([
      User.findById(userId).lean(),
      Progress.findOne({ userId }).lean(),
      LearningPath.findOne({ userId }).lean(),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    // Calculate completion percentage
    const totalSteps = learningPath?.steps?.length || 0;
    const completedCount = progress?.completedTopics?.length || 0;
    const completionPercentage = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

    // Calculate average score
    const scores = progress?.scores || [];
    const avgScore = scores.length > 0
      ? Math.round(scores.reduce((sum, s) => sum + s.score, 0) / scores.length)
      : 0;

    return res.status(200).json({
      success: true,
      user: { name: user.name, email: user.email, goal: user.goal },
      progress: progress || null,
      learningPath: learningPath || null,
      analytics: {
        completionPercentage,
        avgScore,
        totalTopics: totalSteps,
        completedTopics: completedCount,
        remainingTopics: totalSteps - completedCount,
        totalScoreEntries: scores.length,
        recentDecisions: progress?.orchestratorDecisions?.slice(-3) || [],
      },
    });
  } catch (err) {
    console.error(`❌ getProgress error: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/update-progress
// Manually update progress fields
// ─────────────────────────────────────────────────────────────────────────────
const updateProgress = async (req, res) => {
  try {
    const { userId, ...updateFields } = req.body;

    if (!userId) {
      return res.status(400).json({ success: false, error: 'userId is required' });
    }

    const result = await updateProgressPipeline(userId, updateFields);

    return res.status(200).json({
      success: true,
      message: `Progress updated: ${result.updatedFields.join(', ')}`,
      progress: result.progress,
      updatedFields: result.updatedFields,
    });
  } catch (err) {
    console.error(`❌ updateProgress error: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/demo
// Seeds a preloaded demo state and triggers orchestrator for demonstration
// ─────────────────────────────────────────────────────────────────────────────
const loadDemoState = async (req, res) => {
  try {
    const demoUser = {
      name: 'Demo Learner',
      email: `demo_${Date.now()}@ailearning.demo`,
      goal: 'Learn DSA',
    };

    // Create demo user
    const user = await User.create(demoUser);

    // Create demo learning path
    const learningPath = await LearningPath.create({
      userId: user._id,
      goal: 'Learn DSA',
      steps: [
        { order: 1, title: 'Arrays & Strings', description: 'Basic array operations and string manipulation', estimatedDays: 3, difficulty: 'easy' },
        { order: 2, title: 'Linked Lists', description: 'Singly and doubly linked list operations', estimatedDays: 3, difficulty: 'easy' },
        { order: 3, title: 'Stacks & Queues', description: 'LIFO/FIFO data structures and applications', estimatedDays: 3, difficulty: 'easy' },
        { order: 4, title: 'Recursion', description: 'Recursive thinking and problem decomposition', estimatedDays: 4, difficulty: 'medium' },
        { order: 5, title: 'Trees & Graphs', description: 'Tree traversals and graph algorithms', estimatedDays: 5, difficulty: 'medium' },
        { order: 6, title: 'Dynamic Programming', description: 'Memoization and tabulation techniques', estimatedDays: 6, difficulty: 'hard' },
        { order: 7, title: 'Advanced Algorithms', description: 'Sorting, searching, and optimization', estimatedDays: 5, difficulty: 'hard' },
      ],
      totalEstimatedDays: 29,
    });

    // Seed demo progress state with low score (triggers revision path)
    const demoProgress = {
      userId: user._id,
      completedTopics: ['Arrays & Strings', 'Linked Lists', 'Stacks & Queues'],
      scores: [
        { topic: 'Arrays & Strings', score: 85, timestamp: new Date(Date.now() - 9 * 86400000) },
        { topic: 'Linked Lists', score: 72, timestamp: new Date(Date.now() - 6 * 86400000) },
        { topic: 'Stacks & Queues', score: 65, timestamp: new Date(Date.now() - 4 * 86400000) },
        { topic: 'Recursion', score: 40, timestamp: new Date() },
      ],
      weakAreas: ['Base case identification', 'Stack overflow prevention', 'Memoization with recursion'],
      skippedDays: 1,
      currentTopic: 'Recursion',
      difficulty: 'medium',
      status: 'learning',
    };

    await Progress.create(demoProgress);

    // Run orchestrator with demo state to demonstrate adaptive behavior
    const orchestratorSnapshot = {
      currentTopic: 'Recursion',
      difficulty: 'medium',
      score: 40,  // LOW SCORE → triggers REPEAT_TOPIC + revision
      skippedDays: 1,
      weakAreas: ['Base case identification', 'Stack overflow prevention', 'Memoization with recursion'],
      completedTopics: ['Arrays & Strings', 'Linked Lists', 'Stacks & Queues'],
      status: 'learning',
    };

    console.log(`\n🎮 [Demo Mode] Loading demo state: score=40%, skippedDays=1`);
    console.log(`🧠 [OrchestratorAgent] Analyzing demo state...`);

    const orchestratorResult = await orchestratorAgent(orchestratorSnapshot, learningPath.steps);
    const decision = orchestratorResult.output;

    console.log(`✅ [OrchestratorAgent] Demo decision: ${decision.decision}`);

    // Update demo progress based on orchestrator decision
    await saveMemory(user._id, {
      difficulty: decision.suggestedDifficulty,
      status: decision.suggestedStatus,
    });

    return res.status(200).json({
      success: true,
      message: '🎮 Demo state loaded! Orchestrator has analyzed the state and made an adaptive decision.',
      demoState: {
        goal: 'Learn DSA',
        currentTopic: 'Recursion',
        lastScore: 40,
        skippedDays: 1,
        weakAreas: demoProgress.weakAreas,
        completedTopics: demoProgress.completedTopics,
      },
      userId: user._id,
      orchestratorDecision: {
        decision: decision.decision,
        reason: decision.reason,
        action: decision.action,
        encouragement: decision.encouragement,
        decisionSource: decision.decisionSource,
      },
      adaptedState: {
        difficulty: decision.suggestedDifficulty,
        status: decision.suggestedStatus,
        nextTopic: decision.nextTopic,
      },
      explainability: {
        ruleApplied: `Score (40%) < 50% threshold → REPEAT_TOPIC with revision`,
        skippedDaysNote: `skippedDays=1 (< 2), pace not reduced`,
        decisionChain: ['EvaluatorAgent (score=40%)', 'OrchestratorAgent (rule: score<50 → REPEAT)', 'RevisionAgent (triggered)'],
      },
      learningPath: learningPath.steps,
    });
  } catch (err) {
    console.error(`❌ loadDemoState error: ${err.message}`);
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/health
// Health check with system status
// ─────────────────────────────────────────────────────────────────────────────
const healthCheck = async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const dbStatus = mongoose.connection.readyState;
    const dbStatusMap = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };

    return res.status(200).json({
      success: true,
      status: 'operational',
      service: 'AI Learning Workflow Orchestrator',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      database: dbStatusMap[dbStatus] || 'unknown',
      gemini: process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'your_gemini_api_key_here'
        ? 'configured'
        : 'not configured (fallback mode active)',
      agents: ['PlannerAgent', 'ResourceAgent', 'TaskAgent', 'EvaluatorAgent', 'MemoryAgent', 'RevisionAgent', 'OrchestratorAgent'],
      endpoints: [
        'POST /api/goal',
        'GET  /api/resources?userId=...',
        'POST /api/tasks',
        'GET  /api/quiz?userId=...',
        'POST /api/evaluate',
        'GET  /api/progress?userId=...',
        'POST /api/update-progress',
        'POST /api/demo',
        'GET  /api/health',
      ],
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  setGoal,
  getResources,
  getTasks,
  getQuiz,
  evaluate,
  getProgress,
  updateProgress,
  loadDemoState,
  healthCheck,
};
