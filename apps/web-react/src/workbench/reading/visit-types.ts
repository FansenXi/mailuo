import type {AuthoringLayerFocusPlan} from '../../authoring-layer-focus';
import type {CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';
import type {ReadingScope} from '../../preview-reading';
import type {CameraStateSnapshot as SpatialCameraSnapshot} from '../../spatial/contracts';

export type ReadingDock = {search: string; dockTab: 'layers' | 'search' | 'topics'};
export type ReadingSession = {
  viewScope: string;
  layerId?: string;
  scope: ReadingScope;
  fromFile: boolean;
  hierarchy: boolean;
  details?: boolean;
};
export type VisitFrame = {
  viewId: string;
  reader?: ReadingSession;
  expanded?: boolean;
  location?: string;
  viewScope: string;
  recordId: string;
  renderId?: string;
  layerId: string;
  selection: CanvasSelectionItem[];
  searchPicked: string[];
  camera: LayerCamera;
  wholeEditingLayerId?: string;
  revealedLayerId?: string;
  sourceDisplayId?: string;
  focus?: {displayId: string; recordId: string};
  dock?: ReadingDock;
  focusContextRenderIds?: ReadonlySet<string>;
};
// Only authored travel draws a route. Every change of reading occurrence can be retraced.
export type LayerVisit = VisitFrame &
  ({kind: 'route'; direction: 'enter' | 'exit'; landingDisplayId: string} | {kind: 'lookup' | 'inspect'});
export type LayerCamera = {mode: '3d'; state: SpatialCameraSnapshot};
export type ContextVisit = {
  sectionId: string;
  recordId: string;
  scope?: string;
  renderId?: string;
  selection?: CanvasSelectionItem[];
  camera?: SpatialCameraSnapshot;
};
export type PendingAuthoringLayerFocus = {viewScope: string; layerId: string; plan: AuthoringLayerFocusPlan; cached?: LayerCamera};
export type TemporaryReveal = {
  recordId: string;
  layerId?: string;
  selected: string;
  selectedRelationId: string;
  selectedRelationRenderId?: string;
  relationPanelSide: 'left' | 'right';
  contextId: string;
  contextView?: {contextId: string; viewId: string};
  unitScope?: {contextId: string; sectionId: string};
  unitTrail: ContextVisit[];
  entryAnchor: string;
  zoom: number;
  camera: {mode: '3d'; state: SpatialCameraSnapshot};
};
