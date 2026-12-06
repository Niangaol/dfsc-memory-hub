import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const read = (name) => readFile(join(root, name), 'utf8');

test('package, native manifest and MCP server expose the same version', async () => {
  const pkg = JSON.parse(await read('package.json'));
  const manifest = JSON.parse(await read('plugins/memory-hub/step.plugin.json'));
  const server = await read('plugins/memory-hub/server/memory-hub.mjs');
  const match = /const SERVER_VERSION = '([^']+)';/u.exec(server);
  assert.ok(match, 'MCP server must declare SERVER_VERSION');
  assert.equal(pkg.version, manifest.version);
  assert.equal(match[1], manifest.version);
});

test('README and changelog name the current resource version', async () => {
  const pkg = JSON.parse(await read('package.json'));
  const readme = await read('plugins/memory-hub/README.md');
  const changelog = await read('plugins/memory-hub/CHANGELOG.md');
  assert.ok(readme.includes(`资源版本 **${pkg.version}**`));
  assert.ok(changelog.includes(`## ${pkg.version}`));
});

test('the native description does not understate the tool count', async () => {
  const manifest = JSON.parse(await read('plugins/memory-hub/step.plugin.json'));
  assert.match(manifest.description, /八个/u);
  assert.doesNotMatch(manifest.description, /四个工具/u);
});
