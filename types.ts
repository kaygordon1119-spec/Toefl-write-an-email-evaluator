
export interface CriterionScores {
  taskFulfillment: number;
  organization: number;
  languageUse: number;
  grammarMechanics: number;
}

export interface RubricComments {
  taskFulfillment: string;
  organization: string;
  languageUse: string;
  grammarMechanics: string;
}

export interface EvaluationResult {
  finalScore: number;
  criterionScores: CriterionScores;
  comments: RubricComments;
  strengths: string[];
  improvements: string[];
  descriptor: string;
}

export interface SubmissionHistory {
  id: string;
  timestamp: string;
  prompt: string;
  response: string;
  wordCount: number;
  evaluation: EvaluationResult;
}

export interface RubricData {
  content: string;
  lastUpdated: string;
}
