import {ReadingStep, ReadingAngles, ReadingReturn, ReadingRange} from '../../ReadingToolbar';
import {roleLabel} from '../../../../../packages/presentation-engine/src/role-label.js';
import {roleAction} from '../../RelationRolePicker';
import {getName} from '../../record-labels';
import {hasReadingStack} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';
import type {ReadingControls} from '../reading/createReadingControls';

type Inputs =
  Pick<WorkbenchState,
    'layers' | 'transitions' | 'session' | 'files' | 'creation' | 'styles' | 'clipboard' | 'searchForm' |
    'research' | 'relations' | 'viewport' | 'feedback' | 'catalog'
  > &
  Pick<WorkspaceModel,
    'views' | 'tools' | 'selectedItems' | 'catalogLabels' | 'readingPlan' | 'readingSelection' | 'travel'
  > &
  Pick<EditOperations, 'modeSwitch' | 'preview' | 'nodeCreation'> &
  Pick<WorkspaceActions,
    'linkDrawing' | 'visits' | 'canvasCommands' | 'availability' | 'selectNode' | 'searchSelection'
  > &
  {readingControls: ReadingControls};

export function CanvasToolbar({
  layers: {layerWorkspaceMode, layerEditorOpen},
  transitions: {mode},
  session: {ws, projectReadOnly, latestWorkspace},
  files: {projectPreparing},
  creation: {canvasCreateDraft},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen},
  searchForm: {reveal},
  research: {restoreWriting},
  relations: {savingRelation, activeRelationRole, relRoles, setActiveRelationRole},
  viewport: {spatialReady, topicCanvas},
  feedback: {setNotice},
  catalog: {snapshot},
  views: {authoredConfig, autoCanvasCreation},
  tools: {
    canvasMoveMode, canvasLinkMode, canvasCreateMode, canvasCommitPending, selectTool, canvasLinkStart,
    exitCanvasCreation
  },
  selectedItems: {pickedOrigin},
  catalogLabels: {referenceRecordNames},
  readingPlan: {previewReadingPlan},
  readingSelection: {inspection},
  travel: {nextNode, layerNavigationAllowed},
  modeSwitch: {changeMode},
  preview: {setPreviewMode},
  nodeCreation: {canvasCreationTarget},
  linkDrawing: {startCanvasLink},
  visits: {chooseReadingScope, returnToPreviousLayerVisit, followLayerRoute},
  canvasCommands: {fitView},
  availability: {canReturn, previewTools},
  selectNode: {relationRolePick},
  searchSelection: {endReveal},
  readingControls: {layeredSteps, returnDestination, nextDestination},
}: Inputs) {
  return (
    <>
      <div className="canvas-toolbar">
        {authoredConfig && (
          <div className="canvas-tool-capsule" data-preview={layerWorkspaceMode === 'preview'} role="group" aria-label="画布工具">
            {layerWorkspaceMode !== 'preview' && (
              <div className="canvas-mode-tools" role="group" aria-label="画布模式">
                <button
                  type="button"
                  aria-pressed={mode === 'explore' && !canvasMoveMode && !canvasLinkMode && !canvasCreateMode}
                  disabled={
                    !ws ||
                    canvasCommitPending ||
                    projectPreparing ||
                    !!canvasCreateDraft ||
                    layerEditorOpen ||
                    stylePanelOpen ||
                    nodeStyleOpen ||
                    copyPanelOpen ||
                    !!reveal
                  }
                  onClick={() => changeMode('explore')}
                >
                  选择
                </button>
                <button
                  type="button"
                  aria-pressed={canvasMoveMode}
                  disabled={
                    canvasCommitPending ||
                    restoreWriting ||
                    projectReadOnly ||
                    projectPreparing ||
                    !!canvasCreateDraft ||
                    layerEditorOpen ||
                    stylePanelOpen ||
                    nodeStyleOpen ||
                    copyPanelOpen ||
                    !!reveal
                  }
                  onClick={() => {
                    if (!canvasMoveMode) changeMode('explore', false, () => selectTool('move'));
                  }}
                >
                  移动
                </button>
                <button
                  type="button"
                  aria-pressed={canvasLinkMode}
                  disabled={
                    canvasCommitPending ||
                    restoreWriting ||
                    projectReadOnly ||
                    projectPreparing ||
                    !!canvasCreateDraft ||
                    layerEditorOpen ||
                    stylePanelOpen ||
                    nodeStyleOpen ||
                    copyPanelOpen ||
                    !!reveal
                  }
                  title={pickedOrigin ? '从「' + (referenceRecordNames.get(pickedOrigin.recordId) ?? '未命名节点') + '」连线' : undefined}
                  onClick={startCanvasLink}
                >
                  连线{canvasLinkMode && <span className="canvas-link-step">{canvasLinkStart ? ' → 选终点' : ' · 选起点'}</span>}
                </button>
              </div>
            )}
            {!previewReadingPlan && authoredConfig.layers.length > 1 && (
              <button
                type="button"
                title="全图预览"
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
                onClick={() => changeMode('explore', false, () => setPreviewMode(true, 'all'))}
              >
                全图
              </button>
            )}
            {previewReadingPlan && (
              <div className="canvas-mode-tools" role="group" aria-label="阅读范围">
                {hasReadingStack(authoredConfig) && <ReadingAngles scope={previewReadingPlan.scope} onChange={chooseReadingScope} />}
                <button
                  type="button"
                  aria-pressed={previewReadingPlan.scope === 'space'}
                  title="按作者位置阅读"
                  onClick={() => chooseReadingScope('space')}
                >
                  空间
                </button>
                <ReadingRange scope={previewReadingPlan.scope} total={authoredConfig.nodeDisplays.length} onChange={chooseReadingScope} />
              </div>
            )}
            <button
              type="button"
              className="fit-view"
              disabled={!ws || projectPreparing || !spatialReady}
              onMouseDown={(event) => {
                // Keep canvas focus for a pointer-only view command. Tab and Enter
                // must continue to work normally when navigating the toolbar.
                if (
                  event.button === 0 &&
                  document.activeElement instanceof HTMLCanvasElement &&
                  topicCanvas.current?.contains(document.activeElement)
                )
                  event.preventDefault();
              }}
              onClick={fitView}
            >
              适配视图
            </button>
            {previewReadingPlan && !layeredSteps && canReturn && (
              <div className="canvas-mode-tools reading-steps">
                <ReadingReturn onCanvas destination={returnDestination} onTravel={returnToPreviousLayerVisit} />
              </div>
            )}
            {layeredSteps && (
              <div className="canvas-mode-tools reading-steps" role="group" aria-label="逐层阅读">
                <ReadingStep
                  direction="exit"
                  destination={returnDestination}
                  disabled={!canReturn}
                  sharedTarget={!!returnDestination?.renderId && returnDestination.renderId === nextDestination?.renderId}
                  onHighlight={inspection.highlight}
                  onTravel={returnToPreviousLayerVisit}
                />
                <ReadingStep
                  direction="enter"
                  destination={nextDestination}
                  disabled={!nextNode || !previewTools || !layerNavigationAllowed}
                  onHighlight={inspection.highlight}
                  onTravel={() => nextNode && followLayerRoute(nextNode, 'enter')}
                />
              </div>
            )}
            {layerWorkspaceMode !== 'preview' && (
              <button
                type="button"
                aria-label="画布建点"
                aria-description={
                  autoCanvasCreation === undefined
                    ? undefined
                    : autoCanvasCreation
                      ? '自动排布，点击空白处添加节点'
                      : '手动排布，点击空白处确定位置'
                }
                aria-pressed={canvasCreateMode}
                disabled={
                  !ws ||
                  restoreWriting ||
                  projectReadOnly ||
                  projectPreparing ||
                  layerEditorOpen ||
                  stylePanelOpen ||
                  nodeStyleOpen ||
                  copyPanelOpen ||
                  !!reveal ||
                  !!canvasCreateDraft
                }
                onClick={() => {
                  if (canvasCreateMode) {
                    exitCanvasCreation();
                    return;
                  }
                  const current = latestWorkspace.current;
                  try {
                    if (!current) throw Error('工作区尚未准备好。');
                    canvasCreationTarget(current);
                    changeMode('explore', false, () => {
                      selectTool('create');
                      setNotice('');
                    });
                  } catch (error) {
                    setNotice(error instanceof Error ? error.message : String(error));
                  }
                }}
              >
                {autoCanvasCreation ? '添加节点 · 自动排布' : '画布建点'}
              </button>
            )}
          </div>
        )}
        {canvasCreateMode && !canvasCreateDraft && (
          <button
            type="button"
            className="canvas-create-hint"
            aria-label="退出建点"
            aria-describedby={autoCanvasCreation ? 'creation-layout' : undefined}
            aria-keyshortcuts="Escape"
            onClick={exitCanvasCreation}
          >
            {autoCanvasCreation && (
              <>
                <span id="creation-layout">点击空白处添加节点，位置自动排布</span> ·{' '}
              </>
            )}
            退出建点 <kbd aria-hidden="true">Esc</kbd>
          </button>
        )}
        {activeRelationRole !== null && relationRolePick && (
          <div className="canvas-role-pick">
            <span role="status" aria-atomic="true">
              {roleAction(relRoles[activeRelationRole]?.length ?? 0, relationRolePick.max)}
              {roleLabel(activeRelationRole, relationRolePick.label)}
            </span>
            <button type="button" aria-label="退出画布点选" aria-keyshortcuts="Escape" onClick={() => setActiveRelationRole(null)}>
              退出点选 <kbd>Esc</kbd>
            </button>
          </div>
        )}
      </div>
      {reveal && (
        <div className="canvas-reveal-banner" role="status">
          <span>临时定位：{getName(snapshot?.records.get(reveal.recordId), ws?.presentation)}</span>
          <button type="button" onClick={endReveal}>
            返回原视图
          </button>
          <button type="button" className="popup-close" aria-label="关闭临时定位提示" onClick={endReveal}>
            ×
          </button>
        </div>
      )}
    </>
  );
}
