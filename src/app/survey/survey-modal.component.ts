import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { SURVEY_ENABLED, type SurveyDefinition, type SurveySubmission } from './survey.contract';
import { SurveyDraft } from './survey-draft';

/** Standalone foundation. It is intentionally absent from the live app tree. */
@Component({
  selector: 'app-survey-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './survey-modal.component.html',
  styleUrl: './survey-modal.component.css',
})
export class SurveyModalComponent {
  readonly definition = input.required<SurveyDefinition>();
  readonly interviewRecordId = input.required<string>();
  readonly submitRequested = output<SurveySubmission>();
  readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  readonly draft = signal<SurveyDraft | null>(null);
  readonly revision = signal(0);

  open() {
    if (!SURVEY_ENABLED || !this.definition().questions.length) return;
    if (!this.draft() || this.draft()?.definition.version !== this.definition().version) this.draft.set(new SurveyDraft(this.definition()));
    this.dialog()?.nativeElement.showModal();
  }
  close() { this.dialog()?.nativeElement.close(); }
  back() { this.draft()?.back(); this.revision.update((n) => n + 1); }
  next() { this.draft()?.next(); this.revision.update((n) => n + 1); }
  select(choice: string, checked: boolean) { this.draft()?.select(choice, checked); this.revision.update((n) => n + 1); }
  selected(choice: string) {
    this.revision();
    const value = this.draft()?.answers[this.draft()!.index]?.value;
    return value === choice || (Array.isArray(value) && value.includes(choice));
  }
  submit() {
    const draft = this.draft();
    if (!draft?.beginSubmission()) return;
    this.revision.update((n) => n + 1);
    this.submitRequested.emit({ interviewRecordId: this.interviewRecordId(), surveyVersion: draft.definition.version, answers: draft.answers.map((answer) => ({ ...answer, value: Array.isArray(answer.value) ? [...answer.value] : answer.value })) });
  }
  submissionFailed() { this.draft()?.submissionFailed(); this.revision.update((n) => n + 1); }
  submissionSucceeded() { this.draft()?.submissionSucceeded(); this.revision.update((n) => n + 1); }
}
