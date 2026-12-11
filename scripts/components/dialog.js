/**
 * Modal dialog controller and all specialized confirmation/form dialogs.
 */
import { readPreference, savePreference, STORAGE_KEYS } from '../core/storage.js';
import {
  state,
  addChange,
  inFlight,
  inspection,
  deviceKey,
  supplyJobs,
} from '../core/state.js';
import { hooks } from '../core/hooks.js';
import { t, workspaceLabel } from '../core/i18n.js';
import { num, name, esc, clockTime, recipeText, actionTarget } from '../core/format.js';
import { icons, svg } from '../core/icons.js';
import { data, deviceTypes, deviceLimits, makeRules } from '../data/greenhouses.js';
import { integritySpecs, integrityActions } from '../data/integrity.js';
import { scoreSpecs, scoreBasis, scoreTitle, scoreRecords, energySample } from '../data/scores.js';
import { rows, options, wsTable } from './ui.js';
import { integrityRead } from './integrity-panel.js';

export function openDialog(key, body, buttons, accept, source) {
  const dlg = document.querySelector('#action-dialog');
  state.activeDialog = { accept, source };
  dlg.innerHTML = `<h2 id="dialog-title">${svg(icons[key] || 'list')}${t(
    key,
  )}</h2><form id="dialog-form">${body}<div class="actions device-actions">${buttons
    .map(
      ([value, label]) =>
        `<button type="submit" class="btn ${value === 'ok' ? 'primary' : ''}" value="${value}" ${
          value === 'cancel' ? 'formnovalidate' : ''
        }>${t(label)}</button>`,
    )
    .join('')}</div></form>`;
  dlg.showModal();
}

export function closeDialog(restore = true) {
  const old = state.activeDialog;
  state.activeDialog = null;
  document.querySelector('#action-dialog').close();
  if (restore && old?.source?.isConnected) old.source.focus();
}

function saveDialogValues(key, value) {
  if (savePreference(key, value)) {
    closeDialog(false);
    return true;
  }
  const form = document.querySelector('#dialog-form');
  let output = form.querySelector('output');
  if (!output) {
    output = document.createElement('output');
    output.setAttribute('aria-live', 'polite');
    form.append(output);
  }
  output.textContent = t('saveFailed');
  return false;
}

export function confirmAction(key, body, accept, source) {
  openDialog(
    key,
    body,
    [
      ['cancel', 'cancel'],
      ['ok', 'confirm'],
    ],
    (value) => {
      closeDialog(value !== 'ok');
      if (value === 'ok') accept();
    },
    source,
  );
}

export function guardNavigation(target, navigate) {
  const draft = state.releaseDraft?.isConnected ? state.releaseDraft : null;
  if (!draft && !state.dirty) {
    navigate();
    return;
  }
  openDialog(
    'editing',
    rows([[t('actionTarget'), name(state.selected)]]),
    [
      ['cancel', 'keep'],
      ['discard', 'discard'],
      ['save', 'saveLeave'],
    ],
    (value) => {
      closeDialog(value === 'cancel');
      if (value === 'cancel') return;
      if (draft) {
        if (value === 'discard') {
          state.releaseDraft = null;
          draft.reset();
          guardNavigation(target, navigate);
        } else {
          // The synchronous submit handler captures this continuation for its confirmation dialog.
          state.releaseDeferred = () => guardNavigation(target, navigate);
          try {
            draft.requestSubmit();
          } finally {
            state.releaseDeferred = null;
          }
        }
        return;
      }
      if (value === 'save') {
        const form = document.querySelector('#rules,#fert-settings,#timing');
        form?.requestSubmit();
        if (state.dirty) return;
      } else {
        state.rulesByHouse.set(
          state.selected,
          readPreference(STORAGE_KEYS.rulesPrefix + state.selected, makeRules()),
        );
        state.fertDraft = { ...state.fert };
        state.dirty = false;
      }
      navigate();
    },
    target,
  );
}

