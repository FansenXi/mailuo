import {Component, memo, useLayoutEffect, useRef} from 'react';
import type {ReactNode} from 'react';
import {Canvas, useFrame} from '@react-three/fiber';
import type {
  FrameStats,
  MotionConfig,
  QualitySettings,
  ReadingContext,
  SceneMetrics,
  SpatialAdapterResult,
  SpatialCanvasProps,
} from '../contracts.js';
import type {SpatialRuntime} from '../runtime.js';
import {GraphScene} from '../scene/GraphScene.js';
import {CameraRig} from './CameraRig.js';
import type {CameraState} from './useCameraState.js';
import type {useWebGLContext} from './useWebGLContext.js';
import {visualTokens} from '../visual-tokens.js';
import type {AuthoredEdgeFieldHandle} from '../scene/AuthoredEdgeField.js';

/** Catches renderer initialisation errors and presents a retryable 3D fault. */
class CanvasErrorBoundary extends Component<{onError: (reason: string) => void; children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {
    return {failed: true};
  }
  componentDidCatch(error: unknown): void {
    this.props.onError(`三维渲染初始化失败：${error instanceof Error ? error.message : String(error)}`);
  }
  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

interface SceneBridgeProps
  extends Pick<
    SpatialCanvasProps,
    'viewScopeId' | 'dormant' | 'preparingFirstRecord' | 'selectedRelationId' | 'selectedRelationRenderId' | 'level' | 'semanticZoom'
  > {
  captureIllustration?: (() => void) | undefined;
  illustrationAdapter?: SpatialAdapterResult | undefined;
  // DOM overlays read these inputs when the next frame is published.
  roleSelectionEnabled: boolean;
  labelFocusIds?: ReadonlySet<string>;
  runtime: SpatialRuntime;
  rig: CameraRig;
  adapter: SpatialAdapterResult;
  selectedNodeRenderId?: string | null;
  selectedNodeRenderIds?: ReadonlySet<string>;
  searchMatchRenderIds?: ReadonlySet<string>;
  focusLayerId?: string | null;
  focusContextRenderIds?: ReadonlySet<string>;
  readingContext?: ReadingContext;
  authoredEdgeRef: {current: AuthoredEdgeFieldHandle | null};
  quality: QualitySettings;
  motion: MotionConfig;
  reducedMotion: boolean;
  selectedId: string | null;
  hoveredRenderId: string | null;
  viewOffset: {x: number; y: number} | null;
  onFrame: (dtSeconds: number, scene: SpatialAdapterResult) => boolean;
  onFrameStats: (stats: FrameStats) => void;
  onMetrics: (metrics: SceneMetrics) => void;
}

/**
 * Lives inside `<Canvas>`: translates GraphScene callbacks, and guarantees the camera is stepped exactly
 * once per frame. The priority is *negative* on purpose: a positive-priority `useFrame` would switch R3F
 * into manual rendering mode (only the post-processing composer would draw, leaving the lite tier blank).
 * GraphScene steps the camera first at -1000; this bridge only steps when it did not.
 */
function SceneBridge(props: SceneBridgeProps) {
  const {rig, onFrame} = props;
  const seenSerial = useRef(rig.updateSerial);
  // Commit selection in the same root as the projection that consumes it.
  // A DOM-only rerender (for example a closed popup) must not wake a stale
  // scene while R3F is still reconciling its replacement.
  useLayoutEffect(() => {
    const {runtime, selectedId} = props;
    runtime.selectedRenderId = selectedId?.startsWith('group:') ? selectedId : selectedId ? `record:${selectedId}` : null;
    runtime.selectedRelationId = props.selectedRelationId ?? null;
    runtime.selectedRelationRenderId = props.selectedRelationRenderId ?? null;
    runtime.requestFrame();
  });
  useFrame((state, delta) => {
    const dt = Math.min(Math.max(delta || 0, 0), 0.1);
    if (rig.updateSerial === seenSerial.current) rig.update(dt);
    seenSerial.current = rig.updateSerial;
    if (props.dormant || !onFrame(dt, props.adapter)) return;
    const continuous = state.frameloop === 'always' || (!!props.readingContext && props.runtime.continuing);
    props.runtime.overlays.render(performance.now(), continuous);
    props.captureIllustration?.();
  }, -800);
  return (
    <GraphScene
      viewScopeId={props.viewScopeId}
      dormant={props.dormant}
      preparingFirstRecord={props.preparingFirstRecord}
      runtime={props.runtime}
      projection={props.adapter.projection}
      adapter={props.illustrationAdapter ?? props.adapter}
      selectedNodeRenderId={props.selectedNodeRenderId}
      selectedNodeRenderIds={props.selectedNodeRenderIds}
      searchMatchRenderIds={props.searchMatchRenderIds}
      focusLayerId={props.focusLayerId}
      focusContextRenderIds={props.focusContextRenderIds}
      readingContext={props.readingContext}
      authoredEdgeRef={props.authoredEdgeRef}
      camera={rig}
      quality={props.quality}
      motion={props.motion}
      reducedMotion={props.reducedMotion}
      selectedId={props.selectedId}
      hoveredId={props.hoveredRenderId}
      viewOffset={props.viewOffset}
      onFrameStats={props.onFrameStats}
      onMetrics={props.onMetrics}
    />
  );
}

// Pointer gestures and camera motion invalidate the runtime independently.
// Changes to the scene or imperative overlay inputs cross this boundary.
const CommittedScene = memo(SceneBridge);

type SurfaceProps = Omit<SceneBridgeProps, 'rig'> & {
  rig: CameraRig | null;
  camera: CameraState['cameraInstance'];
  demand: boolean;
  onCreated: ReturnType<typeof useWebGLContext>['handleOnCreated'];
  onError: (reason: string) => void;
};

// Fiber configures and reconciles a second React root in Canvas's layout
// effect. Keep DOM gestures and editor input outside that boundary. Resizes
// and context updates still reach Canvas through its own subscriptions.
export const CommittedCanvas = memo(function CommittedCanvas({
  camera, demand, onCreated, onError, rig, ...scene
}: SurfaceProps) {
  return <CanvasErrorBoundary onError={onError}>
    <Canvas
      camera={camera}
      dpr={scene.quality.pixelRatio}
      gl={{antialias:scene.quality.antialias,alpha:false,stencil:false,depth:true,powerPreference:'high-performance'}}
      frameloop={demand?'demand':'always'}
      onCreated={onCreated}
      style={{position:'absolute',inset:0}}
    >
      <color attach="background" args={[visualTokens.color.background]}/>
      {rig&&<CommittedScene {...scene} rig={rig}/>}
    </Canvas>
  </CanvasErrorBoundary>;
});
