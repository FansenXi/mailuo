import {workspaceDigest} from './commit-workspace.mjs';
import {randomUUID} from 'node:crypto';
import {requireJsonValue} from '../dist/workspace-commands/src/versioned-batch.js';
import {inspectAuthoredDisplay,readAuthoredDisplay,inspectAuthoredLayerDepths,inspectAuthoredLayerSpaces} from '../dist/view-engine/src/index.js';
import {relationDisplayBindings} from '../dist/view-engine/src/relation-display-bindings.js';
import {synchronizeSemanticDisplay} from '../dist/view-engine/src/semantic-display.js';
import {directPair} from '../dist/core-model/src/relation-semantics.js';
import {planRelationParticipantEdit, defaultRelationOperations} from '../dist/workspace-commands/src/index.js';
import {workspaceStartingViews} from '../dist/workspace-commands/src/structural-view-plan.js';
import {relationCandidatesFor} from '../dist/workspace-commands/src/relation-candidates.js';
import {canCompleteCanvasLink, planCanvasLink} from '../dist/workspace-commands/src/canvas-link.js';
import {planNewLayerDisplay} from '../dist/workspace-commands/src/layer-authoring.js';
import {projectSession} from './project-edit-plans.mjs';
import {registerPreview, preparePreview, bindPreviewBaseline, requirePreviewId} from './project-preview-store.mjs';

export async function previewParticipants({session, api, clientId, current}, input) {
  requirePreviewId(input.requestId);
  requireJsonValue(input.intent, 'participant intent');
  const {draft, choices = {}} = input.intent ?? {};
  const previous = current.workspace.relations.find((item) => item.id === draft?.id);
  if (!previous || (previous.revision ?? 0) !== (draft.revision ?? 0)) throw Error('关系已变化，请保留输入并重新选择');
  const plan = planRelationParticipantEdit(current.workspace, draft, choices);
  const action = {kind: 'edit', operations: plan.operations};
  if (plan.ready) await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID(),
    intent = input.intent;
  const choiceKeys =
    !plan.ready && Object.keys(choices).length === 0
      ? plan.impacts.filter((item) => item.kind === 'choice').map((item) => item.key)
      : undefined;
  if (choiceKeys) await bindPreviewBaseline(api, current, action);
  registerPreview(session, previewId, {
    kind: 'participants',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: plan.ready,
    choiceKeys,
  });
  return {
    previewId,
    revision: current.revision,
    intent: structuredClone(intent),
    impacts: structuredClone(plan.impacts),
    ready: plan.ready,
    ...(choiceKeys ? {resolveOnCommit: true} : {}),
  };
}

export async function previewRelationCreation({session, api, clientId, current}, input) {
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'relation creation');
  const decoded = projectSession(current);
  const view = workspaceStartingViews(decoded.views).find((item) => item.id === intent.viewId),
    draft = intent.draft;
  if (!view || !draft || typeof draft.id !== 'string' || !draft.roles) throw Error('关系输入无效');
  const typeId = intent.defaultType ? `relation.default.${randomUUID()}` : draft.typeId;
  const graphOperations = intent.defaultType
    ? defaultRelationOperations(decoded, {
        relationId: draft.id,
        typeId,
        sourceId: draft.roles.source?.[0],
        targetId: draft.roles.target?.[0],
      })
    : [{type: 'relation.upsert', value: draft}];
  const relation = graphOperations.find((op) => op.type === 'relation.upsert').value,
    inspection = inspectAuthoredDisplay(view);
  if (inspection.status === 'occupied') throw Error('图层显示不可用');
  let operations = [...graphOperations];
  if (inspection.status === 'authored') {
    const canvas = intent.canvas,
      layerId = canvas?.layerId ?? intent.layerId;
    if (!layerId || !inspection.config.layers.some((layer) => layer.id === layerId)) throw Error('请选择目标图层。');
    if (canvas) {
      const participants = Object.values(relation.roles).flat();
      if (!participants.includes(canvas.sourceRecordId) || !participants.includes(canvas.targetRecordId))
        throw Error('请将已选起点和终点都加入关系角色。');
    }
    const branches = Object.entries(relation.roles).flatMap(([role, ids]) =>
      ids.map((participantId, index) => {
        const matches = inspection.config.nodeDisplays.filter(
          (node) => (canvas || node.layerId === layerId) && node.entityId === participantId,
        );
        if (!matches.length) throw Error('所选参与者不在目标图层，请先将其加入。');
        const chosen =
          canvas && participantId === canvas.sourceRecordId
            ? canvas.sourceDisplayId
            : canvas && participantId === canvas.targetRecordId
              ? canvas.targetDisplayId
              : intent.bindings?.[JSON.stringify([role, index])];
        const node = chosen ? matches.find((item) => item.id === chosen) : matches.length === 1 ? matches[0] : undefined;
        if (!node) throw Error('请选择参与者在目标图层中的具体显示。');
        return {id: `branch:${randomUUID()}`, role, participantId, nodeDisplayId: node.id};
      }),
    );
    const config = planNewLayerDisplay(decoded.snapshot, view, {
      graphOperations,
      display: {kind: 'relation', id: `relation-display:${randomUUID()}`, relationId: relation.id, layerId, branches},
    });
    if (canvas) operations.push({type: 'project.preference.canvas-link-type', typeId: relation.typeId});
    operations.push({
      type: 'view.edit',
      viewId: view.id,
      operations: [{type: 'view.setting', key: 'authoredDisplay', value: config}],
    });
  }
  const action = {kind: 'edit', operations};
  await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'relation-creation',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: true,
  });
  return {previewId, revision: current.revision, intent, typeId, relation};
}

