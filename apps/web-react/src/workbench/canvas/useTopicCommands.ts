import type {AuthoredDisplayConfig} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {readExchange} from '../../workspace';
import {resolveRecordLabel} from '../../presentation';
import {AUTHORED_DISPLAY_KEY} from '../../../../../packages/view-engine/src/index.js';
import {nodeDisplayRenderId} from '../../preview-reading';
import {useTopicTools} from '../../TopicTools';
import type {TopicDraftSnapshot} from '../../topic-draft-queue';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {RecoveryActions} from '../drafts/useRecoveryActions';
import type {CanvasAccess} from './createCanvasAccess';

type Inputs = Pick<
  WorkbenchState,
  'transitions' | 'drafts' | 'live' | 'session' | 'viewport' | 'clipboard' | 'selection' | 'catalog' | 'feedback' | 'layers'
> &
  Pick<WorkspaceModel, 'history' | 'catalogLabels' | 'views' | 'readingPlan' | 'draftStatus'> &
  Pick<EditOperations, 'modeSwitch' | 'recordSelection' | 'inspectLine'> & {
    recoveryActions: RecoveryActions;
    canvasAccess: Pick<CanvasAccess, 'canStart' | 'canvasFocusReady' | 'showTopicActions'>;
  };

export function useTopicCommands({
  transitions: {mode},
  drafts: {editorDraftDirty},
  live: {liveInputs, livePending, hasBatchPositionDraft},
  session: {draftSession, projectSessionId, ws, revision, latestWorkspace, revisionClock, currentSession},
  viewport: {topicCanvas},
  clipboard: {branchActivity, cutMark, setCutMark},
  selection: {canvasSelection, canvasSelectionRef, canvasRename},
  catalog: {snapshot, directory},
  feedback: {setNotice},
  layers: {layerActivity},
  history: {historyOutcome, projectService, writingWorkspace, submitEdit},
  catalogLabels: {empty, referenceRecordNames, canvasRoleName},
  views: {authoringLayer, viewScopeId, authoredConfig},
  readingPlan: {wholeEditingLayerId},
  draftStatus: {historyDraftBlocked},
  modeSwitch: {changeMode},
  recordSelection: {selectAuthoredDisplay},
  inspectLine: {relationName},
  recoveryActions: {recoverHistoryOutcome},
  canvasAccess,
}: Inputs) {
  // Canvas focus is explicit. A clean record form can release its mode for a
  // topic shortcut, while live inputs and uncommitted drafts keep ownership.
  const topicMode =
    mode === 'explore' || (mode === 'record' && !editorDraftDirty && !historyOutcome && !liveInputs.pending(draftSession).length);
  const leaveRecordForTopic = mode === 'record' ? (run: () => void) => changeMode('explore', false, run) : undefined;
  const topicTools = useTopicTools({
    canFocusCanvas: () => {
      const canvas = topicCanvas.current?.querySelector('canvas');
      return !!canvas && !canvas.closest('[inert]') && canvas.getClientRects().length > 0;
    },
    canvasFocusReady: canvasAccess.canvasFocusReady,
    onLocate: (node) => selectAuthoredDisplay(node, 'explore'),
    activity: branchActivity,
    session: projectSessionId,
    projectId: projectService.historyState()?.workspaceId,
    empty,
    layerId: authoringLayer?.id,
    activeRevealId: wholeEditingLayerId,
    scope: viewScopeId,
    viewId: ws?.view.id,
    workspace: readExchange(ws?.exchangeState) as unknown as Record<string, unknown> | undefined,
    config: authoredConfig,
    directory,
    revision,
    selection: canvasSelection,
    enabled: canvasAccess.canStart && (!!authoredConfig || empty) && topicMode && !historyDraftBlocked && !hasBatchPositionDraft,
    recordMatchName: (id) => {
      const record = snapshot?.records.get(id);
      if (!record || !ws) return '';
      const name = resolveRecordLabel(record, ws.presentation);
      return name === id ? (typeof record.fields.title === 'string' ? record.fields.title : '') : name;
    },
    focusCanvas: focusTopicCanvas,
    recordName: (id) => referenceRecordNames.get(id) ?? '未命名记录',
    relationName,
    roleName: canvasRoleName,
    onNotice: setNotice,
    cutSourceId:
      cutMark?.session === draftSession &&
      cutMark.revision === revision &&
      cutMark.viewId === ws?.view.id &&
      cutMark.nodes.length === 1
        ? cutMark.nodes[0].id
        : undefined,
    clearCut: () => {
      if (cutMark) {
        projectService.cancelCut();
        setCutMark(undefined);
      }
    },
    recovery:
      historyOutcome?.session === draftSession
        ? {busy: livePending, message: historyOutcome.message, run: recoverHistoryOutcome}
        : undefined,
    onCommit: async (op) => {
      if (!ws || layerActivity.pending() || writingWorkspace.current) throw Error('请等待当前编辑完成。');
      const current = () =>
        latestWorkspace.current === ws &&
        revisionClock.current === revision &&
        draftSession === currentSession() &&
        sameValue(canvasSelectionRef.current, canvasSelection);
      await submitEdit(ws, {action: {kind: 'edit', operations: [op]}, canCommit: current});
      return revisionClock.current;
    },
    onCommitted: (op, displayId) => {
      const next = latestWorkspace.current;
      if (next && next.view.id === op.viewId && draftSession === currentSession()) {
        const display = next.view[AUTHORED_DISPLAY_KEY] as AuthoredDisplayConfig | undefined;
        const node = display?.nodeDisplays.find((n) => n.id === displayId);
        if (node && sameValue(canvasSelectionRef.current, canvasSelection)) {
          const group =
            op.type === 'topic.outline' && op.parentId
              ? new Set([
                  nodeDisplayRenderId(op.viewId, op.parentId),
                  ...op.items.map((item) => nodeDisplayRenderId(op.viewId, item.nodeId)),
                ])
              : undefined;
          selectAuthoredDisplay(node, op.type !== 'topic.edit' || op.action !== 'collapse' ? 'explore' : undefined, group);
          if (op.type === 'branch.transfer') setNotice('已粘贴跨项目副本', 'confirmation');
          else if (op.type === 'branch.copy')
            setNotice(op.mode === 'duplicate' ? '已粘贴独立副本' : '已粘贴引用，内容与原记录共享', 'confirmation');
          else setNotice('');
          return node;
        }
      }
      return undefined;
    },
  });
  function focusTopicCanvas(next?: TopicDraftSnapshot) {
    if (next) {
      const draft = canvasRename,
        current = latestWorkspace.current;
      if (
        !draft ||
        !current ||
        !viewScopeId ||
        current.view.id !== draft.viewId ||
        draft.session !== currentSession() ||
        !sameValue(canvasSelectionRef.current, draft.selection)
      )
        return false;
      const config = current.view[AUTHORED_DISPLAY_KEY] as AuthoredDisplayConfig | undefined;
      const target = config?.nodeDisplays.find(
        (item) => item.id === draft.selection[0]?.nodeDisplayId && item.entityId === draft.recordId,
      );
      return !!target && topicTools.handoff(target, revisionClock.current, viewScopeId, next);
    }
    const canvas = topicCanvas.current?.querySelector('canvas');
    if (canvas) {
      canvas.tabIndex = 0;
      canvas.focus({preventScroll: true});
    }
    return true;
  }

  return {topicMode, leaveRecordForTopic, topicTools, focusTopicCanvas, showTopicActions: canvasAccess.showTopicActions};
}

export type TopicCommands = ReturnType<typeof useTopicCommands>;
