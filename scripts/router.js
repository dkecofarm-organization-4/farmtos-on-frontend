/**
 * Unified view registry, render pipeline, and navigation helpers.
 * Consolidates base render, V1 post-render hooks, and Workspace-0829 shell without monkey-patching.
 */
import { state, alarmOpen, usePolicy } from './core/state.js';
import { hooks } from './core/hooks.js';
import { locales, t, workspaceLabel } from './core/i18n.js';
import { name } from './core/format.js';
import { icons, svg, decorateHeadings } from './core/icons.js';
import { data, fontLevels } from './data/greenhouses.js';
import {
  workspaceGroups,
  supplyScreens,
  nativeEnv,
  nativeSupply,
  nativeEvent,
  nativeSettings,
  nativeDevice,
} from './data/workspaces.js';
import {
  btn,
  heading,
  overviewLabel,
  houseBar,
  subPanel,
  eventRows,
  vAction,
  vActions,
} from './components/ui.js';
import { insertIntegrityPanel } from './components/integrity-panel.js';
import { dashboard } from './views/dashboard.js';
import { climateView } from './views/environment.js';
import {
  equipment,
  deviceDirectory,
  detailEquipment,
  schedule,
  strategyView,
  strategyCopy,
} from './views/equipment.js';
import { irrigation } from './views/irrigation.js';
import { aiLegacyView } from './views/ai.js';
import { scoreLegacyView } from './views/scores.js';
import { eventView } from './views/events.js';
import { settings } from './views/settings.js';
import { access } from './views/access.js';
import {
  vRoot,
  vManual,
  vService,
  vAccount,
  releaseBench,
  vBackup,
  vAlarm,
  vDrain,
  vCycle,
  vPlan,
} from './views/v1-screens.js';
import { workspaceMarkup } from './views/workspace-shell.js';

export const views = {
  dashboard,
  environment: climateView,
  equipment,
  deviceDirectory,
  strategyCopy,
  ventStrategy: () => btn('vent', 'ventDetail') + heading('strategy') + strategyView(),
  ventDetail: detailEquipment,
  schedule,
  irrigation,
  events: eventView,
  settings,
  login: access,
  deviceHistory: () =>
    btn('backEquipment', 'equipment') +
    heading('deviceHistory') +
    overviewLabel() +
    subPanel(
      t(state.equipmentKind),
      state.selected === 2 && state.equipmentKind === 'vent' ? eventRows() : t('noEvents'),
    ),
  ai: aiLegacyView,
  health: () => scoreLegacyView('health'),
  economy: () => scoreLegacyView('economy'),
  vRoot,
  vManual,
  vService,
  vAccount,
  vLab: releaseBench,
  vBackup,
  vAlarm,
  vDrain,
  vCycle,
  vPlan,
};

export function workspaceGroup() {
  return (
    {
      ventDetail: 'equipment',
      deviceDirectory: 'equipment',
      deviceHistory: 'equipment',
      schedule: 'equipment',
      ventStrategy: 'equipment',
      strategyCopy: 'equipment',
      vManual: 'equipment',
      vPlan: 'irrigation',
      vDrain: 'irrigation',
      vCycle: 'irrigation',
      vAlarm: 'events',
      vRoot: 'environment',
      vAccount: 'settings',
      vService: 'settings',
      vLab: 'settings',
      vBackup: 'settings',
    }[state.current] || state.current
  );
}

export function workspaceId() {
  if (state.current === 'settings') return nativeSettings[state.activeSettings];
  if (state.current === 'environment') return nativeEnv[state.envTab];
  if (state.current === 'irrigation') return state.supplyScreenId ?? nativeSupply[state.activeFert];
  if (state.current === 'events') return nativeEvent[state.eventTab];
  if (state.current === 'ventDetail') return nativeDevice[state.equipmentKind];
  if (state.current === 'ai') {
    return { overviewHome: 10, approvals: 9, execution: 8, aiHistory: 7 }[state.portfolio.ai];
  }
  if (state.current === 'health') {
    return { overviewHome: 20, indicators: 19, criteria: 18, timeline: 17 }[state.portfolio.health];
  }
  if (state.current === 'economy') {
    return { overviewHome: 6, indicators: 5, criteria: 3, unitRates: 4, timeline: 2 }[state.portfolio.economy];
  }
  return {
    dashboard: 44,
    equipment: 53,
    deviceDirectory: 53,
    deviceHistory: 45,
    schedule: 1,
    ventStrategy: 1,
    strategyCopy: 1,
  }[state.current];
}

