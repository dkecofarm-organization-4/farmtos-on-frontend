/**
 * Equipment control, device directory, vent detail, schedule, strategy copy, and vent workspace views.
 */
import { readPreference, savePreference, STORAGE_KEYS } from '../core/storage.js';
import {
  state,
  houseRules,
  deviceKey,
  inspection,
  alarmOpen,
  addChange,
} from '../core/state.js';
import { hooks } from '../core/hooks.js';
import { t, finalText } from '../core/i18n.js';
import { num, name, esc, ruleTime } from '../core/format.js';
import { svg } from '../core/icons.js';
import { data, deviceTypes, deviceLimits, makeRules } from '../data/greenhouses.js';
import {
  btn,
  rows,
  card,
  heading,
  overviewLabel,
  subPanel,
  scopedTable,
  wsTable,
  fieldButton,
  vAction,
  vGo,
  vActions,
  eventRows,
  deviceRows,
  progress,
  renderRunHistory,
} from '../components/ui.js';
import { confirmAction } from '../components/dialog.js';

export function equipment() {
  const h = data[state.selected - 1];
  return (
    heading('equipment') +
    overviewLabel() +
    `<div class="grid">
      ${card(t('equipment'), deviceRows(h), btn('allDevices', 'deviceDirectory'))}
      ${card(
        t('mode'),
        rows([
          [t('mode'), t('auto')],
          [t('equipmentCount'), h.devices.length],
        ]),
      )}
      ${card(
        t('last'),
        state.selected === 2 ? eventRows() : `<p class="muted">${t('noEvents')}</p>`,
        btn('more', 'events'),
      )}
    </div>`
  );
}

export function deviceDirectory() {
  const h = data[state.selected - 1];
  return (
    btn('backEquipment', 'equipment') +
    heading('allDevices') +
    overviewLabel() +
    `<div class="grid">${h.devices
      .map((key) =>
        card(
          t(key),
          rows([
            [t('mode'), t('auto')],
            [
              t('result'),
              key === 'vent'
                ? t(h.id === 2 && alarmOpen() ? 'fieldFail' : 'unknown')
                : ['curtain', 'thermal'].includes(key)
                  ? `${t('estimated')} 30 %`
                  : t('stopped'),
            ],
          ]),
          `<button type="button" class="btn" data-card-more data-device="${key}">${t('more')}</button>`,
        ),
      )
      .join('')}</div>`
  );
}

export function ventDetail() {
  return (
    btn('backEquipment', 'equipment') +
    heading('vent') +
    (state.selected === 2
      ? `<div class="${alarmOpen() ? 'notice' : 'panel'}"><strong>${t('field')} · ${t(
          alarmOpen() ? 'fieldFail' : 'fieldClosed',
        )}</strong>${alarmOpen() ? `<p>${t('siteHelp')}</p>` : ''}${
          inspection() ? `<p class="muted">${t(inspection().actor || 'operator')} · ${inspection().time}</p>` : ''
        }${inspection()?.note ? `<p>${esc(inspection().note)}</p>` : ''}${fieldButton()}</div>`
      : '') +
    `<div class="grid">${card(
      t('vent'),
      rows([
        [t('mode'), t('auto')],
        [t('target'), state.selected === 2 ? '0 %' : '30 %'],
        [t('estimated'), state.selected === 2 ? '0 %' : t('unknown')],
      ]),
      btn('schedule', 'schedule'),
    )}
    ${card(
      t('command'),
      rows([
        [t('command'), state.selected === 2 ? t('done') : '—'],
        [t('field'), t(state.selected === 2 ? (alarmOpen() ? 'fieldFail' : 'fieldClosed') : 'unchecked')],
      ]),
    )}
    </div>
    <section class="panel"><h2 class="compact">${t('vent')} · ${name(
      state.selected,
    )}</h2><p class="muted">${t('paused')}</p><div class="actions device-actions">${['open', 'stop', 'close']
      .map(
        (key) =>
          `<button type="button" class="btn ${key === 'stop' ? 'danger' : ''}" data-command="${key}" ${
            !state.control ? 'disabled' : ''
          }>${t(key)}</button>`,
      )
      .join('')}</div><output id="feedback" aria-live="polite">${state.message}</output></section>` +
    progress('vent')
  );
}

