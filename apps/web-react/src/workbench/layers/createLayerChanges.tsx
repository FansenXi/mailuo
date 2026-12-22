import type {AuthoredDisplayConfig} from '../../../../../packages/core-model/src/index.js';
import {workspaceHas, type Workspace} from '../../workspace';
import {type LayerEditorAction} from '../../AuthoredLayerEditor';
import {reviewAutomaticLayer} from '../../automatic-layer-review';
import {automaticLayerConfirmation, inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {type LayerEditorIntent} from '../navigation/selection-types';
import type {Session} from '../project/useSessionState';
import type {Layers} from './useLayersState';
import type {PersistView} from './createPersistView';
import type {Live} from '../drafts/useLiveState';
import type {Catalog} from '../project/useCatalogState';
import type {History} from '../project/useHistory';
import type {Feedback} from '../project/useFeedbackState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {RecordSelection} from '../records/createRecordSelection';
import type {Views} from './useViews';
import type {ActiveLayer} from './useActiveLayer';
import type {Relations} from '../relations/useRelationsState';
import type {ModeSwitch} from '../navigation/createModeSwitch';
import type {Transitions} from '../navigation/useTransitionsState';
import type {ReadingPlan} from '../reading/useReadingPlan';
import type {Creation} from '../canvas/useCreationState';
import type {Selection} from '../canvas/useSelectionState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Records} from '../records/useRecordsState';
import type {DraftActions} from '../drafts/createDraftActions';

type Inputs = {
  session: Session; layers: Layers; persistView: PersistView; live: Live; catalog: Catalog; history: History;
  feedback: Feedback; authoredScene: AuthoredScene; lineSelection: LineSelection;
  recordSelection: RecordSelection; views: Views; activeLayer: ActiveLayer; relations: Relations;
  modeSwitch: ModeSwitch; transitions: Transitions; readingPlan: ReadingPlan; creation: Creation;
  selection: Selection; searchForm: SearchForm; records: Records; draftActions: DraftActions;
};

export function createLayerChanges({
  session: {ws, latestWorkspace, currentSession, cacheKeyRef, projectWriteContext, draftSession},
  layers: {
    layerEditorOpen, layerHistoryDraft, layerActivity, initialLayerPreview, confirmManualLayout,
    setLayerEditor, setFocusContextRenderIds, setAuthoringLayerId, setEditingReveal, setRouteReveal
  },
  persistView: {persistViewChange},
  live: {liveQueue, liveInputs},
  catalog: {editorData},
  history: {projectService, writingWorkspace, submitEdit},
  feedback: {setNotice},
  authoredScene: {versionedCanvas},
  lineSelection: {clearRelationSelection},
  recordSelection: {selectAuthoredDisplay},
  views: {viewScopeId, authoredConfig, authoringLayer},
  activeLayer: {applyAuthoringLayer, selectAuthoringLayer},
  relations: {setRelationDisplayChoices},
  modeSwitch: {changeMode},
  transitions: {modeRef, setMode},
  readingPlan: {revealedEditingLayer},
  creation: {setRecordCreationLayer},
  selection: {replaceSelection},
  searchForm: {setSearchPicked},
  records: {setRecordDraftTarget, setValues},
  draftActions: {clearEditorDraft},
}: Inputs){
  async function restoreLayerHistory(direction:'undo'|'redo'){
    if(!ws||!layerEditorOpen||layerHistoryDraft)throw Error('请先处理图层编辑中的输入。');
    const release=layerActivity.acquire();
    if(!release)throw Error('请等待当前图层操作完成。');
    try{await persistViewChange(direction);}
    finally{release();}
  }
  async function commitLayerAction(action:LayerEditorAction,initial:AuthoredDisplayConfig,viewId:string,session:string,original:Workspace):Promise<AuthoredDisplayConfig>{
    const release=layerActivity.acquire();
    if(!release)throw Error('请等待当前图层操作完成。');
    try{
      await liveQueue.current;
      const current=latestWorkspace.current;
      if(!current||current.view.id!==viewId||session!==currentSession())throw Error('项目或视图已变化，请重新操作。');
      const inspected=inspectAuthoredDisplay(current.view);
      if(inspected.status==='occupied')throw Error('图层字段包含无法识别的数据。');
      if(inspected.status==='absent'&&current!==original)throw Error('工作区已变化，请重新打开图层编辑。');
      const before=inspected.status==='authored'?inspected.config:structuredClone(initial);
      if(action.type==='remove-relation'){
        const display=before.relationDisplays.find(item=>item.id===action.id&&item.relationId===action.relationId);
        const relation=editorData(current).snapshot.relations.get(action.relationId);
        if(!display||!relation)throw Error('关系显示已变化，请重新选择。');
        const plan=await projectService.previewDeletion('relation',{type:'relation.display.remove',viewId,displayId:action.id,expectedRelationRevision:relation.revision??0});
        if(!plan.canCommit)throw Error('关联数据中存在无法安全处理的内容，无法移除此显示。');
        if(latestWorkspace.current!==current)throw Error('工作区已变化，请重新操作。');
        await liveInputs.idle();
        if(liveInputs.hasUnprocessed(session)||latestWorkspace.current!==current||writingWorkspace.current)throw Error('请先核对并处理已接受的输入。');
        await submitEdit(current,{commit:()=>projectService.commitDeletion(plan)});
        setNotice('已从图层移除关系显示，项目保留关系。可撤销。','confirmation');
        const result=inspectAuthoredDisplay(latestWorkspace.current!.view);if(result.status!=='authored')throw Error('操作已完成，但无法读取图层。');return result.config;
      }
      if(action.type==='remove-layer'&&JSON.stringify([cacheKeyRef.current,projectWriteContext.current.sessionId,projectService.historyState()?.revision])!==action.revisionToken)throw Error('图层或影响内容已变化，请重新预览。');
      if(action.type==='visibility'&&inspected.status==='authored'){
        await submitEdit(current,{commit:()=>projectService.commitLayerVisibility(viewId,action)});
      }else{
        const [affected]=action.type==='set-layout'&&action.mode==='auto'?automaticLayerConfirmation(before,action.id):[];
        const discard=affected?versionedCanvas.prepareAutomatic(affected.id):undefined;
        try{
          const preview=projectService.previewLayerAction(viewId,inspected.status==='absent'?initialLayerPreview?.previewId:undefined,action);
          const plan=affected?await reviewAutomaticLayer(viewId,affected,preview,signal=>confirmManualLayout([affected],true,signal)):await preview;
          if(latestWorkspace.current!==current)throw Error('工作区已变化，请重新操作。');
          const confirmed=!!affected||(plan.requiresConfirmation.length?await confirmManualLayout(plan.requiresConfirmation,true):false);
          if(plan.requiresConfirmation.length&&!confirmed)throw Error('已取消启用自动排布。');
          await submitEdit(current,{commit:()=>projectService.commitLayerAction(plan,confirmed)});
        }catch(error){discard?.();throw error;}
      }
      const result=inspectAuthoredDisplay(latestWorkspace.current!.view);
      if(result.status!=='authored')throw Error('操作已完成，但无法读取图层。');
      if(action.type==='remove-node')setNotice('已从图层移除节点显示，项目保留记录和关系。可撤销。','confirmation');
      // The editor's position picker and the canvas must refer to the
      // same appearance. Adding a reference is not a request to pan.
      if(action.type==='add-node'){
        const node=result.config.nodeDisplays.find(n=>n.id===action.display.id&&n.entityId===action.display.entityId);
        if(node&&result.config.layers.some(layer=>layer.id===node.layerId&&layer.visible)){
          clearRelationSelection();
          selectAuthoredDisplay(node);
        }
      }
      if(action.type==='add-layer'&&viewScopeId&&result.config.layers.some(layer=>layer.id===action.id)){
        applyAuthoringLayer(viewScopeId,result.config,action.id,{additive:false,created:true});
        // The new layer status already receives focus and announces the change.
        setNotice('');
      }
      return result.config;
    }finally{release();}
  }
  function authoringLayerSelector(){
    if(!authoredConfig)return null;
    return <label className="field">目标图层<select aria-label="新内容所属图层" value={authoringLayer?.id??''} onChange={event=>{
      selectAuthoringLayer(event.target.value,{additive:false});setRelationDisplayChoices({});
    }}>
      {!authoredConfig.layers.length&&<option value="">请先创建图层</option>}
      {authoredConfig.layers.map(layer=><option key={layer.id} value={layer.id}>{layer.name}{layer.visible?'':'（已隐藏）'}</option>)}
    </select></label>;
  }
  function openLayerEditor(intent:LayerEditorIntent&{layerId?:string}={}){
    const {layerId,recordId}=intent;
    changeMode('explore',false,()=>{
      if(recordId){
        const current=latestWorkspace.current,view=current&&inspectAuthoredDisplay(current.view);
        if(!current||current.view.id!==ws?.view.id||view?.status!=='authored'||!workspaceHas(current,'records',recordId)||
          view.config.nodeDisplays.some(node=>node.entityId===recordId)){
          setNotice('记录或视图已变化，请重新搜索。');return;
        }
      }
      if(layerId)selectAuthoringLayer(layerId,{additive:false});
      setLayerEditor(intent);
    });
  }
  function createRecordOnLayer(id:string){
    if(modeRef.current!=='explore'||!viewScopeId||projectWriteContext.current.readOnly)return;
    const scope=viewScopeId,viewId=ws?.view.id,session=draftSession;
    changeMode('record',false,()=>{
      const current=latestWorkspace.current,inspection=current&&inspectAuthoredDisplay(current.view);
      const targetLayer=inspection?.status==='authored'?inspection.config.layers.find(layer=>layer.id===id):undefined;
      if(current?.view.id!==viewId||session!==currentSession()||
        inspection?.status!=='authored'||!targetLayer||(!targetLayer.visible&&targetLayer.id!==revealedEditingLayer)){
        setMode('explore');setNotice('目标图层已变化，请选择可见图层后重试。');return;
      }
      setRecordCreationLayer({scope,id});setFocusContextRenderIds(undefined);setAuthoringLayerId(id);
      setEditingReveal(targetLayer.visible?undefined:{viewScope:viewScopeId,layerId:id});setRouteReveal(undefined);
      replaceSelection([]);setSearchPicked([]);
      setRecordDraftTarget(undefined);setValues({});clearEditorDraft();
    });
  }

  return {
    restoreLayerHistory, commitLayerAction, authoringLayerSelector, openLayerEditor, createRecordOnLayer
  };
}

export type LayerChanges = ReturnType<typeof createLayerChanges>;
