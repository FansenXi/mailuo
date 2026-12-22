import {sameValue} from '../../../packages/workspace-commands/src/value-equality.js';
import {
  readExchange,
  workspaceRecord,
  workspaceRelation,
  workspaceSource,
  type Workspace,
  type RecordCreationIntent,
} from './workspace.js';
import {canvasNodeRequestIds} from '../../../packages/workspace-commands/src/canvas-node-create.js';
import {canvasLinkRequestIds, type CanvasLinkIntent} from '../../../packages/workspace-commands/src/canvas-link.js';
import {checkAuthoredDisplay} from '../../../packages/view-engine/src/index.js';
import type {
  CanvasNodePlan,
  LayerPlan,
  RecordCreationExpected,
  ProjectPositionOffsetIntent,
  SourceCreationRequest,
} from './project-edit-contracts';

// Read only from the just-decoded response. Validate in place, and never
// retain the borrowed configuration beyond this synchronous check.
function committedDisplay(workspace: Workspace, viewId: string) {
  const view = workspace.viewEditors.find((item) => item.view.id === viewId)?.view;
  return view && Object.hasOwn(view, 'authoredDisplay') && checkAuthoredDisplay(view.authoredDisplay)
    ? view.authoredDisplay
    : undefined;
}

export function verifyDirectLayerEdit(workspace: Workspace, {viewId, action}: LayerPlan['intent']): void {
  const config = committedDisplay(workspace, viewId);
  if (action.type === 'add-node') {
    const {id, entityId, layerId} = action.display;
    const node = config?.nodeDisplays.find((item) => item.id === id);
    if (node && node.entityId === entityId && node.layerId === layerId) return;
  } else if (action.type === 'add-layer' || action.type === 'rename-layer') {
    const layer = config?.layers.find((item) => item.id === action.id);
    if (
      layer &&
      layer.name === action.name &&
      (action.type === 'rename-layer' ||
        (layer.visible && layer.mailuoLayoutMode === (action.autoLayout ? 'auto' : 'manual')))
    )
      return;
  }
  throw Error('已提交图层无法核对，请保留输入。');
}

export function verifyDirectPositionOffset(workspace: Workspace, intent: ProjectPositionOffsetIntent): void {
  const config = committedDisplay(workspace, intent.viewId);
  if (!config) throw Error('已提交坐标无法核对，请保留输入。');
  for (const item of intent.items) {
    const expected = {
      ...item.node,
      fixed: true,
      position: {...item.node.position, x: item.position.x + intent.delta.x, y: item.position.y + intent.delta.y},
    };
    const actual = config.nodeDisplays.find((node) => node.id === item.node.id);
    if (!sameValue(actual, expected)) throw Error('已提交坐标无法核对，请保留输入。');
  }
}
export function verifyDirectSourceCreation(workspace: Workspace, request: SourceCreationRequest) {
  const source = workspaceSource(workspace, `source:${request.requestId}`),
    {title, location} = request.intent.value;
  if (!source || source.title !== title.trim() || source.uri !== location.trim() || source.reviewStatus !== 'unverified')
    throw Error('已提交来源无法核对，请保留输入。');
}

export function verifyDirectRecordCreation(
  workspace: Workspace,
  request: {intent: RecordCreationIntent; expected: RecordCreationExpected},
): void {
  const {intent, expected} = request,
    record = workspaceRecord(workspace, intent.recordId);
  const config = committedDisplay(workspace, intent.viewId),
    nodes = config?.nodeDisplays.filter((node) => node.entityId === intent.recordId) ?? [];
  if (
    !record ||
    record.id !== expected.record.id ||
    record.typeId !== expected.record.typeId ||
    record.schemaVersion !== expected.record.schemaVersion ||
    !sameValue(record.fields, expected.record.fields) ||
    (expected.layerId &&
      (nodes.length !== 1 || nodes[0]?.id !== expected.displayId || nodes[0]?.layerId !== expected.layerId)) ||
    (!expected.layerId && nodes.length !== 0)
  )
    throw Error('已提交节点无法核对，请保留输入。');
}

