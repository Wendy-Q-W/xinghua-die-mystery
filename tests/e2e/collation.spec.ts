import {completedMirror} from '../fixtures/story';
import {dismissDialogue} from '../fixtures/dialogue-ui';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { collationConfig as config } from '../../src/data/collation';
import { createCollationState, selectPuzzle } from '../../src/puzzles/collation-engine';
import { encodeSave, SAVE_KEY } from '../../src/core/save-system';
import { solveCurrent } from '../fixtures/collation';

async function openCollation(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: '进入游戏' }).click();
  await dismissDialogue(page);
  await expect(page.getByRole('heading', { name: '序幕 · 雨夜残页' })).toBeVisible();
  await page.waitForTimeout(260); // Respect the global navigation lock.
  await page.getByRole('button', { name: '开始校勘' }).click();
  await expect(page.getByRole('heading', { name: '残页校勘', exact: true })).toBeVisible();
}
async function fill(page: Page, index: number, withEvidence = true, option?: string): Promise<void> {
  const puzzle = config.puzzles[index]!;
  for (const id of puzzle.contradiction.targetKeywordIds) await page.locator(`[data-keyword-id="${id}"]`).click();
  if (withEvidence) for (const id of puzzle.correctEvidenceIds) await page.locator(`[data-evidence-id="${id}"]`).check();
  await page.locator(`[data-option-id="${option ?? puzzle.correctOptionId}"]`).check();
}
async function solveTwo(page: Page): Promise<void> {
  await fill(page, 0);
  await page.getByRole('button', { name: '提交推理', exact: true }).click();
  await page.getByRole('button', { name: '继续校勘下一题' }).click();
  await fill(page, 1);
  await page.getByRole('button', { name: '提交推理', exact: true }).click();
  await dismissDialogue(page);
  await expect(page.getByRole('heading', { name: '证据袋（2）' })).toBeVisible();
}

test('三版游戏改编文献可读，片段支持高亮、取消及两段上限', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await openCollation(page);
  await expect(page.getByRole('region', { name: '三版文献' }).getByRole('article')).toHaveCount(3);
  await expect(page.locator('.document-label')).toHaveCount(3);
  const first = page.locator('[data-keyword-id="KW_01_A1"]');
  if (testInfo.project.use.hasTouch) await first.tap(); else await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  const box = await first.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  expect(box!.width).toBeGreaterThanOrEqual(44);
  await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'false');
  await first.click();
  await page.locator('[data-keyword-id="KW_01_B1"]').click();
  await page.locator('[data-keyword-id="KW_01_C1"]').click();
  await expect(page.locator('#puzzle-feedback')).toContainText('一次只能比较两段');
  await expect(page.locator('.text-fragment[aria-pressed="true"]')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('collation.png'), fullPage: true });
  expect(errors).toEqual([]);
});