export async function relationCandidates({current}, input) {
  if (!Array.isArray(input.participants) || input.participants.some((id) => typeof id !== 'string')) throw Error('参与者无效');
  // current is the checked, immutable history revision. Matching needs
  // only its ordered relation rows, not a graph index or an editable copy.
  const candidates = relationCandidatesFor(current.workspace.relations, input.participants, input.canvas);
  return input.verifyWorkspace === true ? {workspaceSha256: workspaceDigest(current.workspace), candidates} : candidates;
}

// Direct and reviewed links share one history action. Resolve participant
// IDs from the chosen displays again in the view transaction. History needs
// only the new branches, not the full display setting on every link.
export function canvasLinkAction(view, planned) {
  const {display, graphOperations} = planned;
  const relation = graphOperations.find(op => op.type === 'relation.upsert')?.value;
  const config = readAuthoredDisplay(view);
  if (!config || display.kind !== 'relation' || !relation || relation.id !== display.relationId)
    throw Error('连线计划无效');
  const depths = inspectAuthoredLayerDepths(config), spaces = inspectAuthoredLayerSpaces(config);
  if (depths.issues.length || spaces.issues.length) throw Error('图层深度或坐标设置无效，请先检查图层。');
  const {id, layerId, relationId} = display;
  const branches = display.branches.map(({id, role, nodeDisplayId}) => ({id, role, nodeDisplayId}));
  return {kind: 'edit', operations: [
    ...graphOperations,
    {type: 'project.preference.canvas-link-type', typeId: relation.typeId},
    {type: 'view.edit', viewId: view.id, operations: [{type: 'relation-display.add', id, layerId, relationId, branches}]},
  ]};
}

