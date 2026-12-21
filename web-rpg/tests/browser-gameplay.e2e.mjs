import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const baseURL = process.env.SHADOWS_BASE_URL || 'http://127.0.0.1:4173';
const browser = await chromium.launch({
  headless: true,
  args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const errors = [];
try {
  const context = await browser.newContext({
    viewport: { width: 915, height: 412 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 12; SM-A5360) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36'
  });
  const page = await context.newPage();
  page.on('pageerror', error => { errors.push(error.message); console.error('[BROWSER PAGE ERROR]', error.stack || error.message); });
  page.on('console', message => {
    if (message.type() === 'error') { errors.push(message.text()); console.error('[BROWSER CONSOLE ERROR]', message.text()); }
  });
  page.on('requestfailed', request => { const detail = 'REQUEST FAILED: ' + request.url() + ' ' + request.failure()?.errorText; errors.push(detail); console.error('[BROWSER REQUEST FAILED]', detail); });

  await page.goto(baseURL + '/action.html?test=1', { waitUntil: 'networkidle' });
  try {
    await page.waitForFunction(() => Boolean(window.__SHADOWS_TEST__), null, { timeout: 10000 });
  } catch (error) {
    await mkdir('artifacts', { recursive: true });
    await page.screenshot({ path: 'artifacts/shadows-startup-failure.png', fullPage: true }).catch(() => {});
    console.error('[STARTUP DIAGNOSTICS]', JSON.stringify({ url: page.url(), title: await page.title(), body: await page.locator('body').innerText().catch(() => ''), scripts: await page.locator('script').evaluateAll(nodes => nodes.map(node => node.src)), errors }, null, 2));
    throw error;
  }
  await page.waitForFunction(() => {
    const s = window.__SHADOWS_TEST__.snapshot();
    return s.models.wukong && s.models.cinderWarden;
  }, null, { timeout: 45000 });

  const initial = await page.evaluate(() => window.__SHADOWS_TEST__.snapshot());
  assert.equal(initial.renderer.contextLost, false, 'WebGL context must remain available');
  assert.ok(initial.renderer.triangles > 0, 'the 3D scene must submit triangles');
  assert.ok(initial.renderer.drawCalls > 0, 'the 3D scene must issue draw calls');
  assert.ok(initial.renderer.drawCalls < 180, 'mobile scene must stay below the draw-call budget');
  assert.ok(initial.renderer.geometries < 140, 'mobile scene must stay below the geometry budget');
  assert.equal(await page.locator('#world').isVisible(), true);
  assert.equal(await page.locator('#shadows-mobile-audit').isVisible(), false, 'diagnostic overlay must stay hidden during normal mobile play');
  assert.equal(await page.locator('#shadows-build-debug').count(), 0, 'build diagnostics must stay out of normal gameplay');
  assert.equal(await page.locator('#shadows-wukong-title').isVisible(), true);
  await mkdir('artifacts', { recursive: true });
  await page.screenshot({ path: 'artifacts/shadows-title.png', fullPage: true });

  await page.locator('#shadows-wukong-title .sw-btn').click();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__SHADOWS_TEST__.snapshot().phase === 'combat', null, { timeout: 10000 });

  const stick = page.locator('#stick');
  const stickBox = await stick.boundingBox();
  assert.ok(stickBox, 'mobile movement stick must be present');
  const start = { x: stickBox.x + stickBox.width / 2, y: stickBox.y + stickBox.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y - 44, { steps: 5 });
  await page.waitForTimeout(1300);
  await page.mouse.up();
  const moved = await page.evaluate(() => window.__SHADOWS_TEST__.snapshot());
  assert.ok(moved.hero.z < initial.hero.z - 1, 'virtual stick must move Wukong forward');
  assert.ok(moved.renderer.drawCalls < 180, 'mobile draw calls must remain bounded during combat');
  assert.ok(moved.renderer.geometries < 140, 'mobile geometries must remain bounded during combat');

  const beforeHP = moved.enemies.filter(e => !e.dead).reduce((sum, e) => sum + e.hp, 0);
  await page.locator('[data-action="lock"]').click();
  await page.waitForTimeout(350);
  await page.locator('[data-action="light"]').click();
  await page.waitForFunction(() => { const s = window.__SHADOWS_TEST__.snapshot(); return !s.attack || s.attack.hit; }, null, { timeout: 5000 });
  const afterAttack = await page.evaluate(() => window.__SHADOWS_TEST__.snapshot());
  await page.screenshot({ path: 'artifacts/shadows-after-attack.png', fullPage: true });
  const afterHP = afterAttack.enemies.filter(e => !e.dead).reduce((sum, e) => sum + e.hp, 0);
  console.log('[GAMEPLAY TRACE]', JSON.stringify({ before: moved, beforeHP, afterAttack, afterHP }, null, 2));
  assert.ok(afterHP < beforeHP, 'staff attack must connect and reduce enemy health');
  console.log('[MOBILE WEBGL PERFORMANCE]', JSON.stringify(afterAttack.renderer));

  await page.locator('[data-action="dodge"]').click();
  await page.waitForFunction(() => document.querySelector('#message')?.textContent === 'ASH STEP', null, { timeout: 3000 });
  await page.screenshot({ path: 'artifacts/shadows-combat.png', fullPage: true });

  assert.deepEqual(errors, [], 'no uncaught JS errors, console errors, or failed requests');
  console.log(JSON.stringify({
    result: 'PASS',
    initial,
    moved: { hero: moved.hero, enemyHealth: beforeHP },
    afterAttack: { phase: afterAttack.phase, enemyHealth: afterHP, focus: afterAttack.focus },
    final: await page.evaluate(() => window.__SHADOWS_TEST__.snapshot())
  }, null, 2));
  await context.close();
} finally {
  await browser.close();
}
