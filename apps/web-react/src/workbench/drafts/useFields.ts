import {useFieldEdits} from '../../useFieldEdits';
import {useEffect} from 'react';
import {workspaceRecord} from '../../workspace';
import {fieldText} from '../../EditorFields';
import {ProjectEditOutcomeError} from '../../project-service';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {PublishInput} from './createPublishInput';
import type {DraftActions} from './createDraftActions';

type Inputs =
  Pick<WorkbenchState,
    'live' | 'session' | 'catalog' | 'feedback' | 'drafts' | 'records' | 'relations' | 'sources' |
    'transitions' | 'selection'
  > &
  Pick<WorkspaceModel, 'history' | 'catalogLabels'> &
  {publishInput: PublishInput; draftActions: DraftActions};

export function useFields({
  live: {
    edits, invalidSourceValues, invalidRecordValues, livePending, invalidRelationValues, liveQueue,
    trackPublication
  },
  session: {draftSession, currentSession, latestWorkspace, projectWriteContext},
  catalog: {editorData, snapshot},
  feedback: {setNotice},
  drafts: {
    touchEditorDraft, markEditorDraft, editorDraftDirtyBaseRef, editorDraftRevision, editorDraftDirty,
    changeLiteratureDraft
  },
  records: {
    recordDraftTarget, setValues, focusDraftCache, focusDraftKey, setRecordDraftTarget, setTypeId,
    recordDraftTargetRef, values, preserveRecoveredRecordDraft
  },
  relations: {editingRelation, setRelationValues, setEditingRelation, setRelRoles},
  sources: {editingSource, setSourceTitle, setSourceUri},
  transitions: {mode},
  selection: {selected, selectedRecordRef},
  history: {projectService, submitEdit, recovery},
  catalogLabels: {selectedRecord, types, relationTypes},
  publishInput: {publishFieldInput},
  draftActions: {clearEditorDraft},
}: Inputs) {
  const {
    liveRecordGroup,
    liveRelationGroup,
    liveSourceGroup,
    beginRecordField,
    beginRelationField,
    beginSourceField,
    queueRecordField,
    queueRelationField,
    queueSourceField,
  } = useFieldEdits({
    edits,
    session: draftSession,
    currentSession,
    latest: () => latestWorkspace.current,
    read: editorData,
    service: projectService,
    submit: submitEdit,
    publish: publishFieldInput,
    notice: (message) => setNotice(message),
    touch: touchEditorDraft,
    ids: {record: recordDraftTarget?.record.id, relation: editingRelation?.id, source: editingSource?.id},
    update: (target, raw) => {
      if (target.kind === 'source') {
        if (target.field === 'title') setSourceTitle(raw);
        else setSourceUri(raw);
      } else {
        const set = target.kind === 'record' ? setValues : setRelationValues;
        set((previous) => ({...previous, [target.field.id]: raw}));
      }
    },
  });

  useEffect(() => {
    if (!editingSource || liveSourceGroup.current) return;
    const source = snapshot?.sources.get(editingSource.id);
    if (!source) return;
    const titleKey = JSON.stringify([draftSession, editingSource.id, 'title']),
      locatorKey = JSON.stringify([draftSession, editingSource.id, editingSource.locator]);
    setSourceTitle(invalidSourceValues.get(titleKey) ?? String(source.title ?? ''));
    setSourceUri(invalidSourceValues.get(locatorKey) ?? String(source[editingSource.locator] ?? ''));
  }, [snapshot, editingSource, draftSession]);
  useEffect(() => {
    if (mode !== 'record' || !selectedRecord) return;
    if (recordDraftTarget?.session === draftSession && recordDraftTarget.record.id === selectedRecord.id) return;
    const cached = focusDraftCache.current.get(focusDraftKey(draftSession, selectedRecord.id));
    if (cached && cached.session === draftSession) {
      liveRecordGroup.current = undefined;
      setRecordDraftTarget({session: draftSession, record: cached.record, values: cached.values});
      setTypeId(cached.record.typeId);
      setValues(cached.values);
      if (cached.dirtyBase) markEditorDraft();
      else clearEditorDraft();
      return;
    }
    const record = structuredClone(selectedRecord),
      loaded = Object.fromEntries(Object.entries(record.fields).map(([key, value]) => [key, fieldText(value)]));
    for (const field of types.find((type) => type.id === record.typeId)?.fields ?? []) {
      const pending = invalidRecordValues.get(JSON.stringify([draftSession, record.id, field.id]));
      if (pending !== undefined) loaded[field.id] = pending;
    }
    liveRecordGroup.current = undefined;
    setRecordDraftTarget({session: draftSession, record, values: loaded});
    setTypeId(record.typeId);
    setValues(loaded);
    clearEditorDraft();
  }, [mode, selected, draftSession]);
  useEffect(() => {
    const target = recordDraftTargetRef.current;
    if (mode !== 'record' || !target || target.session !== draftSession || !editorDraftDirtyBaseRef.current) return;
    focusDraftCache.current.set(focusDraftKey(draftSession, target.record.id), {
      session: draftSession,
      record: target.record,
      values,
      dirtyBase: true,
    });
  }, [values, recordDraftTarget, draftSession, editorDraftRevision, mode]);
  useEffect(() => {
    if (
      mode !== 'record' ||
      !selectedRecord ||
      !recordDraftTarget ||
      recordDraftTarget.session !== draftSession ||
      recordDraftTarget.record.id !== selectedRecord.id ||
      liveRecordGroup.current ||
      livePending
    )
      return;
    if (preserveRecoveredRecordDraft.current?.session === draftSession && preserveRecoveredRecordDraft.current.id === selectedRecord.id) {
      preserveRecoveredRecordDraft.current = undefined;
      return;
    }
    const loaded = Object.fromEntries(Object.entries(selectedRecord.fields).map(([key, value]) => [key, fieldText(value)]));
    for (const field of types.find((type) => type.id === selectedRecord.typeId)?.fields ?? []) {
      const pending = invalidRecordValues.get(JSON.stringify([draftSession, selectedRecord.id, field.id]));
      if (pending !== undefined) loaded[field.id] = pending;
    }
    setRecordDraftTarget({session: draftSession, record: structuredClone(selectedRecord), values: loaded});
    setTypeId(selectedRecord.typeId);
    setValues(loaded);
  }, [mode, selectedRecord, recordDraftTarget?.record.id, draftSession, livePending]);
  useEffect(() => {
    if (mode !== 'relation' || !editingRelation || liveRelationGroup.current || livePending || editorDraftDirty) return;
    const relation = snapshot?.relations.get(editingRelation.id);
    if (!relation) return;
    const loaded = Object.fromEntries(Object.entries(relation.fields).map(([key, value]) => [key, fieldText(value)]));
    for (const field of relationTypes.find((type) => type.id === relation.typeId)?.fields ?? []) {
      const pending = invalidRelationValues.get(JSON.stringify([draftSession, relation.id, field.id]));
      if (pending !== undefined) loaded[field.id] = pending;
    }
    setEditingRelation(structuredClone(relation));
    setRelationValues(loaded);
    setRelRoles(structuredClone(relation.roles));
  }, [mode, editingRelation?.id, snapshot, livePending, editorDraftDirty, draftSession]);
  async function editFieldLiterature(
    recordId: string,
    fieldId: string,
    action: {kind: 'add' | 'remove'; sourceId: string} | {kind: 'create'; title: string},
  ) {
    const session = draftSession;
    let createdSourceId: string | undefined;
    const pending = liveQueue.current.then(async () => {
      const current = latestWorkspace.current;
      if (!current || session !== currentSession() || selectedRecordRef.current !== recordId)
        throw Error('项目或选中对象已变化，请重新操作');
      if (projectWriteContext.current.readOnly) throw Error('当前项目不可编辑');
      const record = workspaceRecord(current, recordId);
      if (!record) throw Error('资料已变化，请重新操作');
      const plan = await projectService.previewSourceAuthoring({kind: 'field-literature', value: {recordId, fieldId, action}});
      if (action.kind === 'create') createdSourceId = plan.summary.sourceId;
      liveRecordGroup.current = undefined;
      await submitEdit(current, {
        commit: () => projectService.commitSourceAuthoring(plan),
        origin: {kind: 'record', id: recordId, typeId: record.typeId, fieldIds: [fieldId]},
      });
      if (action.kind === 'create') changeLiteratureDraft(JSON.stringify([session, recordId, fieldId]), '');
    });
    trackPublication(pending);
    try {
      await pending;
    } catch (error) {
      if (
        error instanceof ProjectEditOutcomeError &&
        error.originating &&
        action.kind === 'create' &&
        createdSourceId &&
        (!recovery.current.literature || recovery.current.literature.session !== session) &&
        session === currentSession()
      )
        recovery.current.literature = {session, recordId, fieldId, sourceId: createdSourceId, title: action.title.trim()};
      throw error;
    }
  }

  return {
    liveRecordGroup, liveRelationGroup, liveSourceGroup, beginRecordField, beginRelationField,
    beginSourceField, queueRecordField, queueRelationField, queueSourceField, editFieldLiterature
  };
}

export type Fields = ReturnType<typeof useFields>;
