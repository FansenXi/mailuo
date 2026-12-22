import {parseLiveField, ownField} from '../../useFieldEdits';
import {useLayoutEffect} from 'react';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceRecord} from '../../workspace';
import {type FieldIntent} from '../../project-service';
import {projectedLayerSelection} from '../../edit-display-focus';
import {type CanvasEdits} from '../../canvas-edit-shortcuts';
import {hasVisibleDialog} from '../../useCanvasDialogFocus';
import type {Session} from '../project/useSessionState';
import type {Views} from '../layers/useViews';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Layers} from '../layers/useLayersState';
import type {Files} from '../project/useFilesState';
import type {Tools} from './useTools';
import type {Creation} from './useCreationState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Styles} from '../layers/useStylesState';
import type {Clipboard} from './useClipboardState';
import type {Fusion} from '../records/useFusionState';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {ReadingSelection} from '../reading/useReadingSelection';
import type {Relations} from '../relations/useRelationsState';
import type {Deletion} from './useDeletionState';
import type {Drafts} from '../drafts/useDraftsState';
import type {History} from '../project/useHistory';
import type {Live} from '../drafts/useLiveState';
import type {AuthoredScene} from './useAuthoredScene';
import type {Research} from '../context/useResearchState';
import type {Selection} from './useSelectionState';
import type {TopicCommands} from './useTopicCommands';
import type {Viewport} from './useViewportState';
import type {LayerFocus} from '../layers/createLayerFocus';
import type {Reader} from '../reading/useReaderState';
import type {BranchTransfer} from './createBranchTransfer';
import type {RemoveSelection} from './createRemoveSelection';
import type {Feedback} from '../project/useFeedbackState';
import type {Catalog} from '../project/useCatalogState';

type Inputs = {
  session: Session; views: Views; transitions: Transitions; layers: Layers; files: Files; tools: Tools;
  creation: Creation; searchForm: SearchForm; styles: Styles; clipboard: Clipboard; fusion: Fusion;
  catalogLabels: CatalogLabels; lineSelection: LineSelection; readingSelection: ReadingSelection;
  relations: Relations; deletion: Deletion; drafts: Drafts; history: History; live: Live;
  authoredScene: AuthoredScene; research: Research; selection: Selection; topicCommands: TopicCommands;
  viewport: Viewport; layerFocus: LayerFocus; reader: Reader; branchTransfer: BranchTransfer;
  removeSelection: RemoveSelection; feedback: Feedback; catalog: Catalog;
};

