import {workspaceRecord, workspaceRelation, workspaceSource, workspaceHas} from '../../workspace';
import type {LiveInputReceipt} from '../../live-input-coordinator';
import {fieldText} from '../../EditorFields';
import type {WorkbenchState} from '../useWorkbenchState';
import type {EditOperations} from '../useEditOperations';
import type {RelationEditor} from '../relations/createRelationEditor';
import type {Workspace} from '../../workspace';
import type {RecoveryPlan, RecoveredEdit} from './recovery-contracts';
import type {Recovery} from '../../edit-request';

type Inputs = Pick<
  WorkbenchState,
  'feedback' | 'live' | 'session' | 'selection' | 'creation' | 'records' | 'relations' | 'sources' | 'drafts' | 'transitions'
> &
  Pick<EditOperations, 'draftActions' | 'fields' | 'sourceEditor'> & {relationEditor: RelationEditor};

export function createFieldRecovery({
  feedback: {setNotice},
  live: {liveInputs, invalidRecordValues, invalidRelationValues, invalidSourceValues},
  session: {draftSession, latestWorkspace},
  selection: {selectRecordId},
  creation: {setCanvasCreateConfirmed},
  records: {preserveRecoveredRecordDraft, setRecordDraftTarget, setTypeId, setValues, recordDraftTargetRef},
  relations: {setEditingRelation, setRelationType, editingRelationRef, setRelationValues},
  sources: {setEditingSource, editingSourceRef, setSourceTitle, setSourceUri},
  drafts: {setConfirmedLiterature},
  transitions: {setMode},
  draftActions: {clearEditorDraft},
  fields: {liveRecordGroup, liveRelationGroup, liveSourceGroup},
  sourceEditor: {loadSource},
  relationEditor: {loadRelationDraft},
}: Inputs) {
  function accept(
    {tracked, pending, draftRevision, scope}: RecoveryPlan,
    refreshed: RecoveredEdit,
    literature: Recovery['literature'],
  ) {
    const session = draftSession;
    if (tracked && pending && refreshed.outcome === 'committed') {
      if (pending.draftRevision === draftRevision) {
        const invalid =
          pending.kind === 'record'
            ? invalidRecordValues
            : pending.kind === 'relation'
              ? invalidRelationValues
              : invalidSourceValues;
        for (const id of pending.fieldIds) invalid.delete(JSON.stringify([session, pending.id, id]));
      }
      if (pending.kind === 'record') {
        const record = workspaceRecord(refreshed.workspace, pending.id);
        if (!record) throw Error('已提交节点已变化，请保留输入并检查历史。');
        if (pending.canvasDraft) {
          setCanvasCreateConfirmed(true);
          selectRecordId(record.id);
        } else {
          const loaded = Object.fromEntries(Object.entries(record.fields).map(([key, value]) => [key, fieldText(value)]));
          if (pending.draftRevision !== draftRevision) preserveRecoveredRecordDraft.current = {session, id: record.id};
          setRecordDraftTarget({session, record: structuredClone(record), values: loaded});
          setTypeId(record.typeId);
          selectRecordId(record.id);
        }
      } else if (pending.kind === 'relation') {
        const relation = workspaceRelation(refreshed.workspace, pending.id);
        if (!relation) throw Error('已提交关系已变化，请保留输入并检查历史。');
        setEditingRelation(structuredClone(relation));
        setRelationType(relation.typeId);
      } else if (pending.kind === 'source' && pending.wasNew) {
        const source = workspaceSource(refreshed.workspace, pending.id);
        if (!source) throw Error('已提交来源已变化，请保留输入并检查历史。');
        // A newer creation draft must not start editing the source
        // whose earlier receipt was lost.
        if (pending.draftRevision === draftRevision) {
          const locator = typeof source.url === 'string' ? 'url' : typeof source.uri === 'string' ? 'uri' : 'archive_id';
          setEditingSource({id: pending.id, locator});
          clearEditorDraft();
        }
      }
      if (!pending.canvasDraft && pending.kind !== 'source' && pending.draftRevision === draftRevision) clearEditorDraft();
    }
    if (tracked && pending) {
      if (pending.kind === 'record') liveRecordGroup.current = undefined;
      else if (pending.kind === 'relation') liveRelationGroup.current = undefined;
      else liveSourceGroup.current = undefined;
    }
    if (scope.record) liveRecordGroup.current = undefined;
    if (scope.relation) liveRelationGroup.current = undefined;
    if (
      tracked &&
      pending &&
      literature &&
      literature.session === session &&
      pending.kind === 'record' &&
      literature.recordId === pending.id &&
      refreshed.outcome === 'committed'
    ) {
      const key = JSON.stringify([session, literature.recordId, literature.fieldId]);
      setConfirmedLiterature((previous) => ({...previous, [key]: literature.title}));
    }
  }
  function open(ws: Workspace, input: LiveInputReceipt, discardDraft: boolean) {
    const id = input.target.path[0];
    if (typeof id !== 'string') return;
    if (input.target.kind === 'record') {
      const record = workspaceRecord(ws, id);
      if (!record) {
        setNotice('原对象已不存在，请保留输入并检查项目。');
        return;
      }
      const loaded = Object.fromEntries(Object.entries(record.fields).map(([key, value]) => [key, fieldText(value)]));
      for (const field of ws.editor.schema.getRecordType(record.typeId)?.fields ?? []) {
        const value = invalidRecordValues.get(JSON.stringify([draftSession, id, field.id]));
        if (value !== undefined) loaded[field.id] = value;
      }
      selectRecordId(id);
      setRecordDraftTarget({session: draftSession, record: structuredClone(record), values: loaded});
      setTypeId(record.typeId);
      setValues(loaded);
      liveRecordGroup.current = undefined;
      setMode('record');
    } else if (input.target.kind === 'relation') {
      const relation = workspaceRelation(ws, id);
      if (!relation) {
        setNotice('原关系已不存在，请保留输入并检查项目。');
        return;
      }
      loadRelationDraft(relation);
      setMode('relation');
    } else if (input.target.kind === 'source') {
      if (!workspaceHas(ws, 'sources', id)) {
        setNotice('原来源已不存在，请保留输入并检查项目。');
        return;
      }
      loadSource(id, true, discardDraft);
      setMode('source');
    }
  }
  function discard(input: LiveInputReceipt) {
    const [id, field] = input.target.path;
    if (typeof id !== 'string' || typeof field !== 'string') return;
    const current = latestWorkspace.current,
      remaining = liveInputs.latest<string>(input.target)?.value;
    if (input.target.kind === 'record' && recordDraftTargetRef.current?.record.id === id) {
      const value = workspaceRecord(current, id)?.fields[field];
      setValues((previous) => ({...previous, [field]: remaining ?? fieldText(value)}));
      liveRecordGroup.current = undefined;
    } else if (input.target.kind === 'relation' && editingRelationRef.current?.id === id) {
      const value = workspaceRelation(current, id)?.fields[field];
      setRelationValues((previous) => ({...previous, [field]: remaining ?? fieldText(value)}));
      liveRelationGroup.current = undefined;
    } else if (input.target.kind === 'source' && editingSourceRef.current?.id === id) {
      const source = workspaceSource(current, id);
      if (field === 'title') setSourceTitle(remaining ?? String(source?.title ?? ''));
      else setSourceUri(remaining ?? String(source?.[field] ?? ''));
      liveSourceGroup.current = undefined;
    }
  }
  return {accept, open, discard};
}

export type FieldRecovery = ReturnType<typeof createFieldRecovery>;
