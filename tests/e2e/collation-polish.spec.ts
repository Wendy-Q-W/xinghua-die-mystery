import { test, expect } from '@playwright/test';
import { firstPuzzle } from '../fixtures/real-playthrough';

test('圈点后可对读、撤回，并依照实时批注定位线索和推断', async ({ page }) => {
  await firstPuzzle(page);
  const feedback = page.locator('#puzzle-feedback');
  const marked = page.locator('[data-keyword-id][aria-pressed="true"]');
  const word = (id: string) => page.locator(`[data-keyword-id="KW_01_${id}"]`);
  if (page.viewportSize()!.width >= 1366) await expect(page.locator('#control-submit')).toBeInViewport();

  await word('A1').click();
  await word('A2').click();
  await expect(feedback).toContainText('两处都出自 A 本');
  await page.getByRole('button', { name: '取消圈点 A 本的合镜' }).click();
  await expect(marked).toHaveCount(1);
  await expect(word('A1')).toHaveAttribute('aria-pressed', 'true');
  await word('B1').click();

  await page.getByRole('button', { name: '去引用' }).click();
  await expect(page.locator('[data-evidence-id]')).toBeFocused();
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: '看推断' }).click();
  await expect(page.locator('[data-option-id="OPT_01_A"]')).toBeFocused();
  await page.locator('[data-option-id="OPT_01_B"]').check();
  await expect(feedback).toContainText('推理已写就');
  await page.locator('#control-submit').click();

  await expect(page.locator('.verdict')).toContainText('A 本「余」');
  await expect(page.locator('.verdict')).toContainText('B 本「友人」');
  await expect(page.locator('#control-next')).toBeInViewport();
});
