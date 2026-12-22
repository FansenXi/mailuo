import {AuthoringLayerList} from '../../AuthoringLayerList';
import {nodeDisplayRenderId} from '../../preview-reading';
import type {ContextProjection} from '../context/useContextProjection';
import type {Viewport} from '../canvas/useViewportState';
import type {ContextNavigation} from '../context/useContextNavigation';
import type {SelectedItems} from '../canvas/useSelectedItems';
import type {Selection} from '../canvas/useSelectionState';
import type {Views} from './useViews';
import type {Layers} from './useLayersState';
import type {Contents} from './useContents';
import type {ConnectionStyle} from './useConnectionStyle';
import type {Session} from '../project/useSessionState';
import type {Reader} from '../reading/useReaderState';
import type {ReadingSelection} from '../reading/useReadingSelection';
import type {ReadingActions} from '../reading/useReadingActions';
import type {LayerFocus} from './createLayerFocus';
import type {SelectNode} from '../canvas/useSelectNode';
import type {ReadingRoutesModel} from '../reading/useReadingRoutesModel';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {Files} from '../project/useFilesState';
import type {Creation} from '../canvas/useCreationState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Styles} from './useStylesState';
import type {Clipboard} from '../canvas/useClipboardState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Relations} from '../relations/useRelationsState';
import type {Drafts} from '../drafts/useDraftsState';
import type {Positions} from '../canvas/usePositionsState';
import type {ActiveLayer} from './useActiveLayer';
import type {ViewNavigation} from '../navigation/createViewNavigation';
import type {Visibility} from './createVisibility';
import type {ReadingPlan} from '../reading/useReadingPlan';
import type {Availability} from '../project/createAvailability';
import type {LayerChanges} from './createLayerChanges';
import type {EmptyState} from '../canvas/createEmptyState';

type Inputs = {
  contextProjection: ContextProjection; viewport: Viewport; contextNavigation: ContextNavigation;
  selectedItems: SelectedItems; selection: Selection; views: Views; layers: Layers; contents: Contents;
  connectionStyle: ConnectionStyle; session: Session; reader: Reader; readingSelection: ReadingSelection;
  readingActions: ReadingActions; layerFocus: LayerFocus; selectNode: SelectNode;
  readingRoutesModel: ReadingRoutesModel; authoredScene: AuthoredScene; files: Files; creation: Creation;
  transitions: Transitions; styles: Styles; clipboard: Clipboard; searchForm: SearchForm; relations: Relations;
  drafts: Drafts; positions: Positions; activeLayer: ActiveLayer; viewNavigation: ViewNavigation;
  visibility: Visibility; readingPlan: ReadingPlan; availability: Availability; layerChanges: LayerChanges;
  emptyState: EmptyState;
};

