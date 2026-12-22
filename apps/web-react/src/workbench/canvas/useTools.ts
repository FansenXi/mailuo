import {useCanvasTools} from '../../useCanvasTools';
import type {History} from '../project/useHistory';
import type {Creation} from './useCreationState';
import type {Relations} from '../relations/useRelationsState';
import type {Selection} from './useSelectionState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Feedback} from '../project/useFeedbackState';

type Inputs = {
  history: History; creation: Creation; relations: Relations; selection: Selection; searchForm: SearchForm;
  feedback: Feedback;
};

export function useTools({
  history: {writingWorkspace},
  creation: {canvasCreateDraft},
  relations: {semanticDraft},
  selection: {replaceSelection},
  searchForm: {setSearchPicked},
  feedback: {setNotice},
}: Inputs){
  const {canvasLinkMode,canvasMoveMode,canvasCreateMode,selectTool,leaveTool,resetTools,dragQueue,
    canvasLinkStart,canvasLinkStartRef,setCanvasLinkStart,canvasLinkRetry,setCanvasLinkRetry,canvasLinkReveal,setCanvasLinkReveal,
    canvasTypeChoice,setCanvasTypeChoice,canvasTypeBusy,canvasTypeLocked,canvasCommitPending,setCanvasCommitPending,
    canvasTargetChecking,canvasLinkCompletion,setCanvasLinkCompletion,relationChoice,setRelationChoice,relationChoiceGeneration,
    relationChoiceBusy,referenceActivity,typeActivity,targetActivity,invalidateRelationChoice,
    resetCanvasLink,exitCanvasCreation}=useCanvasTools({
      writing:writingWorkspace,creating:!!canvasCreateDraft,editingSemantic:!!semanticDraft,
      clearSelection:()=>{replaceSelection([]);setSearchPicked([]);},notice:(text,kind)=>setNotice(text,kind)
    });

  return {
    canvasLinkMode, canvasMoveMode, canvasCreateMode, selectTool, leaveTool, resetTools, dragQueue,
    canvasLinkStart, canvasLinkStartRef, setCanvasLinkStart, canvasLinkRetry, setCanvasLinkRetry,
    canvasLinkReveal, setCanvasLinkReveal, canvasTypeChoice, setCanvasTypeChoice, canvasTypeBusy,
    canvasTypeLocked, canvasCommitPending, setCanvasCommitPending, canvasTargetChecking, canvasLinkCompletion,
    setCanvasLinkCompletion, relationChoice, setRelationChoice, relationChoiceGeneration, relationChoiceBusy,
    referenceActivity, typeActivity, targetActivity, invalidateRelationChoice, resetCanvasLink,
    exitCanvasCreation
  };
}

export type Tools = ReturnType<typeof useTools>;
