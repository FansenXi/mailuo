import {useCallback} from 'react';
import type {SpatialRuntimeSnapshot} from '../contracts.js';
import {emptyCameraState} from './camera-defaults.js';
import {emptyFrameStats, type DebugSnapshot} from './frame-diagnostics.js';
import type {CameraState} from './useCameraState.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {OverlayTargets} from './useOverlayTargets.js';
import type {SceneNavigator} from './useSceneNavigator.js';

type Inputs = {
  cameraState: CameraState;
  canvasSession: CanvasSession;
  overlayTargets: OverlayTargets;
  sceneNavigator: SceneNavigator;
};

export function useCanvasSnapshot({
  cameraState: {rigRef},
  canvasSession: {adapterRef, runtimeRef, propsRef, errorsRef, containerRef},
  overlayTargets: {visibleLabelsRef},
  sceneNavigator: {navigator},
}: Inputs) {
  const buildSnapshot = useCallback((): DebugSnapshot | null => {
    const rigInstance = rigRef.current;
    const currentAdapter = adapterRef.current;
    const instance = runtimeRef.current;
    if (!rigInstance || !currentAdapter) return null;
    const projection = currentAdapter.projection;
    const camera = rigInstance.getState();
    let visibleNodes = 0;
    if (instance.frames.size > 0) {
      // Count only frames belonging to the *current* projection: the scene keeps fading-out frames from the
      // previous layer alive for a short transition, and they must not inflate the snapshot's node count.
      for (const node of projection.nodes) {
        const frame = instance.frames.get(node.renderId);
        if (frame && frame.visible) visibleNodes++;
      }
    } else {
      visibleNodes = projection.nodes.length;
    }
    let activeEdgeCount = 0,
      contextEdges = 0,
      defaultEdges = 0;
    for (const edge of projection.edges) {
      if (edge.state === 'active') activeEdgeCount++;
      else if (edge.state === 'context') contextEdges++;
      else defaultEdges++;
    }
    return {
      mode: '3d',
      quality: propsRef.current.qualityTier,
      camera,
      level: propsRef.current.level,
      zoom: camera.zoom,
      visibleNodes,
      visibleEdges: instance.metrics.edges > 0 ? instance.metrics.edges : projection.edges.length,
      labels: visibleLabelsRef.current,
      selectedId: propsRef.current.selectedId,
      activeEdgeCount,
      edgeStates: {active: activeEdgeCount, context: contextEdges, default: defaultEdges},
      layers: projection.layers.map((layer) => ({
        id: layer.id,
        weight: instance.layerWeights.get(layer.id) ?? layer.weightTarget,
      })),
      navigation: navigator.snapshot(),
      stats: instance.stats,
      metrics: {...instance.metrics, labels: visibleLabelsRef.current},
      errors: [...errorsRef.current, ...instance.errors],
      viewOffset: rigInstance.getVisibleViewport(),
      viewOffsetPixels: rigInstance.getViewOffsetPixels(),
      // A wheel/drag can still change the next frame after a cinematic move
      // has ended. Report settled only when the rig no longer requests frames.
      animating: rigInstance.isMoving(),
      projectionLevel: adapterRef.current?.projection.level ?? null,
      viewport: {width: containerRef.current?.clientWidth ?? 1, height: containerRef.current?.clientHeight ?? 1},
      sceneFrameCount: instance.frames.size,
    };
  }, [navigator]);

  const handleSnapshot = useCallback((): SpatialRuntimeSnapshot => {
    const snapshot = buildSnapshot();
    if (snapshot) return snapshot;
    return {
      mode: '3d',
      quality: propsRef.current.qualityTier,
      camera: rigRef.current?.getState() ?? emptyCameraState(),
      level: propsRef.current.level,
      zoom: rigRef.current?.getState().zoom ?? 0.52,
      visibleNodes: 0,
      visibleEdges: 0,
      labels: 0,
      selectedId: propsRef.current.selectedId,
      activeEdgeCount: 0,
      edgeStates: {active: 0, context: 0, default: 0},
      layers: [],
      navigation: navigator.snapshot(),
      stats: emptyFrameStats(),
      metrics: {nodes: 0, edges: 0, labels: 0, drawCalls: 0, triangles: 0},
      errors: [...errorsRef.current],
    };
  }, [buildSnapshot, navigator]);

  return {buildSnapshot, handleSnapshot};
}

export type CanvasSnapshot = ReturnType<typeof useCanvasSnapshot>;
