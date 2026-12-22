import {GuardedButton} from '../../EditButton';
import {batchPositionDraftKey} from '../../edit-recovery';
import {evidenceStatusLabel} from '../../evidence-status';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {otherLocations} from '../../reading-views';
import {ReadingLocations} from '../../ReadingLocations';
import {ReadingReturn} from '../../ReadingToolbar';
import {ReferenceSelect} from '../../ReferenceSelect';
import {ReadingConnection} from '../../ReadingConnection';
import {ReadingObservations} from '../../ReadingObservations';
import {RecordReading} from '../../RecordReading';
import {ReadingDestinations} from '../../ReadingDestinations';
import {fieldText, FieldInput} from '../../EditorFields';
import {authoredNodeDisplayName} from '../../AuthoredLayerEditor';
import {nodeDisplayRenderId} from '../../preview-reading';
import {isSubmitEnter} from '../../keyboard-submit';
import {batchDraftKey} from '../search/batch-key';
import type {Session} from '../project/useSessionState';
import type {Layers} from '../layers/useLayersState';
import type {ReadingSelection} from './useReadingSelection';
import type {Tools} from '../canvas/useTools';
import type {Views} from '../layers/useViews';
import type {BranchTransfer} from '../canvas/createBranchTransfer';
import type {Selection} from '../canvas/useSelectionState';
import type {Clipboard} from '../canvas/useClipboardState';
import type {CanvasCommands} from '../canvas/useCanvasCommands';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {PositionEditor} from '../canvas/usePositionEditor';
import type {Catalog} from '../project/useCatalogState';
import type {LineOptions} from '../relations/useLineOptions';
import type {Visits} from './createVisits';
import type {ReadingActions} from './useReadingActions';
import type {Reader} from './useReaderState';
import type {SelectedItems} from '../canvas/useSelectedItems';
import type {WriterActions} from '../writing/createWriterActions';
import type {ReadingRoutesModel} from './useReadingRoutesModel';
import type {Preview} from './usePreview';
import type {Removal} from '../records/createRemoval';
import type {Citations} from '../project/useCitations';
import type {ReadingPlan} from './useReadingPlan';
import type {ReadingControls} from './createReadingControls';
import type {Availability} from '../project/createAvailability';
import type {SearchForm} from '../search/useSearchFormState';
import type {TopicCommands} from '../canvas/useTopicCommands';
import type {RecordEditor} from '../records/createRecordEditor';
import type {ViewNavigation} from '../navigation/createViewNavigation';
import type {Contents} from '../layers/useContents';
import type {Fusion} from '../records/useFusionState';
import type {Live} from '../drafts/useLiveState';
import type {Feedback} from '../project/useFeedbackState';
import type {Compare} from '../records/createCompare';
import type {PositionScope} from '../canvas/usePositionScope';
import type {Positions} from '../canvas/usePositionsState';
import type {RemoveSelection} from '../canvas/createRemoveSelection';
import type {Files} from '../project/useFilesState';
import type {Relations} from '../relations/useRelationsState';
import type {BatchPosition} from '../canvas/createBatchPosition';
import type {Transitions} from '../navigation/useTransitionsState';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {BatchFields} from '../search/createBatchFields';
import type {BatchEdit} from '../search/useBatchEdit';
import type {Finder} from '../search/useFinder';
import type {ModeSwitch} from '../navigation/createModeSwitch';
import type {Research} from '../context/useResearchState';
import type {Styles} from '../layers/useStylesState';

type Inputs = {
  session: Session; layers: Layers; readingSelection: ReadingSelection; tools: Tools; views: Views;
  branchTransfer: BranchTransfer; selection: Selection; clipboard: Clipboard; canvasCommands: CanvasCommands;
  catalogLabels: CatalogLabels; positionEditor: PositionEditor; catalog: Catalog; lineOptions: LineOptions;
  visits: Visits; readingActions: ReadingActions; reader: Reader; selectedItems: SelectedItems;
  writerActions: WriterActions; readingRoutesModel: ReadingRoutesModel; preview: Preview; removal: Removal;
  citations: Citations; readingPlan: ReadingPlan; readingControls: ReadingControls; availability: Availability;
  searchForm: SearchForm; topicCommands: TopicCommands; recordEditor: RecordEditor;
  viewNavigation: ViewNavigation; contents: Contents; fusion: Fusion; live: Live; feedback: Feedback;
  compare: Compare; positionScope: PositionScope; positions: Positions; removeSelection: RemoveSelection;
  files: Files; relations: Relations; batchPosition: BatchPosition; transitions: Transitions;
  lineSelection: LineSelection; batchFields: BatchFields; batchEdit: BatchEdit; finder: Finder;
  modeSwitch: ModeSwitch; research: Research; styles: Styles;
};

