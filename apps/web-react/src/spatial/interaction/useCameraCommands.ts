import {fitCanvas} from './canvas-framing.js';
import {useCallback} from 'react';
import {distanceForSemanticZoom} from '../../../../../packages/spatial-engine/src/index.js';
import type {Vec3} from '../../../../../packages/spatial-engine/src/index.js';
import type {CameraStateSnapshot} from '../contracts.js';
import {readingStop} from '../pyramid.js';
import {layeredReading, spatialReading, overviewReading} from '../../preview-reading.js';
import {resolveScreenAnchor} from '../anchor.js';
import type {CameraState} from './useCameraState.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {SceneNavigator} from './useSceneNavigator.js';
import type {ReadingCamera} from './useReadingCamera.js';
import type {FramePublication} from './useFramePublication.js';

const clamp=(value:number,min:number,max:number)=>value<min?min:value>max?max:value;

type Inputs = {
  cameraState: CameraState;
  canvasSession: CanvasSession;
  sceneNavigator: SceneNavigator;
  readingCamera: ReadingCamera;
  framePublication: FramePublication;
};

export function useCameraCommands({
  cameraState: {
    suppressRemapUntilRef, requestedRatio, manualCameraAtRef, rigRef, motionRef, userInteractedRef,
    levelRef, overviewLevelRef, detailArmedRef, lastSemanticPublishRef, pendingDetailFocusRef,
  },
  canvasSession: {adapterRef, propsRef, runtimeRef},
  sceneNavigator: {navigator},
  readingCamera: {frameFocus, spaceVisit},
  framePublication: {framingPositions},
}: Inputs) {
  const suppressRemapFor = useCallback((durationMs: number) => {
    suppressRemapUntilRef.current = performance.now() + Math.max(0, durationMs) + 300;
  }, []);

  const handleFitMacro = useCallback(() => {
    requestedRatio.current = 1;
    manualCameraAtRef.current = performance.now();
    const rigInstance = rigRef.current;
    const currentAdapter = adapterRef.current;
    if (!rigInstance || !currentAdapter?.macroBounds) return;
    const reading = propsRef.current.readingContext;
    // The editor's explicit fit is a framing command. Do not run the
    // return-from-detail flight or block the next edit for its duration.
    const duration = currentAdapter.authoredLayers && !reading && !rigInstance.isReadingView() ? 0 : motionRef.current.detailExitMs;
    suppressRemapFor(duration);
    navigator.markDetail(false);
    runtimeRef.current.emphasizedIds.clear();
    if (reading && layeredReading(reading.scope)) {
      rigInstance.restore({...rigInstance.snapshot(), ...readingStop(currentAdapter.readingPlanes ?? [], reading.layerId)}, duration);
      return;
    }
    if (overviewReading(reading?.scope) || (reading?.scope === 'focus' && reading.subjectRenderId)) {
      frameFocus(rigInstance, duration);
      return;
    }
    if (currentAdapter.authoredLayers && !reading) userInteractedRef.current = true;
    fitCanvas(rigInstance, currentAdapter, duration, reading?.scope === 'space');
  }, [navigator, suppressRemapFor, frameFocus]);

  /** Research-layer target precomputed from the bundle anchors so entering needs only one animation. */
  const detailFocusFor = useCallback((entryMacroId: string, _recordId?: string): Vec3 | null => {
    const currentAdapter = adapterRef.current;
    if (!currentAdapter) return null;
    // Details are grouped under their primary skeleton anchor, so entering from that node frames its own
    // context instead of a global research centre.
    const researchLayer = currentAdapter.spatialConfig.layers.find((layer) => layer.semanticLevel === 'research');
    const zoom = researchLayer?.depth ?? -4.4;
    const detailCenter = currentAdapter.projection.detailCenters?.[entryMacroId];
    if (detailCenter) return [detailCenter[0], detailCenter[1], detailCenter[2]];
    const macro = currentAdapter.macroPositions.get(entryMacroId);
    if (macro) return [macro[0], macro[1], currentAdapter.projection.focusDepth ?? zoom];
    return null;
  }, []);

  const focusPositionFor = useCallback((recordId: string | undefined): Vec3 | null => {
    const currentAdapter = adapterRef.current;
    if (!currentAdapter) return null;
    if (recordId) {
      const detailed = currentAdapter.nodePositions.get(recordId);
      if (detailed) return detailed;
      const macro = currentAdapter.macroPositions.get(recordId);
      if (macro) return macro;
    }
    return null;
  }, []);

  const handleFocus = useCallback(
    (recordId: string) => {
      const rigInstance = rigRef.current;
      if (!rigInstance) return;
      propsRef.current.onSelect(recordId);
      if (levelRef.current !== overviewLevelRef.current) navigator.noteFocus(recordId);
      const position = focusPositionFor(recordId);
      if (position) rigInstance.focusNode(position, {distance: rigInstance.getState().distance, duration: motionRef.current.focusMs});
    },
    [focusPositionFor, navigator],
  );

  const handleLocate = useCallback(
    (
      recordId: string,
      renderId?: string,
      requestedZoom?: number,
      options?: {
        visibleOnly?: boolean;
        instant?: boolean;
        anchor?: {x: number; y: number};
        framingRenderIds?: readonly string[];
        distance?: number;
      },
    ): boolean => {
      const rigInstance = rigRef.current,
        currentAdapter = adapterRef.current;
      const node = currentAdapter?.projection.nodes.find(
        (item) => item.kind === 'record' && item.entityId === recordId && (!renderId || item.renderId === renderId),
      );
      const position = renderId ? node?.position : currentAdapter?.nodePositions.get(recordId);
      if (!rigInstance || !currentAdapter || !position || !node) return false;
      const layer = currentAdapter.projection.layers.find((item) => item.id === node.layerId);
      const frame = runtimeRef.current.frames.get(node.renderId);
      if (options?.visibleOnly && (!layer || layer.weightTarget <= 0 || !frame?.visible)) return false;
      const currentZoom = rigInstance.getState().zoom;
      const zoom =
        requestedZoom ??
        (node.semanticLevel >= 2 && (!layer || layer.weightTarget <= 0)
          ? Math.max(currentZoom, currentAdapter.semantic.enterZoom * 1.16)
          : currentZoom);
      const distance =
        options?.distance ??
        distanceForSemanticZoom({
          fitDistance: Math.max(1, rigInstance.getFitDistance()),
          zoom,
          overviewScale: Math.max(0.01, motionRef.current.semanticOverviewScale),
        });
      const duration = options?.instant ? 0 : motionRef.current.focusMs;
      // Real connected displays (adjacent author layer) that must remain recognizable after the move.
      const framing = options?.framingRenderIds ? framingPositions(options.framingRenderIds) : [];
      const framingOption = framing.length > 0 ? {frame: framing} : undefined;
      userInteractedRef.current = true;
      manualCameraAtRef.current = performance.now();
      const visible = rigInstance.getVisibleViewport();
      let offset = options?.anchor
        ? {x: options.anchor.x - (visible.x + visible.width / 2), y: options.anchor.y - (visible.y + visible.height / 2)}
        : undefined;
      const reading = propsRef.current.readingContext;
      if (reading && reading.subjectRenderId === node.renderId && options?.distance !== undefined && !framingOption) {
        const layers = currentAdapter.projection.layers;
        const index = layers.findIndex((item) => item.id === node.layerId);
        const adjacent = currentAdapter.projection.nodes.filter(
          (other) =>
            reading.targetRenderIds.has(other.renderId) &&
            (other.layerId === layers[index - 1]?.id || other.layerId === layers[index + 1]?.id),
        );
        offset = rigInstance.readingOffset(
          position,
          adjacent.map((other) => other.position),
          distance,
          offset,
        );
      }
      rigInstance.focusNode(position, {distance, duration, ...framingOption, offset});
      return true;
    },
    [framingPositions],
  );

  const handleScreenAnchorForDisplay = useCallback((renderId: string) => {
    const rigInstance = rigRef.current,
      currentAdapter = adapterRef.current;
    if (!rigInstance || !currentAdapter) return undefined;
    const node = currentAdapter.projection.nodes.find((item) => item.renderId === renderId);
    const frame = runtimeRef.current.frames.get(renderId);
    const position = frame?.position ?? node?.position;
    if (!position) return undefined;
    const projected = rigInstance.projectToScreen(position);
    const inFront = Number.isFinite(projected.ndcZ) && projected.ndcZ > -1 && projected.ndcZ < 1;
    return resolveScreenAnchor({x: projected.x, y: projected.y, inFront}, rigInstance.getVisibleViewport());
  }, []);

  const handleRestoreCamera = useCallback(
    (snapshot: CameraStateSnapshot) => {
      const rigInstance = rigRef.current;
      if (!rigInstance) return;
      userInteractedRef.current = true;
      manualCameraAtRef.current = performance.now();
      suppressRemapFor(1000);
      detailArmedRef.current = levelRef.current !== overviewLevelRef.current;
      requestedRatio.current = 1;
      const current = propsRef.current;
      if (current.readingContext && spatialReading(current.readingContext.scope)) {
        const {scope, subjectRenderId, layerId} = current.readingContext;
        spaceVisit.current = {rig: rigInstance, view: current.viewScopeId, subject: subjectRenderId, layer: layerId, scope};
      }
      const from = rigInstance.getState().readingDepth;
      const moveDepth =
        current.readingContext?.scope === 'overhead' &&
        from !== undefined &&
        snapshot.readingDepth !== undefined &&
        from !== snapshot.readingDepth;
      rigInstance.restore(snapshot, moveDepth ? motionRef.current.focusMs : 0);
      lastSemanticPublishRef.current = {zoom: snapshot.zoom, at: performance.now()};
    },
    [suppressRemapFor],
  );

  const handleEnterDetail = useCallback(
    (recordId?: string) => {
      manualCameraAtRef.current = performance.now();
      const rigInstance = rigRef.current;
      const currentAdapter = adapterRef.current;
      if (!rigInstance || !currentAdapter) return;
      const requested = recordId ?? propsRef.current.selectedId ?? undefined;
      if (currentAdapter.semantic.detailTiers.length === 0) {
        if (requested && (currentAdapter.nodePositions.has(requested) || currentAdapter.macroPositions.has(requested)))
          handleFocus(requested);
        return;
      }
      // A synthetic topic-group node is not a historical record; navigate via its primary macro anchor.
      const group = currentAdapter.groups.find((candidate) => candidate.renderId === requested);
      const explicitEntry = group
        ? group.macroIds.length === 1
          ? group.macroIds[0]
          : null
        : (propsRef.current.contextEntryId ?? requested);
      const entryMacroId = navigator.resolveEntryMacroId(explicitEntry);
      const currentZoom = rigInstance.getState().zoom;
      const targetZoom = clamp(Math.max(currentAdapter.semantic.enterZoom * 1.12, currentZoom * 1.28), 0.2, 6);
      const distance = distanceForSemanticZoom({
        fitDistance: Math.max(1, rigInstance.getFitDistance()),
        zoom: targetZoom,
        overviewScale: Math.max(0.01, motionRef.current.semanticOverviewScale),
      });
      const researchLayer = currentAdapter.spatialConfig.layers.find((layer) => layer.semanticLevel === 'research');
      const groupFocus = (() => {
        if (!group) return null;
        const researchDepth = researchLayer?.depth ?? -4.4;
        let x = 0,
          y = 0,
          z = 0,
          count = 0;
        for (const memberId of group.memberIds) {
          const primary = currentAdapter.anchors
            .filter((anchor) => anchor.recordId === memberId)
            .sort((left, right) => right.weight - left.weight)[0];
          const detailCenter = primary ? currentAdapter.projection.detailCenters?.[primary.macroRecordId] : undefined;
          const position = detailCenter ?? (primary ? currentAdapter.macroPositions.get(primary.macroRecordId) : undefined);
          if (!position) continue;
          x += position[0];
          y += position[1];
          z += position[2] ?? researchDepth;
          count++;
        }
        if (count > 0) return [x / count, y / count, z / count] as Vec3;
        return [group.position[0], group.position[1], researchDepth] as Vec3;
      })();
      const focus = groupFocus ?? (entryMacroId ? detailFocusFor(entryMacroId, requested) : null) ?? focusPositionFor(requested);
      if (!focus) return;
      if (group) propsRef.current.onSelect(group.renderId);
      navigator.enterDetail(explicitEntry);
      navigator.markDetail(true);
      pendingDetailFocusRef.current = {recordId: requested, entryMacroId, distance};
      // The reading preview keeps its own shooting angle; an edit-mode detail entry still levels back to the
      // authored default orientation.
      const reading = rigInstance.isReadingView();
      const cameraState = rigInstance.getState();
      rigInstance.animateTo({
        target: focus as Vec3,
        distance,
        pitch: reading ? cameraState.pitch : motionRef.current.pitchInitial,
        yaw: reading ? cameraState.yaw : 0,
        duration: motionRef.current.detailEnterMs * 1.15,
      });
      // The level change is published by the frame loop once the camera actually crosses `enterZoom`;
      // publishing it here makes the parent rebuild at the old zoom and can trigger an immediate re-map back.
    },
    [detailFocusFor, focusPositionFor, handleFocus, navigator],
  );

  const handleZoomTo = useCallback((zoom: number) => {
    const rigInstance = rigRef.current;
    if (!rigInstance) return;
    userInteractedRef.current = true;
    // The semantic-zoom callback is published by the frame loop from the camera's actual zoom; publishing
    // the requested zoom up-front would make the parent swap layers before the camera arrives there.
    rigInstance.zoomToSemantic(zoom, motionRef.current.focusMs);
  }, []);

  const handleReturnToEntry = useCallback(() => {
    manualCameraAtRef.current = performance.now();
    const rigInstance = rigRef.current;
    if (!rigInstance) return;
    const decision = navigator.explicitReturnDecision();
    if (!decision) return;
    suppressRemapFor(decision.duration);
    runtimeRef.current.emphasizedIds.clear();
    // Return-to-entry is a camera move inside the current mode: the reading preview must not lose the tilt
    // the user (or the preview default) is currently holding.
    const reading = rigInstance.isReadingView();
    const cameraState = rigInstance.getState();
    rigInstance.animateTo({
      target: decision.focus,
      distance: decision.distance,
      pitch: reading ? cameraState.pitch : motionRef.current.pitchInitial,
      yaw: reading ? cameraState.yaw : 0,
      duration: decision.duration,
    });
  }, [navigator, suppressRemapFor]);

  return {
    handleFitMacro, handleFocus, handleLocate, handleScreenAnchorForDisplay, handleRestoreCamera,
    handleEnterDetail, handleZoomTo, handleReturnToEntry,
  };
}

export type CameraCommands = ReturnType<typeof useCameraCommands>;