export function devicePolicyPanel() {
  const kind = deviceTypes[state.equipmentKind];
  const policy = state.devicePolicies[deviceKey()];
  const unit = deviceLimits[kind][2];
  return subPanel(
    t('operation'),
    rows([
      [t('actionTarget'), `${name(state.selected)} · ${t(state.equipmentKind)}`],
      [t('setpoint'), policy ? `${num(policy.value, 1)} ${unit}` : t('criteriaPending')],
    ]) +
      `<button type="button" class="btn" data-dialog="editDevice" ${state.control ? '' : 'disabled'}>${t(
        'editPolicy',
      )}</button>`,
  );
}

export function detailEquipment() {
  const h = data[state.selected - 1];
  if (!h.devices.includes(state.equipmentKind)) state.equipmentKind = 'vent';
  const tools = btn('deviceHistory', 'deviceHistory');
  let base;
  if (state.equipmentKind === 'vent') {
    base = ventDetail().replace(
      '<section class="panel">',
      `<div class="actions device-actions">${btn('strategy', 'ventStrategy')}${tools}</div><section class="panel">`,
    );
  } else {
    const installedState = ['curtain', 'thermal'].includes(state.equipmentKind)
      ? `${t('estimated')} 30 %`
      : t('stopped');
    base =
      btn('backEquipment', 'equipment') +
      heading(state.equipmentKind) +
      overviewLabel() +
      subPanel(
        t(state.equipmentKind),
        rows([
          [t('mode'), t('auto')],
          [t('result'), installedState],
          [t('command'), t('unlinked')],
        ]) +
          tools +
          devicePolicyPanel(),
      );
  }
  return base + vActions(vGo('vManual'));
}

export function schedule() {
  const basisOptions = ['fixed', 'sunrise', 'sunset'];
  return (
    btn('vent', 'ventDetail') +
    heading('schedule') +
    `<div class="actions device-actions"><button type="button" class="btn" data-page="strategyCopy">${svg(
      'settings',
    )}${t('strategyCopy')}</button></div>` +
    `<p class="muted">${name(state.selected)} · ${t('vent')} · ${t(
      'paused',
    )}</p><form id="rules"><div class="rule-grid">
    ${houseRules()
      .map(
        (rule, i) => `<section class="panel rule"><h3>${t('rule')} ${i + 1}</h3>
        <label>${t('basis')}<select data-rule="${i}" data-field="basis">${basisOptions
          .map((key) => `<option value="${key}" ${rule.basis === key ? 'selected' : ''}>${t(key)}</option>`)
          .join('')}</select></label>
        ${
          rule.basis === 'fixed'
            ? `<label>${t('time')}<input required type="time" value="${rule.time}" data-rule="${i}" data-field="time"></label>`
            : `<label>${t('offset')}<input required type="number" value="${rule.offset}" data-rule="${i}" data-field="offset"></label>`
        }
        <label>${t('min')}<input required type="number" min="0" max="100" value="${rule.min}" data-rule="${i}" data-field="min"></label>
        <label>${t('max')}<input required type="number" min="0" max="100" value="${rule.max}" data-rule="${i}" data-field="max"></label></section>`,
      )
      .join('')}</div>
    <button class="btn primary">${t('draft')}</button><output id="feedback" aria-live="polite">${
      state.message
    }</output></form>`
  );
}

