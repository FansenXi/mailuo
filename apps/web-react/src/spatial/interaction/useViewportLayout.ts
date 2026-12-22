import {fitCanvas} from './canvas-framing.js';
import {useCallback, useEffect, useRef} from 'react';
import type {SpatialCanvasProps} from '../contracts.js';
import {CameraRig} from './CameraRig.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {CameraState} from './useCameraState.js';
import type {CanvasAdapter} from './useCanvasAdapter.js';

const DEFAULT_INSPECTOR_WIDTH=360;
const DEFAULT_BOTTOM_PANEL_RATIO=.42;

type Inputs = {
  canvasSession: CanvasSession;
  cameraState: CameraState;
  canvasAdapter: CanvasAdapter;
};

export function useViewportLayout(props: SpatialCanvasProps, {
  canvasSession: {containerRef, propsRef, adapterRef},
  cameraState: {rigRef, debugViewOffset, setSceneViewOffset, rig, userInteractedRef, fittedRigRef},
  canvasAdapter: {setViewport, setAspect},
}: Inputs) {
  const refitTimerRef = useRef<number | null>(null);

  const editorAperture = useRef<{rig: CameraRig; scale: number; scope: string | undefined} | undefined>(undefined);
  const applyViewOffset = useCallback(() => {
    const container = containerRef.current;
    const instance = rigRef.current;
    if (!container || !instance) return;
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    let covered: {x: number; y: number} | null = null;
    if (debugViewOffset) covered = debugViewOffset;
    else if (propsRef.current.inspectorOpen) {
      covered =
        propsRef.current.inspectorSide === 'right'
          ? {x: Math.min(DEFAULT_INSPECTOR_WIDTH, width * 0.5), y: 0}
          : {x: 0, y: Math.round(height * DEFAULT_BOTTOM_PANEL_RATIO)};
    }
    const hasCover = !!covered && (covered.x > 0 || covered.y > 0);
    // Reserve the bottom controls during fitting and focus operations.
    const bottomInset = Math.min(88, Math.max(0, height - 120));
    const region = {
      x: 0,
      y: 0,
      width: Math.max(120, width - (hasCover ? covered!.x : 0)),
      height: Math.max(120, height - bottomInset - (hasCover ? covered!.y : 0)),
    };
    // Compensate only space reserved for floating editors. Opening an ordinary
    // inspector or resizing the browser must not fit or recenter an authored view.
    const frame = container.closest('.canvas-frame');
    const inset = frame ? parseFloat(getComputedStyle(frame).marginInlineStart) || 0 : 0;
    const scope = propsRef.current.viewScopeId;
    const scale = 1 + inset / region.width;
    const last = editorAperture.current;
    editorAperture.current = {rig: instance, scale, scope};
    instance.setViewOffset(region, {width, height});
    if (
      last?.rig === instance &&
      last.scope === scope &&
      last.scale !== scale &&
      adapterRef.current?.authoredLayers &&
      !propsRef.current.readingContext &&
      width > 2 &&
      height > 2
    )
      instance.rescaleAperture(scale / last.scale);
    setViewport((prev) =>
      prev?.canvasHeight === height && prev.width === region.width && prev.height === region.height
        ? prev
        : {width: region.width, height: region.height, canvasHeight: height},
    );
    setAspect(width / height);
    const shift = region ? {x: region.x + region.width / 2 - width / 2, y: region.y + region.height / 2 - height / 2} : null;
    setSceneViewOffset((previous) => {
      if (previous && shift && previous.x === shift.x && previous.y === shift.y) return previous;
      if (!previous && !shift) return previous;
      return shift;
    });
  }, [debugViewOffset]);

  useEffect(() => {
    applyViewOffset();
  }, [applyViewOffset, props.inspectorOpen, props.inspectorSide, rig]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      if (!entries.length) return;
      const instance = rigRef.current;
      if (!instance) return;
      // Publish the measured canvas and its unobscured area together.
      applyViewOffset();
      // The canvas is usually measured before the surrounding layout settles (mobile first paint, browser
      // chrome, side panels). Until the user actually grabs the camera, re-fit on the settled size so a
      // narrow viewport gets the correct (wider) fit distance instead of a horizontally cropped scene.
      // Authored workspaces measure their own aperture on entry. Sidebars
      // must not force the author to give up a working camera.
      if (adapterRef.current?.authoredLayers || userInteractedRef.current || fittedRigRef.current !== instance) return;
      if (refitTimerRef.current !== null) window.clearTimeout(refitTimerRef.current);
      refitTimerRef.current = window.setTimeout(() => {
        refitTimerRef.current = null;
        const rigNow = rigRef.current;
        const currentAdapter = adapterRef.current;
        if (!rigNow || !currentAdapter?.macroBounds || userInteractedRef.current) return;
        // An open reading preview owns its framing; a late resize must not re-frame the whole graph under it.
        if (propsRef.current.readingContext) return;
        fitCanvas(rigNow, currentAdapter, 0);
        const requestedZoom = propsRef.current.semanticZoom;
        if (!currentAdapter.authoredLayers && Number.isFinite(requestedZoom) && requestedZoom > 0.02)
          rigNow.zoomToSemantic(requestedZoom, 0);
      }, 140);
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
      if (refitTimerRef.current !== null) {
        window.clearTimeout(refitTimerRef.current);
        refitTimerRef.current = null;
      }
    };
  }, [applyViewOffset]);

  return {applyViewOffset};
}

export type ViewportLayout = ReturnType<typeof useViewportLayout>;
