import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const {outputFiles} = await build({
  entryPoints: [fileURLToPath(new URL('../../apps/web-react/src/workbench/navigation/createSelectionGuard.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
});
const {createSelectionGuard} = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);

function editor() {
  const ref = (current) => ({current});
  const ws = {view: {id: 'v'}, editor: {snapshot: {records: new Map([['b', {}]])}}};
  const confirmed = [],
    requests = [];
  const state = {
    live: {livePending: false, liveQueue: ref(Promise.resolve())},
    session: {draftSession: 's', currentSession: () => state.session.draftSession, ws, latestWorkspace: ref(ws)},
    transitions: {mode: 'record', modeRef: ref('record'), transitionIntent: ref(0)},
    searchForm: {currentSearch: ref('paper')},
    selection: {selected: 'a', selectedRecordRef: ref('a'), canvasSelectionRef: ref([{recordId: 'a', nodeDisplayId: 'a1'}])},
    drafts: {
      literatureDraftsRef: ref({title: 'notes'}),
      draftClock: ref(3),
      clearLiteratureDrafts: () => confirmed.push('notes'),
      requestDraftAction: (owner, dirty, action, confirm) => requests.push({owner, confirm}),
    },
    positionScope: {positionOwner: {kind: 'position'}},
    positions: {positionHistoryDraft: true, setPositionHistoryDraft: () => confirmed.push('position')},
    positionInput: {hasActiveCoordinateInput: () => false},
  };
  const select = (query, progress = {}) => {
    const resume = (next) => select(query, next);
    if (!createSelectionGuard(state).defer('b', progress, resume, query)) confirmed.push('selected');
  };
  return {state, requests, confirmed, select};
}

test('search and canvas selection respect both draft owners and only continue once', () => {
  for (const query of [undefined, 'paper']) {
    const {requests, confirmed, select} = editor();
    select(query);
    assert.equal(requests[0].owner.kind, 'record');
    requests.shift().confirm();
    assert.equal(requests[0].owner.kind, 'position');
    requests.shift().confirm();
    assert.deepEqual(confirmed, ['notes', 'position', 'selected']);
  }
});

test('a stale confirmation cannot clear drafts, including when only the display changed', () => {
  for (const change of [
    (s) => (s.selection.canvasSelectionRef.current[0].nodeDisplayId = 'a2'),
    (s) => (s.searchForm.currentSearch.current = 'book'),
    (s) => s.transitions.transitionIntent.current++,
    (s) => (s.session.draftSession = 'other'),
    (s) => (s.session.latestWorkspace.current.view.id = 'v2'),
    (s) => s.drafts.draftClock.current++,
    (s) => s.session.latestWorkspace.current.editor.snapshot.records.delete('b'),
  ]) {
    const {state, requests, confirmed, select} = editor();
    select('paper');
    change(state);
    requests.shift().confirm();
    assert.deepEqual(confirmed, []);
    assert.equal(requests.length, 0);
  }
});

test('waiting for live input does not supersede a newer search', async () => {
  const {state, requests, confirmed, select} = editor();
  state.live.livePending = true;
  select('paper');
  state.searchForm.currentSearch.current = 'new';
  await state.live.liveQueue.current;
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(confirmed, []);
  assert.equal(requests.length, 0);
});
