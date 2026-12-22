import {SPACE_ZOOM_THRESHOLD} from '../../spatial/interaction/space-zoom';
import {advanceLayerReading, focusReadingBand, layerReadingBand} from '../../layer-input-mode';
import {spatialReading} from '../../preview-reading';
import type {CameraStateSnapshot as SpatialCameraSnapshot} from '../../spatial/contracts';
import type {ReadingSelection} from './useReadingSelection';
import type {Views} from '../layers/useViews';
import type {ReadingRoutesModel} from './useReadingRoutesModel';
import type {SelectedItems} from '../canvas/useSelectedItems';
import type {Layers} from '../layers/useLayersState';
import type {ReadingPlan} from './useReadingPlan';
import type {Visits} from './createVisits';
import type {Viewport} from '../canvas/useViewportState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {Availability} from '../project/createAvailability';

type Inputs = {
  readingSelection: ReadingSelection; views: Views; readingRoutesModel: ReadingRoutesModel;
  selectedItems: SelectedItems; layers: Layers; readingPlan: ReadingPlan; visits: Visits; viewport: Viewport;
  authoredScene: AuthoredScene; availability: Availability;
};

export function createZoomTravel({
  readingSelection: {inspection},
  views: {authoredConfig, viewScopeId},
  readingRoutesModel: {layerNavigationAllowed, canTravelLayer, nextNode},
  selectedItems: {selectedNodeDisplay},
  layers: {pendingLayerFocus, pendingLayerReturn},
  readingPlan: {readingContext},
  visits: {returnToPreviousLayerVisit, followLayerRoute},
  viewport: {spatialControls},
  authoredScene: {authoredCanvas},
  availability: {canReturn},
}: Inputs){
  function handleSpatialLayerZoomInput(factor:number,_anchor:{x:number;y:number},departure?:SpatialCameraSnapshot,ratio?:number){
    if(inspection.panel||!authoredConfig||!layerNavigationAllowed||!viewScopeId||!selectedNodeDisplay||
      pendingLayerFocus.current||pendingLayerReturn.current||!canTravelLayer())return;
    if(spatialReading(readingContext?.scope)){
      // The camera can already be close to a book when its neighbour is selected.
      // Measure new input since that selection, never re-use the previous landing depth.
      const direction=ratio&&ratio>=SPACE_ZOOM_THRESHOLD?'enter':ratio&&ratio<=1/SPACE_ZOOM_THRESHOLD?'exit':undefined;
      if(!direction)return;
      if(direction==='exit')returnToPreviousLayerVisit();
      else if(nextNode)followLayerRoute(nextNode,'enter',departure?.zoom,departure);
      return;
    }
    // The wheel zoom is applied to the camera first, so the post-zoom distance is the reading
    // position. It drives traversal statelessly: crossing below the current layer's near edge
    // enters along the selected display, crossing above its far edge returns — no timing guess.
    const camera=spatialControls.current?.cameraState();
    if(!camera)return;
    const layer=authoredCanvas.scene?.projection.layers.find(item=>item.id===selectedNodeDisplay.layerId);
    const band=readingContext
      ?focusReadingBand(camera.fitDistance)
      :layerReadingBand(layer?.worldExtent??0,{fitDistance:camera.fitDistance});
    const advance=advanceLayerReading({distance:camera.distance,factor,band,
      hasEnter:!!nextNode,hasExit:canReturn});
    if(advance.direction==='enter'&&nextNode)followLayerRoute(nextNode,'enter',camera.zoom,departure);
    if(advance.direction==='exit')returnToPreviousLayerVisit();
  }

  return {handleSpatialLayerZoomInput};
}

export type ZoomTravel = ReturnType<typeof createZoomTravel>;
