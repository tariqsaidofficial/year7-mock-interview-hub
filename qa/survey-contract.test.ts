import { describe, expect, it } from 'vitest';
import { SURVEY_DEFINITION, type SurveyDefinition } from '../src/app/survey/survey.contract';
import { validateSurveySubmission } from '../server/survey-contract';

const definition: SurveyDefinition = { version: 1, questions: [
  { id: 'q1', prompt: '', optional: true, type: 'single-choice', choices: ['a', 'b'] },
  { id: 'q2', prompt: '', optional: true, type: 'multiple-choice', choices: ['a', 'b'] },
] };
const base = { interviewRecordId: '550e8400-e29b-41d4-a716-446655440000', surveyVersion: 1 };

describe('inactive survey submission contract', () => {
  it('rejects the unconfigured definition', () => {
    expect(() => validateSurveySubmission({ ...base, answers: [] }, SURVEY_DEFINITION)).toThrow('not configured');
  });
  it('accepts every answer empty', () => {
    expect(validateSurveySubmission({ ...base, answers: [{ questionId: 'q1', value: null }, { questionId: 'q2', value: null }] }, definition).answers).toHaveLength(2);
  });
  it('rejects unknown choices, duplicates, altered IDs and versions', () => {
    const answers = [{ questionId: 'q1', value: 'a' }, { questionId: 'q2', value: ['a'] }];
    expect(() => validateSurveySubmission({ ...base, answers: [{ questionId: 'q1', value: 'c' }, answers[1]] }, definition)).toThrow();
    expect(() => validateSurveySubmission({ ...base, answers: [answers[0], { questionId: 'q2', value: ['a', 'a'] }] }, definition)).toThrow();
    expect(() => validateSurveySubmission({ ...base, answers: [{ questionId: 'other', value: 'a' }, answers[1]] }, definition)).toThrow();
    expect(() => validateSurveySubmission({ ...base, surveyVersion: 2, answers }, definition)).toThrow();
  });
});
