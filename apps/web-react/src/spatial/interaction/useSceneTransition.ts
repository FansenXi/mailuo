import {canvasViewport} from './camera-defaults.js';
import {openWorkspace} from './canvas-framing.js';
import {selectedTitleMargin} from './title-metrics.js';
import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import type {SpatialCanvasProps} from '../contracts.js';
import {contentChangeFrame} from './stack-frame.js';
import {observeLongTasks} from './frame-stats.js';
import {controlRects} from './label-placement.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {CanvasAdapter} from './useCanvasAdapter.js';
import type {CameraState} from './useCameraState.js';
import type {OverlayTargets} from './useOverlayTargets.js';
import type {SceneNavigator} from './useSceneNavigator.js';

type Inputs = {
  canvasSession: CanvasSession;
  canvasAdapter: CanvasAdapter;
  cameraState: CameraState;
  overlayTargets: OverlayTargets;
  sceneNavigator: SceneNavigator;
};

export function useSceneTransition(props: SpatialCanvasProps, {
  canvasSession: {meterRef, adapterRef, runtimeRef, containerRef, runtime, propsRef},
  canvasAdapter: {adapter},
  cameraState: {
    reducedMotionRef, rigRef, fittedRigRef, userInteractedRef, detailArmedRef, overviewLevelRef,
    pendingDetailFocusRef, rig, levelRef, requestedLevelRef, manualCameraAtRef,
  },
  overlayTargets: {renderIdToEntityRef},
  sceneNavigator: {navigator, overviewLevel},
}: Inputs) {
  const fittedViewScopeRef = useRef(props.viewScopeId);

  useEffect(() => observeLongTasks(meterRef.current!), []);

  useLayoutEffect(() => {
    adapterRef.current = adapter;
    const instance = runtimeRef.current;
    instance.reducedMotion = reducedMotionRef.current;
    instance.setProjection(adapter.projection, adapter);
    renderIdToEntityRef.current = new Map(adapter.projection.nodes.map((node) => [node.renderId, node.entityId]));
  }, [adapter]);

  // A completed layout still needs a matching WebGL frame before it is visible.
  const [presentedScope, setPresentedScope] = useState(props.viewScopeId);
  const presentedScopeRef = useRef(presentedScope);
  // The host may commit a new view before its WebGL frame. Do not accept
  // gestures or title clicks against the previous view in that interval.
  useLayoutEffect(() => {
    // Remove the wait indicator and restore interaction in the same commit.
    // Clearing inert from the frame callback first would expose a clickable
    // target behind the pending overlay on a delayed React render.
    presentedScopeRef.current = presentedScope;
    const host = containerRef.current;
    if (host && !props.dormant)
      host.inert =
        props.viewScopeId !== presentedScope || (!!adapter.authoredLayers && runtime.frameSerialFor(adapter.projection) === null);
  }, [props.viewScopeId, props.dormant, presentedScope]);

  useEffect(() => {
    const rigInstance = rigRef.current;
    // A hidden renderer can prepare the GPU, but its empty projection
    // cannot choose the working scale for the first visible scene.
    if (!rigInstance || props.dormant || props.projectionPending) return;
    if (fittedRigRef.current !== rigInstance || fittedViewScopeRef.current !== props.viewScopeId) {
      fittedRigRef.current = rigInstance;
      if (fittedViewScopeRef.current !== props.viewScopeId) {
        fittedViewScopeRef.current = props.viewScopeId;
        navigator.reset();
        userInteractedRef.current = false;
        detailArmedRef.current = false;
      }
      // The camera starts with a 1:1 placeholder aspect; measure the container before fitting so a
      // wide/narrow viewport does not get an over-conservative fit distance.
      // Recheck the settled size next frame. Fitting an unchanged authored
      // view a second time would wake the renderer and undo a recent reveal.
      let fittedViewport: number | undefined;
      const applyFrame = () => {
        const container = containerRef.current;
        const size = container && canvasViewport(container);
        if (size && size.width > 2 && size.height > 2) rigInstance.resize(size.width, size.height);
        if (adapter.authoredLayers && fittedViewport === rigInstance.viewportRevision) return;
        // A reading preview opened on this adapter already owns its framing (the entry framing is a one-shot
        // on the selected subject), so a late fit must not replace the reading frame.
        if (propsRef.current.readingContext) return;
        fittedViewport = rigInstance.viewportRevision;
        if (adapter.macroBounds)
          openWorkspace(rigInstance, adapter, propsRef.current.focusLayerId, propsRef.current.selectedNodeRenderId);
        const requestedZoom = propsRef.current.semanticZoom;
        if (!adapter.authoredLayers && Number.isFinite(requestedZoom) && requestedZoom > 0.02)
          rigInstance.zoomToSemantic(requestedZoom, 0);
      };
      applyFrame();
      requestAnimationFrame(() => {
        if (
          !userInteractedRef.current &&
          fittedViewScopeRef.current === props.viewScopeId &&
          rigRef.current === rigInstance &&
          adapterRef.current === adapter &&
          !propsRef.current.dormant &&
          !propsRef.current.projectionPending &&
          !propsRef.current.readingContext
        )
          applyFrame();
      });
      if (propsRef.current.level !== overviewLevelRef.current) {
        navigator.enterDetail(propsRef.current.contextEntryId ?? propsRef.current.selectedId);
        if (propsRef.current.selectedId) navigator.noteFocus(propsRef.current.selectedId);
        navigator.markDetail(true);
      }
    }
    // The entry animation already targets the research cluster; never start a second camera
    // animation mid-flight (it would add velocity and make 50ms continuity sampling look jumpy).
    if (pendingDetailFocusRef.current) pendingDetailFocusRef.current = null;
  }, [adapter, navigator, overviewLevel, props.viewScopeId, props.dormant, props.projectionPending]);

  // A rig can be ready while its new view is still empty. Observe settled
  // population changes separately from setup, including the first layout with
  // nonzero extent. Never reframe a click placed at a canvas coordinate.
  const editedDisplays = useRef<{view?: string; count: number; layer?: string | null; branched: boolean} | undefined>(undefined);
  useLayoutEffect(() => {
    if (!adapter.authoredLayers || props.readingContext) {
      editedDisplays.current = undefined;
      return;
    }
    if (props.projectionPending || !rig) return;
    const last = editedDisplays.current;
    const records = adapter.projection.nodes.filter((n) => n.kind === 'record');
    const selected = records.find((n) => n.renderId === propsRef.current.selectedNodeRenderId);
    const layer = selected?.layerId ?? props.focusLayerId;
    const branched = records.some((n) => n.layerId === layer && n.topic?.parentRenderId);
    editedDisplays.current = {view: props.viewScopeId, count: records.length, layer, branched};
    if (!last || last.view !== props.viewScopeId || !records.length || props.blankCreation || props.placement) return;
    // A new branch may be formed by attaching two existing roots. Counting
    // records misses this transition, leaving no room for the opposite side.
    // Only the first branch in an untouched layer establishes the scale.
    if (!last.branched && branched && last.layer === layer && !userInteractedRef.current && selected?.topic?.parentRenderId) {
      const parent = records.find((n) => n.renderId === selected.topic!.parentRenderId && n.layerId === layer);
      if (parent) {
        const label = adapter.labels.get(selected.renderId)?.label ?? '';
        rig.frameFirstBranch(parent.position, selected.position, selectedTitleMargin(label, false, rig.getVisibleViewport().width));
      }
    }
    // For subsequent edits the caller reveals only the working context.
    if (last.count === records.length || (last.count < records.length && selected?.topic)) return;
    const action = contentChangeFrame(
      last.count,
      records.map((record) => record.position),
      userInteractedRef.current,
      (point) => rig.projectToScreen(point),
      rig.getVisibleViewport(),
    );
    if (action?.reveal) {
      const survivor = records.length < last.count ? records.find((n) => n.position === action.reveal) : undefined;
      const margin = survivor
        ? selectedTitleMargin(
            adapter.labels.get(survivor.renderId)?.label ?? '',
            !!survivor.topic && !survivor.topic.parentRenderId,
            rig.getVisibleViewport().width,
          )
        : undefined;
      rig.revealOutside(action.reveal, controlRects(rig.element, false), margin);
    } else if (action?.fit) openWorkspace(rig, adapter, props.focusLayerId, props.selectedNodeRenderId);
  }, [adapter, rig, props.viewScopeId, props.projectionPending, props.readingContext, props.blankCreation, props.placement]);

  useEffect(() => {
    const previous = levelRef.current;
    levelRef.current = props.level;
    requestedLevelRef.current = props.level;
    if (!props.temporaryNavigation && props.level !== overviewLevelRef.current) navigator.markDetail(true);
    else detailArmedRef.current = false;
    // Wheel-entered layer changes keep the camera target where the user was; gently re-frame once the
    // semantic level actually flips. Manual enter/return animations set manualCameraAt and keep control.
    const manual = performance.now() - manualCameraAtRef.current < 1500;
    const rigInstance = rigRef.current;
    const currentAdapter = adapterRef.current;
    if (!props.temporaryNavigation && !manual && rigInstance && currentAdapter && previous !== props.level) {
      if (props.level === 'research' && previous !== 'research') {
        const researchLayer = currentAdapter.spatialConfig.layers.find((layer) => layer.semanticLevel === 'research');
        const zoom = researchLayer?.depth ?? -4.4;
        const selected = propsRef.current.selectedId;
        const detailCenter = selected ? currentAdapter.projection.detailCenters?.[selected] : undefined;
        const macro = selected ? currentAdapter.macroPositions.get(selected) : undefined;
        const center = detailCenter ?? (macro ? [macro[0], macro[1], zoom] : undefined);
        if (center) rigInstance.setTarget([center[0], center[1], center[2]]);
      }
    }
  }, [props.level, props.temporaryNavigation, overviewLevel, navigator]);

  useEffect(() => {
    if (!props.temporaryNavigation && levelRef.current !== overviewLevelRef.current && props.selectedId)
      navigator.noteFocus(props.selectedId);
  }, [props.selectedId, props.temporaryNavigation, navigator, overviewLevel]);

  return {presentedScope, setPresentedScope, presentedScopeRef};
}

export type SceneTransition = ReturnType<typeof useSceneTransition>;
