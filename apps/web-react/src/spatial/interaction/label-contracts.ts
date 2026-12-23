import type {CameraRigLike, LabelRecord, MotionConfig, QualitySettings, ReadingContext, SpatialAdapterResult} from '../contracts.js';
import type {SpatialProjection} from '../../../../../packages/spatial-engine/src/index.js';
import type {SpatialRuntime} from '../runtime.js';
import type {KeyStrip, RelationPairs} from './relation-pairs.js';

export interface ScreenPositionEntry {
  renderId:string;
  entityId?:string;
  /** Top-left corner of the label box in canvas CSS pixels. */
  x:number;
  y:number;
  width:number;
  height:number;
  /** Anchor (node centre) in canvas CSS pixels. */
  anchorX:number;
  anchorY:number;
  markerRadius:number;
  visible:boolean;
  priority:number;
  layerId:string;
  kind:LabelRecord['kind'];
  /** Kept legible even outside the focus layer so cross-layer links can be completed. */
  relationEndpoint:boolean;
  /** Only complete editing titles retain their previous placement across selection. */
  titleTruncated?:boolean;
  /** The previous full title had to share space with a line. */
  overLine?:boolean;
  keyStrip?:KeyStrip;
}
export type ScreenPositionTable=Map<string,ScreenPositionEntry>;

export interface LabelLayerProps {
  workLayerId?:string;
  pairs?:RelationPairs;
  showNodeContentAction?:boolean;
  contentRecordIds?:Pick<ReadonlySet<string>,'has'>;
  recordAppearances?:ReadonlyMap<string,number>;
  onOpenNodeContent?:(recordId:string,renderId:string)=>void;
  projection:SpatialProjection|null;
  adapter:SpatialAdapterResult|null;
  labels:Map<string,LabelRecord>|null;
  camera:CameraRigLike|null;
  runtime:SpatialRuntime;
  motion:MotionConfig;
  quality:QualitySettings;
  selectedId:string|null;
  selectedNodeRenderId?:string|null;
  focusContextRenderIds?:ReadonlySet<string>;
  /** Cross-layer reading preview: dim unrelated text, keep subject/target names readable. */
  readingContext?:ReadingContext;
  hoveredRenderId:string|null;
  reducedMotion:boolean;
  /** Shared table filled every update; pointer picking / verification can read it without React state. */
  screenPositions:{current:ScreenPositionTable};
  draggedTitle?:{current:ScreenPositionEntry|undefined};
  onVisibleCount?:(count:number)=>void;
}
