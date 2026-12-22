import {useMemo} from 'react';
import {disambiguateOptions} from '../../ReferenceSelect';
import {canUseLayerNavigation} from '../../layer-input-mode';
import {authoredNodeDisplayName} from '../../AuthoredLayerEditor';
import {authoredReadingRoutes} from '../../../../../packages/view-engine/src/index.js';
import {nextReadingRoute, nodeDisplayRenderId} from '../../preview-reading';
import type {Views} from '../layers/useViews';
import type {Session} from '../project/useSessionState';
import type {Catalog} from '../project/useCatalogState';
import type {SelectedItems} from '../canvas/useSelectedItems';
import type {SearchForm} from '../search/useSearchFormState';
import type {ReadingPlan} from './useReadingPlan';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Reader} from './useReaderState';
import type {Layers} from '../layers/useLayersState';
import type {Tools} from '../canvas/useTools';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Styles} from '../layers/useStylesState';
import type {Clipboard} from '../canvas/useClipboardState';
import type {Creation} from '../canvas/useCreationState';
import type {Fusion} from '../records/useFusionState';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {Deletion} from '../canvas/useDeletionState';
import type {Drafts} from '../drafts/useDraftsState';
import type {Files} from '../project/useFilesState';
import type {History} from '../project/useHistory';
import type {Live} from '../drafts/useLiveState';
import type {Selection} from '../canvas/useSelectionState';

type Inputs = {
  views: Views; session: Session; catalog: Catalog; selectedItems: SelectedItems; searchForm: SearchForm;
  readingPlan: ReadingPlan; catalogLabels: CatalogLabels; reader: Reader; layers: Layers; tools: Tools;
  transitions: Transitions; styles: Styles; clipboard: Clipboard; creation: Creation; fusion: Fusion;
  lineSelection: LineSelection; deletion: Deletion; drafts: Drafts; files: Files; history: History; live: Live;
  selection: Selection;
};

export function useReadingRoutesModel({
  views: {authoredConfig, viewScopeId},
  session: {ws},
  catalog: {snapshot, panelData},
  selectedItems: {selectedNodeDisplay},
  searchForm: {reveal},
  readingPlan: {pendingReadingFocus, readingSelectedDisplay, readingRoutes, previousLayerVisit, heldPlane},
  catalogLabels: {referenceRecordNames, selectedRelation},
  reader: {previewReading},
  layers: {layerWorkspaceMode, layerEditorOpen},
  tools: {canvasLinkMode, canvasMoveMode, canvasCreateMode},
  transitions: {mode},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen},
  creation: {canvasCreateDraft},
  fusion: {fusionSelection, fusionDraftDirty},
  lineSelection: {relationLineChoices},
  deletion: {deletePrompt, selectionDelete},
  drafts: {pendingDraftAction},
  files: {projectPreparing},
  history: {historyOutcome, historyDraftBlocked, writingWorkspace},
  live: {recoveredLiveDraft, hasBatchPositionDraft, livePendingRef},
  selection: {selectedNodeRenderId},
}: Inputs){
  const routes=useMemo(()=>{
    if(!authoredConfig||!ws||!snapshot||!selectedNodeDisplay||reveal)return [];
    const nodeDisplayId=selectedNodeDisplay.nodeDisplayId;
    // Navigation may still target an incoming selection. Reuse its routes
    // only when both panels are describing the same occurrence.
    if(nodeDisplayId===(pendingReadingFocus?.nodeDisplayId??readingSelectedDisplay?.id))return readingRoutes;
    return authoredReadingRoutes({config:authoredConfig,viewId:ws.view.id,nodeDisplayId,
      graph:snapshot,schema:panelData!.schema,allowIncompleteRelations:true});
  },[authoredConfig,ws,snapshot,selectedNodeDisplay?.nodeDisplayId,!!reveal,pendingReadingFocus?.nodeDisplayId,readingSelectedDisplay?.id,readingRoutes,panelData]);
  const routeOptions=useMemo(()=>disambiguateOptions(routes.map(item=>{
    const name=authoredNodeDisplayName(item.node,authoredConfig!.nodeDisplays,id=>referenceRecordNames.get(id)??'未命名记录');
    const prefix=`${item.direction==='enter'?'进入':'缩回到'} ${item.layer.name} · `;
    return {...item,id:JSON.stringify([item.node.id,item.direction]),renderId:nodeDisplayRenderId(ws!.view.id,item.node.id),prefix,label:prefix+name};
  })),[routes,authoredConfig,referenceRecordNames,ws?.view.id]);
  const showLayerReturn=!!previousLayerVisit&&!reveal&&
    (previousLayerVisit.viewScope===viewScopeId||!!(previewReading&&previousLayerVisit.reader));
  const layerNavigationAllowed=canUseLayerNavigation({mode:layerWorkspaceMode,
    tool:canvasLinkMode?'link':canvasMoveMode?'move':'select',
    dialogOpen:mode!=='explore'||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||!!selectedRelation,
    temporaryReveal:!!reveal});

  function canTravelLayer(replace?:'relation'|'reading-selection'){
    return mode==='explore'&&!canvasLinkMode&&!canvasMoveMode&&!canvasCreateMode&&!canvasCreateDraft&&!reveal&&
      !layerEditorOpen&&!stylePanelOpen&&!nodeStyleOpen&&!copyPanelOpen&&!cutPanelOpen&&!fusionSelection&&
      (!!replace||!selectedRelation)&&(replace==='reading-selection'||!relationLineChoices.length)&&!deletePrompt&&!selectionDelete&&!pendingDraftAction&&!projectPreparing&&!historyOutcome&&
      !historyDraftBlocked&&!recoveredLiveDraft&&!hasBatchPositionDraft&&!fusionDraftDirty&&!writingWorkspace.current&&!livePendingRef.current;
  }
  // A single click can inspect the exposed landing without moving the camera.
  // Finish that step before offering any of the landing's own destinations.
  const nextNode=heldPlane
    ?(heldPlane.nextRenderId===selectedNodeRenderId?readingSelectedDisplay:undefined)
    :authoredConfig&&selectedNodeDisplay&&nextReadingRoute(authoredConfig,selectedNodeDisplay.layerId,routes)?.node;

  return {routes, routeOptions, showLayerReturn, layerNavigationAllowed, canTravelLayer, nextNode};
}

export type ReadingRoutesModel = ReturnType<typeof useReadingRoutesModel>;
