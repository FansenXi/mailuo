import {GuardedButton} from '../../EditButton';
import {WindowMenu} from '../../WorkspacePanels';
import {EditMenu} from '../../EditMenu';
import {WorkbenchMenu} from '../../WorkbenchMenu';
import {ProjectMenus} from '../../ProjectMenus';
import type {Session} from '../project/useSessionState';
import type {Files} from '../project/useFilesState';
import type {Creation} from '../canvas/useCreationState';
import type {Layers} from '../layers/useLayersState';
import type {Styles} from '../layers/useStylesState';
import type {Clipboard} from '../canvas/useClipboardState';
import type {Relations} from '../relations/useRelationsState';
import type {Research} from '../context/useResearchState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Tools} from '../canvas/useTools';
import type {Reader} from '../reading/useReaderState';
import type {Live} from '../drafts/useLiveState';
import type {CanvasCommands} from '../canvas/useCanvasCommands';
import type {FileMenu} from '../project/createFileMenu';
import type {Dock} from './useDockState';
import type {TopicCommands} from '../canvas/useTopicCommands';
import type {Selection} from '../canvas/useSelectionState';
import type {Views} from '../layers/useViews';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {Transitions} from '../navigation/useTransitionsState';
import type {LayerChanges} from '../layers/createLayerChanges';
import type {Availability} from '../project/createAvailability';
import type {Catalog} from '../project/useCatalogState';
import type {EmptyState} from '../canvas/createEmptyState';
import type {ModeSwitch} from '../navigation/createModeSwitch';
import type {RecordEditor} from '../records/createRecordEditor';
import type {SearchSelection} from '../search/useSearchSelection';
import type {SchemaForm} from '../schema/useSchemaFormState';
import type {RelationEditor} from '../relations/createRelationEditor';
import type {LineOptions} from '../relations/useLineOptions';
import type {InspectLine} from '../relations/useInspectLine';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {SourceEditor} from '../sources/createSourceEditor';
import type {ContextNavigation} from '../context/useContextNavigation';
import type {Viewport} from '../canvas/useViewportState';
import type {History} from '../project/useHistory';
import type {Fusion} from '../records/useFusionState';
import type {Panels} from './usePanels';
import type {WriterActions} from '../writing/createWriterActions';
import type {ReadingSelection} from '../reading/useReadingSelection';

type Inputs = {
  session: Session; files: Files; creation: Creation; layers: Layers; styles: Styles; clipboard: Clipboard;
  relations: Relations; research: Research; searchForm: SearchForm; tools: Tools; reader: Reader; live: Live;
  canvasCommands: CanvasCommands; fileMenu: FileMenu; dock: Dock; topicCommands: TopicCommands;
  selection: Selection; views: Views; authoredScene: AuthoredScene; transitions: Transitions;
  layerChanges: LayerChanges; availability: Availability; catalog: Catalog; emptyState: EmptyState;
  modeSwitch: ModeSwitch; recordEditor: RecordEditor; searchSelection: SearchSelection; schemaForm: SchemaForm;
  relationEditor: RelationEditor; lineOptions: LineOptions; inspectLine: InspectLine;
  catalogLabels: CatalogLabels; sourceEditor: SourceEditor; contextNavigation: ContextNavigation;
  viewport: Viewport; history: History; fusion: Fusion; panels: Panels; writerActions: WriterActions;
  readingSelection: ReadingSelection;
};

