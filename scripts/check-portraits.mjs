// node scripts/check-portraits.mjs [release/index.html] [--out .tools/portraits]
// Exercises the actual dialogue and puzzles. Only a requested screenshot directory is written.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const input = args[0] && args[0] !== '--out' ? args.shift() : undefined;
const game = !input ? new URL('../release/index.html', import.meta.url)
  : /^(?:https?|file):/i.test(input) ? new URL(input) : pathToFileURL(resolve(input));
if (args[0] === '--out') {
  args.shift();
  assert(args[0], 'Specify a directory after --out');
}
assert(args.length <= 1, 'Usage: node scripts/check-portraits.mjs [entry] [--out directory]');
const output = args[0] ? resolve(args[0]) : null;
if (output) await mkdir(output, { recursive: true });
const offline = game.protocol === 'file:';
const { puzzles } = JSON.parse(await readFile(new URL('../docs/design/PUZZLE_DATA.json', import.meta.url), 'utf8'));
const portraits = {
  'yang-yan': '杨砚', 'shen-che': '沈澈', 'chen-jiru': '陈继儒', 'yang-yan-sad': '杨砚',
  'yang-youyan': '杨幽妍', 'yang-youyan-sad': '杨幽妍', 'yang-youyan-dawn': '杨幽妍', 'zhang-shengqing': '张圣清',
};

// A shipped file embeds data URLs. Compare to the image manifest rather than
// relying on alt text, which is the same for two different emotional states.
async function verifyImage(locator, path) {
  await expect(locator).toBeVisible();
  await expect(locator).toBeInViewport();
  const valid = await locator.evaluate(async (img, expected) => {
    await img.decode();
    const manifest = document.getElementById('embedded-game-assets');
    const sameAsset = manifest
      ? JSON.parse(manifest.textContent).images[expected] === img.currentSrc
      : new URL(img.currentSrc).pathname.endsWith('/' + expected);
    return sameAsset && img.naturalWidth > 0 && img.naturalHeight > 0;
  }, path);
  assert(valid, 'Incorrect or empty image: ' + path);
}

// Executed in the page. Fit the actual opaque silhouette to the rendered
// object-fit:contain box, accounting for the mobile top and desktop bottom anchor.
// The top half of the subject is a conservative head/shoulder guard, not a face detector.
async function measurePortrait(img) {
  await document.fonts.ready;
  await Promise.all(img.getAnimations().map(animation => animation.finished));
  const box = img.getBoundingClientRect();
  const css = getComputedStyle(img);
  const scale = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
  const width = img.naturalWidth * scale;
  const height = img.naturalHeight * scale;
  const [x, y] = css.objectPosition.split(' ').map(s => parseFloat(s) / 100);
  const left = box.left + (box.width - width) * x;
  const top = box.top + (box.height - height) * y;
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const rows = [];
  let transparent = 0;
  let opaque = 0;
  for (let row = 0; row < canvas.height; row++) {
    let first = canvas.width;
    let last = -1;
    let span = 0;
    for (let col = 0; col < canvas.width; col++) {
      const alpha = data[(row * canvas.width + col) * 4 + 3];
      if (alpha <= 8) transparent++;
      if (alpha < 224) continue;
      opaque++;
      span++;
      first = Math.min(first, col);
      last = col;
    }
    if (span > canvas.width * .02) rows.push({ row, first, last });
  }
  if (!rows.length) throw new Error('No solid foreground pixels');
  const start = rows[0].row;
  const middle = (start + rows.at(-1).row + 1) / 2;
  const upper = rows.filter(r => r.row < middle);
  const guard = {
    left: left + Math.min(...upper.map(r => r.first)) * scale,
    right: left + (1 + Math.max(...upper.map(r => r.last))) * scale,
    top: top + start * scale, bottom: top + middle * scale,
  };
  const dialog = img.closest('dialog');
  const scene = img.closest('figure').getBoundingClientRect();
  const panel = dialog.querySelector('.dialogue-panel').getBoundingClientRect();
  const inside = guard.left >= Math.max(scene.left, 0) && guard.right <= Math.min(scene.right, innerWidth)
    && guard.top >= Math.max(scene.top, 0) && guard.bottom <= Math.min(scene.bottom, innerHeight);
  const overlaps = [];
  for (const el of dialog.querySelectorAll('.dialogue-panel, .dialogue-heading, .dialogue-tools > *, figcaption')) {
    const rect = el.getBoundingClientRect();
    if (rect.top < guard.bottom && rect.bottom > guard.top && rect.right > guard.left && rect.left < guard.right) {
      overlaps.push(el.className || el.tagName);
    }
  }
  const total = canvas.width * canvas.height;
  return {
    size: canvas.width + 'x' + canvas.height,
    transparent: transparent / total, opaque: opaque / total,
    contained: css.objectFit === 'contain', opacity: Number(css.opacity),
    guardHeight: guard.bottom - guard.top, gap: Math.floor(panel.top - guard.bottom), inside, overlaps,
    // Detect accidentally exporting the same artwork to both expression files.
    fingerprint: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data))).join('.'),
  };
}

