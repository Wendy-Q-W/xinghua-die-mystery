import { describe, expect, it } from 'vitest';
import { createMirrorState, reduceMirror, MIRROR_HOTSPOTS, parseMirror } from '../../src/puzzles/mirror-puzzle';
import { createGameStore } from '../../src/core/game-state';
import { createCollationState, selectPuzzle } from '../../src/puzzles/collation-engine';
import { collationConfig as config } from '../../src/data/collation';
import { encodeSave, decodeSave, createSaveRepository, SAVE_KEY } from '../../src/core/save-system';
import { solveCurrent } from '../fixtures/collation';

const aligned = () => reduceMirror(createMirrorState(), { type: 'SLIDER', value: 50 });
function finished() {
 let s = reduceMirror(aligned(), { type: 'TICK', elapsedMs: 300 });
 for (const h of MIRROR_HOTSPOTS) { const x=h.x+h.w/2,y=h.y+h.h/2; s=reduceMirror(s,{type:'LENS',x,y}); s=reduceMirror(s,{type:'HIT',id:h.id,x,y}); }
 return s;
}
const prerequisites = () => solveCurrent(selectPuzzle(config, solveCurrent(createCollationState(config)), 'PZ_02_DEATH_DATE'));

describe('MirrorPuzzle', () => {
 it('起点为半镜，合镜前不能发现线索或移动镜光', () => {
  const s=createMirrorState(); expect(s.rightX).toBe(78);expect(s.angle).toBe(15);
  expect(reduceMirror(s,{type:'HIT',id:'HS_CALENDAR',x:30,y:73})).toBe(s);
  expect(reduceMirror(s,{type:'LENS',x:30,y:73})).toBe(s);
 });
 it('距离边界4.5%吸附，边界外保持分离', () => {
  expect(reduceMirror(createMirrorState(),{type:'MOVE',x:46.5,y:50}).phase).toBe('STATE_SNAPPING');
  expect(reduceMirror(createMirrorState(),{type:'MOVE',x:46.51,y:50}).phase).toBe('STATE_INIT');
 });
 it.each([48,49,50,51,52])('滑块 %i 吸附到50%，归零旋转', value => { const s=reduceMirror(createMirrorState(),{type:'SLIDER',value}); expect(s.slider).toBe(50);expect(s.angle).toBe(0);expect(s.rightX).toBe(42); });
 it('旋转可操作，非法数值被拒绝，坐标被限制', () => {
  expect(reduceMirror(createMirrorState(),{type:'ROTATE',value:90}).angle).toBe(90);
  const s=createMirrorState();expect(reduceMirror(s,{type:'MOVE',x:NaN,y:50})).toBe(s);
  expect(reduceMirror(s,{type:'MOVE',x:200,y:-9}).rightX).toBe(100);
 });
 it('300ms 前不激活线索，300ms 后才能扫描', () => {
  const s=aligned();expect(reduceMirror(s,{type:'TICK',elapsedMs:299})).toBe(s);
  expect(reduceMirror(s,{type:'TICK',elapsedMs:300}).phase).toBe('STATE_SCANNING');
 });
 it('镜光外、热点外、未知ID不能命中；命中去重', () => {
  let s=reduceMirror(aligned(),{type:'TICK',elapsedMs:300});
  expect(reduceMirror(s,{type:'HIT',id:'HS_WINDOW',x:83,y:40})).toBe(s);
  s=reduceMirror(s,{type:'LENS',x:30,y:73});
  expect(reduceMirror(s,{type:'HIT',id:'HS_CALENDAR',x:40,y:73})).toBe(s);
  expect(reduceMirror(s,{type:'HIT',id:'BAD',x:30,y:73})).toBe(s);
  s=reduceMirror(s,{type:'HIT',id:'HS_CALENDAR',x:30,y:73});expect(s.foundIds).toHaveLength(1);
  expect(reduceMirror(s,{type:'HIT',id:'HS_CALENDAR',x:30,y:73})).toBe(s);
 });
 it('重新尝试清空未完成的观察，保留降低动画偏好', () => {
  let s=reduceMirror(aligned(),{type:'REDUCE_MOTION',value:true});s=reduceMirror(s,{type:'RESET'});
  expect(s).toEqual(createMirrorState(true));
 });
 it('三处找齐触发一次 NODE_204，完成后不重置奖励', () => {
  const s=finished();expect(s.phase).toBe('STATE_SOLVED');expect(s.eventId).toBe('NODE_204');
  expect(reduceMirror(s,{type:'RESET'})).toBe(s);expect(parseMirror(JSON.parse(JSON.stringify(s)))).toEqual(s);
 });
 it('损坏镜面存档拒绝', () => {
  expect(()=>parseMirror({...createMirrorState(),phase:'STATE_SOLVED'})).toThrow();
  expect(()=>parseMirror({...finished(),foundIds:['HS_WINDOW','HS_WINDOW','HS_CALENDAR']})).toThrow();
 });
 it('全局前置、发证、存档与第三题解锁完整接通', () => {
  const blocked=createGameStore({inputLockMs:0});blocked.dispatch('RESUME_COLLATION');expect(blocked.dispatch('OPEN_MIRROR')).toBe(false);
  const store=createGameStore({inputLockMs:0,initialCollation:prerequisites()});store.dispatch('RESUME_COLLATION');store.dispatch('STORY_NEXT');expect(store.dispatch('OPEN_MIRROR')).toBe(true);
  store.dispatch({type:'MIRROR',action:{type:'SLIDER',value:50}});store.dispatch({type:'MIRROR',action:{type:'TICK',elapsedMs:300}});store.dispatch('STORY_NEXT');
  for(const h of MIRROR_HOTSPOTS){const x=h.x+h.w/2,y=h.y+h.h/2;store.dispatch({type:'MIRROR',action:{type:'LENS',x,y}});store.dispatch({type:'MIRROR',action:{type:'HIT',id:h.id,x,y}});}
  const s=store.getState();expect(s.collation.evidenceIds).toHaveLength(4);expect(s.mirror.eventId).toBe('NODE_204');
  const raw=encodeSave(config,s.collation,s.mirror);expect(decodeSave(config,raw)).toEqual(s.collation);
  const loaded=createSaveRepository(config,()=>({getItem:key=>key===SAVE_KEY?raw:null,setItem:()=>{}})).load();expect(loaded.mirror).toEqual(s.mirror);
  expect(store.dispatch({type:'MIRROR',action:{type:'HIT',id:'HS_WINDOW',x:83,y:40}})).toBe(false);
  store.dispatch('STORY_NEXT');store.dispatch('STORY_NEXT');store.dispatch('STORY_NEXT');store.dispatch('RETURN_COLLATION');expect(store.getState().collation.activePuzzleId).toBe('PZ_03_REINTERPRET');
 });
});
