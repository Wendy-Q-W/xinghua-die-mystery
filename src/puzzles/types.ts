export interface TextFragment {
  readonly text: string;
  readonly keywordId: string | null;
}
export interface DocumentVersion {
  readonly id: string;
  readonly title: string;
  readonly label: string;
  readonly fragments: readonly TextFragment[];
}
export interface EvidenceDefinition {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly source: 'document' | 'external';
}
export type FeedbackCode = 'none' | 'incomplete' | 'limit' | 'sameDocument' | 'wrongPair'
  | 'missingEvidence' | 'wrongEvidence' | 'wrongConclusion' | 'invalid' | 'locked' | 'success';
export interface PuzzleDefinition {
  readonly puzzleId: string;
  readonly order: number;
  readonly difficulty: string;
  readonly title: string;
  readonly prompt: string;
  readonly adaptationNotice: string;
  readonly documents: readonly DocumentVersion[];
  readonly contradiction: { readonly targetKeywordIds: readonly [string, string] };
  readonly requiredEvidenceCount: number;
  readonly correctEvidenceIds: readonly string[];
  readonly correctOptionId: string;
  readonly options: readonly { readonly id: string; readonly text: string }[];
  readonly providedEvidenceIds: readonly string[];
  readonly rewardEvidenceIds: readonly string[];
  readonly prerequisites: { readonly puzzleIds: readonly string[]; readonly evidenceIds: readonly string[] };
  readonly hints: readonly string[];
  readonly feedback: Readonly<Record<Exclude<FeedbackCode, 'none'>, string>>;
}
export interface CollationConfig {
  readonly schemaVersion: '1.0.0';
  readonly contentVersion: string;
  readonly gameTitle: string;
  readonly evidences: readonly EvidenceDefinition[];
  readonly puzzles: readonly PuzzleDefinition[];
}
export interface PuzzleState {
  readonly puzzleId: string;
  readonly status: 'editing' | 'solved';
  readonly selectedKeywordIds: readonly string[];
  readonly selectedEvidenceIds: readonly string[];
  readonly selectedOptionId: string | null;
  readonly wrongAttempts: number;
  readonly hintLevel: number;
  readonly feedbackCode: FeedbackCode;
}
export interface CollationState {
  readonly activePuzzleId: string;
  readonly puzzles: Readonly<Record<string, PuzzleState>>;
  readonly evidenceIds: readonly string[];
}
export type PuzzleAction =
  | { readonly type: 'TOGGLE_KEYWORD'; readonly keywordId: string }
  | { readonly type: 'TOGGLE_EVIDENCE'; readonly evidenceId: string }
  | { readonly type: 'CHOOSE_OPTION'; readonly optionId: string }
  | { readonly type: 'SUBMIT' }
  | { readonly type: 'RESET' }
  | { readonly type: 'HINT' };
export interface PuzzleContext {
  readonly evidenceIds: readonly string[];
  readonly completedPuzzleIds: readonly string[];
}
