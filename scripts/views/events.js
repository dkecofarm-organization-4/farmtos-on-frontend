/**
 * Alarms & Events views and rain alarm action links.
 */
import { state, alarmOpen } from '../core/state.js';
import { t } from '../core/i18n.js';
import { name } from '../core/format.js';
import { eventTabs } from '../data/greenhouses.js';
import {
  btn,
  rows,
  card,
  heading,
  tabs,
  subPanel,
  wsEmpty,
  fieldButton,
  vAction,
  vActions,
  renderRunHistory,
} from '../components/ui.js';

export function rainAlarmLink() {
  if (state.selected !== 2 || !alarmOpen()) return wsEmpty();
  return `<p>${name(2)} · ${t('vent')} · ${t('stillActive')}</p><div class="ws-tools">${vAction(
    'alarm',
    'vAlarm',
  )}${btn('inspect', 'ventDetail', 2)}${fieldButton()}</div>`;
}

export function eventView() {
  const nav = tabs(eventTabs, state.eventTab, 'event');
  let html;

  if (state.eventTab === 'overviewHome') {
    const open = state.selected === 2 && alarmOpen();
    const history = state.selected === 2 ? 1 + state.fieldRecords.length : 0;
    const quick = (key, label) =>
      `<button type="button" class="btn" data-card-more data-group="event" data-tab="${key}">${t(label)}</button>`;
    html =
      heading('events') +
      nav +
      `<div class="grid">${card(t('alarmActive'), rows([[t('result'), open ? '1' : '0']]), quick('alarmActive', 'more'))}
      ${card(t('alarmHistory'), rows([[t('result'), String(history)]]), quick('alarmHistory', 'more'))}
      ${card(
        t('eventHistory'),
        rows([
          [
            t('result'),
            String(
              (state.selected === 2 ? 1 : 0) +
                state.runs.filter((job) => job.area === 'vent' && job.house === state.selected).length,
            ),
          ],
        ]),
        quick('eventHistory', 'more'),
      )}</div>`;
  } else {
    let body = t('noEvents');
    if (state.selected === 2) {
      if (state.eventTab === 'alarmActive') {
        body = alarmOpen()
          ? rows([['09:42', t('fieldFail')]]) +
            `<p>${t('stillActive')}</p><button type="button" class="btn" id="ack" ${
              state.acknowledged ? 'disabled' : ''
            }>${t(state.acknowledged ? 'acknowledged' : 'acknowledge')}</button> ${btn(
              'inspect',
              'ventDetail',
              2,
            )}`
          : `<p>${t('noActive')}</p>`;
      }
      if (state.eventTab === 'alarmHistory') {
        body = rows([['09:42', t('fieldFail')], ...state.fieldRecords.map((rec) => [rec.time, t(rec.result)])]);
      }
      if (state.eventTab === 'eventHistory') {
        body = rows([['09:40', t('done')]]) + renderRunHistory('vent');
      }
    }
    html = heading('events') + nav + subPanel(t(state.eventTab), body);
  }

  return html + (state.eventTab === 'alarmActive' && alarmOpen() ? vActions(vAction('alarm', 'vAlarm')) : '');
}
