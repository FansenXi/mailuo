import {useEffect, useRef} from 'react';
import {motionStore} from '../motion-config.js';
import {CameraRig} from './CameraRig.js';
import {CAMERA_FOV, CAMERA_NEAR, CAMERA_FAR} from './camera-defaults.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {CameraState} from './useCameraState.js';
import type {CanvasAdapter} from './useCanvasAdapter.js';

type Inputs = {
  canvasSession: CanvasSession;
  cameraState: CameraState;
  canvasAdapter: CanvasAdapter;
};

export function useCameraRig({
  canvasSession: {propsRef, containerRef, runtimeRef},
  cameraState: {
    cameraInstance, motionRef, reducedMotionRef, rigRef, setRig, rig, storeMotion, reducedMotion,
  },
  canvasAdapter: {adapter},
}: Inputs) {
  // Sync the prop motion config into the store once, so the debug panel edits a live single source.
  const motionSyncedRef = useRef(false);
  useEffect(() => {
    if (motionSyncedRef.current) return;
    motionSyncedRef.current = true;
    const propMotion = propsRef.current.motion;
    if (propMotion && JSON.stringify(propMotion) !== JSON.stringify(motionStore.getSnapshot())) {
      motionStore.update(propMotion);
    }
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const instance = new CameraRig({
      dom: container,
      requestFrame: () => runtimeRef.current.requestFrame(),
      camera: cameraInstance,
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height),
      fov: CAMERA_FOV,
      near: CAMERA_NEAR,
      far: CAMERA_FAR,
      motion: motionRef.current,
      reducedMotion: reducedMotionRef.current,
    });
    rigRef.current = instance;
    runtimeRef.current.camera = instance;
    runtimeRef.current.reducedMotion = reducedMotionRef.current;
    setRig(instance);
    return () => {
      if (rigRef.current === instance) {
        rigRef.current = null;
        runtimeRef.current.camera = null;
        setRig((current) => (current === instance ? null : current));
      }
      instance.dispose();
    };
  }, []);

  const authoredStack = !!adapter.authoredLayers && new Set(adapter.projection.layers.map((layer) => layer.depth)).size > 1;
  useEffect(() => {
    rigRef.current?.setAuthoredStack(authoredStack);
  }, [authoredStack, rig]);
  useEffect(() => {
    rigRef.current?.setMotion(storeMotion);
  }, [storeMotion]);

  useEffect(() => {
    rigRef.current?.setReducedMotion(reducedMotion);
    runtimeRef.current.reducedMotion = reducedMotion;
  }, [reducedMotion]);
}
