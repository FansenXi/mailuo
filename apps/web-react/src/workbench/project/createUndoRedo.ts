import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';

type Inputs =
  Pick<WorkbenchState, 'layers' | 'session' | 'live' | 'feedback'> &
  Pick<WorkspaceModel, 'history' | 'draftStatus'> &
  Pick<EditOperations, 'viewEntry'>;

export function createUndoRedo({
  layers: {layerWorkspaceMode},
  session: {draftSession, latestWorkspace, currentSession, projectReadOnly, ws},
  live: {liveQueue, livePending, livePendingRef, liveInputs},
  feedback: {setNotice},
  history: {historyOutcome, writingWorkspace, submitEdit, projectService},
  draftStatus: {historyDraftBlocked, pendingProjectDraft},
  viewEntry: {enterEditorView},
}: Inputs) {
  async function updateUndo(direction: 'undo' | 'redo') {
    if (historyOutcome || layerWorkspaceMode === 'preview') return;
    const session = draftSession;
    await liveQueue.current;
    const current = latestWorkspace.current;
    if (!current || session !== currentSession() || projectReadOnly || writingWorkspace.current) return;
    if (historyDraftBlocked) {
      setNotice('请先保存或放弃编辑草稿');
      return;
    }
    try {
      await submitEdit(current, {action: {kind: direction}});
      const updated = latestWorkspace.current;
      if (updated && updated.view.id !== current.view.id) enterEditorView(updated);
    } catch (error) {
      setNotice(`无法${direction === 'undo' ? '撤销' : '重做'}：${error instanceof Error ? error.message : String(error)}`);
    }
  }
  // Only offer history once the rendered workspace has adopted the complete
  // queue. A failed or composing input must not undo a different property.
  const styleHistoryReady = !livePending && !pendingProjectDraft && !historyOutcome;
  async function applyStyleHistory(direction: 'undo' | 'redo') {
    if (!ws || !styleHistoryReady) throw Error('请先处理当前输入。');
    const choice = projectService.choice();
    const stillReady = () =>
      latestWorkspace.current === ws &&
      !livePendingRef.current &&
      !liveInputs.pending(draftSession).length &&
      projectService.choiceCurrent(choice, true);
    await submitEdit(ws, {action: {kind: direction}, canCommit: stillReady});
  }

  return {updateUndo, styleHistoryReady, applyStyleHistory};
}
