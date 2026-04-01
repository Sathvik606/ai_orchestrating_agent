// routes/learningRoutes.js
const express = require('express');
const router = express.Router();

const {
  setGoal,
  getResources,
  getTasks,
  getQuiz,
  evaluate,
  getProgress,
  updateProgress,
  loadDemoState,
  healthCheck,
} = require('../controllers/learningController');

// ─── Health ───────────────────────────────────────────────────────────────────
// GET /api/health
router.get('/health', healthCheck);

// ─── Goal / Onboarding ───────────────────────────────────────────────────────
// POST /api/goal  →  Planner → save roadmap → init progress
router.post('/goal', setGoal);

// ─── Resources (uses currentTopic + difficulty from DB) ──────────────────────
// GET /api/resources?userId=...
router.get('/resources', getResources);

// ─── Tasks (uses currentTopic + difficulty; revision mode aware) ────────────
// POST /api/tasks
router.post('/tasks', getTasks);

// ─── Quiz Generation ──────────────────────────────────────────────────────────
// GET /api/quiz?userId=...
router.get('/quiz', getQuiz);

// ─── Evaluation (Core adaptive loop) ─────────────────────────────────────────
// POST /api/evaluate  →  Evaluator → Memory → Orchestrator → (Task | Revision)
router.post('/evaluate', evaluate);

// ─── Progress ─────────────────────────────────────────────────────────────────
// GET /api/progress?userId=...
router.get('/progress', getProgress);

// POST /api/update-progress
router.post('/update-progress', updateProgress);

// ─── Demo Mode ────────────────────────────────────────────────────────────────
// POST /api/demo  →  Seeds preloaded state, triggers orchestrator
router.post('/demo', loadDemoState);

module.exports = router;
