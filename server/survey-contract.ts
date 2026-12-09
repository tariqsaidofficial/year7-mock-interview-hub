import { z } from 'zod';
import type { SurveyDefinition } from '../src/app/survey/survey.contract';

/** Contract only: no route, database write, or external service uses this module. */
export const surveySubmissionSchema = z.strictObject({
  interviewRecordId: z.string().uuid(),
  surveyVersion: z.number().int().positive(),
  answers: z.array(z.strictObject({
    questionId: z.string().min(1).max(80),
    value: z.union([z.string().max(500), z.array(z.string().max(500)).max(30), z.null()]),
  })).max(100),
});

export function validateSurveySubmission(raw: unknown, definition: SurveyDefinition) {
  if (definition.version <= 0 || definition.questions.length === 0) throw new Error('Survey is not configured');
  const submission = surveySubmissionSchema.parse(raw);
  if (submission.surveyVersion !== definition.version) throw new Error('Unknown survey version');
  if (submission.answers.length !== definition.questions.length) throw new Error('Survey answers do not match the definition');
  for (let index = 0; index < definition.questions.length; index++) {
    const question = definition.questions[index];
    const answer = submission.answers[index];
    if (answer.questionId !== question.id) throw new Error('Unknown or unordered survey question');
    if (question.type === 'single-choice') {
      if (answer.value !== null && (typeof answer.value !== 'string' || !question.choices.includes(answer.value))) throw new Error('Invalid single choice');
    } else if (answer.value !== null && (!Array.isArray(answer.value) || new Set(answer.value).size !== answer.value.length || answer.value.some((choice) => !question.choices.includes(choice)))) {
      throw new Error('Invalid multiple choice');
    }
  }
  return submission;
}
