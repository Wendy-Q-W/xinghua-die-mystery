import {test,expect} from '@playwright/test';
import {firstPuzzle,chooseAnswer,twoPuzzles,enterMirror,keyboardRange,observe,screenshotEvidence} from '../fixtures/real-playthrough';
import {dismissDialogue} from '../fixtures/dialogue-ui';
import {verifyPresentation} from '../fixtures/presentation-ui';
import {MIRROR_HOTSPOTS} from '../../src/puzzles/mirror-puzzle';
import {collationConfig} from '../../src/data/collation';
import {createCollationState} from '../../src/puzzles/collation-engine';
import {checksum,encodeSave,SAVE_KEY} from '../../src/core/save-system';

test('AC01 全程真实控件：错答改正、镜面失败重试、三关、结局与清档',async({page},info)=>{
  test.setTimeout(90_000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
  await test.step('首次进入，真实点击对白、关键词、证据和错误选项',async()=>{
    await firstPuzzle(page);await chooseAnswer(page,0,true);await page.getByRole('button',{name:'提交推理',exact:true}).click();
    await expect(page.locator('#puzzle-feedback')).toContainText('结论仍需斟酌');await expect(page.locator('[data-earned-evidence]')).toHaveCount(0);
  });
  await test.step('改为正确结论并完成卒日校勘，取得两项证据',async()=>{
    await page.locator('[data-option-id="OPT_01_B"]').check();await page.getByRole('button',{name:'提交推理',exact:true}).click();
    await page.getByRole('button',{name:'继续校勘下一题',exact:true}).click();await chooseAnswer(page,1);await page.getByRole('button',{name:'提交推理',exact:true}).click();await dismissDialogue(page);
    await expect(page.locator('[data-earned-evidence]')).toHaveCount(2);
  });
  await test.step('进入合镜，真实键盘把位置调至30，确认未合拢，点击重试',async()=>{
    await page.waitForTimeout(260);await page.getByRole('button',{name:'进入合镜追忆',exact:true}).click();
    await keyboardRange(page,'合镜位置',30);await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_INIT');
    await expect(page.locator('#HS_CALENDAR')).toBeHidden();await page.getByRole('button',{name:'重新尝试',exact:true}).click();await expect(page.getByLabel('合镜位置',{exact:true})).toHaveValue('0');
  });
  await test.step('真实键盘合镜、移动镜光，再用鼠标或触屏记录三个热点',async()=>{
    await keyboardRange(page,'合镜位置',50);await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_SCANNING');await dismissDialogue(page);
    for(const h of MIRROR_HOTSPOTS){await keyboardRange(page,'镜光横向',h.x+h.w/2);await keyboardRange(page,'镜光纵向',h.y+h.h/2);const button=page.getByRole('button',{name:`检查${h.label}`});if(info.project.use.hasTouch)await button.tap();else await button.click();}
    await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_SOLVED');await dismissDialogue(page);await page.waitForTimeout(260);await page.getByRole('button',{name:'继续执笔校勘',exact:true}).click();
  });
  await test.step('第三题引用EV_02和EV_04，验证四证和结局前置',async()=>{
    await expect(page.getByRole('heading',{name:'第三卷：执笔人是谁？',exact:true})).toBeVisible();await chooseAnswer(page,2);await page.getByRole('button',{name:'提交推理',exact:true}).click();await dismissDialogue(page);
    const d=page.locator('dialog[open]');await expect(d).toHaveAttribute('data-node-id','PUZZLE_3B');await d.getByRole('button',{name:'查看证据',exact:true}).click();await expect(d.locator('[data-evidence-card]')).toHaveCount(4);await d.getByRole('button',{name:'关闭证据',exact:true}).click();
  });
  await test.step('选择循环后重新执笔，触发真结局至END',async()=>{
    const d=page.locator('dialog[open]');await d.getByRole('button',{name:'乞返魂香，再续来生缘',exact:true}).click();await expect(d).toHaveAttribute('data-node-id','NODE_303_LOOP');await d.getByRole('button',{name:'重新执笔改判',exact:true}).click();
    await d.getByRole('button',{name:'划去返魂香，愿各自安乐',exact:true}).click();await expect(d).toHaveAttribute('data-node-id','NODE_304_TRUE');await dismissDialogue(page);await expect(d).toHaveAttribute('data-node-id','END');await verifyPresentation(page);await screenshotEvidence(page,info,'gesture-true-ending');
  });
  await test.step('返回首页、刷新恢复END，再用游戏重开按钮清档并刷新核验',async()=>{
    await page.locator('dialog[open]').getByRole('button',{name:'暂回首页',exact:true}).click();await expect(page.locator('[data-scene="SCN_COVER"]')).toBeVisible();await page.reload();await page.getByRole('button',{name:'继续游戏',exact:true}).click();await expect(page.locator('dialog[open]')).toHaveAttribute('data-node-id','END');
    await page.locator('dialog[open]').getByRole('button',{name:'重新开始游戏',exact:true}).click();await page.reload();await expect(page.getByRole('button',{name:'继续游戏',exact:true})).toHaveCount(0);
    await page.getByRole('button',{name:'进入游戏',exact:true}).click();await expect(page.locator('dialog[open]')).toHaveAttribute('data-node-id','NODE_001');
    const actual=await page.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!));expect(actual.payload.evidenceOrder).toEqual([]);expect(actual.payload.puzzles.every((p:{status:string})=>p.status==='editing')).toBe(true);
    await observe(info,{endingReached:'END',resetNode:'NODE_001',resetEvidence:actual.payload.evidenceOrder,pageErrors:errors,gameplayStateInjected:false,sliders:'native keyboard',hotspots:info.project.use.hasTouch?'touch tap':'mouse click'});expect(errors).toEqual([]);
  });
});

