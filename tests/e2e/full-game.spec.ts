import {verifyPresentation} from '../fixtures/presentation-ui';
import {test,expect} from '@playwright/test';
import type {Page} from '@playwright/test';
import {collationConfig} from '../../src/data/collation';
import {MIRROR_HOTSPOTS} from '../../src/puzzles/mirror-puzzle';
async function dialogue(page:Page){
 const expectedArt:Record<string,string[]>={NODE_002:['yang-yan.webp','bg-01-contemporary-archive.webp'],ACT_001:['shen-che.webp'],NODE_101:['chen-jiru.webp'],NODE_103:['yang-yan-sad.webp'],NODE_201:['yang-yan.webp','bronze-mirror-still-life.webp'],NODE_204:['yang-youyan.webp','mirror-shrine.webp'],NODE_301:['yang-youyan-sad.webp'],NODE_302:['zhang-shengqing.webp'],NODE_304_TRUE:['yang-youyan-dawn.webp','songjiang-dawn.webp']};
 const d=page.locator('dialog[data-story-dialog][open]');
 for(let i=0;i<15&&await d.count();i++){
  const id=await d.getAttribute('data-node-id');
  for(const file of expectedArt[id??'']??[]){
   const art=d.locator(`.dialogue-scene img[src$="${file}"]`);
   await expect(art).toBeVisible();
   await expect.poll(()=>art.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
  }
  expect(await d.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  const choose=d.getByRole('button',{name:'查看腕间淡痕',exact:true});if(await choose.count()){await choose.click();continue;}
  const next=d.getByRole('button',{name:'继续剧情',exact:true});if(await next.count())await next.click();else return;
 }
}
async function fill(page:Page,index:number,wrong=false){const p=collationConfig.puzzles[index]!;for(const id of p.contradiction.targetKeywordIds)await page.locator(`[data-keyword-id="${id}"]`).click();for(const id of p.correctEvidenceIds)await page.locator(`[data-evidence-id="${id}"]`).check();await page.locator(`[data-option-id="${wrong?'OPT_01_A':p.correctOptionId}"]`).check();}
async function range(page:Page,id:string,value:number){await page.locator(id).evaluate((el:HTMLInputElement,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},value);}

test('从空白首页实际通关三题与合镜，循环可重选，真结局可恢复和重新开始',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 await page.goto('/');await verifyPresentation(page);await page.getByRole('button',{name:'进入游戏'}).click();
 await expect(page.locator('dialog[data-story-dialog]')).toHaveAttribute('data-node-id','NODE_001');
 await dialogue(page);await page.waitForTimeout(260);await page.getByRole('button',{name:'开始校勘'}).click();
 await verifyPresentation(page);await expect(page.locator('.chapter-art img')).toHaveAttribute('src',/archive-display\.webp$/);await page.screenshot({path:info.outputPath('art-collation.png'),fullPage:true});await fill(page,0,true);await page.getByRole('button',{name:'提交推理',exact:true}).click();await expect(page.locator('#puzzle-feedback')).toContainText('结论仍需斟酌');
 await page.locator('[data-option-id="OPT_01_B"]').check();await page.getByRole('button',{name:'提交推理',exact:true}).click();await page.getByRole('button',{name:'继续校勘下一题'}).click();
 await fill(page,1);await page.getByRole('button',{name:'提交推理',exact:true}).click();await dialogue(page);
 await page.reload();await page.getByRole('button',{name:'继续游戏',exact:true}).click();await page.waitForTimeout(260);await page.getByRole('button',{name:'进入合镜追忆'}).click();
 await verifyPresentation(page);await range(page,'#alignment',50);await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_SCANNING');await dialogue(page);
 for(const h of MIRROR_HOTSPOTS){await range(page,'#lens-x',h.x+h.w/2);await range(page,'#lens-y',h.y+h.h/2);await page.getByRole('button',{name:`检查${h.label}`}).click();}
 await dialogue(page);await page.waitForTimeout(260);await page.getByRole('button',{name:'继续执笔校勘'}).click();
 await expect(page.getByRole('heading',{name:'第三卷：执笔人是谁？',exact:true})).toBeVisible();await fill(page,2);await page.getByRole('button',{name:'提交推理',exact:true}).click();
 await expect(page.locator('dialog[data-story-dialog]')).toHaveAttribute('data-node-id','NODE_302');await dialogue(page);
 const d=page.locator('dialog[data-story-dialog]');await expect(d).toHaveAttribute('data-node-id','PUZZLE_3B');await d.getByRole('button',{name:'查看证据'}).click();await expect(d.locator('[data-evidence-card]')).toHaveCount(4);await d.getByRole('button',{name:'关闭证据'}).click();
 await d.getByRole('button',{name:'乞返魂香，再续来生缘'}).click();await expect(d).toHaveAttribute('data-node-id','NODE_303_LOOP');
 const courtyard=d.locator('img[src$="rainy-courtyard.webp"]');await expect(courtyard).toBeVisible();
 await expect.poll(()=>courtyard.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
 await page.reload();await page.getByRole('button',{name:'继续游戏',exact:true}).click();await expect(d).toHaveAttribute('data-node-id','NODE_303_LOOP');await d.getByRole('button',{name:'重新执笔改判'}).click();
 await d.getByRole('button',{name:'划去返魂香，愿各自安乐'}).click();await expect(d).toHaveAttribute('data-node-id','NODE_304_TRUE');await dialogue(page);await expect(d).toHaveAttribute('data-node-id','END');await expect(d.getByRole('heading')).toHaveText('空王愿 · 破数出龛');
 await verifyPresentation(page);await page.screenshot({path:info.outputPath('true-ending.png'),fullPage:true});await page.reload();await page.getByRole('button',{name:'继续游戏',exact:true}).click();await expect(d).toHaveAttribute('data-node-id','END');
 await d.getByRole('button',{name:'重新开始游戏'}).click();await expect(page.locator('[data-scene=SCN_COVER]')).toBeVisible();await page.reload();await expect(page.getByRole('button',{name:'继续游戏',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'进入游戏'}).click();await expect(d).toHaveAttribute('data-node-id','NODE_001');expect(errors).toEqual([]);
});
