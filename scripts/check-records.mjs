#!/usr/bin/env node
import { readFile } from 'node:fs/promises';

const defaultApiUrl = 'https://is201-api.brtly.ph/api/v1/is201/data';
const placeholders = new Set(['description', 'description here', 'accuracy', 'interpretation']);
const emptyValues = new Set(['', 'na', 'n/a']);

async function loadRecords(source) {
  if (/^https?:\/\//i.test(source)) {
    const response = await fetch(source, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${source}`);
    return response.json();
  }
  return JSON.parse(await readFile(source, 'utf8'));
}

function normalize(value) {
  return String(value ?? '').trim().toLowerCase();
}

function checkRecords(records) {
  if (!Array.isArray(records)) {
    throw new Error('Expected records JSON to be an array.');
  }

  const failures = [];
  const variables = new Map();
  const indicators = new Map();

  for (const record of records) {
    if (!record?.id || !record.data) continue;
    if (record.kind === 'variables') {
      const options = Array.isArray(record.data.options)
        ? record.data.options.filter(option => option?.id && option.label)
        : [];
      variables.set(record.id, { ...record.data, id: record.id, options });
      const desc = normalize(record.data.description);
      if (!desc || placeholders.has(desc)) {
        failures.push(`Placeholder or empty variable description: ${record.data.name ?? record.id} (${record.id}) -> "${record.data.description ?? ''}"`);
      }
    }
    if (record.kind === 'indicators') {
      indicators.set(record.id, { ...record.data, id: record.id });
      const desc = normalize(record.data.description);
      const interp = normalize(record.data.interpretation);
      if (!desc || placeholders.has(desc)) {
        failures.push(`Placeholder or empty indicator description: ${record.data.name ?? record.id} (${record.id}) -> "${record.data.description ?? ''}"`);
      }
      if (!interp || placeholders.has(interp)) {
        failures.push(`Placeholder or empty indicator interpretation: ${record.data.name ?? record.id} (${record.id}) -> "${record.data.interpretation ?? ''}"`);
      }
    }
  }

  const optionHasRule = new Map();
  const variablesWithRules = new Set();
  const seenRuleKeys = new Map();
  const distinctInteractionVarPairs = new Set();
  const seenInteractionKeys = new Map();

  let ruleCount = 0;
  let interactionCount = 0;

  for (const record of records) {
    if (!record?.data || !['rules', 'interactions'].includes(record.kind)) continue;
    const data = record.data;
    const conditions = record.kind === 'interactions'
      ? [{ variable: data.variable, option: data.option }, { variable: data.variable2, option: data.option2 }]
      : [{ variable: data.variable, option: data.option }];

    let valid = true;
    if (!indicators.has(data.indicator)) {
      failures.push(`Unresolved indicator on ${record.kind} ${record.id}: ${data.indicator}`);
      valid = false;
    }
    if (data.delta == null || data.delta === '' || !Number.isFinite(Number(data.delta))) {
      failures.push(`Invalid delta on ${record.kind} ${record.id}: ${data.delta}`);
      valid = false;
    }
    for (const condition of conditions) {
      const variable = variables.get(condition?.variable);
      if (!variable || !variable.options.some(choice => choice.id === condition.option)) {
        failures.push(`Unresolved variable/option on ${record.kind} ${record.id}: ${condition?.variable} / ${condition?.option}`);
        valid = false;
      }
    }
    if (new Set(conditions.map(condition => condition?.variable)).size !== conditions.length) {
      failures.push(`Same variable used twice on ${record.kind} ${record.id}`);
      valid = false;
    }

    if (emptyValues.has(normalize(data.evidence))) {
      failures.push(`Missing or "na" evidence on ${record.kind} ${record.id} (author: ${data.author ?? 'unknown'})`);
    }
    if (emptyValues.has(normalize(data.limitations))) {
      failures.push(`Missing or "na" limitations on ${record.kind} ${record.id} (author: ${data.author ?? 'unknown'})`);
    }

    if (!valid) continue;

    const delta = Number(data.delta);
    if (record.kind === 'rules') {
      ruleCount++;
      variablesWithRules.add(data.variable);
      const optKey = `${data.variable}:${data.option}`;
      if (delta !== 0) optionHasRule.set(optKey, true);

      const ruleKey = `${data.variable}:${data.option}->${data.indicator}`;
      if (seenRuleKeys.has(ruleKey)) {
        const variableName = variables.get(data.variable).name;
        const optionLabel = variables.get(data.variable).options.find(o => o.id === data.option).label;
        const indicatorName = indicators.get(data.indicator).name;
        failures.push(`Duplicate rule (${variableName}: ${optionLabel} -> ${indicatorName}): ${seenRuleKeys.get(ruleKey)} and ${record.id}`);
      } else {
        seenRuleKeys.set(ruleKey, record.id);
      }
    } else {
      interactionCount++;
      const varPairKey = [data.variable, data.variable2].sort().join('|');
      distinctInteractionVarPairs.add(varPairKey);

      const condKey = conditions
        .map(({ variable: varId, option: optId }) => `${varId}:${optId}`)
        .sort()
        .join('|');
      const fullKey = `${condKey}->${data.indicator}`;
      if (seenInteractionKeys.has(fullKey)) {
        failures.push(`Duplicate or mirror interaction pair (${fullKey}): ${seenInteractionKeys.get(fullKey)} and ${record.id}`);
      } else {
        seenInteractionKeys.set(fullKey, record.id);
      }
    }
  }

  if (variablesWithRules.size < 5) {
    failures.push(`Expected at least 5 variables with rules, found ${variablesWithRules.size}.`);
  }

  for (const variableId of variablesWithRules) {
    const variable = variables.get(variableId);
    for (const option of variable.options) {
      if (!optionHasRule.get(`${variableId}:${option.id}`)) {
        failures.push(`Option changes no score on variable with rules: ${variable.name} -> ${option.label}`);
      }
    }
  }

  if (distinctInteractionVarPairs.size < 4) {
    failures.push(`Expected at least 4 distinct interaction variable pairs, found ${distinctInteractionVarPairs.size}.`);
  }

  return {
    summary: {
      total: records.length,
      variables: variables.size,
      variablesWithRules: variablesWithRules.size,
      indicators: indicators.size,
      rules: ruleCount,
      interactions: interactionCount,
      distinctInteractionPairs: distinctInteractionVarPairs.size
    },
    failures
  };
}

const source = process.argv[2] ?? defaultApiUrl;
const records = await loadRecords(source);
const { summary, failures } = checkRecords(records);

console.log(`Checked ${source}`);
console.log(`Summary: ${summary.total} records (${summary.variables} variables, ${summary.variablesWithRules} with rules, ${summary.indicators} indicators, ${summary.rules} rules, ${summary.interactions} interactions across ${summary.distinctInteractionPairs} distinct variable pairs).`);

if (failures.length) {
  console.error(`\nFound ${failures.length} issue(s):`);
  for (const issue of failures) {
    console.error(`- ${issue}`);
  }
  process.exit(1);
}

console.log('All record checks passed.');
