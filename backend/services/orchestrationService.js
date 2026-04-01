// services/orchestrationService.js
// Implements the full multi-agent pipeline:
// Planner → Resource → Task → [User answers] → Evaluator → Memory → Orchestrator → (Task | Revision)

const { plannerAgent } = require('../agents/plannerAgent');
const { resourceAgent } = require('../agents/resourceAgent');
const { taskAgent } = require('../agents/taskAgent');
const { generateQuiz, scoreAnswers } = require('../agents/evaluatorAgent');
const { saveMemory, getMemory, recordScore, markTopicCompleted, logDecision } = require('../agents/memoryAgent');
const { revisionAgent } = require('../agents/revisionAgent');
const { orchestratorAgent } = require('../agents/orchestratorAgent');

const LearningPath = require('../models/LearningPath');
const Progress = require('../models/Progress');

/**
 * PIPELINE STEP 1: Goal Setting
 * Planner → saves roadmap → initializes Progress
 */
const initializeLearningPipeline = async (userId, goal) => {
  console.log(`\n🚀 [Pipeline] Starting new learning journey for user ${userId}`);
  console.log(`🎯 [PlannerAgent] Generating roadmap for: "${goal}"`);

  // Step 1: Planner Agent generates roadmap
  const plannerResult = await plannerAgent(goal);
  console.log(`✅ [PlannerAgent] Roadmap generated with ${plannerResult.output.steps.length} steps`);

  // Step 2: Save LearningPath to DB
  const existingPath = await LearningPath.findOne({ userId });
  let learningPath;

  if (existingPath) {
    existingPath.goal = goal;
    existingPath.steps = plannerResult.output.steps;
    existingPath.totalEstimatedDays = plannerResult.output.totalEstimatedDays;
    learningPath = await existingPath.save();
  } else {
    learningPath = await LearningPath.create({
      userId,
      goal,
      steps: plannerResult.output.steps,
      totalEstimatedDays: plannerResult.output.totalEstimatedDays,
    });
  }

  // Step 3: Initialize Progress with first topic
  // NOTE: Only reset navigation state, never wipe score history or weakAreas
  const firstStep = plannerResult.output.steps[0];
  const existingProgress = await Progress.findOne({ userId }).lean();
  const isFirstTime = !existingProgress;

  const progressUpdate = {
    currentTopic: firstStep.title,
    difficulty: firstStep.difficulty || 'easy',
    status: 'learning',
    // Only reset these on a brand-new user, not on goal changes
    ...(isFirstTime && {
      completedTopics: [],
      scores: [],
      weakAreas: [],
      skippedDays: 0,
    }),
  };

  console.log(`💾 [MemoryAgent] ${isFirstTime ? 'Creating' : 'Updating'} progress: topic="${firstStep.title}", difficulty="${firstStep.difficulty}"`);
  const memoryResult = await saveMemory(userId, progressUpdate);

  // Step 4: Get resources for the first topic (Resource Agent feeds into pipeline)
  console.log(`📚 [ResourceAgent] Fetching resources for "${firstStep.title}" at ${firstStep.difficulty} level`);
  const resourceResult = await resourceAgent(firstStep.title, firstStep.difficulty);

  return {
    pipeline: 'GOAL_INIT',
    stages: {
      planner: plannerResult,
      memory: memoryResult,
      resources: resourceResult,
    },
    learningPath,
    firstTopic: firstStep.title,
    summary: plannerResult.output.summary,
    totalSteps: plannerResult.output.steps.length,
    totalEstimatedDays: plannerResult.output.totalEstimatedDays,
  };
};

/**
 * PIPELINE STEP 2: Get Resources
 * Resource Agent → returns curated materials for currentTopic + difficulty
 */
const getResourcesPipeline = async (userId) => {
  // Memory Agent: retrieve current state
  const memoryResult = await getMemory(userId);
  const progress = memoryResult.output.progress;

  if (!progress) {
    throw new Error('No learning progress found. Please set a goal first.');
  }

  const { currentTopic, difficulty } = progress;
  console.log(`\n📚 [Pipeline] Resources for "${currentTopic}" at ${difficulty} difficulty`);
  console.log(`🔍 [MemoryAgent] Retrieved state: topic="${currentTopic}", difficulty="${difficulty}"`);

  // Resource Agent
  console.log(`📖 [ResourceAgent] Curating resources...`);
  const resourceResult = await resourceAgent(currentTopic, difficulty);

  return {
    pipeline: 'GET_RESOURCES',
    stages: {
      memory: memoryResult,
      resources: resourceResult,
    },
    currentTopic,
    difficulty,
    status: progress.status,
  };
};

