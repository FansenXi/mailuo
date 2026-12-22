import {useWorkspaceHistory} from '../../useWorkspaceHistory';
import {useEffect, useRef} from 'react';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {ProjectService, type ProjectServiceHost} from '../../project-service';
import type {Positions} from '../canvas/usePositionsState';
import type {Research} from '../context/useResearchState';
import type {Styles} from '../layers/useStylesState';
import type {Layers} from '../layers/useLayersState';
import type {Creation} from '../canvas/useCreationState';
import type {Drafts} from '../drafts/useDraftsState';
import type {Session} from './useSessionState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Records} from '../records/useRecordsState';
import type {Relations} from '../relations/useRelationsState';
import type {Sources} from '../sources/useSourcesState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Live} from '../drafts/useLiveState';
import type {Feedback} from './useFeedbackState';
import type {Fusion} from '../records/useFusionState';
import type {Selection} from '../canvas/useSelectionState';
import type {Clipboard} from '../canvas/useClipboardState';

type Inputs = {
  positions: Positions; research: Research; styles: Styles; layers: Layers; creation: Creation; drafts: Drafts;
  session: Session; transitions: Transitions; records: Records; relations: Relations; sources: Sources;
  searchForm: SearchForm; live: Live; feedback: Feedback; fusion: Fusion; selection: Selection;
  clipboard: Clipboard;
};

export function useHistory({
  positions: {positionHistoryDraft, batchPositionGroup},
  research: {contextHistoryDraft, liveContextGroups},
  styles: {nodeHistoryDraft, edgeHistoryDraft},
  layers: {layerHistoryDraft, layerUntrackedDraft},
  creation: {canvasCreateDraft, canvasCreateDraftRef},
  drafts: {draftClock, editorDraftDirtyRef, editorDraftDirty},
  session: {
    latestWorkspace, revisionClock, workspace, workspaceCacheKey, projectReadOnly, setWs, currentSession,
    draftSession, ws
  },
  transitions: {modeRef},
  records: {recordDraftTargetRef, typeIdRef},
  relations: {editingRelationRef, relationTypeRef},
  sources: {editingSourceRef},
  searchForm: {searchBatchGroup},
  live: {liveInputs},
  feedback: {setNotice},
  fusion: {fusionSelection, setFusionSelection},
  selection: {canvasSelectionRef},
  clipboard: {setCutMark, setCutPanelOpen},
}: Inputs){
  const recoveryOtherDraftRef=useRef({positionHistoryDraft,contextHistoryDraft,nodeHistoryDraft,edgeHistoryDraft,layerHistoryDraft,layerUntrackedDraft,canvasCreateDraft});
  recoveryOtherDraftRef.current={positionHistoryDraft,contextHistoryDraft,nodeHistoryDraft,edgeHistoryDraft,layerHistoryDraft,layerUntrackedDraft,canvasCreateDraft};
  const serviceHost=useRef<Omit<ProjectServiceHost,'workspace'|'revision'>|undefined>(undefined);
  const serviceRef=useRef<ProjectService|undefined>(undefined);
  if(!serviceRef.current)serviceRef.current=new ProjectService(()=>{
    if(!serviceHost.current)throw Error('项目服务尚未准备好');
    // A following operation can start before React paints the previous one.
    // Capture its workspace and UI revision together at service call time.
    return {...serviceHost.current,draftRevision:draftClock.current,workspace:latestWorkspace.current,revision:revisionClock.current};
  });
  const projectService=serviceRef.current;
  const currentDraft=()=>({
    draftRevision:draftClock.current,mode:modeRef.current,dirty:editorDraftDirtyRef.current,
    recordId:recordDraftTargetRef.current?.record.id,recordType:typeIdRef.current,
    relationId:editingRelationRef.current?.id,relationType:relationTypeRef.current,
    sourceId:editingSourceRef.current?.id,sourceLocator:editingSourceRef.current?.locator,
    canvasDraft:modeRef.current==='explore'?canvasCreateDraftRef.current:undefined,
    search:searchBatchGroup.current,position:batchPositionGroup.current,contexts:liveContextGroups.current,
  });
  const {historyState,historyError,setHistoryRetry,historyOutcome,setHistoryOutcome,historyRestores,
    recovery,resetOutcome,writingWorkspace,publish,submitEdit}=useWorkspaceHistory({
    service:projectService,inputs:liveInputs,workspace,key:workspaceCacheKey,readOnly:projectReadOnly,
    latest:()=>latestWorkspace.current,install:setWs,session:currentSession,
    confirm:message=>setNotice(message,'confirmation'),
    drafts:currentDraft,
    comparison:current=>{
      const selected=fusionSelection;
      if(!selected||selected.session!==currentSession()||selected.viewId!==current.view.id||
        selected.revision!==revisionClock.current||!sameValue(canvasSelectionRef.current,selected.items))return;
      return {items:selected.items,current:()=>sameValue(canvasSelectionRef.current,selected.items),
        update:separated=>setFusionSelection(previous=>previous===selected?{...previous,revision:revisionClock.current,separated}:previous)};
    }
  });
  useEffect(()=>()=>projectService.dispose(),[projectService]);
  useEffect(()=>{projectService.cutSelection();setCutMark(undefined);setCutPanelOpen(false);},[projectService,draftSession]);
  const canPanelUndo=!historyOutcome&&!!ws&&historyState?.key===workspaceCacheKey&&historyState.canUndo;
  const canPanelRedo=!historyOutcome&&!!ws&&historyState?.key===workspaceCacheKey&&historyState.canRedo;
  const historyDraftBlocked=editorDraftDirty||positionHistoryDraft||layerHistoryDraft||edgeHistoryDraft||nodeHistoryDraft||contextHistoryDraft;
  const historyPending=!!ws&&!projectReadOnly&&historyState?.key!==workspaceCacheKey;

  return {
    recoveryOtherDraftRef, serviceHost, projectService, currentDraft, historyError, setHistoryRetry,
    historyOutcome, setHistoryOutcome, historyRestores, recovery, resetOutcome, writingWorkspace, publish,
    submitEdit, canPanelUndo, canPanelRedo, historyDraftBlocked, historyPending
  };
}

export type History = ReturnType<typeof useHistory>;
