import {type CitationPreservingCopyRequest} from '../../../../../packages/workspace-commands/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {getName} from '../../record-labels';
import {type ProjectCopyPreview} from '../../project-service';
import {resolveEditSelection} from '../../edit-display-focus';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {nodeDisplayRenderId} from '../../preview-reading';
import type {Session} from '../project/useSessionState';
import type {Views} from '../layers/useViews';
import type {History} from '../project/useHistory';
import type {Selection} from './useSelectionState';
import type {AuthoredScene} from './useAuthoredScene';
import type {Tools} from './useTools';
import type {Clipboard} from './useClipboardState';
import type {Feedback} from '../project/useFeedbackState';
import type {Files} from '../project/useFilesState';
import type {Layers} from '../layers/useLayersState';
import type {Live} from '../drafts/useLiveState';
import type {Catalog} from '../project/useCatalogState';
import type {TopicCommands} from './useTopicCommands';

type Inputs = {
  session: Session; views: Views; history: History; selection: Selection; authoredScene: AuthoredScene;
  tools: Tools; clipboard: Clipboard; feedback: Feedback; files: Files; layers: Layers; live: Live;
  catalog: Catalog; topicCommands: TopicCommands;
};

export function createBranchTransfer({
  session: {ws, projectReadOnly, draftSession, latestWorkspace, currentSession, revision, cacheKeyRef},
  views: {authoredConfig},
  history: {writingWorkspace, projectService, submitEdit},
  selection: {canvasSelectionRef, canvasSelection},
  authoredScene: {authoredCanvas},
  tools: {resetTools},
  clipboard: {
    setCopyDisplayIds, cutPanelOpen, branchActivity, setCutMark, setCutPanelOpen, cutMark, cutPreviewView,
    copyPlanRef
  },
  feedback: {setNotice},
  files: {projectPreparing},
  layers: {layerWorkspaceMode},
  live: {liveQueue, liveInputs},
  catalog: {editorData},
  topicCommands: {topicTools},
}: Inputs){
  function openLayerCopy(){
    if(!ws||!authoredConfig||writingWorkspace.current)return;
    try{
      const selected=canvasSelectionRef.current;
      if(!selected.length)throw Error('请先选择节点。');
      const ids=resolveEditSelection(authoredConfig,authoredCanvas.scene?.graph.nodes,selected).map(node=>node.id);
      resetTools();setCopyDisplayIds(ids);
    }catch(error){setNotice(`无法复制：${error instanceof Error?error.message:String(error)}`);}
  }
  async function markSelectionForCut(){
    if(!ws||!authoredConfig||projectReadOnly||projectPreparing||cutPanelOpen||layerWorkspaceMode==='preview')return;
    const release=branchActivity.acquire(canvasSelection);
    if(!release)return;
    try{
      const selection=structuredClone(canvasSelectionRef.current),session=draftSession,viewId=ws.view.id;
      if(!selection.length)throw Error('请先在画布中选择节点显示。');
      await liveQueue.current;
      await liveInputs.idle();
      if(liveInputs.hasUnprocessed(session))throw Error('请先核对并处理已接受的输入。');
      const current=latestWorkspace.current;
      if(!current||current.view.id!==viewId||session!==currentSession()||!sameValue(selection,canvasSelectionRef.current))
        throw Error('画布或选择已更新，请重新选择后剪切。');
      const inspected=inspectAuthoredDisplay(current.view);if(inspected.status!=='authored')throw Error('当前图层不可用。');
      const config=inspected.config,scene=current===ws?authoredCanvas.scene:undefined;
      const records=editorData(current).snapshot.records;
      const selected=resolveEditSelection(config,scene?.graph.nodes,selection);
      const layerNames=new Map(config.layers.map(layer=>[layer.id,layer.name]));
      const nodes=selected.map(node=>{
        const position=node.position??scene?.positions.get(nodeDisplayRenderId(viewId,node.id));
        if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y))throw Error('节点位置尚未准备好，请稍后重试。');
        return {id:node.id,name:getName(records.get(node.entityId),current.presentation)||'未命名节点',
          layerName:layerNames.get(node.layerId)??node.layerId,x:position.x,y:position.y};
      });
      await projectService.markCut(viewId,nodes.map(node=>node.id),JSON.stringify(selection));
      const first=selected[0]!;
      topicTools.clear();setCutMark({session,revision,viewId,initialLayerId:first.layerId,nodes});setCutPanelOpen(false);setNotice('已标记剪切，选择粘贴位置后再确认。');
    }catch(error){setNotice(`无法剪切：${error instanceof Error?error.message:String(error)}`);}
    finally{release();}
  }
  function openCutPaste(){
    if(layerWorkspaceMode==='preview'||projectReadOnly||projectPreparing||branchActivity.pending())return;
    if(!cutMark||cutMark.session!==draftSession||!projectService.cutSelection()){setNotice('请先剪切节点显示。');return;}
    if(!ws?.view.id||!authoredConfig){setNotice('目标视图没有可编辑图层。');return;}
    cutPreviewView.current=ws.view.id;
    setCutPanelOpen(true);
  }
  async function previewLayerCopy(request:CitationPreservingCopyRequest){
    const current=latestWorkspace.current,key=cacheKeyRef.current,selection=structuredClone(canvasSelectionRef.current);
    copyPlanRef.current=undefined;
    if(!current||writingWorkspace.current)throw Error('工作区已变化，请重新预览。');
    const plan=await projectService.previewCopy(request);
    if(latestWorkspace.current!==current||key!==cacheKeyRef.current||!sameValue(canvasSelectionRef.current,selection))throw Error('工作区已变化，请重新预览。');
    copyPlanRef.current={key,plan,selection};
    return plan;
  }
  async function applyLayerCopy(plan:ProjectCopyPreview){
    const current=latestWorkspace.current;
    if(!current||writingWorkspace.current)throw Error('工作区正在更新，请稍后重试。');
    const prepared=copyPlanRef.current;
    await liveInputs.idle();
    if(liveInputs.hasUnprocessed(currentSession()))throw Error('请先核对并处理已接受的输入。');
    if(!prepared||prepared.plan!==plan||prepared.key!==cacheKeyRef.current||!sameValue(prepared.selection,canvasSelectionRef.current)||latestWorkspace.current!==current)
      throw Error('工作区已变化，请重新预览。');
    await submitEdit(current,{commit:()=>projectService.commitCopy(plan),
      canCommit:()=>copyPlanRef.current===prepared&&sameValue(prepared.selection,canvasSelectionRef.current)});
    setNotice(`已复制 ${plan.nodes.length} 个节点显示和 ${plan.relations.length} 处关系显示`);
  }

  return {openLayerCopy, markSelectionForCut, openCutPaste, previewLayerCopy, applyLayerCopy};
}

export type BranchTransfer = ReturnType<typeof createBranchTransfer>;
