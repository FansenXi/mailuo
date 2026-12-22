import {randomUUID} from 'node:crypto';
import {activeEditBaselineForSession} from '../dist/workspace-commands/src/workspace-history.js';
import {sameValue} from '../dist/workspace-commands/src/value-equality.js';
import {requireJsonValue} from '../dist/workspace-commands/src/versioned-batch.js';
import {prepareVersionedWorkspaceBatch} from '../dist/workspace-commands/src/versioned-batch.js';
import {planInstanceImport} from '../dist/workspace-commands/src/index.js';
import {planContextIntent} from '../dist/workspace-commands/src/context-intent-plan.js';
import {planSchemaStyleCleanup, schemaStyleImpact} from '../dist/workspace-commands/src/schema-style-impact.js';
import {inspectLiveContextPin} from '../dist/workspace-commands/src/live-context-pin.js';
import {planSourceSave} from './field-intent-plan.mjs';
import {planFieldLiterature, planSourceImport} from '../dist/workspace-commands/src/source-authoring.js';
import {projectSession, planFieldAction} from './project-edit-plans.mjs';
import {registerPreview, preparePreview, requirePreviewId} from './project-preview-store.mjs';

export async function previewContext({session, api, clientId, current}, input) {
  if (typeof input.requestId !== 'string' || !input.requestId.trim()) throw Error('专题请求身份无效');
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'context intent');
  if (!intent || !['save', 'restore', 'pin', 'layout'].includes(intent.kind)) throw Error('专题操作无效');
  if (intent.kind === 'layout' && input.groupId !== undefined) throw Error('专题布局不能合并输入焦点');
  let focusWorkspace;
  if (input.groupId && intent.kind === 'save') {
    if (typeof input.groupId !== 'string') throw Error('专题焦点身份无效');
    focusWorkspace = activeEditBaselineForSession(api, current, input.groupId, current.revision);
  }
  let pinBaseline, pinKey;
  if (intent.kind === 'pin') {
    if (typeof input.groupId !== 'string' || !input.groupId.trim()) throw Error('专题焦点身份无效');
    const pin = intent.pin;
    pinKey = JSON.stringify([clientId, input.groupId, pin?.viewId, pin?.contextId, pin?.recordId, pin?.axis]);
    session.pinBaselines ??= new Map();
    const actual = inspectLiveContextPin(current.workspace, pin),
      observed = session.pinBaselines.get(pinKey);
    if ((observed === undefined && !sameValue(actual, input.before)) || (observed !== undefined && !sameValue(actual, observed)))
      throw Error('专题固定位置已变化，请保留输入。');
    pinBaseline = actual;
  }
  const plan = await planContextIntent(current.workspace, intent, {focusWorkspace, pinBaseline}),
    {operations, ...summary} = plan;
  if (intent.kind === 'save' && !plan.changed) return {unchanged: true, revision: current.revision, summary};
  if (intent.kind === 'layout' && !plan.changed) return {unchanged: true, revision: current.revision, summary};
  if (intent.kind === 'pin') {
    const pin = intent.pin,
      other = inspectLiveContextPin(current.workspace, {...pin, axis: pin.axis === 'x' ? 'y' : 'x'});
    const matches = (actual, value) => actual?.present === true && sameValue(actual.value, Number(value));
    if (matches(pinBaseline, pin.axis === 'x' ? pin.rawX : pin.rawY) && other?.present === true)
      return {unchanged: true, revision: current.revision, summary};
  }
  if (intent.kind === 'restore' && !plan.canCommit) return {unchanged: false, revision: current.revision, summary};
  const action = {kind: 'edit', ...(input.groupId ? {groupId: input.groupId} : {}), operations};
  await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID(),
    boundIntent = {
      context: intent,
      ...(input.groupId ? {groupId: input.groupId} : {}),
      ...(intent.kind === 'pin' ? {before: structuredClone(input.before)} : {}),
    };
  registerPreview(session, previewId, {
    kind: 'context',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent: boundIntent,
    action,
    canCommit: true,
    pinKey,
  });
  return {unchanged: false, previewId, revision: current.revision, intent: boundIntent, summary};
}

export async function previewInstanceImport({session, api, clientId, current}, input) {
  requirePreviewId(input.requestId);
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'instance import intent');
  const decoded = projectSession(current),
    plan = planInstanceImport(decoded.editor, intent.content);
  const action = {kind: 'edit', operations: plan.operations};
  await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'instance-import',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: true,
  });
  return {previewId, revision: current.revision, intent, counts: structuredClone(plan.counts)};
}

export async function previewFieldIntent({session, api, clientId, current}, input) {
  const {intent, action, fieldGroup} = planFieldAction(
    clientId,
    current,
    input,
    (group) => activeEditBaselineForSession(api, current, group, current.revision),
    session.fieldGroups,
  );
  await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'field-intent',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: true,
    fieldGroup,
  });
  return {previewId, revision: current.revision, intent};
}

