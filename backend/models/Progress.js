// models/Progress.js
const mongoose = require('mongoose');

const ScoreEntrySchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    score: { type: Number, min: 0, max: 100 },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ProgressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    completedTopics: [{ type: String }],
    scores: [ScoreEntrySchema],
    weakAreas: [{ type: String }],
    skippedDays: { type: Number, default: 0 },
    currentTopic: { type: String, default: '' },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'easy',
    },
    status: {
      type: String,
      enum: ['learning', 'revising', 'completed'],
      default: 'learning',
    },
    lastActivity: { type: Date, default: Date.now },
    orchestratorDecisions: [
      {
        decision: String,
        reason: String,
        action: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

// Computed field: latest score
ProgressSchema.virtual('latestScore').get(function () {
  if (!this.scores.length) return null;
  return this.scores[this.scores.length - 1].score;
});

ProgressSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Progress', ProgressSchema);
