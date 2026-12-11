/**
 * Formatting, escaping, and localized display helpers.
 */
import { state } from './state.js';
import { locales, t } from './i18n.js';

export const num = (value, digits = 0) =>
  new Intl.NumberFormat(locales[state.language], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);

export const name = (id) => (state.language === 0 ? `${id}동` : `${t('house')} ${id}`);

export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );

export const clockTime = () =>
  new Date().toLocaleTimeString(locales[state.language], {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Seoul',
  });

export const dateToday = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());

export const recipeText = (r) => `EC ${num(r.ec, 2)} dS/m · pH ${num(r.ph, 2)}`;

export function ruleTime(rule) {
  return rule.basis === 'fixed'
    ? esc(rule.time)
    : `${t(rule.basis)} ${rule.offset >= 0 ? '+' : ''}${num(rule.offset)} min`;
}

export function actionTarget(area, job = null) {
  return area === 'fert'
    ? `${t('tank')} → ${t('zone')} ${job?.zone || state.fert.zone} → ${name(
        (job?.zone || state.fert.zone) === 'A' ? 1 : 2,
      )}`
    : `${name(job?.house || state.selected)} · ${t('vent')}`;
}
