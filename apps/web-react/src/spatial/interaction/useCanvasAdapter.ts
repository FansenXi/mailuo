import {dragProjector} from '../drag-preview.js';
import {useCallback, useEffect, useLayoutEffect, useMemo, useState} from 'react';
import type {SpatialCanvasProps} from '../contracts.js';
import {qualitySettings} from '../quality.js';
import {focusReadingAdapter} from '../reading-layout.js';
import {type ReadingViewport} from '../pyramid.js';
import {CAMERA_FOV} from './camera-defaults.js';
import {entityForRenderId} from './canvas-hit.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {OverlayTargets} from './useOverlayTargets.js';

type Inputs = {
  canvasSession: CanvasSession;
  overlayTargets: OverlayTargets;
};

export function useCanvasAdapter(props: SpatialCanvasProps, {
  canvasSession: {runtime, runtimeRef, propsRef, containerRef},
  overlayTargets: {renderIdToEntityRef, labelsRef},
}: Inputs) {
  const [pointerRenderId, setPointerRenderId] = useState<string | null>(null);

  // Moving a desktop window between monitors (or changing OS scaling) can
  // change the device ratio without changing the canvas's CSS dimensions.
  const [deviceRatio, setDeviceRatio] = useState(() => (typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1));
  useEffect(() => {
    let query: MediaQueryList;
    const update = () => {
      query?.removeEventListener('change', update);
      const ratio = window.devicePixelRatio || 1;
      setDeviceRatio(ratio);
      query = window.matchMedia(`(resolution: ${ratio}dppx)`);
      query.addEventListener('change', update);
    };
    update();
    window.addEventListener('resize', update);
    return () => {
      query?.removeEventListener('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  const quality = useMemo(() => qualitySettings(props.qualityTier, deviceRatio), [props.qualityTier, deviceRatio]);

  const [aspect, setAspect] = useState(1);
  const [viewport, setViewport] = useState<ReadingViewport>();
  const adapter = useMemo(
    () => focusReadingAdapter(props.adapter, props.displayPick?.layout ?? props.readingContext, aspect, CAMERA_FOV, viewport),
    [props.adapter, props.readingContext, props.displayPick?.layout, aspect, viewport],
  );
  // Pointer events can arrive between React commits and a WebGL frame.
  // Publish just the newest positions directly to this canvas's runtime.
  useLayoutEffect(() => {
    const store = props.dragPreview;
    if (!store || !adapter.authoredLayers) {
      runtime.dragFrames.reset();
      return;
    }
    const project = dragProjector(adapter.projection, props.viewScopeId, props.authoredUnitScale ?? 1);
    const sync = () => {
      if (runtime.dragFrames.stage(props.viewScopeId, adapter.projection, project(store.read()))) runtime.requestFrame();
    };
    const detach = store.subscribe(sync);
    sync();
    return detach;
  }, [props.dragPreview, props.viewScopeId, props.authoredUnitScale, adapter, runtime]);
  const requestedHover = pointerRenderId ?? props.highlightedRenderId;
  const hoveredRenderId =
    requestedHover && adapter.projection.nodes.some((node) => node.renderId === requestedHover) ? requestedHover : null;
  const publishHover = useCallback((renderId: string | null) => {
    if (runtimeRef.current.hoveredRenderId === renderId) return;
    runtimeRef.current.hoveredRenderId = renderId;
    setPointerRenderId(renderId);
    const entity = renderId ? entityForRenderId(renderId, renderIdToEntityRef.current) : undefined;
    propsRef.current.onHover?.(entity ?? null);
    propsRef.current.onHighlightDisplay?.(renderId ?? undefined);
  }, []);
  const clearHover = useCallback(() => {
    runtimeRef.current.setHoveredBranch(null);
    if (containerRef.current) {
      containerRef.current.style.cursor = '';
      delete containerRef.current.dataset.selectable;
      delete containerRef.current.dataset.createTarget;
    }
    publishHover(null);
  }, [publishHover]);
  useEffect(clearHover, [
    clearHover,
    props.viewScopeId,
    props.focusLayerId,
    props.readingContext?.scope,
    props.readingContext?.subjectRenderId,
    adapter.editAttention?.subjectRenderId,
    props.suppressDoubleSelectNavigation,
    !!props.blankCreation,
  ]);
  labelsRef.current = adapter.labels;

  return {
    quality, setAspect, viewport, setViewport, adapter, hoveredRenderId, publishHover, clearHover,
  };
}

export type CanvasAdapter = ReturnType<typeof useCanvasAdapter>;
