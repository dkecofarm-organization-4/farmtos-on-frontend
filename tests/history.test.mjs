import assert from 'node:assert/strict';
import test from 'node:test';
import { state, workspaceFilterKey } from '../scripts/core/state.js';
import { historyJobs } from '../scripts/components/dialog.js';
import { t as translate } from '../scripts/core/i18n.js';
import { initEvents } from '../scripts/events.js';
import { workspaceMarkup } from '../scripts/views/workspace-shell.js';

test('each search form refers to one results table in its workspace', () => {
  const pages = [
    [22, 'irrigation', '회차 이력 목록'],
    [35, 'events', '이벤트 목록과 상세'],
    [36, 'events', '알람 이력 목록'],
    [37, 'events', '발생 목록'],
    [39, 'settings', '이력 목록과 이전·변경값'],
    [45, 'equipment', '제어 이력 목록'],
    [11, 'environment'],
    [23, 'irrigation'],
    [33, 'irrigation'],
    [41, 'settings'],
  ];
  for (const [id, group, resultTitle] of pages) {
    const html = workspaceMarkup(id, group);
    assert.equal(html.match(/data-ws-filter="/g)?.length, 1, `workspace ${id}`);
    assert.equal(html.match(/data-ws-results\b/g)?.length, 1, `workspace ${id}`);
    const target = html.match(/aria-controls="([^"]+)"/)[1];
    const results = `<div data-ws-results id="${target}">`;
    assert.ok(html.includes(resultTitle ? `<h2>${resultTitle}</h2>${results}` : `</form>${results}`));
  }
});

test('actuator history restores its query and preserves the original failed record index', (t) => {
  const previous = { runs: state.runs, selected: state.selected, workspaceFilters: state.workspaceFilters };
  t.after(() => Object.assign(state, previous));
  const job = { area: 'vent', kind: 'start', date: '2026-01-01T03:00:00Z' };
  state.selected = 1;
  state.runs = [
    { ...job, house: 2, status: 'failed', time: '12:00' },
    { ...job, house: 1, status: 'accepted', time: '12:01' },
    { ...job, house: 1, status: 'failed', time: '12:02' },
  ];
  state.workspaceFilters = {
    [workspaceFilterKey(45)]: { from: '2026-01-01', to: '2026-01-01', query: '12:01' },
  };
  const html = workspaceMarkup(45, 'equipment');
  const results = html.split('<h2>제어 이력 목록</h2>')[1].split('</section>')[0];
  assert.match(results, /12:01/);
  assert.doesNotMatch(results, /12:00|12:02/);
  const failures = html.split('<h2>오류 이력</h2>')[1].split('</section>')[0];
  assert.match(failures, /12:02/);
  assert.doesNotMatch(failures, /12:00|12:01/);
  const index = Number(failures.match(/data-record-id="45" data-record-index="(\d+)"/)[1]);
  assert.equal(historyJobs(45)[index], state.runs[2]);
});

test('a history filter submission validates dates, updates the results, and opens the matched record', (t) => {
  const previous = { ...state };
  const originalFormData = globalThis.FormData;
  t.after(() => {
    Object.assign(state, previous);
    globalThis.FormData = originalFormData;
    delete globalThis.document;
  });

  const common = { area: 'vent', house: 1, kind: 'start', status: 'complete' };
  state.selected = 1;
  state.workspaceFilters = {};
  state.runs = [
    { ...common, time: '13:15', date: '2026-01-02T04:15:00Z', id: 'previous-day' },
    { ...common, time: '13:30', date: '2026-01-03T04:30:00Z', id: 'different-time' },
    { ...common, time: '13:15', date: '2026-01-03T04:15:00Z', id: 'expected-command' },
  ];
  const html = workspaceMarkup(45, 'equipment');
  const controls = html.match(/data-ws-filter="45" aria-controls="([^"]+)"/)[1];
  const results = { innerHTML: 'previous results' };
  const output = {};
  const listeners = new Map();
  const dialog = { addEventListener() {}, showModal() { this.open = true; } };
  globalThis.document = {
    addEventListener(type, listener) { listeners.set(type, listener); },
    getElementById(id) { return id === controls ? results : null; },
    querySelector(selector) { return selector === '#action-dialog' ? dialog : null; },
  };
  globalThis.FormData = class extends Map {
    constructor(form) { super(Object.entries(form.fields)); }
  };
  const form = {
    dataset: { wsFilter: '45' },
    matches(selector) { return selector.split(',').includes('[data-ws-filter]'); },
    hasAttribute(name) { return name === 'data-ws-filter'; },
    getAttribute(name) { return name === 'aria-controls' ? controls : null; },
    querySelector(selector) { return selector === 'output' ? output : null; },
  };
  initEvents();
  function submit(from, to, query) {
    form.fields = { from, to, query };
    listeners.get('submit')({ target: form, preventDefault() {} });
  }

  submit('2026-01-04', '2026-01-03', '');
  assert.equal(results.innerHTML, 'previous results');
  assert.deepEqual(state.workspaceFilters, {});
  assert.equal(output.textContent, translate('invalid'));

  submit('2026-01-03', '2026-01-03', 'no match');
  assert.equal(output.textContent, '0');
  assert.match(results.innerHTML, /class="ws-empty"/);
  assert.doesNotMatch(results.innerHTML, /data-record-id/);

  submit('2026-01-03', '2026-01-03', '13:15');
  assert.equal(output.textContent, '1');
  assert.deepEqual(state.workspaceFilters[workspaceFilterKey(45)], form.fields);
  const buttons = [...results.innerHTML.matchAll(/data-record-id="(\d+)" data-record-index="(\d+)"/g)];
  assert.equal(buttons.length, 1);
  const [, recordId, recordIndex] = buttons[0];
  const button = {
    dataset: { recordId, recordIndex },
    closest(selector) { return selector === '[data-record-id]' ? this : null; },
  };
  listeners.get('click')({ target: button });
  assert.equal(dialog.open, true);
  assert.equal(state.activeDialog.source, button);
  assert.match(dialog.innerHTML, /expected-command/);
  assert.doesNotMatch(dialog.innerHTML, /previous-day|different-time/);
});