export async function previewSourceAuthoring({session, api, clientId, current}, input) {
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'source authoring intent');
  requirePreviewId(input.requestId);
  const plan =
    intent?.kind === 'field-literature'
      ? planFieldLiterature(
          current.workspace,
          intent.value,
          intent.value?.action?.kind === 'create' ? `source:${randomUUID()}` : undefined,
        )
      : intent?.kind === 'source-import'
        ? planSourceImport(current.workspace, intent.value)
        : intent?.kind === 'source-save'
          ? planSourceSave(current.workspace, intent.value, `source:${randomUUID()}`)
          : undefined;
  if (!plan) throw Error('来源操作无效');
  const action = {kind: 'edit', operations: plan.operations};
  await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'source-authoring',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: true,
  });
  return {previewId, revision: current.revision, intent, summary: structuredClone(plan.summary)};
}

export async function schemaImpact({current}, input) {
  if (typeof input.typeId !== 'string' || !Array.isArray(input.removed) || input.removed.some((item) => typeof item !== 'string'))
    throw Error('类型影响请求无效');
  const decoded = projectSession(current);
  if (!decoded.schema.getRecordType(input.typeId)) throw Error('该类型已不存在');
  return schemaStyleImpact(decoded.views, decoded.snapshot.records, input.typeId, input.removed);
}

export async function previewSchemaMigration({session, api, clientId, current}, input) {
  const intent = structuredClone(input.intent);
  requireJsonValue(intent, 'schema migration');
  const decoded = projectSession(current);
  if (intent.mode === 'remove') {
    if (Object.keys(intent).some((key) => !['mode', 'target', 'id', 'expectedVersion'].includes(key)))
      throw Error('类型删除请求无效。');
    const {target, id, expectedVersion} = intent;
    const clear = target === 'relation' && current.workspace.mailuoEditorPreferences?.defaultCanvasRelationTypeId === id;
    const action = {
      kind: 'edit',
      operations: [{type: 'schema.type.remove', target, id, expectedVersion, ...(clear ? {clearCanvasDefault: true} : {})}],
    };
    const {typeRemovalPreview: removal} = await prepareVersionedWorkspaceBatch(current.workspace, action.operations, {
      preview: true,
    });
    const previewId = randomUUID();
    if (removal.canCommit)
      registerPreview(session, previewId, {
        kind: 'schema-migration',
        clientId,
        revision: current.revision,
        requestId: input.requestId,
        intent,
        action,
        canCommit: true,
      });
    return {previewId, revision: current.revision, intent, removal};
  }
  if (intent.mode === 'publish') {
    if (
      !['record', 'relation'].includes(intent.target) ||
      !intent.value ||
      typeof intent.value !== 'object' ||
      Array.isArray(intent.value)
    )
      throw Error('类型输入无效');
    const id = intent.value.id ?? `${intent.target}.${randomUUID()}`,
      value = {...intent.value, id};
    if (
      typeof id !== 'string' ||
      !id.trim() ||
      (intent.target === 'record' ? decoded.schema.getRecordType(id) : decoded.schema.getRelationType(id))
    )
      throw Error('类型身份无效或已存在');
    const action = {
      kind: 'edit',
      operations: [{type: intent.target === 'record' ? 'schema.publish' : 'schema.relation.publish', value}],
    };
    await preparePreview(api, current, input.requestId, action);
    const previewId = randomUUID();
    registerPreview(session, previewId, {
      kind: 'schema-migration',
      clientId,
      revision: current.revision,
      requestId: input.requestId,
      intent,
      action,
      canCommit: true,
    });
    return {previewId, revision: current.revision, intent, typeId: id};
  }
  const existing = decoded.schema.getRecordType(intent.next?.id);
  if (!existing || intent.next.version !== existing.version + 1 || !Array.isArray(intent.drop))
    throw Error('类型已变化，请重新选择。');
  const impact = intent.drop.length
    ? schemaStyleImpact(decoded.views, decoded.snapshot.records, existing.id, intent.drop)
    : {impacts: [], uninspectable: []};
  if (impact.uninspectable.length) throw Error('部分视图的样式无法检查');
  const cleanup = intent.drop.length
    ? planSchemaStyleCleanup(decoded.views, decoded.snapshot.records, decoded.schema.listRecordTypes(), existing.id, intent.drop)
    : [];
  const operations = [
    {type: 'schema.migrate', value: {next: intent.next, drop: intent.drop, defaults: intent.defaults}},
    ...cleanup,
  ];
  if (intent.disableReminder) operations.push({type: 'project.preference.schema-drop-reminder', disabled: true});
  const action = {kind: 'edit', operations};
  await preparePreview(api, current, input.requestId, action);
  const previewId = randomUUID();
  registerPreview(session, previewId, {
    kind: 'schema-migration',
    clientId,
    revision: current.revision,
    requestId: input.requestId,
    intent,
    action,
    canCommit: true,
  });
  return {previewId, revision: current.revision, intent, impact};
}
