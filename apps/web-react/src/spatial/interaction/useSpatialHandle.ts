import {useIllustration} from './useIllustration';
import {openWorkspace, layerMarkers} from './canvas-framing.js';
import {EDIT_REVEAL_INSETS, selectedTitleMargin} from './title-metrics.js';
import {useEffect, useMemo} from 'react';
import type {SpatialHandle} from '../contracts.js';
import {controlRects} from './label-placement.js';
import {visibleAuthoredBranches} from '../authored-edge-visibility.js';
import {captureCanvasPng} from '../canvas-png.js';
import {emptyCameraState} from './camera-defaults.js';
import type {CanvasAdapter} from './useCanvasAdapter.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {OverlayTargets} from './useOverlayTargets.js';
import type {CameraState} from './useCameraState.js';
import type {CameraCommands} from './useCameraCommands.js';
import type {ViewportLayout} from './useViewportLayout.js';
import type {CanvasSnapshot} from './useCanvasSnapshot.js';
import type {DebugControls} from './useDebugControls.js';

type Inputs = {
  canvasAdapter: CanvasAdapter;
  canvasSession: CanvasSession;
  overlayTargets: OverlayTargets;
  cameraState: CameraState;
  cameraCommands: CameraCommands;
  viewportLayout: ViewportLayout;
  canvasSnapshot: CanvasSnapshot;
  debugControls: DebugControls;
};

