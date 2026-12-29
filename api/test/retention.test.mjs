import assert from 'node:assert/strict';
import { test } from 'node:test';
import { purgeOldMessages } from '../src/retention.js';

function setup(purgeOld) {
  const logs = [];
  return { logs, run: () => purgeOldMessages({ database: { purgeOld }, log: (...entry) => logs.push(entry) }) };
}

test('logs how many messages were deleted, and does not wait forever', async (t) => {
  const timeout = t.mock.method(AbortSignal, 'timeout');
  const { run, logs } = setup(async (signal) => (signal instanceof AbortSignal ? 3 : assert.fail('no signal')));
  await run();
  assert.deepEqual(logs, [[null, 'purged:3']]);
  assert.deepEqual(timeout.mock.calls.map((call) => call.arguments), [[15_000]]);
});

test('a failure is visible and logged, but without the original error', async () => {
  const cases = [
    [Object.assign(new Error('postgresql://app_writer:password@db.example.com'), { code: '42883' }), '42883'],
    [new Error('fetch failed: db.example.com'), 'unreachable'],
  ];
  for (const [error, code] of cases) {
    const { run, logs } = setup(async () => { throw error; });
    await assert.rejects(run, (thrown) => {
      assert.equal(thrown.message, `Purge failed: ${code}`);
      assert.equal(thrown.cause, undefined);
      return true;
    });
    assert.deepEqual(logs, [[null, `purge_failed:${code}`]]);
  }
});
