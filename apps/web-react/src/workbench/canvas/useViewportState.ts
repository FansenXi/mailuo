import {useRef, useState} from 'react';
import type {ReadingScope} from '../../preview-reading';
import type {SpatialHandle, CameraStateSnapshot as SpatialCameraSnapshot} from '../../spatial/contracts';

export function useViewportState() {
  const [zoom, setZoom] = useState(0.62);
  const pendingWorkCamera = useRef<{viewScope: string; reading?: ReadingScope; camera: SpatialCameraSnapshot} | undefined>(undefined);
  const latestNodeDisplay = useRef<string | undefined>(undefined);
  const spatialControls = useRef<SpatialHandle | null>(null);
  const pendingPanelFocus = useRef<string | undefined>(undefined);
  const [spatialReady, setSpatialReady] = useState(false);
  // An initial file preview has no editor camera to restore. Resolve one
  // from the actual authored positions once the edit projection is ready.
  // Changing visibility, undoing, or opening a panel does not request a fit.
  const openEditingView = useRef<string | undefined>(undefined);
  const topicCanvas = useRef<HTMLElement>(null);
  const displayReveal = useRef<
    | {renderId: string; scope: string; mode: 'record' | 'explore'; focusCanvas: boolean; previous?: string; group?: ReadonlySet<string>}
    | undefined
  >(undefined);

  return {
    zoom,
    setZoom,
    pendingWorkCamera,
    latestNodeDisplay,
    spatialControls,
    pendingPanelFocus,
    spatialReady,
    setSpatialReady,
    openEditingView,
    topicCanvas,
    displayReveal,
  };
}
