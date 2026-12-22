import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

async function load(file) {
  const {outputFiles} = await build({
    entryPoints: [fileURLToPath(file)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
  });
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}
const {createAvailability} = await load(
  new URL('../../apps/web-react/src/workbench/project/createAvailability.ts', import.meta.url),
);
const {createCanvasAccess} = await load(
  new URL('../../apps/web-react/src/workbench/canvas/createCanvasAccess.ts', import.meta.url),
);

function access(changes = {}) {
  const state = {
    layers: {layerWorkspaceMode: 'edit'},
    session: {ws: {}},
    transitions: {mode: 'explore'},
    viewport: {spatialReady: true},
    history: {writingWorkspace: {current: false}},
    research: {contextRestoreDraftGuard: {}},
    views: {authoredConfig: {}},
    lineSelection: {relationLineChoices: []},
    travel: {canTravelLayer: () => true},
    dock: {editors: {windows: []}},
    tools: {},
    draftStatus: {},
    drafts: {},
    selection: {},
    creation: {},
    authoredScene: {},
    feedback: {},
    catalogLabels: {},
    live: {},
    reader: {},
    readingSelection: {},
    readingPlan: {},
    searchForm: {},
    relations: {},
    styles: {},
    clipboard: {},
    fusion: {},
    deletion: {},
    files: {},
  };
  for (const [key, value] of Object.entries(changes)) Object.assign(state[key], value);
  return createCanvasAccess({...state, availability: createAvailability(state)});
}

test('workspace and navigation locks block both topic creation and selection commands', () => {
  assert.deepEqual(access(), {canStart: true, canEditSelection: true, canvasFocusReady: true, showTopicActions: true});
  for (const owner of [
    {session: {projectReadOnly: true}},
    {session: {ws: undefined}},
    {session: {externalRevision: true}},
    {layers: {layerWorkspaceMode: 'preview'}},
    {searchForm: {reveal: {}}},
    {styles: {nodeStyleOpen: true}},
    {history: {historyOutcome: {}}},
    {history: {historyPending: true}},
    {live: {livePending: 1}},
    {drafts: {pendingDraftAction: {}}},
    {tools: {canvasLinkMode: true}},
    {tools: {canvasMoveMode: true}},
    {tools: {canvasCreateMode: true}},
    {readingSelection: {activeRoute: {}}},
    {relations: {activeRelationRole: 'author'}},
    {lineSelection: {relationLineChoices: [{}]}},
    {catalogLabels: {selectedRelation: {}}},
    {authoredScene: {spatialProjectionPending: true}},
  ]) {
    const result = access(owner);
    assert.equal(result.canStart, false, JSON.stringify(owner));
    assert.equal(result.canEditSelection, false, JSON.stringify(owner));
  }
});
test('a blank project or clean record still permits topic entry without enabling selection edits', () => {
  for (const differences of [{views: {authoredConfig: undefined}}, {transitions: {mode: 'record'}}]) {
    const result = access(differences);
    assert.equal(result.canStart, true);
    assert.equal(result.canEditSelection, false);
  }
});
test('rename, draft and delete prompts protect the selection, relation dialogs also keep keyboard focus', () => {
  for (const owner of [
    {selection: {canvasRename: {}}},
    {deletion: {selectionDelete: {}}},
    {draftStatus: {selectionDraftBlocked: true}},
  ])
    assert.equal(access(owner).canEditSelection, false);
  for (const owner of [
    {tools: {relationChoiceBusy: true}},
    {relations: {participantReview: {}}},
    {tools: {canvasTypeLocked: true}},
  ]) {
    const result = access(owner);
    assert.equal(result.canEditSelection, false);
    assert.equal(result.canvasFocusReady, false);
  }
});
