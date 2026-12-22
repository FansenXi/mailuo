import {useCallback, useEffect, useRef} from 'react';
import type {Camera, Scene, WebGLRenderer} from 'three';
import type {CanvasSession} from './useCanvasSession.js';
import type {RendererFallback} from './useRendererFallback.js';

type Inputs = {
  canvasSession: CanvasSession;
  rendererFallback: RendererFallback;
};

export function useWebGLContext({
  canvasSession: {glRef, renderSceneRef, runtimeRef, errorsRef},
  rendererFallback: {reportFallback},
}: Inputs) {
  const detachContextEvents = useRef<(() => void) | undefined>(undefined);

  useEffect(() => () => detachContextEvents.current?.(), []);
  const handleOnCreated = useCallback(
    (state: {gl: WebGLRenderer; scene: Scene; camera: Camera; invalidate: () => void}) => {
      detachContextEvents.current?.();
      const gl = state.gl;
      glRef.current = gl;
      renderSceneRef.current = {scene: state.scene, camera: state.camera};
      runtimeRef.current.requestFrame = state.invalidate;
      const canvas = gl.domElement;
      canvas.dataset.spatialCanvas = '1';
      const onLost = (event: Event) => {
        event.preventDefault();
        // A disposed canvas can report context loss after React has removed it.
        if (!canvas.isConnected || glRef.current !== gl) return;
        errorsRef.current.push('webgl-context-lost');
        reportFallback('webgl-context-lost');
      };
      const onRestored = () => {
        errorsRef.current.push('webgl-context-restored');
      };
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);
      detachContextEvents.current = () => {
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
        if (glRef.current === gl) {
          glRef.current = null;
          renderSceneRef.current = null;
          runtimeRef.current.requestFrame = () => {};
        }
        detachContextEvents.current = undefined;
      };
    },
    [reportFallback],
  );

  return {handleOnCreated};
}
