import type {ChangeEvent} from 'react';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import type {ProjectPickerHandle} from '../../project-file-adapter';
import type {ProjectDestination} from '../../ProjectExitDialog';
import {ProjectClient} from '../../project-client';
import {editFailureMessage} from './failures';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {Resume} from '../reading/useResume';

type Inputs =
  Pick<WorkbenchState,
    'sources' | 'session' | 'feedback' | 'files' | 'drafts' | 'live' | 'transitions' | 'selection' | 'dock' |
    'positions' | 'research' | 'fusion'
  > &
  Pick<WorkspaceModel, 'history' | 'projectMenu' | 'tools'> &
  Pick<EditOperations, 'draftActions' | 'openProject'> &
  {resume: Resume};

export function createNavigation({
  sources: {sourceImport, editingSource, sourceTitle, sourceUri, sourceText},
  session: {
    latestWorkspace, draftSession, projectReadOnly, currentSession, revisionClock, cacheKeyRef,
    projectWriteContext, setExternalRevision, setServiceUnavailable, ws
  },
  feedback: {setNotice},
  files: {
    setPendingNavigation, importChoiceRevision, importChoiceDraft, fileInput, setPendingImportFile,
    pendingImportFile, setProjectPreparing, allowNavigation, pendingNavigation
  },
  drafts: {draftClock, editorDraftDirtyRef},
  live: {liveInputs, livePending, liveQueue, hasBatchPositionDraft},
  transitions: {transitionIntent, modeRef, requestNavigationRef},
  selection: {selectedRecordRef, canvasSelectionRef},
  dock: {editors},
  positions: {positionHistoryDraft},
  research: {contextHistoryDraft, contextDraftDirtyRef},
  fusion: {fusionDraftDirty},
  history: {writingWorkspace, projectService, submitEdit, historyOutcome, publish},
  projectMenu: {projectName},
  tools: {referenceActivity, invalidateRelationChoice, leaveTool, setCanvasLinkStart},
  draftActions: {clearEditorDraft},
  openProject: {adoptRemoteProject, saveScopedWorkspace},
  resume: {saveWorkCamera},
}: Inputs) {
  function importSources() {
    const input = sourceImport.current,
      current = latestWorkspace.current,
      session = draftSession;
    if (!input || !current || projectReadOnly) return;
    const jsonl = input.value;
    if (!editingSource && (sourceTitle || sourceUri || sourceText)) {
      setNotice('请先创建或取消当前来源草稿。');
      return;
    }
    if (writingWorkspace.current) {
      setNotice('请等待当前工作区操作完成');
      return;
    }
    void (async () => {
      try {
        const plan = await projectService.previewSourceAuthoring({kind: 'source-import', value: {jsonl}});
        if (input.value !== jsonl || session !== currentSession() || current !== latestWorkspace.current)
          throw Error('项目或输入已变化，请重新操作');
        await submitEdit(current, {commit: () => projectService.commitSourceAuthoring(plan), canCommit: () => input.value === jsonl});
        if (input.value === jsonl) input.value = '';
        clearEditorDraft();
        setNotice('已更新工作区');
      } catch (error) {
        setNotice(editFailureMessage(error, `操作未执行：${String(error)}`));
      }
    })();
  }

  function chooseImport(_newWorkspace: boolean) {
    if (projectService.isDirty()) {
      setPendingNavigation('import');
      return;
    }
    pickImportedWorkspace();
  }
  function pickImportedWorkspace() {
    importChoiceRevision.current = revisionClock.current;
    importChoiceDraft.current = draftClock.current;
    fileInput.current?.click();
  }
  function selectImportFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file || writingWorkspace.current) return;
    setPendingImportFile(file);
  }
  async function importFile() {
    const file = pendingImportFile;
    if (!file || writingWorkspace.current) return;
    setPendingImportFile(undefined);
    if (importChoiceRevision.current !== revisionClock.current || importChoiceDraft.current !== draftClock.current) {
      setNotice('选择文件期间工作区发生变化，请重新导入。');
      return;
    }
    writingWorkspace.current = true;
    setProjectPreparing(true);
    try {
      const {client, snapshot} = await ProjectClient.importWorkspace(new Uint8Array(await file.arrayBuffer()), file.name);
      if (importChoiceRevision.current !== revisionClock.current || importChoiceDraft.current !== draftClock.current)
        throw Error('选择文件期间工作区发生变化，请重新导入');
      await adoptRemoteProject(client, snapshot, snapshot.name);
    } catch (error) {
      setNotice(`导入未完成：${String(error)}`);
    } finally {
      writingWorkspace.current = false;
      setProjectPreparing(false);
    }
  }
  async function refreshProjectFromService() {
    const current = latestWorkspace.current,
      key = cacheKeyRef.current,
      session = projectWriteContext.current.sessionId,
      draftRevision = draftClock.current;
    if (!current || !session || writingWorkspace.current || historyOutcome) return;
    const mayAdopt = () =>
      latestWorkspace.current === current &&
      cacheKeyRef.current === key &&
      projectWriteContext.current.sessionId === session &&
      draftClock.current === draftRevision &&
      !liveInputs.hasUnprocessed(JSON.stringify([key, session])) &&
      !projectService.view().pendingDraft;
    try {
      await liveInputs.idle();
      if (!mayAdopt()) throw Error('请先应用或处理当前输入；草稿仍然保留。');
      const refreshed = await projectService.refreshCurrent(mayAdopt);
      if (!mayAdopt()) throw Error('项目或输入已变化，草稿仍然保留。');
      publish(refreshed);
      setExternalRevision(false);
      setServiceUnavailable(false);
      setNotice('已读取当前会话的最新修改。');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    }
  }
  async function openProjectFromStart(file: File, handle?: ProjectPickerHandle) {
    const bytes = new Uint8Array(await file.arrayBuffer()),
      {client, snapshot} = await ProjectClient.open(bytes, file.name);
    await adoptRemoteProject(client, snapshot, snapshot.name, 'open-file');
    await projectService.bindRemoteFile(client.sessionId, handle, bytes, file.name);
    setNotice('已打开项目', 'confirmation');
  }
  async function newProjectFromStart() {
    const {client, snapshot} = await ProjectClient.create('未命名项目');
    await adoptRemoteProject(client, snapshot, '未命名项目');
  }
  async function importWorkspaceFromStart(file: File) {
    const {client, snapshot} = await ProjectClient.importWorkspace(new Uint8Array(await file.arrayBuffer()), file.name);
    await adoptRemoteProject(client, snapshot, snapshot.name);
  }
  async function returnToWorkspaceStart() {
    if (writingWorkspace.current) return;
    setProjectPreparing(true);
    try {
      if (ws && !projectReadOnly) await saveScopedWorkspace(ws);
      saveWorkCamera();
      allowNavigation.current = true;
      window.location.assign(window.location.pathname);
    } catch (error) {
      setProjectPreparing(false);
      setNotice(`无法确认项目状态。${String(error)}`);
    }
  }
  function requestNavigation(action: ProjectDestination, afterLive = false) {
    if (projectName.editing) {
      setNotice('请先保存或取消项目名称修改');
      return;
    }
    const intent = afterLive ? transitionIntent.current : ++transitionIntent.current;
    if (!afterLive && livePending) {
      const session = draftSession,
        viewId = ws?.view.id,
        selection = selectedRecordRef.current,
        canvas = structuredClone(canvasSelectionRef.current),
        sourceMode = modeRef.current;
      void liveQueue.current.then(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (
          intent === transitionIntent.current &&
          session === currentSession() &&
          latestWorkspace.current?.view.id === viewId &&
          selectedRecordRef.current === selection &&
          sameValue(canvas, canvasSelectionRef.current) &&
          modeRef.current === sourceMode
        )
          requestNavigationRef.current?.(action, true);
      });
      return;
    }
    if (referenceActivity.pending()) return;
    invalidateRelationChoice();
    leaveTool('link');
    setCanvasLinkStart(undefined);
    if (
      editors.dirty ||
      projectService.isDirty() ||
      editorDraftDirtyRef.current ||
      liveInputs.pending(draftSession).length > 0 ||
      positionHistoryDraft ||
      contextHistoryDraft ||
      contextDraftDirtyRef.current ||
      hasBatchPositionDraft ||
      fusionDraftDirty
    ) {
      setPendingNavigation(action);
      return;
    }
    continueNavigation(action);
  }
  requestNavigationRef.current = requestNavigation;
  function continueNavigation(action: NonNullable<typeof pendingNavigation>) {
    setPendingNavigation(undefined);
    if (action === 'home') void returnToWorkspaceStart();
    else if (action === 'new') {
      setProjectPreparing(true);
      void newProjectFromStart()
        .catch((error) => setNotice(`无法新建项目：${String(error)}`))
        .finally(() => setProjectPreparing(false));
    } else if (action === 'import') pickImportedWorkspace();
  }

  return {
    importSources, chooseImport, selectImportFile, importFile, refreshProjectFromService, openProjectFromStart,
    newProjectFromStart, importWorkspaceFromStart, returnToWorkspaceStart, requestNavigation,
    continueNavigation
  };
}

export type Navigation = ReturnType<typeof createNavigation>;
