/**
 * Centralized delegated event handlers (capture & bubble) for the entire application.
 */
import { readPreference, savePreference, STORAGE_KEYS } from './core/storage.js';
import {
  state,
  houseRules,
  deviceKey,
  timingKey,
  permitLeave,
  usePolicy,
  addChange,
  inFlight,
  recordRun,
  setRun,
  proposalState,
  supplyZone,
  scoreKey,
  workspaceFilterKey,
} from './core/state.js';
import { t, finalText } from './core/i18n.js';
import { num, name, esc, clockTime, dateToday, actionTarget } from './core/format.js';
import { data, fontLevels, demoRoles, makeRules } from './data/greenhouses.js';
import { scoreSpecs, scoreVersions, scoreBasis } from './data/scores.js';
import { rows, wsTable } from './components/ui.js';
import {
  openDialog,
  closeDialog,
  confirmAction,
  deferNavigation,
  showField,
  editRecipe,
  startBatch,
  editMapping,
  editDevice,
  qualityFeedback,
  showScoreDetail,
  showHistoryJob,
  integrityDialog,
} from './components/dialog.js';
import { planCopy } from './views/equipment.js';
import { supplyCommand } from './views/irrigation.js';
import { aiProposals, aiId, aiCurrent, setProposal, aiUpdate } from './views/ai.js';
import { changeDisplayLanguage } from './views/settings.js';
import { wsTitle, wsFilteredRows, wsRowsTable } from './views/workspace-shell.js';
import { render, vNavigate, workspaceNavigate } from './router.js';

function operate(kind, source) {
  if (!state.control || source.disabled) return;
  const area = state.current === 'irrigation' ? 'fert' : 'vent';
  const stopping = kind === 'stop' || kind === 'halt';
  const existing = inFlight(area);
  if (stopping) {
    if (existing) setRun(existing, 'stoppedRun', clockTime());
    else recordRun(area, kind, 'stoppedRun', clockTime());
    render();
    return;
  }
  if (existing) return;
  const job = { zone: state.fert.zone, quantity: state.fert.quantity, method: state.fert.method };
  let body = rows([
    [t('actionTarget'), actionTarget(area, job)],
    [t('command'), t(kind)],
    ...(area === 'fert'
      ? [
          [t('method'), t(job.method)],
          [t('quantity'), `${num(job.quantity)} ${job.method === 'byTime' ? 's' : 'L'}`],
          [t('check'), t(state.checkPassed ? 'checkPass' : 'checkFail')],
        ]
      : []),
  ]);
  if (area === 'fert' && (!state.checkPassed || state.batch?.status === 'running')) {
    if (state.batch?.status === 'running') body += rows([[t('result'), t('tankBusy')]]);
    openDialog(
      'blocked',
      body,
      [['ok', 'confirm']],
      () => {
        closeDialog();
        recordRun(area, kind, 'blocked', clockTime());
        render();
      },
      source,
    );
    return;
  }
  confirmAction(
    area === 'fert' ? 'beforeStart' : 'actionTarget',
    body,
    () => {
      recordRun(area, kind, 'accepted', clockTime());
      render();
    },
    source,
  );
}

