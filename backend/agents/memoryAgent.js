// agents/memoryAgent.js
// Saves and retrieves learner's persistent learning state from MongoDB
const Progress = require('../models/Progress');

/**
 * Save/update a learner's memory state in MongoDB
 * @param {string} userId - MongoDB ObjectId of the user
 * @param {object} update - Fields to update in the progress document
 * @returns {object} Updated progress document
 */
const saveMemory = async (userId, update) => {
  try {
    const progress = await Progress.findOneAndUpdate(
      { userId },
      {
        $set: {
          ...update,
          lastActivity: new Date(),
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    ).lean();

    return {
      agent: 'MemoryAgent',
      output: {
        action: 'SAVE',
        userId,
        savedFields: Object.keys(update),
        progress,
      },
      confidence: 1.0,
    };
  } catch (err) {
    console.error(`❌ MemoryAgent (saveMemory) error: ${err.message}`);
    throw err;
  }
};

/**
 * Add a score entry to the learner's score history
 */
const recordScore = async (userId, topic, score) => {
  try {
    const progress = await Progress.findOneAndUpdate(
      { userId },
      {
        $push: {
          scores: { topic, score, timestamp: new Date() },
        },
        $set: { lastActivity: new Date() },
      },
      { new: true, upsert: true }
    ).lean();

    return progress;
  } catch (err) {
    console.error(`❌ MemoryAgent (recordScore) error: ${err.message}`);
    throw err;
  }
};

/**
 * Mark a topic as completed
 */
const markTopicCompleted = async (userId, topic) => {
  try {
    const progress = await Progress.findOneAndUpdate(
      { userId },
      {
        $addToSet: { completedTopics: topic },
        $set: { lastActivity: new Date() },
      },
      { new: true, upsert: true }
    ).lean();

    return progress;
  } catch (err) {
    console.error(`❌ MemoryAgent (markTopicCompleted) error: ${err.message}`);
    throw err;
  }
};

/**
 * Log an orchestrator decision to the decision history
 */
const logDecision = async (userId, decision) => {
  try {
    await Progress.findOneAndUpdate(
      { userId },
      {
        $push: {
          orchestratorDecisions: {
            decision: decision.decision,
            reason: decision.reason,
            action: decision.action,
            timestamp: new Date(),
          },
        },
      },
      { upsert: true }
    );
  } catch (err) {
    console.error(`❌ MemoryAgent (logDecision) error: ${err.message}`);
  }
};

/**
 * Retrieve the learner's complete memory/learning state
 * @param {string} userId
 * @returns {object} Full progress state
 */
const getMemory = async (userId) => {
  try {
    const progress = await Progress.findOne({ userId }).lean();

    return {
      agent: 'MemoryAgent',
      output: {
        action: 'RETRIEVE',
        userId,
        progress: progress || null,
        hasData: !!progress,
      },
      confidence: 1.0,
    };
  } catch (err) {
    console.error(`❌ MemoryAgent (getMemory) error: ${err.message}`);
    throw err;
  }
};

module.exports = { saveMemory, getMemory, recordScore, markTopicCompleted, logDecision };
