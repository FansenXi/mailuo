import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {type EditorDraftOwner} from '../../editor-draft-coordinator';
import {type Mode, type ModeContinuation} from './selection-types';
import type {Research} from '../context/useResearchState';
import type {Feedback} from '../project/useFeedbackState';
import type {Session} from '../project/useSessionState';
import type {Transitions} from './useTransitionsState';
import type {Live} from '../drafts/useLiveState';
import type {Selection} from '../canvas/useSelectionState';
import type {Tools} from '../canvas/useTools';
import type {Layers} from '../layers/useLayersState';
import type {Files} from '../project/useFilesState';
import type {Creation} from '../canvas/useCreationState';
import type {Styles} from '../layers/useStylesState';
import type {Clipboard} from '../canvas/useClipboardState';
import type {Relations} from '../relations/useRelationsState';
import type {Drafts} from '../drafts/useDraftsState';
import type {Positions} from '../canvas/usePositionsState';
import type {PositionInput} from '../canvas/createPositionInput';
import type {PositionScope} from '../canvas/usePositionScope';
import type {Records} from '../records/useRecordsState';
import type {History} from '../project/useHistory';
import type {DraftActions} from '../drafts/createDraftActions';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {Deletion} from '../canvas/useDeletionState';
import type {SchemaForm} from '../schema/useSchemaFormState';
import type {Dock} from '../panels/useDockState';
import type {SchemaEditor} from '../schema/useSchemaEditor';
import type {SourceEditor} from '../sources/createSourceEditor';

type Inputs = {
  research: Research; feedback: Feedback; session: Session; transitions: Transitions; live: Live;
  selection: Selection; tools: Tools; layers: Layers; files: Files; creation: Creation; styles: Styles;
  clipboard: Clipboard; relations: Relations; drafts: Drafts; positions: Positions;
  positionInput: PositionInput; positionScope: PositionScope; records: Records; history: History;
  draftActions: DraftActions; lineSelection: LineSelection; deletion: Deletion; schemaForm: SchemaForm;
  dock: Dock; schemaEditor: SchemaEditor; sourceEditor: SourceEditor;
};