export async function previewCanvasLink({session, api, clientId, current}, input) {
  requirePreviewId(input.requestId);
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'canvas link intent');
  if (
    !intent ||
    typeof intent.viewId !== 'string' ||
    typeof intent.sourceDisplayId !== 'string' ||
    typeof intent.targetDisplayId !== 'string' ||
    !intent.selection ||
    !['type', 'new'].includes(intent.selection.kind) ||
    (intent.selection.kind === 'type' && (typeof intent.selection.id !== 'string' || !intent.selection.id.trim()))
  )
    throw Error('连线选择无效');
  const decoded = projectSession(current),
    view = decoded.views.find((item) => item.id === intent.viewId);
  if (!view) throw Error('当前视图已不存在');
  const display = inspectAuthoredDisplay(view);
  if (display.status !== 'authored') throw Error('当前视图没有可编辑图层');
  const source = display.config.nodeDisplays.find((node) => node.id === intent.sourceDisplayId),
    target = display.config.nodeDisplays.find((node) => node.id === intent.targetDisplayId);
  if (!source || !target || source.id === target.id || source.entityId === target.entityId)
    throw Error('请选择两个不同对象的具体显示');
  const sourceRecord = decoded.snapshot.records.get(source.entityId),
    targetRecord = decoded.snapshot.records.get(target.entityId);
  if (!sourceRecord || !targetRecord) throw Error('所选对象已不存在');
  const existing = intent.selection.kind === 'type' ? decoded.schema.getRelationType(intent.selection.id) : undefined;
  if (intent.selection.kind === 'type' && !existing) throw Error('所选关系类型已不存在，请重新选择');
  const accepts = (role, record) => {
    const rule = existing?.roles[role];
    return (
      !!rule &&
      (rule.max === undefined || rule.max >= 1) &&
      (!rule.allowedTypes?.length || rule.allowedTypes.includes(record.typeId))
    );
  };
  if (existing && !canCompleteCanvasLink(decoded, existing, source.entityId, target.entityId, `relation:${randomUUID()}`))
    return {
      revision: current.revision,
      requiresDetails: true,
      roles: {
        ...(accepts('source', sourceRecord) ? {source: [source.entityId]} : {}),
        ...(accepts('target', targetRecord) ? {target: [target.entityId]} : {}),
      },
    };
  const typeId = existing?.id ?? `relation.default.${randomUUID()}`;
  const planned = planCanvasLink(decoded, view, {
    sourceDisplayId: source.id,
    targetDisplayId: target.id,
    typeId,
    relationId: `user-relation:${randomUUID()}`,
    displayId: `relation-display:${randomUUID()}`,
    sourceBranchId: `branch:${randomUUID()}`,
    targetBranchId: `branch:${randomUUID()}`,
  });
  const action = canvasLinkAction(view, planned);
  await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'canvas',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: true,
  });
  return {revision: current.revision, requiresDetails: false, previewId, intent};
}

export async function previewRelationReference({session, api, clientId, current}, input) {
  requirePreviewId(input.requestId);
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'relation reference intent');
  if (
    !intent ||
    typeof intent.viewId !== 'string' ||
    typeof intent.relationId !== 'string' ||
    typeof intent.layerId !== 'string' ||
    !intent.bindings ||
    typeof intent.bindings !== 'object' ||
    Array.isArray(intent.bindings)
  )
    throw Error('关系引用选择无效');
  const decoded = projectSession(current),
    view = decoded.views.find((item) => item.id === intent.viewId);
  const inspected = view && inspectAuthoredDisplay(view),
    relation = decoded.snapshot.relations.get(intent.relationId);
  if (!view || !relation || !inspected || inspected.status !== 'authored') throw Error('视图或关系已变化，请重新选择');
  const config = inspected.config,
    layer = config.layers.find((item) => item.id === intent.layerId);
  if (!layer || (!intent.canvas && !layer.visible)) throw Error('目标图层已变化，请重新选择');
  if (intent.canvas && (!intent.canvas.sourceDisplayId || !intent.canvas.targetDisplayId)) throw Error('请选择具体端点显示');
  if (
    directPair(relation) &&
    config.relationDisplays.some((item) => item.layerId === intent.layerId && item.relationId === relation.id)
  )
    throw Error('这条关系已显示在当前图层，请直接选择关系查看或添加语义。');
  // A multi-role relation may be referenced again on the same layer,
  // including two distinct roles for the same participant. Preserve that
  // contract instead of imposing the display-add geometry constraint.
  const branches = relationDisplayBindings(config, relation, intent).map(({role, participantId, nodeDisplayId}) => {
    if (!nodeDisplayId) throw Error('请选择每个参与者的具体显示');
    return {id: `branch:${randomUUID()}`, role, participantId, nodeDisplayId};
  });
  const display = synchronizeSemanticDisplay(
    {id: `relation-display:${randomUUID()}`, relationId: relation.id, layerId: intent.layerId, branches},
    relation,
    relation,
  );
  const action = {
    kind: 'edit',
    operations: [
      {
        type: 'view.edit',
        viewId: view.id,
        operations: [
          {
            type: 'view.setting',
            key: 'authoredDisplay',
            value: {...config, relationDisplays: [...config.relationDisplays, display]},
          },
        ],
      },
    ],
  };
  await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'relation-reference',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: true,
  });
  return {previewId, revision: current.revision, intent};
}
