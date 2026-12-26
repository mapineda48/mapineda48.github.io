import assert from 'node:assert/strict';
import { test } from 'node:test';
import { purgeOldMessages } from '../src/retention.ts';

function setup(purgeOld) {
  const logs = [];
  const waits = [];
  const timeout = (ms) => {
    waits.push(ms);
    return new AbortController().signal;
  };
  return { logs, waits, run: () => purgeOldMessages({ database: { purgeOld }, timeout, log: (...entry) => logs.push(entry) }) };
}

test('logs how many messages were deleted, within the time of the host', async () => {
  const { run, logs, waits } = setup(async (signal) => (signal instanceof AbortSignal ? 3 : assert.fail('no signal')));
  await run();
  assert.deepEqual(logs, [[null, 'purged:3']]);
  assert.equal(waits.length, 1);
  assert.ok(waits[0] < 30_000);
});

test('a failure is visible, but without the original error', async () => {
  const cases = [
    [Object.assign(new Error('postgresql://app_writer:password@db.example.com'), { code: '42883' }), 'Purge failed: 42883'],
    [new Error('fetch failed: db.example.com'), 'Purge failed: unreachable'],
  ];
  for (const [error, message] of cases) {
    const { run, logs } = setup(async () => { throw error; });
    await assert.rejects(run, (thrown) => {
      assert.equal(thrown.message, message);
      assert.equal(thrown.cause, undefined);
      return true;
    });
    assert.deepEqual(logs, []);
  }
});
