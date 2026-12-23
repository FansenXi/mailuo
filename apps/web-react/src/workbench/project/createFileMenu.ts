import {downloadCanvasPng} from '../../spatial/canvas-png';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState,
    'session' | 'viewport' | 'files' | 'feedback' | 'layers' | 'research' | 'creation' | 'clipboard'
  > &
  Pick<WorkspaceModel, 'catalogLabels' | 'authoredScene' | 'draftStatus' | 'history'>;

export function createFileMenu({
  session: {ws, projectReadOnly},
  viewport: {spatialReady, spatialControls},
  files: {projectPreparing, setProjectPanelOpen},
  feedback: {setNotice},
  layers: {layerWorkspaceMode},
  research: {restoreWriting},
  creation: {canvasCreateDraft},
  clipboard: {copyPanelOpen},
  catalogLabels: {empty},
  authoredScene: {spatialProjectionPending,versionedCanvas},
  draftStatus: {historyDraftBlocked},
  history: {canPanelUndo, canPanelRedo, projectService},
}: Inputs) {
  const exportDisabled = !ws || empty || !spatialReady || spatialProjectionPending || versionedCanvas.refreshing || projectPreparing;
  function exportCanvas(framing: 'viewport' | 'content') {
    const canvas = spatialControls.current;
    if (!canvas) {
      setNotice('画布尚未准备好，请稍后重试');
      return;
    }
    void canvas
      .capturePng(framing)
      .then((blob) => downloadCanvasPng(blob, projectFile?.name ?? '未命名项目'))
      .catch((error) => setNotice(`导出画布失败：${error instanceof Error ? error.message : String(error)}`));
    setProjectPanelOpen(false);
  }
  const historyAvailable =
    layerWorkspaceMode !== 'preview' &&
    !restoreWriting &&
    !historyDraftBlocked &&
    !canvasCreateDraft &&
    !projectReadOnly &&
    !projectPreparing &&
    !copyPanelOpen;
  const historyCommands = {undo: historyAvailable && canPanelUndo, redo: historyAvailable && canPanelRedo};
  const projectFile = projectService.fileState(),
    requestedCopy = projectService.requestedCopy();

  return {exportDisabled, exportCanvas, historyCommands, projectFile, requestedCopy};
}

export type FileMenu = ReturnType<typeof createFileMenu>;
