import assert from 'node:assert/strict';
import test from 'node:test';
import { initEvents } from '../scripts/events.js';
import { state, timingKey } from '../scripts/core/state.js';
import { editRecipe } from '../scripts/components/dialog.js';
import { aiCurrent, aiId, aiUpdate } from '../scripts/views/ai.js';
import { hooks } from '../scripts/core/hooks.js';
import { locales, t } from '../scripts/core/i18n.js';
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

function configForm(key, field, feedback, history = {}) {
  return {
    isConnected: true,
    parentElement: { querySelector(selector) { return selector === '[data-release-history]' ? history : null; } },
    get fields() { return { name: field.value }; },
    dataset: { releaseConfig: '42', configKey: key },
    matches(selector) { return selector === '[data-release-config]'; },
    querySelector() { return feedback; },
    querySelectorAll() { return [field]; },
  };
}

test('a replacement settings form retries only its own missing history record', (context) => {
  const { blocked, values, writes, submit, feedback } = storageFixture(context, STORAGE_KEYS.releaseApplies);
  state.selected = 1;
  const key = '1/42/-';
  const otherKey = '2/42/-';
  state.current = 'settings';
  state.activeSettings = 'systemConfig';
  state.workspaceNotes = { [key]: { name: 'original' }, [otherKey]: { name: 'other' } };
  const field = { value: 'edited', defaultValue: 'original' };
  const form = configForm(key, field, feedback);
  let navigationCount = 0;
  state.releaseDeferred = () => navigationCount++;
  state.releaseDraft = form;
  submit(form);
  state.releaseDeferred = null;
  state.activeDialog.accept('ok');
  assert.equal(feedback.textContent, t('historySaveFailed'));
  assert.equal(state.releaseDraft, null);
  assert.equal(field.defaultValue, 'edited');
  assert.equal(navigationCount, 0);
  assert.equal(JSON.parse(values.get(STORAGE_KEYS.workspaceNotes))[key].name, 'edited');
  assert.equal(values.has(STORAGE_KEYS.releaseApplies), false);
  blocked.clear();
  writes.length = 0;
  form.isConnected = false;
  state.selected = 2;
  submit(configForm(otherKey, { value: 'other', defaultValue: 'other' }, feedback));
  assert.deepEqual(writes, []);

  state.selected = 1;
  feedback.textContent = '';
  const history = { innerHTML: '' };
  const reopened = configForm(key, { value: 'edited', defaultValue: 'edited' }, feedback, history);
  submit(reopened);
  assert.deepEqual(writes, [STORAGE_KEYS.releaseApplies]);
  const record = JSON.parse(values.get(STORAGE_KEYS.releaseApplies))[key];
  assert.equal(record.before.name, 'original');
  assert.equal(record.after.name, 'edited');
  assert.ok(history.innerHTML.includes(new Date(record.at).toLocaleString(locales[state.language])));
  assert.equal(feedback.textContent, t('saved'));
  assert.equal(navigationCount, 0);
  submit(reopened);
  assert.deepEqual(writes, [STORAGE_KEYS.releaseApplies]);
});

test('further settings edits wait for the previous history write and retain their draft', (context) => {
  const { blocked, values, writes, submit, feedback } = storageFixture(context, STORAGE_KEYS.releaseApplies);
  const key = `${state.selected}/42/-`;
  state.workspaceNotes = { [key]: { name: 'original' } };
  const field = { value: 'first', defaultValue: 'original' };
  const form = configForm(key, field, feedback);
  submit(form);
  state.activeDialog.accept('ok');
  writes.length = 0;

  field.value = 'second';
  state.releaseDraft = form;
  submit(form);
  state.activeDialog.accept('ok');
  assert.equal(feedback.textContent, t('saveFailed'));
  assert.deepEqual(writes, []);
  assert.equal(state.releaseDraft, form);
  assert.equal(field.defaultValue, 'first');
  assert.equal(field.value, 'second');

  blocked.delete(STORAGE_KEYS.releaseApplies);
  blocked.add(STORAGE_KEYS.workspaceNotes);
  submit(form);
  state.activeDialog.accept('ok');
  assert.deepEqual(writes, [STORAGE_KEYS.releaseApplies]);
  const prior = JSON.parse(values.get(STORAGE_KEYS.releaseApplies))[key];
  assert.equal(prior.before.name, 'original');
  assert.equal(prior.after.name, 'first');
  assert.equal(state.releaseDraft, form);

  blocked.clear();
  submit(form);
  state.activeDialog.accept('ok');
  assert.deepEqual(writes, [
    STORAGE_KEYS.releaseApplies, STORAGE_KEYS.workspaceNotes, STORAGE_KEYS.changes, STORAGE_KEYS.releaseApplies,
  ]);
  const latest = JSON.parse(values.get(STORAGE_KEYS.releaseApplies))[key];
  assert.equal(latest.before.name, 'first');
  assert.equal(latest.after.name, 'second');
  assert.equal(state.releaseDraft, null);
});

test('AI review and execution only advance and add history after persistence succeeds', (context) => {
  const { blocked, values, writes } = storageFixture(context, STORAGE_KEYS.aiLedger);
  state.control = true;
  state.aiLedger = {};
  state.changes = [];

  assert.equal(aiUpdate('modified'), 'invalid');
  assert.equal(aiUpdate('accepted'), 'invalid');
  assert.equal(aiUpdate('approved', 'reviewed'), 'saveFailed');
  assert.deepEqual(aiCurrent(), { decision: 'review', execution: 'idle', events: [] });
  assert.deepEqual(state.changes, []);
  assert.deepEqual(writes, []);

  blocked.clear();
  assert.equal(aiUpdate('approved', 'reviewed'), 'saved');
  const approved = JSON.parse(values.get(STORAGE_KEYS.aiLedger))[aiId()];
  assert.equal(approved.decision, 'approved');
  assert.equal(approved.execution, 'queued');
  assert.deepEqual(aiCurrent(), approved);
  assert.deepEqual(approved.events.map(({ key, note }) => [key, note]), [['approved', 'reviewed']]);

  blocked.add(STORAGE_KEYS.aiLedger);
  assert.equal(aiUpdate('blocked'), 'invalid');
  assert.equal(aiUpdate('blocked', 'precheck'), 'saveFailed');
  assert.deepEqual(aiCurrent(), approved);
  assert.equal(state.changes.length, 1);
  assert.deepEqual(writes, [STORAGE_KEYS.aiLedger, STORAGE_KEYS.changes]);

  blocked.clear();
  assert.equal(aiUpdate('blocked', 'precheck'), 'saved');
  const stopped = JSON.parse(values.get(STORAGE_KEYS.aiLedger))[aiId()];
  assert.equal(stopped.decision, 'approved');
  assert.equal(stopped.execution, 'blocked');
  assert.deepEqual(stopped.events.map(({ key, note }) => [key, note]), [
    ['blocked', 'precheck'], ['approved', 'reviewed'],
  ]);
  assert.deepEqual(aiCurrent(), stopped);
  assert.equal(state.changes.length, 2);
});

test('an unavailable storage backend reports a failed write', (testContext) => {
  setTestGlobal(testContext, 'localStorage', undefined);
  assert.equal(savePreference('example', {}), false);
});
