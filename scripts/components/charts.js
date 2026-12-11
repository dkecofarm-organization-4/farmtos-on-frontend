/**
 * SVG chart builders: climate plots, generic trend charts, score trends/bars, and condensation risk.
 */
import { state } from '../core/state.js';
import { t, workspacePlaceholder } from '../core/i18n.js';
import { num, esc } from '../core/format.js';
import { data, metricUnits } from '../data/greenhouses.js';
import { scoreSpecs, scoreBasis, scoreRecords, energySample } from '../data/scores.js';

export function climatePlot(h) {
  const digits = state.climateMetric === 'vpd' ? 2 : state.climateMetric === 'temp' ? 1 : 0;
  const last = h[state.climateMetric];
  const deltas = state.climateMetric === 'vpd' ? [-0.08, 0.02, -0.03, 0.05, 0] : [-2, 1, -1, 2, 0];
  const factor = state.climatePeriod === '24' ? 1 : state.climatePeriod === '7' ? 1.35 : 1.6;
  const values = deltas.map((delta) => last + factor * delta);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const points = values
    .map((v, i) => `${45 + i * 145},${136 - ((v - min) / Math.max(max - min, 0.01)) * 97}`)
    .join(' ');
  const periods = [
    ['24', 'hours24'],
    ['7', 'days7'],
    ['30', 'days30'],
  ];

  return `<div class="actions"><label>${t('metric')} <select id="climate-metric">${['temp', 'rh', 'vpd']
    .map(
      (key) =>
        `<option value="${key}" ${state.climateMetric === key ? 'selected' : ''}>${
          key === 'vpd' ? 'VPD' : t(key)
        }</option>`,
    )
    .join('')}</select></label><label>${t('period')} <select id="climate-period">${periods
    .map(([id, key]) => `<option value="${id}" ${state.climatePeriod === id ? 'selected' : ''}>${t(key)}</option>`)
    .join('')}</select></label></div><p>${t('measured')} · ${num(last, digits)} ${
    metricUnits[state.climateMetric]
  }</p><svg class="graph" viewBox="0 0 660 165" role="img" aria-label="${t(
    'sampleTrend',
  )}"><path d="M45 30V136H625" fill="none" stroke="#688493"/><polyline points="${points}" fill="none" stroke="#176249" stroke-width="4"/><text x="0" y="41">${num(
    max,
    digits,
  )}</text><text x="0" y="137">${num(min, digits)}</text></svg><p class="muted">${t('sampleTrend')}</p>`;
}

