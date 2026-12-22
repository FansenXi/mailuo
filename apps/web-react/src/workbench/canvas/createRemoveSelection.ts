import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {resolveEditSelection} from '../../edit-display-focus';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState, 'deletion' | 'session' | 'selection' | 'live' | 'catalog' | 'feedback' | 'lineSelection'> &
  Pick<WorkspaceModel, 'views' | 'authoredScene' | 'history'>;

export function createRemoveSelection({
  deletion: {selectionDeleteBusy, selectionDelete, deletePrompt, setSelectionDelete},
  session: {ws, projectReadOnly, cacheKeyRef, draftSession, latestWorkspace, currentSession},
  selection: {canvasSelectionRef, replaceSelection},
  live: {liveQueue, liveInputs},
  catalog: {editorData},
  feedback: {setNotice},
  lineSelection: {clearRelationSelection},
  views: {authoredConfig},
  authoredScene: {authoredCanvas},
  history: {projectService, writingWorkspace, submitEdit},
}: Inputs) {
  async function previewSelectionDelete(mode: 'display' | 'shared') {
    if (selectionDeleteBusy.current || selectionDelete || deletePrompt || !ws || !authoredConfig || projectReadOnly) return;
    const key = cacheKeyRef.current,
      session = draftSession,
      viewId = ws.view.id,
      selection = structuredClone(canvasSelectionRef.current);
    selectionDeleteBusy.current = selection;
    try {
      if (!selection.length) throw Error('请先选择节点显示。');
      const displayIds = resolveEditSelection(authoredConfig, authoredCanvas.scene?.graph.nodes, selection).map((node) => node.id);
      const recordIds = [...new Set(selection.map((item) => item.recordId))];
      const request = {mode, key, session, viewId, selection, displayIds, recordIds};
      setSelectionDelete({...request, pending: 'preview'});
      await liveQueue.current;
      if (selectionDeleteBusy.current !== selection) return;
      const current = latestWorkspace.current;
      if (
        !current ||
        current.view.id !== viewId ||
        cacheKeyRef.current !== key ||
        session !== currentSession() ||
        !sameValue(canvasSelectionRef.current, selection)
      )
        throw Error('项目、视图或选择已变化，请重新预览。');
      if (current.view !== ws.view) {
        const config = inspectAuthoredDisplay(current.view);
        if (config.status !== 'authored') throw Error('选中的显示已变化，请重新选择。');
        resolveEditSelection(
          config.config,
          undefined,
          selection.map((item, i) => ({...item, nodeDisplayId: displayIds[i]})),
        );
      }
      let displayPreview, sharedPreview;
      if (mode === 'display') {
        displayPreview = await projectService.previewDeletion('display', {viewId, displayIds});
      } else {
        const records = editorData(current).snapshot.records;
        const items = recordIds.map((id) => {
          const record = records.get(id);
          if (!record) throw Error('选中的节点已不存在。');
          return {id, expectedRevision: record.revision ?? 0};
        });
        sharedPreview = await projectService.previewDeletion('records', {type: 'record.delete-linked.batch', items});
      }
      if (selectionDeleteBusy.current !== selection) return;
      if (latestWorkspace.current !== current || !sameValue(canvasSelectionRef.current, selection))
        throw Error('工作区或选择已变化，请重新预览。');
      setSelectionDelete({...request, displayPreview, sharedPreview});
    } catch (error) {
      if (selectionDeleteBusy.current !== selection) return;
      const message = error instanceof Error ? error.message : String(error);
      setSelectionDelete((previous) => (previous ? {...previous, pending: undefined, error: message} : undefined));
      setNotice(`无法准备删除：${message}`);
    } finally {
      if (selectionDeleteBusy.current === selection) selectionDeleteBusy.current = undefined;
    }
  }
  function cancelSelectionDelete() {
    if (selectionDeleteBusy.current === 'commit') return;
    selectionDeleteBusy.current = undefined;
    setSelectionDelete(undefined);
  }
  async function confirmSelectionDelete() {
    const preview = selectionDelete;
    if (!preview || preview.pending || selectionDeleteBusy.current || writingWorkspace.current) return;
    if ((preview.mode === 'shared' && !preview.sharedPreview?.canCommit) || (preview.mode === 'display' && !preview.displayPreview))
      return;
    selectionDeleteBusy.current = 'commit';
    setSelectionDelete({...preview, pending: 'commit', error: undefined});
    try {
      const current = latestWorkspace.current;
      await liveInputs.idle();
      if (
        !current ||
        writingWorkspace.current ||
        current.view.id !== preview.viewId ||
        cacheKeyRef.current !== preview.key ||
        preview.session !== currentSession() ||
        !sameValue(canvasSelectionRef.current, preview.selection) ||
        liveInputs.hasUnprocessed(preview.session) ||
        latestWorkspace.current !== current
      )
        throw Error('项目、工作区或选择已变化，请重新预览。');
      await submitEdit(current, {
        commit: () => projectService.commitDeletion(preview.mode === 'display' ? preview.displayPreview! : preview.sharedPreview!),
        canCommit: () => sameValue(canvasSelectionRef.current, preview.selection),
      });
      replaceSelection([]);
      clearRelationSelection();
      setSelectionDelete(undefined);
      setNotice(
        preview.mode === 'display' ? '已从图层移除节点显示，项目保留记录和关系。可撤销。' : '已从项目删除记录及其各处显示。可撤销。',
        'confirmation',
      );
    } catch (error) {
      setSelectionDelete({...preview, pending: undefined, error: error instanceof Error ? error.message : String(error)});
    } finally {
      selectionDeleteBusy.current = undefined;
    }
  }

  return {previewSelectionDelete, cancelSelectionDelete, confirmSelectionDelete};
}
