import type {ReactNode} from 'react';
import {EditButton, GuardedButton} from '../../EditButton';
import {viewTitle} from '../../../../../packages/workspace-commands/src/view-collection.js';
import {ReadingReturn} from '../../ReadingToolbar';
import homeMark from '../../brand/micro.svg';
import {LocalCheckpointMenu} from '../../LocalCheckpointMenu';
import {ProjectTitle} from '../../ProjectTitle';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';
import type {ReadingControls} from '../reading/createReadingControls';
import type {FileMenu} from '../project/createFileMenu';

type Inputs =
  Pick<WorkbenchState,
    'layers' | 'relations' | 'files' | 'creation' | 'styles' | 'clipboard' | 'dock' | 'reader' | 'session' |
    'drafts' | 'transitions' | 'live' | 'lineSelection' | 'research' | 'searchForm' | 'feedback'
  > &
  Pick<WorkspaceModel,
    'views' | 'tools' | 'readingPlan' | 'history' | 'projectMenu' | 'catalogLabels' | 'readingSelection'
  > &
  Pick<EditOperations, 'modeSwitch' | 'preview'> &
  Pick<WorkspaceActions,
    'navigation' | 'availability' | 'visits' | 'undoRedo' | 'searchSelection' | 'connectionStyle' |
    'branchTransfer' | 'viewNavigation'
  > &
  {readingControls: ReadingControls; fileMenu: FileMenu; children: ReactNode};

