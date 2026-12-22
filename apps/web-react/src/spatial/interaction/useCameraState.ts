import {useCallback, useMemo, useRef, useState} from 'react';
import {PerspectiveCamera} from 'three';
import type {MotionConfig, SpatialCanvasProps} from '../contracts.js';
import {useMotionConfig, useReducedMotion} from '../motion-config.js';
import {CameraRig} from './CameraRig.js';
import {CAMERA_FOV, CAMERA_NEAR, CAMERA_FAR} from './camera-defaults.js';

interface PendingDetailFocus {recordId?:string;entryMacroId?:string;distance:number;}

export function useCameraState(props: SpatialCanvasProps) {
  // The one camera instance shared by R3F and the rig.
  const cameraInstance = useMemo(() => new PerspectiveCamera(CAMERA_FOV, 1, CAMERA_NEAR, CAMERA_FAR), []);

  // Live motion config: the debug panel writes the store, so the store is the single source of truth.
  const storeMotion = useMotionConfig();
  const osReducedMotion = useReducedMotion();
  const motionRef = useRef<MotionConfig>(storeMotion);
  motionRef.current = storeMotion;

  const [rig, setRig] = useState<CameraRig | null>(null);
  const rigRef = useRef<CameraRig | null>(null);
  const lastSemanticPublishRef = useRef({zoom: Number.NaN, at: 0});
  const detailLevelRef = useRef('research');
  const overviewLevelRef = useRef('overview');
  /**
   * `true` only after the camera has actually crossed the enter threshold into the research layer.
   * A parent that flips `level` early (or an entry animation that is still below the threshold) must never
   * arm the exit re-map, otherwise entering would immediately zoom back out.
   */
  const detailArmedRef = useRef(false);
  /** Wall-clock of the last explicit camera action; wheel-entered level changes must not fight it. */
  const manualCameraAtRef = useRef(0);
  const levelRef = useRef(props.level);
  const requestedLevelRef = useRef(props.level);
  /**
   * The rig instance that already received the macro fit / initial semantic zoom. Tracked per *instance*
   * rather than as a one-shot boolean so React StrictMode's double mount (create → dispose → create) fits
   * the second rig as well.
   */
  const fittedRigRef = useRef<CameraRig | null>(null);
  /** Set as soon as the user gives any camera input; stops the layout-settling refit from overriding them. */
  const userInteractedRef = useRef(false);
  const pendingDetailFocusRef = useRef<PendingDetailFocus | null>(null);
  const suppressRemapUntilRef = useRef(0);

  const requestedRatio = useRef(1);
  const [debugViewOffset, setDebugViewOffset] = useState<{x: number; y: number} | null>(null);
  const [sceneViewOffset, setSceneViewOffset] = useState<{x: number; y: number} | null>(null);
  const [reducedOverride, setReducedOverride] = useState<boolean | null>(null);
  const handleToggleReducedMotion = useCallback(
    (value?: boolean) => {
      setReducedOverride((previous) => value ?? !(previous ?? (props.reducedMotion || osReducedMotion)));
    },
    [props.reducedMotion, osReducedMotion],
  );

  const reducedMotion = reducedOverride ?? (props.reducedMotion || osReducedMotion);
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  return {
    cameraInstance, storeMotion, handleToggleReducedMotion, motionRef, rig, setRig, rigRef, lastSemanticPublishRef,
    detailLevelRef, overviewLevelRef, detailArmedRef, manualCameraAtRef, levelRef, requestedLevelRef,
    fittedRigRef, userInteractedRef, pendingDetailFocusRef, suppressRemapUntilRef, requestedRatio,
    debugViewOffset, setDebugViewOffset, sceneViewOffset, setSceneViewOffset,
    reducedMotion, reducedMotionRef,
  };
}

export type CameraState = ReturnType<typeof useCameraState>;