test('AC02 真实快速双击错误提交，仅累计一次错误且可更正',async({page},info)=>{
  await firstPuzzle(page);await chooseAnswer(page,0,true);await page.getByRole('button',{name:'提交推理',exact:true}).dblclick({delay:30});
  const raw=await page.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!));await observe(info,{wrongAttempts:raw.payload.puzzles[0].wrongAttempts,evidence:raw.payload.evidenceOrder});
  expect(raw.payload.puzzles[0].wrongAttempts).toBe(1);expect(raw.payload.evidenceOrder).toEqual([]);
  await page.locator('[data-option-id="OPT_01_B"]').check();await page.getByRole('button',{name:'提交推理',exact:true}).click();await expect(page.locator('[data-earned-evidence]')).toHaveCount(1);
});

for(const kind of ['checksum','version','forged-solved','locked-active'] as const)test(`AC03 非法存档 ${kind} 被拒绝并可重新进入`,async({page},info)=>{
  const raw=JSON.parse(encodeSave(collationConfig,createCollationState(collationConfig)));
  if(kind==='checksum')raw.checksum='incorrect';
  else if(kind==='version')raw.schemaVersion=999;
  else{if(kind==='forged-solved')raw.payload.puzzles[0].status='solved';else raw.payload.activePuzzleId='PZ_03_REINTERPRET';raw.checksum=checksum(JSON.stringify(raw.payload));}
  await page.goto('/');await page.evaluate(({key,value})=>localStorage.setItem(key,value),{key:SAVE_KEY,value:JSON.stringify(raw)});await page.reload();
  const warning=await page.locator('#cover-save-note').innerText();await observe(info,{kind,warning,continueButtons:await page.getByRole('button',{name:'继续游戏',exact:true}).count(),faultInjection:'corrupt save only'});
  await expect(page.locator('#cover-save-note')).toContainText('存档损坏');await expect(page.getByRole('button',{name:'继续游戏',exact:true})).toHaveCount(0);await page.getByRole('button',{name:'进入游戏',exact:true}).click();await expect(page.locator('dialog[open]')).toHaveAttribute('data-node-id','NODE_001');
});

test('RG01 有进度时进入游戏不应进入无法推进的序幕',async({page},info)=>{
  await twoPuzzles(page);await page.getByRole('button',{name:'返回首页',exact:true}).click();await page.waitForTimeout(260);await page.getByRole('button',{name:'进入游戏',exact:true}).click();
  const scene=await page.locator('[data-scene]').getAttribute('data-scene');const intro=scene==='SCN_INTRO';const disabled=intro?await page.locator('#open-collation').isDisabled():false;const dialogs=await page.locator('dialog[open]').count();
  await observe(info,{scene,startDisabled:disabled,openDialogs:dialogs,blocked:intro&&disabled&&dialogs===0});await screenshotEvidence(page,info,'entry-progress-observed');expect(intro&&disabled&&dialogs===0,'现有进度不应进入无可用推进操作的序幕').toBe(false);
});

test('RG02 旧标签页不得覆盖另一页已获得的EV_01',async({page,context},info)=>{
  await page.goto('/');const stale=await context.newPage();try{
    await stale.goto('/');await firstPuzzle(page);await chooseAnswer(page,0);await page.getByRole('button',{name:'提交推理',exact:true}).click();
    const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!).payload);
    await stale.getByRole('button',{name:'进入游戏',exact:true}).click();await stale.locator('dialog[open]').getByRole('button',{name:'继续剧情',exact:true}).click();
    const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!).payload);await page.reload();await page.getByRole('button',{name:'继续游戏',exact:true}).click();await page.getByRole('button',{name:'查看证据',exact:true}).click();
    await observe(info,{beforeEvidence:before.evidenceOrder,afterEvidence:after.evidenceOrder,beforePuzzle1:before.puzzles[0].status,afterPuzzle1:after.puzzles[0].status,restoredEvidenceCards:await page.locator('[data-evidence-card]').count()});await screenshotEvidence(page,info,'stale-tab-overwrite-observed');expect(after.evidenceOrder).toContain('EV_01_NARRATOR_SHIFT');
  }finally{await stale.close();}
});

test('RG03 手机热点按钮底部可见区域应能正常记录线索',async({page},info)=>{
  test.skip(!info.project.use.hasTouch,'仅验证375px触屏下44px最小按钮扩展区域');test.setTimeout(90_000);
  await enterMirror(page);await keyboardRange(page,'合镜位置',50);await expect(page.locator('#mirror-world')).toHaveAttribute('data-phase','STATE_SCANNING');await dismissDialogue(page);await keyboardRange(page,'镜光横向',30);await keyboardRange(page,'镜光纵向',73);
  const button=page.locator('#HS_CALENDAR');const box=(await button.boundingBox())!;await button.tap({position:{x:box.width/2,y:box.height-3}});
  const edge=await page.locator('#mirror-clues li').count();await screenshotEvidence(page,info,'hotspot-edge-observed');if(await button.isEnabled())await button.tap();const center=await page.locator('#mirror-clues li').count();
  await observe(info,{buttonWidth:box.width,buttonHeight:box.height,edgeTapClues:edge,centerTapClues:center});expect(edge,'可见按钮底部点击应与中心点击一样记录线索').toBe(1);
});
