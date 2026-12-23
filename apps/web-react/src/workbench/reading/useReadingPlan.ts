import {useEffect, useMemo, useRef} from 'react';
import {readExchange} from '../../workspace';
import {temporaryLayerIds} from '../../AuthoringLayerListState';
import {planEditDisplayFocus} from '../../edit-display-focus';
import {authoredReadingRoutes} from '../../../../../packages/view-engine/src/index.js';
import {displayFromRenderId, planPreviewReading, readingContextOf} from '../../preview-reading';
import {withReadingTrail} from '../../preview-trail';
import {visitAt} from '../../visit-stack';
import type {ReadingContext} from '../../spatial/contracts';
import type {WorkbenchState} from '../useWorkbenchState';
import type {Views} from '../layers/useViews';
import type {Tools} from '../canvas/useTools';

type Inputs =
  Pick<WorkbenchState, 'layers' | 'selection' | 'session' | 'searchForm' | 'catalog' | 'reader' | 'lineSelection'> &
  {views: Views; tools: Tools};

export function useReadingPlan({
  layers: {
    routeReveal, editingReveal, pendingLayerFocus, layerWorkspaceMode, layerVisits, pendingLayerReturn
  },
  selection: {canvasSelectionScope, canvasSelection, selectedNodeRenderId, selected},
  session: {ws},
  searchForm: {reveal},
  catalog: {snapshot, panelData, directory},
  reader: {previewReading, pick},
  lineSelection: {selectedRelationId},
  views: {viewScopeId, authoredConfig, nodeById, authoringLayer},
  tools: {canvasLinkReveal, canvasLinkMode, canvasMoveMode, canvasCreateMode},
}: Inputs) {
  const revealedRouteLayer = routeReveal && routeReveal.viewScope === viewScopeId ? routeReveal.layerId : undefined;
  const wholeEditingLayerId = editingReveal && editingReveal.viewScope === viewScopeId ? editingReveal.layerId : undefined;
  const pendingReadingFocus =
    pendingLayerFocus.current && pendingLayerFocus.current.viewScope === viewScopeId ? pendingLayerFocus.current : undefined;
  const {selectedHiddenLayers, editNodeDisplayIdsByLayer} = useMemo(
    () =>
      planEditDisplayFocus(
        authoredConfig,
        canvasSelectionScope.current === viewScopeId ? canvasSelection : [],
        wholeEditingLayerId,
        pendingReadingFocus,
        canvasLinkReveal?.viewScope === viewScopeId ? canvasLinkReveal : undefined,
        nodeById,
      ),
    [authoredConfig, nodeById, canvasSelection, wholeEditingLayerId, pendingReadingFocus, canvasLinkReveal, viewScopeId],
  );
  const revealedEditingLayer =
    wholeEditingLayerId ?? (authoringLayer && selectedHiddenLayers.has(authoringLayer.id) ? authoringLayer.id : undefined);
  const versionedDepth = readExchange(ws?.exchangeState)?.formatVersion === '0.5.3';
  const canvasReveal = reveal?.layerId ?? revealedRouteLayer ?? (layerWorkspaceMode === 'edit' ? revealedEditingLayer : undefined);
  const readingSelectedDisplay = useMemo(
    () => {
      if (!authoredConfig || !selectedNodeRenderId || !ws) return;
      const displayId = displayFromRenderId(ws.view.id, selectedNodeRenderId);
      return displayId === undefined ? undefined : nodeById.get(displayId);
    },
    [authoredConfig, nodeById, selectedNodeRenderId, ws],
  );
  // Track the last single, concrete topic. Closing a panel, clearing the
  // selection or inspecting a temporary result must not erase that place.
  const rememberedDisplayId = readingSelectedDisplay?.entityId === selected ? readingSelectedDisplay?.id : undefined;
  // While a route is still landing, the pending target is already the concrete display to read:
  // planning from it makes the target's direct correspondences
  // enter the projection before the camera frames them.
  const readingRoutes = useMemo(() => {
    const nodeDisplayId = pendingReadingFocus?.nodeDisplayId ?? readingSelectedDisplay?.id;
    if (!authoredConfig || !ws || !snapshot || !nodeDisplayId) return [];
    return authoredReadingRoutes({
      config: authoredConfig,
      viewId: ws.view.id,
      nodeDisplayId,
      graph: snapshot,
      schema: panelData!.schema,
      allowIncompleteRelations: true,
    }, nodeById);
  }, [authoredConfig, nodeById, ws, snapshot, readingSelectedDisplay?.id, pendingReadingFocus?.nodeDisplayId]);
  const previousLayerVisit = visitAt(layerVisits, layerVisits.length - 1);
  // The label can name a visit in another view. Only a marker from this
  // view is eligible to steer this canvas during an outward wheel gesture.
  const returnDisplayId = previousLayerVisit?.viewScope === viewScopeId ? previousLayerVisit?.sourceDisplayId : undefined;
  const previewReadingPlan = useMemo(
    () =>
      authoredConfig && layerWorkspaceMode === 'preview'
        ? planPreviewReading({
            directory,
            config: authoredConfig,
            viewId: ws?.view.id ?? '',
            routes: readingRoutes,
            scope: previewReading?.scope,
            returnDisplayId,
            selectedDisplayId:
              previewReading && previewReading.viewScope === viewScopeId
                ? (pendingReadingFocus?.nodeDisplayId ?? readingSelectedDisplay?.id)
                : undefined,
            enteredLayerId:
              previewReading && previewReading.viewScope === viewScopeId
                ? (pendingReadingFocus?.layerId ?? previewReading.layerId)
                : undefined,
          })
        : undefined,
    [
      authoredConfig,
      directory,
      ws?.view.id,
      previewReading,
      layerWorkspaceMode,
      viewScopeId,
      readingSelectedDisplay?.id,
      pendingReadingFocus?.nodeDisplayId,
      pendingReadingFocus?.layerId,
      readingRoutes,
      returnDisplayId,
    ],
  );
  const editAttention = useMemo(() => {
    if (
      layerWorkspaceMode !== 'edit' ||
      !authoredConfig ||
      !ws ||
      !readingSelectedDisplay ||
      selectedRelationId ||
      canvasSelection.length !== 1 ||
      canvasLinkMode ||
      canvasMoveMode ||
      canvasCreateMode
    )
      return;
    const context = readingContextOf(
      planPreviewReading({
        directory,
        config: authoredConfig,
        viewId: ws.view.id,
        scope: 'all',
        selectedDisplayId: readingSelectedDisplay.id,
        routes: readingRoutes,
      }),
    );
    const visit = visitAt(layerVisits, layerVisits.length - 1);
    return context && visit?.kind === 'route' && visit.viewScope === viewScopeId && visit.landingDisplayId === readingSelectedDisplay.id
      ? {...context, previousRenderId: visit.renderId}
      : context;
  }, [
    layerWorkspaceMode,
    authoredConfig,
    directory,
    ws,
    readingSelectedDisplay,
    selectedRelationId,
    canvasSelection,
    canvasLinkMode,
    canvasMoveMode,
    canvasCreateMode,
    readingRoutes,
    layerVisits,
    viewScopeId,
  ]);
  const activePick =
    pick &&
    pick.view === viewScopeId &&
    pick.scope === previewReading?.scope &&
    pick.selection === canvasSelection &&
    !pendingReadingFocus &&
    (!pendingLayerReturn.current || !!pick.held)
      ? pick
      : undefined;
  const displayedPlan = activePick?.held ?? previewReadingPlan;
  const heldPlane = activePick?.held?.scope === 'overhead' ? activePick.held : undefined;
  function heldReadingFocus() {
    const id = activePick?.held?.subjectDisplayId;
    const node = id && nodeById.get(id);
    return node ? {displayId: node.id, recordId: node.entityId} : undefined;
  }
  const authoredSessionLayers = displayedPlan?.revealLayerIds ?? selectedHiddenLayers;
  const scopedDisplays = layerWorkspaceMode === 'edit' ? editNodeDisplayIdsByLayer : displayedPlan?.displaysByLayer;
  const temporaryLayers = useMemo(
    () => temporaryLayerIds(authoredConfig?.layers ?? [], canvasReveal, authoredSessionLayers),
    [authoredConfig, canvasReveal, authoredSessionLayers],
  );
  const temporaryLabel = layerWorkspaceMode === 'preview' ? '预览显示' : '临时显示';
  const lastVisibleLayer = useRef<{scope: string; id: string} | undefined>(undefined);
  useEffect(() => {
    if (viewScopeId && layerWorkspaceMode === 'edit' && authoringLayer?.visible)
      lastVisibleLayer.current = {scope: viewScopeId, id: authoringLayer.id};
  }, [viewScopeId, layerWorkspaceMode, authoringLayer]);
  const readingContext: ReadingContext | undefined = useMemo(() => {
    const context = readingContextOf(previewReadingPlan);
    if (context?.scope === 'pyramid' && previewReadingPlan && authoredConfig && ws && viewScopeId)
      return withReadingTrail(context, previewReadingPlan, authoredConfig, ws.view.id, viewScopeId, layerVisits);
    const visit = visitAt(layerVisits, layerVisits.length - 1);
    if (
      context &&
      visit?.kind === 'route' &&
      visit.viewScope === viewScopeId &&
      visit.landingDisplayId === previewReadingPlan?.subjectDisplayId
    )
      return {...context, previousRenderId: visit?.renderId};
    return context;
  }, [previewReadingPlan, layerVisits, viewScopeId, authoredConfig, ws?.view.id]);

  return {
    revealedRouteLayer, wholeEditingLayerId, pendingReadingFocus, revealedEditingLayer, versionedDepth,
    canvasReveal, readingSelectedDisplay, rememberedDisplayId, readingRoutes, previousLayerVisit,
    returnDisplayId, previewReadingPlan, editAttention, activePick, displayedPlan, heldPlane, heldReadingFocus,
    authoredSessionLayers, scopedDisplays, temporaryLayers, temporaryLabel, lastVisibleLayer, readingContext
  };
}

export type ReadingPlan = ReturnType<typeof useReadingPlan>;
