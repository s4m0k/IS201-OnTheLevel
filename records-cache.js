const recordsCacheKey = 'is201.records.v3';
const bundledSnapshotUrl = 'data/records-snapshot.json';
const apiFetchTimeoutMs = 5000;

function readCachedRecords() {
  try {
    return JSON.parse(localStorage.getItem(recordsCacheKey));
  } catch {
    return null;
  }
}

function rememberRecords(records) {
  try {
    localStorage.setItem(recordsCacheKey, JSON.stringify(records));
  } catch (error) {
    console.warn('Could not save records locally:', error.message);
  }
}

async function fetchModelFromUrl(url, label, { remember = false, timeoutMs = 0 } = {}) {
  const options = { cache: 'no-store' };
  let timer;
  if (timeoutMs > 0 && typeof AbortController === 'function') {
    const controller = new AbortController();
    options.signal = controller.signal;
    timer = setTimeout(() => controller.abort(), timeoutMs);
  }
  try {
    const response = await fetch(url, options);
    if (!response.ok) throw new Error(`Could not load ${label}: HTTP ${response.status}`);
    const records = await response.json();
    const model = modelFromRecords(records);
    if (!model) throw new Error(`${label} did not return a usable model.`);
    if (remember) rememberRecords(records);
    return model;
  } finally {
    clearTimeout(timer);
  }
}

function refreshModel() {
  const path = '/api/v1/is201/data';
  const apiUrl = location.origin === 'https://onthelevel.brtly.ph'
    ? path
    : `https://is201-api.brtly.ph${path}`;
  return fetchModelFromUrl(apiUrl, 'API records', { remember: true, timeoutMs: apiFetchTimeoutMs });
}

function loadBundledModel() {
  return fetchModelFromUrl(bundledSnapshotUrl, 'bundled snapshot');
}