function handleVAction(source) {
  const action = source.dataset.vaction;
  const redirect = {
    system: ['settings', 'systemStatus'],
    diagnostics: ['settings', 'connection'],
    users: ['settings', 'users'],
    config: ['settings', 'systemConfig'],
    active: ['events', 'alarmActive'],
    history: ['events', 'alarmHistory'],
    fertHistory: ['irrigation', 'history'],
    fertDelivery: ['irrigation', 'delivery'],
    fertOperation: ['irrigation', 'operation'],
  };
  if (redirect[action]) {
    vNavigate(...redirect[action]);
    return;
  }
  if (action === 'alert') {
    if (state.dirty) {
      deferNavigation(source, () => source.click());
      return;
    }
    if (!state.vOrigin) {
      state.vOrigin = {
        current: state.current,
        selected: state.selected,
        envTab: state.envTab,
        eventTab: state.eventTab,
        activeFert: state.activeFert,
        activeSettings: state.activeSettings,
        equipmentKind: state.equipmentKind,
        workspaceReturn: state.workspaceReturn,
      };
    }
    state.selected = 2;
    vNavigate('events', 'alarmActive');
    return;
  }
  if (action === 'return' && state.vOrigin) {
    Object.assign(state, state.vOrigin);
    state.vOrigin = null;
    render();
    document.querySelector('#workspace-0829 h1, #view h1')?.focus();
    return;
  }
  if (action === 'alarm') {
    state.selected = 2;
    vNavigate('vAlarm');
    return;
  }
  if (action === 'session') {
    state.selected = 1;
    state.control = false;
    vNavigate('dashboard');
    return;
  }
  if (action === 'mode' && state.control) {
    confirmAction(
      'vManual',
      rows([
        [t('house'), name(state.selected)],
        [t('equipment'), t(state.equipmentKind)],
      ]),
      () => {
        state.vManualState.set(deviceKey(), source.hasAttribute('data-automatic') ? 'auto' : 'vManualMode');
        render();
      },
      source,
    );
    return;
  }
  if (action === 'manualOutput' && state.control) {
    const output = source.dataset.output;
    const apply = () => {
      state.vOutputState.set(deviceKey(), output);
      addChange(output, `${name(state.selected)} · ${t(state.equipmentKind)}`);
      render();
    };
    if (['stop', 'vOff'].includes(output)) {
      apply();
      return;
    }
    confirmAction(
      'vManual',
      rows([
        [t('actionTarget'), `${name(state.selected)} · ${t(state.equipmentKind)}`],
        [t('command'), t(output)],
      ]),
      apply,
      source,
    );
    return;
  }
  if (action === 'account' && state.demoRole === 'hq') {
    confirmAction(
      state.vAccountLocked ? 'vUnlock' : 'vLock',
      `<p>${t('vDemoOnly')}</p>`,
      () => {
        state.vAccountLocked = !state.vAccountLocked;
        state.control = false;
        render();
      },
      source,
    );
    return;
  }
  if (action === 'bench' && ['installer', 'hq'].includes(state.demoRole)) {
    const scope = state.selected;
    const devices = data[scope - 1].devices;
    const channels = devices.map(
      (key, i) => state.assignments[`${scope}/${key}`] || `DO-${String(i + 1).padStart(2, '0')}`,
    );
    const choices = devices
      .map((key, i) => `<option value="${i}">${t(key)} · ${esc(channels[i])}</option>`)
      .join('');
    openDialog(
      'vOutput',
      rows([
        [t('house'), name(scope)],
        [t('result'), t('vDemoOnly')],
      ]) + `<label>${t('output')} <select name="channel" required>${choices}</select></label>`,
      [
        ['cancel', 'cancel'],
        ['ok', 'confirm'],
      ],
      (value, form) => {
        closeDialog(value !== 'ok');
        if (value !== 'ok') return;
        const index = Number(form.get('channel'));
        if (!channels[index]) return;
        state.vBenchTarget = { house: scope, channel: channels[index] };
        state.vBenchRequested = true;
        state.vLamp = false;
        addChange('vOutput', `${name(scope)} · ${channels[index]}`);
        render();
      },
      source,
    );
    return;
  }
  if (action === 'lamp' && state.vBenchRequested && state.vBenchTarget?.house === state.selected) {
    confirmAction(
      'vLamp',
      rows([
        [t('house'), name(state.selected)],
        [t('output'), esc(state.vBenchTarget.channel)],
      ]),
      () => {
        state.vLamp = true;
        addChange('vLamp', `${name(state.selected)} · ${state.vBenchTarget.channel}`);
        render();
      },
      source,
    );
    return;
  }
  if (action === 'export' && state.demoRole === 'hq') {
    const blob = new Blob(
      [JSON.stringify({ version: 1, language: state.language, fontLevel: state.fontLevel }, null, 2)],
      { type: 'application/json' },
    );
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'farmtos-ui-preferences-v1.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    return;
  }
  if (action === 'restore' && state.demoRole === 'hq') {
    openDialog(
      'vRestore',
      '<input type="file" name="backup" accept="application/json" required><output id="v-backup-result"></output>',
      [
        ['cancel', 'cancel'],
        ['ok', 'confirm'],
      ],
      async (value, form) => {
        if (value !== 'ok') {
          closeDialog();
          return;
        }
        try {
          const file = form.get('backup');
          if (!file || file.size > 4096) throw Error();
          const restored = JSON.parse(await file.text());
          if (
            restored.version !== 1 ||
            ![0, 1, 2].includes(restored.language) ||
            ![0, 1, 2, 3, 4].includes(restored.fontLevel)
          ) {
            throw Error();
          }
          state.language = restored.language;
          state.fontLevel = restored.fontLevel;
          savePreference(STORAGE_KEYS.language, state.language);
          savePreference(STORAGE_KEYS.fontLevel, state.fontLevel);
          closeDialog();
          addChange('vRestore');
          render();
        } catch {
          const output = document.querySelector('#v-backup-result');
          if (output) output.textContent = t('invalid');
        }
      },
      source,
    );
  }
}

