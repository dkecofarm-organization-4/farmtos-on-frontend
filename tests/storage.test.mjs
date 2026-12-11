import assert from 'node:assert/strict';
import test from 'node:test';
import { initEvents } from '../scripts/events.js';
import { state, timingKey } from '../scripts/core/state.js';
import { editRecipe } from '../scripts/components/dialog.js';
import { hooks } from '../scripts/core/hooks.js';
import { t } from '../scripts/core/i18n.js';
import { savePreference, STORAGE_KEYS } from '../scripts/core/storage.js';

function setTestGlobal(testContext, name, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, value });
  testContext.after(() => {
    if (previous) Object.defineProperty(globalThis, name, previous);
    else delete globalThis[name];
  });
}

function storageFixture(testContext, failedKey) {
  const previous = { ...state };
  testContext.after(() => Object.assign(state, previous));

  const values = new Map();
  const blocked = new Set([failedKey]);
  const writes = [];
  setTestGlobal(testContext, 'localStorage', {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) {
      if (blocked.has(key)) throw new Error('Storage quota exceeded');
      writes.push(key);
      values.set(key, value);
    },
  });
  const listeners = new Map();
  const feedback = { textContent: '' };
  const dialog = {
    open: false,
    addEventListener() {},
    showModal() { this.open = true; },
    close() { this.open = false; },
  };
  setTestGlobal(testContext, 'document', {
    addEventListener(name, listener) { listeners.set(name, listener); },
    querySelector(selector) {
      if (selector === '#action-dialog') return dialog;
      if (selector === '#dialog-form') return { querySelector: () => feedback };
      if (selector === '#feedback') return feedback;
      return null;
    },
  });
  setTestGlobal(testContext, 'FormData', class extends Map {
    constructor(form) { super(Object.entries(form.fields)); }
  });
  initEvents();
  const submit = (form) => listeners.get('submit')({ target: form, preventDefault() {} });
  return { previous, blocked, values, writes, submit, feedback, dialog };
}

test('failed irrigation save preserves the saved policy and draft for a retry', (testContext) => {
  const { previous, blocked, values, submit, feedback } = storageFixture(testContext, STORAGE_KEYS.fertPolicies);
  state.dirty = true;
  state.fertDraft = { ...state.fert, quantity: 64 };
  const form = { id: 'fert-settings', fields: { ...state.fertDraft } };
  submit(form);
  assert.equal(feedback.textContent, t('saveFailed'));
  assert.equal(state.dirty, true);
  assert.equal(state.fertDraft.quantity, 64);
  assert.equal(state.fert, previous.fert);
  assert.equal(state.policies, previous.policies);
  assert.equal(state.changes, previous.changes);

  blocked.clear();
  submit(form);
  assert.equal(feedback.textContent, t('saved'));
  assert.equal(state.dirty, false);
  assert.equal(state.fert.quantity, 64);
  assert.equal(JSON.parse(values.get(STORAGE_KEYS.fertPolicies))[state.fert.zone].quantity, 64);
  assert.equal(state.changes.length, previous.changes.length + 1);
});

test('timing form commits the editable values only after a successful retry', (context) => {
  const { previous, blocked, values, submit, feedback } = storageFixture(context, STORAGE_KEYS.timings);
  const form = { id: 'timing', fields: { openTime: '18', closeTime: '20' } };
  state.dirty = true;
  submit(form);
  assert.equal(state.timings, previous.timings);
  assert.equal(state.changes, previous.changes);
  assert.equal(state.dirty, true);
  assert.equal(feedback.textContent, t('saveFailed'));
  blocked.clear();
  submit(form);
  assert.equal(state.dirty, false);
  assert.equal(feedback.textContent, t('saved'));
  assert.deepEqual(state.timings[timingKey()], { openTime: 18, closeTime: 20 });
  assert.deepEqual(JSON.parse(values.get(STORAGE_KEYS.timings)), state.timings);
});

test('a recipe stays editable in its dialog until the values are saved', (context) => {
  const { previous, blocked, values, feedback, dialog } = storageFixture(context, STORAGE_KEYS.recipes);
  context.mock.method(hooks, 'render', () => {});
  state.control = true;
  state.language = 1;
  editRecipe(null);
  const fields = new Map([['ec', '2.6'], ['ph', '6.1']]);
  state.activeDialog.accept('ok', fields);
  assert.equal(dialog.open, true);
  assert.equal(state.recipes, previous.recipes);
  assert.equal(state.changes, previous.changes);
  assert.equal(feedback.textContent, t('saveFailed'));
  blocked.clear();
  state.activeDialog.accept('ok', fields);
  assert.equal(dialog.open, false);
  assert.equal(state.activeDialog, null);
  assert.deepEqual(JSON.parse(values.get(STORAGE_KEYS.recipes))[state.recipeId], { ec: 2.6, ph: 6.1 });
});

test('an unavailable storage backend reports a failed write', (testContext) => {
  setTestGlobal(testContext, 'localStorage', undefined);
  assert.equal(savePreference('example', {}), false);
});
