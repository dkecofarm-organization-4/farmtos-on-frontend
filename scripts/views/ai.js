/**
 * AI recommendations, review/approval ledger, and execution workspace.
 */
import { savePreference, STORAGE_KEYS } from '../core/storage.js';
import { state, addChange, proposalState } from '../core/state.js';
import { hooks } from '../core/hooks.js';
import { locales, t, workspaceLabel, finalText, aiLabel } from '../core/i18n.js';
import { name, clockTime } from '../core/format.js';
import { aiTabs } from '../data/greenhouses.js';
import {
  rows,
  card,
  heading,
  overviewLabel,
  tabs,
  subPanel,
  wsTable,
  wsEmpty,
} from '../components/ui.js';

export const aiTransitions = {
  queued: ['accepted', 'blocked', 'unknown'],
  accepted: ['completed', 'blocked', 'unknown'],
  unknown: ['completed', 'blocked'],
};

export function aiProposals() {
  const scope = String(state.selected).padStart(2, '0');
  return [
    {
      id: `AI-VENT-${scope}`,
      device: t('vent'),
      purpose: t('ventReview'),
      cause: t('humidityConcern'),
      effect: finalText('습도 완화 가능', 'Potential humidity reduction', 'Возможное снижение влажности'),
      risk: finalText(
        '강우·강풍 시 열림 제한',
        'Opening limited during rain or wind',
        'Открытие ограничено при дожде или ветре',
      ),
    },
    {
      id: `AI-FAN-${scope}`,
      device: t('fan'),
      purpose: finalText('순환팬 운전 검토', 'Review circulation fan', 'Проверить циркуляционный вентилятор'),
      cause: finalText('온실 공기 순환 검토', 'Review greenhouse circulation', 'Проверить циркуляцию воздуха'),
      effect: finalText(
        '구역 간 환경 편차 완화 가능',
        'Potential reduction in zone variation',
        'Возможное уменьшение различий между зонами',
      ),
      risk: finalText(
        '설치·제어권 확인 후 실행',
        'Check installation and control access',
        'Проверить установку и право управления',
      ),
    },
  ];
}

export const aiId = () => state.aiPicked[state.selected] || aiProposals()[0].id;
export const aiCurrent = () => state.aiLedger[aiId()] || { decision: 'review', execution: 'idle', events: [] };

export function setProposal(nextState) {
  state.recommendations[state.selected] = { state: nextState, updated: clockTime() };
  savePreference(STORAGE_KEYS.aiRecommendations, state.recommendations);
  addChange('ai');
  hooks.render();
}

export function proposalLabel(key) {
  return t(
    {
      review: 'awaitingReview',
      approved: 'approved',
      rejected: 'rejected',
      queued: 'resultPending',
      failed: 'failed',
    }[key],
  );
}

export function aiUpdate(key, note = '') {
  const old = aiCurrent();
  const id = aiId();
  const isDecision = ['approved', 'modified', 'held', 'rejected'].includes(key);
  if (!state.control || (['modified', 'blocked', 'unknown'].includes(key) && !note)) return 'invalid';
  if (isDecision && !['review', 'held'].includes(old.decision)) return 'invalid';
  if (!isDecision && !aiTransitions[old.execution]?.includes(key)) return 'invalid';
  const time = new Date().toISOString();
  const ledger = {
    ...state.aiLedger,
    [id]: {
      decision: isDecision ? key : old.decision,
      execution: isDecision ? (['approved', 'modified'].includes(key) ? 'queued' : 'idle') : key,
      events: [{ key, note, time }, ...old.events],
    },
  };
  if (!savePreference(STORAGE_KEYS.aiLedger, ledger)) return 'saveFailed';
  state.aiLedger = ledger;
  addChange('ai', `${id} · ${aiLabel(key)}`);
  return 'saved';
}

