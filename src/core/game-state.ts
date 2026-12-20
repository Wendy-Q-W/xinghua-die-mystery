import { createStoryState, atStory, inferStory, canFinish, validateStory } from '../dialogue/story-state';
import type { StoryState } from '../dialogue/story-state';
import { storyNode } from '../data/story';
import { createMirrorState, reduceMirror, MIRROR_REWARDS } from '../puzzles/mirror-puzzle';
import type { MirrorState, MirrorAction } from '../puzzles/mirror-puzzle';
import { advanceMelody, readMelodyStep, type RainNote } from '../puzzles/rain-melody';
import { freezeCollation, hasCollationProgress } from '../puzzles/collation-engine';
import { collationConfig } from '../data/collation';
import { applyPuzzleAction, createCollationState, selectPuzzle } from '../puzzles/collation-engine';
import type { CollationConfig, CollationState, PuzzleAction } from '../puzzles/types';

export type SceneId = 'SCN_COVER' | 'SCN_INTRO' | 'STAGE_1' | 'STAGE_2' | 'SCN_ENDING';
export type SceneState =
  | Readonly<{ sceneId: 'SCN_COVER'; currentNodeId: null; status: 'ready'; canUndoRestart?: true }>
  | Readonly<{ sceneId: 'SCN_INTRO'; currentNodeId: 'NODE_001'; status: 'playing' }>
  | Readonly<{ sceneId: 'STAGE_1'; currentNodeId: 'PUZZLE_1'; status: 'playing' }>
  | Readonly<{ sceneId: 'STAGE_2'; currentNodeId: 'PUZZLE_2A'; status: 'playing' }>
  | Readonly<{sceneId:'SCN_ENDING';currentNodeId:'PUZZLE_3B';status:'playing'}>;
export type GameState = SceneState & Readonly<{ collation: CollationState; mirror: MirrorState; story:StoryState }>;
export type GameAction = 'START_GAME' | 'RETURN_TO_COVER' | 'OPEN_COLLATION' | 'RESUME_COLLATION' | 'OPEN_MIRROR' | 'RETURN_COLLATION' | 'STORY_NEXT' | 'RESTART'
  | 'REVISIT_VERDICT' | 'UNDO_RESTART'
  | { readonly type:'STORY_CHOICE';readonly choiceId:string }
  | { readonly type: 'PLAY_NOTE'; readonly note: RainNote }
  | { readonly type: 'MIRROR'; readonly action: MirrorAction }
  | { readonly type: 'PUZZLE'; readonly action: PuzzleAction }
  | { readonly type: 'SELECT_PUZZLE'; readonly puzzleId: string };
