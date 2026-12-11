/**
 * Health & Economy scoring specifications, version history, and sample calculations.
 */
import { state, scoreKey } from '../core/state.js';
import { t, workspaceLabel } from '../core/i18n.js';

export const scoreSpecs = {
  health: [
    ['증산 적정도 VPD', 'kPa', 1.12, 0.8, 1.4, 86],
    ['근권 수분', '%', 68, 60, 75, 90],
    ['양분 공급 EC', 'dS/m', 1.9, 1.6, 2.2, 88],
    ['결로 여유', '°C', null, 2, 5, null],
    ['광환경 DLI', 'mol/m²/day', 18, 16, 22, 84],
    ['생육환경 균일도', '%', 92, 85, 100, 92],
  ],
  economy: [
    ['전력 원단위', 'kWh/kg', 1.32, 0.8, 1.25, 76],
    ['용수 원단위', 'L/kg', 8.6, 8, 12, 88],
    ['양액 원단위', 'L/kg', 2.4, 1.8, 3, 82],
    ['CO₂ 원단위', 'g/kg', 42.5, 35, 50, 82],
    ['운영비', '원/kg', 2480, 2200, 2600, 68],
    ['생산성', 'kg/m²', 5.2, 4.5, 6, 90],
  ],
};

export function scoreVersions(group) {
  return [
    { version: 'v1', effective: '2026-05-01', rate: 180 },
    { version: 'v2', effective: '2026-05-20', rate: 195 },
  ]
    .map((item) => ({
      ...item,
      rows: scoreSpecs[group].map((row, index) => ({
        low: row[3],
        high: row[4],
        weight: [20, 20, 15, 15, 15, 15][index],
      })),
    }))
    .concat(state.versionDrafts[scoreKey(group)] || [])
    .sort((a, b) => a.effective.localeCompare(b.effective));
}

export const scoreBasis = (group, date) =>
  scoreVersions(group)
    .filter((item) => item.effective <= date)
    .at(-1);

export const scoreTitle = (group) =>
  group === 'health'
    ? t('health')
    : workspaceLabel('경제성 스코어', 'Economic performance score', 'Оценка эффективности');

export function scoreRecords(group) {
  return [
    ['2026-05-13', group === 'health' ? 84 : 74],
    ['2026-05-21', group === 'health' ? 87 : 78],
  ].map(([date, value]) => ({
    date,
    value,
    id: `${group === 'health' ? 'H' : 'E'}-${state.selected}-${date.replaceAll('-', '')}`,
  }));
}

export function energySample(item) {
  const kwh = item.date === '2026-05-13' ? 143 : 132;
  const kg = 100;
  return { kwh, kg, intensity: kwh / kg };
}
