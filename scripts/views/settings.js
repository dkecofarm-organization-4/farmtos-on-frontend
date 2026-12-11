/**
 * System settings views, I/O mapping, connection diagnostics, release config forms, and language switch.
 */
import { savePreference, STORAGE_KEYS } from '../core/storage.js';
import { state, timingKey } from '../core/state.js';
import { hooks } from '../core/hooks.js';
import { locales, t, finalText } from '../core/i18n.js';
import { num, name, esc } from '../core/format.js';
import { svg } from '../core/icons.js';
import { data, fontLevels, systemTabs, demoRoles } from '../data/greenhouses.js';
import { wsFields, configTypes } from '../data/workspaces.js';
import {
  rows,
  heading,
  tabs,
  subPanel,
  options,
  scopedTable,
  wsTable,
  sensorRows,
  vActions,
  vGo,
} from '../components/ui.js';
import { openDialog, closeDialog, deferNavigation } from '../components/dialog.js';

export function inputOutputMap() {
  const h = data[state.selected - 1];
  return scopedTable(
    ['equipment', 'output'],
    h.devices.map((device, i) => {
      const key = `${h.id}/${device}`;
      const assigned = state.assignments[key] || `DO-${String(i + 1).padStart(2, '0')}`;
      return [
        t(device),
        `${esc(assigned)} <button type="button" class="btn" data-map="${device}" ${
          ['installer', 'hq'].includes(state.demoRole) ? '' : 'disabled'
        }>${t('editMapping')}</button>`,
      ];
    }),
  );
}

export function connectionView() {
  return subPanel(
    t('connection'),
    rows([
      [t('local'), t('unlinked')],
      ['Ara Edge / MQTT', t('unlinked')],
      [t('result'), t(state.linkTest)],
    ]) +
      `<div class="actions device-actions"><button type="button" class="btn" id="link-dry-run">${svg(
        'network',
      )}${t('dryRun')}</button></div>`,
  );
}

