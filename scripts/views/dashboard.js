/**
 * Dashboard view and release operations overview cards.
 */
import { state, alarmOpen, inFlight } from '../core/state.js';
import { t, finalText } from '../core/i18n.js';
import { num, name, esc, actionTarget } from '../core/format.js';
import { svg } from '../core/icons.js';
import { data } from '../data/greenhouses.js';
import {
  btn,
  metric,
  rows,
  card,
  heading,
  eventRows,
  deviceRows,
  vAction,
} from '../components/ui.js';

export function dashboard() {
  const h = data[state.selected - 1];
  const weather = [
    [t('temp'), `${num(18.6, 1)} °C`],
    [t('rh'), '82 %'],
    [t('wind'), `${t('nw')} ${num(2.8, 1)} m/s`],
    [t('solar'), '186 W/m²'],
    [t('accSolar'), t('noData')],
    [t('rain'), t('rainYes')],
  ];
  return (
    heading('dashboard') +
    (state.selected === 2 && alarmOpen()
      ? `<div class="notice line"><div><strong>${t('alert')}</strong><p>${t('alertBody')}</p></div>${btn(
          'inspect',
          'ventDetail',
          2,
        )}</div>`
      : '') +
    `<section class="panel"><h2 class="compact">${t('weather')} · ${t(
      'sharedWeather',
    )}</h2><div class="strip subhead">${weather
      .map(([label, value]) => `<div><span class="muted">${label}</span><strong>${value}</strong></div>`)
      .join('')}</div></section>
    <h2>${name(state.selected)} · ${t('overviewHome')}</h2><div class="grid">
    ${card(t('environment'), metric(h) + rows([[t('sensorCount'), h.sensors.length]]), btn('more', 'environment'))}
    ${card(t('equipment'), deviceRows(h), btn('more', 'equipment'))}
    ${
      state.installed && h.zone
        ? card(
            t('irrigation'),
            rows([
              [t('tank'), t('waiting')],
              [t('zone'), h.zone],
              [t('next'), '10:00'],
            ]),
            btn('more', 'irrigation'),
          )
        : ''
    }
    ${card(
      t('last'),
      state.selected === 2 ? eventRows() : `<p class="muted">${t('noEvents')}</p>`,
      btn('more', 'events'),
    )}
    ${card(
      t('system'),
      rows([
        [t('local'), t('connected')],
        ['Ara Edge', t('connected')],
      ]),
    )}
    </div>`
  );
}

export function operationsOverview() {
  const zone = data[state.selected - 1].zone;
  const policy = state.policies[zone];
  const supply = inFlight('fert');
  const pending = state.selected === 2 && alarmOpen();
  const status = [
    ['로컬 제어기', t('unlinked')],
    ['Ara Edge / MQTT', t('unlinked')],
    [t('session'), t(state.control ? 'active' : 'readonly')],
  ];

  return `<section class="release-overview" aria-label="${finalText(
    '오늘의 운영',
    'Today’s operations',
    'Операции сегодня',
  )}">
    <article class="ws-block ${alarmOpen() ? 'release-alert' : ''}"><h2>${svg('alarm')}${t('alarmActive')}</h2>
    <p><strong>${alarmOpen() ? `${name(2)} · ${t('vent')}` : t('noActive')}</strong></p>
    <p>${alarmOpen() ? t('stillActive') : t('noEvents')}</p>
    ${alarmOpen() ? vAction('alert', pending ? 'inspect' : 'alertCenter') : ''}</article>
    <article class="ws-block"><h2>${svg('water')}${finalText(
    '다음 양액 작업',
    'Next fertigation task',
    'Следующая фертигация',
  )}</h2>
    <p><strong>${policy ? esc(actionTarget('fert', policy)) : t('noZone')}</strong></p>
    ${
      policy
        ? rows([
            [t('runAt'), esc(policy.time)],
            [t('quantity'), `${num(policy.quantity)} ${policy.method === 'byTime' ? 's' : 'L'}`],
          ])
        : ''
    }
    ${supply ? `<p>${t('active')} · ${esc(actionTarget('fert', supply))}</p>` : ''}
    ${
      state.installed && policy
        ? `<button type="button" class="btn" data-ws-screen="28">${t('delivery')}</button>`
        : ''
    }</article>
    <article class="ws-block"><h2>${svg('network')}${t('systemStatus')}</h2>
    <p><strong>${name(state.selected)}</strong></p>${rows(status)}
    <button type="button" class="btn" data-ws-screen="40">${t('connection')}</button></article>
  </section>`;
}
