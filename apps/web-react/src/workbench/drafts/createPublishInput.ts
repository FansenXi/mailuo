import type {SearchBatchGroup} from '../../edit-request';
import type {Workspace} from '../../workspace';
import type {LiveInputReceipt} from '../../live-input-coordinator';
import type {FieldIntent} from '../../project-service';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState, 'session' | 'live'> &
  Pick<WorkspaceModel, 'history'>;

export function createPublishInput({
  session: {latestWorkspace, currentSession},
  live: {liveInputs},
  history: {submitEdit, projectService},
}: Inputs) {
  function publishingInput(current: Workspace, input?: LiveInputReceipt) {
    if (!input) return undefined;
    return () => latestWorkspace.current === current && liveInputs.isPublishing(input) && input.target.session === currentSession();
  }
  function publishFieldInput(current: Workspace, input: LiveInputReceipt | undefined, intent: FieldIntent, batch?: SearchBatchGroup) {
    const owner = publishingInput(current, input);
    return submitEdit(current, {
      commit: () => projectService.publishFieldInput(intent, owner),
      groupId: intent.groupId,
      canCommit: owner,
      batch,
      input,
    });
  }

  return {publishingInput, publishFieldInput};
}

export type PublishInput = ReturnType<typeof createPublishInput>;