export function settings() {
  const langControl = `<label>${t('lang')} <select id="settings-language">${options(
    ['한국어', 'English', 'Русский'],
    ['한국어', 'English', 'Русский'][state.language],
  )}</select></label>`;
  const resize = `<fieldset class="font-levels"><legend>${svg('settings')}${t(
    'fontSize',
  )}</legend><div class="font-choices">${fontLevels
    .map(
      (level, i) =>
        `<label class="font-option"><input type="radio" name="font-level" value="${i}" ${
          i === state.fontLevel ? 'checked' : ''
        }><span>${t(level.label)} <small>${num(level.percent)}%</small></span></label>`,
    )
    .join('')}</div></fieldset>`;

  const content = {
    display: subPanel(t('display'), `<div class="actions device-actions">${langControl}</div>${resize}`),
    operating: subPanel(
      t('operating'),
      rows([
        [t('farm'), `${t('unitCount')} 3`],
        [t('timezone'), 'Asia/Seoul'],
      ]) +
        `<p><label><input id="installed" type="checkbox" ${state.installed ? 'checked' : ''}> ${t(
          'install',
        )}</label></p><p class="muted">${t('installHint')}</p>`,
    ),
    systemConfig:
      subPanel(t('systemConfig'), rows([[t('network'), 'Ara Edge · MQTT']])) +
      subPanel(
        `${t('controllerMap')} · ${name(state.selected)}`,
        sensorRows(data[state.selected - 1]) + inputOutputMap(),
      ) +
      subPanel(
        `${t('timing')} · ${name(state.selected)} · ${t('vent')}`,
        `<label>${t('travelChannel')} <select id="timing-channel">${options(
          ['west', 'east'],
          state.channel,
          true,
        )}</select></label><form id="timing"><div class="form-grid">${['openTime', 'closeTime']
          .map(
            (key) =>
              `<label>${t(key)}<input type="number" name="${key}" min="1" required value="${
                state.timings[timingKey()]?.[key] ?? ''
              }"></label>`,
          )
          .join('')}</div><button class="btn primary">${t(
          'draft',
        )}</button><output id="feedback" aria-live="polite"></output></form>`,
      ),
    users: subPanel(
      t('users'),
      `<p class="muted">${t('demo')}</p><label>${t('role')} <select id="demo-role">${options(
        demoRoles,
        state.demoRole,
        true,
      )}</select></label>` +
        rows([
          [t('session'), t(state.demoRole === 'readonly' ? 'readonly' : 'available')],
          [t('editMapping'), t(['installer', 'hq'].includes(state.demoRole) ? 'available' : 'readonly')],
        ]),
    ),
    connection: connectionView(),
    systemStatus: subPanel(
      t('systemStatus'),
      rows([
        [t('local'), t('connected')],
        ['Ara Edge', t('connected')],
        [t('observed'), '09:45'],
      ]),
    ),
    changes: subPanel(
      t('changes'),
      state.changes.length
        ? rows(
            state.changes.map((item) => [
              t(item.key) + (item.detail ? ` · ${esc(item.detail)}` : ''),
              new Date(item.time).toLocaleString(locales[state.language]),
            ]),
          )
        : `<p>${t('noChanges')}</p>`,
    ),
  };

  const extra =
    {
      systemConfig: vActions(vGo('vLab')),
      users: vActions(vGo('vAccount')),
      systemStatus: vActions(vGo('vService'), vGo('vBackup')),
      connection: vActions(vGo('vService')),
    }[state.activeSettings] || '';

  return heading('settings') + tabs(systemTabs, state.activeSettings, 'system') + content[state.activeSettings] + extra;
}

export function releaseSettings(id, title) {
  const fields = wsFields[id];
  const key = `${state.selected}/${id}/-`;
  const saved = state.workspaceNotes[key] || {};
  const prior = state.applyHistory[key];

  return `<section><p><strong>${name(state.selected)}</strong> · ${title}</p>
    ${
      prior
        ? wsTable(
            [t('result'), t('supplyTime')],
            [
              [
                finalText('로컬 저장 완료', 'Saved locally', 'Сохранено локально'),
                new Date(prior.at).toLocaleString(locales[state.language]),
              ],
              [
                finalText('장치 적용 미확인', 'Device application unconfirmed', 'Применение не подтверждено'),
                '—',
              ],
            ],
          )
        : ''
    }
    <form class="ws-form" data-release-config="${id}" data-config-key="${key}">${fields
    .map((field) => {
      const type = configTypes.find(([matcher]) => matcher.test(field))?.[1] || 'text';
      return `<label>${esc(field)}<input name="${esc(field)}" type="${type}" ${
        type === 'number' ? 'step="any"' : ''
      } value="${esc(saved[field] ?? '')}"></label>`;
    })
    .join('')}
    <div class="ws-tools"><button class="btn primary">${finalText(
      '변경 비교·저장',
      'Review and save',
      'Проверить и сохранить',
    )}</button>
    <button type="reset" class="btn">${t('cancel')}</button></div><output aria-live="polite"></output></form></section>`;
}

export function changeDisplayLanguage(field) {
  const displayNames = ['한국어', 'English', 'Русский'];
  const header = field.id === 'language';
  const next = header ? Number(field.value) : displayNames.indexOf(field.value);
  if (!Number.isInteger(next) || next < 0 || next >= displayNames.length || next === state.language) {
    return;
  }
  const id = field.id;
  const apply = () => {
    state.language = next;
    savePreference(STORAGE_KEYS.language, state.language);
    state.message = '';
    hooks.render();
    document.querySelector(`#${id}`)?.focus();
  };
  if (state.releaseDraft?.isConnected) {
    field.value = header ? String(state.language) : displayNames[state.language];
    const form = state.releaseDraft;
    state.releaseDeferred = null;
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
          apply();
        } else if (choice === 'save') {
          state.releaseDeferred = apply;
          form.requestSubmit();
        }
      },
      field,
    );
    return;
  }
  if (state.dirty) {
    field.value = header ? String(state.language) : displayNames[state.language];
    deferNavigation(field, apply);
    return;
  }
  apply();
}
