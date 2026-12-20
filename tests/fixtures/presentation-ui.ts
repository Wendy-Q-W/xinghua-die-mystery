import {expect} from '@playwright/test';
import type {Page} from '@playwright/test';
export async function verifyPresentation(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const images = page.locator('img');
  for (const image of await images.all()) {
    await expect(image).toHaveJSProperty('complete', true);
    expect(await image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  }
  expect(await page.locator('svg.ui-icon').evaluateAll(elements => elements.every(el => getComputedStyle(el).pointerEvents === 'none'))).toBe(true);
  const utilityButtons=page.locator('.presentation-dock button');
  for (const button of await utilityButtons.all()) await expect(button).toHaveCSS('position','static');
  const copies=page.locator('.dialogue-copy,.document-text');
  for (const copy of await copies.all()) expect(await copy.evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
}

