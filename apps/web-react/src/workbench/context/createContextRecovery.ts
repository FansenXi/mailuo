import {workspaceHas} from '../../workspace';
import type {LiveInputReceipt} from '../../live-input-coordinator';
import type {WorkbenchState} from '../useWorkbenchState';
import type {EditOperations} from '../useEditOperations';
import type {Workspace} from '../../workspace';
import type {RecoveredEdit} from '../drafts/recovery-contracts';
import type {Recovery} from '../../edit-request';

type Inputs = Pick<WorkbenchState, 'feedback' | 'live' | 'session' | 'research' | 'transitions'> &
  Pick<EditOperations, 'contextInput'>;

export function createContextRecovery({
  feedback: {setNotice},
  live: {liveInputs},
  session: {draftSession},
  research: {
    contextRestoreTarget,
    liveContextGroups,
    resumedContext,
    contextDraftTarget,
    contextId,
    contextHistoryDraft,
    contextDraftDirtyRef,
    setContextId,
    setRequestedPin,
  },
  transitions: {setMode},
  contextInput: {contextChangedPaths},
}: Inputs) {
  function accept(contextDraft: Recovery['context'], refreshed: RecoveredEdit) {
    const session = draftSession;
    if (contextDraft) {
      liveContextGroups.current.clear();
      resumedContext.current = undefined;
      if (refreshed.outcome === 'committed' && contextDraft.input) liveInputs.settle(contextDraft.input, 'applied');
      if (refreshed.outcome === 'committed' && refreshed.focusContinues) {
        const latest = refreshed.workspace.contexts?.find((item) => item.context.id === contextDraft.id),
          base = contextDraft.group.base;
        if (!latest || !base) throw Error('专题目标无法核对，请保留输入。');
        contextDraft.group.committed = true;
        if (contextDraft.input)
          liveInputs.bindFocus(contextDraft.input.groupId, liveContextGroups.current, contextDraft.groupId, contextDraft.group);
        else liveContextGroups.current.set(contextDraft.groupId, contextDraft.group);
        if (!contextDraft.input)
          resumedContext.current = {
            session,
            id: contextDraft.id,
            groupId: contextDraft.groupId,
            latest: structuredClone(latest),
            paths: contextChangedPaths(base, latest),
          };
      }
    }
  }
  function hasUntrackedDraft() {
    const currentContextHasInput = liveInputs
      .pending(draftSession)
      .some(
        (item) =>
          (item.target.kind === 'context' && item.target.path[0] === (contextDraftTarget ?? contextId)) ||
          (item.target.kind === 'context-pin' && item.target.path[1] === (contextDraftTarget ?? contextId)),
      );
    return (contextHistoryDraft || contextDraftDirtyRef.current) && !currentContextHasInput;
  }
  function open(ws: Workspace, input: LiveInputReceipt) {
    if (input.target.kind === 'context') {
      const id = input.target.path[0];
      if (typeof id === 'string' && ws.contexts?.some((item) => item.context.id === id)) {
        setContextId(id);
        setMode('context');
      } else setNotice('原专题已不存在，请保留输入并检查项目。');
      return;
    }
    if (input.target.kind === 'context-pin') {
      const [viewId, id, recordId, axis] = input.target.path;
      if (typeof viewId !== 'string' || typeof id !== 'string' || typeof recordId !== 'string' || (axis !== 'x' && axis !== 'y'))
        return;
      if (!ws.contexts?.some((item) => item.context.id === id) || !workspaceHas(ws, 'records', recordId)) {
        setNotice('原专题或成员已不存在，请保留输入并检查项目。');
        return;
      }
      setContextId(id);
      setRequestedPin({contextId: id, recordId, axis, nonce: crypto.randomUUID()});
      setMode('context');
      return;
    }
  }
  return {accept, hasUntrackedDraft, open, currentKey: () => contextRestoreTarget.current};
}

export type ContextRecovery = ReturnType<typeof createContextRecovery>;
