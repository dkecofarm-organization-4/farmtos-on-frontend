/**
 * Fertigation (irrigation) views, supply workspace, recipes, production, hardware, queue, and maintenance.
 */
import { savePreference, STORAGE_KEYS } from '../core/storage.js';
import {
  state,
  inFlight,
  usePolicy,
  recordRun,
  setRun,
  supplyZone,
  supplyJobs,
  supplyChecked,
} from '../core/state.js';
import { hooks } from '../core/hooks.js';
import { t, supplyText } from '../core/i18n.js';
import { num, name, esc, clockTime, recipeText, actionTarget } from '../core/format.js';
import { data, fertTabs } from '../data/greenhouses.js';
import { supplyScreens, supplyFieldNames } from '../data/workspaces.js';
import {
  rows,
  card,
  heading,
  overviewLabel,
  tabs,
  subPanel,
  options,
  scopedTable,
  wsTable,
  wsEmpty,
  vActions,
  vGo,
  fertRows,
  runInfo,
  progress,
} from '../components/ui.js';
import { openDialog, closeDialog, confirmAction } from '../components/dialog.js';
import { supplyBlockReason } from '../components/integrity-panel.js';

export function recipeSummary() {
  const r = state.recipes[state.recipeId];
  const commands = `<button type="button" class="btn" data-dialog="editRecipe" ${
    state.control ? '' : 'disabled'
  }>${t('editRecipe')}</button>`;
  return (
    subPanel(
      t('recipeRegister'),
      scopedTable(
        ['recipe', 'ecMetric', 'phMetric'],
        Object.entries(state.recipes).map(([id, row]) => [id, num(row.ec, 2), num(row.ph, 2)]),
      ),
    ) +
    subPanel(
      t('recipeDetail'),
      `<label>${t('recipe')} <select id="recipe-select">${options(
        Object.keys(state.recipes),
        state.recipeId,
      )}</select></label>` +
        rows([
          [t('setpoint'), recipeText(r)],
          [t('temporary'), t('demo')],
        ]) +
        commands,
    )
  );
}

export function productionSummary() {
  const r = state.batch?.recipeSnapshot || state.recipes[state.recipeId];
  const status = state.batch ? t(state.batch.status) : t('ready');
  const occupied = state.batch?.status === 'running';
  const activeSupply = !!inFlight('fert');
  return (
    `<div class="grid">${card(
      t('productionBatch'),
      rows([
        [t('recipe'), state.batch?.recipeId || state.recipeId],
        [t('runProgress'), status],
        [t('quantity'), state.batch ? `${num(state.batch.quantity)} L` : '—'],
      ]),
    )}
    ${card(
      t('mix'),
      rows([
        [t('result'), occupied ? t('tankBusy') : t('ready')],
        ['EC', t('noData')],
        ['pH', t('noData')],
      ]),
    )}
    ${card(
      t('quality'),
      rows([
        [t('setpoint'), recipeText(r)],
        [t('actual'), t('noData')],
      ]),
    )}</div>` +
    subPanel(
      t('production'),
      `<p class="muted">${t('demo')}</p>` +
        (activeSupply ? `<p>${t('tankBusy')}</p>` : '') +
        `<div class="actions device-actions"><button type="button" class="btn primary" data-dialog="batchStart" ${
          !state.control || occupied || activeSupply ? 'disabled' : ''
        }>${t('batchStart')}</button>
        ${
          occupied
            ? `<button type="button" class="btn" data-batch="complete" ${state.control ? '' : 'disabled'}>${t(
                'advanceDone',
              )}</button><button type="button" class="btn danger" data-batch="stoppedRun" ${
                state.control ? '' : 'disabled'
              }>${t('stop')}</button>`
            : ''
        }</div>`,
    )
  );
}

export function fertHardware() {
  return `<div class="grid">${card(
    t('tanks'),
    rows(['A', 'B', 'C', 'A′', 'B′'].map((id) => [id, t('noData')])),
  )}${card(
    t('pump'),
    rows([
      [t('pump'), t('stopped')],
      [t('result'), t('unlinked')],
    ]),
  )}${card(
    t('valves'),
    rows(data.filter((h) => h.zone).map((h) => [`${t('zone')} ${h.zone}`, t('unlinked')])),
  )}</div>`;
}

