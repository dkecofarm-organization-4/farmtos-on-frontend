/**
 * Integrity panel injection and live value lookup for N01–N28 integrity dialogs.
 */
import {
  state,
  inFlight,
  inspection,
  alarmOpen,
  deviceKey,
  supplyJobs,
  supplyZone,
  supplyChecked,
} from '../core/state.js';
import { t, workspaceLabel, workspacePlaceholder, aiLabel } from '../core/i18n.js';
import { num, name, actionTarget } from '../core/format.js';
import { data, fontLevels } from '../data/greenhouses.js';
import { integritySpecs, integrityLinks } from '../data/integrity.js';
import { vRootReading } from './ui.js';

export function supplyBlockReason() {
  if (!supplyZone()) return t('noZone');
  if (
    inFlight('fert') ||
    state.batch?.status === 'running' ||
    state.runs.some((job) => job.area === 'fert' && job.stopRequested && job.status === 'unknownRun')
  ) {
    return t('tankBusy');
  }
  if (!supplyChecked()) return t('checkFail');
  return '';
}

export function integrityRead(key, aiIdFn, aiCurrentFn) {
  const h = data[state.selected - 1];
  const zone = h.zone;
  const policy = state.policies[zone];
  const job =
    key === 'command'
      ? state.runs.find((row) => row.area === 'vent' && row.house === state.selected)
      : supplyJobs()[0];
  const none = workspacePlaceholder();

  switch (key) {
    case 'command':
      return [
        job?.date || '—',
        `${name(state.selected)} · ${t('vent')}`,
        job ? t(job.kind) : '—',
        job?.time || '—',
        '—',
        t('unlinked'),
        '—',
        job ? t(job.status) : '—',
      ];
    case 'rain':
      return [
        `${name(2)} · ${t('vent')}`,
        t('unlinked'),
        `0 % · ${t('temporary')}`,
        inspection() ? t(inspection().result) : t('unchecked'),
        inspection()?.note || '—',
        t(alarmOpen() ? 'stillActive' : 'fieldClosed'),
      ];
    case 'supplyTarget':
      return [
        t('tank'),
        name(state.selected),
        zone || t('noZone'),
        policy?.strategy?.name || '—',
        policy ? `${num(policy.quantity)} ${policy.method === 'byTime' ? 's' : 'L'}` : '—',
      ];
    case 'precheck':
      return ['—', t('temporary'), '—', '—', '—', '—', supplyBlockReason() || t('checkPass')];
    case 'queue':
      return [
        t('tank'),
        inFlight('fert') ? actionTarget('fert', inFlight('fert')) : '—',
        `${name(state.selected)} · ${zone || '—'}`,
        policy?.time || '—',
        '—',
      ];
    case 'cycle':
      return [
        job?.date || '—',
        t('tank'),
        job ? name(job.zone === 'A' ? 1 : 2) : name(state.selected),
        job?.zone || zone || '—',
        job ? `${num(job.quantity)} ${job.method === 'byTime' ? 's' : 'L'}` : '—',
        '—',
        job ? t(job.status) : '—',
        job ? [job.time, job.changed].filter(Boolean).join(' / ') : '—',
      ];
    case 'stop':
      return [
        t('tank'),
        '—',
        '—',
        job?.stopRequested ? job.changed : '—',
        '—',
        job?.stopRequested ? t(job.status) : '—',
      ];
    case 'policy':
      return [
        t('tank'),
        zone || '—',
        policy?.strategy?.days || '—',
        policy?.strategy?.window || policy?.time || '—',
        '—',
        policy?.strategy?.recipe || '—',
        policy?.strategy?.effective || '—',
      ];
    case 'aiResult': {
      const currentAi = aiCurrentFn();
      return [
        aiIdFn(),
        aiLabel(currentAi.decision),
        aiLabel(currentAi.execution),
        t('unlinked'),
        currentAi.events.find((item) => item.key === 'blocked')?.note || '—',
      ];
    }
    case 'connection':
      return [t('unlinked'), t('unlinked'), '—', t('readonly')];
    case 'control':
      return [name(state.selected), state.control ? t('operator') : '—', '—', t(state.control ? 'active' : 'readonly')];
    case 'preferences':
      return [document.documentElement.lang, `${fontLevels[state.fontLevel].percent} %`, t('dashboard')];
    case 'account':
      return ['—', t(state.demoRole), t(state.vAccountLocked ? 'readonly' : 'available'), '—', t('temporary')];
    case 'manual':
      return [
        `${name(state.selected)} · ${t(state.equipmentKind)}`,
        '—',
        t(state.vManualState.get(deviceKey()) || 'auto'),
        t(state.control ? 'active' : 'readonly'),
        '—',
        t('unlinked'),
      ];
    case 'sensor':
      return [t('sensors'), name(state.selected), '—', '—', none];
    case 'roots':
      return [`${name(state.selected)} · ${zone || '—'}`, vRootReading(), '—', '—', '—', '—', '—'];
    default:
      return [];
  }
}

export function insertIntegrityPanel(id) {
  const keys = integrityLinks[id];
  if (!keys?.length) return;
  const destination = document.querySelector('#workspace-0829 .ws-layout');
  if (!destination) return;
  const markup = `<section class="ws-block full"><h2>${workspaceLabel(
    '상세 확인',
    'Details',
    'Подробности',
  )}</h2><div class="ws-tools">${keys
    .map(
      (key) =>
        `<button type="button" class="btn" data-integrity="${key}">${workspaceLabel(...integritySpecs[key].title)}</button>`,
    )
    .join('')}</div></section>`;
  destination.insertAdjacentHTML('beforeend', markup);
}
