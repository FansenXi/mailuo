import type {ReactNode} from 'react';
import type {Panels} from './usePanels';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Layers} from '../layers/useLayersState';
import type {Reader} from '../reading/useReaderState';
import type {Files} from '../project/useFilesState';
import type {Tools} from '../canvas/useTools';
import type {Relations} from '../relations/useRelationsState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {LinkDrawing} from '../relations/createLinkDrawing';
import type {Feedback} from '../project/useFeedbackState';
import type {ReadingSelection} from '../reading/useReadingSelection';
import type {SchemaForm} from '../schema/useSchemaFormState';
import type {Records} from '../records/useRecordsState';
import type {EmptyState} from '../canvas/createEmptyState';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {InspectLine} from '../relations/useInspectLine';
import type {ConnectionStyle} from '../layers/useConnectionStyle';
import type {PositionEditor} from '../canvas/usePositionEditor';
import type {Catalog} from '../project/useCatalogState';
import type {Views} from '../layers/useViews';
import type {LineDetails} from '../relations/createLineDetails';
import type {Dock} from './useDockState';
import type {ModeSwitch} from '../navigation/createModeSwitch';
import type {RelationEditor} from '../relations/createRelationEditor';
import type {RecordEditor} from '../records/createRecordEditor';
import type {Selection} from '../canvas/useSelectionState';
import type {Research} from '../context/useResearchState';
import type {TopicCommands} from '../canvas/useTopicCommands';

type Inputs = {
  panels: Panels; transitions: Transitions; layers: Layers; reader: Reader; files: Files; tools: Tools;
  relations: Relations; authoredScene: AuthoredScene; linkDrawing: LinkDrawing; feedback: Feedback;
  readingSelection: ReadingSelection; schemaForm: SchemaForm; records: Records; emptyState: EmptyState;
  catalogLabels: CatalogLabels; inspectLine: InspectLine; connectionStyle: ConnectionStyle;
  positionEditor: PositionEditor; catalog: Catalog; views: Views; lineDetails: LineDetails; dock: Dock;
  modeSwitch: ModeSwitch; relationEditor: RelationEditor; recordEditor: RecordEditor; selection: Selection;
  research: Research; topicCommands: TopicCommands;
  children: ReactNode;
};

