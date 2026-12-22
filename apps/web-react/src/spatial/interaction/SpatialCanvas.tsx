import './drag-target.css';
import {useEffect, useMemo} from 'react';
import {Canvas} from '@react-three/fiber';
import type {SpatialCanvasProps} from '../contracts.js';
import {motionStore} from '../motion-config.js';
import {visualTokens} from '../visual-tokens.js';
import {LabelLayer} from './LabelLayer.js';
import {AuthoredEdgeLabels} from './AuthoredEdgeLabels.js';
import {relationPairs} from './relation-pairs.js';
import {SpatialHud} from './SpatialHud.js';
import {DebugPanel} from './DebugPanel.js';
import {CanvasErrorBoundary, CommittedScene} from './CommittedScene.js';
import {useCanvasSession} from './useCanvasSession.js';
import {useCameraState} from './useCameraState.js';
import {useOverlayTargets} from './useOverlayTargets.js';
import {useCanvasAdapter} from './useCanvasAdapter.js';
import {useSceneNavigator} from './useSceneNavigator.js';
import {useRendererFallback} from './useRendererFallback.js';
import {useCameraRig} from './useCameraRig.js';
import {useViewportLayout} from './useViewportLayout.js';
import {useCanvasGestures} from './useCanvasGestures.js';
import {useSceneTransition} from './useSceneTransition.js';
import {useReadingCamera} from './useReadingCamera.js';
import {useSemanticZoom} from './useSemanticZoom.js';
import {useFramePublication} from './useFramePublication.js';
import {useWebGLContext} from './useWebGLContext.js';
import {useCanvasSnapshot} from './useCanvasSnapshot.js';
import {useCameraCommands} from './useCameraCommands.js';
import {useDebugControls} from './useDebugControls.js';
import {useSpatialHandle} from './useSpatialHandle.js';
import {useSpatialDiagnostics} from './useSpatialDiagnostics.js';

