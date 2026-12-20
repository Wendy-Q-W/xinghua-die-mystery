import {test,expect} from '@playwright/test';
import {firstPuzzle,chooseAnswer,observe,screenshotEvidence} from '../fixtures/real-playthrough';
import {collationConfig as config} from '../../src/data/collation';
import {createCollationState,selectPuzzle} from '../../src/puzzles/collation-engine';
import {solveCurrent} from '../fixtures/collation';
import {encodeSave,SAVE_KEY} from '../../src/core/save-system';

test('Q04-S01 冲突明确提示，持锁页关闭后刷新接续最新进度并继续保存',async({page,context},info)=>{
 await page.goto('/');await expect(page.getByRole('button',{name:'进入游戏',exact:true})).toBeEnabled();const stale=await context.newPage();try{
  await stale.goto('/');await firstPuzzle(page);await chooseAnswer(page,0);await page.getByRole('button',{name:'提交推理',exact:true}).click();
  const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!));
  await stale.getByRole('button',{name:'进入游戏',exact:true}).click();await stale.locator('dialog[open]').getByRole('button',{name:'继续剧情',exact:true}).click();
  await expect(stale.locator('dialog[open]').getByRole('alert')).toContainText('存档冲突');await expect(stale.locator('dialog[open]').getByRole('alert')).toContainText('刷新');
  expect(await stale.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!).revision)).toBe(before.revision);await screenshotEvidence(stale,info,'conflict-warning');
  await page.close();await stale.reload();await stale.getByRole('button',{name:'继续游戏',exact:true}).click();await expect(stale.locator('[data-earned-evidence]')).toHaveCount(1);
  await stale.getByRole('button',{name:'继续校勘下一题',exact:true}).click();await stale.getByRole('button',{name:'查看提示',exact:true}).click();
  const after=await stale.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!));expect(after.revision).toBeGreaterThan(before.revision);expect(after.payload.evidenceOrder).toContain('EV_01_NARRATOR_SHIFT');
  await observe(info,{beforeRevision:before.revision,afterRevision:after.revision,restoredEvidence:after.payload.evidenceOrder,warningVisible:true,writerReleasedByClose:true});
 }finally{await stale.close();}
});

test('Q04-S02 同时打开两页只允许一个同步写入会话',async({page,context},info)=>{
 const second=await context.newPage();try{
  await Promise.all([page.goto('/'),second.goto('/')]);
  await Promise.all([page.getByRole('button',{name:'进入游戏',exact:true}).click(),second.getByRole('button',{name:'进入游戏',exact:true}).click()]);
  await Promise.all([page.locator('dialog[open]').getByRole('button',{name:'继续剧情',exact:true}).click(),second.locator('dialog[open]').getByRole('button',{name:'继续剧情',exact:true}).click()]);
  const warned=await Promise.all([page,second].map(p=>p.locator('dialog[open]').getByRole('alert').count()));expect(warned.filter(n=>n>0)).toHaveLength(1);
  const raw=await page.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!));expect(raw.revision).toBe(1);expect(raw.payload.story.nodeId).toBe('NODE_002');await observe(info,{conflictingPages:warned.filter(n=>n>0).length,revision:raw.revision,node:raw.payload.story.nodeId});
 }finally{await second.close();}
});

test('Q04-S03 无Web Locks时提示单页限制，修订比较仍阻止过期覆盖',async({page,context},info)=>{
 await context.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));
 await page.goto('/');await expect(page.getByRole('alert')).toContainText('请只使用一个标签页');const stale=await context.newPage();try{
  await stale.goto('/');await firstPuzzle(page);await chooseAnswer(page,0);await page.getByRole('button',{name:'提交推理',exact:true}).click();
  await stale.getByRole('button',{name:'进入游戏',exact:true}).click();await stale.locator('dialog[open]').getByRole('button',{name:'继续剧情',exact:true}).click();await expect(stale.locator('dialog[open]').getByRole('alert')).toContainText('存档冲突');
  const raw=await page.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!));expect(raw.payload.evidenceOrder).toContain('EV_01_NARRATOR_SHIFT');await observe(info,{fallback:'revision comparison',evidence:raw.payload.evidenceOrder,warningVisible:true});
 }finally{await stale.close();}
});

test('Q04-S04 旧版无revision存档可恢复并原地升级，不取消EV_04依赖',async({page},info)=>{
 const state=solveCurrent(selectPuzzle(config,solveCurrent(createCollationState(config)),'PZ_02_DEATH_DATE'));const serialized=encodeSave(config,state);expect(JSON.parse(serialized).revision).toBeUndefined();
 await page.goto('/');await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:SAVE_KEY,value:serialized});await page.reload();await page.getByRole('button',{name:'继续游戏',exact:true}).click();
 await expect(page.locator('dialog[open]')).toHaveAttribute('data-node-id','NODE_201');await page.locator('dialog[open]').getByRole('button',{name:'继续剧情',exact:true}).click();
 await expect(page.getByRole('button',{name:/第三卷：执笔人是谁/})).toBeDisabled();
 const raw=await page.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!));expect(raw.revision).toBe(1);expect(raw.schemaVersion).toBe(1);expect(raw.contentVersion).toBe(config.contentVersion);expect(raw.payload.evidenceOrder).toHaveLength(2);expect(raw.payload.evidenceOrder).not.toContain('EV_04_SHRINE_MIRROR');await observe(info,{revision:raw.revision,schemaVersion:raw.schemaVersion,contentVersion:raw.contentVersion,evidence:raw.payload.evidenceOrder,thirdLocked:true,fixture:'legacy C02 prerequisites only'});
});
