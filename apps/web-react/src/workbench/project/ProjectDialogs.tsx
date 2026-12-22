import {ShareDialog} from '../../share/ShareDialog';
import {readExchange} from '../../workspace';
import {ViewManager} from '../../ViewManager';
import {ProjectExitDialog} from '../../ProjectExitDialog';
import {ProjectFileControls} from '../../ProjectFileControls';
import {getName} from '../../record-labels';
import type {Files} from './useFilesState';
import type {Session} from './useSessionState';
import type {Catalog} from './useCatalogState';
import type {Views} from '../layers/useViews';
import type {FileMenu} from './createFileMenu';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Live} from '../drafts/useLiveState';
import type {ViewNavigation} from '../navigation/createViewNavigation';
import type {Research} from '../context/useResearchState';
import type {Feedback} from './useFeedbackState';
import type {Layers} from '../layers/useLayersState';
import type {History} from './useHistory';
import type {Navigation} from './createNavigation';
import type {Dock} from '../panels/useDockState';
import type {Fusion} from '../records/useFusionState';
import type {ProjectMenu} from './useProjectMenu';
import type {Creation} from '../canvas/useCreationState';
import type {Styles} from '../layers/useStylesState';
import type {Clipboard} from '../canvas/useClipboardState';
import type {Drafts} from '../drafts/useDraftsState';
import type {Reader} from '../reading/useReaderState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {ModeSwitch} from '../navigation/createModeSwitch';
import type {Positions} from '../canvas/usePositionsState';

