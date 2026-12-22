import {useCallback} from 'react';
import {motionStore} from '../motion-config.js';
import type {CameraState} from './useCameraState.js';
import type {CanvasSession} from './useCanvasSession.js';
import type {RendererFallback} from './useRendererFallback.js';

type Inputs = {
  cameraState: CameraState;
  canvasSession: CanvasSession;
  rendererFallback: RendererFallback;
};

export function useDebugControls({
  cameraState: {setDebugViewOffset},
  canvasSession: {glRef, errorsRef, setDebugOpen},
  rendererFallback: {reportFallback},
}: Inputs) {
  const handleSetViewOffset = useCallback((offset: {x: number; y: number} | null) => {
    setDebugViewOffset(offset);
  }, []);

  const handleSimulateContextLoss = useCallback(() => {
    const gl = glRef.current;
    if (!gl) {
      errorsRef.current.push('simulate-context-loss-unavailable');
      reportFallback('webgl-context-lost');
      return;
    }
    try {
      const extension = gl.getContext().getExtension('WEBGL_lose_context');
      if (extension) extension.loseContext();
      else reportFallback('webgl-context-lost');
    } catch {
      reportFallback('webgl-context-lost');
    }
  }, [reportFallback]);

  const handleCloseDebug = useCallback(() => setDebugOpen(false), []);
  const handleResetMotion = useCallback(() => {
    motionStore.reset();
  }, []);

  return {
    handleSetViewOffset, handleSimulateContextLoss, handleCloseDebug,
    handleResetMotion,
  };
}

export type DebugControls = ReturnType<typeof useDebugControls>;
