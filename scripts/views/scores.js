/**
 * Health & Economy scoring views, history filters, criteria editor, and reference unit rates.
 */
import { state } from '../core/state.js';
import { t } from '../core/i18n.js';
import { name, esc, dateToday } from '../core/format.js';
import { scoreTabs } from '../data/greenhouses.js';
import { scoreSpecs, scoreVersions, scoreBasis, scoreTitle, scoreRecords } from '../data/scores.js';
import { rows, card, heading, overviewLabel, tabs, subPanel, wsTable } from '../components/ui.js';
import { scoreTrend, scoreBars } from '../components/charts.js';

export function unitRatePanel() {
  return subPanel(
    t('unitRates'),
    `<p class="muted">${t('demo')} · ${t('currencyUnit')}</p><form id="rate-settings"><div class="form-grid">${[
      'energyUse',
      'waterUse',
      'co2Use',
    ]
      .map(
        (key) =>
          `<label>${t(key)}<input name="${key}" type="number" min="0" step="0.01" value="${
            state.unitRates[key] ?? ''
          }"></label>`,
      )
      .join('')}</div><button type="submit" class="btn primary">${t(
      'draft',
    )}</button><output aria-live="polite" id="feedback"></output></form>`,
  );
}

export function scoreLegacyView(key) {
  const active = state.portfolio[key];
  const nav = tabs(
    key === 'economy' ? [...scoreTabs.slice(0, 3), 'unitRates', 'timeline'] : scoreTabs,
    active,
    key,
  );
  const indicatorKeys =
    key === 'health'
      ? ['root', 'humidityBalance', 'lightBalance']
      : ['energyUse', 'waterUse', 'co2Use'];
  const cards = indicatorKeys
    .map((label) =>
      card(
        t(label),
        rows([
          [t('actual'), t('noData')],
          [t('result'), t('meaningUnknown')],
        ]),
      ),
    )
    .join('');
  const content = {
    overviewHome: `<div class="grid">${cards}</div>`,
    indicators: `<div class="grid">${cards}</div>`,
    criteria: subPanel(t('criteria'), rows(indicatorKeys.map((label) => [t(label), t('criteriaPending')]))),
    unitRates: unitRatePanel(),
    timeline: subPanel(t('timeline'), `<p>${t('noAssessment')}</p>`),
  };
  return heading(key) + nav + overviewLabel() + content[active];
}

export function scoreHistory(group) {
  const f = state.filtersByScore[group];
  const records = scoreRecords(group).filter(
    (item) =>
      (!f.from || item.date >= f.from) &&
      (!f.to || item.date <= f.to) &&
      (!f.query || item.id.toLowerCase().includes(f.query.toLowerCase())),
  );
  return `<form class="ws-tools" data-score-filter="${group}"><label>시작일<input type="date" name="from" value="${esc(
    f.from || '',
  )}"></label><label>종료일<input type="date" name="to" value="${esc(
    f.to || '',
  )}"></label><label>평가 ID<input name="query" type="search" value="${esc(
    f.query || '',
  )}"></label><button class="btn">조회</button><output></output></form>
  <div class="ws-scroll"><table class="ws-table"><thead><tr><th>평가 ID</th><th>평가 기간</th><th>당시 기준</th><th>점수</th><th>상세</th></tr></thead><tbody>${records
    .map(
      (item) =>
        `<tr><td>${item.id}</td><td>${item.date}</td><td>${scoreBasis(group, item.date).version}</td><td>${
          item.value
        }/100</td><td><button class="btn" data-score-detail="${group}" data-evaluation="${item.id}">평가 상세</button></td></tr>`,
    )
    .join('')}</tbody></table></div>${records.length ? '' : '<p>조건에 맞는 평가 기록 없음</p>'}`;
}

export function scoreEdit(group, id) {
  const list = scoreVersions(group);
  const active = scoreBasis(group, dateToday());
  return (
    wsTable(
      ['버전', '적용일', '상태'],
      list.map((item) => [
        item.version,
        item.effective,
        item === active || item.version === active.version
          ? '현재 적용'
          : item.effective > dateToday()
            ? '적용 예정'
            : '이전 기준',
      ]),
    ) +
    `<form class="ws-form" data-score-edit="${group}" data-rate-only="${id === 4}"><label>새 기준 버전<input name="version" maxlength="24" required></label><label>유효 시작일<input name="effective" type="date" min="${dateToday()}" required></label>
    ${
      id === 4
        ? ''
        : active.rows
            .map(
              (row, i) =>
                `<fieldset><legend>${scoreSpecs[group][i][0]} (${scoreSpecs[group][i][1]})</legend><div class="ws-tools"><label>목표 하한<input name="low${i}" type="number" step="any" required value="${row.low}"></label><label>목표 상한<input name="high${i}" type="number" step="any" required value="${row.high}"></label><label>가중치 (%)<input name="weight${i}" type="number" min="0" max="100" step="any" required value="${row.weight}"></label></div></fieldset>`,
            )
            .join('')
    }
    ${
      group === 'economy'
        ? `<label>전력 단가 (원/kWh)<input name="rate" type="number" min="0" step="any" required value="${active.rate}"></label>`
        : ''
    }
    <div class="ws-tools"><button class="btn primary">변경 비교·저장</button><button type="button" class="btn" data-score-back="${group}">이력으로 돌아가기</button></div><output aria-live="polite"></output></form>`
  );
}

function editorChart(id, group) {
  return [3, 4, 18].includes(id)
    ? ''
    : scoreTrend(group) + (group === 'health' && id === 19 ? scoreBars() : '');
}

export function scoreArea(id, group, nav, title) {
  const item = scoreRecords(group).at(-1);
  const main = [3, 4, 18].includes(id)
    ? scoreEdit(group, id)
    : [2, 17].includes(id)
      ? scoreHistory(group)
      : `<h2>${scoreTitle(group)} · ${item.value}/100</h2><p>${item.id} · ${item.date}</p><button class="btn" data-score-detail="${group}" data-evaluation="${item.id}">평가 근거</button>` +
        ([5, 19].includes(id)
          ? wsTable(
              ['지표', '입력값', '산출 점수'],
              scoreSpecs[group].map((row) => [
                row[0],
                row[2] === null ? '미수신' : `${row[2]} ${row[1]}`,
                row[5] === null ? '산출 불가' : `${row[5]}/100`,
              ]),
            )
          : '');
  return `<section id="workspace-0829"><h1 tabindex="-1">${title}</h1>${nav}<p class="ws-empty">${name(
    state.selected,
  )} · ${t('demo')}</p><div class="ws-layout"><section class="ws-block full">${main}${editorChart(
    id,
    group,
  )}</section></div></section>`;
}
