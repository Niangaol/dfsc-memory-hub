/**
 * 会话目录解析：跟随 DFSC 当前配置，而不是写死用户目录。
 *
 * 维护者 2026-11-29 复审 PR #18 的要求：默认会话目录跟随 DFSC 当前配置。
 * 宿主用 `STEPCODE_CONFIG_DIR` 指明配置根，`config.toml` 顶层的 `sessionDir`
 * 可以把会话存到别处；插件必须读同一份配置。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { configDir, configuredSessionDir, defaultSessionsRoot } from '../plugins/memory-hub/server/store.mjs';

async function configFixture(toml) {
  const home = await mkdtemp(join(tmpdir(), 'memory-hub-config-'));
  if (toml !== undefined) await writeFile(join(home, 'config.toml'), toml, 'utf8');
  return home;
}

test('sessions root follows a top-level sessionDir in config.toml', async () => {
  const home = await configFixture('sessionDir = "/srv/dfsc/sessions"\npermissionPreset = "ask"\n');
  try {
    const root = defaultSessionsRoot({ STEPCODE_CONFIG_DIR: home });
    assert.equal(resolve(root), resolve('/srv/dfsc/sessions'), '应读取配置里的会话目录');
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test('a relative sessionDir resolves against the config directory', async () => {
  const home = await configFixture('sessionDir = "custom/sessions"\n');
  try {
    const root = defaultSessionsRoot({ STEPCODE_CONFIG_DIR: home });
    assert.equal(resolve(root), resolve(join(home, 'custom', 'sessions')),
      '相对路径按配置目录解析，不能按当前工作目录');
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test('sessionDir inside a section is not the top-level key', async () => {
  // `[mcp_servers.x]` 之后同名的键属于那个配置段，不能拿来当会话目录。
  const home = await configFixture('permissionPreset = "ask"\n[mcp_servers.x]\nsessionDir = "/wrong"\n');
  try {
    assert.equal(configuredSessionDir({ STEPCODE_CONFIG_DIR: home }), undefined);
    const root = defaultSessionsRoot({ STEPCODE_CONFIG_DIR: home });
    assert.equal(resolve(root), resolve(join(home, 'agent', 'sessions')), '应回退默认位置');
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test('a missing or unreadable config.toml falls back to the default location', async () => {
  const empty = await configFixture(undefined);
  const broken = await configFixture('sessionDir = \n[[[not toml\n');
  try {
    for (const home of [empty, broken]) {
      assert.equal(configuredSessionDir({ STEPCODE_CONFIG_DIR: home }), undefined, '读不到就不猜');
      const root = defaultSessionsRoot({ STEPCODE_CONFIG_DIR: home });
      assert.equal(resolve(root), resolve(join(home, 'agent', 'sessions')));
    }
  } finally {
    await rm(empty, { recursive: true, force: true });
    await rm(broken, { recursive: true, force: true });
  }
});

test('STEPCODE_CONFIG_DIR defaults to ~/.stepcode', async () => {
  assert.equal(resolve(configDir({})), resolve(homedir(), '.stepcode'));
  const root = defaultSessionsRoot({});
  assert.equal(resolve(root), resolve(homedir(), '.stepcode', 'agent', 'sessions'));
});

test('STEP_CODING_AGENT_SESSION_DIR is preferred as trusted host context', async () => {
  const home = await configFixture('sessionDir = "/from/config"\n');
  try {
    const root = defaultSessionsRoot({
      STEPCODE_CONFIG_DIR: home,
      STEP_CODING_AGENT_SESSION_DIR: '/from/host',
    });
    assert.equal(resolve(root), resolve('/from/host'));
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test('MEMORY_HUB_SESSIONS still wins over the host configuration', async () => {
  // 显式覆盖是排查与测试用的逃生口，优先级最高。
  const home = await configFixture('sessionDir = "/from/config"\n');
  try {
    const root = defaultSessionsRoot({
      STEPCODE_CONFIG_DIR: home,
      STEP_CODING_AGENT_SESSION_DIR: '/from/host',
      MEMORY_HUB_SESSIONS: '/explicit',
    });
    assert.equal(resolve(root), resolve('/explicit'));
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
