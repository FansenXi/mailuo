import {ProjectEditOutcomeError} from '../../project-service';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {OpenProject} from './useOpenProject';

type Inputs =
  Pick<WorkbenchState, 'drafts' | 'session' | 'selection'> &
  Pick<WorkspaceModel, 'history' | 'draftStatus' | 'authoredScene'> &
  {openProject: OpenProject};

export function bindProjectService({
  drafts: {draftClock},
  session: {workspaceCacheKey, projectSessionId, projectReadOnly, currentSession},
  selection: {canvasSelectionRef},
  history: {serviceHost, setHistoryOutcome},
  draftStatus: {pendingProjectDraft},
  authoredScene: {versionedCanvas},
  openProject: {adoptRemoteProject},
}: Inputs) {
  serviceHost.current = {
    draftRevision: draftClock.current,
    cacheKey: workspaceCacheKey,
    sessionId: projectSessionId,
    pendingDraft: pendingProjectDraft,
    readOnly: projectReadOnly,
    editArrangement: versionedCanvas.editArrangement,
    selectionKey: () => JSON.stringify(canvasSelectionRef.current),
    adoptRemote: (client, snapshot, name, expected) => adoptRemoteProject(client, snapshot, name, 'open-file', expected),
    outcome: (outcome) => setHistoryOutcome({session: currentSession(), message: new ProjectEditOutcomeError(outcome).message}),
  };
}
