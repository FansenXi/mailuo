import {workspaceRecord} from '../../workspace';
import type {LiveInputReceipt} from '../../live-input-coordinator';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import type {WorkbenchState} from '../useWorkbenchState';
import type {EditOperations} from '../useEditOperations';
import type {BatchRecovery} from '../search/createBatchRecovery';
import type {Workspace} from '../../workspace';
import type {RecoveryPlan, RecoveredEdit} from '../drafts/recovery-contracts';
import type {Recovery} from '../../edit-request';

type Inputs = Pick<WorkbenchState, 'feedback' | 'live' | 'session' | 'positions' | 'selection' | 'records' | 'transitions'> &
  Pick<EditOperations, 'positionInput'> & {batchRecovery: Pick<BatchRecovery, 'restoreSelection'>};

export function createPositionRecovery({
  feedback: {setNotice},
  live: {liveInputs, invalidPositionValues, batchPositionDrafts},
  session: {draftSession},
  positions: {
    blockedPositionGroups,
    recoveredPositionGroups,
    batchPositionGroup,
    livePositionGroups,
    positionHistoryDraft,
    setBatchPositionOpen,
    setBatchPositionDraftRevision,
  },
  selection: {replaceSelection},
  records: {setRecordDraftTarget},
  transitions: {setMode},
  positionInput: {hasActiveCoordinateInput},
  batchRecovery,
}: Inputs) {
  function accept(
    positionDraft: Recovery['position'],
    singlePosition: Recovery['singlePosition'],
    relatedPositions: RecoveryPlan['relatedPositions'],
    refreshed: RecoveredEdit,
  ) {
    if (positionDraft) {
      if (refreshed.outcome === 'committed' && positionDraft.input) liveInputs.settle(positionDraft.input, 'applied');
      const group = positionDraft.group,
        view = refreshed.workspace.viewEditors.find((item) => item.view.id === group.viewId)?.view,
        inspection = view && inspectAuthoredDisplay(view);
      if (!view || !inspection || inspection.status !== 'authored' || !group.positions)
        throw Error('位移目标无法核对，请保留输入。');
      const selected = group.selection.map((item) =>
        inspection.config.nodeDisplays.find((node) => node.id === item.nodeDisplayId && node.entityId === item.recordId),
      );
      if (selected.some((item) => !item)) throw Error('位移目标已变化，请保留输入。');
      const first = selected[0]!,
        base = group.positions.get(first.id),
        latest = first.position ?? (refreshed.outcome === 'not-committed' ? base : undefined);
      if (!base || !latest) throw Error('位移位置无法核对，请保留输入。');
      const offset = group.axis === 'x' ? latest.x - base.x : latest.y - base.y;
      group.baseView = structuredClone(view);
      group.expected = selected.map((item) => structuredClone(item));
      group.signature = undefined;
      group.baselineAmount = refreshed.outcome === 'committed' && !refreshed.focusContinues ? offset : 0;
      group.committed = refreshed.outcome === 'committed' && refreshed.focusContinues;
      group.invalid = true;
      group.focused = false;
      group.pending = 0;
      recoveredPositionGroups.current.clear();
      for (const [key, other] of relatedPositions) {
        if (other !== group) {
          other.baseView = structuredClone(view);
          other.expected = selected.map((item) => structuredClone(item));
          other.positions = new Map(
            selected.map((item) => {
              const node = item!,
                seen = other.scenePositions.get(node.id) ?? node.position,
                point = node.position ?? seen;
              if (!seen || !point) throw Error('位移位置无法核对，请保留输入。');
              return [node.id, other.axis === 'x' ? {x: seen.x, y: point.y} : {x: point.x, y: seen.y}];
            }),
          );
          other.baselineAmount = 0;
          other.committed = false;
          other.signature = undefined;
          other.invalid = true;
          other.focused = false;
          other.pending = 0;
        }
        recoveredPositionGroups.current.set(key, other);
        blockedPositionGroups.current.delete(key);
      }
      batchPositionGroup.current = group;
    }
    livePositionGroups.current.clear();
    if (singlePosition) {
      if (refreshed.outcome === 'committed' && singlePosition.input) {
        const view = refreshed.workspace.viewEditors.find((item) => item.view.id === singlePosition.viewId)?.view,
          inspection = view && inspectAuthoredDisplay(view),
          published =
            singlePosition.displayId && inspection?.status === 'authored'
              ? inspection.config.nodeDisplays.find(
                  (item) => item.id === singlePosition.displayId && item.entityId === singlePosition.recordId,
                )?.position
              : view?.positions[singlePosition.recordId];
        if (published) invalidPositionValues.confirmIncluded(singlePosition.input, published);
        liveInputs.settle(singlePosition.input, 'applied');
      }
      if (refreshed.outcome === 'committed' && refreshed.focusContinues) {
        singlePosition.group.committed = true;
        if (singlePosition.input)
          liveInputs.bindFocus(
            singlePosition.input.groupId,
            livePositionGroups.current,
            singlePosition.groupId,
            singlePosition.group,
          );
        else livePositionGroups.current.set(singlePosition.groupId, singlePosition.group);
      } else liveInputs.rebase(singlePosition.groupId);
    }
  }
  function open(ws: Workspace, input: LiveInputReceipt) {
    const viewId = ws.view.id;
    if (input.target.kind === 'position') {
      const recordId = input.target.path[1],
        displayId = input.target.path[2],
        record = typeof recordId === 'string' ? workspaceRecord(ws, recordId) : undefined,
        config = inspectAuthoredDisplay(ws.view);
      if (
        !record ||
        (typeof displayId === 'string' &&
          (config.status !== 'authored' ||
            !config.config.nodeDisplays.some((item) => item.id === displayId && item.entityId === recordId)))
      ) {
        setNotice('原节点显示已不存在，请保留输入。');
        return;
      }
      const renderId = typeof displayId === 'string' ? JSON.stringify(['node-display', viewId, displayId]) : undefined,
        selection = [{recordId: record.id, ...(typeof displayId === 'string' ? {nodeDisplayId: displayId, renderId} : {})}];
      replaceSelection(selection);
      setRecordDraftTarget(undefined);
      setMode('record');
      return;
    }

    const key = JSON.stringify([draftSession, ...input.target.path]);
    const group = recoveredPositionGroups.current.get(key) ?? blockedPositionGroups.current.get(key);
    if (batchRecovery.restoreSelection(ws, group)) setBatchPositionOpen(true);
  }
  function discardBatch(input: LiveInputReceipt) {
    const key = JSON.stringify([draftSession, ...input.target.path]);
    if (!batchPositionDrafts.has(key)) {
      blockedPositionGroups.current.delete(key);
      recoveredPositionGroups.current.delete(key);
    }
    setBatchPositionDraftRevision((value) => value + 1);
  }
  return {
    accept,
    open,
    discardBatch,
    blocked: () => blockedPositionGroups.current.values(),
    hasUntrackedDraft: () => positionHistoryDraft && !hasActiveCoordinateInput(),
  };
}

export type PositionRecovery = ReturnType<typeof createPositionRecovery>;
