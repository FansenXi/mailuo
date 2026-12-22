import type {EmptyState} from '../canvas/createEmptyState';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Layers} from './useLayersState';
import type {TopicCommands} from '../canvas/useTopicCommands';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {Views} from './useViews';
import type {ReadingPlan} from '../reading/useReadingPlan';
import type {Contents} from './useContents';
import type {Reader} from '../reading/useReaderState';
import type {Session} from '../project/useSessionState';
import type {Files} from '../project/useFilesState';
import type {Research} from '../context/useResearchState';
import type {Creation} from '../canvas/useCreationState';
import type {SearchForm} from '../search/useSearchFormState';
import type {LayerChanges} from './createLayerChanges';

type Inputs = {
  emptyState: EmptyState; catalogLabels: CatalogLabels; transitions: Transitions; layers: Layers;
  topicCommands: TopicCommands; lineSelection: LineSelection; views: Views; readingPlan: ReadingPlan;
  contents: Contents; reader: Reader; session: Session; files: Files; research: Research; creation: Creation;
  searchForm: SearchForm; layerChanges: LayerChanges;
};

export function LayerSummary({
  emptyState: {empty},
  catalogLabels: {selectedRecord, selectedRelation},
  transitions: {mode},
  layers: {layerWorkspaceMode},
  topicCommands: {topicTools},
  lineSelection: {relationLineChoices},
  views: {authoringLayer},
  readingPlan: {temporaryLayers, temporaryLabel},
  contents: {layerContents, layerRelationSummary},
  reader: {previewReading},
  session: {projectReadOnly},
  files: {projectPreparing},
  research: {restoreWriting},
  creation: {canvasCreateDraft},
  searchForm: {reveal},
  layerChanges: {openLayerEditor},
}: Inputs){
  return <>
    {!empty&&!selectedRecord&&!selectedRelation&&mode==='explore'&&layerWorkspaceMode==='edit'&&topicTools.pasteAction}
    {!selectedRelation&&!selectedRecord&&!relationLineChoices.length&&(authoringLayer?<section className="layer-properties">
      <h2>{authoringLayer.name}</h2>
      <dl>
        <div><dt>可见性</dt><dd>{authoringLayer.visible?'显示':temporaryLayers.has(authoringLayer.id)?temporaryLabel:'隐藏'}</dd></div>
        <div><dt>本层节点显示</dt><dd>{layerContents.get(authoringLayer.id)?.nodes.length??0}</dd></div>
        <div><dt>本层关系显示</dt><dd>{layerContents.get(authoringLayer.id)?.relations.length??0}</dd></div>
        {layerRelationSummary&&<div><dt>当前画布</dt><dd>{layerRelationSummary}</dd></div>}
      </dl>
      {!previewReading&&<button type="button" className="zoom-chip" disabled={projectReadOnly||projectPreparing||restoreWriting||!!canvasCreateDraft||!!reveal} onClick={()=>openLayerEditor()}>编辑图层属性</button>}
    </section>:<div className="empty-properties"><span aria-hidden="true">◇</span><p>选择节点或关系以查看属性。</p></div>)}
  </>;
}
