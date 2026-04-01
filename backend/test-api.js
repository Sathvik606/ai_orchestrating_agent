// test-api.js — End-to-end backend test runner (no external deps, uses built-in http)
// Run: node test-api.js

const http = require('http');

const BASE = 'http://localhost:5000';
let userId = null;
let passed = 0;
let failed = 0;

// ── HTTP helper ────────────────────────────────────────────────────────────
const request = (method, path, body = null) =>
  new Promise((resolve, reject) => {
    const opts = {
      hostname: 'localhost', port: 5000,
      path, method,
      headers: { 'Content-Type': 'application/json' },
    };
    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch (e) { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });

// ── Assertion helpers ──────────────────────────────────────────────────────
const assert = (label, cond, got) => {
  if (cond) {
    console.log(`  ✅ ${label}`);
    passed++;
  } else {
    console.log(`  ❌ ${label} — got: ${JSON.stringify(got)}`);
    failed++;
  }
};

const section = (name) => {
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`  ${name}`);
  console.log('═'.repeat(60));
};

// ── TESTS ──────────────────────────────────────────────────────────────────
const run = async () => {
  console.log('\n🤖 AI Learning Orchestrator — API Test Suite');
  console.log('─'.repeat(60));

  // ── TEST 1: Health Check ────────────────────────────────────────────────
  section('1. GET /api/health');
  const h = await request('GET', '/api/health');
  assert('Status 200', h.status === 200, h.status);
  assert('success: true', h.body.success === true, h.body);
  assert('database field present', !!h.body.database, h.body.database);
  assert('7 agents listed', h.body.agents?.length === 7, h.body.agents?.length);
  assert('gemini field present', !!h.body.gemini, h.body.gemini);
  console.log(`  ℹ️  DB: ${h.body.database} | Gemini: ${h.body.gemini}`);

  // ── TEST 2: Demo Mode ───────────────────────────────────────────────────
  section('2. POST /api/demo (score=40 → REPEAT_TOPIC)');
  const demo = await request('POST', '/api/demo');
  assert('Status 200', demo.status === 200, demo.status);
  assert('success: true', demo.body.success === true, demo.body.success);
  assert('userId returned', !!demo.body.userId, demo.body.userId);
  assert('goal = Learn DSA', demo.body.demoState?.goal === 'Learn DSA', demo.body.demoState?.goal);
  assert('currentTopic = Recursion', demo.body.demoState?.currentTopic === 'Recursion', demo.body.demoState?.currentTopic);
  assert('lastScore = 40', demo.body.demoState?.lastScore === 40, demo.body.demoState?.lastScore);
  assert('Decision = REPEAT_TOPIC (score 40 < 50)', demo.body.orchestratorDecision?.decision === 'REPEAT_TOPIC', demo.body.orchestratorDecision?.decision);
  assert('Adapted difficulty = easy', demo.body.adaptedState?.difficulty === 'easy', demo.body.adaptedState?.difficulty);
  assert('Status = revising', demo.body.adaptedState?.status === 'revising', demo.body.adaptedState?.status);
  assert('Reason field present (explainability)', !!demo.body.orchestratorDecision?.reason, demo.body.orchestratorDecision?.reason);
  assert('Action field present (explainability)', !!demo.body.orchestratorDecision?.action, demo.body.orchestratorDecision?.action);
  assert('Explainability block present', !!demo.body.explainability?.ruleApplied, demo.body.explainability);
  assert('DecisionChain is array', Array.isArray(demo.body.explainability?.decisionChain), demo.body.explainability?.decisionChain);
  userId = demo.body.userId;
  console.log(`  ℹ️  userId: ${userId}`);
  console.log(`  ℹ️  Decision: ${demo.body.orchestratorDecision?.decision}`);
  console.log(`  ℹ️  Reason: ${demo.body.orchestratorDecision?.reason?.slice(0, 80)}...`);

  // ── TEST 3: Get Progress ─────────────────────────────────────────────────
  section('3. GET /api/progress');
  const prog = await request('GET', `/api/progress?userId=${userId}`);
  assert('Status 200', prog.status === 200, prog.status);
  assert('success: true', prog.body.success === true);
  assert('currentTopic = Recursion', prog.body.progress?.currentTopic === 'Recursion', prog.body.progress?.currentTopic);
  assert('3 completedTopics', prog.body.progress?.completedTopics?.length === 3, prog.body.progress?.completedTopics?.length);
  assert('score history present', prog.body.progress?.scores?.length > 0, prog.body.progress?.scores?.length);
  assert('weakAreas present', prog.body.progress?.weakAreas?.length > 0, prog.body.progress?.weakAreas?.length);
  assert('status = revising', prog.body.progress?.status === 'revising', prog.body.progress?.status);
  assert('difficulty = easy', prog.body.progress?.difficulty === 'easy', prog.body.progress?.difficulty);
  assert('analytics.completionPercentage is number', typeof prog.body.analytics?.completionPercentage === 'number', prog.body.analytics?.completionPercentage);
  assert('analytics.avgScore is number', typeof prog.body.analytics?.avgScore === 'number', prog.body.analytics?.avgScore);
  assert('learningPath has steps', prog.body.learningPath?.steps?.length > 0, prog.body.learningPath?.steps?.length);
  console.log(`  ℹ️  Completion: ${prog.body.analytics?.completionPercentage}% | Avg Score: ${prog.body.analytics?.avgScore}%`);

  // ── TEST 4: Get Resources ────────────────────────────────────────────────
  section('4. GET /api/resources (Memory → ResourceAgent)');
  const res = await request('GET', `/api/resources?userId=${userId}`);
  assert('Status 200', res.status === 200, res.status);
  assert('currentTopic = Recursion', res.body.currentTopic === 'Recursion', res.body.currentTopic);
  assert('difficulty = easy', res.body.difficulty === 'easy', res.body.difficulty);
  assert('videos array present', Array.isArray(res.body.resources?.videos), res.body.resources?.videos);
  assert('articles array present', Array.isArray(res.body.resources?.articles), res.body.resources?.articles);
  assert('practiceLinks array present', Array.isArray(res.body.resources?.practiceLinks), res.body.resources?.practiceLinks);
  assert('agent = ResourceAgent', res.body.agent === 'ResourceAgent', res.body.agent);
  assert('confidence is number', typeof res.body.confidence === 'number', res.body.confidence);
  console.log(`  ℹ️  Videos: ${res.body.resources?.videos?.length} | Articles: ${res.body.resources?.articles?.length}`);

  // ── TEST 5: Get Tasks (Revision Mode) ───────────────────────────────────
  section('5. POST /api/tasks (status=revising → RevisionAgent)');
  const tasks = await request('POST', '/api/tasks', { userId });
  assert('Status 200', tasks.status === 200, tasks.status);
  assert('isRevisionMode = true', tasks.body.isRevisionMode === true, tasks.body.isRevisionMode);
  assert('agent = RevisionAgent', tasks.body.agent === 'RevisionAgent', tasks.body.agent);
  assert('revisionTasks array present', Array.isArray(tasks.body.tasks?.revisionTasks), tasks.body.tasks?.revisionTasks);
  assert('revisionTasks length > 0', tasks.body.tasks?.revisionTasks?.length > 0, tasks.body.tasks?.revisionTasks?.length);
  assert('motivationalMessage present', !!tasks.body.tasks?.motivationalMessage, tasks.body.tasks?.motivationalMessage);
  assert('focusAreas present', Array.isArray(tasks.body.tasks?.focusAreas), tasks.body.tasks?.focusAreas);
  console.log(`  ℹ️  Revision tasks: ${tasks.body.tasks?.revisionTasks?.length}`);

  // ── TEST 6: Get Quiz ────────────────────────────────────────────────────
  section('6. GET /api/quiz (EvaluatorAgent — generate)');
  const quiz = await request('GET', `/api/quiz?userId=${userId}`);
  assert('Status 200', quiz.status === 200, quiz.status);
  assert('agent = EvaluatorAgent', quiz.body.agent === 'EvaluatorAgent', quiz.body.agent);
  assert('5 questions generated', quiz.body.quiz?.questions?.length === 5, quiz.body.quiz?.questions?.length);
  assert('Each question has id', quiz.body.quiz?.questions?.every(q => q.id), 'missing id');
  assert('Each question has correctAnswer', quiz.body.quiz?.questions?.every(q => q.correctAnswer), 'missing correctAnswer');
  assert('passingScore present', typeof quiz.body.quiz?.passingScore === 'number', quiz.body.quiz?.passingScore);
  console.log(`  ℹ️  Quiz topic: ${quiz.body.quiz?.topic} | Questions: ${quiz.body.quiz?.questions?.length}`);
  const quizQuestions = quiz.body.quiz?.questions || [];

  // ── TEST 7a: Evaluate — Score 0 → REPEAT_TOPIC ─────────────────────────
  section('7a. POST /api/evaluate — ALL WRONG → REPEAT_TOPIC (score < 50)');
  const mockQuestions = [
    { id: 'q1', question: 'What is recursion?', correctAnswer: 'A function calling itself', topic: 'Recursion Basics' },
    { id: 'q2', question: 'What is a base case?', correctAnswer: 'The stopping condition', topic: 'Base case identification' },
    { id: 'q3', question: 'What causes stack overflow?', correctAnswer: 'Infinite recursion without base case', topic: 'Stack overflow prevention' },
    { id: 'q4', question: 'What is memoization?', correctAnswer: 'Caching recursive results', topic: 'Memoization with recursion' },
    { id: 'q5', question: 'What is tail recursion?', correctAnswer: 'Recursion where recursive call is last', topic: 'Tail recursion' },
  ];
  const wrongAnswers = ['wrong', 'wrong', 'wrong', 'wrong', 'wrong'];
  const eval1 = await request('POST', '/api/evaluate', { userId, answers: wrongAnswers, questions: mockQuestions });
  assert('Status 200', eval1.status === 200, eval1.status);
  assert('Score = 0', eval1.body.evaluation?.score === 0, eval1.body.evaluation?.score);
  assert('Decision = REPEAT_TOPIC', eval1.body.orchestratorDecision?.decision === 'REPEAT_TOPIC', eval1.body.orchestratorDecision?.decision);
  assert('nextTopic = Recursion (not advanced)', eval1.body.nextState?.currentTopic === 'Recursion', eval1.body.nextState?.currentTopic);
  assert('difficulty = easy', eval1.body.nextState?.difficulty === 'easy', eval1.body.nextState?.difficulty);
  assert('status = revising', eval1.body.nextState?.status === 'revising', eval1.body.nextState?.status);
  assert('followUpTasks = revision tasks', !!eval1.body.followUpTasks, eval1.body.followUpTasks);
  assert('reason references 50% threshold', eval1.body.orchestratorDecision?.reason?.includes('50'), eval1.body.orchestratorDecision?.reason);
  assert('pipeline.evaluator exposed', !!eval1.body.pipeline?.evaluator, eval1.body.pipeline);
  assert('pipeline.orchestrator exposed', !!eval1.body.pipeline?.orchestrator, eval1.body.pipeline);
  console.log(`  ℹ️  Decision: ${eval1.body.orchestratorDecision?.decision} | Source: ${eval1.body.orchestratorDecision?.decisionSource}`);

  // ── TEST 7b: Evaluate — Score 100 → ADVANCE_TOPIC ──────────────────────
  section('7b. POST /api/evaluate — ALL CORRECT → ADVANCE_TOPIC (score > 80)');
  const correctAnswers = mockQuestions.map(q => q.correctAnswer);
  const eval2 = await request('POST', '/api/evaluate', { userId, answers: correctAnswers, questions: mockQuestions });
  assert('Status 200', eval2.status === 200, eval2.status);
  assert('Score = 100', eval2.body.evaluation?.score === 100, eval2.body.evaluation?.score);
  assert('Decision = ADVANCE_TOPIC', eval2.body.orchestratorDecision?.decision === 'ADVANCE_TOPIC', eval2.body.orchestratorDecision?.decision);
  assert('Topic advanced (not Recursion)', eval2.body.nextState?.currentTopic !== 'Recursion', eval2.body.nextState?.currentTopic);
  assert('Difficulty increased', ['medium', 'hard'].includes(eval2.body.nextState?.difficulty), eval2.body.nextState?.difficulty);
  assert('status = learning', eval2.body.nextState?.status === 'learning', eval2.body.nextState?.status);
  assert('Recursion in completedTopics', eval2.body.updatedProgress?.completedTopics?.includes('Recursion'), eval2.body.updatedProgress?.completedTopics);
  assert('followUpTasks for new topic', !!eval2.body.followUpTasks, eval2.body.followUpTasks);
  console.log(`  ℹ️  Advanced to: ${eval2.body.nextState?.currentTopic} | Difficulty: ${eval2.body.nextState?.difficulty}`);

  // ── TEST 8: Update Progress — Set skippedDays > 2 ───────────────────────
  section('8. POST /api/update-progress (set skippedDays=3)');
  const upd = await request('POST', '/api/update-progress', { userId, skippedDays: 3, difficulty: 'medium' });
  assert('Status 200', upd.status === 200, upd.status);
  assert('skippedDays = 3', upd.body.progress?.skippedDays === 3, upd.body.progress?.skippedDays);
  assert('difficulty = medium', upd.body.progress?.difficulty === 'medium', upd.body.progress?.difficulty);
  assert('updatedFields lists skippedDays', upd.body.updatedFields?.includes('skippedDays'), upd.body.updatedFields);
  console.log(`  ℹ️  Updated: ${upd.body.updatedFields?.join(', ')}`);

  // ── TEST 9: Evaluate with skippedDays=3 → REDUCE_PACE ──────────────────
  section('9. POST /api/evaluate — skippedDays=3 → REDUCE_PACE override');
  const partialAnswers = [mockQuestions[0].correctAnswer, mockQuestions[1].correctAnswer, mockQuestions[2].correctAnswer, 'wrong', 'wrong'];
  const eval3 = await request('POST', '/api/evaluate', { userId, answers: partialAnswers, questions: mockQuestions });
  assert('Status 200', eval3.status === 200, eval3.status);
  assert('Score = 60', eval3.body.evaluation?.score === 60, eval3.body.evaluation?.score);
  assert('Decision = REDUCE_PACE (skippedDays=3 > 2)', eval3.body.orchestratorDecision?.decision === 'REDUCE_PACE', eval3.body.orchestratorDecision?.decision);
  assert('Difficulty forced to easy', eval3.body.nextState?.difficulty === 'easy', eval3.body.nextState?.difficulty);
  console.log(`  ℹ️  Decision: ${eval3.body.orchestratorDecision?.decision} (skippedDays override worked!)`);

  // ── TEST 10: Set Goal ────────────────────────────────────────────────────
  section('10. POST /api/goal (new user — full Planner pipeline)');
  const newEmail = `tester_${Date.now()}@test.com`;
  const goal = await request('POST', '/api/goal', { name: 'Test User', email: newEmail, goal: 'Learn React' });
  assert('Status 200', goal.status === 200, goal.status);
  assert('success: true', goal.body.success === true);
  assert('userId returned', !!goal.body.userId, goal.body.userId);
  assert('roadmap steps present', goal.body.roadmap?.steps?.length > 0, goal.body.roadmap?.steps?.length);
  assert('currentTopic set', !!goal.body.currentTopic, goal.body.currentTopic);
  assert('PlannerAgent ran', goal.body.agents?.planner?.agent === 'PlannerAgent', goal.body.agents?.planner?.agent);
  assert('ResourceAgent ran after Planner', goal.body.agents?.resources?.agent === 'ResourceAgent', goal.body.agents?.resources?.agent);
  assert('totalEstimatedDays is number', typeof goal.body.totalEstimatedDays === 'number', goal.body.totalEstimatedDays);
  console.log(`  ℹ️  Roadmap steps: ${goal.body.roadmap?.steps?.length} | First topic: ${goal.body.currentTopic}`);

  // ── TEST 11: Validation — missing userId ─────────────────────────────────
  section('11. Validation — GET /api/progress (no userId) → 400');
  const v1 = await request('GET', '/api/progress');
  assert('Status 400', v1.status === 400, v1.status);
  assert('error message present', !!v1.body.error, v1.body.error);

  // ── TEST 12: Validation — empty arrays to /evaluate → 400 ───────────────
  section('12. Validation — POST /api/evaluate (empty arrays) → 400');
  const v2 = await request('POST', '/api/evaluate', { userId, answers: [], questions: [] });
  assert('Status 400', v2.status === 400, v2.status);
  assert('error mentions non-empty', v2.body.error?.includes('non-empty'), v2.body.error);

  // ── TEST 13: 404 handler ─────────────────────────────────────────────────
  section('13. 404 — Unknown route');
  const v3 = await request('GET', '/api/does-not-exist');
  assert('Status 404', v3.status === 404, v3.status);
  assert('error message present', !!v3.body.error, v3.body.error);

  // ── SUMMARY ───────────────────────────────────────────────────────────────
  const total = passed + failed;
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`  TEST RESULTS`);
  console.log('═'.repeat(60));
  console.log(`  Total : ${total}`);
  console.log(`  ✅ Passed: ${passed}`);
  console.log(`  ❌ Failed: ${failed}`);
  console.log(`  Score : ${Math.round((passed / total) * 100)}%`);
  console.log('═'.repeat(60));

  if (failed > 0) {
    process.exit(1);
  }
};

run().catch((err) => {
  console.error('\n🔴 Test runner error:', err.message);
  process.exit(1);
});
