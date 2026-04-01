// models/LearningPath.js
const mongoose = require('mongoose');

const StepSchema = new mongoose.Schema(
  {
    order: { type: Number, required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    estimatedDays: { type: Number, default: 3 },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'easy',
    },
  },
  { _id: false }
);

const LearningPathSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    goal: { type: String, required: true },
    steps: [StepSchema],
    totalEstimatedDays: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LearningPath', LearningPathSchema);
