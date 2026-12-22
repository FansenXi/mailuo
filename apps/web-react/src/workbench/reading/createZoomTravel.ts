import {SPACE_ZOOM_THRESHOLD} from '../../spatial/interaction/space-zoom';
import {advanceLayerReading, focusReadingBand, layerReadingBand} from '../../layer-input-mode';
import {spatialReading} from '../../preview-reading';
import type {CameraStateSnapshot as SpatialCameraSnapshot} from '../../spatial/contracts';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {Visits} from './createVisits';
import type {Availability} from '../project/createAvailability';

type Inputs =
  Pick<WorkbenchState, 'layers' | 'viewport'> &
  Pick<WorkspaceModel,
    'readingSelection' | 'views' | 'travel' | 'selectedItems' | 'readingPlan' | 'authoredScene'
  > &
  {visits: Visits; availability: Availability};

export function createZoomTravel({
  layers: {pendingLayerFocus, pendingLayerReturn},
  viewport: {spatialControls},
  readingSelection: {inspection},
  views: {authoredConfig, viewScopeId},
  travel: {layerNavigationAllowed, canTravelLayer, nextNode},
  selectedItems: {selectedNodeDisplay},
  readingPlan: {readingContext},
  authoredScene: {authoredCanvas},
  visits: {returnToPreviousLayerVisit, followLayerRoute},
  availability: {canReturn},
}: Inputs) {
  function handleSpatialLayerZoomInput(
    factor: number,
    _anchor: {x: number; y: number},
    departure?: SpatialCameraSnapshot,
    ratio?: number,
  ) {
    if (
      inspection.panel ||
      !authoredConfig ||
      !layerNavigationAllowed ||
      !viewScopeId ||
      !selectedNodeDisplay ||
      pendingLayerFocus.current ||
      pendingLayerReturn.current ||
      !canTravelLayer()
    )
      return;
    if (spatialReading(readingContext?.scope)) {
      // The camera can already be close to a book when its neighbour is selected.
      // Measure new input since that selection, never re-use the previous landing depth.
      const direction =
        ratio && ratio >= SPACE_ZOOM_THRESHOLD ? 'enter' : ratio && ratio <= 1 / SPACE_ZOOM_THRESHOLD ? 'exit' : undefined;
      if (!direction) return;
      if (direction === 'exit') returnToPreviousLayerVisit();
      else if (nextNode) followLayerRoute(nextNode, 'enter', departure?.zoom, departure);
      return;
    }
    // The wheel zoom is applied to the camera first, so the post-zoom distance is the reading
    // position. It drives traversal statelessly: crossing below the current layer's near edge
    // enters along the selected display, crossing above its far edge returns — no timing guess.
    const camera = spatialControls.current?.cameraState();
    if (!camera) return;
    const layer = authoredCanvas.scene?.projection.layers.find((item) => item.id === selectedNodeDisplay.layerId);
    const band = readingContext
      ? focusReadingBand(camera.fitDistance)
      : layerReadingBand(layer?.worldExtent ?? 0, {fitDistance: camera.fitDistance});
    const advance = advanceLayerReading({distance: camera.distance, factor, band, hasEnter: !!nextNode, hasExit: canReturn});
    if (advance.direction === 'enter' && nextNode) followLayerRoute(nextNode, 'enter', camera.zoom, departure);
    if (advance.direction === 'exit') returnToPreviousLayerVisit();
  }

  return {handleSpatialLayerZoomInput};
}
