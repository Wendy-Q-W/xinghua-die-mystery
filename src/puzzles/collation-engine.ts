import type { CollationConfig, CollationState, FeedbackCode, PuzzleAction, PuzzleContext, PuzzleDefinition, PuzzleState } from './types';

export const MAX_WRONG_ATTEMPTS = 1_000_000;

export function freezePuzzle(state: PuzzleState): PuzzleState {
  return Object.freeze({ ...state,
    selectedKeywordIds: Object.freeze([...state.selectedKeywordIds]),
    selectedEvidenceIds: Object.freeze([...state.selectedEvidenceIds]),
  });
}
export function createPuzzleState(puzzleId: string): PuzzleState {
  return freezePuzzle({ puzzleId, status: 'editing', selectedKeywordIds: [], selectedEvidenceIds: [],
    selectedOptionId: null, wrongAttempts: 0, hintLevel: 0, feedbackCode: 'none' });
}
export function freezeCollation(state: CollationState): CollationState {
  return Object.freeze({ ...state, puzzles: Object.freeze({ ...state.puzzles }), evidenceIds: Object.freeze([...state.evidenceIds]) });
}
export function createCollationState(config: CollationConfig, externalEvidenceIds: readonly string[] = []): CollationState {
  const first = config.puzzles[0];
  if (!first) throw new Error('校勘配置没有谜题');
  if (externalEvidenceIds.some(id => !config.evidences.some(e => e.id === id && e.source === 'external'))) {
    throw new Error('无效的外部证据');
  }
  return freezeCollation({ activePuzzleId: first.puzzleId,
    puzzles: Object.fromEntries(config.puzzles.map(p => [p.puzzleId, createPuzzleState(p.puzzleId)])),
    evidenceIds: [...new Set(externalEvidenceIds)],
  });
}
export function getContext(state: CollationState): PuzzleContext {
  return { evidenceIds: state.evidenceIds,
    completedPuzzleIds: Object.values(state.puzzles).filter(p => p.status === 'solved').map(p => p.puzzleId) };
}
export function getPuzzleGate(puzzle: PuzzleDefinition, context: PuzzleContext) {
  const missingPuzzleIds = puzzle.prerequisites.puzzleIds.filter(id => !context.completedPuzzleIds.includes(id));
  const missingEvidenceIds = puzzle.prerequisites.evidenceIds.filter(id => !context.evidenceIds.includes(id));
  return { unlocked: missingPuzzleIds.length === 0 && missingEvidenceIds.length === 0, missingPuzzleIds, missingEvidenceIds };
}
export function getAvailableEvidenceIds(puzzle: PuzzleDefinition, context: PuzzleContext): readonly string[] {
  return [...new Set([...context.evidenceIds, ...puzzle.providedEvidenceIds])];
}
export function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && new Set(left).size === left.length && left.every(id => right.includes(id));
}

