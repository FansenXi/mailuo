import {useMemo} from 'react';
import {edgePaintOf, prepareAuthoredStyles} from '../../../../../packages/presentation-engine/src/index.js';
import {relationAtDisplay, scopeEdit} from '../../semantic-visibility';
import {relationDisplayRenderId} from '../../preview-reading';
import {type PreviewRelationTarget} from '../navigation/selection-types';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {InspectLine} from '../relations/useInspectLine';
import type {Session} from '../project/useSessionState';
import type {Views} from './useViews';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Layers} from './useLayersState';
import type {History} from '../project/useHistory';
import type {Reader} from '../reading/useReaderState';
import type {ReadingRoutesModel} from '../reading/useReadingRoutesModel';
import type {ModeSwitch} from '../navigation/createModeSwitch';
import type {Preview} from '../reading/usePreview';
import type {Catalog} from '../project/useCatalogState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {Styles} from './useStylesState';

type Inputs = {
  lineSelection: LineSelection; inspectLine: InspectLine; session: Session; views: Views;
  catalogLabels: CatalogLabels; layers: Layers; history: History; reader: Reader;
  readingRoutesModel: ReadingRoutesModel; modeSwitch: ModeSwitch; preview: Preview; catalog: Catalog;
  authoredScene: AuthoredScene; styles: Styles;
};

export function useConnectionStyle({
  lineSelection: {selectedRelationRenderId, selectedRelationId, latestLine},
  inspectLine: {authoredBranchFor, openRelationLine},
  session: {ws, projectReadOnly, latestWorkspace},
  views: {authoredConfig},
  catalogLabels: {selectedRelation},
  layers: {layerWorkspaceMode, pendingLayerFocus, pendingLayerReturn},
  history: {submitEdit},
  reader: {previewReading},
  readingRoutesModel: {canTravelLayer},
  modeSwitch: {changeMode},
  preview: {setPreviewMode},
  catalog: {snapshot},
  authoredScene: {canvasRegistry},
  styles: {stylePanelOpen},
}: Inputs){
  const activeLine=selectedRelationRenderId?authoredBranchFor(selectedRelationRenderId):undefined;
  const selectedWholeDisplay=selectedRelationRenderId&&!activeLine&&ws&&authoredConfig?authoredConfig.relationDisplays.find(display=>
    display.relationId===selectedRelationId&&relationDisplayRenderId(ws.view.id,display.id)===selectedRelationRenderId):undefined;
  const inspectedDisplay=activeLine??selectedWholeDisplay;
  const appearance=selectedWholeDisplay??(activeLine&&authoredConfig?.relationDisplays.find(item=>
    item.id===activeLine.displayId&&item.relationId===selectedRelationId));
  const pinned=appearance?.mailuoVisibleSemanticIds;
  const onCanvas=selectedRelation&&pinned?relationAtDisplay(selectedRelation,pinned):selectedRelation;
  async function saveAppearance(ids:readonly string[]|null){
    if(!ws||!appearance||projectReadOnly||layerWorkspaceMode!=='edit')throw Error('请在画布上重新选择这处连线。');
    const current=ws;
    await submitEdit(current,{
      action:{kind:'edit',operations:[
      {type:'view.edit',viewId:current.view.id,operations:[scopeEdit(appearance,ids)]},
    ]},
      canCommit:()=>latestWorkspace.current===current
    });
    // The segment originally picked may now be hidden. Keep the inspector
    // attached to the stable appearance, not an omitted role branch.
    openRelationLine(appearance.relationId,relationDisplayRenderId(current.view.id,appearance.id));
  }
  const readingRelation:PreviewRelationTarget|undefined=previewReading&&selectedRelation&&selectedRelationRenderId&&
    inspectedDisplay?.relationId===selectedRelation.id
    ?{relationId:selectedRelation.id,renderId:selectedRelationRenderId,layerId:inspectedDisplay.layerId}:undefined;
  function transferReadingRelation(target:PreviewRelationTarget){
    if(!previewReading||projectReadOnly||pendingLayerFocus.current||pendingLayerReturn.current||!canTravelLayer('relation'))return;
    changeMode('explore',false,()=>setPreviewMode(false,undefined,target));
  }
  const lineStyleTarget=activeLine?{displayId:activeLine.displayId,branchId:activeLine.branchId}:
    selectedWholeDisplay?.branches.length?{displayId:selectedWholeDisplay.id}:undefined;
  // A view may name the same relation differently on different displays.
  // Resolve against the selected display, including the legacy canvas path.
  const readingCaption=useMemo(()=>{
    if(!previewReading||!lineStyleTarget||!selectedRelation||!onCanvas||!ws||!snapshot)return;
    const styles=canvasRegistry?.styles??prepareAuthoredStyles(ws.view,snapshot);
    if(styles.status==='ready'){
      const paint=styles.edgePaint?styles.edgePaint(lineStyleTarget):edgePaintOf(styles.resolveEdge(lineStyleTarget));
      if(paint?.name?.trim())return paint.name.trim();
    }
    const item=onCanvas?.mailuoSemantics?.items;
    if(item&&item.length!==1)return;
    const name=(item?.[0]??selectedRelation).fields[ws.presentation.fieldRoles.label];
    return typeof name==='string'?name.trim():undefined;
  },[!!previewReading,lineStyleTarget?.displayId,lineStyleTarget?.branchId,selectedRelation,pinned,canvasRegistry?.styles,ws?.view,ws?.presentation,snapshot]);
  if(lineStyleTarget)latestLine.current=lineStyleTarget;
  else if(!stylePanelOpen||!selectedRelationRenderId)latestLine.current=undefined;

  return {
    activeLine, selectedWholeDisplay, appearance, pinned, onCanvas, saveAppearance, readingRelation,
    transferReadingRelation, lineStyleTarget, readingCaption
  };
}

export type ConnectionStyle = ReturnType<typeof useConnectionStyle>;