export function showField(source) {
  openDialog(
    'fieldReport',
    rows([[t('actionTarget'), `${name(2)} · ${t('vent')}`]]) +
      `<p>${t('vRainCheck')}</p><label>${t('result')} <select name="result">${options(
        ['fieldFail', 'fieldClosed'],
        inspection()?.result || 'fieldFail',
        true,
      )}</select></label><label>${t('fieldNote')}<textarea name="note" maxlength="250"></textarea></label>`,
    [
      ['cancel', 'cancel'],
      ['ok', 'draft'],
    ],
    (value, form) => {
      if (value !== 'ok') {
        closeDialog();
        return;
      }
      const records = [
        {
          result: form.get('result'),
          note: form.get('note'),
          actor: 'operator',
          time: clockTime(),
          date: new Date().toISOString(),
        },
        ...state.fieldRecords,
      ].slice(0, 20);
      if (!saveDialogValues(STORAGE_KEYS.fieldRecords, records)) return;
      state.fieldRecords = records;
      addChange('fieldReport');
      hooks.render();
    },
    source,
  );
}

export function editRecipe(source) {
  const id = state.recipeId;
  const before = state.recipes[id];
  openDialog(
    'editRecipe',
    rows([[t('recipe'), id]]) +
      `<label>EC (dS/m) <input required type="number" name="ec" min="0.01" step="0.01" value="${before.ec}"></label><label>pH <input required type="number" name="ph" min="0" max="14" step="0.01" value="${before.ph}"></label>`,
    [
      ['cancel', 'cancel'],
      ['ok', 'draft'],
    ],
    (choice, form) => {
      if (choice !== 'ok') {
        closeDialog();
        return;
      }
      const ec = Number(form.get('ec'));
      const ph = Number(form.get('ph'));
      if (!state.control || !Number.isFinite(ec) || !Number.isFinite(ph) || ec <= 0 || ph < 0 || ph > 14) {
        return;
      }
      const recipes = { ...state.recipes, [id]: { ec, ph } };
      if (!saveDialogValues(STORAGE_KEYS.recipes, recipes)) return;
      state.recipes = recipes;
      addChange('editRecipe', `${id} · ${recipeText(before)} → ${recipeText(state.recipes[id])}`);
      hooks.render();
    },
    source,
  );
}

export function startBatch(source) {
  if (!state.control || state.batch?.status === 'running' || inFlight('fert')) return;
  openDialog(
    'batchStart',
    rows([[t('actionTarget'), `${t('tank')} · ${t('mix')}`]]) +
      `<label>${t('recipe')} <select name="recipe">${options(
        Object.keys(state.recipes),
        state.recipeId,
      )}</select></label><label>${t('quantity')} (L) <input required type="number" min="1" step="1" name="quantity" value="100"></label>`,
    [
      ['cancel', 'cancel'],
      ['ok', 'confirm'],
    ],
    (choice, form) => {
      if (choice !== 'ok') {
        closeDialog();
        return;
      }
      const id = form.get('recipe');
      const quantity = Number(form.get('quantity'));
      if (!state.control || inFlight('fert') || !state.recipes[id] || !Number.isInteger(quantity) || quantity < 1) {
        return;
      }
      closeDialog(false);
      state.batch = {
        recipeId: id,
        recipeSnapshot: { ...state.recipes[id] },
        quantity,
        status: 'running',
      };
      savePreference(STORAGE_KEYS.batch, state.batch);
      addChange('batchStart', `${id} · ${quantity} L`);
      hooks.render();
    },
    source,
  );
}

export function editMapping(device, source) {
  if (!['installer', 'hq'].includes(state.demoRole) || !data[state.selected - 1].devices.includes(device)) {
    return;
  }
  const house = state.selected;
  const key = `${house}/${device}`;
  const old =
    state.assignments[key] || `DO-${String(data[house - 1].devices.indexOf(device) + 1).padStart(2, '0')}`;
  openDialog(
    'editMapping',
    rows([[t('actionTarget'), `${name(house)} · ${t(device)}`]]) +
      `<label>${t('output')} <input required name="assignment" pattern="DO-[0-9]{2}" value="${esc(
        old,
      )}"></label><output id="map-feedback" aria-live="polite"></output>`,
    [
      ['cancel', 'cancel'],
      ['ok', 'draft'],
    ],
    (choice, form) => {
      if (choice !== 'ok') {
        closeDialog();
        return;
      }
      const next = form.get('assignment');
      if (!/^DO-(0[1-9]|[1-9][0-9])$/.test(next || '')) return;
      const exists = data[house - 1].devices.some(
        (item, i) =>
          item !== device &&
          (state.assignments[`${house}/${item}`] || `DO-${String(i + 1).padStart(2, '0')}`) === next,
      );
      if (exists) {
        document.querySelector('#map-feedback').textContent = t('duplicateChannel');
        return;
      }
      const assignments = { ...state.assignments, [key]: next };
      if (!saveDialogValues(STORAGE_KEYS.mapping, assignments)) return;
      state.assignments = assignments;
      addChange('editMapping', `${key} · ${old} → ${next}`);
      hooks.render();
    },
    source,
  );
}

