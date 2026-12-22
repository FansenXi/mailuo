import type {ReactNode} from 'react';
import type {Viewport} from './useViewportState';
import type {Files} from '../project/useFilesState';
import type {Tools} from './useTools';
import type {Relations} from '../relations/useRelationsState';
import type {AuthoredScene} from './useAuthoredScene';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Layers} from '../layers/useLayersState';
import type {Styles} from '../layers/useStylesState';
import type {SelectNode} from './useSelectNode';
import type {PositionEditor} from './usePositionEditor';

type Inputs = {
  viewport: Viewport; files: Files; tools: Tools; relations: Relations; authoredScene: AuthoredScene;
  transitions: Transitions; layers: Layers; styles: Styles; selectNode: SelectNode;
  positionEditor: PositionEditor;
  children: ReactNode;
};

export function CanvasFrame({
  viewport: {topicCanvas},
  files: {projectPreparing},
  tools: {relationChoiceBusy, canvasTypeLocked, canvasCreateMode},
  relations: {participantReview, activeRelationRole},
  authoredScene: {spatialProjectionPending},
  transitions: {mode},
  layers: {layerEditorOpen},
  styles: {stylePanelOpen, nodeStyleOpen},
  selectNode: {pickingRelationRole},
  positionEditor: {placement},
  children,
}: Inputs){
  return <>
    <main ref={topicCanvas} className="canvas-frame" inert={projectPreparing||relationChoiceBusy||!!participantReview||canvasTypeLocked||spatialProjectionPending?true:undefined} data-projection-pending={spatialProjectionPending?'true':undefined} data-editor-open={mode!=='explore'||layerEditorOpen||stylePanelOpen||nodeStyleOpen} data-picking-relation-role={pickingRelationRole?activeRelationRole:undefined}
      data-creating-node={canvasCreateMode?'true':undefined} data-placing-node={placement?'true':undefined}>
    {children}

    </main>
  </>;
}
