import {useMemo, useRef, useState} from 'react';
import type {Camera, Scene, WebGLRenderer} from 'three';
import type {SpatialAdapterResult, SpatialCanvasProps, SpatialDebugApi} from '../contracts.js';
import {resetSharedSpatialRuntime} from '../runtime.js';
import type {SpatialRuntime} from '../runtime.js';
import {FrameMeter} from './frame-stats.js';

export function useCanvasSession(props: SpatialCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const runtime = useMemo<SpatialRuntime>(() => {
    const created = resetSharedSpatialRuntime(props.reducedMotion);
    if (typeof window !== 'undefined') {
      const guides = new URLSearchParams(window.location.search).get('guides');
      created.showGuides = guides !== '0';
    }
    return created;
  }, []);
  const runtimeRef = useRef(runtime);
  runtimeRef.current = runtime;
  const meterRef = useRef<FrameMeter | null>(null);
  if (!meterRef.current) meterRef.current = new FrameMeter();
  const glRef = useRef<WebGLRenderer | null>(null);
  const renderSceneRef = useRef<{scene: Scene; camera: Camera} | null>(null);
  const debugApiRef = useRef<SpatialDebugApi | null>(null);
  const adapterRef = useRef<SpatialAdapterResult | null>(null);
  const readyRef = useRef(false);
  const errorsRef = useRef<string[]>([]);
  const [debugOpen, setDebugOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('debug') === '1';
  });
  const [fallback, setFallback] = useState<string | null>(null);

  return {
    containerRef, propsRef, runtime, runtimeRef, meterRef, glRef, renderSceneRef, debugApiRef,
    adapterRef, readyRef, errorsRef, debugOpen, setDebugOpen, fallback, setFallback,
  };
}

export type CanvasSession = ReturnType<typeof useCanvasSession>;
