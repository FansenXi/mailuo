import type {FrameStats, SpatialRuntimeSnapshot} from '../contracts.js';

export function emptyFrameStats(): FrameStats {
  return {fps: 0, p50: 0, p95: 0, max: 0, longTasks: 0, frames: 0, sampleMs: 0};
}
/** Extra diagnostic fields on top of the shared snapshot contract (used by acceptance / debug tooling). */
interface SpatialDebugExtras {
  viewOffset: {x: number; y: number; width: number; height: number} | null;
  viewOffsetPixels: {x: number; y: number} | null;
  animating: boolean;
  projectionLevel: string | null;
  viewport: {width: number; height: number};
  /** Number of SpatialRuntime frames, including nodes fading out after leaving a layer. */
  sceneFrameCount: number;
}
export type DebugSnapshot = SpatialRuntimeSnapshot & SpatialDebugExtras;
