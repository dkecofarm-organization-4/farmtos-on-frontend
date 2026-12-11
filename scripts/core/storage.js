/**
 * LocalStorage persistence helpers and key constants.
 */
export const STORAGE_KEYS = {
  language: 'ft-language',
  fontLevel: 'ft-font09',
  installed: 'ft-installed',
  rulesPrefix: 'ft-rules07-',
  timings: 'ft-timings08',
  fertPolicies: 'ft-fert07',
  changes: 'ft-changes05',
  recipes: 'ft-recipes12',
  batch: 'ft-batch12',
  role: 'ft-role12',
  mapping: 'ft-mapping12',
  devicePolicies: 'ft-device12',
  aiRecommendations: 'ft-ai10',
  unitRates: 'ft-unit-rates14',
  qualityPrefix: 'ft-quality14-',
  fieldRecords: 'ft-field08',
  runs: 'ft-runs08',
  vPolicyPrefix: 'ft-ui-v1-policy-',
  workspaceNotes: 'ft-0829-settings',
  workspaceDecisionPrefix: 'ft-0829-decision-',
  aiLedger: 'ft-ui-ai-ledger',
  scoreCriteria: 'ft-score-criteria-ui',
  releaseApplies: 'ft-ui-release-applies',
};

export function readPreference(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function savePreference(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or privacy mode errors
  }
}