export function strategyView() {
  const saved = readPreference(STORAGE_KEYS.rulesPrefix + state.selected, null);
  const values = saved || makeRules();
  return subPanel(
    t('schedule'),
    `<p class="muted">${t(saved ? 'savedStrategy' : 'demoStrategy')} · ${name(state.selected)} · ${t(
      'vent',
    )}</p>` +
      scopedTable(
        ['rule', 'basis', 'min', 'max'],
        values.map((rule, i) => [String(i + 1), ruleTime(rule), `${num(rule.min)} %`, `${num(rule.max)} %`]),
      ) +
      `<p class="muted">${t('strategyActual')}</p>` +
      btn('schedule', 'schedule'),
  );
}

export function strategyCopy() {
  const source = readPreference(STORAGE_KEYS.rulesPrefix + state.selected, null);
  const attempt = state.lastCopyAttempt;
  const results = attempt?.sourceId === state.selected ? attempt.results : [];
  const targets = data.filter((house) => house.id !== state.selected && house.devices.includes('vent'));
  const targetRows = targets
    .map(
      (house) =>
        `<label class="font-option"><input type="checkbox" name="copy-house" value="${house.id}" ${
          results.some((result) => result.id === house.id && !result.saved) ? 'checked' : ''
        }>${name(
          house.id,
        )} · ${t('vent')}</label>`,
    )
    .join('');
  const body =
    rows([
      [t('copyFrom'), `${name(state.selected)} · ${t('vent')}`],
      [t('copyScope'), t('onlySchedule')],
    ]) +
    (!source
      ? `<p class="muted">${t('needSavedStrategy')}</p>`
      : `<form id="copy-plan"><fieldset class="font-levels"><legend>${svg('equipment')}${t(
          'copyTargets',
        )}</legend><div class="font-choices">${targetRows}</div></fieldset><div class="actions device-actions"><button type="submit" class="btn primary" ${
          state.control ? '' : 'disabled'
        }>${t('previewCopy')}</button></div><output id="feedback" aria-live="polite"></output></form>`);
  const result = results.length
    ? subPanel(
        t('copyResult'),
        rows(results.map(({ id, saved }) => [
          `${name(id)} · ${t('vent')}`,
          t(saved ? 'savedStrategy' : 'saveFailed'),
        ])),
      )
    : '';
  return btn('schedule', 'schedule') + heading('strategyCopy') + subPanel(t('copyScope'), body) + result;
}

export function planCopy(e) {
  const sourceId = state.selected;
  const payload = new FormData(e.target);
  const destinations = [...new Set(payload.getAll('copy-house').map(Number))].filter(
    (id) => id !== sourceId && data.some((h) => h.id === id && h.devices.includes('vent')),
  );
  const source = readPreference(STORAGE_KEYS.rulesPrefix + sourceId, null);
  if (!state.control || !source || !destinations.length) {
    document.querySelector('#feedback').textContent = t('chooseTarget');
    return;
  }
  const body =
    rows([
      [t('copyFrom'), `${name(sourceId)} · ${t('vent')}`],
      [t('copyScope'), t('onlySchedule')],
    ]) +
    scopedTable(
      ['house', 'changes'],
      destinations.map((id) => {
        const prior = readPreference(STORAGE_KEYS.rulesPrefix + id, null) || makeRules();
        const count = source.reduce(
          (n, rule, i) => n + Number(JSON.stringify(rule) !== JSON.stringify(prior[i])),
          0,
        );
        return [name(id), `${count} / ${source.length}`];
      }),
    );
  confirmAction(
    'previewCopy',
    body,
    () => {
      if (!state.control) return;
      const results = destinations.map((id) => {
        const clone = source.map((rule) => ({ ...rule }));
        const saved = savePreference(STORAGE_KEYS.rulesPrefix + id, clone);
        if (saved) state.rulesByHouse.set(id, clone);
        return { id, saved };
      });
      state.lastCopyAttempt = { sourceId, results };
      if (results.some((item) => item.saved)) addChange('strategyCopy');
      hooks.render();
    },
    e.submitter,
  );
}

