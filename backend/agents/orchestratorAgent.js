// agents/orchestratorAgent.js
// Central decision engine: combines rule-based logic + Gemini AI reasoning
const { generateContent } = require('../config/gemini');
const { orchestratorPrompt } = require('../utils/promptTemplates');

/**
 * Rule-based decision logic (deterministic, executes first)
 * This ensures consistent adaptive behavior even without AI
 */
const applyRuleBasedDecision = (progressSnapshot) => {
  const {
    score = 0,
    skippedDays = 0,
    weakAreas = [],
    completedTopics = [],
    steps = [],
    currentTopic = '',
    difficulty = 'easy',
    status = 'learning',
  } = progressSnapshot;

  let decision, reason, action, suggestedDifficulty, suggestedStatus, nextTopic;

  // Find the next topic in the learning path
  const currentStepIndex = steps.findIndex(
    (s) => s.title.toLowerCase() === currentTopic.toLowerCase()
  );
  const nextStep = steps[currentStepIndex + 1];
  nextTopic = nextStep ? nextStep.title : currentTopic;
  const isLastTopic = !nextStep;

  // RULE 1: Score < 50 → Repeat + Revision Mode + Easier difficulty
  if (score < 50) {
    decision = 'REPEAT_TOPIC';
    reason = `Score of ${score}% is below the 50% threshold. The learner has not demonstrated sufficient understanding of "${currentTopic}". Immediate revision and reinforcement is required before advancing.`;
    action = `Repeat "${currentTopic}" with easier materials. Trigger revision agent to address weak areas: ${weakAreas.join(', ') || 'general concepts'}.`;
    suggestedDifficulty = 'easy';
    suggestedStatus = 'revising';
    nextTopic = currentTopic;
  }
  // RULE 2: Score 50–80 → Keep topic + More practice
  else if (score >= 50 && score <= 80) {
    decision = 'MORE_PRACTICE';
    reason = `Score of ${score}% shows partial understanding of "${currentTopic}". The learner is progressing but needs more practice to reach mastery before advancing.`;
    action = `Continue with "${currentTopic}" at ${difficulty} difficulty. Assign additional practice tasks focusing on: ${weakAreas.join(', ') || 'strengthening understanding'}.`;
    suggestedDifficulty = difficulty; // Keep current difficulty
    suggestedStatus = 'learning';
    nextTopic = currentTopic;
  }
  // RULE 3: Score > 80 → Advance + Increase difficulty
  else if (score > 80) {
    if (isLastTopic) {
      decision = 'COMPLETE';
      reason = `Score of ${score}% demonstrates mastery of "${currentTopic}", which is the final topic in the learning path. The learner has completed the entire curriculum.`;
      action = 'Congratulate the learner. Generate a completion certificate. Suggest advanced projects.';
      suggestedDifficulty = 'hard';
      suggestedStatus = 'completed';
    } else {
      decision = 'ADVANCE_TOPIC';
      reason = `Score of ${score}% demonstrates strong mastery of "${currentTopic}". The learner is ready to advance to the next topic with increased challenge.`;
      action = `Move to "${nextTopic}". Increase difficulty from "${difficulty}" to ${difficulty === 'easy' ? 'medium' : 'hard'}. Mark "${currentTopic}" as completed.`;
      suggestedDifficulty = difficulty === 'easy' ? 'medium' : 'hard';
      suggestedStatus = 'learning';
    }
  }

  // RULE 4: Skipped days modifier (overrides certain decisions)
  if (skippedDays > 2 && decision !== 'COMPLETE') {
    const originalDecision = decision;
    decision = 'REDUCE_PACE';
    reason = `${reason} Additionally, ${skippedDays} skipped days indicate the learner may be struggling with schedule consistency. Reducing pace and adjusting timeline.`;
    action = `${action} Adjust timeline: add ${Math.ceil(skippedDays * 0.5)} extra days per topic. Set up daily reminders. Consider breaking sessions into shorter 20-minute chunks.`;
    suggestedDifficulty = 'easy'; // Always reduce to easy when pace is an issue
    suggestedStatus = originalDecision === 'REPEAT_TOPIC' ? 'revising' : 'learning';
  }

  return {
    decision,
    reason,
    action,
    nextTopic,
    suggestedDifficulty,
    suggestedStatus,
    ruleTriggered: true,
  };
};

/**
 * OrchestratorAgent: Central decision engine
 * Combines rule-based logic with Gemini AI reasoning
 * @param {object} progressSnapshot - Current learner state
 * @param {Array} learningSteps - Available steps in the learning path
 * @returns {object} Decision with reason, action, and next state
 */
