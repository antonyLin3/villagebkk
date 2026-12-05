// Browser test for the 3D city on the show world page.
// Usage: start the app (npm run dev), then: BASE_URL=http://localhost:5173/world npm run test:e2e
// Uses Playwright's Chromium; set CHROMIUM_PATH to use another Chrome build.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL || 'http://localhost:5173/world';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
let failures = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (e) { failures++; console.log(`FAIL ${name}\n     ${e.message}`); }
}

await test('city mounts with no page errors', async () => {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(BASE);
  await page.waitForFunction(() => window.__city, null, { timeout: 30000 });
  assert.equal(await page.locator('.city-canvas canvas').count(), 1);
  assert.deepEqual(errors, []);
  await page.close();
});

await test('Night button switches the scene to night and back', async () => {
  const page = await browser.newPage();
  await page.goto(BASE);
  await page.waitForFunction(() => window.__city);
  const sky = () => page.evaluate(() => window.__city.scene.background.getHex());
  const day = await sky();
  await page.getByRole('button', { name: /Night/ }).click();
  assert.equal(await page.evaluate(() => window.__city.isNight()), true);
  await page.waitForTimeout(3000);
  assert.notEqual(await sky(), day, 'sky colour did not change');
  await page.getByRole('button', { name: /Day/ }).click();
  assert.equal(await page.evaluate(() => window.__city.isNight()), false);
  await page.close();
});

await test('Tour button starts and stops the camera orbit', async () => {
  const page = await browser.newPage();
  await page.goto(BASE);
  await page.waitForFunction(() => window.__city);
  const cam = () => page.evaluate(() => window.__city.camera.position.toArray());
  const moved = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) > 0.5;
  let a = await cam(); await page.waitForTimeout(2000);
  assert.ok(moved(a, await cam()), 'camera should orbit while the tour is on');
  await page.getByRole('button', { name: /Tour: on/ }).click();
  assert.equal(await page.evaluate(() => window.__city.isTour()), false);
  await page.waitForTimeout(5000);              // let damping settle (slow software GPU in CI)
  a = await cam(); await page.waitForTimeout(2000);
  assert.ok(!moved(a, await cam()), 'camera should stay still with the tour off');
  await page.close();
});

await test('cars move, and never share an intersection with cross traffic', async () => {
  const page = await browser.newPage();
  await page.goto(BASE);
  await page.waitForFunction(() => window.__city);
  const result = await page.evaluate(() => new Promise((resolve) => {
    const ROADS = [-45, -15, 15, 45];
    const start = new Map();
    for (const l of window.__city.lanes) for (const c of l.cars) start.set(c, c.s);
    let clashes = 0, samples = 0;
    let running = true;
    const sample = () => {
      if (!running) return;
      samples++;
      for (const I of ROADS) for (const J of ROADS) {
        let h = false, v = false;
        for (const l of window.__city.lanes) for (const c of l.cars) {
          const along = l.axis === 'H' ? I : J, across = l.axis === 'H' ? J : I;
          if (Math.abs(l.off - across) > 4) continue;
          if (Math.abs(c.s - along) < 4 + c.len / 2) { if (l.axis === 'H') h = true; else v = true; }
        }
        if (h && v) clashes++;
      }
      requestAnimationFrame(sample);              // check every rendered frame
    };
    requestAnimationFrame(sample);
    setTimeout(() => {
      running = false;
      let moved = 0;
      for (const [c, s] of start) if (Math.abs(c.s - s) > 1) moved++;
      resolve({ clashes, samples, moved, total: start.size });
    }, 20000);
  }));
  assert.ok(result.samples > 20, `too few frames sampled (${result.samples})`);
  console.log(`     ${result.samples} frames, ${result.moved}/${result.total} cars moved`);
  // some cars wait at red lights the whole time on a slow (software) GPU
  assert.ok(result.moved >= result.total * 0.6, `only ${result.moved}/${result.total} cars moved`);
  assert.equal(result.clashes, 0, `${result.clashes} samples had crossing cars in one intersection`);
  await page.close();
});

await test('without WebGL the page shows a fallback and keeps the back link and the server status', async () => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return /webgl/i.test(type) ? null : orig.call(this, type, ...rest);
    };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE);
  await page.getByText("The 3D city can't run on this device").waitFor({ timeout: 15000 });
  await page.getByText(/server (ok|offline|checking)/).waitFor();
  await page.getByRole('link', { name: /Menu/ }).waitFor();
  assert.equal(await page.getByRole('button').count(), 0, 'controls should be hidden');
  assert.equal(await page.locator('canvas').count(), 0);
  assert.deepEqual(errors, []);
  await ctx.close();
});

await test('the menu opens the city, and the back link returns to the menu', async () => {
  const page = await browser.newPage();
  await page.goto(new URL('/', BASE).href);
  await page.getByRole('link', { name: 'Visualize the world' }).click();
  await page.waitForFunction(() => window.__city, null, { timeout: 30000 });
  await page.getByRole('link', { name: /Menu/ }).click();
  await page.getByRole('heading', { name: 'Join the village' }).waitFor();
  assert.equal(new URL(page.url()).pathname, '/');
  await page.close();
});

await browser.close();
if (failures) { console.log(`\n${failures} test(s) failed`); process.exit(1); }
console.log('\nall tests passed');
