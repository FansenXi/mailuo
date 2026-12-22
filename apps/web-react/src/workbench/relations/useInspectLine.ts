import {useEffect} from 'react';
import type {ProjectedAuthoredBranch} from '../../../../../packages/core-model/src/index.js';
import {directPair} from '../../relation-semantic-form';
import {relationAtDisplay} from '../../semantic-visibility';
import {type VisibleRelationChoice} from '../../VisibleRelationFinder';
import {sharedDirectHit, type RelationLineHit} from '../../network-display';
import {relationDisplayRenderId} from '../../preview-reading';
import type {Reader} from '../reading/useReaderState';
import type {Dock} from '../panels/useDockState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Layers} from '../layers/useLayersState';
import type {ModeSwitch} from '../navigation/createModeSwitch';
import type {LineSelection} from './useLineSelectionState';
import type {Deletion} from '../canvas/useDeletionState';
import type {Selection} from '../canvas/useSelectionState';
import type {Scene} from '../canvas/useScene';
import type {LayerFocus} from '../layers/createLayerFocus';
import type {Catalog} from '../project/useCatalogState';
import type {Session} from '../project/useSessionState';
import type {CatalogLabels} from '../records/useCatalogLabels';

type Inputs = {
  reader: Reader; dock: Dock; transitions: Transitions; layers: Layers; modeSwitch: ModeSwitch;
  lineSelection: LineSelection; deletion: Deletion; selection: Selection; scene: Scene; layerFocus: LayerFocus;
  catalog: Catalog; session: Session; catalogLabels: CatalogLabels;
};

export function useInspectLine({
  reader: {previewReading, showReadingDock},
  dock: {inspectorPlace, setInspectorPlace, editors},
  transitions: {mode},
  layers: {layerEditorOpen, layerWorkspaceMode},
  modeSwitch: {changeMode},
  lineSelection: {
    relationFinderSelection, setRelationPanelSide, clearRelationSelection, selectedRelationId,
    relationInspector, selectedRelationRenderId, latestLine, setRelationSelection, setRelationLineChoices,
    relationSelection, relationLineChoices, removingBranch
  },
  deletion: {setDeletePrompt},
  selection: {selected},
  scene: {projection},
  layerFocus: {adoptCanvasLayer},
  catalog: {snapshot},
  session: {ws},
  catalogLabels: {relationTypes},
}: Inputs){
  // Resolve the destination only after the previous editor has released it.
  // A cancelled transition must not publish a hidden relation selection.
  function inspectRelation(select:()=>void){
    const revealTarget=()=>{
      if(previewReading)showReadingDock('details',true);
      else{
        if(inspectorPlace==='hidden')setInspectorPlace('docked');
        editors.showSelection();
      }
      select();
    };
    if(mode==='explore'&&!layerEditorOpen)revealTarget();
    else changeMode('explore',false,{select:revealTarget});
  }
  function openFinderRelation(choice:VisibleRelationChoice,trigger:HTMLElement){
    inspectRelation(()=>{
      relationFinderSelection.current={trigger,focusPending:true};
      setRelationPanelSide('right');
      openRelationLine(choice.relationId,choice.renderId);
    });
  }
  function closeRelationDetails(){
    const trigger=relationFinderSelection.current?.trigger;
    clearRelationSelection();
    if(trigger?.isConnected)trigger.focus();
  }
  useEffect(()=>{
    const origin=relationFinderSelection.current;
    if(!origin?.focusPending||!selectedRelationId||!relationInspector.current)return;
    origin.focusPending=false;
    relationInspector.current.focus();
  },[selectedRelationId,selectedRelationRenderId]);
  function openRelationLine(id:string,renderId?:string){
    if(previewReading)showReadingDock('details',true);
    const branch=renderId?authoredBranchFor(renderId):undefined;
    latestLine.current=branch?{displayId:branch.displayId,branchId:branch.branchId}:undefined;
    setDeletePrompt(undefined);
    setRelationSelection(id?{id,renderId,subject:selected}:undefined);
    setRelationLineChoices([]);
  }
  function authoredBranchFor(renderId:string):ProjectedAuthoredBranch|undefined{
    const edge=projection?.edges.find(candidate=>candidate.renderId===renderId);
    return edge&&'branchId' in edge?edge as ProjectedAuthoredBranch:undefined;
  }
  function selectCanvasRelation(id:string,screenRatio:number,lines:readonly RelationLineHit[]=[]){
    adoptCanvasLayer();
    relationFinderSelection.current=undefined;
    setRelationPanelSide(screenRatio>.5?'left':'right');
    const direct=!previewReading&&sharedDirectHit(lines,authoredBranchFor,id=>{
      const relation=snapshot?.relations.get(id);
      return !!relation&&!!directPair(relation);
    });
    if(direct&&ws){
      openRelationLine(direct.relationId,relationDisplayRenderId(ws.view.id,direct.displayId));
      return;
    }
    // Reading opens a whole occurrence. Only the editor needs a choice
    // between individual roles at a junction of the same occurrence.
    const byChoice=new Map<string,RelationLineHit>();
    for(const line of lines){
      const branch=authoredBranchFor(line.renderId);
      const key=branch&&chooseByDisplay(line.relationId)?JSON.stringify([line.relationId,branch.displayId]):branch?.renderId??line.relationId;
      if(!byChoice.has(key))byChoice.set(key,line);
    }
    const choices=[...byChoice.values()];
    if(choices.length>1){
      if(previewReading)showReadingDock('details',true);
      clearRelationSelection();setRelationLineChoices(choices);
    }else{
      const branch=choices[0]?authoredBranchFor(choices[0].renderId):undefined;
      const whole=previewReading&&ws&&branch&&lines.length>1;
      openRelationLine(id,whole?relationDisplayRenderId(ws.view.id,branch.displayId):branch?.renderId);
    }
  }
  // Reader actions select a display and can open its relation in the same event.
  // Their explicit selection handlers already clear the previous inspector.
  useEffect(()=>{
    // Only a change of record or mode dismisses the current relation.
    // In the common case of moving from one node to another there is no
    // relation selection to publish and no reason for a second render.
    if(layerWorkspaceMode==='edit'&&relationSelection?.subject!==selected&&(selectedRelationId||relationLineChoices.length||
      removingBranch||latestLine.current||relationFinderSelection.current))clearRelationSelection();
  },[selected,layerWorkspaceMode]);
  function isGrouped(id:string){return (snapshot?.relations.get(id)?.mailuoSemantics?.items.length??0)>1;}
  function chooseByDisplay(id:string){return !!previewReading||isGrouped(id);}
  function relationName(id:string,scope?:readonly string[]){
    const source=snapshot?.relations.get(id);
    const relation=source&&scope?relationAtDisplay(source,scope):source;
    if(scope&&!relation)return '找不到选定的判断';
    if(relation?.mailuoSemantics&&isGrouped(id))return relation.mailuoSemantics.items.map(item=>
      relationTypes.find(type=>type.id===item.relationTypeId)?.label||item.relationTypeId).join('、');
    return typeof relation?.fields.alias==='string'
      ? relation.fields.alias
      : relationTypes.find(type=>type.id===relation?.typeId)?.label??'未命名关系';
  }

  return {
    inspectRelation, openFinderRelation, closeRelationDetails, openRelationLine, authoredBranchFor,
    selectCanvasRelation, isGrouped, chooseByDisplay, relationName
  };
}

export type InspectLine = ReturnType<typeof useInspectLine>;
