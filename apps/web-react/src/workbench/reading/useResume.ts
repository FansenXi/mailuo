import {useEffect} from 'react';
import {captureComparison} from '../../comparison-place';
import {rememberWorkLocation, rememberWorkCamera, maxReadingVisits, type ReadingResume} from '../../work-location';
import {nodeDisplayRenderId} from '../../preview-reading';
import {visitsArray} from '../../visit-stack';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {ConnectionStyle} from '../layers/useConnectionStyle';

type Inputs =
  Pick<WorkbenchState, 'reader' | 'dock' | 'layers' | 'session' | 'selection' | 'searchForm' | 'viewport'> &
  Pick<WorkspaceModel, 'views' | 'readingPlan' | 'readingSelection' | 'tools' | 'history' | 'authoredScene'> &
  {connectionStyle: ConnectionStyle};

export function useResume({
  reader: {previewReading, comparisonBody, detailsOpen},
  dock: {dockTab},
  layers: {layerVisits},
  session: {ws, projectSessionId, projectReadOnly, startPage, workspaceCacheKey},
  selection: {canvasSelection, selected},
  searchForm: {reveal},
  viewport: {pendingWorkCamera, spatialReady, spatialControls},
  views: {viewScopeId, authoredConfig},
  readingPlan: {heldReadingFocus, rememberedDisplayId, activePick},
  readingSelection: {partner},
  tools: {canvasLinkMode},
  history: {historyOutcome},
  authoredScene: {spatialProjectionPending, versionedCanvas},
  connectionStyle: {appearance, readingRelation},
}: Inputs) {
  function currentReadingState() {
    if (!previewReading) return;
    return {
      layerId: previewReading.layerId,
      hierarchy: previewReading.hierarchy,
      details: previewReading.details === true,
      dockTab,
      ...(appearance && readingRelation ? {line: {id: appearance.id, relationId: appearance.relationId}} : {}),
    };
  }
  function readingResume(onExit = false): ReadingResume | undefined {
    if (!previewReading || previewReading.viewScope !== viewScopeId) return;
    const focus = heldReadingFocus();
    const visits: ReadingResume['visits'] = [];
    for (const v of visitsArray(layerVisits, maxReadingVisits)) {
      if (!v.reader || !v.layerId) continue;
      visits.push({
        viewId: v.viewId,
        displayId: v.sourceDisplayId,
        recordId: v.recordId,
        layerId: v.layerId,
        scope: v.reader.scope,
        hierarchy: v.reader.hierarchy,
        details: v.reader.details === true,
        expanded: v.expanded === true,
        camera: v.camera.state,
        kind: v.kind,
        ...(v.kind === 'route' ? {direction: v.direction, landingDisplayId: v.landingDisplayId} : {}),
        ...(v.focus ? {focus: v.focus} : {}),
        ...(v.dock ? {dockTab: v.dock.dockTab} : {}),
      });
    }
    const body = comparisonBody.current;
    if (onExit && body && partner && ws && detailsOpen) {
      const peer = authoredConfig?.nodeDisplays.find(
        (n) => n.entityId === partner.recordId && nodeDisplayRenderId(ws.view.id, n.id) === partner.renderId,
      );
      if (peer) return {focus, visits, comparison: captureComparison(body, peer.entityId, peer.id)};
    }
    return {focus, visits};
  }
  useEffect(() => {
    if (
      !projectSessionId ||
      projectReadOnly ||
      startPage ||
      workspaceCacheKey !== `remote:${projectSessionId}` ||
      !ws ||
      !rememberedDisplayId ||
      canvasSelection.length !== 1 ||
      canvasLinkMode ||
      reveal ||
      historyOutcome ||
      (previewReading && previewReading.viewScope !== viewScopeId)
    )
      return;
    rememberWorkLocation(projectSessionId, {
      workspaceId: ws.id,
      viewId: ws.view.id,
      displayId: rememberedDisplayId,
      recordId: selected,
      reading: previewReading?.scope,
      readingResume: readingResume(),
      readingState: currentReadingState(),
    });
  }, [
    projectSessionId,
    projectReadOnly,
    startPage,
    workspaceCacheKey,
    ws?.id,
    ws?.view.id,
    rememberedDisplayId,
    canvasSelection.length,
    canvasLinkMode,
    !!reveal,
    !!historyOutcome,
    selected,
    previewReading?.scope,
    previewReading?.viewScope,
    previewReading?.layerId,
    previewReading?.hierarchy,
    previewReading?.details,
    viewScopeId,
    layerVisits,
    activePick?.held?.subjectDisplayId,
  ]);
  function saveWorkCamera() {
    if (
      !projectSessionId ||
      projectReadOnly ||
      startPage ||
      !ws ||
      workspaceCacheKey !== `remote:${projectSessionId}` ||
      reveal ||
      historyOutcome ||
      spatialProjectionPending ||
      pendingWorkCamera.current ||
      !spatialReady
    )
      return;
    const camera = spatialControls.current?.cameraState();
    if (!camera) return;
    versionedCanvas.saveArrangement();
    const displayId = canvasSelection.length === 1 && !canvasLinkMode ? rememberedDisplayId : undefined;
    if (previewReading || displayId)
      rememberWorkLocation(projectSessionId, {
        workspaceId: ws.id,
        viewId: ws.view.id,
        displayId,
        recordId: displayId ? selected : undefined,
        reading: previewReading?.scope,
        camera,
        readingState: currentReadingState(),
        readingResume: readingResume(true),
      });
    else rememberWorkCamera(projectSessionId, ws.id, ws.view.id, undefined, camera);
  }
  useEffect(() => {
    window.addEventListener('pagehide', saveWorkCamera);
    return () => window.removeEventListener('pagehide', saveWorkCamera);
  });

  return {saveWorkCamera};
}

export type Resume = ReturnType<typeof useResume>;
