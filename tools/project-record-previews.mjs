import {randomUUID} from 'node:crypto';
import {planWorkspaceSelectionCopy} from '../dist/workspace-commands/src/copy-citation-transaction.js';
import {requireJsonValue} from '../dist/workspace-commands/src/versioned-batch.js';
import {decodeWorkspaceV3} from '../dist/package-io/src/index.js';
import {inspectAuthoredDisplay, createAuthoredLayerWithDepth} from '../dist/view-engine/src/index.js';
import {previewNodeDeletionBatchV3, previewNodeDeletionV3} from '../dist/workspace-commands/src/index.js';
import {previewNodeDisplayDeletion} from '../dist/workspace-commands/src/node-display-deletion.js';
import {prepareRelationDeletionForHistory} from '../dist/workspace-commands/src/relation-deletion.js';
import {previewRecordFusion, publicRecordFusionPreview} from '../dist/workspace-commands/src/record-fusion.js';
import {prepareAuthoredStyles} from '../dist/presentation-engine/src/index.js';
import {projectSession, planRecordCreationAction, planCanvasNodeAction} from './project-edit-plans.mjs';
import {registerPreview, preparePreview, requirePreviewId} from './project-preview-store.mjs';

export async function previewCopy({session, api, clientId, current}, input) {
  requirePreviewId(input.requestId);
  const request = structuredClone(input.request);
  const decoded = projectSession(current),
    view = decoded.views.find((item) => item.id === request.viewId);
  const inspected = view && inspectAuthoredDisplay(view);
  if (!inspected || inspected.status !== 'authored') throw Error('当前图层不可用');
  let config = inspected.config;
  const targets = request.targets.map((target) => {
    if (!target.newLayer || Object.hasOwn(target.newLayer, 'mailuoLayerDepth')) return target;
    config = createAuthoredLayerWithDepth(config, target.newLayer);
    return {...target, newLayer: config.layers.find((layer) => layer.id === target.newLayer.id)};
  });
  const plan = await planWorkspaceSelectionCopy(current.workspace, {...request, targets}, (kind) => `${kind}:${randomUUID()}`);
  const action = {kind: 'copy-selection', plan};
  if (plan.canCommit) await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'copy',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    request,
    action,
    canCommit: plan.canCommit,
  });
  const {baseline, allocations, request: ignored, ...summary} = plan;
  return {previewId, revision: current.revision, ...structuredClone(summary)};
}

export async function previewDeletion({session, api, clientId, current}, input) {
  requirePreviewId(input.requestId);
  let plan, operations, summary, action;
  if (input.kind === 'display') {
    plan = await previewNodeDisplayDeletion(current.workspace, input.intent);
    const {baseline, operations: ops, intent: sourceIntent, ...rest} = plan;
    operations = ops;
    summary = rest;
  } else if (input.kind === 'records') {
    plan = await previewNodeDeletionBatchV3(current.workspace, input.intent);
    const {baseline, operation, ...rest} = plan;
    operations = [operation];
    summary = rest;
  } else if (input.kind === 'record') {
    plan = await previewNodeDeletionV3(current.workspace, input.intent);
    const {baseline, operation, ...rest} = plan;
    operations = [operation];
    summary = rest;
  } else if (input.kind === 'relation') {
    const result = await prepareRelationDeletionForHistory(current.workspace, input.intent, async (command) => {
      action = {kind: 'edit', operations: [command]};
      await preparePreview(api, current, input.requestId, action);
    });
    operations = [result.command];
    summary = result.summary;
  } else throw Error('不支持的删除预览');
  const canCommit = summary.canCommit !== false;
  if (!action) {
    action = {kind: 'edit', operations};
    if (canCommit) await preparePreview(api, current, input.requestId, action);
  }
  const previewId = randomUUID(),
    intent = {kind: input.kind, request: structuredClone(input.intent)};
  registerPreview(session, previewId, {
    kind: 'deletion',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit,
  });
  return {previewId, revision: current.revision, intent, ...structuredClone(summary)};
}

export async function previewRecordCreation({session, api, clientId, current}, input) {
  const intent = structuredClone(input.intent);
  const plan = planRecordCreationAction(current, intent, (kind) =>
    kind === 'type' ? `record.default.${randomUUID()}` : `${kind}:${randomUUID()}`,
  );
  await preparePreview(api, current, input.requestId, plan.action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'record-creation',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action: plan.action,
    canCommit: true,
  });
  return {
    previewId,
    revision: current.revision,
    intent,
    typeId: plan.typeId,
    ...(plan.layerId ? {layerId: plan.layerId} : {}),
    record: plan.record,
  };
}

export async function previewCanvasNode({session, api, clientId, current}, input) {
  requirePreviewId(input.requestId);
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'canvas node intent');
  const plan = await planCanvasNodeAction(current, intent, undefined, input.arrangement);
  await preparePreview(api, current, input.requestId, plan.action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'canvas-node',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action: plan.action,
    canCommit: true,
  });
  return {
    previewId,
    revision: current.revision,
    intent: structuredClone(intent),
    record: structuredClone(plan.record),
    recordId: plan.recordId,
    displayId: plan.displayId,
    layerId: plan.layerId,
    typeId: plan.typeId,
  };
}

export async function previewFusion({session, api, clientId, current}, input) {
  requirePreviewId(input.requestId);
  const intent = structuredClone(input.intent),
    plan = await previewRecordFusion(current.workspace, intent);
  let appearance;
  if (plan.canCommit) {
    const decoded = await decodeWorkspaceV3(JSON.stringify(plan.candidate)),
      view = decoded.views.find((item) => item.id === intent.viewId);
    if (view) {
      const styles = prepareAuthoredStyles(view, decoded.editor.snapshot, {schema: decoded.editor.schema.toJSON()});
      if (styles.status === 'ready') {
        const resolved = styles.resolveNode({nodeDisplayId: intent.keepDisplayId, stage: 'overview'});
        if (resolved.status === 'resolved')
          appearance = {
            ...(resolved.style.shape !== undefined ? {shape: resolved.style.shape} : {}),
            ...(resolved.style.fill !== undefined ? {fill: resolved.style.fill} : {}),
            ...(resolved.style.stroke !== undefined ? {stroke: resolved.style.stroke} : {}),
          };
      }
    }
  }
  const action = {kind: 'edit', operations: [{...intent, expectedPreviewSha256: plan.previewSha256}]};
  if (plan.canCommit) await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'fusion',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: plan.canCommit,
  });
  return {...publicRecordFusionPreview(plan), ...(appearance ? {appearance} : {}), previewId, revision: current.revision, intent};
}
