import {parseLiveField, ownField} from '../../useFieldEdits';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceRecord} from '../../workspace';
import type {FieldIntent} from '../../project-service';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs = Pick<WorkbenchState, 'session' | 'layers' | 'clipboard' | 'selection' | 'feedback' | 'catalog'> &
  Pick<WorkspaceModel, 'views' | 'history'>;

export function createCanvasRename({
  session: {ws, draftSession, latestWorkspace, projectWriteContext, currentSession},
  layers: {layerActivity},
  clipboard: {branchActivity},
  selection: {canvasRename, canvasSelectionRef, setCanvasRename},
  feedback: {setNotice},
  catalog: {editorData},
  views: {appearances},
  history: {writingWorkspace, submitEdit, projectService},
}: Inputs) {
  function openCanvasRename() {
    if (
      !ws ||
      branchActivity.pending() ||
      layerActivity.pending() ||
      writingWorkspace.current ||
      canvasSelectionRef.current.length !== 1
    )
      return;
    const selection = structuredClone(canvasSelectionRef.current),
      record = workspaceRecord(ws, selection[0]!.recordId);
    if (!record) return;
    const fieldId = ws.presentation.fieldRoles.label,
      field = ws.editor.schema.getRecordType(record.typeId)?.fields.find((item) => item.id === fieldId);
    if (!field || !['string', 'text'].includes(field.dataType) || field.validation?.choices) {
      setNotice('当前节点的名称字段不能直接重命名，请在资料中编辑。');
      return;
    }
    const original = ownField(record.fields, fieldId);
    if (original !== undefined && typeof original !== 'string') {
      setNotice('当前节点的名称格式无法直接编辑，请在资料中检查。');
      return;
    }
    const occurrences = appearances.get(record.id) ?? 0;
    setCanvasRename({
      session: draftSession,
      viewId: ws.view.id,
      selection,
      recordId: record.id,
      occurrences,
      typeId: record.typeId,
      field: structuredClone(field),
      original,
      initial: original ?? '',
    });
  }
  async function commitCanvasRename(name: string) {
    const draft = canvasRename,
      current = latestWorkspace.current;
    if (!draft || !current || projectWriteContext.current.readOnly) throw Error('项目已变化，请重新选择节点。');
    const valid = () => {
      const latest = latestWorkspace.current,
        record = workspaceRecord(latest, draft.recordId);
      const field =
        record && latest?.editor.schema.getRecordType(record.typeId)?.fields.find((item) => item.id === draft.field.id);
      return (
        latest === current &&
        latest.view.id === draft.viewId &&
        draft.session === currentSession() &&
        sameValue(canvasSelectionRef.current, draft.selection) &&
        record?.typeId === draft.typeId &&
        sameValue(field, draft.field) &&
        sameValue(ownField(record.fields, draft.field.id), draft.original)
      );
    };
    if (!valid()) throw Error('项目、选择或名称已变化，请重新选择节点。');
    if (!name.trim()) throw Error('请填写节点名称。');
    const value = parseLiveField(draft.field, name),
      record = workspaceRecord(current, draft.recordId)!;
    const fields = {...record.fields, [draft.field.id]: value};
    if (
      editorData(current)
        .schema.validateRecord({...record, fields})
        .errors.some((error) => error.startsWith(`${draft.field.id}:`))
    )
      throw Error('名称不符合字段约束。');
    if (sameValue(value, draft.original)) return;
    const intent: FieldIntent = {
      groupId: crypto.randomUUID(),
      edits: [
        {
          kind: 'record',
          id: draft.recordId,
          typeId: draft.typeId,
          field: draft.field.id,
          definition: draft.field,
          op: 'set',
          value,
        },
      ],
    };
    await submitEdit(current, {
      commit: () => projectService.publishFieldInput(intent, valid),
      groupId: intent.groupId,
      canCommit: valid,
    });
    setNotice('已重命名节点，可撤销。');
  }
  return {openCanvasRename, commitCanvasRename};
}

export type CanvasRename = ReturnType<typeof createCanvasRename>;
