import {filterVisits} from '../../visit-stack';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState, 'layers' | 'reader'> &
  Pick<WorkspaceModel, 'authoredScene' | 'views'>;

export function createLayerFocus({
  layers: {
    layerWorkspaceMode, setFocusContextRenderIds, skipAuthoringFocus, pendingAuthoringLayerFocus,
    setAuthoringLayerId, setEditingReveal, setRouteReveal, setLayerVisits
  },
  reader: {setPreviewReading},
  authoredScene: {canvasLayerId},
  views: {authoringLayer, viewScopeId, authoredConfig},
}: Inputs) {
  // Hiding a layer does not silently retarget creation. Explicit interaction
  // with a foreground object transfers editing without fitting the camera.
  function adoptCanvasLayer() {
    if (canvasLayerId && canvasLayerId !== authoringLayer?.id) focusLayerForTarget(canvasLayerId);
  }
  function enterPreviewReadingLayer(layerId: string) {
    if (layerWorkspaceMode !== 'preview' || !viewScopeId) return;
    setPreviewReading((previous) => (previous?.viewScope === viewScopeId ? {...previous, layerId} : previous));
  }
  function focusLayerForTarget(layerId: string) {
    if (!viewScopeId || !authoredConfig?.layers.some((layer) => layer.id === layerId)) return;
    if (authoringLayer?.id === layerId) {
      setFocusContextRenderIds(undefined);
      return;
    }
    skipAuthoringFocus.current = true;
    pendingAuthoringLayerFocus.current = undefined;
    setAuthoringLayerId(layerId);
    setEditingReveal(undefined);
    setFocusContextRenderIds(undefined);
    setRouteReveal(undefined);
    enterPreviewReadingLayer(layerId);
    if (layerWorkspaceMode !== 'preview')
      setLayerVisits((previous) => filterVisits(previous, (visit) => visit.viewScope !== viewScopeId));
  }

  return {adoptCanvasLayer, enterPreviewReadingLayer, focusLayerForTarget};
}

export type LayerFocus = ReturnType<typeof createLayerFocus>;
