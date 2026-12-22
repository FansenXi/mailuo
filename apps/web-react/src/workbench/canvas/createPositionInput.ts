import type {SinglePositionIntent} from '../../edit-request';
import type {LiveInputReceipt} from '../../live-input-coordinator';
import {ProjectEditOutcomeError} from '../../project-service';
import {authoredLayerLayoutMode, inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {editFailureMessage} from '../project/failures';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {PublishInput} from '../drafts/createPublishInput';

type Inputs =
  Pick<WorkbenchState, 'live' | 'session' | 'selection' | 'positions' | 'feedback' | 'layers'> &
  Pick<WorkspaceModel, 'authoredScene' | 'history'> &
  {publishInput: PublishInput};

export function createPositionInput({
  live: {liveInputs, liveQueue, liveFailures, refreshLiveInputs, invalidPositionValues, scheduleInput},
  session: {draftSession, latestWorkspace, currentSession},
  selection: {selectedRecordRef},
  positions: {livePositionGroups},
  feedback: {setNotice},
  layers: {confirmPositionChange},
  authoredScene: {authoredCanvas},
  history: {projectService, submitEdit},
  publishInput: {publishingInput},
}: Inputs) {
  function hasActiveCoordinateInput() {
    return liveInputs
      .pending(draftSession)
      .some(
        (item) =>
          item.target.kind === 'position' &&
          item.target.path[0] === latestWorkspace.current?.view.id &&
          item.target.path[1] === selectedRecordRef.current,
      );
  }
  function queuePosition(
    value: {x: number; y: number},
    groupId: string,
    cancel: boolean,
    viewId: string,
    recordId: string,
    displayId: string | undefined,
    axis: 'x' | 'y',
    input?: LiveInputReceipt<string>,
  ) {
    let group = livePositionGroups.current.get(groupId);
    if (!group) {
      group = {session: draftSession, committed: false};
      if (input) liveInputs.bindFocus(input.groupId, livePositionGroups.current, groupId, group);
      else livePositionGroups.current.set(groupId, group);
    }
    const captured = group;
    const prior = liveQueue.current;
    let reported: unknown;
    const report = (error: unknown) => {
      if (reported === error) return;
      reported = error;
      liveFailures.current++;
      if (input) liveInputs.settle(input, error instanceof ProjectEditOutcomeError ? 'unknown' : 'failed');
      refreshLiveInputs();
      setNotice(editFailureMessage(error, `坐标尚未生效：${error instanceof Error ? error.message : String(error)}`));
    };
    const execute = async () => {
      try {
        if (!input) await prior;
        await new Promise((resolve) => setTimeout(resolve, 0));
        const current = latestWorkspace.current;
        if (!current || captured.session !== currentSession()) throw Error('项目已切换，请重新选择节点');
        const view = current.viewEditors.find((item) => item.view.id === viewId)?.view;
        if (!view) throw Error('原视图已不存在');
        const config = inspectAuthoredDisplay(view),
          node =
            displayId && config.status === 'authored'
              ? config.config.nodeDisplays.find((item) => item.id === displayId && item.entityId === recordId)
              : undefined;
        if (displayId && !node) throw Error('原节点显示已不存在');
        const layer = node && config.status === 'authored' ? config.config.layers.find((item) => item.id === node.layerId) : undefined;
        const automatic =
          !!layer &&
          config.status === 'authored' &&
          authoredLayerLayoutMode(
            layer,
            config.config.nodeDisplays.filter((node) => node.layerId === layer.id),
          ) === 'auto';
        const scenePosition = node && authoredCanvas.scene?.positions.get(JSON.stringify(['node-display', viewId, node.id]));
        const currentPosition = automatic ? scenePosition : (node?.position ?? scenePosition ?? view.positions[recordId]);
        const included = input ? invalidPositionValues.includedIncomplete(input, currentPosition) : undefined;
        const intent: SinglePositionIntent = {
          session: captured.session,
          viewId,
          recordId,
          displayId,
          axis,
          groupId,
          group: captured,
          input,
        };
        let historyId = liveInputs.group(groupId)?.historyId ?? groupId;
        if (cancel && (!included || currentPosition?.[included.axis] === included.value)) {
          projectService.requireResolvedEdit();
          if (captured.committed) {
            if (await projectService.canCancelGroup(historyId)) {
              await submitEdit(current, {
                action: {kind: 'edit', groupId: historyId, cancelGroup: true, operations: []},
                input,
                singlePosition: intent,
              });
              captured.committed = false;
              if (input) liveInputs.settle(input, 'applied');
              refreshLiveInputs();
              return;
            }
            captured.committed = false;
            liveInputs.rebase(groupId);
            historyId = liveInputs.group(groupId)?.historyId ?? groupId;
          } else if (currentPosition?.[axis] === value[axis]) {
            if (input && included && currentPosition) invalidPositionValues.confirmIncluded(input, currentPosition);
            if (input) liveInputs.settle(input, 'applied');
            refreshLiveInputs();
            return;
          }
        }
        const position =
          axis === 'x'
            ? {x: value.x, y: included?.axis === 'y' ? included.value : (currentPosition?.y ?? value.y)}
            : {x: included?.axis === 'x' ? included.value : (currentPosition?.x ?? value.x), y: value.y};
        if (currentPosition?.x === position.x && currentPosition.y === position.y) {
          projectService.requireResolvedEdit();
          if (input && included) invalidPositionValues.confirmIncluded(input, currentPosition);
          if (input) liveInputs.settle(input, 'applied');
          refreshLiveInputs();
          return;
        }
        if (node) {
          // An explicitly automatic layer may still carry dormant author coordinates.
          const base = automatic ? scenePosition : (node.position ?? scenePosition);
          if (!base) throw Error('节点的当前排布尚未计算完成');
          const delta = {x: position.x - base.x, y: position.y - base.y};
          if (delta.x || delta.y) {
            const plan = await projectService.previewPositionOffset(
              {viewId, items: [{node, position: base}], delta, groupId: historyId},
              publishingInput(current, input),
            );
            const accepted = await confirmPositionChange(plan, current);
            if (!accepted) throw Error('已取消移动');
            await submitEdit(current, {
              commit: () => projectService.commitPositionOffset(plan, accepted),
              groupId: historyId,
              input,
              singlePosition: intent,
            });
            captured.committed = true;
          }
        } else {
          await submitEdit(current, {
            action: {
              kind: 'edit',
              groupId: historyId,
              operations: [{type: 'view.edit', viewId, operations: [{type: 'position.set', id: recordId, ...position}]}],
            },
            input,
            singlePosition: intent,
          });
          captured.committed = true;
        }
        if (input && captured.session === currentSession()) {
          const updated = latestWorkspace.current?.viewEditors.find((item) => item.view.id === viewId)?.view,
            inspection = updated && inspectAuthoredDisplay(updated),
            published =
              displayId && inspection?.status === 'authored'
                ? inspection.config.nodeDisplays.find((item) => item.id === displayId && item.entityId === recordId)?.position
                : updated?.positions[recordId];
          if (published) invalidPositionValues.confirmIncluded(input, published);
        }
        if (input) liveInputs.settle(input, 'applied');
        refreshLiveInputs();
        setNotice('');
      } catch (error) {
        report(error);
        throw error;
      }
    };
    return scheduleInput({input, execute, report});
  }

  return {hasActiveCoordinateInput, queuePosition};
}

export type PositionInput = ReturnType<typeof createPositionInput>;
