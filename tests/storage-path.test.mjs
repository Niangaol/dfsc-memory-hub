import test from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { defaultHome } from '../plugins/memory-hub/server/store.mjs';

test('MEMORY_HUB_HOME remains the explicit escape hatch', () => {
  const override = join(tmpdir(), 'memory-hub-custom-home');
  assert.equal(resolve(defaultHome({ MEMORY_HUB_HOME: override })), resolve(override));
});

test('default memory home lives in the platform user-data directory', () => {
  const env = {
    APPDATA: join(tmpdir(), 'memory-hub-roaming'),
    XDG_DATA_HOME: join(tmpdir(), 'memory-hub-xdg'),
    HOME: join(tmpdir(), 'memory-hub-home'),
  };
  const home = resolve(defaultHome(env));
  let expected;
  if (process.platform === 'win32') expected = resolve(env.APPDATA, 'dfsc-memory-hub');
  else if (process.platform === 'darwin') expected = resolve(env.HOME, 'Library', 'Application Support', 'dfsc-memory-hub');
  else expected = resolve(env.XDG_DATA_HOME, 'dfsc-memory-hub');
  assert.equal(home, expected);
  assert.ok(!home.includes('.stepcode'), 'default memory data must not live in the daily config directory');
});

test('POSIX default memory home respects an isolated HOME', () => {
  if (process.platform === 'win32') return;
  const env = { HOME: join(tmpdir(), 'memory-hub-isolated-home') };
  const home = resolve(defaultHome(env));
  const expected = process.platform === 'darwin'
    ? resolve(env.HOME, 'Library', 'Application Support', 'dfsc-memory-hub')
    : resolve(env.HOME, '.local', 'share', 'dfsc-memory-hub');
  assert.equal(home, expected);
});