export function SpatialCanvas(props:SpatialCanvasProps){
  const canvasSession = useCanvasSession(props);
  const cameraState = useCameraState(props);
  const overlayTargets = useOverlayTargets(props);
  const canvasAdapter = useCanvasAdapter(props, {canvasSession, overlayTargets});
  const sceneNavigator = useSceneNavigator(props, {canvasAdapter, cameraState, canvasSession});
  const rendererFallback = useRendererFallback({canvasSession});
  useCameraRig({canvasSession, cameraState, canvasAdapter});
  const viewportLayout = useViewportLayout(props, {canvasSession, cameraState, canvasAdapter});
  useCanvasGestures(props, {canvasSession, cameraState, overlayTargets, canvasAdapter});
  const sceneTransition = useSceneTransition(props, {canvasSession, canvasAdapter, cameraState, overlayTargets, sceneNavigator});
  const readingCamera = useReadingCamera(props, {cameraState, canvasSession, canvasAdapter});
  const semanticZoom = useSemanticZoom({cameraState, canvasSession, sceneNavigator});
  const framePublication = useFramePublication(props, {canvasSession, cameraState, canvasAdapter, sceneTransition, semanticZoom});
  const webGLContext = useWebGLContext({canvasSession, rendererFallback});
  const canvasSnapshot = useCanvasSnapshot({cameraState, canvasSession, overlayTargets, sceneNavigator});
  const cameraCommands = useCameraCommands({cameraState, canvasSession, sceneNavigator, readingCamera, framePublication});
  const debugControls = useDebugControls({cameraState, canvasSession, rendererFallback});
  const spatialHandle = useSpatialHandle({
    canvasAdapter, canvasSession, overlayTargets, cameraState, cameraCommands, viewportLayout,
    canvasSnapshot, debugControls,
  });
  useSpatialDiagnostics({
    canvasSnapshot, cameraCommands, debugControls, canvasSession, cameraState, overlayTargets,
    rendererFallback,
  });

  const {runtime, fallback, debugOpen, containerRef, errorsRef} = canvasSession;
  const {adapter, quality, hoveredRenderId} = canvasAdapter;
  const {readingScope, spaceSubject} = readingCamera;
  const {presentedScope} = sceneTransition;
  const {reportFallback} = rendererFallback;
  const {cameraInstance, rig, storeMotion, reducedMotion, sceneViewOffset, requestedRatio} = cameraState;
  const {handleOnCreated} = webGLContext;
  const {illustrationAdapter, capture} = spatialHandle;
  const {authoredEdgeRef, screenPositionsRef, draggedTitle, visibleLabelsRef, labelsRef} = overlayTargets;
  const {onFrame, handleFrameStats, handleMetrics} = framePublication;
  const {navigator} = sceneNavigator;
  const {
    handleToggleDebug, handleResetMotion, handleCloseDebug, handleSetViewOffset,
    handleSimulateContextLoss,
  } = debugControls;
  const {handleFitMacro, handleEnterDetail, handleReturnToEntry} = cameraCommands;

  // Release the scene after the gesture, context and diagnostics subscriptions.
  useEffect(()=>()=>runtime.reset(),[runtime]);


  const showCanvas=!fallback;
  // Only the legacy time-driven edge shader and live diagnostics need
  // continuous frames. A reading camera and authored transitions wake
  // their own frames until they settle, just like editing gestures.
  // The empty editor is the same working canvas as the first node and
  // its undo. It has no time-driven edges and can sleep between commands.
  const demand=props.dormant||adapter.authoredLayers&&!debugOpen;
  // Reading preview: the HUD names the single layer the reading focus lives in (its label, never the bare id).
  const readingLayerId=props.readingContext?.layerId??null;
  const captionLayer=readingScope==='all'?null:readingLayerId??props.focusLayerId;
  const pairs=useMemo(()=>relationPairs(adapter.semanticGeometry,captionLayer),[adapter.semanticGeometry,captionLayer]);
  const roleSelection=readingScope==='focus'&&!props.projectionPending&&!props.suppressDoubleSelectNavigation&&!props.placement?props.onSelectRelation:undefined;
  const readingLayerLabel=readingLayerId?adapter.spatialConfig.layers.find(layer=>layer.id===readingLayerId)?.label:undefined;

  return <><div
    className="spatial-canvas-host" inert={props.dormant||props.viewScopeId!==presentedScope||undefined}
    ref={containerRef}
    data-spatial-host="1"
    data-quality={props.qualityTier}
    style={{position:'absolute',inset:0,overflow:'hidden',touchAction:'none',userSelect:'none',background:visualTokens.color.background}}>
    {showCanvas&&<CanvasErrorBoundary onError={reportFallback}>
      <Canvas
        camera={cameraInstance}
        dpr={quality.pixelRatio}
        gl={{antialias:quality.antialias,alpha:false,stencil:false,depth:true,powerPreference:'high-performance'}}
        frameloop={demand?'demand':'always'}
        onCreated={handleOnCreated}
        style={{position:'absolute',inset:0}}
      >
        <color attach="background" args={[visualTokens.color.background]}/>
        {rig&&<CommittedScene viewScopeId={props.viewScopeId} illustrationAdapter={illustrationAdapter} captureIllustration={capture?.paint} dormant={props.dormant} preparingFirstRecord={props.preparingFirstRecord}
          selectedRelationId={capture?undefined:props.selectedRelationId}
          selectedRelationRenderId={capture?undefined:props.selectedRelationRenderId}
          roleSelectionEnabled={!!roleSelection}
          labelFocusIds={capture?undefined:props.focusContextRenderIds}
          level={props.level}
          semanticZoom={props.semanticZoom}
          runtime={runtime}
          rig={rig}
          adapter={adapter}
          selectedNodeRenderId={capture?null:props.selectedNodeRenderId}
          selectedNodeRenderIds={capture?undefined:props.selectedNodeRenderIds}
          searchMatchRenderIds={capture?undefined:props.searchMatchRenderIds}
          readingContext={props.readingContext}
          authoredEdgeRef={authoredEdgeRef}
          quality={quality}
          motion={storeMotion}
          reducedMotion={reducedMotion}
          selectedId={capture?null:props.selectedId}
          hoveredRenderId={capture?null:hoveredRenderId}
          viewOffset={sceneViewOffset}
          onFrame={onFrame}
          onFrameStats={handleFrameStats}
          onMetrics={handleMetrics}
        />}
      </Canvas>
    </CanvasErrorBoundary>}

    {!props.dormant&&<>
    <LabelLayer
      workLayerId={capture?undefined:props.workLayerId}
      pairs={pairs}
      projection={adapter.projection}
      adapter={illustrationAdapter??adapter}
      labels={adapter.labels}
      showNodeContentAction={props.showNodeContentAction}
      contentRecordIds={props.contentRecordIds}
      recordAppearances={props.recordAppearances}
      onOpenNodeContent={props.onOpenNodeContent}
      camera={rig}
      runtime={runtime}
      motion={storeMotion}
      quality={quality}
      selectedId={capture?null:props.selectedId}
      selectedNodeRenderId={capture?null:props.selectedNodeRenderId}
      focusContextRenderIds={capture?undefined:props.focusContextRenderIds}
      readingContext={props.readingContext}
      hoveredRenderId={capture?null:hoveredRenderId}
      reducedMotion={reducedMotion}
      screenPositions={screenPositionsRef}
      draggedTitle={props.nodeDrag?draggedTitle:undefined}
      onVisibleCount={count=>{visibleLabelsRef.current=count;}}
    />

    {adapter.authoredLayers&&<AuthoredEdgeLabels records={adapter.labels} fieldRef={authoredEdgeRef} camera={cameraInstance} screenPositions={screenPositionsRef} runtime={runtime}
      focusedSelection={!capture&&readingScope==='focus'&&!!props.selectedRelationId}
      onSelectRole={roleSelection}
      onSelectTitle={capture||props.projectionPending||props.suppressDoubleSelectNavigation||props.placement?undefined:props.onSelectRelation}
      activeLayerId={captionLayer} pairs={pairs} semantics={adapter.semanticGeometry?.bySegment}
      selectedNodeRenderIds={capture?undefined:props.selectedNodeRenderIds} semanticZoom={props.semanticZoom} spaceSubject={spaceSubject}
      readingSubject={props.readingContext?.subjectRenderId}/>}

    {showCanvas&&<SpatialHud
      adapter={adapter} preparing={!!props.projectionPending||!rig}
      runtime={runtime}
      camera={rig}
      qualityTier={props.qualityTier}
      level={props.level}
      readingLayerId={readingLayerId}
      readingLayerLabel={readingLayerLabel}
      focusLayerId={props.focusLayerId}
      visibleCount={props.visibleCount}
      hiddenCount={props.hiddenCount}
      warnings={adapter.warnings}
      warningCount={props.warningCount}
      hasDetail={adapter.semantic.detailTiers.length>0}
      debugOpen={debugOpen}
      reducedMotion={reducedMotion}
      throttleMs={storeMotion.hudThrottleMs}
      getNavigation={()=>navigator.snapshot()}
      getLabels={()=>labelsRef.current}
      onToggleDebug={handleToggleDebug}
      onFitMacro={handleFitMacro}
      onEnterDetail={()=>handleEnterDetail()}
      onReturnToEntry={handleReturnToEntry}
      onSetDistance={distance=>{requestedRatio.current=1;rig?.animateTo({distance});}}
    />}

    {debugOpen&&showCanvas&&<DebugPanel
      motion={storeMotion}
      qualityTier={props.qualityTier}
      runtime={runtime}
      camera={rig}
      throttleMs={Math.max(120,storeMotion.hudThrottleMs)}
      layers={adapter.spatialConfig.layers.map(layer=>({id:layer.id,label:layer.label??layer.id,depth:layer.depth,semanticLevel:layer.semanticLevel}))}
      getNavigation={()=>navigator.snapshot()}
      getErrors={()=>errorsRef.current}
      getLabels={()=>labelsRef.current}
      onMotionChange={partial=>{motionStore.update(partial);}}
      onResetMotion={handleResetMotion}
      onClose={handleCloseDebug}
      onFitMacro={handleFitMacro}
      onEnterDetail={()=>handleEnterDetail()}
      onReturnToEntry={handleReturnToEntry}
      onSetViewOffset={handleSetViewOffset}
      onSimulateContextLoss={handleSimulateContextLoss}
    />}

    </>}
    {fallback&&<div className="spatial-fallback" role="alert" data-spatial-fallback="1">
      <p>三维画布暂不可用</p>
    </div>}
  </div>{!props.dormant&&props.viewScopeId!==presentedScope&&<div className="spatial-presentation-wait" role="status"><progress aria-label="正在切换读法"/></div>}</>;
}