async function run(browser, width, height, isMobile) {
  const size = width + 'x' + height;
  const page = await browser.newPage({ viewport: { width, height }, isMobile, hasTouch: isMobile, offline });
  page.setDefaultTimeout(8000);
  const failures = [];
  const fingerprints = new Map();
  page.on('pageerror', error => failures.push(error.message));
  if (offline) page.on('request', req => { if (/^https?:/.test(req.url())) failures.push(req.url()); });
  const dialog = page.locator('dialog[data-story-dialog][open]');
  const act = async name => {
    const button = page.getByRole('button', { name, exact: true });
    if (isMobile) await button.tap();
    else await button.click();
  };
  const capture = async label => {
    if (output) await page.screenshot({ path: resolve(output, size + '-' + label + '.png'), animations: 'disabled' });
  };
  async function check(id, asset, advance = '继续剧情') {
    await expect(dialog).toHaveAttribute('data-node-id', id);
    const img = dialog.locator('.dialogue-portrait');
    await expect(img).toHaveAttribute('alt', portraits[asset]);
    await verifyImage(img, 'assets/characters/' + asset + '.webp');
    const result = await img.evaluate(measurePortrait);
    const first = !fingerprints.has(asset);
    if (first) await capture(String(fingerprints.size + 1).padStart(2, '0') + '-' + asset);
    if (id === 'NODE_304_TRUE') {
      await verifyImage(dialog.locator('.dialogue-backdrop'), 'assets/backgrounds/songjiang-dawn.webp');
    }
    const { fingerprint, ...metrics } = result;
    const context = [size, id, asset, JSON.stringify(metrics)].join(' ');
    assert(result.transparent > .08 && result.opaque > .10, 'Missing transparent cutout: ' + context);
    assert(result.contained && result.opacity > .95 && result.guardHeight > 90, 'Hidden or undersized: ' + context);
    assert(result.inside && result.gap >= 0 && !result.overlaps.length, 'Upper portrait clipped or obstructed: ' + context);
    if (!first) assert.equal(fingerprint, fingerprints.get(asset), 'Unexpected change to ' + asset);
    fingerprints.set(asset, fingerprint);
    console.log(size, id, asset, result.size, Math.round(100 * result.transparent) + '% transparent, clearance ' + result.gap + 'px');
    await act(advance);
  }
  async function solve(index) {
    const puzzle = puzzles[index];
    for (const id of puzzle.contradiction.targetKeywordIds) await page.locator('[data-keyword-id="' + id + '"]').click();
    for (const id of puzzle.correctEvidenceIds) await page.locator('[data-evidence-id="' + id + '"]').check();
    await page.locator('[data-option-id="' + puzzle.correctOptionId + '"]').check();
    await act('提交推理');
  }
  try {
    await page.goto(game.href);
    await act('进入游戏');
    await act('继续剧情');
    await check('NODE_002', 'yang-yan');
    await check('ACT_001', 'shen-che', '查看腕间淡痕');
    await check('NODE_003', 'yang-yan');
    await check('NODE_101', 'chen-jiru');
    await act('开始校勘');
    await solve(0);
    await act('继续校勘下一题');
    await solve(1);
    await check('NODE_102', 'shen-che');
    await check('NODE_103', 'yang-yan-sad');
    await check('NODE_201', 'yang-yan');
    await act('进入合镜追忆');
    const handle = page.locator('#mirror-handle');
    for (let i = 0; i < 7; i++) await handle.press('Shift+ArrowLeft');
    await check('NODE_202', 'chen-jiru');
    const world = page.locator('#mirror-world');
    for (const [x, y, name] of [[.3,.73,'案头台历'], [.83,.4,'窗外景致'], [.59,.53,'镜中牌位']]) {
      const rect = await world.boundingBox();
      const position = { x: x * rect.width, y: y * rect.height };
      if (isMobile) await world.tap({ position });
      else await world.click({ position });
      await act('检查' + name);
    }
    await check('NODE_203', 'shen-che');
    await check('NODE_204', 'yang-youyan');
    await check('NODE_301', 'yang-youyan-sad');
    await act('继续执笔校勘');
    await solve(2);
    await check('NODE_302', 'zhang-shengqing');
    await act('划去返魂香，愿各自安乐');
    await check('NODE_304_TRUE', 'yang-youyan-dawn');
    await act('继续剧情');
    await expect(dialog).toHaveAttribute('data-node-id', 'END');
    await verifyImage(dialog.locator('.dialogue-backdrop'), 'assets/backgrounds/songjiang-dawn.webp');
    await capture('09-end');
    assert.equal(new Set(fingerprints.values()).size, Object.keys(portraits).length, 'Missing or duplicate portraits');
    assert.deepEqual(failures, []);
    console.log(size, 'passed:', fingerprints.size, 'distinct transparent portraits, 13 dialogue scenes and dawn ending.');
  } finally { await page.close(); }
}

const channel = process.env.PLAYWRIGHT_CHANNEL;
const browser = await chromium.launch(channel ? { channel } : {});
try {
  await run(browser, 1366, 768, false);
  await run(browser, 375, 667, true);
} finally { await browser.close(); }
