import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState,
    'reader' | 'layers' | 'research' | 'relations' | 'creation' | 'session' | 'files' | 'styles' | 'clipboard' |
    'fusion' | 'searchForm' | 'dock' | 'live'
  > &
  Pick<WorkspaceModel,
    'travel' | 'readingSelection' | 'views' | 'readingPlan' | 'history' | 'tools' | 'draftStatus'
  >;

export function createAvailability({
  reader: {previewReading},
  layers: {layerWorkspaceMode, layerEditorOpen, layerActivity},
  research: {restoreWriting, contextRestoreDraftGuard},
  relations: {savingRelation},
  creation: {canvasCreateDraft, recordCreationLayer},
  session: {ws, projectReadOnly},
  files: {projectPreparing},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen},
  fusion: {fusionSelection},
  searchForm: {reveal},
  dock: {editors},
  live: {
    hasBatchPositionDraft, livePendingRef, invalidRecordValues, invalidRelationValues, invalidSourceValues,
    invalidPositionValues, invalidLayerNames
  },
  travel: {showLayerReturn, canTravelLayer},
  readingSelection: {singleReader},
  views: {authoredConfig, viewScopeId},
  readingPlan: {readingSelectedDisplay},
  history: {historyOutcome},
  tools: {canvasLinkMode},
  draftStatus: {selectionDraftBlocked, historyDraftBlocked},
}: Inputs) {
  const canReturn = showLayerReturn && canTravelLayer(previewReading ? 'reading-selection' : undefined);
  const previewTools =
    singleReader && !!authoredConfig && !!readingSelectedDisplay && layerWorkspaceMode === 'preview' && canTravelLayer();
  const canExitTemporary = layerWorkspaceMode === 'edit' && !restoreWriting && !savingRelation && canTravelLayer('relation');
  const writerToolsDisabled =
    restoreWriting ||
    !!canvasCreateDraft ||
    !ws ||
    projectReadOnly ||
    projectPreparing ||
    layerEditorOpen ||
    stylePanelOpen ||
    nodeStyleOpen ||
    copyPanelOpen ||
    cutPanelOpen ||
    !!fusionSelection ||
    !!reveal ||
    !!historyOutcome ||
    canvasLinkMode;
  const layerToolsDisabled = writerToolsDisabled || layerWorkspaceMode === 'preview';
  const recordLayerId = recordCreationLayer?.scope === viewScopeId ? recordCreationLayer?.id : undefined;
  const explicitRecordLayer = recordLayerId ? authoredConfig?.layers.find((layer) => layer.id === recordLayerId) : undefined;
  const canRefreshSession =
    !editors.windows.length &&
    !selectionDraftBlocked &&
    !canvasCreateDraft &&
    !stylePanelOpen &&
    !nodeStyleOpen &&
    !copyPanelOpen &&
    !projectPreparing;
  contextRestoreDraftGuard.current = historyDraftBlocked || hasBatchPositionDraft || !!canvasCreateDraft || projectPreparing;
  const hasContextRestoreDraft = (session: string) => {
    if (layerActivity.pending() || contextRestoreDraftGuard.current || livePendingRef.current > 0) return true;
    return [invalidRecordValues, invalidRelationValues, invalidSourceValues, invalidPositionValues, invalidLayerNames].some((map) =>
      [...map.keys()].some((key) => {
        try {
          return JSON.parse(key)[0] === session;
        } catch {
          return true;
        }
      }),
    );
  };

  return {
    canReturn, previewTools, canExitTemporary, writerToolsDisabled, layerToolsDisabled, recordLayerId,
    explicitRecordLayer, canRefreshSession, hasContextRestoreDraft
  };
}

export type Availability = ReturnType<typeof createAvailability>;
