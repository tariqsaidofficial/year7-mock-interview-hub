import type { SurveyAnswer, SurveyDefinition } from './survey.contract';

/** Local modal state. The host keeps this instance while the dialog is closed. */
export class SurveyDraft {
  index = 0;
  submitting = false;
  submitted = false;
  error = false;
  readonly answers: SurveyAnswer[];

  constructor(readonly definition: SurveyDefinition) {
    this.answers = definition.questions.map((question) => ({ questionId: question.id, value: null }));
  }

  back() { this.index = Math.max(0, this.index - 1); }
  next() { this.index = Math.min(this.definition.questions.length - 1, this.index + 1); }
  select(choice: string, checked: boolean) {
    const question = this.definition.questions[this.index];
    if (!question || !question.choices.includes(choice)) return;
    const previous = this.answers[this.index];
    const value = question.type === 'single-choice'
      ? (checked ? choice : null)
      : checked
        ? [...new Set([...(Array.isArray(previous.value) ? previous.value : []), choice])]
        : (Array.isArray(previous.value) ? previous.value.filter((item) => item !== choice) : []);
    this.answers[this.index] = { questionId: question.id, value };
    this.error = false;
  }

  beginSubmission() {
    if (this.submitting || this.submitted || !this.definition.questions.length) return false;
    this.submitting = true; this.error = false;
    return true;
  }
  submissionFailed() { this.submitting = false; this.error = true; }
  submissionSucceeded() { this.submitting = false; this.submitted = true; this.error = false; }
}
