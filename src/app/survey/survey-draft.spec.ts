import { describe, expect, it } from 'vitest';
import { SurveyDraft } from './survey-draft';
import type { SurveyDefinition } from './survey.contract';

const definition: SurveyDefinition = { version: 1, questions: [
  { id: 'q1', prompt: '', optional: true, type: 'single-choice', choices: ['a', 'b'] },
  { id: 'q2', prompt: '', optional: true, type: 'multiple-choice', choices: ['a', 'b'] },
] };

describe('survey modal draft', () => {
  it('moves through blank optional questions and preserves choices through navigation', () => {
    const draft = new SurveyDraft(definition);
    draft.next(); expect(draft.index).toBe(1);
    draft.select('a', true); draft.back(); draft.select('b', true); draft.next();
    expect(draft.answers).toEqual([{ questionId: 'q1', value: 'b' }, { questionId: 'q2', value: ['a'] }]);
  });
  it('blocks duplicate submission and retains answers for retry', () => {
    const draft = new SurveyDraft(definition);
    draft.select('a', true);
    expect(draft.beginSubmission()).toBe(true);
    expect(draft.beginSubmission()).toBe(false);
    draft.submissionFailed();
    expect(draft.error).toBe(true);
    expect(draft.answers[0].value).toBe('a');
    expect(draft.beginSubmission()).toBe(true);
    draft.submissionSucceeded();
    expect(draft.beginSubmission()).toBe(false);
  });
  it('locks navigation and answers only while submitting and after a successful response', () => {
    const draft = new SurveyDraft(definition);
    draft.select('a', true); draft.next(); draft.select('b', true);
    expect(draft.beginSubmission()).toBe(true);
    draft.back(); draft.select('a', true);
    expect(draft.index).toBe(1);
    expect(draft.answers).toEqual([{ questionId: 'q1', value: 'a' }, { questionId: 'q2', value: ['b'] }]);
    draft.submissionFailed();
    draft.back(); draft.select('b', true); draft.next();
    expect(draft.answers[0].value).toBe('b');
    expect(draft.beginSubmission()).toBe(true);
    draft.submissionSucceeded();
    draft.back(); draft.select('a', true); draft.submissionFailed();
    expect(draft.index).toBe(1);
    expect(draft.answers[1].value).toEqual(['b']);
    expect(draft.submitted).toBe(true);
    expect(draft.error).toBe(false);
  });
});