type Inputs = {
  files: Files; session: Session; catalog: Catalog; views: Views; fileMenu: FileMenu;
  catalogLabels: CatalogLabels; live: Live; viewNavigation: ViewNavigation; research: Research;
  feedback: Feedback; layers: Layers; history: History; navigation: Navigation; dock: Dock; fusion: Fusion;
  projectMenu: ProjectMenu; creation: Creation; styles: Styles; clipboard: Clipboard; drafts: Drafts;
  reader: Reader; searchForm: SearchForm; transitions: Transitions; modeSwitch: ModeSwitch;
  positions: Positions;
};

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
  views: {authoredConfig, manageViews, viewScopeId, availableViews, setManageViews},
  fileMenu: {projectFile, exportDisabled, exportCanvas, requestedCopy},
  catalogLabels: {relationTypes},
  live: {livePending, recoveredLiveDraft, hasBatchPositionDraft},
  viewNavigation: {applyViewOperation},
  research: {restoreWriting, queuedRestoreChoice, setQueuedRestoreChoice, contextHistoryDraft},
  feedback: {notice},
  layers: {layerActivity, layerHistoryDraft, layerEditorOpen},
  history: {projectService, writingWorkspace, historyDraftBlocked, historyOutcome},
  navigation: {
    refreshProjectFromService, requestNavigation, chooseImport, selectImportFile, importFile,
    continueNavigation
  },
  dock: {editors, shortcuts, saveHost, setCheckpointHost},
  fusion: {fusionDraftDirty},
  projectMenu: {projectName},
  creation: {canvasCreateDraft},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen},
  drafts: {editorDraftDirty, pendingDraftAction, setPendingDraftAction, continueDraft},
  reader: {previewReading},
  searchForm: {reveal},
  transitions: {mode},
  modeSwitch: {discardEditorDraft},
  positions: {positionHistoryDraft},
}: Inputs){
  return <>
    {sharing&&ws&&snapshot&&authoredConfig&&sharing.session===draftSession&&<ShareDialog
      name={typeof ws.view.label==='string'&&ws.view.label||projectFile?.name||'关系图'}
      input={{viewId:ws.view.id,config:authoredConfig,graph:snapshot,relationTypes,recordName:id=>getName(snapshot.records.get(id),ws.presentation)}}
      stale={sharing.revision!==revision||sharing.viewId!==ws.view.id||externalRevision||!!livePending}
      close={()=>setSharing(undefined)}/>}
    {manageViews&&ws&&<ViewManager key={viewScopeId} views={availableViews} current={ws.view}
      emptyStart={ws.implicitView&&!readExchange(ws.exchangeState).records.length} onApply={applyViewOperation} onClose={()=>setManageViews(false)}/>}
    {(restoreWriting||queuedRestoreChoice?.session===draftSession)&&<div className="toast" role="status">
      {notice&&<span>{notice} </span>}
      {restoreWriting&&<>正在完成专题恢复，暂不能切换项目、保存或打开画布工具。 </>}
      {queuedRestoreChoice?.session===draftSession&&(restoreWriting||queuedRestoreChoice.ready?`完成后切换${queuedRestoreChoice.kind==='view'?'视图':queuedRestoreChoice.kind==='context'?'专题':'工作模式'}。`:<>专题恢复未完成，已保留{queuedRestoreChoice.kind==='view'?'视图':queuedRestoreChoice.kind==='context'?'专题':'工作模式'}选择。 <button type="button" onClick={()=>setQueuedRestoreChoice(value=>value&&({...value,ready:true}))}>继续切换{queuedRestoreChoice.kind==='view'?'视图':queuedRestoreChoice.kind==='context'?'专题':'工作模式'}</button> <button type="button" onClick={()=>setQueuedRestoreChoice(undefined)}>取消切换</button></>)}
    </div>}
    {<div id="project-files" className="project-file-panel" ref={projectPanelRef} hidden={!projectPanelOpen} onKeyDown={fileKeys.onKey}>
      <header className="popup-head"><strong>项目文件</strong><button type="button" className="popup-close" aria-label="关闭项目文件" onClick={()=>setProjectPanelOpen(false)}>×</button></header>
      {projectPreparing&&<p role="status">正在保存当前工作区并准备项目…</p>}
      <ProjectFileControls blockedBy={layerActivity} open={projectPanelOpen} service={projectService} onRefreshSession={refreshProjectFromService}
        onHome={()=>{setProjectPanelOpen(false);requestNavigation('home');}}
        refreshDisabled={editors.dirty||writingWorkspace.current||historyDraftBlocked||recoveredLiveDraft||hasBatchPositionDraft||fusionDraftDirty} saveRef={shortcuts.save} saveHost={saveHost} onShowFiles={()=>setProjectPanelOpen(true)}
        onFileChange={refreshFileState} shouldWarnBeforeUnload={()=>!allowNavigation.current} disabled={!!historyOutcome||restoreWriting||projectPreparing||projectName.editing||!!canvasCreateDraft||livePending||layerHistoryDraft||stylePanelOpen||nodeStyleOpen||copyPanelOpen}/>
      {authoredConfig&&ws&&<button type="button" disabled={exportDisabled||!!historyOutcome||historyDraftBlocked||editorDraftDirty||!!livePending||externalRevision}
        onClick={()=>{setProjectPanelOpen(false);setSharing({session:draftSession,revision,viewId:ws.view.id});}}>分享交互图</button>}
      {previewReading&&<button type="button" disabled={exportDisabled} onClick={()=>exportCanvas('viewport')}>导出画布 PNG</button>}
      {!previewReading?.fromFile&&<div className="project-file-actions">
        <button type="button" disabled={projectPreparing||!!canvasCreateDraft}
          onClick={()=>{setProjectPanelOpen(false);requestNavigation('new');}}>新建工作区</button>
        <span className="file-checkpoints" ref={setCheckpointHost}/>
      </div>}
      <details className="more-files"><summary>其他文件操作</summary>
      {<><button disabled={!!canvasCreateDraft||!ws||projectPreparing||!!reveal||mode!=='explore'||layerEditorOpen||stylePanelOpen||nodeStyleOpen} onClick={()=>chooseImport(true)}>导入到新工作区</button><input className="sr-only" ref={fileInput} type="file" accept=".json,.zip" onChange={selectImportFile}/></>}
      </details>
      {editorDraftDirty&&mode==='explore'&&<button type="button" onClick={discardEditorDraft}>放弃编辑草稿</button>}
    </div>}
    {projectReadOnly&&<p className="project-readonly-state" role="status">只读项目：来源或命名快照尚未验证。</p>}
    {projectReadOnly&&readonlyCheckpointNotice===projectSessionId&&<section className="checkpoint-readonly-notice" role="alert">
      <p>当前项目包含尚未验证的资源，无法核对或预览所请求的快照。</p>
      <button type="button" onClick={()=>setReadonlyCheckpointNotice(undefined)}>返回会话</button>
    </section>}
    {pendingImportFile&&<section className="project-file-confirm" role="dialog" aria-label="导入工作区副本">
      <p>导入「{pendingImportFile.name}」会创建独立项目，原文件不会修改。</p>
      <button type="button" onClick={()=>void importFile()}>导入副本</button>
      <button type="button" onClick={()=>setPendingImportFile(undefined)}>取消</button>
    </section>}
    {pendingNavigation&&<ProjectExitDialog destination={pendingNavigation} project={projectFile} copy={requestedCopy}
      unresolved={!!historyOutcome} draft={editors.dirty||editorDraftDirty||recoveredLiveDraft||positionHistoryDraft||contextHistoryDraft||hasBatchPositionDraft||fusionDraftDirty}
      onConfirm={continueNavigation} onCancel={()=>setPendingNavigation(undefined)}/>}
    {pendingDraftAction&&<section className="project-file-confirm" role="dialog" aria-label="未应用的编辑" onKeyDown={event=>{if(event.key==='Escape')setPendingDraftAction(undefined);}}>
      <p>当前编辑有尚未应用的内容。继续切换会放弃这些内容。</p>
      <button type="button" onClick={()=>{const {action}=pendingDraftAction;setPendingDraftAction(undefined);action();}}>{pendingDraftAction.intent==='close'?'放弃并关闭':'放弃并切换'}</button>
      <button ref={continueDraft} type="button" onClick={()=>setPendingDraftAction(undefined)}>继续编辑</button>
    </section>}
  </>;
}