export function trendChart({
  title,
  labels,
  series,
  min,
  max,
  unit = '',
  bands = [],
  target = null,
  compact = false,
}) {
  const left = 52;
  const right = 616;
  const top = 16;
  const bottom = compact ? 86 : 162;
  const x = (index) => left + ((right - left) * index) / Math.max(1, labels.length - 1);
  const y = (value) => bottom - ((value - min) * (bottom - top)) / (max - min);

  const graphLines = series
    .map(({ color, values }) => {
      let path = '';
      let nextMove = true;
      values.forEach((value, index) => {
        if (value === null) {
          nextMove = true;
          return;
        }
        path += `${nextMove ? 'M' : 'L'}${x(index).toFixed(1)},${y(value).toFixed(1)} `;
        nextMove = false;
      });
      return `<path d="${path}" fill="none" stroke="${color}" stroke-width="${compact ? 3 : 2.5}"/>${values
        .map((value, index) =>
          value === null ? '' : `<circle cx="${x(index)}" cy="${y(value)}" r="4" fill="${color}"/>`,
        )
        .join('')}`;
    })
    .join('');

  const marks = [min, (min + max) / 2, max];
  const key = series
    .map((line) => `<span><b style="color:${line.color}">●</b> ${esc(line.label)}</span>`)
    .join('');

  return `<figure class="trend-figure"><figcaption>${esc(title)}</figcaption><svg class="ws-chart" viewBox="0 0 660 ${
    compact ? 114 : 193
  }" role="img" aria-label="${esc(`${title} ${unit}`)}">
  ${bands
    .map((index) => `<rect x="${Math.max(left, x(index) - 18)}" y="${top}" width="36" height="${bottom - top}" fill="#fce4ce"/>`)
    .join('')}
  ${marks
    .map(
      (value) =>
        `<path d="M${left} ${y(value)}H${right}" stroke="#c0d0d8" fill="none"/><text x="4" y="${
          y(value) + 5
        }">${num(value, Number.isInteger(value) ? 0 : 1)}</text>`,
    )
    .join('')}
  ${target === null ? '' : `<path d="M${left} ${y(target)}H${right}" stroke="#805519" stroke-width="2" stroke-dasharray="5 5"/>`}
  ${graphLines}
  ${labels
    .map((label, index) => `<text x="${x(index)}" y="${bottom + 24}" text-anchor="middle">${esc(label)}</text>`)
    .join('')}
  </svg><div class="trend-key">${key}${
    target === null ? '' : `<span>┄ 목표 ${num(target, 2)} ${esc(unit)}</span>`
  }${bands.length ? '<span>▧ 위험 평가 시간대</span>' : ''}</div></figure>`;
}

export function scoreTrend(group, compact = false) {
  const records = scoreRecords(group);
  const health = group === 'health';
  const values = health
    ? records.map((item) => item.value)
    : records.map((item) => energySample(item).intensity);

  return (
    trendChart({
      title: health ? '헬스 점수 추이' : '전력 원단위 추이 (kWh/kg)',
      labels: records.map((item) => item.date.slice(5)),
      series: [
        {
          label: health ? '헬스 점수' : '전력 원단위',
          color: health ? '#176249' : '#214b95',
          values,
        },
      ],
      min: 0,
      max: health ? 100 : 2,
      unit: health ? '점' : 'kWh/kg',
      target: health ? null : scoreBasis('economy', records.at(-1).date).rows[0].high,
      compact,
    }) +
    (!compact
      ? `<div class="ws-tools" aria-label="평가 상세 선택">${records
          .map(
            (item) =>
              `<button type="button" class="btn" data-score-detail="${group}" data-evaluation="${item.id}">${item.date} 평가 상세</button>`,
          )
          .join('')}</div>`
      : '')
  );
}

export function scoreBars() {
  return `<div class="score-bars"><h3>헬스 지표별 평가</h3>${scoreSpecs.health
    .map(
      (row) =>
        `<div><span>${esc(row[0])}</span>${
          row[5] === null
            ? '<span>미수신 · 산출 불가</span>'
            : `<meter min="0" max="100" value="${row[5]}" aria-label="${esc(row[0])}">${row[5]}/100</meter><strong>${row[5]}/100</strong>`
        }</div>`,
    )
    .join('')}</div>`;
}

export function condensationTrend(compact = false) {
  return (
    trendChart({
      title: '결로 위험 · 표면 온도와 이슬점 (°C)',
      labels: ['06:00', '07:00', '08:00', '09:00', '10:00'],
      series: [
        { label: '표면 온도', color: '#214b95', values: [17.7, 17.1, null, 20.1, 21.7] },
        { label: '이슬점', color: '#176249', values: [16.4, 16.9, null, 18.1, 18.3] },
      ],
      min: 14,
      max: 24,
      unit: '°C',
      bands: [1],
      compact,
    }) +
    '<p class="muted">시연 데이터 · 표면 온도는 추정 예시 · 07:00 위험 평가(온도 차 0.2 °C) · 08:00 미수신</p>'
  );
}

export function wsChart(id) {
  if ([15, 16, 44].includes(id)) return climatePlot(data[state.selected - 1]);
  return `<svg class="ws-chart" viewBox="0 0 640 164" role="img" aria-label="${workspacePlaceholder()}"><path d="M48 20v112h570M48 48h570M48 76h570M48 104h570" fill="none" stroke="#c0d0d8"/><text x="320" y="80" text-anchor="middle">${workspacePlaceholder()}</text></svg>`;
}