export function InspectorDock({
  panels: {inspector, visibleDock, panelPlace, replacingPanel},
  transitions: {mode},
  layers: {layerEditorOpen, setLayerEditor},
  reader: {detailsOpen, previewReading},
  files: {projectPreparing},
  tools: {
    relationChoiceBusy, canvasTypeLocked, canvasLinkMode, canvasLinkStart, canvasCommitPending,
    canvasTargetChecking, canvasTypeBusy, canvasTypeChoice, relationChoice, canvasLinkRetry, resetCanvasLink,
    setCanvasLinkRetry, setCanvasLinkReveal
  },
  relations: {participantReview, editingRelation, savingRelation},
  authoredScene: {spatialProjectionPending},
  linkDrawing: {retryCanvasLink},
  feedback: {setNotice},
  readingSelection: {singleReader},
  schemaForm: {typeTarget},
  records: {recordDraftTarget},
  emptyState: {firstNodeForm},
  catalogLabels: {selectedRelation, selectedRecord},
  inspectLine: {relationName},
  connectionStyle: {pinned},
  positionEditor: {selectionTitle},
  catalog: {panelData},
  views: {authoringLayer},
  lineDetails: {semanticInspector},
  dock: {setSemanticEditHost},
  modeSwitch: {changeMode},
  relationEditor: {showRelation},
  recordEditor: {editSelected},
  selection: {canvasSelection},
  research: {restoringContext},
  topicCommands: {focusTopicCanvas},
  children,
}: Inputs){
  return <>
    <aside {...inspector.props} id="properties-dock" className="properties-dock" data-covered={!!visibleDock||undefined} aria-label={mode==='explore'?'属性':'研究编辑器'} data-editing={mode!=='explore'||layerEditorOpen} hidden={!detailsOpen||panelPlace==='hidden'||replacingPanel} inert={projectPreparing||relationChoiceBusy||!!participantReview||canvasTypeLocked?true:undefined}>
      {inspector.handle}
      {canvasLinkMode&&<div className="canvas-link-status" role="group" aria-label="连线工具" inert={spatialProjectionPending||undefined}>
        <div className="canvas-link-status__text" role="status">
          {canvasLinkStart&&<strong className="canvas-link-status__origin" title={canvasLinkStart.name}>起点：{canvasLinkStart.name}</strong>}
          <span>{canvasCommitPending||relationChoiceBusy?'正在处理连线…':canvasTargetChecking||canvasTypeBusy?'正在核对端点…':
            canvasTypeChoice||relationChoice?.canvas?'请完成关系选择。':canvasLinkRetry?'请重试或另选终点。':
            canvasLinkStart?'请在画布或搜索结果中选择终点。':'请选择起点。'}</span>
        </div>
        <div className="canvas-link-status__actions">
          {canvasLinkStart&&<button type="button" className="zoom-chip" disabled={canvasCommitPending||relationChoiceBusy} aria-label="取消起点（继续连线）" onClick={()=>resetCanvasLink(false)}>取消起点</button>}
          <button type="button" className="zoom-chip" disabled={canvasCommitPending||relationChoiceBusy} onClick={()=>resetCanvasLink(true)}>退出连线</button>
        </div>
        {canvasLinkRetry&&<div className="canvas-link-status__retry">
          <span role="alert">{canvasLinkRetry.error}</span>
          <button type="button" disabled={canvasTargetChecking} onClick={retryCanvasLink}>重试连线</button>
          <button type="button" onClick={()=>{setCanvasLinkRetry(undefined);setCanvasLinkReveal(undefined);setNotice('');}}>取消终点</button>
        </div>}
      </div>}
      {!previewReading&&!singleReader&&<header className="properties-head">
        <div className="properties-head__identity">
          <strong>{layerEditorOpen?'图层编辑':mode==='explore'?'属性':mode==='schema'?(typeTarget==='record'?'记录类型':'关系类型'):mode==='record'?(recordDraftTarget?'编辑记录':firstNodeForm?'新建节点':'新建记录'):mode==='relation'?(editingRelation?'编辑关系':'建立关系'):mode==='context'?'研究语境':mode==='position'?'移动节点':'资料来源'}</strong>
          {mode==='explore'&&selectedRelation&&<span>{relationName(selectedRelation.id,pinned)} · 关系</span>}
          {selectedRecord&&mode!=='relation'&&!(mode==='explore'&&selectedRelation)&&<span>{selectionTitle||'未命名记录'} · {panelData?.recordTypes.get(selectedRecord.typeId)?.label??'记录'}</span>}
          {mode==='explore'&&!selectedRelation&&!selectedRecord&&authoringLayer&&<span>{authoringLayer.name} · 图层</span>}
        </div>
        {semanticInspector?<span ref={setSemanticEditHost}/>:<div className="properties-tabs" role="tablist" aria-label="属性视图">
          <button type="button" role="tab" aria-selected={mode==='explore'&&!layerEditorOpen} disabled={savingRelation} onClick={()=>{if(layerEditorOpen)setLayerEditor(undefined);else changeMode('explore');}}>查看</button>
          <button type="button" role="tab" aria-selected={mode!=='explore'||layerEditorOpen} disabled={savingRelation||!layerEditorOpen&&!selectedRecord&&!selectedRelation} onClick={()=>{if(layerEditorOpen)return;if(selectedRelation){showRelation(selectedRelation.id);changeMode('relation');}else editSelected();}}>编辑</button>
        </div>}
        {((mode!=='explore')||layerEditorOpen)&&<button type="button" className="popup-close" aria-label="关闭编辑面板" disabled={savingRelation} onClick={event=>{
          if(layerEditorOpen){setLayerEditor(undefined);return;}
          const closing=event.currentTarget;
          const returnToTopic=mode==='record'&&canvasSelection.length===1&&!restoringContext.current;
          changeMode('explore',false,returnToTopic?()=>{
            if(document.activeElement===closing||document.activeElement===document.body)focusTopicCanvas();
          }:undefined);
        }}>×</button>}
      </header>}
    {children}

      {inspector.grip}
    </aside>
  </>;
}