export function irrigationQueue() {
  const active = inFlight('fert');
  const candidates = Object.values(state.policies).sort((a, b) => a.time.localeCompare(b.time));
  return (
    subPanel(
      t('queue'),
      `<p class="muted">${t('queueNote')}</p>` +
        scopedTable(
          ['zone', 'house', 'runAt', 'method', 'result'],
          candidates.map((policy) => {
            const h = data.find((item) => item.zone === policy.zone);
            const stateLabel =
              active?.zone === policy.zone ? t(active.status) : active ? t('tankBusy') : t('planned');
            return [esc(policy.zone), h ? name(h.id) : t('noZone'), esc(policy.time), t(policy.method), stateLabel];
          }),
        ),
    ) + (active ? subPanel(t('runProgress'), runInfo(active)) : '')
  );
}

export function maintenancePanel() {
  const other = data[state.selected - 1];
  return subPanel(
    t('calibration'),
    rows([
      [t('house'), name(state.selected)],
      [t('zone'), other.zone || t('noZone')],
      [t('check'), t('pending')],
      ['EC', t('noData')],
      ['pH', t('noData')],
    ]) +
      `<button type="button" class="btn" data-dialog="qualityFeedback" ${!other.zone ? 'disabled' : ''}>${t(
        'qualityFeedback',
      )}</button>`,
  );
}

export function supplyHistory() {
  return (
    wsTable(
      [
        t('supplyTime'),
        t('actionTarget'),
        t('setpoint'),
        t('result'),
        supplyText('확인 공급량', 'Confirmed amount', 'Подтверждённый объём'),
      ],
      supplyJobs().map((job) => [
        job.changed || job.time,
        actionTarget('fert', job),
        job.quantity === undefined ? '—' : `${num(job.quantity)} ${job.method === 'byTime' ? 's' : 'L'}`,
        t(job.status),
        '—',
      ]),
    ) + (supplyJobs().length ? '' : wsEmpty())
  );
}

export function supplyCommand(kind, source) {
  if (!state.control) return;
  const active = inFlight('fert');
  if (kind === 'resolveStop') {
    const pending = state.runs.find(
      (job) => job.area === 'fert' && job.zone === supplyZone() && job.stopRequested && job.status === 'unknownRun',
    );
    if (pending) {
      setRun(pending, 'stoppedRun', clockTime());
      hooks.render();
    }
    return;
  }
  if (kind === 'halt') {
    if (!active) return;
    setRun(active, 'unknownRun', clockTime());
    active.stopRequested = true;
    savePreference(STORAGE_KEYS.runs, state.runs);
    hooks.render();
    return;
  }
  const zone = supplyZone();
  const policy = state.policies[zone];
  const reason = supplyBlockReason();
  if (!policy) return;
  const details = () =>
    rows([
      [t('actionTarget'), actionTarget('fert', policy)],
      [t('method'), t(policy.method)],
      [t('quantity'), `${num(policy.quantity)} ${policy.method === 'byTime' ? 's' : 'L'}`],
      [t('runAt'), policy.time],
      [t('check'), t(supplyChecked() ? 'checkPass' : 'checkFail')],
    ]);
  if (reason) {
    openDialog('blocked', details() + rows([[t('result'), esc(reason)]]), [['ok', 'confirm']], () => closeDialog(), source);
    return;
  }
  confirmAction(
    'beforeStart',
    details(),
    () => {
      if (supplyZone() !== zone || state.policies[zone] !== policy || supplyBlockReason()) return;
      usePolicy(zone);
      recordRun('fert', 'start', 'accepted', clockTime());
      hooks.render();
    },
    source,
  );
}

export function supplyFields(id) {
  if (id === 29) {
    return `<label>${t('method')}<select name="method">${options(
      ['byVolume', 'byTime'],
      state.fertDraft.method,
      true,
    )}</select></label><label>${t('quantity')} (${
      state.fertDraft.method === 'byTime' ? 's' : 'L'
    })<input name="quantity" type="number" min="1" step="1" required value="${esc(
      Number.isFinite(state.fertDraft.quantity) ? state.fertDraft.quantity : '',
    )}"></label>`;
  }
  if (id === 28) {
    return `<label>${t('runAt')}<input name="time" type="time" required value="${esc(state.fertDraft.time)}"></label>`;
  }
  return '';
}