export function LayersAndTopics({
  contextProjection: {entryContexts, anchorDisplayResolved},
  viewport: {spatialReady},
  contextNavigation: {openContextFromAnchor},
  selectedItems: {semanticConfig},
  selection: {selected, selectRecordId, canvasSelection},
  views: {authoredConfig, viewScopeId, authoringLayer},
  layers: {layerActivity, layerEditorOpen, layerWorkspaceMode},
  contents: {layerContents, layerSelectionCounts},
  connectionStyle: {activeLine, selectedWholeDisplay},
  session: {ws, projectReadOnly},
  reader: {previewReading},
  readingSelection: {observation, inspection},
  readingActions: {compareWith, openDirectoryRelation},
  layerFocus: {focusLayerForTarget},
  selectNode: {selectCanvasRecord},
  readingRoutesModel: {canTravelLayer},
  authoredScene: {spatialProjectionPending},
  files: {projectPreparing},
  creation: {canvasCreateDraft},
  transitions: {mode},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen},
  searchForm: {reveal},
  relations: {savingRelation},
  drafts: {editorDraftDirty, pendingDraftAction},
  positions: {positionHistoryDraft},
  activeLayer: {selectAuthoringLayer},
  viewNavigation: {readLayer},
  visibility: {setLayerVisibility, exitTemporaryLayer, reorderAuthoringLayer},
  readingPlan: {revealedEditingLayer, scopedDisplays, temporaryLayers},
  availability: {canExitTemporary, layerToolsDisabled},
  layerChanges: {openLayerEditor, createRecordOnLayer},
  emptyState: {empty},
}: Inputs){
  return <>
    <div className="dock-topics" role="region" aria-label="研究专题">
      {entryContexts.map(item=><button className="zoom-chip" key={item.context.id} disabled={!spatialReady||!anchorDisplayResolved}
      onClick={()=>openContextFromAnchor(item.context.id)}>进入专题：{item.context.label}{entryContexts.filter(candidate=>candidate.context.label===item.context.label).length>1?` · ${item.context.id}`:''}</button>)}
      {!!entryContexts.length&&!anchorDisplayResolved&&<span className="help">请先在画布中选择要进入的具体显示。</span>}
      {!entryContexts.length&&!semanticConfig?.detailBundles?.length&&<span className="help">此视图还没有可进入的专题。</span>}
      {!!semanticConfig?.detailBundles?.length&&<select className="corpus-topics" aria-label="选择研究专题" value={selected.startsWith('group:')?selected:''} onChange={e=>{if(e.target.value)selectRecordId(e.target.value);}}>
        <option value="">选择研究专题</option>
        {semanticConfig.detailBundles.map(bundle=><option key={bundle.id} value={'group:'+bundle.id}>{bundle.label}</option>)}
      </select>}
    </div>
    {authoredConfig&&<div className="authoring-layer-dock" role="group" aria-label="当前视图图层">
      <AuthoringLayerList blockedBy={layerActivity} key={viewScopeId} layers={authoredConfig.layers} currentLayerId={authoringLayer?.id??null}
        docked contents={layerContents} selectedNodeDisplayIds={new Set(canvasSelection.flatMap(item=>item.nodeDisplayId?[item.nodeDisplayId]:[]))}
        selectedRelationDisplayId={activeLine?.displayId??selectedWholeDisplay?.id}
        onNode={(id,additive,center)=>{
          const node=authoredConfig.nodeDisplays.find(item=>item.id===id);
          if(node&&ws){
            const renderId=nodeDisplayRenderId(ws.view.id,node.id);
            if(previewReading&&observation==='compare'){compareWith(node.entityId,renderId);return;}
            inspection.reset();
            if(!previewReading)focusLayerForTarget(node.layerId);
            selectCanvasRecord(node.entityId,renderId,additive,{pick:center?'center':'select'});
          }
        }}
        onRelation={openDirectoryRelation} selectionCounts={layerSelectionCounts}
        disabled={previewReading?!canTravelLayer('reading-selection')||spatialProjectionPending||!spatialReady:
          projectReadOnly||projectPreparing||!!canvasCreateDraft||(mode!=='explore'&&mode!=='record'&&mode!=='position')||stylePanelOpen||nodeStyleOpen||copyPanelOpen||!!reveal||savingRelation}
        lockSelection={layerEditorOpen}
        draftPending={editorDraftDirty||positionHistoryDraft}
        onSelect={selectAuthoringLayer} onReadLayer={readLayer} onToggleVisibility={setLayerVisibility}
        revealedLayerId={revealedEditingLayer??null}
        focusedDisplayIdsByLayer={scopedDisplays}
        temporaryLayers={temporaryLayers} preview={layerWorkspaceMode==='preview'} onExitTemporary={canExitTemporary?exitTemporaryLayer:undefined}
        onEditLayer={id=>{if(!layerToolsDisabled)openLayerEditor({layerId:id});}}
        onCreateRecord={createRecordOnLayer} createRecordDisabled={layerToolsDisabled||!!pendingDraftAction}
        onReorderLayer={(id,index)=>void reorderAuthoringLayer(id,index)}/>
    </div>}
    {!authoredConfig&&!empty&&<p className="dock-hint">当前视图还没有图层。</p>}
  </>;
}