export function verifyDirectCanvasNode(
  workspace: Workspace,
  request: {requestId: string; intent: CanvasNodePlan['intent']},
  expected?: CanvasNodePlan,
): void {
  const ids = canvasNodeRequestIds(request.requestId),
    recordId = ids('record'),
    displayId = ids('node-display');
  const target = request.intent.input.target,
    layerId = target.kind === 'initial' ? ids('layer') : target.layerId;
  const record = workspaceRecord(workspace, recordId),
    config = committedDisplay(workspace, request.intent.viewId);
  const node = config?.nodeDisplays.find((item) => item.id === displayId);
  if (
    !record ||
    record.fields.name !== (request.intent.input.name.trim() || '未命名节点') ||
    !node ||
    node.entityId !== recordId ||
    node.layerId !== layerId ||
    node.fixed !== true ||
    !sameValue(node.position, request.intent.input.position) ||
    (expected &&
      (expected.recordId !== recordId ||
        expected.displayId !== displayId ||
        expected.layerId !== layerId ||
        record.typeId !== expected.typeId ||
        !sameValue(record.fields, expected.record.fields)))
  )
    throw Error('已提交节点无法核对，请保留输入。');
}

export function verifyDirectCanvasLink(
  workspace: Workspace,
  request: {requestId: string; intent: CanvasLinkIntent},
): void {
  const ids = canvasLinkRequestIds(request.requestId),
    intent = request.intent;
  const config = committedDisplay(workspace, intent.viewId);
  const source = config?.nodeDisplays.find((node) => node.id === intent.sourceDisplayId),
    target = config?.nodeDisplays.find((node) => node.id === intent.targetDisplayId);
  const typeId = intent.selection.kind === 'type' ? intent.selection.id : ids.typeId;
  const type = workspace.editor.schema.getRelationType(typeId),
    relation = workspaceRelation(workspace, ids.relationId);
  const display = config?.relationDisplays.find((item) => item.id === ids.displayId);
  const branches =
    source && target
      ? [
          {id: ids.sourceBranchId, role: 'source', participantId: source.entityId, nodeDisplayId: source.id},
          {id: ids.targetBranchId, role: 'target', participantId: target.entityId, nodeDisplayId: target.id},
        ]
      : undefined;
  const preferences = readExchange(workspace.exchangeState).mailuoEditorPreferences as
    | {defaultCanvasRelationTypeId?: unknown}
    | undefined;
  if (
    !source ||
    !target ||
    source.id === target.id ||
    source.entityId === target.entityId ||
    source.layerId !== target.layerId ||
    !type ||
    !relation ||
    relation.typeId !== typeId ||
    relation.schemaVersion !== type.version ||
    !sameValue(relation.roles, {source: [source.entityId], target: [target.entityId]}) ||
    !sameValue(relation.fields, {}) ||
    !display ||
    display.relationId !== ids.relationId ||
    display.layerId !== source.layerId ||
    !sameValue(display.branches, branches) ||
    preferences?.defaultCanvasRelationTypeId !== typeId
  )
    throw Error('已提交关系无法核对，请保留输入。');
}

// Recovery only has a stored request, never the original preview object.
// The presence of a verifier also requires the exact committed revision.
// Layer and field groups have their own rules for later revisions.
export function recoveryVerifier(
  plan: {path: string; request: unknown} | undefined,
): ((workspace: Workspace) => void) | undefined {
  if (!plan || (plan.request as {direct?: boolean})?.direct !== true) return;
  const {request} = plan;
  switch (plan.path) {
    case 'commit-canvas-node':
      return (workspace) => verifyDirectCanvasNode(workspace, request as Parameters<typeof verifyDirectCanvasNode>[1]);
    case 'commit-record-creation':
      return (workspace) =>
        verifyDirectRecordCreation(workspace, request as Parameters<typeof verifyDirectRecordCreation>[1]);
    case 'commit-canvas-link':
      return (workspace) => verifyDirectCanvasLink(workspace, request as Parameters<typeof verifyDirectCanvasLink>[1]);
    case 'commit-source-authoring':
      return (workspace) => verifyDirectSourceCreation(workspace, request as SourceCreationRequest);
    case 'commit-position-offset':
      return (workspace) =>
        verifyDirectPositionOffset(workspace, (request as {intent: ProjectPositionOffsetIntent}).intent);
  }
}
