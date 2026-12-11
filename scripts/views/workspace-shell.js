/**
 * Workspace-0829 generic shell renderer, metrics, blocks, filters, and data tables.
 */
import { state, alarmOpen, inFlight, supplyJobs, workspaceFilterKey } from '../core/state.js';
import { locales, t, workspaceLabel, finalText } from '../core/i18n.js';
import { num, name, esc } from '../core/format.js';
import { icons, svg } from '../core/icons.js';
import { data } from '../data/greenhouses.js';
import {
  workspaceDefinitions,
  workspaceGroups,
  supplyScreens,
  nativeDevice,
  wsTitles,
  wsFields,
  wsColumns,
  wsDetailFields,
} from '../data/workspaces.js';
import { scoreTitle, scoreRecords } from '../data/scores.js';
import { wsTable, wsEmpty, deviceRows } from '../components/ui.js';
import { wsChart, scoreTrend, condensationTrend } from '../components/charts.js';
import { operationsOverview } from './dashboard.js';
import { ventWorkspace } from './equipment.js';
import { supplyWorkspace } from './irrigation.js';
import { aiWorkspace } from './ai.js';
import { scoreArea } from './scores.js';
import { rainAlarmLink } from './events.js';
import { releaseSettings } from './settings.js';

export function wsTitle(id) {
  return state.language === 0
    ? workspaceDefinitions[id].title
    : wsTitles[id]
      ? t(wsTitles[id])
      : workspaceDefinitions[id].title;
}

export function wsDisplayButton() {
  return `<button type="button" class="btn" data-ws-display>${svg('settings')}${t('display')}</button>`;
}

export function wsDataLegend() {
  return `<div class="ws-tools ws-states" aria-label="${t('result')}">
    <span>${t('noData')}</span>
    <span>${workspaceLabel('미설치', 'Not installed', 'Не установлено')}</span>
    <span>${t('readonly')}</span>
    <span>${t('temporary')}</span>
  </div>`;
}

export function wsMetric(id, label) {
  const h = data[state.selected - 1];
  if ([15, 16, 43, 47].includes(id)) {
    if (label === '온도' || label === '실내 온도') return `${num(h.temp, 1)} °C`;
    if (label === '습도') return `${num(h.rh)} %`;
    if (label === 'VPD') return `${num(h.vpd, 2)} kPa`;
  }
  if ([13, 16, 44].includes(id)) {
    return (
      {
        외부환경: '18.6 °C',
        '외기 온도': '18.6 °C',
        '외기 습도': '82 %',
        풍속: '2.8 m/s',
        일사량: '186 W/m²',
      }[label] || '—'
    );
  }
  if (label === '전체 구동기') return String(h.devices.length);
  if (label === '전체 센서') return String(h.sensors.length);
  if (label === '현재 레시피') return String(state.recipeId);
  if (label === '실행 중' || label === '공급 상태') return t(inFlight('fert') ? 'active' : 'unlinked');
  return '—';
}

export function wsRows(id) {
  const h = data[state.selected - 1];
  if (id === 11) {
    return h.sensors.map(([type, value, unit], index) => ({
      row: ['09:45', index + 1, t(type), value === null ? '—' : `${value} ${unit}`, t(value === null ? 'noData' : 'demoObserved'), '—'],
    }));
  }
  if (id === 12) {
    return h.sensors.map(([type, value, unit], index) => ({
      row: [index + 1, t(type), value === null ? '—' : `${value} ${unit}`, '—', t(value === null ? 'noData' : 'demoObserved'), '—'],
    }));
  }
  if (id === 22) {
    return supplyJobs().map((job, sourceIndex) => ({
      sourceIndex,
      date: job.date,
      row: [job.changed || job.time, t(job.kind), job.zone, '—', job.quantity ?? '—', '—', '—', '—', t(job.status)],
    }));
  }
  if (id === 39) {
    return state.changes.map((item) => ({
      date: item.time,
      row: [
        new Date(item.time).toLocaleString(locales[state.language]),
        '—',
        '—',
        t(item.key),
        '—',
        item.detail || '—',
        t('temporary'),
      ],
    }));
  }
  if (id === 37 && state.selected === 2 && alarmOpen()) {
    return [{ row: ['09:42', '—', t('equipment'), t('vent'), '—', t('stillActive')] }];
  }
  if (id === 36 && state.selected === 2) {
    return state.fieldRecords.map((rec) => ({
      date: rec.date,
      row: [rec.time, t(rec.result), '—', t('equipment'), t('vent'), rec.actor || '—', rec.note || '—'],
    }));
  }
  if (id === 35 || id === 45) {
    return state.runs
      .filter((job) => job.area === 'vent' && job.house === state.selected)
      .map((job, sourceIndex) => ({
        sourceIndex,
        status: job.status,
        date: job.date,
        row:
          id === 35
            ? [job.time, t(job.kind), '—', t('equipment'), t('vent'), t(job.status), '—']
            : [job.time, t('vent'), t(job.kind), '—', '—', '—', t(job.status), '—'],
      }));
  }
  return [];
}