/**
 * PIPELINE STEP 3: Get Tasks
 * Memory → Task Agent → returns tasks for currentTopic + difficulty
 */
const getTasksPipeline = async (userId) => {
  // Memory Agent: retrieve current state
  const memoryResult = await getMemory(userId);
  const progress = memoryResult.output.progress;

  if (!progress) {
    throw new Error('No learning progress found. Please set a goal first.');
  }

  const { currentTopic, difficulty, status } = progress;
  console.log(`\n📝 [Pipeline] Generating tasks for "${currentTopic}" at ${difficulty} difficulty`);
  console.log(`🔍 [MemoryAgent] State: topic="${currentTopic}", difficulty="${difficulty}", status="${status}"`);

  let taskResult;

  // If in revision mode, use revision agent instead
  if (status === 'revising' && progress.weakAreas.length > 0) {
    console.log(`🔄 [RevisionAgent] Status=revising, generating revision tasks for weak areas: ${progress.weakAreas.join(', ')}`);
    taskResult = await revisionAgent(progress.weakAreas, currentTopic);
  } else {
    console.log(`✅ [TaskAgent] Generating tasks for topic "${currentTopic}"`);
    taskResult = await taskAgent(currentTopic, difficulty);
  }

  return {
    pipeline: 'GET_TASKS',
    stages: {
      memory: memoryResult,
      tasks: taskResult,
    },
    currentTopic,
    difficulty,
    status,
    isRevisionMode: status === 'revising',
  };
};

/**
 * PIPELINE STEP 4: Quiz Generation
 * Memory → Evaluator → returns quiz questions
 */
const getQuizPipeline = async (userId) => {
  const memoryResult = await getMemory(userId);
  const progress = memoryResult.output.progress;

  if (!progress) {
    throw new Error('No learning progress found. Please set a goal first.');
  }

  const { currentTopic, difficulty } = progress;
  console.log(`\n🧪 [Pipeline] Generating quiz for "${currentTopic}" at ${difficulty} difficulty`);

  const quizResult = await generateQuiz(currentTopic, difficulty);

  return {
    pipeline: 'GET_QUIZ',
    stages: {
      memory: memoryResult,
      quiz: quizResult,
    },
    currentTopic,
    difficulty,
  };
};

/**
 * PIPELINE STEP 5: Evaluation (Core Adaptive Loop)
 * Evaluator → Memory → Orchestrator → (Task Agent | Revision Agent)
 *
 * This is the heart of the adaptive learning engine.
 */
