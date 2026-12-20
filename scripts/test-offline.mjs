// Test the shipped file:// entry in an offline browser. No debug/save injection.
import { chromium, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const game = process.argv[2] ? pathToFileURL(resolve(process.argv[2])) : new URL('../release/index.html',import.meta.url);
const { puzzles } = JSON.parse(await readFile(new URL('../docs/design/PUZZLE_DATA.json',import.meta.url),'utf8'));
const channel = process.env.PLAYWRIGHT_CHANNEL;
const browser = await chromium.launch(channel ? { channel } : {});

async function run(width,height,isMobile) {
  const page = await browser.newPage({ viewport:{width,height}, isMobile, hasTouch:isMobile, offline:true });
  page.setDefaultTimeout(6000);
  const failures = [];
  page.on('pageerror',err=>failures.push(err.message));
  page.on('request',req=>{if(/^https?:/.test(req.url())) failures.push(req.url());});
  const button = name=>page.getByRole('button',{name,exact:true});
  const act = name=>isMobile ? button(name).tap() : button(name).click();
  const dialog = page.locator('dialog[data-story-dialog][open]');
  const next = async count=>{
    for (let i=0;i<count;i++) await act('继续剧情');
  };
  async function solve(index) {
    const p = puzzles[index];
    for (const id of p.contradiction.targetKeywordIds) await page.locator('[data-keyword-id="'+id+'"]').click();
    for (const id of p.correctEvidenceIds) await page.locator('[data-evidence-id="'+id+'"]').check();
    await page.locator('[data-option-id="'+p.correctOptionId+'"]').check();
    await act('提交推理');
  }
  async function snapshot(label) {
    await page.waitForTimeout(500);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    if (process.env.CAPTURE_GAME === '1') {
      await page.screenshot({path:'release/media/'+label+'-'+width+'.jpg',quality:93});
    }
  }
  await page.goto(game.href);
  await expect(button('进入游戏')).toBeVisible();
  await snapshot('cover');
  await act('游玩指南');
  await act('我知道了');
  await act('声音：关闭');
  await expect(button('声音：开启')).toBeVisible();
  await act('进入游戏');
  await next(1);
  await snapshot('dialogue');
  await next(1);
  await act('查看腕间淡痕');
  await next(2);
  await page.reload();
  await act('继续游戏');
  await expect(page.locator('[data-note]')).toHaveCount(3);
  for(const note of ['檐雨','塔影','残笺','塔影']) await act(note);
  await act('重听《屯云引》');
  await expect(button('声音：开启')).toBeVisible();
  await snapshot('melody');
  await expect(button('开始校勘')).toBeInViewport({ratio:1});
  await act('开始校勘');
  await snapshot('collation');
  await solve(0);
  await act('继续校勘下一题');
  await solve(1);
  await next(3);
  await act('进入合镜追忆');
  const world = page.locator('#mirror-world');
  const handle = page.locator('#mirror-handle');
  for (let i=0; i<7; i++) await handle.press('Shift+ArrowLeft');
  await next(1);
  for(const [x,y,name] of [[.3,.73,'案头台历'],[.83,.40,'窗外景致'],[.59,.53,'镜中牌位']]) {
    const rect = await world.boundingBox();
    const position = {x:x*rect.width,y:y*rect.height};
    if(isMobile) await world.tap({position});
    else await world.click({position});
    if(name==='镜中牌位') await snapshot('mirror');
    await act('检查'+name);
  }
  await next(3);
  await act('继续执笔校勘');
  await solve(2);
  await next(1);
  await act('划去返魂香，愿各自安乐');
  await next(1);
  await expect(dialog).toHaveAttribute('data-node-id','ENDING_CREDITS');
  await page.keyboard.press('Enter');
  await expect(dialog).toHaveAttribute('data-node-id','END');
  await act('拆阅杏花笺');
  await expect(dialog).toContainText('一颗颗拆了');
  await act('合上花笺');
  await act('重新执笔改判');
  await act('乞返魂香，再续来生缘');
  await expect(dialog).toHaveAttribute('data-node-id','NODE_303_LOOP');
  await act('重新执笔改判');
  await act('划去返魂香，愿各自安乐');
  await next(2);
  await expect(dialog.locator('.end-record')).toContainText('2 / 2');
  await act('重新开始游戏');
  await act('撤销重开，回到结局');
  await page.reload();
  await act('继续游戏');
  await expect(dialog).toHaveAttribute('data-node-id','END');
  await dialog.getByRole('button', {name:'查看证据',exact:true}).click();
  await expect(dialog.locator('[data-evidence-card]')).toHaveCount(4);
  await act('关闭证据');
  await page.waitForTimeout(270);
  await act('暂回首页');
  await act('重新开始游戏');
  await act('保留进度');
  await expect(button('继续游戏')).toBeVisible();
  await act('重新开始游戏');
  await act('清除并重新开始');
  await page.reload();
  await expect(button('进入游戏')).toBeVisible();
  await expect(button('继续游戏')).toHaveCount(0);
  assert.deepEqual(failures,[]);
  await page.close();
  console.log(width+'x'+height+' offline file passed: melody, three puzzles, mirror, both endings, letter, restore, undo, reset. No HTTP requests.');
}

try {
  await run(1366,768,false);
  await run(375,667,true);
} finally { await browser.close(); }
