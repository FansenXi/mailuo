import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const {outputFiles} = await build({
  entryPoints: [fileURLToPath(new URL('../../apps/web-react/src/workbench/drafts/createDraftStatus.ts', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'esm',
});
const {createDraftStatus} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

// Each row describes a user's unfinished work and the operations that must wait.
// Only a draft still present at the exit dialog belongs in the exit column.
// Layer and style tools already handle their drafts before the dialog opens.
const cases = [
  // source                                   history  selection  file   exit
  ['drafts.editorDraftDirty',                   true,   true,     true,  true],
  ['positions.positionHistoryDraft',            true,   true,     true,  true],
  ['research.contextHistoryDraft',              true,   true,     true,  true],
  ['styles.edgeHistoryDraft',                   true,   true,     true,  false],
  ['styles.nodeHistoryDraft',                   true,   true,     true,  false],
  ['layers.layerHistoryDraft',                  true,   true,     true,  false],
  ['live.recoveredLiveDraft',                   false,  true,     true,  true],
  ['live.hasBatchPositionDraft',                false,  true,     true,  true],
  ['fusion.fusionDraftDirty',                   false,  true,     true,  true],
  ['dock.editors.dirty',                        false,  false,    true,  true],
  ['creation.canvasCreateDraft',                false,  false,    true,  false],
  ['layers.layerOtherHistoryDraft',             false,  false,    true,  false],
  ['layers.layerPositionOtherDraft',            false,  false,    true,  false],
  ['layers.layerUntrackedDraft',                false,  false,    true,  false],
];

function check(active) {
  const inputs = {dock: {editors: {}}};
  for (const [path] of cases) {
    const parts = path.split('.');
    const key = parts.pop();
    const owner = parts.reduce((obj, part) => obj[part] ??= {}, inputs);
    const dirty = active.some(([name]) => name === path);
    owner[key] = path === 'creation.canvasCreateDraft' ? (dirty ? {title: '未提交'} : undefined) : dirty;
  }
  const [historyDraftBlocked, selectionDraftBlocked, pendingProjectDraft, exitDraft] =
    [1, 2, 3, 4].map(column => active.some(row => row[column]));
  assert.deepEqual(createDraftStatus(inputs), {
    historyDraftBlocked, selectionDraftBlocked, pendingProjectDraft, exitDraft,
  }, active.map(([name]) => name).join(' + ') || 'clean workspace');
}

test('a clean workspace permits history, selection, file operations and exit', () => check([]));
test('drafts keep their own scope even while another editor is active', () => {
  for (const [index, row] of cases.entries()) {
    check([row]);
    for (const other of cases.slice(index + 1)) check([row, other]);
  }
  check(cases);
});
