import {useEffect} from 'react';
import type {WorkbenchState} from '../useWorkbenchState';
import type {Views} from '../layers/useViews';
import type {AuthoredScene} from './useAuthoredScene';
import type {Scene} from './useScene';

type Inputs =
  Pick<WorkbenchState, 'viewport' | 'layers' | 'reader' | 'selection'> &
  {views: Views; authoredScene: AuthoredScene; scene: Scene};

export function useCamera({
  viewport: {openEditingView, spatialReady, spatialControls, pendingWorkCamera, setZoom, pendingPanelFocus},
  layers: {layerWorkspaceMode},
  reader: {previewReading},
  selection: {selected},
  views: {viewScopeId},
  authoredScene: {spatialProjectionPending, authoredCanvas},
  scene: {projection},
}: Inputs) {
  useEffect(() => {
    if (openEditingView.current !== viewScopeId) {
      openEditingView.current = undefined;
      return;
    }
    if (
      !openEditingView.current ||
      layerWorkspaceMode !== 'edit' ||
      !spatialReady ||
      spatialProjectionPending ||
      !spatialControls.current
    )
      return;
    openEditingView.current = undefined;
    spatialControls.current.openEditingView();
  }, [viewScopeId, layerWorkspaceMode, spatialReady, spatialProjectionPending]);
  useEffect(() => {
    const pending = pendingWorkCamera.current;
    if (!pending) return;
    if (pending.viewScope !== viewScopeId) {
      pendingWorkCamera.current = undefined;
      return;
    }
    if (
      !spatialReady ||
      spatialProjectionPending ||
      !spatialControls.current ||
      !authoredCanvas.scene ||
      pending.reading !== previewReading?.scope
    )
      return;
    pendingWorkCamera.current = undefined;
    spatialControls.current.restoreCamera(pending.camera);
    setZoom(pending.camera.zoom);
  }, [viewScopeId, spatialReady, spatialProjectionPending, authoredCanvas.scene, previewReading?.scope]);
  useEffect(() => {
    const id = pendingPanelFocus.current;
    if (!id || id !== selected || !spatialReady || !projection?.nodes.some((node) => node.entityId === id)) return;
    pendingPanelFocus.current = undefined;
    spatialControls.current?.focus(id);
  }, [selected, projection, spatialReady]);
}
