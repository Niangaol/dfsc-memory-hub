/**
 * project.mjs — 决定一条记忆属于哪个项目
 *
 * 项目身份只接受显式参数或宿主/自动化显式提供的环境变量。
 * 不再从“最近修改的会话”猜项目：多开会话时它会读到别人的工作区，
 * 项目记忆必须失败关闭，不能退回共享库。
 */
import path from 'node:path';

export function projectSlug(absPath) {
  // 与 DFSC 的会话目录逐字符一致：每个路径分隔符各折成一个 '-'（连续两个分隔符
  // 产生两个 '-'），空格等其它字符原样保留，再首尾包 '--'。
  const normalized = path.resolve(String(absPath)).replace(/[\\/]+$/u, '');
  return `--${normalized.replace(/[\\/:]/gu, '-')}--`;
}

function absolute(value) {
  const text = String(value ?? '').trim().replace(/^["']|["']$/gu, '');
  if (!text) return null;
  if (!path.isAbsolute(text)) return null;
  return path.normalize(text);
}

export function resolveProject({ project, env = process.env } = {}) {
  const fromArg = absolute(project);
  if (fromArg) return { root: fromArg, slug: projectSlug(fromArg), source: 'arg' };
  const fromEnv = absolute(env?.MEMORY_HUB_PROJECT);
  if (fromEnv) return { root: fromEnv, slug: projectSlug(fromEnv), source: 'env' };
  return { root: null, slug: null, source: 'unresolved' };
}
