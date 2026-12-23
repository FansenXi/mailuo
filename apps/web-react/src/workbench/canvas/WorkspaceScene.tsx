import {SpatialWorkspace} from '../../spatial/SpatialWorkspace';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState,
    'session' | 'transitions' | 'searchForm' | 'viewport' | 'research' | 'reader' | 'layers' | 'selection' |
    'dock' | 'catalog' | 'lineSelection' | 'creation' | 'drafts' | 'relations'
  > &
  Pick<WorkspaceModel,
    'scene' | 'catalogLabels' | 'tools' | 'authoredScene' | 'views' | 'contextProjection' | 'readingSelection' |
    'readingPlan' | 'history' | 'travel'
  > &
  Pick<EditOperations, 'positionEditor' | 'nodeCreation' | 'drag' | 'inspectLine'> &
  Pick<WorkspaceActions, 'panels' | 'selectNode' | 'finder' | 'readingActions' | 'zoomTravel'>;

export function WorkspaceScene({
  session: {ws, workspaceCacheKey, startupError},
  transitions: {mode},
  searchForm: {reveal},
  viewport: {spatialControls, setSpatialReady, zoom},
  research: {context, entryAnchor},
  reader: {detailsOpen, previewReading, showReadingDock},
  layers: {layerWorkspaceMode, focusContextRenderIds, layerEditorOpen, layerHistoryDraft},
  selection: {selectedNodeRenderId, selected, canvasSelection},
  dock: {setInspectorPlace, narrow, reducedMotion},
  catalog: {snapshot},
  lineSelection: {selectedRelationId, selectedRelationRenderId},
  creation: {canvasCreateDraft},
  drafts: {pendingDraftAction},
  relations: {savingRelation},
  scene: {projection, renderView},
  catalogLabels: {empty, contentRecordIds, relationsList, canvasRoleName, relationTypeName},
  tools: {canvasCreateMode, dragQueue, canvasLinkMode},
  authoredScene: {
    spatialProjectionPending, currentSpatialProjection, authoredCanvas, versionedCanvas, paintRegistry, authoredNodeStyles,
    focusedNodeRenderId, selectedCanvasRenderIds, canvasLayerId
  },
  views: {viewScopeId, appearances},
  contextProjection: {contextMacroTarget, onSpatialZoom},
  readingSelection: {inspection, observation},
  readingPlan: {wholeEditingLayerId, temporaryLayers, activePick, editAttention, readingContext},
  history: {historyOutcome},
  travel: {layerNavigationAllowed, canTravelLayer},
  positionEditor: {placement},
  nodeCreation: {blankCreation},
  drag: {canvasNodeDrag},
  inspectLine: {inspectRelation, selectCanvasRelation},
  panels: {panelPlace, replacingPanel},
  selectNode: {selectCanvasRecord, pickingRelationRole},
  finder: {searchMatchRenderIds, searchSceneIds},
  readingActions: {compareWith, canvasContext, previewTarget, inspectRoute},
  zoomTravel: {handleSpatialLayerZoomInput},
}: Inputs) {
  return (
    <>
      {ws && projection ? (
        <SpatialWorkspace
          key={workspaceCacheKey}
          dormant={empty && !canvasCreateMode}
          projectionPending={spatialProjectionPending}
          retainingFrame={versionedCanvas.refreshing && !!currentSpatialProjection}
          preparingFirstRecord={empty && mode === 'record'}
          viewScopeId={viewScopeId}
          temporaryNavigation={!!reveal}
          controls={spatialControls}
          onReady={() => setSpatialReady(true)}
          resolveMacroTarget={context ? contextMacroTarget : undefined}
          contextEntryId={entryAnchor || undefined}
          view={renderView ?? ws.view}
          presentation={ws.presentation}
          organization={reveal ? undefined : ws.organization}
          graph={projection}
          authoredProjection={currentSpatialProjection}
          dragPreview={dragQueue.preview}
          authoredUnitScale={authoredCanvas.scene?.unitScale}
          authoredRegistry={paintRegistry}
          authoredNodeStyles={authoredNodeStyles?.value?.styles}
          showNodeContentAction={!detailsOpen || panelPlace === 'hidden'}
          contentRecordIds={contentRecordIds}
          recordAppearances={layerWorkspaceMode === 'edit' ? appearances : undefined}
          onOpenNodeContent={(id, renderId) => {
            inspection.reset();
            if (renderId !== selectedNodeRenderId || id !== selected || canvasSelection.length !== 1)
              selectCanvasRecord(id, renderId, false, {});
            if (previewReading) showReadingDock('details', true);
            else setInspectorPlace('docked');
          }}
          selectedNodeRenderId={focusedNodeRenderId}
          selectedNodeRenderIds={selectedCanvasRenderIds}
          searchMatchRenderIds={searchMatchRenderIds}
          focusLayerId={canvasLayerId}
          workLayerId={
            layerWorkspaceMode === 'edit' &&
            wholeEditingLayerId &&
            temporaryLayers.has(wholeEditingLayerId) &&
            !canvasLinkMode &&
            !pickingRelationRole &&
            !searchSceneIds?.size
              ? wholeEditingLayerId
              : undefined
          }
          focusContextRenderIds={focusContextRenderIds}
          records={snapshot!.records}
          relations={relationsList}
          relationIndex={snapshot!.relations}
          roleName={canvasRoleName}
          relationTypeName={relationTypeName}
          selectedId={selected}
          selectedRelationId={selectedRelationId}
          level={projection.level ?? 'overview'}
          semanticZoom={zoom}
          inspectorOpen={false}
          inspectorSide={narrow ? 'bottom' : 'right'}
          reducedMotion={reducedMotion}
          displayPick={activePick?.intent}
          onSelect={(id, renderId, additive, center) => {
            // The first record owns the comparison. Picking another record must
            // not navigate, even if that record is also a reading destination.
            if (previewReading && observation === 'compare') {
              if (id && renderId) compareWith(id, renderId);
              return;
            }
            inspection.reset();
            selectCanvasRecord(id, renderId, additive, renderId ? {pick: center ? 'center' : 'select'} : {});
          }}
          placement={placement}
          blankCreation={blankCreation}
          nodeDrag={canvasNodeDrag}
          onSelectRelation={
            canvasLinkMode ||
            pickingRelationRole ||
            !!canvasCreateDraft ||
            replacingPanel ||
            !!pendingDraftAction ||
            (layerEditorOpen && layerHistoryDraft) ||
            savingRelation ||
            !!historyOutcome
              ? undefined
              : (id, ratio, lines) => inspectRelation(() => selectCanvasRelation(id, ratio, lines))
          }
          selectedRelationRenderId={selectedRelationRenderId}
          suppressDoubleSelectNavigation={pickingRelationRole || canvasLinkMode || canvasCreateMode}
          onSemanticZoom={onSpatialZoom}
          onLayerZoomInput={layerNavigationAllowed && !inspection.panel && canTravelLayer() ? handleSpatialLayerZoomInput : undefined}
          onLevelChange={() => {
            /* 层级由投影重新计算，无需额外状态 */
          }}
          onFallback={() => setSpatialReady(false)}
          editAttention={editAttention}
          readingContext={canvasContext}
          highlightedRenderId={previewTarget}
          onHighlightDisplay={inspection.fromCanvas}
          onReadingLink={(readingContext || editAttention) && canTravelLayer('reading-selection') ? inspectRoute : undefined}
        />
      ) : !ws ? (
        <div className="loading">
          {startupError ? (
            <div role="alert">
              <p>无法打开工作区：{startupError}</p>
              <a href={window.location.pathname}>返回项目首页</a>
            </div>
          ) : (
            '正在装载知识网络…'
          )}
        </div>
      ) : null}
      {spatialProjectionPending &&
        (versionedCanvas.refreshing ? (
          <div className="spatial-loading spatial-refresh">
            <progress aria-label="更新图层" />
          </div>
        ) : (
          <div className="spatial-loading" role={versionedCanvas.error ? 'alert' : 'status'}>
            {versionedCanvas.error ? '图层布局未完成：' + versionedCanvas.error : <progress aria-label="正在更新三维画布" />}
          </div>
        ))}
      {authoredCanvas.error && (
        <div className="spatial-warnings" role="alert">
          图层布局未完成：{authoredCanvas.error}
        </div>
      )}
      {authoredNodeStyles?.error && (
        <div className="spatial-warnings" role="alert">
          节点样式无法读取：{authoredNodeStyles.error}
        </div>
      )}
    </>
  );
}
