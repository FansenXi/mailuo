import {GuardedButton} from '../../EditButton';
import {WindowMenu} from '../../WorkspacePanels';
import {EditMenu} from '../../EditMenu';
import {WorkbenchMenu} from '../../WorkbenchMenu';
import {ProjectMenus} from '../../ProjectMenus';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';
import type {FileMenu} from '../project/createFileMenu';

type Inputs =
  Pick<WorkbenchState,
    'session' | 'files' | 'creation' | 'layers' | 'styles' | 'clipboard' | 'relations' | 'research' |
    'searchForm' | 'reader' | 'live' | 'dock' | 'selection' | 'transitions' | 'catalog' | 'schemaForm' |
    'viewport' | 'fusion'
  > &
  Pick<WorkspaceModel,
    'tools' | 'views' | 'authoredScene' | 'catalogLabels' | 'draftStatus' | 'history' | 'readingSelection'
  > &
  Pick<EditOperations, 'modeSwitch' | 'inspectLine' | 'sourceEditor'> &
  Pick<WorkspaceActions,
    'canvasCommands' | 'topicCommands' | 'layerChanges' | 'availability' | 'recordEditor' | 'searchSelection' |
    'relationEditor' | 'lineOptions' | 'contextNavigation' | 'panels' | 'writerActions'
  > &
  {fileMenu: FileMenu};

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
  reader: {previewReading},
  live: {livePending},
  dock: {shortcuts, editors},
  selection: {canvasSelection},
  transitions: {mode},
  catalog: {snapshot},
  schemaForm: {typeTarget},
  viewport: {spatialReady},
  fusion: {fusionSelection},
  tools: {
    canvasTypeLocked, relationChoiceBusy, setCanvasLinkCompletion, canvasLinkMode, canvasMoveMode,
    canvasCreateMode
  },
  views: {authoredConfig, authoringLayer, setManageViews},
  authoredScene: {canvasLayerId},
  catalogLabels: {firstNodeForm, empty, fieldReferences, selectedRecord, selectedName},
  draftStatus: {historyDraftBlocked},
  history: {historyOutcome},
  readingSelection: {singleReader},
  modeSwitch: {changeMode, editTypes},
  inspectLine: {openRelationLine},
  sourceEditor: {loadSource},
  canvasCommands: {canvasEdits, currentLayerSelection, fitView},
  topicCommands: {focusTopicCanvas, topicTools},
  layerChanges: {openLayerEditor},
  availability: {layerToolsDisabled},
  recordEditor: {resetRecordForm},
  searchSelection: {openKnowledgeSearch},
  relationEditor: {loadRelationDraft},
  lineOptions: {relationReferences},
  contextNavigation: {chooseContext},
  panels: {hierarchy, inspector, editorTitle, revealWindow, resetPanels},
  writerActions: {writer},
  fileMenu: {historyCommands, exportDisabled, exportCanvas},
}: Inputs) {
  const editMenuDisabled =
    !ws ||
    projectPreparing ||
    !!canvasCreateDraft ||
    projectReadOnly ||
    layerEditorOpen ||
    stylePanelOpen ||
    nodeStyleOpen ||
    copyPanelOpen ||
    savingRelation;
  const resourceDisabled = !!restoreWriting || cutPanelOpen || !!reveal || !!participantReview || canvasTypeLocked || relationChoiceBusy;
  return (
    <>
      <nav
        className="app-menus"
        aria-label={previewReading ? '文件操作' : '工作模式'}
        inert={relationChoiceBusy || !!participantReview || canvasTypeLocked ? true : undefined}
      >
        <GuardedButton
          blockedBy={layerActivity}
          type="button"
          disabled={
            projectPreparing ||
            !!canvasCreateDraft ||
            !ws ||
            livePending ||
            layerHistoryDraft ||
            stylePanelOpen ||
            nodeStyleOpen ||
            copyPanelOpen
          }
          ref={projectPanelAnchor}
          aria-label="项目文件"
          aria-expanded={projectPanelOpen}
          aria-controls="project-files"
          onClick={(event) => fileKeys.toggle(event.detail === 0)}
          onKeyDown={fileKeys.onKey}
        >
          {previewReading ? '项目文件' : '文件'}
        </GuardedButton>
        {!previewReading && (
          <>
            <EditMenu
              commands={canvasEdits}
              branch={branchActivity}
              layer={layerActivity}
              history={historyCommands}
              onHistory={shortcuts.history}
              focusCanvas={focusTopicCanvas}
              copies={topicTools.copyCount}
              selected={canvasSelection.length}
              pasteLabel={cutMark ? '粘贴已剪切节点' : topicTools.pasteLabel}
              layerCount={() => currentLayerSelection().length}
              layerName={authoredConfig?.layers.find((layer) => layer.id === canvasLayerId)?.name}
            />
            <ProjectMenus
              mode={mode}
              disabled={editMenuDisabled}
              resourceDisabled={resourceDisabled}
              reference={(focusReference) => openLayerEditor({focusReference})}
              referenceDisabled={layerToolsDisabled || resourceDisabled || !authoringLayer}
              hasRecords={!!snapshot?.records.size}
              hasRelations={!!snapshot?.relations.size}
              firstNode={firstNodeForm}
              createRecord={() => changeMode('record', false, {select: resetRecordForm})}
              searchRecords={empty ? undefined : openKnowledgeSearch}
              typeTarget={typeTarget}
              editTypes={editTypes}
              createRelation={() =>
                changeMode('relation', false, {
                  select: () => {
                    loadRelationDraft(undefined);
                    setCanvasLinkCompletion(undefined);
                  },
                })
              }
              relations={() => ({
                label: '语义关系',
                entries: relationReferences(),
                select: (id) => changeMode('explore', false, {select: () => openRelationLine(id)}),
              })}
              manageSources={() => changeMode('source')}
              manageContexts={() => changeMode('context')}
              resources={() => [
                {
                  label: '来源',
                  entries: fieldReferences['source-reference'],
                  select: (id) => changeMode('source', false, {select: () => loadSource(id)}),
                },
                {
                  label: '专题',
                  entries: (ws?.contexts ?? []).map((item) => ({id: item.context.id, label: item.context.label})),
                  select: (id) => changeMode('context', false, {select: () => chooseContext(id)}),
                },
              ]}
            />
            <WorkbenchMenu name="视图">
              {() => (
                <>
                  {!authoredConfig && (
                    <button type="button" disabled={editMenuDisabled} onClick={() => changeMode('explore')}>
                      探索
                    </button>
                  )}
                  <button type="button" disabled={!ws || projectPreparing || !spatialReady} onClick={fitView}>
                    适配视图
                  </button>
                  {ws && !projectReadOnly && (
                    <GuardedButton
                      blockedBy={layerActivity}
                      type="button"
                      aria-haspopup="dialog"
                      disabled={
                        projectPreparing ||
                        restoreWriting ||
                        historyDraftBlocked ||
                        Boolean(historyOutcome) ||
                        livePending ||
                        !!canvasCreateDraft ||
                        layerEditorOpen ||
                        stylePanelOpen ||
                        nodeStyleOpen ||
                        copyPanelOpen ||
                        cutPanelOpen ||
                        !!cutMark ||
                        !!fusionSelection ||
                        !!reveal ||
                        canvasLinkMode ||
                        canvasMoveMode ||
                        canvasCreateMode
                      }
                      onClick={() =>
                        changeMode('explore', false, () => {
                          setProjectPanelOpen(false);
                          setManageViews(true);
                        })
                      }
                    >
                      管理视图
                    </GuardedButton>
                  )}
                  {authoredConfig && (
                    <button type="button" disabled={exportDisabled} onClick={() => exportCanvas('content')}>
                      导出图片
                    </button>
                  )}
                  <button type="button" disabled={exportDisabled} onClick={() => exportCanvas('viewport')}>
                    导出当前画面 PNG
                  </button>
                </>
              )}
            </WorkbenchMenu>
            <WindowMenu
              panels={[hierarchy.panel, inspector.panel]}
              windows={editors.pinned}
              title={editorTitle}
              reveal={revealWindow}
              reset={resetPanels}
              pin={
                writer && singleReader && selectedRecord && !writer.disabled && !writer.pinned.has(selectedRecord.id)
                  ? {label: selectedName, open: () => writer.open(selectedRecord, selectedName, true)}
                  : undefined
              }
            />
          </>
        )}
      </nav>
    </>
  );
}
