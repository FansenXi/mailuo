import {AuthoringLayerList} from '../../AuthoringLayerList';
import {nodeDisplayRenderId} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState,
    'viewport' | 'selection' | 'layers' | 'session' | 'reader' | 'files' | 'creation' | 'transitions' |
    'styles' | 'clipboard' | 'searchForm' | 'relations' | 'drafts' | 'positions'
  > &
  Pick<WorkspaceModel,
    'contextProjection' | 'selectedItems' | 'views' | 'readingSelection' | 'travel' | 'authoredScene' |
    'readingPlan' | 'catalogLabels'
  > &
  Pick<EditOperations, 'layerFocus' | 'activeLayer'> &
  Pick<WorkspaceActions,
    'contextNavigation' | 'contents' | 'connectionStyle' | 'readingActions' | 'selectNode' | 'viewNavigation' |
    'visibility' | 'availability' | 'layerChanges'
  >;

export function LayersAndTopics({
  viewport: {spatialReady},
  selection: {selected, selectRecordId, canvasSelection},
  layers: {layerActivity, layerEditorOpen, layerWorkspaceMode},
  session: {ws, projectReadOnly},
  reader: {previewReading},
  files: {projectPreparing},
  creation: {canvasCreateDraft},
  transitions: {mode},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen},
  searchForm: {reveal},
  relations: {savingRelation},
  drafts: {editorDraftDirty, pendingDraftAction},
  positions: {positionHistoryDraft},
  contextProjection: {entryContexts, anchorDisplayResolved},
  selectedItems: {semanticConfig},
  views: {authoredConfig, viewScopeId, authoringLayer},
  readingSelection: {observation, inspection},
  travel: {canTravelLayer},
  authoredScene: {spatialProjectionPending},
  readingPlan: {revealedEditingLayer, scopedDisplays, temporaryLayers},
  catalogLabels: {empty},
  layerFocus: {focusLayerForTarget},
  activeLayer: {selectAuthoringLayer},
  contextNavigation: {openContextFromAnchor},
  contents: {layerContents, layerSelectionCounts},
  connectionStyle: {activeLine, selectedWholeDisplay},
  readingActions: {compareWith, openDirectoryRelation},
  selectNode: {selectCanvasRecord},
  viewNavigation: {readLayer},
  visibility: {setLayerVisibility, exitTemporaryLayer, reorderAuthoringLayer},
  availability: {canExitTemporary, layerToolsDisabled},
  layerChanges: {openLayerEditor, createRecordOnLayer},
}: Inputs) {
  return (
    <>
      <div className="dock-topics" role="region" aria-label="研究专题">
        {entryContexts.map((item) => (
          <button
            className="zoom-chip"
            key={item.context.id}
            disabled={!spatialReady || !anchorDisplayResolved}
            onClick={() => openContextFromAnchor(item.context.id)}
          >
            进入专题：{item.context.label}
            {entryContexts.filter((candidate) => candidate.context.label === item.context.label).length > 1
              ? ` · ${item.context.id}`
              : ''}
          </button>
        ))}
        {!!entryContexts.length && !anchorDisplayResolved && <span className="help">请先在画布中选择要进入的具体显示。</span>}
        {!entryContexts.length && !semanticConfig?.detailBundles?.length && <span className="help">此视图还没有可进入的专题。</span>}
        {!!semanticConfig?.detailBundles?.length && (
          <select
            className="corpus-topics"
            aria-label="选择研究专题"
            value={selected.startsWith('group:') ? selected : ''}
            onChange={(e) => {
              if (e.target.value) selectRecordId(e.target.value);
            }}
          >
            <option value="">选择研究专题</option>
            {semanticConfig.detailBundles.map((bundle) => (
              <option key={bundle.id} value={'group:' + bundle.id}>
                {bundle.label}
              </option>
            ))}
          </select>
        )}
      </div>
      {authoredConfig && (
        <div className="authoring-layer-dock" role="group" aria-label="当前视图图层">
          <AuthoringLayerList
            blockedBy={layerActivity}
            key={viewScopeId}
            layers={authoredConfig.layers}
            currentLayerId={authoringLayer?.id ?? null}
            docked
            contents={layerContents}
            selectedNodeDisplayIds={new Set(canvasSelection.flatMap((item) => (item.nodeDisplayId ? [item.nodeDisplayId] : [])))}
            selectedRelationDisplayId={activeLine?.displayId ?? selectedWholeDisplay?.id}
            onNode={(id, additive, center) => {
              const node = authoredConfig.nodeDisplays.find((item) => item.id === id);
              if (node && ws) {
                const renderId = nodeDisplayRenderId(ws.view.id, node.id);
                if (previewReading && observation === 'compare') {
                  compareWith(node.entityId, renderId);
                  return;
                }
                inspection.reset();
                if (!previewReading) focusLayerForTarget(node.layerId);
                selectCanvasRecord(node.entityId, renderId, additive, {pick: center ? 'center' : 'select'});
              }
            }}
            onRelation={openDirectoryRelation}
            selectionCounts={layerSelectionCounts}
            disabled={
              previewReading
                ? !canTravelLayer('reading-selection') || spatialProjectionPending || !spatialReady
                : projectReadOnly ||
                  projectPreparing ||
                  !!canvasCreateDraft ||
                  (mode !== 'explore' && mode !== 'record' && mode !== 'position') ||
                  stylePanelOpen ||
                  nodeStyleOpen ||
                  copyPanelOpen ||
                  !!reveal ||
                  savingRelation
            }
            lockSelection={layerEditorOpen}
            draftPending={editorDraftDirty || positionHistoryDraft}
            onSelect={selectAuthoringLayer}
            onReadLayer={readLayer}
            onToggleVisibility={setLayerVisibility}
            revealedLayerId={revealedEditingLayer ?? null}
            focusedDisplayIdsByLayer={scopedDisplays}
            temporaryLayers={temporaryLayers}
            preview={layerWorkspaceMode === 'preview'}
            onExitTemporary={canExitTemporary ? exitTemporaryLayer : undefined}
            onEditLayer={(id) => {
              if (!layerToolsDisabled) openLayerEditor({layerId: id});
            }}
            onCreateRecord={createRecordOnLayer}
            createRecordDisabled={layerToolsDisabled || !!pendingDraftAction}
            onReorderLayer={(id, index) => void reorderAuthoringLayer(id, index)}
          />
        </div>
      )}
      {!authoredConfig && !empty && <p className="dock-hint">当前视图还没有图层。</p>}
    </>
  );
}
