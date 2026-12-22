import {SpatialWorkspace} from '../../spatial/SpatialWorkspace';
import type {Session} from '../project/useSessionState';
import type {Scene} from './useScene';
import type {EmptyState} from './createEmptyState';
import type {Tools} from './useTools';
import type {AuthoredScene} from './useAuthoredScene';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Views} from '../layers/useViews';
import type {SearchForm} from '../search/useSearchFormState';
import type {Viewport} from './useViewportState';
import type {Research} from '../context/useResearchState';
import type {ContextProjection} from '../context/useContextProjection';
import type {Reader} from '../reading/useReaderState';
import type {Panels} from '../panels/usePanels';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Layers} from '../layers/useLayersState';
import type {ReadingSelection} from '../reading/useReadingSelection';
import type {Selection} from './useSelectionState';
import type {SelectNode} from './useSelectNode';
import type {Dock} from '../panels/useDockState';
import type {Finder} from '../search/useFinder';
import type {ReadingPlan} from '../reading/useReadingPlan';
import type {Catalog} from '../project/useCatalogState';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {ReadingActions} from '../reading/useReadingActions';
import type {PositionEditor} from './usePositionEditor';
import type {NodeCreation} from './createNodeCreation';
import type {Drag} from './createDrag';
import type {Creation} from './useCreationState';
import type {Drafts} from '../drafts/useDraftsState';
import type {Relations} from '../relations/useRelationsState';
import type {History} from '../project/useHistory';
import type {InspectLine} from '../relations/useInspectLine';
import type {ReadingRoutesModel} from '../reading/useReadingRoutesModel';
import type {ZoomTravel} from '../reading/createZoomTravel';

type Inputs = {
  session: Session; scene: Scene; emptyState: EmptyState; tools: Tools; authoredScene: AuthoredScene;
  transitions: Transitions; views: Views; searchForm: SearchForm; viewport: Viewport; research: Research;
  contextProjection: ContextProjection; reader: Reader; panels: Panels; catalogLabels: CatalogLabels;
  layers: Layers; readingSelection: ReadingSelection; selection: Selection; selectNode: SelectNode; dock: Dock;
  finder: Finder; readingPlan: ReadingPlan; catalog: Catalog; lineSelection: LineSelection;
  readingActions: ReadingActions; positionEditor: PositionEditor; nodeCreation: NodeCreation; drag: Drag;
  creation: Creation; drafts: Drafts; relations: Relations; history: History; inspectLine: InspectLine;
  readingRoutesModel: ReadingRoutesModel; zoomTravel: ZoomTravel;
};

