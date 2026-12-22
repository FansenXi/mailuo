import {directPair} from '../../relation-semantic-form';
import {DisplaySemantics} from '../../DisplaySemantics';
import {CitationEvidence} from '../../CitationEvidence';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState,
    'lineSelection' | 'session' | 'catalog' | 'styles' | 'reader' | 'searchForm' | 'layers' | 'relations' |
    'dock' | 'transitions'
  > &
  Pick<WorkspaceModel, 'catalogLabels' | 'views'> &
  Pick<EditOperations, 'inspectLine' | 'citations'> &
  Pick<WorkspaceActions, 'lineOptions' | 'connectionStyle' | 'lineDetails' | 'removal'>;

export function RelationInspector({
  lineSelection: {
    relationLineChoices, relationPanelSide, clearRelationSelection, relationInspector, setRemovingBranch,
    removingBranch
  },
  session: {ws, projectReadOnly},
  catalog: {snapshot},
  styles: {stylePanelOpen, nodeStyleOpen, setStylePanelOpen},
  reader: {previewReading},
  searchForm: {reveal},
  layers: {layerWorkspaceMode, layerEditorOpen},
  relations: {savingRelation},
  dock: {semanticEditHost},
  transitions: {mode},
  catalogLabels: {selectedRelation, referenceRecordNames, relationTypes, workspaceCitations, referenceSourceNames},
  views: {layerName, viewScopeId},
  inspectLine: {openRelationLine, closeRelationDetails, isGrouped, relationName},
  citations: {citationActions},
  lineOptions: {describedChoices, nameOfRole},
  connectionStyle: {activeLine, selectedWholeDisplay, appearance, saveAppearance, lineStyleTarget},
  lineDetails: {relationDetails, relationEvidenceSummary},
  removal: {optionallyDelete, removeSelectedBranch},
}: Inputs) {
  return (
    <>
      {relationLineChoices.length > 0 && (
        <section className="canvas-relation-inspector" data-side={relationPanelSide} aria-label="选择关系线">
          <button className="relation-close" type="button" aria-label="关闭关系线选择" onClick={clearRelationSelection}>
            ×
          </button>
          <div className="form">
            <h2>选择关系线</h2>
            <ul>
              {describedChoices.map((choice) => {
                const {branch, line, label} = choice;
                return (
                  <li key={line.renderId}>
                    <button className="zoom-chip" onClick={() => openRelationLine(line.relationId, branch?.renderId)}>
                      {label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      )}
      {ws && snapshot && selectedRelation && (
        <div
          className="canvas-relation-inspector"
          data-side={relationPanelSide}
          ref={relationInspector}
          tabIndex={-1}
          role="region"
          aria-label="关系详情"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !stylePanelOpen) closeRelationDetails();
          }}
        >
          <button className="relation-close" type="button" aria-label="关闭关系详情" onClick={closeRelationDetails}>
            ×
          </button>
          {activeLine && !isGrouped(selectedRelation.id) && (
            <section className="relation-line-scope" aria-label="当前关系线" key={activeLine.renderId}>
              {activeLine.partial && (
                <p role="status">
                  本层显示部分角色：
                  {activeLine.partial.missing.length
                    ? `未显示 ${activeLine.partial.missing.map((item) => `${nameOfRole(selectedRelation.id, item.role)}：${referenceRecordNames.get(item.participantId) ?? '找不到原记录'}`).join('、')}`
                    : '参与者显示不完整'}
                  。可通过引用已有关系补充显示。
                </p>
              )}
              <dl>
                <div>
                  <dt>图层</dt>
                  <dd>{layerName(activeLine.layerId)}</dd>
                </div>
                {!previewReading && (
                  <>
                    <div>
                      <dt>角色</dt>
                      <dd>{nameOfRole(selectedRelation.id, activeLine.role)}</dd>
                    </div>
                    <div>
                      <dt>参与者</dt>
                      <dd>{referenceRecordNames.get(activeLine.participantId) ?? '找不到原记录'}</dd>
                    </div>
                  </>
                )}
              </dl>
              {!previewReading && (
                <details>
                  <summary>技术信息</summary>
                  <dl>
                    <div>
                      <dt>显示 ID</dt>
                      <dd>{activeLine.displayId}</dd>
                    </div>
                    <div>
                      <dt>分支 ID</dt>
                      <dd>{activeLine.branchId}</dd>
                    </div>
                    <div>
                      <dt>关系 ID</dt>
                      <dd>{selectedRelation.id}</dd>
                    </div>
                  </dl>
                </details>
              )}
            </section>
          )}
          {selectedWholeDisplay && !selectedWholeDisplay.branches.length && (
            <section className="relation-line-scope" aria-label="当前关系显示">
              <p role="status">
                {Object.values(selectedRelation.roles).some((ids) => ids.length > 0)
                  ? '部分关系：当前没有可见分支。'
                  : '当前关系没有参与者和可见分支。'}
                {Object.entries(selectedRelation.roles)
                  .flatMap(([role, ids]) =>
                    ids.map((id) => `${nameOfRole(selectedRelation.id, role)}：${referenceRecordNames.get(id) ?? '找不到原记录'}`),
                  )
                  .join('、')}
                。可在图层编辑器管理此处显示，或引用已有关系。
              </p>
              <dl>
                <div>
                  <dt>图层</dt>
                  <dd>{layerName(selectedWholeDisplay.layerId)}</dd>
                </div>
                <div>
                  <dt>显示 ID</dt>
                  <dd>{selectedWholeDisplay.id}</dd>
                </div>
              </dl>
            </section>
          )}
          {appearance &&
            (directPair(selectedRelation) || isGrouped(selectedRelation.id)) &&
            !projectReadOnly &&
            !reveal &&
            layerWorkspaceMode === 'edit' &&
            !stylePanelOpen &&
            !nodeStyleOpen &&
            !savingRelation && (
              <DisplaySemantics
                key={JSON.stringify([viewScopeId, appearance.id])}
                visibleIds={appearance.mailuoVisibleSemanticIds}
                layerName={layerName(appearance.layerId)}
                relation={selectedRelation}
                types={relationTypes}
                name={(id) => referenceRecordNames.get(id) ?? '未命名节点'}
                save={saveAppearance}
              />
            )}
          {relationDetails(selectedRelation, semanticEditHost)}
          {!projectReadOnly && !reveal && layerWorkspaceMode !== 'preview' && (
            <div className="relation-edit-actions">
              {lineStyleTarget && !isGrouped(selectedRelation.id) && (
                <button
                  type="button"
                  className="zoom-chip"
                  disabled={stylePanelOpen || nodeStyleOpen || mode !== 'explore' || layerEditorOpen}
                  onClick={() => setStylePanelOpen(true)}
                >
                  编辑线条样式
                </button>
              )}
              {activeLine && !isGrouped(selectedRelation.id) && (
                <button type="button" className="zoom-chip" onClick={() => setRemovingBranch(activeLine.renderId)}>
                  移除此分支
                </button>
              )}
              <button
                type="button"
                className="zoom-chip destructive-action"
                onClick={() =>
                  optionallyDelete(
                    {
                      type: 'relation.delete',
                      id: selectedRelation.id,
                      expectedRevision: selectedRelation.revision ?? 0,
                    },
                    relationName(selectedRelation.id),
                  )
                }
              >
                {isGrouped(selectedRelation.id) ? '删除整条关系及所有判断' : '删除共享关系'}
              </button>
              {activeLine && removingBranch === activeLine.renderId && (
                <section className="layer-remove-preview" aria-label="移除分支影响">
                  <p>
                    将移除「{layerName(activeLine.layerId)}」中的「{nameOfRole(selectedRelation.id, activeLine.role)}
                    」分支。共享关系和出处保留。
                  </p>
                  <button type="button" className="zoom-chip destructive-action" onClick={() => void removeSelectedBranch()}>
                    确认移除分支
                  </button>{' '}
                  <button type="button" className="zoom-chip" onClick={() => setRemovingBranch(undefined)}>
                    取消
                  </button>
                </section>
              )}
            </div>
          )}
          {workspaceCitations?.error && (
            <div className="form">
              <p>无法读取当前工作区的引文资源。原始资源仍在包内。</p>
              <details>
                <summary>技术信息</summary>
                {workspaceCitations.error}
              </details>
            </div>
          )}
          {workspaceCitations?.evidence &&
            (!previewReading ||
              [...workspaceCitations.evidence.citations.values()].some(
                (c) => c.target.kind === 'relation' && c.target.id === selectedRelation.id,
              )) && (
              <CitationEvidence
                key={selectedRelation.id}
                relation={selectedRelation}
                snapshot={workspaceCitations.evidence}
                sourceTitle={(id) => referenceSourceNames.get(id) ?? '找不到原来源'}
                linked={relationEvidenceSummary(selectedRelation).evidence.sourceIds}
                {...citationActions}
              />
            )}
        </div>
      )}
    </>
  );
}
