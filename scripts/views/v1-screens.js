/**
 * V1 standalone detail & utility views (vRoot, vManual, vService, vAccount, vLab/releaseBench, vBackup, vAlarm, vDrain, vCycle, vPlan).
 */
import { state, alarmOpen, deviceKey, vPolicy } from '../core/state.js';
import { t, finalText } from '../core/i18n.js';
import { num, name, esc, actionTarget } from '../core/format.js';
import { data } from '../data/greenhouses.js';
import {
  rows,
  wsTable,
  fieldButton,
  vAction,
  vGo,
  vActions,
  vPanel,
  vRootReading,
  progress,
  renderRunHistory,
} from '../components/ui.js';
import { inputOutputMap } from './settings.js';

const vStatus = () =>
  rows([
    [t('local'), t('previewOnly')],
    ['Ara Edge', t('previewOnly')],
    [t('vRemote'), t('previewOnly')],
    [t('observed'), '—'],
  ]);

export function vRoot() {
  return (
    vGo('environment') +
    vPanel(
      'vRoot',
      rows([
        [t('house'), name(state.selected)],
        [t('root'), vRootReading()],
        ['VPD', `${num(data[state.selected - 1].vpd, 2)} kPa`],
        [t('result'), t('noData')],
      ]) + vActions(vGo('environment')),
    )
  );
}

export function vManual() {
  const mode = state.vManualState.get(deviceKey()) || 'auto';
  const outputVal = state.vOutputState.has(deviceKey())
    ? `${t(state.vOutputState.get(deviceKey()))} · ${t('preview')}`
    : t('unlinked');
  const controls =
    state.equipmentKind === 'vent'
      ? vActions(
          ...['open', 'close', 'stop'].map(
            (k) =>
              `<button type="button" class="btn ${k === 'stop' ? 'danger' : ''}" data-command="${k}" ${
                state.control ? '' : 'disabled'
              }>${t(k)}</button>`,
          ),
        ) + progress('vent')
      : vActions(
          ...(['side', 'curtain', 'thermal'].includes(state.equipmentKind)
            ? ['open', 'close', 'stop']
            : ['vOn', 'vOff']
          ).map((k) => vAction('manualOutput', k, `data-output=${k} ${state.control ? '' : 'disabled'}`)),
        );

  return (
    `<button type="button" class="btn" data-device="${state.equipmentKind}">${t(state.equipmentKind)}</button>` +
    vPanel(
      'vManual',
      rows([
        [t('actionTarget'), `${name(state.selected)} · ${t(state.equipmentKind)}`],
        [t('mode'), t(mode)],
        [t('result'), outputVal],
      ]) +
        vActions(
          vAction('mode', 'vManualMode', state.control ? '' : 'disabled'),
          vAction('mode', 'auto', state.control ? 'data-automatic' : 'disabled'),
          vGo('login'),
        ) +
        controls,
    )
  );
}

export function vService() {
  return vPanel(
    'vService',
    vStatus() + vActions(vAction('diagnostics', 'connection'), vAction('system', 'systemStatus')),
  );
}

export function vAccount() {
  return vPanel(
    'vAccount',
    rows([
      [t('role'), t(state.demoRole)],
      [t('session'), t(state.vAccountLocked ? 'readonly' : 'available')],
    ]) +
      vActions(
        vAction('account', state.vAccountLocked ? 'vUnlock' : 'vLock', state.demoRole === 'hq' ? '' : 'disabled'),
        vAction('users', 'users'),
      ),
  );
}