export function WorkspaceMenus({
  session: {ws, projectReadOnly},
  files: {projectPreparing, projectPanelAnchor, projectPanelOpen, fileKeys, setProjectPanelOpen},
  creation: {canvasCreateDraft},
  layers: {layerEditorOpen, layerActivity, layerHistoryDraft},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen, branchActivity, cutMark},
  relations: {savingRelation, participantReview},
  research: {restoreWriting},
  searchForm: {reveal},
  tools: {
    canvasTypeLocked, relationChoiceBusy, setCanvasLinkCompletion, canvasLinkMode, canvasMoveMode,
    canvasCreateMode
  },
  reader: {previewReading},
  live: {livePending},
  canvasCommands: {canvasEdits, currentLayerSelection, fitView},
  fileMenu: {historyCommands, exportDisabled, exportCanvas},
  dock: {shortcuts, editors},
  topicCommands: {focusTopicCanvas, topicTools},
  selection: {canvasSelection},
  views: {authoredConfig, authoringLayer, setManageViews},
  authoredScene: {canvasLayerId},
  transitions: {mode},
  layerChanges: {openLayerEditor},
  availability: {layerToolsDisabled},
  catalog: {snapshot},
  emptyState: {firstNodeForm, empty},
  modeSwitch: {changeMode, editTypes},
  recordEditor: {resetRecordForm},
  searchSelection: {openKnowledgeSearch},
  schemaForm: {typeTarget},
  relationEditor: {loadRelationDraft},
  lineOptions: {relationReferences},
  inspectLine: {openRelationLine},
  catalogLabels: {fieldReferences, selectedRecord, selectedName},
  sourceEditor: {loadSource},
  contextNavigation: {chooseContext},
  viewport: {spatialReady},
  history: {historyDraftBlocked, historyOutcome},
  fusion: {fusionSelection},
  panels: {hierarchy, inspector, editorTitle, revealWindow, resetPanels},
  writerActions: {writer},
  readingSelection: {singleReader},
}: Inputs){
  const editMenuDisabled=!ws||projectPreparing||!!canvasCreateDraft||projectReadOnly||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||savingRelation;
  const resourceDisabled=!!restoreWriting||cutPanelOpen||!!reveal||!!participantReview||canvasTypeLocked||relationChoiceBusy;
  return <>
    <nav className="app-menus" aria-label={previewReading?'文件操作':'工作模式'}
      inert={relationChoiceBusy||!!participantReview||canvasTypeLocked?true:undefined}>
      <GuardedButton blockedBy={layerActivity} type="button"
        disabled={projectPreparing||!!canvasCreateDraft||!ws||livePending||layerHistoryDraft||stylePanelOpen||nodeStyleOpen||copyPanelOpen}
        ref={projectPanelAnchor} aria-label="项目文件" aria-expanded={projectPanelOpen} aria-controls="project-files"
        onClick={event=>fileKeys.toggle(event.detail===0)} onKeyDown={fileKeys.onKey}>{previewReading?'项目文件':'文件'}</GuardedButton>
      {!previewReading&&<>
        <EditMenu commands={canvasEdits} branch={branchActivity} layer={layerActivity}
          history={historyCommands} onHistory={shortcuts.history} focusCanvas={focusTopicCanvas}
          copies={topicTools.copyCount} selected={canvasSelection.length}
          pasteLabel={cutMark?'粘贴已剪切节点':topicTools.pasteLabel}
          layerCount={()=>currentLayerSelection().length} layerName={authoredConfig?.layers.find(layer=>layer.id===canvasLayerId)?.name}/>
        <ProjectMenus mode={mode} disabled={editMenuDisabled} resourceDisabled={resourceDisabled}
          reference={focusReference=>openLayerEditor({focusReference})}
          referenceDisabled={layerToolsDisabled||resourceDisabled||!authoringLayer}
          hasRecords={!!snapshot?.records.size} hasRelations={!!snapshot?.relations.size}
          firstNode={firstNodeForm} createRecord={()=>changeMode('record',false,{select:resetRecordForm})}
          searchRecords={empty?undefined:openKnowledgeSearch} typeTarget={typeTarget} editTypes={editTypes}
          createRelation={()=>changeMode('relation',false,{select:()=>{
            loadRelationDraft(undefined);setCanvasLinkCompletion(undefined);
          }})}
          relations={()=>({label:'语义关系',entries:relationReferences(),
            select:id=>changeMode('explore',false,{select:()=>openRelationLine(id)})})}
          manageSources={()=>changeMode('source')} manageContexts={()=>changeMode('context')}
          resources={()=>[
            {label:'来源',entries:fieldReferences['source-reference'],
              select:id=>changeMode('source',false,{select:()=>loadSource(id)})},
            {label:'专题',entries:(ws?.contexts??[]).map(item=>({id:item.context.id,label:item.context.label})),
              select:id=>changeMode('context',false,{select:()=>chooseContext(id)})},
          ]}/>
        <WorkbenchMenu name="视图">{()=><>
          {!authoredConfig&&<button type="button" disabled={editMenuDisabled} onClick={()=>changeMode('explore')}>探索</button>}
          <button type="button" disabled={!ws||projectPreparing||!spatialReady} onClick={fitView}>适配视图</button>
          {ws&&!projectReadOnly&&<GuardedButton blockedBy={layerActivity} type="button" aria-haspopup="dialog"
            disabled={projectPreparing||restoreWriting||historyDraftBlocked||Boolean(historyOutcome)||livePending||
              !!canvasCreateDraft||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||cutPanelOpen||!!cutMark||
              !!fusionSelection||!!reveal||canvasLinkMode||canvasMoveMode||canvasCreateMode}
            onClick={()=>changeMode('explore',false,()=>{setProjectPanelOpen(false);setManageViews(true);})}>管理视图</GuardedButton>}
          {authoredConfig&&<button type="button" disabled={exportDisabled} onClick={()=>exportCanvas('content')}>导出图片</button>}
          <button type="button" disabled={exportDisabled} onClick={()=>exportCanvas('viewport')}>导出当前画面 PNG</button>
        </>}</WorkbenchMenu>
        <WindowMenu panels={[hierarchy.panel,inspector.panel]} windows={editors.pinned}
          title={editorTitle} reveal={revealWindow} reset={resetPanels}
          pin={writer&&singleReader&&selectedRecord&&!writer.disabled&&!writer.pinned.has(selectedRecord.id)?
            {label:selectedName,open:()=>writer.open(selectedRecord,selectedName,true)}:undefined}/>
      </>}
    </nav>
  </>;
}