export function WorkspaceHeader({
  layers: {layerWorkspaceMode, layerEditorOpen, layerActivity, layerHistoryDraft},
  relations: {participantReview, savingRelation},
  files: {projectPreparing, setProjectPanelOpen},
  creation: {canvasCreateDraft},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen, cutMark, branchActivity, setCutMark},
  dock: {setSaveHost, shortcuts, checkpointHost, editors, dockTab, inspectOpen, setInspectOpen},
  reader: {previewReading, hierarchyOpen, showReadingDock, detailsOpen},
  session: {draftSession, workspaceCacheKey, checkpointTarget, projectSessionId, ws, projectReadOnly},
  drafts: {editorDraftDirty},
  transitions: {mode},
  live: {livePending},
  lineSelection: {clearRelationSelection},
  research: {restoreWriting},
  searchForm: {reveal},
  feedback: {setNotice},
  views: {authoredConfig, availableViews, selectedViewIndex, selectedViewId, readerViews},
  tools: {relationChoiceBusy, canvasTypeLocked},
  readingPlan: {previewReadingPlan, readingSelectedDisplay},
  history: {projectService},
  projectMenu: {projectName},
  catalogLabels: {empty},
  readingSelection: {inspection},
  modeSwitch: {changeMode},
  preview: {setPreviewMode},
  navigation: {requestNavigation},
  availability: {canReturn},
  visits: {returnToPreviousLayerVisit},
  undoRedo: {updateUndo},
  searchSelection: {openKnowledgeSearch},
  connectionStyle: {readingRelation},
  branchTransfer: {openCutPaste},
  viewNavigation: {changeWorkspaceView},
  readingControls: {historyInBar, readingHistory, returnDestination},
  fileMenu: {historyCommands, exportDisabled, exportCanvas},
  children,
}: Inputs) {
  const previewIncludesHidden = layerWorkspaceMode === 'edit' && authoredConfig?.layers.some((layer) => !layer.visible);
  return (
    <>
      <header className="bar" inert={relationChoiceBusy || !!participantReview || canvasTypeLocked ? true : undefined}>
        <button
          type="button"
          className="workspace-home"
          aria-label="返回工作区首页"
          disabled={projectPreparing || !!canvasCreateDraft || layerEditorOpen || stylePanelOpen || nodeStyleOpen || copyPanelOpen}
          onClick={() => requestNavigation('home')}
        >
          <img src={homeMark} width="20" height="20" alt="" />
          首页
        </button>
        {historyInBar && canReturn && (!previewReadingPlan || readingHistory) && (
          <div className="record-history reading-return">
            {!previewReadingPlan && <ReadingReturn destination={returnDestination} onTravel={returnToPreviousLayerVisit} />}
            {readingHistory}
          </div>
        )}
        {children}

        <nav className="global-actions" aria-label="项目操作">
          <span ref={setSaveHost} />
          {!previewReading?.fromFile && (
            <>
              <EditButton
                blockedBy={layerActivity}
                ref={shortcuts.undo}
                title="撤销（Ctrl / ⌘ + Z）"
                aria-keyshortcuts="Control+Z Meta+Z"
                key={draftSession + ':undo'}
                onAction={() => updateUndo('undo')}
                disabled={!historyCommands.undo}
              >
                <span aria-hidden="true">↶ </span>撤销
              </EditButton>
              <EditButton
                blockedBy={layerActivity}
                ref={shortcuts.redo}
                title="重做（Ctrl + Y / ⌘ + Shift + Z）"
                aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z"
                key={draftSession + ':redo'}
                onAction={() => updateUndo('redo')}
                disabled={!historyCommands.redo}
              >
                <span aria-hidden="true">↷ </span>重做
              </EditButton>
              <LocalCheckpointMenu
                triggerHost={checkpointHost}
                key={workspaceCacheKey}
                service={projectService}
                initialCheckpoint={checkpointTarget.current?.sessionId === projectSessionId ? checkpointTarget.current?.id : undefined}
                onInitialCheckpointConsumed={() => {
                  checkpointTarget.current = undefined;
                }}
                disabled={
                  !!canvasCreateDraft ||
                  !ws ||
                  projectReadOnly ||
                  projectPreparing ||
                  editorDraftDirty ||
                  mode !== 'explore' ||
                  layerEditorOpen ||
                  stylePanelOpen ||
                  nodeStyleOpen ||
                  copyPanelOpen
                }
              />
            </>
          )}
        </nav>
        <ProjectTitle
          editor={projectName}
          service={projectService}
          disabled={projectReadOnly || projectPreparing}
          showStatus={!!projectSessionId}
          unsaved={editors.windows.filter((item) => item.dirty).length}
          pending={!!(editorDraftDirty || livePending || layerHistoryDraft)}
        />
        <nav
          className="bar-tools"
          aria-label={previewReading ? '工作模式' : '画布视图'}
          inert={relationChoiceBusy || !!participantReview || canvasTypeLocked ? true : undefined}
        >
          {previewReading && !empty && (
            <button
              type="button"
              className="reading-search"
              aria-label="搜索"
              title="搜索"
              aria-controls="structure-dock"
              disabled={projectPreparing}
              aria-expanded={hierarchyOpen && dockTab === 'search'}
              onClick={openKnowledgeSearch}
            >
              <svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <circle cx="7.5" cy="7.5" r="5.4" />
                <path d="m11.5 11.5 4.7 4.7" />
              </svg>
            </button>
          )}
          {previewReading && (
            <button
              className="hierarchy-switch"
              aria-pressed={hierarchyOpen}
              aria-controls="structure-dock"
              aria-expanded={hierarchyOpen}
              onClick={() => showReadingDock('hierarchy', !hierarchyOpen)}
            >
              层级
            </button>
          )}
          {previewReading && (
            <button
              type="button"
              className="reader-details"
              aria-expanded={detailsOpen}
              aria-controls="properties-dock"
              onClick={() => {
                if (detailsOpen) {
                  inspection.reset();
                  clearRelationSelection();
                }
                showReadingDock('details', !detailsOpen);
              }}
            >
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                <rect x="1.5" y="2" width="13" height="12" rx="1.5" />
                <path d="M9.5 2v12" />
              </svg>
              详情
            </button>
          )}
          {import.meta.env.DEV && (
            <button type="button" aria-pressed={inspectOpen} disabled={!ws} onClick={() => setInspectOpen((value) => !value)}>
              诊断模式
            </button>
          )}
          {authoredConfig && (
            <button
              type="button"
              className="tool-group-start"
              aria-label={previewIncludesHidden ? '预览' : undefined}
              aria-description={previewIncludesHidden ? '全部图层，包括编辑时隐藏的图层' : undefined}
              aria-pressed={layerWorkspaceMode === 'preview'}
              disabled={
                restoreWriting ||
                projectPreparing ||
                !!canvasCreateDraft ||
                layerEditorOpen ||
                stylePanelOpen ||
                nodeStyleOpen ||
                copyPanelOpen ||
                cutPanelOpen ||
                !!reveal ||
                savingRelation
              }
              onClick={() =>
                changeMode('explore', false, () =>
                  setPreviewMode(
                    layerWorkspaceMode !== 'preview',
                    undefined,
                    previewReading?.fromFile
                      ? (readingRelation ?? (readingSelectedDisplay ? {node: readingSelectedDisplay} : undefined))
                      : undefined,
                  ),
                )
              }
            >
              {previewReading?.fromFile
                ? '进入编辑'
                : layerWorkspaceMode === 'preview'
                  ? '返回编辑'
                  : previewIncludesHidden
                    ? '预览全部图层'
                    : '预览'}
            </button>
          )}

          {previewReading && authoredConfig && (
            <button type="button" title="导出画布 PNG" disabled={exportDisabled} onClick={() => exportCanvas('content')}>
              导出图片
            </button>
          )}
          {cutMark && layerWorkspaceMode === 'edit' && (
            <>
              <GuardedButton
                blockedBy={branchActivity}
                type="button"
                disabled={projectReadOnly || projectPreparing || cutPanelOpen}
                onClick={openCutPaste}
              >
                粘贴已剪切节点
              </GuardedButton>
              <GuardedButton
                blockedBy={branchActivity}
                type="button"
                disabled={cutPanelOpen}
                onClick={() => {
                  try {
                    projectService.cancelCut();
                    setCutMark(undefined);
                    setNotice('已取消剪切。');
                  } catch (error) {
                    setNotice(String(error));
                  }
                }}
              >
                取消剪切
              </GuardedButton>
            </>
          )}
          {availableViews.length > 1 && (
            <label className="view-picker">
              {previewReading ? '切换读法' : ''}
              <select
                aria-label="当前视图"
                title={selectedViewIndex < 0 ? undefined : viewTitle(availableViews[selectedViewIndex]!, selectedViewIndex)}
                value={selectedViewId}
                disabled={
                  (projectReadOnly && !previewReading) ||
                  projectPreparing ||
                  !!canvasCreateDraft ||
                  layerEditorOpen ||
                  copyPanelOpen ||
                  !!reveal
                }
                onChange={(event) => {
                  setProjectPanelOpen(false);
                  changeWorkspaceView(event.target.value);
                }}
              >
                {availableViews.map((view, index) => {
                  const editOnly = previewReading && !readerViews.some((item) => item.id === view.id);
                  const label = viewTitle(view, index);
                  return (
                    <option key={view.id} value={view.id} disabled={!!editOnly}>
                      {editOnly ? label + '（仅编辑）' : label}
                    </option>
                  );
                })}
              </select>
            </label>
          )}
        </nav>
      </header>
    </>
  );
}
