// utils/promptTemplates.js
// All prompts enforce strict JSON output. Used by all agents.

const JSON_INSTRUCTION = `
IMPORTANT: Return ONLY a valid JSON object. Do NOT include any text, explanation, or markdown outside the JSON. 
The response must be parseable by JSON.parse() directly.
`;

/**
 * Planner Agent Prompt
 * Generates a structured learning roadmap from beginner to advanced.
 */
const plannerPrompt = (goal) => `
You are an expert AI learning path planner.
A user wants to learn: "${goal}"

Create a comprehensive, structured learning roadmap from beginner to advanced level.

${JSON_INSTRUCTION}

Return this exact JSON structure:
{
  "agent": "PlannerAgent",
  "output": {
    "goal": "${goal}",
    "steps": [
      {
        "order": 1,
        "title": "Topic Name",
        "description": "What this topic covers and why it matters",
        "estimatedDays": 3,
        "difficulty": "easy"
      }
    ],
    "totalEstimatedDays": 30,
    "summary": "Brief overview of the learning journey"
  },
  "confidence": 0.95
}

Include 8-12 steps progressing from fundamental concepts to advanced topics.
Each step must have a realistic difficulty (easy/medium/hard) and estimatedDays (1-7).
`;

/**
 * Resource Agent Prompt
 * Provides curated learning resources for a specific topic and difficulty.
 */
const resourcePrompt = (topic, difficulty) => `
You are an expert learning resource curator.
Provide curated learning resources for: "${topic}" at difficulty level: "${difficulty}"

${JSON_INSTRUCTION}

Return this exact JSON structure:
{
  "agent": "ResourceAgent",
  "output": {
    "topic": "${topic}",
    "difficulty": "${difficulty}",
    "videos": [
      {
        "title": "Video title",
        "channel": "Channel name",
        "url": "https://youtube.com/watch?v=example",
        "duration": "15 min",
        "difficulty": "${difficulty}",
        "description": "What this video covers"
      }
    ],
    "articles": [
      {
        "title": "Article title",
        "source": "Website name",
        "url": "https://example.com/article",
        "readTime": "10 min",
        "difficulty": "${difficulty}",
        "description": "What this article covers"
      }
    ],
    "practiceLinks": [
      {
        "title": "Practice platform",
        "url": "https://leetcode.com",
        "description": "Practice problems related to ${topic}"
      }
    ]
  },
  "confidence": 0.9
}

Provide 3 videos, 3 articles, and 2 practice links. Use real, well-known educational sources.
`;

/**
 * Task Agent Prompt
 * Generates actionable learning tasks based on topic and difficulty.
 */
const taskPrompt = (topic, difficulty) => `
You are an expert learning task designer.
Generate practical learning tasks for topic: "${topic}" at difficulty: "${difficulty}"

${JSON_INSTRUCTION}

Return this exact JSON structure:
{
  "agent": "TaskAgent",
  "output": {
    "topic": "${topic}",
    "difficulty": "${difficulty}",
    "tasks": [
      {
        "id": "task_1",
        "title": "Task title",
        "description": "Detailed description of what to do",
        "type": "reading | coding | exercise | project",
        "estimatedMinutes": 30,
        "instructions": ["Step 1", "Step 2", "Step 3"],
        "successCriteria": "How to know you've completed this task"
      }
    ],
    "sessionGoal": "What the learner should achieve in this session"
  },
  "confidence": 0.92
}

Generate 3-5 tasks appropriate for the difficulty level. Mix different task types.
For "easy" difficulty: focus on reading and basic exercises.
For "medium" difficulty: include coding exercises and implementation.
For "hard" difficulty: include complex problems and mini-projects.
`;

/**
 * Evaluator Agent - Quiz Generation Prompt
 */
const evaluatorQuizPrompt = (topic, difficulty) => `
You are an expert quiz designer for adaptive learning systems.
Create a quiz to evaluate understanding of: "${topic}" at difficulty: "${difficulty}"

${JSON_INSTRUCTION}

Return this exact JSON structure:
{
  "agent": "EvaluatorAgent",
  "output": {
    "topic": "${topic}",
    "difficulty": "${difficulty}",
    "quizId": "quiz_${Date.now()}",
    "questions": [
      {
        "id": "q1",
        "question": "Question text",
        "type": "multiple_choice | short_answer | true_false",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctAnswer": "Option A",
        "explanation": "Why this answer is correct",
        "topic": "Sub-topic this question tests"
      }
    ],
    "totalQuestions": 5,
    "passingScore": 60
  },
  "confidence": 0.93
}

Generate exactly 5 questions. Vary question types. Make questions specific to "${topic}".
For hard difficulty, include code-based or scenario questions.
`;