const orchestratorAgent = async (progressSnapshot, learningSteps = []) => {
  const snapshot = { ...progressSnapshot, steps: learningSteps };

  // Step 1: Apply deterministic rules first (always runs)
  const ruleDecision = applyRuleBasedDecision(snapshot);

  let aiEnhancement = null;
  let finalOutput;

  // Step 2: Try to enhance with AI reasoning
  try {
    const prompt = orchestratorPrompt(snapshot);
    const aiResult = await generateContent(prompt);

    if (aiResult.output && aiResult.output.decision) {
      aiEnhancement = aiResult.output;

      // Merge: rule-based logic takes precedence for decision + next state
      // AI enhances with deeper analysis, encouragement, and detailed reason
      finalOutput = {
        agent: 'OrchestratorAgent',
        output: {
          decision: ruleDecision.decision,           // Rules decide
          reason: aiEnhancement.reason || ruleDecision.reason,  // AI enriches reason
          action: ruleDecision.action,               // Rules decide action
          nextTopic: ruleDecision.nextTopic,
          suggestedDifficulty: ruleDecision.suggestedDifficulty,
          suggestedStatus: ruleDecision.suggestedStatus,
          analysis: aiEnhancement.analysis || 'Rule-based analysis applied',
          adaptations: aiEnhancement.adaptations || [],
          encouragement: aiEnhancement.encouragement || getDefaultEncouragement(ruleDecision.decision),
          estimatedTimeToImprove: aiEnhancement.estimatedTimeToImprove || '1-2 days',
          decisionSource: 'hybrid',  // Rule + AI
        },
        confidence: aiResult.confidence || 0.9,
      };
    } else {
      throw new Error('Invalid AI orchestrator output');
    }
  } catch (err) {
    if (err.message !== 'GEMINI_NOT_INITIALIZED') {
      console.error(`❌ OrchestratorAgent AI error: ${err.message}. Using rule-based decision.`);
    } else {
      console.log('🔄 OrchestratorAgent: Using rule-based decision (Gemini not configured)');
    }

    // Fallback: Use pure rule-based decision
    finalOutput = {
      agent: 'OrchestratorAgent',
      output: {
        decision: ruleDecision.decision,
        reason: ruleDecision.reason,
        action: ruleDecision.action,
        nextTopic: ruleDecision.nextTopic,
        suggestedDifficulty: ruleDecision.suggestedDifficulty,
        suggestedStatus: ruleDecision.suggestedStatus,
        analysis: `Rule-based analysis: Score=${progressSnapshot.score || 0}%, SkippedDays=${progressSnapshot.skippedDays || 0}, WeakAreas=${(progressSnapshot.weakAreas || []).length}`,
        adaptations: buildAdaptations(ruleDecision.decision, progressSnapshot),
        encouragement: getDefaultEncouragement(ruleDecision.decision),
        estimatedTimeToImprove: estimateTimeToImprove(ruleDecision.decision),
        decisionSource: 'rule_based',
      },
      confidence: 0.95,  // High confidence for deterministic rules
    };
  }

  return finalOutput;
};

// Helper: Build adaptation list based on decision
const buildAdaptations = (decision, progress) => {
  const adaptations = [];

  if (decision === 'REPEAT_TOPIC' || decision === 'REVISION_MODE') {
    adaptations.push('Switch to easier learning materials');
    adaptations.push('Assign targeted revision exercises for weak areas');
    adaptations.push('Reduce daily session duration to 30 minutes');
  } else if (decision === 'MORE_PRACTICE') {
    adaptations.push('Assign additional practice problems');
    adaptations.push('Maintain current difficulty level');
    adaptations.push('Include exercises targeting weak areas');
  } else if (decision === 'ADVANCE_TOPIC') {
    adaptations.push('Move to next topic in the learning path');
    adaptations.push('Increase difficulty level');
    adaptations.push('Mark current topic as mastered');
  } else if (decision === 'REDUCE_PACE') {
    adaptations.push('Reduce daily targets');
    adaptations.push('Add buffer days to timeline');
    adaptations.push('Send daily progress reminders');
  }

  return adaptations;
};

// Helper: Motivational messages per decision type
const getDefaultEncouragement = (decision) => {
  const messages = {
    REPEAT_TOPIC: "Don't give up! Difficult concepts take time to master. This extra practice will make you stronger. 💪",
    MORE_PRACTICE: "Great progress! A little more practice and you'll have this topic mastered. Keep pushing! 🚀",
    ADVANCE_TOPIC: "Outstanding work! You've mastered this topic and you're ready for the next challenge! 🌟",
    REDUCE_PACE: "It's okay to take it at your own pace. Consistent small steps lead to mastery. 🎯",
    REVISION_MODE: "Revision is a sign of a smart learner. Let's strengthen those weak spots! 📚",
    COMPLETE: "Incredible achievement! You've completed the entire learning path. You're a master! 🏆",
  };
  return messages[decision] || "Keep learning — every day of effort counts! 💡";
};

// Helper: Time estimates per decision
const estimateTimeToImprove = (decision) => {
  const estimates = {
    REPEAT_TOPIC: '1-2 days of focused revision',
    MORE_PRACTICE: '1 day of additional practice',
    ADVANCE_TOPIC: 'Ready now — start next topic today',
    REDUCE_PACE: '3-5 days with reduced pace',
    COMPLETE: 'N/A — curriculum complete',
  };
  return estimates[decision] || '1-2 days';
};

module.exports = { orchestratorAgent };