function renderBase() {
  document.documentElement.lang = locales[state.language];
  const scale = fontLevels[state.fontLevel].percent / 100;
  document.documentElement.style.fontSize = `${17 * scale}px`;
  document.documentElement.style.setProperty('--type-shift', `${17 * (scale - 1)}px`);
  document.documentElement.style.setProperty('--card-extra', `${Math.max(0, Math.round(460 * (scale - 1)))}px`);

  const navKeys = [
    'dashboard',
    'environment',
    'equipment',
    ...(state.installed ? ['irrigation'] : []),
    'ai',
    'health',
    'economy',
    'events',
    'settings',
    'login',
  ];
  document.querySelector('#nav').innerHTML = navKeys
    .map(
      (key) =>
        `<button type="button" data-page="${key}" ${
          key === workspaceGroup() ? 'aria-current="page"' : ''
        }>${svg(icons[key])}${t(key)}</button>`,
    )
    .join('');

  document.querySelector('#top').innerHTML = `<div><strong>${t('farm')}</strong><div class="muted demo">${t(
    'demo',
  )}</div></div><div class="actions">
    <button type="button" class="btn global-alert" ${alarmOpen() ? 'data-vaction="alert"' : 'data-page="events" data-house="2"'}>${svg('alarm')}${
      alarmOpen() ? `${t('alertCenter')} · ${name(2)}` : t('noActive')
    }</button>
    <button type="button" class="btn" data-page="login">${svg('shield')}${t(
      state.control ? 'active' : 'readonly',
    )}</button>
    <label>${svg('globe')}${t('lang')} <select id="language">${['한국어', 'English', 'Русский']
      .map((label, i) => `<option value="${i}" ${i === state.language ? 'selected' : ''}>${label}</option>`)
      .join('')}</select></label>
  </div>`;

  document.querySelector('#view').innerHTML =
    (state.current === 'dashboard'
      ? houseBar()
      : `<p class="scope-tag">${svg('home')}${name(state.selected)} <button type="button" class="btn" data-page="dashboard">${t(
          'changeHouse',
        )}</button></p>`) + views[state.current]();

  decorateHeadings();
}

export function render() {
  if (!state.installed && ['irrigation', 'vDrain', 'vCycle', 'vPlan'].includes(state.current)) {
    state.current = 'dashboard';
  }
  const group = workspaceGroup();
  const inspectingVent = state.current === 'ventDetail' && state.equipmentKind === 'vent';
  if (state.selected !== 2 || (group !== 'events' && !inspectingVent)) state.alarmOrigin = null;
  const previousPanel = document.querySelector('#view > .ws-native');
  const configDraft = state.releaseDraft?.isConnected ? state.releaseDraft : null;
  const timingDraft = state.dirty ? previousPanel?.querySelector('#timing') : null;
  renderBase();
  const id = workspaceId();
  if (!id || !workspaceGroups[group]) return;

  const view = document.querySelector('#view');
  const original = document.createElement('details');
  original.className = 'ws-native';
  original.dataset.workspaceKey = `${state.selected}/${state.current}/${id}`;
  const sameWorkspace = previousPanel?.dataset.workspaceKey === original.dataset.workspaceKey;
  const label = document.createElement('summary');
  label.textContent = workspaceLabel(
    'V1 조작·설정 및 상세',
    'V1 controls, settings and details',
    'Управление и настройки V1',
  );
  original.append(label);
  const hasCopyResults = state.current === 'strategyCopy' && state.lastCopyAttempt?.sourceId === state.selected;
  const showControls = state.dirty || state.current === 'ventDetail' ||
    (state.current === 'irrigation' && ['delivery', 'operation'].includes(state.activeFert));
  original.open = hasCopyResults ||
    (sameWorkspace ? previousPanel.open : showControls && !!view.querySelector('form,button[data-command]'));

  const scope = view.firstElementChild;
  const nodes = Array.from(view.childNodes);
  for (const node of nodes) {
    if (node !== scope) original.append(node);
  }

  if (state.alarmOrigin && state.current === 'events') {
    view.insertAdjacentHTML('beforeend', vActions(vAction('return', 'vReturn')));
  }
  view.insertAdjacentHTML('beforeend', workspaceMarkup(id, group));
  insertIntegrityPanel(id);

  if (
    !['ai', 'health', 'economy'].includes(group) &&
    !supplyScreens.includes(id) &&
    !(id === 52 && state.current === 'ventDetail')
  ) {
    view.append(original);
  }

  // Reattach only the unsaved editors. Other controls keep their freshly rendered state.
  if (sameWorkspace && configDraft?.dataset.configKey) {
    const replacement = view.querySelector('[data-release-config]');
    if (replacement?.dataset.configKey === configDraft.dataset.configKey) replacement.replaceWith(configDraft);
  }
  if (sameWorkspace && timingDraft) {
    const replacement = original.querySelector('#timing');
    if (replacement?.dataset.timingKey === timingDraft.dataset.timingKey) replacement.replaceWith(timingDraft);
  }
}

