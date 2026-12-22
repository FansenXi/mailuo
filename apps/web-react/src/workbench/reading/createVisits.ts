import type {AuthoredViewNodeDisplay} from '../../../../../packages/core-model/src/index.js';
import {selectWorkspaceView} from '../../workspace';
import {readingLayerLabel} from '../../reading-views';
import {overviewReading, layeredReading, type ReadingScope} from '../../preview-reading';
import {pushVisit, takeVisits, visitAt, filterVisits} from '../../visit-stack';
import type {CameraStateSnapshot as SpatialCameraSnapshot} from '../../spatial/contracts';
import type {LayerCamera, VisitFrame, LayerVisit} from './visit-types';
import {workspaceViewScope} from '../project/view-scope';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {Availability} from '../project/createAvailability';

type Inputs =
  Pick<WorkbenchState,
    'selection' | 'searchForm' | 'dock' | 'reader' | 'session' | 'layers' | 'viewport' | 'catalog' |
    'feedback' | 'lineSelection' | 'deletion'
  > &
  Pick<WorkspaceModel, 'authoredScene' | 'selectedItems' | 'views' | 'readingPlan' | 'travel'> &
  Pick<EditOperations, 'layerFocus' | 'openProject'> &
  {availability: Availability};

export function createVisits({
  selection: {canvasSelectionRef, selectedNodeRenderId, selected, canvasSelectionScope, replaceSelection},
  searchForm: {lookupOrigin, search, searchPicked, setPendingSearchEnter, setSearch, setSearchPicked},
  dock: {dockTab, setDockTab},
  reader: {previewReading, expandedSummary, showReadingDock, setPick, setPreviewReading, setExpandedSummary},
  session: {ws, workspaceCacheKey, projectSessionId, setViewWorkspace},
  layers: {
    layerWorkspaceMode, focusContextRenderIds, setLayerVisits, setFocusContextRenderIds, pendingLayerFocus,
    pendingLayerReturn, pendingAuthoringLayerFocus, skipAuthoringFocus, setAuthoringLayerId, setEditingReveal,
    setRouteReveal, layerVisits
  },
  viewport: {spatialControls, spatialReady},
  catalog: {snapshot},
  feedback: {setNotice},
  lineSelection: {clearRelationSelection},
  deletion: {setDeletePrompt},
  authoredScene: {authoredCanvas, spatialProjectionPending},
  selectedItems: {selectedNodeDisplay},
  views: {authoringLayer, viewScopeId},
  readingPlan: {
    wholeEditingLayerId, revealedRouteLayer, readingSelectedDisplay, heldReadingFocus, returnDisplayId,
    heldPlane, activePick
  },
  travel: {canTravelLayer, nextNode},
  layerFocus: {focusLayerForTarget, enterPreviewReadingLayer},
  openProject: {restoreReadingPick},
  availability: {canReturn},
}: Inputs) {
  function routeContextIds(sourceRenderId: string | undefined) {
    const ids = new Set<string>();
    for (const item of canvasSelectionRef.current) if (item.renderId) ids.add(item.renderId);
    if (sourceRenderId) ids.add(sourceRenderId);
    if (sourceRenderId) {
      for (const edge of authoredCanvas.scene?.graph.edges ?? [])
        if (edge.source === sourceRenderId || edge.target === sourceRenderId) {
          if (edge.source) ids.add(edge.source);
          if (edge.target) ids.add(edge.target);
        }
    }
    return ids;
  }
  function visitFrame(viewScope: string, camera: LayerCamera, fromSearch = false): VisitFrame {
    const origin = lookupOrigin.current;
    const dock =
      fromSearch && origin?.viewScope === viewScope && origin.renderId === selectedNodeRenderId ? origin.dock : {search, dockTab};
    const location =
      previewReading &&
      readingLayerLabel(ws!.view, selectedNodeDisplay?.layerId ?? authoringLayer?.id ?? '', selectedNodeDisplay?.nodeDisplayId);
    return {
      viewScope,
      viewId: ws!.view.id,
      reader: previewReading,
      location,
      expanded: !!selectedNodeRenderId && expandedSummary === selectedNodeRenderId,
      recordId: selected,
      renderId: selectedNodeRenderId,
      layerId: authoringLayer?.id ?? '',
      camera,
      selection: canvasSelectionRef.current,
      searchPicked,
      wholeEditingLayerId,
      revealedLayerId: revealedRouteLayer,
      sourceDisplayId: readingSelectedDisplay?.id ?? selectedNodeDisplay?.nodeDisplayId,
      focus: heldReadingFocus(),
      ...(layerWorkspaceMode === 'preview' ? {dock, focusContextRenderIds} : {}),
    };
  }
  function rememberVisit(visit: LayerVisit) {
    lookupOrigin.current = undefined;
    setPendingSearchEnter(undefined);
    // The reader owns one stack across views. Editor history stays view-local.
    setLayerVisits((previous) => {
      return pushVisit(visit.reader ? previous : filterVisits(previous, (item) => item.viewScope === visit.viewScope), visit);
    });
  }
  function inspectReadingDisplay(
    node: Pick<AuthoredViewNodeDisplay, 'id' | 'layerId'> | undefined,
    fromSearch: boolean,
    picked: boolean,
  ) {
    const spatial = spatialControls.current;
    if (
      !viewScopeId ||
      previewReading?.viewScope !== viewScopeId ||
      !canTravelLayer('reading-selection') ||
      !spatialReady ||
      !spatial ||
      spatialProjectionPending
    )
      return false;
    // A different occurrence is a new stop, even on the same layer.
    // Repeated picks, the second half of a double-click and an empty
    // canvas must never add a duplicate or a synthetic return path.
    if (readingSelectedDisplay && readingSelectedDisplay.id !== node?.id) {
      const frame = visitFrame(viewScopeId, {mode: '3d', state: spatial.cameraState()}, fromSearch);
      const step = picked && !fromSearch && layeredReading(previewReading.scope) && node && node.id === nextNode?.id;
      rememberVisit(
        step
          ? {...frame, kind: 'route', direction: 'enter', landingDisplayId: node.id}
          : {...frame, kind: fromSearch ? 'lookup' : 'inspect'},
      );
    } else {
      lookupOrigin.current = undefined;
      // Re-selecting the occurrence just cleared resumes it. Going up
      // again should lead to the stop before it, never to itself.
      if (!readingSelectedDisplay && node && node.id === returnDisplayId)
        setLayerVisits((previous) => takeVisits(previous, previous.length - 1));
    }
    if (!node) {
      setFocusContextRenderIds(undefined);
      return true;
    }
    focusLayerForTarget(node.layerId);
    if (fromSearch) {
      showReadingDock('details', true);
      if (overviewReading(previewReading.scope)) spatial.fitMacro();
    }
    return true;
  }
  function followLayerRoute(
    node: AuthoredViewNodeDisplay,
    direction: 'enter' | 'exit',
    requestedZoom?: number,
    departure?: SpatialCameraSnapshot,
  ) {
    // An explicit reading click replaces a relation inspector as any node click does.
    // Wheel navigation still requires an unobstructed canvas.
    const replace = layerWorkspaceMode === 'preview' && requestedZoom === undefined ? 'reading-selection' : undefined;
    if (
      !canTravelLayer(replace) ||
      !viewScopeId ||
      !snapshot?.records.has(node.entityId) ||
      pendingLayerFocus.current ||
      pendingLayerReturn.current
    )
      return;
    const spatial = spatialControls.current;
    // The current camera still supplies the landing anchor. History remembers the frame
    // the reader left, before continuous wheel input zoomed it to the edge of the layer.
    const camera = spatial ? {mode: '3d' as const, state: departure ?? spatial.cameraState()} : undefined;
    if (!camera) {
      setNotice('画布正在准备，请稍后继续。');
      return;
    }
    if (heldPlane && node.id === readingSelectedDisplay?.id) {
      // The pick already recorded the departure. Releasing the held plane
      // lets the usual layer transition run without adding a second stop.
      setPick(undefined);
      return;
    }
    const sourceRenderId = selectedNodeDisplay?.renderId;
    const current = visitFrame(viewScopeId, camera);
    rememberVisit({...current, kind: 'route', direction, landingDisplayId: node.id});
    pendingLayerFocus.current = {
      viewScope: viewScopeId,
      layerId: node.layerId,
      sourceLayerId: selectedNodeDisplay?.layerId ?? current.layerId,
      nodeDisplayId: node.id,
      direction,
      zoom: requestedZoom,
      anchor: sourceRenderId ? spatial?.screenAnchorForDisplay(sourceRenderId) : undefined,
    };
    pendingAuthoringLayerFocus.current = undefined;
    skipAuthoringFocus.current = true;
    setFocusContextRenderIds(routeContextIds(sourceRenderId));
    setAuthoringLayerId(node.layerId);
    setEditingReveal(undefined);
    setRouteReveal({viewScope: viewScopeId, layerId: node.layerId});
    enterPreviewReadingLayer(node.layerId);
    clearRelationSelection();
    setDeletePrompt(undefined);
  }
  function returnToPreviousLayerVisit() {
    returnToVisit(layerVisits.length - 1);
  }
  function returnToVisit(index: number) {
    const previousLayerVisit = visitAt(layerVisits, index);
    if (
      !canReturn ||
      !previousLayerVisit ||
      !ws ||
      !previousLayerVisit.layerId ||
      pendingLayerFocus.current ||
      pendingLayerReturn.current
    )
      return;
    const target = selectWorkspaceView(ws, previousLayerVisit.viewId);
    const scope = workspaceViewScope(workspaceCacheKey, projectSessionId, target);
    if (scope !== previousLayerVisit.viewScope) return;
    if (target !== ws) {
      if (!previewReading || !previousLayerVisit.reader) return;
      setViewWorkspace(target);
      canvasSelectionScope.current = scope;
    }
    lookupOrigin.current = undefined;
    setPendingSearchEnter(undefined);
    if (previousLayerVisit.dock) {
      setSearch(previousLayerVisit.dock.search);
      setDockTab(previousLayerVisit.dock.dockTab);
    }
    pendingAuthoringLayerFocus.current = undefined;
    skipAuthoringFocus.current = true;
    setPick(undefined);
    if (previousLayerVisit.reader)
      restoreReadingPick(scope, target, previousLayerVisit.reader.scope, previousLayerVisit.focus, previousLayerVisit.selection);
    pendingLayerReturn.current = previousLayerVisit;
    setLayerVisits((previous) => takeVisits(previous, index));
    setFocusContextRenderIds(previousLayerVisit.focusContextRenderIds);
    setAuthoringLayerId(previousLayerVisit.layerId);
    setEditingReveal(
      previousLayerVisit.wholeEditingLayerId ? {viewScope: scope, layerId: previousLayerVisit.wholeEditingLayerId} : undefined,
    );
    setRouteReveal(previousLayerVisit.revealedLayerId ? {viewScope: scope, layerId: previousLayerVisit.revealedLayerId} : undefined);
    replaceSelection(previousLayerVisit.selection);
    setSearchPicked(previousLayerVisit.searchPicked);
    // Within a view, keep the reader's current panel choices. A different
    // view brings back its own panel layout along with its saved camera.
    const reader = previousLayerVisit.reader;
    if (reader)
      setPreviewReading(
        previewReading?.viewScope === reader.viewScope ? {...previewReading, scope: reader.scope, layerId: reader.layerId} : reader,
      );
    setExpandedSummary(previousLayerVisit.expanded ? previousLayerVisit.renderId : undefined);
    clearRelationSelection();
    setDeletePrompt(undefined);
  }
  function chooseReadingScope(scope: ReadingScope) {
    if (!previewReading || pendingLayerFocus.current || pendingLayerReturn.current) return;
    if (previewReading.scope === scope) {
      if (scope === 'focus' && activePick?.held && activePick.held.subjectDisplayId !== readingSelectedDisplay?.id) {
        const spatial = spatialControls.current;
        if (!viewScopeId || !spatial || !spatialReady || spatialProjectionPending || !canTravelLayer('reading-selection')) return;
        rememberVisit({...visitFrame(viewScopeId, {mode: '3d', state: spatial.cameraState()}), kind: 'inspect'});
        clearRelationSelection();
        setPick(undefined);
      }
      return;
    }
    clearRelationSelection();
    setPick(undefined);
    setPreviewReading({...previewReading, scope});
  }

  return {
    visitFrame, rememberVisit, inspectReadingDisplay, followLayerRoute, returnToPreviousLayerVisit,
    returnToVisit, chooseReadingScope
  };
}

export type Visits = ReturnType<typeof createVisits>;