export function releaseBench() {
  const matches = state.vBenchTarget?.house === state.selected;
  const status = wsTable(
    [t('actionTarget'), t('result')],
    [
      [t('house'), name(state.selected)],
      [t('role'), t(state.demoRole)],
      [t('output'), matches ? state.vBenchTarget.channel : '—'],
      [
        finalText('출력 요청', 'Output request', 'Запрос выхода'),
        matches && state.vBenchRequested ? t('vTested') : t('notTested'),
      ],
      [finalText('컨트롤러 응답', 'Controller response', 'Ответ контроллера'), t('unlinked')],
      [t('vLamp'), matches && state.vLamp ? t('confirm') : t('notTested')],
      [finalText('실제 장비 현장 확인', 'Physical equipment check', 'Осмотр оборудования'), t('unchecked')],
    ],
  );
  return vPanel(
    'vLab',
    status +
      inputOutputMap() +
      vActions(
        vAction('bench', 'vOutput', ['installer', 'hq'].includes(state.demoRole) ? '' : 'disabled'),
        vAction('lamp', 'vLamp', matches && state.vBenchRequested ? '' : 'disabled'),
        vAction('config', 'systemConfig'),
      ),
  );
}

export function vBackup() {
  return vPanel(
    'vBackup',
    rows([
      ['FarmTOS-ON', 'UI V1'],
      [t('system'), t('unlinked')],
    ]) +
      vActions(
        vAction('export', 'vExport', state.demoRole === 'hq' ? '' : 'disabled'),
        vAction('restore', 'vRestore', state.demoRole === 'hq' ? '' : 'disabled'),
        vAction('system', 'systemStatus'),
      ),
  );
}

export function vAlarm() {
  return vPanel(
    'vAlarm',
    rows([
      [t('actionTarget'), `${name(2)} · ${t('vent')}`],
      [t('result'), t(alarmOpen() ? 'fieldFail' : 'alarmResolved')],
    ]) +
      `<p>${t('vRainCheck')}</p>` +
      vActions(
        fieldButton(),
        vAction('active', 'alarmActive'),
        vAction('history', 'alarmHistory'),
        vAction('return', 'vReturn', state.alarmOrigin ? '' : 'disabled'),
      ),
  );
}

export function vDrain() {
  return vPanel(
    'vDrain',
    rows([
      [t('actionTarget'), `${name(state.selected)} · ${data[state.selected - 1].zone || '—'}`],
      [t('result'), t('noData')],
      ['EC', '—'],
      ['pH', '—'],
    ]) + vActions(vAction('fertHistory', 'history'), vGo('irrigation')),
  );
}

export function vCycle() {
  return vPanel(
    'vCycle',
    progress('fert') +
      renderRunHistory('fert') +
      vActions(vAction('fertHistory', 'history'), vAction('fertDelivery', 'delivery')),
  );
}

export function vPlan() {
  const pol = vPolicy();
  return vPanel(
    'vPlan',
    rows([
      [t('actionTarget'), actionTarget('fert')],
      [t('runAt'), state.fert.time],
      [t('method'), t(state.fert.method)],
    ]) +
      `<form id="v-policy"><div class="form-grid"><label>${t('vWeek')}<select name="days"><option value="daily" ${
        pol.days === 'daily' ? 'selected' : ''
      }>7 / 7</option><option value="weekdays" ${
        pol.days === 'weekdays' ? 'selected' : ''
      }>5 / 7</option></select></label><label>${t(
        'vVersion',
      )}<input name="version" required maxlength="24" value="${esc(
        pol.version || '1.0',
      )}"></label><label>EC (dS/m)<input type="number" name="ec" required min="0" step=".01" value="${esc(
        pol.ec ?? state.recipes[state.recipeId].ec,
      )}"></label><label>pH<input type="number" name="ph" required min="0" max="14" step=".01" value="${esc(
        pol.ph ?? state.recipes[state.recipeId].ph,
      )}"></label><label>${t('vEffective')}<input type="datetime-local" name="effective" value="${esc(
        pol.effective || '',
      )}" required></label></div><button class="btn primary" ${state.control ? '' : 'disabled'}>${t(
        'draft',
      )}</button><output id="v-policy-result"></output></form>` +
      vActions(vAction('fertOperation', 'operation')),
  );
}
