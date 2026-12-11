/**
 * Login & Control Access session view.
 */
import { state } from '../core/state.js';
import { t } from '../core/i18n.js';
import { accessStates } from '../data/greenhouses.js';
import { rows, heading, subPanel, options, vPanel, vAction, vActions } from '../components/ui.js';

export function access() {
  const sessionBanner = vPanel(
    'vSession',
    `<p>${t('vDemoOnly')}</p>` + vActions(vAction('session', 'vResume')),
  );
  const accessPanel =
    heading('login') +
    subPanel(
      t('session'),
      rows([
        [t('operator'), t('demo')],
        [t('role'), t(state.demoRole)],
        [t('session'), t(state.control ? 'active' : state.accessState === 'available' ? 'readonly' : state.accessState)],
      ]) +
        `<label>${t('connectionScenario')} <select id="access-state">${options(
          accessStates,
          state.accessState,
          true,
        )}</select></label><div class="actions"><button type="button" class="btn primary" id="control-access" ${
          !state.control && (state.accessState !== 'available' || state.demoRole === 'readonly') ? 'disabled' : ''
        }>${t(state.control ? 'release' : 'demoControl')}</button></div>`,
    );
  return sessionBanner + accessPanel;
}
