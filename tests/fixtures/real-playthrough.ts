import {expect} from '@playwright/test';
import type {Page, TestInfo} from '@playwright/test';
import {collationConfig} from '../../src/data/collation';
import {dismissDialogue} from './dialogue-ui';

export async function firstPuzzle(page:Page):Promise<void>{
  await page.goto('/');await page.getByRole('button',{name:'进入游戏',exact:true}).click();
  await dismissDialogue(page);await page.waitForTimeout(260);
  await page.getByRole('button',{name:'开始校勘',exact:true}).click();
  await expect(page.getByRole('heading',{name:'残页校勘',exact:true})).toBeVisible();
}
export async function chooseAnswer(page:Page,index:number,wrong=false):Promise<void>{
  const puzzle=collationConfig.puzzles[index]!;
  for(const id of puzzle.contradiction.targetKeywordIds)await page.locator(`[data-keyword-id="${id}"]`).click();
  for(const id of puzzle.correctEvidenceIds)await page.locator(`[data-evidence-id="${id}"]`).check();
  await page.locator(`[data-option-id="${wrong?'OPT_01_A':puzzle.correctOptionId}"]`).check();
}
export async function twoPuzzles(page:Page):Promise<void>{
  await firstPuzzle(page);await chooseAnswer(page,0);await page.getByRole('button',{name:'提交推理',exact:true}).click();
  await page.getByRole('button',{name:'继续校勘下一题',exact:true}).click();
  await chooseAnswer(page,1);await page.getByRole('button',{name:'提交推理',exact:true}).click();await dismissDialogue(page);
}
export async function enterMirror(page:Page):Promise<void>{
  await twoPuzzles(page);await page.waitForTimeout(260);await page.getByRole('button',{name:'进入合镜追忆',exact:true}).click();
}
/** Native keyboard input only: no evaluation of slider values or game state. */
export async function keyboardRange(page:Page,label:string,value:number):Promise<void>{
  const input=page.getByLabel(label,{exact:true});await input.focus();await input.press('Home');
  for(let i=0;i<Math.round(value);i++){if(!await input.isEnabled())break;await input.press('ArrowRight');}
}
export async function observe(info:TestInfo,value:unknown):Promise<void>{
  await info.attach('observation',{body:Buffer.from(JSON.stringify(value,null,2)),contentType:'application/json'});
}
export async function screenshotEvidence(page:Page,info:TestInfo,name:string):Promise<void>{
  const path=info.outputPath(name+'.png');await page.screenshot({path,fullPage:true});await info.attach(name,{path,contentType:'image/png'});
}
