import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const action = await readFile(new URL('../action.html', import.meta.url), 'utf8');
const pagesWorkflow = await readFile(new URL('../../.github/workflows/deploy-web-rpg.yml', import.meta.url), 'utf8');
const actionMain = await readFile(new URL('../src/action-main.js', import.meta.url), 'utf8');

test('browser root routes players into the SHADOWS action game', () => {
  assert.match(index, /url=\.\/action\.html/i);
  assert.match(index, /href="\.\/action\.html"/i);
  assert.doesNotMatch(index, /src=["']\.\/src\/main\.js["']/);
});

test('action page owns the browser gameplay entry point', () => {
  assert.match(action, /id="world"/);
  assert.match(action, /src="\/src\/action-main\.js"/);
  for (const id of ['health', 'focus', 'xp', 'enemyhealth', 'controls', 'actions']) {
    assert.match(action, new RegExp('id="' + id + '"'));
  }
});

test('Pages deploy cannot silently skip upload after configure-pages', () => {
  assert.doesNotMatch(pagesWorkflow, /continue-on-error:\s*true/);
  assert.match(pagesWorkflow, /uses: actions\/upload-pages-artifact@v3/);
  assert.match(pagesWorkflow, /uses: actions\/deploy-pages@v4/);
  assert.doesNotMatch(pagesWorkflow, /steps\.pages\.outcome/);
});

test('renderer startup and gameplay-loop faults are visible instead of leaving a silent blue canvas', () => {
  assert.match(actionMain, /shadows-webgl-failure/);
  assert.match(actionMain, /SHADOWS cannot start its 3D renderer/);
  assert.match(actionMain, /loopFault=loopError/);
  assert.match(actionMain, /GAME LOOP ERROR/);
  assert.match(actionMain, /GAME UPDATE ERROR/);
});

test('action entry imports every character normalizer it invokes', () => {
  assert.match(actionMain, /import\\s*\\{[^}]*\\bnormalizeCharacterModel\\b[^}]*\\}\\s*from\\s*['"]\\.\\/wukong-entry\\.js['"]/);
  assert.match(actionMain, /normalizeCharacterModel\\(root,/);
});
