const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const apiUrl = 'https://is201-api.brtly.ph/api/v1/is201/data';
const snapshotUrl = 'data/records-snapshot.json';

function records(baseline) {
  return [
    { id: 'policy', kind: 'variables', data: { options: [{ id: 'on', label: 'On' }] } },
    { id: 'trust', kind: 'indicators', data: { baseline } }
  ];
}

async function visit(storage, responses) {
  const context = vm.createContext({
    AbortController,
    clearTimeout,
    setTimeout: (callback, ms) => setTimeout(callback, Math.min(ms, 20)),
    console: { warn() {} },
    location: { origin: 'https://sherwind.github.io' },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value))
    },
    async fetch(url, { signal } = {}) {
      const body = responses.get(url);
      if (!body) throw new TypeError('Failed to fetch');
      if (typeof body === 'function') return body(signal);
      return { ok: true, status: 200, json: async () => body };
    }
  });
  for (const file of ['records-cache.js', 'model-data.js']) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    vm.runInContext(source, context, { filename: file });
  }
  const model = await vm.runInContext('loadModel()', context);
  return model.indicators.get('trust').baseline;
}

test('a failed refresh shows the bundled snapshot without saving it, so a refreshed snapshot shows next visit', async () => {
  const storage = new Map();
  assert.equal(await visit(storage, new Map([[snapshotUrl, records(80)]])), 80);
  assert.equal(storage.size, 0);
  assert.equal(await visit(storage, new Map([[snapshotUrl, records(60)]])), 60);
});

test('live records are saved and shown when a later refresh fails', async () => {
  const storage = new Map();
  const live = new Map([[apiUrl, records(70)], [snapshotUrl, records(80)]]);
  assert.equal(await visit(storage, live), 70);
  assert.equal(await visit(storage, new Map([[snapshotUrl, records(80)]])), 70);
});

test('a stalled API response is aborted after the timeout and the bundled snapshot shows', { timeout: 1000 }, async () => {
  let apiSignal;
  const stalled = signal => {
    apiSignal = signal;
    const body = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
    return { ok: true, status: 200, json: () => body };
  };
  assert.equal(await visit(new Map(), new Map([[apiUrl, stalled], [snapshotUrl, records(80)]])), 80);
  assert.equal(apiSignal.aborted, true);
});
