import {dismissDialogue} from '../fixtures/dialogue-ui';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function expectNoOverflow(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test('首页在三秒内可操作，没有脚本错误、404 或外部请求', async ({ page }, testInfo) => {
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') failures.push(message.text()); });
  page.on('response', (response) => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`); });
  page.on('request', (request) => { if (new URL(request.url()).origin !== 'http://127.0.0.1:4173') failures.push(request.url()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /杏花牒/ })).toBeVisible({ timeout: 3_000 });
  const enter = page.getByRole('button', { name: '进入游戏' });
  await expect(enter).toBeEnabled();
  const box = await enter.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await expectNoOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('home.png'), fullPage: true });
  expect(failures).toEqual([]);
});

test('进入、返回、再次进入，无重复场景', async ({ page }, testInfo) => {
  await page.goto('/');
  const enter = page.getByRole('button', { name: '进入游戏' });
  if (testInfo.project.use.hasTouch) await enter.tap();
  else await enter.click();
  await dismissDialogue(page);
  await expect(page.locator('[data-scene="SCN_INTRO"]')).toHaveCount(1);
  await dismissDialogue(page);
  await expect(page.getByRole('heading', { name: '序幕 · 雨夜残页' })).toBeVisible();
  await expect(page.getByLabel('手机日历通知')).toContainText('腊月二十七 · 壬戌');
  await expectNoOverflow(page);
  await page.screenshot({ path: testInfo.outputPath('intro.png'), fullPage: true });
  // This wait exercises the documented 250ms global input lock.
  await page.waitForTimeout(260);
  await page.getByRole('button', { name: '返回首页' }).click();
  await expect(page.locator('[data-scene="SCN_COVER"]')).toBeVisible();
  await page.waitForTimeout(260);
  await page.getByRole('button', { name: '进入游戏' }).evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await dismissDialogue(page);
  await expect(page.locator('[data-scene="SCN_INTRO"]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: '进入游戏' })).toHaveCount(0);
});

test('键盘 Enter 与空格可完成进入和返回，焦点落在场景标题', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '进入游戏' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog').getByRole('heading')).toBeFocused();
  await page.waitForTimeout(260);
  await dismissDialogue(page);
  await page.getByRole('button', { name: '返回首页' }).focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('heading', { name: /杏花牒/ })).toBeFocused();
});

test('外部网络被阻断时可启动，已加载后离线也可进入序幕', async ({ page, context }) => {
  await page.route('**/*', async (route) => {
    if (new URL(route.request().url()).origin === 'http://127.0.0.1:4173') await route.continue();
    else await route.abort();
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: '进入游戏' })).toBeEnabled();
  await context.setOffline(true);
  await page.getByRole('button', { name: '进入游戏' }).click();
  await dismissDialogue(page);
  await expect(page.getByRole('heading', { name: '序幕 · 雨夜残页' })).toBeVisible();
});

test('本地资源 HTTP 失败后可人工重试恢复', async ({ page }) => {
  let first = true;
  await page.route('**/assets/content/intro.json', async (route) => {
    if (first) { first = false; await route.fulfill({ status: 503, body: '暂不可用' }); }
    else await route.continue();
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('本地内容加载失败');
  await page.getByRole('button', { name: '重新加载' }).click();
  await expect(page.getByRole('button', { name: '进入游戏' })).toBeEnabled();
  await page.getByRole('button', { name: '进入游戏' }).click();
  await dismissDialogue(page);
  await expect(page.getByRole('heading', { name: '序幕 · 雨夜残页' })).toBeVisible();
});

test('错误配置不会进入空白场景，修复资源后可重试', async ({ page }) => {
  let first = true;
  await page.route('**/assets/content/intro.json', async (route) => {
    if (first) { first = false; await route.fulfill({ contentType: 'application/json', body: '{}' }); }
    else await route.continue();
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '残页暂未展开' })).toBeVisible();
  await expect(page.getByRole('button', { name: '进入游戏' })).toHaveCount(0);
  await page.getByRole('button', { name: '重新加载' }).click();
  await expect(page.getByRole('button', { name: '进入游戏' })).toBeEnabled();
});
