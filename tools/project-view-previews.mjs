import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {activeEditBaselineForSession} from '../dist/workspace-commands/src/workspace-history.js';
import {sameValue} from '../dist/workspace-commands/src/value-equality.js';
import {requireJsonValue} from '../dist/workspace-commands/src/versioned-batch.js';
import {
  inspectAuthoredDisplay,
  inspectAuthoredStyles,
  createInitialAuthoredLayer,
  planAuthoredLayerRemoval,
  previewNodeDisplayMove,
} from '../dist/view-engine/src/index.js';
import {prepareVersionedWorkspaceBatch} from '../dist/workspace-commands/src/versioned-batch.js';
import {workspaceStartingViews} from '../dist/workspace-commands/src/structural-view-plan.js';
import {planLiveStyle} from '../dist/workspace-commands/src/live-style-intent.js';
import {authoredLayerModeOf, planAuthoredLayerLayout} from '../dist/view-engine/src/authored-layer-layout.js';
import {readLayerGeometry, projectSession, planLayerAction, planPositionOffset} from './project-edit-plans.mjs';
import {registerPreview, preparePreview, requirePreviewId} from './project-preview-store.mjs';

export async function previewLiveStyle({session, api, clientId, current}, input) {
  if (
    typeof input.requestId !== 'string' ||
    !input.requestId.trim() ||
    typeof input.groupId !== 'string' ||
    !input.groupId.trim()
  )
    throw Error('样式输入身份无效');
  const intent = {style: structuredClone(input.intent), groupId: input.groupId};
  requireJsonValue(intent, 'style intent');
  const plan = planLiveStyle(current.workspace, intent.style);
  if (plan.unchanged) return {unchanged: true, revision: current.revision};
  const action = {kind: 'edit', groupId: intent.groupId, operations: plan.operations};
  await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'live-style',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: true,
  });
  return {unchanged: false, previewId, revision: current.revision, intent};
}

export async function previewPositionOffset({session, api, clientId, current}, input) {
  requirePreviewId(input.requestId);
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'position offset');
  const plan = await planPositionOffset(
    (group) => activeEditBaselineForSession(api, current, group, current.revision),
    current,
    intent,
    input.arrangement,
  );
  if (plan.unchanged) return {revision: current.revision, ...plan};
  const {action, positions, requiresConfirmation} = plan;
  await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'position-offset',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: true,
    requiresConfirmation,
  });
  return {previewId, revision: current.revision, intent, positions, requiresConfirmation};
}

export async function previewDisplayMove({session, api, clientId, current}, input) {
  requirePreviewId(input.requestId);
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'display move');
  const decoded = projectSession(current),
    view = workspaceStartingViews(decoded.views).find((item) => item.id === intent.viewId);
  if (!view || !intent.operation || intent.operation.type !== 'node-display.move') throw Error('移动输入无效');
  const inspected = inspectAuthoredDisplay(view);
  if (inspected.status !== 'authored') throw Error('图层不可用');
  const op = intent.operation,
    move = previewNodeDisplayMove(view, decoded.snapshot, op);
  const layer = inspected.config.layers.find((item) => item.id === op.targetLayerId);
  if (!layer) throw Error('目标图层不存在');
  const {config: spaced, positions} = await readLayerGeometry(decoded, view, inspected.config, {
    positionsFor: [layer.id],
    lockFor: layer.id,
    arrangement: input.arrangement,
  });
  const source = inspected.config.nodeDisplays.find((item) => item.id === op.id),
    point = source && positions.get(source.id);
  if (move.canCommit && source?.layerId === op.targetLayerId && point && point.x === op.x && point.y === op.y)
    return {revision: current.revision, intent, move, requiresConfirmation: [], unchanged: true};
  const required = authoredLayerModeOf(inspected.config, layer.id) === 'auto' ? [{id: layer.id, name: layer.name}] : [];
  const edits = [];
  const setting = required.length ? planAuthoredLayerLayout(spaced, layer.id, 'manual', positions) : spaced;
  if (required.length || !sameValue(setting, inspected.config))
    edits.push({type: 'view.setting', key: 'authoredDisplay', value: setting});
  edits.push(op);
  const action = {kind: 'edit', operations: [{type: 'view.edit', viewId: view.id, operations: edits}]};
  if (move.canCommit) await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'display-move',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: move.canCommit,
    requiresConfirmation: required,
  });
  return {previewId, revision: current.revision, intent, move, requiresConfirmation: required};
}

