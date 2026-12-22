import type {CameraStateSnapshot} from '../contracts.js';

export const CAMERA_FOV=40;
export const CAMERA_NEAR=.1;
export const CAMERA_FAR=600;

export function emptyCameraState():CameraStateSnapshot{
  return {position:[0,0,60],target:[0,0,0],distance:60,yaw:0,pitch:.14,zoom:.52,fitDistance:60};
}
