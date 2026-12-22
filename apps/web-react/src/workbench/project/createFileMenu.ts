import {downloadCanvasPng} from '../../spatial/canvas-png';
import type {Session} from './useSessionState';
import type {EmptyState} from '../canvas/createEmptyState';
import type {Viewport} from '../canvas/useViewportState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {Files} from './useFilesState';
import type {Feedback} from './useFeedbackState';
import type {Layers} from '../layers/useLayersState';
import type {Research} from '../context/useResearchState';
import type {History} from './useHistory';
import type {Creation} from '../canvas/useCreationState';
import type {Clipboard} from '../canvas/useClipboardState';

type Inputs = {
  session: Session; emptyState: EmptyState; viewport: Viewport; authoredScene: AuthoredScene; files: Files;
  feedback: Feedback; layers: Layers; research: Research; history: History; creation: Creation;
  clipboard: Clipboard;
};

export function createFileMenu({
  session: {ws, projectReadOnly},
  emptyState: {empty},
  viewport: {spatialReady, spatialControls},
  authoredScene: {spatialProjectionPending},
  files: {projectPreparing, setProjectPanelOpen},
  feedback: {setNotice},
  layers: {layerWorkspaceMode},
  research: {restoreWriting},
  history: {historyDraftBlocked, canPanelUndo, canPanelRedo, projectService},
  creation: {canvasCreateDraft},
  clipboard: {copyPanelOpen},
}: Inputs){
  const exportDisabled=!ws||empty||!spatialReady||spatialProjectionPending||projectPreparing;
  function exportCanvas(framing:'viewport'|'content'){
    const canvas=spatialControls.current;
    if(!canvas){setNotice('画布尚未准备好，请稍后重试');return;}
    void canvas.capturePng(framing).then(blob=>downloadCanvasPng(blob,projectFile?.name??'未命名项目'))
      .catch(error=>setNotice(`导出画布失败：${error instanceof Error?error.message:String(error)}`));
    setProjectPanelOpen(false);
  }
  const historyAvailable=layerWorkspaceMode!=='preview'&&!restoreWriting&&!historyDraftBlocked&&!canvasCreateDraft&&
    !projectReadOnly&&!projectPreparing&&!copyPanelOpen;
  const historyCommands={undo:historyAvailable&&canPanelUndo,redo:historyAvailable&&canPanelRedo};
  const projectFile=projectService.fileState(),requestedCopy=projectService.requestedCopy();

  return {exportDisabled, exportCanvas, historyCommands, projectFile, requestedCopy};
}

export type FileMenu = ReturnType<typeof createFileMenu>;
