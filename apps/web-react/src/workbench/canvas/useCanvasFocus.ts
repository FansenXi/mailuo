import {useLayoutEffect} from 'react';
import {hasVisibleDialog} from '../../useCanvasDialogFocus';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs = Pick<WorkbenchState, 'session' | 'transitions' | 'layers' | 'files' | 'selection' | 'viewport' | 'reader'> &
  Pick<WorkspaceModel, 'views' | 'history' | 'authoredScene'> & {canEditCanvasSelection: boolean; topicDialogOpen: boolean};

export function useCanvasFocus({
  session: {ws, projectReadOnly, pendingResumeFocus, resumeFocusGuard, startPage, projectSessionId},
  transitions: {mode},
  layers: {layerWorkspaceMode, authoringLayerId},
  files: {projectPreparing},
  selection: {selectedNodeRenderId, canvasSelection, canvasSelectionRef},
  viewport: {spatialControls, spatialReady, topicCanvas, displayReveal},
  reader: {previewReading},
  views: {authoredConfig, viewScopeId},
  history: {historyOutcome, historyPending},
  authoredScene: {spatialProjectionPending, authoredCanvas},
  canEditCanvasSelection,
  topicDialogOpen,
}: Inputs) {
  useLayoutEffect(() => {
    const request = pendingResumeFocus.current,
      guard = resumeFocusGuard.current;
    if (!request || !guard) return;
    if (guard.cancelled()) {
      pendingResumeFocus.current = undefined;
      return;
    }
    if (!ws || !viewScopeId) return;
    const chosen = canvasSelectionRef.current;
    if (
      startPage ||
      projectSessionId !== request.session ||
      viewScopeId !== request.scope ||
      ws.view.id !== request.viewId ||
      chosen.length !== 1 ||
      chosen[0]?.recordId !== request.recordId ||
      chosen[0]?.nodeDisplayId !== request.displayId ||
      selectedNodeRenderId !== request.renderId ||
      authoringLayerId !== request.layerId ||
      projectReadOnly ||
      layerWorkspaceMode !== 'edit' ||
      mode !== 'explore' ||
      previewReading ||
      historyOutcome
    ) {
      guard.cancel();
      pendingResumeFocus.current = undefined;
      return;
    }
    if (!authoredConfig) return;
    if (
      !authoredConfig.nodeDisplays.some(
        (node) => node.id === request.displayId && node.entityId === request.recordId && node.layerId === request.layerId,
      )
    ) {
      guard.cancel();
      pendingResumeFocus.current = undefined;
      return;
    }
    if (document.activeElement !== document.body || hasVisibleDialog()) {
      guard.cancel();
      pendingResumeFocus.current = undefined;
      return;
    }
    if (
      !canEditCanvasSelection ||
      !spatialReady ||
      spatialProjectionPending ||
      !authoredCanvas.scene?.graph.nodes.some((node) => node.renderId === request.renderId)
    )
      return;
    const canvas = topicCanvas.current?.querySelector('canvas');
    if (canvas && canvas.getClientRects().length && guard.focus(canvas)) pendingResumeFocus.current = undefined;
  }, [
    startPage,
    projectSessionId,
    viewScopeId,
    ws?.view.id,
    canvasSelection,
    selectedNodeRenderId,
    authoringLayerId,
    projectReadOnly,
    layerWorkspaceMode,
    mode,
    previewReading,
    historyOutcome,
    canEditCanvasSelection,
    spatialReady,
    spatialProjectionPending,
    authoredConfig,
    authoredCanvas.scene,
  ]);
  useLayoutEffect(() => {
    const request = displayReveal.current;
    if (!request) return;
    if (
      request.scope !== viewScopeId ||
      request.renderId !== selectedNodeRenderId ||
      mode !== request.mode ||
      layerWorkspaceMode !== 'edit' ||
      authoredCanvas.error
    ) {
      displayReveal.current = undefined;
      return;
    }
    // Wait for the new occurrence in this view. Never fit the whole map just
    // because one newly created display is beyond the current viewport.
    if (
      topicDialogOpen ||
      historyPending ||
      projectPreparing ||
      spatialProjectionPending ||
      !spatialReady ||
      !authoredCanvas.scene?.graph.nodes.some((n) => n.renderId === request.renderId)
    )
      return;
    if (!spatialControls.current?.revealDisplayInView(request.renderId, request.group, request.previous)) return;
    displayReveal.current = undefined;
    // The first name input unmounts on commit. Leave any newer focus
    // (for example a field clicked while the canvas was loading) alone.
    if (
      !request.focusCanvas ||
      (document.activeElement !== document.body && document.activeElement !== topicCanvas.current?.querySelector('canvas'))
    )
      return;
    const canvas = topicCanvas.current?.querySelector('canvas');
    if (canvas) {
      canvas.tabIndex = 0;
      canvas.focus({preventScroll: true});
    }
  }, [
    topicDialogOpen,
    historyPending,
    projectPreparing,
    viewScopeId,
    mode,
    layerWorkspaceMode,
    spatialReady,
    spatialProjectionPending,
    authoredCanvas.scene,
    authoredCanvas.error,
    selectedNodeRenderId,
  ]);
}
