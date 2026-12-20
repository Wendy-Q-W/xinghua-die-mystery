import {dismissDialogue} from '../fixtures/dialogue-ui';
import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { collationConfig as config } from '../../src/data/collation';
import { createCollationState, selectPuzzle } from '../../src/puzzles/collation-engine';
import { encodeSave, SAVE_KEY } from '../../src/core/save-system';
import { solveCurrent } from '../fixtures/collation';
import { MIRROR_HOTSPOTS } from '../../src/puzzles/mirror-puzzle';
async function enter(page:Page) {
 const state=solveCurrent(selectPuzzle(config,solveCurrent(createCollationState(config)),'PZ_02_DEATH_DATE'));
 await page.goto('/');await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:SAVE_KEY,value:encodeSave(config,state)});await page.reload();
 await page.getByRole('button',{name:'继续游戏',exact:true}).click();await dismissDialogue(page);await page.waitForTimeout(260);if(await page.locator('#open-mirror').count())await page.getByRole('button',{name:'进入合镜追忆'}).click();
}
async function range(page:Page,id:string,value:number){await page.locator(id).evaluate((el:HTMLInputElement,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}));},value);}
async function align(page:Page){await range(page,'#alignment',50);await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_SCANNING');await dismissDialogue(page);}
async function findAll(page:Page){for(const h of MIRROR_HOTSPOTS){await range(page,'#lens-x',h.x+h.w/2);await range(page,'#lens-y',h.y+h.h/2);await page.getByRole('button',{name:`检查${h.label}`}).click();}await dismissDialogue(page);}

test('同机位合镜插画与透明铜镜能解码，图中线索使用可读文本',async({page})=>{
 const spriteResponse=page.waitForResponse(r=>r.url().endsWith('/assets/props/bronze-mirror.webp'));
 await enter(page);
 const sprite=await spriteResponse;
 expect(sprite.ok()).toBe(true);
 expect(sprite.headers()['content-type']).toContain('image/webp');
 const spriteSize=await page.evaluate(async url=>{
  const img=new Image();img.src=url;await img.decode();
  return [img.naturalWidth,img.naturalHeight];
 },sprite.url());
 expect(spriteSize).toEqual([512,512]);
 const layers=page.locator('#mirror-world .world-layer');
 await expect(layers).toHaveCount(2);
 const dimensions=await layers.evaluateAll(async images=>Promise.all(images.map(async node=>{
  const img=node as HTMLImageElement;
  await img.decode();
  return [img.naturalWidth,img.naturalHeight];
 })));
 expect(dimensions).toEqual([[1145,687],[1145,687]]);
 await expect(page.locator('.present-world .calendar-inscription')).toHaveText('2026');
 await align(page);
 await expect(page.locator('#past-world .calendar-inscription')).toHaveText('壬戌');
 await expect(page.locator('.tablet-inscription')).toHaveText('杨幽妍之位');
});

test('合镜插画加载失败时使用本地备用图，仍可记下三处线索',async({page})=>{
 await page.route('**/assets/backgrounds/mirror-*.webp',route=>route.abort());
 await enter(page);
 const layers=page.locator('#mirror-world .art-fallback .world-layer');
 await expect(layers).toHaveCount(2);
 await layers.evaluateAll(async images=>Promise.all(images.map(img=>(img as HTMLImageElement).decode())));
 await align(page);
 await findAll(page);
 await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_SOLVED');
 await expect(page.locator('#mirror-clues li')).toHaveCount(3);
});

test('半镜拖动对合、扫描前保护、重试与降低动画',async({page})=>{
 await enter(page);await expect(page.locator('#HS_CALENDAR')).toBeHidden();
 await page.getByLabel('降低动画效果').check();await expect(page.locator('#mirror-world')).toHaveClass(/low-motion/);
 const world=(await page.locator('#mirror-world').boundingBox())!;const handle=(await page.locator('#mirror-handle').boundingBox())!;
 await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);await page.mouse.down();await page.mouse.move(handle.x+handle.width/2-world.width*.36,handle.y+handle.height/2,{steps:12});await page.mouse.up();
 await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_SCANNING');
 await dismissDialogue(page);await page.getByRole('button',{name:'重新尝试'}).click();await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_INIT');await expect(page.getByLabel('降低动画效果')).toBeChecked();
});
test('镜光线索、剧情、唯一奖励、恢复与第三题正式解锁',async({page},info)=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await enter(page);await align(page);await expect(page.locator('#HS_WINDOW')).toBeHidden();
 await findAll(page);await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_SOLVED');await expect(page.locator('#mirror-story')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('mirror-solved.png'),fullPage:true});
 await page.getByRole('button',{name:'继续执笔校勘'}).click();await expect(page.getByRole('heading',{name:'证据袋（4）'})).toBeVisible();await expect(page.getByRole('button',{name:/第三卷：执笔人是谁/})).toBeEnabled();
 await page.reload();await page.getByRole('button',{name:'继续游戏',exact:true}).click();await expect(page.getByRole('heading',{name:'证据袋（4）'})).toBeVisible();await page.waitForTimeout(260);if(await page.locator('#open-mirror').count())await page.getByRole('button',{name:'进入合镜追忆'}).click();await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_SOLVED');expect(errors).toEqual([]);
});
test('键盘滑块、触屏输入与未完成进度刷新恢复',async({page},info)=>{
 await enter(page);await page.getByLabel('镜面旋转').focus();await page.keyboard.press('ArrowRight');await expect(page.getByLabel('镜面旋转')).toHaveValue('16');
 await align(page);await range(page,'#lens-x',30);await range(page,'#lens-y',73);
 const clue=page.getByRole('button',{name:'检查案头台历'});if(info.project.use.hasTouch)await clue.tap();else {await clue.focus();await page.keyboard.press('Enter');}
 await expect(page.locator('#mirror-clues li')).toHaveCount(1);await page.reload();await page.getByRole('button',{name:'继续游戏',exact:true}).click();await dismissDialogue(page);await page.waitForTimeout(260);if(await page.locator('#open-mirror').count())await page.getByRole('button',{name:'进入合镜追忆'}).click();await expect(page.locator('#mirror-clues li')).toHaveCount(1);
 await dismissDialogue(page);await page.getByRole('button',{name:'重新尝试'}).click();await expect(page.locator('#mirror-clues li')).toHaveCount(0);
});
