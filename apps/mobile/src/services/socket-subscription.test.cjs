const assert = require('node:assert/strict');
const test = require('node:test');
const { subscribeWhenSocketReady } = require('./socket-subscription.ts');

function fakeSocket() {
  const handlers = new Map();
  return {
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event).add(handler);
    },
    off(event, handler) {
      handlers.get(event)?.delete(handler);
    },
    emit(event, data) {
      [...(handlers.get(event) ?? [])].forEach((h) => h(data));
    },
    count(event) {
      return handlers.get(event)?.size ?? 0;
    },
  };
}

function deferred() {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const tick = () => new Promise((res) => setImmediate(res));

test('registers the handler once the socket resolves and removes it on cleanup', async () => {
  const socket = fakeSocket();
  const received = [];
  const unsubscribe = subscribeWhenSocketReady(
    () => Promise.resolve(socket),
    'circle:wheel-spun',
    (data) => received.push(data),
  );
  await tick();
  assert.equal(socket.count('circle:wheel-spun'), 1);
  socket.emit('circle:wheel-spun', { wheelId: 'w1' });
  assert.deepEqual(received, [{ wheelId: 'w1' }]);
  unsubscribe();
  assert.equal(socket.count('circle:wheel-spun'), 0);
});

test('cleanup before the socket resolves: the late resolution registers nothing', async () => {
  const socket = fakeSocket();
  const gate = deferred();
  const unsubscribe = subscribeWhenSocketReady(
    () => gate.promise,
    'circle:wheel-spun',
    () => assert.fail('handler must never be registered'),
  );
  // Effect cleanup runs while getSocket() is still pending (e.g. the
  // user switches Circle before the socket is ready).
  unsubscribe();
  gate.resolve(socket);
  await tick();
  assert.equal(socket.count('circle:wheel-spun'), 0);
});

test('re-subscribing after cleanup does not accumulate duplicate handlers', async () => {
  const socket = fakeSocket();
  const getSocket = () => Promise.resolve(socket);
  const handler = () => {};
  const first = subscribeWhenSocketReady(getSocket, 'circle:wheel-spun', handler);
  await tick();
  first();
  const second = subscribeWhenSocketReady(getSocket, 'circle:wheel-spun', handler);
  await tick();
  assert.equal(socket.count('circle:wheel-spun'), 1);
  second();
  assert.equal(socket.count('circle:wheel-spun'), 0);
});

test('a null socket resolution is a no-op', async () => {
  const unsubscribe = subscribeWhenSocketReady(
    () => Promise.resolve(null),
    'circle:wheel-spun',
    () => assert.fail('handler must never run'),
  );
  await tick();
  unsubscribe();
});