export function createModeSwitch({
  research: {
    restoringContext, contextRestoreTarget, setQueuedRestoreChoice, queuedRestoreChoice,
    contextContentDirtyRef, contextDraftTarget, contextId, contextHistoryDraft, contextDraftDirtyRef,
    reportContextDraft, resumedContext
  },
  feedback: {setNotice},
  session: {currentSession, draftSession, ws, latestWorkspace, projectReadOnly},
  transitions: {transitionIntent, modeRef, changeModeRef, mode, setMode},
  live: {livePendingRef, liveQueue, liveInputs, contextInputs, pinInputs, refreshLiveInputs},
  selection: {selectedRecordRef, canvasSelectionRef},
  tools: {referenceActivity, invalidateRelationChoice, resetTools, setCanvasLinkCompletion},
  layers: {layerEditorOpen, layerHistoryDraft, layerWorkspaceMode, setLayerEditor},
  files: {projectPreparing, setProjectPanelOpen},
  creation: {canvasCreateDraft, setRecordCreationLayer},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen},
  relations: {savingRelationRef, setActiveRelationRole, setRelationValues, setRelRoles, setEditingRelation},
  drafts: {editorDraftDirtyRef, draftClock, requestDraftAction, clearLiteratureDrafts},
  positions: {positionHistoryDraft, setPositionHistoryDraft, setPlacingPosition, setPositionDisplayId},
  positionInput: {hasActiveCoordinateInput},
  positionScope: {positionOwner},
  records: {recordDraftTarget, focusDraftCache, setValues, setRecordDraftTarget},
  history: {historyOutcome, recovery},
  draftActions: {setCanvasCreateDraft, clearEditorDraft},
  lineSelection: {clearRelationSelection},
  deletion: {setDeletePrompt},
  schemaForm: {typeTarget, setTypeTarget},
  dock: {editors},
  schemaEditor: {chooseSchemaTarget},
  sourceEditor: {loadSource},
}: Inputs){
  function changeMode(next:Mode,discardDraft=false,after?:ModeContinuation,afterLive=false){
    const restoring=restoringContext.current;
    if(restoring){
      if(after){setNotice('正在完成专题恢复，请稍后再操作。');return;}
      if(restoring.session===currentSession()&&contextRestoreTarget.current===restoring.target)
        setQueuedRestoreChoice({session:restoring.session,target:restoring.target,kind:'mode',id:next,ready:false});
      else setNotice('项目或专题已变化，请重新选择工作模式。');
      return;
    }
    if(queuedRestoreChoice)setQueuedRestoreChoice(undefined);
    const intent=afterLive?transitionIntent.current:++transitionIntent.current;
    if(!afterLive&&livePendingRef.current){const session=draftSession,viewId=ws?.view.id,selection=selectedRecordRef.current,canvas=structuredClone(canvasSelectionRef.current),sourceMode=modeRef.current;void liveQueue.current.then(async()=>{await new Promise(resolve=>setTimeout(resolve,0));if(intent===transitionIntent.current&&session===currentSession()&&latestWorkspace.current?.view.id===viewId&&selectedRecordRef.current===selection&&sameValue(canvas,canvasSelectionRef.current)&&modeRef.current===sourceMode)changeModeRef.current?.(next,discardDraft,after,true);});return;}
    if(referenceActivity.pending())return;
    // A clean layer inspector can give way to the record form. Do not
    // discard a pending name or a reference that has not been placed.
    const blockedLayer=layerEditorOpen&&(layerHistoryDraft||next!=='record'&&!(next==='explore'&&typeof after==='object'));
    if(!ws||projectPreparing||projectReadOnly&&next!=='explore'||canvasCreateDraft||blockedLayer||stylePanelOpen||nodeStyleOpen||copyPanelOpen||savingRelationRef.current||
      layerWorkspaceMode==='preview'&&next!=='explore')return;
    invalidateRelationChoice();
    const onlyTrackedPin=modeRef.current==='context'&&!contextContentDirtyRef.current&&liveInputs.pending(draftSession).some(item=>item.target.kind==='context-pin'&&item.target.path[1]===(contextDraftTarget??contextId));
    const switchingTarget=typeof after==='object';
    if((next!==mode||switchingTarget)&&!discardDraft&&(editorDraftDirtyRef.current||positionHistoryDraft&&!hasActiveCoordinateInput()||!onlyTrackedPin&&(contextHistoryDraft||contextDraftDirtyRef.current))){
      const owner:EditorDraftOwner=mode==='position'?positionOwner:mode==='context'?{kind:'context',session:draftSession,contextId:contextDraftTarget??contextId}:mode==='record'?{kind:'record',session:draftSession,recordId:recordDraftTarget?.record.id}:{kind:'other',session:draftSession};
      const session=draftSession,viewId=ws.view.id,selection=selectedRecordRef.current,sourceMode=modeRef.current,draftRevision=draftClock.current;
      requestDraftAction(owner,true,switchingTarget?'target':next==='explore'?'close':'mode',()=>{if(intent!==transitionIntent.current||session!==currentSession()||latestWorkspace.current?.view.id!==viewId||selectedRecordRef.current!==selection||modeRef.current!==sourceMode||draftClock.current!==draftRevision){setNotice('项目、视图或输入已变化，请重新操作。');return;}changeModeRef.current?.(next,true,after,true);});return;
    }
    if(discardDraft){
      if(modeRef.current==='context'&&!historyOutcome){
        const target=contextDraftTarget??contextId;
        for(const key of contextInputs.keys()){
          const [session,id]=JSON.parse(key) as string[];
          if(session===draftSession&&id===target)contextInputs.delete(key);
        }
        for(const key of pinInputs.keys()){
          const [session,,id]=JSON.parse(key) as string[];
          if(session===draftSession&&id===target)pinInputs.delete(key);
        }
        reportContextDraft(false);refreshLiveInputs();
      }
      discardEditorDraft();setPositionHistoryDraft(false);
    }
    if(layerEditorOpen)setLayerEditor(undefined);
    if(next!=='explore')setProjectPanelOpen(false);
    setRecordCreationLayer(undefined);
    resetTools();setCanvasCreateDraft(undefined);
    clearRelationSelection();
    setDeletePrompt(undefined);
    if(next!=='relation')setActiveRelationRole(null);
    if(next!=='relation')setCanvasLinkCompletion(undefined);
    if(next!=='position'){setPlacingPosition(false);setPositionDisplayId(undefined);}
    setMode(next);
    if(switchingTarget)after.select();else after?.();
  }
  changeModeRef.current=changeMode;
  function editTypes(target:'record'|'relation'){
    if(mode==='schema'&&typeTarget===target){editors.showSelection();return;}
    // A change of type family owns a new form, even inside schema mode.
    changeMode('schema',false,{select:()=>{setTypeTarget(target);chooseSchemaTarget('');}});
  }
  function discardEditorDraft(){
    focusDraftCache.current.clear();
    if(!historyOutcome){recovery.current.context=undefined;resumedContext.current=undefined;}
    setValues({});setRecordDraftTarget(undefined);setRelationValues({});setRelRoles({});setEditingRelation(undefined);loadSource('',false,true);
    chooseSchemaTarget('');
    clearEditorDraft();clearLiteratureDrafts();
  }

  return {changeMode, editTypes, discardEditorDraft};
}

export type ModeSwitch = ReturnType<typeof createModeSwitch>;