const evaluatePipeline = async (userId, answers, questions) => {
  console.log(`\n🎯 [Pipeline] Starting evaluation pipeline for user ${userId}`);

  // Stage 1: Memory Agent — retrieve full state
  const memoryResult = await getMemory(userId);
  const progress = memoryResult.output.progress;

  if (!progress) {
    throw new Error('No learning progress found. Please set a goal first.');
  }

  const { currentTopic, difficulty, weakAreas, skippedDays, completedTopics } = progress;
  console.log(`🔍 [MemoryAgent] Loaded state: topic="${currentTopic}", difficulty="${difficulty}", skippedDays=${skippedDays}`);

  // Stage 2: Evaluator Agent — score answers
  console.log(`📊 [EvaluatorAgent] Scoring ${answers.length || Object.keys(answers).length} answers for "${currentTopic}"`);
  const evalResult = await scoreAnswers(currentTopic, questions, answers);
  const { score, weakAreas: newWeakAreas, feedback } = evalResult.output;
  console.log(`📈 [EvaluatorAgent] Score: ${score}%, WeakAreas: ${newWeakAreas.join(', ') || 'none'}`);

  // Stage 3: Memory Agent — record score
  console.log(`💾 [MemoryAgent] Recording score: ${score}% for topic "${currentTopic}"`);
  await recordScore(userId, currentTopic, score);

  // Merge with existing weak areas (keep history)
  const allWeakAreas = [...new Set([...weakAreas, ...newWeakAreas])];

  // Stage 4: Get learning path steps for orchestrator
  const learningPath = await LearningPath.findOne({ userId }).lean();
  const learningSteps = learningPath?.steps || [];

  // Stage 5: Orchestrator Agent — decide next action
  const orchestratorSnapshot = {
    currentTopic,
    difficulty,
    score,
    skippedDays,
    weakAreas: allWeakAreas,
    completedTopics,
    status: progress.status,
  };

  console.log(`🧠 [OrchestratorAgent] Analyzing state: score=${score}%, skippedDays=${skippedDays}, decision pending...`);
  const orchestratorResult = await orchestratorAgent(orchestratorSnapshot, learningSteps);
  const decision = orchestratorResult.output;
  console.log(`✅ [OrchestratorAgent] Decision: ${decision.decision} → next="${decision.nextTopic}", difficulty="${decision.suggestedDifficulty}"`);

  // Stage 6: Memory Agent — apply orchestrator decision
  const progressUpdate = {
    weakAreas: allWeakAreas,
    difficulty: decision.suggestedDifficulty,
    status: decision.suggestedStatus,
  };

  if (decision.decision === 'ADVANCE_TOPIC') {
    progressUpdate.completedTopics = [...completedTopics, currentTopic];
    progressUpdate.currentTopic = decision.nextTopic;
    await markTopicCompleted(userId, currentTopic);
    console.log(`🏆 [MemoryAgent] Topic "${currentTopic}" marked as completed. Advancing to "${decision.nextTopic}"`);
  } else {
    progressUpdate.currentTopic = decision.nextTopic; // May remain same
  }

  await saveMemory(userId, progressUpdate);
  await logDecision(userId, {
    decision: decision.decision,
    reason: decision.reason,
    action: decision.action,
  });
  console.log(`💾 [MemoryAgent] State updated and decision logged`);

  // Stage 7: Follow-up Agent based on decision
  let followUpResult = null;

  if (decision.decision === 'REPEAT_TOPIC' || decision.decision === 'REVISION_MODE' || decision.suggestedStatus === 'revising') {
    console.log(`🔄 [RevisionAgent] Triggered: generating targeted revision for ${allWeakAreas.slice(0, 3).join(', ')}`);
    followUpResult = await revisionAgent(allWeakAreas.slice(0, 3), currentTopic);
  } else if (decision.decision === 'MORE_PRACTICE') {
    console.log(`📝 [TaskAgent] Triggered: generating additional practice for "${decision.nextTopic}"`);
    followUpResult = await taskAgent(decision.nextTopic, decision.suggestedDifficulty);
  } else if (decision.decision === 'ADVANCE_TOPIC') {
    console.log(`📝 [TaskAgent] Triggered: generating tasks for new topic "${decision.nextTopic}"`);
    followUpResult = await taskAgent(decision.nextTopic, decision.suggestedDifficulty);
  } else if (decision.decision === 'REDUCE_PACE') {
    console.log(`📝 [TaskAgent] Triggered: reduced-pace tasks for "${decision.nextTopic}"`);
    followUpResult = await taskAgent(decision.nextTopic, 'easy');
  }

  const updatedMemory = await getMemory(userId);

  return {
    pipeline: 'EVALUATE',
    stages: {
      memory: memoryResult,
      evaluator: evalResult,
      orchestrator: orchestratorResult,
      followUp: followUpResult,
    },
    evaluation: {
      score,
      feedback,
      weakAreas: newWeakAreas,
    },
    orchestratorDecision: {
      decision: decision.decision,
      reason: decision.reason,
      action: decision.action,
      encouragement: decision.encouragement,
      decisionSource: decision.decisionSource,
    },
    nextState: {
      currentTopic: decision.nextTopic,
      difficulty: decision.suggestedDifficulty,
      status: decision.suggestedStatus,
    },
    updatedProgress: updatedMemory.output.progress,
    followUpTasks: followUpResult?.output || null,
  };
};

/**
 * Manual progress update pipeline
 */
const updateProgressPipeline = async (userId, updateFields) => {
  const allowedFields = ['currentTopic', 'difficulty', 'status', 'skippedDays', 'weakAreas'];
  const sanitized = {};

  allowedFields.forEach((field) => {
    if (updateFields[field] !== undefined) {
      sanitized[field] = updateFields[field];
    }
  });

  await saveMemory(userId, sanitized);
  const memoryResult = await getMemory(userId);

  return {
    pipeline: 'UPDATE_PROGRESS',
    updatedFields: Object.keys(sanitized),
    progress: memoryResult.output.progress,
  };
};

module.exports = {
  initializeLearningPipeline,
  getResourcesPipeline,
  getTasksPipeline,
  getQuizPipeline,
  evaluatePipeline,
  updateProgressPipeline,
};