export function useCanvasCommands({
  session: {
    ws, projectReadOnly, externalRevision, draftSession, latestWorkspace, projectWriteContext, currentSession,
    pendingResumeFocus, resumeFocusGuard, startPage, projectSessionId
  },
  views: {authoredConfig, appearances, viewScopeId},
  transitions: {mode, transitionIntent},
  layers: {layerWorkspaceMode, layerEditorOpen, layerActivity, authoringLayerId},
  files: {projectPreparing},
  tools: {canvasLinkMode, canvasMoveMode, canvasCreateMode, relationChoiceBusy, canvasTypeLocked},
  creation: {canvasCreateDraft},
  searchForm: {reveal, setSearchPicked},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen, cutMark, branchActivity},
  fusion: {fusionSelection, fusionDraftDirty},
  catalogLabels: {selectedRelation},
  lineSelection: {relationLineChoices, clearRelationSelection},
  readingSelection: {activeRoute},
  relations: {activeRelationRole, participantReview},
  deletion: {deletePrompt, selectionDelete},
  drafts: {pendingDraftAction},
  history: {
    historyOutcome, historyPending, historyDraftBlocked, writingWorkspace, submitEdit, projectService
  },
  live: {recoveredLiveDraft, hasBatchPositionDraft, livePending},
  authoredScene: {spatialProjectionPending, authoredCanvas, canvasLayerId},
  research: {restoreWriting},
  selection: {
    canvasRename, selectedNodeRenderId, setLinkPick, replaceSelection, canvasSelection, canvasSelectionRef,
    setCanvasRename
  },
  topicCommands: {topicTools, leaveRecordForTopic},
  viewport: {spatialControls, latestNodeDisplay, spatialReady, topicCanvas, displayReveal},
  layerFocus: {adoptCanvasLayer},
  reader: {setPick, previewReading},
  branchTransfer: {openCutPaste, markSelectionForCut},
  removeSelection: {previewSelectionDelete},
  feedback: {setNotice},
  catalog: {editorData},
}: Inputs){
  // An expanded position section is not an edit. Its live write, draft or
  // unresolved outcome below owns the selection only while there is work to finish.
  const canEditCanvasSelection=!!ws&&!!authoredConfig&&mode==='explore'&&layerWorkspaceMode==='edit'&&!projectReadOnly&&!projectPreparing&&
    !canvasLinkMode&&!canvasMoveMode&&!canvasCreateMode&&!canvasCreateDraft&&!reveal&&!layerEditorOpen&&!stylePanelOpen&&!nodeStyleOpen&&!copyPanelOpen&&!cutPanelOpen&&
    !fusionSelection&&!selectedRelation&&!relationLineChoices.length&&!activeRoute&&!activeRelationRole&&!deletePrompt&&!selectionDelete&&!pendingDraftAction&&
    !historyOutcome&&!historyPending&&!historyDraftBlocked&&!recoveredLiveDraft&&!hasBatchPositionDraft&&!fusionDraftDirty&&!externalRevision&&!spatialProjectionPending&&!livePending&&
    !restoreWriting&&!writingWorkspace.current&&!relationChoiceBusy&&!participantReview&&!canvasTypeLocked&&!canvasRename&&!topicTools.prompt;
  function currentLayerSelection(){
    return projectedLayerSelection(layerWorkspaceMode==='edit'?authoredCanvas.scene?.graph.nodes:undefined,canvasLayerId??undefined);
  }
  function fitView(){spatialControls.current?.fitMacro();}
  function selectLayerNodes(){
    if(!canEditCanvasSelection)return;
    const next=currentLayerSelection();
    if(!next.length)return;
    adoptCanvasLayer();
    // Keep the existing lead display when possible. Selection never fits the camera.
    const index=next.findIndex(item=>item.renderId===selectedNodeRenderId);
    if(index>=0)next.push(...next.splice(index,1));
    const lead=next.at(-1)!;
    ++transitionIntent.current;
    setPick(undefined);setLinkPick(undefined);setSearchPicked([]);clearRelationSelection();
    replaceSelection(next);
    latestNodeDisplay.current=lead.nodeDisplayId;
  }
  function topicCommand(action:(()=>void)|undefined){
    return action&&leaveRecordForTopic?()=>leaveRecordForTopic(action):action;
  }
  const hasSelection=canEditCanvasSelection&&canvasSelection.length>0;
  const canvasEdits:CanvasEdits={
    child:topicCommand(topicTools.actions.child),
    sibling:topicCommand(topicTools.actions.sibling),
    duplicate:topicCommand(topicTools.actions.duplicate),
    reference:topicCommand(topicTools.actions.reference),
    paste:cutMark?(canEditCanvasSelection?openCutPaste:undefined):topicCommand(topicTools.actions.paste),
    cut:hasSelection?markSelectionForCut:undefined,
    remove:hasSelection?()=>void previewSelectionDelete('display'):undefined,
    rename:canEditCanvasSelection&&canvasSelection.length===1?openCanvasRename:undefined,
    selectLayer:canEditCanvasSelection&&spatialReady?selectLayerNodes:undefined,
  };
  function openCanvasRename(){
    if(!canEditCanvasSelection||!ws||branchActivity.pending()||layerActivity.pending()||writingWorkspace.current||canvasSelectionRef.current.length!==1)return;
    const selection=structuredClone(canvasSelectionRef.current),record=workspaceRecord(ws,selection[0]!.recordId);
    if(!record)return;
    const fieldId=ws.presentation.fieldRoles.label,field=ws.editor.schema.getRecordType(record.typeId)?.fields.find(item=>item.id===fieldId);
    if(!field||!['string','text'].includes(field.dataType)||field.validation?.choices){setNotice('当前节点的名称字段不能直接重命名，请在资料中编辑。');return;}
    const original=ownField(record.fields,fieldId);
    if(original!==undefined&&typeof original!=='string'){setNotice('当前节点的名称格式无法直接编辑，请在资料中检查。');return;}
    const occurrences=appearances.get(record.id)??0;
    setCanvasRename({session:draftSession,viewId:ws.view.id,selection,recordId:record.id,occurrences,typeId:record.typeId,field:structuredClone(field),original,initial:original??''});
  }
  async function commitCanvasRename(name:string){
    const draft=canvasRename,current=latestWorkspace.current;
    if(!draft||!current||projectWriteContext.current.readOnly)throw Error('项目已变化，请重新选择节点。');
    const valid=()=>{
      const latest=latestWorkspace.current,record=workspaceRecord(latest,draft.recordId);
      const field=record&&latest?.editor.schema.getRecordType(record.typeId)?.fields.find(item=>item.id===draft.field.id);
      return latest===current&&latest.view.id===draft.viewId&&draft.session===currentSession()&&
        sameValue(canvasSelectionRef.current,draft.selection)&&record?.typeId===draft.typeId&&sameValue(field,draft.field)&&sameValue(ownField(record.fields,draft.field.id),draft.original);
    };
    if(!valid())throw Error('项目、选择或名称已变化，请重新选择节点。');
    if(!name.trim())throw Error('请填写节点名称。');
    const value=parseLiveField(draft.field,name),record=workspaceRecord(current,draft.recordId)!;
    const fields={...record.fields,[draft.field.id]:value};
    if(editorData(current).schema.validateRecord({...record,fields}).errors.some(error=>error.startsWith(`${draft.field.id}:`)))throw Error('名称不符合字段约束。');
    if(sameValue(value,draft.original))return;
    const intent:FieldIntent={groupId:crypto.randomUUID(),edits:[{kind:'record',id:draft.recordId,typeId:draft.typeId,field:draft.field.id,definition:draft.field,op:'set',value}]};
    await submitEdit(current,{commit:()=>projectService.publishFieldInput(intent,valid),groupId:intent.groupId,canCommit:valid});
    setNotice('已重命名节点，可撤销。');
  }
  useLayoutEffect(()=>{
    const request=pendingResumeFocus.current,guard=resumeFocusGuard.current;
    if(!request||!guard)return;
    if(guard.cancelled()){pendingResumeFocus.current=undefined;return;}
    if(!ws||!viewScopeId)return;
    const chosen=canvasSelectionRef.current;
    if(startPage||projectSessionId!==request.session||viewScopeId!==request.scope||ws.view.id!==request.viewId||
      chosen.length!==1||chosen[0]?.recordId!==request.recordId||chosen[0]?.nodeDisplayId!==request.displayId||
      selectedNodeRenderId!==request.renderId||authoringLayerId!==request.layerId||projectReadOnly||layerWorkspaceMode!=='edit'||mode!=='explore'||previewReading||historyOutcome){
      guard.cancel();pendingResumeFocus.current=undefined;return;
    }
    if(!authoredConfig)return;
    if(!authoredConfig.nodeDisplays.some(node=>node.id===request.displayId&&node.entityId===request.recordId&&node.layerId===request.layerId)){
      guard.cancel();pendingResumeFocus.current=undefined;return;
    }
    if(document.activeElement!==document.body||hasVisibleDialog()){
      guard.cancel();pendingResumeFocus.current=undefined;return;
    }
    if(!canEditCanvasSelection||!spatialReady||spatialProjectionPending||!authoredCanvas.scene?.graph.nodes.some(node=>node.renderId===request.renderId))return;
    const canvas=topicCanvas.current?.querySelector('canvas');
    if(canvas&&canvas.getClientRects().length&&guard.focus(canvas))pendingResumeFocus.current=undefined;
  },[startPage,projectSessionId,viewScopeId,ws?.view.id,canvasSelection,selectedNodeRenderId,authoringLayerId,projectReadOnly,
    layerWorkspaceMode,mode,previewReading,historyOutcome,canEditCanvasSelection,spatialReady,spatialProjectionPending,authoredConfig,authoredCanvas.scene]);
  const topicDialogOpen=!!topicTools.prompt;
  useLayoutEffect(()=>{
    const request=displayReveal.current;
    if(!request)return;
    if(request.scope!==viewScopeId||request.renderId!==selectedNodeRenderId||mode!==request.mode||layerWorkspaceMode!=='edit'||authoredCanvas.error){
      displayReveal.current=undefined;return;
    }
    // Wait for the new occurrence in this view. Never fit the whole map just
    // because one newly created display is beyond the current viewport.
    if(topicDialogOpen||historyPending||projectPreparing||spatialProjectionPending||!spatialReady||!authoredCanvas.scene?.graph.nodes.some(n=>n.renderId===request.renderId))return;
    if(!spatialControls.current?.revealDisplayInView(request.renderId,request.group,request.previous))return;
    displayReveal.current=undefined;
    // The first name input unmounts on commit. Leave any newer focus
    // (for example a field clicked while the canvas was loading) alone.
    if(!request.focusCanvas||document.activeElement!==document.body&&document.activeElement!==topicCanvas.current?.querySelector('canvas'))return;
    const canvas=topicCanvas.current?.querySelector('canvas');
    if(canvas){canvas.tabIndex=0;canvas.focus({preventScroll:true});}
  },[topicDialogOpen,historyPending,projectPreparing,viewScopeId,mode,layerWorkspaceMode,spatialReady,spatialProjectionPending,authoredCanvas.scene,authoredCanvas.error,selectedNodeRenderId]);

  return {currentLayerSelection, fitView, canvasEdits, commitCanvasRename, topicDialogOpen};
}

export type CanvasCommands = ReturnType<typeof useCanvasCommands>;
