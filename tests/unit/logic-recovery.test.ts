import {describe,expect,it,vi} from 'vitest';
import {collationConfig as config} from '../../src/data/collation';
import {STORY_NODES} from '../../src/data/story';
import {createCollationState,freezeCollation,selectPuzzle} from '../../src/puzzles/collation-engine';
import {MIRROR_REWARDS,createMirrorState,reduceMirror} from '../../src/puzzles/mirror-puzzle';
import {createSaveRepository,encodeSave} from '../../src/core/save-system';
import {createGameStore} from '../../src/core/game-state';
import {solveCurrent} from '../fixtures/collation';
import {completedMirror} from '../fixtures/story';

function twoSolved(){let c=solveCurrent(createCollationState(config));c=solveCurrent(selectPuzzle(config,c,'PZ_02_DEATH_DATE'));return freezeCollation({...c,evidenceIds:[...c.evidenceIds,...MIRROR_REWARDS]});}
describe('LA-01 剧情与镜面恢复双向一致',()=>{
 it.each(STORY_NODES.slice(0,12).map(n=>n.id))('镜面已完成但旧节点%s时保留四证并恢复第三题',nodeId=>{
  const c=twoSolved(),m=completedMirror();const index=STORY_NODES.findIndex(n=>n.id===nodeId);const story={nodeId,visited:STORY_NODES.slice(0,index+1).map(n=>n.id),introChoice:'ASK_SONG' as const};
  const raw=encodeSave(config,c,m,story);const setItem=vi.fn();const loaded=createSaveRepository(config,()=>({getItem:()=>raw,setItem})).load();expect(loaded.status).toBe('restored');expect(loaded.recoveryMessage).toContain('剧情进度异常');expect(loaded.story?.nodeId).toBe('PUZZLE_3A');expect(loaded.state?.evidenceIds).toEqual(c.evidenceIds);expect(setItem).not.toHaveBeenCalled();
  const store=createGameStore({inputLockMs:0,initialCollation:loaded.state!,initialMirror:loaded.mirror!,initialStory:loaded.story!});expect(store.dispatch('RESUME_COLLATION')).toBe(true);expect(store.dispatch({type:'SELECT_PUZZLE',puzzleId:'PZ_03_REINTERPRET'})).toBe(true);
 });
 it('三题已完成但停在合镜前时恢复终局，不要求重解谜题',()=>{
  const c=solveCurrent(selectPuzzle(config,twoSolved(),'PZ_03_REINTERPRET'));const m=completedMirror();const story={nodeId:'PUZZLE_2A',visited:STORY_NODES.slice(0,10).map(n=>n.id),introChoice:'ASK_SONG' as const};
  const raw=encodeSave(config,c,m,story);const loaded=createSaveRepository(config,()=>({getItem:()=>raw,setItem(){}})).load();expect(loaded.story?.nodeId).toBe('NODE_302');expect(loaded.state?.evidenceIds).toEqual(c.evidenceIds);
 });
 it('扫描和吸附进度不会恢复到早于该进度的剧情',()=>{
  const c=twoSolved();const story={nodeId:'NODE_201',visited:STORY_NODES.slice(0,9).map(n=>n.id),introChoice:'ASK_SONG' as const};
  const snapping=reduceMirror(createMirrorState(),{type:'SLIDER',value:50});const scanning=reduceMirror(snapping,{type:'TICK',elapsedMs:300});
  for(const [m,id] of [[snapping,'PUZZLE_2A'],[scanning,'PUZZLE_2B']] as const){const raw=encodeSave(config,c,m,story);const loaded=createSaveRepository(config,()=>({getItem:()=>raw,setItem(){}})).load();expect(loaded.story?.nodeId).toBe(id);expect(loaded.mirror?.phase).toBe(m.phase);}
 });
});
