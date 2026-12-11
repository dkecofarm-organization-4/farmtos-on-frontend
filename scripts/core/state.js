/**
 * Centralized application state and persistence mutators.
 */
import { readPreference, savePreference, STORAGE_KEYS } from './storage.js';
import { data, fontLevels, demoRoles, defaultPolicy, makeRules } from '../data/greenhouses.js';

const initialLanguage = readPreference(STORAGE_KEYS.language, 0);
const savedFontLevel = readPreference(STORAGE_KEYS.fontLevel, 2);
const savedRole = readPreference(STORAGE_KEYS.role, 'owner');
const initialPolicies = readPreference(STORAGE_KEYS.fertPolicies, {
  A: defaultPolicy('A'),
  B: defaultPolicy('B'),
});

export const state = {
  // Preferences & global UI
  language: [0, 1, 2].includes(initialLanguage) ? initialLanguage : 0,
  fontLevel: Number.isInteger(savedFontLevel) && fontLevels[savedFontLevel] ? savedFontLevel : 2,
  installed: readPreference(STORAGE_KEYS.installed, true),

  // Navigation & selection
  current: 'dashboard',
  alarmOrigin: null,
  supplyScreenId: null,
  selected: 1,
  message: '',
  activeFert: 'overview',
  activeSettings: 'display',
  eventTab: 'overviewHome',
  envTab: 'overviewHome',
  equipmentKind: 'vent',
  portfolio: { ai: 'overviewHome', health: 'overviewHome', economy: 'overviewHome' },

  // Access & control session
  control: false,
  acknowledged: false,
  dirty: false,
  demoRole: demoRoles.includes(savedRole) ? savedRole : 'owner',
  accessState: 'available',
  linkTest: 'notTested',

  // Climate controls
  climateMetric: 'temp',
  climatePeriod: '24',

  // Equipment rules, timings, policies, mappings
  rulesByHouse: new Map(
    data.map((house) => [
      house.id,
      readPreference(STORAGE_KEYS.rulesPrefix + house.id, makeRules()),
    ]),
  ),
  timings: readPreference(STORAGE_KEYS.timings, {}),
  assignments: readPreference(STORAGE_KEYS.mapping, {}),
  devicePolicies: readPreference(STORAGE_KEYS.devicePolicies, {}),
  copyResults: [],
  channel: 'west',

  // Fertigation & recipes
  policies: initialPolicies,
  fert: initialPolicies.A,
  fertDraft: { ...initialPolicies.A },
  recipes: readPreference(STORAGE_KEYS.recipes, {
    A: { ec: 1.8, ph: 5.8 },
    B: { ec: 2, ph: 5.9 },
  }),
  recipeId: 'A',
  batch: readPreference(STORAGE_KEYS.batch, null),
  checkPassed: true,
  supplyChecks: new Set(),

  // AI, scores, logs, runs, field inspections
  changes: readPreference(STORAGE_KEYS.changes, []),
  recommendations: readPreference(STORAGE_KEYS.aiRecommendations, {}),
  unitRates: readPreference(STORAGE_KEYS.unitRates, {}),
  fieldRecords: readPreference(STORAGE_KEYS.fieldRecords, []),
  runs: readPreference(STORAGE_KEYS.runs, []),
  aiLedger: readPreference(STORAGE_KEYS.aiLedger, {}) || {},
  aiPicked: {},
  filtersByScore: { health: {}, economy: {} },
  versionDrafts: readPreference(STORAGE_KEYS.scoreCriteria, {}) || {},

  // Dialog & V1 states
  activeDialog: null,
  vAccountLocked: false,
  vBenchRequested: false,
  vLamp: false,
  vBenchTarget: null,
  vManualState: new Map(),
  vOutputState: new Map(),

  // Workspace-0829 & release draft states
  workspaceNotes: readPreference(STORAGE_KEYS.workspaceNotes, {}) || {},
  workspaceSelection: {},
  workspaceFilters: {},
  uninstalledNotice: null,
  applyHistory: readPreference(STORAGE_KEYS.releaseApplies, {}) || {},
  releaseDraft: null,
  releaseDeferred: null,
};

export const houseRules = () => state.rulesByHouse.get(state.selected);
export const deviceKey = () => `${state.selected}/${state.equipmentKind}`;
export const timingKey = () => `${state.selected}/vent1/${state.channel}`;
export const inspection = () => state.fieldRecords[0];
export const alarmOpen = () => inspection()?.result !== 'fieldClosed';
export const permitLeave = () => !state.dirty;
export const supplyZone = () => data[state.selected - 1].zone;
export const supplyJobs = () =>
  state.runs.filter((job) => job.area === 'fert' && job.zone === supplyZone());
export const supplyChecked = () => state.supplyChecks.has(supplyZone());
export const scoreKey = (group) => `${group}/${state.selected}`;
export const workspaceFilterKey = (id) => `${state.selected}/${id}`;
export const vPolicy = () => readPreference(STORAGE_KEYS.vPolicyPrefix + state.fert.zone, {});

export function usePolicy(zone) {
  state.fert = state.policies[zone] || state.policies.A;
  state.fertDraft = { ...state.fert };
}

export function addChange(key, detail = '') {
  state.changes = [{ key, detail, time: new Date().toISOString() }, ...state.changes].slice(0, 10);
  savePreference(STORAGE_KEYS.changes, state.changes);
}

export function inFlight(area) {
  return state.runs.find(
    (job) =>
      job.area === area &&
      ['accepted', 'running'].includes(job.status) &&
      (area === 'fert' || job.house === state.selected),
  );
}

export function recordRun(area, kind, status, time) {
  const target =
    area === 'fert'
      ? { zone: state.fert.zone, quantity: state.fert.quantity, method: state.fert.method }
      : { house: state.selected };
  state.runs = [
    { area, kind, status, time, date: new Date().toISOString(), ...target },
    ...state.runs,
  ].slice(0, 40);
  savePreference(STORAGE_KEYS.runs, state.runs);
}

export function setRun(job, status, time) {
  job.status = status;
  job.changed = time;
  savePreference(STORAGE_KEYS.runs, state.runs);
}

export function proposalState() {
  return state.recommendations[state.selected] || { state: 'review', updated: '—' };
}
