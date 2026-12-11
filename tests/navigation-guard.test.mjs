import assert from 'node:assert/strict';
import test from 'node:test';
import { guardNavigation } from '../scripts/components/dialog.js';
import { state } from '../scripts/core/state.js';
import { initEvents } from '../scripts/events.js';

function navigationFixture(t) {
  const previous = { ...state };
  t.after(() => Object.assign(state, previous));
  state.rulesByHouse = new Map(state.rulesByHouse);
  const listeners = new Map();
  const dialog = {
    open: false,
    showModal() { this.open = true; },
    close() { this.open = false; },
    addEventListener() {},
  };
  const elements = new Map([
    ['#action-dialog', dialog], ['#nav', {}], ['#top', {}], ['#view', {}],
  ]);
  globalThis.document = {
    documentElement: { style: { setProperty() {} } },
    addEventListener(type, listener) { listeners.set(type, listener); },
    querySelector(selector) { return elements.get(selector) ?? null; },
    querySelectorAll() { return []; },
  };
  globalThis.window = { scrollTo() {} };
  t.after(() => {
    delete globalThis.document;
    delete globalThis.window;
  });
  initEvents();
  return { dialog, elements, listeners };
}

test('keeping edits preserves the subpage, discarding closes the dialog before navigating', (t) => {
  const { dialog } = navigationFixture(t);
  state.supplyScreenId = 25;
  state.dirty = true;
  state.fertDraft = { ...state.fert, quantity: 99 };
  const navigate = () => {
    assert.equal(dialog.open, false);
    state.supplyScreenId = null;
  };
  guardNavigation(null, navigate);
  state.activeDialog.accept('cancel');
  assert.equal(state.supplyScreenId, 25);
  assert.equal(state.fertDraft.quantity, 99);
  assert.equal(state.dirty, true);

  guardNavigation(null, navigate);
  state.activeDialog.accept('discard');
  assert.deepEqual(state.fertDraft, state.fert);
  assert.equal(state.dirty, false);
  assert.equal(state.supplyScreenId, null);
});

test('saving a native form can replace the navigation button before the route opens', (t) => {
  const { elements, listeners } = navigationFixture(t);
  const button = {
    isConnected: true,
    dataset: { page: 'login' },
    closest(selector) { return selector === '[data-page]' ? this : null; },
  };
  let valid = false;
  elements.set('#rules,#fert-settings,#timing', {
    requestSubmit() {
      if (!valid) return;
      state.dirty = false;
      button.isConnected = false;
    },
  });
  state.dirty = true;
  state.supplyScreenId = 25;
  listeners.get('click')({ target: button });
  state.activeDialog.accept('save');
  assert.equal(state.dirty, true);
  assert.equal(state.supplyScreenId, 25);
  valid = true;
  listeners.get('click')({ target: button });
  state.activeDialog.accept('save');
  assert.equal(state.current, 'login');
  assert.equal(state.supplyScreenId, null);
  assert.equal(state.activeDialog, null);
});

test('a workspace save confirmation resumes only the navigation that requested it', (t) => {
  const { listeners } = navigationFixture(t);
  const nativeFormData = globalThis.FormData;
  globalThis.FormData = class extends Map {
    constructor(form) { super(Object.entries(form.fields)); }
  };
  t.after(() => { globalThis.FormData = nativeFormData; });
  const key = `${state.selected}/42/-`;
  state.workspaceNotes = { [key]: { name: 'original' } };
  const output = {};
  const form = {
    isConnected: true,
    dataset: { releaseConfig: '42', configKey: key },
    fields: { name: 'edited' },
    matches(selector) { return selector === '[data-release-config]'; },
    querySelector() { return output; },
    requestSubmit() { listeners.get('submit')({ target: this, preventDefault() {} }); },
  };

  let moves = 0;
  state.releaseDraft = form;
  guardNavigation(null, () => moves++);
  state.activeDialog.accept('save');
  state.activeDialog.accept('cancel');
  assert.equal(moves, 0);
  assert.equal(state.releaseDraft, form);

  // A subsequent ordinary submission has no pending destination.
  form.fields.name = 'original';
  form.requestSubmit();
  assert.equal(state.releaseDraft, null);
  assert.equal(moves, 0);

  state.releaseDraft = form;
  guardNavigation(null, () => moves++);
  state.activeDialog.accept('save');
  assert.equal(moves, 1);
  assert.equal(state.releaseDeferred, null);
});
