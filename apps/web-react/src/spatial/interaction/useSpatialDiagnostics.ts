import {useEffect} from 'react';
import {Vector3} from 'three';
import type {SpatialDebugApi} from '../contracts.js';
import {motionStore} from '../motion-config.js';
import type {CanvasSnapshot} from './useCanvasSnapshot.js';
import type {CameraCommands} from './useCameraCommands.js';
import type {DebugControls} from './useDebugControls.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {CameraState} from './useCameraState.js';
import type {OverlayTargets} from './useOverlayTargets.js';
import type {RendererFallback} from './useRendererFallback.js';

type Inputs = {
  canvasSnapshot: CanvasSnapshot;
  cameraCommands: CameraCommands;
  debugControls: DebugControls;
  canvasSession: CanvasSession;
  cameraState: CameraState;
  overlayTargets: OverlayTargets;
  rendererFallback: RendererFallback;
};

export function useSpatialDiagnostics({
  canvasSnapshot: {buildSnapshot},
  cameraCommands: {handleFitMacro, handleEnterDetail, handleZoomTo, handleReturnToEntry, handleFocus},
  debugControls: {handleSetViewOffset, handleSimulateContextLoss},
  canvasSession: {runtimeRef, adapterRef, containerRef, propsRef, errorsRef, debugApiRef},
  cameraState: {rigRef},
  overlayTargets: {screenPositionsRef, probeRef},
  rendererFallback: {reportFallback},
}: Inputs) {
  useEffect(() => {
    const api: SpatialDebugApi = {
      version: 1,
      ready: false,
      mode: '3d',
      snapshot: () => buildSnapshot(),
      actions: {
        fitMacro: handleFitMacro,
        enterDetail: (recordId) => handleEnterDetail(recordId),
        zoomTo: handleZoomTo,
        returnToEntry: handleReturnToEntry,
        focus: handleFocus,
        setMotion: (partial) => {
          motionStore.update(partial);
        },
        setViewOffset: handleSetViewOffset,
        simulateContextLoss: handleSimulateContextLoss,
        setGuides: (visible: boolean) => {
          runtimeRef.current.showGuides = visible;
          runtimeRef.current.requestFrame();
        },
      },
      diagnose: () => {
        const adapterNow = adapterRef.current;
        const rigNow = rigRef.current;
        const container = containerRef.current;
        if (!adapterNow || !rigNow || !container) return null;
        const frames = runtimeRef.current.frames;
        const camera = rigNow.camera;
        const width = Math.max(1, container.clientWidth),
          height = Math.max(1, container.clientHeight);
        const project = (point: readonly number[]) => {
          const vector = new Vector3(point[0]!, point[1]!, point[2]!).project(camera);
          return {x: (vector.x * 0.5 + 0.5) * width, y: (-vector.y * 0.5 + 0.5) * height, inFront: vector.z < 1};
        };
        const nodes = adapterNow.projection.nodes.map((node) => {
          const frame = frames.get(node.renderId);
          const label = screenPositionsRef.current.get(node.renderId);
          return {
            renderId: node.renderId,
            entityId: node.entityId,
            layerId: node.layerId,
            kind: node.kind,
            semanticLevel: node.semanticLevel,
            projectionPosition: node.position,
            frame: frame
              ? {
                  visible: frame.visible,
                  opacity: frame.opacity,
                  weight: frame.weight,
                  position: frame.position,
                  relationEndpoint: !!frame.relationEndpoint,
                }
              : null,
            screen: project(frame?.position ?? node.position),
            labelVisible: !!label?.visible,
          };
        });
        return {
          level: adapterNow.projection.level,
          zoom: rigNow.getState().zoom,
          extraZoom: rigNow.getExtraZoom?.(),
          cameraTarget: rigNow.getState().target,
          layerWeights: [...runtimeRef.current.layerWeights],
          guides: runtimeRef.current.showGuides,
          // Actual GPU reading endpoints (world space) plus the concrete displays they join.
          readingPlanes: adapterNow.readingPlanes?.map(({id, corners}) => ({
            id,
            optics: runtimeRef.current.overheadFocus.get(id),
            corners: corners.map(project),
            worldWidth: Math.hypot(...corners[0].map((v, i) => v - corners[1][i])),
          })),
          readingLinks: runtimeRef.current.readingLinks.map((link) => ({
            layerId: link.layerId,
            fromRenderId: link.fromRenderId,
            toRenderId: link.toRenderId,
            from: link.from,
            to: link.to,
            ...(link.via ? {via: link.via} : {}),
          })),
          readingLayerId: propsRef.current.readingContext?.layerId ?? null,
          readingSubjectRenderId: propsRef.current.readingContext?.subjectRenderId ?? null,
          readingTargetRenderIds: propsRef.current.readingContext ? [...propsRef.current.readingContext.targetRenderIds] : [],
          readingTrail: runtimeRef.current.readingTrail.map(({fromRenderId, toRenderId, from, to}) => ({
            fromRenderId,
            toRenderId,
            from,
            to,
          })),
          trailRenderIds: propsRef.current.readingContext?.trailRenderIds ?? [],
          relatedRenderIds: [...(propsRef.current.readingContext?.relatedRenderIds ?? [])],
          nextRenderId: propsRef.current.readingContext?.nextRenderId ?? null,
          currentFrameSerial: runtimeRef.current.frameSerialFor(adapterNow.projection),
          firstPublishedAt: runtimeRef.current.firstPublishedAtFor(adapterNow.projection),
          nodes,
        };
      },
      hitAt: (x, y) => probeRef.current?.(x, y) ?? null,
      errors: errorsRef.current,
    };
    debugApiRef.current = api;
    (window as unknown as {__spatialDebug?: SpatialDebugApi}).__spatialDebug = api;
    return () => {
      debugApiRef.current = null;
      const globalWindow = window as unknown as {__spatialDebug?: SpatialDebugApi};
      if (globalWindow.__spatialDebug === api) delete globalWindow.__spatialDebug;
    };
  }, [
    buildSnapshot,
    handleEnterDetail,
    handleFitMacro,
    handleFocus,
    handleReturnToEntry,
    handleSetViewOffset,
    handleSimulateContextLoss,
    handleZoomTo,
    reportFallback,
  ]);
}