function resetDirtyBuffers() {
  if (state.dirty) {
    state.rulesByHouse.set(
      state.selected,
      readPreference(STORAGE_KEYS.rulesPrefix + state.selected, makeRules()),
    );
    state.fertDraft = { ...state.fert };
  }
  state.dirty = false;
}

export function initEvents() {
  // Capture-phase: guard unsaved releaseDraft forms before navigation
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target.closest(
        '[data-ws-screen],[data-page],[data-vaction],[data-ws-display],[data-select-house],[data-score-back]',
      );
      if (!target || !state.releaseDraft?.isConnected) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const form = state.releaseDraft;
      openDialog(
        'editing',
        rows([[t('actionTarget'), name(state.selected)]]),
        [
          ['cancel', 'keep'],
          ['discard', 'discard'],
          ['save', 'saveLeave'],
        ],
        (choice) => {
          closeDialog();
          if (choice === 'discard') {
            state.releaseDraft = null;
            target.click();
          } else if (choice === 'save') {
            state.releaseDeferred = target;
            form.requestSubmit();
          }
        },
        target,
      );
    },
    true,
  );

  // Capture-phase: clear workspaceReturn when switching top-level routes
  document.addEventListener(
    'click',
    (event) => {
      if (event.target.closest('[data-vaction=alert],[data-vaction=return]')) return;
      if (event.target.closest('[data-page],[data-device],[data-vaction],[data-tab]')) {
        state.workspaceReturn = null;
      }
    },
    true,
  );

  // Bubble-phase: unified click handler
  document.addEventListener('click', (e) => {
    const page = e.target.closest('[data-page]');
    if (page) {
      if (!permitLeave()) {
        deferNavigation(e.target, () => e.target.click());
        return;
      }
      resetDirtyBuffers();
      state.current = page.dataset.page;
      if (page.dataset.house) state.selected = +page.dataset.house;
      if (!['events', 'vAlarm', 'ventDetail'].includes(state.current)) state.vOrigin = null;
      if (state.current === 'strategyCopy') state.copyResults = [];
      if (state.current === 'irrigation') {
        state.activeFert = 'overview';
        usePolicy(data[state.selected - 1].zone);
      }
      if (['ai', 'health', 'economy'].includes(state.current)) state.portfolio[state.current] = 'overviewHome';
      if (state.current === 'environment') state.envTab = 'overviewHome';
      if (state.current === 'events') state.eventTab = 'overviewHome';
      if (state.current === 'ventDetail') state.equipmentKind = 'vent';
      state.message = '';
      render();
      window.scrollTo(0, 0);
      return;
    }

    const house = e.target.closest('[data-select-house]');
    if (house) {
      if (!permitLeave()) {
        deferNavigation(e.target, () => e.target.click());
        return;
      }
      resetDirtyBuffers();
      state.selected = +house.dataset.selectHouse;
      if (state.current === 'irrigation') {
        state.activeFert = 'overview';
        usePolicy(data[state.selected - 1].zone);
      }
      state.message = '';
      render();
      document.querySelector(`[data-select-house="${state.selected}"]`)?.focus();
      return;
    }

    const device = e.target.closest('[data-device]');
    if (device) {
      state.equipmentKind = device.dataset.device;
      state.current = 'ventDetail';
      state.message = '';
      render();
      return;
    }

    if (e.target.closest('#ack')) {
      state.acknowledged = true;
      addChange('acknowledge');
      render();
      return;
    }

    const request = e.target.closest('#control-access');
    if (request && !request.disabled) {
      if (state.control) {
        state.control = false;
        render();
      } else {
        confirmAction(
          'confirmAccess',
          rows([[t('operator'), t('demo')]]),
          () => {
            state.control = true;
            render();
          },
          request,
        );
      }
      return;
    }

    if (e.target.closest('#link-dry-run')) {
      state.linkTest = 'previewOnly';
      render();
      return;
    }

    const aiAction = e.target.closest('[data-ai]');
    if (aiAction && state.control && proposalState().state === 'review') {
      const decision = aiAction.dataset.ai;
      confirmAction(
        decision === 'approved' ? 'approve' : 'reject',
        rows([
          [t('actionTarget'), `${name(state.selected)} · ${t('vent')}`],
          [t('safetyCheck'), t('unlinked')],
        ]),
        () => setProposal(decision),
        aiAction,
      );
      return;
    }

    const mapped = e.target.closest('[data-map]');
    if (mapped) {
      editMapping(mapped.dataset.map, mapped);
      return;
    }

    const batchButton = e.target.closest('[data-batch]');
    if (batchButton) {
      if (state.control && state.batch?.status === 'running') {
        state.batch.status = batchButton.dataset.batch;
        savePreference(STORAGE_KEYS.batch, state.batch);
        addChange('production', t(state.batch.status));
        render();
      }
      return;
    }

    const modalButton = e.target.closest('[data-dialog]');
    if (modalButton) {
      const action = {
        fieldReport: showField,
        qualityFeedback,
        editRecipe,
        batchStart: startBatch,
        editDevice,
      }[modalButton.dataset.dialog];
      if (action) action(modalButton);
      return;
    }

    const simulation = e.target.closest('[data-advance]');
    if (simulation && state.control) {
      const job = inFlight(simulation.dataset.area);
      if (job) {
        const next = {
          advance: 'running',
          advanceDone: 'complete',
          advanceFail: 'failed',
          advanceUnknown: 'unknownRun',
        }[simulation.dataset.advance];
        setRun(job, next, clockTime());
        render();
      }
      return;
    }

    const tab = e.target.closest('[data-tab]');
    if (tab) {
      if (!permitLeave()) {
        deferNavigation(e.target, () => e.target.click());
        return;
      }
      resetDirtyBuffers();
      const { group, tab: key } = tab.dataset;
      if (group === 'fert') state.activeFert = key;
      else if (group === 'system') state.activeSettings = key;
      else if (group === 'environment') state.envTab = key;
      else if (group === 'event') state.eventTab = key;
      else state.portfolio[group] = key;
      state.message = '';
      render();
      document.querySelector(`[data-tab="${tab.dataset.tab}"]`)?.focus();
      return;
    }

    const command = e.target.closest('[data-command]');
    if (command) {
      operate(command.dataset.command, command);
      return;
    }

    const vSource = e.target.closest('[data-vaction]');
    if (vSource) {
      handleVAction(vSource);
      return;
    }

    const supplyBtn = e.target.closest('[data-supply-command]');
    if (supplyBtn) {
      supplyCommand(supplyBtn.dataset.supplyCommand, supplyBtn);
      return;
    }

    const displayTrigger = e.target.closest('[data-ws-display]');
    if (displayTrigger) {
      const show = () => {
        state.workspaceReturn = null;
        state.current = 'settings';
        state.activeSettings = 'display';
        render();
      };
      if (state.dirty) deferNavigation(displayTrigger, show);
      else show();
      return;
    }

    const recordRow = e.target.closest('[data-record-id]');
    if (recordRow) {
      showHistoryJob(Number(recordRow.dataset.recordId), Number(recordRow.dataset.recordIndex), recordRow);
      return;
    }

    const evalRow = e.target.closest('[data-score-detail]');
    if (evalRow) {
      showScoreDetail(evalRow.dataset.scoreDetail, evalRow.dataset.evaluation, evalRow);
      return;
    }

    const scoreBack = e.target.closest('[data-score-back]');
    if (scoreBack) {
      workspaceNavigate(scoreBack.dataset.scoreBack === 'health' ? 17 : 2);
      return;
    }

    const integrityTrigger = e.target.closest('[data-integrity]');
    if (integrityTrigger) {
      integrityDialog(integrityTrigger.dataset.integrity, integrityTrigger, aiId, aiCurrent);
      return;
    }

    const wsScreen = e.target.closest('[data-ws-screen]');
    if (wsScreen) {
      const go = () => workspaceNavigate(Number(wsScreen.dataset.wsScreen));
      if (state.dirty) {
        deferNavigation(wsScreen, go);
        return;
      }
      go();
    }
  });

  // Change events
  document.addEventListener('change', (e) => {
    const el = e.target;

    if (el.id === 'recipe-select') {
      state.recipeId = el.value;
      render();
      return;
    }
    if (el.id === 'access-state') {
      state.accessState = el.value;
      if (state.accessState !== 'available') state.control = false;
      render();
      return;
    }
    if (el.id === 'demo-role' && demoRoles.includes(el.value)) {
      state.demoRole = el.value;
      state.control = false;
      savePreference(STORAGE_KEYS.role, state.demoRole);
      render();
      return;
    }
    if (el.id === 'climate-metric' || el.id === 'climate-period') {
      if (el.id === 'climate-metric') state.climateMetric = el.value;
      else state.climatePeriod = el.value;
      render();
      document.querySelector(`#${el.id}`)?.focus();
      return;
    }
    if (el.name === 'font-level') {
      const choice = Number(el.value);
      if (!Number.isInteger(choice) || !fontLevels[choice]) return;
      state.fontLevel = choice;
      savePreference(STORAGE_KEYS.fontLevel, state.fontLevel);
      render();
      document.querySelector('input[name="font-level"]:checked')?.focus();
      return;
    }
    if (el.id === 'precheck') {
      state.checkPassed = el.checked;
      return;
    }
    if (el.id === 'timing-channel') {
      if (!permitLeave()) {
        const next = el.value;
        el.value = state.channel;
        deferNavigation(el, () => {
          state.channel = next;
          render();
        });
        return;
      }
      state.channel = el.value;
      render();
      return;
    }
    if (el.form?.id === 'timing' && el.name) state.dirty = true;
    if (el.id === 'language' || el.id === 'settings-language') {
      changeDisplayLanguage(el);
      return;
    }
    if (el.form?.id === 'fert-settings' && el.name in state.fertDraft) {
      if (el.name === 'zone') {
        if (!permitLeave()) {
          const next = el.value;
          el.value = state.fertDraft.zone;
          deferNavigation(el, () => {
            usePolicy(next);
            render();
          });
          return;
        }
        state.dirty = false;
        usePolicy(el.value);
      } else {
        state.dirty = true;
        state.fertDraft[el.name] = el.type === 'number' ? el.valueAsNumber : el.value;
      }
      if (['method', 'zone'].includes(el.name)) {
        render();
        document.querySelector(`#fert-settings [name="${el.name}"]`)?.focus();
      }
      return;
    }
    if (el.id === 'house') {
      state.selected = +el.value;
      state.message = '';
      render();
      document.querySelector('#house')?.focus();
      return;
    }
    if (el.id === 'installed') {
      state.installed = el.checked;
      savePreference(STORAGE_KEYS.installed, state.installed);
      addChange('install');
      render();
      document.querySelector('#installed')?.focus();
      return;
    }
    if (el.dataset.rule !== undefined) {
      state.dirty = true;
      const field = el.dataset.field;
      houseRules()[+el.dataset.rule][field] = el.type === 'number' ? el.valueAsNumber : el.value;
      if (field === 'basis') render();
      return;
    }
    if (el.id === 'supply-precheck' && supplyZone()) {
      if (el.checked) state.supplyChecks.add(supplyZone());
      else state.supplyChecks.delete(supplyZone());
      return;
    }
    if (el.matches('[data-integrity-state]')) {
      const status = el.form.querySelector('[data-integrity-preview]');
      status.textContent = el.value ? `${t('temporary')} · ${el.value}` : t('temporary');
      return;
    }
    if (el.matches('[data-release-ai]') && aiProposals().some((item) => item.id === el.value)) {
      state.aiPicked[state.selected] = el.value;
      render();
      document.querySelector('[data-release-ai]')?.focus();
    }
  });

  // Input events
  document.addEventListener('input', (event) => {
    const field = event.target;
    if (field.form?.id === 'fert-settings' && field.name.startsWith('strategy.')) {
      const key = field.name.slice('strategy.'.length);
      state.fertDraft.strategy = { ...state.fertDraft.strategy, [key]: field.value };
      state.dirty = true;
    }
    if (field.form?.matches('[data-release-config],[data-score-edit]')) {
      state.releaseDraft = field.form;
    }
  });

  // Reset events
  document.addEventListener('reset', (event) => {
    if (event.target === state.releaseDraft) state.releaseDraft = null;
  });

  // Dialog Escape cancel
  document.querySelector('#action-dialog').addEventListener('cancel', (e) => {
    e.preventDefault();
    closeDialog();
  });

  // Submit events
  document.addEventListener('submit', (e) => {
    const form = e.target;

    if (form.id === 'rate-settings') {
      e.preventDefault();
      const values = new FormData(form);
      const candidate = {};
      for (const key of ['energyUse', 'waterUse', 'co2Use']) {
        const raw = values.get(key);
        if (raw === null || raw === '') continue;
        const rate = Number(raw);
        if (!Number.isFinite(rate) || rate < 0) return;
        candidate[key] = rate;
      }
      if (!savePreference(STORAGE_KEYS.unitRates, candidate)) {
        document.querySelector('#feedback').textContent = t('saveFailed');
        return;
      }
      state.unitRates = candidate;
      addChange('unitRates');
      document.querySelector('#feedback').textContent = t('saved');
      return;
    }

    if (form.id === 'copy-plan') {
      e.preventDefault();
      planCopy(e);
      return;
    }

    if (form.id === 'dialog-form') {
      e.preventDefault();
      state.activeDialog?.accept(e.submitter?.value || 'cancel', new FormData(form));
      return;
    }

    if (form.id === 'timing') {
      e.preventDefault();
      const values = new FormData(form);
      const opening = Number(values.get('openTime'));
      const closing = Number(values.get('closeTime'));
      if (!Number.isFinite(opening) || !Number.isFinite(closing) || opening <= 0 || closing <= 0) return;
      const timings = { ...state.timings, [timingKey()]: { openTime: opening, closeTime: closing } };
      if (!savePreference(STORAGE_KEYS.timings, timings)) {
        document.querySelector('#feedback').textContent = t('saveFailed');
        return;
      }
      state.timings = timings;
      state.dirty = false;
      addChange('timing');
      document.querySelector('#feedback').textContent = t('saved');
      return;
    }

    if (form.id === 'fert-settings') {
      e.preventDefault();
      const values = new FormData(form);
      const quantity = values.has('quantity') ? Number(values.get('quantity')) : state.fert.quantity;
      if (!Number.isInteger(quantity) || quantity < 1) return;
      const policy = {
        ...state.fertDraft,
        zone: values.get('zone'),
        method: values.get('method') || state.fert.method,
        quantity,
        time: values.get('time') || state.fert.time,
      };
      const policies = { ...state.policies, [policy.zone]: policy };
      if (!savePreference(STORAGE_KEYS.fertPolicies, policies)) {
        document.querySelector('#feedback').textContent = t('saveFailed');
        return;
      }
      state.fert = policy;
      state.fertDraft = { ...policy };
      state.policies = policies;
      state.dirty = false;
      addChange('operation');
      if (document.querySelector('#workspace-0829 [data-supply-command]')) render();
      document.querySelector('#feedback').textContent = t('saved');
      return;
    }

    if (form.id === 'rules') {
      e.preventDefault();
      const invalid = houseRules().some(
        (rule) =>
          !Number.isFinite(rule.min) ||
          !Number.isFinite(rule.max) ||
          rule.min < 0 ||
          rule.max > 100 ||
          rule.min > rule.max,
      );
      if (!invalid) {
        if (!savePreference(STORAGE_KEYS.rulesPrefix + state.selected, houseRules())) {
          document.querySelector('#feedback').textContent = t('saveFailed');
          return;
        }
        state.dirty = false;
        addChange('schedule');
      }
      state.message = t(invalid ? 'invalid' : 'savedRule');
      document.querySelector('#feedback').textContent = state.message;
      return;
    }

    if (form.id === 'v-policy') {
      e.preventDefault();
      if (!state.control) return;
      const payload = Object.fromEntries(new FormData(form));
      confirmAction(
        'vPlan',
        rows([
          [t('actionTarget'), actionTarget('fert')],
          [t('vVersion'), esc(payload.version)],
          [t('vEffective'), esc(payload.effective)],
        ]),
        () => {
          if (!savePreference(STORAGE_KEYS.vPolicyPrefix + state.fert.zone, payload)) {
            document.querySelector('#v-policy-result').textContent = t('saveFailed');
            return;
          }
          addChange('vPlan');
          document.querySelector('#v-policy-result').textContent = t('saved');
        },
        e.submitter,
      );
      return;
    }

    if (form.matches('[data-ws-decision]')) {
      e.preventDefault();
      if (!state.control) return;
      const decision = e.submitter?.value;
      const note = String(new FormData(form).get('note') || '').trim();
      const output = form.querySelector('output');
      if (!decision || (decision === '수정 후 승인' && !note)) {
        output.textContent = t('invalid');
        return;
      }
      const decisionRecord = {
        decision,
        note,
        time: new Date().toISOString(),
      };
      if (!savePreference(STORAGE_KEYS.workspaceDecisionPrefix + state.selected, decisionRecord)) {
        output.textContent = t('saveFailed');
        return;
      }
      if (decision !== '보류') {
        setProposal(decision === '기각' ? 'rejected' : 'approved');
      } else {
        addChange('ai', decision);
        output.textContent = t('saved');
      }
      return;
    }

    if (form.matches('[data-ai-review],[data-ai-execution]')) {
      e.preventDefault();
      const key = e.submitter?.value;
      const note = String(new FormData(form).get('note') || '').trim();
      if (((key === 'blocked' || key === 'unknown') && !note) || !aiUpdate(key, note)) {
        form.querySelector('output').textContent = t('invalid');
        return;
      }
      render();
      return;
    }

    if (form.matches('[data-score-edit],[data-score-filter]')) {
      e.preventDefault();
      const formData = new FormData(form);
      const output = form.querySelector('output');
      const group = form.dataset.scoreEdit || form.dataset.scoreFilter;
      if (form.dataset.scoreFilter) {
        const from = formData.get('from');
        const to = formData.get('to');
        if (from && to && from > to) {
          output.textContent = '조회 기간을 확인하세요.';
          return;
        }
        state.filtersByScore[group] = { from, to, query: formData.get('query').trim() };
        render();
        return;
      }
      const key = scoreKey(group);
      const today = dateToday();
      const active = scoreBasis(group, today);
      const version = formData.get('version').trim();
      const effective = formData.get('effective');
      const rate = group === 'economy' ? Number(formData.get('rate')) : null;
      const edited = active.rows.map((row, i) =>
        form.dataset.rateOnly === 'true'
          ? row
          : {
              low: Number(formData.get(`low${i}`)),
              high: Number(formData.get(`high${i}`)),
              weight: Number(formData.get(`weight${i}`)),
            },
      );
      if (
        !version ||
        !effective ||
        effective < today ||
        scoreVersions(group).some((item) => item.version === version || item.effective === effective) ||
        edited.some(
          (row) =>
            !Number.isFinite(row.low) ||
            !Number.isFinite(row.high) ||
            row.low > row.high ||
            !Number.isFinite(row.weight) ||
            row.weight < 0 ||
            row.weight > 100,
        ) ||
        Math.abs(edited.reduce((sum, row) => sum + row.weight, 0) - 100) > 0.001 ||
        (group === 'economy' && (!Number.isFinite(rate) || rate < 0))
      ) {
        output.textContent = '버전·유효일 중복, 범위, 가중치 합계 100%, 단가를 확인하세요.';
        return;
      }
      const comparison = wsTable(
        ['항목', '현재 적용값', '편집값'],
        edited
          .map((row, i) => [
            scoreSpecs[group][i][0],
            `${active.rows[i].low}–${active.rows[i].high} / ${active.rows[i].weight}%`,
            `${row.low}–${row.high} / ${row.weight}%`,
          ])
          .concat(group === 'economy' ? [['원/kWh', active.rate, rate]] : []),
      );
      confirmAction(
        'integrityTitle',
        rows([
          ['대상', name(state.selected)],
          ['버전', esc(version)],
          ['유효 시작일', esc(effective)],
        ]) + comparison,
        () => {
          if (scoreKey(group) !== key) return;
          const before = state.versionDrafts[key] || [];
          const versions = { ...state.versionDrafts, [key]: [...before, { version, effective, rate, rows: edited }] };
          if (!savePreference(STORAGE_KEYS.scoreCriteria, versions)) {
            output.textContent = t('saveFailed');
            return;
          }
          state.versionDrafts = versions;
          addChange('criteria', `${active.version} → ${version} · ${effective}`);
          const destination = state.releaseDeferred;
          state.releaseDraft = null;
          state.releaseDeferred = null;
          if (typeof destination === 'function') destination();
          else if (destination?.isConnected) destination.click();
          else render();
        },
        e.submitter,
      );
      return;
    }

    if (form.matches('[data-release-config]')) {
      e.preventDefault();
      const id = Number(form.dataset.releaseConfig);
      const key = form.dataset.configKey;
      const output = form.querySelector('output');
      const old = state.workspaceNotes[key] || {};
      const edited = Object.fromEntries(new FormData(form));
      const changed = Object.keys(edited).filter((field) => String(old[field] ?? '') !== edited[field]);
      if (!changed.length) {
        const destination = state.releaseDeferred;
        state.releaseDraft = null;
        state.releaseDeferred = null;
        if (typeof destination === 'function') destination();
        else if (destination?.isConnected) destination.click();
        else output.textContent = finalText('변경된 값 없음', 'No changes', 'Изменений нет');
        return;
      }
      const source = e.submitter;
      confirmAction(
        'integrityTitle',
        rows([[t('actionTarget'), `${name(state.selected)} · ${wsTitle(id)}`]]) +
          wsTable(
            [
              finalText('항목', 'Field', 'Поле'),
              finalText('현재값', 'Current value', 'Текущее значение'),
              finalText('편집값', 'Edited value', 'Новое значение'),
            ],
            changed.map((field) => [field, old[field] || '—', edited[field] || '—']),
          ),
        () => {
          if (!form.isConnected || key !== `${state.selected}/${id}/-`) return;
          const updated = { ...state.workspaceNotes, [key]: edited };
          if (!savePreference(STORAGE_KEYS.workspaceNotes, updated)) {
            output.textContent = t('saveFailed');
            return;
          }
          state.workspaceNotes[key] = edited;
          state.applyHistory[key] = { at: new Date().toISOString(), before: old, after: edited };
          savePreference(STORAGE_KEYS.releaseApplies, state.applyHistory);
          addChange('systemConfig', `${wsTitle(id)} · ${changed.join(', ')}`);
          const destination = state.releaseDeferred;
          state.releaseDraft = null;
          state.releaseDeferred = null;
          if (typeof destination === 'function') destination();
          else if (destination?.isConnected) destination.click();
          else {
            render();
            document.querySelector('[data-release-config] output')?.append(t('saved'));
          }
        },
        source,
      );
      return;
    }

    if (form.matches('[data-ws-edit],[data-ws-filter]')) {
      e.preventDefault();
      const output = form.querySelector('output');
      if (form.hasAttribute('data-ws-filter')) {
        const values = new FormData(form);
        if (values.get('from') && values.get('to') && values.get('from') > values.get('to')) {
          output.textContent = t('invalid');
          return;
        }
        const id = Number(form.dataset.wsFilter);
        const criteria = {
          from: values.get('from') || '',
          to: values.get('to') || '',
          query: values.get('query') || '',
        };
        state.workspaceFilters[workspaceFilterKey(id)] = criteria;
        const matches = wsFilteredRows(id, criteria.from, criteria.to, criteria.query);
        const results = document.getElementById(form.getAttribute('aria-controls'));
        results.innerHTML = wsRowsTable(id, matches);
        output.textContent = String(matches.length);
        return;
      }
      const notes = { ...state.workspaceNotes, [form.dataset.wsEdit]: Object.fromEntries(new FormData(form)) };
      if (!savePreference(STORAGE_KEYS.workspaceNotes, notes)) {
        output.textContent = t('saveFailed');
        return;
      }
      state.workspaceNotes = notes;
      output.textContent = t('saved');
    }
  });
}
