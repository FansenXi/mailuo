import {filterVisits} from '../../visit-stack';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {Views} from './useViews';
import type {Layers} from './useLayersState';
import type {Reader} from '../reading/useReaderState';

type Inputs = {
  authoredScene: AuthoredScene; views: Views; layers: Layers; reader: Reader;
};

export function createLayerFocus({
  authoredScene: {canvasLayerId},
  views: {authoringLayer, viewScopeId, authoredConfig},
  layers: {
    layerWorkspaceMode, setFocusContextRenderIds, skipAuthoringFocus, pendingAuthoringLayerFocus,
    setAuthoringLayerId, setEditingReveal, setRouteReveal, setLayerVisits
  },
  reader: {setPreviewReading},
}: Inputs){
  // Hiding a layer does not silently retarget creation. Explicit interaction
  // with a foreground object transfers editing without fitting the camera.
  function adoptCanvasLayer(){
    if(canvasLayerId&&canvasLayerId!==authoringLayer?.id)focusLayerForTarget(canvasLayerId);
  }
  function enterPreviewReadingLayer(layerId:string){
    if(layerWorkspaceMode!=='preview'||!viewScopeId)return;
    setPreviewReading(previous=>previous?.viewScope===viewScopeId?{...previous,layerId}:previous);
  }
  function focusLayerForTarget(layerId:string){
    if(!viewScopeId||!authoredConfig?.layers.some(layer=>layer.id===layerId))return;
    if(authoringLayer?.id===layerId){setFocusContextRenderIds(undefined);return;}
    skipAuthoringFocus.current=true;
    pendingAuthoringLayerFocus.current=undefined;
    setAuthoringLayerId(layerId);
    setEditingReveal(undefined);
    setFocusContextRenderIds(undefined);
    setRouteReveal(undefined);
    enterPreviewReadingLayer(layerId);
    if(layerWorkspaceMode!=='preview')setLayerVisits(previous=>filterVisits(previous,visit=>visit.viewScope!==viewScopeId));
  }

  return {adoptCanvasLayer, enterPreviewReadingLayer, focusLayerForTarget};
}

export type LayerFocus = ReturnType<typeof createLayerFocus>;
