import {describe,expect,it,vi} from 'vitest';
import {collationConfig as config} from '../../src/data/collation';
import {applyPuzzleAction,createCollationState,freezeCollation,freezePuzzle} from '../../src/puzzles/collation-engine';
import {checksum,createSaveRepository,decodeSave,encodeSave} from '../../src/core/save-system';
import {solveCurrent} from '../fixtures/collation';
describe('LA-02 错误计数边界与旧档兼容',()=>{
 it('再错一次也不会产生无法恢复的计数，随后答对仍可读档',()=>{
  const p=config.puzzles[0]!;let c=createCollationState(config);for(const keywordId of p.contradiction.targetKeywordIds)c=applyPuzzleAction(config,c,{type:'TOGGLE_KEYWORD',keywordId});for(const evidenceId of p.correctEvidenceIds)c=applyPuzzleAction(config,c,{type:'TOGGLE_EVIDENCE',evidenceId});c=applyPuzzleAction(config,c,{type:'CHOOSE_OPTION',optionId:'OPT_01_A'});
  c=freezeCollation({...c,puzzles:{...c.puzzles,[p.puzzleId]:freezePuzzle({...c.puzzles[p.puzzleId]!,wrongAttempts:1_000_000})}});c=applyPuzzleAction(config,c,{type:'SUBMIT'});expect(c.puzzles[p.puzzleId]?.wrongAttempts).toBe(1_000_000);c=applyPuzzleAction(config,c,{type:'CHOOSE_OPTION',optionId:p.correctOptionId});c=applyPuzzleAction(config,c,{type:'SUBMIT'});expect(decodeSave(config,encodeSave(config,c)).evidenceIds).toContain('EV_01_NARRATOR_SHIFT');
 });
 it('旧版已越界计数只归一化统计，保留完成答案、证据且读取不改写原档',()=>{
  const c=solveCurrent(createCollationState(config));const raw=JSON.parse(encodeSave(config,c));raw.payload.puzzles[0].wrongAttempts=1_000_001;raw.checksum=checksum(JSON.stringify(raw.payload));const value=JSON.stringify(raw),setItem=vi.fn();const r=createSaveRepository(config,()=>({getItem:()=>value,setItem})).load();expect(r.status).toBe('restored');expect(r.state?.puzzles['PZ_01_NARRATOR']?.wrongAttempts).toBe(1_000_000);expect(r.state?.puzzles['PZ_01_NARRATOR']?.status).toBe('solved');expect(r.state?.evidenceIds).toEqual(c.evidenceIds);expect(setItem).not.toHaveBeenCalled();
 });
 it.each([-1,1.5,'1000001',null])('结构非法计数%s仍拒绝，不放宽结构校验',wrongAttempts=>{
  const raw=JSON.parse(encodeSave(config,createCollationState(config)));raw.payload.puzzles[0].wrongAttempts=wrongAttempts;raw.checksum=checksum(JSON.stringify(raw.payload));expect(()=>decodeSave(config,JSON.stringify(raw))).toThrow();
 });
});
