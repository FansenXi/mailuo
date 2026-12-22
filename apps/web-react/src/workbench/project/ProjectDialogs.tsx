import {ShareDialog} from '../../share/ShareDialog';
import {readExchange} from '../../workspace';
import {ViewManager} from '../../ViewManager';
import {ProjectExitDialog} from '../../ProjectExitDialog';
import {ProjectFileControls} from '../../ProjectFileControls';
import {getName} from '../../record-labels';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';
import type {FileMenu} from './createFileMenu';

type Inputs =
  Pick<WorkbenchState,
    'files' | 'session' | 'catalog' | 'live' | 'research' | 'feedback' | 'layers' | 'dock' | 'creation' |
    'styles' | 'clipboard' | 'reader' | 'searchForm' | 'transitions' | 'drafts'
  > &
  Pick<WorkspaceModel, 'views' | 'catalogLabels' | 'history' | 'draftStatus' | 'projectMenu'> &
  Pick<EditOperations, 'modeSwitch'> &
  Pick<WorkspaceActions, 'viewNavigation' | 'navigation'> &
  {fileMenu: FileMenu};

export function ProjectDialogs({
  files: {
    sharing, setSharing, projectPanelRef, projectPanelOpen, fileKeys, setProjectPanelOpen, projectPreparing,
    allowNavigation, fileInput, pendingImportFile, setPendingImportFile, pendingNavigation,
    setPendingNavigation
  },
  session: {
    ws, draftSession, revision, externalRevision, refreshFileState, projectReadOnly, readonlyCheckpointNotice,
    projectSessionId, setReadonlyCheckpointNotice
  },
  catalog: {snapshot},
  live: {livePending},
  research: {restoreWriting, queuedRestoreChoice, setQueuedRestoreChoice},
  feedback: {notice},
  layers: {layerActivity, layerHistoryDraft, layerEditorOpen},
  dock: {editors, shortcuts, saveHost, setCheckpointHost},
  creation: {canvasCreateDraft},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen},
  reader: {previewReading},
  searchForm: {reveal},
  transitions: {mode},
  drafts: {editorDraftDirty, pendingDraftAction, setPendingDraftAction, continueDraft},
  views: {authoredConfig, manageViews, viewScopeId, availableViews, setManageViews},
  catalogLabels: {relationTypes},
  history: {projectService, writingWorkspace, historyOutcome},
  draftStatus: {selectionDraftBlocked, historyDraftBlocked, exitDraft},
  projectMenu: {projectName},
  modeSwitch: {discardEditorDraft},
  viewNavigation: {applyViewOperation},
  navigation: {
    refreshProjectFromService, requestNavigation, chooseImport, selectImportFile, importFile,
    continueNavigation
  },
  fileMenu: {projectFile, exportDisabled, exportCanvas, requestedCopy},
}: Inputs) {
  return (
    <>
      {sharing && ws && snapshot && authoredConfig && sharing.session === draftSession && (
        <ShareDialog
          name={(typeof ws.view.label === 'string' && ws.view.label) || projectFile?.name || '关系图'}
          input={{
            viewId: ws.view.id,
            config: authoredConfig,
            graph: snapshot,
            relationTypes,
            recordName: (id) => getName(snapshot.records.get(id), ws.presentation),
          }}
          stale={sharing.revision !== revision || sharing.viewId !== ws.view.id || externalRevision || !!livePending}
          close={() => setSharing(undefined)}
        />
      )}
      {manageViews && ws && (
        <ViewManager
          key={viewScopeId}
          views={availableViews}
          current={ws.view}
          emptyStart={ws.implicitView && !readExchange(ws.exchangeState).records.length}
          onApply={applyViewOperation}
          onClose={() => setManageViews(false)}
        />
      )}
      {(restoreWriting || queuedRestoreChoice?.session === draftSession) && (
        <div className="toast" role="status">
          {notice && <span>{notice} </span>}
          {restoreWriting && <>正在完成专题恢复，暂不能切换项目、保存或打开画布工具。 </>}
          {queuedRestoreChoice?.session === draftSession &&
            (restoreWriting || queuedRestoreChoice.ready ? (
              `完成后切换${queuedRestoreChoice.kind === 'view' ? '视图' : queuedRestoreChoice.kind === 'context' ? '专题' : '工作模式'}。`
            ) : (
              <>
                专题恢复未完成，已保留
                {queuedRestoreChoice.kind === 'view' ? '视图' : queuedRestoreChoice.kind === 'context' ? '专题' : '工作模式'}选择。{' '}
                <button type="button" onClick={() => setQueuedRestoreChoice((value) => value && {...value, ready: true})}>
                  继续切换{queuedRestoreChoice.kind === 'view' ? '视图' : queuedRestoreChoice.kind === 'context' ? '专题' : '工作模式'}
                </button>{' '}
                <button type="button" onClick={() => setQueuedRestoreChoice(undefined)}>
                  取消切换
                </button>
              </>
            ))}
        </div>
      )}
      {
        <div
          id="project-files"
          className="project-file-panel"
          ref={projectPanelRef}
          hidden={!projectPanelOpen}
          onKeyDown={fileKeys.onKey}
        >
          <header className="popup-head">
            <strong>项目文件</strong>
            <button type="button" className="popup-close" aria-label="关闭项目文件" onClick={() => setProjectPanelOpen(false)}>
              ×
            </button>
          </header>
          {projectPreparing && <p role="status">正在保存当前工作区并准备项目…</p>}
          <ProjectFileControls
            blockedBy={layerActivity}
            open={projectPanelOpen}
            service={projectService}
            onRefreshSession={refreshProjectFromService}
            onHome={() => {
              setProjectPanelOpen(false);
              requestNavigation('home');
            }}
            refreshDisabled={editors.dirty || writingWorkspace.current || selectionDraftBlocked}
            saveRef={shortcuts.save}
            saveHost={saveHost}
            onShowFiles={() => setProjectPanelOpen(true)}
            onFileChange={refreshFileState}
            shouldWarnBeforeUnload={() => !allowNavigation.current}
            disabled={
              !!historyOutcome ||
              restoreWriting ||
              projectPreparing ||
              projectName.editing ||
              !!canvasCreateDraft ||
              livePending ||
              layerHistoryDraft ||
              stylePanelOpen ||
              nodeStyleOpen ||
              copyPanelOpen
            }
          />
          {authoredConfig && ws && (
            <button
              type="button"
              disabled={exportDisabled || !!historyOutcome || historyDraftBlocked || !!livePending || externalRevision}
              onClick={() => {
                setProjectPanelOpen(false);
                setSharing({session: draftSession, revision, viewId: ws.view.id});
              }}
            >
              分享交互图
            </button>
          )}
          {previewReading && (
            <button type="button" disabled={exportDisabled} onClick={() => exportCanvas('viewport')}>
              导出画布 PNG
            </button>
          )}
          {!previewReading?.fromFile && (
            <div className="project-file-actions">
              <button
                type="button"
                disabled={projectPreparing || !!canvasCreateDraft}
                onClick={() => {
                  setProjectPanelOpen(false);
                  requestNavigation('new');
                }}
              >
                新建工作区
              </button>
              <span className="file-checkpoints" ref={setCheckpointHost} />
            </div>
          )}
          <details className="more-files">
            <summary>其他文件操作</summary>
            {
              <>
                <button
                  disabled={
                    !!canvasCreateDraft ||
                    !ws ||
                    projectPreparing ||
                    !!reveal ||
                    mode !== 'explore' ||
                    layerEditorOpen ||
                    stylePanelOpen ||
                    nodeStyleOpen
                  }
                  onClick={() => chooseImport(true)}
                >
                  导入到新工作区
                </button>
                <input className="sr-only" ref={fileInput} type="file" accept=".json,.zip" onChange={selectImportFile} />
              </>
            }
          </details>
          {editorDraftDirty && mode === 'explore' && (
            <button type="button" onClick={discardEditorDraft}>
              放弃编辑草稿
            </button>
          )}
        </div>
      }
      {projectReadOnly && (
        <p className="project-readonly-state" role="status">
          只读项目：来源或命名快照尚未验证。
        </p>
      )}
      {projectReadOnly && readonlyCheckpointNotice === projectSessionId && (
        <section className="checkpoint-readonly-notice" role="alert">
          <p>当前项目包含尚未验证的资源，无法核对或预览所请求的快照。</p>
          <button type="button" onClick={() => setReadonlyCheckpointNotice(undefined)}>
            返回会话
          </button>
        </section>
      )}
      {pendingImportFile && (
        <section className="project-file-confirm" role="dialog" aria-label="导入工作区副本">
          <p>导入「{pendingImportFile.name}」会创建独立项目，原文件不会修改。</p>
          <button type="button" onClick={() => void importFile()}>
            导入副本
          </button>
          <button type="button" onClick={() => setPendingImportFile(undefined)}>
            取消
          </button>
        </section>
      )}
      {pendingNavigation && (
        <ProjectExitDialog
          destination={pendingNavigation}
          project={projectFile}
          copy={requestedCopy}
          unresolved={!!historyOutcome}
          draft={exitDraft}
          onConfirm={continueNavigation}
          onCancel={() => setPendingNavigation(undefined)}
        />
      )}
      {pendingDraftAction && (
        <section
          className="project-file-confirm"
          role="dialog"
          aria-label="未应用的编辑"
          onKeyDown={(event) => {
            if (event.key === 'Escape') setPendingDraftAction(undefined);
          }}
        >
          <p>当前编辑有尚未应用的内容。继续切换会放弃这些内容。</p>
          <button
            type="button"
            onClick={() => {
              const {action} = pendingDraftAction;
              setPendingDraftAction(undefined);
              action();
            }}
          >
            {pendingDraftAction.intent === 'close' ? '放弃并关闭' : '放弃并切换'}
          </button>
          <button ref={continueDraft} type="button" onClick={() => setPendingDraftAction(undefined)}>
            继续编辑
          </button>
        </section>
      )}
    </>
  );
}
