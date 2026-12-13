const recordsCacheKey = 'is201.records';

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

async function fetchRecordList(url) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Could not load records: HTTP ${response.status}`);
  const records = await response.json();
  if (!Array.isArray(records)) throw new Error('Expected a list of model records.');
  rememberRecords(records);
  return records;
}

function refreshRecords() {
  return fetchRecordList('records.json');
}
