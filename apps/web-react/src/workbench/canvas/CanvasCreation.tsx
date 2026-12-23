import {StartFromSource} from '../../SourceComparison';
import {CanvasCreationSession, CanvasCreationHandoff} from '../../CanvasCreationSession';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState,
    'transitions' | 'session' | 'files' | 'layers' | 'styles' | 'clipboard' | 'records' | 'sources' |
    'creation' | 'viewport' | 'live' | 'drafts' | 'dock'
  > &
  Pick<WorkspaceModel, 'catalogLabels' | 'selectedItems' | 'views' | 'history'> &
  Pick<EditOperations, 'modeSwitch' | 'nodeCreation' | 'draftActions'> &
  Pick<WorkspaceActions, 'topicCommands' | 'availability' | 'writerActions' | 'navigation'>;

export function CanvasCreation({
  transitions: {mode},
  session: {projectReadOnly, draftSession, ws},
  files: {projectPreparing},
  layers: {layerHistoryDraft},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen},
  records: {firstNodeName},
  sources: {sourceComposer, editingSource, newSourceOpen},
  creation: {
    creationHandoff, canvasCreateDraft, creationSession, canvasCreateConfirmed, setCanvasCreateConfirmed
  },
  viewport: {spatialControls},
  live: {canvasInputs},
  drafts: {touchEditorDraft},
  dock: {setTopicHost},
  catalogLabels: {empty, emptyTitle, types, workspaceCitations, referenceSourceNames},
  selectedItems: {semanticConfig},
  views: {viewScopeId},
  history: {historyOutcome, projectService},
  modeSwitch: {changeMode, editTypes},
  nodeCreation: {commitCanvasNode},
  draftActions: {setCanvasCreateDraft},
  topicCommands: {topicTools},
  availability: {layerToolsDisabled},
  writerActions: {extract},
  navigation: {chooseImport},
}: Inputs) {
  return (
    <>
      {empty ? (
        <section className="empty-workspace" aria-label={emptyTitle}>
          <h1>{emptyTitle}</h1>
          <div className="empty-workspace-actions empty-workspace-create">
            <button
              className="primary"
              aria-pressed={mode === 'record'}
              disabled={projectReadOnly || projectPreparing || layerHistoryDraft || stylePanelOpen || nodeStyleOpen || copyPanelOpen}
              onClick={() => changeMode('record', false, () => firstNodeName.current?.focus())}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="M8 2v12M2 8h12" />
              </svg>
              {types.length > 0 ? '创建首条记录' : '新建节点'}
            </button>
            {mode === 'explore' && !projectReadOnly && topicTools.emptyOutlineButton}
            {!projectReadOnly && (
              <button
                type="button"
                className="zoom-chip"
                aria-pressed={mode === 'source'}
                disabled={layerToolsDisabled}
                title="选择 TXT、Markdown 文件或粘贴原文"
                aria-description="选择 TXT、Markdown 文件或粘贴原文"
                onClick={() =>
                  changeMode('source', false, () => {
                    const form = sourceComposer.current;
                    if (form) {
                      form.open = true;
                      form.scrollIntoView({block: 'nearest'});
                    }
                  })
                }
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3 1.5h6l4 4v9H3zM9 2v4h4M6 9h4M6 12h3" />
                </svg>
                添加资料{' '}
                <span className="source-formats" aria-hidden="true">
                  <span>粘贴文本</span> · <span>TXT / MD</span>
                </span>
              </button>
            )}
            {mode === 'explore' && !projectReadOnly && topicTools.pasteAction}
          </div>
          {extract &&
            workspaceCitations?.evidence &&
            !projectReadOnly &&
            (mode === 'explore' || (mode === 'source' && !editingSource)) && (
              <StartFromSource
                key={newSourceOpen ?? draftSession}
                snapshot={workspaceCitations.evidence}
                recent={newSourceOpen}
                sourceTitle={(id) => referenceSourceNames.get(id) ?? '未命名来源'}
                disabled={extract.disabled}
                open={extract.open}
              />
            )}
          <div className="empty-workspace-actions empty-workspace-files">
            {!types.length && (
              <button className="zoom-chip" disabled={projectReadOnly} onClick={() => editTypes('record')}>
                新建记录类型
              </button>
            )}
            <button className="zoom-chip" onClick={() => chooseImport(false)}>
              导入类型或工作区
            </button>
          </div>
        </section>
      ) : (
        semanticConfig && (
          <div className="atlas-heading">
            <h1>知识的形成与传递</h1>
          </div>
        )
      )}
      <CanvasCreationHandoff key={viewScopeId} handle={creationHandoff} canvas={spatialControls} />
      {canvasCreateDraft && ws && (
        <CanvasCreationSession
          key={canvasCreateDraft.id}
          canvas={spatialControls}
          handoff={creationHandoff}
          initial={canvasCreateDraft}
          handle={creationSession}
          session={draftSession}
          viewId={ws.view.id}
          inputChannel={canvasInputs}
          onDraftInput={touchEditorDraft}
          pendingOutcome={historyOutcome?.session === draftSession}
          confirmed={canvasCreateConfirmed}
          revision={() => projectService.historyState()?.revision}
          onCommit={commitCanvasNode}
          onReset={() => setCanvasCreateConfirmed(false)}
          onEmpty={() => setCanvasCreateDraft(undefined)}
        />
      )}
      <div className="topic-host" ref={setTopicHost} />
    </>
  );
}
