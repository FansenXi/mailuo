import {layerAfterTemporaryExit} from '../../AuthoringLayerListState';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {filterVisits} from '../../visit-stack';
import {editFailureMessage} from '../project/failures';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {ConnectionStyle} from './useConnectionStyle';
import type {Availability} from '../project/createAvailability';
import type {Visits} from '../reading/createVisits';
import type {LayerChanges} from './createLayerChanges';

type Inputs =
  Pick<WorkbenchState,
    'session' | 'layers' | 'selection' | 'viewport' | 'positions' | 'searchForm' | 'lineSelection' |
    'feedback' | 'research'
  > &
  Pick<WorkspaceModel, 'views' | 'tools' | 'readingPlan' | 'travel' | 'selectedItems' | 'history'> &
  Pick<EditOperations, 'activeLayer'> &
  {
    connectionStyle: ConnectionStyle; availability: Availability; visits: Visits; layerChanges: LayerChanges;
  };

export function createVisibility({
  session: {ws, projectReadOnly, draftSession, currentSession, latestWorkspace},
  layers: {
    setEditingReveal, setRouteReveal, layerActivity, setAuthoringLayerId, setFocusContextRenderIds,
    setLayerVisits, layerSelectionCache, layerWorkspaceMode
  },
  selection: {canvasSelectionRef, replaceSelection},
  viewport: {latestNodeDisplay},
  positions: {setBatchPositionOpen},
  searchForm: {setSearchPicked},
  lineSelection: {clearRelationSelection},
  feedback: {setNotice},
  research: {restoreWriting},
  views: {authoredConfig, viewScopeId, authoringLayer, layerName},
  tools: {leaveTool, canvasLinkStartRef, canvasLinkMode},
  readingPlan: {temporaryLayers, previousLayerVisit, lastVisibleLayer},
  travel: {showLayerReturn, canTravelLayer},
  selectedItems: {selectedNodeDisplay},
  history: {writingWorkspace, submitEdit},
  activeLayer: {selectAuthoringLayer},
  connectionStyle: {activeLine, selectedWholeDisplay},
  availability: {canExitTemporary},
  visits: {returnToPreviousLayerVisit},
  layerChanges: {commitLayerAction},
}: Inputs) {
  function clearLayerReveal(id: string) {
    if (!ws || !authoredConfig) return;
    setEditingReveal((current) => (current && current.viewScope === viewScopeId && current.layerId === id ? undefined : current));
    setRouteReveal((current) => (current && current.viewScope === viewScopeId && current.layerId === id ? undefined : current));
    const removed = new Set(authoredConfig.nodeDisplays.filter((node) => node.layerId === id).map((node) => node.id));
    const renderIds = new Set([...removed].map((displayId) => JSON.stringify(['node-display', ws.view.id, displayId])));
    const current = canvasSelectionRef.current;
    const next = current.filter((item) =>
      item.nodeDisplayId ? !removed.has(item.nodeDisplayId) : !item.renderId || !renderIds.has(item.renderId),
    );
    if (next.length !== current.length) {
      replaceSelection(next);
      const lead = next.at(-1);
      latestNodeDisplay.current = lead?.nodeDisplayId;
      setBatchPositionOpen(false);
      leaveTool('move');
    }
    setSearchPicked((previous) => previous.filter((renderId) => !renderIds.has(renderId)));
    if (activeLine?.layerId === id || selectedWholeDisplay?.layerId === id) clearRelationSelection();
  }
  function exitTemporaryLayer(id: string) {
    if (layerActivity.pending() || !canExitTemporary || !viewScopeId || !authoredConfig || !temporaryLayers.has(id)) return;
    if (
      authoringLayer?.id === id &&
      showLayerReturn &&
      previousLayerVisit?.kind === 'route' &&
      previousLayerVisit.layerId !== id &&
      canTravelLayer() &&
      canvasSelectionRef.current.length === 1 &&
      previousLayerVisit.landingDisplayId === selectedNodeDisplay?.nodeDisplayId &&
      !previousLayerVisit.selection.some((item) =>
        authoredConfig.nodeDisplays.some((node) => node.id === item.nodeDisplayId && node.layerId === id),
      )
    ) {
      returnToPreviousLayerVisit();
      setNotice('');
      return;
    }
    clearLayerReveal(id);
    if (authoringLayer?.id === id) {
      const lead = canvasSelectionRef.current.at(-1);
      const remaining = authoredConfig.nodeDisplays.find((node) => node.id === lead?.nodeDisplayId)?.layerId;
      const target = layerAfterTemporaryExit(
        authoredConfig.layers,
        remaining,
        lastVisibleLayer.current?.scope === viewScopeId ? lastVisibleLayer.current.id : undefined,
      );
      if (target) selectAuthoringLayer(target, {additive: true, selectionOnly: true});
      else {
        setAuthoringLayerId('');
        setFocusContextRenderIds(undefined);
        setLayerVisits((previous) => filterVisits(previous, (visit) => visit.viewScope !== viewScopeId));
      }
    }
    layerSelectionCache.current.delete(JSON.stringify([viewScopeId, id]));
    setNotice('');
  }
  async function setLayerVisibility(id: string, visible: boolean) {
    if (!ws || !authoredConfig || projectReadOnly || layerWorkspaceMode === 'preview' || restoreWriting || layerActivity.pending())
      return;
    const session = draftSession,
      viewId = ws.view.id;
    try {
      await commitLayerAction({type: 'visibility', id, visible}, authoredConfig, viewId, session, ws);
      if (session !== currentSession() || latestWorkspace.current?.view.id !== viewId) return;
      if (!visible) clearLayerReveal(id);
      if (visible) {
        const anchor = canvasLinkStartRef.current,
          latest = latestWorkspace.current;
        const inspection = latest && inspectAuthoredDisplay(latest.view);
        const node =
          anchor && canvasLinkMode && anchor.session === session && anchor.viewId === viewId && inspection?.status === 'authored'
            ? inspection.config.nodeDisplays.find(
                (item) => item.id === anchor.nodeDisplayId && item.entityId === anchor.recordId && item.layerId === id,
              )
            : undefined;
        if (anchor && node) {
          const renderId = JSON.stringify(['node-display', viewId, node.id]);
          const next = [{recordId: anchor.recordId, nodeDisplayId: node.id, renderId}];
          replaceSelection(next);
          latestNodeDisplay.current = node.id;
        }
      }
      setNotice(`已${visible ? '显示' : '隐藏'}「${layerName(id)}」`, 'confirmation');
    } catch (error) {
      setNotice(editFailureMessage(error, `图层未更新：${String(error)}`));
    }
  }
  async function reorderAuthoringLayer(id: string, index: number) {
    const current = latestWorkspace.current,
      layer = authoredConfig?.layers.find((item) => item.id === id);
    if (!current || !layer || writingWorkspace.current) return;
    const release = layerActivity.acquire(layer);
    if (!release) return;
    try {
      const operation = {type: 'layer.move' as const, id, index};
      await submitEdit(current, {
        action: {kind: 'edit', operations: [{type: 'view.edit', viewId: current.view.id, operations: [operation]}]},
      });
      setNotice(`已调整「${layerName(id)}」的顺序，可撤销。`);
    } catch (error) {
      setNotice(editFailureMessage(error, `未能调整图层顺序：${String(error)}`));
    } finally {
      release();
    }
  }

  return {exitTemporaryLayer, setLayerVisibility, reorderAuthoringLayer};
}