export function supplyWorkspace(id, topNav) {
  const zone = supplyZone();
  const policy = state.policies[zone];
  const active = inFlight('fert');
  const recent = supplyJobs()[0];
  const status = active || recent;
  const names = {
    28: ['기본 정보', 'General information', 'Основные сведения'],
    26: ['시작 조건', 'Start conditions', 'Условия запуска'],
    24: ['종료 조건', 'Stop conditions', 'Условия остановки'],
    29: ['공급량 설정', 'Supply amount', 'Объём подачи'],
    27: ['보정·피드백', 'Calibration and feedback', 'Коррекция и обратная связь'],
    25: ['인터락·안전', 'Interlock and safety', 'Блокировка и безопасность'],
    21: ['우선순위·대기', 'Priority and queue', 'Приоритет и очередь'],
  };
  const optional = (supplyFieldNames[id] || [])
    .map(
      ([key, ...label]) =>
        `<label>${supplyText(...label)}<input name="strategy.${key}" value="${esc(
          state.fertDraft.strategy?.[key] || '',
        )}"></label>`,
    )
    .join('');
  const target = policy ? actionTarget('fert', policy) : t('noZone');
  const amount = policy ? `${num(policy.quantity)} ${policy.method === 'byTime' ? 's' : 'L'}` : '—';
  const showStatus = status
    ? runInfo(status) +
      rows([
        [
          supplyText('목표 공급량', 'Target amount', 'Целевой объём'),
          `${num(status.quantity)} ${status.method === 'byTime' ? 's' : 'L'}`,
        ],
        [supplyText('확인 공급량', 'Confirmed amount', 'Подтверждённый объём'), '—'],
        ...(status.stopRequested && status.status === 'unknownRun'
          ? [
              [
                t('halt'),
                supplyText(
                  '정지 요청 · 장비 응답 미확인',
                  'Stop requested · device response unconfirmed',
                  'Запрошена остановка · ответ не подтверждён',
                ),
              ],
            ]
          : []),
      ])
    : wsEmpty();
  const title = supplyText(...names[id]);
  const section = (label, body, cls = '') => `<section class="ws-block ${cls}"><h2>${label}</h2>${body}</section>`;
  const localizedTabs = `<nav class="ws-nav" aria-label="${t('delivery')}">${supplyScreens
    .map(
      (key) =>
        `<button type="button" class="btn" data-ws-screen="${key}" ${
          key === id ? 'aria-current="page"' : ''
        }>${supplyText(...names[key])}</button>`,
    )
    .join('')}</nav>`;
  const strategy = policy
    ? `<form class="ws-form" id="fert-settings"><input type="hidden" name="zone" value="${zone}"><fieldset ${
        state.control ? '' : 'disabled'
      }>${supplyFields(id)}${optional}<p class="muted">${supplyText(
        '전략 조건은 시연 설정으로 저장됩니다. 실제 장비에서 적용 여부를 확인해야 합니다.',
        'Strategy conditions are saved for the demo. Check application on the equipment.',
        'Условия сохранены для демонстрации. Проверьте применение на оборудовании.',
      )}</p><button type="submit" class="btn primary">${t(
        'draft',
      )}</button></fieldset><output id="feedback" aria-live="polite"></output></form>`
    : wsEmpty();
  const targets = wsTable(
    [t('house'), t('zone'), t('quantity'), t('runAt')],
    Object.values(state.policies).map((item) => [
      name(item.zone === 'A' ? 1 : 2),
      item.zone,
      `${num(item.quantity)} ${item.method === 'byTime' ? 's' : 'L'}`,
      item.time,
    ]),
  );
  const commands =
    `<label><input type="checkbox" id="supply-precheck" ${supplyChecked() ? 'checked' : ''} ${
      policy && state.control ? '' : 'disabled'
    }> ${t('checkPass')}</label><div class="ws-tools"><button type="button" class="btn primary" data-supply-command="start" ${
      policy && state.control ? '' : 'disabled'
    }>${t('start')}</button><button type="button" class="btn danger" data-supply-command="halt" ${
      active && state.control ? '' : 'disabled'
    }>${t('halt')}</button></div>` +
    (status?.stopRequested && status.status === 'unknownRun' && status.zone === zone && state.control
      ? "<button type='button' class='btn' data-supply-command='resolveStop'>시연 정지 응답 기록</button>"
      : '') +
    (active && state.control
      ? `<div class="ws-tools">${(active.status === 'accepted'
          ? ['advance']
          : ['advanceDone', 'advanceFail', 'advanceUnknown']
        )
          .map(
            (key) => `<button type="button" class="btn" data-advance="${key}" data-area="fert">${t(key)}</button>`,
          )
          .join('')}</div>`
      : '');

  return `<section id="workspace-0829"><h1 tabindex="-1">${title}</h1>${topNav}${localizedTabs}
    <div class="ws-metrics">${[
      [t('actionTarget'), target],
      [t('quantity'), amount],
      [t('runAt'), policy?.time || '—'],
    ]
      .map(([label, value]) => `<article class="ws-metric"><span>${label}</span><strong>${value}</strong></article>`)
      .join('')}</div>
    <div class="ws-layout">
      ${section(supplyText('공급 전략 목록', 'Supply strategies', 'Стратегии подачи'), targets)}
      ${section(title, strategy)}
      ${section(
        supplyText('조건 확인·공급 조작', 'Checks and supply controls', 'Проверки и управление подачей'),
        commands + showStatus,
      )}
      ${section(t('history'), supplyHistory(), 'full')}
    </div>
  </section>`;
}

