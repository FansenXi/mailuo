import {publishCanvasFrame} from '../canvas-frames';
import {useCallback, useLayoutEffect, useRef} from 'react';
import type {Vec3} from '../../../../../packages/spatial-engine/src/index.js';
import type {FrameStats, SceneMetrics, SpatialAdapterResult, SpatialCanvasProps} from '../contracts.js';
import {emptyFrameStats} from './frame-diagnostics.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {CameraState} from './useCameraState.js';
import type {CanvasAdapter} from './useCanvasAdapter.js';
import type {SceneTransition} from './useSceneTransition.js';
import type {SemanticZoom} from './useSemanticZoom.js';

const STATS_PUBLISH_MS=1000;

type Inputs = {
  canvasSession: CanvasSession;
  cameraState: CameraState;
  canvasAdapter: CanvasAdapter;
  sceneTransition: SceneTransition;
  semanticZoom: SemanticZoom;
};

export function useFramePublication(props: SpatialCanvasProps, {
  canvasSession: {readyRef, adapterRef, debugApiRef, propsRef, runtimeRef, containerRef, meterRef},
  cameraState: {rigRef, fittedRigRef, levelRef, detailLevelRef, detailArmedRef, overviewLevelRef},
  canvasAdapter: {adapter},
  sceneTransition: {presentedScopeRef, setPresentedScope},
  semanticZoom: {requestLevel, publishSemanticZoom},
}: Inputs) {
  const sceneStatsRef = useRef<FrameStats | null>(null);
  const lastStatsPublishRef = useRef(0);
  const frameCountRef = useRef(0);

  const markReady = useCallback(() => {
    if (readyRef.current || !rigRef.current || fittedRigRef.current !== rigRef.current || !adapterRef.current) return;
    readyRef.current = true;
    const api = debugApiRef.current;
    if (api) api.ready = true;
    propsRef.current.onReady?.();
  }, []);

  /** Live world positions of concrete display render ids, falling back to their latest projected position. */
  const framingPositions = useCallback((renderIds?: readonly string[]): Vec3[] => {
    if (!renderIds?.length) return [];
    const points: Vec3[] = [];
    for (const renderId of renderIds) {
      const live = runtimeRef.current.frames.get(renderId)?.position;
      if (live) {
        points.push(live);
        continue;
      }
      const projected = adapterRef.current?.projection.nodes.find((item) => item.renderId === renderId)?.position;
      if (projected) points.push(projected);
    }
    return points;
  }, []);

  const pendingPresentation = useRef<number | null>(null);
  // A newer projection may replace the adapter even before the next paint
  // of the same view. Cancel that callback so a stale frame cannot unlock it.
  useLayoutEffect(
    () => () => {
      if (pendingPresentation.current !== null) cancelAnimationFrame(pendingPresentation.current);
      pendingPresentation.current = null;
    },
    [adapter, props.viewScopeId, props.projectionPending, props.dormant],
  );

  const onFrame = useCallback(
    (dtSeconds: number, scene: SpatialAdapterResult) => {
      // Only a matching frame can publish readiness, update semantic zoom
      // or retire the marker for an in-flight creation.
      const rigInstance = rigRef.current;
      const currentAdapter = adapterRef.current;
      const instance = runtimeRef.current;
      if (!rigInstance || !currentAdapter || propsRef.current.dormant || !instance.ownsFrame(scene, currentAdapter)) return false;
      const scope = propsRef.current.viewScopeId;
      if (!propsRef.current.projectionPending && scope !== presentedScopeRef.current && pendingPresentation.current === null) {
        // R3F invokes frame callbacks before drawing. Reveal on the next frame.
        pendingPresentation.current = requestAnimationFrame(() => {
          pendingPresentation.current = null;
          const current = propsRef.current;
          if (
            !current.dormant &&
            !current.projectionPending &&
            current.viewScopeId === scope &&
            adapterRef.current === currentAdapter &&
            instance.ownsFrame(scene, currentAdapter)
          ) {
            setPresentedScope(scope);
          }
        });
      }
      if (scope === presentedScopeRef.current && containerRef.current?.inert) containerRef.current.inert = false;
      publishCanvasFrame(propsRef.current.handleRef);
      frameCountRef.current++;
      meterRef.current?.mark(dtSeconds * 1000);
      const cameraState = rigInstance.getState();
      const now = performance.now();
      if (fittedRigRef.current === rigInstance && currentAdapter.semantic.detailTiers.length > 0) {
        const level = levelRef.current;
        if (level !== detailLevelRef.current && cameraState.zoom >= currentAdapter.semantic.enterZoom) {
          requestLevel(detailLevelRef.current, true);
        } else if (level === detailLevelRef.current && detailArmedRef.current && cameraState.zoom <= currentAdapter.semantic.exitZoom) {
          requestLevel(overviewLevelRef.current, false);
        }
      }
      publishSemanticZoom();
      if (now - lastStatsPublishRef.current >= STATS_PUBLISH_MS) {
        lastStatsPublishRef.current = now;
        const sceneStats = sceneStatsRef.current;
        const stats = sceneStats ?? meterRef.current?.compute() ?? emptyFrameStats();
        instance.stats = stats;
        propsRef.current.onStats?.(stats);
      }
      markReady();
      return true;
    },
    [markReady, publishSemanticZoom, requestLevel],
  );

  const handleFrameStats = useCallback((stats: FrameStats) => {
    sceneStatsRef.current = stats;
    runtimeRef.current.stats = stats;
  }, []);

  const handleMetrics = useCallback((metrics: SceneMetrics) => {
    runtimeRef.current.metrics = {...metrics};
  }, []);

  return {framingPositions, onFrame, handleFrameStats, handleMetrics};
}

export type FramePublication = ReturnType<typeof useFramePublication>;