export function reducePuzzle(puzzle: PuzzleDefinition, state: PuzzleState, action: PuzzleAction, context: PuzzleContext): PuzzleState {
  if (state.puzzleId !== puzzle.puzzleId) return state;
  if (state.status === 'solved') return state;
  const feedback = (feedbackCode: FeedbackCode, wrong = false) => freezePuzzle({ ...state, feedbackCode,
    wrongAttempts: Math.min(MAX_WRONG_ATTEMPTS, state.wrongAttempts + (wrong ? 1 : 0)),
    hintLevel: wrong && state.wrongAttempts >= 2 ? Math.max(1, state.hintLevel) : state.hintLevel,
  });
  if (!getPuzzleGate(puzzle, context).unlocked) return feedback('locked');
  const keywordDocument = new Map(puzzle.documents.flatMap(d => d.fragments.filter(f => f.keywordId !== null).map(f => [f.keywordId, d.id])));
  const available = getAvailableEvidenceIds(puzzle, context);
  switch (action.type) {
    case 'RESET': return createPuzzleState(puzzle.puzzleId);
    case 'HINT': return state.hintLevel >= puzzle.hints.length ? state : freezePuzzle({ ...state, hintLevel: state.hintLevel + 1 });
    case 'TOGGLE_KEYWORD': {
      if (!keywordDocument.has(action.keywordId)) return feedback('invalid');
      const selected = state.selectedKeywordIds.includes(action.keywordId);
      if (!selected && state.selectedKeywordIds.length >= 2) return feedback('limit');
      return freezePuzzle({ ...state, feedbackCode: 'none', selectedKeywordIds: selected
        ? state.selectedKeywordIds.filter(id => id !== action.keywordId) : [...state.selectedKeywordIds, action.keywordId] });
    }
    case 'TOGGLE_EVIDENCE': {
      if (!available.includes(action.evidenceId)) return feedback('missingEvidence');
      return freezePuzzle({ ...state, feedbackCode: 'none', selectedEvidenceIds: state.selectedEvidenceIds.includes(action.evidenceId)
        ? state.selectedEvidenceIds.filter(id => id !== action.evidenceId) : [...state.selectedEvidenceIds, action.evidenceId] });
    }
    case 'CHOOSE_OPTION': {
      if (!puzzle.options.some(o => o.id === action.optionId)) return feedback('invalid');
      return state.selectedOptionId === action.optionId ? state : freezePuzzle({ ...state, feedbackCode: 'none', selectedOptionId: action.optionId });
    }
    case 'SUBMIT': {
      if (state.selectedKeywordIds.length !== 2 || !state.selectedOptionId) return feedback('incomplete');
      if (state.selectedKeywordIds.some(id => !keywordDocument.has(id)) || !puzzle.options.some(o => o.id === state.selectedOptionId)) return feedback('invalid');
      if (keywordDocument.get(state.selectedKeywordIds[0] ?? '') === keywordDocument.get(state.selectedKeywordIds[1] ?? '')) return feedback('sameDocument', true);
      if (state.selectedEvidenceIds.length < puzzle.requiredEvidenceCount || state.selectedEvidenceIds.some(id => !available.includes(id))) return feedback('missingEvidence');
      if (!sameIds(state.selectedKeywordIds, puzzle.contradiction.targetKeywordIds)) return feedback('wrongPair', true);
      if (!sameIds(state.selectedEvidenceIds, puzzle.correctEvidenceIds)) return feedback('wrongEvidence', true);
      if (state.selectedOptionId !== puzzle.correctOptionId) return feedback('wrongConclusion', true);
      return freezePuzzle({ ...state, status: 'solved', feedbackCode: 'success' });
    }
  }
}

export function applyPuzzleAction(config: CollationConfig, state: CollationState, action: PuzzleAction): CollationState {
  const puzzle = config.puzzles.find(p => p.puzzleId === state.activePuzzleId);
  const current = state.puzzles[state.activePuzzleId];
  if (!puzzle || !current) return state;
  const next = reducePuzzle(puzzle, current, action, getContext(state));
  if (next === current) return state;
  const rewards = next.status === 'solved' ? puzzle.rewardEvidenceIds : [];
  return freezeCollation({ ...state, puzzles: { ...state.puzzles, [puzzle.puzzleId]: next },
    evidenceIds: [...new Set([...state.evidenceIds, ...rewards])] });
}
export function selectPuzzle(config: CollationConfig, state: CollationState, puzzleId: string): CollationState {
  const puzzle = config.puzzles.find(p => p.puzzleId === puzzleId);
  if (!puzzle || state.activePuzzleId === puzzleId || !getPuzzleGate(puzzle, getContext(state)).unlocked) return state;
  return freezeCollation({ ...state, activePuzzleId: puzzleId });
}
export function hasCollationProgress(state: CollationState): boolean {
  return state.evidenceIds.length > 0 || Object.values(state.puzzles).some(p => p.selectedKeywordIds.length > 0
    || p.selectedEvidenceIds.length > 0 || p.selectedOptionId !== null || p.wrongAttempts > 0 || p.hintLevel > 0 || p.status === 'solved');
}