export function RecordInspector({
  session: {projectReadOnly, ws, draftSession, currentSession, latestWorkspace},
  layers: {layerWorkspaceMode, layerEditorOpen},
  readingSelection: {activeRoute, readingRecord, singleReader, inspection, observation, partner, selectedPeer},
  tools: {canvasLinkMode, canvasCreateMode, canvasMoveMode, relationChoiceBusy},
  views: {authoredConfig, availableViews, layerName, readerViews},
  branchTransfer: {openLayerCopy},
  selection: {canvasSelection, selectedNodeRenderId, canvasSelectionRef},
  clipboard: {branchActivity, copyPanelOpen},
  canvasCommands: {canvasEdits},
  catalogLabels: {
    selectedRecord, relationTypes, workspaceCitations, referenceRecordNames, referenceSourceNames,
    selectedAppearances, selectedName, selectedRelation, referencesFor
  },
  positionEditor: {selectionTitle, readingTitle, selectedStyleNode},
  catalog: {snapshot, panelData},
  lineOptions: {nameOfRole},
  visits: {followLayerRoute, returnToPreviousLayerVisit},
  readingActions: {locateParticipant, openDirectoryRelation, compareWith, locateObservation, inspectRoute},
  reader: {comparisonBody, previewReading, expandedSummary, setExpandedSummary},
  selectedItems: {selectedNodeDisplay, semanticConfig},
  writerActions: {readerWrite, writer},
  readingRoutesModel: {canTravelLayer, routeOptions},
  preview: {locateSharedRecord},
  removal: {optionallyDelete},
  citations: {citationActions},
  readingPlan: {temporaryLayers, temporaryLabel},
  readingControls: {historyInBar, returnDestination, readingHistory},
  availability: {canReturn, previewTools, hasContextRestoreDraft},
  searchForm: {
    reveal, search, searchBatchGroup, batchFieldKeys, currentSearch, setActiveBatch, setBatchFieldKeys,
    activeBatch, batchFieldRaw, setBatchFieldRaw
  },
  topicCommands: {topicTools},
  recordEditor: {editSelected},
  viewNavigation: {readInView},
  contents: {selectionSize, similarGroups, chooseSimilarDisplay},
  fusion: {fusionSelection},
  live: {liveQueue, hasBatchPositionDraft, batchPositionDrafts, invalidSearchBatchValues, livePending},
  feedback: {setNotice},
  compare: {captureFusionSelection},
  positionScope: {canPositionBatch, batchPositionOpen},
  positions: {setBatchPositionOpen, batchOffsetX, batchOffsetY, batchPositionGroup, setPositionDisplayId},
  removeSelection: {previewSelectionDelete},
  files: {projectPreparing},
  relations: {participantReview},
  batchPosition: {beginBatchPosition, finishBatchPosition, queueBatchPosition},
  transitions: {mode},
  lineSelection: {relationLineChoices},
  batchFields: {
    shownBatchOptions, selectedBatchOptions, batchCompatible, listBatch, batchMixed, invalidBatchValue,
    invalidListBatch, listSources, listSourceLabel, batchValues
  },
  batchEdit: {queueSearchBatch, beginSearchBatch, finishSearchBatch},
  finder: {visibleTypeName, visibleFieldName},
  modeSwitch: {changeMode},
  research: {context},
  styles: {stylePanelOpen, nodeStyleOpen, setNodeStyleOpen},
}: Inputs){
  const showTopicActions=!projectReadOnly&&layerWorkspaceMode==='edit'&&!activeRoute&&!canvasLinkMode&&!canvasCreateMode&&!canvasMoveMode;
  const displayActions=authoredConfig&&<div className="display-commands">
    <button type="button" className="zoom-chip" onClick={openLayerCopy}>复制到图层</button>
    <GuardedButton control={canvasSelection} blockedBy={branchActivity} type="button" className="zoom-chip"
      disabled={!canvasEdits.cut} onClick={canvasEdits.cut}>{canvasSelection.length>1?'剪切选中显示':'剪切此显示'}</GuardedButton>
  </div>;
  const removeDisplay=authoredConfig&&<GuardedButton blockedBy={branchActivity} type="button" className="zoom-chip destructive-action"
      title="移除选中显示（Delete / Backspace）" aria-keyshortcuts="Delete Backspace"
      disabled={!canvasEdits.remove} onClick={canvasEdits.remove}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M5 8h6"/></svg>移除选中显示
    </GuardedButton>;
  return <>
    {readingRecord&&selectedRecord&&
      <section className="record-selection-actions" aria-label="选中节点操作">
        {singleReader&&ws&&snapshot&&activeRoute&&<ReadingConnection route={activeRoute} originId={selectedRecord.id}
          origin={selectionTitle||'未命名记录'} destination={activeRoute.label.slice(activeRoute.prefix.length)}
          snapshot={snapshot} types={relationTypes} contexts={ws.contexts??[]} presentation={ws.presentation}
          citations={workspaceCitations?.evidence} citationError={!!workspaceCitations?.error}
          roleName={nameOfRole} recordName={id=>referenceRecordNames.get(id)??'找不到原记录'}
          sourceName={id=>referenceSourceNames.get(id)??'找不到原来源'}
          onBack={inspection.close} onTravel={()=>followLayerRoute(activeRoute.node,activeRoute.direction)}
          onFocus={locateParticipant}/>}
        {singleReader&&ws&&snapshot&&observation&&authoredConfig&&<ReadingObservations mode={observation} record={selectedRecord}
          partner={partner?.recordId} comparisonBody={comparisonBody} layerId={selectedNodeDisplay?.layerId} onWrite={readerWrite} onRelation={openDirectoryRelation}
          onCompare={(id,display)=>compareWith(id,nodeDisplayRenderId(ws.view.id,display))}
          onChangePartner={()=>inspection.open({kind:'compare'})}
          snapshot={snapshot} config={authoredConfig} schema={panelData!.schema}
          presentation={ws.presentation} contexts={ws.contexts??[]} citations={workspaceCitations?.evidence}
          labelField={ws.presentation.fieldRoles.label} dateField={ws.presentation.fieldRoles.date}
          recordName={id=>referenceRecordNames.get(id)??'未命名记录'} sourceName={id=>referenceSourceNames.get(id)??'未命名来源'}
          onClose={inspection.close} onHighlight={id=>inspection.highlight(id&&nodeDisplayRenderId(ws.view.id,id))}
          onLocate={locateObservation}/>}
        {singleReader&&ws&&snapshot&&<RecordReading shared={layerWorkspaceMode==='edit'&&selectedAppearances>1?
          {count:selectedAppearances,viewId:ws.view.id,views:availableViews,locate:canTravelLayer()?locateSharedRecord:undefined,
            deleteAction:showTopicActions&&<button type="button" className="zoom-chip destructive-action" onClick={()=>optionallyDelete({
              type:'record.delete',id:selectedRecord.id,expectedRevision:selectedRecord.revision??0,
            },selectedName||selectedRecord.id)}>删除共享记录</button>}:undefined}
          writer={writer} onWrite={readerWrite} citations={workspaceCitations?.evidence} citationActions={citationActions} hidden={!!activeRoute||!!observation} record={selectedRecord} type={panelData!.recordTypes.get(selectedRecord.typeId)} snapshot={snapshot}
          review={{field:ws.presentation.fieldRoles.evidenceStatus,label:evidenceStatusLabel(selectedRecord.fields[ws.presentation.fieldRoles.evidenceStatus],ws.presentation)}}
          title={readingTitle||'未命名记录'} displayId={selectedNodeDisplay?.nodeDisplayId}
          layer={selectedNodeDisplay&&layerName(selectedNodeDisplay.layerId)}
          visibility={layerWorkspaceMode==='edit'&&selectedNodeDisplay&&temporaryLayers.has(selectedNodeDisplay.layerId)?temporaryLabel:undefined}
          labelField={ws.presentation.fieldRoles.label} dateField={ws.presentation.fieldRoles.date}
          recordName={id=>referenceRecordNames.get(id)??'找不到记录'} sourceName={id=>referenceSourceNames.get(id)??'未命名来源'}
          back={!historyInBar&&canReturn&&<ReadingReturn destination={returnDestination} onTravel={returnToPreviousLayerVisit}/>}
          expanded={previewReading&&selectedNodeRenderId?expandedSummary===selectedNodeRenderId:undefined}
          onExpand={previewReading&&selectedNodeRenderId?open=>setExpandedSummary(open?selectedNodeRenderId:undefined):undefined}
          history={previewTools&&readingHistory}
          location={showTopicActions&&!reveal&&<>{topicTools.location}{selectedNodeDisplay&&removeDisplay}</>}
          structure={showTopicActions&&authoredConfig&&topicTools.structureActions(
            <button type="button" className="topic-rename" aria-label="重命名" title="重命名（F2）" aria-keyshortcuts="F2"
              disabled={!canvasEdits.rename} onClick={canvasEdits.rename}>重命名 <kbd>F2</kbd></button>
          )}
          tools={previewTools&&<>
            <button type="button" onClick={e=>inspection.open({kind:'compare',partner:selectedPeer},e.currentTarget)}>
              {selectedPeer?'比较所选':'比较'}</button>
            <button type="button" onClick={e=>inspection.open({kind:'time'},e.currentTarget)}>时间</button>
            {!projectReadOnly&&<button type="button" className="transfer-edit" onClick={()=>editSelected(true)}>转到编辑</button>}
          </>}
          onEdit={!projectReadOnly&&layerWorkspaceMode!=='preview'?()=>editSelected():undefined}
          navigation={<>
            {previewTools&&<ReadingLocations key={selectedNodeRenderId} locations={otherLocations(readerViews,ws.view.id)}
              onTravel={item=>readInView(item.viewId,item.node.id)}/>}
            {canTravelLayer()&&routeOptions.length>0&&<ReadingDestinations options={routeOptions} onTravel={followLayerRoute} currentRecordId={selectedRecord.id}
              source={previewReading&&selectedNodeDisplay?{view:ws.view,snapshot,displayId:selectedNodeDisplay.nodeDisplayId,
                labelField:ws.presentation.fieldRoles.label}:undefined}
            active={inspection.active} onHighlight={inspection.highlight} onInspect={inspectRoute}/>}
          </>}/>}
        {showTopicActions&&topicTools.tools}
        {projectReadOnly||layerWorkspaceMode==='preview'||activeRoute?null:
        canvasSelection.length>1?<>
        <strong>已选择 {selectionSize} 个节点</strong><span>{canvasSelection.length} 处显示 · {selectionSize} 条记录</span>
        {authoredConfig&&<button type="button" className="zoom-chip" disabled={!!fusionSelection} onClick={()=>void (async()=>{
          const items=structuredClone(canvasSelectionRef.current),session=draftSession,viewId=ws?.view.id;
          await liveQueue.current;
          if(!viewId||session!==currentSession()||latestWorkspace.current?.view.id!==viewId||!sameValue(items,canvasSelectionRef.current)){setNotice('项目、视图或选择已变化，请重新选择。');return;}
          if(hasContextRestoreDraft(session)||hasBatchPositionDraft){setNotice('请先处理尚未生效的输入。');return;}
          if(!captureFusionSelection(items,session,viewId)){setNotice('请选择同一图层中两个不同对象的具体显示。');return;}
        })()}>比较并融合</button>}
        {displayActions}
        {removeDisplay}
        {canPositionBatch&&<button type="button" className="zoom-chip" aria-expanded={batchPositionOpen}
          aria-controls={batchPositionOpen?'batch-position-editor':undefined}
          onClick={()=>setBatchPositionOpen(value=>!value)}>移动选中节点</button>}
        {authoredConfig&&<button type="button" className="zoom-chip destructive-action" onClick={()=>void previewSelectionDelete('shared')}>删除选中记录</button>}
    {batchPositionOpen&&<section className="dock-subsection batch-position-editor" id="batch-position-editor"
      aria-label="批量移动节点" inert={projectPreparing||relationChoiceBusy||!!participantReview?true:undefined}>
      {(['x','y'] as const).map(axis=>{const state=ws&&batchPositionDrafts.state(batchPositionDraftKey(draftSession,ws.view.id,canvasSelection,axis)),invalid=state==='failed'||state==='unknown';return <label className="field" key={axis}>{axis==='x'?'水平位移':'垂直位移'}<input type="text" inputMode="decimal" placeholder="0" value={axis==='x'?batchOffsetX:batchOffsetY} aria-invalid={invalid||undefined}
        onFocus={()=>beginBatchPosition(axis)} onBlur={()=>{const group=batchPositionGroup.current;if(group?.axis===axis)finishBatchPosition(group);}}
        onCompositionStart={()=>{if(batchPositionGroup.current?.axis===axis)batchPositionGroup.current.composing=true;}}
        onCompositionEnd={event=>{if(batchPositionGroup.current?.axis===axis)batchPositionGroup.current.composing=false;queueBatchPosition(axis,event.currentTarget.value);}}
        onChange={event=>queueBatchPosition(axis,event.target.value)} onKeyDown={event=>{if(isSubmitEnter(event,batchPositionGroup.current?.composing??false)){event.preventDefault();event.stopPropagation();const input=batchPositionDrafts.receipt(batchPositionDraftKey(draftSession,ws!.view.id,canvasSelection,axis));if(input)queueBatchPosition(axis,event.currentTarget.value,input);}}}/>{invalid&&<span>输入未生效，请检查或重新选择。</span>}</label>;})}
    </section>}
    {selectedRecord&&mode==='explore'&&!projectReadOnly&&!layerEditorOpen&&!copyPanelOpen&&!selectedRelation&&!relationLineChoices.length&&!reveal&&canvasSelection.length>1&&!!search.trim()&&!!shownBatchOptions.length&&<section className="dock-subsection search-batch-editor" aria-label="批量字段编辑" inert={projectPreparing||relationChoiceBusy||!!participantReview?true:undefined} onKeyDownCapture={event=>{const target=event.target;if(!ws||!selectedBatchOptions.length||!(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement)||target.id!==`field-${selectedBatchOptions[0]!.field.id}`||!isSubmitEnter(event,!!searchBatchGroup.current?.composing,target instanceof HTMLTextAreaElement))return;const input=invalidSearchBatchValues.receipt(batchDraftKey(draftSession,ws.view.id,selectedBatchOptions));if(input){event.preventDefault();event.stopPropagation();queueSearchBatch(selectedBatchOptions,target.value,false,undefined,input);}}}>
      <h3>批量字段编辑</h3><strong>选择要编辑的命中字段</strong>
      {shownBatchOptions.map(option=><label className="search-batch-choice" key={option.key}><input type="checkbox" checked={batchFieldKeys.includes(option.key)} onChange={event=>{
        const checked=event.target.checked,session=draftSession,query=search,viewId=ws?.view.id;
        const apply=()=>{if(session!==currentSession()||latestWorkspace.current?.view.id!==viewId||currentSearch.current!==query)return;
          setActiveBatch(undefined);searchBatchGroup.current=undefined;setBatchFieldKeys(previous=>checked?[...new Set([...previous,option.key])]:previous.filter(key=>key!==option.key));};
        if(livePending)void liveQueue.current.then(apply);else apply();
      }}/>{visibleTypeName(option.typeId)} · {visibleFieldName(option.typeId,option.field)} · {option.recordIds.map(id=>referenceRecordNames.get(id)??'未命名对象').join('、')}</label>)}
      {!!selectedBatchOptions.length&&!batchCompatible&&<p role="status">请选择数据类型相同的字段组。</p>}
      {batchCompatible&&<><p>{listBatch?'所选对象的来源：':batchMixed?'多个原值；输入后替换所选对象的值。':`将编辑 ${new Set(selectedBatchOptions.flatMap(option=>option.recordIds)).size} 个对象。`}</p>{invalidBatchValue!==undefined&&<p role="status">保留了尚未生效的输入，请修改后重试。</p>}
        {listBatch?invalidListBatch?<p role="alert">来源列表格式无效，请先检查所选对象。</p>:<>
          <ul>{[...listSources].map(([sourceId,affected])=><li key={sourceId}>{listSourceLabel(sourceId)} · {Array.from(affected).join('、')}{' '}
            <button type="button" className="zoom-chip" aria-label={`从选中对象移除${listSourceLabel(sourceId)}`} onClick={()=>queueSearchBatch(selectedBatchOptions,sourceId,true,{kind:'remove',sourceId})}>移除</button></li>)}</ul>
          <ReferenceSelect label={`添加${visibleFieldName(selectedBatchOptions[0]!.typeId,selectedBatchOptions[0]!.field)}`} value="" options={referencesFor(selectedBatchOptions[0]!.field)??[]} placeholder="选择来源" onChange={sourceId=>{if(sourceId)queueSearchBatch(selectedBatchOptions,sourceId,true,{kind:'add',sourceId});}}/>
        </>:<FieldInput field={{...selectedBatchOptions[0]!.field,label:visibleFieldName(selectedBatchOptions[0]!.typeId,selectedBatchOptions[0]!.field)}} references={referencesFor(selectedBatchOptions[0]!.field)} batch live mixed={!activeBatch&&batchMixed}
          value={activeBatch?batchFieldRaw:invalidBatchValue??(batchMixed?(selectedBatchOptions[0]!.field.dataType==='source-reference-list'?'[]':''):fieldText(batchValues[0]))}
          onFocus={()=>{beginSearchBatch(selectedBatchOptions);setBatchFieldRaw(invalidBatchValue??(batchMixed?'':fieldText(batchValues[0])));}}
          onBlur={()=>{const group=searchBatchGroup.current;if(group)finishSearchBatch(group);}}
          onCompositionStart={()=>{if(searchBatchGroup.current)searchBatchGroup.current.composing=true;}}
          onCompositionEnd={value=>{if(searchBatchGroup.current)searchBatchGroup.current.composing=false;queueSearchBatch(selectedBatchOptions,value);}}
          onChange={value=>queueSearchBatch(selectedBatchOptions,value,['boolean','enum','record-reference','source-reference'].includes(selectedBatchOptions[0]!.field.dataType)||!!selectedBatchOptions[0]!.field.validation?.choices)}/>}</>}
    </section>}
        </>:<>
        {displayActions}
        <div className="display-commands">
          {authoredConfig?(selectedNodeDisplay?<button type="button" className="zoom-chip" onClick={()=>{
            setPositionDisplayId(selectedNodeDisplay.nodeDisplayId);changeMode('position');
          }}>调整位置</button>:<small>点选画布中要移动的节点显示。</small>):
            !semanticConfig?<button type="button" className="zoom-chip" onClick={()=>changeMode('position')}>移动节点</button>:
            context&&<button type="button" className="zoom-chip" onClick={()=>changeMode('context')}>专题布局</button>}
          {selectedStyleNode&&<button type="button" className="zoom-chip" disabled={stylePanelOpen||nodeStyleOpen}
            onClick={()=>setNodeStyleOpen(true)}>编辑节点样式</button>}
        </div>
        <div className="display-commands display-removals">
          {(!selectedNodeDisplay||!showTopicActions)&&removeDisplay}
          {selectedAppearances<=1&&<button type="button" className="zoom-chip destructive-action" onClick={()=>optionallyDelete({
            type:'record.delete',id:selectedRecord.id,expectedRevision:selectedRecord.revision??0,
          },selectedName||selectedRecord.id)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M6 4V2h4v2M4 4l1 10h6l1-10M7 7v4M9 7v4"/></svg>
            删除记录</button>}
        </div>
        {similarGroups.map(group=>group.displays.length===1?<button type="button" className="zoom-chip similar-record" disabled={!!fusionSelection} key={group.id} onClick={()=>void chooseSimilarDisplay(group.displays[0]!)}>可能相似：{authoredNodeDisplayName(group.displays[0]!,authoredConfig!.nodeDisplays,id=>referenceRecordNames.get(id)??'未命名对象')}</button>:<details className="similar-record" key={group.id}><summary>可能相似：{referenceRecordNames.get(group.id)??'未命名对象'}</summary>{group.displays.map(node=><button type="button" className="zoom-chip similar-record" disabled={!!fusionSelection} key={node.id} onClick={()=>void chooseSimilarDisplay(node)}>{authoredNodeDisplayName(node,authoredConfig!.nodeDisplays,id=>referenceRecordNames.get(id)??'未命名对象')}</button>)}</details>)}
        </>}
      </section>}
  </>;
}
