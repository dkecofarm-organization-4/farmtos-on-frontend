/**
 * Reusable HTML template builders for cards, rows, tables, tabs, and action bars.
 */
import { state, alarmOpen, inFlight } from '../core/state.js';
import { t, workspacePlaceholder } from '../core/i18n.js';
import { num, name, esc, actionTarget } from '../core/format.js';
import { icons, svg } from '../core/icons.js';
import { data } from '../data/greenhouses.js';

export const btn = (label, target, id) =>
  `<button type="button" class="btn" ${label === 'more' ? 'data-card-more' : ''} data-page="${target}" ${
    id ? `data-house="${id}"` : ''
  }>${t(label)}</button>`;

export const metric = (h) =>
  `<div class="metric"><div><small>${t('temp')}</small><b>${num(h.temp, 1)} °C</b></div><div><small>${t(
    'rh',
  )}</small><b>${h.rh} %</b></div><div><small>VPD</small><b>${num(h.vpd, 2)} kPa</b></div></div>`;

export const rows = (items) =>
  '<ul class="rows">' +
  items.map(([label, value]) => `<li><span>${label}</span><strong>${value}</strong></li>`).join('') +
  '</ul>';

export function card(title, body, action = '') {
  const headerAction = action.includes('data-card-more');
  return `<article class="card"><div class="card-header"><h3>${title}</h3>${
    headerAction
      ? action.replace('data-card-more', `data-card-more aria-label="${t('more')} · ${title}"`)
      : ''
  }</div><div>${body}</div><div class="actions">${headerAction ? '' : action}</div></article>`;
}

export const picker = () =>
  `<label>${t('house')} <select id="house">${data
    .map((h) => `<option value="${h.id}" ${state.selected === h.id ? 'selected' : ''}>${name(h.id)}</option>`)
    .join('')}</select></label>`;

export const heading = (key, select = false) =>
  `<div class="line"><h1>${t(key)}</h1>${select ? picker() : ''}</div>`;

export const overviewLabel = () =>
  `<p class="muted subhead">${name(state.selected)} · ${t('overviewHome')}</p>`;

export const houseBar = () =>
  `<nav class="house-bar" aria-label="${t('house')}">${data
    .map(
      (h) =>
        `<button type="button" class="btn ${h.id === state.selected ? 'primary' : ''}" aria-pressed="${
          h.id === state.selected
        }" data-select-house="${h.id}">${name(h.id)}</button>`,
    )
    .join('')}</nav>`;

export const tabs = (keys, active, group) =>
  `<div class="tabs" role="navigation" aria-label="${t(group === 'fert' ? 'irrigation' : 'settings')}">${keys
    .map(
      (key) =>
        `<button type="button" class="btn ${key === active ? 'primary' : ''}" ${
          key === active ? 'aria-current="page"' : ''
        } data-group="${group}" data-tab="${key}">${t(key)}${
          key === 'halt' && inFlight('fert') ? ` · ${actionTarget('fert', inFlight('fert'))}` : ''
        }</button>`,
    )
    .join('')}</div>`;

export const subPanel = (title, body) =>
  `<section class="panel"><h2 class="compact">${title}</h2>${body}</section>`;

export const options = (list, value, labels = false) =>
  list
    .map((key) => `<option value="${key}" ${key === value ? 'selected' : ''}>${labels ? t(key) : key}</option>`)
    .join('');

export function scopedTable(headers, entries) {
  return `<div class="table-scroll"><table class="history"><thead><tr>${headers
    .map((key) => `<th scope="col">${t(key)}</th>`)
    .join('')}</tr></thead><tbody>${entries
    .map((entry) => `<tr>${entry.map((value) => `<td>${value}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`;
}

export const wsTable = (columns, tableRows) =>
  `<div class="ws-scroll"><table class="ws-table"><thead><tr>${columns
    .map((cell) => `<th scope="col">${esc(cell)}</th>`)
    .join('')}</tr></thead><tbody>${tableRows
    .map((row) => `<tr>${row.map((cell) => `<td>${esc(String(cell ?? '—'))}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`;

export const wsEmpty = () => `<p class="ws-empty">${workspacePlaceholder()}</p>`;

export const fieldButton = () =>
  `<button type="button" class="btn" data-dialog="fieldReport">${svg('shield')}${t('fieldReport')}</button>`;

export const vAction = (key, label = key, extra = '') =>
  `<button type="button" class="btn" data-vaction="${key}" ${extra}>${svg(icons[label] || 'list')}${t(label)}</button>`;

export const vGo = (key, label = key) => btn(label, key);

export const vActions = (...content) =>
  `<div class="actions device-actions v-actions">${content.join('')}</div>`;

export const vPanel = (key, body) => heading(key) + subPanel(t('actionTarget'), body);

export const vRootReading = () => {
  const sensor = data[state.selected - 1].sensors.find((r) => r[0] === 'root');
  return sensor?.[1] == null ? t('noData') : `${num(sensor[1], 1)} %`;
};

export function eventRows() {
  return rows([
    ['09:42', `${name(2)} · ${t('fieldFail')}`],
    ['09:40', `${name(2)} · ${t('done')}`],
  ]);
}

export function fertRows() {
  return rows([
    [t('tank'), t('waiting')],
    [t('house'), `${name(1)} · ${name(2)}`],
    [t('volume'), '80 L'],
  ]);
}

export function deviceRows(h) {
  return rows(
    h.devices
      .slice(0, 4)
      .map((key) => [
        t(key),
        key === 'vent'
          ? t(h.id === 2 ? (alarmOpen() ? 'fieldFail' : 'fieldClosed') : 'unknown')
          : ['curtain', 'thermal'].includes(key)
            ? `${t('estimated')} 30 %`
            : t('stopped'),
      ]),
  );
}

export function sensorRows(h) {
  const idCounts = {};
  return rows(
    h.sensors.map(([key, value, unit, digits]) => {
      idCounts[key] = (idCounts[key] || 0) + 1;
      return [`${t(key)} ${idCounts[key]}`, value === null ? t('noData') : `${num(value, digits)} ${unit}`];
    }),
  );
}

export const runInfo = (job) =>
  rows([
    [t('actionTarget'), actionTarget(job.area, job)],
    [t('command'), t(job.kind)],
    [t('runProgress'), t(job.status)],
    [t('supplyTime'), job.changed || job.time],
    ...(job.status === 'failed' || job.status === 'unknownRun' ? [[t('result'), t('unlinked')]] : []),
  ]);

export function progress(area) {
  const job =
    inFlight(area) || state.runs.find((item) => item.area === area && (area === 'fert' || item.house === state.selected));
  return subPanel(
    t('runProgress'),
    job
      ? runInfo(job) +
          (state.control && ['accepted', 'running'].includes(job.status)
            ? `<div class="actions device-actions">${(job.status === 'accepted'
                ? ['advance']
                : ['advanceDone', 'advanceFail', 'advanceUnknown']
              )
                .map(
                  (key) =>
                    `<button type="button" class="btn" data-advance="${key}" data-area="${area}">${t(key)}</button>`,
                )
                .join('')}</div>`
            : '')
      : `<p>${t('noRun')}</p>`,
  );
}

export function renderRunHistory(area) {
  const matching = state.runs.filter(
    (job) => job.area === area && (area === 'fert' || job.house === state.selected),
  );
  return matching.length ? matching.map(runInfo).join('') : `<p>${t('noRun')}</p>`;
}
