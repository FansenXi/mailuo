import type {ReactNode} from 'react';
import {GuardedButton} from '../../EditButton';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {authoredNodeDisplayName} from '../../AuthoredLayerEditor';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';
import type {EditActivity} from '../../edit-activity';

export function RemoveDisplayButton({blockedBy,onRemove}:{blockedBy: EditActivity;onRemove?:()=>void}){
  return <GuardedButton blockedBy={blockedBy} type="button" className="zoom-chip destructive-action"
      title="移除选中显示（Delete / Backspace）" aria-keyshortcuts="Delete Backspace"
      disabled={!onRemove} onClick={onRemove}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M5 8h6"/></svg>移除选中显示
    </GuardedButton>;
}

type Inputs =
  Pick<WorkbenchState,
    'selection' | 'clipboard' | 'session' | 'layers' | 'fusion' | 'live' | 'feedback' | 'positions' |
    'research' | 'styles'
  > &
  Pick<WorkspaceModel, 'views' | 'readingSelection' | 'positionScope' | 'selectedItems' | 'catalogLabels'> &
  Pick<EditOperations, 'removeSelection' | 'modeSwitch' | 'positionEditor'> &
  Pick<WorkspaceActions,
    'branchTransfer' | 'canvasCommands' | 'contents' | 'availability' | 'compare' | 'topicCommands' |
    'removal'
  > &
  {children: ReactNode};