export async function previewInitialLayer({session, clientId, current}, input) {
  const decoded = projectSession(current),
    view = workspaceStartingViews(decoded.views).find((item) => item.id === input.viewId);
  if (!view || inspectAuthoredDisplay(view).status !== 'absent') throw Error('视图已经具有图层，请重新打开。');
  const projection = structuredClone(input.projection);
  requireJsonValue(projection, 'visible projection');
  if (!Array.isArray(projection?.nodes) || !Array.isArray(projection?.edges)) throw Error('画布投影无效');
  const recordsByRender = new Map(
    projection.nodes.filter((node) => node.kind === 'record' && node.entityId).map((node) => [node.renderId, node.entityId]),
  );
  for (const edge of projection.edges) {
    const relation = decoded.snapshot.relations.get(edge.relationId);
    if (!relation) throw Error('投影关系已不存在');
    const participants = new Set(Object.values(relation.roles).flat());
    for (const renderId of [edge.source, edge.target]) {
      const id = recordsByRender.get(renderId);
      if (id && !participants.has(id)) throw Error('投影端点与关系参与者不一致');
    }
  }
  const projected = createInitialAuthoredLayer(view, decoded.snapshot, projection, (kind) => `${kind}:${randomUUID()}`);
  // An explicit layer command needs a placeholder only to carry
  // existing displays. An empty projection has nothing to preserve.
  const config = projected.nodeDisplays.length ? projected : {...projected, layers: []};
  const previewId = randomUUID();
  registerPreview(session, previewId, {kind: 'initial-layer', clientId, revision: current.revision, viewId: view.id, config});
  return {previewId, revision: current.revision, config};
}

export async function previewLayerAction({session, api, clientId, current}, input) {
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'layer action');
  const {historyAction, requiresConfirmation} = await planLayerAction(
    session.previews.get(intent?.initialPreviewId),
    clientId,
    current,
    intent,
    input.arrangement,
  );
  await preparePreview(api, current, input.requestId, historyAction);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'layer-action',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action: historyAction,
    canCommit: true,
    requiresConfirmation,
  });
  return {previewId, revision: current.revision, intent, requiresConfirmation};
}

export async function previewViewAction({current}, input) {
  const decoded = projectSession(current);
  const view = workspaceStartingViews(decoded.views).find((item) => item.id === input.viewId);
  if (!view) throw Error('当前视图已不存在');
  let operation = input.operation,
    removal;
  if (input.kind === 'remove-layer') {
    const inspected = inspectAuthoredDisplay(view);
    if (inspected.status !== 'authored' || !sameValue(inspected.config, input.config)) throw Error('图层已变化，请重新预览。');
    removal = planAuthoredLayerRemoval(inspected.config, input.layerId);
    operation = {type: 'view.setting', key: 'authoredDisplay', value: removal.config};
  } else if (input.kind !== 'move-display') throw Error('不支持的视图预览');
  const plan = await prepareVersionedWorkspaceBatch(
    current.workspace,
    [{type: 'view.edit', viewId: view.id, operations: [operation]}],
    {preview: true},
  );
  const blockers = plan.structuralPreviews?.flatMap((item) => item.blockers ?? []) ?? [];
  if (input.kind === 'remove-layer') {
    const styles = inspectAuthoredStyles(view),
      affectedLayers = [
        ...new Set(
          [
            ...removal.removedRelationDisplays.map((item) => item.layerId),
            ...removal.removedBranches.map((item) => item.layerId),
          ].filter((id) => id !== input.layerId),
        ),
      ];
    const removedStyleRules =
      styles.status === 'authored'
        ? ['node', 'edge'].flatMap(
            (kind) => styles.config[kind]?.rules?.filter((rule) => rule.match.layerId === input.layerId) ?? [],
          ).length
        : 0;
    return {
      blockers,
      removal: {
        nodes: removal.removedNodeDisplays.length,
        relations: removal.removedRelationDisplays.length,
        branches: removal.removedBranches.length,
        transitions: removal.removedTransitions.length,
        affectedLayers,
        removedStyleRules,
      },
    };
  }
  if (blockers.length) throw Error(blockers.join('；'));
  return {move: plan.movePreviews?.[0] ?? previewNodeDisplayMove(view, decoded.snapshot, operation)};
}
