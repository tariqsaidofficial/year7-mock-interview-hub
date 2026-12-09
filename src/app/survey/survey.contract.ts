/** Inactive until the school approves the exact questions and options. */
export const SURVEY_ENABLED = false;

export type SurveyQuestion = Readonly<{
  id: string;
  prompt: string;
  optional: true;
  type: 'single-choice' | 'multiple-choice';
  choices: readonly string[];
}>;

export type SurveyDefinition = Readonly<{
  version: number;
  questions: readonly SurveyQuestion[];
}>;

export type SurveyAnswer = Readonly<{
  questionId: string;
  value: string | readonly string[] | null;
}>;

export type SurveySubmission = Readonly<{
  interviewRecordId: string;
  surveyVersion: number;
  answers: readonly SurveyAnswer[];
}>;

export const SURVEY_DEFINITION: SurveyDefinition = Object.freeze({ version: 0, questions: Object.freeze([]) });