export function DisplayCommands({
  selection: {canvasSelection, canvasSelectionRef},
  clipboard: {branchActivity},
  session: {projectReadOnly, draftSession, ws, currentSession, latestWorkspace},
  layers: {layerWorkspaceMode},
  fusion: {fusionSelection},
  live: {liveQueue, hasBatchPositionDraft},
  feedback: {setNotice},
  positions: {setBatchPositionOpen, setPositionDisplayId},
  research: {context},
  styles: {stylePanelOpen, nodeStyleOpen, setNodeStyleOpen},
  views: {authoredConfig},
  readingSelection: {activeRoute},
  positionScope: {canPositionBatch, batchPositionOpen},
  selectedItems: {selectedNodeDisplay, semanticConfig},
  catalogLabels: {selectedAppearances, selectedRecord, selectedName, referenceRecordNames},
  removeSelection: {previewSelectionDelete},
  modeSwitch: {changeMode},
  positionEditor: {selectedStyleNode},
  branchTransfer: {openLayerCopy},
  canvasCommands: {canvasEdits},
  contents: {selectionSize, similarGroups, chooseSimilarDisplay},
  availability: {hasContextRestoreDraft},
  compare: {captureFusionSelection},
  topicCommands: {showTopicActions},
  removal: {optionallyDelete},
  children,
}: Inputs) {
  const displayActions = authoredConfig && (
    <div className="display-commands">
      <button type="button" className="zoom-chip" onClick={openLayerCopy}>
        复制到图层
      </button>
      <GuardedButton
        control={canvasSelection}
        blockedBy={branchActivity}
        type="button"
        className="zoom-chip"
        disabled={!canvasEdits.cut}
        onClick={canvasEdits.cut}
      >
        {canvasSelection.length > 1 ? '剪切选中显示' : '剪切此显示'}
      </GuardedButton>
    </div>
  );
  return (
    <>
      {!selectedRecord || projectReadOnly || layerWorkspaceMode === 'preview' || activeRoute ? null : canvasSelection.length > 1 ? (
        <>
          <strong>已选择 {selectionSize} 个节点</strong>
          <span>
            {canvasSelection.length} 处显示 · {selectionSize} 条记录
          </span>
          {authoredConfig && (
            <button
              type="button"
              className="zoom-chip"
              disabled={!!fusionSelection}
              onClick={() =>
                void (async () => {
                  const items = structuredClone(canvasSelectionRef.current),
                    session = draftSession,
                    viewId = ws?.view.id;
                  await liveQueue.current;
                  if (
                    !viewId ||
                    session !== currentSession() ||
                    latestWorkspace.current?.view.id !== viewId ||
                    !sameValue(items, canvasSelectionRef.current)
                  ) {
                    setNotice('项目、视图或选择已变化，请重新选择。');
                    return;
                  }
                  if (hasContextRestoreDraft(session) || hasBatchPositionDraft) {
                    setNotice('请先处理尚未生效的输入。');
                    return;
                  }
                  if (!captureFusionSelection(items, session, viewId)) {
                    setNotice('请选择同一图层中两个不同对象的具体显示。');
                    return;
                  }
                })()
              }
            >
              比较并融合
            </button>
          )}
          {displayActions}
          {authoredConfig && <RemoveDisplayButton blockedBy={branchActivity} onRemove={canvasEdits.remove} />}
          {canPositionBatch && (
            <button
              type="button"
              className="zoom-chip"
              aria-expanded={batchPositionOpen}
              aria-controls={batchPositionOpen ? 'batch-position-editor' : undefined}
              onClick={() => setBatchPositionOpen((value) => !value)}
            >
              移动选中节点
            </button>
          )}
          {authoredConfig && (
            <button type="button" className="zoom-chip destructive-action" onClick={() => void previewSelectionDelete('shared')}>
              删除选中记录
            </button>
          )}
          {children}
        </>
      ) : (
        <>
          {displayActions}
          <div className="display-commands">
            {authoredConfig ? (
              selectedNodeDisplay ? (
                <button
                  type="button"
                  className="zoom-chip"
                  onClick={() => {
                    setPositionDisplayId(selectedNodeDisplay.nodeDisplayId);
                    changeMode('position');
                  }}
                >
                  调整位置
                </button>
              ) : (
                <small>点选画布中要移动的节点显示。</small>
              )
            ) : !semanticConfig ? (
              <button type="button" className="zoom-chip" onClick={() => changeMode('position')}>
                移动节点
              </button>
            ) : (
              context && (
                <button type="button" className="zoom-chip" onClick={() => changeMode('context')}>
                  专题布局
                </button>
              )
            )}
            {selectedStyleNode && (
              <button
                type="button"
                className="zoom-chip"
                disabled={stylePanelOpen || nodeStyleOpen}
                onClick={() => setNodeStyleOpen(true)}
              >
                编辑节点样式
              </button>
            )}
          </div>
          <div className="display-commands display-removals">
            {(!selectedNodeDisplay || !showTopicActions) && authoredConfig && (
              <RemoveDisplayButton blockedBy={branchActivity} onRemove={canvasEdits.remove} />
            )}
            {selectedAppearances <= 1 && (
              <button
                type="button"
                className="zoom-chip destructive-action"
                onClick={() =>
                  optionallyDelete(
                    {
                      type: 'record.delete',
                      id: selectedRecord.id,
                      expectedRevision: selectedRecord.revision ?? 0,
                    },
                    selectedName || selectedRecord.id,
                  )
                }
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M2 4h12M6 4V2h4v2M4 4l1 10h6l1-10M7 7v4M9 7v4" />
                </svg>
                删除记录
              </button>
            )}
          </div>
          {similarGroups.map((group) =>
            group.displays.length === 1 ? (
              <button
                type="button"
                className="zoom-chip similar-record"
                disabled={!!fusionSelection}
                key={group.id}
                onClick={() => void chooseSimilarDisplay(group.displays[0]!)}
              >
                可能相似：
                {authoredNodeDisplayName(
                  group.displays[0]!,
                  authoredConfig!.nodeDisplays,
                  (id) => referenceRecordNames.get(id) ?? '未命名对象',
                )}
              </button>
            ) : (
              <details className="similar-record" key={group.id}>
                <summary>可能相似：{referenceRecordNames.get(group.id) ?? '未命名对象'}</summary>
                {group.displays.map((node) => (
                  <button
                    type="button"
                    className="zoom-chip similar-record"
                    disabled={!!fusionSelection}
                    key={node.id}
                    onClick={() => void chooseSimilarDisplay(node)}
                  >
                    {authoredNodeDisplayName(node, authoredConfig!.nodeDisplays, (id) => referenceRecordNames.get(id) ?? '未命名对象')}
                  </button>
                ))}
              </details>
            ),
          )}
        </>
      )}
    </>
  );
}
