import {useRef} from 'react';
import {resolveSelectedDisplay} from '../../canvas-selection-resolver';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import type {CanvasNodeDrag} from '../../spatial/contracts';
import {editFailureMessage} from '../project/failures';
import {workspaceViewScope} from '../project/view-scope';
import type {Point} from './coordinates';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState,
    'selection' | 'session' | 'feedback' | 'layers' | 'transitions' | 'files' | 'research' | 'creation' |
    'styles' | 'clipboard' | 'fusion' | 'live' | 'searchForm'
  > &
  Pick<WorkspaceModel, 'authoredScene' | 'views' | 'history' | 'tools'>;

export function useCanvasDrag({
  selection: {canvasSelectionRef, replaceSelection},
  session: {ws, latestWorkspace, cacheKeyRef, projectWriteContext, projectReadOnly},
  feedback: {setNotice},
  layers: {confirmPositionChange, layerWorkspaceMode, layerEditorOpen},
  transitions: {mode},
  files: {projectPreparing},
  research: {restoreWriting},
  creation: {canvasCreateDraft},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen},
  fusion: {fusionSelection},
  live: {hasBatchPositionDraft},
  searchForm: {reveal},
  authoredScene: {authoredCanvas, renderIdForSelection, projectRevision},
  views: {viewScopeId, authoredConfig},
  history: {writingWorkspace, projectService, submitEdit},
  tools: {dragQueue, canvasLinkMode, canvasCreateMode, canvasMoveMode},
}: Inputs) {
  function canvasDragTargets(recordId: string, renderId: string) {
    if (!authoredCanvas.scene) throw Error('画布尚未准备完成。');
    const selectedItems = canvasSelectionRef.current;
    const selectedDisplay = resolveSelectedDisplay(authoredCanvas.scene.graph.nodes, {recordId, renderId});
    if (!selectedDisplay) throw Error('按下的节点显示当前不可用。');
    const hitIndex = selectedItems.findIndex(
      (item) =>
        item.recordId === recordId &&
        renderIdForSelection(item) === renderId &&
        (!item.nodeDisplayId || item.nodeDisplayId === selectedDisplay.nodeDisplayId),
    );
    const selectedHit = hitIndex !== -1;
    const hit = {recordId, renderId, nodeDisplayId: selectedDisplay.nodeDisplayId};
    const chosenItems = selectedHit ? selectedItems.map((item, index) => (index === hitIndex ? hit : item)) : [hit];
    const chosen = chosenItems.map((item) => {
      const node = resolveSelectedDisplay(authoredCanvas.scene!.graph.nodes, item);
      if (!node) throw Error('部分选中节点当前不可见，请先显示其所在图层。');
      return node;
    });
    return {chosenItems, chosen};
  }
  function canCanvasNodeDrag(recordId: string, renderId: string): boolean {
    // Both tools preview the current positions. Only a released move can
    // request permission to convert an automatic layer to manual layout.
    const positions = authoredCanvas.scene?.positions;
    if (!positions || !viewScopeId || projectRevision === undefined || (writingWorkspace.current && !dragQueue.pending)) return false;
    try {
      return canvasDragTargets(recordId, renderId).chosen.every((node) => positions.has(node.renderId));
    } catch {
      return false;
    }
  }
  const canvasReparentDrag = useRef<{sourceId: string; scope: string; revision: number} | undefined>(undefined);
  function canCanvasReparent(renderId: string): boolean {
    const drag = canvasReparentDrag.current,
      scene = authoredCanvas.scene;
    if (!drag || !scene || !authoredConfig || dragQueue.pending) return false;
    const source = authoredConfig.nodeDisplays.find((node) => node.id === drag.sourceId);
    const hit = scene.graph.nodes.find((node) => node.renderId === renderId);
    const target = hit && 'nodeDisplayId' in hit ? authoredConfig.nodeDisplays.find((node) => node.id === hit.nodeDisplayId) : undefined;
    if (!source || !target || source.layerId !== target.layerId || source.mailuoParentDisplayId === target.id) return false;
    const nodes = new Map(authoredConfig.nodeDisplays.map((node) => [node.id, node]));
    const seen = new Set<string>();
    for (
      let current: typeof target | undefined = target;
      current;
      current = current.mailuoParentDisplayId ? nodes.get(current.mailuoParentDisplayId) : undefined
    ) {
      if (current.id === source.id || seen.has(current.id)) return false;
      seen.add(current.id);
    }
    return true;
  }
  function beginCanvasNodeDrag(recordId: string, renderId: string, point: Point): boolean {
    if (!ws || !viewScopeId || !authoredCanvas.scene || projectRevision === undefined) return false;
    if (writingWorkspace.current && !dragQueue.pending) return false;
    try {
      const {chosenItems, chosen} = canvasDragTargets(recordId, renderId);
      const targets = chosen.map((node) => {
        const position = authoredCanvas.scene!.positions.get(node.renderId);
        if (!position) throw Error('选中节点的位置尚未计算完成。');
        return {renderId: node.renderId, nodeDisplayId: node.nodeDisplayId, position};
      });
      dragQueue.begin(viewScopeId, projectRevision, point, targets);
      canvasReparentDrag.current =
        targets.length === 1 && !dragQueue.pending
          ? {sourceId: targets[0]!.nodeDisplayId, scope: viewScopeId, revision: projectRevision}
          : undefined;
      replaceSelection(chosenItems);
      return true;
    } catch (error) {
      setNotice(`不能移动：${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }
  function previewCanvasNodeDrag(point: Point) {
    try {
      dragQueue.move(point);
    } catch (error) {
      dragQueue.cancel();
      setNotice(`无法预览移动：${error instanceof Error ? error.message : String(error)}`);
    }
  }
  function endCanvasNodeDrag(commit: boolean, target?: string | null) {
    const captured = canvasReparentDrag.current;
    const eligible = target != null && canCanvasReparent(target);
    canvasReparentDrag.current = undefined;
    if (target !== undefined) {
      dragQueue.cancel();
      if (!commit || !target || !eligible || !captured) {
        if (commit) setNotice('已取消更改上级');
        return;
      }
      const current = latestWorkspace.current;
      const node = authoredCanvas.scene?.graph.nodes.find((item) => item.renderId === target);
      const valid = () =>
        !!current &&
        current === latestWorkspace.current &&
        workspaceViewScope(cacheKeyRef.current, projectWriteContext.current.sessionId, current) === captured.scope &&
        projectService.historyState()?.revision === captured.revision;
      if (!current || !node || !('nodeDisplayId' in node) || writingWorkspace.current || !valid()) {
        setNotice('工作区已变化，请重新拖动。');
        return;
      }
      void submitEdit(current, {
        action: {
          kind: 'edit',
          operations: [
            {type: 'topic.edit', viewId: current.view.id, displayId: captured.sourceId, action: 'parent', parentId: node.nodeDisplayId},
          ],
        },
        canCommit: valid,
      })
        .then(() => setNotice('已更改上级主题'))
        .catch((error) => setNotice(editFailureMessage(error, `未更改上级：${error instanceof Error ? error.message : String(error)}`)));
      return;
    }
    void dragQueue
      .end(commit, async ({targets, delta}, scope, revision, owns) => {
        const current = latestWorkspace.current;
        const valid = () =>
          owns() &&
          !!current &&
          current === latestWorkspace.current &&
          workspaceViewScope(cacheKeyRef.current, projectWriteContext.current.sessionId, current) === scope &&
          projectService.historyState()?.revision === revision;
        if (!current || writingWorkspace.current || !valid()) throw Error('工作区已变化，请重新移动。');
        const inspection = inspectAuthoredDisplay(current.view);
        if (inspection.status !== 'authored') throw Error('当前视图没有可编辑的图层');
        const items = targets.map(({nodeDisplayId, position}) => {
          const node = inspection.config.nodeDisplays.find((item) => item.id === nodeDisplayId);
          if (!node) throw Error('选中的节点显示已不存在');
          return {node, position};
        });
        const plan = await projectService.previewPositionOffset({viewId: current.view.id, items, delta});
        if (!valid()) throw Error('工作区已变化，请重新移动。');
        const accepted = await confirmPositionChange(plan, current);
        if (!accepted) {
          setNotice('已取消移动');
          return false;
        }
        await submitEdit(current, {commit: () => projectService.commitPositionOffset(plan, accepted), canCommit: valid});
        if (owns()) setNotice(`已移动 ${targets.length} 个节点显示`);
        return true;
      })
      .catch((error) => setNotice(editFailureMessage(error, `节点未移动：${error instanceof Error ? error.message : String(error)}`)));
  }
  const canvasDragEnabled =
    !!authoredConfig &&
    layerWorkspaceMode === 'edit' &&
    mode === 'explore' &&
    !canvasLinkMode &&
    !canvasCreateMode &&
    !projectReadOnly &&
    !projectPreparing &&
    !restoreWriting &&
    !canvasCreateDraft &&
    !layerEditorOpen &&
    !stylePanelOpen &&
    !nodeStyleOpen &&
    !copyPanelOpen &&
    !cutPanelOpen &&
    !fusionSelection &&
    !hasBatchPositionDraft &&
    !reveal;
  const canvasNodeDrag: CanvasNodeDrag | undefined = canvasDragEnabled
    ? {
        tool: canvasMoveMode ? 'move' : 'select',
        canBegin: canCanvasNodeDrag,
        begin: beginCanvasNodeDrag,
        move: previewCanvasNodeDrag,
        targeting: () => !!canvasReparentDrag.current,
        canDrop: canCanvasReparent,
        end: endCanvasNodeDrag,
      }
    : undefined;

  return {canvasNodeDrag};
}
