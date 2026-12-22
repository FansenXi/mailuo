import {motionStore} from '../motion-config.js';
import {DebugPanel} from './DebugPanel.js';
import {useDebugControls} from './useDebugControls.js';
import {useSpatialDiagnostics} from './useSpatialDiagnostics.js';
import type {CanvasAdapter} from './useCanvasAdapter.js';
import type {SceneNavigator} from './useSceneNavigator.js';
import type {QualityTier} from '../contracts.js';

type Inputs = Omit<Parameters<typeof useSpatialDiagnostics>[0], 'debugControls'> & {
  canvasAdapter: CanvasAdapter;
  sceneNavigator: SceneNavigator;
  qualityTier: QualityTier;
  visible: boolean;
};

export function AcceptanceDiagnostics(props: Inputs) {
  const debugControls = useDebugControls(props);
  useSpatialDiagnostics({...props, debugControls});
  const {runtime, errorsRef, debugOpen} = props.canvasSession;
  const {adapter} = props.canvasAdapter;
  const {rig, storeMotion} = props.cameraState;
  const {labelsRef} = props.overlayTargets;
  const {navigator} = props.sceneNavigator;
  const {handleFitMacro, handleEnterDetail, handleReturnToEntry} = props.cameraCommands;
  const {handleResetMotion, handleCloseDebug, handleSetViewOffset, handleSimulateContextLoss} = debugControls;
  if (!props.visible || !debugOpen) return null;
  return <DebugPanel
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
  />;
}
