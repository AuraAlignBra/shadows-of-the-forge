import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const action = await readFile(new URL('../action.html', import.meta.url), 'utf8');
const pagesWorkflow = await readFile(new URL('../../.github/workflows/deploy-web-rpg.yml', import.meta.url), 'utf8');
const actionMain = await readFile(new URL('../src/action-main.js', import.meta.url), 'utf8');
const actionCss = await readFile(new URL('../src/action.css', import.meta.url), 'utf8');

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


test('defeat exposes a reachable revive action and restores a safe combat state', () => {
  assert.match(action, /data-action="revive" hidden>RETURN · REVIVE/);
  assert.match(actionMain, /if\(revive\)revive\.hidden=phase!=='down'/);
  assert.match(actionMain, /if\(name==='revive'\)\{if\(phase!=='down'\)return;/);
  assert.match(actionMain, /health=100;focus=0;hero\.position\.set\(0,0,5\)/);
  assert.match(actionMain, /heroStagger=0;attack=null;dodge=0;invuln=1\.6;fighterState='idle'/);
  assert.match(actionMain, /phase=boss&&!boss\.dead\?'boss':'combat'/);
  assert.match(actionMain, /locked=boss&&!boss\.dead\?boss:acquire\(\)/);
});


test('staff attacks assist target facing and reach targets without requiring point-blank contact', () => {
  assert.match(actionMain, /const target=locked&&!locked\.dead\?locked:acquire\(\);if\(target\)\{const dx=target\.mesh\.position\.x-hero\.position\.x,dz=target\.mesh\.position\.z-hero\.position\.z;if\(dx\*dx\+dz\*dz<56\.25\)hero\.rotation\.y=Math\.atan2\(dx,dz\);\}/);
  assert.match(actionMain, /function damage\(e,heavy\)\{const reach=heavy\?5\.2:4\.35;/);
});


test('collecting a mountain essence shard grants one essence and experience', () => {
  assert.match(actionMain, /else if\(point\.kind==='essence'\)\{combatFX\.recordEssence\(1\);combatFX\.grantExperience\(20\);message\(point\.name\.toUpperCase\(\)\+' · \+1 ESSENCE'\);\}/);
});


test('saved landmark flags restore consumed world points on startup', () => {
  assert.match(actionMain, /const savedLandmarkFlags=storyManager\.getState\(\)\.flags;/);
  assert.match(actionMain, /for\(const point of worldRuntime\.points\)\{if\(savedLandmarkFlags\['landmark_'\+point\.name\]\)worldRuntime\.markUsed\(point\.name\);\}/);
});


test('mobile hint line teaches controls and changes to boss, revive, and finisher guidance', () => {
  assert.match(actionMain, /MOVE: LEFT STICK · STAFF: ATTACK · DODGE: ASH STEP/);
  assert.match(actionMain, /WARDEN TELLS: DODGE THE WIND-UP · STRIKE IN RECOVERY/);
  assert.match(actionMain, /FALLEN · TAP RETURN · REVIVE/);
  assert.match(actionMain, /RUYI ECHO · CLONES STRIKE/);
  assert.match(actionMain, /TAP INTERACT · '\+nearbyLandmark\.name\.toUpperCase\(\)/);
});


test('victory exposes next-chapter progression and reuses the imported Warden rig', () => {
  assert.match(actionMain, /function startNextChapter\(\)\{if\(phase!=='victory'\|\|!nextChapterAvailable\)return false;/);
  assert.match(actionMain, /spawnEnemy\(false,-3,-5\);spawnEnemy\(false,3,-7\);/);
  assert.match(actionMain, /if\(!mesh\.parent\)scene\.add\(mesh\);/);
  assert.match(actionMain, /function recordCurrentBossDefeat\(\)\{const chapter=storyManager\.getChapter\(\);lastDefeatedChapterId=chapter\.id;storyManager\.recordBossDefeat\(chapter\.bossId\);/);
  assert.match(actionMain, /if\(name==='continue'\)\{startNextChapter\(\);return;\}/);
});


test('action page includes a hidden chapter-advance control for post-boss progression', () => {
  assert.match(action, /data-action="continue" hidden/);
  assert.match(action, /ASCEND · NEXT CHAPTER/);
});


test('chapter advance button spans the mobile action grid and remains readable', () => {
  assert.ok(actionCss.includes('#actions [data-action=continue]{grid-column:1/-1;width:100%!important;height:38px!important'));
});


test('later chapter bosses get distinct model looks and faster wind-up timing', () => {
  assert.match(actionMain, /applyChapterBossLook\(THREE,bossAssetGroup\|\|mesh,chapter\.id\)/);
  assert.match(actionMain, /windupScale:\(1\/Math\.max\(\.5,tuning\.enemyAggression\)\)\*\(b\?1-\(rank-1\)\*\.1:1\)/);
  assert.match(actionMain, /restoreBossLook\(\);restoreBossLook=\(\)=>\{\};/);
});


test('HUD caches progression save snapshots instead of cloning save data every animation frame', () => {
  const start = actionMain.indexOf('function updateHud(');
  const end = actionMain.indexOf('function acquire(', start);
  const hud = actionMain.slice(start, end);
  assert.ok(hud.includes('elapsed-lastHudSaveRefresh>=.2'));
  assert.ok(hud.includes('const save=hudSaveCache'));
  assert.equal(hud.includes('const save=combatFX.getSave()'), false);
  assert.match(actionMain, /updateHud\(true\);return;}if\(name==='skill'\)/);
});


test('contextual hint and nearest-landmark lookup are throttled outside every animation frame', () => {
  assert.ok(actionMain.includes('hintRefreshClock+=rawDt;if(hintRefreshClock>=.15){hintRefreshClock=0;'));
  assert.ok(actionMain.includes('const nearbyLandmark=worldRuntime.nearest(hero.position)'));
  assert.ok(actionMain.includes('if(hintText!==lastHintText)'));
});