export function WorkspaceScene({
  session: {ws, workspaceCacheKey, startupError},
  scene: {projection, renderView},
  emptyState: {empty},
  tools: {canvasCreateMode, dragQueue, canvasLinkMode},
  authoredScene: {
    spatialProjectionPending, currentSpatialProjection, authoredCanvas, versionedCanvas, authoredNodeStyles,
    focusedNodeRenderId, selectedCanvasRenderIds, canvasLayerId
  },
  transitions: {mode},
  views: {viewScopeId, appearances},
  searchForm: {reveal},
  viewport: {spatialControls, setSpatialReady, zoom},
  research: {context, entryAnchor},
  contextProjection: {contextMacroTarget, onSpatialZoom},
  reader: {detailsOpen, previewReading, showReadingDock},
  panels: {panelPlace, replacingPanel},
  catalogLabels: {contentRecordIds, relationsList, canvasRoleName, relationTypeName},
  layers: {layerWorkspaceMode, focusContextRenderIds, layerEditorOpen, layerHistoryDraft},
  readingSelection: {inspection, observation},
  selection: {selectedNodeRenderId, selected, canvasSelection},
  selectNode: {selectCanvasRecord, pickingRelationRole},
  dock: {setInspectorPlace, narrow, reducedMotion},
  finder: {searchMatchRenderIds, searchSceneIds},
  readingPlan: {wholeEditingLayerId, temporaryLayers, activePick, editAttention, readingContext},
  catalog: {wsSnapshot},
  lineSelection: {selectedRelationId, selectedRelationRenderId},
  readingActions: {compareWith, canvasContext, previewTarget, inspectRoute},
  positionEditor: {placement},
  nodeCreation: {blankCreation},
  drag: {canvasNodeDrag},
  creation: {canvasCreateDraft},
  drafts: {pendingDraftAction},
  relations: {savingRelation},
  history: {historyOutcome},
  inspectLine: {inspectRelation, selectCanvasRelation},
  readingRoutesModel: {layerNavigationAllowed, canTravelLayer},
  zoomTravel: {handleSpatialLayerZoomInput},
}: Inputs){
  return <>
    {ws&&projection?<SpatialWorkspace key={workspaceCacheKey} dormant={empty&&!canvasCreateMode} projectionPending={spatialProjectionPending}
      preparingFirstRecord={empty&&mode==='record'}
      viewScopeId={viewScopeId}
      temporaryNavigation={!!reveal}
      controls={spatialControls}
      onReady={()=>setSpatialReady(true)}
      resolveMacroTarget={context?contextMacroTarget:undefined}
      contextEntryId={entryAnchor||undefined}
      view={renderView??ws.view}
      presentation={ws.presentation}
      organization={reveal?undefined:ws.organization}
      graph={projection}
      authoredProjection={currentSpatialProjection} dragPreview={dragQueue.preview} authoredUnitScale={authoredCanvas.scene?.unitScale}
      authoredRegistry={versionedCanvas.registry}
      authoredNodeStyles={authoredNodeStyles?.value?.styles}
      showNodeContentAction={!detailsOpen||panelPlace==='hidden'}
      contentRecordIds={contentRecordIds}
      recordAppearances={layerWorkspaceMode==='edit'?appearances:undefined}
      onOpenNodeContent={(id,renderId)=>{
        inspection.reset();
        if(renderId!==selectedNodeRenderId||id!==selected||canvasSelection.length!==1)
          selectCanvasRecord(id,renderId,false,{});
        if(previewReading)showReadingDock('details',true);
        else setInspectorPlace('docked');
      }}
      selectedNodeRenderId={focusedNodeRenderId}
      selectedNodeRenderIds={selectedCanvasRenderIds}
      searchMatchRenderIds={searchMatchRenderIds}
      focusLayerId={canvasLayerId}
      workLayerId={layerWorkspaceMode==='edit'&&wholeEditingLayerId&&temporaryLayers.has(wholeEditingLayerId)&&
        !canvasLinkMode&&!pickingRelationRole&&!searchSceneIds?.size?wholeEditingLayerId:undefined}
      focusContextRenderIds={focusContextRenderIds}
      records={wsSnapshot!.records}
      relations={relationsList}
      roleName={canvasRoleName}
      relationTypeName={relationTypeName}
      selectedId={selected}
      selectedRelationId={selectedRelationId}
      level={projection.level??'overview'}
      semanticZoom={zoom}
      inspectorOpen={false}
      inspectorSide={narrow?'bottom':'right'}
      reducedMotion={reducedMotion}
      displayPick={activePick?.intent}
      onSelect={(id,renderId,additive,center)=>{
        // The first record owns the comparison. Picking another record must
        // not navigate, even if that record is also a reading destination.
        if(previewReading&&observation==='compare'){
          if(id&&renderId)compareWith(id,renderId);
          return;
        }
        inspection.reset();
        selectCanvasRecord(id,renderId,additive,renderId?{pick:center?'center':'select'}:{});
      }}
      placement={placement}
      blankCreation={blankCreation}
      nodeDrag={canvasNodeDrag}
      onSelectRelation={canvasLinkMode||pickingRelationRole||!!canvasCreateDraft||replacingPanel||!!pendingDraftAction||
        layerEditorOpen&&layerHistoryDraft||savingRelation||!!historyOutcome?undefined:
        (id,ratio,lines)=>inspectRelation(()=>selectCanvasRelation(id,ratio,lines))}
      selectedRelationRenderId={selectedRelationRenderId}
      suppressDoubleSelectNavigation={pickingRelationRole||canvasLinkMode||canvasCreateMode}
      onSemanticZoom={onSpatialZoom}
      onLayerZoomInput={layerNavigationAllowed&&!inspection.panel&&canTravelLayer()?handleSpatialLayerZoomInput:undefined}
      onLevelChange={()=>{/* 层级由投影重新计算，无需额外状态 */}}
      onFallback={()=>setSpatialReady(false)}
      editAttention={editAttention}
      readingContext={canvasContext}
      highlightedRenderId={previewTarget}
      onHighlightDisplay={inspection.fromCanvas}
      onReadingLink={(readingContext||editAttention)&&canTravelLayer('reading-selection')?inspectRoute:undefined}
    />
    :!ws?<div className="loading">{startupError?<div role="alert"><p>无法打开工作区：{startupError}</p><a href={window.location.pathname}>返回项目首页</a></div>:'正在装载知识网络…'}</div>:null}
    {spatialProjectionPending&&(versionedCanvas.refreshing
      ?<div className="spatial-loading spatial-refresh"><progress aria-label="更新图层"/></div>
      :<div className="spatial-loading" role={versionedCanvas.error?'alert':'status'}>{versionedCanvas.error?'图层布局未完成：'+versionedCanvas.error:<progress aria-label="正在更新三维画布"/>}</div>)}
    {authoredCanvas.error&&<div className="spatial-warnings" role="alert">图层布局未完成：{authoredCanvas.error}</div>}
    {authoredNodeStyles?.error&&<div className="spatial-warnings" role="alert">节点样式无法读取：{authoredNodeStyles.error}</div>}
  </>;
}
