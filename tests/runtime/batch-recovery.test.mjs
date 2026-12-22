import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const {outputFiles} = await build({
  entryPoints: [fileURLToPath(new URL('../../apps/web-react/src/workbench/search/createBatchRecovery.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});
const {createBatchRecovery} = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);

function scene() {
  const selection = ['left', 'right'].map((id) => ({recordId: 'a', nodeDisplayId: id, renderId: 'render-' + id}));
  const nodeDisplays = selection.map((item) => ({id: item.nodeDisplayId, entityId: item.recordId, layerId: 'topic'}));
  const ws = {
    view: {
      id: 'view',
      authoredDisplay: {
        format: 'mailuo-authored-display',
        version: 1,
        layers: [{id: 'topic', name: 'Topic', visible: true}],
        nodeDisplays,
        relationDisplays: [],
      },
    },
  };
  const state = {};
  const group = {id: 'group', query: 'test', selection, options: [{key: 'title'}]};
  const recovery = createBatchRecovery({
    feedback: {setNotice: (value) => (state.notice = value)},
    live: {},
    selection: {replaceSelection: (value) => (state.selection = value)},
    transitions: {setMode: (value) => (state.mode = value)},
    searchForm: {
      batchGroups: {current: new Map([[group.id, group]])},
      activeBatchRef: {current: {id: 'newer'}},
      setSearchPicked: (value) => (state.picked = value),
      setSearch: (value) => (state.search = value),
      setActiveBatch: (value) => (state.active = value),
      setBatchFieldRaw: (value) => (state.raw = value),
      setBatchFieldKeys: (value) => (state.keys = value),
    },
  });
  return {recovery, group, ws, state, nodeDisplays, input: {groupId: group.id, value: 'editing'}};
}

test('reopening a batch restores the exact occurrences, search and draft together', () => {
  const {recovery, ws, state, group, input} = scene();
  recovery.open(ws, input);
  assert.deepEqual(state, {
    selection: group.selection,
    picked: ['render-left', 'render-right'],
    mode: 'explore',
    search: 'test',
    raw: 'editing',
    active: group,
    keys: ['title'],
  });
  assert.notEqual(state.selection, group.selection);
});
test('missing or reassigned displays leave the current selection and draft untouched', () => {
  for (const change of [(nodes) => nodes.pop(), (nodes) => (nodes[1].entityId = 'b')]) {
    const {recovery, ws, state, nodeDisplays, input} = scene();
    change(nodeDisplays);
    recovery.open(ws, input);
    assert.deepEqual(Object.keys(state), ['notice']);
    assert.match(state.notice, /已变化/);
  }
});
test('discarding an earlier batch never closes the newer batch', () => {
  const {recovery, ws, state, input} = scene();
  recovery.discard(input);
  assert.deepEqual(state, {});
  recovery.open(ws, input);
  assert.deepEqual(Object.keys(state), ['notice']);
});
