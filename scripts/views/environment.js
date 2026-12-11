/**
 * Environment & Climate monitoring views.
 */
import { state } from '../core/state.js';
import { t } from '../core/i18n.js';
import { num } from '../core/format.js';
import { data, environmentTabs } from '../data/greenhouses.js';
import {
  metric,
  rows,
  card,
  heading,
  overviewLabel,
  tabs,
  subPanel,
  sensorRows,
  vActions,
  vGo,
} from '../components/ui.js';
import { climatePlot } from '../components/charts.js';

export function environment() {
  const h = data[state.selected - 1];
  const values = [22.0, 22.8, 24.1, 23.8, h.temp];
  const pts = values.map((value, i) => `${46 + i * 155},${138 - (value - 20) * 14}`).join(' ');
  return (
    heading('environment') +
    overviewLabel() +
    `<div class="grid">
      ${card(t('climate'), metric(h) + rows([[t('observed'), '09:45']]))}
      ${card(t('sensors'), sensorRows(h))}
      ${card(
        t('goal'),
        rows([
          [t('temp'), '22–26 °C'],
          [t('rh'), '60–80 %'],
          ['VPD', '0.8–1.6 kPa'],
        ]),
      )}
    </div>
    <section class="panel">
      <h2 class="compact">${t('trend')}</h2>
      <p class="muted">${t('measured')} · °C　|　${t('goal')} 22–26 °C</p>
      <svg class="graph" viewBox="0 0 710 170" role="img" aria-label="${t('trend')}">
        <rect x="46" y="54" width="620" height="56" fill="#dceee6"/>
        <path d="M46 21V138H666" fill="none" stroke="#688493"/>
        <polyline points="${pts}" fill="none" stroke="#176249" stroke-width="4"/>
        ${[26, 22, 20].map((value) => `<text x="15" y="${143 - (value - 20) * 14}">${value}</text>`).join('')}
        ${['05:45', '06:45', '07:45', '08:45', '09:45']
          .map((value, i) => `<text x="${37 + i * 155}" y="158">${value}</text>`)
          .join('')}
      </svg>
    </section>`
  );
}

export function climateView() {
  const nav = tabs(environmentTabs, state.envTab, 'environment');
  let html;
  if (state.envTab === 'overviewHome') {
    html = environment().replace('<p class="muted subhead">', `${nav}<p class="muted subhead">`);
  } else {
    const h = data[state.selected - 1];
    const body = {
      climateDetail: climatePlot(h),
      air: rows([
        ['CO₂', t('noData')],
        ['PAR', t('noData')],
        ['DLI', t('noData')],
      ]),
      weatherDetail: rows([
        [t('sharedWeather'), t('connected')],
        [t('temp'), `${num(18.6, 1)} °C`],
        [t('wind'), `${t('nw')} ${num(2.8, 1)} m/s`],
        [t('rain'), t('rainYes')],
      ]),
      diagnosis: rows(
        h.sensors.map(([key, value], i) => [
          `${t(key)} · ${i + 1}`,
          t(value === null ? 'noData' : 'demoObserved'),
        ]),
      ),
      climateHistory: rows([
        [t('observed'), '09:45'],
        [t('temp'), `${num(h.temp, 1)} °C`],
        [t('rh'), `${num(h.rh)} %`],
      ]),
    };
    html = heading('environment') + nav + overviewLabel() + subPanel(t(state.envTab), body[state.envTab]);
  }
  return html + (state.envTab === 'overviewHome' ? vActions(vGo('vRoot')) : '');
}
