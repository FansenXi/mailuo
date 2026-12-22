import {StartFromSource} from '../../SourceComparison';
import {CanvasCreationSession, CanvasCreationHandoff} from '../../CanvasCreationSession';
import type {EmptyState} from './createEmptyState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Session} from '../project/useSessionState';
import type {Files} from '../project/useFilesState';
import type {Layers} from '../layers/useLayersState';
import type {Styles} from '../layers/useStylesState';
import type {Clipboard} from './useClipboardState';
import type {ModeSwitch} from '../navigation/createModeSwitch';
import type {Records} from '../records/useRecordsState';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {TopicCommands} from './useTopicCommands';
import type {Availability} from '../project/createAvailability';
import type {Sources} from '../sources/useSourcesState';
import type {WriterActions} from '../writing/createWriterActions';
import type {Navigation} from '../project/createNavigation';
import type {SelectedItems} from './useSelectedItems';
import type {Views} from '../layers/useViews';
import type {Creation} from './useCreationState';
import type {Viewport} from './useViewportState';
import type {Live} from '../drafts/useLiveState';
import type {Drafts} from '../drafts/useDraftsState';
import type {History} from '../project/useHistory';
import type {NodeCreation} from './createNodeCreation';
import type {DraftActions} from '../drafts/createDraftActions';
import type {Dock} from '../panels/useDockState';

type Inputs = {
  emptyState: EmptyState; transitions: Transitions; session: Session; files: Files; layers: Layers;
  styles: Styles; clipboard: Clipboard; modeSwitch: ModeSwitch; records: Records; catalogLabels: CatalogLabels;
  topicCommands: TopicCommands; availability: Availability; sources: Sources; writerActions: WriterActions;
  navigation: Navigation; selectedItems: SelectedItems; views: Views; creation: Creation; viewport: Viewport;
  live: Live; drafts: Drafts; history: History; nodeCreation: NodeCreation; draftActions: DraftActions;
  dock: Dock;
};

export function CanvasCreation({
  emptyState: {empty, emptyTitle},
  transitions: {mode},
  session: {projectReadOnly, draftSession, ws},
  files: {projectPreparing},
  layers: {layerHistoryDraft},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen},
  modeSwitch: {changeMode, editTypes},
  records: {firstNodeName},
  catalogLabels: {types, workspaceCitations, referenceSourceNames},
  topicCommands: {topicTools},
  availability: {layerToolsDisabled},
  sources: {sourceComposer, editingSource, newSourceOpen},
  writerActions: {extract},
  navigation: {chooseImport},
  selectedItems: {semanticConfig},
  views: {viewScopeId},
  creation: {
    creationHandoff, canvasCreateDraft, creationSession, canvasCreateConfirmed, setCanvasCreateConfirmed
  },
  viewport: {spatialControls},
  live: {canvasInputs},
  drafts: {touchEditorDraft},
  history: {historyOutcome, projectService},
  nodeCreation: {commitCanvasNode},
  draftActions: {setCanvasCreateDraft},
  dock: {setTopicHost},
}: Inputs){
  return <>
    {empty?<section className="empty-workspace" aria-label={emptyTitle}>
      <h1>{emptyTitle}</h1>
      <div className="empty-workspace-actions empty-workspace-create">
        <button className="primary" aria-pressed={mode==='record'} disabled={projectReadOnly||projectPreparing||layerHistoryDraft||stylePanelOpen||nodeStyleOpen||copyPanelOpen} onClick={()=>changeMode('record',false,()=>firstNodeName.current?.focus())}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12"/></svg>
          {types.length>0?'创建首条记录':'新建节点'}</button>
        {mode==='explore'&&!projectReadOnly&&topicTools.emptyOutlineButton}
        {!projectReadOnly&&<button type="button" className="zoom-chip" aria-pressed={mode==='source'} disabled={layerToolsDisabled}
          title="选择 TXT、Markdown 文件或粘贴原文" aria-description="选择 TXT、Markdown 文件或粘贴原文"
          onClick={()=>changeMode('source',false,()=>{
            const form=sourceComposer.current;
            if(form){form.open=true;form.scrollIntoView({block:'nearest'});}
          })}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5h6l4 4v9H3zM9 2v4h4M6 9h4M6 12h3"/></svg>
          添加资料 <span className="source-formats" aria-hidden="true"><span>粘贴文本</span> · <span>TXT / MD</span></span></button>}
        {mode==='explore'&&!projectReadOnly&&topicTools.pasteAction}
      </div>
      {extract&&workspaceCitations?.evidence&&!projectReadOnly&&(mode==='explore'||mode==='source'&&!editingSource)&&
        <StartFromSource key={newSourceOpen??draftSession} snapshot={workspaceCitations.evidence}
          recent={newSourceOpen} sourceTitle={id=>referenceSourceNames.get(id)??'未命名来源'}
          disabled={extract.disabled} open={extract.open}/>}
      <div className="empty-workspace-actions empty-workspace-files">
        {!types.length&&<button className="zoom-chip" disabled={projectReadOnly} onClick={()=>editTypes('record')}>新建记录类型</button>}
        <button className="zoom-chip" onClick={()=>chooseImport(false)}>导入类型或工作区</button>
      </div>
    </section>:semanticConfig&&<div className="atlas-heading"><h1>知识的形成与传递</h1></div>}
    <CanvasCreationHandoff key={viewScopeId} handle={creationHandoff} canvas={spatialControls}/>
    {canvasCreateDraft&&ws&&<CanvasCreationSession canvas={spatialControls} handoff={creationHandoff} initial={canvasCreateDraft} handle={creationSession}
      session={draftSession} viewId={ws.view.id} inputChannel={canvasInputs} onDraftInput={touchEditorDraft}
      pendingOutcome={historyOutcome?.session===draftSession} confirmed={canvasCreateConfirmed}
      revision={()=>projectService.historyState()?.revision} onCommit={commitCanvasNode}
      onReset={()=>setCanvasCreateConfirmed(false)} onEmpty={()=>setCanvasCreateDraft(undefined)}/>}
    <div className="topic-host" ref={setTopicHost}/>
  </>;
}
