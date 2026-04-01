// server.js — AI Learning Workflow Orchestrator
// Production-ready Express server with multi-agent AI architecture

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { initGemini } = require('./config/gemini');
const learningRoutes = require('./routes/learningRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// ─────────────────────────────────────────────────────────────────────────────
// Middleware
// ─────────────────────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173', // Vite default
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logger
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`📡 [${timestamp}] ${req.method} ${req.originalUrl}`);
  next();
});

// ─────────────────────────────────────────────────────────────────────────────
// DB Guard Middleware
// Intercepts DB-dependent routes when MongoDB is offline
// /health and / always pass through
// ─────────────────────────────────────────────────────────────────────────────
const { getConnectionStatus } = require('./config/db');

const DB_FREE_ROUTES = ['/', '/api/health'];

app.use((req, res, next) => {
  const isFreeRoute = DB_FREE_ROUTES.includes(req.path) || req.path === '/api/health';
  if (!isFreeRoute && !getConnectionStatus()) {
    return res.status(503).json({
      success: false,
      error: 'Database not connected',
      message: 'MongoDB is not running. Start MongoDB to use this endpoint.',
      setup: {
        option1: 'Install MongoDB Community: https://www.mongodb.com/try/download/community',
        option2: 'Use MongoDB Atlas (free cloud): https://mongodb.com/atlas',
        step: 'After setup, update MONGODB_URI in backend/.env and restart the server.',
      },
    });
  }
  next();
});

// ─────────────────────────────────────────────────────────────────────────────
// Routes
// ─────────────────────────────────────────────────────────────────────────────
app.use('/api', learningRoutes);


// Root endpoint
app.get('/', (req, res) => {
  res.json({
    service: 'AI Learning Workflow Orchestrator',
    version: '1.0.0',
    status: 'running',
    docs: 'GET /api/health for full endpoint list',
    architecture: {
      agents: ['PlannerAgent', 'ResourceAgent', 'TaskAgent', 'EvaluatorAgent', 'MemoryAgent', 'RevisionAgent', 'OrchestratorAgent'],
      pipeline: 'Planner → Resource → Task → [User] → Evaluator → Memory → Orchestrator → (Task | Revision)',
      database: 'MongoDB (Mongoose)',
      ai: 'Google Gemini 1.5 Flash',
    },
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
    hint: 'Check GET /api/health for available endpoints',
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error(`🔴 Unhandled error: ${err.message}`);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error',
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Bootstrap
// ─────────────────────────────────────────────────────────────────────────────
const start = async () => {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║       AI Learning Workflow Orchestrator v1.0.0           ║');
  console.log('║       Multi-Agent Adaptive Learning Engine               ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  // Connect to MongoDB
  await connectDB();

  // Initialize Gemini AI
  const geminiReady = initGemini();
  if (!geminiReady) {
    console.log('ℹ️  Running in FALLBACK MODE — add GEMINI_API_KEY to .env to enable full AI');
  }

  app.listen(PORT, () => {
    console.log(`\n🚀 Server running on http://localhost:${PORT}`);
    console.log(`📋 Health check: http://localhost:${PORT}/api/health`);
    console.log(`🎮 Demo mode:    POST http://localhost:${PORT}/api/demo`);
    console.log(`\n🤖 Active Agents: PlannerAgent | ResourceAgent | TaskAgent`);
    console.log(`                  EvaluatorAgent | MemoryAgent | RevisionAgent | OrchestratorAgent`);
    console.log('\n─────────────────────────────────────────────────────────\n');
  });
};

start().catch((err) => {
  console.error('🔴 Fatal startup error:', err);
  process.exit(1);
});

module.exports = app;