test('错误结论无奖励且可更正，正确后奖励只发一次', async ({ page }) => {
  await openCollation(page);
  await fill(page, 0, true, 'OPT_01_A');
  await page.getByRole('button', { name: '提交推理', exact: true }).click();
  await expect(page.locator('#puzzle-feedback')).toContainText('结论仍需斟酌');
  await expect(page.locator('[data-earned-evidence]')).toHaveCount(0);
  await page.locator('[data-option-id="OPT_01_B"]').check();
  await page.getByRole('button', { name: '提交推理', exact: true }).click();
  await expect(page.locator('[data-earned-evidence="EV_01_NARRATOR_SHIFT"]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: '本题已核验' })).toBeDisabled();
  await page.locator('#collation-form').evaluate(form => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await expect(page.locator('[data-earned-evidence]')).toHaveCount(1);
});

test('缺少引用线索不能通过，补选后可以完成', async ({ page }) => {
  await openCollation(page);
  await fill(page, 0, false);
  await page.getByRole('button', { name: '提交推理', exact: true }).click();
  await expect(page.locator('#puzzle-feedback')).toContainText('佐证尚不充分');
  await expect(page.locator('[data-earned-evidence]')).toHaveCount(0);
  await page.locator('[data-evidence-id="EV_01_NARRATOR_SHIFT"]').check();
  await page.getByRole('button', { name: '提交推理', exact: true }).click();
  await expect(page.locator('#puzzle-feedback')).toContainText('校勘成立');
});

test('重置清除草稿和提示，不发证据', async ({ page }) => {
  await openCollation(page);
  await fill(page, 0);
  await page.getByRole('button', { name: '查看提示' }).click();
  await expect(page.getByLabel('校勘提示')).toBeVisible();
  await page.getByRole('button', { name: '重置本题选择' }).click();
  await expect(page.locator('.text-fragment[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.locator('#collation-form input:checked')).toHaveCount(0);
  await expect(page.getByLabel('校勘提示')).toHaveCount(0);
  await expect(page.locator('[data-earned-evidence]')).toHaveCount(0);
});

test('完成前两题并刷新，可继续已保存结果且不重复发奖', async ({ page }) => {
  await openCollation(page);
  await solveTwo(page);
  await expect(page.getByRole('button', { name: /第三卷：执笔人是谁/ })).toBeDisabled();
  await page.reload();
  await page.getByRole('button', { name: '继续游戏', exact: true }).click();
  await expect(page.getByRole('heading', { name: '第二卷：错位的死期' })).toBeVisible();
  await expect(page.getByRole('button', { name: '本题已核验' })).toBeDisabled();
  await expect(page.locator('[data-earned-evidence]')).toHaveCount(2);
  await page.locator('#collation-form').evaluate(form => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await expect(page.locator('[data-earned-evidence]')).toHaveCount(2);
});

test('缺少 EV_04 时第三题不能进入，即使绕过按钮禁用也被状态层拒绝', async ({ page }) => {
  await openCollation(page);
  await solveTwo(page);
  const third = page.getByRole('button', { name: /第三卷：执笔人是谁/ });
  await expect(third).toBeDisabled();
  await expect(page.getByLabel('后续调查条件')).toContainText('需进一步调查');
  await third.evaluate((button: HTMLButtonElement) => { button.disabled = false; button.click(); });
  await expect(page.getByRole('heading', { name: '第二卷：错位的死期' })).toBeVisible();
  await expect(page.locator('[data-keyword-id="KW_03_A1"]')).toHaveCount(0);
});

test('独立存档夹具注入 EV_04 后第三题正常解锁、完成和恢复', async ({ page }) => {
  let fixture = solveCurrent(createCollationState(config, ['EV_03_CALENDAR_ANOMALY','EV_04_SHRINE_MIRROR']));
  fixture = solveCurrent(selectPuzzle(config, fixture, 'PZ_02_DEATH_DATE'));
  await page.goto('/');
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: SAVE_KEY, value: encodeSave(config, fixture,completedMirror()) });
  await page.reload();
  await page.getByRole('button', { name: '继续游戏', exact: true }).click();
  await page.getByRole('button', { name: /第三卷：执笔人是谁/ }).click();
  await fill(page, 2);
  await page.getByRole('button', { name: '提交推理', exact: true }).click();
  await expect(page.locator('dialog[data-story-dialog]')).toHaveAttribute('data-node-id','NODE_302');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!).payload.evidenceOrder.length)).toBe(4);
  await page.reload();
  await page.getByRole('button', { name: '继续游戏', exact: true }).click();
  await expect(page.locator('[data-scene=SCN_ENDING]')).toBeVisible();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('XHD_MVP_AUTOSAVE_V1')!).payload.evidenceOrder.length)).toBe(4);
});

test('键盘可选择两段、引用证据、选择结论并提交', async ({ page }) => {
  await openCollation(page);
  await page.locator('[data-keyword-id="KW_01_A1"]').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-keyword-id="KW_01_B1"]').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('[data-keyword-id="KW_01_B1"]')).toBeFocused();
  await page.locator('[data-evidence-id="EV_01_NARRATOR_SHIFT"]').focus();
  await page.keyboard.press('Space');
  await page.locator('[data-option-id="OPT_01_A"]').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-option-id="OPT_01_B"]')).toBeChecked();
  await page.getByRole('button', { name: '提交推理', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#puzzle-feedback')).toContainText('校勘成立');
});

test('浏览器禁用存储仍可完成两题并提示降级', async ({ page, context }) => {
  await context.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }));
  await openCollation(page);
  await solveTwo(page);
  await expect(page.locator('#save-status')).toContainText('本次进度仅保留在当前页面');
});

test('损坏存档安全回到可玩初始状态', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(key => localStorage.setItem(key, '{broken'), SAVE_KEY);
  await page.reload();
  await expect(page.locator('#cover-save-note')).toContainText('存档损坏');
  await expect(page.getByRole('button', { name: '继续游戏', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '进入游戏' }).click();
  await dismissDialogue(page);
  await page.waitForTimeout(260);
  await page.getByRole('button', { name: '开始校勘' }).click();
  await fill(page, 0);
  await page.getByRole('button', { name: '提交推理', exact: true }).click();
  await expect(page.locator('[data-earned-evidence]')).toHaveCount(1);
});
