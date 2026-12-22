import type {CanvasCreateDraft} from '../../CanvasCreationSession';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState, 'drafts' | 'creation' | 'records'> &
  Pick<WorkspaceModel, 'history'>;

export function createDraftActions({
  drafts: {touchEditorDraft, editorDraftDirtyBaseRef, syncEditorDraftDirty, setEditorDraftDirty},
  creation: {canvasCreateDraftRef, setCanvasCreateConfirmed, setCanvasCreateDraftValue},
  records: {recordDraftTarget, setValues},
  history: {historyOutcome, recovery},
}: Inputs) {
  function clearEditorDraft() {
    touchEditorDraft();
    editorDraftDirtyBaseRef.current = false;
    syncEditorDraftDirty();
    setEditorDraftDirty(false);
    if (!historyOutcome) recovery.current.draft = undefined;
  }
  function setCanvasCreateDraft(value: CanvasCreateDraft | undefined) {
    if (!value) {
      if (recovery.current.draft?.canvasDraft === canvasCreateDraftRef.current) recovery.current.draft = undefined;
      setCanvasCreateConfirmed(false);
    }
    if (canvasCreateDraftRef.current !== value) {
      canvasCreateDraftRef.current = value;
      touchEditorDraft();
    }
    setCanvasCreateDraftValue(value);
  }
  function changeRecordValues(next: Record<string, string>) {
    const baseline = recordDraftTarget?.values ?? {};
    const changed = [...new Set([...Object.keys(baseline), ...Object.keys(next)])].some(
      (key) => (baseline[key] ?? '') !== (next[key] ?? ''),
    );
    setValues(next);
    touchEditorDraft();
    editorDraftDirtyBaseRef.current = changed;
    syncEditorDraftDirty();
    setEditorDraftDirty(changed);
  }

  return {clearEditorDraft, setCanvasCreateDraft, changeRecordValues};
}

export type DraftActions = ReturnType<typeof createDraftActions>;