export function editDevice(source) {
  const device = state.equipmentKind;
  const target = deviceKey();
  const kind = deviceTypes[device];
  const [min, max, unit] = deviceLimits[kind];
  const previous = state.devicePolicies[target]?.value;
  openDialog(
    'editPolicy',
    rows([[t('actionTarget'), `${name(state.selected)} · ${t(device)}`]]) +
      `<label>${t('setpoint')} (${unit}) <input required name="deviceValue" type="number" min="${min}" max="${max}" step="0.1" value="${
        previous ?? ''
      }"></label>`,
    [
      ['cancel', 'cancel'],
      ['ok', 'draft'],
    ],
    (choice, form) => {
      if (choice !== 'ok') {
        closeDialog();
        return;
      }
      const raw = form.get('deviceValue');
      const value = Number(raw);
      if (!state.control || raw === null || raw === '' || !Number.isFinite(value) || value < min || value > max) {
        return;
      }
      const policies = { ...state.devicePolicies, [target]: { value } };
      if (!saveDialogValues(STORAGE_KEYS.devicePolicies, policies)) return;
      state.devicePolicies = policies;
      addChange('editPolicy', `${target} · ${previous ?? '—'} → ${value} ${unit}`);
      hooks.render();
    },
    source,
  );
}

export function qualityFeedback(source) {
  const h = data[state.selected - 1];
  if (!h.zone) return;
  const previous = readPreference(STORAGE_KEYS.qualityPrefix + h.zone, null);
  const body =
    rows([
      [t('house'), name(h.id)],
      [t('zone'), h.zone],
      [t('observed'), previous?.time || '—'],
    ]) +
    `<label>EC (dS/m) <input type="number" name="ec" required min="0" step="0.01" value="${
      previous?.ec ?? ''
    }"></label><label>pH <input type="number" name="ph" required min="0" max="14" step="0.01" value="${
      previous?.ph ?? ''
    }"></label><p class="muted">${t('qualityNote')}</p>`;
  openDialog(
    'qualityFeedback',
    body,
    [
      ['cancel', 'cancel'],
      ['ok', 'draft'],
    ],
    (choice, form) => {
      if (choice !== 'ok') {
        closeDialog();
        return;
      }
      const ec = Number(form.get('ec'));
      const ph = Number(form.get('ph'));
      if (!Number.isFinite(ec) || !Number.isFinite(ph) || ec < 0 || ph < 0 || ph > 14) return;
      if (!saveDialogValues(STORAGE_KEYS.qualityPrefix + h.zone, { ec, ph, time: clockTime() })) return;
      addChange('qualityFeedback', `${h.zone} · EC ${ec} · pH ${ph}`);
      hooks.render();
    },
    source,
  );
}

