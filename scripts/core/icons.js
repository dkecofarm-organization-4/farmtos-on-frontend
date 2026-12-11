/**
 * Inline SVG icon paths, key-to-icon mapping, and automatic heading decorator.
 */
import { state } from './state.js';
import { words, t } from './i18n.js';
import { name } from './format.js';
import { data } from '../data/greenhouses.js';

export const paths = {
  home: 'M3 10l9-7 9 7v10H3z M9 20v-6h6v6',
  climate: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0z M12 8v9',
  equipment: 'M4 5h16v14H4z M12 5v14 M8 11l-2 1 2 1 M16 11l2 1-2 1',
  water: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13z',
  alarm: 'M12 3l10 17H2z M12 9v5 M12 17h.01',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 3',
  settings: 'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M15 10v4 M10 16v4',
  shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z M8 12l3 3 5-6',
  graph: 'M3 3v18h18 M6 16l5-5 4 2 5-7',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',
  ai: 'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
  lab: 'M9 3h6 M10 3v7l-6 9c-.4.7.1 2 1 2h14c.9 0 1.4-1.3 1-2l-6-9V3 M8 15h8',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2',
  network: 'M4 7a13 13 0 0 1 16 0 M7 11a8 8 0 0 1 10 0 M10 15a3 3 0 0 1 4 0 M12 19h.01',
  list: 'M8 5h13 M8 12h13 M8 19h13 M3 5h.01 M3 12h.01 M3 19h.01',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M2 12h20 M12 2c-5 5-5 15 0 20 5-5 5-15 0-20',
};

const iconKinds = {
  home: ['dashboard', 'house', 'overviewHome', 'zone', 'zones', 'noZone', 'copyTargets'],
  climate: [
    'environment',
    'climate',
    'temp',
    'root',
    'goal',
    'observed',
    'sensorCount',
    'climateDetail',
    'heating',
    'humidityBalance',
    'vRoot',
  ],
  equipment: [
    'equipment',
    'vent',
    'side',
    'curtain',
    'mode',
    'equipmentCount',
    'controllerMap',
    'hardware',
    'ventDetail',
    'editMapping',
    'valves',
    'allDevices',
    'thermal',
    'fan',
    'travelChannel',
    'vLab',
    'vManual',
  ],
  water: [
    'irrigation',
    'tank',
    'waiting',
    'sharedUnit',
    'overview',
    'delivery',
    'next',
    'byVolume',
    'rain',
    'accSolar',
    'batchStart',
    'tanks',
    'waterUse',
    'vCycle',
    'vDrain',
  ],
  alarm: [
    'events',
    'alert',
    'last',
    'alertCenter',
    'alarmActive',
    'stillActive',
    'blocked',
    'openRecord',
    'vAlarm',
  ],
  clock: [
    'schedule',
    'rule',
    'history',
    'alarmHistory',
    'eventHistory',
    'changes',
    'deviceHistory',
    'timeline',
    'climateHistory',
    'timing',
    'aiHistory',
    'queue',
  ],
  settings: [
    'settings',
    'operating',
    'operation',
    'systemConfig',
    'criteria',
    'display',
    'editPolicy',
    'strategyCopy',
    'copyScope',
    'aux',
    'editing',
    'vBackup',
    'vPlan',
  ],
  shield: [
    'health',
    'session',
    'check',
    'diagnosis',
    'calibration',
    'active',
    'readonly',
    'maintenance',
    'quality',
    'safetyCheck',
    'fieldReport',
    'beforeStart',
    'confirmAccess',
    'vSession',
    'vAccount',
  ],
  graph: [
    'economy',
    'trend',
    'indicators',
    'actual',
    'setpoint',
    'result',
    'unitRates',
    'strategy',
    'metric',
    'energyUse',
    'co2Use',
    'runProgress',
  ],
  sun: ['weather', 'weatherDetail', 'sharedWeather', 'air', 'solar', 'lightBalance'],
  ai: ['ai', 'approvals', 'execution', 'noAI', 'recommendation'],
  lab: [
    'recipe',
    'recipes',
    'mix',
    'sensors',
    'qualityFeedback',
    'editRecipe',
    'production',
    'recipeDetail',
    'productionBatch',
  ],
  user: ['users', 'login', 'operator', 'role'],
  network: [
    'system',
    'systemStatus',
    'connected',
    'local',
    'connectionScenario',
    'connection',
    'vService',
  ],
  list: ['command', 'more', 'copyResult', 'previewCopy', 'recipeRegister', 'evidence'],
  globe: ['lang'],
};

export const icons = Object.fromEntries(
  Object.entries(iconKinds).flatMap(([icon, keys]) => keys.map((key) => [key, icon])),
);

export const svg = (type) =>
  `<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${
    paths[type] || paths.list
  }"/></svg>`;

export function labelIcon(value) {
  const key = Object.keys(icons).find((k) => words[k]?.[state.language] === value);
  if (key) return icons[key];
  if (data.some((h) => name(h.id) === value)) return 'home';
  if (value.startsWith(`${t('rule')} `)) return 'clock';
  const first = Object.keys(icons).find(
    (k) => words[k] && (value.startsWith(`${t(k)} · `) || value.endsWith(` · ${t(k)}`)),
  );
  if (first) return icons[first];
  return 'list';
}

export function decorateHeadings() {
  document.querySelectorAll('#view h1,#view h2,#view h3').forEach((node) => {
    const icon = svg(labelIcon(node.textContent.trim()));
    node.insertAdjacentHTML('afterbegin', icon);
  });
}
