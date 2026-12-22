/** Both orbit input and layer transitions use this physical distance range.
 * Extra magnification at the near stop does not move the camera. */
export function cameraDistanceLimits(fitDistance:number){
  const fit=Math.max(1,fitDistance);
  return {min:Math.max(5,fit*.2),max:Math.max(6,fit*3.5)};
}

export const EPSILON=1e-6;
export const clamp=(value:number,min:number,max:number)=>value<min?min:value>max?max:value;
export const finite=(value:number,fallback:number)=>Number.isFinite(value)?value:fallback;

export function worldPerPixel(fov:number,distance:number,referencePixels:number):number{
  const fovRadians=fov*Math.PI/180;
  return (2*Math.max(EPSILON,distance)*Math.tan(fovRadians/2))/Math.max(1,referencePixels);
}
