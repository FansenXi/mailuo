import {useCanvasTools} from '../../useCanvasTools';
import type {WorkbenchState} from '../useWorkbenchState';
import type {History} from '../project/useHistory';

type Inputs =
  Pick<WorkbenchState, 'creation' | 'relations' | 'selection' | 'searchForm' | 'feedback'> &
  {history: History};

export function useTools({
  creation: {canvasCreateDraft},
  relations: {semanticDraft},
  selection: {replaceSelection},
  searchForm: {setSearchPicked},
  feedback: {setNotice},
  history: {writingWorkspace},
}: Inputs) {
  const {
    canvasLinkMode,
    canvasMoveMode,
    canvasCreateMode,
    selectTool,
    leaveTool,
    resetTools,
    dragQueue,
    canvasLinkStart,
    canvasLinkStartRef,
    setCanvasLinkStart,
    canvasLinkRetry,
    setCanvasLinkRetry,
    canvasLinkReveal,
    setCanvasLinkReveal,
    canvasTypeChoice,
    setCanvasTypeChoice,
    canvasTypeBusy,
    canvasTypeLocked,
    canvasCommitPending,
    setCanvasCommitPending,
    canvasTargetChecking,
    canvasLinkCompletion,
    setCanvasLinkCompletion,
    relationChoice,
    setRelationChoice,
    relationChoiceGeneration,
    relationChoiceBusy,
    referenceActivity,
    typeActivity,
    targetActivity,
    invalidateRelationChoice, recoverCanvasLink,
    resetCanvasLink,
    exitCanvasCreation,
  } = useCanvasTools({
    writing: writingWorkspace,
    creating: !!canvasCreateDraft,
    editingSemantic: !!semanticDraft,
    clearSelection: () => {
      replaceSelection([]);
      setSearchPicked([]);
    },
    notice: (text, kind) => setNotice(text, kind),
  });

  return {
    canvasLinkMode, canvasMoveMode, canvasCreateMode, selectTool, leaveTool, resetTools, dragQueue,
    canvasLinkStart, canvasLinkStartRef, setCanvasLinkStart, canvasLinkRetry, setCanvasLinkRetry,
    canvasLinkReveal, setCanvasLinkReveal, canvasTypeChoice, setCanvasTypeChoice, canvasTypeBusy,
    canvasTypeLocked, canvasCommitPending, setCanvasCommitPending, canvasTargetChecking, canvasLinkCompletion,
    setCanvasLinkCompletion, relationChoice, setRelationChoice, relationChoiceGeneration, relationChoiceBusy,
    referenceActivity, typeActivity, targetActivity, invalidateRelationChoice, recoverCanvasLink, resetCanvasLink,
    exitCanvasCreation
  };
}

export type Tools = ReturnType<typeof useTools>;