export function aiWorkspace(id, nav) {
  const item = aiCurrent();
  const proposal = aiId();
  const entries = aiProposals();
  const chosen = entries.find((entry) => entry.id === proposal) || entries[0];
  const target = `${name(state.selected)} · ${chosen.device}`;
  const chooser = `<label>${t('recommendation')} <select data-release-ai>${entries
    .map(
      (entry) =>
        `<option value="${entry.id}" ${entry.id === proposal ? 'selected' : ''}>${entry.id} · ${entry.purpose}</option>`,
    )
    .join('')}</select></label>`;
  const title = { 10: t('ai'), 9: t('approvals'), 8: t('execution'), 7: t('aiHistory') }[id];
  const summary = wsTable(
    [t('actionTarget'), t('result')],
    [
      ['ID', proposal],
      [t('actionTarget'), target],
      [t('recommendation'), chosen.purpose],
      [t('evidence'), chosen.cause],
      [finalText('예상 효과', 'Expected effect', 'Ожидаемый эффект'), chosen.effect],
      [t('safetyCheck'), chosen.risk],
      [t('approvals'), aiLabel(item.decision)],
      [t('execution'), aiLabel(item.execution)],
    ],
  );
  const decisions = ['approved', 'modified', 'held', 'rejected'];
  const review = `<form class="ws-form" data-ai-review><label>${workspaceLabel(
    '검토 의견·수정 조건',
    'Review note or changes',
    'Комментарий или изменения',
  )}<textarea name="note" maxlength="500"></textarea></label><div class="ws-tools">${decisions
    .map(
      (key) =>
        `<button class="btn" name="decision" value="${key}" ${
          state.control && ['review', 'held'].includes(item.decision) ? '' : 'disabled'
        }>${aiLabel(key)}</button>`,
    )
    .join('')}</div><output aria-live="polite"></output></form>`;
  const execution = `<form class="ws-form" data-ai-execution><p>${t('vDemoOnly')}</p><label>${workspaceLabel(
    '차단·미확인 사유',
    'Reason for block or missing result',
    'Причина блокировки или отсутствия результата',
  )}<textarea name="note" maxlength="500"></textarea></label><div class="ws-tools">${(
    aiTransitions[item.execution] || []
  )
    .map(
      (key) =>
        `<button class="btn" name="decision" value="${key}" ${state.control ? '' : 'disabled'}>${aiLabel(key)}</button>`,
    )
    .join('')}</div><output aria-live="polite"></output></form>`;
  const history =
    wsTable(
      [t('supplyTime'), 'ID', t('result'), t('evidence')],
      item.events.map((event) => [
        new Date(event.time).toLocaleString(locales[state.language]),
        proposal,
        aiLabel(event.key),
        event.note || '—',
      ]),
    ) + (item.events.length ? '' : wsEmpty());

  return `<section id="workspace-0829"><h1 tabindex="-1">${title}</h1>${nav}<div class="ws-layout">
    <section class="ws-block"><h2>${t('recommendation')}</h2>${chooser}${summary}</section>
    <section class="ws-block wide"><h2>${title}</h2>${
    id === 9
      ? review
      : id === 8
        ? execution
        : id === 7
          ? history
          : `<button type="button" class="btn" data-ws-screen="9">${t('approvals')}</button>`
  }</section>
    ${id === 7 ? '' : `<section class="ws-block full"><h2>${t('aiHistory')}</h2>${history}</section>`}
  </div></section>`;
}

export function aiLegacyView() {
  const active = state.portfolio.ai;
  const nav = tabs(aiTabs, active, 'ai');
  const proposal = proposalState();
  const target = `${name(state.selected)} · ${t('vent')}`;
  const summary = rows([
    [t('actionTarget'), target],
    [t('recommendation'), t('ventReview')],
    [t('evidence'), t('humidityConcern')],
    [t('result'), proposalLabel(proposal.state)],
  ]);
  const buttons =
    proposal.state === 'review'
      ? `<div class="actions device-actions"><button type="button" class="btn primary" data-ai="approved" ${
          state.control ? '' : 'disabled'
        }>${t('approve')}</button><button type="button" class="btn" data-ai="rejected" ${
          state.control ? '' : 'disabled'
        }>${t('reject')}</button></div>`
      : '';
  const content = {
    overviewHome: `<div class="grid">${card(
      t('recommendation'),
      summary,
      `<button type="button" class="btn" data-card-more data-group="ai" data-tab="approvals">${t('more')}</button>`,
    )}</div>`,
    approvals: subPanel(
      t('recommendation'),
      summary +
        rows([
          [t('safetyCheck'), t('unlinked')],
          [t('temporary'), t('demo')],
        ]) +
        buttons,
    ),
    execution: subPanel(t('execution'), summary + `<p class="muted">${t('unlinked')}</p>`),
    aiHistory: subPanel(
      t('aiHistory'),
      proposal.state === 'review' ? t('noEvents') : rows([[proposal.updated, proposalLabel(proposal.state)]]),
    ),
  };
  return heading('ai') + nav + overviewLabel() + content[active];
}