export function showScoreDetail(group, id, source) {
  const item = scoreRecords(group).find((rec) => rec.id === id);
  if (!item) return;
  const basis = scoreBasis(group, item.date);
  const matrix = scoreSpecs[group].map(([label, unit, rawValue, , , result], i) => {
    let value = rawValue;
    if (group === 'economy' && i === 0) value = energySample(item).intensity;
    if (group === 'economy' && i === 2 && item.date === '2026-05-13') value = 0;
    const row = basis.rows[i];
    return [
      label,
      value === null ? '미수신' : `${value} ${unit}`,
      value === null ? '입력 누락' : '시연 수신',
      `${row.low}–${row.high} ${unit}`,
      `${row.weight} %`,
      result === null ? '산출 불가' : `${result}/100`,
    ];
  });
  const sample = energySample(item);
  const energy =
    group === 'economy'
      ? wsTable(
          ['전력 평가 입력·출력', '시연 값'],
          [
            ['전력 사용량', `${sample.kwh} kWh`],
            ['생산량', `${sample.kg} kg`],
            ['전력 원단위', `${num(sample.intensity, 2)} kWh/kg`],
            ['당시 단가', `${basis.rate} 원/kWh`],
            ['비용', `${sample.kwh * basis.rate} 원`],
          ],
        )
      : '';
  openDialog(
    'integrityTitle',
    rows([
      ['평가 ID', id],
      ['대상', name(state.selected)],
      ['평가 기간', `${item.date} 00:00–23:59`],
      ['당시 기준', `${basis.version} · ${basis.effective}`],
      ['산출 점수', `${item.value}/100`],
    ]) +
      wsTable(['지표', '사용 입력값', '품질', '당시 기준 범위', '가중치', '산출 점수'], matrix) +
      energy,
    [
      ['cancel', 'cancel'],
      ['criteria', 'criteria'],
    ],
    (choice) => {
      closeDialog();
      if (choice === 'criteria') hooks.workspaceNavigate(group === 'health' ? 18 : 3);
    },
    source,
  );
  document.querySelector('#dialog-title').textContent = `${scoreTitle(group)} · ${id}`;
}

export function historyJobs(id) {
  return id === 22
    ? supplyJobs()
    : state.runs.filter((job) => job.area === 'vent' && job.house === state.selected);
}

export function showHistoryJob(id, index, source) {
  const job = historyJobs(id)[index];
  if (!job) return;
  const recordId =
    job.id || `${id === 22 ? 'SUP' : 'CMD'}-${job.zone || job.house}-${job.date || job.time}-${index + 1}`;
  openDialog(
    id === 22 ? 'vCycle' : 'deviceHistory',
    rows([
      ['ID', esc(recordId)],
      [t('actionTarget'), actionTarget(job.area, job)],
      [t('command'), t(job.kind)],
      [t('result'), t(job.status)],
      [t('supplyTime'), job.changed || job.time],
      ...(id === 22
        ? [[t('quantity'), `${num(job.quantity)} ${job.method === 'byTime' ? 's' : 'L'}`]]
        : []),
    ]),
    [
      ['cancel', 'cancel'],
      ['ok', 'confirm'],
    ],
    () => closeDialog(),
    source,
  );
}

export function integrityDialog(key, source, aiIdFn, aiCurrentFn) {
  const spec = integritySpecs[key];
  const values = integrityRead(key, aiIdFn, aiCurrentFn);
  const labels = [workspaceLabel('항목', 'Field', 'Поле'), t('result')];
  const currentRows = wsTable(
    labels,
    spec.fields.map((field, index) => [field, values[index] ?? '—']),
  );
  const examples = `<details class="integrity-examples"><summary>${workspaceLabel(
    '상태별 화면 예시',
    'State previews',
    'Примеры состояний',
  )}</summary>
  <label>${t('result')}<select data-integrity-state><option value="">—</option>${spec.states
    .map((s) => `<option value="${esc(s)}">${esc(s)}</option>`)
    .join('')}</select></label>
  <p role="status" class="ws-empty" data-integrity-preview>${t('temporary')}</p></details>`;
  const actions = integrityActions[key] || [];

  openDialog(
    'integrityTitle',
    currentRows + examples,
    [['cancel', 'cancel'], ['ok', 'confirm'], ...actions],
    (choice) => {
      const action = actions.find(([route]) => route === choice);
      closeDialog();
      if (!action) return;
      const navigate = () => {
        if (choice === 'vAlarm') {
          hooks.openAlarm('vAlarm');
          return;
        }
        state.supplyScreenId = null;
        if (choice === 'display') {
          state.current = 'settings';
          state.activeSettings = 'display';
        } else if (choice === 'vDrain' && !state.installed) {
          return;
        } else {
          state.current = choice;
        }
        hooks.render();
        document.querySelector('#view h1')?.focus();
      };
      guardNavigation(source, navigate);
    },
    source,
  );
  document.querySelector('#dialog-title').textContent = workspaceLabel(...spec.title);
}