export function ventEvidence() {
  const h = data[state.selected - 1];
  const plan = houseRules();
  const last = state.runs.find((job) => job.area === 'vent' && job.house === state.selected);
  return wsTable(
    [finalText('운전 근거', 'Operating evidence', 'Основание работы'), t('result')],
    [
      [t('actionTarget'), `${name(state.selected)} · ${t('vent')}`],
      [t('temp'), `${num(h.temp, 1)} °C`],
      [t('rh'), `${num(h.rh)} %`],
      ['VPD', `${num(h.vpd, 2)} kPa`],
      [t('rule'), plan.length ? `${plan.length} · ${t('temporary')}` : '—'],
      [t('rain'), state.selected === 2 && alarmOpen() ? t('fieldFail') : t('unlinked')],
      [t('command'), last ? `${t(last.kind)} · ${last.time}` : '—'],
      [t('output'), t('unlinked')],
    ],
  );
}

export function ventWorkspace(id, nav) {
  const zone = name(state.selected);
  const manual = state.vManualState.get(deviceKey()) || 'auto';
  const last = state.runs.find((job) => job.area === 'vent' && job.house === state.selected);
  const record = state.selected === 2 ? inspection() : null;
  const title = `${t('vent')} · ${zone}`;
  const section = (label, body, cls = '') => `<section class="ws-block ${cls}"><h2>${label}</h2>${body}</section>`;

  const status = wsTable(
    [t('actionTarget'), t('result')],
    [
      [t('command'), last ? `${t(last.kind)} · ${t(last.status)}` : '—'],
      [t('output'), t('unlinked')],
      [t('estimated'), state.selected === 2 ? `0 % · ${t('temporary')}` : t('unknown')],
      [t('field'), record ? `${t(record.result)} · ${record.time}` : t('unchecked')],
    ],
  );

  const actions = `<div class="ws-tools">${vAction(
    'mode',
    'vManualMode',
    state.control ? '' : 'disabled',
  )}${vAction('mode', 'auto', state.control ? 'data-automatic' : 'disabled')}${vGo('login')}${btn(
    'strategy',
    'ventStrategy',
  )}${btn('deviceHistory', 'deviceHistory')}</div>
  <p>${t('mode')}: ${t(manual)}</p><p class="muted">${t('vDemoOnly')}</p>
  <div class="ws-tools">${['open', 'stop', 'close']
    .map(
      (key) =>
        `<button type="button" class="btn ${key === 'stop' ? 'danger' : ''}" data-command="${key}" ${
          state.control &&
          (manual === 'vManualMode' || key === 'stop') &&
          (!(state.selected === 2 && alarmOpen()) || key !== 'open')
            ? ''
            : 'disabled'
        }>${t(key)}</button>`,
    )
    .join('')}</div>`;

  const safety = wsTable(
    [t('safetyCheck'), t('result')],
    [
      [t('rain'), state.selected === 2 && alarmOpen() ? t('fieldFail') : t('unlinked')],
      [t('local'), t('unlinked')],
      ['Ara Edge / MQTT', t('unlinked')],
    ],
  );

  const field =
    state.selected === 2
      ? `<p>${t(alarmOpen() ? 'stillActive' : 'fieldClosed')}</p><p>${t('vRainCheck')}</p>${fieldButton()}${
          state.alarmOrigin ? vAction('return', 'vReturn') : ''
        }`
      : `<p>${t('noActive')}</p>`;

  return `<section id="workspace-0829"><h1 tabindex="-1">${title}</h1>${nav}<div class="ws-layout">
    ${section(t('strategy'), strategyView(), 'wide')}
    ${section(t('safetyCheck'), safety + ventEvidence())}
    ${section(t('vManual'), actions)}
    ${section(t('result'), status + progress('vent'))}
    ${section(t('vAlarm'), field)}
    ${section(t('deviceHistory'), renderRunHistory('vent'), 'full')}
  </div></section>`;
}
