import type {ReactNode} from 'react';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'viewport' | 'dock' | 'files' | 'relations' | 'transitions' | 'layers' | 'styles'> &
  Pick<WorkspaceModel, 'tools' | 'authoredScene'> &
  Pick<EditOperations, 'positionEditor'> &
  Pick<WorkspaceActions, 'selectNode'> &
  {children: ReactNode};

export function CanvasFrame({
  viewport: {topicCanvas},
  dock: {setTopicHost},
  files: {projectPreparing},
  relations: {participantReview, activeRelationRole},
  transitions: {mode},
  layers: {layerEditorOpen},
  styles: {stylePanelOpen, nodeStyleOpen},
  tools: {relationChoiceBusy, canvasTypeLocked, canvasCreateMode},
  authoredScene: {spatialProjectionPending,versionedCanvas},
  positionEditor: {placement},
  selectNode: {pickingRelationRole},
  children,
}: Inputs) {
  return (
    <>
      <main
        ref={topicCanvas}
        className="canvas-frame"
        inert={
          projectPreparing || relationChoiceBusy || !!participantReview || canvasTypeLocked || spatialProjectionPending ? true : undefined
        }
        data-projection-pending={spatialProjectionPending || versionedCanvas.refreshing ? 'true' : undefined}
        data-editor-open={mode !== 'explore' || layerEditorOpen || stylePanelOpen || nodeStyleOpen}
        data-picking-relation-role={pickingRelationRole ? activeRelationRole : undefined}
        data-creating-node={canvasCreateMode ? 'true' : undefined}
        data-placing-node={placement ? 'true' : undefined}
      >
        {/* Only mounting a preview changes its siblings' visibility. */}
        <div className="topic-host" ref={setTopicHost} />
        {children}
      </main>
    </>
  );
}
