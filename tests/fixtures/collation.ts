import { collationConfig as config } from '../../src/data/collation';
import { applyPuzzleAction, createPuzzleState, getContext, reducePuzzle } from '../../src/puzzles/collation-engine';
import type { CollationState, PuzzleContext, PuzzleDefinition, PuzzleState } from '../../src/puzzles/types';

export function answer(puzzle: PuzzleDefinition, context: PuzzleContext, option = puzzle.correctOptionId): PuzzleState {
  let state = createPuzzleState(puzzle.puzzleId);
  for (const keywordId of puzzle.contradiction.targetKeywordIds) state = reducePuzzle(puzzle, state, { type: 'TOGGLE_KEYWORD', keywordId }, context);
  for (const evidenceId of puzzle.correctEvidenceIds) state = reducePuzzle(puzzle, state, { type: 'TOGGLE_EVIDENCE', evidenceId }, context);
  return reducePuzzle(puzzle, state, { type: 'CHOOSE_OPTION', optionId: option }, context);
}
export function solveCurrent(state: CollationState): CollationState {
  const puzzle = config.puzzles.find(p => p.puzzleId === state.activePuzzleId)!;
  const filled = answer(puzzle, getContext(state));
  return applyPuzzleAction(config, { ...state, puzzles: { ...state.puzzles, [puzzle.puzzleId]: filled } }, { type: 'SUBMIT' });
}