export function vNavigate(view, tab) {
  state.supplyScreenId = null;
  state.current = view;
  if (view === 'settings') state.activeSettings = tab;
  if (view === 'events') state.eventTab = tab;
  if (view === 'irrigation') state.activeFert = tab;
  render();
  window.scrollTo(0, 0);
}

export function openAlarm(view) {
  if (!state.alarmOrigin) {
    state.alarmOrigin = {
      current: state.current,
      selected: state.selected,
      envTab: state.envTab,
      eventTab: state.eventTab,
      activeFert: state.activeFert,
      activeSettings: state.activeSettings,
      equipmentKind: state.equipmentKind,
      supplyScreenId: state.supplyScreenId,
    };
  }
  state.selected = 2;
  vNavigate(view, 'alarmActive');
  document.querySelector('#workspace-0829 h1, #view h1')?.focus();
}

export function returnFromAlarm() {
  if (!state.alarmOrigin) return;
  Object.assign(state, state.alarmOrigin);
  state.alarmOrigin = null;
  render();
  document.querySelector('#workspace-0829 h1, #view h1')?.focus();
}

export function workspaceNavigate(id) {
  state.uninstalledNotice = null;
  const entry = (map) => Object.keys(map).find((key) => map[key] === id);
  state.supplyScreenId = null;

  if (workspaceGroups.environment.includes(id)) {
    state.current = 'environment';
    state.envTab = entry(nativeEnv);
  } else if (id === 44) {
    state.current = 'dashboard';
  } else if (id === 53) {
    state.current = 'equipment';
  } else if (id === 45) {
    state.current = 'deviceHistory';
  } else if (id === 1) {
    state.current = 'ventStrategy';
  } else if (entry(nativeDevice)) {
    state.current = 'ventDetail';
    state.equipmentKind = entry(nativeDevice);
    if (!data[state.selected - 1].devices.includes(state.equipmentKind)) {
      state.uninstalledNotice = state.equipmentKind;
      state.current = 'equipment';
    }
  } else if (supplyScreens.includes(id) || entry(nativeSupply)) {
    if (state.current !== 'irrigation') usePolicy(data[state.selected - 1].zone);
    state.current = 'irrigation';
    state.activeFert = entry(nativeSupply) || 'delivery';
    if (!entry(nativeSupply)) state.supplyScreenId = id;
  } else if (entry(nativeEvent)) {
    state.current = 'events';
    state.eventTab = entry(nativeEvent);
  } else if (entry(nativeSettings)) {
    state.current = 'settings';
    state.activeSettings = entry(nativeSettings);
  } else {
    const map = {
      10: ['ai', 'overviewHome'],
      9: ['ai', 'approvals'],
      8: ['ai', 'execution'],
      7: ['ai', 'aiHistory'],
      20: ['health', 'overviewHome'],
      19: ['health', 'indicators'],
      18: ['health', 'criteria'],
      17: ['health', 'timeline'],
      6: ['economy', 'overviewHome'],
      5: ['economy', 'indicators'],
      3: ['economy', 'criteria'],
      4: ['economy', 'unitRates'],
      2: ['economy', 'timeline'],
    };
    if (!map[id]) return;
    [state.current] = map[id];
    state.portfolio[state.current] = map[id][1];
  }

  render();
  const focus = document.querySelector('#workspace-0829 h1');
  if (focus) focus.focus();
}

// Register late-bound hooks for components/views
hooks.render = render;
hooks.workspaceNavigate = workspaceNavigate;
hooks.openAlarm = openAlarm;
