import {useCallback} from 'react';
import type {CameraState} from './useCameraState.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {SceneNavigator} from './useSceneNavigator.js';

const SEMANTIC_PUBLISH_MS=140;
const SEMANTIC_PUBLISH_RATIO=.015;

type Inputs = {
  cameraState: CameraState;
  canvasSession: CanvasSession;
  sceneNavigator: SceneNavigator;
};

export function useSemanticZoom({
  cameraState: {
    requestedLevelRef, rigRef, detailArmedRef, suppressRemapUntilRef, manualCameraAtRef, motionRef,
    lastSemanticPublishRef,
  },
  canvasSession: {propsRef},
  sceneNavigator: {navigator},
}: Inputs) {
  const requestLevel = useCallback(
    (nextLevel: string, enter: boolean) => {
      if (requestedLevelRef.current === nextLevel) return;
      requestedLevelRef.current = nextLevel;
      const rigInstance = rigRef.current;
      if (!rigInstance) return;
      const now = performance.now();
      if (propsRef.current.temporaryNavigation) {
        // A temporary visit must not replace the user's cross-scale entry or breadcrumb history.
        detailArmedRef.current = enter;
      } else if (enter) {
        navigator.enterDetail(propsRef.current.contextEntryId ?? propsRef.current.selectedId);
        if (propsRef.current.selectedId) navigator.noteFocus(propsRef.current.selectedId);
        navigator.markDetail(true);
        detailArmedRef.current = true;
      } else {
        if (now >= suppressRemapUntilRef.current) {
          const focus = propsRef.current.selectedId;
          const target = focus ? propsRef.current.resolveMacroTarget?.(focus) : undefined;
          const decision = propsRef.current.resolveMacroTarget && !target ? null : navigator.exitRemap(target);
          if (decision) {
            manualCameraAtRef.current = now;
            // An automatic level remap inside the reading preview must not re-level the camera on the user.
            const reading = rigInstance.isReadingView();
            const cameraState = rigInstance.getState();
            rigInstance.animateTo({
              target: decision.focus,
              distance: decision.distance,
              pitch: reading ? cameraState.pitch : motionRef.current.pitchInitial,
              yaw: reading ? cameraState.yaw : 0,
              duration: decision.duration,
            });
          }
        }
        navigator.markDetail(false);
        detailArmedRef.current = false;
      }
      const zoom = rigInstance.getState().zoom;
      lastSemanticPublishRef.current = {zoom, at: now};
      propsRef.current.onSemanticZoom(zoom);
      propsRef.current.onLevelChange(nextLevel);
    },
    [navigator],
  );

  const publishSemanticZoom = useCallback((force = false) => {
    const rigInstance = rigRef.current;
    if (!rigInstance) return;
    const zoom = rigInstance.getState().zoom;
    const now = performance.now();
    const last = lastSemanticPublishRef.current;
    if (!force && now - last.at < SEMANTIC_PUBLISH_MS && rigInstance.isMoving()) return;
    if (!force && Number.isFinite(last.zoom) && Math.abs(zoom - last.zoom) / Math.max(0.2, Math.abs(last.zoom)) < SEMANTIC_PUBLISH_RATIO)
      return;
    lastSemanticPublishRef.current = {zoom, at: now};
    propsRef.current.onSemanticZoom(zoom, rigInstance.isInputMagnification());
  }, []);

  return {requestLevel, publishSemanticZoom};
}

export type SemanticZoom = ReturnType<typeof useSemanticZoom>;
