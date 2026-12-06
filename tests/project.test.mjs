import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve as resolvePath } from 'node:path';
import { projectSlug, resolveProject } from '../plugins/memory-hub/server/project.mjs';

const isWindows = process.platform === 'win32';

test('projectSlug matches the DFSC session directory convention', () => {
  // DFSC 的会话目录名由宿主用同一套规则生成，所以这里断言的是「与宿主对得上」，
  // 而不是某个固定字符串：Windows 上路径会被解析成带盘符的形式。
  if (isWindows) {
    assert.equal(projectSlug('D:\\AgentPrograms\\x'), '--D--AgentPrograms-x--');
    assert.equal(projectSlug('D:\\AgentPrograms\\DFSC Plugin'), '--D--AgentPrograms-DFSC Plugin--');
    assert.equal(projectSlug('D:/AgentPrograms/x/'), '--D--AgentPrograms-x--', 'trailing separator is ignored');
  } else {
    assert.equal(projectSlug('/home/u/proj'), '---home-u-proj--');
    assert.equal(projectSlug('/home/u/proj/'), '---home-u-proj--', 'trailing separator is ignored');
    assert.equal(projectSlug('/home/u/my project'), '---home-u-my project--', 'spaces are kept as-is');
  }
});

test('projectSlug keeps non-ASCII segments and folds separators to single dashes', () => {
  // 两边都要成立：中文原样保留，分隔符各折一个 '-'，首尾各补 '--'。
  const sample = isWindows ? 'D:\\项目\\子目录' : '/项目/子目录';
  const slug = projectSlug(sample);
  assert.match(slug, /^--.+--$/);
  assert.ok(slug.includes('项目'), `slug must keep the Chinese segment: ${slug}`);
  assert.ok(slug.includes('子目录'), `slug must keep the nested Chinese segment: ${slug}`);
  assert.ok(!/[\\/]/u.test(slug), `slug must not contain raw separators: ${slug}`);
});

test('resolveProject prefers the explicit argument', () => {
  const project = isWindows ? 'D:\\AgentPrograms\\x' : '/home/u/proj';
  const other = isWindows ? 'D:\\other' : '/home/u/other';
  const resolved = resolveProject({ project, env: { MEMORY_HUB_PROJECT: other } });
  assert.equal(resolved.slug, projectSlug(project));
  assert.equal(resolved.source, 'arg');
});

test('resolveProject falls back to the environment variable', () => {
  const project = isWindows ? 'D:\\AgentPrograms\\env-proj' : '/home/u/env-proj';
  const resolved = resolveProject({ env: { MEMORY_HUB_PROJECT: project } });
  assert.equal(resolved.slug, projectSlug(project));
  assert.equal(resolved.source, 'env');
});

test('resolveProject never guesses the project from session files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'memory-hub-project-'));
  try {
    const project = isWindows ? 'D:\\AgentPrograms\\demo' : '/home/u/demo';
    const dir = join(root, projectSlug(project));
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, '2026-11-02T00-00-00-000Z_b.jsonl'),
      JSON.stringify({ type: 'session', cwd: project }) + '\n');
    const resolved = resolveProject({ env: {}, sessionsRoot: root });
    assert.equal(resolved.root, null);
    assert.equal(resolved.slug, null);
    assert.equal(resolved.source, 'unresolved');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('resolveProject does not escape through a relative argument', () => {
  const resolved = resolveProject({ project: 'relative/dir', env: {} });
  assert.equal(resolved.root, null);
  assert.equal(resolved.slug, null);
  assert.equal(resolved.source, 'unresolved');
});

test('resolveProject rejects a relative environment project', () => {
  const resolved = resolveProject({ env: { MEMORY_HUB_PROJECT: 'relative/dir' } });
  assert.equal(resolved.root, null);
  assert.equal(resolved.slug, null);
  assert.equal(resolved.source, 'unresolved');
});
