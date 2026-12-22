import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState,
    'transitions' | 'layers' | 'lineSelection' | 'reader' | 'session' | 'files' | 'research' | 'creation' |
    'searchForm'
  > &
  Pick<WorkspaceModel, 'catalogLabels' | 'views' | 'readingPlan'> &
  Pick<WorkspaceActions, 'topicCommands' | 'contents' | 'layerChanges'>;

export function LayerSummary({
  transitions: {mode},
  layers: {layerWorkspaceMode},
  lineSelection: {relationLineChoices},
  reader: {previewReading},
  session: {projectReadOnly},
  files: {projectPreparing},
  research: {restoreWriting},
  creation: {canvasCreateDraft},
  searchForm: {reveal},
  catalogLabels: {empty, selectedRecord, selectedRelation},
  views: {authoringLayer},
  readingPlan: {temporaryLayers, temporaryLabel},
  topicCommands: {topicTools},
  contents: {layerContents, layerRelationSummary},
  layerChanges: {openLayerEditor},
}: Inputs) {
  return (
    <>
      {!empty && !selectedRecord && !selectedRelation && mode === 'explore' && layerWorkspaceMode === 'edit' && topicTools.pasteAction}
      {!selectedRelation &&
        !selectedRecord &&
        !relationLineChoices.length &&
        (authoringLayer ? (
          <section className="layer-properties">
            <h2>{authoringLayer.name}</h2>
            <dl>
              <div>
                <dt>可见性</dt>
                <dd>{authoringLayer.visible ? '显示' : temporaryLayers.has(authoringLayer.id) ? temporaryLabel : '隐藏'}</dd>
              </div>
              <div>
                <dt>本层节点显示</dt>
                <dd>{layerContents.get(authoringLayer.id)?.nodes.length ?? 0}</dd>
              </div>
              <div>
                <dt>本层关系显示</dt>
                <dd>{layerContents.get(authoringLayer.id)?.relations.length ?? 0}</dd>
              </div>
              {layerRelationSummary && (
                <div>
                  <dt>当前画布</dt>
                  <dd>{layerRelationSummary}</dd>
                </div>
              )}
            </dl>
            {!previewReading && (
              <button
                type="button"
                className="zoom-chip"
                disabled={projectReadOnly || projectPreparing || restoreWriting || !!canvasCreateDraft || !!reveal}
                onClick={() => openLayerEditor()}
              >
                编辑图层属性
              </button>
            )}
          </section>
        ) : (
          <div className="empty-properties">
            <span aria-hidden="true">◇</span>
            <p>选择节点或关系以查看属性。</p>
          </div>
        ))}
    </>
  );
}