export type StateListener = (state: GameState) => void;
export interface GameStore {
  getState(): GameState;
  dispatch(action: GameAction): boolean;
  subscribe(listener: StateListener): () => void;
}
export function createInitialState(collation: CollationState = createCollationState(collationConfig)): GameState {
  return Object.freeze({ sceneId: 'SCN_COVER', currentNodeId: null, status: 'ready', collation, mirror: createMirrorState(), story:createStoryState() });
}
export function createGameStore(options: { now?: () => number; inputLockMs?: number; config?: CollationConfig; initialStory?:StoryState; initialMirror?: MirrorState; initialCollation?: CollationState } = {}): GameStore {
  const config = options.config ?? collationConfig;
  const now = options.now ?? (() => performance.now());
  const inputLockMs = options.inputLockMs ?? 250;
  const listeners = new Set<StateListener>();
  let state = createInitialState(options.initialCollation ?? createCollationState(config));
  const mirror = options.initialMirror ?? state.mirror;
  const story = options.initialStory
    ? Object.freeze({ ...options.initialStory, melodyStep: readMelodyStep(options.initialStory.melodyStep) })
    : inferStory(state.collation, mirror);
  state = Object.freeze({ ...state, mirror, story });
  let lastTransition = -Infinity;
  let lastSubmission = -Infinity;
  let lastSubmissionKey = '';
  // Only a finished game may be recalled, until the player starts a new run or leaves the page.
  let recentEnding: GameState | null = null;
  const notify = () => { for (const listener of [...listeners]) listener(state); };
  return {
    getState: () => state,
    dispatch(action) {
      if (action === 'RESTART') {
        recentEnding = state.sceneId === 'SCN_ENDING' && state.story.nodeId === 'END' ? state : null;
        state = createInitialState(createCollationState(config));
        if (recentEnding && state.sceneId === 'SCN_COVER') state = Object.freeze({...state, canUndoRestart:true});
        lastTransition = lastSubmission = -Infinity;
        lastSubmissionKey = '';
        notify();
        return true;
      }
      if (action === 'UNDO_RESTART') {
        if (!recentEnding || state.sceneId !== 'SCN_COVER') return false;
        state = recentEnding;
        recentEnding = null;
        notify();
        return true;
      }
      if (action === 'REVISIT_VERDICT') {
        if (state.sceneId !== 'SCN_ENDING' || state.story.nodeId !== 'END' || !canFinish(state.collation,state.mirror)) return false;
        state = Object.freeze({...state, story:atStory(state.story,'PUZZLE_3B')});
        notify();
        return true;
      }
      if(action==='STORY_NEXT'||(typeof action==='object'&&action.type==='STORY_CHOICE')){
        if(state.sceneId==='SCN_COVER')return false;
        const node=storyNode(state.story.nodeId);
        const choice=typeof action==='object'?node.choices?.find(c=>c.id===action.choiceId):null;
        const next=typeof action==='object'?choice?.next:node.next;
        if(!next)return false;
        if(node.id==='PUZZLE_3B'&&!canFinish(state.collation,state.mirror))return false;
        let story=atStory(state.story,next);
        if (next === 'PUZZLE_1') story = Object.freeze({...story,inPrelude:true});
        if(node.id==='ACT_001'&&choice)story=Object.freeze({...story,introChoice:choice.id as 'ASK_SONG'|'ASK_MARK'});
        try{story=validateStory(story,state.collation,state.mirror);}catch{return false;}
        if(next==='PUZZLE_3A'&&canFinish(state.collation,state.mirror))story=atStory(story,'NODE_302');
        const ending=['NODE_302','PUZZLE_3B','NODE_303_LOOP','NODE_304_TRUE','ENDING_CREDITS','END'].includes(story.nodeId);
        state=ending?Object.freeze({...state,sceneId:'SCN_ENDING',currentNodeId:'PUZZLE_3B',status:'playing',story}):Object.freeze({...state,story});notify();return true;
      }
      if (typeof action === 'object') {
        if (action.type === 'PLAY_NOTE') {
          if (state.sceneId !== 'SCN_INTRO' || state.story.nodeId !== 'PUZZLE_1') return false;
          const step = state.story.melodyStep ?? 0;
          const melodyStep = advanceMelody(step, action.note);
          if (melodyStep === step) return false;
          state = Object.freeze({ ...state, story: Object.freeze({ ...state.story, melodyStep }) });
          notify();
          return true;
        }
        if (action.type === 'MIRROR') {
          if (state.sceneId !== 'STAGE_2' || (action.action.type==='HIT'&&state.story.nodeId!=='PUZZLE_2B')) return false;
          const mirror = reduceMirror(state.mirror, action.action);
          if (mirror === state.mirror) return false;
          const collation = mirror.phase === 'STATE_SOLVED' ? freezeCollation({ ...state.collation, evidenceIds: [...new Set([...state.collation.evidenceIds, ...MIRROR_REWARDS])] }) : state.collation;
          const story=mirror.phase==='STATE_SOLVED'&&state.mirror.phase!=='STATE_SOLVED'?atStory(state.story,'NODE_203'):mirror.phase==='STATE_SCANNING'&&state.mirror.phase==='STATE_SNAPPING'?atStory(state.story,'NODE_202'):action.action.type==='RESET'?atStory(state.story,'PUZZLE_2A'):state.story;
          state = Object.freeze({ ...state, mirror, collation,story }); notify(); return true;
        }
        if (state.sceneId !== 'STAGE_1' || !['PUZZLE_1','PUZZLE_3A'].includes(state.story.nodeId)) return false;
        const time = now();
        const submission = action.type === 'PUZZLE' && action.action.type === 'SUBMIT';
        const submissionKey = submission ? JSON.stringify([state.collation.activePuzzleId, state.collation.puzzles[state.collation.activePuzzleId]]) : '';
        if (submission && submissionKey === lastSubmissionKey && time - lastSubmission < inputLockMs) return false;
        const collation = action.type === 'SELECT_PUZZLE'
          ? selectPuzzle(config, state.collation, action.puzzleId)
          : applyPuzzleAction(config, state.collation, action.action);
        if (collation === state.collation) return false;
        let story=state.story;
        if(config.puzzles.every(p=>collation.puzzles[p.puzzleId]?.status==='solved')&&canFinish(collation,state.mirror))story=atStory(story,'NODE_302');
        else if(config.puzzles.slice(0,2).every(p=>collation.puzzles[p.puzzleId]?.status==='solved')&&state.story.nodeId==='PUZZLE_1')story=atStory(story,'NODE_102');
        state = story.nodeId==='NODE_302'?Object.freeze({...state,collation,story,sceneId:'SCN_ENDING',currentNodeId:'PUZZLE_3B'}):Object.freeze({...state,collation,story});
        if (submission) {
          lastSubmission = time;
          lastSubmissionKey = JSON.stringify([collation.activePuzzleId, collation.puzzles[collation.activePuzzleId]]);
        }
        notify();
        return true;
      }
      let scene: SceneState | null = null;
      if (action === 'RETURN_TO_COVER' && state.sceneId !== 'SCN_COVER') scene = { sceneId: 'SCN_COVER', currentNodeId: null, status: 'ready' };
      if (action === 'OPEN_COLLATION' && state.sceneId === 'SCN_INTRO' && state.story.nodeId==='PUZZLE_1') scene = { sceneId: 'STAGE_1', currentNodeId: 'PUZZLE_1', status: 'playing' };
      if (action === 'OPEN_MIRROR' && state.sceneId === 'STAGE_1' && ['PUZZLE_2A','PUZZLE_2B','PUZZLE_3A'].includes(state.story.nodeId) && config.puzzles.slice(0, 2).every(p => state.collation.puzzles[p.puzzleId]?.status === 'solved')) scene = { sceneId: 'STAGE_2', currentNodeId: 'PUZZLE_2A', status: 'playing' };
      if (action === 'RETURN_COLLATION' && state.sceneId === 'STAGE_2' && (state.mirror.phase!=='STATE_SOLVED'||state.story.nodeId==='PUZZLE_3A')) scene = { sceneId: 'STAGE_1', currentNodeId: 'PUZZLE_1', status: 'playing' };
      if((action==='START_GAME'||action==='RESUME_COLLATION')&&state.sceneId==='SCN_COVER'){
        const id=state.story.nodeId;
        if(['NODE_302','PUZZLE_3B','NODE_303_LOOP','NODE_304_TRUE','ENDING_CREDITS','END'].includes(id))scene={sceneId:'SCN_ENDING',currentNodeId:'PUZZLE_3B',status:'playing'};
        else if(['PUZZLE_2B','NODE_202','NODE_203','NODE_204','NODE_301'].includes(id))scene={sceneId:'STAGE_2',currentNodeId:'PUZZLE_2A',status:'playing'};
        else if (['NODE_001','NODE_002','ACT_001','NODE_003','NODE_101'].includes(id)
          || (id === 'PUZZLE_1' && !hasCollationProgress(state.collation)
            && (action === 'START_GAME' || state.story.inPrelude))) {
          scene = { sceneId: 'SCN_INTRO', currentNodeId: 'NODE_001', status: 'playing' };
        }
        else scene={sceneId:'STAGE_1',currentNodeId:'PUZZLE_1',status:'playing'};
      }
      if (!scene) return false;
      const time = now();
      if (time - lastTransition < inputLockMs) return false;
      lastTransition = time;
      const collation = action === 'RETURN_COLLATION' && state.mirror.phase === 'STATE_SOLVED' && config.puzzles[2] ? selectPuzzle(config, state.collation, config.puzzles[2].puzzleId) : state.collation;
      const story = action === 'OPEN_COLLATION' ? Object.freeze({...state.story,inPrelude:false}) : state.story;
      recentEnding = null;
      state = Object.freeze({ ...scene, collation, mirror: state.mirror, story });
      notify();
      return true;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