export function wsFilteredRows(id, from = '', to = '', query = '') {
  const needle = query.trim().toLocaleLowerCase();
  return wsRows(id).filter((item) => {
    const date = item.date
      ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date(item.date))
      : '';
    return (
      (!(from || to) || (date && (!from || date >= from) && (!to || date <= to))) &&
      (!needle || item.row.some((cell) => String(cell).toLocaleLowerCase().includes(needle)))
    );
  });
}

export function wsRowsTable(id, list) {
  const columns = wsColumns[id] || ['시각', '대상', '상태', '결과'];
  if (![22, 45].includes(id)) {
    return wsTable(columns, list.map((item) => item.row)) + (list.length ? '' : wsEmpty());
  }
  return `<div class="ws-scroll"><table class="ws-table"><thead><tr>${[...columns, '상세']
    .map((cell) => `<th>${esc(cell)}</th>`)
    .join('')}</tr></thead><tbody>${list
    .map(
      (item) =>
        `<tr>${item.row
          .map((cell) => `<td>${esc(String(cell ?? '—'))}</td>`)
          .join('')}<td><button type="button" class="btn" data-record-id="${id}" data-record-index="${
          item.sourceIndex
        }">상세</button></td></tr>`,
    )
    .join('')}</tbody></table></div>${list.length ? '' : wsEmpty()}`;
}

function wsFilterForm(id) {
  const f = state.workspaceFilters[workspaceFilterKey(id)] || { from: '', to: '', query: '' };
  return `<form class="ws-tools" data-ws-filter="${id}" aria-controls="ws-results-${id}"><label>${workspaceLabel(
    '시작일',
    'From',
    'С',
  )}<input type="date" name="from" value="${esc(f.from)}"></label><label>${workspaceLabel(
    '종료일',
    'To',
    'По',
  )}<input type="date" name="to" value="${esc(f.to)}"></label><label>${workspaceLabel(
    '검색',
    'Search',
    'Поиск',
  )}<input type="search" name="query" value="${esc(f.query)}"></label><button class="btn">${workspaceLabel(
    '조회',
    'Search',
    'Найти',
  )}</button><output aria-live="polite"></output></form>`;
}

function wsFilterResults(id) {
  const f = state.workspaceFilters[workspaceFilterKey(id)] || {};
  return `<div data-ws-results id="ws-results-${id}">${wsRowsTable(
    id,
    wsFilteredRows(id, f.from, f.to, f.query),
  )}</div>`;
}

export function wsFilter(id) {
  return wsFilterForm(id) + wsFilterResults(id);
}

export function wsActionsFor(id, title) {
  if (id === 34 && title === '긴급 제어') {
    return '<div class="ws-tools"><button class="btn danger" data-ws-screen="28">공급제어로 이동</button><button class="btn" data-ws-screen="25">인터락 조건</button><button class="btn" data-ws-screen="21">대기·점유</button></div>';
  }
  if (id === 37 && title === '즉시 조치') return rainAlarmLink();
  if (id === 9 && title === '승인·수정 후 승인·보류·기각') {
    return `<form class="ws-form" data-ws-decision><label>검토 의견·수정 조건<textarea name="note"></textarea></label><div class="ws-tools">${[
      '승인',
      '수정 후 승인',
      '보류',
      '기각',
    ]
      .map(
        (decision) =>
          `<button class="btn" name="decision" value="${decision}" ${state.control ? '' : 'disabled'}>${decision}</button>`,
      )
      .join('')}</div><output aria-live="polite"></output></form>`;
  }
  if (title === '공급 전략 목록') {
    return wsTable(
      ['대상 구역', '목표량', '운전 시각', '방식'],
      Object.values(state.policies).map((policy) => [policy.zone, policy.quantity, policy.time, t(policy.method)]),
    );
  }
  if (id === 53 && title === '주요 구동기 상태') return deviceRows(data[state.selected - 1]);
  return '';
}

export function wsBlock(id, title, index, kind) {
  let body = wsActionsFor(id, title);
  if ([15, 16].includes(id) && /결로 영향/.test(title)) body = condensationTrend();
  if (!body) {
    if (kind === 'filter') body = wsFilterForm(id);
    else if (kind === 'results') body = wsFilterResults(id);
    else if (kind === 'failures') body = wsRowsTable(id, wsRows(id).filter((item) => item.status === 'failed'));
    else if (index === 1 && wsFields[id]) body = releaseSettings(id, wsTitle(id));
    else if (/추이|추세|분포|변화 그래프/.test(title)) body = wsChart(id);
    else if (/조회|검색/.test(title)) body = wsFilter(id);
    else if (/목록|이력/.test(title)) body = wsRowsTable(id, wsRows(id));
    else if (/흐름/.test(title)) {
      const steps =
        id === 32
          ? ['원수 공급', '원액 투입', '혼합', '품질 측정', '공급 준비']
          : ['시작 확인', '인터락 점검', '우선순위 판단', '공급', '종료 평가'];
      body = `<ol class="ws-steps">${steps.map((step) => `<li>${step}</li>`).join('')}</ol>`;
    } else if (wsDetailFields[title]) {
      body = wsTable(['항목', '확인값'], wsDetailFields[title].map((field) => [field, '—']));
    } else {
      body = wsEmpty();
    }
  }
  return `<section class="ws-block ${/추이|추세|이력 목록/.test(title) ? 'wide' : ''}"><h2>${esc(
    title,
  )}</h2>${body}</section>`;
}

export function deviceMissing(id) {
  const key = Object.keys(nativeDevice).find((device) => nativeDevice[device] === id);
  return !!key && !data[state.selected - 1].devices.includes(key);
}

export function workspaceMarkup(id, group) {
  const def = workspaceDefinitions[id];
  const navTabs = (ids) =>
    `<nav class="ws-nav" aria-label="${t(group)}">${wsDisplayButton()}${ids
      .map(
        (key) =>
          `<button type="button" class="btn" data-ws-screen="${key}" ${key === id ? 'aria-current="page"' : ''} ${
            group === 'equipment' && deviceMissing(key) ? 'disabled' : ''
          }>${esc(group === 'irrigation' && key === 28 ? t('delivery') : wsTitle(key))}${
            group === 'equipment' && deviceMissing(key)
              ? ` · ${finalText('미설치', 'Not installed', 'Не установлено')}`
              : ''
          }</button>`,
      )
      .join('')}</nav>`;
  const links =
    group === 'dashboard'
      ? [16, 53, ...(state.installed ? [34] : []), 20, 6, 10, 38, 40]
      : workspaceGroups[group];

  if (group === 'health' || group === 'economy') return scoreArea(id, group, navTabs(links), wsTitle(id));
  if (group === 'ai') return aiWorkspace(id, navTabs(links));
  if (id === 52 && state.current === 'ventDetail') return ventWorkspace(id, navTabs(links));
  if (supplyScreens.includes(id)) return supplyWorkspace(id, navTabs(links));

  const metrics = def.metrics
    .map((label) => {
      const scoreGroup = id === 44 ? { '헬스 스코어': 'health', '경제성 스코어': 'economy' }[label] : null;
      if (scoreGroup) {
        const evaluation = scoreRecords(scoreGroup).at(-1);
        return `<article class="ws-metric"><span>${scoreTitle(scoreGroup)}</span><strong>${
          evaluation.value
        }/100</strong><button class="btn" data-score-detail="${scoreGroup}" data-evaluation="${
          evaluation.id
        }">평가 근거 · ${evaluation.id}</button>${scoreTrend(scoreGroup, true)}</article>`;
      }
      return `<article class="ws-metric"><span>${esc(label)}</span><strong>${esc(wsMetric(id, label))}</strong></article>`;
    })
    .join('');

  return `<section id="workspace-0829" lang="ko"><h1 tabindex="-1">${svg(icons[group] || 'list')}${esc(
    wsTitle(id),
  )}</h1>${navTabs(links)}${
    id === 53 && state.uninstalledNotice
      ? `<p role="status" class="ws-empty">${name(state.selected)} · ${t(state.uninstalledNotice)} · ${finalText(
          '미설치',
          'Not installed',
          'Не установлено',
        )}</p>`
      : ''
  }${wsDataLegend()}<div class="ws-metrics">${metrics}</div><div class="ws-layout">${
    id === 44 ? operationsOverview() : ''
  }${def.blocks.map(({ title, kind }, index) => wsBlock(id, title, index, kind)).join('')}${
    id === 44
      ? `<section class="ws-block"><h2>결로 위험</h2>${condensationTrend(
          true,
        )}<button type="button" class="btn" data-ws-screen="15">온습도·VPD 상세</button></section>`
      : ''
  }</div></section>`;
}
