import type {AuthoredDisplayConfig} from '../../../../../packages/core-model/src/index.js';
import {AUTHORED_DISPLAY_KEY} from '../../../../../packages/view-engine/src/index.js';
import {prepareEditRecovery} from '../../edit-recovery';
import {useLayoutEffect} from 'react';
import type {LiveInputReceipt} from '../../live-input-coordinator';
import {recoverViewInput} from '../../live-view-input';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {ViewNavigation} from '../navigation/createViewNavigation';
import type {FieldRecovery} from './createFieldRecovery';
import type {BatchRecovery} from '../search/createBatchRecovery';
import type {PositionRecovery} from '../canvas/createPositionRecovery';
import type {ContextRecovery} from '../context/createContextRecovery';
import type {LayerRecovery} from '../layers/createLayerRecovery';

type Inputs = Pick<WorkbenchState, 'feedback' | 'live' | 'session' | 'selection' | 'drafts'> &
  Pick<WorkspaceModel, 'history' | 'tools'> &
  Pick<EditOperations, 'modeSwitch'> & {
    viewNavigation: ViewNavigation;
    fieldRecovery: FieldRecovery;
    batchRecovery: BatchRecovery;
    positionRecovery: PositionRecovery;
    contextRecovery: ContextRecovery;
    layerRecovery: LayerRecovery;
  };

export function useRecoveryActions({
  feedback: {setNotice},
  live: {livePendingRef, liveInputs, refreshLiveInputs, inputResume, trackResume},
  session: {draftSession, latestWorkspace, currentSession, setExternalRevision, setServiceUnavailable, revisionClock, ws},
  selection: {canvasSelectionRef},
  drafts: {editorDraftDirtyRef, requestDraftAction},
  history: {recovery, currentDraft, recoveryOtherDraftRef, projectService, publish, resetOutcome},
  tools: {recoverCanvasLink},
  modeSwitch: {discardEditorDraft},
  viewNavigation: {changeWorkspaceView},
  fieldRecovery,
  batchRecovery,
  positionRecovery,
  contextRecovery,
  layerRecovery,
}: Inputs) {
  async function recoverHistoryOutcome(fail: (message: string) => void = setNotice) {
    if (livePendingRef.current) {
      fail('请等待当前输入处理完成。');
      return;
    }
    const session = draftSession,
      current = latestWorkspace.current;
    if (!current) return;
    try {
      const outcome = recovery.current;
      const plan = prepareEditRecovery(current, session, outcome, liveInputs, positionRecovery.blocked(), () => ({
        session: currentSession(),
        workspace: latestWorkspace.current,
        editor: currentDraft(),
        selection: canvasSelectionRef.current,
        ...batchRecovery.current(),
        contextKey: contextRecovery.currentKey(),
        other: recoveryOtherDraftRef.current,
      }));
      const {scope, pending, tracked, canAdopt, original} = plan;
      const refreshed = await projectService.recoverEditOutcome(canAdopt, {protectRevision: scope.protectRevision});
      if (!canAdopt()) throw Error('项目或输入已变化，请重新操作。');
      if (pending?.groupId)
        liveInputs.recoverHistory(pending.groupId, refreshed.outcome === 'committed' && refreshed.focusContinues);
      if (pending?.input && refreshed.outcome === 'committed') liveInputs.settle(pending.input, 'applied');

      fieldRecovery.accept(plan, refreshed, outcome.literature);
      positionRecovery.accept(outcome.position, outcome.singlePosition, plan.relatedPositions, refreshed);
      contextRecovery.accept(outcome.context, refreshed);
      for (const draft of [outcome.view, outcome.style, outcome.pin]) {
        if (draft) recoverViewInput(liveInputs, draft, refreshed);
      }
      batchRecovery.accept(outcome.batch, refreshed);
      publish(refreshed);
      setExternalRevision(false);
      setServiceUnavailable(false);
      resetOutcome();
      recoverCanvasLink(tracked && refreshed.outcome !== 'committed');
      setNotice(
        (refreshed.outcome === 'committed' ? '已确认操作提交' : '已确认操作未提交') +
          (refreshed.previewExpired
            ? '；原预览已失效，请重新预览。'
            : liveInputs.pending(session).length
              ? '；正在按顺序处理保留的输入。'
              : '，可以继续操作。'),
      );
      refreshLiveInputs();
      inputResume.current = {session, workspace: refreshed.workspace, original, outcome: refreshed.outcome};
      return {
        outcome: refreshed.outcome,
        revision: revisionClock.current,
        superseded: refreshed.superseded,
        graphEmpty:
          refreshed.workspace.editor.snapshot.records.size === 0 && refreshed.workspace.editor.snapshot.relations.size === 0,
        config: refreshed.workspace.view[AUTHORED_DISPLAY_KEY] as AuthoredDisplayConfig | undefined,
      };
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
    }
  }
  useLayoutEffect(() => {
    const resume = inputResume.current;
    if (!resume || ws !== resume.workspace) return;
    if (resume.session !== currentSession()) return;
    inputResume.current = undefined;
    liveInputs.resume(resume.session, resume.original, resume.outcome);
    trackResume();
  }, [ws]);
  function showPendingEntity(input: LiveInputReceipt, discardDraft = false) {
    if (input.target.session !== draftSession || !ws) return;

    if (
      !discardDraft &&
      (editorDraftDirtyRef.current ||
        contextRecovery.hasUntrackedDraft() ||
        positionRecovery.hasUntrackedDraft() ||
        layerRecovery.hasUntrackedDraft)
    ) {
      requestDraftAction({kind: 'other', session: draftSession}, true, 'target', () => {
        discardEditorDraft();
        layerRecovery.close();
        showPendingEntity(input, true);
      });
      return;
    }

    const {kind, path} = input.target;
    // Only view-local inputs carry a view id at the head of their path.
    if (kind === 'record' || kind === 'relation' || kind === 'source') return fieldRecovery.open(ws, input, discardDraft);
    if (kind === 'context') return contextRecovery.open(ws, input);
    if (kind === 'canvas') return;
    const viewId = path[0];
    if (typeof viewId !== 'string') return;
    if (viewId !== ws.view.id) {
      changeWorkspaceView(viewId);
      setNotice('已请求切换到原视图，请再次选择待处理输入。');
      return;
    }
    switch (kind) {
      case 'position':
      case 'batch-position':
        return positionRecovery.open(ws, input);
      case 'batch-field':
        return batchRecovery.open(ws, input);
      case 'context-pin':
        return contextRecovery.open(ws, input);
      case 'style':
      case 'layer':
        return layerRecovery.open(ws, input);
      default:
        kind satisfies never;
    }
  }
  function discardPendingEntity(input: LiveInputReceipt) {
    if (
      input.target.session !== draftSession ||
      livePendingRef.current > 0 ||
      liveInputs.uncertain(draftSession)?.sequence === input.sequence
    )
      return;
    if (input.target.kind === 'context' || input.target.kind === 'canvas') return;
    liveInputs.discardReceipt(input);
    trackResume();

    switch (input.target.kind) {
      case 'batch-position':
        positionRecovery.discardBatch(input);
        break;
      case 'batch-field':
        batchRecovery.discard(input);
        break;
      case 'record':
      case 'relation':
      case 'source':
        fieldRecovery.discard(input);
        break;
      case 'position':
      case 'layer':
      case 'style':
      case 'context-pin':
        break;
      default:
        input.target.kind satisfies never;
    }
    refreshLiveInputs();
  }

  return {recoverHistoryOutcome, showPendingEntity, discardPendingEntity};
}

export type RecoveryActions = ReturnType<typeof useRecoveryActions>;
