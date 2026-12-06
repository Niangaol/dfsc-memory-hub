#!/usr/bin/env node
/**
 * DFSC 实机验收：隔离 profile + 临时本地市场，安装 memory-hub 并确认 MCP 真的挂上。
 *
 * 覆盖范围：
 *   1. 临时 DESKTOP_TEST_USER_DATA 启动已安装的 DFSC，不碰真实配置；
 *   2. 构造只含 memory-hub 的临时本地市场，确认能发现并安装；
 *   3. 新建独立会话，确认 MCP connected 且工具数为 8；
 *   4. 确认两个技能与两条命令进入运行时命令表；
 *   5. 卸载并移除市场，回到安装前状态；
 *   6. 不调用工具时默认平台用户数据目录不会被创建。
 *
 * 不覆盖：真实模型调用、可信 profile/项目/会话根是否传入 MCP 子进程、桌面入口。
 * 这些必须在后续隔离试跑中单独验收。
 *
 * 运行：
 *   node scripts/verify-native.mjs --exe "<DFSC 可执行文件>" --playwright "<含 node_modules/playwright 的目录>"
 *   node scripts/verify-native.mjs --exe "<DFSC 可执行文件>" --playwright "<目录>" --market-root "<市场仓库>"
 *
 * 不传 --market-root 时会从插件资源构造临时市场；传入时直接使用该市场仓库。
 * 缺 --exe 或 --playwright 时打印 SKIP 并以 0 退出。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { access, cp, mkdtemp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defaultHome } from '../plugins/memory-hub/server/store.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

const requestedExe = arg('exe') ?? process.env.STEPCODE_EXE;
if (!requestedExe) {
  console.log('SKIP: 未提供 --exe（或 STEPCODE_EXE）。实机验收需要已安装的 DFSC 可执行文件。');
  process.exit(0);
}
const playwrightHome = arg('playwright') ?? process.env.PLAYWRIGHT_HOME;
if (!playwrightHome) {
  console.log('SKIP: 未提供 --playwright（或 PLAYWRIGHT_HOME）——指向包含 node_modules/playwright 的目录。');
  process.exit(0);
}

const require = createRequire(join(resolve(playwrightHome), 'package.json'));
const { _electron: electron } = require('playwright');
const executablePath = await realpath(requestedExe);
const plugin = JSON.parse(await readFile(join(root, 'plugins/memory-hub/step.plugin.json'), 'utf8'));
const expectedTools = 8;
const MARKETPLACE = 'memory-hub-local';

const profile = await realpath(await mkdtemp(join(tmpdir(), 'memory-hub-native-')));
const temporaryMarket = await mkdtemp(join(tmpdir(), 'memory-hub-market-'));
const requestedMarket = arg('market-root') ? resolve(arg('market-root')) : null;
const marketRoot = requestedMarket ?? temporaryMarket;
const evidence = {
  plugin: plugin.id,
  version: plugin.version,
  platform: process.platform,
  arch: process.arch,
  executablePath,
  profile,
  marketRoot,
  marketplaceSourceKind: requestedMarket ? 'provided' : 'temporary',
  modelRequests: 0,
};

async function closeApp(app) {
  try {
    await app.evaluate(({ app: instance }) => instance.exit(0)).catch(() => {});
  } finally {
    await app.close().catch(() => {});
  }
}

async function prepareTemporaryMarket() {
  if (requestedMarket) {
    await access(join(marketRoot, '.step-plugin', 'marketplace.json'));
    await access(join(marketRoot, 'plugins', plugin.id, 'step.plugin.json'));
    return;
  }
  await mkdir(join(marketRoot, '.step-plugin'), { recursive: true });
  await mkdir(join(marketRoot, 'plugins'), { recursive: true });
  await cp(join(root, 'plugins', plugin.id), join(marketRoot, 'plugins', plugin.id), { recursive: true });
  await writeFile(join(marketRoot, '.step-plugin', 'marketplace.json'), JSON.stringify({
    name: MARKETPLACE,
    plugins: [{ name: plugin.id, source: `./plugins/${plugin.id}`, description: plugin.description }],
  }, null, 2) + '\n');
}

let app;
try {
  await prepareTemporaryMarket();
  await mkdir(join(profile, 'step-runtime'), { recursive: true });
  await writeFile(join(profile, 'preferences.json'), JSON.stringify({ language: 'zh', theme: 'dark', workspaces: [] }));

  const env = { ...process.env, DESKTOP_TEST_USER_DATA: profile, DESKTOP_TEST_NO_FOCUS: '1' };
  // 去掉所有模型、账户凭据和显式记忆覆盖：本验收不允许付费请求，也不得读写真实记忆库。
  for (const key of Object.keys(env)) {
    if (/^(STEP|STEPCODE|STEPFUN|OPENAI|ANTHROPIC|OPENROUTER|GH_|GITHUB_)/iu.test(key)
      || /(?:^|_)(?:TOKEN|API_KEY|SECRET|PASSWORD)(?:_|$)/iu.test(key)
      || /^MEMORY_HUB_/iu.test(key)) delete env[key];
  }
  delete env.ELECTRON_RUN_AS_NODE;

  // 把平台用户数据目录重定向到临时 profile，验证 defaultHome 的真实解析路径。
  if (process.platform === 'win32') {
    env.APPDATA = join(profile, 'appdata');
    env.LOCALAPPDATA = join(profile, 'localappdata');
  } else {
    env.HOME = join(profile, 'home');
    if (process.platform === 'linux') env.XDG_DATA_HOME = join(profile, 'data');
  }
  Object.assign(env, { DESKTOP_TEST_USER_DATA: profile, DESKTOP_TEST_NO_FOCUS: '1' });
  const memoryHome = defaultHome(env);
  evidence.memoryHome = memoryHome;

  app = await electron.launch({ executablePath, env, timeout: 90000 });
  app.process().stderr?.on('data', () => {});
  const page = await app.firstWindow({ timeout: 90000 });
  page.setDefaultTimeout(60000);
  await page.waitForFunction(() => document.querySelector('.new-chat')?.disabled === false, undefined, { timeout: 120000 });
  evidence.appVersion = await app.evaluate(({ app: instance }) => instance.getVersion());

  const catalog = () => page.evaluate(() => window.desktop.capabilityCatalog());
  const mutate = (input) => page.evaluate((value) => window.desktop.capabilityMutate(value), input);

  const before = await catalog();
  const added = await mutate({ action: 'marketplace-add', source: marketRoot });
  assert.deepEqual(added.warnings ?? [], [], '加入本地市场不应产生警告');
  const discovered = await catalog();
  const entry = discovered.available.find((item) => item.name === plugin.id);
  assert.ok(entry, `市场没有发现 ${plugin.id}；实际发现：${discovered.available.map((item) => item.name).join(',') || '(空)'}`);
  evidence.discovered = true;

  const market = discovered.marketplaces.find((item) => item.kind === 'local' && item.name !== 'builtin');
  await mutate({ action: 'plugin-install', name: plugin.id, marketplace: market?.name ?? MARKETPLACE });
  const installed = (await catalog()).plugins.find((item) => item.id === plugin.id);
  assert.ok(installed, '安装后目录里应有该插件');
  assert.equal(installed.version, plugin.version);
  evidence.installed = installed.version;
  evidence.iconKind = installed.icon?.kind ?? null;

  const session = await page.evaluate(() => window.desktop.newIndependentSession());
  let server;
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    const summary = await page.evaluate((id) => window.desktop.summary(id), session.runtimeId).catch(() => null);
    server = summary?.mcp?.find((item) => item.name.startsWith(`${plugin.id}__`));
    if (server?.status === 'connected') break;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  evidence.mcpStatus = server?.status ?? 'missing';
  evidence.mcpToolCount = server?.toolCount ?? 0;
  assert.equal(server?.status === 'connected', true, `memory MCP 未连接：${JSON.stringify(server ?? null)}`);
  assert.equal(server.toolCount, expectedTools, `工具数应为 ${expectedTools}，实际 ${server.toolCount}`);

  const commands = await page.evaluate(async (id) => (await window.desktop.command('get_commands', undefined, id))?.commands ?? [], session.runtimeId);
  const names = commands.map((item) => item.name);
  evidence.skillsLoaded = names.filter((name) => name.startsWith('skill:memory-'));
  evidence.commandsLoaded = names.filter((name) => name === 'memory' || name === 'remember');
  assert.ok(evidence.skillsLoaded.length >= 2, `技能未加载：${names.join(',')}`);
  assert.ok(evidence.commandsLoaded.length >= 2, `命令未加载：${names.join(',')}`);

  await mutate({ action: 'plugin-remove', id: plugin.id });
  await mutate({ action: 'marketplace-remove', name: market?.name ?? MARKETPLACE });
  const after = await catalog();
  assert.deepEqual(after.plugins.map((item) => item.id).sort(), before.plugins.map((item) => item.id).sort());
  evidence.restoredBaseline = true;

  evidence.memoryHomeCreated = await access(memoryHome).then(() => true, () => false);
  assert.equal(evidence.memoryHomeCreated, false, '只启动服务、没有调用工具时不该创建默认记忆目录');

  evidence.passed = true;
  evidence.notCovered = [
    '模型实际调用 retain/recall 并落盘',
    '可信 profile/项目/会话根是否传入 MCP 子进程',
    '桌面入口与连接页（本插件未声明 desktop）',
  ];
  console.log(JSON.stringify(evidence, null, 2));
} finally {
  if (app) await closeApp(app).catch(() => {});
  await rm(profile, { recursive: true, force: true }).catch(() => {});
  if (!requestedMarket) await rm(temporaryMarket, { recursive: true, force: true }).catch(() => {});
}
