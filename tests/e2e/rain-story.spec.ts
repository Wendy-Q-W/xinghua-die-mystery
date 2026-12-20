import { expect, test } from '@playwright/test';
import { dismissDialogue } from '../fixtures/dialogue-ui';
import { chooseAnswer } from '../fixtures/real-playthrough';

const paths = [
  {
    choice: '询问曲名', memory: '你询问了曲名', reply: '你以前听过',
    mirror: '敲出了余下三声', ending: '曲子没有从头再来', letter: '那支曲子原有个尾声',
  },
  {
    choice: '查看腕间淡痕', memory: '你查看了腕间淡痕', reply: '从来没戴过手串',
    mirror: '镜背的连珠纹', ending: '手腕光洁如初', letter: '那串珠子，我一颗颗拆了',
  },
];

for (const path of paths) test(`雨中拾音 · ${path.choice}，断点续曲后亲手拆阅对应的杏花笺`, async ({ page }, info) => {
  test.setTimeout(60_000);
  const dialog = page.locator('dialog[data-story-dialog][open]');
  const node = (id: string) => expect(dialog).toHaveAttribute('data-node-id', id);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const played = page.locator('.melody-track .played');
  const note = (name: string) => info.project.use.hasTouch ? button(name).tap() : button(name).click();

  await test.step('键盘翻页，在选择处停下，回顾时保留这条支线的对白', async () => {
    await page.goto('/');
    await button('进入游戏').click();
    await node('NODE_001');
    await page.keyboard.press('ArrowRight');
    await node('NODE_002');
    await page.keyboard.press('Space');
    await node('ACT_001');
    await page.keyboard.press('Enter');
    await node('ACT_001');
    await button(path.choice).click();
    await node('NODE_003');
    await expect(dialog.locator('.dialogue-copy')).toContainText(path.reply);
    await button('回顾').click();
    await expect(dialog.getByRole('heading', { name: '前情回顾' })).toBeVisible();
    const history = dialog.locator('.history-list');
    await expect(history).toContainText(path.memory);
    await expect(history).toContainText(path.reply);
    await expect(history).not.toContainText(path.mirror);
    await page.keyboard.press('ArrowRight');
    await expect(dialog).toHaveAttribute('data-mode', 'history');
    await button('返回剧情').click();
    await node('NODE_003');
    await page.keyboard.press('Enter');
    await node('NODE_101');
    await page.keyboard.press('Space');
    await expect(dialog).toHaveCount(0);
  });

  await test.step('错音不扣进度，刷新后从第三音接续，花笺单独收藏', async () => {
    await expect(button('开始校勘')).toBeEnabled();
    await note('檐雨');
    await note('塔影');
    await note('檐雨');
    await expect(page.locator('.melody-feedback')).toContainText('还未合拍');
    await expect(played).toHaveText(['檐雨', '塔影']);
    await expect(button('重听《屯云引》')).toBeHidden();
    await page.reload();
    await button('继续游戏').click();
    await expect(played).toHaveText(['檐雨', '塔影']);
    await note('残笺');
    await note('塔影');
    await expect(played).toHaveText(['檐雨', '塔影', '残笺', '塔影']);
    await expect(button('塔影')).toBeDisabled();
    await expect(button('重听《屯云引》')).toBeVisible();
    await expect(page.locator('.melody-feedback')).toContainText('杏花笺');
    await button('查看证据').click();
    await expect(dialog.locator('[data-evidence-card]')).toHaveCount(0);
    await expect(dialog).toContainText('《屯云引》与杏花笺');
    await button('关闭证据').click();
  });

  await test.step('实际核验三卷、合镜调查，保留序幕分支', async () => {
    // The game ignores scene transitions for 250 ms after resuming a save.
    await page.waitForTimeout(260);
    await button('开始校勘').click();
    await expect(page.getByRole('heading', { name: '残页校勘', exact: true })).toBeVisible();
    await chooseAnswer(page, 0);
    await button('提交推理').click();
    await button('继续校勘下一题').click();
    await chooseAnswer(page, 1);
    await button('提交推理').click();
    await node('NODE_102');
    await button('继续剧情').click();
    await button('继续剧情').click();
    await node('NODE_201');
    await expect(dialog.locator('.dialogue-copy')).toContainText(path.mirror);
    await button('继续剧情').click();
    await button('进入合镜追忆').click();

    const world = page.locator('#mirror-world');
    const handle = page.locator('#mirror-handle');
    for (let i = 0; i < 7; i++) await handle.press('Shift+ArrowLeft');
    await expect(world).toHaveAttribute('data-phase', 'STATE_SCANNING');
    await dismissDialogue(page);
    const targets = [
      { x: .30, y: .73, name: '检查案头台历' },
      { x: .83, y: .40, name: '检查窗外景致' },
      { x: .59, y: .53, name: '检查镜中牌位' },
    ];
    for (const target of targets) {
      const rect = (await world.boundingBox())!;
      await world.click({ position: { x: target.x * rect.width, y: target.y * rect.height } });
      await button(target.name).click();
    }
    await expect(world).toHaveAttribute('data-phase', 'STATE_SOLVED');
    await dismissDialogue(page);
    await button('继续执笔校勘').click();
    await chooseAnswer(page, 2);
    await button('提交推理').click();
    await dismissDialogue(page);
    await node('PUZZLE_3B');
    await button('划去返魂香，愿各自安乐').click();
    await dismissDialogue(page);
  });

  await test.step('真结局拆笺，手动合上后仍停留在原结尾', async () => {
    await node('END');
    await expect(dialog.locator('.dialogue-copy')).toContainText(path.ending);
    await button('拆阅杏花笺').click();
    await expect(dialog.getByRole('heading', { name: '杏花笺' })).toBeVisible();
    await expect(dialog.locator('.letter-copy')).toContainText(path.letter);
    await expect(dialog.locator('.letter-copy')).toContainText('幽妍');
    await expect(dialog.getByRole('button', { name: '重听《屯云引》' })).toBeVisible();
    await button('合上花笺').click();
    await node('END');
    await expect(dialog).toHaveAttribute('data-mode', 'story');
    await expect(dialog.locator('.dialogue-copy')).toContainText(path.ending);
    await expect(button('拆阅杏花笺')).toBeVisible();
  });
});