export function useSpatialHandle({
  canvasAdapter: {adapter},
  canvasSession: {containerRef, glRef, renderSceneRef, propsRef, readyRef, adapterRef, runtimeRef},
  overlayTargets: {screenPositionsRef, authoredEdgeRef},
  cameraState: {rigRef},
  cameraCommands: {
    handleFocus, handleLocate, handleRestoreCamera, handleFitMacro, handleEnterDetail, handleZoomTo,
    handleReturnToEntry, handleScreenAnchorForDisplay,
  },
  viewportLayout: {applyViewOffset},
  canvasSnapshot: {handleSnapshot},
  debugControls: {handleToggleReducedMotion},
}: Inputs) {
  const {capture, request: requestIllustration} = useIllustration();
  // Attention drives both the WebGL ring and contrast of the HTML overlays.
  // Keep the committed projection identity for frame ownership, but omit the
  // editor's attention from both renderers for the exported frame.
  const illustrationAdapter = useMemo(() => {
    if (!capture || !adapter.editAttention) return undefined;
    const {editAttention, ...illustration} = adapter;
    return illustration;
  }, [adapter, capture]);
  const handle = useMemo<SpatialHandle>(
    () => ({
      capturePng: (framing) => {
        const host = containerRef.current,
          gl = glRef.current,
          scene = renderSceneRef.current;
        if (
          !host ||
          !gl ||
          !scene ||
          propsRef.current.projectionPending ||
          (!readyRef.current && !propsRef.current.dormant) ||
          gl.getContext().isContextLost()
        )
          return Promise.reject(Error('画布尚未准备好'));
        const adapter = adapterRef.current;
        const copy = () => {
          if (
            host !== containerRef.current ||
            gl !== glRef.current ||
            adapter !== adapterRef.current ||
            propsRef.current.projectionPending
          )
            throw Error('画布已变化，请重新导出');
          const content =
            framing === 'content' && adapter && !propsRef.current.readingContext
              ? {
                  records: adapter.projection.nodes.filter((n) => n.kind === 'record'),
                  labels: screenPositionsRef.current,
                  edges: authoredEdgeRef.current?.pickGeometry() ?? [],
                }
              : undefined;
          return captureCanvasPng(host, gl.domElement, () => gl.render(scene.scene, scene.camera), content);
        };
        // A topic diagram should read the same when exported from an active
        // authoring selection. Layered reading keeps its authored focus cues.
        return !propsRef.current.readingContext && adapter?.projection.nodes.some((node) => node.topic)
          ? requestIllustration(copy)
          : copy();
      },
      hasDisplayFrame: (renderId) => {
        const scene = adapterRef.current,
          instance = runtimeRef.current;
        return (
          !!scene &&
          !propsRef.current.projectionPending &&
          instance.frameSerialFor(scene.projection) !== null &&
          instance.frames.get(renderId)?.visible === true
        );
      },
      revealDisplayInView: (renderId, group, previous) => {
        const camera = rigRef.current,
          scene = adapterRef.current;
        if (!camera || !scene?.authoredLayers || propsRef.current.projectionPending || propsRef.current.readingContext) return false;
        const node = scene.projection.nodes.find((n) => n.kind === 'record' && n.renderId === renderId);
        if (!node || !scene.projection.layers.some((layer) => layer.id === node.layerId && layer.weightTarget > 0)) return false;
        const parentId = node.topic?.parentRenderId;
        const parent = parentId ? scene.projection.nodes.find((n) => n.renderId === parentId) : undefined;
        const groupNodes = group
          ? scene.projection.nodes.filter((n) => n.kind === 'record' && n.layerId === node.layerId && group.has(n.renderId))
          : [];
        if (group && groupNodes.length !== group.size) return false;
        // An earlier selection is a soft anchor, never a readiness condition:
        // it can have disappeared in the edit that produced the new branch.
        const last =
          previous && parent && previous !== renderId && previous !== parentId
            ? scene.projection.nodes.find(
                (n) => n.renderId === previous && n.layerId === node.layerId && n.topic?.parentRenderId === parentId,
              )
            : undefined;
        const peers = groupNodes.filter((n) => n !== node && n !== parent && n !== last);
        const label = scene.labels.get(renderId)?.label ?? '';
        const margin = selectedTitleMargin(label, !!node.topic && !node.topic.parentRenderId, camera.getVisibleViewport().width);
        const context = parent ? {...EDIT_REVEAL_INSETS, markers: layerMarkers(scene, node.layerId)} : undefined;
        const protectedPoints = [
          ...(parent ? [parent.position] : []),
          ...(last ? [last.position] : []),
          ...peers.map((peer) => peer.position),
        ];
        camera.revealOutside(node.position, controlRects(camera.element, false), margin, protectedPoints, context);
        return true;
      },
      focus: handleFocus,
      locate: handleLocate,
      listVisibleRelations: () => {
        const scene = adapterRef.current?.projection;
        if (!scene) return [];
        const layers = new Set(scene.layers.filter((layer) => layer.weightTarget > 0).map((layer) => layer.id));
        const nodes = new Set(scene.nodes.filter((node) => layers.has(node.layerId)).map((node) => node.renderId));
        const edges = scene.edges.filter((edge) => edge.endpointRenderIds.every((renderId) => nodes.has(renderId)));
        return adapterRef.current?.authoredLayers ? visibleAuthoredBranches(edges) : edges;
      },
      restoreCamera: handleRestoreCamera,
      openEditingView: () => {
        const camera = rigRef.current,
          scene = adapterRef.current;
        if (!camera || !scene) return;
        // Switching from the reader opens editor panels in the same commit.
        // ResizeObserver still describes the previous, wider aperture here.
        applyViewOffset();
        openWorkspace(camera, scene, propsRef.current.focusLayerId, propsRef.current.selectedNodeRenderId);
      },
      fitMacro: handleFitMacro,
      enterDetail: handleEnterDetail,
      zoomTo: handleZoomTo,
      returnToEntry: handleReturnToEntry,
      cameraState: () => rigRef.current?.getState() ?? emptyCameraState(),
      snapshot: handleSnapshot,
      screenAnchorForDisplay: handleScreenAnchorForDisplay,
      toggleReducedMotion: handleToggleReducedMotion,
    }),
    [
      requestIllustration,
      applyViewOffset,
      handleFocus,
      handleLocate,
      handleRestoreCamera,
      handleFitMacro,
      handleEnterDetail,
      handleZoomTo,
      handleReturnToEntry,
      handleSnapshot,
      handleScreenAnchorForDisplay,
      handleToggleReducedMotion,
    ],
  );

  useEffect(() => {
    propsRef.current.handleRef.current = handle;
    return () => {
      if (propsRef.current.handleRef.current === handle) propsRef.current.handleRef.current = null;
    };
  }, [handle]);

  return {capture, illustrationAdapter};
}
