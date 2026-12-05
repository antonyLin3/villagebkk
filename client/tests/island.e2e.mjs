// Browser test for the personal island: generate from answers, claim, walk.
// Usage: start the API on a fresh village with no Claude key, so the islands are the predictable planner ones
// and your own demo village is left alone:
//   DATA_DIR=$(mktemp -d) ANTHROPIC_API_KEY= npm run demo      (in the repo root)
//   npm run dev                                                 (in client/)
//   BASE_URL=http://localhost:5173 node tests/island.e2e.mjs   (SHOTS=dir saves screenshots)
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const BASE = (process.env.BASE_URL || 'http://localhost:5173').replace(/\/$/, '');
const SHOTS = process.env.SHOTS;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
let failures = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (e) { failures++; console.log(`FAIL ${name}\n     ${e.message}`); }
}
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const ready = (page) => page.waitForFunction(() => window.__island?.state.visible, null, { timeout: 60000 });

const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
const errors = [];
ctx.on('page', (p) => {
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/401|Unauthorized/.test(m.text())) errors.push(m.text()); });
});

for (const [example, biome] of [['Nok', 'Forest'], ['Kenji', 'Lava'], ['Ploy', 'Pixel']]) {
  await test(`${example}'s answers make a ${biome} island in 3D`, async () => {
    const page = await ctx.newPage();
    await page.goto(`${BASE}/island`);
    await page.getByRole('button', { name: new RegExp(`^${example}:`) }).click();
    await page.getByRole('button', { name: 'Generate my island' }).click();
    await page.getByText(new RegExp(`${biome} island`, 'i')).first().waitFor();
    await ready(page);
    assert.equal(await page.locator('.island-stage canvas').count(), 1);
    await page.waitForTimeout(1500);
    await shot(page, `preview-${biome.toLowerCase()}`);
    await page.close();
  });
}

await test('claiming without an avatar asks to log in', async () => {
  const page = await ctx.newPage();
  await page.goto(`${BASE}/island`);
  await page.getByRole('button', { name: /^Kenji:/ }).click();
  await page.getByRole('button', { name: 'Generate my island' }).click();
  await page.getByRole('button', { name: 'Claim island' }).click();
  await page.getByText('Log in with your avatar first').waitFor();
  await page.close();
});

await test('a logged-in avatar claims an island, owns it after a reload, and walks where the ground is tapped', async () => {
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Avatar name').fill('Mali');
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('heading', { name: 'Mali', exact: true }).waitFor(); // the village shows once the cookie is set
  await page.goto(`${BASE}/island`);
  await page.getByRole('button', { name: 'Make a new island' }).click(); // demo avatars start with an island
  await page.getByRole('button', { name: /^Ploy:/ }).click();
  await page.getByRole('button', { name: 'Generate my island' }).click();
  await page.getByRole('button', { name: 'Claim island' }).click();
  await page.getByText(/You own Mali's Pixel Island/).waitFor();
  await ready(page);
  await page.waitForFunction(() => window.__island.state.flag && window.__island.state.mode === 'follow');

  await page.reload();
  await page.getByRole('heading', { name: "Mali's island" }).waitFor();
  await page.getByText("Mali's Pixel Island").first().waitFor();
  await ready(page);
  // Stop the character wandering on its own, so any movement below comes from the tap.
  await page.evaluate(() => window.__island.setWander(false));
  await page.waitForFunction(() => !window.__island.state.walking, null, { timeout: 30000 });
  await page.waitForTimeout(1500); // let the camera settle behind the character
  const before = await page.evaluate(() => window.__island.state.position);
  const box = await page.locator('.island-stage canvas').boundingBox();
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.82); // the ground in front of the character
  const target = await page.evaluate(() => window.__island.state.target);
  assert.ok(target, 'tapping the ground should set a walking target');
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => window.__island.state.position);
  assert.ok(Math.hypot(after[0] - before[0], after[1] - before[1]) > 0.5, `character did not move: ${before} -> ${after}`);
  const closer = Math.hypot(after[0] - target[0], after[1] - target[1]) < Math.hypot(before[0] - target[0], before[1] - target[1]);
  assert.ok(closer, 'the character should walk towards where the ground was tapped');
  await shot(page, 'claimed-walking');

  // A live update must not rebuild the island under the walking character. Change the world's description
  // (it does not change the island) with a marker, and wait until the page has that exact update.
  const saved = await page.evaluate(async () => {
    window.__islandBefore = window.__island;
    const view = await new Promise((resolve) => {
      const es = new EventSource('/api/stream');
      es.onmessage = (e) => { es.close(); resolve(JSON.parse(e.data)); };
    });
    const mine = view.worlds.find((w) => w.id === view.me.id);
    const { name, look, ground, accent, shape } = mine;
    const res = await fetch('/api/world', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, look, ground, accent, shape, happens: 'Live update marker 7731.' }),
    });
    return res.status;
  });
  assert.ok(saved >= 200 && saved < 300, `saving the world should succeed, got ${saved}`);
  await page.waitForFunction(() => {
    const v = window.__islandPageVillage;
    return v?.worlds.find((w) => w.id === v.me.id)?.happens === 'Live update marker 7731.';
  }, null, { timeout: 10000 });
  await page.waitForTimeout(300); // let React finish the render that update caused
  assert.ok(await page.evaluate(() => window.__island === window.__islandBefore), 'a live update rebuilt the island');
  await page.close();
});

