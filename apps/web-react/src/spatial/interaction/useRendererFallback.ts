import {useCallback, useRef} from 'react';
import type {CanvasSession} from './useCanvasSession.js';

type Inputs = {
  canvasSession: CanvasSession;
};

export function useRendererFallback({
  canvasSession: {errorsRef, runtimeRef, setFallback, propsRef},
}: Inputs) {
  const fallbackRef = useRef<string | null>(null);

  const reportFallback = useCallback((reason: string) => {
    if (fallbackRef.current) return;
    fallbackRef.current = reason;
    errorsRef.current.push(reason);
    runtimeRef.current.errors.push(reason);
    setFallback(reason);
    propsRef.current.onFallback(reason);
  }, []);

  return {reportFallback};
}

export type RendererFallback = ReturnType<typeof useRendererFallback>;
