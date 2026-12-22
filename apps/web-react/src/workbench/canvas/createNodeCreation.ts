import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {type CanvasNodeTarget} from '../../../../../packages/workspace-commands/src/canvas-node-create.js';
import {type Workspace} from '../../workspace';
import {type LiveInputReceipt} from '../../live-input-coordinator';
import {type CanvasCreateDraft} from '../../CanvasCreationSession';
import {AUTHORED_DISPLAY_KEY, readAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import type {CanvasBlankCreation} from '../../spatial/contracts';
import type {Catalog} from '../project/useCatalogState';
import type {Layers} from '../layers/useLayersState';
import type {ReadingPlan} from '../reading/useReadingPlan';
import type {Creation} from './useCreationState';
import type {Views} from '../layers/useViews';
import type {History} from '../project/useHistory';
import type {Tools} from './useTools';
import type {Session} from '../project/useSessionState';
import type {AuthoredScene} from './useAuthoredScene';
import type {Feedback} from '../project/useFeedbackState';
import type {DraftActions} from '../drafts/createDraftActions';
import type {Live} from '../drafts/useLiveState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Records} from '../records/useRecordsState';
import type {RecordSelection} from '../records/createRecordSelection';

type Inputs = {
  catalog: Catalog; layers: Layers; readingPlan: ReadingPlan; creation: Creation; views: Views;
  history: History; tools: Tools; session: Session; authoredScene: AuthoredScene; feedback: Feedback;
  draftActions: DraftActions; live: Live; transitions: Transitions; records: Records;
  recordSelection: RecordSelection;
};

export function createNodeCreation({
  catalog: {editorData},
  layers: {authoringLayerRef, setFocusContextRenderIds, setAuthoringLayerId},
  readingPlan: {revealedEditingLayer, versionedDepth},
  creation: {canvasCreateDraft, creationSession},
  views: {autoCanvasCreation, authoringLayer, viewScopeId, authoredConfig},
  history: {historyOutcome, writingWorkspace, projectService, submitEdit},
  tools: {canvasCreateMode},
  session: {projectReadOnly, latestWorkspace, draftSession, currentSession, projectWriteContext},
  authoredScene: {authoredCanvas},
  feedback: {setNotice},
  draftActions: {setCanvasCreateDraft},
  live: {liveQueue, liveInputs, refreshLiveInputs},
  transitions: {modeRef},
  records: {setTypeId},
  recordSelection: {selectSingleDisplay},
}: Inputs){
  function canvasCreationTarget(current:Workspace):CanvasNodeTarget{
    const config=readAuthoredDisplay(current.view);
    if(!Object.hasOwn(current.view,AUTHORED_DISPLAY_KEY)){
      const graph=editorData(current).snapshot;
      if(!graph.records.size&&!graph.relations.size)return {kind:'initial'};
    }
    if(!config)throw Error('请先在当前视图创建图层。');
    const layer=config.layers.find(item=>item.id===authoringLayerRef.current);
    if(!layer)throw Error('请先选择当前编辑层。');
    if(!layer.visible&&layer.id!==revealedEditingLayer)throw Error('目标图层已隐藏，请先显示图层。');
    return {kind:'existing',layerId:layer.id,visible:true,revealed:!layer.visible};
  }
  const appendPlacement=!!canvasCreateDraft&&!autoCanvasCreation&&canvasCreateDraft.target.kind==='existing'&&!historyOutcome;
  const blankCreation:CanvasBlankCreation|undefined=canvasCreateMode&&(!canvasCreateDraft||appendPlacement)&&!projectReadOnly?{
    depth:versionedDepth&&authoringLayer?authoredCanvas.scene?.projection.layers.find(layer=>layer.id===authoringLayer.id)?.depth??0:0,
    layerId:versionedDepth?authoringLayer?.id:undefined,
    onPlace:(position,anchor,project)=>{
      const current=latestWorkspace.current;
      if(!current||!viewScopeId||writingWorkspace.current&&!appendPlacement){setNotice('工作区尚未准备好，请稍后重试。');return;}
      if(versionedDepth&&authoringLayer&&!authoredCanvas.scene?.projection.layers.some(layer=>layer.id===authoringLayer.id)){
        setNotice('图层场景正在准备，请稍后重试。');return;
      }
      if(!position){setNotice('无法在当前图层确定位置，请调整视角后重试。');return;}
      try{
        const target=canvasCreationTarget(current);
        const revision=projectService.historyState()?.revision;if(revision===undefined)throw Error('项目服务尚未连接');
        const draft={viewScope:viewScopeId,position,anchor,target,revision,project};
        if(appendPlacement)creationSession.current?.place(draft);
        else setCanvasCreateDraft(draft);
      }catch(error){setNotice(error instanceof Error?error.message:String(error));}
    },
  }:undefined;
  async function commitCanvasNode(draft:CanvasCreateDraft,name:string,input?:LiveInputReceipt<string>){
    const scope=viewScopeId,session=draftSession,viewId=latestWorkspace.current?.view.id,prior=liveQueue.current;
    let renderId:string;
    const execute=async()=>{if(!input)await prior;const current=latestWorkspace.current;
      if(!draft||!current||projectReadOnly||draft.viewScope!==scope||session!==currentSession()||current.view.id!==viewId||writingWorkspace.current)throw Error('工作区已变化，请重新选择位置。');
      const target=canvasCreationTarget(current);
      if(!sameValue(target,draft.target))throw Error('当前图层已变化，请重新选择位置。');
      const ownsInput=()=>{
        try{return current===latestWorkspace.current&&!projectWriteContext.current.readOnly&&modeRef.current==='explore'&&
          session===currentSession()&&current.view.id===viewId&&
          (!input||liveInputs.isPublishing(input))&&sameValue(canvasCreationTarget(current),draft.target);}
        catch{return false;}
      };
      const plan=await projectService.previewCanvasNode(current.view.id,{target,position:draft.position,name},draft.revision,ownsInput);
      await submitEdit(current,{
        commit:()=>projectService.commitCanvasNode(plan),
        canCommit:ownsInput,
        input,
        origin:{kind:'record',id:plan.record.id,typeId:plan.record.typeId,fieldIds:Object.keys(plan.record.fields),wasNew:true}
      });
      if(input)liveInputs.settle(input,'applied');refreshLiveInputs();setFocusContextRenderIds(undefined);setAuthoringLayerId(plan.layerId);setTypeId(plan.typeId);
      renderId=selectSingleDisplay(current.view.id,plan.recordId,plan.displayId);
      setNotice('已创建节点');};
    await (input?liveInputs.schedule(input,execute):execute());
    return renderId!;
  }
  function layerForCreation(layerId?:string){
    const layer=layerId?authoredConfig?.layers.find(item=>item.id===layerId):authoringLayer;
    if(!layer)throw Error(layerId?'原目标图层已不存在，请重新选择图层。':'请先创建一个图层。');
    // A focus layer revealed by navigation is the effective target even though its persisted
    // visibility is still false. Pure navigation must not write that flag.
    if(!layer.visible&&layer.id!==revealedEditingLayer)throw Error('请先显示目标图层，或选择一个可见图层。');
    return layer.id;
  }

  return {canvasCreationTarget, blankCreation, commitCanvasNode, layerForCreation};
}

export type NodeCreation = ReturnType<typeof createNodeCreation>;
