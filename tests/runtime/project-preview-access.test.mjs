import assert from 'node:assert/strict';
import {createHash, randomUUID} from 'node:crypto';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {createEmptyProject, decodeProject, encodeProject} from '../../dist/project-files/src/index.js';
import {LocalProjectAuthority} from '../../tools/local-project-authority.mjs';

test('an optional unverified snapshot permits queries and impact plans, but never an edit', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'mailuo-readonly-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  const authority = new LocalProjectAuthority(directory);
  const project = await decodeProject(await createEmptyProject('带快照的只读项目'));
  const path = 'snapshots/001.json';
  const snapshot = new Uint8Array(await readFile(new URL('./fixtures/named-snapshot-gui.json', import.meta.url)));
  const sha256 = createHash('sha256').update(snapshot).digest('hex');
  project.resources.set(path, snapshot);
  project.manifest.resources.push({path, kind: 'snapshot', required: false, size: snapshot.length, sha256});
  const bytes = await encodeProject(project, {verifySnapshot: async (data) => assert.deepEqual(data, snapshot)});
  const opened = await authority.open(bytes, 'test.mlproj');
  const {sessionId, clientId, revision: expectedRevision} = opened;
  assert.equal(opened.readOnly, true);
  const query = {expectedRevision, participants: ['a', 'b'], canvas: true};
  assert.deepEqual(await authority.relationCandidates(sessionId, clientId, query), []);
  await assert.rejects(
    authority.relationCandidates(sessionId, clientId, {...query, expectedRevision: expectedRevision + 1}),
    /工作区已变化/,
  );
  const input = {
    expectedRevision,
    requestId: randomUUID(),
    intent: {
      viewId: 'default',
      recordId: 'user:one',
      fields: {},
      name: '待添加的节点',
    },
  };
  const preview = await authority.previewRecordCreation(sessionId, clientId, input);
  assert.ok(preview.previewId);
  await assert.rejects(
    authority.commitRecordCreation(sessionId, clientId, {
      ...input,
      previewId: preview.previewId,
      intent: preview.intent,
    }),
    /只读/,
  );
  await assert.rejects(
    authority.previewCanvasNode(sessionId, clientId, {
      expectedRevision,
      requestId: randomUUID(),
      intent: {
        viewId: 'default',
        input: {
          target: {kind: 'initial'},
          position: {x: 7, y: 8},
          name: '画布节点',
        },
      },
    }),
    /只读/,
  );
  const final = await authority.snapshot(sessionId, clientId);
  assert.deepEqual(final.workspace, opened.workspace);
  assert.equal(final.revision, expectedRevision);
});
