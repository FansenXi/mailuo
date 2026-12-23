import {PerspectiveCamera} from 'three';
import type {CameraStateSnapshot} from '../contracts.js';

export const CAMERA_FOV = 40;
export const CAMERA_NEAR = 0.1;
export const CAMERA_FAR = 600;

// CameraRig publishes the aspect and crop together. Fiber still owns the
// drawing buffer, but must not replace just the aspect on its next resize.
export function createCanvasCamera() {
  return Object.assign(new PerspectiveCamera(CAMERA_FOV, 1, CAMERA_NEAR, CAMERA_FAR), {manual: true});
}

// Use the same fractional CSS space as pointer-to-layer unprojection.
export function canvasViewport(container: Pick<Element, 'getBoundingClientRect'>) {
  const {width, height} = container.getBoundingClientRect();
  return {width: Math.max(1, width), height: Math.max(1, height)};
}

export function emptyCameraState(): CameraStateSnapshot {
  return {position: [0, 0, 60], target: [0, 0, 0], distance: 60, yaw: 0, pitch: 0.14, zoom: 0.52, fitDistance: 60};
}
