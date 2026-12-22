import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceHas} from '../../workspace';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {SelectionProgress} from './selection-types';

type Inputs = Pick<WorkbenchState, 'searchForm' | 'transitions' | 'live' | 'session' | 'selection' | 'drafts' | 'positions'> &
  Pick<WorkspaceModel, 'positionScope'> &
  Pick<EditOperations, 'positionInput'>;

export function createSelectionGuard({
  searchForm: {currentSearch},
  transitions: {transitionIntent, modeRef, mode},
  live: {livePending, liveQueue},
  session: {draftSession, ws, latestWorkspace, currentSession},
  selection: {selectedRecordRef, canvasSelectionRef, selected},
  drafts: {literatureDraftsRef, draftClock, requestDraftAction, clearLiteratureDrafts},
  positions: {positionHistoryDraft, setPositionHistoryDraft},
  positionScope: {positionOwner},
  positionInput: {hasActiveCoordinateInput},
}: Inputs) {
  // Only capture the selection if the transition needs to wait for input or confirmation.
  function defer(id: string | null, progress: SelectionProgress, retry: (next: SelectionProgress) => void, query?: string) {
    const intent = progress.afterLive ? transitionIntent.current : ++transitionIntent.current;
    const wait = !progress.afterLive && livePending;
    const literature =
      !wait &&
      !progress.discardLiterature &&
      id !== selected &&
      mode === 'record' &&
      Object.values(literatureDraftsRef.current).some((value) => !!value.trim());
    const position =
      !wait && !literature && !progress.discardPosition && id !== selected && positionHistoryDraft && !hasActiveCoordinateInput();
    if (!wait && !literature && !position) return false;

    const session = draftSession,
      viewId = ws?.view.id,
      sourceMode = modeRef.current;
    const selection = structuredClone(canvasSelectionRef.current),
      active = selectedRecordRef.current;
    const revision = draftClock.current;
    function resume() {
      const current = latestWorkspace.current;
      if (
        intent !== transitionIntent.current ||
        session !== currentSession() ||
        viewId !== current?.view.id ||
        (query !== undefined && query !== currentSearch.current) ||
        active !== selectedRecordRef.current ||
        !sameValue(selection, canvasSelectionRef.current) ||
        (wait ? sourceMode !== modeRef.current : revision !== draftClock.current) ||
        (id !== null && !workspaceHas(current, 'records', id))
      )
        return;
      if (literature) clearLiteratureDrafts();
      if (position) setPositionHistoryDraft(false);
      retry({
        ...progress,
        afterLive: true,
        ...(literature && {discardLiterature: true}),
        ...(position && {discardPosition: true}),
      });
    }
    if (wait) {
      // Allow React to publish the workspace selected by the completed live edit.
      void liveQueue.current.then(() => setTimeout(resume, 0));
    } else {
      requestDraftAction(literature ? {kind: 'record', session, recordId: selected} : positionOwner, true, 'target', resume);
    }
    return true;
  }
  return {defer};
}

export type SelectionGuard = ReturnType<typeof createSelectionGuard>;