export function irrigation() {
  const h = data[state.selected - 1];
  const summary =
    card(
      t('zone'),
      rows([
        [t('house'), name(state.selected)],
        [t('zone'), h.zone || t('noZone')],
        [t('actual'), h.zone ? '40 L' : '—'],
      ]),
    ) +
    card(t('sharedUnit'), fertRows()) +
    card(
      t('setpoint'),
      rows([
        [t('recipe'), state.recipeId],
        ['EC', `${num(state.recipes[state.recipeId].ec, 2)} dS/m`],
        ['pH', num(state.recipes[state.recipeId].ph, 2)],
      ]),
    ) +
    card(
      t('actual'),
      rows([
        ['EC', t('noData')],
        ['pH', t('noData')],
      ]),
    );
  const setting = `<form id="fert-settings" class="panel"><h2 class="compact">${t(
    'flow',
  )}</h2><div class="form-grid"><label>${t('zone')}<select name="zone">${options(
    ['A', 'B'],
    state.fertDraft.zone,
  )}</select></label><label>${t('method')}<select name="method">${options(
    ['byVolume', 'byTime'],
    state.fertDraft.method,
    true,
  )}</select></label><label>${t('quantity')} (${
    state.fertDraft.method === 'byTime' ? 's' : 'L'
  })<input required min="1" step="1" type="number" name="quantity" value="${
    Number.isFinite(state.fertDraft.quantity) ? state.fertDraft.quantity : ''
  }"></label><label>${t('runAt')}<input required type="time" name="time" value="${
    /^[0-9]{2}:[0-9]{2}$/.test(state.fertDraft.time) ? state.fertDraft.time : ''
  }"></label></div><button class="btn primary">${t('draft')}</button></form>`;
  const actions =
    `<p class="muted">${t('paused')}</p>` +
    rows([
      [t('zone'), state.fert.zone],
      [t('method'), t(state.fert.method)],
      [t('quantity'), `${num(state.fert.quantity)} ${state.fert.method === 'byTime' ? 's' : 'L'}`],
    ]) +
    `<div class="actions device-actions">${['start', 'halt', 'flush']
      .map(
        (key) =>
          `<button type="button" class="btn ${key === 'halt' ? 'danger' : ''}" data-command="${key}" ${
            !state.control || (!h.zone && !(key === 'halt' && inFlight('fert'))) ? 'disabled' : ''
          }>${t(key)}</button>`,
      )
      .join('')}</div>`;
  const content = {
    queue: irrigationQueue(),
    overview:
      `<div class="grid">${summary}</div>` +
      (h.zone
        ? subPanel(
            t('next'),
            rows([
              [t('zone'), h.zone],
              [t('runAt'), state.policies[h.zone].time],
              [t('method'), t(state.policies[h.zone].method)],
            ]),
          )
        : ''),
    operation: setting,
    delivery:
      subPanel(
        t('delivery'),
        rows([
          [t('actionTarget'), actionTarget('fert', inFlight('fert'))],
          [t('result'), t('unlinked')],
        ]) +
          `<p><label><input type="checkbox" id="precheck" ${state.checkPassed ? 'checked' : ''}> ${t(
            'checkPass',
          )}</label></p>` +
          actions,
      ) + progress('fert'),
    recipes: recipeSummary(),
    production: productionSummary(),
    zones: subPanel(
      t('zones'),
      rows(data.filter((item) => item.zone).map((item) => [`${t('zone')} ${item.zone}`, name(item.id)])),
    ),
    hardware: fertHardware(),
    maintenance: maintenancePanel(),
    history: subPanel(t('history'), supplyHistory()),
  };
  const extra =
    {
      overview: vActions(vGo('vDrain')),
      history: vActions(vGo('vCycle'), vGo('vDrain')),
      delivery: vActions(vGo('vCycle')),
      operation: vActions(vGo('vPlan')),
      zones: vActions(vGo('vPlan')),
      recipes: vActions(vGo('vPlan')),
    }[state.activeFert] || '';

  return (
    heading('irrigation') +
    (state.activeFert === 'overview'
      ? overviewLabel()
      : `<p class="muted">${t('tank')} · ${t('sharedUnit')} · ${name(1)} · ${name(2)}</p>`) +
    tabs(fertTabs, state.activeFert, 'fert') +
    content[state.activeFert] +
    `<output id="feedback" aria-live="polite">${state.message}</output>` +
    extra
  );
}
