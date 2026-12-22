import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {Availability} from '../project/createAvailability';

type Inputs = Pick<
  WorkbenchState,
  | 'session'
  | 'transitions'
  | 'layers'
  | 'files'
  | 'lineSelection'
  | 'relations'
  | 'deletion'
  | 'drafts'
  | 'live'
  | 'selection'
  | 'viewport'
> &
  Pick<WorkspaceModel, 'views' | 'tools' | 'catalogLabels' | 'readingSelection' | 'history' | 'draftStatus' | 'authoredScene'> & {
    availability: Pick<Availability, 'layerToolsDisabled'>;
  };

export function createCanvasAccess({
  session: {projectReadOnly, externalRevision},
  transitions: {mode},
  layers: {layerWorkspaceMode},
  files: {projectPreparing},
  lineSelection: {relationLineChoices},
  relations: {activeRelationRole, participantReview},
  deletion: {deletePrompt, selectionDelete},
  drafts: {pendingDraftAction},
  live: {livePending},
  selection: {canvasRename},
  viewport: {spatialReady},
  views: {authoredConfig},
  tools: {canvasLinkMode, canvasMoveMode, canvasCreateMode, relationChoiceBusy, canvasTypeLocked},
  catalogLabels: {selectedRelation},
  readingSelection: {activeRoute},
  history: {historyPending, writingWorkspace},
  draftStatus: {selectionDraftBlocked},
  authoredScene: {spatialProjectionPending},
  availability,
}: Inputs) {
  const {layerToolsDisabled} = availability;
  // Layer availability already excludes read-only projects, preview mode,
  // transient reveals, link tools, open editors and uncertain writes.
  const canStart =
    !layerToolsDisabled &&
    !canvasMoveMode &&
    !canvasCreateMode &&
    !historyPending &&
    !livePending &&
    !pendingDraftAction &&
    !externalRevision &&
    !spatialProjectionPending &&
    !selectedRelation &&
    !relationLineChoices.length &&
    !activeRoute &&
    !activeRelationRole;

  const choosingRelation = relationChoiceBusy || participantReview || canvasTypeLocked;
  // Opening the position section alone never takes ownership of a selection.
  const canEditSelection =
    canStart &&
    !!authoredConfig &&
    mode === 'explore' &&
    !deletePrompt &&
    !selectionDelete &&
    !selectionDraftBlocked &&
    !writingWorkspace.current &&
    !choosingRelation &&
    !canvasRename;

  const canvasFocusReady = spatialReady && !spatialProjectionPending && !projectPreparing && !choosingRelation;
  const showTopicActions =
    !projectReadOnly && layerWorkspaceMode === 'edit' && !activeRoute && !canvasLinkMode && !canvasCreateMode && !canvasMoveMode;
  return {canStart, canEditSelection, canvasFocusReady, showTopicActions};
}

export type CanvasAccess = ReturnType<typeof createCanvasAccess>;