await test('one tap on a world in the village opens it in 3D, with its visitors walking around', async () => {
  const page = await ctx.newPage(); // still logged in as Mali
  await page.goto(`${BASE}/me`);
  await page.getByRole('heading', { name: 'Mali', exact: true }).waitFor();
  const plot = page.locator('#grid .plot').filter({ has: page.locator('.here .dot') }).first();
  await plot.click();
  await page.locator('#shown-world .island-stage canvas').waitFor();
  // Avatars keep travelling, so who is here can change while we watch; wait for anyone at all to show up.
  await page.waitForFunction(() => {
    const v = window.__island?.state.visitors;
    return v?.length > 0 && v.every((p) => p.visible);
  }, null, { timeout: 60000 });
  // They rest a few seconds at each landmark, then walk to the next one.
  await page.waitForFunction(() => window.__island.state.visitors.some((p) => p.walking), null, { timeout: 20000 });
  await shot(page, 'village-world-3d');
  // The wheel over the island scrolls the page instead of getting stuck on the canvas, and on phones
  // a vertical swipe that starts on it does too (the browser pans the page for touch-action: pan-y).
  assert.equal(await page.locator('#shown-world .island-stage canvas').evaluate((c) => getComputedStyle(c).touchAction), 'pan-y');
  const canvas = await page.locator('#shown-world .island-stage canvas').boundingBox();
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  const scrolled = await page.evaluate(() => scrollY);
  await page.mouse.wheel(0, 300);
  await page.waitForFunction((y) => scrollY > y, scrolled, { timeout: 5000 });
  // Tapping another world swaps the island; tapping it again closes it.
  await page.evaluate(() => { window.__firstIsland = window.__island; });
  const other = page.locator('#grid .plot[aria-pressed="false"]').first();
  const otherName = await other.locator('.name').innerText();
  await other.click();
  await page.locator('#shown-world strong', { hasText: otherName }).waitFor();
  await page.waitForFunction(() => window.__island && window.__island !== window.__firstIsland);
  await page.locator('#shown-world .island-stage canvas').waitFor();
  await page.locator('#grid .plot[aria-pressed="true"]').click();
  assert.equal(await page.locator('#shown-world').count(), 0);
  await page.close();
});

await test('no page errors', async () => assert.deepEqual(errors, []));
await browser.close();
if (failures) { console.log(`\n${failures} test(s) failed`); process.exit(1); }
console.log('\nall tests passed');
