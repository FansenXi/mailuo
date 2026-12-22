import type {BatchPositionGroup} from '../../edit-request';
import {batchPositionDraftKey} from '../../edit-recovery';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import type {LiveInputReceipt} from '../../live-input-coordinator';
import {ProjectEditOutcomeError} from '../../project-service';
import {resolveSelectedDisplay} from '../../canvas-selection-resolver';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {editFailureMessage} from '../project/failures';
import type {Point} from './coordinates';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {PublishInput} from '../drafts/createPublishInput';

type Inputs =
  Pick<WorkbenchState, 'positions' | 'session' | 'selection' | 'live' | 'feedback' | 'layers'> &
  Pick<WorkspaceModel, 'authoredScene' | 'history'> &
  {publishInput: PublishInput};

export function createBatchPosition({
  positions: {
    setBatchOffsetX, setBatchOffsetY, batchPositionGroup, recoveredPositionGroups, blockedPositionGroups,
    setBatchPositionDraftRevision
  },
  session: {currentSession, latestWorkspace, ws, draftSession},
  selection: {canvasSelectionRef},
  live: {batchPositionDrafts, livePending, liveInputs, scheduleInput},
  feedback: {setNotice},
  layers: {confirmPositionChange},
  authoredScene: {authoredCanvas},
  history: {projectService, submitEdit},
  publishInput: {publishingInput},
}: Inputs) {
  function setBatchPositionText(axis: 'x' | 'y', value: string) {
    if (axis === 'x') setBatchOffsetX(value);
    else setBatchOffsetY(value);
  }
  function batchPositionStillCurrent(group: BatchPositionGroup) {
    return (
      group.session === currentSession() &&
      latestWorkspace.current?.view.id === group.viewId &&
      sameValue(canvasSelectionRef.current, group.selection)
    );
  }
  function beginBatchPosition(axis: 'x' | 'y') {
    if (!ws) return;
    const selection = structuredClone(canvasSelectionRef.current),
      positions = new Map<string, Point>();
    for (const item of selection) {
      const node = authoredCanvas.scene && resolveSelectedDisplay(authoredCanvas.scene.graph.nodes, item),
        position = node && authoredCanvas.scene?.positions.get(node.renderId);
      if (node && position) positions.set(node.nodeDisplayId, {...position});
    }
    const key = batchPositionDraftKey(draftSession, ws.view.id, selection, axis),
      raw = batchPositionDrafts.get(key) ?? '';
    const group: BatchPositionGroup = {
      id: crypto.randomUUID(),
      session: draftSession,
      viewId: ws.view.id,
      axis,
      selection,
      scenePositions: positions,
      waitedForEdit: livePending,
      committed: false,
      focused: true,
      composing: false,
      pending: 0,
      invalid: batchPositionDrafts.has(key),
    };
    batchPositionGroup.current = group;
    setBatchPositionText(axis, raw);
  }
  function finishBatchPosition(group: BatchPositionGroup) {
    group.focused = false;
    liveInputs.close(group.id);
    if (batchPositionGroup.current === group) batchPositionGroup.current = undefined;
    if (!group.pending && !group.invalid && batchPositionStillCurrent(group)) setBatchPositionText(group.axis, '');
  }
  function queueBatchPosition(axis: 'x' | 'y', raw: string, retry?: LiveInputReceipt<string>) {
    const retryKey = retry && JSON.stringify([retry.target.session, ...retry.target.path]);
    let group = retryKey
      ? (recoveredPositionGroups.current.get(retryKey) ?? blockedPositionGroups.current.get(retryKey))
      : batchPositionGroup.current;
    if (!group && !retry) {
      beginBatchPosition(axis);
      group = batchPositionGroup.current;
    }
    if (!group || group.axis !== axis) {
      setNotice('原位移选择已变化，请保留输入并重新选择。');
      return;
    }
    const captured = group,
      key = batchPositionDraftKey(group.session, group.viewId, group.selection, axis),
      input = retry ?? batchPositionDrafts.accept(key, group.id, raw, group.composing);
    setBatchPositionText(axis, raw);
    setBatchPositionDraftRevision((value) => value + 1);
    if (captured.composing) {
      captured.invalid = true;
      return;
    }
    captured.pending++;
    let reported: unknown;
    const report = (error: unknown) => {
      if (reported === error) return;
      reported = error;
      if (liveInputs.settle(input, error instanceof ProjectEditOutcomeError ? 'unknown' : 'failed')) captured.invalid = true;
      if (error instanceof ProjectEditOutcomeError) blockedPositionGroups.current.set(key, captured);
      setBatchPositionDraftRevision((value) => value + 1);
      setNotice(editFailureMessage(error, `位移尚未生效：${error instanceof Error ? error.message : String(error)}`));
    };
    const execute = async () => {
      try {
        await new Promise((resolve) => setTimeout(resolve, 0));
        const current = latestWorkspace.current;
        if (!current || captured.session !== currentSession()) throw Error('项目已变化，请保留输入');
        const targetView = current.viewEditors.find((item) => item.view.id === captured.viewId)?.view;
        if (!targetView) throw Error('原视图已不存在，请保留输入');
        const amount = Number(raw);
        if (!raw.trim() || !Number.isFinite(amount)) throw Error('请输入有效位移');
        const inspected = inspectAuthoredDisplay(targetView);
        if (inspected.status !== 'authored') throw Error('原视图没有可编辑的图层');
        const nodes = captured.selection.map((item) =>
          inspected.config.nodeDisplays.find((node) => node.id === item.nodeDisplayId && node.entityId === item.recordId),
        );
        if (nodes.length < 2 || nodes.some((node) => !node)) throw Error('请重新选择具体节点显示');
        if (!captured.baseView) {
          const positions = new Map<string, Point>();
          const automatic = new Set(
            inspected.config.layers.filter((layer) => layer.mailuoLayoutMode === 'auto').map((layer) => layer.id),
          );
          for (const node of nodes) {
            const saved = automatic.has(node!.layerId) ? undefined : node!.position;
            const seen = captured.scenePositions.get(node!.id) ?? saved,
              currentPoint = saved ?? seen;
            if (!seen || !currentPoint) throw Error('选中节点的位置尚未计算完成');
            positions.set(node!.id, axis === 'x' ? {x: seen.x, y: currentPoint.y} : {x: currentPoint.x, y: seen.y});
          }
          captured.baseView = structuredClone(targetView);
          captured.expected = nodes.map((node) => structuredClone(node));
          captured.positions = positions;
        } else if (!sameValue(nodes, captured.expected)) {
          const safe =
            !!input &&
            nodes.every((node, index) => {
              const old = captured.expected?.[index] as {position?: Point; layerId?: string} | undefined,
                point = old?.position ?? (node ? captured.scenePositions.get(node.id) : undefined);
              return !!node && !!node.position && !!point && node.layerId === old?.layerId && node.position[axis] === point[axis];
            });
          if (!safe || !captured.positions) throw Error('选中节点的位置已变化，请重新输入');
          const old = captured.positions;
          captured.positions = new Map(
            nodes.map((item) => {
              const node = item!,
                base = old.get(node.id)!;
              return [node.id, axis === 'x' ? {x: base.x, y: node.position!.y} : {x: node.position!.x, y: base.y}];
            }),
          );
          const first = nodes[0]!,
            base = captured.positions.get(first.id)!;
          captured.baselineAmount = first.position![axis] - base[axis];
          captured.baseView = structuredClone(targetView);
          captured.expected = nodes.map((item) => structuredClone(item));
          captured.historyId = crypto.randomUUID();
          captured.committed = false;
          captured.signature = undefined;
        }
        let historyId = captured.historyId ?? captured.id;
        if (captured.committed && !(await projectService.canCancelGroup(historyId))) {
          const offsets = nodes.map((node) => {
            const base = captured.positions!.get(node!.id),
              point = node!.position ?? captured.scenePositions.get(node!.id);
            if (!base || !point) throw Error('位移目标无法核对，请保留输入。');
            return point[axis] - base[axis];
          });
          captured.baselineAmount = offsets.every((value) => value === offsets[0]) ? offsets[0] : Number.NaN;
          captured.baseView = structuredClone(targetView);
          captured.expected = nodes.map((node) => structuredClone(node));
          captured.committed = false;
          captured.signature = undefined;
          historyId = crypto.randomUUID();
          captured.historyId = historyId;
        }
        if (amount === (captured.baselineAmount ?? 0)) {
          projectService.requireResolvedEdit();
          if (captured.committed) {
            await submitEdit(current, {
              action: {kind: 'edit', groupId: historyId, cancelGroup: true, operations: []},
              position: captured,
              input,
            });
            captured.committed = false;
            captured.signature = undefined;
          }
        } else {
          const items = nodes.map((node) => ({node: node!, position: captured.positions!.get(node!.id)!})),
            delta = axis === 'x' ? {x: amount, y: 0} : {x: 0, y: amount},
            signature = JSON.stringify([items.map((item) => [item.node.id, item.position]), delta]);
          if (signature !== captured.signature) {
            const plan = await projectService.previewPositionOffset(
              {viewId: captured.viewId, items, delta, groupId: historyId},
              publishingInput(current, input),
            );
            const accepted = await confirmPositionChange(plan, current);
            if (!accepted) throw Error('已取消移动');
            await submitEdit(current, {
              commit: () => projectService.commitPositionOffset(plan, accepted),
              groupId: historyId,
              position: captured,
              input,
            });
            captured.committed = true;
            captured.signature = signature;
          } else projectService.requireResolvedEdit();
        }
        const updatedView = latestWorkspace.current?.viewEditors.find((item) => item.view.id === captured.viewId)?.view,
          updated = updatedView && inspectAuthoredDisplay(updatedView);
        if (updated?.status === 'authored')
          captured.expected = captured.selection.map((item) =>
            structuredClone(updated.config.nodeDisplays.find((node) => node.id === item.nodeDisplayId)),
          );
        if (liveInputs.settle(input, 'applied')) {
          captured.invalid = false;
          blockedPositionGroups.current.delete(key);
          recoveredPositionGroups.current.delete(key);
          setBatchPositionDraftRevision((value) => value + 1);
        }
        setNotice('');
      } catch (error) {
        report(error);
        throw error;
      }
    };
    scheduleInput({
      input,
      execute,
      report,
      finished: () => {
        captured.pending--;
        if (
          !captured.pending &&
          !captured.focused &&
          !captured.invalid &&
          batchPositionStillCurrent(captured) &&
          batchPositionGroup.current?.axis !== axis
        )
          setBatchPositionText(axis, '');
      },
    });
  }

  return {beginBatchPosition, finishBatchPosition, queueBatchPosition};
}