/**
 * Evaluator Agent - Answer Scoring Prompt
 */
const evaluatorScorePrompt = (topic, questions, answers) => `
You are an expert educational evaluator for adaptive learning.
Evaluate the learner's answers for topic: "${topic}"

Questions and correct answers:
${JSON.stringify(questions, null, 2)}

Learner's submitted answers:
${JSON.stringify(answers, null, 2)}

${JSON_INSTRUCTION}

Return this exact JSON structure:
{
  "agent": "EvaluatorAgent",
  "output": {
    "topic": "${topic}",
    "score": 75,
    "totalQuestions": 5,
    "correctAnswers": 3,
    "weakAreas": ["specific concept they struggled with"],
    "strongAreas": ["specific concept they did well in"],
    "feedback": "Personalized feedback message",
    "questionResults": [
      {
        "questionId": "q1",
        "correct": true,
        "learnerAnswer": "their answer",
        "correctAnswer": "correct answer",
        "feedback": "Specific feedback for this question"
      }
    ],
    "recommendation": "What the learner should focus on next"
  },
  "confidence": 0.95
}

Score must be 0-100. Calculate as (correctAnswers / totalQuestions) * 100.
Be specific about weak areas — list actual concept names, not generic statements.
`;

/**
 * Revision Agent Prompt
 * Generates targeted revision tasks based on weak areas.
 */
const revisionPrompt = (weakAreas, currentTopic) => `
You are an expert revision and remediation specialist.
Design targeted revision tasks for a learner struggling with specific concepts.

Current topic: "${currentTopic}"
Weak areas identified: ${JSON.stringify(weakAreas)}

${JSON_INSTRUCTION}

Return this exact JSON structure:
{
  "agent": "RevisionAgent",
  "output": {
    "currentTopic": "${currentTopic}",
    "weakAreas": ${JSON.stringify(weakAreas)},
    "revisionTasks": [
      {
        "id": "rev_1",
        "title": "Revision task title",
        "targetConcept": "The specific weak area this addresses",
        "description": "What the learner needs to review and practice",
        "type": "review | practice | exercise",
        "estimatedMinutes": 20,
        "keyPoints": ["Key point 1", "Key point 2"],
        "practiceProblems": ["Problem 1", "Problem 2"]
      }
    ],
    "focusAreas": ["Most critical concepts to re-learn"],
    "estimatedRevisionTime": "45 minutes",
    "motivationalMessage": "Encouraging message for the learner"
  },
  "confidence": 0.91
}

Create 3-4 highly targeted revision tasks. Focus on fixing specific misunderstandings.
`;

/**
 * Orchestrator Agent Prompt
 * AI reasoning component (combined with rule-based logic in the agent).
 */
const orchestratorPrompt = (progressSnapshot) => `
You are the central orchestrator of an adaptive AI learning system.
Analyze this learner's current state and provide an intelligent decision with full reasoning.

Learner State:
${JSON.stringify(progressSnapshot, null, 2)}

${JSON_INSTRUCTION}

Based on this data, return a strategic decision in this exact JSON structure:
{
  "agent": "OrchestratorAgent",
  "output": {
    "analysis": "Deep analysis of the learner's current state and patterns",
    "decision": "REPEAT_TOPIC | ADVANCE_TOPIC | MORE_PRACTICE | REVISION_MODE | REDUCE_PACE | COMPLETE",
    "reason": "Detailed explanation of why this decision was made, referencing specific data points",
    "action": "Specific actionable instruction for what happens next",
    "nextTopic": "Next topic title if advancing, otherwise current topic",
    "suggestedDifficulty": "easy | medium | hard",
    "suggestedStatus": "learning | revising | completed",
    "adaptations": ["List of specific adaptations to make"],
    "encouragement": "Personalized motivational message for the learner",
    "estimatedTimeToImprove": "How long before learner should be re-evaluated"
  },
  "confidence": 0.94
}

Consider: score trends (not just latest), skip patterns, weak areas, topic progression.
Your reasoning must be specific and reference actual data from the learner state.
`;

module.exports = {
  plannerPrompt,
  resourcePrompt,
  taskPrompt,
  evaluatorQuizPrompt,
  evaluatorScorePrompt,
  revisionPrompt,
  orchestratorPrompt,
};
