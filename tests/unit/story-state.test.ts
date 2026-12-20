import {describe,it,expect} from 'vitest';
import {STORY_NODES} from '../../src/data/story';
import {createStoryState,atStory,validateStory,inferStory,canFinish} from '../../src/dialogue/story-state';
import {createCollationState,selectPuzzle} from '../../src/puzzles/collation-engine';
import {collationConfig as config} from '../../src/data/collation';
import {createGameStore} from '../../src/core/game-state';
import {createMirrorState} from '../../src/puzzles/mirror-puzzle';
import {createSaveRepository,encodeSave,checksum} from '../../src/core/save-system';
import {solveCurrent} from '../fixtures/collation';
import {completedMirror,intro} from '../fixtures/story';
function allSolved(){let c=solveCurrent(createCollationState(config,['EV_03_CALENDAR_ANOMALY','EV_04_SHRINE_MIRROR']));c=solveCurrent(selectPuzzle(config,c,'PZ_02_DEATH_DATE'));return solveCurrent(selectPuzzle(config,c,'PZ_03_REINTERPRET'));}
describe('完整剧情与结局门禁',()=>{
 it('所有关键节点ID唯一，下一节点与选择目标均存在',()=>{const ids=STORY_NODES.map(n=>n.id);expect(new Set(ids).size).toBe(ids.length);for(const n of STORY_NODES){if(n.next)expect(ids).toContain(n.next);for(const c of n.choices??[])expect(ids).toContain(c.next);}});
 it('首页不能推进剧情、序幕不能直接打开校勘',()=>{const s=createGameStore({inputLockMs:0});expect(s.dispatch('STORY_NEXT')).toBe(false);s.dispatch('START_GAME');expect(s.dispatch('OPEN_COLLATION')).toBe(false);intro(s);expect(s.dispatch('OPEN_COLLATION')).toBe(true);});
 it('不可能的终局节点、缺失序幕选择均拒绝',()=>{const c=createCollationState(config),m=createMirrorState();expect(()=>validateStory(atStory(createStoryState(),'NODE_304_TRUE'),c,m)).toThrow();expect(canFinish(c,m)).toBe(false);});
 it('证据齐全但合镜未完成仍不能触发结局',()=>{expect(canFinish(allSolved(),createMirrorState())).toBe(false);expect(canFinish(allSolved(),completedMirror())).toBe(true);});
 it('循环结局返回同一抉择，真结局到END，重开清空证据与节点',()=>{const s=createGameStore({inputLockMs:0,initialCollation:allSolved(),initialMirror:completedMirror()});s.dispatch('RESUME_COLLATION');expect(s.getState().story.nodeId).toBe('NODE_302');s.dispatch('STORY_NEXT');s.dispatch({type:'STORY_CHOICE',choiceId:'CHOOSE_LOOP'});expect(s.getState().story.nodeId).toBe('NODE_303_LOOP');s.dispatch('STORY_NEXT');s.dispatch({type:'STORY_CHOICE',choiceId:'CHOOSE_TRUE'});s.dispatch('STORY_NEXT');s.dispatch('STORY_NEXT');expect(s.getState().story.nodeId).toBe('END');s.dispatch('RESTART');expect(s.getState().collation.evidenceIds).toEqual([]);expect(s.getState().story).toEqual(createStoryState());});
 it('只损坏剧情时依据有效证据恢复，不丢已核验奖励',()=>{const c=allSolved(),m=completedMirror();const raw=JSON.parse(encodeSave(config,c,m,inferStory(c,m)));raw.payload.story.nodeId='INVALID';raw.checksum=checksum(JSON.stringify(raw.payload));const r=createSaveRepository(config,()=>({getItem:()=>JSON.stringify(raw),setItem:()=>{}})).load();expect(r.state?.evidenceIds).toEqual(c.evidenceIds);expect(r.story?.nodeId).toBe('NODE_302');expect(r.recoveryMessage).toBeTruthy();});
 it('剧情版本不兼容可恢复安全节点，整个内容版本不符则拒绝',()=>{const c=allSolved(),m=completedMirror();const raw=JSON.parse(encodeSave(config,c,m,inferStory(c,m)));raw.payload.storyVersion='99';raw.checksum=checksum(JSON.stringify(raw.payload));const repo=()=>({getItem:()=>JSON.stringify(raw),setItem:()=>{}});expect(createSaveRepository(config,repo).load().story?.nodeId).toBe('NODE_302');raw.contentVersion='OTHER';expect(createSaveRepository(config,repo).load().status).toBe('invalid');});
});


describe('Q04-A 已有进度入口',()=>{
 it('START_GAME与继续入口按有效剧情恢复，不重置四证或完成状态',()=>{
  const c=allSolved(),m=completedMirror();for(const action of ['START_GAME','RESUME_COLLATION'] as const){const s=createGameStore({inputLockMs:0,initialCollation:c,initialMirror:m});expect(s.dispatch(action)).toBe(true);expect(s.getState().sceneId).toBe('SCN_ENDING');expect(s.getState().collation.evidenceIds).toEqual(c.evidenceIds);expect(s.getState().story.nodeId).toBe('NODE_302');}
 });
 it('两题完成后的进入游戏恢复校勘/合镜入口，而非禁用序幕',()=>{
  const c=solveCurrent(selectPuzzle(config,solveCurrent(createCollationState(config)),'PZ_02_DEATH_DATE'));const s=createGameStore({inputLockMs:0,initialCollation:c});s.dispatch('START_GAME');expect(s.getState().sceneId).toBe('STAGE_1');expect(s.getState().collation.evidenceIds).toHaveLength(2);s.dispatch('STORY_NEXT');expect(s.dispatch('OPEN_MIRROR')).toBe(true);
 });
});


it('Q04-A 未开始答题保留原序幕入口，已有草稿则进入校勘且不丢选择',()=>{
 const s=createGameStore({inputLockMs:0});s.dispatch('START_GAME');intro(s);s.dispatch('RETURN_TO_COVER');s.dispatch('START_GAME');expect(s.getState().sceneId).toBe('SCN_INTRO');expect(s.dispatch('OPEN_COLLATION')).toBe(true);
 s.dispatch({type:'PUZZLE',action:{type:'TOGGLE_KEYWORD',keywordId:'KW_01_A1'}});s.dispatch('RETURN_TO_COVER');s.dispatch('START_GAME');expect(s.getState().sceneId).toBe('STAGE_1');expect(s.getState().collation.puzzles['PZ_01_NARRATOR']?.selectedKeywordIds).toEqual(['KW_01_A1']);
});
