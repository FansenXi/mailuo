import {authoredFitBounds, fitCanvas, occurrencePeers} from './canvas-framing.js';
import {useCallback, useEffect, useRef} from 'react';
import type {SpatialCanvasProps} from '../contracts.js';
import {CameraRig} from './CameraRig.js';
import {controlRects} from './label-placement.js';
import {READING_DISTANCE, READING_PITCH} from '../reading-layout.js';
import {readingStop, type ReadingViewport} from '../pyramid.js';
import {layeredReading, spatialReading, overviewReading, type LayeredScope} from '../../preview-reading.js';
import type {CameraState} from './useCameraState.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {CanvasAdapter} from './useCanvasAdapter.js';

type Inputs = {
  cameraState: CameraState;
  canvasSession: CanvasSession;
  canvasAdapter: CanvasAdapter;
};

export function useReadingCamera(props: SpatialCanvasProps, {
  cameraState: {requestedRatio, rigRef, rig, motionRef, userInteractedRef, manualCameraAtRef},
  canvasSession: {adapterRef},
  canvasAdapter: {viewport, adapter},
}: Inputs) {
  const readingActive = !!props.readingContext;
  const stableLayout = overviewReading(props.readingContext?.scope) || spatialReading(props.readingContext?.scope);
  const readingSubjectId = stableLayout ? undefined : props.readingContext?.subjectRenderId;

  const readingScope = props.readingContext?.scope;
  const readingLayer = stableLayout && readingScope !== 'layer' ? undefined : props.readingContext?.layerId;
  const spaceSubject = spatialReading(readingScope) ? props.readingContext?.subjectRenderId : undefined;
  const spaceLayer = spatialReading(readingScope) ? props.readingContext?.layerId : undefined;
  const spaceVisit = useRef<{rig: CameraRig; view?: string; subject?: string; layer?: string; scope: 'space' | LayeredScope} | undefined>(
    undefined,
  );
  const layerZoomEnabled = !!props.onLayerZoomInput;
  useEffect(() => {
    requestedRatio.current = 1;
  }, [readingScope, spaceSubject, props.viewScopeId, layerZoomEnabled]);
  const frameFocus = useCallback((instance: CameraRig, duration: number) => {
    instance.restore(
      {
        ...instance.snapshot(),
        target: [0, 0, 0],
        yaw: 0,
        pitch: READING_PITCH,
        distance: READING_DISTANCE,
        fitDistance: READING_DISTANCE,
        extraZoom: 1,
      },
      duration,
    );
  }, []);
  // Frame once per subject. A saved return camera is applied by the owner after
  // this effect, so a user pan or zoom survives a visit and Back exactly.
  useEffect(() => {
    const instance = rigRef.current;
    if (!instance) return;
    if (!readingActive) {
      instance.exitReadingView();
      return;
    }
    instance.enterReadingView(adapterRef.current?.spatialConfig.layers.map((layer) => layer.depth));
  }, [readingActive, rig]);
  useEffect(() => {
    const instance = rigRef.current,
      current = adapterRef.current;
    if (!instance || !current || !readingScope || spatialReading(readingScope) || props.displayPick) return;
    if (overviewReading(readingScope) || readingSubjectId) frameFocus(instance, motionRef.current.focusMs);
    else if (current.macroBounds)
      instance.fitBounds(authoredFitBounds(current.macroBounds), {duration: motionRef.current.focusMs, padding: 1.3});
  }, [readingScope, readingSubjectId, readingLayer, rig, frameFocus]);

  // Authored space is fitted once. Expanded space also moves the camera
  // between layers, leaving the geometry and a same-layer comparison fixed.
  useEffect(() => {
    if (!spatialReading(readingScope)) {
      spaceVisit.current = undefined;
      return;
    }
    const current = adapterRef.current;
    if (!rig || !current || props.projectionPending || !viewport) return;
    const last = spaceVisit.current;
    const entering = last?.rig !== rig || last.view !== props.viewScopeId || last.scope !== readingScope;
    spaceVisit.current = {rig, view: props.viewScopeId, subject: spaceSubject, layer: spaceLayer, scope: readingScope};
    if (!entering && props.displayPick) return;
    if (layeredReading(readingScope) && (entering || last?.layer !== spaceLayer)) {
      const frame = readingStop(current.readingPlanes ?? [], spaceLayer);
      rig.restore({...rig.snapshot(), ...frame}, entering ? 0 : motionRef.current.focusMs);
    } else if (entering) {
      fitCanvas(rig, current, 0, true);
    } else if (spaceSubject && spaceSubject !== last.subject) {
      const node = current.projection.nodes.find((node) => node.renderId === spaceSubject);
      if (node) rig.revealOutside(node.position, controlRects(rig.element, false));
    }
  }, [readingScope, spaceSubject, spaceLayer, props.viewScopeId, props.projectionPending, rig, viewport]);

  // When a resized aperture needs a different number of terraces, follow
  // the same layer only while still at rest there. Preserve manual framing.
  const priorStop = useRef<{layer?: string; stop: ReturnType<typeof readingStop>; view: ReadingViewport} | undefined>(undefined);
  useEffect(() => {
    if (readingScope !== 'pyramid' || !viewport) {
      priorStop.current = undefined;
      return;
    }
    const prior = priorStop.current;
    const stop = readingStop(adapterRef.current?.readingPlanes ?? [], spaceLayer);
    priorStop.current = {stop, layer: spaceLayer, view: viewport};
    if (!prior || prior.view === viewport || prior.layer !== spaceLayer || !rig || rig.isAnimating()) return;
    const last = prior.stop;
    const camera = rig.snapshot();
    if (
      stop.target.some((v, i) => v !== last.target[i]) &&
      camera.target.every((v, i) => v === last.target[i]) &&
      camera.pitch === last.pitch &&
      camera.yaw === last.yaw &&
      camera.distance === last.distance
    )
      rig.restore({...camera, ...stop}, 0);
  }, [rig, viewport, spaceLayer, readingScope]);

  // A double click is a pan to one concrete display. Wait for the selected
  // projection (including a temporarily revealed layer) before resolving its
  // position. The rig already centres the camera's target in the usable area.
  const lastCentered = useRef<SpatialCanvasProps['displayPick']>(undefined);
  useEffect(() => {
    const pick = props.displayPick;
    if (!pick?.center || lastCentered.current === pick || !rig || props.projectionPending) return;
    const node = adapter.projection.nodes.find((n) => n.renderId === pick.renderId);
    if (!node) return;
    lastCentered.current = pick;
    userInteractedRef.current = true;
    manualCameraAtRef.current = performance.now();
    if (pick.frameLayer && !readingScope) {
      rig.focusOccurrence(node.position, occurrencePeers(adapter, node.layerId, node.renderId), motionRef.current.focusMs);
      return;
    }
    const camera = rig.snapshot();
    const depth = readingScope === 'overhead' ? node.position[2] : camera.readingDepth;
    rig.restore({...camera, target: node.position, readingDepth: depth}, motionRef.current.focusMs);
  }, [props.displayPick, props.projectionPending, adapter, rig, readingScope]);

  return {readingScope, spaceSubject, spaceVisit, frameFocus};
}

export type ReadingCamera = ReturnType<typeof useReadingCamera>;
