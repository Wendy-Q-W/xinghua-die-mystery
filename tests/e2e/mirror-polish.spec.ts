import { expect, test } from '@playwright/test';
import { enterMirror } from '../fixtures/real-playthrough';
import { dismissDialogue } from '../fixtures/dialogue-ui';

test('方向键拼合、方位提示与场景点按可以独立完成合镜', async ({ page }, info) => {
  test.setTimeout(60_000);
  await enterMirror(page);
  const world = page.locator('#mirror-world');
  const handle = page.locator('#mirror-handle');
  for (let n = 0; n < 7; n++) await handle.press('Shift+ArrowLeft');
  await expect(world).toHaveAttribute('data-phase', 'STATE_SCANNING');
  await dismissDialogue(page);

  const prompt = page.getByRole('button', { name: '提示案头台历方位' });
  await prompt.click();
  await expect(prompt).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.mirror-guide')).toBeVisible();
  await expect(page.locator('#mirror-clues li')).toHaveCount(0);
  await expect(page.locator('#HS_CALENDAR')).toBeHidden();

  const points = [
    { id: 'HS_CALENDAR', x: .30, y: .73 },
    { id: 'HS_WINDOW', x: .83, y: .40 },
    { id: 'HS_TABLET', x: .59, y: .53 },
  ];
  for (const { id, x, y } of points) {
    const rect = (await world.boundingBox())!;
    const input = info.project.use.hasTouch ? page.touchscreen.tap.bind(page.touchscreen) : page.mouse.click.bind(page.mouse);
    await input(rect.x + x * rect.width, rect.y + y * rect.height);
    await expect(page.locator('.mirror-guide')).toBeHidden();
    const label = page.locator('#' + id + ' span');
    await expect(label).toHaveText('检查');
    if (info.project.use.hasTouch) await label.tap();
    else await label.click();
    await expect(page.locator('#' + id)).toBeDisabled();
  }
  await expect(world).toHaveAttribute('data-phase', 'STATE_SOLVED');
  await expect(page.locator('#mirror-clues li')).toHaveCount(3);
});
